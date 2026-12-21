import json, sys
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union
src_dir, out = sys.argv[1], sys.argv[2]
BBOX = box(118.0, 20.0, 156.0, 50.0)

def rings_of(geom, tol):
    g = geom.simplify(tol, preserve_topology=True)
    polys = [g] if g.geom_type == 'Polygon' else list(getattr(g, 'geoms', []))
    out = []
    for p in polys:
        if p.is_empty or p.geom_type != 'Polygon':
            continue
        for ring in [p.exterior]:  # outlines only
            cs = list(ring.coords)
            if len(cs) < 4: continue
            flat = []
            for x, y in cs:
                flat += [round(x, 3), round(y, 3)]
            out.append(flat)
    return out

prov = json.load(open(f"{src_dir}/ne_10m_admin_1_states_provinces.geojson"))
prefs = []
for f in prov['features']:
    pr = f['properties']
    if pr.get('admin') != 'Japan':
        continue
    g = shape(f['geometry'])
    c = g.representative_point()
    prefs.append({
        'name': pr.get('name'), 'ja': pr.get('name_ja'),
        'c': [round(c.x, 3), round(c.y, 3)],
        'rings': [r for r in rings_of(g, 0.008) if len(r) >= 8],
    })
land = json.load(open(f"{src_dir}/ne_10m_land.geojson"))
land_rings = []
for f in land['features']:
    g = shape(f['geometry']).intersection(BBOX)
    if g.is_empty: continue
    land_rings += [r for r in rings_of(g, 0.02) if len(r) >= 10]
data = {'source': 'Natural Earth (public domain) — naturalearthdata.com', 'bbox': [118, 20, 156, 50], 'prefs': prefs, 'land': land_rings}
js = "/* Natural Earth 1:10m — public domain. Generated for tactical-briefing. */\n(window.BRIEFING_GEO=window.BRIEFING_GEO||{}).japan=" + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ";\n"
open(out, 'w').write(js)
print(len(prefs), 'prefs', len(land_rings), 'land rings', len(js) // 1024, 'KB')

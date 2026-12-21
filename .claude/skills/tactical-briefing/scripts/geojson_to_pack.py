#!/usr/bin/env python3
"""
geojson_to_pack.py — turn real map data into a tactical-briefing geo pack.

Input : GeoJSON (WGS84 lon/lat) — e.g. an overpass-turbo "Export > GeoJSON",
        国土数値情報 / PLATEAU data converted to GeoJSON — or raw Overpass JSON
        fetched with `out geom;`.
Output: assets/geo/<name>.js  ->  window.BRIEFING_GEO[<name>] = {lines, polys, buildings, points}
        Use it from a story with  world: { geo: ['<name>'] }.

    python3 scripts/geojson_to_pack.py town.geojson --name umeda
    python3 scripts/geojson_to_pack.py a.geojson b.geojson --name port --bbox 135.40,34.60,135.47,34.66 --max-buildings 4000

Classification (first match wins):
  building / measuredHeight / bldg:measuredHeight / height / building:levels  -> building (extruded)
  highway=motorway|trunk|primary|secondary                                   -> line 'road-major'
  highway=*                                                                  -> line 'road'
  railway=* (also N02 鉄道 features)                                         -> line 'rail'
  waterway=* / natural=coastline                                              -> line 'river' / 'coast'
  natural=water / water=* / landuse=reservoir|basin                           -> poly 'water'
  leisure=park|garden / landuse=grass|forest / natural=wood                   -> poly 'park'
  other polygons                                                              -> poly 'zone' (only with --zones)
  points with a name                                                          -> label
No third-party packages needed.
"""
import argparse, json, math, os, sys

MAJOR = {'motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link'}


def load(path):
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    if 'elements' in data:  # Overpass JSON with `out geom;`
        feats = []
        for el in data['elements']:
            tags = el.get('tags', {})
            if el.get('type') == 'node' and 'lat' in el:
                feats.append({'type': 'Feature', 'properties': tags, 'geometry': {'type': 'Point', 'coordinates': [el['lon'], el['lat']]}})
            elif el.get('type') == 'way' and el.get('geometry'):
                cs = [[g['lon'], g['lat']] for g in el['geometry']]
                closed = len(cs) > 3 and cs[0] == cs[-1]
                area = closed and (any(k in tags for k in ('building', 'landuse', 'leisure', 'natural', 'water', 'amenity')) and tags.get('natural') != 'coastline')
                geom = {'type': 'Polygon', 'coordinates': [cs]} if area else {'type': 'LineString', 'coordinates': cs}
                feats.append({'type': 'Feature', 'properties': tags, 'geometry': geom})
        return feats
    if data.get('type') == 'FeatureCollection':
        return data['features']
    if data.get('type') == 'Feature':
        return [data]
    raise SystemExit(f'{path}: not GeoJSON or Overpass JSON')


def simplify(pts, tol_deg):
    """Douglas-Peucker on [lon,lat] lists (tolerance in degrees)."""
    if tol_deg <= 0 or len(pts) < 4:
        return pts
    def d(p, a, b):
        if a == b:
            return math.hypot(p[0] - a[0], p[1] - a[1])
        t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)
        t = max(0, min(1, t))
        return math.hypot(p[0] - (a[0] + t * (b[0] - a[0])), p[1] - (a[1] + t * (b[1] - a[1])))
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        best, k = 0, -1
        for m in range(i + 1, j):
            dd = d(pts[m], pts[i], pts[j])
            if dd > best:
                best, k = dd, m
        if best > tol_deg and k > 0:
            keep[k] = True
            stack += [(i, k), (k, j)]
    return [p for p, f in zip(pts, keep) if f]


def flat(cs, nd=6):
    out = []
    for c in cs:
        out += [round(c[0], nd), round(c[1], nd)]
    return out


def height_of(p):
    for k in ('measuredHeight', 'bldg:measuredHeight', 'measured_height', 'height', 'building:height'):
        v = p.get(k)
        if v not in (None, ''):
            try:
                return float(str(v).replace('m', '').strip())
            except ValueError:
                pass
    for k in ('building:levels', 'storeysAboveGround', 'bldg:storeysAboveGround'):
        v = p.get(k)
        if v not in (None, ''):
            try:
                return float(v) * 3.3
            except ValueError:
                pass
    return None


def is_building(p):
    return 'building' in p or any(k in p for k in ('measuredHeight', 'bldg:measuredHeight', 'storeysAboveGround'))


def in_bbox(cs, bb):
    if not bb:
        return True
    return any(bb[0] <= c[0] <= bb[2] and bb[1] <= c[1] <= bb[3] for c in cs)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('inputs', nargs='+')
    ap.add_argument('--name', required=True, help='pack name used in story world.geo')
    ap.add_argument('--out', help='output .js (default: assets/geo/<name>.js next to this script)')
    ap.add_argument('--bbox', help='minLon,minLat,maxLon,maxLat filter')
    ap.add_argument('--simplify', type=float, default=1.5, help='line simplification tolerance in metres (default 1.5)')
    ap.add_argument('--max-buildings', type=int, default=6000)
    ap.add_argument('--default-height', type=float, default=12.0)
    ap.add_argument('--zones', action='store_true', help='keep unclassified polygons as dashed zones')
    ap.add_argument('--source', default='', help='attribution text stored in the pack (e.g. "© OpenStreetMap contributors")')
    a = ap.parse_args()

    bb = [float(v) for v in a.bbox.split(',')] if a.bbox else None
    tol = a.simplify / 111000.0
    pack = {'source': a.source, 'lines': [], 'polys': [], 'buildings': [], 'points': []}
    counts = {}
    for path in a.inputs:
        for f in load(path):
            g = f.get('geometry') or {}
            p = f.get('properties') or {}
            t = g.get('type')
            parts = []
            if t == 'Polygon':
                parts = [('poly', g['coordinates'][0])]
            elif t == 'MultiPolygon':
                parts = [('poly', poly[0]) for poly in g['coordinates']]
            elif t == 'LineString':
                parts = [('line', g['coordinates'])]
            elif t == 'MultiLineString':
                parts = [('line', l) for l in g['coordinates']]
            elif t == 'Point':
                if p.get('name') and in_bbox([g['coordinates']], bb):
                    pack['points'].append({'name': p['name'], 'c': [round(g['coordinates'][0], 6), round(g['coordinates'][1], 6)]})
                    counts['label'] = counts.get('label', 0) + 1
                continue
            for kind, cs in parts:
                cs = [c[:2] for c in cs]
                if len(cs) < 2 or not in_bbox(cs, bb):
                    continue
                style = None
                if kind == 'poly' and is_building(p):
                    h = height_of(p) or a.default_height
                    pack['buildings'].append({'p': flat(cs), 'h': round(h, 1)})
                    counts['building'] = counts.get('building', 0) + 1
                    continue
                hw, rw, ww = p.get('highway'), p.get('railway'), p.get('waterway')
                if hw:
                    style = 'road-major' if hw in MAJOR else 'road'
                elif rw or 'N02_001' in p or p.get('route') == 'train':
                    style = 'rail'
                elif ww:
                    style = 'river'
                elif p.get('natural') == 'coastline':
                    style = 'coast'
                elif p.get('natural') == 'water' or 'water' in p or p.get('landuse') in ('reservoir', 'basin'):
                    style = 'water'
                elif p.get('leisure') in ('park', 'garden') or p.get('landuse') in ('grass', 'forest') or p.get('natural') == 'wood':
                    style = 'park'
                elif kind == 'poly' and a.zones:
                    style = 'zone'
                if not style:
                    continue
                cs = simplify(cs, tol)
                if style in ('water', 'park', 'zone') and kind == 'poly':
                    item = {'s': style, 'p': flat(cs)}
                    if p.get('name'):
                        item['name'] = p['name']
                    pack['polys'].append(item)
                else:
                    pack['lines'].append({'s': style, 'p': flat(cs)})
                counts[style] = counts.get(style, 0) + 1

    if len(pack['buildings']) > a.max_buildings:
        # keep the tallest ones — they read best in the 3D view
        pack['buildings'].sort(key=lambda b: -b['h'])
        pack['buildings'] = pack['buildings'][:a.max_buildings]
        print(f'note: kept the {a.max_buildings} tallest buildings', file=sys.stderr)

    out = a.out or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'geo', f'{a.name}.js')
    js = f'/* geo pack "{a.name}" — {a.source or "add attribution to story meta.credits"} */\n' \
         f'(window.BRIEFING_GEO=window.BRIEFING_GEO||{{}})[{json.dumps(a.name)}]=' + json.dumps(pack, ensure_ascii=False, separators=(',', ':')) + ';\n'
    with open(out, 'w', encoding='utf-8') as f:
        f.write(js)
    print(f'wrote {os.path.normpath(out)}  ({len(js) // 1024} KB)  ' + ', '.join(f'{k}:{v}' for k, v in sorted(counts.items())))


if __name__ == '__main__':
    main()

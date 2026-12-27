"""街を組み立て、Cycles で光を焼いて raw に保存する。
使い方: python build_world.py <texdir> <outdir> <解像度> <samples> [区画,区画...]"""
import sys, os, json, math, pickle, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from geo import World, LM, VC
import layout
from denoise import denoise
TEX, OUT, RES, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); ONLY = sys.argv[5].split(',') if len(sys.argv) > 5 else None
os.makedirs(OUT, exist_ok=True)
layout.rooms.sg = TEX + '/signs.json'; W = World(); layout.build(W, json.load(open(TEX + '/signs.json')))
secs = sorted({k[0] for k in W.g} - {'far'})

# ---- 光を焼く画像の割り付け(1面=1枚の四角)
def pack(items, res):
    """items: (w,h) m -> scale と位置。棚詰め"""
    order = sorted(range(len(items)), key=lambda i: -min(items[i]))
    def tryk(k):
        S = [(max(2, math.ceil(a * k) + 1), max(2, math.ceil(b * k) + 1)) for a, b in items]
        if any(max(s) > res - 4 for s in S): return None
        R = [(s[0], s[1], 0) if s[0] >= s[1] else (s[1], s[0], 1) for s in S]
        o = sorted(range(len(R)), key=lambda i: -R[i][1]); x = y = 1; sh = 0; pos = [None] * len(R)
        for i in o:
            w, h, r = R[i]
            if x + w + 2 > res: x = 1; y += sh + 2; sh = 0
            if y + h + 2 > res: return None
            pos[i] = (x, y, w, h, r); x += w + 2; sh = max(sh, h)
        return pos
    lo, hi = .2, 40; best = None
    for _ in range(18):
        m = (lo + hi) / 2; p = tryk(m)
        if p: best, lo = (m, p), m
        else: hi = m
    return best
T = lambda p: (p[0], -p[2], p[1])
def local(pts):
    a = np.array(pts, float); u = a[1] - a[0]; u /= np.linalg.norm(u) or 1; n = np.cross(a[1] - a[0], a[-1] - a[0]); n /= np.linalg.norm(n) or 1; v = np.cross(n, u)
    q = np.stack([(a - a[0]) @ u, (a - a[0]) @ v], 1); q -= q.min(0); return q
charts = {}
for s in secs:
    fs = [(m, i) for m in sorted(LM) if (s, m) in W.g for i in range(len(W.g[s, m]['f']))]
    if not fs: continue
    L = []; I = []
    for m, i in fs:
        g = W.g[s, m]; q = local([g['v'][j] for j in g['f'][i]]); L.append(q); w = g['w'][i]; I.append((max(q[:, 0].max(), .01) * w, max(q[:, 1].max(), .01) * w))
    k, pos = pack(I, RES); print(s, len(fs), 'texel/m %.2f' % k, flush=True); rects = []
    for m in LM:
        if (s, m) in W.g: W.g[s, m]['uv2'] = [None] * len(W.g[s, m]['v'])
    for (m, i), q, (x, y, w, h, r) in zip(fs, L, pos):
        g = W.g[s, m]; d = np.maximum(q.max(0), 1e-6); t = q / d; t = t[:, ::-1] if r else t
        for j, (a, b) in zip(g['f'][i], t): g['uv2'][j] = ((x + .5 + a * (w - 1)) / RES, (y + .5 + b * (h - 1)) / RES)
        rects.append((x, y, w, h))
    charts[s] = rects

# ---- Blender の場面
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = False; c.max_bounces = 3; c.diffuse_bounces = 2; c.glossy_bounces = 0; c.transparent_max_bounces = 6; c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
sc.render.bake.use_pass_color = False; sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True; sc.render.bake.margin = 2; sc.render.bake.margin_type = 'EXTEND'
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND')
mats = {}; ES = []; BK = []
def mat(m):
    if m in mats: return mats[m]
    M = bpy.data.materials.new(m); M.use_nodes = True; nt = M.node_tree; nt.nodes.clear(); N = nt.nodes.new; K = nt.links.new
    out = N('ShaderNodeOutputMaterial'); dif = N('ShaderNodeBsdfDiffuse'); col = N('ShaderNodeAttribute'); col.attribute_name = 'Col'; last = dif.outputs[0]
    files = {'facade': 'facade', 'fcity': 'facade', 'sign': 'signs', 'shop': 'shops', 'leaf': 'leaf', 'palm': 'palm', **{k: k for k in ('paving', 'asphalt', 'stone', 'wood', 'sand', 'grass', 'roof')}}
    def img(f):
        t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{TEX}/{f}.png', check_existing=True); return t
    if m in files:
        t = img(files[m]); mx = N('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; K(t.outputs[0], mx.inputs[0]); K(col.outputs[0], mx.inputs[1]); K(mx.outputs[0], dif.inputs[0])
    else: K(col.outputs[0], dif.inputs[0])
    e = {'facade': .9, 'sign': 2.6, 'shop': 2.2, 'glow': 3, 'led': 3, 'dome': .8}.get(m)
    if e:
        em = N('ShaderNodeEmission'); em.inputs[1].default_value = e; ES.append((em, e)); ad = N('ShaderNodeAddShader')
        K((img('facade_e') if m == 'facade' else t).outputs[0] if m in files else col.outputs[0], em.inputs[0]); K(dif.outputs[0], ad.inputs[0]); K(em.outputs[0], ad.inputs[1]); last = ad.outputs[0]
        M.cycles.emission_sampling = 'FRONT' if m in ('sign', 'shop', 'led') else 'NONE'
    if m in ('leaf', 'palm'):
        tr = N('ShaderNodeBsdfTransparent'); mi = N('ShaderNodeMixShader'); K(t.outputs[1], mi.inputs[0]); K(tr.outputs[0], mi.inputs[1]); K(last, mi.inputs[2]); last = mi.outputs[0]
    K(last, out.inputs[0]); b = N('ShaderNodeTexImage'); uv = N('ShaderNodeUVMap'); uv.uv_map = 'lm'; K(uv.outputs[0], b.inputs[0]); BK.append(b); b.name = 'bake'; nt.nodes.active = b; mats[m] = M; return M
def mesh(name, parts):
    V = []; F = []; UV = []; U2 = []; C = []; NR = []; MI = []; used = []
    for m in parts:
        g = W.g[name[0], m]; b = len(V); V += [T(v) for v in g['v']]; used.append(m); u2 = g.get('uv2')
        for f in g['f']:
            F.append(tuple(b + j for j in f)); MI.append(len(used) - 1)
            for j in f: UV.append(g['uv'][j]); U2.append(u2[j] if u2 else (0, 0)); C.append((*g['c'][j][:3], 1)); NR.append(T(g['n'][j] or (0, 1, 0)))
    me = bpy.data.meshes.new('_'.join(name)); me.from_pydata(V, [], F)
    for nme, D in (('uv', UV), ('lm', U2)): l = me.uv_layers.new(name=nme); l.data.foreach_set('uv', np.array(D, 'f').ravel())
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.array(C, 'f').ravel())
    for m in used: me.materials.append(mat(m))
    me.polygons.foreach_set('material_index', np.array(MI, 'i')); me.normals_split_custom_set([tuple(n) for n in NR]); me.uv_layers['uv'].active_render = True; me.update()
    ob = bpy.data.objects.new(me.name, me); sc.collection.objects.link(ob); return ob
obs = {}
for s in secs:
    A = [m for m in sorted(LM) if (s, m) in W.g]; B = [m for m in sorted(VC) if (s, m) in W.g]; G = [m for m in ('glow', 'led', 'dome', 'pool', 'floor') if (s, m) in W.g]
    if A: obs[s, 'lm'] = mesh((s, 'lm'), A), A
    if B: obs[s, 'vc'] = mesh((s, 'vc'), B), B
    if G: o = mesh((s, 'gl'), G); o.visible_shadow = False
bpy.ops.mesh.primitive_plane_add(size=1400, location=(-90, 0, -.05)); sea = bpy.context.object; sm = bpy.data.materials.new('sea'); sm.use_nodes = True; next(n for n in sm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs[0].default_value = (.02, .04, .05, 1); sea.data.materials.append(sm)
lamps = []
for l in W.lights:
    p, co, e, r = l[:4]; d = bpy.data.lights.new('l', 'SPOT' if len(l) > 4 else 'POINT'); d.energy = e * 1.6; d.color = co; d.shadow_soft_size = r; o = bpy.data.objects.new('l', d); o.location = T(p); sc.collection.objects.link(o); lamps.append(o)
    if len(l) > 4:
        from mathutils import Vector
        d.spot_size = math.radians(l[5]); d.spot_blend = .8; o.rotation_euler = (Vector(T(l[4])) - Vector(T(p))).to_track_quat('-Z', 'Y').to_euler()
res = {}
def bake(ob, kind):
    for o in bpy.context.selected_objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if kind == 'lm':
        im = bpy.data.images.new('b', RES, RES, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
        for b in BK: b.image = im
        ob.data.uv_layers['lm'].active = True; bpy.ops.object.bake(type='DIFFUSE', target='IMAGE_TEXTURES', use_clear=True, margin=2, uv_layer='lm'); a = np.empty(RES * RES * 4, 'f'); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(RES, RES, 4)[:, :, :3].astype('f2')
    me = ob.data; at = me.color_attributes.get('lit') or me.color_attributes.new('lit', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = at
    bpy.ops.object.bake(type='DIFFUSE', target='VERTEX_COLORS', use_clear=True); at = me.color_attributes['lit']; a = np.empty(len(me.loops) * 4, 'f'); at.data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3].astype('f2')
from mathutils import Vector
sd = bpy.data.lights.new('sun', 'SUN'); sd.energy = math.pi; so = bpy.data.objects.new('sun', sd); sc.collection.objects.link(so)
SUN = {'day': (.45, .8, .4), 'dusk': (-.93, .2, .3)}  # 太陽のある向き(ゲーム座標)
for ps in ('night', 'sky', 'day', 'dusk'):
    n = ps == 'night'; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1 if ps == 'sky' else 0; so.hide_render = ps not in SUN; sd.angle = .03 if ps == 'day' else .06; c.samples = SPP if n else max(16, SPP // 2) if ps == 'sky' else 8; sc.render.bake.use_pass_indirect = ps not in SUN
    if ps in SUN: so.rotation_euler = Vector(T(SUN[ps])).to_track_quat('Z', 'Y').to_euler()
    for e, v in ES: e.inputs[1].default_value = v if n else 0
    for o in lamps: o.hide_render = not n
    for (s, k), (ob, ms) in obs.items():
        if ONLY and s not in ONLY: continue
        t = time.time(); part = f'{OUT}/part_{RES}_{SPP}_{s}_{k}_{ps}.npy'  # 途中で止まっても続きから
        if os.path.exists(part): res[s, k, ps] = np.load(part); continue
        res[s, k, ps] = bake(ob, k)
        if k == 'lm': res[s, k, ps] = denoise(res[s, k, ps], charts[s]).astype('f2')
        np.save(part, res[s, k, ps]); print(ps, s, k, '%.0fs' % (time.time() - t), 'mean %.3f p99 %.2f' % (res[s, k, ps].mean(), np.percentile(res[s, k, ps].astype('f'), 99)), flush=True)
pickle.dump({'g': W.g, 'nav': W.nav, 'res': res, 'charts': charts, 'RES': RES, 'parts': {k: v[1] for k, v in obs.items()}}, open(OUT + '/bake.pkl', 'wb')); print('saved')
if '--blend' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=OUT + '/world.blend')

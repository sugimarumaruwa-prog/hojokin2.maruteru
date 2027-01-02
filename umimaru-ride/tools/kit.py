"""Blender(bpy)の共通部品: 材質の作り方、箱や輪の作り方、正面からの撮影"""
import bpy, math, random
V = bpy.data
def reset(samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.max_bounces = 4; c.use_adaptive_sampling = True
    s.view_settings.view_transform = 'Standard'; s.render.threads_mode = 'FIXED'; s.render.threads = 2; s.render.film_transparent = False; s.render.image_settings.file_format = 'PNG'; return s
def world(col=(.78, .86, 1), k=1.):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = k
def sun(rot, k=3., ang=.25, col=(1, .95, .86)):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = k; l.angle = ang; l.color = col; o = bpy.data.objects.new('s', l); o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o); return o
def ortho(cx, cz, w, h, px, py, out, rot=(math.pi / 2, 0, 0), loc=None):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.sensor_fit = 'HORIZONTAL'; c.ortho_scale = w; c.clip_end = 200; o = bpy.data.objects.new('c', c); o.location = loc or (cx, -40, cz); o.rotation_euler = rot; s.collection.objects.link(o); s.camera = o
    s.render.resolution_x = px; s.render.resolution_y = py; s.render.pixel_aspect_x = 1; s.render.pixel_aspect_y = (h / py) / (w / px); s.render.filepath = out; bpy.ops.render.render(write_still=True)
# ---- 材質。f(N) で色と凹凸を組む
class N:
    def __init__(s, m): s.t = m.node_tree; s.t.nodes.clear(); s.out = s.add('OutputMaterial'); s.tc = None; s.geo = None
    def add(s, k, **p):
        n = s.t.nodes.new('ShaderNode' + k)
        for a, v in p.items(): setattr(n, a, v)
        return n
    def link(s, a, b): s.t.links.new(a, b)
    def put(s, sock, v):
        if hasattr(v, 'links') or isinstance(v, bpy.types.NodeSocket): s.link(v, sock)
        else: sock.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and sock.type == 'RGBA' else v
    def pos(s, scale=(1, 1, 1), off=(0, 0, 0)):
        if not s.geo: s.geo = s.add('NewGeometry')
        m = s.add('Mapping'); s.link(s.geo.outputs['Position'], m.inputs[0]); m.inputs['Scale'].default_value = scale; m.inputs['Location'].default_value = off; return m.outputs[0]
    def noise(s, sc=5., det=6., rough=.55, vec=None, dist=0.):
        n = s.add('TexNoise'); s.link(vec or s.pos(), n.inputs['Vector']); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist; return n.outputs[0]
    def vor(s, sc=5., vec=None, feat='F1', out='Distance', rnd=1.):
        n = s.add('TexVoronoi', feature=feat); s.link(vec or s.pos(), n.inputs['Vector']); n.inputs['Scale'].default_value = sc; n.inputs['Randomness'].default_value = rnd; return n.outputs[out]
    def ramp(s, x, a, b): n = s.add('MapRange', interpolation_type='SMOOTHSTEP'); s.put(n.inputs[0], x); n.inputs[1].default_value = a; n.inputs[2].default_value = b; n.inputs[3].default_value = 0; n.inputs[4].default_value = 1; return n.outputs[0]
    def mix(s, f, a, b, mode='MIX'): n = s.add('MixRGB', blend_type=mode); s.put(n.inputs[0], f); s.put(n.inputs[1], a); s.put(n.inputs[2], b); return n.outputs[0]
    def m(s, op, a, b=0.): n = s.add('Math', operation=op); s.put(n.inputs[0], a); s.put(n.inputs[1], b); return n.outputs[0]
    def xyz(s, v=None): n = s.add('SeparateXYZ'); s.link(v or s.pos(), n.inputs[0]); return n.outputs
    def rnd(s): n = s.add('ObjectInfo'); return n.outputs['Random']
    def brick(s, c1, c2, mor, vec, sc=1., w=.26, h=.075, mt=.012):
        n = s.add('TexBrick'); s.link(vec, n.inputs['Vector']); s.put(n.inputs['Color1'], c1); s.put(n.inputs['Color2'], c2); s.put(n.inputs['Mortar'], mor); n.inputs['Scale'].default_value = sc; n.inputs['Brick Width'].default_value = w; n.inputs['Row Height'].default_value = h; n.inputs['Mortar Size'].default_value = mt; n.inputs['Mortar Smooth'].default_value = .3; return n.outputs
    def end(s, col, rough=.8, bump=None, bk=.4, bd=.03, spec=.3, metal=0., sss=0., coat=0., emit=None):
        b = s.add('BsdfPrincipled'); s.put(b.inputs['Base Color'], col); s.put(b.inputs['Roughness'], rough); b.inputs['Specular IOR Level'].default_value = spec; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
        if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.5, .25, .1); b.inputs['Subsurface Scale'].default_value = .2
        if emit: s.put(b.inputs['Emission Color'], emit[0]); b.inputs['Emission Strength'].default_value = emit[1]
        if bump is not None: u = s.add('Bump'); u.inputs['Strength'].default_value = bk; u.inputs['Distance'].default_value = bd; s.link(bump, u.inputs['Height']); s.link(u.outputs[0], b.inputs['Normal'])
        s.link(b.outputs[0], s.out.inputs[0]); return b
def mat(name, f): m = V.materials.new(name); m.use_nodes = True; f(N(m)); return m
def flat(name, col, rough=.7, **k): return mat(name, lambda n: n.end(tuple(col), rough, **k))
def hx(h): h = h.lstrip('#'); return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4))
# ---- 形
def obj(name, v, f, m=None, smooth=False):
    me = V.meshes.new(name); me.from_pydata(v, [], f); me.update(); o = V.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o
def box(x0, x1, y0, y1, z0, z1, m=None, bev=0.):
    o = obj('b', [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m)
    if bev: d = o.modifiers.new('b', 'BEVEL'); d.width = bev; d.segments = 2; o.data.polygons.foreach_set('use_smooth', [True] * 6)
    return o
def prim(k, m=None, smooth=True, **p):
    getattr(bpy.ops.mesh, 'primitive_' + k + '_add')(**p); o = bpy.context.object
    if m: o.data.materials.append(m)
    if smooth:
        for q in o.data.polygons: q.use_smooth = True
    return o
def tube(pts, r, m=None, res=8, closed=False, radii=None):
    c = V.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = max(1, res // 4); c.resolution_u = 6; c.use_fill_caps = True; s = c.splines.new('NURBS' if len(pts) > 2 else 'POLY'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radii[i] if radii else 1
    s.use_cyclic_u = closed; s.use_endpoint_u = not closed
    if len(pts) > 2: s.order_u = min(4, len(pts))
    o = V.objects.new('t', c); bpy.context.scene.collection.objects.link(o)
    if m: c.materials.append(m)
    return o

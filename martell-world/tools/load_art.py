"""読み込み画面の絵(球場・投手・打者)を、画面なしのBlenderで描く。人物・球場・看板は全部この作品のオリジナル。
使い方: python load_art.py <texdir> <outdir> [bg|p|b|all]"""
import bpy, sys, math, os, json
import numpy as np
from mathutils import Vector
from PIL import Image, ImageFilter
TEX, OUT = sys.argv[1:3]; WHAT = sys.argv[3] if len(sys.argv) > 3 else 'all'; os.makedirs(OUT, exist_ok=True); TMP = OUT + f'/_t_{WHAT}.png'
def reset(w, h, sun=4.2, amb=.95, film=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = film; s.view_settings.view_transform = 'Standard'; s.cycles.max_bounces = 3
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; b = wd.node_tree.nodes['Background']; b.inputs[0].default_value = (.62, .80, 1, 1); b.inputs[1].default_value = amb
    l = bpy.data.lights.new('s', 'SUN'); l.energy = sun; l.angle = .05; l.color = (1, .95, .84); o = bpy.data.objects.new('s', l); o.rotation_euler = (math.radians(48), math.radians(12), math.radians(-32)); s.collection.objects.link(o); return s
MT = {}
def lin(h): h = h.lstrip('#'); return tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (0, 2, 4))
def mat(c, rough=.42, emit=0):
    k = (c, rough, emit)
    try:
        if k in MT: MT[k].name; return MT[k]
    except ReferenceError: pass
    m = bpy.data.materials.new(c); m.use_nodes = True; p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value = (*lin(c), 1); p.inputs['Roughness'].default_value = rough
    if emit: p.inputs['Emission Color'].default_value = (*lin(c), 1); p.inputs['Emission Strength'].default_value = emit
    MT[k] = m; return m
def fin(o, c, smooth=True, rough=.42, emit=0):
    o.data.materials.append(mat(c, rough, emit))
    if smooth: o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o
def ball(p, r, c, s=(1, 1, 1), rot=(0, 0, 0), **k): bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=20, location=p, radius=r, rotation=rot); o = bpy.context.object; o.scale = s; return fin(o, c, **k)
def cap(a, b, r0, r1, c, ends=True, **k):
    a, b = Vector(a), Vector(b); d = b - a; bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=r0, radius2=r1, depth=d.length, location=(a + b) / 2); o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); fin(o, c, **k)
    if ends: ball(a, r0, c, **k); ball(b, r1, c, **k)
def box(p, s, c, rot=(0, 0, 0), bev=.03, **k):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False)
    if bev: m = o.modifiers.new('b', 'BEVEL'); m.width = bev; m.segments = 3
    return fin(o, c, smooth=False, **k)
def camera(p, t, lens=50, ortho=None):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); o.location = p; o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
def shot(f): bpy.context.scene.render.filepath = f; bpy.ops.render.render(write_still=True)
# ---- 人物。頭は大きめ、手足はちゃんとある。向き: 顔は yaw 方向(0=カメラ正面, +で画面右)
def rotz(v, a): c, s = math.cos(a), math.sin(a); return (v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2])
def person(kind, pose):
    P = lambda *v: rotz(v, pose['yaw']); H = lambda *v: tuple(np.array(rotz(v, pose.get('hyaw', pose['yaw']))) + np.array(rotz((*pose.get('lean', (0, 0)), 0), pose['yaw'])) + np.array((0, 0, 1.62 + pose.get('hz', 0)))); ld = lambda z: np.array(rotz((*pose.get('lean', (0, 0)), 0), pose['yaw'])) * (z - .75) / .87
    B = lambda x, y, z: tuple(np.array(P(x, y, z)) + ld(z)); cap_ = kind == 'cap'; skin = '#f6c79b'; top = '#1f4fa8' if cap_ else '#fff6e6'; pants = '#f7f7f2' if cap_ else '#8a4b2a'; shoe = '#d8402a' if cap_ else '#f2b233'
    # 脚
    for s, (kn, ft) in zip((-1, 1), pose['legs']):
        hp = P(s * .15, 0, .74); kn = P(*kn); ft = P(*ft); cap(hp, kn, .165, .14, pants); cap(kn, tuple(np.array(ft) + (0, 0, .10)), .14, .105, pants); f = np.array(rotz((0, -1, 0), pose['yaw'])); ball(tuple(np.array(ft) + f * .07 + (0, 0, .055)), .15, shoe, (.82, .82, .62)); ball(tuple(np.array(ft) + f * .15 + (0, 0, .045)), .105, shoe, (1, 1, .75))
    # 胴
    ball(B(0, 0, .82), .285, pants, (1, .90, .80)); cap(B(0, 0, .90), B(0, 0, 1.12), .292, .245, top, ends=False); ball(B(0, 0, 1.12), .245, top); cap(B(0, 0, .885), B(0, 0, .925), .298, .298, '#15224a' if cap_ else '#6b3a20', ends=False); 
    if cap_:
        for z, r in ((.93, .292), (1.05, .272)): bpy.ops.mesh.primitive_torus_add(location=B(0, 0, z), major_radius=r - .012, minor_radius=.024, major_segments=48); fin(bpy.context.object, '#ffffff')
        for z in (.88, .99, 1.10): ball(B(-.055, -.285 + (z - .88) * .12, z), .022, '#f4c23a'); ball(B(.055, -.285 + (z - .88) * .12, z), .022, '#f4c23a')
        cap(B(-.12, -.18, 1.25), B(0, -.27, 1.12), .05, .035, '#d8402a'); cap(B(.12, -.18, 1.25), B(0, -.27, 1.12), .05, .035, '#d8402a'); ball(B(0, -.285, 1.13), .05, '#d8402a')
    else:
        ball(B(0, -.035, .92), .285, '#e8742a', (.93, .97, 1.05)); box(B(0, -.30, .90), (.20, .03, .13), '#ffd98a', (0, 0, pose['yaw']), .02); cap(B(-.13, -.17, 1.24), B(-.12, -.24, 1.05), .03, .03, '#e8742a'); cap(B(.13, -.17, 1.24), B(.12, -.24, 1.05), .03, .03, '#e8742a'); cap(B(-.12, -.10, 1.27), B(.12, -.10, 1.27), .075, .075, '#3aa06a')
    # 腕
    for s, (el, hd) in zip((-1, 1), pose['arms']):
        sh = B(s * .25, 0, 1.17); el = P(*el); hd = P(*hd); cap(sh, el, .105, .09, top); cap(el, hd, .09, .072, top if cap_ else skin); ball(hd, .11, '#ffffff' if cap_ else skin)
        if cap_ and s == pose.get('mitt', 1): ball(hd, .20, '#9a5a2a', (1, .62, 1), (0, 0, pose['yaw'])); ball(tuple(np.array(hd) + np.array(rotz((-.16, -.03, .10), pose['yaw']))), .075, '#8a4d22'); ball(tuple(np.array(hd) + np.array(rotz((0, -.10, 0), pose['yaw']))), .12, '#7a421c', (1, .4, 1), (0, 0, pose['yaw']))
    # 頭
    ball(H(0, 0, 0), .40, skin, (1.06, .98, .94)); [ball(H(s * .41, .02, -.02), .085, skin) for s in (-1, 1)]; ball(H(0, -.40, -.05), .05, '#eda878')
    ey = pose.get('hyaw', pose['yaw'])
    for s in (-1, 1): ball(H(s * .145, -.355, .035), .052, '#1a1f33', (.82, .5, 1.35), (0, 0, ey), rough=.2); ball(H(s * .145 - .012, -.388, .075), .016, '#ffffff', emit=.6); ball(H(s * .255, -.292, -.085), .062, '#f2937c', (1, .35, .7), (0, 0, ey + s * .72)); cap(H(s * .10, -.375, .155), H(s * .20, -.325, .165 + pose.get('brow', 0)), .017, .017, '#4a2c1c')
    if pose.get('yell'): ball(H(0, -.352, -.185), .078, '#7a1f1c', (1.1, .5, .95), (.35, 0, ey)); ball(H(0, -.378, -.215), .045, '#f07a6a', (1.1, .4, .5), (0, 0, ey))
    else: [cap(H(x0, -.385 + abs(x0) * .20, -.175 + 1.7 * x0 * x0), H(x1, -.385 + abs(x1) * .20, -.175 + 1.7 * x1 * x1), .015, .015, '#7a2f22') for x0, x1 in ((-.12, -.06), (-.06, 0), (0, .06), (.06, .12))]
    if cap_:
        ball(H(0, .05, .02), .405, '#5a3a24', (1.05, .96, .92)) if False else None; cap(H(0, .01, .20), H(0, .01, .31), .385, .40, '#17336f', ends=False); ball(H(0, .02, .40), .46, '#ffffff', (1, 1, .36)); ball(H(0, -.30, .20), .27, '#15224a', (1.02, .82, .13), (.30, 0, ey)); ball(H(0, -.405, .27), .062, '#f4c23a', (1, .5, 1), (0, 0, ey)); [cap(H(-.30, -.27, .215), H(0, -.41, .20), .016, .016, '#f4c23a'), cap(H(.30, -.27, .215), H(0, -.41, .20), .016, .016, '#f4c23a')]; [ball(H(s * .36, .08, .06), .12, '#4a2f1e', (.6, 1, 1.1)) for s in (-1, 1)]; ball(H(0, .16, .02), .36, '#4a2f1e', (1.02, .8, .92))
    else:
        ball(H(0, .10, .03), .40, '#6b3a20', (1.04, .88, .95)); [ball(H(s * .37, .02, -.20), .13, '#6b3a20', (.8, 1, 1.3)) for s in (-1, 1)]; cap(H(0, .02, .22), H(0, .02, .36), .37, .355, '#ffffff', ends=False); [ball(H(.20 * math.cos(a), .02 + .20 * math.sin(a), .47), .235, '#ffffff') for a in [k * math.tau / 6 for k in range(6)]]; ball(H(0, .02, .56), .24, '#ffffff'); cap(H(0, .02, .20), H(0, .02, .245), .378, .378, '#e8742a', ends=False)
        [ball(H(x, -.355 + abs(x) * .28, .215 - abs(x) * .15), .10, '#6b3a20', (1.1, .5, .62), (0, 0, ey)) for x in (-.20, -.07, .08, .21)]
    b = pose.get('bat')
    if b:  # フランスパン
        a, e = Vector(P(*b[0])), Vector(P(*b[1])); d = e - a; n = 9
        for i in range(n): t0, t1 = i / n, (i + 1) / n; r = lambda t: .035 + .075 * math.sin(math.pi * min(1, max(0, t * .94 + .03))) ** .55; cap(tuple(a + d * t0), tuple(a + d * t1), r(t0), r(t1), '#d08a3c' if i % 2 else '#dc9a4a', rough=.55)
        up = d.normalized().cross(Vector((0, 1, 0))).normalized(); sd = Vector((0, -1, 0))
        for i in range(2, 8): c = a + d * (i / 9 + .05); o = c + sd * .088; cap(tuple(o - d.normalized() * .05 - up * .05), tuple(o + d.normalized() * .05 + up * .05), .017, .017, '#f7dca4', rough=.7)
    if pose.get('ball'): p = P(*pose['ball']); ball(p, .085, '#ffffff')
def outline(src, w, out, q=86):
    """白と紺のふちどりを付けて、シールのような見た目にする"""
    im = Image.open(src).convert('RGBA'); a = np.array(im).astype('f'); al = a[:, :, 3] / 255; k = int(w * 2) | 1; m = Image.fromarray((al * 255).astype('u1')); d1 = np.array(m.filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.GaussianBlur(.8))).astype('f') / 255
    col = np.array(lin('#101c3c')) ** (1 / 2.2) * 255; o = np.zeros_like(a); o[:, :, :3] = a[:, :, :3] * al[:, :, None] + col * (1 - al[:, :, None]); o[:, :, 3] = np.maximum(d1, al) * 255; im = Image.fromarray(np.clip(o, 0, 255).astype('u1')); return im
R_ = math.radians
PIT = [ # 投手: 画面の左、右を向く
    dict(yaw=R_(38), hyaw=R_(24), legs=[((-.17, -.02, .40), (-.18, 0, 0)), ((.17, -.02, .40), (.18, 0, 0))], arms=[((-.36, -.14, .98), (-.08, -.34, 1.08)), ((.36, -.14, .98), (.06, -.36, 1.10))]),
    dict(yaw=R_(20), hyaw=R_(34), lean=(-.05, .02), legs=[((-.16, 0, .40), (-.17, 0, 0)), ((.30, -.26, .86), (.26, -.18, .50))], arms=[((-.40, -.05, 1.0), (-.10, -.28, 1.18)), ((.38, -.10, 1.05), (.04, -.32, 1.20))], brow=-.02),
    dict(yaw=R_(12), hyaw=R_(48), lean=(-.10, 0), legs=[((-.22, 0, .40), (-.32, .04, 0)), ((.52, -.08, .52), (.72, -.10, .22))], arms=[((-.56, .06, 1.16), (-.70, .08, 1.52)), ((.56, -.06, 1.18), (.86, -.12, 1.20))], ball=(-.74, .04, 1.66), brow=-.04),
    dict(yaw=R_(40), hyaw=R_(52), lean=(.12, -.10), legs=[((-.34, .10, .36), (-.62, .28, .04)), ((.34, -.30, .44), (.40, -.42, 0))], arms=[((-.22, -.26, 1.42), (.02, -.58, 1.52)), ((.46, .06, 1.08), (.40, -.10, .84))], ball=(.04, -.70, 1.58), brow=-.05, yell=1),
    dict(yaw=R_(58), hyaw=R_(56), lean=(.10, -.26), hz=-.14, legs=[((-.26, .26, .50), (-.34, .66, .42)), ((.20, -.34, .42), (.20, -.46, 0))], arms=[((-.16, -.42, .98), (.22, -.52, .62)), ((.48, .10, 1.02), (.52, .30, .84))], brow=-.03)]
BAT = [ # 打者: 画面の右、左を向く
    dict(yaw=R_(-22), hyaw=R_(-42), legs=[((-.26, -.10, .40), (-.30, 0, 0)), ((.26, -.10, .40), (.30, 0, 0))], arms=[((-.20, -.30, 1.10), (.30, -.24, 1.30)), ((.50, -.02, 1.12), (.36, -.18, 1.38))], bat=((.29, -.24, 1.24), (.86, .10, 2.32)), brow=-.03),
    dict(yaw=R_(-10), hyaw=R_(-44), lean=(.06, 0), legs=[((-.28, -.22, .56), (-.34, -.06, .22)), ((.24, -.10, .40), (.28, 0, 0))], arms=[((-.10, -.32, 1.12), (.40, -.18, 1.34)), ((.56, .04, 1.14), (.46, -.10, 1.42))], bat=((.39, -.18, 1.28), (1.06, .22, 2.24)), brow=-.05),
    dict(yaw=R_(-44), hyaw=R_(-46), lean=(-.04, -.04), legs=[((-.32, -.14, .40), (-.46, -.04, 0)), ((.20, -.16, .42), (.30, .02, .04))], arms=[((-.22, -.40, 1.06), (.10, -.52, 1.02)), ((.36, -.22, 1.04), (.18, -.50, 1.08))], bat=((.12, -.50, 1.04), (.92, -.62, 1.30)), brow=-.06, yell=1),
    dict(yaw=R_(-66), hyaw=R_(-52), lean=(-.02, -.08), legs=[((-.28, -.20, .40), (-.42, -.16, 0)), ((.18, -.02, .40), (.26, .16, .05))], arms=[((-.36, -.34, 1.04), (-.14, -.62, 1.02)), ((.20, -.38, 1.04), (-.02, -.62, 1.06))], bat=((-.06, -.60, 1.03), (-.34, -1.42, 1.12)), brow=-.06, yell=1),
    dict(yaw=R_(-88), hyaw=R_(-50), lean=(0, -.04), legs=[((-.28, -.18, .40), (-.42, -.18, 0)), ((.16, .06, .40), (.26, .26, .06))], arms=[((-.48, -.10, 1.18), (-.44, .10, 1.46)), ((-.02, -.36, 1.20), (-.38, -.06, 1.48))], bat=((-.42, .04, 1.44), (-.10, .74, 2.10)), brow=.02)]
def strip(kind, poses, name, ch, n):
    ims = []
    for i, p in enumerate(poses):
        reset(760, 800); person(kind, p); cx = -.22 if kind == 'chef' else .08; camera((cx, -9, 1.55), (cx, 0, 1.22), ortho=2.95); shot(TMP); ims.append(outline(TMP, 5, None)); print(name, i, flush=True)
    w, h = 380, 400; sh = Image.new('RGBA', (w * len(ims), h)); [sh.paste(im.resize((w, h), Image.LANCZOS), (i * w, 0)) for i, im in enumerate(ims)]; sh.save(f'{OUT}/{name}.webp', quality=84, method=6, exact=False); print(sh.size, os.path.getsize(f'{OUT}/{name}.webp'))
def stadium():
    s = reset(1920, 1200, 4.6, .9, False); rng = np.random.default_rng(3)
    nt = s.world.node_tree; tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); cr = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], cr.inputs[0]); nt.links.new(cr.outputs[0], nt.nodes['Background'].inputs[0]); e = cr.color_ramp.elements; e[0].position = 0; e[0].color = (*lin('#bfe9ff'), 1); e[1].position = .42; e[1].color = (*lin('#2a8df0'), 1)
    # 芝(しま模様)と土
    for k in range(18): bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 1.8 + k * 1.75, -.01)); o = bpy.context.object; o.scale = (90, 1.75, 1); fin(o, '#5cc04a' if k % 2 else '#4bae3e', rough=.9)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -4.6, -.012)); o = bpy.context.object; o.scale = (90, 11.5, 1); fin(o, '#d9a566', rough=.95); bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 1.02, .0)); o = bpy.context.object; o.scale = (90, .14, 1); fin(o, '#ffffff', rough=.9)
    # フェンスと広告
    box((0, 26, 1.5), (80, .5, 3.0), '#17509a', bev=0); box((0, 25.7, 3.08), (80, .3, .2), '#ffd23a', bev=0); SG = json.load(open(TEX + '/signs.json')); im = bpy.data.images.load(TEX + '/signs.png')
    def ad(k, x, y, z, w, h):
        a, b, c, d = SG[k]; m = bpy.data.materials.new(k); m.use_nodes = True; N = m.node_tree; t = N.nodes.new('ShaderNodeTexImage'); t.image = im; p = next(n for n in N.nodes if n.type == 'BSDF_PRINCIPLED'); N.links.new(t.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .8; bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, z), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (w, h, 1); o.data.materials.append(m); u0, u1, v0, v1 = (a + 2) / 4096, (a + c - 2) / 4096, 1 - (b + d - 2) / 2048, 1 - (b + 2) / 2048
        for l, uv in zip(o.data.uv_layers.active.data, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))): l.uv = uv
    for i, k in enumerate(('h2', 'h8', 'h0', 'h3', 'h1', 'h7')): ad(k, -21.5 + i * 8.6, 25.7, 1.55, 7.6, 1.9)
    # 観客席
    cols = ['#ff5a4a', '#ffd23a', '#ffffff', '#3aa0ff', '#ff9a3a', '#59d08a', '#f7c9a0']
    for r in range(9):
        y, z = 27.2 + r * 1.1, 3.2 + r * .78; box((0, y + .3, z - .55), (90, 1.2, 1.0), '#c9d2de' if r % 2 else '#b3bfd0', bev=0)
        pts = [(x, y + rng.uniform(-.1, .1), z + .38 + rng.uniform(-.05, .08)) for x in np.arange(-31, 31, .66) if rng.random() < .82]
        for q in range(7):
            sel = [p for p in pts if hash((round(p[0], 3), r)) % 7 == q]
            if not sel: continue
            me = bpy.data.meshes.new('pt'); bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=7, radius=.24, location=(0, 0, -50)); src = bpy.context.object; vs = np.array([v.co for v in src.data.vertices]); fs = [tuple(p.vertices) for p in src.data.polygons]; V = []; F = []; Vh = []
            for p in sel: b = len(V); V += [tuple(v * (1, .8, 1.25) + np.array(p)) for v in vs]; F += [tuple(b + i for i in f) for f in fs]
            me.from_pydata(V, [], F); o = bpy.data.objects.new('pt', me); s.collection.objects.link(o); fin(o, cols[q], rough=.8); me2 = me.copy(); o2 = bpy.data.objects.new('hd', me2); 
            me2 = bpy.data.meshes.new('hd'); V = [tuple(v * (.62, .62, .62) + np.array(p) + (0, -.02, .42)) for p in sel for v in vs]; me2.from_pydata(V, [], F); o2 = bpy.data.objects.new('hd', me2); s.collection.objects.link(o2); fin(o2, '#f3c49a' if q % 2 else '#7a4a2c', rough=.8)
    box((0, 38.5, 10.6), (90, .5, 1.4), '#17509a', bev=0); [box((x, 39, 11.9), (.08, .08, 3.6), '#ffffff', bev=0) for x in np.arange(-30, 31, 5)]; FL = ['#ff5a4a', '#ffd23a', '#3aa0ff', '#59d08a', '#ffffff']; [box((x + .62, 39, 13.2 + .06 * math.sin(i)), (1.2, .05, .8), FL[i % 5], (0, R_(6 * math.sin(i * 2)), 0), bev=0) for i, x in enumerate(np.arange(-30, 31, 5))]
    for x in (-21, 21): box((x, 42, 11), (.7, .7, 22), '#e8edf2', bev=0); box((x, 41.8, 21.5), (6.2, .5, 3.6), '#dfe6ee', bev=.1); [ball((x - 2.3 + i * 1.15, 41.4, 20.5 + j * 1.05), .40, '#fffbe0', (1, .5, 1), emit=1.2) for i in range(5) for j in range(3)]
    for cx, cy, cz, k in ((-17, 90, 33, 1.3), (12, 100, 40, 1.7), (34, 95, 30, 1.2), (-40, 98, 40, 1.4)): [ball((cx + dx * k, cy, cz + dz * k), r * k, '#ffffff', (1.25, .6, .8), emit=.55, rough=1) for dx, dz, r in ((-4, 0, 2.6), (-1.4, 1.2, 3.3), (1.8, .9, 3.0), (4.6, 0, 2.3), (0, -.5, 3))]
    # マウンドと打席
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=2.6, location=(-5.2, -1.6, -.02)); o = bpy.context.object; o.scale = (1, .55, .12); fin(o, '#c98f50', rough=.95); box((-5.2, -1.7, .30), (.8, .2, .05), '#ffffff', bev=0); [box((x, y, .004), (sx, sy, .012), '#ffffff', bev=0) for x, y, sx, sy in ((5.4, -.7, 3.4, .1), (5.4, -2.9, 3.4, .1), (3.75, -1.8, .1, 2.2), (7.05, -1.8, .1, 2.2))]; box((3.1, -1.8, .01), (.55, .5, .02), '#ffffff', bev=0)
    camera((0, -20, 3.6), (0, 0, 4.05), lens=43); shot(TMP); im = Image.open(TMP).convert('RGB'); im.save(OUT + '/ld_bg.webp', quality=80, method=6); print('bg', im.size, os.path.getsize(OUT + '/ld_bg.webp'))
if WHAT in ('bg', 'all'): stadium()
if WHAT in ('p', 'all'): strip('cap', PIT, 'ld_p', 1, 5)
if WHAT in ('b', 'all'): strip('chef', BAT, 'ld_b', 1, 5)
os.path.exists(TMP) and os.remove(TMP)

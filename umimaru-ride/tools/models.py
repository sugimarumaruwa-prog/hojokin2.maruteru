"""主役の小舟と人、ドローン、パン、ボトル、髪の人、船、塔の上を作り、色と影を1枚の絵に焼く。
使い方: python models.py <名前> <出力> <字体のフォルダ>。前は +Y、上は +Z(Blender)。ゲームでは x右 y上 z手前"""
import sys, math, random, json, numpy as np
from kit import *
from mathutils import Vector, noise as mn
NAME, OUT, TTF = sys.argv[1:4]; R = random.Random(11); P = math.pi
PARTS = {}
def part(o, k): PARTS[o.name] = k; return o
def sub(o, n=2): m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; return o
def sph(m, loc, r, sc=(1, 1, 1), rot=(0, 0, 0), s=20): o = prim('uv_sphere', m, radius=1, segments=s, ring_count=s // 2, location=loc, rotation=rot); o.scale = tuple(r * c for c in sc); return o
def text(s, size, m, loc, rot, font='mochiy', ex=.004, align='CENTER'):
    c = V.curves.new('tx', 'FONT'); c.body = s; c.font = V.fonts.load(f'{TTF}/{font}.ttf'); c.size = size; c.extrude = ex; c.align_x = align; c.align_y = 'CENTER'; c.resolution_u = 2; o = V.objects.new('tx', c); o.location = loc; o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o); c.materials.append(m); return o
def loft(rings, m, close=True, cap=True, smooth=True):
    n = len(rings[0]); v = [p for r in rings for p in r]; f = []
    for i in range(len(rings) - 1):
        for j in range(n if close else n - 1): a, b = i * n + j, i * n + (j + 1) % n; f.append((a, b, b + n, a + n))
    if cap: f += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return obj('lo', v, f, m, smooth)
def woodm(c1, c2, ax=1, nm='wd'): s = [9, 9, 9]; s[ax] = .8; return mat(nm, lambda n: n.end(n.mix(n.noise(3, 7, .62, n.pos(tuple(s))), hx(c1), hx(c2)), .5, n.noise(3, 6, .6, n.pos(tuple(s))), .3, .01))
def skinm(c='#f0b48c'): return flat('skin', hx(c), .55, sss=.25)
def hull(L, B, D, m_side, m_top, sheer=.22, trans=.72, thick=.05, seg=22, flare=.1):
    """舟の外板。前が尖り、後ろは平ら"""
    out, inn = [], []
    for i in range(seg + 1):
        t = i / seg; y = -L / 2 + L * t; w = B / 2 * (trans + (1 - trans) * math.sin(min(t / .5, 1) * P / 2)) if t < .5 else B / 2 * math.cos(((t - .5) / .5) ** 1.9 * P / 2) ** .8; w = max(w, .012); zt = D + sheer * (max(0, t - .35) / .65) ** 2 + .03 * (1 - t); zb = .10 * (max(0, t - .7) / .3) ** 2 * D * 3
        ring = lambda w, zb, zt: [(w * math.sin(a) ** .62 * (1 + flare * (k / 8)), y, zb + (zt - zb) * (1 - math.cos(a))) for k, a in enumerate(P / 2 * q / 8 for q in range(9))]
        r = ring(w, zb, zt); out.append([(-x, yy, z) for x, yy, z in r[::-1]] + r[1:]); q = ring(max(w - thick, .004), zb + thick, zt); inn.append([(-x, min(yy, L / 2 - .06), z) for x, yy, z in q[::-1]] + [(x, min(yy, L / 2 - .06), z) for x, yy, z in q[1:]])
    a = loft([r[::-1] for r in out], m_side, False, False); b = loft(inn, m_top, False, False); n = len(out[0]); v, f = [], []
    for i in range(seg + 1): v += [out[i][0], inn[i][0], out[i][-1], inn[i][-1]]
    for i in range(seg): o = i * 4; f += [(o, o + 1, o + 5, o + 4), (o + 2, o + 6, o + 7, o + 3)]
    rim = obj('rim', v, f, m_top); tr = obj('tr', out[0], [tuple(range(n))], m_side); ti = obj('ti', [(x, y + .05, z) for x, y, z in inn[0]], [tuple(range(n))[::-1]], m_top); return [a, b, rim, tr, ti], out
S = reset(48); world((.86, .92, 1), .95); sun((math.radians(32), math.radians(14), 0), 2.0, .6); SIZE = 1024; SMOOTH = 40
def person(pose, shirt, hair, hairc, girl=True):
    sk = skinm('#eab08a' if girl else '#d99a70'); sh = flat('sh', hx(shirt), .8); pn = flat('pn', hx('#27486b' if girl else '#e8dcc2'), .8); wh = flat('wh', hx('#ffffff'), .4); bk = flat('bk', hx('#2a1a16'), .4); mo = flat('mo', hx('#9b2f35'), .6)
    for s in (-1, 1): tube([(s * .10, 0, .62), (s * .13, .02, .34), (s * .13, 0, .06)], .068, sk, radii=(1.25, 1, .8)); sph(sk, (s * .13, -.05, .035), .1, (.62, 1.15, .42)); tube([(s * .09, 0, .74), (s * .12, 0, .48)], .105, pn)
    sub(loft([[(math.cos(a) * w, math.sin(a) * w * .68, z) for a in [2 * P * i / 14 for i in range(14)]] for z, w in ((.66, .17), (.74, .185), (.88, .155), (1.02, .18), (1.12, .165), (1.17, .07))], sh), 1); sph(sk, (0, 0, 1.2), .065, (1, 1, 1.3))
    hd = (0, -.01, 1.43); sph(sk, hd, .2, (.95, .92, 1.05), s=28); [sph(sk, (s * .19, 0, 1.42), .045, (.5, .8, 1)) for s in (-1, 1)]
    up = pose == 'B'
    if up: arms = [[(.17, 0, 1.08), (.36, -.03, 1.2), (.47, -.04, 1.52)], [(-.17, 0, 1.08), (-.38, -.03, 1.16), (-.5, -.05, 1.47)]]
    else: arms = [[(s * .17, 0, 1.08), (s * .40, -.06, 1.12), (s * .25, -.08, 1.48)] for s in (1, -1)]
    for a in arms: tube(a, .05, sk, radii=(1.1, 1, .85)); sph(sk, a[2], .065); tube([a[0], tuple(a[0][i] * .55 + a[1][i] * .45 for i in range(3))], .075, sh)
    fy = -.185
    for s in (-1, 1):
        if up: tube([(s * .125, fy, 1.43), (s * .085, fy - .018, 1.472), (s * .045, fy - .01, 1.43)], .011, bk)  # にっこり
        else: tube([(s * .125, fy, 1.47), (s * .05, fy - .01, 1.435)], .011, bk); tube([(s * .125, fy, 1.40), (s * .05, fy - .01, 1.435)], .011, bk)  # ぎゅっと閉じた目
        tube([(s * .14, fy + .01, 1.515 if up else 1.50), (s * .05, fy - .012, 1.535 if up else 1.545)], .011, hair); sph(flat('ck', hx('#f08a78'), .7), (s * .125, fy + .028, 1.375), .034, (1, .35, .7))
    if up: o = sph(mo, (0, fy - .002, 1.345), .06, (1, .3, .8)); sph(wh, (0, fy - .012, 1.368), .045, (1, .25, .3))
    else: tube([(-.06, fy + .002, 1.325), (-.03, fy - .006, 1.35), (0, fy - .006, 1.33), (.03, fy - .006, 1.35), (.06, fy + .002, 1.325)], .011, bk)
    sph(sk, (0, fy - .02, 1.40), .018)
    bef = set(V.objects)
    cap_ = sph(hair, (0, .035, 1.475), .212, (1, .95, .98), s=24)
    if pose == 'A':  # ガシガシ: あちこちへはねる束
        for i in range(150):
            a = R.uniform(0, 2 * P); e = R.uniform(-.55, 1.5); d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            if d.y < -.35 and e < .75: continue
            p = Vector((0, .03, 1.46)) + d * .17; L = R.uniform(.22, .42) * (1.15 if e < .2 and girl else .85); pts = []; side = d.cross(Vector((0, 0, 1))).normalized(); ph = R.uniform(0, 6); k = R.uniform(.03, .055)
            for j in range(6): t = j / 5; pts.append(tuple(p + d * L * t + side * math.sin(ph + t * 9) * k + Vector((0, 0, 1)) * (math.cos(ph + t * 9) * k - .12 * t * t)))
            tube(pts, .021, hairc[i % 3], 4, radii=(1, 1, .9, .75, .5, .12)).data.resolution_u = 2
    else:  # トゥルトゥル: なめらかに流れる面
        n, L = (22, .78) if girl else (18, .30)
        rows = []
        for j in range(12):
            t = j / 11; row = []
            for i in range(n + 1):
                u = i / n; a = -P * .17 + u * P * 1.34; r = .222 + .05 * math.sin(t * P * .9) * t + .035 * t; z = 1.53 - t * L - .05 * math.cos(a * 2) * t; row.append((math.cos(a) * r * (1 + .05 * math.sin(i * 2.4)), .03 + math.sin(a) * r * .95, z))
            rows.append(row)
        sub(loft(rows, hair, False, False), 1)
        for s in (-1, 1):
            for q in range(4): x = s * (.03 + q * .045); tube([(s * .02, -.1, 1.655), (x * 1.15, -.185, 1.60), (s * (.13 + q * .02), -.17 + q * .012, 1.50), (s * (.19 + q * .006), -.07 + q * .01, 1.36 if girl else 1.44)], .030, hair, radii=(.7, 1.2, 1, .3))
    [part(o, 1) for o in V.objects if o not in bef]  # 髪だけ別にゆらす
def hairmat(c1, c2, shine): return mat('hair', lambda n: n.end(n.mix(n.m('MULTIPLY', n.m('MULTIPLY', n.ramp(n.xyz()[2], 1.49, 1.535), n.m('SUBTRACT', 1, n.ramp(n.xyz()[2], 1.535, 1.58))), shine), n.mix(n.noise(3, 6, .6, n.pos((14, 14, .6))), hx(c1), hx(c2)), (1, .93, .8)), .35))
if NAME == 'hero':
    w1 = woodm('#a8662f', '#dca05c'); nv = flat('nv', hx('#1e3f6e'), .45, coat=.5); wh = flat('wh', hx('#fbf7ee'), .4, coat=.5); og = flat('og', hx('#f2622a'), .45, coat=.4); sk = skinm()
    def side(n): z = n.xyz()[2]; lap = n.m('FRACT', n.m('MULTIPLY', z, 7.5)); c = n.mix(n.ramp(z, .255, .262), hx('#1e3f6e'), n.mix(n.ramp(z, .405, .412), hx('#fbf7ee'), hx('#f2622a'))); n.end(n.mix(n.m('MULTIPLY', n.ramp(lap, .86, 1.), .45), c, (.02, .02, .03)), .4, lap, .25, .02, coat=.5)
    hl, out = hull(2.7, 1.3, .5, mat('side', side), w1, .30, .78)
    for i in range(6): y = -.95 + i * .32; box(-.5, .5, y, y + .28, .12, .14, w1)
    box(-.56, .56, -1.14, -.86, .36, .41, w1, .01); box(-.54, .54, .62, .86, .40, .45, w1, .01)
    for s in (-1, 1): tube([(r[0][0] * 1 if s < 0 else r[-1][0], r[0][1], r[0][2] + .012) for r in out[::3]], .032, w1)
    text('うみまる号', .2, flat('tx', hx('#1e3f6e'), .5), (0, -1.362, .335), (P / 2, 0, 0)); t = V.objects[-1]
    for s in (-1, 1): tube([(s * .64, -.15, .5), (s * .74, -.15, .36)], .012, flat('rp', hx('#e8dcc0'))); prim('torus', og, major_radius=.1, minor_radius=.04, location=(s * .735, -.15, .28), rotation=(0, P / 2, 0))
    B = [o for o in V.objects if o.type in ('MESH', 'CURVE', 'FONT')]; [part(o, 0) for o in B]; n0 = set(V.objects)
    # 体: 青と白のしま、オレンジの救命胴衣、短パン、長ぐつ
    def stripe(n): z = n.xyz()[2]; n.end(n.mix(n.ramp(n.m('SINE', n.m('MULTIPLY', z, 92)), -.1, .1), hx('#fbf7ee'), hx('#2b568c')), .8)
    st = mat('st', stripe); z0 = .14; pn = flat('pn', hx('#284a78'), .85); bt = flat('bt', hx('#f6c12f'), .4, coat=.4)
    for s in (-1, 1):
        tube([(s * .13, -.02, z0 + .50), (s * .23, .07, z0 + .30), (s * .22, -.02, z0 + .08)], .095, sk, radii=(1.1, 1, .8)); tube([(s * .11, -.02, z0 + .52), (s * .20, .05, z0 + .34)], .135, pn, radii=(1.1, 1)); tube([(s * .225, -.01, z0 + .21), (s * .22, -.02, z0 + .05)], .108, bt); sph(bt, (s * .225, .05, z0 + .05), .115, (.9, 1.45, .62))
    sub(loft([[(math.cos(a) * w, math.sin(a) * w * .78 - .02, z0 + z) for a in [2 * P * i / 16 for i in range(16)]] for z, w in ((.42, .16), (.50, .215), (.62, .225), (.78, .22), (.90, .17), (.95, .08))], st), 1)
    sub(loft([[(math.cos(a) * w, math.sin(a) * w * .82 - .02, z0 + z) for a in [2 * P * i / 16 for i in range(16)]] for z, w in ((.53, .245), (.56, .268), (.70, .272), (.84, .25), (.91, .19), (.92, .12))], og), 1)
    for zz in (.62, .76): prim('torus', nv, major_radius=.262, minor_radius=.02, location=(0, -.02, z0 + zz)).scale = (1, .83, 1)
    text('海', .2, flat('tw', hx('#ffffff'), .6), (0, -.262, z0 + .69), (P / 2, 0, 0), 'dela', .008)
    [part(o, 1) for o in V.objects if o not in n0]; n1 = set(V.objects); hz = z0 + 1.20
    sph(sk, (0, 0, hz), .27, (1, .95, .96), s=32); [sph(sk, (s * .262, .0, hz - .02), .06, (.55, .9, 1.1)) for s in (-1, 1)]; hr = mat('hr', lambda n: n.end(n.mix(n.noise(5, 5, .6, n.pos((10, 10, 1))), hx('#3a2016'), hx('#6a3d22')), .5)); sph(hr, (0, -.035, hz + .03), .278, (1.0, .95, .93), s=28)
    for i in range(26): a = P + P * (i + .5) / 26; x, y = math.cos(a), math.sin(a); tube([(x * .25, y * .24 - .03, hz + .08), (x * .285, y * .275 - .03, hz - .07), (x * (.27 + .03 * (i % 2)), y * .285 - .04, hz - .18 - .05 * R.random())], .038, hr, 4, radii=(1, 1, .15))
    sph(wh, (0, -.02, hz + .215), .29, (1.06, 1.04, .44), s=32); o = prim('cylinder', nv, radius=.262, depth=.10, location=(0, -.01, hz + .135), vertices=40); o.scale = (1, .97, 1); prim('torus', flat('gd', hx('#e9b93c'), .35, metal=.3), major_radius=.262, minor_radius=.014, location=(0, -.01, hz + .175)).scale = (1, .97, 1)
    o = sph(nv, (0, .22, hz + .10), .22, (1, .8, .12), (math.radians(-14), 0, 0))
    for s in (-1, 1): sph(flat('ey', (.02, .015, .015), .2), (s * .1, .245, hz + .0), .038, (.8, .4, 1.15)); sph(flat('ck', hx('#f08a78'), .7), (s * .165, .2, hz - .075), .045, (1, .4, .7))
    sph(flat('mt', hx('#9b2f35'), .6), (0, .255, hz - .09), .05, (1, .3, .6)); [part(o, 2) for o in V.objects if o not in n1]
    for s, k in ((-1, 3), (1, 4)):
        n2 = set(V.objects); a = [(s * .2, -.02, z0 + .84), (s * .42, -.01, z0 + .86), (s * .62, .02, z0 + .92)]; tube(a[:2], .082, st); tube(a, .062, sk, radii=(1, 1, .9)); sph(sk, (s * .66, .02, z0 + .935), .08, (1.1, .8, .8)); sph(sk, (s * .665, .075, z0 + .965), .032); [part(o, k) for o in V.objects if o not in n2]
elif NAME == 'drone':
    SIZE = 512; wh = flat('wh', hx('#f7f8f8'), .35, coat=.6); dk = flat('dk', hx('#22303c'), .4); og = flat('og', hx('#f2622a'), .4, coat=.5); sub(loft([[(math.cos(a) * w * .8, math.sin(a) * w, z) for a in [2 * P * i / 16 for i in range(16)]] for z, w in ((-.10, .12), (-.07, .2), (.0, .26), (.07, .22), (.11, .12))], wh), 1); prim('torus', og, major_radius=.235, minor_radius=.022, location=(0, 0, .012)).scale = (.82, 1.02, 1); sph(dk, (0, .23, -.03), .07); sph(flat('ln', (.02, .05, .09), .1), (0, .285, -.03), .04)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * .44, sy * .40, .07); tube([(sx * .13, sy * .13, .03), (c[0], c[1], .05)], .035, dk, radii=(1.2, .8)); prim('cylinder', dk, radius=.05, depth=.11, location=(c[0], c[1], .07), vertices=14); prim('torus', og if sy < 0 else wh, major_radius=.315, minor_radius=.022, location=c, major_segments=32, minor_segments=8); box(c[0] - .31, c[0] + .31, c[1] - .01, c[1] + .01, .05, .075, dk)
        tube([(sx * .12, .12, -.07), (sx * .2, .14, -.24), (sx * .2, -.14, -.24), (sx * .12, -.12, -.07)], .014, dk)
elif NAME in ('focaccia', 'batard', 'campagne', 'bun'):
    def crust(n, dark, light, flour=0., cut=None):
        c = n.mix(n.ramp(n.noise(1.6, 7, .6), .3, .72), hx(dark), hx(light)); c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(7, 8, .7), .5, .75), .5), c, tuple(v * .5 for v in hx(dark)))
        nz = n.add('SeparateXYZ'); g = n.add('NewGeometry'); n.link(g.outputs['Normal'], nz.inputs[0]); c = n.mix(n.m('MULTIPLY', n.ramp(nz.outputs[2], .35, -.5), .55), c, hx('#f0cf98'))
        if flour: c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(5, 9, .75), .5, .62), flour), c, hx('#f7ead2'))
        n.end(c, .42, n.noise(9, 8, .65), .5, .03, sss=.12, coat=.25)
    crumb = mat('crumb', lambda n: n.end(n.mix(n.ramp(n.vor(9), .1, .5), hx('#d9a662'), hx('#fbe6bd')), .8, n.vor(12), -.6, .04, sss=.2))
    if NAME == 'focaccia':
        W, L = 3.6, 2.7; m = mat('fo', lambda n: crust(n, '#b9702a', '#f0bd62')); nx, ny = 64, 48; dim = []
        for j in range(6):
            for i in range(8): dim.append((-W / 2 + .35 + (i + .5 * (j % 2)) * .41 + R.uniform(-.05, .05), -L / 2 + .3 + j * .42 + R.uniform(-.05, .05), R.uniform(.11, .15)))
        def hgt(x, y):
            e = min(1, (1 - abs(2 * x / W) ** 7) * (1 - abs(2 * y / L) ** 7) * 1.5); h = .42 * max(0, e) ** .36 + .07 * mn.noise(Vector((x * 1.3, y * 1.3, 0))) * e
            for a, b, r in dim: d = math.hypot(x - a, y - b); h -= .17 * math.exp(-(d / r) ** 2) * (e > .3)
            return h
        v = [(-W / 2 + W * i / nx, -L / 2 + L * j / ny, 0) for j in range(ny + 1) for i in range(nx + 1)]; v = [(x, y, hgt(x, y)) for x, y, _ in v]; f = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]; obj('fo', v, f, m, True); obj('bt', [(x, y, -.02) for x, y in ((-W / 2, -L / 2), (-W / 2, L / 2), (W / 2, L / 2), (W / 2, -L / 2))], [(0, 1, 2, 3)], crumb)
        gr = flat('gr', hx('#4f6b2c'), .6); tm = flat('tm', hx('#d8352a'), .25, coat=.8); sl = flat('sl', (1, 1, 1), .3); ol = flat('ol', hx('#3a2b3a'), .25, coat=.8)
        for i, (a, b, r) in enumerate(dim):
            z = hgt(a, b)
            if i % 5 == 0: sph(tm, (a, b, z + .10), .155, (1, 1, .62), s=18); sph(flat('ti', hx('#f2744a'), .3), (a, b, z + .155), .118, (1, 1, .45), s=14)
            elif i % 5 == 2: prim('torus', ol, major_radius=.085, minor_radius=.04, location=(a, b, z + .09), major_segments=16, minor_segments=8)
        for i in range(16):
            x, y = R.uniform(-W * .42, W * .42), R.uniform(-L * .4, L * .4); a = R.uniform(0, P); d = (math.cos(a), math.sin(a)); z = hgt(x, y) + .05; tube([(x - d[0] * .22, y - d[1] * .22, z), (x, y, z + .03), (x + d[0] * .22, y + d[1] * .22, z)], .014, gr, 4)
            for k in range(11): t = -.2 + k * .04; s = 1 if k % 2 else -1; tube([(x + d[0] * t, y + d[1] * t, z + .015), (x + d[0] * (t + .05) - d[1] * s * .085, y + d[1] * (t + .05) + d[0] * s * .085, z + .05)], .011, gr, 4)
        for i in range(70): x, y = R.uniform(-W * .45, W * .45), R.uniform(-L * .45, L * .45); o = box(-.018, .018, -.018, .018, -.012, .022, sl); o.location = (x, y, hgt(x, y) + .01); o.rotation_euler = (R.random(), R.random(), R.random())
    elif NAME == 'batard':
        m = mat('ba', lambda n: crust(n, '#8a4a1a', '#dc9a48', .55)); L = 4.2; rings = []
        for i in range(61):
            t = i / 60; x = -L / 2 + L * t; r = .78 * max(0, 1 - abs(2 * t - 1) ** 2.6) ** .5 + .01; rg = []
            for j in range(40):
                a = 2 * P * j / 40; y, z = math.cos(a) * r, math.sin(a) * r * .88; k = 1 + .035 * mn.noise(Vector((x * 1.5, y * 2, z * 2)))
                if z > 0: q = (x + y * .9) / .86 + .5; d = (q - math.floor(q) - .5) * .86; k += (.085 * math.exp(-((d - .11) / .075) ** 2) - .15 * math.exp(-(d / .085) ** 2)) * min(1, z / r * 1.6) * (abs(2 * t - 1) < .84)
                rg.append((x, y * k, z * k + .62))
            rings.append(rg)
        loft(rings, m)
        def cutm(n): x, y, z = n.xyz(); q = n.m('FRACT', n.m('ADD', n.m('DIVIDE', n.m('ADD', x, n.m('MULTIPLY', y, .9)), .86), .5)); d = n.m('ABSOLUTE', n.m('SUBTRACT', q, .5)); k = n.m('MULTIPLY', n.m('SUBTRACT', 1, n.ramp(d, .07, .13)), n.ramp(z, .8, 1.05)); return k
        def both(n):
            k = n.m('MULTIPLY', cutm(n), n.m('SUBTRACT', 1, n.ramp(n.m('ABSOLUTE', n.xyz()[0]), 1.7, 1.8))); c = n.mix(n.ramp(n.noise(1.6, 7, .6), .3, .72), hx('#8a4a1a'), hx('#dc9a48')); c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(7, 8, .7), .5, .75), .45), c, hx('#54290c')); c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(5, 9, .75), .5, .62), .5), c, hx('#f7ead2')); c = n.mix(k, c, n.mix(n.ramp(n.noise(9, 6), .3, .7), hx('#e8b36a'), hx('#fbe3b4'))); n.end(c, .5, n.noise(9, 8, .65), .5, .03, sss=.12)
        V.objects[0].data.materials.clear(); V.objects[0].data.materials.append(mat('bb', both))
    else:
        big = NAME == 'campagne'; r0 = 1.35 if big else .42; SIZE = 768 if big else 256
        def cm(n):
            x, y, z = n.xyz(); c = n.mix(n.ramp(n.noise(1.6 if big else 4, 7, .6), .3, .72), hx('#8f4d1c' if big else '#b9651f'), hx('#dd9c4c' if big else '#f2b75c'))
            if big:
                c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(4, 9, .75), .44, .6), .75), c, hx('#f7ead2')); d = n.m('MINIMUM', n.m('ABSOLUTE', x), n.m('ABSOLUTE', y)); far = n.m('MAXIMUM', n.m('ABSOLUTE', x), n.m('ABSOLUTE', y)); k = n.m('MULTIPLY', n.m('SUBTRACT', 1, n.ramp(d, .07, .13)), n.m('SUBTRACT', 1, n.ramp(far, .8, .95))); c = n.mix(n.m('MULTIPLY', k, n.ramp(z, .5, .7)), c, hx('#f6d9a4'))
            n.end(c, .35, n.noise(8, 8), .4, .03, sss=.12, coat=.4)
        o = prim('uv_sphere', mat('cm', cm), radius=1, segments=40 if big else 20, ring_count=20 if big else 10)
        for q in o.data.vertices: p = q.co; k = 1 + .03 * mn.noise(p * 2); z = p.z * (.66 if p.z > 0 else .32); cut = math.exp(-(min(abs(p.x), abs(p.y)) / .075) ** 2) * (max(abs(p.x), abs(p.y)) < .68) * .09 if big and p.z > .3 else 0; q.co = (p.x * r0 * k, p.y * r0 * k, (z - cut) * r0 * k + r0 * .32)
elif NAME == 'bottle':
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (1024, 1400), '#ffffff'); d = ImageDraw.Draw(im)
    for y in range(1400): k = max(0, (y - 620) / 780); d.line((0, y, 1024, y), fill=(int(255 - 214 * k ** 1.2), int(255 - 96 * k ** 1.3), int(255 - 48 * k ** 1.6)))
    for q, c in enumerate(('#8fd6df', '#4fb7cb', '#1d8fb4', '#136f9a')): d.polygon([(0, 1400)] + [(x, 900 + q * 110 + math.sin(x / 1024 * 2 * P * 1.5 + q * 1.3) * 34) for x in range(0, 1025, 8)] + [(1024, 1400)], fill=c)
    F = lambda f, s: ImageFont.truetype(f'{TTF}/{f}.ttf', s); d.text((512, 300), 'Ocean', fill='#136f9a', font=F('round_l', 250), anchor='mm'); d.text((512, 530), 'Care', fill='#136f9a', font=F('round_l', 250), anchor='mm'); d.rounded_rectangle((150, 660, 874, 770), 55, fill='#f2622a'); d.text((512, 712), 'ヘアトリートメント', fill='white', font=F('round', 74), anchor='mm'); d.text((512, 845), '海に入る前の、ヘアケア', fill='#136f9a', font=F('round', 60), anchor='mm'); im.save(OUT + '/_label.png'); li = V.images.load(OUT + '/_label.png')
    def lab(n): x, y, z = n.xyz(); cv = n.add('CombineXYZ'); n.link(n.m('ADD', n.m('DIVIDE', x, 1.75), .5), cv.inputs[0]); n.link(n.m('DIVIDE', z, 2.5), cv.inputs[1]); t = n.add('TexImage', extension='EXTEND'); t.image = li; n.link(cv.outputs[0], t.inputs[0]); n.end(t.outputs[0], .25, coat=.8)
    sq = lambda w, dp, z, k=3.2: [(math.copysign(abs(math.cos(a)) ** (2 / k), math.cos(a)) * w, math.copysign(abs(math.sin(a)) ** (2 / k), math.sin(a)) * dp, z) for a in [2 * P * i / 48 for i in range(48)]]
    loft([sq(.78, .52, 0), sq(.86, .60, .05), sq(.88, .62, .14), sq(.88, .62, 1.0), sq(.88, .62, 2.05), sq(.84, .59, 2.28), sq(.70, .48, 2.44), sq(.42, .36, 2.53, 2.4), sq(.27, .27, 2.56, 2)], mat('lab', lab))
    wh = flat('wh', hx('#ffffff'), .25, coat=.8); sv = flat('sv', hx('#c9d6dc'), .2, metal=.4); prim('cylinder', sv, radius=.30, depth=.32, location=(0, 0, 2.7), vertices=36); prim('cylinder', wh, radius=.09, depth=.4, location=(0, 0, 3.0), vertices=20); sph(wh, (0, 0, 3.24), .25, (1, 1.15, .5)); tube([(0, 0, 3.25), (0, -.3, 3.30), (0, -.62, 3.18)], .085, wh, radii=(1.2, 1, .7))
elif NAME in ('girlA', 'girlB', 'boyA', 'boyB'):
    g, po = NAME[:4] == 'girl', NAME[-1]; SIZE = 768
    if po == 'A': hm = [flat('h%d' % i, hx(c), .95) for i, c in enumerate(('#8a5a3a', '#a8794f', '#6d4630') if g else ('#5a4a3c', '#7d6750', '#473a30'))]; person('A', '#f2b33d' if g else '#3fa7a0', hm[0], hm, g)
    else: h = hairmat('#3a1d12', '#6b3820', .75) if g else hairmat('#1c1614', '#3c2d26', .7); person('B', '#f2b33d' if g else '#3fa7a0', h, [h] * 3, g)
elif NAME in ('yacht', 'fisher', 'motor'):
    wh = flat('wh', hx('#f6f6f2'), .35, coat=.5); SIZE = 768; gl = flat('gl', hx('#1a2b38'), .15, spec=.9); w1 = woodm('#9a6434', '#cf9a5c'); mt = flat('mt', hx('#c9ced2'), .35, metal=.3); cfg = dict(yacht=('#1d4f86', 9, 2.7, 1.25), fisher=('#2c7fb0', 9.5, 2.6, 1.3), motor=('#f2622a', 6.5, 2.3, 1.05))[NAME]; c, L, B, D = cfg
    def side(n): z = n.xyz()[2]; k = n.m('MULTIPLY', n.ramp(z, D * .80, D * .81), n.m('SUBTRACT', 1, n.ramp(z, D * .95, D * .96))); a = n.mix(n.ramp(z, D * .30, D * .31), hx('#8b2f2a'), hx('#f6f6f2')); a = n.mix(n.m('MULTIPLY', n.ramp(n.noise(1, 5, .6, n.pos((1, 2.4, .2))), .5, .75), .25), a, (.25, .16, .08)); n.end(n.mix(k, a, hx(c)), .35, coat=.5)
    hl, out = hull(L, B, D, mat('sd', side), w1 if NAME == 'yacht' else wh, .55, .8, .09, 20); box(-B * .40, B * .40, -L * .42, L * .2, D * .52, D * .56, w1)
    nm = {'yacht': 'そら丸', 'fisher': '第八うみ丸', 'motor': 'なぎ丸'}[NAME]; text(nm, .46 if NAME != 'fisher' else .4, flat('tx', hx(c), .5), (0, -L / 2 - .012, D * .62), (P / 2, 0, 0), 'dela')
    if NAME == 'yacht':
        sub(loft([[(x * w, y, z) for x in (-1, -.8, .8, 1)][::1] for y, w, z in ((-1.2, .82, D + .5), (1.4, .62, D + .42), (2.4, .3, D + .2))], wh, False, False), 1); box(-.8, .8, -1.2, 1.3, D * .5, D + .42, wh, .1); box(-.82, .82, -.9, 1.1, D + .12, D + .30, gl, .02); tube([(0, .9, D), (0, .9, D + 10.5)], .06, mt); tube([(0, .9, D + 1.3), (0, -3.3, D + 1.35)], .05, mt); tube([(0, .7, D + 1.52), (0, -1.2, D + 1.56), (0, -3.1, D + 1.48)], .17, flat('sc', hx(c), .8), radii=(1.2, 1, .6))
        for p in ((0, 4.3, D + .5), (0, -4.3, D + .1), (1.2, .9, D + .1), (-1.2, .9, D + .1)): tube([(0, .9, D + 10.3), p], .012, mt, 4)
    elif NAME == 'fisher':
        box(-.75, .75, -1.6, .9, D * .5, D + 1.7, wh, .06); box(-.85, .85, -1.75, 1.1, D + 1.7, D + 1.8, flat('rf', hx(c), .5), .03)
        for a, b in ((-.6, -.08), (.08, .6)): box(a, b, .88, .93, D + .75, D + 1.4, gl)
        for s in (-1, 1): box(s * .77 - .02, s * .77 + .02, -1.1, .5, D + .75, D + 1.4, gl)
        tube([(0, -1.5, D + 1.7), (0, -1.5, D + 4.2)], .05, mt); tube([(-1.1, -1.5, D + 3.4), (1.1, -1.5, D + 3.4)], .035, mt); [sph(flat('lp', (1, .95, .8), .3), (x, -1.5, D + 3.2), .13) for x in (-.9, -.45, 0, .45, .9)]; [sph(flat('by', hx(q), .5), (x, y, D + .05), .22) for x, y, q in ((-.7, -3.4, '#f2622a'), (-.3, -3.6, '#f2c230'), (.65, -3.5, '#f2622a'))]; box(.1, .9, -3.2, -2.4, D * .55, D + .1, flat('bx', hx('#3f8fc0'), .6), .03); cols = ['#e8452f', '#f6c12f', '#2c7fb0', '#ffffff']
        for i in range(9): z = D + 4.1 - i * .28; y = -1.5 + i * .58; obj('fl', [(0, y, z), (0, y + .5, z - .24), (0, y + .2, z - .62)], [(0, 1, 2), (2, 1, 0)][:1], flat('fl%d' % (i % 4), hx(cols[i % 4]), .8))
    else:
        loft([[(-.85, .2, D), (.85, .2, D)], [(-.7, .65, D + .62), (.7, .65, D + .62)]], gl, False, False); box(-.75, .75, .1, .5, D * .5, D + .05, wh, .04); [box(x - .28, x + .28, -1.3, -.75, D * .5, D * .95, flat('se', hx(c), .7), .06) for x in (-.45, .45)]; box(-.24, .24, -L / 2 - .5, -L / 2 - .02, D * .4, D + .35, flat('en', hx('#22303c'), .4, coat=.5), .07)
elif NAME == 'belfry':
    SIZE = 1024
    def brm(n): x, y, z = n.xyz(); c = n.add('CombineXYZ'); n.link(n.m('ADD', x, y), c.inputs[0]); n.link(z, c.inputs[1]); b = n.brick(hx('#a9573c'), hx('#c98661'), hx('#b3a592'), c.outputs[0], 1, .5, .16, .02); n.end(n.mix(n.m('MULTIPLY', n.ramp(n.noise(.6, 7), .4, .75), .5), b[0], hx('#6d4133')), .9, b[1], -.5, .04)
    br = mat('br', brm)
    st = mat('st', lambda n: n.end(n.mix(n.ramp(n.noise(1.2, 8), .35, .7), hx('#8f8776'), hx('#dcd2bc')), .85)); cu = mat('cu', lambda n: n.end(n.mix(n.ramp(n.noise(1, 7, .6, n.pos((1, 1, .3))), .35, .7), hx('#3f6f66'), hx('#8fb8a4')), .6)); dk = flat('dk', (.02, .025, .03))
    for z, e, h in ((0, .5, .5), (.5, .25, .4), (6.3, .3, .4), (6.7, .75, .55)): box(-4 - e, 4 + e, -4 - e, 4 + e, z, z + h, st, .06)
    for sx in (-1, 1):
        for sy in (-1, 1): box(sx * 3.1 - .9, sx * 3.1 + .9, sy * 3.1 - .9, sy * 3.1 + .9, .9, 6.3, br)
    for q in range(4):
        a = q * P / 2; c, s = math.cos(a), math.sin(a); T = lambda x, y, z: (x * c - y * s, x * s + y * c, z)
        for k in (-.0,): pts = [T(k + math.cos(t) * 2.0, 3.6, 4.2 + math.sin(t) * 2.0) for t in [P * i / 12 for i in range(13)]]; tube(pts, .2, st)
        x0 = T(0, 3.6, 1); tube([T(0, 3.6, .9), T(0, 3.6, 6.2)], .22, st)
    box(-1.6, 1.6, -1.6, 1.6, .9, 6.3, dk); box(-3, 3, -3, 3, 7.2, 8.6, br); box(-3.2, 3.2, -3.2, 3.2, 8.6, 8.9, st, .05)
    loft([[(math.cos(a) * w, math.sin(a) * w, z) for a in [2 * P * i / 24 for i in range(24)]] for z, w in ((8.9, 2.7), (9.6, 2.5), (10.5, 3.1), (11.6, 3.2), (12.8, 2.5), (13.8, 1.4), (14.6, .8), (15.4, .9), (16.0, .55), (18.5, .18), (20.5, .05))], cu); sph(flat('gd', hx('#e9b93c'), .3, metal=.4), (0, 0, 20.6), .3)
# ---- 1つにまとめて絵に焼く
bpy.ops.object.select_all(action='DESELECT'); L = [o for o in V.objects if o.type in ('MESH', 'CURVE', 'FONT')]
dg = bpy.context.evaluated_depsgraph_get(); new = []
for o in L:
    me = V.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); me.transform(o.matrix_world)
    if len(me.polygons) == 0: continue
    a = me.attributes.new('part', 'FLOAT', 'POINT'); a.data.foreach_set('value', [float(PARTS.get(o.name, 0))] * len(me.vertices)); new.append(V.objects.new('J', me)); 
for o in L: V.objects.remove(o)
for o in new: bpy.context.scene.collection.objects.link(o); o.select_set(True)
bpy.context.view_layer.objects.active = new[0]; bpy.ops.object.join(); J = bpy.context.object; me = J.data
LIM = dict(hero=13000, drone=2600, focaccia=6500, batard=3000, campagne=1500, bottle=1600, girlA=8000, boyA=7500, girlB=6500, boyB=5500, yacht=2600, fisher=3200, motor=2400, belfry=3600).get(NAME, 1e9); nt = sum(len(p.vertices) - 2 for p in me.polygons)
if nt > LIM: d = J.modifiers.new('d', 'DECIMATE'); d.ratio = LIM / nt; bpy.ops.object.modifier_apply(modifier='d'); me = J.data
if not me.uv_layers: me.uv_layers.new(name='uv')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003, area_weight=.2); bpy.ops.object.mode_set(mode='OBJECT')
im = V.images.new('bake', SIZE, SIZE)
for m in me.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; t.select = True
S.render.threads = 4; S.cycles.samples = 40; S.render.bake.use_pass_glossy = NAME in ('bottle',); S.render.bake.margin = 6
S.cycles.bake_type = 'COMBINED'; bpy.ops.object.bake(type='COMBINED', margin=6)
im.filepath_raw = f'{OUT}/m_{NAME}.png'; im.file_format = 'PNG'; im.save()
me.calc_loop_triangles(); nt = len(me.loop_triangles); vi = np.empty(nt * 3, 'i4'); li_ = np.empty(nt * 3, 'i4'); me.loop_triangles.foreach_get('vertices', vi); me.loop_triangles.foreach_get('loops', li_)
co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]; cn = np.empty(len(me.loops) * 3, 'f4'); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)[li_]; uv = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[li_]; pt = np.empty(len(me.vertices), 'f4'); me.attributes['part'].data.foreach_get('value', pt); pt = pt[vi]
c = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); np.savez(f'{OUT}/m_{NAME}.npz', p=c(co), n=c(cn), u=uv, k=pt.astype('u1')); print('ok', NAME, nt, '枚', co.min(0).round(2), co.max(0).round(2))

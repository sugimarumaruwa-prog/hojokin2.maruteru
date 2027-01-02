"""くり返して貼る質感と、塔・橋の壁。使い方: python textures.py <名前> <出力フォルダ>"""
import sys, math, random
from kit import *
NAME, OUT = sys.argv[1], sys.argv[2]; R = random.Random(7)
def top(w, h, px, py, out): ortho(0, 0, w, h, px, py, out, (0, 0, 0), (w / 2, h / 2, 30))
def moss(n, c, lo=.5, hi=.75, sc=1.2): return n.mix(n.ramp(n.noise(sc, 8, .65), lo, hi), c, n.mix(n.noise(9, 5), (.035, .06, .02), (.11, .14, .045)))
if NAME == 'roof':  # 素焼きの瓦 6m×6m、くり返し
    reset(48); world((.8, .88, 1), .8); sun((math.radians(40), math.radians(18), 0), 2.6, .3); W = 6; cols = [hx(c) for c in ('#b4623f', '#a3502f', '#c67b52', '#8f4a30', '#d08f63', '#9c5a40', '#7a4232')]; ms = []
    for i, c in enumerate(cols):
        ms.append(mat('t%d' % i, lambda n, c=c: n.end(n.mix(n.ramp(n.noise(3.5, 8, .7), .48, .72), n.mix(n.noise(6, 6), tuple(v * .75 for v in c), c), (.13, .12, .085)), .9, n.noise(20, 5), .35, .01)))
    nx, ny = 24, 14; px, py = W / nx, W / ny; S = {}
    def tile(x, y, k, up):
        v, f = [], []; seg = 6; L = py * 1.32; r0, r1 = px * .5, px * .42
        for j, (yy, r, zz) in enumerate(((0, r0, .085), (L, r1, .02))):
            for i in range(seg + 1): a = math.pi * i / seg; v.append((x - math.cos(a) * r, y + yy, zz + (math.sin(a) * r * .8 if up else -math.sin(a) * r * .55 + .02)))
        for i in range(seg): f.append((i, i + 1, seg + 2 + i, seg + 1 + i))
        if up:
            b = len(v)
            for i in range(seg + 1): a = math.pi * i / seg; v.append((x - math.cos(a) * r0 * .84, y + .004, .07 + math.sin(a) * r0 * .62))
            f += [(i, b + i, b + i + 1, i + 1) for i in range(seg)]
        obj('t', v, f, ms[k], True)
    for j in range(-1, ny + 1):
        for i in range(-1, nx + 2):
            a = S.setdefault((i % nx, j % ny), (R.randrange(7), R.randrange(7), R.uniform(-.015, .015))); tile(i * px + a[2], j * py, a[0], False); tile((i + .5) * px - a[2], j * py + a[2], a[1], True)
    obj('u', [(-2, -2, -.12), (W + 2, -2, -.12), (W + 2, W + 2, -.12), (-2, W + 2, -.12)], [(0, 1, 2, 3)], flat('u', (.05, .03, .02))); top(W, W, 1024, 1024, OUT + '/roof.png')
elif NAME in ('stone', 'planks'):  # 岸の石 4m×4m / 木の坂 4m×8m
    reset(48); world((.8, .88, 1), .85); sun((math.radians(44), math.radians(20), 0), 2.2, .3)
    if NAME == 'stone':
        W = 4; rows = 8; rh = W / rows; ms = [mat('s%d' % i, lambda n, c=c: n.end(moss(n, n.mix(n.ramp(n.noise(4, 8, .65), .35, .7), tuple(v * .6 for v in hx(c)), hx(c)), .55, .72), .85, n.noise(7, 9, .7), .8, .03)) for i, c in enumerate(('#a39a88', '#8d8677', '#b5ab95', '#7d7a70'))]
        for j in range(rows):
            x = 0; xs = []
            while x < W - .3: w = min(R.uniform(.45, 1.0), W - x); w = W - x if W - x - w < .3 else w; xs.append((x, w, R.randrange(4), R.uniform(0, .05))); x += w
            for dx in (-W, 0, W):
                for dy in ((-W, 0) if j == rows - 1 else (0, W) if j == 0 else (0,)):
                    for x, w, k, h in xs: box(x + dx + .018, x + dx + w - .018, j * rh + dy + .018, (j + 1) * rh + dy - .018, -.3, h, ms[k], .05)
        obj('u', [(-2, -2, -.07), (W + 2, -2, -.07), (W + 2, W + 2, -.07), (-2, W + 2, -.07)], [(0, 1, 2, 3)], mat('u', lambda n: n.end(moss(n, (.03, .032, .025), .4, .7, 3), .95))); top(W, W, 768, 768, OUT + '/stone.png')
    else:
        W, H = 4, 8; k = 10; w = W / k
        for i in range(-1, k + 1):
            i2 = i % k; rr = random.Random(50 + i2); y = -rr.uniform(0, 3); j = 0
            while y < H + 1:
                L = 4.0; sh = rr.uniform(.55, 1.15); m = mat('p', lambda n, sh=sh, i2=i2: n.end(n.mix(n.ramp(n.noise(1.2, 8, .7, n.pos((1, 1, 1))), .5, .78), n.mix(n.noise(3, 8, .65, n.pos((11, .55, 1), (i2 * 3, 0, 0)), .4), tuple(v * sh * .55 for v in hx('#8a7460')), tuple(v * sh for v in hx('#b79f85'))), (.07, .085, .045)), .55, n.noise(3, 8, .65, n.pos((13, .6, 1), (i2 * 3, 0, 0)), .4), .9, .02, spec=.5)); box(i * w + .02, (i + 1) * w - .02, y + .012, y + L - .012, -.1, rr.uniform(-.01, .015), m, .012)
                for yy in (y + .15, y + L - .15):
                    for xx in (.1, w - .1): prim('cylinder', bpy.data.materials.get('nail') or flat('nail', (.05, .035, .03), .5, metal=.6), radius=.014, depth=.05, location=(i * w + xx, yy, .01), vertices=8)
                y += L; j += 1
        obj('u', [(-2, -2, -.09), (W + 2, -2, -.09), (W + 2, H + 2, -.09), (-2, H + 2, -.09)], [(0, 1, 2, 3)], flat('u', (.01, .008, .006))); top(W, H, 512, 1024, OUT + '/planks.png')
elif NAME in ('tower', 'ruin'):  # 塔の柱 8m×32m(上下につながる) / 橋の古い石壁 8m×8m
    reset(48); world((.8, .88, 1), .85); sun((math.radians(40), 0, math.radians(10)), 2.3, .4); W = 8; H = 32 if NAME == 'tower' else 8
    def wm(n):
        x, y, z = n.xyz(); cv = n.add('CombineXYZ'); n.link(x, cv.inputs[0]); n.link(z, cv.inputs[1])
        if NAME == 'tower': b = n.brick(hx('#a9573c'), hx('#c98661'), hx('#b3a592'), cv.outputs[0], 1, .25, .08); c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(.5, 7), .4, .75), .6), b[0], hx('#6d4133')); dr = .5
        else: b = n.brick(hx('#9b9483'), hx('#7f7a6c'), hx('#4a473d'), cv.outputs[0], 1, .8, .4, .03); c = n.mix(n.ramp(n.noise(2.5, 9, .7), .35, .7), b[0], hx('#6c675a')); c = moss(n, c, .46, .66, .8); dr = .6
        c = n.mix(n.m('MULTIPLY', n.ramp(n.noise(1, 5, .6, n.pos((2.6, 1, .12))), .46, .74), dr), c, (.07, .06, .05)); n.end(c, .9, n.m('ADD', n.m('MULTIPLY', b[1], -.7), n.m('MULTIPLY', n.noise(8, 8), .5)), .8, .04)
    wm_ = mat('w', wm); st = mat('st', lambda n: n.end(n.mix(n.noise(3, 8), hx('#8f8776'), hx('#cfc4ae')), .85, n.noise(14, 6), .35, .02)); dk = flat('dk', (.012, .014, .016))
    if NAME == 'tower':
        box(0, W, 0, .2, -1, H + 1, wm_)
        for a, b in ((-.3, 1.0), (2.35, 3.05), (4.95, 5.65), (7.0, 8.3)): box(a, b, -.28, 0, -1, H + 1, wm_, .02)
        for z in (5.5, 13.5, 21.5, 29.5): box(3.55, 4.45, -.06, .05, z - .7, z + .9, st, .02); box(3.72, 4.28, -.08, .05, z - .5, z + .7, dk)
        ortho(W / 2, H / 2, W, H, 384, 1536, OUT + '/tower.png')
    else:
        lf = mat('lf', lambda n: n.end(n.mix(n.noise(5, 4), (.015, .05, .012), (.08, .17, .035)), .6)); box(0, W, 0, .2, -1, H + 1, wm_); me = obj('l', [(-.07, 0, 0), (0, -.05, .02), (.07, 0, 0), (0, -.03, -.13)], [(0, 1, 2, 3)], lf).data
        for q in range(16):
            x = R.uniform(0, W); z = H + .3; 
            while z > R.uniform(-1, 5):
                z -= .06; x += R.uniform(-.05, .05)
                for _ in range(3):
                    for dx in (-W, 0, W):
                        xx = x % W + dx + R.uniform(-.22, .22)
                        if -.4 < xx < W + .4: o = V.objects.new('l', me); o.location = (xx, -R.uniform(.02, .2), z + R.uniform(-.1, .1)); o.rotation_euler = (R.uniform(-.6, .5), R.uniform(-.8, .8), R.uniform(-.7, .7)); s = R.uniform(.8, 1.7); o.scale = (s, s, s); bpy.context.scene.collection.objects.link(o)
        ortho(W / 2, H / 2, W, H, 768, 768, OUT + '/ruin.png')
print('ok', NAME)

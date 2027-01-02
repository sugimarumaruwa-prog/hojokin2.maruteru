"""町の壁を1枚ずつ本物の形で組み、正面から撮る。使い方: python facades.py <番号> <出力フォルダ>
12m×16m。出っぱり(バルコニー、雨よけ、よろい戸など)は箱の一覧にして、ゲーム側でも本当に出っぱらせる"""
import sys, json, math, random
from kit import *
K, OUT = int(sys.argv[1]), sys.argv[2]; R = random.Random(100 + K); W, H = 12, 16; OUTB = []
SPEC = [  # 壁の色, 下地のれんがが出る量, よろい戸, 窓の形, 1階, バルコニー, 花
 dict(c='#a8503a', brick=1, sh='#2f4a3c', arch=1, g='water', bal=.35, fl=.5, n=4), dict(c='#c9765a', brick=.33, sh='#35553f', arch=0, g='arch', bal=.4, fl=.7, n=4),
 dict(c='#dba65e', brick=.24, sh='#6b4a33', arch=1, g='arch', bal=.5, fl=.4, n=5), dict(c='#ece2cf', brick=.16, sh='#2f6f96', arch=0, g='water', bal=.3, fl=.8, n=4),
 dict(c='#d99a8b', brick=.42, sh='#4c5d55', arch=1, g='water', bal=.2, fl=.5, n=3), dict(c='#f0dfc0', brick=.10, sh='#b4552f', arch=0, g='bakery', bal=.4, fl=.9, n=4),
 dict(c='#8d4634', brick=1, sh='#233a44', arch=0, g='arch', bal=.3, fl=.3, n=5), dict(c='#a9c0c0', brick=.20, sh='#f0ede2', arch=1, g='water', bal=.4, fl=.6, n=4),
 dict(c='#f1f0ea', brick=.05, sh='#1f3f6b', arch=0, g='office', bal=.4, fl=.5, n=4), dict(c='#d9cfba', brick=0, sh=None, arch=1, g='loggia', bal=.9, fl=.3, n=6)][K]
reset(40); world((.80, .88, 1), .85); sun((math.radians(38), 0, math.radians(6)), 2.3, .5)
def wallmat(n):
    p = n.pos(); x, y, z = n.xyz(); big = n.noise(.35, 5); fine = n.noise(9, 8, .65); col = hx(SPEC['c'])
    if SPEC['brick'] >= 1: col = hx('#b0614a')
    base = n.mix(n.ramp(big, .3, .75), tuple(c * .80 for c in col), tuple(min(1, c * 1.16) for c in col)); base = n.mix(n.m('MULTIPLY', n.ramp(fine, .45, .75), .35), base, tuple(c * .62 for c in col))
    cv = n.add('CombineXYZ'); n.link(x, cv.inputs[0]); n.link(z, cv.inputs[1]); b = n.brick(hx('#9a4b36'), hx('#c07a58'), hx('#a99c8a'), cv.outputs[0]); bc = n.mix(n.m('MULTIPLY', n.ramp(n.noise(2.2, 6), .4, .8), .55), b[0], hx('#6b3a30'))
    edge = n.noise(.55, 9, .62, n.pos(off=(K * 7, 0, K * 3)), .3); th = .5 if SPEC['brick'] >= 1 else .70 - SPEC['brick'] * .35; low = n.m('MULTIPLY', n.m('SUBTRACT', 1, n.ramp(z, .4, 4.5)), .17 if SPEC['brick'] else 0); mask = 1. if SPEC['brick'] >= 1 else n.ramp(n.m('ADD', edge, low), th, th + .018)
    c = n.mix(mask, base, bc); drip = n.noise(1, 5, .6, n.pos((3.2, 1, .16))); c = n.mix(n.m('MULTIPLY', n.ramp(drip, .48, .74), .42), c, (.10, .085, .07)); c = n.mix(n.m('MULTIPLY', n.ramp(z, 13.2, 15.6), .22), c, (.08, .07, .06))
    wet = n.m('SUBTRACT', 1, n.ramp(n.m('ADD', z, n.m('MULTIPLY', n.noise(1.3, 6), -1.3)), -.3, 1.0)); c = n.mix(wet, c, n.mix(n.noise(6, 5), (.018, .04, .018), (.06, .085, .035)))
    h = n.mix(mask, n.m('MULTIPLY', fine, .35), n.m('SUBTRACT', .0, n.m('MULTIPLY', b[1], .8))); n.end(c, .9, h, .7, .03)
wall = mat('wall', wallmat); stone = mat('stone', lambda n: n.end(n.mix(n.ramp(n.noise(3, 8), .35, .75), hx('#cfc4ae'), hx('#8f8776')), .85, n.noise(14, 6), .35, .02))
def shutmat(n):
    z = n.xyz()[2]; w = n.m('FRACT', n.m('MULTIPLY', z, 13)); c = hx(SPEC['sh'] or '#444444'); n.end(n.mix(n.m('MULTIPLY', n.ramp(n.noise(5, 6), .5, .8), .5), n.mix(n.ramp(w, .1, .9), tuple(v * .5 for v in c), c), tuple(min(1, v * 1.6 + .03) for v in c)), .6, w, .9, .03)
shut = mat('shut', shutmat); wood = mat('wood', lambda n: n.end(n.mix(n.noise(4, 6, .6, n.pos((9, 1, .6))), hx('#4a3022'), hx('#7b5536')), .6, n.noise(4, 5, .6, n.pos((9, 1, .6))), .4, .01)); iron = flat('iron', (.02, .022, .025), .45, metal=.6)
def glassmat(n):
    g = n.noise(.9, 2, .5, n.pos(off=(0, 0, K))); n.end(n.mix(n.ramp(g, .35, .7), (.012, .018, .024), (.10, .14, .17)), .12, n.noise(2.5, 2), .15, .02, spec=.9)
glass = mat('glass', glassmat); cur = mat('cur', lambda n: n.end(n.mix(n.ramp(n.m('SINE', n.m('MULTIPLY', n.xyz()[0], 42)), -1, 1), (.32, .28, .22), (.62, .57, .47)), .9)); warm = flat('warm', (1, .6, .25), .6, emit=((1, .62, .28), 1.5))
leaf = mat('leaf', lambda n: n.end(n.mix(n.noise(9, 3), (.02, .07, .015), (.09, .20, .04)), .7)); FL = [flat('f%d' % i, hx(c), .6) for i, c in enumerate(['#e0455a', '#f4a3b5', '#ffffff', '#f2b73c', '#c83a7a'])]
def reg(x0, x1, d, z0, z1): OUTB.append([round(v, 2) for v in (x0, x1, d, z0, z1)])
xs, zs, holes = {0, W}, {0, H}, []
def hole(x0, x1, z0, z1, arch): xs.update((x0, x1)); zs.update((z0, z1)); holes.append((x0, x1, z0, z1, arch))
def frame(x0, x1, z0, z1, arch, t=.16, d=.09):
    if not arch: box(x0 - t, x1 + t, -d, .05, z1, z1 + t, stone, .015)
    zt = z1 - (x1 - x0) / 2 if arch else z1
    for a in (x0 - t, x1): box(a, a + t, -d, .05, z0, zt, stone, .015)
    box(x0 - t - .08, x1 + t + .08, -d - .12, .05, z0 - .13, z0, stone, .02)
    if arch:
        cx, r = (x0 + x1) / 2, (x1 - x0) / 2; seg = 14; v, f = [], []
        for i in range(seg + 1):
            a = math.pi * i / seg
            for rr in (r, r + t):
                for y in (-d, .05): v.append((cx - math.cos(a) * rr, y, zt + math.sin(a) * rr))
        for i in range(seg):
            o = i * 4; n = o + 4; f += [(o, n, n + 2, o + 2), (o + 2, n + 2, n + 3, o + 3), (o, o + 1, n + 1, n)]
        obj('ar', v, f, stone); v = []; f = []  # 弧の外側の壁
        for s in (-1, 1):
            b = len(v); v.append((cx + s * r, 0, z1))
            for i in range(8): a = math.pi / 2 * i / 7; v.append((cx + s * math.cos(a) * r, 0, zt + math.sin(a) * r))
            f += [(b, b + 1 + i, b + 2 + i) for i in range(7)]
        obj('sp', v, f, wall)
def plants(x0, x1, y, z, k=1.):
    for i in range(int((x1 - x0) * 26 * k)):
        p = (R.uniform(x0, x1), y + R.uniform(-.12, .10), z + R.uniform(-.28, .2)); r = R.uniform(.05, .1); prim('ico_sphere', leaf if R.random() < .55 else R.choice(FL), radius=r, subdivisions=1, location=p)
def window(x0, x1, z0, z1, arch, shutters=True, lit=False, box_=False):
    hole(x0, x1, z0, z1, arch); frame(x0, x1, z0, z1, arch); d = .3; box(x0, x1, .0, d, z0 - .05, z0, stone); box(x0 - .02, x0, 0, d, z0, z1, wall); box(x1, x1 + .02, 0, d, z0, z1, wall); box(x0, x1, 0, d, z1, z1 + .02, wall)
    obj('g', [(x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1)], [(0, 1, 2, 3)], warm if lit else glass); wd = x1 - x0
    if not lit:
        for a, b in ((x0, x0 + wd * R.uniform(.12, .34)), (x1 - wd * R.uniform(.12, .34), x1)): obj('c', [(a, d - .01, z0), (b, d - .01, z0), (b, d - .01, z1), (a, d - .01, z1)], [(0, 1, 2, 3)], cur)
    fr = stone if SPEC['sh'] is None else wood
    for a in (x0, (x0 + x1) / 2 - .03, x1 - .06): box(a, a + .06, d - .07, d - .01, z0, z1, fr)
    for i in range(1, 4): zz = z0 + (z1 - z0) * i / 4; box(x0, x1, d - .06, d - .02, zz - .02, zz + .02, fr)
    if shutters and SPEC['sh']:
        zt = z1 if not arch else z1 - wd * .2; w2 = wd / 2
        for s in (-1, 1):
            if R.random() < .1: continue
            a = x0 - .18 - w2 if s < 0 else x1 + .18; o = box(a, a + w2, -.13, -.06, z0, zt, shut); box(a, a + .05, -.15, -.05, z0, zt, shut); box(a + w2 - .05, a + w2, -.15, -.05, z0, zt, shut); reg(a, a + w2, .14, z0, zt)
    if box_: box(x0 - .1, x1 + .1, -.42, -.1, z0 - .34, z0 - .08, wood, .02); plants(x0 - .1, x1 + .1, -.3, z0); reg(x0 - .1, x1 + .1, .44, z0 - .36, z0 + .1)
def balcony(x0, x1, z, fl=True):
    box(x0, x1, -1., .05, z - .16, z, stone, .03); reg(x0, x1, 1., z - .2, z + .95)
    for a in (x0 + .25, x1 - .45): box(a, a + .2, -.7, .05, z - .5, z - .16, stone, .05)
    if SPEC['g'] in ('loggia', 'arch') and R.random() < .8:
        box(x0, x1, -1., -.84, z + .78, z + .92, stone, .02); k = x0 + .12
        while k < x1: prim('cylinder', stone, radius=.055, depth=.8, location=(k, -.92, z + .39), vertices=10); prim('uv_sphere', stone, radius=.1, segments=10, ring_count=6, location=(k, -.92, z + .3)); k += .26
    else:
        for zz in (z + .05, z + .88): box(x0, x1, -1, -.96, zz, zz + .04, iron)
        k = x0
        while k < x1: box(k, k + .022, -.99, -.965, z, z + .9, iron); k += .13
    if fl: plants(x0 + .05, x1 - .05, -1.04, z + .78, .8)
def door(x0, x1, z1, arch=True):
    hole(x0, x1, 0, z1, arch); frame(x0, x1, 0, z1, arch, .24, .12); obj('d', [(x0, .3, 0), (x1, .3, 0), (x1, .3, z1), (x0, .3, z1)], [(0, 1, 2, 3)], wood)
    for i in range(1, 6): a = x0 + (x1 - x0) * i / 6; box(a - .012, a + .012, .26, .3, 0, z1, iron)
    for i in range(3): box(x0 - .3, x1 + .3, -.3 - (2 - i) * .25, .05, -.1, .25 + i * .2, stone, .02)
    reg(x0 - .3, x1 + .3, .8, 0, .3)
n = SPEC['n']; floors = [3.9, 7.9, 11.7]; pw = W / n
for fi, z in enumerate(floors):
    bx = R.randrange(n) if R.random() < SPEC['bal'] + .25 else -9; wide = SPEC['bal'] > .8 or (fi == 0 and R.random() < SPEC['bal'])
    hh = [2.25, 2.1, 1.75][fi]
    if wide: balcony(W * .2, W * .8, z + .05)
    for i in range(n):
        cx = pw * (i + .5); ww = .52 if n >= 5 else .6; inb = wide and W * .2 < cx < W * .8; b1 = (not wide and i == bx)
        if b1: balcony(cx - 1.05, cx + 1.05, z + .05)
        z0 = z + (.1 if inb or b1 else .62); window(cx - ww, cx + ww, z0, z + .1 + hh + .55, SPEC['arch'], n < 6, R.random() < .05, not inb and not b1 and R.random() < SPEC['fl'] * .6)
g = SPEC['g']
if g in ('water', 'arch'):
    dx = pw * (R.randrange(1, n - 1) + .5) if n > 3 else W / 2; door(dx - .8, dx + .8, 3.0 if g == 'arch' else 2.7)
    for i in range(n):
        cx = pw * (i + .5)
        if abs(cx - dx) > 1.6: window(cx - .5, cx + .5, 1.5, 3.0, g == 'arch', False)
elif g == 'loggia':
    for i in range(4): cx = 1.7 + i * 2.87; hole(cx - 1, cx + 1, .0, 3.3, True); frame(cx - 1, cx + 1, 0, 3.3, True, .28, .16); obj('d', [(cx - 1, 1.2, 0), (cx + 1, 1.2, 0), (cx + 1, 1.2, 3.3), (cx - 1, 1.2, 3.3)], [(0, 1, 2, 3)], glass); box(cx - 1, cx + 1, .02, 1.2, 3.28, 3.32, wall)
else:
    hole(.9, 7.9, .95, 3.15, False); frame(.9, 7.9, .95, 3.15, False, .2, .1); obj('d', [(.9, 1.1, .6), (7.9, 1.1, .6), (7.9, 1.1, 3.3), (.9, 1.1, 3.3)], [(0, 1, 2, 3)], warm if g == 'bakery' else glass)
    for k in range(4): a = .9 + k * 2.333; box(a - .05, a + .05, .05, .15, .95, 3.15, wood)
    if g == 'bakery':
        crust = mat('cr', lambda n: n.end(n.mix(n.ramp(n.noise(4, 5), .35, .7), hx('#8a4a1c'), hx('#e0a258')), .5, n.noise(9, 4), .4, .02))
        for zz in (.98, 1.65, 2.3):
            box(.95, 7.85, .3, 1., zz - .05, zz, wood)
            k = 1.1
            while k < 7.7: r = R.uniform(.16, .24); o = prim('uv_sphere', crust, radius=r, segments=14, ring_count=8, location=(k, .5, zz + r * .6)); o.scale = (1.35, 1, .75); k += r * 2.9
        cols = [flat('a1', hx('#f6efe0'), .8), flat('a2', hx('#c8532f'), .8)]
    else: cols = [flat('a1', hx('#f4f4f0'), .8), flat('a2', hx('#1d3f70'), .8)]
    for k in range(14):
        a = .55 + k * .55; obj('aw', [(a, -.05, 3.75), (a + .55, -.05, 3.75), (a + .55, -1.5, 3.2), (a, -1.5, 3.2)], [(0, 1, 2, 3)], cols[k % 2]); obj('av', [(a, -1.5, 3.2), (a + .55, -1.5, 3.2), (a + .55, -1.5, 2.95), (a, -1.5, 2.95)], [(0, 1, 2, 3)], cols[k % 2])
    reg(.55, 8.25, 1.5, 2.95, 3.75); door(9.1, 10.7, 2.9)
xs, zs = sorted(xs), sorted(zs); v, f = [], []
for a, b in zip(xs, xs[1:]):
    for c, d in zip(zs, zs[1:]):
        mx, mz = (a + b) / 2, (c + d) / 2
        if any(h[0] < mx < h[1] and h[2] < mz < h[3] for h in holes): continue
        o = len(v); v += [(a, 0, c), (b, 0, c), (b, 0, d), (a, 0, d)]; f.append((o, o + 1, o + 2, o + 3))
obj('wall', v, f, wall)
for z, d, t in ((3.72 if g not in ('bakery', 'office') else 3.86, .14, .16), (H - .55, .32, .22), (H - .33, .5, .33)): box(-.2, W + .2, -d, .05, z, z + t, stone, .03); reg(0, W, d, z, z + t)
k = .3
while k < W: box(k, k + .18, -.42, .05, H - .78, H - .55, stone, .02); k += .55
px = R.choice((.22, W - .3)); tube([(px, -.1, H - .8), (px, -.1, .4)], .055, iron)
back = obj('bk', [(-3, 1.4, -2), (W + 3, 1.4, -2), (W + 3, 1.4, H + 2), (-3, 1.4, H + 2)], [(0, 1, 2, 3)], flat('k', (.01, .012, .014)))
ortho(W / 2, H / 2, W, H, 768, 1024, f'{OUT}/f{K}.png'); json.dump(OUTB, open(f'{OUT}/f{K}.json', 'w')); print('ok', K, len(OUTB))

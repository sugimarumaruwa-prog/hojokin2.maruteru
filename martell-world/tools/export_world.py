"""bake.pkl → ゲーム用 world.bin / world.json / lm_*.webp / sky_*.webp とテクスチャの軽量化。
使い方: python export_world.py <bakedir> <texdir> <web/assets>"""
import sys, os, json, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
BK, TEX, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True); D = pickle.load(open(BK + '/bake.pkl', 'rb')); LMAX, VMAX = 6.0, 6.0
G, RES, res = D['g'], D['RES'], D['res']
enc = lambda a, m: np.clip(np.sqrt(np.clip(a, 0, m) / m) * 255 + .5, 0, 255).astype('u1')
def smooth(a, rects):
    """区切り(面)の内側だけでノイズをならす"""
    o = a.copy()
    for x, y, w, h in rects:
        if w < 3 or h < 3: continue
        # 端の1画素は隣の影響が残るので内側の値で置き換える
        o[y, x:x + w] = o[y + 1, x:x + w]; o[y + h - 1, x:x + w] = o[y + h - 2, x:x + w]; o[y:y + h, x] = o[y:y + h, x + 1]; o[y:y + h, x + w - 1] = o[y:y + h, x + w - 2]
        o[y - 1, x:x + w] = o[y, x:x + w]; o[y + h, x:x + w] = o[y + h - 1, x:x + w]; o[y - 1:y + h + 1, x - 1] = o[y - 1:y + h + 1, x]; o[y - 1:y + h + 1, x + w] = o[y - 1:y + h + 1, x + w - 1]
    return o
for s, rects in D['charts'].items():
    if (s, 'lm', 'night') not in res: continue
    n = smooth(res[s, 'lm', 'night'].astype('f'), rects); k = np.stack([smooth(res[s, 'lm', p].astype('f'), rects).mean(2) if (s, 'lm', p) in res else np.zeros((RES, RES), 'f') for p in ('sky', 'day', 'dusk')], 2)
    Image.fromarray(enc(n, LMAX)[::-1]).save(f'{OUT}/lm_{s}.webp', quality=86, method=5); Image.fromarray(enc(k, 1.0)[::-1]).resize((RES // 2, RES // 2), Image.BILINEAR).save(f'{OUT}/sky_{s}.webp', quality=80, method=5)
buf = bytearray(); head = {'groups': [], 'nav': D['nav'], 'lmax': LMAX, 'vmax': VMAX, 'lm': sorted(D['charts'])}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
VCORD = {}
for (s, k), ms in D['parts'].items():
    if k != 'vc': continue
    n = 0
    for m in ms: VCORD[s, m] = n; n += sum(len(f) for f in G[s, m]['f'])
for (s, m), g in sorted(G.items()):
    P = []; N = []; U = []; U2 = []; C = []; L = []; tri = []; c0 = VCORD.get((s, m)); K = 0; nl = res.get((s, 'vc', 'night')); sk = np.stack([res[s, 'vc', p].mean(1) if (s, 'vc', p) in res else np.zeros(len(nl)) for p in ('sky', 'day', 'dusk')], 1) if nl is not None else None; hasL = c0 is not None and nl is not None
    for f in g['f']:
        b = len(P)
        for j in f: P.append(g['v'][j]); N.append(g['n'][j] or (0, 1, 0)); U.append(g['uv'][j]); C.append(g['c'][j][:3]); U2.append(g['uv2'][j] if 'uv2' in g else (0, 0))
        if hasL:
            for _ in f: L.append((*nl[c0 + K], *sk[c0 + K])); K += 1
        for t in range(1, len(f) - 1): tri.append((b, b + t, b + t + 1))
    P = np.array(P, 'f'); N = np.array(N, 'f'); U = np.array(U, 'f'); C = np.clip(np.array(C, 'f'), 0, 4); tri = np.array(tri)
    lo = P.min(0); sc = float((P.max(0) - lo).max()) or 1; ulo = U.min(0); us = np.maximum(U.max(0) - ulo, 1e-6)
    cols = {'p': np.round((P - lo) / sc * 65535).astype('u2'), 'n': np.round(np.clip(N, -1, 1) * 127).astype('i1'), 'c': enc(C, 1.0)}
    texd = m in ('facade', 'sign', 'shop', 'paving', 'asphalt', 'stone', 'wood', 'sand', 'roof', 'leaf', 'palm', 'fcity', 'terr', 'led', 'pool')
    if texd: cols['u'] = np.round((U - ulo) / us * 65535).astype('u2')
    if 'uv2' in g and m not in VCORD: cols['l'] = np.round(np.array(U2, 'f') * 65535).astype('u2')
    if hasL:
        L = np.array(L, 'f'); L = np.concatenate([enc(L[:, :3], VMAX), enc(L[:, 3:], 1.0)], 1)
        # 同じ頂点は光を平均して1つにまとめる
        key = np.concatenate([cols['p'], cols['n'].astype('i4'), cols['c'], cols.get('u', cols['p'][:, :1] * 0)], 1); _, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); A = np.zeros((len(cnt), 6)); np.add.at(A, inv, L); L = np.round((A / cnt[:, None])[inv]).astype('u1'); cols['q'] = L[:, :4]; cols['d'] = np.concatenate([L[:, 4:], L[:, :2] * 0], 1)
    key = np.concatenate([v.astype('i4') for v in cols.values()], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); sel = first[order]; idx = rank[inv][tri].ravel(); e = {'s': s, 'm': m, 'n': len(sel), 'i': len(idx), 'o': [float(x) for x in lo], 'k': sc, 'uo': [float(x) for x in ulo], 'uk': [float(x) for x in us], 'a': {}}
    for k, v in cols.items():
        v = v[sel]; 
        if v.shape[1] == 3: v = np.concatenate([v, v[:, :1] * 0], 1)
        e['a'][k] = put(v)
    e['w'] = 2 if len(sel) < 65536 else 4; e['a']['i'] = put(idx.astype('u2' if e['w'] == 2 else 'u4')); head['groups'].append(e)
# 動くもの(人・車)用: 街灯や看板の明るさを上から見た地図にする
import geo, layout
layout.rooms.sg = TEX + '/signs.json'; W = geo.World(); layout.build(W, json.load(open(TEX + '/signs.json'))); head['nav'] = W.nav; X0, Z0, ST, NX, NZ = -660, -230, 2.0, 532, 276; gx, gz = np.meshgrid(X0 + np.arange(NX) * ST, Z0 + np.arange(NZ) * ST); E = np.zeros((NZ, NX, 3))
for l in W.lights:
    if len(l) > 4: continue
    p, c, e = l[:3]
    if p[2] > 500: continue
    r2 = (gx - p[0]) ** 2 + (gz - p[2]) ** 2; dy = 3.0; E += (e * 1.6 / (4 * np.pi ** 2) * .75 / (r2 + dy * dy))[:, :, None] * np.array(c)
Image.fromarray(enc(E, 3.0)).save(OUT + '/probe.webp', quality=92); head['probe'] = [X0, Z0, NX * ST, NZ * ST, 3.0]
open(OUT + '/world.bin', 'wb').write(buf); json.dump(head, open(OUT + '/world.json', 'w'), separators=(',', ':'))
for f in os.listdir(TEX):
    if f.endswith('.png'): im = Image.open(f'{TEX}/{f}'); im.save(f'{OUT}/{f[:-4]}.webp', quality=88, method=5) if f not in ('grass.png',) else None
import shutil; shutil.copy(TEX + '/signs.json', OUT + '/signs.json')
print(len(head['groups']), 'groups', len(buf) / 1e6, 'MB', sum(e['i'] for e in head['groups']) // 3, 'tris', sum(e['n'] for e in head['groups']), 'verts'); print(sum(os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)) / 1e6, 'MB assets')

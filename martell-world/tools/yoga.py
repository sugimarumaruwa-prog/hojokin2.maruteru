"""people.txt にヨガと座る姿勢の動きを足す。元の動き素材に無いので、骨の向きを決めて自分で作ったもの。
関節の位置は、入っている動きから逆算する(元データの再取得は不要)。何度実行しても同じ結果になる。
使い方: python yoga.py <web/assets>"""
import sys, json, base64, math
import numpy as np
D = sys.argv[1]; H = json.load(open(D + '/people.json')); B = base64.b64decode(open(D + '/people.txt', 'rb').read())
BN = H['bones']; IX = {b: i for i, b in enumerate(BN)}; NEW = ('warrior', 'treepose', 'lotus', 'dog', 'flow', 'sitwork', 'recline')
PAR = {'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in 'LR': PAR |= {f'{s} Clavicle': 'Neck', f'{s} UpperArm': f'{s} Clavicle', f'{s} Forearm': f'{s} UpperArm', f'{s} Hand': f'{s} Forearm', f'{s} Thigh': 'Pelvis', f'{s} Calf': f'{s} Thigh', f'{s} Foot': f'{s} Calf', f'{s} Toe0': f'{s} Foot'}
def q2m(q):
    x, y, z, w = q.T; return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)
def m2q(R):
    w = math.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2; x = math.sqrt(max(0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2; y = math.sqrt(max(0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2; z = math.sqrt(max(0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2
    q = np.array([math.copysign(x, R[2, 1] - R[1, 2]), math.copysign(y, R[0, 2] - R[2, 0]), math.copysign(z, R[1, 0] - R[0, 1]), w]); return q / np.linalg.norm(q)
N = lambda v: np.array(v, 'f8') / np.linalg.norm(v)
def rotto(a, b):
    a, b = N(a), N(b); v = np.cross(a, b); c = a @ b
    if c < -.9999: return np.diag([-1., -1., 1.])
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def rx(d): t = math.radians(d); return np.array([[1, 0, 0], [0, math.cos(t), -math.sin(t)], [0, math.sin(t), math.cos(t)]])
def ry(d): t = math.radians(d); return np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
CH = {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot', 'Foot': 'Toe0'}
def solve(J, V, WI, WW, pose):
    """pose: {'root':回転, 'spine':[4つ分の回転], 'head':回転, '骨名':向き} → 行(22骨×8)。いちばん低い点を地面に合わせる"""
    S = {'Pelvis': pose.get('root', np.eye(3))}; P = {'Pelvis': J['Pelvis'].copy()}; sp = pose.get('spine', [np.eye(3)] * 4)
    for b in BN[1:]:
        p = PAR[b]; base = S[p]; P[b] = P[p] + S[p] @ (J[b] - J[p]); part = b.split(' ')[-1]
        if b in ('Spine', 'Spine1', 'Spine2', 'Neck'): S[b] = sp[('Spine', 'Spine1', 'Spine2', 'Neck').index(b)] @ base
        elif b == 'Head': S[b] = pose.get('head', np.eye(3)) @ base
        elif b in pose and part in CH: S[b] = rotto(base @ (J[b[:2] + CH[part]] - J[b]), pose[b]) @ base
        elif b + '=' in pose: S[b] = pose[b + '=']
        else: S[b] = base
    T = np.array([P[b] - S[b] @ J[b] for b in BN]); M = np.array([S[b] for b in BN]); v = np.zeros_like(V)
    for k in range(3): v += WW[:, k:k + 1] * (np.einsum('nij,nj->ni', M[WI[:, k]], V) + T[WI[:, k]])
    T[:, 1] -= v[:, 1].min() + pose.get('sink', 0); v[:, 1] -= v[:, 1].min(); return M, T, v
def poses(J, V, WI, WW):
    leg = lambda s: (np.linalg.norm(J[s + ' Calf'] - J[s + ' Thigh']), np.linalg.norm(J[s + ' Foot'] - J[s + ' Calf'])); t, c = leg('L'); I = np.eye(3); flat = lambda yaw: ry(yaw)
    def warrior(w):
        d = (.42 * t + c) / (t + c) * .985; k = math.sqrt(1 - d * d); a = .02 * w
        return {'spine': [ry(4), ry(4), ry(4), I], 'head': ry(62), 'L Thigh': (.90, -.42, .12), 'L Calf': (.04, -1, 0), 'L Foot=': flat(78), 'R Thigh': (-k, -d, 0), 'R Calf': (-k, -d, 0), 'R Foot=': flat(-12), 'L UpperArm': (1, a, .06), 'L Forearm': (1, a, .04), 'R UpperArm': (-1, a, .02), 'R Forearm': (-1, a, .02)}
    def tree(w): return {'spine': [rx(-1 - w), I, I, I], 'L Thigh': (-.035, -1, .0), 'L Calf': (-.02, -1, -.01), 'L Foot=': flat(0), 'R Thigh': (-.80, -.62, .22), 'R Calf': (.80, -.62, -.08), 'R Foot': (.25, -.95, .15), 'L UpperArm': (.34, .94, .03), 'L Forearm': (-.36 - .02 * w, .93, .05), 'R UpperArm': (-.34, .94, .03), 'R Forearm': (.36 + .02 * w, .93, .05)}
    def lotus(w): return {'root': rx(-6), 'spine': [rx(5), rx(2 - 1.2 * w), rx(0), I], 'head': rx(4), 'L Thigh': (.70, -.10, .72), 'R Thigh': (-.70, -.10, .72), 'L Calf': (-.93, -.12, .10), 'R Calf': (.93, -.14, .30), 'L Foot': (-.8, -.1, .3), 'R Foot': (.8, -.1, .4), 'L UpperArm': (.34, -.92, .20), 'R UpperArm': (-.34, -.92, .20), 'L Forearm': (.42, -.42, .80), 'R Forearm': (-.42, -.42, .80)}
    def bend(a, arm, leg_, knee=0, look=0): # a: 腰からの前屈 / arm: 腕の向き / leg_: 脚の後ろへの傾き
        l = math.radians(leg_); return {'root': rx(a * .84), 'spine': [rx(a * .05), rx(a * .05), rx(a * .04), rx(a * .02)], 'head': rx(look), 'L Thigh': (.05, -math.cos(l), -math.sin(l) + knee), 'R Thigh': (-.05, -math.cos(l), -math.sin(l) + knee), 'L Calf': (0.02, -math.cos(l), -math.sin(l) - knee), 'R Calf': (-.02, -math.cos(l), -math.sin(l) - knee), 'L Foot=': flat(4), 'R Foot=': flat(-4), 'L UpperArm': arm, 'L Forearm': arm, 'R UpperArm': (-arm[0], *arm[1:]), 'R Forearm': (-arm[0], *arm[1:])}
    def dog(w=0):
        best = None  # 手と足が同時に床につく前屈の角度をさがす
        for a in range(100, 156, 2):
            r = math.radians(a); p = bend(a, (.06, math.cos(r), math.sin(r)), 30 + w); M, T, v = solve(J, V, WI, WW, p); h = min(v[np.isin(WI[:, 0], [IX['L Hand'], IX['R Hand']])][:, 1]); f = min(v[np.isin(WI[:, 0], [IX['L Foot'], IX['R Foot'], IX['L Toe0'], IX['R Toe0']])][:, 1])
            if best is None or abs(h - f) < best[0]: best = (abs(h - f), p)
        return best[1]
    DG = dog(); up = bend(-6, (.12, .98, .12), 0, 0, -8); fold = bend(150, (.10, -.98, .14), -3, 0, 10); half = bend(80, (.10, -.75, .55), 0, 0, -20)
    sit = lambda w: {'spine': [rx(4), rx(5 + w), rx(4), rx(2)], 'head': rx(8), 'L Thigh': (.14, -.06, 1), 'R Thigh': (-.14, -.06, 1), 'L Calf': (.02, -1, .05), 'R Calf': (-.02, -1, .05), 'L Foot=': flat(5), 'R Foot=': flat(-5), 'L UpperArm': (.22, -.86, .46), 'R UpperArm': (-.22, -.86, .46), 'L Forearm': (-.18, -.05 + .03 * w, 1), 'R Forearm': (.18, -.05 - .03 * w, 1)}
    rec = lambda w: {'root': rx(-52), 'spine': [rx(3), rx(3 + w), rx(3), rx(6)], 'head': rx(6), 'L Thigh': (.10, .16, 1), 'R Thigh': (-.10, .16, 1), 'L Calf': (.03, -.16, 1), 'R Calf': (-.03, -.10, 1), 'L Foot': (.1, .75, .7), 'R Foot': (-.1, .75, .7), 'L UpperArm': (.42, -.72, .30), 'R UpperArm': (-.42, -.72, .30), 'L Forearm': (-.10, -.10, 1), 'R Forearm': (.10, -.10, 1)}
    wv = [math.sin(2 * math.pi * k / 12) for k in range(12)]; keys = [up, up, half, fold, DG, DG, DG, fold, half]; return {'warrior': [warrior(w) for w in wv], 'treepose': [tree(w) for w in wv], 'lotus': [lotus(w) for w in wv], 'dog': [DG] * 2, 'flow': ('morph', keys, 5), 'sitwork': [sit(w) for w in wv], 'recline': [rec(w) for w in wv]}
out = bytearray(); test = {}
def put(b):
    while len(out) % 4: out.append(0)
    o = len(out); out.extend(b); return o
SZ = {'p': 12, 'nm': 4, 'u': 4, 'j': 4, 'w': 4}
for av, a in H['av'].items():
    n = a['n']; rd = lambda k, t, c: np.frombuffer(B, t, n * c, a['a'][k]).reshape(n, c); V = rd('p', 'f4', 3).astype('f8'); WI = rd('j', 'u1', 4).astype('i4'); WW = rd('w', 'u1', 4) / 255.; nb = len(BN); clips = {k: v for k, v in a['clips'].items() if k not in NEW}; rows = max(r + c for r, c in clips.values()); raw = np.frombuffer(B, 'f2', rows * nb * 8, a['a']['b']).reshape(rows, nb, 8); R = raw.astype('f8'); QM = q2m(R[:, :, :4].reshape(-1, 4) / np.linalg.norm(R[:, :, :4].reshape(-1, 4), axis=1)[:, None]).reshape(rows, nb, 3, 3); TR = R[:, :, 4:7]; J = {}
    for b in BN[1:]:
        i, p = IX[b], IX[PAR[b]]; A = (QM[:, p] - QM[:, i]).reshape(-1, 3); y = (TR[:, i] - TR[:, p]).reshape(-1); w = V[(WI[:, 0] == i) & (WW[:, 0] > .5)]; g = w.mean(0) if len(w) else np.zeros(3); lam = 1e-3 * len(A) if len(w) else 0; J[b] = np.linalg.solve(A.T @ A + lam * 1e-2 * np.eye(3), A.T @ y + lam * 1e-2 * g)
    J['Pelvis'] = (J['L Thigh'] + J['R Thigh']) / 2 + np.array([0, .04, 0]); add = []; r0 = rows
    for cn, ps in poses(J, V, WI, WW).items():
        fr = []
        if ps[0] == 'morph':
            K = [solve(J, V, WI, WW, p)[:2] for p in ps[1]]; Q = [np.array([m2q(m) for m in M]) for M, _ in K]
            for i in range(len(K)):
                j = (i + 1) % len(K)
                for s in range(ps[2]):
                    u = s / ps[2]; u = u * u * (3 - 2 * u); q = np.array([a0 * (1 - u) + (b0 if a0 @ b0 >= 0 else -b0) * u for a0, b0 in zip(Q[i], Q[j])]); q /= np.linalg.norm(q, axis=1)[:, None]; m = q2m(q); P = {'Pelvis': J['Pelvis'].copy()}
                    for b in BN[1:]: P[b] = P[PAR[b]] + m[IX[PAR[b]]] @ (J[b] - J[PAR[b]])
                    T = np.array([P[b] - m[k] @ J[b] for k, b in enumerate(BN)]); v = sum(WW[:, k:k + 1] * (np.einsum('nij,nj->ni', m[WI[:, k]], V) + T[WI[:, k]]) for k in range(3)); T[:, 1] -= v[:, 1].min(); fr.append((q, T))
        else: fr = [(np.array([m2q(m) for m in M]), T) for M, T, _ in (solve(J, V, WI, WW, p) for p in ps)]
        pv = None
        for q, T in fr:
            if pv is not None: q = np.where((q * pv).sum(1, keepdims=True) < 0, -q, q)
            pv = q; add.append(np.concatenate([q, T, np.zeros((nb, 1))], 1))
        clips[cn] = [r0, len(fr)]; r0 += len(fr)
    if av == 'f08': test = {'V': V, 'WI': WI, 'WW': WW, 'F': np.frombuffer(B, 'u2', a['i'], a['a']['ix']).reshape(-1, 3), 'rows': np.array(add), 'clips': {k: [v[0] - rows, v[1]] for k, v in clips.items() if k in NEW}, 'J': J}
    allr = np.concatenate([raw, np.array(add).astype('f2')]); A = {k: put(B[a['a'][k]:a['a'][k] + n * s]) for k, s in SZ.items()}; A['ix'] = put(B[a['a']['ix']:a['a']['ix'] + a['i'] * 2]); A['b'] = put(allr.astype('f2').tobytes()); a['a'] = A; a['rows'] = len(allr); a['clips'] = clips; print(av, 'rows', rows, '→', len(allr), 'thigh', J['L Thigh'].round(2), 'hand', J['L Hand'].round(2))
c = H['camel']; H['camel'] = {**c, 'a': {**{k: put(B[c['a'][k]:c['a'][k] + c['n'] * s]) for k, s in (('p', 12), ('nm', 4), ('u', 4))}, 'ix': put(B[c['a']['ix']:c['a']['ix'] + c['i'] * 2])}}
open(D + '/people.txt', 'wb').write(base64.b64encode(bytes(out))); json.dump(H, open(D + '/people.json', 'w'), separators=(',', ':')); print('MB', len(out) / 1e6)
if '--test' in sys.argv:
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (1500, 460), '#223'); g = ImageDraw.Draw(im); x = 0; V, WI, WW, F = test['V'], test['WI'], test['WW'], test['F']; show = [('warrior', 0), ('treepose', 0), ('lotus', 0), ('dog', 0), ('flow', 0), ('flow', 10), ('flow', 15), ('sitwork', 0), ('recline', 0)]
    for k, (cn, f) in enumerate(show):
        r = test['rows'][test['clips'][cn][0] + f]; M = q2m(r[:, :4]); T = r[:, 4:7]; v = sum(WW[:, i:i + 1] * (np.einsum('nij,nj->ni', M[WI[:, i]], V) + T[WI[:, i]]) for i in range(3))
        for row, ya in enumerate((0, 75)):
            q = v @ ry(ya).T; tri = q[F]; o = np.argsort(tri[:, :, 2].mean(1)); nn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); nn /= np.linalg.norm(nn, axis=1)[:, None] + 1e-9
            for i in o:
                if nn[i, 2] < 0: continue
                s = int(60 + 190 * max(0, nn[i] @ N((.4, .6, .7)))); g.polygon([(83 + k * 166 + p[0] * 95, 215 + row * 225 - p[1] * 95) for p in tri[i]], fill=(s, s, min(255, s + 10)))
    im.save(sys.argv[sys.argv.index('--test') + 1])

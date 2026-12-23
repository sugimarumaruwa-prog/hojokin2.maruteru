"""Microsoft Rocketbox (MIT) の人物と動きを、ゲーム用の軽い形にする。
使い方: python people.py <rocketbox/Assets> <web/assets>
座標: アーマチュア空間 X前 Y左 Z上 [cm] → ゲーム (Y,Z,X)/100、正面は +z"""
import bpy, sys, glob, json, os, math
import numpy as np
from PIL import Image
ROOT, OUT = sys.argv[1:3]
BN = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
PAR = {'Spine': 'Pelvis', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in 'LR': PAR |= {f'{s} Clavicle': 'Neck', f'{s} UpperArm': f'{s} Clavicle', f'{s} Forearm': f'{s} UpperArm', f'{s} Hand': f'{s} Forearm', f'{s} Thigh': 'Pelvis', f'{s} Calf': f'{s} Thigh', f'{s} Foot': f'{s} Calf', f'{s} Toe0': f'{s} Foot'}
IX = {b: i for i, b in enumerate(BN)}; FPS = 12
def m3(m): return np.array(m)[:3, :3] / np.linalg.norm(np.array(m)[:3, 0])
def imp(p):
    b = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=p); return [o for o in bpy.data.objects if o not in b]
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def orth(R): u, _, v = np.linalg.svd(R); return u @ v
# ---- 動き
def load(name, folder='all_animations_max_motextr_static', whole=0):
    reset(); f = glob.glob(f'{ROOT}/Animations/{folder}/{name}.max.fbx')[0]; A = next(o for o in imp(f) if o.type == 'ARMATURE'); a, b = A.animation_data.action.frame_range; n = int(b - a); fr = np.arange(whole) * n / whole if whole else np.arange(0, n, 30 / FPS); R = np.zeros((len(fr), 22, 3, 3)); P = np.zeros((len(fr), 3)); T = np.zeros((len(fr), 3)); fing = None
    M0 = np.array(A.matrix_world); B0 = np.linalg.inv(np.array([[0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.]]))
    for k, f in enumerate(fr):
        bpy.context.scene.frame_set(int(a + f), subframe=float(f % 1)); mw = B0 @ np.array(A.matrix_world)
        for b, i in IX.items(): R[k, i] = m3(mw @ np.array(A.pose.bones['Bip01 ' + b].matrix))
        P[k] = (mw @ np.array(A.pose.bones['Bip01 Pelvis'].matrix))[:3, 3] * 100
        if fing is None:
            fing = {}
            for b in A.pose.bones:
                if 'Finger' in b.name: h = 'Bip01 ' + ('L' if ' L ' in b.name else 'R') + ' Hand'; fing[b.name] = m3(A.pose.bones[h].matrix).T @ m3(b.matrix)
    leg = np.linalg.norm(np.array(A.data.bones['Bip01 L Calf'].head_local) - np.array(A.data.bones['Bip01 L Thigh'].head_local)) + np.linalg.norm(np.array(A.data.bones['Bip01 L Foot'].head_local) - np.array(A.data.bones['Bip01 L Calf'].head_local))
    bpy.context.scene.frame_set(int(a) + n); end = (B0 @ np.array(A.matrix_world) @ np.array(A.pose.bones['Bip01 Pelvis'].matrix))[:3, 3] * 100 - P[0]
    print(name, n, len(fr), 'frames', end.round(1), flush=True); return {'end': end, 'R': R, 'P': P, 'leg': leg, 'f': fing}
def loop(c, sec, start=0, fade=5):
    n = min(int(sec * FPS), len(c['P']) - start - fade - 1); R = c['R'][start:start + n].copy(); P = c['P'][start:start + n].copy()
    for i in range(fade):
        t = (i + 1) / (fade + 1); j = start - fade + i
        # 末尾を先頭の直前の動きへ寄せる
        k = n - fade + i; j = start + i if start < fade else j; src = c['R'][start] if start < fade else c['R'][j]; R[k] = np.array([orth(a * (1 - t) + b * t) for a, b in zip(R[k], src)]); P[k] = P[k] * (1 - t) + (c['P'][start] if start < fade else c['P'][j]) * t
    return {**c, 'R': R, 'P': P}
def cycle(c):
    """歩きは素材がちょうど1周期。前進ぶんだけ抜く"""
    R, P = c['R'], c['P']; n = len(P); v = c['end'] / n; PP = np.array([P[k] - np.array([v[0], v[1], 0]) * k for k in range(n)]); PP[:, :2] -= PP[:, :2].mean(0); sp = float(np.linalg.norm(v[:2]) * FPS / 100); print('walk', n, 'speed m/s', sp); return {**c, 'P': PP, 'v': sp}
C = {k: load(k) for k in ('m_take_picture', 'm_cell_phone_textmessage', 'm_dancing_cool', 'm_dancing_neutral', 'm_cheer_01', 'm_claphands_01', 'm_gestic_talk_excited_01', 'm_gestic_talk_neutral_01', 'm_gestic_listen_neutral_01', 'm_idle_neutral_01', 'm_wave_01', 'm_sit_chair_idle_neutral_01', 'm_work_table')}
wk = sorted(glob.glob(f'{ROOT}/Animations/*_xy/m_walk_neutral*.max.fbx')); print(wk); WALK = cycle(load(os.path.basename(wk[0])[:-8], os.path.basename(os.path.dirname(wk[0])), 13)); FING = C['m_idle_neutral_01']['f']
idle = loop(C['m_idle_neutral_01'], 5, 10)
def rep(c, n): k = [i % len(c['P']) for i in range(n)]; return {**c, 'R': c['R'][k], 'P': c['P'][k]}
# 名前: (下地, 手の位置合わせ, 上半身だけ下地を変える, 小物)
def phase(k, n): return 2 * math.pi * k / n
CL = {
 'idle': (idle, None, None), 'walk': (WALK, None, None), 'walkfilm': (rep(WALK, len(WALK['P'])), 'film', None), 'film': (idle, 'film', None), 'selfie': (idle, 'selfie', None),
 'stream': (loop(C['m_gestic_talk_excited_01'], 7, 12), None, None), 'mic': (loop(C['m_gestic_talk_neutral_01'], 6, 12), 'mic', None), 'camop': (idle, 'camop', None), 'listen': (loop(C['m_gestic_listen_neutral_01'], 5, 12), None, None),
 'text': (loop(C['m_cell_phone_textmessage'], 5, 30), None, None), 'dance': (loop(C['m_dancing_cool'], 7, 20), None, None), 'dance2': (loop(C['m_dancing_neutral'], 7, 20), None, None), 'cheer': (loop(C['m_cheer_01'], 4, 6), None, None), 'clap': (loop(C['m_claphands_01'], 4, 6), None, None),
 'wave': (loop(C['m_wave_01'], 4, 6), None, None), 'dj': (rep(loop(C['m_dancing_neutral'], 6, 20), 72), 'dj', None), 'drive': (loop(C['m_sit_chair_idle_neutral_01'], 2, 10), 'drive', None), 'bike': (rep(loop(C['m_sit_chair_idle_neutral_01'], 1, 10, 2), 12), 'bike', None)}
def rotto(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
def rz(d): t = math.radians(d); return np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1.]])
def ry(d): t = math.radians(d); return np.array([[math.cos(t), 0, math.sin(t)], [0, 1, 0], [-math.sin(t), 0, math.cos(t)]])
AVS = {'f08': 'Female_Adult_08', 'f14': 'Female_Adult_14', 'f05': 'Female_Adult_05', 'm06': 'Male_Adult_06', 'm16': 'Male_Adult_16', 'm12': 'Male_Adult_12', 'biz': 'Business_Male_01', 'chef': 'Chef_Female_01'}
buf = bytearray(); HEAD = {'bones': BN, 'fps': FPS, 'walk': WALK['v'], 'av': {}}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
def quat(R):
    w = np.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2; x = np.sqrt(max(0, 1 + R[0, 0] - R[1, 1] - R[2, 2])) / 2; y = np.sqrt(max(0, 1 - R[0, 0] + R[1, 1] - R[2, 2])) / 2; z = np.sqrt(max(0, 1 - R[0, 0] - R[1, 1] + R[2, 2])) / 2
    return np.array([math.copysign(x, R[2, 1] - R[1, 2]), math.copysign(y, R[0, 2] - R[2, 0]), math.copysign(z, R[1, 0] - R[0, 1]), w])
CY = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0.]])  # アーマチュア→ゲーム
def mesh_arrays(objs, ratio, groups):
    """頂点(角ごと)・法線・uv・重みを取り出す"""
    V = []; N = []; U = []; W = []; MA = []; F = []
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers): o.modifiers.remove(m)
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); gi = [groups(g.name) for g in o.vertex_groups]; me.calc_loop_triangles(); uv = me.uv_layers[0].data; cn = me.corner_normals
        ml = o.matrix_local if o.parent else o.matrix_world
        for t in me.loop_triangles:
            b = len(V); F.append((b, b + 1, b + 2))
            for l, vi in zip(t.loops, t.vertices):
                v = me.vertices[vi]; V.append(tuple(ml @ v.co)); N.append(tuple(cn[l].vector)); U.append(tuple(uv[l].uv)); MA.append(me.materials[t.material_index].name); w = {}
                for g in v.groups:
                    if g.weight > .001: w[g.group] = g.weight
                W.append([(gi[k], x) for k, x in w.items()])
    return np.array(V), np.array(N), np.array(U), W, MA, np.array(F)
def dedupe(cols, F):
    key = np.concatenate([np.round(c.astype('f8') * s).astype('i8') for c, s in cols], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); return first, inv[F]
def tga(f): return Image.open(f)
for av, nm in AVS.items():
    reset(); d = glob.glob(f'{ROOT}/Avatars/*/{nm}')[0]; ob = imp(glob.glob(d + '/Export/*.fbx')[0]); A = next(o for o in ob if o.type == 'ARMATURE'); ms = [o for o in ob if o.type == 'MESH' and len(o.data.polygons) > 100]
    ntri = sum(len(p.vertices) - 2 for o in ms for p in o.data.polygons); RB = {b.name: np.array(b.matrix_local) for b in A.data.bones}; par = {b.name: b.parent.name if b.parent else None for b in A.data.bones}
    def red(n):
        while n and n.replace('Bip01 ', '') not in IX: n = par[n]
        return IX[(n or 'Bip01 Pelvis').replace('Bip01 ', '')]
    names = {}
    V, N, U, W, MA, F = mesh_arrays(ms, min(1, 4200 / ntri), lambda n: names.setdefault(n, n))
    # 指を自然な形にしてから手にまとめる
    FM = {}
    def posed(b):
        if b in FM: return FM[b]
        M = RB[b].copy()
        if 'Finger' in b and b in FING:
            p = par[b]; h = 'Bip01 ' + ('L' if ' L ' in b else 'R') + ' Hand'; M = posed(p) @ np.linalg.inv(RB[p]) @ RB[b]; M[:3, :3] = m3(RB[h]) @ FING[b]
        FM[b] = M; return M
    X = {b: posed(b) @ np.linalg.inv(RB[b]) for b in RB if 'Finger' in b}
    J = np.zeros((len(V), 4), 'i4'); WW = np.zeros((len(V), 4))
    for i, w in enumerate(W):
        s = sum(x for _, x in w) or 1; v = np.zeros(3); n = np.zeros(3); acc = {}
        for b, x in w:
            x /= s; Mx = X.get(b)
            if Mx is None: v += V[i] * x; n += N[i] * x
            else: v += (Mx[:3, :3] @ V[i] + Mx[:3, 3]) * x; n += Mx[:3, :3] @ N[i] * x
            r = red(b) if b in RB else 0; acc[r] = acc.get(r, 0) + x
        if w: V[i] = v; N[i] = n / (np.linalg.norm(n) or 1)
        for k, (r, x) in enumerate(sorted(acc.items(), key=lambda t: -t[1])[:3]): J[i, k] = r; WW[i, k] = x
        WW[i] /= WW[i].sum() or 1
    # 画像を1枚へ
    at = Image.new('RGBA', (1024, 640)); tx = glob.glob(d + '/Textures/*color*.tga'); slot = {'body': (0, 0, 640), 'head': (640, 0, 384), 'opacity': (640, 384, 256)}
    for k, (x, y, s) in slot.items():
        f = [t for t in tx if k in os.path.basename(t).lower()]
        if f: im = tga(f[0]).convert('RGBA' if k == 'opacity' else 'RGB').convert('RGBA').resize((s, s), Image.LANCZOS); at.paste(im, (x, y))
    at.save(f'{OUT}/p_{av}.webp', quality=86, method=5, exact=True); U = U - np.floor(U.reshape(-1, 3, 2).mean(1)).repeat(3, 0); U = np.clip(U, 0.002, .998)
    for i, m in enumerate(MA): k = next((k for k in slot if k in m.lower()), 'body'); x, y, s = slot[k]; U[i] = ((x + U[i, 0] * s) / 1024, 1 - (y + (1 - U[i, 1]) * s) / 640)
    hip = {b: RB['Bip01 ' + b][:3, 3] for b in BN}; RR = {b: m3(RB['Bip01 ' + b]) for b in BN}; ground = min(V[:, 2].min(), -80); leg = np.linalg.norm(hip['L Calf'] - hip['L Thigh']) + np.linalg.norm(hip['L Foot'] - hip['L Calf']); rows = []; clips = {}; props = {}
    footz = min(hip['L Foot'][2], hip['R Foot'][2])
    def ik(P, R, chain, tgt, pole, sub):
        a, b, c = chain; la = np.linalg.norm(hip[b] - hip[a]); lb = np.linalg.norm(hip[c] - hip[b]); d = tgt - P[a]; D = min(np.linalg.norm(d), (la + lb) * .995); d = d / np.linalg.norm(d); x = (la * la - lb * lb + D * D) / (2 * D); h = math.sqrt(max(0, la * la - x * x)); q = pole - d * (pole @ d); q /= np.linalg.norm(q); e = P[a] + d * x + q * h; g = P[a] + d * D
        Q = rotto(P[b] - P[a], e - P[a]); R[a] = Q @ R[a]; oldc = Q @ (P[c] - P[b]); Rb = Q @ R[b]; Q2 = rotto(oldc, g - e); rel = R[b].T @ R[c]; R[b] = Q2 @ Rb; P[b] = e; P[c] = g; R[c] = R[b] @ sub if sub is not None else R[b] @ rel
    subh = {s: RR[f'{s} Forearm'].T @ RR[f'{s} Hand'] for s in 'LR'}
    for cn, (c, mode, _) in CL.items():
        n = len(c['P']); r0 = len(rows); fr = []
        for k in range(n):
            R = {b: c['R'][k, i].copy() for b, i in IX.items()}; P = {'Pelvis': c['P'][k] * (leg / c['leg']) * np.array([1, 1, 1])}
            for b in BN[1:]: p = PAR[b]; P[b] = P[p] + R[p] @ (RR[p].T @ (hip[b] - hip[p]))
            sh = (P['L UpperArm'] + P['R UpperArm']) / 2; hd = P['Head']; ph = phase(k, n); q = None
            if mode in ('drive', 'bike'):
                P0 = P['Pelvis'].copy(); 
            if mode == 'film':
                yw = 14 * math.sin(ph) if cn == 'film' else 0; t = hd + rz(yw) @ np.array([36, 0, 1.0]); 
                for s, y in (('L', 6.5), ('R', -6.5)): ik(P, R, (f'{s} UpperArm', f'{s} Forearm', f'{s} Hand'), t + rz(yw) @ np.array([-5, y * 1.35, -5]), np.array([-.1, 1 if s == 'L' else -1, -1.2]), subh[s])
                R['Head'] = rz(yw * .8) @ R['Head']; q = ('phone', 'R Hand', t, rz(yw), 1)
            if mode == 'selfie':
                yw = -24 + 9 * math.sin(ph); t = hd + rz(yw) @ np.array([54, 0, 12.0]); ik(P, R, ('R UpperArm', 'R Forearm', 'R Hand'), t + np.array([-4, -1, -7]), np.array([-.1, -1, -.8]), subh['R']); R['Head'] = rz(yw * .8) @ ry(-8) @ R['Head']; q = ('phone', 'R Hand', t, rz(yw + 180) @ ry(12), 0)
            if mode == 'mic': t = hd + np.array([15, -4, -3.]); ik(P, R, ('R UpperArm', 'R Forearm', 'R Hand'), t + np.array([1, -5, -11]), np.array([-.2, -1, -1]), subh['R']); q = ('mic', 'R Hand', t, np.eye(3), 0)
            if mode == 'camop':
                t = hd + np.array([8, -19, 4.]); ik(P, R, ('R UpperArm', 'R Forearm', 'R Hand'), t + np.array([15, 0, -8]), np.array([-.1, -1, -1]), subh['R']); ik(P, R, ('L UpperArm', 'L Forearm', 'L Hand'), t + np.array([25, 4, -5]), np.array([.2, .6, -1]), subh['L']); q = ('cam', 'R Hand', t, np.eye(3), 0)
            if mode == 'dj':
                a = max(0, math.sin(ph)) ** 3; up = max(0, math.sin(ph * 1 + math.pi)) ** 6
                for s, y in (('L', 24), ('R', -24)): u = up if s == 'R' else 0; tg = np.array([sh[0] * .3 + 42 + 4 * math.sin(ph * 6 + y), y + 6 * math.sin(ph * 3 + y), 14 + 2 * math.sin(ph * 12)]); tg = tg * (1 - u) + np.array([22, -34, 118 + 6 * math.sin(ph * 12)]) * u; ik(P, R, (f'{s} UpperArm', f'{s} Forearm', f'{s} Hand'), tg, np.array([-.3, 1 if s == 'L' else -1, -.9]), subh[s])
                R['Head'] = ry(9 + 9 * math.sin(ph * 12)) @ R['Head']
            if mode == 'drive':
                for s, y in (('L', 16), ('R', -16)): ik(P, R, (f'{s} UpperArm', f'{s} Forearm', f'{s} Hand'), P['Pelvis'] + np.array([43, y, 30]), np.array([-.1, .5 if s == 'L' else -.5, -1]), subh[s]); ik(P, R, (f'{s} Thigh', f'{s} Calf', f'{s} Foot'), P['Pelvis'] + np.array([66, y * .75, -30]), np.array([.2, 0, 1]), None)
            if mode == 'bike':
                L = ry(16)
                for b in ('Spine', 'Spine1', 'Spine2', 'Neck', 'L Clavicle', 'R Clavicle', 'L UpperArm', 'R UpperArm', 'L Forearm', 'R Forearm', 'L Hand', 'R Hand'): R[b] = L @ R[b]
                for b in BN[1:]: p = PAR[b]; P[b] = P[p] + R[p] @ (RR[p].T @ (hip[b] - hip[p]))
                for s, y, o in (('L', 1, 0), ('R', -1, math.pi)):
                    ik(P, R, (f'{s} UpperArm', f'{s} Forearm', f'{s} Hand'), P['Pelvis'] + np.array([50, y * 25, 26]), np.array([-.2, y * .6, -1]), subh[s])
                    a = -ph + o; ik(P, R, (f'{s} Thigh', f'{s} Calf', f'{s} Foot'), P['Pelvis'] + np.array([20 + 17 * math.cos(a), y * 12, -62 + 17 * math.sin(a)]), np.array([1, y * .05, .3]), None); R[f'{s} Foot'] = RR[f'{s} Foot'].copy()
            for s in 'LR': 
                for b in ('Hand', 'Toe0'): p = PAR[f'{s} {b}']; P[f'{s} {b}'] = P[p] + R[p] @ (RR[p].T @ (hip[f'{s} {b}'] - hip[p]))
            fr.append((R, P)); 
            if k == 0 and q:
                kind, bn, t, Q, _ = q; Ri, Pi = RR[bn], hip[bn]; M = np.eye(4); M[:3, :3] = Ri @ R[bn].T @ Q; M[:3, 3] = Pi + Ri @ R[bn].T @ (t - P[bn]); G = np.eye(4); G[:3, :3] = CY @ M[:3, :3] @ CY.T; G[:3, 3] = CY @ (M[:3, 3] - np.array([0, 0, ground])) / 100; props[cn] = {'k': kind, 'b': IX[bn], 'm': [round(float(x), 4) for x in G[:3].ravel()]}
        # 足が地面に着く高さへそろえる
        lo = min(min(P['L Foot'][2] + min(0, 0), P['R Foot'][2]) for R, P in fr); dz = 0 if mode in ('drive', 'bike') else footz - lo; base = np.array([0, 0, dz])
        if mode in ('drive', 'bike'): base = -fr[0][1]['Pelvis'] + np.array([0, 0, ground])
        prev = None
        for R, P in fr:
            row = []
            for i, b in enumerate(BN):
                S = R[b] @ RR[b].T; t = P[b] + base - S @ hip[b]; S = orth(CY @ S @ CY.T); g0 = np.array([0, 0, ground]); t = CY @ (t + S.T @ np.zeros(3) + (CY.T @ S @ CY) @ g0 - g0) / 100; qv = quat(S)
                if prev is not None and qv @ prev[i] < 0: qv = -qv
                row.append((qv, t))
            prev = [x[0] for x in row]; rows.append(np.array([np.concatenate([q, t, [0]]) for q, t in row]).reshape(-1))
        clips[cn] = [r0, len(rows) - r0]
    Vg = (V - np.array([0, 0, ground])) @ CY.T / 100; Ng = N @ CY.T; first, idx = dedupe([(Vg, 1e4), (Ng, 40), (U, 4096), (J, 1), (WW, 60)], F); w8 = np.round(WW[first] * 255); w8[:, 0] += 255 - w8.sum(1)
    HEAD['av'][av] = {'n': len(first), 'i': idx.size, 'rows': len(rows), 'h': round(float(Vg[:, 1].max()), 3), 'clips': clips, 'props': props, 'a': {'p': put(Vg[first].astype('f4')), 'nm': put(np.pad(np.round(Ng[first] * 127), ((0, 0), (0, 1))).astype('i1')), 'u': put(np.round(U[first] * 65535).astype('u2')), 'j': put(J[first].astype('u1')), 'w': put(w8.astype('u1')), 'ix': put(idx.ravel().astype('u2')), 'b': put(np.array(rows).astype('f2'))}}
    print(av, len(first), idx.size // 3, 'rows', len(rows), 'height', Vg[:, 1].max().round(2), sorted(set(MA)), flush=True)
# ラクダ
reset(); d = glob.glob(f'{ROOT}/Animals/Camel_OneHump_01')[0]; ob = imp(glob.glob(d + '/Export/*.fbx')[0]); ms = [o for o in ob if o.type == 'MESH' and len(o.data.polygons) > 100]; nt = sum(len(p.vertices) - 2 for o in ms for p in o.data.polygons); V, N, U, W, MA, F = mesh_arrays(ms, min(1, 3500 / nt), lambda n: n); print('camel', V.min(0), V.max(0), set(MA)); V = V - np.array([0, 0, V[:, 2].min()]); Vg = V @ CY.T / 100; Ng = N @ CY.T; first, idx = dedupe([(Vg, 1e4), (Ng, 40), (U, 4096)], F); tx = glob.glob(d + '/Textures/*color*.tga'); print(tx); tga(tx[0]).convert('RGB').resize((512, 512), Image.LANCZOS).save(OUT + '/p_camel.webp', quality=84)
HEAD['camel'] = {'n': len(first), 'i': idx.size, 'a': {'p': put(Vg[first].astype('f4')), 'nm': put(np.pad(np.round(Ng[first] * 127), ((0, 0), (0, 1))).astype('i1')), 'u': put(np.round((U[first] % 1) * 65535).astype('u2')), 'ix': put(idx.ravel().astype('u2'))}}
open(OUT + '/people.bin', 'wb').write(buf); json.dump(HEAD, open(OUT + '/people.json', 'w'), separators=(',', ':')); print('people.bin', len(buf) / 1e6, 'MB')

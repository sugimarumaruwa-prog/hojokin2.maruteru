"""CC0 のボート・車(Grab3D)を部品ごとの軽い形にする。使い方: python vehicles.py <glbのある所> <web/assets>
ゲーム座標(+z が前, y 上)。"""
import bpy, sys, json, numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; buf = bytearray(); HEAD = {}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for nm in ('speedboat', 'car'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{nm}.glb'); HEAD[nm] = []; ims = {}
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        me = o.data; me.calc_loop_triangles(); mw = np.array(o.matrix_world); piv = mw[:3, 3]; R = mw[:3, :3]; uv = me.uv_layers[0].data if me.uv_layers else None; cn = me.corner_normals; P = []; N = []; U = []; F = []
        for mi in range(max(1, len(me.materials))):
            mat = me.materials[mi] if me.materials else None; P, N, U, F = [], [], [], []
            for t in me.loop_triangles:
                if t.material_index != mi: continue
                b = len(P); F.append((b, b + 1, b + 2))
                for l, v in zip(t.loops, t.vertices): P.append(R @ np.array(me.vertices[v].co)); N.append(R @ np.array(cn[l].vector)); U.append(tuple(uv[l].uv) if uv else (0, 0))
            if not P: continue
            c = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)  # Blender(-Yが前) → (x左, y上, z前)
            P, N, U, F = np.array(P), np.array(N), np.array(U), np.array(F); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; P = c(P); N = c(N); key = np.concatenate([np.round(P * 5000), np.round(N * 60), np.round(U * 4096)], 1).astype('i8'); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); idx = inv.ravel()[F].ravel(); tex = {}; base = [1, 1, 1, 1]; rough, metal = .5, 0
            if mat and mat.node_tree:
                b = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if b: base = [round(float(x), 3) for x in b.inputs['Base Color'].default_value]; base[3] = float(b.inputs['Alpha'].default_value); rough = float(b.inputs['Roughness'].default_value); metal = float(b.inputs['Metallic'].default_value)
                for n in mat.node_tree.nodes:
                    if n.type == 'TEX_IMAGE' and n.image:
                        k = 'n' if any(l.to_node.type == 'NORMAL_MAP' for l in n.outputs[0].links) else 'mr' if any(l.to_node.type in ('SEPARATE_COLOR', 'SEPRGB') for l in n.outputs[0].links) else 'b'; ims[k] = n.image; tex[k] = 1
            HEAD[nm].append({'name': o.name, 'mat': mat.name if mat else '', 'piv': [round(float(x), 4) for x in (piv[0], piv[2], -piv[1])], 'base': base, 'rough': rough, 'metal': metal, 'tex': tex, 'n': len(first), 'i': idx.size, 'box': [[round(float(x), 2) for x in P.min(0)], [round(float(x), 2) for x in P.max(0)]], 'a': {'p': put(P[first].astype('f4')), 'nm': put(np.pad(np.round(N[first] * 127), ((0, 0), (0, 1))).astype('i1')), 'u': put(U[first].astype('f4')), 'ix': put(idx.astype('u2'))}})
            print(nm, o.name, HEAD[nm][-1]['mat'], len(first), idx.size // 3, HEAD[nm][-1]['piv'], HEAD[nm][-1]['box'], base, round(rough, 2), round(metal, 2), tex)
    A = {k: np.empty(im.size[0] * im.size[1] * 4, 'f') for k, im in ims.items()}
    for k, im in ims.items(): im.pixels.foreach_get(A[k]); A[k] = (A[k].reshape(im.size[1], im.size[0], 4)[::-1] * 255 + .5).astype('u1')
    if 'b' in A: Image.fromarray(A['b'][:, :, :3]).resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/v_{nm}_b.webp', quality=88)
    if 'mr' in A and 'n' in A:  # R,G=法線 B=粗さ
        r = lambda k: np.array(Image.fromarray(A[k][:, :, :3]).resize((1024, 1024), Image.LANCZOS)); a, b = r('n'), r('mr'); Image.fromarray(np.dstack([a[:, :, 0], a[:, :, 1], b[:, :, 1]])).save(f'{OUT}/v_{nm}_n.webp', quality=88)
open(OUT + '/vehicles.bin', 'wb').write(buf); json.dump(HEAD, open(OUT + '/vehicles.json', 'w'), separators=(',', ':')); print(len(buf) / 1e6, 'MB')

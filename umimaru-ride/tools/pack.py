"""焼いた形と絵を、ゲームで読む形にまとめる。使い方: python pack.py <rd> <web> <字体(日本語)> <字体(英数)>"""
import sys, json, base64, glob, os, numpy as np
from PIL import Image
I, W = sys.argv[1:3]; A = W + '/assets'; os.makedirs(A, exist_ok=True); H, buf = {}, bytearray()
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return o
for f in sorted(glob.glob(I + '/m_*.npz')):
    n = os.path.basename(f)[2:-4]; d = np.load(f); p, nn, u, k = d['p'], d['n'], d['u'], d['k']; lo, hi = p.min(0), p.max(0); q = np.round((p - lo) / (hi - lo) * 65535).astype('u2'); m = np.round(nn * 127).clip(-127, 127).astype('i1'); t = np.round(u.clip(0, 1) * 65535).astype('u2'); H[n] = dict(lo=lo.round(4).tolist(), sz=(hi - lo).round(4).tolist(), parts=[])
    for j in sorted(set(k)):
        s = k == j; r = np.concatenate([q[s].astype('i4'), m[s].astype('i4'), t[s].astype('i4')], 1); uq, ix = np.unique(r, axis=0, return_inverse=True); ix = ix.ravel(); nv = len(uq); pp = np.zeros((nv, 4), 'u2'); pp[:, :3] = uq[:, :3]; mm = np.zeros((nv, 4), 'i1'); mm[:, :3] = uq[:, 3:6]
        H[n]['parts'].append(dict(k=int(j), n=nv, i=len(ix), p=put(pp), nm=put(mm), u=put(uq[:, 6:8].astype('u2')), ix=put(ix.astype('u2' if nv < 65536 else 'u4')), w=2 if nv < 65536 else 4))
    im = Image.open(f'{I}/m_{n}.png').convert('RGB'); im.save(f'{A}/{n}.webp', quality=84, method=6); print(n, sum(x['i'] for x in H[n]['parts']) // 3, im.size)
open(A + '/models.txt', 'wb').write(base64.b64encode(buf)); json.dump(H, open(A + '/models.json', 'w'), separators=(',', ':'))
S = Image.new('RGB', (4096, 2048)); B = []
for i in range(10): S.paste(Image.open(f'{I}/f{i}.png').convert('RGB'), (i % 5 * 768, i // 5 * 1024)); B.append(json.load(open(f'{I}/f{i}.json')))
for j in range(8):  # 右の余り: 横の壁に使う無地 256×256
    src = Image.open(f'{I}/f{[0, 1, 2, 3, 4, 7, 9, 6][j]}.png').convert('RGB'); S.paste(src.crop((0, 262, 768, 282)).resize((256, 256), Image.BICUBIC) if j not in (0, 7) else src.crop((170, 250, 360, 290)).resize((256, 256), Image.BICUBIC), (3840, j * 256))
S.save(A + '/town.webp', quality=82, method=6); json.dump(B, open(A + '/town.json', 'w'), separators=(',', ':'))
for n, s in (('roof', 1024), ('stone', 768), ('planks', None), ('tower', None), ('ruin', 768)): im = Image.open(f'{I}/{n}.png').convert('RGB'); im.save(f'{A}/{n}.webp', quality=82, method=6)
Image.open(I + '/manga.png').convert('RGB').save(A + '/manga.webp', quality=86, method=6); Image.open(I + '/signs.png').convert('RGBA').save(A + '/signs.webp', quality=88, method=6)
Image.open(I + '/title.png').convert('RGBA').save(A + '/title.webp', quality=88, method=6)
if len(sys.argv) > 3:  # 見出しの字体(Mochiy Pop One, SIL OFL)を、使う字だけにする
    from fontTools import subset; tx = ''.join(open(f, encoding='utf8').read() for f in glob.glob(W + '/*.html') + glob.glob(W + '/js/*.js')); o = subset.Options(); o.flavor = 'woff2'; o.ignore_missing_glyphs = True; o.ignore_missing_unicodes = True
    for src, dst in zip(sys.argv[3:5], ('umi', 'umi_l')): f = subset.load_font(src, o); q = subset.Subsetter(o); q.populate(text=tx + '0123456789,'); q.subset(f); subset.save_font(f, f'{I}/{dst}.woff2', o)
    open(W + '/font.css', 'w').write(''.join("@font-face{font-family:Umi;font-display:swap;unicode-range:%s;src:url(data:font/woff2;base64,%s) format('woff2')}\n" % (rg, base64.b64encode(open(f'{I}/{d}.woff2', 'rb').read()).decode()) for d, rg in (('umi_l', 'U+0-FF'), ('umi', 'U+100-FFFF'))))
print({os.path.basename(f): os.path.getsize(f) // 1024 for f in sorted(glob.glob(A + '/*'))}, sum(os.path.getsize(f) for f in glob.glob(A + '/*')) // 1024, 'KB')

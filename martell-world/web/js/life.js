// 街の人と、行き交う車・船。歩く人は「サービスを実践している人」だけ
import * as T from '../vendor/three.module.min.js';
import { propMat, tripod, Geo } from './things.js';
import { deckY } from './world.js';
const D = Math.PI / 180, pol = (r, a) => [r * Math.cos(a * D), r * Math.sin(a * D)], face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
export class Life {
  constructor(scene, ppl, gar, nav) {
    this.ppl = ppl; this.scene = scene; this.gar = gar; this.nav = nav; this.tags = []; const A = (k, c, r, a, y, look, o) => { const [x, z] = pol(r, a); return ppl.add(k, c, x, y, z, look == null ? 0 : typeof look === 'number' ? look * D : face(x, z, ...look), o); }, tri = [], tag = (x, y, z, s) => this.tags.push({ x, y, z, s });
    // 戎橋: 看板を撮る人、自撮り、三脚の生配信
    const sg = pol(99, 278), dk = r => deckY(r) + .1, br = (r, off) => { const [x, z] = pol(r, 270); return [x + off, z]; };
    for (const [k, c, r, o, l] of [['f08', 'film', 82, 4.5, sg], ['m06', 'film', 79, 8.4, sg], ['f14', 'selfie', 75, 7.6, [-30, -60]], ['m12', 'selfie', 86, -4.6, [0, -60]], ['f05', 'stream', 77.5, -7.2, [10, -78]]]) { const [x, z] = br(r, o); ppl.add(k, c, x, dk(r), z, face(x, z, ...l)); }
    { const [x, z] = br(77.9, -5.1); tri.push([x, dk(77.9), z, face(x, z, ...br(77.5, -7.2))]); tag(...[br(77.5, -7.2)[0], dk(77) + 2.05, br(77.5, -7.2)[1]], 'まゆぱんを見て、生配信をはじめた人'); const s = br(75, 7.6); tag(s[0], dk(75) + 2.05, s[1], '自撮りで街を紹介中'); }
    // 川沿い2号店
    const by = 1.25; A('biz', 'wave', 97.9, 284.5, by, [0, 0]); A('m16', 'text', 94.9, 283.2, by, pol(98, 283.6)); A('f14', 'text', 94.7, 286.6, by, pol(98, 286.2)); { const p = pol(94.9, 283.2); tag(p[0], 3.4, p[1], '船の免許を申請中'); const q = pol(94.7, 286.6); tag(q[0], 3.4, q[1], '遊覧船の事業を準備中'); }
    // まゆぱん前
    A('chef', 'wave', 129.4, 315, 5.12, pol(118, 315)); A('f05', 'film', 126.8, 313.2, 5.12, pol(131, 315)); A('m06', 'selfie', 126.6, 317.4, 5.12, pol(110, 319)); A('f08', 'stream', 128.6, 319.6, 5.12, pol(122, 318.6)); { const a = pol(126.9, 319), b = pol(128.6, 319.6); tri.push([a[0], 5.12, a[1], face(...a, ...b)]); tag(b[0], 7.1, b[1], '動画を見て、自分も発信をはじめた人'); const c = pol(129.4, 315); tag(c[0], 7.1, c[1], 'まゆぱん'); }
    // 街ロケ
    A('f14', 'mic', 115.2, 325.6, 5.12, pol(115.2, 327.6)); A('m12', 'listen', 114.4, 325.7, 5.12, pol(115.2, 327.6)); A('m16', 'camop', 115.4, 327.7, 5.12, pol(114.8, 325.6)); { const p = pol(115.2, 325.6); tag(p[0], 7.1, p[1], '街ロケ、撮影中'); }
    // 天守・大樹
    for (const [k, c, x, z, l] of [['f08', 'selfie', -8, -39, [-7, -60]], ['m06', 'film', -4, -40, [-9, -8]], ['f05', 'film', 33, 31, [24, 20]], ['m12', 'selfie', 36, 26, [60, 40]]]) ppl.add(k, c, x, 5, z, face(x, z, ...l));
    // OceanCare・ビストロ
    const oc = pol(158, 110), bi = pol(158, 70); ppl.add('f14', 'stream', oc[0] + 6, 3.65, oc[1] + 9, 0); tri.push([oc[0] + 6, 3.65, oc[1] + 11, Math.PI]); tag(oc[0] + 6, 5.7, oc[1] + 9, 'OceanCareの使い方を配信中'); ppl.add('m06', 'clap', oc[0] + 9, 3.65, oc[1] + 11, -2); for (const [k, c, x, z, y] of [['f08', 'text', -4, 9, 2], ['m16', 'listen', -1.5, 9.6, -1.6], ['chef', 'idle', 3, 4, 0]]) ppl.add(k, c, bi[0] + x, 3.65, bi[1] + z, y);
    // DJ岬
    this.dj = [ppl.add('f05', 'dj', 316 + .35, 6, 0, -90 * D), ppl.add('m16', 'dj', 316 + .35, 6, 0, -90 * D, { on: false })]; const K = Object.keys(ppl.av), cl = ['dance', 'dance2', 'cheer', 'clap', 'dance', 'film', 'dance2']; this.crowd = []; for (let i = 0; i < 26; i++) { const x = 303 - (i % 13) * 1.9 - Math.random(), z = -9 + ((i * 7.3) % 18) + Math.random(); if (Math.abs(z) < 1.6 && x > 299) continue; this.crowd.push(ppl.add(K[i % 6], cl[i % 7], x, 5.06, z, face(x, z, 316, 0) + (Math.random() - .5) * .5, { sp: .9 + Math.random() * .2 })); }
    // 御宿キャメル
    const H = (x, z) => nav.camH(x, z); for (const [k, c, x, z, y] of [['m12', 'clap', -433, 63, -2.2], ['f14', 'film', -438, 65, -2.4], ['f08', 'selfie', -474, 90, 0], ['m06', 'idle', -446, 88, 1], ['biz', 'wave', -368, 6, 1.4], ['f05', 'film', -500, 89, .4]]) ppl.add(k, c, x, H(x, z) + (z > 85 ? .02 : .02), z, y);
    // 歩きながら撮る人(川沿い・歩道)
    this.walk = []; const wk = ppl.H.walk; for (const [k, r, a0, a1, y] of [['f08', 94.2, 292, 318, 1.22], ['m12', 96.4, 236, 262, 1.22], ['f14', 93.8, 40, 70, 1.22], ['m06', 95.4, 160, 200, 1.22], ['f05', 115.4, 272, 300, 5.13], ['m16', 129, 296, 312, 5.13], ['f08', 128.8, 252, 280, 5.13], ['m12', 96, 340, 20 + 360, 1.22], ['f05', 95, 110, 145, 1.22], ['m06', 129, 20, 42, 5.13]]) { const p = ppl.add(k, 'walkfilm', 0, y, 0, 0, { sp: .9 }); this.walk.push({ p, r, a0, a1, a: a0 + Math.random() * (a1 - a0), d: Math.random() < .5 ? 1 : -1, v: wk * .9 }); }
    const tg = tripod(); this.tri = new T.InstancedMesh(tg, gar.pm, tri.length); tri.forEach((t, i) => this.tri.setMatrixAt(i, new T.Matrix4().makeRotationY(t[3]).setPosition(t[0], t[1], t[2]))); this.tri.frustumCulled = false; scene.add(this.tri);
    // 車と船
    const col = ['#d8d4cc', '#1f3f8f', '#e7a51c', '#20242a', '#0c7a58', '#c0392b', '#e9e6df', '#6a7078']; this.cars = []; const NK = ['m06', 'f05', 'm16', 'f08', 'm12', 'f14'];
    for (let i = 0; i < 10; i++) { const m = gar.make('car', col[i % 8], true); scene.add(m); const dir = i % 2 ? 1 : -1, c = { m, r: dir > 0 ? 124.3 : 119.7, a: i * 36 + Math.random() * 12, d: dir, v: 9 + Math.random() * 3, u: 9, drv: ppl.add(NK[i % 6], 'drive', 0, 5, 0, 0, { off: [.31, .62, -.12] }) }; this.cars.push(c); }
    this.boats = []; for (let i = 0; i < 4; i++) { const m = gar.make('speedboat', ['#e24a2a', '#1b8a7a', '#f2b51d', '#3457c4'][i], true); scene.add(m); this.boats.push({ m, r: i % 2 ? 83 : 70.5, a: i * 90 + 40, d: i % 2 ? 1 : -1, v: 4.5 + i * .4, drv: ppl.add(NK[(i + 2) % 6], 'drive', 0, 0, 0, 0, { off: [-.45, .74, -.18] }), px: 0, pz: 0 }); }
    this.ferry = gar.cruise(); scene.add(this.ferry); this.fa = 0; this.fp = [0, 1, 2, 3, 4, 5].map(i => ppl.add(['f08', 'm06', 'f14', 'm12', 'f05', 'm16'][i], ['film', 'film', 'selfie', 'idle', 'film', 'clap'][i], 0, 0, 0, 0, { off: [i % 2 ? .95 : -.95, .62, -4.6 + i * 1.65], tw: i % 2 ? 1.2 : -1.2 }));
  }
  build() { this.ppl.build(this.scene); }
  update(dt, P, live) {
    const gx = P.x, gz = P.z;
    for (const w of this.walk) { const np = pol(w.r, w.a); if (Math.hypot(np[0] - gx, np[1] - gz) < 2.6 && P.mode !== 'drone') { w.p.clip = 'film'; w.p.yaw = face(...np, gx, gz); w.p.alt = 'walkfilm'; continue; } w.p.clip = 'walkfilm'; w.p.alt = 'film'; w.a += w.d * w.v * dt / w.r / D; if (w.a > w.a1) w.d = -1; if (w.a < w.a0) w.d = 1; w.p.x = np[0]; w.p.z = np[1]; const ty = -w.a * D + (w.d > 0 ? 0 : Math.PI); w.p.yaw += Math.atan2(Math.sin(ty - w.p.yaw), Math.cos(ty - w.p.yaw)) * Math.min(1, dt * 5); }
    for (const c of this.cars) { const [x, z] = pol(c.r, c.a), f = [-Math.sin(c.a * D) * c.d, Math.cos(c.a * D) * c.d]; let gap = 99; const chk = (qx, qz) => { const dx = qx - x, dz = qz - z, al = dx * f[0] + dz * f[1], s = Math.abs(dx * f[1] - dz * f[0]); if (al > 0 && al < 18 && s < 2) gap = Math.min(gap, al); }; if (P.ground) chk(gx, gz); for (const o of this.cars) if (o !== c && o.d === c.d) chk(o.x, o.z); const tv = gap < 18 ? Math.max(0, (gap - 6.5) * .8) : c.v; c.u += (tv - c.u) * Math.min(1, dt * 3); c.a += c.d * c.u * dt / c.r / D; c.x = x; c.z = z; const yaw = Math.atan2(f[0], f[1]); c.m.position.set(x, 5.0, z); c.m.rotation.y = yaw; Object.assign(c.drv, { x, y: 5, z, yaw }); }
    for (const b of this.boats) { const f = [-Math.sin(b.a * D) * b.d, Math.cos(b.a * D) * b.d], [x, z] = pol(b.r, b.a); let tv = b.v; if (P.sea) { const dx = gx - x, dz = gz - z, al = dx * f[0] + dz * f[1]; if (al > -4 && al < 16 && Math.abs(dx * f[1] - dz * f[0]) < 4) tv = 0; } b.u = (b.u ?? b.v) + (tv - (b.u ?? b.v)) * dt * 1.5; b.a += b.d * b.u * dt / b.r / D; const yaw = Math.atan2(f[0], f[1]), y = -.28 + Math.sin(performance.now() * .0012 + b.a) * .04; b.x = x; b.z = z; b.f = f; b.m.position.set(x, y, z); b.m.rotation.set(-.03, yaw, 0, 'YXZ'); Object.assign(b.drv, { x, y, z, yaw, pitch: -.03 }); }
    const F = P.ferry; if (F) this.setFerry(F.x, F.y, F.z, F.yaw, F.pitch, F.roll); else { const [x, z] = pol(86, 303); this.setFerry(...pol(83.6, 303).toSpliced(1, 0, 0), -303 * D, 0, Math.sin(performance.now() * .0008) * .012); }
    for (const c of this.crowd) c.sp = live ? 1.05 : .45;
  }
  setFerry(x, y, z, yaw, pitch, roll) { this.ferry.position.set(x, y, z); this.ferry.rotation.set(pitch, yaw, roll, 'YXZ'); for (const p of this.fp) { const c = Math.cos(yaw), s = Math.sin(yaw), [a, b, d] = p.off0 ||= p.off; p.x = x + a * c + d * s; p.y = y + b; p.z = z - a * s + d * c; p.off = [0, 0, 0]; p.yaw = yaw + p.tw; } }
}
export function buoy() { const G = new Geo(); G.col('#ff5a1f').tube([0, -.2, 0], [0, .5, 0], .5, .42, 14).tube([0, .5, 0], [0, 1.7, 0], .26, .08, 10); G.col('#ffe9b0').ball(.15, 0, 1.85, 0, [1, 1, 1], 6); return G.geo(); }

// 人物: 部位ごとのインスタンスを関節で動かす
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const paint = (g, f) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : [1, 1, 1]; a.set(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const cap = (r1, r2, len, y0) => { const pts = []; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r2, y0 - len - Math.cos(a) * r2 * .8)); } for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, y0 + Math.sin(a) * r1 * .8)); } return new THREE.LatheGeometry(pts, 10); };
const lathe = (a, sx, sz) => { const g = new THREE.LatheGeometry(a.map(p => new THREE.Vector2(...p)), 16); g.scale(sx, 1, sz); return g; };
const at = (g, x, y, z) => (g.translate(x, y, z), g);
export function makeCrowd(scene, max) {
  const headG = (() => { const h = new THREE.SphereGeometry(.105, 18, 16); h.scale(.9, 1.15, 1); at(h, 0, .16, .008); const n = new THREE.CylinderGeometry(.047, .055, .12, 10); at(n, 0, .02, -.008);
    const nose = new THREE.SphereGeometry(.016, 6, 5); nose.scale(.8, 1.3, 1); at(nose, 0, .15, .114); const e1 = at(new THREE.SphereGeometry(.011, 8, 6), -.035, .172, .1), e2 = at(new THREE.SphereGeometry(.011, 8, 6), .035, .172, .1), mo = at(new THREE.BoxGeometry(.036, .007, .01), 0, .102, .1);
    const dk = () => [.12, .09, .08]; return mergeGeometries([paint(h), paint(n), paint(nose), paint(e1, dk), paint(e2, dk), paint(mo, () => [.72, .42, .4])]); })();
  const hairS = (() => { const g = new THREE.SphereGeometry(.118, 18, 12, 0, 6.3, 0, 1.75); g.scale(.95, 1.12, 1.04); g.rotateX(-.42); return paint(at(g, 0, .178, -.006)); })();
  const hairL = (() => { const b = at(cap(.095, .06, .26, 0), 0, .14, 0); b.scale(1, 1, .48); at(b, 0, 0, -.068); return mergeGeometries([hairS.clone(), paint(b)]); })();
  const hatG = (() => { const g = new THREE.LatheGeometry([[0, .13], [.07, .125], [.11, .08], [.118, .01], [.25, -.018], [.255, -.03], [.115, -.005]].map(p => new THREE.Vector2(...p)), 22); g.rotateX(-.14); return paint(at(g, 0, .235, -.012), (x, y) => y > .235 && y < .275 ? [.25, .3, .32] : [1, 1, 1]); })();
  const G = {
    torso: paint(lathe([[0, -.02], [.125, 0], [.128, .1], [.14, .24], [.158, .38], [.15, .46], [.085, .515], [0, .525]], 1.08, .68)),
    hips: paint(lathe([[0, -.16], [.12, -.14], [.147, -.03], [.135, .06], [.12, .1], [0, .1]], 1.06, .76)),
    skirt: paint(lathe([[.25, -.42], [.22, -.28], [.17, -.05], [.125, .1], [0, .1]], 1, .82)),
    head: headG, hairS, hairL, hat: hatG,
    thigh: paint(cap(.085, .055, .4, 0)), 
    shin: (() => { const f = new THREE.SphereGeometry(.06, 10, 8); f.scale(.72, .55, 1.75); at(f, 0, -.435, .045); return mergeGeometries([paint(cap(.056, .036, .4, 0)), paint(f, () => [.9, .92, .95])]); })(),
    uarm: paint(cap(.05, .038, .25, 0)), farm: (() => { const h = new THREE.SphereGeometry(.036, 8, 7); h.scale(.75, 1.25, .95); at(h, 0, -.27, 0); return mergeGeometries([paint(cap(.036, .025, .225, 0)), paint(h)]); })(),
  };
  const n2 = { thigh: 2, shin: 2, uarm: 2, farm: 2 }, IM = {}, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68, side: THREE.DoubleSide });
  for (const k in G) { const m = IM[k] = new THREE.InstancedMesh(G[k], mat, max * (n2[k] || 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color()); m.count = 0; scene.add(m); }
  const O = (p) => { const o = new THREE.Object3D(); p && p.add(o); return o; };
  const rig = O(), hips = O(rig), torso = O(hips), head = O(torso), T = [O(hips), O(hips)], S = [O(T[0]), O(T[1])], A = [O(torso), O(torso)], E = [O(A[0]), O(A[1])];
  T[0].position.set(.082, -.05, 0); T[1].position.set(-.082, -.05, 0); S.forEach(s => s.position.y = -.42); A[0].position.set(.182, .435, 0); A[1].position.set(-.182, .435, 0); E.forEach(e => e.position.y = -.275); head.position.set(0, .52, 0); torso.position.y = .06;
  const col = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const hand = new THREE.Vector3();
  function pose(p, t) {
    const s = p.pose, f = p.ph || 0, w = Math.sin; let th = [0, 0], kn = [0, 0], ua = [.06, .06], uz = [.1, -.1], el = [-.2, -.2], lean = 0, y = .92, tw = 0, hx = 0, hy = w(t * .4 + f) * .25;
    if (s === 'walk' || s === 'run') { const r = s === 'run', a = p.step, k = r ? .85 : .52; th = [-w(a) * k, w(a) * k]; kn = [Math.max(0, w(a + 1.9)) * (r ? 1.4 : .85) + .06, Math.max(0, w(a + 1.9 + Math.PI)) * (r ? 1.4 : .85) + .06]; ua = [w(a) * k * .8, -w(a) * k * .8]; el = r ? [-1.4, -1.4] : [-.32, -.32]; lean = r ? .16 : .035; y += Math.abs(Math.cos(a)) * .035 - .02; tw = w(a) * .08; hy *= .5; }
    else if (s === 'sit') { y = .5; th = [-1.45, -1.5]; kn = [1.35, 1.4]; ua = [-.5, -.45]; el = [-.8, -.7]; lean = -.05; }
    else if (s === 'lie') { y = .46; th = [-1.4, -1.35]; kn = [.12, .3]; ua = [-.2, -2.6]; el = [-.3, -1.5]; lean = -.75; }
    else if (s === 'dance') { const b = t * 5.2 + f; y += Math.abs(w(b)) * .06 - .05; th = [-.2 - Math.max(0, w(b)) * .4, -.2 - Math.max(0, -w(b)) * .4]; kn = [.4 + Math.max(0, w(b)) * .6, .4 + Math.max(0, -w(b)) * .6]; ua = [-2.4 + w(b) * .4, -1.9 - w(b * .5) * .8]; uz = [.4, -.4]; el = [-.7, -.9]; tw = w(b * .5) * .3; }
    else if (s === 'give') { const c = (t * .42 + f) % 1, k = c < .55 ? w(c / .55 * Math.PI) : 0; ua = [-.75, -.35 - k * 1.05]; el = [-1.35, -1 + k * .75]; uz = [-.1, .05]; lean = k * .14; tw = k * .22; hx = .1; }
    else if (s === 'film') { ua = [-1.35, -1.35]; uz = [-.25, .25]; el = [-.75, -.75]; hx = .06; hy = 0; }
    else if (s === 'wave') { ua = [.05, -2.75]; uz = [.1, -.25 + w(t * 6 + f) * .22]; el = [-.2, -.3]; }
    else if (s === 'wash') { ua = [-2.5 + w(t * 3 + f) * .12, -2.45 + w(t * 3.4 + f) * .12]; uz = [-.15, .15]; el = [-1.75, -1.75]; hx = -.25; hy = 0; }
    else if (s === 'talk') { ua = [-.3 + w(t * 1.8 + f) * .2, .05]; el = [-1.1 + w(t * 2.3 + f) * .35, -.25]; tw = w(t * .5 + f) * .1; }
    else if (s === 'sign') { ua = [-1.1, -1.1]; uz = [-.2, .2]; el = [-1, -1]; }
    else if (s === 'paddle') { const a = t * 1.6 + f; ua = [-1.2 + w(a) * .4, -.8 + w(a) * .4]; el = [-.5, -.7]; tw = w(a) * .35; lean = .16; kn = [.25, .25]; th = [-.18, -.18]; }
    else if (s === 'yoga') { const k = w(t * .5) * .5 + .5; ua = [-2.2 - k * .8, -2.2 - k * .8]; uz = [.25 - k * .2, -.25 + k * .2]; el = [-.1, -.1]; hy = 0; hx = -.15; }
    else if (s === 'play') { const a = t * 2.4 + f; th = [-.35, -.25]; kn = [.55, .5]; ua = [-.5, -.9 - Math.max(0, w(a)) * 1.1]; el = [-.9, -.8]; tw = w(a) * .6; lean = .16; y -= .07; }
    else { th = [.02, -.03]; tw = w(t * .7 + f) * .04; if (p.ph % 1 > .5) { ua[0] = -.5; el[0] = -1.7; } }
    rig.position.set(p.x, p.h || 0, p.z); rig.rotation.y = p.a; const sc = p.sc || 1; rig.scale.setScalar(sc);
    hips.position.y = y; hips.rotation.set(0, -tw * .4, 0); torso.rotation.set(lean, tw, 0); head.rotation.set(hx, hy, 0);
    for (let i = 0; i < 2; i++) { T[i].rotation.set(th[i], 0, 0); S[i].rotation.set(kn[i], 0, 0); A[i].rotation.set(ua[i], 0, uz[i], 'ZXY'); E[i].rotation.set(el[i], 0, 0); }
    rig.updateMatrixWorld(true);
  }
  const names = Object.keys(G);
  let first = true;
  function draw(list, t, camPos) {
    const c = {}; names.forEach(k => c[k] = 0);
    const put = (k, o, color) => { const i = c[k]++; IM[k].setMatrixAt(i, o.matrixWorld); IM[k].setColorAt(i, col.set(color)); };
    for (const p of list) {
      if (p.hide) continue; const d = camPos ? Math.hypot(p.x - camPos.x, p.z - camPos.z) : 0; if (d > 190) continue;
      pose(p, t); put('torso', torso, p.top); put(p.skirt ? 'skirt' : 'hips', hips, p.bot); put('head', head, p.skin); put(p.long ? 'hairL' : 'hairS', head, p.hair); if (p.hat) put('hat', head, p.hat);
      for (let i = 0; i < 2; i++) { put('thigh', T[i], p.skirt || p.bare ? p.skin : p.bot); put('shin', S[i], p.trousers ? p.bot : p.skin); put('uarm', A[i], p.sleeve === false ? p.skin : p.top); put('farm', E[i], p.skin); }
      if (p.onHand) { hand.set(0, -.3, .02).applyMatrix4(E[1].matrixWorld); p.onHand(hand, p); }
    }
    names.forEach(k => { IM[k].count = c[k]; IM[k].instanceMatrix.needsUpdate = true; IM[k].instanceColor.needsUpdate = true; });
  }
  return { draw };
}

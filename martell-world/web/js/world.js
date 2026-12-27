// 街の読み込みと、走れる・通れる場所の判定
import * as T from '../vendor/three.module.min.js';
import { U, worldMaterial, simple } from './gfx.js';
import { FC, fesH, brH } from './fes.js';
const A = './assets/';
// 3Dデータは base64 の .txt で置く（tools/pack_bin.py）。リンク公開でも配信される形式だから
export const getBin = async f => { const r = await fetch(A + f.replace('.bin', '.txt')); if (!r.ok) throw new Error(f + ' ' + r.status); const s = await r.text(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer; const o = new Uint8Array(s.length / 4 * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0)); for (let i = 0, k = 0; i < s.length; i += 65536) { const c = atob(s.slice(i, i + 65536)); for (let j = 0; j < c.length; j++) o[k++] = c.charCodeAt(j); } return o.buffer; };
export const getJson = async f => { const r = await fetch(A + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
export async function tex(f, { srgb = false, rep = false, mip = true, max = 0, flip = true, aniso = 4 } = {}) {
  const im = new Image(); im.src = A + f; await im.decode(); let src = im;
  if (max && im.width > max) { const c = document.createElement('canvas'); c.width = max; c.height = Math.round(im.height * max / im.width); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c; }
  const t = new T.Texture(src); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.flipY = flip; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function loadWorld(scene, low, prog) {
  const H = await getJson('world.json'), B = await getBin('world.bin'); prog(.35);
  const s = { srgb: true }, r = { srgb: true, rep: true }, mx = low ? 2048 : 0;
  const N = { facade: 'facade', sign: 'signs', shop: 'shops', leaf: 'leaf', palm: 'palm', paving: 'paving', asphalt: 'asphalt', stone: 'stone', wood: 'wood', sand: 'sand', roof: 'roof' }, X = {};
  await Promise.all(Object.entries(N).map(async ([k, f]) => X[k] = await tex(f + '.webp', { ...(['facade', 'sign', 'shop', 'leaf', 'palm'].includes(k) ? s : r), max: mx, aniso: 8 }))); X.fe = await tex('facade_e.webp', { max: mx, aniso: 8 }); prog(.5);
  const L = {}, K = {}; await Promise.all(H.lm.map(async k => { L[k] = await tex(`lm_${k}.webp`, { mip: false, max: low ? 1024 : 0 }); K[k] = await tex(`sky_${k}.webp`, { mip: false }); })); prog(.7);
  U.probe.value = await tex('probe.webp', { mip: false, flip: false }); U.probeR.value.set(...H.probe.slice(0, 4));
  const g0 = new T.Group(), hideR = [], led = [];
  for (const g of H.groups) {
    const at = (k, C, n, nm = true) => { const b = new C(B, g.a[k], g.n * n); return new T.BufferAttribute(b, n, nm); }, G = new T.BufferGeometry();
    G.setAttribute('position', at('p', Uint16Array, 4)); G.setAttribute('normal', at('n', Int8Array, 4)); G.setAttribute('c', at('c', Uint8Array, 4)); if ('u' in g.a) G.setAttribute('uv', at('u', Uint16Array, 2)); if ('l' in g.a) G.setAttribute('l', at('l', Uint16Array, 2)); if ('q' in g.a) { G.setAttribute('q', at('q', Uint8Array, 4)); G.setAttribute('d', at('d', Uint8Array, 4)); }
    G.setIndex(new T.BufferAttribute(new (g.w === 2 ? Uint16Array : Uint32Array)(B, g.a.i, g.i), 1)); G.boundingSphere = new T.Sphere(new T.Vector3(.5, .5, .5), .87); G.boundingBox = new T.Box3(new T.Vector3(), new T.Vector3(1, 1, 1));
    let M; const lm = 'l' in g.a ? [L[g.s], K[g.s]] : [null, null];
    if (g.m === 'mount') M = simple(`void main(){ if(vP.y<clipY) discard; vec3 n=normalize(vN); vec3 o=vC*vC*(sky*2.2+vec3(.02,.03,.05)*night)+vC*vC*sunN*max(dot(n,sunDir),0.)*.9+vC*flash*.4; o=mix(o,fogC,.35+.4*exp(-vP.y*.012)); gl_FragColor=vec4(o,1.); }`, {}, { m: { side: T.DoubleSide } });
    else if (g.m === 'fcity') M = simple(`uniform sampler2D map,emap; uniform vec2 uo,uk; void main(){ if(vP.y<clipY) discard; vec2 u=vU*uk+uo; vec3 a=texture2D(map,u).rgb; vec3 e=texture2D(emap,u).rgb; vec3 n=normalize(vN); vec3 o=a*(sky*.9+sunN*max(dot(n,sunDir),0.)*.6+flash*.4)*.8+e*e*1.5*mix(.1,1.,night); gl_FragColor=vec4(mix(o,fogC,.38),1.); }`, { map: { value: X.facade }, emap: { value: X.fe }, uo: { value: new T.Vector2(...g.uo) }, uk: { value: new T.Vector2(...g.uk) } });
    else if (g.m === 'floor') M = simple(`void main(){ if(vP.y<clipY) discard; float k=sin(vC.r*40.+floor(t*2.05)*(1.7+vC.r*3.))*.5+.5; vec3 h=.5+.5*cos(6.28*(vC.r+t*.08+vec3(0.,.33,.67))); float ring=smoothstep(.12,.0,abs(vC.g-fract(t*.51)*1.1)); vec3 w=mix(vec3(1.,.46,.18),vec3(.30,.42,.70),vC.r); vec3 o=mix(w,h,.18)*(k*k*.20+ring*.34+beat*.05)*mix(.25,1.,night)+vec3(.02,.016,.014); gl_FragColor=vec4(fog(o,vP),1.); }`);
    else if (g.m === 'pool') M = simple(`void main(){ if(vP.y<clipY) discard; vec2 p=vP.xz; float c=vn(p*2.+t*.6)+vn(p*2.7-t*.5); c=pow(1.-abs(c-1.),6.); vec3 o=vC*vC*(sky*2.+sunN*.8+night*.55)+vC*c*(.5*night+.4*sunN.r); vec3 v=normalize(cameraPosition-vP); o+=fogC*pow(1.-max(v.y,0.),4.)*1.2; gl_FragColor=vec4(fog(o,vP),1.); }`, {}, { m: { side: T.DoubleSide } });
    else if (g.m === 'led') { M = null; }
    else M = worldMaterial(g.m, [X[g.m] || null, g.m === 'facade' ? X.fe : null], lm[0], lm[1], g.uo, g.uk); if (g.s === 'dj' && g.m === 'glow') M.uniforms.em.value = 1.1; // DJ岬は光を抑える
    const m = new T.Mesh(G, M || new T.MeshBasicMaterial()); m.position.set(...g.o); m.scale.setScalar(g.k); m.updateMatrix(); m.matrixAutoUpdate = false; m.name = g.s + ':' + g.m; g0.add(m); if (g.m === 'led') { led.push(m); m.g = g; }
  }
  scene.add(g0); return { group: g0, nav: H.nav, led, tex: X };
}
// ---- 走行判定。{h:高さ, s:路面} か null
const D = Math.PI / 180, BR = [[270, 7.5], [330, 5.2], [30, 5.2], [150, 5.2], [210, 5.2]].map(([a, w]) => [Math.cos(a * D), Math.sin(a * D), w, a]);
export const deckY = r => r < 99 ? 5 + 1.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, (r - 58) / 41))) : 5;
export function makeNav(nav) {
  const c = nav.camel, inB = (x, z, r, y, m) => { const a = (Math.atan2(z, x) / D + 360) % 360; for (const b of nav.bld) if (r > b[2] - m && r < b[3] + m && y < b[4]) { let p = b[0], q = b[1], k = m / r / D; const d = ((a - (p + q) / 2 + 540) % 360) - 180; if (Math.abs(d) < (q - p) / 2 + k) return true; } return false; };
  const camH = (x, z) => { const u = (x - c.x0) / c.st, v = (z - c.z0) / c.st, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= c.n - 1 || j >= c.n - 1) return -3; const f = u - i, g = v - j, H = c.h, n = c.n; return (H[j * n + i] * (1 - f) + H[j * n + i + 1] * f) * (1 - g) + (H[j * n + n + i] * (1 - f) + H[j * n + n + i + 1] * f) * g; };
  const beachH = r => r < 146 ? 5.05 : r < 172 ? 5.05 - 3.45 * (r - 146) / 26 : 1.6 - 3.4 * (r - 172) / 30;
  function road(x, z, m = 1) { // m: 車幅の半分
    const r = Math.hypot(x, z);
    if (r > 52.5 && r < 118) for (const [bx, bz, w] of BR) { const l = x * bx + z * bz, s = Math.abs(x * bz - z * bx), ww = w + (bx === BR[0][0] ? 3.2 * Math.exp(-(((r - 78.5) / 6) ** 2)) : 0); if (l > 0 && s < ww - .3 - m) return { h: deckY(l) + .06, s: 'road' }; }
    if (r < 57.4 - m) { if (Math.hypot(x + 9, z + 8) < 24.5 + m || Math.hypot(x - 24, z - 20) < 5.2 + m) return null; return { h: r > 46 && r < 53 ? 5.02 : 5, s: r > 46 && r < 53 ? 'road' : 'grass' }; }
    if (r > 113.2 + m && r < 130.7 - m) return { h: r > 117 && r < 127 ? 5 : 5.12, s: 'road' };
    if (x > 128 && x < 274 && Math.abs(z) < 4.9 - m || x < -128 && x > -362 && Math.abs(z) < 4.9 - m) return { h: 5.04, s: 'road' };
    if (z > 26 && z < 153 && Math.abs(x - 300) < 3.3 - m) return { h: brH(z) + .04, s: 'road' };
    { const f = Math.hypot(x - FC[0], z - FC[1]); if (f < 78 - m) return nav.hit?.(x, z, m) ? null : { h: fesH(x, z), s: f < 46 ? 'grass' : 'sand' }; }
    if (Math.hypot(x - 300, z) < 32.5 - m) { if (x > 309.5 - m && Math.abs(z) < 8.6 + m) return null; return { h: 5, s: 'stone' }; }
    if (r > 128 && r < 178 - m && z > 0) { const ax = Math.abs(x); if (r < 144) { if (ax > 13.8 + m && ax < 20.6 - m) return { h: 5.05, s: 'stone' }; } else if (ax > 13.8 + m && !(ax < 26 && r > 184)) { const a = Math.atan2(z, x) / D; for (const [p, hw, y] of [[110, 5.2, 3.65], [70, 5.2, 3.65], [54, 4, 3.4]]) if (Math.abs(a - p) < hw + 1 && r > 156 - m && r < 176) return null; return { h: beachH(r), s: 'sand' }; } }
    if (r > 144.5 && r < 178 - m && (z <= 0 || true)) { const ax = Math.abs(x); if (z > 0 && ax < 13.8 + m) return null; if (Math.abs(z) < 6 && r > 143) return null; const a = (Math.atan2(z, x) / D + 360) % 360; for (const [p, hw] of [[110, 5.2], [70, 5.2], [54, 4]]) if (Math.abs(a - p) < hw + 1 && r > 156 - m) return null; return { h: beachH(r), s: 'sand' }; }
    const cr = Math.hypot(x - c.c[0], z); if (cr < 122 - m) { if (x > -394 - m && x < -375 + m && Math.abs(z) < 31 + m) return null; for (const vz of [48, 68, -52]) if (Math.abs(x + 400) < 7 + m && Math.abs(z - vz) < 7 + m) return null; for (const [gx, gz] of [[-452, 96], [-478, 104], [-504, 99]]) if (Math.abs(x - gx) < 11 + m && Math.abs(z - gz) < 8 + m) return null; if (Math.hypot((x - -505) / 17, (z + 58) / 11) < 1) return null; if (Math.hypot(x - c.green[0], z - c.green[1]) < 11) return null; return { h: x > -372 && Math.abs(z) < 18 ? 5.05 : camH(x, z), s: 'grass' }; }
    return null;
  }
  function water(x, z, m = 1.6) { // 船が通れるか
    const r = Math.hypot(x, z); if (r > 62.6 + m && r < 91.6 - m) return r < 87.4 - m || !([284.5, 303].some(a => { const d = (((Math.atan2(z, x) / D + 360) % 360 - a + 540) % 360) - 180; return Math.abs(d) < 6.4; }));
    if (z > 80 && Math.abs(x) < 12.6 - m && z < 215) return true; if (r < 199 + m) return false;
    if (Math.hypot(x - FC[0], z - FC[1]) < 98 + m || Math.abs(z - FC[1]) < 2.4 + m && x > 205 - m && x < FC[0] || Math.abs(x - 300) < 4.2 + m && z > 30 && z < 152 && !(z > 43 + m && z < 100 - m)) return false; if (Math.hypot(x - 300, z) < 41 + m || Math.hypot(x - c.c[0], z) < 151 + m) return false; if (z > 0 && Math.abs(x - 22) < 2.6 + m && z < 213 + m) return false; return x > -900 && x < 620 && Math.abs(z) < 620;
  }
  function solid(x, y, z, m = .8) { // ドローンの当たり
    const r = Math.hypot(x, z); if (inB(x, z, r, y, m)) return true; const g = road(x, z, 0); if (g && y < g.h + m && y > g.h - 1.6) return true; if (r > 62 && r < 99) { if (y < .5) return true; if (r > 92 && y < 1.7) return true; } else if (r <= 62 && y < 5.5) return true; else if (r > 99 && r < 200 && !(Math.abs(x) < 13 && z > 0) && y < Math.max(.5, beachH(r) + .5)) return true; if (y < .5) return true;
    const cx = Math.abs(x + 9), cz = Math.abs(z + 8), q = Math.hypot(cx, cz), top = nav.castle[3]; if (q < 20 - (y - 5) / (top - 5) * 14 && y < top) return true; if (Math.hypot(x - 24, z - 20) < 3.4 && y < 20) return true; if (x > -392 && x < -376 && Math.abs(z) < 31 && y < 20) return true; if (Math.hypot(x - c.c[0], z) < 150 && y < camH(x, z) + .6) return true; if (Math.hypot(x - FC[0], z - FC[1]) < 97 && y < fesH(x, z) + m) return true; return false;
  }
  return { road, water, solid, camH, beachH, BR };
}

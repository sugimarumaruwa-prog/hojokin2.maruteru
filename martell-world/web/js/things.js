// 人・乗り物・小物。動くものは「明るさの地図(probe)」で街の光を受ける
import * as T from '../vendor/three.module.min.js';
import { U, COMMON, simple } from './gfx.js';
import { getBin, getJson, tex } from './world.js';
export const LIT = `uniform vec3 room; uniform sampler2D probe; uniform vec4 probeR;
vec3 pl(vec3 p){ vec2 u=(p.xz-probeR.xy)/probeR.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec3(.02); vec3 e=texture2D(probe,u).rgb; return e*e*3.*exp(-max(p.y-9.,0.)*.09); }
vec3 dyn(vec3 p,vec3 n){ return room*(.72+.28*n.y)+pl(p)*(.78+.22*n.y)*night*1.7+vec3(.035,.04,.06)*night+sky*(.75+.3*n.y)+sunN*max(dot(n,sunDir),0.)*.9+flash*(.5+.5*max(n.y,0.))+headlight(p,n); }
`;
const shared = o => ({ ...U, ...o });
// ---- 小物づくり
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  col(c) { const k = new T.Color(c); this.k = [Math.sqrt(k.r), Math.sqrt(k.g), Math.sqrt(k.b)]; return this; }
  add(g, m, e = 0) { if (m) g.applyMatrix4(m); const b = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(...this.k, e); } if (g.index) for (const x of g.index.array) this.i.push(x + b); else for (let i = 0; i < P.count; i++) this.i.push(i + b); return this; }
  box(w, h, d, x = 0, y = 0, z = 0, r = [0, 0, 0], e = 0) { return this.add(new T.BoxGeometry(w, h, d), new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(1, 1, 1)), e); }
  tube(a, b, r0, r1 = r0, s = 8, e = 0) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length(); return this.add(new T.CylinderGeometry(r1, r0, L, s), new T.Matrix4().compose(A.add(B).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), new T.Vector3(1, 1, 1)), e); }
  ball(r, x, y, z, s = [1, 1, 1], e = 0, q = 10) { return this.add(new T.SphereGeometry(r, q, Math.ceil(q * .7)), new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(...s)), e); }
  ring(r, t, x, y, z, rot = [0, 0, 0], e = 0, q = 28) { return this.add(new T.TorusGeometry(r, t, 6, q), new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(1, 1, 1)), e); }
  loft(sec, e = 0) { // 断面の列 [[x,y,z],...] をつなぐ
    const n = sec[0].length, P = [], I = []; sec.forEach(s => s.forEach(v => P.push(...v))); for (let i = 0; i < sec.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, null, e); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('c', new T.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); return g; }
}
export function propMat(cube, side = T.FrontSide) {
  return new T.ShaderMaterial({ side, uniforms: shared({ env: { value: cube } }), vertexShader: `attribute vec4 c; varying vec4 vC; varying vec3 vP,vN; void main(){ vC=c; mat4 m=modelMatrix;\n#ifdef USE_INSTANCING\nm=m*instanceMatrix;\n#endif\nvec4 p=m*vec4(position,1.); vP=p.xyz; vN=mat3(m)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: COMMON + LIT + `uniform samplerCube env; varying vec4 vC; varying vec3 vP,vN; void main(){ if(vP.y<clipY) discard; vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.); vec3 al=vC.rgb*vC.rgb; vec3 v=normalize(cameraPosition-vP); vec3 o=al*dyn(vP,n)+textureLod(env,reflect(-v,n),3.5).rgb*(.03+.35*pow(1.-max(dot(v,n),0.),5.)); vec3 em=al*vC.a*mix(.4,1.,night); o=vC.a<.3?o+em:em; gl_FragColor=vec4(fog(o,vP),1.); }` });
}
// ---- 人
export class People {
  async load(low) {
    const H = this.H = await getJson('people.json'), B = await getBin('people.bin'); this.av = {}; this.all = [];
    await Promise.all(Object.entries(H.av).map(async ([k, a]) => {
      const g = new T.BufferGeometry(), at = (C, o, n, s, nm = false) => new T.BufferAttribute(new C(B, o, n * s), s, nm); g.setAttribute('position', at(Float32Array, a.a.p, a.n, 3)); g.setAttribute('normal', at(Int8Array, a.a.nm, a.n, 4, true)); g.setAttribute('uv', at(Uint16Array, a.a.u, a.n, 2, true)); g.setAttribute('j', at(Uint8Array, a.a.j, a.n, 4)); g.setAttribute('w', at(Uint8Array, a.a.w, a.n, 4, true)); g.setIndex(at(Uint16Array, a.a.ix, a.i, 1));
      const nb = H.bones.length, bt = new T.DataTexture(new Uint16Array(B, a.a.b, a.rows * nb * 8), nb * 2, a.rows, T.RGBAFormat, T.HalfFloatType); bt.needsUpdate = true; const map = await tex(`p_${k}.webp`, { srgb: true }); this.av[k] = { a, g, bt, map, list: [], sets: {} };
    }));
  }
  mat(av, prop) {
    return new T.ShaderMaterial({ defines: prop ? { PROP: 1 } : {}, uniforms: shared({ bt: { value: av.bt }, map: { value: av.map } }), vertexShader: `attribute vec4 j,w,iA,iB; attribute vec3 iO,iC; uniform sampler2D bt; varying vec2 vU; varying vec3 vP,vN;
    #ifdef PROP
    attribute vec4 c; varying vec4 vC;
    #endif
    vec3 rq(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
    void main(){ float f=mod(iB.z,iB.y); float r0=iB.x+floor(f), r1=iB.x+mod(floor(f)+1.,iB.y), k=fract(f); vec3 P=vec3(0.),N=vec3(0.);
    for(int i=0;i<3;i++){ float ww=i==0?w.x:i==1?w.y:w.z; if(ww<=0.) continue; int b=int((i==0?j.x:i==1?j.y:j.z)+.5); vec4 a=texelFetch(bt,ivec2(b*2,int(r0)),0),c1=texelFetch(bt,ivec2(b*2,int(r1)),0); vec4 q=normalize(mix(a,dot(a,c1)<0.?-c1:c1,k)); vec3 t0=mix(texelFetch(bt,ivec2(b*2+1,int(r0)),0).xyz,texelFetch(bt,ivec2(b*2+1,int(r1)),0).xyz,k); P+=ww*(rq(q,position)+t0); N+=ww*rq(q,normal); }
    P+=iO; float cr=cos(iC.y),sr=sin(iC.y),cp=cos(iC.x),sp=sin(iC.x),cy=cos(iA.w),sy=sin(iA.w); mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy)*mat3(1.,0.,0.,0.,cp,sp,0.,-sp,cp)*mat3(cr,sr,0.,-sr,cr,0.,0.,0.,1.); P=R*P; vN=R*N; vP=P+iA.xyz; vU=uv;
    #ifdef PROP
    vC=c;
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: COMMON + LIT + `uniform sampler2D map; varying vec2 vU; varying vec3 vP,vN;
    #ifdef PROP
    varying vec4 vC;
    #endif
    void main(){ if(vP.y<clipY) discard; vec3 n=normalize(vN); vec3 v=normalize(cameraPosition-vP);
    #ifdef PROP
    vec3 al=vC.rgb*vC.rgb; vec3 o=al*dyn(vP,n)+al*vC.a;
    #else
    vec4 a=texture2D(map,vU); if(a.a<.45) discard; vec3 al=a.rgb; if(!gl_FrontFacing) n=-n; vec3 L=dyn(vP,n); vec3 o=al*L*1.25; float rim=pow(1.-max(dot(n,v),0.),3.); o+=al*rim*pl(vP)*night*1.6+rim*sky*.25;
    #endif
    gl_FragColor=vec4(fog(o,vP),1.); }`, side: T.DoubleSide });
  }
  add(k, clip, x, y, z, yaw, o = {}) { const p = { k, clip, x, y, z, yaw, f: Math.random() * 60, sp: 1, off: [0, 0, 0], pitch: 0, roll: 0, on: true, ...o }; this.av[k].list.push(p); this.all.push(p); return p; }
  build(scene) {
    const mk = (g0, n, m, name) => { const g = new T.InstancedBufferGeometry(); g.index = g0.index; for (const [k, v] of Object.entries(g0.attributes)) g.setAttribute(k, v); const a = [[4, 'iA'], [4, 'iB'], [3, 'iO'], [3, 'iC']].map(([s, k]) => { const b = new T.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); return b; }); g.instanceCount = 0; const me = new T.Mesh(g, m); me.frustumCulled = false; me.name = name; scene.add(me); return { g, a, me }; };
    this.meshes = [];
    for (const [k, av] of Object.entries(this.av)) { if (!av.list.length) continue; av.main = mk(av.g, av.list.length, this.mat(av), 'p' + k); this.meshes.push(av.main.me); const pm = this.mat(av, true);
      for (const [cl, pr] of Object.entries(av.a.props)) { const n = av.list.filter(p => p.clip === cl || p.alt === cl).length; if (!n) continue; const G = new Geo(); if (pr.k === 'phone') { const self = cl === 'selfie', w = self ? .078 : .158, h = self ? .158 : .078; G.col('#16181c').box(w, h, .01); G.col('#bfe4ff').box(w * .93, h * .92, .002, 0, 0, self ? .006 : -.006, [0, 0, 0], 1.3); } else if (pr.k === 'mic') { G.col('#15171b').tube([0, -.2, 0], [0, -.02, 0], .013, .016); G.col('#e2422c').ball(.034, 0, .01, 0); G.col('#f4efe2').box(.05, .05, .05, 0, -.055, 0); } else { G.col('#1b1d22').box(.11, .15, .34).box(.05, .03, .22, 0, .11, 0).tube([0, .01, .17], [0, .01, .3], .045, .055, 12); G.col('#fff3d8').box(.09, .05, .02, 0, .16, .1, [0, 0, 0], 5); G.col('#d8241c').ball(.012, .045, .06, .172, [1, 1, 1], 4); }
        const g = G.geo(), m = new T.Matrix4().set(...pr.m, 0, 0, 0, 1); g.applyMatrix4(m); const c = g.attributes.position.count, J = new Uint8Array(c * 4), W = new Uint8Array(c * 4); for (let i = 0; i < c; i++) { J[i * 4] = pr.b; W[i * 4] = 255; } g.setAttribute('j', new T.BufferAttribute(J, 4)); g.setAttribute('w', new T.BufferAttribute(W, 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(c * 2), 2)); av.sets[cl] = mk(g, n, pm, 'pp'); this.meshes.push(av.sets[cl].me); } }
  }
  update(dt, cam, far = 170) {
    const fps = this.H.fps; for (const av of Object.values(this.av)) { if (!av.main) continue; const lists = [[av.main, () => true], ...Object.entries(av.sets).map(([c, s]) => [s, p => p.clip === c])]; for (const p of av.list) { p.f += dt * fps * p.sp; p.vis = p.on && (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2 < far * far; }
      for (const [s, ok] of lists) { let i = 0; const [A, B, O, C] = s.a.map(q => q.array); for (const p of av.list) { if (!p.vis || !ok(p)) continue; const c = av.a.clips[p.clip]; A.set([p.x, p.y, p.z, p.yaw], i * 4); B.set([c[0], c[1], p.f % c[1], 0], i * 4); O.set(p.off, i * 3); C.set([p.pitch, p.roll, 0], i * 3); i++; } s.g.instanceCount = i; s.me.visible = i > 0; if (i) s.a.forEach(q => q.needsUpdate = true); } }
  }
}
// ---- 乗り物
const VFS = COMMON + LIT + `uniform samplerCube env; uniform sampler2D map,nmap; uniform vec3 tint,base; uniform float rough,metal,tex,al2,brake; varying vec3 vP,vN,vO; varying vec2 vU;
void main(){ if(vP.y<clipY) discard; vec3 n=normalize(vN); vec3 a=base; float ro=rough; if(tex>.5){ a=texture2D(map,vU).rgb; vec3 m=texture2D(nmap,vU).rgb; ro=m.b; vec2 q=m.xy*2.-1.; vec3 dx=dFdx(vP),dy=dFdy(vP); vec2 ux=dFdx(vU),uy=dFdy(vU); float d=ux.x*uy.y-ux.y*uy.x; if(abs(d)>1e-12){ vec3 t1=normalize((dx*uy.y-dy*ux.y)*sign(d)); vec3 b1=normalize(cross(n,t1)); n=normalize(n+(t1*q.x+b1*q.y)*.7); }
  float mx=max(a.r,max(a.g,a.b)),mn=min(a.r,min(a.g,a.b)); if(tint.x>=0.) a=mix(a,tint*(mx*1.1),smoothstep(.35,.6,(mx-mn)/max(mx,.001))*step(.08,mx)); }
  vec3 v=normalize(cameraPosition-vP); float nv=max(dot(n,v),0.); float F=(.04+.10*metal)+(1.-ro*.8)*pow(1.-nv,5.)*.9; vec3 r=textureLod(env,reflect(-v,n),ro*5.).rgb; vec3 o=a*dyn(vP,n)*(1.-metal*.5)+min(r,vec3(6.))*F*(1.3-ro)+r*a*metal*.6; float cc=pow(max(dot(n,normalize(v+vec3(0.,1.,0.))),0.),90.)*(1.-ro); o+=cc*pl(vP)*night*1.2; o+=sunN*pow(max(dot(reflect(-v,n),sunDir),0.),120.)*(1.-ro)*1.2;
  gl_FragColor=vec4(fog(o,vP),al2); }`;
export class Garage {
  async load(cube) { this.cube = cube; this.H = await getJson('vehicles.json'); const B = await getBin('vehicles.bin'); this.t = {}; for (const k of ['car', 'speedboat']) { this.t[k] = [await tex(`v_${k}_b.webp`, { srgb: true, flip: true }), await tex(`v_${k}_n.webp`, { flip: true })]; for (const p of this.H[k]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(B, p.a.p, p.n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(B, p.a.nm, p.n * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(B, p.a.u, p.n * 2), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(B, p.a.ix, p.i), 1)); p.g = g; } } this.pm = propMat(cube); this.pm2 = propMat(cube, T.DoubleSide); }
  mat(k, p, tint) { const glass = p.base[3] < .99; return new T.ShaderMaterial({ transparent: glass, depthWrite: !glass, uniforms: shared({ env: { value: this.cube }, map: { value: this.t[k][0] }, nmap: { value: this.t[k][1] }, tex: { value: p.tex.b ? 1 : 0 }, base: { value: new T.Vector3(...p.base.slice(0, 3)) }, rough: { value: p.rough }, metal: { value: p.metal }, al2: { value: glass ? .35 : 1 }, tint: { value: tint ? new T.Color(tint) : new T.Vector3(-1, 0, 0) } }), vertexShader: `varying vec3 vP,vN,vO; varying vec2 vU; void main(){ vU=uv; vO=position; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`, fragmentShader: VFS }); }
  part(list, off) { // 色だけの部品を1つにまとめる
    const P = [], N = [], C = [], I = []; for (const p of list) { const b = P.length / 3, A = p.g.attributes, d = /tire/.test(p.mat) ? [.03, .03, .032] : p.base; for (let i = 0; i < p.n; i++) { P.push(A.position.getX(i) + (off ? p.piv[0] : 0), A.position.getY(i) + (off ? p.piv[1] : 0), A.position.getZ(i) + (off ? p.piv[2] : 0)); N.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)); C.push(Math.sqrt(d[0]), Math.sqrt(d[1]), Math.sqrt(d[2]), 0); } for (const x of p.g.index.array) I.push(x + b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('c', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); return g;
  }
  make(k, tint, npc = false) {
    const r = new T.Group(); r.spin = []; r.steer = []; const by = {}, C = this.cg ||= {};
    for (const p of this.H[k]) { if (p.tex.b && /body/.test(p.name) || p.base[3] < .99) { if (npc && p.base[3] < .99) continue; const m = new T.Mesh(p.g, this.mat(k, p, tint)); m.position.set(...p.piv); r.add(m); } else (by[p.name] ||= []).push(p); }
    if (npc) r.add(new T.Mesh(C[k] ||= this.part(Object.values(by).flat(), true), this.pm));
    else for (const [n, l] of Object.entries(by)) { const m = new T.Mesh(C[n] ||= this.part(l), this.pm); m.position.set(...l[0].piv); m.rotation.order = 'YXZ'; r.add(m); if (/wheel_[fr]|propeller/.test(n)) r.spin.push([m, /wheel_f/.test(n)]); }
    const L = new Geo(); if (k === 'car') { L.col('#fff2d0'); for (const s of [-1, 1]) L.box(.26, .12, .04, s * .6, .62, 2.14, [0, 0, 0], 6); L.col('#ff2014'); for (const s of [-1, 1]) L.box(.3, .09, .04, s * .58, .68, -2.16, [0, 0, 0], 3); } else { L.col('#ff2a1c').ball(.05, .5, 1.2, 3.1, [1, 1, 1], 4); L.col('#28ff5a').ball(.05, -.5, 1.2, 3.1, [1, 1, 1], 4); L.col('#ffffff').tube([0, 1.5, -2.9], [0, 2.3, -2.9], .02).ball(.06, 0, 2.35, -2.9, [1, 1, 1], 5); } r.add(new T.Mesh(L.geo(), this.pm)); return r; }
  bike(col = '#0f7a6a') {
    const G = new Geo(), r = new T.Group(); G.col(col).tube([0, .38, .2], [0, .82, -.04], .02).tube([0, .38, .2], [0, .98, .56], .022).tube([0, .82, -.02], [0, .98, .56], .02).tube([0, .38, .2], [0, .34, -.36], .014).tube([0, .8, -.03], [0, .34, -.36], .012); G.col('#c9ced4').tube([0, .98, .56], [0, .34, .74], .018).tube([0, .98, .56], [0, 1.2, .5], .015).tube([-.26, 1.24, .44], [.26, 1.24, .44], .014); G.col('#1a1a1c').box(.16, .06, .26, 0, .9, -.03).box(.05, .04, .12, .27, 1.24, .42).box(.05, .04, .12, -.27, 1.24, .42); G.col('#7a5a34').box(.34, .22, .26, 0, 1.0, .8); G.col('#fff0c8').ball(.045, 0, .8, .82, [1, 1, 1], 6); G.col('#ff2014').ball(.03, 0, .7, -.5, [1, 1, 1], 4); r.add(new T.Mesh(G.geo(), this.pm)); r.spin = []; r.steer = [];
    const w = new Geo(); w.col('#17181a').ring(.32, .02, 0, 0, 0, [0, Math.PI / 2, 0]); w.col('#b9bfc6').ring(.3, .008, 0, 0, 0, [0, Math.PI / 2, 0]); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; w.tube([0, 0, 0], [0, .3 * Math.sin(a), .3 * Math.cos(a)], .003, .003, 3); } for (const z of [-.36, .74]) { const m = new T.Mesh(w.geo(), this.pm); m.position.set(0, .34, z); r.add(m); r.spin.push([m, false]); } const cr = new Geo(); cr.col('#c9ced4').box(.02, .17, .025, .07, .085, 0).box(.02, .17, .025, -.07, -.085, 0).ring(.08, .008, .045, 0, 0, [0, Math.PI / 2, 0]); cr.col('#222').box(.09, .02, .07, .12, .17, 0).box(.09, .02, .07, -.12, -.17, 0); r.crank = new T.Mesh(cr.geo(), this.pm); r.crank.position.set(0, .38, .2); r.add(r.crank); return r;
  }
  drone() { const r = new T.Group(), G = new Geo(); G.col('#e9ecef').ball(.2, 0, 0, 0, [1, .42, 1.5], 0, 14); G.col('#22252b').ball(.075, 0, -.1, .24); G.col('#9fe0ff').ball(.035, 0, -.1, .31, [1, 1, 1], 1.5); for (const x of [-1, 1]) for (const z of [-1, 1]) { G.col('#2b2f36').tube([x * .1, .02, z * .14], [x * .36, .06, z * .36], .022, .017).tube([x * .36, .03, z * .36], [x * .36, .12, z * .36], .032); G.col(z > 0 ? '#25ff70' : '#ff2a20').ball(.022, x * .36, .02, z * .36, [1, 1, 1], 6); } r.add(new T.Mesh(G.geo(), this.pm)); r.spin = []; r.steer = []; r.props = []; const pr = new Geo(); pr.col('#1b1d22').box(.4, .006, .03); for (const x of [-1, 1]) for (const z of [-1, 1]) { const m = new T.Mesh(pr.geo(), this.pm); m.position.set(x * .36, .13, z * .36); r.add(m); r.props.push(m); } return r; }
  cruise() { // 遊覧船 全長16m
    const r = new T.Group(), H = new Geo(), sec = [], in1 = [], W = z => 2.05 * Math.pow(Math.max(.0, 1 - Math.pow(Math.max(0, (z + 1) / 9.2), 2.6)), .6) * (z < -6 ? .94 : 1), sh = z => 1.05 + .5 * Math.pow(Math.max(0, z) / 8, 2);
    for (let i = 0; i <= 24; i++) { const z = -7.6 + i * 15.7 / 24, w = Math.max(.03, W(z)), t = sh(z), b = -.55 + .5 * Math.pow(Math.max(0, z) / 8, 3); sec.push([[-w, t, z], [-w * .97, .45, z], [-w * .72, b + .15, z], [0, b, z], [w * .72, b + .15, z], [w * .97, .45, z], [w, t, z]].reverse()); in1.push([[-w * .96, t, z], [-w * .93, .62, z], [w * .93, .62, z], [w * .96, t, z]]); }
    H.col('#f3efe6').loft(sec); H.col('#8a5b36').loft(in1); H.col('#b3261e'); for (let i = 0; i < 24; i++) for (const s of [0, 6]) { const a = sec[i][s], b = sec[i + 1][s]; H.tube(a, b, .07, .07, 6); } H.col('#0a3a9c'); for (let i = 0; i < 24; i++) for (const s of [1, 5]) { const a = sec[i][s], b = sec[i + 1][s]; H.tube(a, b, .05, .05, 5); } H.col('#f3efe6').box(3.86, 1, .08, 0, .5, -7.58);
    H.col('#7a2018').box(3.7, .12, 9.4, 0, 3.12, -1.6).box(4, .06, 9.8, 0, 3.02, -1.6); H.col('#e8dcc4'); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) H.tube([s * 1.75, .6, -6 + i * 2.2], [s * 1.75, 3.05, -6 + i * 2.2], .045); H.col('#a9743f'); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) H.box(1.25, .08, .45, s * 1.0, 1.02, -5.4 + i * 1.7).box(1.25, .5, .06, s * 1.0, 1.3, -5.62 + i * 1.7); H.col('#26303c').box(1.1, .95, .4, 0, 1.1, 3.9); H.col('#bfe8ff').box(.8, .3, .02, 0, 1.45, 3.69, [.3, 0, 0], .8);
    H.col('#ff5a26'); for (const s of [-1, 1]) for (let i = 0; i < 10; i++) H.ball(.16, s * 1.9, 2.78, -6 + i * .98, [1, 1.25, 1], 3.2, 8); H.col('#ffd27a').box(3.6, .05, .05, 0, 2.98, 3.1, [0, 0, 0], 3); H.col('#ff2a1c').ball(.07, 1.5, 1.6, 5.6, [1, 1, 1], 4); H.col('#28ff5a').ball(.07, -1.5, 1.6, 5.6, [1, 1, 1], 4); r.add(new T.Mesh(H.geo(), this.pm2)); r.spin = []; r.steer = []; return r;
  }
}
export function tripod(light = true) { const G = new Geo(); G.col('#22252a'); for (let i = 0; i < 3; i++) { const a = i * 2.094; G.tube([Math.sin(a) * .42, 0, Math.cos(a) * .42], [0, .95, 0], .012, .016, 6); } G.tube([0, .9, 0], [0, 1.45, 0], .014); G.col('#101216').box(.085, .165, .012, 0, 1.52, 0); G.col('#d6f0ff').box(.074, .15, .002, 0, 1.52, .008, [0, 0, 0], 1.6); if (light) G.col('#fff4e0').ring(.2, .016, 0, 1.52, -.02, [0, 0, 0], 5); return G.geo(); }

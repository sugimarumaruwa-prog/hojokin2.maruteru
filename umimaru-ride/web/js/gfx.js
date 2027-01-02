// 絵の土台: 材質、空、水の映り込み、航跡、しぶき
import * as T from '../vendor/three.module.min.js';
export { T };
const v3 = (r, g, b) => ({ value: new T.Vector3(r, g, b) });
export const U = { t: { value: 0 }, bend: { value: new T.Vector2() }, camP: v3(0, 0, 0), sun: { value: new T.Vector3(-.42, .5, -.75).normalize() }, sunC: v3(1.22, 1.06, .84), sky: v3(.74, .86, .98), fogC: v3(.70, .80, .84), fogD: { value: .0044 }, dark: { value: 1 }, glow: { value: 0 }, ex: { value: 1.06 } };
const VS = `uniform float t; uniform vec2 bend; uniform vec3 camP; varying vec3 vP,vN; varying vec2 vU; varying vec3 vC;
vec3 bent(vec3 p){ float d=max(0.,camP.z-p.z); d=min(d,620.); p.x+=bend.x*d*d; p.y+=bend.y*d*d; return p; }`;
const FS = `uniform float t,fogD,dark,glow,ex; uniform vec3 sun,sunC,sky,fogC,camP; varying vec3 vP,vN; varying vec2 vU; varying vec3 vC;
vec3 haze(vec3 dir){ float s=max(dot(dir,sun),0.); return fogC*(1.+.10*s)+vec3(.34,.24,.10)*pow(s,7.); }
vec3 fog(vec3 c,vec3 p){ vec3 d=p-camP; float l=length(d); float f=1.-exp(-pow(l*fogD,2.1)); return mix(c,haze(d/l),f); }
vec3 tone(vec3 c){ c*=ex; c=c*(1.+c*.12)/(1.+c*.42); c=pow(max(c,0.),vec3(1./2.2)); float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.20); return clamp(mix(c,c*c*(3.-2.*c),.30),0.,1.); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;
const mk = (o, vs, fs, p = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...o }, vertexShader: VS + vs, fragmentShader: FS + fs, ...p });
const W = `vec4 w=vec4(position,1.); vec3 nn=normal;
#ifdef USE_INSTANCING
w=instanceMatrix*w; nn=mat3(instanceMatrix)*nn;
#endif
w=modelMatrix*w; nn=mat3(modelMatrix)*nn; vU=uv; vN=nn;`;
const END = `vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(bent(w.xyz),1.); }`;
// 町: 焼いた絵×色。岸(BANK)は濡れた石と、加速の矢印
export function town(map, kind = '') {
  const d = {}; if (map) d.MAP = 1; if (kind) d[kind] = 1;
  return mk({ map: { value: map } }, `attribute vec3 color; void main(){ ${W} vC=color;
  #ifdef CLOTH
  w.z+=sin(t*2.1+w.x*1.3+w.z)*.16*(1.-uv.y); w.x+=sin(t*1.7+w.z*.7)*.05*(1.-uv.y);
  #endif
  #ifdef BOB
  float h=modelMatrix[3][0]+instanceMatrix[3][2]; w.y+=sin(t*1.1+h)*.10; w.x+=sin(t*.9+h*1.7)*.035*(position.y-1.);
  #endif
  ${END}`, `uniform sampler2D map; void main(){ vec3 c=vC;
  #ifdef MAP
  vec4 a=texture2D(map,vU);
  #ifdef RUIN
  a=mix(a,texture2D(map,vU*vec2(-.61,.57)+vec2(.37,.21)),smoothstep(.38,.62,vn(vP.xy*.16+vP.z*.1)));
  #endif
  #ifdef SIGN
  if(a.a<.3) discard;
  #endif
  c*=a.rgb*a.rgb*(a.rgb*.3+.7);
  #endif
  vec3 n=normalize(vN); float s=max(dot(n,sun)*.6+.4,0.);
  #ifdef LIT
  c*=mix(vec3(1.02),sunC,.3)*1.06;
  #else
  c*=mix(sky*.84,sunC*1.12,s);
  #endif
  #ifdef BANK
  float y=vU.y, wet=smoothstep(.9,.25,y+.18*vn(vec2(vP.z*.9,t*.7))); c*=mix(1.,.55,wet); vec3 v=normalize(camP-vP); float f=pow(1.-max(dot(v,n),0.),4.); c=mix(c,haze(reflect(-v,n))*.9,(.12+.7*f)*wet);
  float z=-vP.z/7.-t*.9; float ar=abs(y-.52)*1.5; float q=fract(z+ar*.9); float on=smoothstep(.0,.05,q)*smoothstep(.26,.2,q)*smoothstep(.14,.22,y)*smoothstep(.92,.84,y); c=mix(c,vec3(1.,.50,.16)*(1.2+glow),on*(.5+.5*glow)*smoothstep(150.,60.,distance(vP,camP)));
  float fo=smoothstep(.13,.0,y)*smoothstep(.35,.7,vn(vec2(vP.z*2.2,t*1.3))); c=mix(c,vec3(.92),fo*.75);
  #endif
  #if defined(SIGN)||defined(LIT)
  c=mix(c,fog(c,vP),.5); gl_FragColor=vec4(tone(c),1.);
  #else
  c=fog(c,vP); gl_FragColor=vec4(tone(c),1.);
  #endif
  }`, { defines: d, side: kind === 'SIGN' || kind === 'CLOTH' || kind === 'LIT' ? T.DoubleSide : T.FrontSide });
}
// 主役と小物: 焼いた絵に、太陽の当たりとふちの光
export function toy(map, kind = '') {
  const d = {}; if (kind) d[kind] = 1;
  return mk({ map: { value: map }, hit: { value: 0 }, sq: { value: 0 } }, `uniform float sq; void main(){ vec3 q=position;
  #ifdef SWAY
  float k=smoothstep(1.55,.75,q.y); q.x+=sin(t*3.+q.y*4.)*.10*k; q.z-=(.10+.05*sin(t*2.3+q.y*3.))*k;
  #endif
  #ifdef SQUASH
  q.y*=1.-sq*.45; q.xz*=1.+sq*.16;
  #endif
  vec4 w=vec4(q,1.); vec3 nn=normal;
  #ifdef USE_INSTANCING
  w=instanceMatrix*w; nn=mat3(instanceMatrix)*nn;
  #ifdef BOB
  float h=instanceMatrix[3][0]*3.+instanceMatrix[3][2]; w.y+=sin(t*1.2+h)*.11; w.x+=sin(t*.9+h*1.7)*.022*(w.y-instanceMatrix[3][1]);
  #endif
  #endif
  w=modelMatrix*w; nn=mat3(modelMatrix)*nn; vU=uv; vN=nn; vC=vec3(1.); ${END}`, `uniform sampler2D map; uniform float hit; void main(){ vec3 a=texture2D(map,vU).rgb; vec3 c=a*a*(a*.3+.7); vec3 n=normalize(vN),v=normalize(camP-vP); float s=max(dot(n,sun)*.55+.45,0.);
  c*=mix(sky*.86,sunC*1.28,s)*dark; float f=pow(1.-max(dot(n,v),0.),3.); c+=haze(-v)*f*.34*dark; c+=vec3(.5)*hit; 
  #ifdef GLOSS
  c+=sunC*pow(max(dot(reflect(-v,n),sun),0.),40.)*.6+haze(reflect(-v,n))*(.05+.4*f)*.5;
  #endif
  c=fog(c,vP); gl_FragColor=vec4(tone(c),1.); }`, { defines: d });
}
// 空: うすい雲と、遠くの空の環
export function makeSky() {
  const m = new T.Mesh(new T.SphereGeometry(1500, 32, 20), mk({}, `void main(){ vec4 w=vec4(position+camP,1.); vP=w.xyz; vN=position; vU=uv; vC=vec3(0.); gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.99999; }`, `void main(){ vec3 d=normalize(vP-camP); float y=d.y; vec3 c=mix(haze(d),vec3(.17,.42,.70),smoothstep(.02,.72,y)); vec2 q=d.xz/(max(y,0.)+.16)*1.25+t*.004; float n=vn(q)*.5+vn(q*2.1+3.)*.27+vn(q*4.6)*.15+vn(q*9.)*.08; float k=smoothstep(.43,.72,n)*smoothstep(.0,.16,y); c=mix(c,mix(vec3(.72,.79,.86),vec3(1.12,1.07,.98),smoothstep(.45,.8,n+max(dot(d,sun),0.)*.16)),k*.85);
  float s=max(dot(d,sun),0.); c+=vec3(1.,.84,.55)*(pow(s,500.)*3.+pow(s,24.)*.28);
  for(int i=0;i<2;i++){ vec3 o=i==0?normalize(vec3(.30,.16,-1.)):normalize(vec3(-.62,.10,-1.)); float R=i==0?.40:.22; float a=acos(clamp(dot(d,o),-1.,1.)); float w=.016*(i==0?1.:.7); float r=smoothstep(w,w*.72,abs(a-R)); vec3 e=normalize(d-o*dot(d,o)); float an=atan(e.y,e.x); float seg=step(.16,fract(an*(i==0?22.:14.)))*.5+.5; float lit=.5+.5*dot(e,normalize(vec3(-.5,.8,0.))); c=mix(c,mix(haze(d),mix(vec3(.50,.60,.70),vec3(1.,.96,.88),lit)*seg,.42),r*smoothstep(-.02,.06,y)*(1.-k*.5)); }
  gl_FragColor=vec4(tone(c),1.); }`, { side: T.BackSide, depthWrite: false }));
  m.frustumCulled = false; m.renderOrder = -5; return m;
}
// 水面に映す絵
export class Mirror {
  constructor() { this.rt = new T.WebGLRenderTarget(256, 256, { generateMipmaps: false }); this.cam = new T.PerspectiveCamera(); this.M = new T.Matrix4(); this.y = 0; }
  size(w, h) { this.rt.setSize(Math.max(64, w | 0), Math.max(64, h | 0)); }
  draw(r, scene, cam, y, look) {
    const c = this.cam; this.y = y; c.fov = cam.fov; c.aspect = cam.aspect; c.near = .2; c.far = 700; c.updateProjectionMatrix(); c.position.copy(cam.position); c.position.y = 2 * y - c.position.y; c.up.copy(cam.up); c.up.y *= -1; c.lookAt(look.x, 2 * y - look.y, look.z); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new T.Plane(new T.Vector3(0, 1, 0), -y - .02).applyMatrix4(c.matrixWorldInverse), q = new T.Vector4(), v = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements;
    q.x = (Math.sign(v.x) + e[8]) / e[0]; q.y = (Math.sign(v.y) + e[9]) / e[5]; q.z = -1; q.w = (1 + e[10]) / e[14]; v.multiplyScalar(2 / v.dot(q)); e[2] = v.x; e[6] = v.y; e[10] = v.z + 1; e[14] = v.w;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null);
  }
}
export function ripple() { // くり返せる波の向きの絵
  const n = 256, d = new Uint8Array(n * n * 4), h = new Float32Array(n * n), w = []; let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const k = 1 + R() * 15 | 0, l = (R() - .5) * 2 * 15 | 0; w.push([k, l, R() * 6.283, 1 / Math.pow(Math.hypot(k, l) + 1, 1.15)]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0; for (const q of w) a += Math.sin((q[0] * x + q[1] * y) / n * 6.28318 + q[2]) * q[3]; h[y * n + x] = a; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, X = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], Y = h[(y + 1) % n * n + x] - h[(y + n - 1) % n * n + x]; d[i * 4] = 128 + Math.max(-127, Math.min(127, X * 420)); d[i * 4 + 1] = 128 + Math.max(-127, Math.min(127, Y * 420)); d[i * 4 + 2] = 128 + h[i] * 60; d[i * 4 + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function waterMat(mir, nt) {
  return mk({ refl: { value: mir.rt.texture }, rM: { value: mir.M }, rp: { value: nt }, my: { value: 0 }, sea: { value: 0 } }, `attribute float foam; varying float vF; void main(){ ${W} vC=vec3(0.); vF=foam; ${END}`, `uniform sampler2D refl,rp; uniform mat4 rM; uniform vec2 bend; uniform float my,sea; varying float vF;
  void main(){ vec2 p=vP.xz; vec3 v=camP-vP; float D=length(v); v/=D; vec3 a=texture2D(rp,p*.045+vec2(t*.012,t*.05)).xyz-.5,b=texture2D(rp,p*.13+vec2(-t*.03,t*.09)).xyz-.5,g=texture2D(rp,p*.016-vec2(t*.01,-t*.02)).xyz-.5; vec2 n=(a.xy*.36+b.xy*.26*smoothstep(90.,10.,D)+g.xy*.34)*(.72+sea*.6);
  vec3 N=normalize(vec3(n.x,1.,n.y)); float f=.035+.965*pow(1.-max(dot(v,N),0.),4.4); vec3 R=reflect(-v,N); R.y=abs(R.y); vec3 rc=mix(haze(R),vec3(.30,.52,.74),smoothstep(.1,.8,R.y));
  if(abs(vP.y-my)<.5){ float bd=min(max(0.,camP.z-vP.z),620.); vec4 q=rM*vec4(vP.x+bend.x*bd*bd,vP.y-bend.y*bd*bd,vP.z,1.); vec2 uv=q.xy/q.w; uv+=n*vec2(.20,.42)*(.35+.65*clamp(14./D,0.,1.)); vec3 m=texture2D(refl,clamp(uv,.003,.997)).rgb; rc=pow(m,vec3(2.1))*1.06; }
  vec3 deep=mix(vec3(.012,.115,.105),vec3(.01,.19,.25),sea), shal=mix(vec3(.05,.27,.22),vec3(.07,.50,.50),sea); vec3 c=mix(deep,shal,clamp(.34+a.z*.9+b.z*.5,0.,1.))*mix(1.,1.25,max(v.y,0.)); c=mix(c,rc,clamp(f*1.1+.13,0.,1.));
  c+=sunC*pow(max(dot(R,sun),0.),520.)*1.5*smoothstep(3.,30.,D); float s1=texture2D(rp,p*.09+vec2(t*.02,t*.16)).z,s2=texture2D(rp,p*vec2(.21,.06)+vec2(0.,t*.22)).z; float fo=vF*smoothstep(.62-.34*vF,.86-.2*vF,s1*.6+s2*.55); c=mix(c,vec3(.93,.97,.97),clamp(fo,0.,1.)*.92);
  gl_FragColor=vec4(tone(fog(c,vP)),1.); }`, { side: T.DoubleSide });
}
// 航跡: 船が通ったあとの白い筋
export class Wake {
  constructor() {
    this.n = 54; this.h = []; const g = new T.BufferGeometry(), n = this.n; this.p = new Float32Array(n * 2 * 3); this.u = new Float32Array(n * 2 * 2); this.c = new Float32Array(n * 2); const ix = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.BufferAttribute(this.u, 2)); g.setAttribute('k', new T.BufferAttribute(this.c, 1));
    this.m = new T.Mesh(g, mk({}, `attribute float k; varying float vK; void main(){ vec4 w=vec4(position,1.); vU=uv; vK=k; vN=vec3(0.,1.,0.); vC=vec3(1.); ${END}`, `varying float vK; void main(){ float x=vU.x,a=vU.y; vec2 q=vec2(x*2.6+sin(vP.z*.7)*.3,vP.z*1.5); float n=vn(q*1.7)*.6+vn(q*4.3)*.4; float mid=smoothstep(.30,.05,abs(x))*(1.-a*.62); float v=smoothstep(.13,.02,abs(abs(x)-.34-a*.50))*(1.-a)*.9; float s=(mid*smoothstep(.16+a*.42,.62+a*.28,n+.16*(1.-a))+v*smoothstep(.30,.66,n))*vK*smoothstep(1.,.72,a); gl_FragColor=vec4(tone(fog(vec3(.94,.98,.98),vP)),s); }`, { transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.m.frustumCulled = false; this.m.layers.set(1); this.m.renderOrder = 3;
  }
  step(x, y, z, k) { const l = this.h[0]; if (!l || Math.abs(l[2] - z) > 1.25) { this.h.unshift([x, y, z, k]); if (this.h.length > this.n) this.h.pop(); } else { l[0] = x; l[1] = y; l[2] = z; l[3] = k; } const m = this.h.length; for (let i = 0; i < this.n; i++) { const q = this.h[Math.min(i, m - 1)] || [x, y, z, 0], a = i / (this.n - 1), w = .75 + a * 5.2; for (let j = 0; j < 2; j++) { const o = i * 2 + j; this.p[o * 3] = q[0] + (j ? w : -w); this.p[o * 3 + 1] = q[1] + .05; this.p[o * 3 + 2] = q[2]; this.u[o * 2] = j ? 1 : -1; this.u[o * 2 + 1] = a; this.c[o] = q[3]; } } for (const k of ['position', 'uv', 'k']) this.m.geometry.attributes[k].needsUpdate = true; }
  clear() { this.h.length = 0; }
}
// しぶき、泡、パンくず、きらきら
export class Spray {
  constructor(n = 620) {
    this.n = n; this.i = 0; this.o = Array.from({ length: n }, () => ({ l: 0 })); const g = new T.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 2); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('col', new T.BufferAttribute(this.c, 4)); g.setAttribute('sz', new T.BufferAttribute(this.s, 2));
    this.m = new T.Points(g, mk({ px: { value: 600 } }, `attribute vec4 col; attribute vec2 sz; uniform float px; varying vec4 vK; varying float vS; void main(){ vec4 w=vec4(position,1.); vP=w.xyz; vU=vec2(0.); vN=vec3(0.); vC=vec3(0.); vK=col; vS=sz.y; vec4 q=viewMatrix*vec4(bent(w.xyz),1.); gl_Position=projectionMatrix*q; vK.a*=smoothstep(2.2,5.,-q.z); gl_PointSize=min(sz.x*px/max(-q.z,.5),px*.06); }`, `varying vec4 vK; varying float vS; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.,a; if(vS<.5) a=smoothstep(1.,.15,r); else if(vS<1.5){ a=smoothstep(1.,.92,r)*(.22+.78*smoothstep(.72,.98,r))+smoothstep(.22,.1,length(q-vec2(-.17,-.17))); } else { vec2 z=abs(q)*2.; a=smoothstep(1.,0.,(z.x+z.y)+6.*z.x*z.y*3.); } gl_FragColor=vec4(tone(fog(vK.rgb,vP)),vK.a*clamp(a,0.,1.)); if(gl_FragColor.a<.01) discard; }`, { transparent: true, depthWrite: false })); this.m.frustumCulled = false; this.m.layers.set(1); this.m.renderOrder = 6;
  }
  add(x, y, z, vx, vy, vz, size, life, c = [.95, .98, 1], a = .8, k = 0, g = 14, dr = .6) { const q = this.o[this.i = (this.i + 1) % this.n]; Object.assign(q, { x, y, z, vx, vy, vz, size, l: life, L: life, c, a, k, g, dr }); }
  step(dt) { for (let i = 0; i < this.n; i++) { const q = this.o[i]; if (q.l > 0) { q.l -= dt; q.vy -= q.g * dt; const d = Math.exp(-q.dr * dt); q.vx *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const u = Math.max(0, q.l / q.L); this.p.set([q.x, q.y, q.z], i * 3); this.c.set([...q.c, q.a * Math.min(1, u * 1.8)], i * 4); this.s[i * 2] = q.size * (q.k ? 1 : 1.5 - .5 * u); this.s[i * 2 + 1] = q.k; } else { this.c[i * 4 + 3] = 0; this.s[i * 2] = 0; this.p[i * 3 + 1] = -9999; } } for (const k of ['position', 'col', 'sz']) this.m.geometry.attributes[k].needsUpdate = true; }
}
export function tex(url, o = {}) { return new Promise((ok, ng) => new T.TextureLoader().load(url, t => { t.wrapS = t.wrapT = o.rep ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = o.an || 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.colorSpace = T.NoColorSpace; ok(t); }, undefined, ng)); }
export async function models(base) { // 焼いた形を読む
  const [H, s] = await Promise.all([fetch(base + 'models.json').then(r => r.json()), fetch(base + 'models.txt').then(r => r.text())]); let b; if (Uint8Array.fromBase64) b = Uint8Array.fromBase64(s); else { const q = atob(s); b = new Uint8Array(q.length); for (let i = 0; i < q.length; i++) b[i] = q.charCodeAt(i); }
  const M = {}; for (const [n, h] of Object.entries(H)) M[n] = { parts: h.parts.map(p => { const g = new T.BufferGeometry(), r = new Uint16Array(b.buffer, p.p, p.n * 4), P = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] = h.lo[j] + r[i * 4 + j] / 65535 * h.sz[j]; g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b.buffer, p.nm, p.n * 4), 4, true)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b.buffer, p.u, p.n * 2), 2, true)); g.setIndex(new T.BufferAttribute(p.w === 2 ? new Uint16Array(b.buffer, p.ix, p.i) : new Uint32Array(b.buffer, p.ix, p.i), 1)); return { k: p.k, g }; }), lo: h.lo, sz: h.sz }; return M;
}

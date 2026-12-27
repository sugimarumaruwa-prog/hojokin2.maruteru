// 描画の土台: 街の材質、水、空、光のにじみ
import * as T from '../vendor/three.module.min.js';
export const U = { // 全材質で共有する値
  t: { value: 0 }, night: { value: 1 }, sky: { value: new T.Color(.05, .07, .12) }, sunN: { value: new T.Color(0, 0, 0) }, dayMix: { value: 0 }, sunDir: { value: new T.Vector3(.45, .8, .4).normalize() },
  fogC: { value: new T.Color(.03, .04, .08) }, fogD: { value: .0016 }, flash: { value: new T.Color(0, 0, 0) }, clipY: { value: -99 }, head: { value: new T.Vector4(0, 0, 0, 0) }, headD: { value: new T.Vector3(0, 0, 1) },
  probe: { value: null }, probeR: { value: new T.Vector4() }, wet: { value: null }, wetM: { value: new T.Matrix4() }, wetOn: { value: 0 }, beat: { value: 0 }, room: { value: new T.Color(0, 0, 0) }
};
export const COMMON = `
uniform float t,night,dayMix,fogD,clipY,beat; uniform vec3 sky,sunN,fogC,flash,sunDir; uniform vec4 head; uniform vec3 headD;
vec3 fog(vec3 c,vec3 p){ float d=distance(p,cameraPosition); float f=1.-exp(-d*fogD*(.45+.55*exp(-max(p.y,0.)*.03))); return mix(c,fogC,clamp(f,0.,1.)); }
vec3 headlight(vec3 p,vec3 n){ if(head.w<=0.) return vec3(0.); vec3 d=p-head.xyz; float l=length(d); d/=l; float c=smoothstep(.80,.985,dot(d,headD)); return vec3(1.,.93,.78)*c*head.w*max(.12,dot(n,-d))*26./(6.+l*l*.09)*step(l,75.); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
`;
const un = (o) => Object.fromEntries(Object.entries(U).map(([k, v]) => [k, v]).concat(Object.entries(o)));
const EM = { facade: 1.5, sign: 1.35, shop: 1.7, glow: 3.2, led: 2.6, dome: 1.1 };
const LMAX = 6;
export function worldMaterial(m, tex, lm, sky, uo, uk) {
  const has = !!tex[0], isL = m === 'leaf' || m === 'palm', wet = m === 'asphalt' || m === 'paving', d = { [`M_${m}`]: 1 };
  if (has) d.MAP = 1; if (tex[1]) d.EMAP = 1; if (lm) d.LM = 1; if (isL) d.CARD = 1; if (wet) d.WET = 1; if (EM[m] && !tex[1]) d.EMI = 1; if (['prop', 'leaf', 'palm', 'terr'].includes(m)) d.VL = 1;
  return new T.ShaderMaterial({
    defines: d, side: isL || ['pool', 'glow'].includes(m) ? T.DoubleSide : T.FrontSide, polygonOffset: m === 'sign', polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: un({ map: { value: tex[0] }, emap: { value: tex[1] }, lm: { value: lm }, lsky: { value: sky }, uo: { value: new T.Vector2(...uo) }, uk: { value: new T.Vector2(...uk) }, em: { value: EM[m] || 0 } }),
    vertexShader: `attribute vec4 q; attribute vec2 l; attribute vec4 d; attribute vec3 c; uniform vec2 uo,uk; varying vec2 vU,vL; varying vec3 vC,vP,vN; varying vec4 vQ; varying vec2 vD; uniform float t;
    void main(){ vC=c*c; vL=l; vQ=q; vD=d.xy;
    #if defined(MAP)||defined(M_led)||defined(M_pool)
    vU=uv*uk+uo;
    #endif
    vec4 p=modelMatrix*vec4(position,1.);
    #ifdef CARD
    float w=sin(t*1.3+p.x*.4+p.z*.3)*.5+sin(t*2.7+p.x*1.1+p.y)*.25; p.xz+=w*.12*smoothstep(1.,12.,p.y);
    #endif
    vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: COMMON + `uniform sampler2D map,emap,lm,lsky,wet; uniform mat4 wetM; uniform float wetOn,em; varying vec2 vU,vL; varying vec3 vC,vP,vN; varying vec4 vQ; varying vec2 vD;
    void main(){ if(vP.y<clipY) discard; vec3 n=normalize(vN); vec4 a=vec4(1.);
    #ifdef MAP
    a=texture2D(map,vU);
    #ifdef CARD
    if(a.a<.42) discard;
    #endif
    #endif
    vec3 al=a.rgb*vC; vec3 ir=vec3(0.),sk=vec3(1.,0.,0.);
    #ifdef LM
    ir=texture2D(lm,vL).rgb; ir=ir*ir*${LMAX}.; sk=texture2D(lsky,vL).rgb; sk*=sk;
    #endif
    #ifdef VL
    ir=vQ.rgb*vQ.rgb*${LMAX}.; sk=vec3(vQ.a*vQ.a,vD*vD);
    #ifdef CARD
    ir=max(ir,vec3(.02)); sk.x=max(sk.x,.55);
    #endif
    #endif
    float sun=mix(sk.z,sk.y,dayMix);
    #ifdef CARD
    sun=max(sun,.42*sk.x);
    #endif
    vec3 L=ir*night+sk.x*(sky*(.75+.25*n.y)+flash*(.35+.65*max(n.y,0.)))+sunN*sun+headlight(vP,n);
    #ifdef M_terr
    float g=vn(vP.xz*3.1)*.5+vn(vP.xz*9.)*.5; al*=.72+.5*g; al=mix(al,vec3(dot(al,vec3(.42,.46,.12))),.24*step(al.r,al.g));
    #endif
    vec3 o=al*L;
    #ifdef WET
    if(wetOn>0.&&n.y>.7){ vec4 q=wetM*vec4(vP,1.); vec2 u=q.xy/q.w; float w1=vn(vP.xz*.35)*.65+vn(vP.xz*1.7)*.35; float pud=smoothstep(.38,.72,w1); float rr=.006+(1.-pud)*.03; vec3 r=vec3(0.); float s=0.; for(int i=0;i<7;i++){ float k=float(i)/3.-1.; float ww=1.-abs(k)*.7; r+=texture2D(wet,clamp(u+vec2((h21(gl_FragCoord.xy+float(i))-.5)*rr*.4,k*rr*2.2),.002,.998)).rgb*ww; s+=ww; } r/=s; vec3 v=normalize(cameraPosition-vP); float f=.06+.94*pow(1.-max(dot(v,n),0.),4.); o=o*(1.-.35*pud*wetOn)+r*f*(.35+.65*pud)*wetOn; }
    #endif
    #ifdef EMAP
    vec3 e=texture2D(emap,vU).rgb; o+=e*e*mix(1.6,.12,1.-night)*1.2;
    #endif
    #ifdef EMI
    float fl=1.;
    #ifdef M_sign
    fl=.94+.06*sin(t*9.+vP.x*3.)*step(.93,h21(floor(vec2(vP.x+vP.z,vP.y)*.13)+floor(t*3.)));
    #endif
    o+=al*em*fl*mix(.18,1.,night);
    #endif
    gl_FragColor=vec4(fog(o,vP),1.); }`
  });
}
export const simple = (fs, extra = {}, opt = {}) => new T.ShaderMaterial({ uniforms: un(extra), vertexShader: opt.vs || `varying vec3 vP,vN; varying vec2 vU; varying vec3 vC; attribute vec3 c; void main(){ vU=uv; vC=c; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }`, fragmentShader: COMMON + `varying vec3 vP,vN; varying vec2 vU; varying vec3 vC; ` + fs, ...opt.m });
// ---- 空
export function makeSky() {
  const u = { aur: { value: 0 }, top: { value: new T.Color() }, hor: { value: new T.Color() }, stars: { value: 1 }, city: { value: 1 }, sunVis: { value: 0 } };
  const m = new T.Mesh(new T.SphereGeometry(3000, 40, 24), simple(`uniform float aur,stars,city,sunVis; uniform vec3 top,hor;
  void main(){ vec3 d=normalize(vP-cameraPosition); if(vP.y<clipY-3200.) discard; float y=max(d.y,0.); vec3 c=mix(hor,top,pow(y,.45));
  float ax=atan(d.z,d.x); c+=vec3(.20,.10,.055)*city*exp(-y*9.)*(.6+.4*smoothstep(.2,-.8,d.z));
  float cl=vn(d.xz/(d.y+.12)*1.6+t*.006)*.6+vn(d.xz/(d.y+.12)*4.2+t*.01)*.4; c=mix(c,hor*1.25+vec3(.03,.02,.02)*city,smoothstep(.52,.86,cl)*.55*smoothstep(.02,.25,y));
  vec3 g=floor(d*170.); float s=h21(g.xy+g.z*17.3); vec3 f=fract(d*170.)-.5; c+=stars*step(.9965,s)*smoothstep(.45,.0,length(f))*vec3(.8,.9,1.)*(1.2+.7*sin(t*2.+s*999.))*smoothstep(.05,.3,y)*(1.-smoothstep(.5,.8,cl));
  float sd=max(dot(d,sunDir),0.); c+=sunVis*sunN*(pow(sd,900.)*30.+pow(sd,8.)*.22+pow(sd,60.)*.35);
  vec3 md=normalize(vec3(.35,.42,-.84)); float mm=dot(d,md); c+=stars*(smoothstep(.99955,.9997,mm)*vec3(1.6,1.5,1.3)*(.75+.35*vn(d.xy*160.))+pow(max(mm,0.),220.)*.18*vec3(.8,.85,1.));
  if(aur>0.){ float w=0.; vec3 ac=vec3(0.); for(int i=0;i<4;i++){ float k=float(i); float base=.16+k*.055+.07*sin(ax*(2.3+k)+t*.13+k*2.)+.03*sin(ax*9.+t*.35+k); float b=d.y-base; float ray=.45+.55*vn(vec2(ax*(26.+k*9.)+sin(t*.2+k)*2.,t*.35+k*7.)); float v=smoothstep(0.,.018,b)*exp(-b*(6.5-k*.6))*ray; ac+=v*mix(vec3(.08,1.,.45),vec3(.55,.18,1.),clamp(b*4.2+.12*k,0.,1.)); } c+=ac*aur*.62*smoothstep(-.75,.15,d.x); }
  gl_FragColor=vec4(c,1.); }`, u, { m: { side: T.BackSide, depthWrite: false } }));
  m.frustumCulled = false; m.renderOrder = -10; m.u = u; return m;
}
// ---- 平面の映り込み
export class Mirror {
  constructor(w, y) { this.y = y; this.rt = new T.WebGLRenderTarget(w, w, { type: T.HalfFloatType, generateMipmaps: false }); this.cam = new T.PerspectiveCamera(); this.M = new T.Matrix4(); this.cam.matrixAutoUpdate = false; }
  render(r, scene, cam, hide) {
    const c = this.cam, p = new T.Vector3().setFromMatrixPosition(cam.matrixWorld), q = new T.Matrix4().makeScale(1, -1, 1); q.elements[13] = 2 * this.y;
    c.projectionMatrix.copy(cam.projectionMatrix); const flip = new T.Matrix4().makeScale(1, -1, 1); // 裏返しを画面側で打ち消して面の向きを保つ
    c.matrixWorld.copy(q).multiply(cam.matrixWorld).multiply(flip); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.matrix.copy(c.matrixWorld);
    this.M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false); const cy = U.clipY.value, wo = U.wetOn.value, wt = U.wet.value; U.clipY.value = this.y + .03; U.wetOn.value = 0; if (wt === this.rt.texture) U.wet.value = null; // 自分に描きながら自分を読まない
    const a = c.matrixWorldAutoUpdate; c.matrixWorldAutoUpdate = false;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(null); U.clipY.value = cy; U.wetOn.value = wo; U.wet.value = wt; hide.forEach((o, i) => o.visible = vis[i]); c.matrixWorldAutoUpdate = a;
  }
}
// ---- 水面
export function makeWater(mir) {
  const wk = Array.from({ length: 6 }, () => new T.Vector4(0, 0, 0, 0)), wd = Array.from({ length: 6 }, () => new T.Vector2(0, 1));
  const u = { refl: { value: mir.rt.texture }, rM: { value: mir.M }, wk: { value: wk }, wd: { value: wd }, deep: { value: new T.Color(.004, .014, .02) }, shal: { value: new T.Color(.02, .10, .11) }, str: { value: 1 } };
  const g = new T.PlaneGeometry(5200, 5200, 1, 1).rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, simple(`uniform sampler2D refl; uniform mat4 rM; uniform vec4 wk[6]; uniform vec2 wd[6]; uniform vec3 deep,shal; uniform float str;
  vec2 gr(vec2 p,float s,float a){ float e=.12; float c=vn(p*s+a); return vec2(vn((p+vec2(e,0.))*s+a)-c,vn((p+vec2(0.,e))*s+a)-c)/e; }
  void main(){ if(clipY>-50.) discard; vec2 p=vP.xz; float dist=distance(vP,cameraPosition); float r=length(p); float open=smoothstep(150.,260.,r);
  vec2 n=gr(p+vec2(t*.35,t*.2),.55,0.)*.055+gr(p-vec2(t*.25,-t*.42),1.4,7.)*.03+gr(p+vec2(-t*.7,t*.5),3.6,3.)*.013*smoothstep(60.,8.,dist);
  n*=1.+open*1.3; n+=open*(gr(p+vec2(t*1.6,t*.7),.09,2.)*.35+gr(p-vec2(t*.9,-t*1.3),.21,5.)*.16);
  float foam=0.; for(int i=0;i<6;i++){ float sp=wk[i].w; if(sp<=.02) continue; vec2 q=p-wk[i].xy; vec2 f=wd[i]; float al=dot(q,f), cr=dot(q,vec2(f.y,-f.x)); float hl=wk[i].z; float b=-al-hl*.1; float s=clamp(sp,0.,1.4);
    if(b>-hl&&b<70.&&abs(cr)<34.){ float x=b+hl*.9; float arm=abs(cr)-x*.30-.5; float fall=exp(-x*.045)*s; float env=exp(-arm*arm*.55); float ph=arm*3.2; n+=vec2(f.y,-f.x)*sign(cr)*cos(ph)*env*fall*.32-f*sin(ph)*env*fall*.12;
      float in1=smoothstep(.6,-.4,abs(cr)-(.8+x*.045)); float bub=vn(q*vec2(2.6)+t*.6)*.6+vn(q*6.5-t)*.4; foam+=in1*exp(-max(b,0.)*.07)*s*smoothstep(.36,.75,bub+.18*exp(-max(b,0.)*.25))*step(0.,b+hl*.35); foam+=env*fall*.55*smoothstep(.5,.8,bub)*exp(-x*.05); } }
  float sh=smoothstep(197.,190.5,r)*smoothstep(150.,170.,r)*step(13.,abs(p.x)+step(p.y,0.)*99.); foam+=sh*smoothstep(.55,.72,vn(p*1.3+t*.3)+.18*sin(r*1.4+t*1.1));
  vec3 nn=normalize(vec3(-n.x,1.,-n.y)); vec3 v=normalize(cameraPosition-vP); float f=.03+.97*pow(1.-max(dot(v,nn),0.),4.6);
  vec4 q=rM*vec4(vP,1.); vec2 uv=q.xy/q.w; vec2 off=n*vec2(.42,.95)*(.55+.45*clamp(12./dist,0.,1.)); vec3 c=vec3(0.); float s=0.; float str2=(.010+.030*clamp(dist/90.,0.,1.))*str; float j=h21(gl_FragCoord.xy*.37)-.5;
  for(int i=0;i<9;i++){ float k=(float(i)+j)/4.-1.; float w=exp(-k*k*1.6); c+=min(texture2D(refl,clamp(uv+off+vec2(n.x*k*.08,k*str2),.002,.998)).rgb,vec3(7.))*w; s+=w; } c/=s;
  vec3 body=mix(deep,shal,.25+.75*pow(max(v.y,0.),.6))*(sky*3.+sunN*.55+vec3(.35)*night+flash*2.); vec3 o=mix(body,c,clamp(f*1.05+.17,0.,1.)); 
  float sp=pow(max(dot(reflect(-v,nn),sunDir),0.),260.); o+=sunN*sp*3.5; foam=clamp(foam,0.,1.); vec3 fl=sky*1.2+sunN*.55+c*.55+vec3(.10,.12,.15)*night+flash; o=mix(o,fl,foam*.85);
  gl_FragColor=vec4(fog(o,vP),1.); }`, u)); m.u = u; m.frustumCulled = false; return m;
}
// ---- 仕上げ: 光のにじみ、色
export class Post {
  constructor(r) {
    this.r = r; this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.s = new T.Scene(); this.s.add(this.q); this.q.frustumCulled = false; this.c = new T.Camera(); const vs = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`, mk = (fs, u) => new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `varying vec2 v; ` + fs, depthTest: false, depthWrite: false });
    this.down = mk(`uniform sampler2D a; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(a,v).rgb*.25; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); c+=texture2D(a,v+o*px).rgb*.125+texture2D(a,v+o*px*vec2(2.,0.)).rgb*.03125+texture2D(a,v+o*px*vec2(0.,2.)).rgb*.03125; } if(k>0.){ c=min(c,vec3(14.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,l); } gl_FragColor=vec4(c,1.); }`, { a: { value: null }, px: { value: new T.Vector2() }, k: { value: 0 } });
    this.up = mk(`uniform sampler2D a,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++)for(int j=-1;j<2;j++) c+=texture2D(a,v+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.); gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*k,1.); }`, { a: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: 1 } });
    this.fin = mk(`uniform sampler2D a,b; uniform float bl,ex,sat,vg,blur,t,lb; uniform vec2 asp; float hh(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
    vec3 aces(vec3 x){ x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081; x=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
    void main(){ vec2 u=v; vec3 c; if(blur>.001){ c=vec3(0.); vec2 d=(u-vec2(.5,.52)); float m=smoothstep(.12,.7,length(d*vec2(asp.x,1.))); for(int i=0;i<8;i++) c+=texture2D(a,u-d*blur*m*(float(i)+hh(v+t))/8.).rgb; c/=8.; } else c=texture2D(a,u).rgb;
    c+=texture2D(b,v).rgb*bl; c*=ex; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=aces(c); vec2 q=v-.5; c*=1.-vg*dot(q,q)*1.5; c=pow(c,vec3(1./2.2)); c+=(hh(v*991.+t)-.5)*.012; if(lb>0.&&abs(v.y-.5)>.5-lb) c=vec3(0.); gl_FragColor=vec4(c,1.); }`, { a: { value: null }, b: { value: null }, bl: { value: .55 }, ex: { value: 1.25 }, sat: { value: 1.12 }, vg: { value: .55 }, blur: { value: 0 }, t: U.t, lb: { value: 0 }, asp: { value: new T.Vector2(1.6, 1) } });
    this.main = null; this.lv = [];
  }
  size(w, h, ms) { this.main?.dispose(); this.lv.forEach(x => { x[0].dispose(); x[1].dispose(); }); this.lv = []; const o = { type: T.HalfFloatType }; this.main = new T.WebGLRenderTarget(w, h, { ...o, samples: ms }); let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { this.lv.push([new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false }), new T.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })]); a >>= 1; b >>= 1; } this.fin.uniforms.asp.value.set(w / h, 1); }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.s, this.c); }
  run(target = null) {
    let src = this.main; this.lv.forEach((l, i) => { this.down.uniforms.a.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.k.value = i ? 0 : 1; this.pass(this.down, l[0]); src = l[0]; });
    let up = this.lv[this.lv.length - 1][0]; for (let i = this.lv.length - 2; i >= 0; i--) { this.up.uniforms.a.value = up.texture; this.up.uniforms.b.value = this.lv[i][0].texture; this.up.uniforms.px.value.set(1 / up.width, 1 / up.height); this.pass(this.up, this.lv[i][1]); up = this.lv[i][1]; }
    this.fin.uniforms.a.value = this.main.texture; this.fin.uniforms.b.value = up.texture; this.pass(this.fin, target); this.r.setRenderTarget(null);
  }
}
// ---- 時間帯
export const TIMES = {
  night: { night: 1, sky: [.035, .055, .11], sun: [0, 0, 0], day: 0, top: [.004, .010, .032], hor: [.030, .042, .085], fog: [.040, .042, .070], fogD: .0011, stars: 1, city: 1, ex: 1.3, bl: .13, dir: [.35, .42, -.84] },
  dusk: { night: .8, sky: [.20, .22, .42], sun: [1.9, .78, .30], day: 0, top: [.05, .09, .27], hor: [.95, .36, .17], fog: [.42, .24, .24], fogD: .0010, stars: .25, city: .3, ex: 1.05, bl: .1, dir: [-.93, .2, .3] },
  morning: { night: .22, sky: [.42, .50, .72], sun: [2.3, 1.45, .82], day: .35, top: [.10, .24, .56], hor: [.98, .68, .46], fog: [.72, .60, .56], fogD: .0009, stars: 0, city: .05, ex: 1.12, bl: .07, dir: [.88, .30, .37] },
  day: { night: .05, sky: [.62, .86, 1.25], sun: [2.5, 2.25, 1.85], day: 1, top: [.10, .30, .78], hor: [.62, .82, .98], fog: [.60, .76, .92], fogD: .0007, stars: 0, city: 0, ex: 1.25, bl: .05, dir: [.45, .8, .4] }
};
export function setTime(k, sky, post) {
  const o = TIMES[k] || TIMES.night; U.night.value = o.night; U.sky.value.setRGB(...o.sky, T.LinearSRGBColorSpace); U.sunN.value.setRGB(...o.sun, T.LinearSRGBColorSpace); U.dayMix.value = o.day; U.fogC.value.setRGB(...o.fog, T.LinearSRGBColorSpace); U.fogD.value = o.fogD; U.sunDir.value.set(...o.dir).normalize();
  sky.u.top.value.setRGB(...o.top, T.LinearSRGBColorSpace); sky.u.hor.value.setRGB(...o.hor, T.LinearSRGBColorSpace); sky.u.stars.value = o.stars; sky.u.city.value = o.city; sky.u.sunVis.value = o.sun[0] > 0 ? 1 : 0; post.fin.uniforms.ex.value = o.ex; post.fin.uniforms.bl.value = o.bl;
}

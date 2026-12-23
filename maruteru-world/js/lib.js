// 形・素材・看板テクスチャの共通部品。座標は three.js の (x, 高さ, z)。平面図の y は z = -y。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const U = { time: { value: 0 }, night: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) } };

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
`;

const v3 = () => ({ value: new THREE.Vector3() });
U.sky = { top: v3(), hor: v3(), gnd: v3(), sc: v3(), sun: U.sun, uN: U.night, uT: U.time };
export const SKY = `uniform vec3 top,hor,gnd,sc,sun;uniform float uN,uT;${NOISE}
vec3 skyBase(vec3 d){float h=max(d.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,h),.55));
 float m=max(dot(d,sun),0.);c+=sc*(pow(m,6.)*.13+pow(m,40.)*.3)*(1.-uN*.6);
 return d.y<0.?mix(c,gnd,smoothstep(0.,-.09,d.y)):c;}
vec3 skyCol(vec3 d,float cl){vec3 c=skyBase(d);float m=max(dot(d,sun),0.);
 if(d.y>.01){vec2 p=d.xz/(d.y+.12)*1.15+uT*.0035;float n=fbm(p*vec2(.8,1.25));float k=smoothstep(.5,.78,n)*smoothstep(.01,.16,d.y)*cl;
  float sh=fbm(p*vec2(.8,1.25)+sun.xz*.16);vec3 cc=mix(hor*.75+sc*.16,vec3(1.)*(1.-uN)*.92+sc*.32,clamp(.5+(n-sh)*3.2,0.,1.));c=mix(c,mix(cc,cc*.1,uN),k*.82);
  if(uN>.6){vec2 s=floor(d.xz/(d.y+.35)*170.);float r=h21(s);c+=step(.9965,r)*(1.-k)*vec3(.7,.8,1.)*fract(r*917.)*smoothstep(.05,.3,d.y);}}
 c+=sc*(smoothstep(.9994,.9998,m)*mix(24.,5.,uN)+pow(m,900.)*1.4);return c;}`;

const SKYBODY = SKY.slice(SKY.indexOf('vec3 skyBase'));

// 質感: ワールド座標のノイズで色むらと凹凸を付ける
const SURF = {
  plaster: 'float n=fbm(q*1.3);float f=vn(q*22.);dH=(n*.5+f*.12)*.035;dC=mix(.86,1.08,n)*mix(.97,1.02,f);',
  sand: 'float n=fbm(q*.55);float r=sin(q.x*7.+q.y*3.+fbm(q*1.7)*7.)*.5+.5;float f=vn(q*60.);dH=(r*.4+vn(q*3.)*.9+f*.12)*.045;dC=mix(.84,1.08,n)*mix(.95,1.03,f);',
  asphalt: 'float n=fbm(q*.35);float f=vn(q*70.);dH=f*.012;dC=mix(.75,1.15,n)*mix(.85,1.12,f);',
  wood: 'float b=floor(q.x*6.5);float g=vn(vec2(q.x*46.,q.y*2.4+b*7.));float e=smoothstep(.0,.06,fract(q.x*6.5))*smoothstep(1.,.94,fract(q.x*6.5));dH=(e*.5+g*.15)*.03;dC=mix(.62,1.,e)*mix(.82,1.12,g)*mix(.86,1.1,h21(vec2(b,floor(q.y*.45+h21(vec2(b))*3.))));',
  grass: 'float n=fbm(q*.4);float f=vn(q*28.);dH=f*.05;dC=mix(.62,1.2,n)*mix(.72,1.2,f);',
  cloth: 'float f=vn(q*9.);dH=f*.01;dC=mix(.95,1.03,f);',
};
export function surface(mat, kind, opt = {}) {
  mat.onBeforeCompile = s => {
    s.uniforms.uT = U.time; s.uniforms.uN = U.night; if (opt.sky) Object.assign(s.uniforms, U.sky);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${opt.vertex || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpp=vec4(transformed,1.);vec3 wnn=objectNormal;
        #ifdef USE_INSTANCING
        wpp=instanceMatrix*wpp;wnn=mat3(instanceMatrix)*wnn;
        #endif
        vWP=(modelMatrix*wpp).xyz;vWN=normalize(mat3(modelMatrix)*wnn);`);
    const body = SURF[kind] || 'dH=0.;dC=1.;';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;uniform float uT;uniform float uN;${NOISE}${opt.sky ? 'uniform vec3 top,hor,gnd,sc,sun;' + SKYBODY : ''}
      void surf(vec2 q,out float dH,out float dC){${body.replace('h21(vec2(b))', 'h21(vec2(b,b))')}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an=abs(vWN);vec2 q=an.y>.6?vWP.xz:(an.x>an.z?vec2(vWP.z,vWP.y):vWP.xy);
        float dH,dC;surf(q,dH,dC);diffuseColor.rgb*=dC;${opt.color || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float fade=1.-smoothstep(14.,46.,length(vViewPosition));
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 r1=cross(sy,normal),r2=cross(normal,sx);
        float dt=dot(sx,r1);vec3 g=sign(dt)*(dFdx(dH)*r1+dFdy(dH)*r2);
        if(fade>.01&&abs(dt)>1e-9)normal=normalize(abs(dt)*normal-g*fade);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${opt.emissive || ''}`);
  };
  mat.customProgramCacheKey = () => kind + JSON.stringify(opt);
  return mat;
}
const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o });
const WIND = 'float ww=max(0.,position.y-uSway)*.0;';
export const M = {
  matte: surface(std({}), 'plaster'),
  plain: std({ roughness: .7 }),
  wood: surface(std({ roughness: .7 }), 'wood'),
  asphalt: surface(std({ roughness: .92 }), 'asphalt'),
  sand: surface(std({ roughness: .95 }), 'sand', {
    // 波打ち際の濡れた砂
    color: 'float wet=smoothstep(.15,-.45,vWP.y);diffuseColor.rgb*=mix(1.,.52,wet);',
  }),
  grass: surface(std({ roughness: .95 }), 'grass'),
  cloth: surface(std({ roughness: .95, side: THREE.DoubleSide }), 'cloth'),
  metal: std({ roughness: .28, metalness: .9 }),
  vinyl: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .9, clearcoatRoughness: .18 }),
  paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .4, metalness: .25, clearcoat: 1, clearcoatRoughness: .05 }),
  // 窓: 空・雲・太陽・向かいの建物・ヤシを映し、正面からは室内が少し透け、夜は部屋の明かりがつく
  glass: surface(std({ roughness: .04, metalness: 0, envMapIntensity: 0 }), 'none', { sky: 1,
    color: 'vec3 tintG=diffuseColor.rgb;diffuseColor.rgb*=.05;',
    emissive: `{vec3 wn=normalize(vWN),vd=normalize(vWP-cameraPosition);vec2 pane=floor(q/vec2(1.9,3.1));
      wn=normalize(wn+(vec3(h21(pane),h21(pane+7.),h21(pane+3.))-.5)*.035+vec3(vn(q*1.1)-.5,vn(q*.9+9.)-.5,vn(q*1.3+4.)-.5)*.014);
      vec3 rd=reflect(vd,wn);float F=.16+.84*pow(1.-clamp(-dot(vd,wn),0.,1.),2.6);
      vec3 rc=skyCol(normalize(vec3(rd.x,abs(rd.y)+.01,rd.z)),1.);rc=min(rc,vec3(7.));
      float D=vWP.x>108.?15.:26.;float tt=D/max(length(rd.xz),.12);vec3 hp=vWP+rd*tt;float u=abs(rd.x)>abs(rd.z)?hp.z:hp.x;
      float roof=(vWP.x>108.?6.4+floor(h21(vec2(floor(u/8.5),2.))*2.6)*2.4:2.6+fbm(vec2(u*.35,1.))*3.);
      float inb=1.-smoothstep(roof-.04,roof+.04,hp.y);vec3 bc=mix(vec3(.62,.55,.46),vec3(.5,.56,.58),h21(vec2(floor(u/8.5),5.)))*(hor*.42+sc*.28);
      if(vWP.x<108.)bc=vec3(.07,.13,.05)*(hor+sc*.5);else{vec2 wq=vec2(fract(u/2.),fract(hp.y/3.1));float wi=step(.25,wq.x)*step(wq.x,.75)*step(.3,wq.y)*step(wq.y,.82);bc=mix(bc,hor*.22+uN*vec3(1.,.6,.28)*step(.4,h21(floor(vec2(u/2.,hp.y/3.1)))),wi);}
      if(hp.y<.2)bc=vec3(.12)*(hor+sc*.4);rc=mix(rc,bc,inb);
      float pu=mod(u,11.)-5.5,ph=hp.y-6.;float ang=atan(ph,pu),rad=length(vec2(pu,ph*1.25));float leaf=smoothstep(.1,.0,rad-1.9*abs(sin(ang*4.5+vn(vec2(u*.2,2.))*2.+sin(uT)*.05))-.25)*step(-1.4,ph);float trunk=(1.-smoothstep(.09,.13,abs(pu+ph*.03)))*step(ph,0.);rc=mix(rc,vec3(.03,.07,.03)*(hor+.15),max(leaf,trunk)*.85);
      vec3 room=mix(vec3(.05,.055,.06)*(hor+.2),vec3(.2,.17,.13)*(hor+.2),smoothstep(.5,.9,fract(q.y/3.1)))*(.6+.5*h21(pane));
      float on=step(.38,h21(pane+floor(vWP.x*.09)));room+=uN*on*vec3(1.,.6,.28)*(.5+.6*h21(pane+3.))*(.7+.5*fract(q.y/3.1));
      totalEmissiveRadiance+=mix(room,rc,clamp(F*1.25,0.,.96))*(.85+.15*tintG);}` }),
  lamp: new THREE.MeshBasicMaterial({ vertexColors: true }),
  leaf: surface(std({ roughness: .62, side: THREE.DoubleSide }), 'none', {
    vertex: 'vec3 io=vec3(0.);\n#ifdef USE_INSTANCING\nio=instanceMatrix[3].xyz;\n#endif\nfloat sw=smoothstep(1.,7.,position.y);transformed.x+=sin(uT*1.25+io.x+position.y*.35)*.13*sw+sin(uT*3.1+position.x*2.+io.z)*.035*sw;transformed.z+=cos(uT*1.05+io.z)*.1*sw;',
    emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*.10*(1.-uN);',
  }),
  flag: surface(std({ roughness: .8, side: THREE.DoubleSide }), 'none'),
};
M.lamp.toneMapped = false;

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export class G { // 素材ごとにまとめて1メッシュにする
  constructor() { this.b = {}; }
  geo(g, mat, color, x = 0, y = 0, z = 0, o = {}) {
    if (g.index) { const n = g.toNonIndexed(); g = n; } else g = g.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.color || color != null) {
      _c.set(color ?? 0xffffff); const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); _q.setFromEuler(_e);
    const s = o.s || 1; _m.compose(new THREE.Vector3(x, y, z), _q, Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    g.applyMatrix4(_m); (this.b[mat] ||= []).push(g); return this;
  }
  // 底面基準の箱
  box(w, h, d, x, y, z, color, mat = 'matte', o = {}) { return this.geo(new THREE.BoxGeometry(w, h, d), mat, color, x, y + h / 2, z, o); }
  cyl(r1, r2, h, x, y, z, color, mat = 'matte', seg = 12, o = {}) { return this.geo(new THREE.CylinderGeometry(r1, r2, h, seg), mat, color, x, y + h / 2, z, o); }
  sph(r, x, y, z, color, mat = 'matte', o = {}) { return this.geo(new THREE.SphereGeometry(r, o.seg || 16, o.seg2 || 12), mat, color, x, y, z, o); }
  rod(a, b, r, color, mat = 'metal', seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const c = A.add(B).multiplyScalar(.5); return this.geo(g, mat, color, c.x, c.y, c.z);
  }
  build(o = {}) {
    const grp = new THREE.Group();
    for (const k in this.b) {
      const m = new THREE.Mesh(mergeGeometries(this.b[k]), M[k]);
      m.castShadow = o.cast !== false && k !== 'lamp'; m.receiveShadow = k !== 'lamp'; grp.add(m);
    }
    this.b = {}; return grp;
  }
  one(mat) { return mergeGeometries(this.b[mat]); }
}

export const FONT = '"Zen Kaku Gothic New","Noto Sans CJK JP","Hiragino Sans",sans-serif';
export function tex(w, h, draw, scale = 1) {
  const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
  const g = c.getContext('2d'); g.scale(scale, scale); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const signMats = [];
// 看板の面。昼は日光で、夜は内照で見える
export function sign(t, w, h, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: o.rough ?? .55, side: o.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.alpha, alphaTest: o.alpha ? .5 : 0 });
  m.userData = { day: o.day ?? .06, night: o.night ?? .85 }; signMats.push(m); m.emissiveIntensity = m.userData.day;
  const me = new THREE.Mesh(o.geo || new THREE.PlaneGeometry(w, h, o.sx || 1, o.sy || 1), m); me.castShadow = !o.alpha; me.receiveShadow = true; return me;
}
export function setNight(n) {
  U.night.value = n; M.lamp.color.setScalar(.75 + n * 5);
  signMats.forEach(m => m.emissiveIntensity = m.userData.day + (m.userData.night - m.userData.day) * n);
}
export const P = { sea: '#0b5563', aqua: '#2fc4c9', foam: '#e9fbfa', coral: '#ff5f4d', sun: '#ffd34f', ink: '#0d2a31', white: '#ffffff', sand: '#f1e2c2' };

function fit(g, s, x, y, max, size, weight = 900, align = 'left') {
  g.textAlign = align; g.textBaseline = 'alphabetic'; let z = size; g.font = `${weight} ${z}px ${FONT}`;
  while (g.measureText(s).width > max && z > 6) { z -= 1; g.font = `${weight} ${z}px ${FONT}`; } g.fillText(s, x, y); return z;
}
function waves(g, w, y, h, cols, seed = 0) {
  cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); const yy = y + h * i / cols.length; g.moveTo(0, yy);
    for (let x = 0; x <= w; x += w / 60) g.lineTo(x, yy + Math.sin(x / w * 9 + i * 1.8 + seed) * h * .05 + Math.sin(x / w * 21 + i) * h * .02);
    g.lineTo(w, y + h * 2); g.lineTo(0, y + h * 2); g.fill(); });
}
export function bottle2d(g, x, y, h) { // 仮の商品シルエット（本物の写真に差し替える前提）
  const w = h * .34; g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(8,50,60,.18)'; g.beginPath(); g.ellipse(h * .05, 0, w * .75, h * .045, 0, 0, 7); g.fill();
  const l = g.createLinearGradient(-w / 2, 0, w / 2, 0); l.addColorStop(0, '#dff6f5'); l.addColorStop(.35, '#ffffff'); l.addColorStop(1, '#a9dfe0');
  g.fillStyle = l; g.beginPath(); g.roundRect(-w / 2, -h * .76, w, h * .76, w * .2); g.fill();
  g.fillStyle = P.sea; g.beginPath(); g.roundRect(-w * .24, -h, w * .48, h * .25, w * .07); g.fill();
  g.fillStyle = P.aqua; g.fillRect(-w / 2, -h * .3, w, h * .09);
  g.fillStyle = P.sea; g.textAlign = 'center'; g.font = `900 ${w * .24}px ${FONT}`; g.fillText('OCEAN', 0, -h * .5); g.fillText('CARE', 0, -h * .41); g.restore();
}
export function poster(w, h, v = 0) { // 縦・横どちらにも使える告知デザイン
  return tex(w, h, g => {
    const wide = w > h * 1.25, bg = [['#5fd8dc', '#c9f4f1'], ['#ffd34f', '#ffe9a6'], ['#ff7a67', '#ffc2b2'], ['#0b5563', '#13808b']][v % 4];
    const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, bg[0]); l.addColorStop(1, bg[1]); g.fillStyle = l; g.fillRect(0, 0, w, h);
    const sr = Math.min(w, h) * .3; g.fillStyle = v % 4 === 1 ? P.coral : P.sun; g.beginPath(); g.arc(w * .77, h * (wide ? .42 : .34), sr, 0, 7); g.fill();
    waves(g, w, h * .62, h * .4, ['#ffffff', '#2fc4c9', '#118a97', '#0b5563'], v);
    const ink = v % 4 === 3 ? '#fff' : P.ink; g.fillStyle = ink;
    if (w > h * 4) { // 横断幕
      waves(g, w, h * .7, h * .3, ['#2fc4c9', '#118a97', '#0b5563'], v); g.fillStyle = ink; fit(g, '海に入る前に、髪のケア。', h * .35, h * .62, w * .53, h * .5); g.fillStyle = '#fff'; fit(g, 'OCEAN CARE BEACH VILLAGE', h * .37, h * .92, w * .5, h * .19);
      g.fillStyle = P.coral; g.fillRect(w * .57, 0, w * .29, h); g.fillStyle = '#fff'; fit(g, '4.16 – 17', w * .715, h * .57, w * .26, h * .52, 900, 'center'); fit(g, '宮古島 レーベの村', w * .715, h * .86, w * .26, h * .22, 700, 'center'); bottle2d(g, w * .93, h * .95, h * .9);
    } else if (wide) {
      waves(g, w, h * .6, h * .4, ['#118a97', '#0e6f7c', '#0b5563'], v); g.fillStyle = ink;
      bottle2d(g, w * .79, h * .93, h * .8);
      fit(g, '海に入る前に、髪のケア。', w * .04, h * .33, w * .58, h * .24);
      fit(g, 'OCEAN CARE BEACH VILLAGE', w * .04, h * .51, w * .56, h * .13);
      g.fillStyle = '#fff'; fit(g, '2027.4.16 fri – 17 sat', w * .04, h * .8, w * .56, h * .17); fit(g, '宮古島 レーベの村', w * .04, h * .94, w * .5, h * .1, 700);
    } else {
      bottle2d(g, w * .75, h * .8, h * .4);
      fit(g, '海に入る', w * .07, h * .15, w * .8, h * .115); fit(g, '前に、', w * .07, h * .265, w * .6, h * .115); fit(g, '髪のケア。', w * .07, h * .38, w * .6, h * .1);
      fit(g, 'OCEAN CARE', w * .07, h * .47, w * .45, h * .05); fit(g, 'BEACH VILLAGE', w * .07, h * .52, w * .45, h * .05);
      g.fillStyle = '#fff'; fit(g, '2027.4.16–17', w * .07, h * .87, w * .86, h * .085); fit(g, '宮古島 レーベの村', w * .07, h * .945, w * .86, h * .05, 700);
    }
  });
}
export function label(s, w, h, bg = P.white, fg = P.sea, sub = '') {
  return tex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg;
    if (sub) { fit(g, s, w / 2, h * .58, w * .9, h * .48, 900, 'center'); fit(g, sub, w / 2, h * .86, w * .9, h * .2, 700, 'center'); }
    else fit(g, s, w / 2, h * .7, w * .9, h * .62, 900, 'center'); });
}
export const textOnly = (s, w, h, fg) => tex(w, h, g => { g.fillStyle = fg; fit(g, s, w / 2, h * .8, w * .98, h * .95, 900, 'center'); });
export const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

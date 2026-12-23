// 描画: 空・海・光・フィルム表現
import * as THREE from 'three';
import { U, NOISE, SKY, setNight } from './lib.js';

export const TIMES = {
  day: { label: '昼 13:00', az: 200, el: 58, sun: [1, .95, .86], si: 4.4, top: [.04, .17, .52], hor: [.42, .66, .86], gnd: [.62, .56, .43], amb: .4, night: 0, exp: .9, fog: [.55, .75, .9], fd: .0013 },
  dusk: { label: '夕日 18:30', az: 283, el: 7.5, sun: [1, .5, .22], si: 3.6, top: [.09, .15, .38], hor: [1.05, .46, .2], gnd: [.3, .2, .16], amb: .62, night: .32, exp: 1.02, fog: [.86, .5, .33], fd: .003 },
  night: { label: '夜 20:30', az: 215, el: 40, sun: [.5, .64, 1], si: .32, top: [.004, .009, .028], hor: [.022, .04, .085], gnd: [.01, .012, .016], amb: .95, night: 1, exp: 1.25, fog: [.018, .03, .06], fd: .0036 },
};
const V3 = a => new THREE.Vector3(...a);
const sky = U.sky;
// 海底の形（砂浜の高さ）。JSとGLSLで同じ式を使う
export const shore = x => Math.sin(x * .045) * 1.6 + Math.sin(x * .11 + 1) * .7;
export function sandH(x, y) { const t = Math.min(1, Math.max(0, (-(y + 28) + shore(x)) / 34)); return -3.4 * t * t * (3 - 2 * t) + .02; }

export function createEngine(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .12, 900);
  scene.fog = new THREE.FogExp2(0xffffff, .002);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: sky,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;${SKY}void main(){gl_FragColor=vec4(skyCol(normalize(d),1.),1.);}` })); dome.frustumCulled = false; dome.renderOrder = -1; scene.add(dome);

  // 海と川
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...sky, fogC: { value: new THREE.Color() }, fd: { value: .002 }, amb: { value: 1 } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform vec3 fogC;uniform float fd,amb;${SKY}
    float shore(float x){return sin(x*.045)*1.6+sin(x*.11+1.)*.7;}
    float sandH(vec2 p){float t=clamp((p.y-28.+shore(p.x))/34.,0.,1.);return -3.4*t*t*(3.-2.*t)+.02;}
    float wave(vec2 p){return vn(p*.32+uT*vec2(.32,.2))*.55+vn(p*.9-uT*vec2(.4,.5))*.25+vn(p*2.7+uT*vec2(.9,-.6))*.1+vn(p*7.+uT*1.3)*.035;}
    void main(){vec3 v=cameraPosition-w;float D=length(v);v/=D;vec2 p=w.xz;bool town=p.x>111.&&p.x<234.&&p.y<42.;float fade=1./(1.+D*.022);
     float e=.12+D*.004;float a=wave(p),b=wave(p+vec2(e,0.)),c=wave(p+vec2(0.,e));
     vec3 n=normalize(vec3(-(b-a)/e*(town?.22:.42)*fade,1.,-(c-a)/e*(town?.22:.42)*fade));
     float dep=town?3.2:w.y-sandH(p);float F=.02+.98*pow(1.-max(dot(n,v),0.),5.);
     vec3 r=reflect(-v,n);r.y=abs(r.y)+.02;vec3 rc=skyCol(normalize(r),.7);
     float cau=pow(1.-abs(vn(p*1.6+uT*.5)-vn(p*1.7-uT*.45)),14.);
     vec3 day=mix(vec3(.72,.86,.72),mix(vec3(.05,.55,.58),vec3(.01,.12,.3),smoothstep(2.,60.,max(dep*6.,(p.y-60.)*.22))),smoothstep(.05,1.5,dep));
     day+=cau*.18*smoothstep(3.,.4,dep);if(town)day=vec3(.035,.13,.14);
     vec3 body=day*(amb*(.35+max(sun.y,0.)*.75))*mix(vec3(1.),vec3(.12,.2,.34),uN);
     if(town){ // 川面に映るネオン
      float k=vn(vec2(p.x*.5+n.x*9.,0.))*smoothstep(26.,39.,p.y)+vn(vec2(p.x*.42+n.x*8.+9.,3.))*smoothstep(39.,26.,p.y)*.7;
      vec3 ne=mix(vec3(.02,.62,.72),vec3(1.,.3,.1),smoothstep(.35,.65,vn(vec2(p.x*.16+n.x*2.,8.))));body+=ne*k*k*uN*2.6*(.3+.7*vn(p*vec2(.4,3.)+uT));}
     vec3 col=mix(body,rc,clamp(F,0.,1.));
     float g=max(dot(r,sun),0.);col+=sc*(pow(g,420.)*9.+pow(g,60.)*.28)*(1.-uN*.65);
     if(!town){float sw=sin(dep*7.-uT*1.1+vn(p*.25)*5.);float fo=smoothstep(.55,.0,dep)*smoothstep(.25,.95,sw*.5+.5+vn(p*3.+uT*.3)*.4)+smoothstep(.13,.0,dep)*.9;
      fo*=smoothstep(.28,.62,vn(p*4.5+uT*.25)+.18);float br=smoothstep(.93,.99,sin(p.y*.16-uT*.35+vn(p*.05)*6.))*smoothstep(2.6,1.2,dep)*smoothstep(.45,.7,vn(p*1.6));
      col=mix(col,(vec3(.85)+sc*.12)*(amb*1.05)*mix(1.,.15,uN),clamp(fo+br*.7,0.,1.)*.85);}
     float f=1.-exp(-fd*fd*D*D);col=mix(col,fogC,f);float al=town?1.:smoothstep(-.02,.45,dep)*.55+.45;gl_FragColor=vec4(col,al);}`,
    transparent: true })); water.position.y = -.62; scene.add(water);

  // 夜の灯り（昼は消してシェーダーを軽くする）
  const lamps = []; const addLamp = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.7); l.position.set(x, y, z); l.userData.i = i; l.visible = false; scene.add(l); lamps.push(l); };

  const opt = { depthBuffer: true, samples: 4, type: THREE.HalfFloatType };
  let RT = new THREE.WebGLRenderTarget(4, 4, opt); RT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const B1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), B2 = B1.clone();
  const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; qs.add(quad);
  const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
  const bright = mk({ t: { value: null } }, 'varying vec2 u;uniform sampler2D t;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.05,2.4,l),1.);}');
  const blur = mk({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=vec4(0.);float W=0.;for(int i=-14;i<=14;i++){float f=float(i);float w=exp(-f*f/72.);s+=texture2D(t,u+d*f)*w;W+=w;}gl_FragColor=s/W;}');
  const F = { t: { value: null }, z: { value: null }, b: { value: null }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(cam.near, cam.far) }, T: U.time,
    expo: { value: 1 }, focus: { value: 12 }, ap: { value: 0 }, grain: { value: .02 }, hal: { value: 0 }, sat: { value: 1.04 }, con: { value: 1 }, tint: { value: V3([1, 1, 1]) }, lift: { value: V3([0, 0, 0]) }, vig: { value: .2 }, chroma: { value: 0 }, soft: { value: 0 }, scan: { value: 0 }, weave: { value: 0 }, dust: { value: 0 }, streak: { value: 0 }, bars: { value: 0 }, bloom: { value: .5 } };
  const fin = mk(F, `varying vec2 u;uniform sampler2D t,z,b;uniform vec2 res,nf;uniform vec3 tint,lift;uniform float T,expo,focus,ap,grain,hal,sat,con,vig,chroma,soft,scan,weave,dust,streak,bars,bloom;${NOISE}
   float lin(vec2 p){float d=texture2D(z,p).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}
   float coc(float d){return clamp(abs(d-focus)/d*ap-.05,0.,1.);}
   vec3 S(vec2 p){if(soft>0.){vec2 k=res/soft;p=mix(p,(floor(p*k)+.5)/k,.55);}
    vec2 c=(p-.5)*chroma;if(chroma>0.)return vec3(texture2D(t,p+c).r,texture2D(t,p).g,texture2D(t,p-c).b);return texture2D(t,p).rgb;}
   vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec2 p=u;p+=weave*vec2(sin(T*11.)+sin(T*7.3),cos(T*9.1)*1.4)*.0007;
    vec3 c=S(p);
    if(ap>.01){float d=lin(p),r=coc(d);float R=res.y*.017;vec3 s=c;float W=1.;vec2 sd=mod(floor(p*res),vec2(613.,617.));float an=fract(sin(dot(sd,vec2(12.9898,78.233)))*43758.5453)*6.28;
     for(int i=1;i<30;i++){float f=float(i);float q=sqrt(f/30.);float th=f*2.39996+an;vec2 o=vec2(cos(th),sin(th))*q*R*max(r,.35)/res;float dd=lin(p+o);float cc=coc(dd);float w=smoothstep(0.,.2,(dd<d?cc:min(cc,r))*1.0-q*max(r,.35)*.6+.12*r);vec3 k=min(S(p+o),vec3(9.));w*=1.+dot(k,vec3(.12));s+=k*w;W+=w;}c=s/W;}
    vec3 bl=texture2D(b,p).rgb;c+=bl*bloom;c+=bl*vec3(1.,.28,.1)*hal*1.5;
    if(streak>0.){vec3 st=vec3(0.);for(int i=-8;i<=8;i++){float f=float(i);st+=texture2D(b,p+vec2(f*.028,0.)).rgb*exp(-f*f/26.);}c+=st*vec3(.25,.55,1.)*.12*streak;}
    c=aces(c*expo*.8);c=pow(c,vec3(1./2.2));
    float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c=c*tint+lift*(1.-c);
    float gz=mix(1.,.55,clamp(grain*4.,0.,1.));float n=h21(floor(p*res*gz)+fract(T*7.)*91.)-.5;c+=n*grain*(1.2-l*.7);
    if(scan>0.){c*=1.-scan*.13*step(.5,fract(p.y*res.y/4.));c+=scan*.02*(h21(vec2(floor(p.y*240.),floor(T*20.)))-.5);}
    if(dust>0.){vec2 g=floor(p*vec2(9.,6.)+floor(T*12.)*3.7);vec2 f=fract(p*vec2(9.,6.)+floor(T*12.)*3.7)-.5;float r=h21(g);if(r>.985)c+=dust*.4*smoothstep(.05,.0,length(f+vec2(sin(f.y*22.)*.03,0.)));
     float ln=step(.72,h21(vec2(floor(T*3.),1.)))*smoothstep(.0008,0.,abs(p.x-h21(vec2(floor(T*3.),2.))));c+=ln*dust*.22;}
    vec2 q=u-.5;c*=1.-vig*dot(q,q)*2.4;if(bars>0.){float A=res.x/res.y;float k=A/bars;if(k<1.&&abs(q.y)>.5*k)c=vec3(0.);if(k>1.&&abs(q.x)>.5/k)c=vec3(0.);}
    gl_FragColor=vec4(clamp(c,0.,1.),1.);}`);

  const pm = new THREE.PMREMGenerator(R), envS = new THREE.Scene(), envD = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), dome.material); envS.add(envD); let envRT;
  let cur = 'day';
  function setTime(k) {
    const t = TIMES[k]; cur = k; const L = 292 - t.az, a = L * Math.PI / 180, e = t.el * Math.PI / 180; // +x は方位112°、海は方位202°
    U.sun.value.set(-Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).normalize();
    sky.top.value.set(...t.top); sky.hor.value.set(...t.hor); sky.gnd.value.set(...t.gnd); sky.sc.value.set(...t.sun).multiplyScalar(k === 'night' ? .32 : 1);
    sun.color.setRGB(...t.sun); sun.intensity = t.si; hemi.color.setRGB(...t.hor).lerp(new THREE.Color(...t.top), .35); hemi.groundColor.setRGB(...t.gnd); hemi.intensity = t.amb * 1.1;
    scene.fog.color.setRGB(...t.fog); scene.fog.density = t.fd; water.material.uniforms.fogC.value.setRGB(...t.fog); water.material.uniforms.fd.value = t.fd; water.material.uniforms.amb.value = k === 'dusk' ? 1.15 : 1;
    F.expo.value = t.exp; F.bloom.value = k === 'day' ? .22 : k === 'dusk' ? .4 : .5; setNight(t.night);
    lamps.forEach(l => { l.visible = t.night > .2; l.intensity = l.userData.i * t.night; });
    if (envRT) envRT.dispose(); envRT = pm.fromScene(envS, 0, .1, 100); scene.environment = envRT.texture; scene.environmentIntensity = 1;
  }
  let W = 1, H = 1, dpr = 1;
  function size(w, h, q = 1) {
    dpr = Math.min(devicePixelRatio || 1, 2) * q; W = Math.max(2, Math.round(w * dpr)); H = Math.max(2, Math.round(h * dpr)); R.setPixelRatio(1); R.setSize(W, H, false);
    RT.setSize(W, H); B1.setSize(W >> 2, H >> 2); B2.setSize(W >> 2, H >> 2); cam.aspect = w / h; cam.updateProjectionMatrix(); F.res.value.set(W, H);
  }
  const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, qc); };
  const fwd = new THREE.Vector3();
  function render(range = 44) {
    R.info.reset(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const c = sun.target.position, st = range / 2048 * 2, k = range * .55; c.set(cam.position.x + fwd.x * k, 0, cam.position.z + fwd.z * k); c.x = Math.round(c.x / st / 8) * st * 8; c.z = Math.round(c.z / st / 8) * st * 8;
    sun.position.copy(c).addScaledVector(U.sun.value, 160); const s = sun.shadow.camera; if (s.right !== range) { s.left = s.bottom = -range; s.right = s.top = range; s.near = 20; s.far = 330; s.updateProjectionMatrix(); }
    dome.position.copy(cam.position); R.setRenderTarget(RT); R.render(scene, cam);
    bright.uniforms.t.value = RT.texture; pass(bright, B1); blur.uniforms.t.value = B1.texture; blur.uniforms.d.value.set(4 / W, 0); pass(blur, B2); blur.uniforms.t.value = B2.texture; blur.uniforms.d.value.set(0, 4 / H); pass(blur, B1);
    F.t.value = RT.texture; F.z.value = RT.depthTexture; F.b.value = B1.texture; F.nf.value.set(cam.near, cam.far); pass(fin, null);
  }
  return { R, scene, cam, film: F, setTime, size, render, addLamp, get time() { return cur; } };
}

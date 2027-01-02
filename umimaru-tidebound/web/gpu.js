"use strict";
// Same scene, projection and wave equation as the software path.
const glCommon=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 cameraPos; // xyz and simulation time
uniform vec4 axis;      // forward xz and screen dimensions
uniform vec4 lens;      // focal length, horizon, swell, dusk
uniform vec4 craft;     // xyz and speed
uniform vec4 basis;     // heading, pitch and roll
uniform highp sampler2D terrain;
uniform highp sampler2D skyMap;
uniform highp sampler2D waves;
uniform highp sampler2D mirrorMap;
vec4 projectPoint(vec3 p){
 vec3 d=p-cameraPos.xyz;
 float k=dot(d.xz,axis.xy);
 return vec4(dot(d.xz,vec2(axis.y,-axis.x))*2.*lens.x/axis.z,
   (1.-2.*lens.y/axis.w)*k+d.y*2.*lens.x/axis.w,k*1.000176-.36,k);
}
vec2 ground(vec2 p){
 vec2 uv=(p+vec2(760.,375.))/1536.;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec2(0.);
 return textureLod(terrain,uv,0.).rg;
}
float wave(vec2 p){
 float x=p.x,z=p.y,t=cameraPos.w;
 float base=.095*sin(x*.26+z*.63+t*1.88)+.16*sin(x*.31-z*.32-t*1.47)+.11*sin(x*.61+z*.2+t*1.91);
 float q=cos((z+.25*x+t*7.76)*.0628+.34*sin(.046*x+t*.38));
 float swell=max(0.,q*2.-1.);
 return lens.z*(1.-.88*ground(p).r)*(base+(.49*q+swell*swell*(1.38+.66*sin(.072*x+t*.51)))*clamp(.58+z*.014,0.,1.));
}
vec3 dusk(vec3 c,float y){
 float r=.19+.24*(1.-abs(y-.43)*2.);
 return mix(c,vec3(c.r*(1.02+r)+r*.075,c.g*(.68+.25*c.r),c.b*(.91-.32*c.r)+.024),lens.w);
}
`;
const skyVS=`
layout(location=0)in vec2 p;
void main(){gl_Position=vec4(p,1.,1.);}
`;
const skyFS=`
out vec4 color;
void main(){
 float k=(gl_FragCoord.x-axis.z*.5)/lens.x;
 float v=(gl_FragCoord.y-axis.w+lens.y)/lens.x/sqrt(1.+k*k);
 vec3 col=texture(skyMap,vec2((atan(axis.x,axis.y)+atan(k))/6.2831853,1.-max(v,0.)/1.57)).rgb;
 color=vec4(dusk(col,1.-gl_FragCoord.y/axis.w),1.);
}
`;
const solidVS=`
layout(location=0)in vec3 pos;
layout(location=1)in vec4 ink;
uniform int mode;
out vec4 paint;
void main(){
 vec3 p=pos;
 paint=vec4(ink.rgb,1.);
 if(mode==1){
  float r=sin(basis.w),h=cos(basis.w),s=sin(basis.z),c=cos(basis.z);
  vec2 u=mat2(h,r,-r,h)*p.xy;
  vec2 v=mat2(c,-s,s,c)*vec2(u.y,p.z);
  p=craft.xyz+vec3(u.x*basis.y+v.y*basis.x,v.x,v.y*basis.y-u.x*basis.x);
 }else if(mode==0){
  float dist=length((p-cameraPos.xyz).xz);
  paint.rgb=mix(vec3(.78,.91,.96),paint.rgb,exp(-max(0.,dist-20.)*.00124));
 }else{paint.a=ink.a;}
 gl_Position=projectPoint(p);
 gl_PointSize=mode==2?clamp(lens.x*ink.r*.44/gl_Position.w,1.,44.):1.;
 if(mode==2)paint.rgb=vec3(1.);
}
`;
const solidFS=`
in vec4 paint;
out vec4 color;
uniform int mode;
void main(){
 if(mode==2&&length(gl_PointCoord-vec2(.5))>.5)discard;
 color=vec4(dusk(paint.rgb,1.-gl_FragCoord.y/axis.w),paint.a);
}
`;
const seaVS=`
layout(location=0)in vec2 p;
out vec3 worldPos;
out vec2 slope;
void main(){
 float k=p.x*axis.z*.5/lens.x;
 vec2 ray=axis.xy+k*vec2(axis.y,-axis.x);
 vec2 x=cameraPos.xz+p.y*ray;
 float h=wave(x);
 slope=(vec2(wave(x+vec2(.34,0.)),wave(x+vec2(0.,.34)))-h)*2.94;
 worldPos=vec3(x.x,h,x.y);
 gl_Position=projectPoint(worldPos);
}
`;
const seaFS=`
in vec3 worldPos;
in vec2 slope;
out vec4 color;
float noiseAt(vec2 p){return (texture(waves,p/512.).r-.5)*2.8;}
float sat(float a){return clamp(a,0.,1.);}
void main(){
 vec2 x=worldPos.xz;
 float H=worldPos.y;
 vec2 uv=gl_FragCoord.xy/axis.zw;
 vec2 ray=x-cameraPos.xz;
 float d=max(.01,dot(ray,axis.xy)),t=cameraPos.w;
 vec2 tile=ground(x);
 float sh=tile.r;
 float br=.56+dot(slope,vec2(.72,.89))+.23*noiseAt(x*10.+vec2(0.,t*8.));
 float sun=pow(sat(dot(normalize(ray),vec2(.61,.79))),8.);
 float shine=sat(sun*(.48+dot(slope,vec2(.79,1.65)))-.26);
 float lit=1.-tile.g*.51;
 vec2 toBoat=x-craft.xz;
 float rot=dot(toBoat,vec2(basis.y,-basis.x)),back=-dot(toBoat,basis.xy);
 lit*=1.-.64*sat((1.95-abs(rot+.27))*1.8)*sat(4.16-abs(back-.47));
 float white=sat((H-1.08)*.81)+sat((sh-.86)*8.)*(.53+noiseAt(x*vec2(16.,19.)+vec2(0.,t*22.)))*.82;
 if(back>0.&&back<33.){
  float b=abs(rot),stripe=abs(b-1.13-back*.29);
  white+=sat(abs(craft.w)*.071)*sat((33.-back)/24.)*(sat((1.13+back*.05-stripe)*1.4)+.75*sat(1.-b/(1.+back*.21))*sat((32.-back)*.12));
 }
 vec3 base=vec3((12.*br+14.*sh+8.*shine)*lit,(91.+br*43.+64.*sh+22.*shine)*lit,(130.+br*37.+26.*sh+21.*shine)*(.36+lit*.64));
 base=mix(vec3(124.,199.,216.),base,exp(-.0029*d))/255.;
 float q=noiseAt(x*vec2(62.,131.)+t*vec2(38.,126.)),r=noiseAt(x*vec2(183.,277.)+t*vec2(-38.,110.));
 float bend=(q*.043+(slope.x+slope.y)*.093+r*.012)*lens.x;
 float horizon=1.-lens.y/axis.w;
 vec2 look=vec2(uv.x+.42*bend/axis.z,horizon+max(0.,abs(uv.y-horizon)*.81-bend/axis.w));
 vec3 reflected=texture(mirrorMap,look).rgb;
 float sp=shine+q*.54+r*.28;
 float high=sp>.74?min(228.,(sp-.74)*630.):max(0.,sp*20.);
 float spark=(q*17.+r*7.+high)/255.;
 float strength=.13+.43*sat(1.-cameraPos.y*2./d)+.13*q;
 vec3 ocean=mix(base,reflected,strength)+spark;
 ocean=mix(ocean,vec3(.969,1.,1.),sat(1.46*sat(white*sat(1.-d/220.))+q*.57+r*.38-.39));
 color=vec4(dusk(ocean,1.-uv.y),1.);
}
`;
function hardware(){
 const surface=document.createElement('canvas');
 const g=surface.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false});
 if(!g)return null;
 function program(v,f){
  let p=g.createProgram();
  for(let [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
   let s=g.createShader(type);g.shaderSource(s,glCommon+src);g.compileShader(s);
   if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));g.attachShader(p,s);g.deleteShader(s)
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
  let u={};for(let k of ['axis','lens','craft','cameraPos','basis','mode','mirrorMap','terrain','skyMap','waves'])u[k]=g.getUniformLocation(p,k);
  g.useProgram(p);['mirrorMap','terrain','skyMap','waves'].forEach((k,i)=>g.uniform1i(u[k],i));return {p,u}
 }
 const bg=program(skyVS,skyFS),obj=program(solidVS,solidFS),ocean=program(seaVS,seaFS);
 function texture(i,fmt,kind,width,height,buffer,repeat=false){
  let T=g.createTexture();g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,T);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,i===2||repeat?g.REPEAT:g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,repeat?g.REPEAT:g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D,0,fmt,width,height,0,kind,g.UNSIGNED_BYTE,buffer);return T
 }
 const map=new Uint8Array(N*N*2);
 for(let i=0;i<N*N;i++){map[i*2]=shore[i]*255;map[i*2+1]=shadow[i]>.9?255:0}
 texture(1,g.RG8,g.RG,N,N,map);
 if(g.getParameter(g.MAX_TEXTURE_SIZE)<sw)return null;
 texture(2,g.RGBA8,g.RGBA,sw,sh,new Uint8Array(sky.buffer));
 texture(3,g.R8,g.RED,512,512,Uint8Array.from(ripples,x=>clip(0,255,128+x*91)),true);
 const refl=texture(0,g.RGBA8,g.RGBA,1,1,null);
 function vao(data,solid=false,indices=null){
  let id=g.createVertexArray();g.bindVertexArray(id);let buf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,buf);
  g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0,solid?3:2,g.FLOAT,false,solid?16:8,0);
  if(solid){g.enableVertexAttribArray(1);g.vertexAttribPointer(1,4,g.UNSIGNED_BYTE,true,16,12)}
  if(indices){g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ELEMENT_ARRAY_BUFFER,indices,g.STATIC_DRAW)}
  return {id,buf}
 }
 const skyTri=vao(new Float32Array([-1,-1,3,-1,-1,3]));
 const cols=220,rows=224,grid=[],indices=[];
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  let p=y*(cols+1)+x;
  grid.push((x/cols*2-1)*1.012,.27*Math.pow(5600,y/rows));
  if(x<cols&&y<rows)indices.push(p,p+1,p+cols+2,p,p+cols+2,p+cols+1)
 }
 const oceanMesh=vao(new Float32Array(grid),false,new Uint16Array(indices));
 let all=world.concat(hull,pilot),b=new Float32Array(all.reduce((t,m)=>t+m.colors.length*12,0)),cc=new Int32Array(b.buffer),o=0;
 for(let m of all){
  m.start=o/4;m.length=m.colors.length*3;
  for(let i=0;i<m.v.length;i+=3){b[o++]=m.v[i];b[o++]=m.v[i+1];b[o++]=m.v[i+2];cc[o++]=m.colors[i/9|0]}
 }
 const meshes=vao(b,true),drops=new Float32Array(8192),colorDrops=new Int32Array(drops.buffer),points=vao(drops,true);
 function use({p,u}){
  g.useProgram(p);g.uniform4f(u.cameraPos,eye.x,eye.y,eye.z,time);g.uniform4f(u.axis,eye.s,eye.c,w,h);
  g.uniform4f(u.lens,f,cy,rough,evening?1:0);g.uniform4f(u.craft,ship.x,ship.y,ship.z,ship.speed);g.uniform4f(u.basis,sin(ship.a),cos(ship.a),ship.pitch,ship.roll)
 }
 return function(){
  if(g.isContextLost())throw Error('GPU unavailable');
  if(surface.width!==w||surface.height!==h){
   surface.width=w;surface.height=h;g.viewport(0,0,w,h);
   g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,refl);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
  }
  g.disable(g.DEPTH_TEST);g.clear(g.DEPTH_BUFFER_BIT|g.COLOR_BUFFER_BIT);
  use(bg);g.bindVertexArray(skyTri.id);g.drawArrays(g.TRIANGLES,0,3);
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LESS);use(obj);g.bindVertexArray(meshes.id);g.uniform1i(obj.u.mode,0);
  let a=0,end=0;
  for(let m of world){
   let dx=m.x-eye.x,dz=m.z-eye.z;
   if(dx*dx+dz*dz>m.far*m.far||dx*eye.s+dz*eye.c< -m.r)continue;
   if(m.start!==end){if(end>a)g.drawArrays(g.TRIANGLES,a,end-a);a=m.start}
   end=m.start+m.length
  }
  if(end>a)g.drawArrays(g.TRIANGLES,a,end-a);
  g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);
  use(ocean);g.bindVertexArray(oceanMesh.id);g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0);
  use(obj);g.bindVertexArray(meshes.id);g.uniform1i(obj.u.mode,1);g.drawArrays(g.TRIANGLES,hull.start,hull.length+(cam?0:pilot.length));
  let m=0;
  for(let p of spray){
   drops[m++]=p.x;drops[m++]=p.y;drops[m++]=p.z;
   colorDrops[m++]=(p.r*1159|0)|((.64-p.t*.6)*255<<24)
  }
  if(m){
   g.bindVertexArray(points.id);g.bindBuffer(g.ARRAY_BUFFER,points.buf);g.bufferSubData(g.ARRAY_BUFFER,0,drops,0,m);
   g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.uniform1i(obj.u.mode,2);g.drawArrays(g.POINTS,0,m/4);g.disable(g.BLEND)
  }
  if(g.getError()!==g.NO_ERROR)throw Error('GPU frame failed');
  ctx.drawImage(surface,0,0)
 }
}

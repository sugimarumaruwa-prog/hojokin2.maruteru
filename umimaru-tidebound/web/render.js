"use strict";
const $=id=>document.getElementById(id);
const {PI,abs,sin,cos,sqrt,floor,ceil,max,min,atan2,hypot,exp}=Math,TAU=PI*2;
const sat=x=>max(0,min(1,x)), lerp=(x,y,t)=>x+(y-x)*t,clip=(x,y,t)=>max(x,min(y,t)),turn=a=>atan2(sin(a),cos(a));
let seed=8775;
function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return lerp(a,b,seed/4294967296)}
function rgb(r,g,b){return 0xff000000|min(255,max(0,r))|min(255,max(0,g))<<8|min(255,max(0,b))<<16}
function mix(a,b,t){return rgb(lerp(a&255,b&255,t),lerp((a>>8)&255,(b>>8)&255,t),lerp((a>>16)&255,(b>>16)&255,t))}
function tint(c,r,g=r,b=r){return rgb((c&255)*r,((c>>8)&255)*g,((c>>16)&255)*b)}
function hex(s){return rgb(s>>16,(s>>8)&255,s&255)}
const canvas=$('view'),ctx=canvas.getContext('2d'),haze=hex(0xc7e8f5);
let gpu=null,w,h,mid,f,cy,frame,pix,Z,ref,sky,sw,sh,quality=1,low=false;
const eye={x:0,y:4,z:-10,a:0,c:1,s:0}, pi2=PI/2;
function resize(){
 let a=innerWidth/innerHeight;
 let scale=min(devicePixelRatio,2,sqrt((gpu?(a<1?1250000:1900000):a<1?930000:1510000)/(innerWidth*innerHeight)))*quality;
 let tw=max(220,Math.round(innerWidth*scale)),th=max(165,Math.round(innerHeight*scale));
 if(w===tw&&h===th)return;
 w=canvas.width=tw;h=canvas.height=th;mid=w*.5;
 if(gpu)return;
 frame=ctx.createImageData(w,h);pix=new Int32Array(frame.data.buffer);Z=new Float32Array(w*h);ref=new Int32Array(w*h);
}
async function skyLoad(){
 const i=new Image();i.src='sky.jpg';await i.decode();let c=document.createElement('canvas');
 c.width=sw=i.width;c.height=sh=i.height;let a=c.getContext('2d');a.drawImage(i,0,0);
 sky=new Int32Array(a.getImageData(0,0,sw,sh).data.buffer);
}
function atmosphere(){
 const off=eye.a/TAU;
 for(let x=0;x<w;x++){
  let u=(x-mid)/f,X=(((Math.atan(u)/TAU+off)%1+1)%1*sw)|0,step=sh/1.57/f/sqrt(1+u*u);
  for(let y=0,n=x,v=sh-1-(cy)*step;y<=cy;y++,n+=w,v+=step)pix[n]=sky[(v<0?0:v|0)*sw+X];
 }
 pix.fill(haze,(floor(cy)+1)*w);
 Z.fill(0);
}
function proj(x,y,z){
 let dx=x-eye.x,dz=z-eye.z,d=dz*eye.c+dx*eye.s;
 return [mid+(dx*eye.c-dz*eye.s)*f/d,cy-(y-eye.y)*f/d,d];
}
// Linear inverse depth and a near-plane clip keep the boat and the piers solid.
function tri(x,y,a,X,Y,b,U,V,c,col){
 let t;
 if(y>Y){t=y;y=Y;Y=t;t=x;x=X;X=t;t=a;a=b;b=t}
 if(Y>V){t=Y;Y=V;V=t;t=X;X=U;U=t;t=b;b=c;c=t}
 if(y>Y){t=y;y=Y;Y=t;t=x;x=X;X=t;t=a;a=b;b=t}
 let iy=max(0,ceil(y)),end=min(h,ceil(V));if(iy>=end)return;
 let ix=(U-x)/(V-y),iz=(c-a)/(V-y),den=X-x-ix*(Y-y);
 if(abs(den)<.00001)return;
 let dz=(b-a-iz*(Y-y))/den;
 let xa=x+ix*(iy-y),za=a+iz*(iy-y);
 for(let k=0;k<2;k++){
  let stop=k?end:min(end,ceil(Y));if(iy>=stop)continue;
  let dx=k?(U-X)/(V-Y):(X-x)/(Y-y),xb=X+dx*(iy-Y);
  for(;iy<stop;iy++,xa+=ix,xb+=dx,za+=iz){
   let lo=max(0,ceil(min(xa,xb))),hi=min(w,ceil(max(xa,xb))),d=za+(lo-xa)*dz;
   for(let n=iy*w+lo,fin=iy*w+hi;n<fin;n++,d+=dz)if(d>Z[n]){Z[n]=d;pix[n]=col}
  }
 }
}
const near=.18;
function cut(v,i,col){
 let out=[];
 for(let j=0;j<3;j++){
  let p=i+j*3,q=i+(j+1)%3*3,d=v[p+2],e=v[q+2];
  if(d>=near)out.push([v[p],v[p+1],d]);
  if((e>=near)!=(d>=near)){let t=(near-d)/(e-d);out.push([lerp(v[p],v[q],t),lerp(v[p+1],v[q+1],t),near])}
 }
 for(let j=1;j<out.length-1;j++){
  let a=out[0],b=out[j],c=out[j+1];
  tri(mid+a[0]*f/a[2],cy-a[1]*f/a[2],1/a[2],mid+b[0]*f/b[2],cy-b[1]*f/b[2],1/b[2],mid+c[0]*f/c[2],cy-c[1]*f/c[2],1/c[2],col)
 }
}
const world=[];
let mesh,cache=new Float32Array(65536);
function start(x=0,z=0,r=10,far=1350){mesh={x,z,r,far,v:[],colors:[]}}
function finish(add=true){
 mesh.v=new Float32Array(mesh.v);mesh.colors=new Int32Array(mesh.colors);
 if(add)world.push(mesh);
 return mesh
}
function face(a,b,c,color){mesh.v.push(...a,...b,...c);mesh.colors.push(color)}
function quad(a,b,c,d,color){face(a,b,c,color);face(c,d,a,color)}
function render(m,boat=null){
 let dx=m.x-eye.x,dz=m.z-eye.z,along=dx*eye.s+dz*eye.c,across=dx*eye.c-dz*eye.s,dist=sqrt(dx*dx+dz*dz);
 if(!boat&&(dist>m.far||along<-m.r||abs(across)>along*mid/f+m.r*(1+mid/f)))return;
 let version=low&&!boat&&m.lod?m.lod[dist/f>1.12?2:dist/f>.55?1:dist/f>.245?0:3]:null;
 let v=version?version.v:m.v,colors=version?version.colors:m.colors,n=v.length;
 if(cache.length<n)cache=new Float32Array(n+2000);
 let fog=boat?0:1-exp(-max(0,dist-20)*.00124);
 const {s,c}=eye,ca=cache;
 const bs=boat?sin(boat.a):0,bc=boat?cos(boat.a):1,bp=boat?sin(boat.pitch):0,bq=boat?cos(boat.pitch):1,br=boat?sin(boat.roll):0,bh=boat?cos(boat.roll):1;
 for(let i=0;i<n;i+=9){
  let offL=true,offR=true,offT=true,offB=true,away=true,cl=false;
  for(let j=i;j<i+9;j+=3){
   let x=v[j],y=v[j+1],z=v[j+2];
   if(boat){
    let u=x*bh-y*br,l=x*br+y*bh,t=z*bq-l*bp;
    x=u*bc+t*bs+boat.x;y=l*bq+z*bp+boat.y;z=t*bc-u*bs+boat.z;
   }
   x-=eye.x;z-=eye.z;y-=eye.y;
   let D=x*s+z*c,X=x*c-z*s;
   ca[j]=X;ca[j+1]=y;ca[j+2]=D;
   if(D<near){cl=true;continue}
   away=false;
   let a=X*f,b=y*f;
   if(a>=-mid*D)offL=false;if(a<=mid*D)offR=false;
   if(b<=cy*D)offT=false;if(b>=(cy-h)*D)offB=false;
  }
  if(away||(!cl&&(offL||offR||offT||offB)))continue;
  let col=colors[i/9];
  if(fog>0)col=mix(col,haze,fog);
  if(cl){cut(ca,i,col);continue}
  let p=1/ca[i+2],q=1/ca[i+5],r=1/ca[i+8];
  tri(mid+ca[i]*f*p,cy-ca[i+1]*f*p,p,mid+ca[i+3]*f*q,cy-ca[i+4]*f*q,q,mid+ca[i+6]*f*r,cy-ca[i+7]*f*r,r,col)
 }
}
// Map in light space for terrain shadows and sea shallows.
const N=1536,shadow=new Float32Array(N*N),shore=new Float32Array(N*N);
function addr(x,z){return (x+760|0)+(z+375|0)*N}
function bake(){
 for(const m of world){
  let v=m.v;
  for(let i=0;i<v.length;i+=9){
   let x=v[i]-v[i+1]*.78,y=v[i+1],z=v[i+2]-y*.47;
   let x1=v[i+3]-v[i+4]*.78,z1=v[i+5]-v[i+4]*.47,x2=v[i+6]-v[i+7]*.78,z2=v[i+8]-v[i+7]*.47;
   let ux=x1-x,uz=z1-z,vx=x2-x,vz=z2-z,det=ux*vz-uz*vx;
   if(abs(det)<.001)continue;
   for(let j=ceil(min(z,z1,z2));j<=max(z,z1,z2);j++)for(let k=ceil(min(x,x1,x2));k<=max(x,x1,x2);k++){
    let a=((k-x)*vz-(j-z)*vx)/det,b=((j-z)*ux-(k-x)*uz)/det;
    if(a>=0&&b>=0&&a+b<=1){let l=addr(k,j);shadow[l]=max(shadow[l],y+a*(v[i+4]-y)+b*(v[i+7]-y))}
   }
  }
 }
 for(const m of world){
  let v=m.v;
  for(let i=0;i<v.length;i+=9){
   let y=(v[i+1]+v[i+4]+v[i+7])/3,x=(v[i]+v[i+3]+v[i+6])/3-y*.78,z=(v[i+2]+v[i+5]+v[i+8])/3-y*.47;
   if(shadow[addr(x+.5,z+.5)]>y+1.6)m.colors[i/9]=tint(m.colors[i/9],.66,.78,.87)
  }
 }
}
function levels(){
 for(let m of world){
  let a=m.v,range=[];
  for(let i=0;i<a.length;i+=9){
   let u=a[i+3]-a[i],v=a[i+4]-a[i+1],t=a[i+5]-a[i+2],x=a[i+6]-a[i],y=a[i+7]-a[i+1],z=a[i+8]-a[i+2];
   range.push((v*z-t*y)**2+(t*x-u*z)**2+(u*y-v*x)**2)
  }
  m.lod=[.28,3.24,46].map(cut=>{
   let keep=range.filter(s=>s>=cut).length;
   if(keep>range.length*.85)return null;
   let v=new Float32Array(keep*9),colors=new Int32Array(keep),k=0;
   for(let i=0;i<range.length;i++)if(range[i]>=cut){for(let j=0;j<9;j++)v[k*9+j]=a[i*9+j];colors[k++]=m.colors[i]}
   return {v,colors}
  })
 }
}

"use strict";
let time=0,rough=1,ship,stars=[],foam=[],spray=[],best=0;
const ripples=new Float32Array(512*512);
function ripplesInit(){
 for(let k=4;k<=256;k*=2){
  let m=512/k,a=Float32Array.from({length:k*k},()=>rand(-1,1)),s=.78*Math.pow(4/k,.48);
  for(let j=0;j<512;j++)for(let i=0;i<512;i++){
   let p=i/m,q=j/m,x=floor(p),y=floor(q)*k,u=(x+1)%k,v=(y+k)%(k*k);
   ripples[j*512+i]+=lerp(lerp(a[x+y],a[u+y],p-x),lerp(a[x+v],a[u+v],p-x),q-floor(q))*s
  }
 }
}
const noise=(x,z)=>ripples[((x|0)&511)+(((z|0)&511)<<9)];
function height(x,z,t=time){
 let calm=1-.88*(shore[addr(x,z)]||0);
 let sea=rough*(.095*sin(x*.26+z*.63+t*1.88)+.16*sin(x*.31-z*.32-t*1.47)+.11*sin(x*.61+z*.2+t*1.91));
 let q=cos((z+.25*x+t*7.76)*.0628+.34*sin(.046*x+t*.38));
 let swell=q>.5?(q-.5)*2:0;
 return calm*(sea+rough*(.49*q+swell*swell*(1.38+.66*sin(.072*x+t*.51)))*sat(.58+z*.014))
}
function sea(){
 ref.set(pix);
 const c=eye.c,s=eye.s,camY=eye.y,t=time,co=cos(ship.a),si=sin(ship.a),tx=eye.x-ship.x,tz=eye.z-ship.z;
 const R=low?13:10;
 let prev=new Float32Array((ceil(w/R)+1)*7),row=new Float32Array(prev.length);
 let d=max(.34,(camY-.95)*f/(h-cy+f*.62)),last=d,first=true;
 for(let j=0;j<255;j++){
  let inv=1/d,py=f/d;
  for(let i=0,x=0;x<w+R;x+=R,i+=7){
   let k=(x-mid)/f,drx=s+c*k,drz=c-s*k;
   let X=eye.x+drx*d,K=eye.z+drz*d,a=addr(X,K);
   let sh=shore[a]||0;
   let H=low&&d>205?0:height(X,K);
   let ex=low&&d>115?0:(height(X+.34,K)-H)*2.94,ez=low&&d>115?0:(height(X,K+.34)-H)*2.94;
   let br=.56+ex*.72+ez*.89+.23*noise(X*10,K*10+t*8);
   let sun=sat((.61*drx+.79*drz)/sqrt(1+k*k));sun*=sun;sun*=sun;sun*=sun;
   let shine=sat(sun*(.48+ez*1.65+ex*.79)-.26);
   let lit=shadow[a]>.9?.49:1;
   let dest=1-exp(-.0029*d);
   let dx=tx+drx*d,dz=tz+drz*d;
   let rot=dx*co-dz*si,back=-dx*si-dz*co;
   let shadowBoat=sat((1.95-abs(rot+.27))*1.8)*sat(4.16-abs(back-.47));
   lit*=1-shadowBoat*.64;
   let wave=H>1.08?sat((H-1.08)*.81):0;
   let foamLine=sh>.86?sat((sh-.86)*8)*(.53+noise(X*16,K*19+t*22))*.82:0;
   if(back>0&&back<33){
    let b=abs(rot);
    let stripe=abs(b-1.13-back*.29);
    foamLine+=sat(abs(ship.speed)*.071)*sat((33-back)/24)*(sat((1.13+back*.05-stripe)*1.4)+.75*sat(1-b/(1+back*.21))*sat((32-back)*.12))
   }
   row[i]=cy+(camY-H)*py;
   row[i+1]=lerp((0+12*br+14*sh+8*shine)*lit,124,dest);
   row[i+2]=lerp((91+br*43+64*sh+22*shine)*lit,199,dest);
   row[i+3]=lerp((130+br*37+26*sh+21*shine)*(.36+lit*.64),216,dest);
   row[i+4]=sat((wave+foamLine)*sat(1-d/220));
   row[i+5]=shine;
   row[i+6]=(ex+ez)*.093;
  }
  if(!first){
   let reflect=.13+.43*sat(1-camY*inv*2.8),idx=0;
   for(let base=0;base<w;base+=R,idx+=7){
    if((row[idx]>h+22&&row[idx+7]>h+22&&prev[idx]>h+22&&prev[idx+7]>h+22))continue;
    for(let x=base;x<min(base+R,w);x++){
     let a=(x-base)/R;
     let bot=lerp(prev[idx],prev[idx+7],a),top=lerp(row[idx],row[idx+7],a);
     let y0=max(0,ceil(top)),y1=min(h,ceil(bot));if(y1<=y0)continue;
     let fi=1/(bot-top),D=(last-d)*fi;
     let r=lerp(row[idx+1],row[idx+8],a),g=lerp(row[idx+2],row[idx+9],a),b=lerp(row[idx+3],row[idx+10],a),finalR=(lerp(prev[idx+1],prev[idx+8],a)-r)*fi,finalG=(lerp(prev[idx+2],prev[idx+9],a)-g)*fi,finalB=(lerp(prev[idx+3],prev[idx+10],a)-b)*fi;
     let wave=lerp(row[idx+4],row[idx+11],a),spec=lerp(row[idx+5],row[idx+12],a),warp=lerp(row[idx+6],row[idx+13],a);
     let dw=(lerp(prev[idx+4],prev[idx+11],a)-wave)*fi;
     let u=(x-mid)/f,dX=s+c*u,dZ=c-s*u;
     for(let y=y0,n=y*w+x;y<y1;y++,n+=w){
      let l=y-top,dist=d+D*l,iv=1/dist;if(Z[n]>iv)continue;
      let a1=(eye.x+dX*dist),b1=(eye.z+dZ*dist);
      let q=noise(a1*62+t*38,b1*131+t*126),q2=noise(a1*183-t*38,b1*277+t*110);
      let bend=(q*.043+warp+q2*.012)*f,offset=abs(y-cy);
      let iy=max(0,min(floor(cy),floor(cy-offset*.81+bend)));
      let ix=min(w-1,max(0,x+(bend*.42|0)));
      let c0=ref[iy*w+ix],R0=reflect+.13*q;
      let white=sat((wave+dw*l)*1.46+q*.57+q2*.38-.39);
      let sp=spec+q*.54+q2*.28;
      let high=sp>.74?min(228,(sp-.74)*630):max(0,sp*20);
      let spark=q*17+q2*7+high;
      pix[n]=rgb(lerp(lerp(r+finalR*l,c0&255,R0)+spark,247,white),lerp(lerp(g+finalG*l,c0>>8&255,R0)+spark,255,white),lerp(lerp(b+finalB*l,c0>>16&255,R0)+spark,255,white));Z[n]=iv
     }
    }
   }
  }
  first=false;let swap=prev;prev=row;row=swap;last=d;
  d+=(low?1.42:1)*(d<8?.21:d<65?d*.034:d<140?d*.055:d*.13);
  if(d>1500)break
 }
}
let hull;
function launch(){
 start();
 const mahogany=hex(0xb65c29),deck=hex(0xe39752),paint=hex(0xff5023),glass=hex(0x335e76),seat=hex(0xffdfb6),silver=hex(0xe1eff6);
 let stations=[[-3.45,.94,.68],[-3.12,1.16,.78],[-2.28,1.31,.82],[-.26,1.39,.97],[1.38,1.26,1.13],[2.74,.83,1.26],[3.86,.03,1.42]];
 const row=[[.1,-.57],[.79,-.21],[.97,.04],[1,.12],[1,.25],[1,.81],[1,.89],[1,1],[.92,1.018],[.90,1.025],[.64,1.025],[.63,1.025],[.3,1.025],[.29,1.025],[0,1.025]];
 const cols=[ink,slate,ivory,paint,paint,ink,cream,silver,ink,deck,cream,mahogany,cream,deck];
 function v(i,j,s){let [z,r,y]=stations[i],[k,a]=row[j];return [s*r*k,y*a,z]}
 for(let i=0;i<6;i++)for(let s of [-1,1])for(let j=0;j<14;j++){
  let col=j<7?tint(cols[j],s>0?1.06:.81):cols[j];
  quad(v(i,j,s),v(i+1,j,s),v(i+1,j+1,s),v(i,j+1,s),col);
  if(!i)quad(v(i,j,s),v(i,j,-s),v(i,j+1,-s),v(i,j+1,s),tint(col,.91))
 }
 for(let j=-9;j<=9;j++)for(let k of [0,1,4,5]){
  let a=j*.089;let T=(i,u)=>[stations[i][1]*u,stations[i][2]*1.026+.003,stations[i][0]];
  quad(T(k,a),T(k+1,a),T(k+1,a+.008),T(k,a+.008),wood)
 }
 box(0,.77,-.63,2.26,.23,3.4,wood);box(0,1,-.63,2.13,.036,3.25,ink);
 for(let s of [-1,1]){
  box(.57*s,1.02,-.31,.89,.19,1.03,seat);
  box(.57*s,1.08,-.77,.91,.67,.2,mahogany);box(.57*s,1.16,-.79,.91,.47,.23,ivory);
  box(.56*s,1.69,-.77,.82,.105,.24,ivory);
  box(1.17*s,.96,-.63,.12,.15,3.49,cream);
  box(.5*s,1.04,-1.77,.98,.28,.94,ivory);
  box(.5*s,1.14,-2.26,1,.39,.18,seat);
  box(.5*s,1.5,-2.26,.98,.07,.2,ivory);
  let A=[1.19*s,1.12,.68],B=[1.06*s,1.79,.21],C=[0,1.83,.53],D=[0,1.26,1.04],E=[1.23*s,1.09,-.68];
  quad(A,B,C,D,glass);face(A,B,E,slate);face(D,B,A,teal);
  for(let [a,b] of [[A,B],[B,C],[C,D],[E,B],[D,A]])rod(a,b,.039,silver);
  for(let v of [1,2,3,4]){
   let t=stations[v],u=stations[v+1],A=[s*t[1]*.91,t[2]+.16,t[0]],B=[s*u[1]*.91,u[2]+.16,u[0]];
   rod(A,B,.028,silver);rod(A,[A[0],A[1]-.18,A[2]],.022,silver)
  }
  box(.68*s,.51,-3.47,.37,.14,.04,ink);
  box(.68*s,.575,-3.493,.29,.06,.01,red);
  box(.47*s,.26,-3.78,.86,.13,.64,deck);
  rod([1.26*s,.97,-1.1],[1.26*s,1.49,-1.1],.022,silver);
  rod([1.26*s,1.49,-1.1],[1.17*s,1.51,-1.94],.022,silver);
  rod([1.17*s,1.51,-1.94],[1.17*s,1,-1.94],.022,silver)
 }
 // Engine grille, stern cleats and a signal pennant
 for(let j=-4;j<=4;j++)box(j*.09,.32,-3.469,.057,.2,.05,ink);
 for(let j=-4;j<=4;j++)box(j*.125,.867,-2.64,.087,.054,.42,slate);
 rod([-.94,.75,-2.98],[-.94,2.27,-3.2],.028,silver);
 quad([-.94,2.23,-3.2],[-1.56,2.18,-3.74],[-1.56,1.78,-3.74],[-.94,1.83,-3.2],paint);
 face([-1.4,1.9,-3.6],[-1.2,2.13,-3.43],[-1.15,1.9,-3.38],ivory);
 hull=finish(false);
 start();
 ell(.54,1.63,-.21,.385,.55,.29,paint);ell(.54,2.31,-.11,.209,.25,.217,hex(0xd98e5b));
 ell(.54,2.42,-.11,.25,.18,.24,ink);ell(.54,2.4,.072,.22,.04,.22,teal);
 for(let s of [-1,1]){
  rod([.54+s*.31,1.91,-.11],[.54+s*.39,1.52,.2],.12,ivory);
  rod([.54+s*.39,1.52,.2],[.54+s*.22,1.62,.48],.08,hex(0xe9a669))
 }
 box(.54,1.89,-.456,.41,.082,.045,cream);
 return finish(false)
}
function splash(intensity){
 let s=sin(ship.a),c=cos(ship.a);
 for(let i=0;i<intensity;i++){
  let side=rand()<.5?-1:1,x=side*rand(.98,1.44),z=rand(-2.5,1.6),k=rand(1.8,5);
  spray.push({x:ship.x+x*c+z*s,y:ship.y+.14,z:ship.z+z*c-x*s,vx:side*c*k+s*ship.speed*.43,vz:-side*s*k+c*ship.speed*.43,vy:rand(.4,intensity>45?8:4.2),t:0,r:rand(.012,.101)})
 }
}
function sprayFrame(dt,skip=false){
 for(let i=spray.length-1;i>=0;i--){
  let p=spray[i];p.t+=dt;p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=dt*p.vy;p.vy-=dt*15;
  if(p.t>.72||p.y<ship.y-1.4){spray[i]=spray[spray.length-1];spray.pop();continue}
  if(skip)continue;
  let [x,y,d]=proj(p.x,p.y,p.z);if(d<=.5)continue;
  let r=max(.7,f*p.r*(1-p.t)/d),iv=1/d;
  for(let j=max(0,ceil(y-r));j<min(h,y+r);j++)for(let k=max(0,ceil(x-r));k<min(w,x+r);k++){
   let n=j*w+k;if(Z[n]<iv&&(k-x)**2+(j-y)**2<r*r)pix[n]=mix(pix[n],-1,.64-p.t*.6)
  }
 }
}

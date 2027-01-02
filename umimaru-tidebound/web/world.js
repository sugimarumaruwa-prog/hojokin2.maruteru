"use strict";
const cream=hex(0xfff4d6),ivory=hex(0xfffbed),slate=hex(0x294563),teal=hex(0x197580),gold=hex(0xf5b451),red=hex(0xf34f29),ink=hex(0x102337),stone=hex(0xe6ccaa),wood=hex(0x9a5030);
const ports=[
 {x:0,z:186,name:'朝凪マリーナ',shop:'marina',place:'うみまる海事代理士事務所',line:'赤い灯台の下に、船乗りが海図を広げる小さな事務所がある。',color:red},
 {x:-284,z:356,name:'風車の入り江',shop:'bakery',place:'まゆぱんのパン教室',line:'白い風車が動きだす頃、桟橋に焼きたてのパンの香りが届く。',color:gold},
 {x:306,z:524,name:'珊瑚の庭',shop:'ocean',place:'OceanCare 海辺のラボ',line:'逆さの都を見上げる青い屋根。海遊びのあとは潮風を洗い流そう。',color:teal},
 {x:-22,z:792,name:'大樹の港',shop:'design',place:'マールテルの制作基地',line:'枝の間から、空に続く橋が見える。次の海を描く人たちの工房だ。',color:slate}
];
const islands=[],blocks=[];
let P=(x,y,z)=>[x,y,z];
function box(x,y,z,b,a,d,c){
 let l=x-b/2,r=x+b/2,u=y+a,t=z-d/2,v=z+d/2;
 let A=P(l,y,t),B=P(r,y,t),C=P(r,y,v),D=P(l,y,v),E=P(l,u,t),F=P(r,u,t),G=P(r,u,v),H=P(l,u,v);
 quad(A,B,F,E,tint(c,.82,.87,.94));quad(D,C,G,H,tint(c,1.04,1,.95));quad(A,D,H,E,tint(c,.57,.69,.8));quad(B,C,G,F,tint(c,1.08,1.02,.94));quad(E,F,G,H,tint(c,1.19,1.15,1.03));quad(A,B,C,D,tint(c,.47,.6,.7))
}
function cone(x,y,z,r,s,h,c,n=10,depth=1){
 for(let i=0;i<n;i++){
  let a=i*TAU/n,b=a+TAU/n,l=.82+.25*sin(a+.7)+.08*cos(a);
  let A=P(x+r*sin(a),y,z+r*cos(a)*depth),B=P(x+r*sin(b),y,z+r*cos(b)*depth),C=P(x+s*sin(b),y+h,z+s*cos(b)*depth),D=P(x+s*sin(a),y+h,z+s*cos(a)*depth);
  let col=tint(c,l,l*.86+.11,l*.55+.4);
  if(s){quad(A,B,C,D,col);face(C,D,P(x,y+h,z),tint(c,1.16))}else face(A,B,C,col)
 }
}
function rod(A,B,r,c,n=5){
 let dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],h=hypot(dx,dy,dz),l=hypot(dx,dz);
 let ux=l?dz/l:1,uz=l?-dx/l:0;
 const p=(a,K)=>[K[0]+r*(cos(a)*ux+sin(a)*dy*uz/h),K[1]+r*sin(a)*l/h,K[2]+r*(cos(a)*uz-sin(a)*dy*ux/h)];
 for(let j=0;j<n;j++){let a=TAU*j/n,b=a+TAU/n;quad(p(a,A),p(a,B),p(b,B),p(b,A),tint(c,.87+.28*sin(a)))}
}
function ell(x,y,z,rx,ry,rz,col,n=9,k=5){
 let pt=(a,b)=>P(x+rx*cos(b)*sin(a),y+ry*sin(b),z+rz*cos(b)*cos(a));
 for(let j=0;j<k;j++)for(let i=0;i<n;i++){
  let a=i*TAU/n,b=a+TAU/n,l=j*PI/k-pi2,u=l+PI/k;
  let c=tint(col,.82+.29*sin(l+PI/k*.5)+.13*cos(l)*sin(a+.65));
  quad(pt(a,l),pt(b,l),pt(b,u),pt(a,u),c)
 }
}
function tree(x,y,z,r){
 let c=hex(rand()<.5?0x206745:0x3d8043);
 cone(x,y,z,.12*r,.07*r,.75*r,wood,4);cone(x,y+r*.32,z,r*.29,0,r*1.55,c,6);cone(x,y+.79*r,z,r*.22,0,r*1.23,tint(c,1.14),6)
}
function house(x,y,z,r,col){
 let a=2.9*r,b=2*r;
 box(x,y-1*r,z,2*a,4.7*r,2*b,cream);
 y+=3.7*r;a*=1.1;b*=1.15;
 for(let s of [-1,1]){
  let A=P(x-a,y,z+s*b),B=P(x+a,y,z+s*b),C=P(x+a-.4*r,y+1.9*r,z),D=P(x-a+.4*r,y+1.9*r,z);
  quad(A,B,C,D,tint(col,s>0?1.11:.89));
  face(P(x+a*s,y,z-b),P(x+a*s,y,z+b),P(x+(a-.4*r)*s,y+1.9*r,z),stone);
  for(let j=-1;j<2;j++)box(x+j*a*.56,y-2.58*r,z+s*b*.89,.76*r,1.43*r,.1*r,slate)
 }
}
function light(x,y,z,r,c){
 cone(x,y,z,3.25*r,2.5*r,2.4*r,stone,12);
 for(let j=0;j<5;j++)cone(x,y+(2.4+3.5*j)*r,z,(2.55-j*.21)*r,(2.34-j*.21)*r,3.5*r,j%2?c:ivory,14);
 y+=19.9*r;cone(x,y,z,1.65*r,2.65*r,.8*r,slate,14);
 cone(x,y+.8*r,z,1.44*r,1.44*r,2.8*r,gold,12);
 for(let j=0;j<10;j++){
  let a=TAU*j/10;
  box(x+sin(a)*2.49*r,y+.78*r,z+cos(a)*2.49*r,.1*r,.97*r,.1*r,ink);
  box(x+sin(a)*1.5*r,y+.78*r,z+cos(a)*1.5*r,.17*r,2.9*r,.17*r,ink)
 }
 cone(x,y+1.69*r,z,2.52*r,2.52*r,.09*r,slate,12);
 cone(x,y+3.6*r,z,2.09*r,0,2*r,c,12);cone(x,y+5*r,z,.12*r,.04*r,2.8*r,gold,5)
}
function isle(x,z,r,H,type='wild',c=red){
 islands.push({x,z,r,H,type});blocks.push([x,z,r*1.01]);
 for(let X=floor(x-2*r-15);X<=x+2*r+15;X++)for(let K=floor(z-2*r-15);K<=z+2*r+15;K++){
  let l=addr(X,K);shore[l]=max(shore[l],sat(1-(hypot(X-x,K-z)-r)/(12+r*.62)))
 }
 start(x,z,r*1.35);
 let levels=[[-.36,1.09],[.07,1],[.56,.89],[.9,.76],[1,.66],[1.02,.38],[1.01,0]],n=r<16?13:24;
 let rings=levels.map(([y,b],i)=>Array.from({length:n},(_,j)=>{
  let a=j*TAU/n,R=r*b*(1+.067*sin(3*a+x)+rand(-.06,.06));
  return P(x+R*sin(a),H*(y+rand(-.084,.084)*(i>3?.25:1)),z+R*cos(a))
 }));
 for(let k=0;k<levels.length-1;k++)for(let j=0;j<n;j++){
  let b=(j+1)%n,A=rings[k][j],B=rings[k][b],C=rings[k+1][b],D=rings[k+1][j],a=j*TAU/n;
  let t=.77+sin(a+.74)*.32+rand(-.14,.15);
  let cc=k>2||k===2&&rand()<.4?tint(hex(0x89bb45),rand(.68,1.14)):tint(mix(hex(0x566578),hex(0xe8d4ae),.32+k*.25),t,t*.84+.12,t*.64+.3);
  face(A,B,C,cc);face(C,D,A,tint(cc,rand(.79,1.18)))
 }
 if(type==='light')light(x,H,z,r*.051,c);
 if(type==='mill'){
  cone(x,H,z,5,3,14,ivory);cone(x,H+14,z,4,0,4,red);
  for(let j=0;j<4;j++){
   let a=j*pi2+.58;
   let pt=(d,l)=>P(x+d*sin(a)+l*cos(a),H+11+d*cos(a)-l*sin(a),z-5);
   quad(pt(1,0),pt(12,0),pt(12,2.2),pt(4,1.3),cream);
   rod(pt(0,0),pt(12,0),.25,wood);
  }
 }
 if(type==='dome'){
  cone(x,H,z,8,8,13,ivory,16);cone(x,H+12.4,z,9,9,1.2,gold,16);
  ell(x,H+13,z,8.8,10,8.8,teal,18,10);cone(x,H+21,z,1.6,0,9,gold);
 }
 if(type==='tree'){
  cone(x,H,z,6,2,32,wood);
  for(let j=0;j<28;j++){
   let a=rand(0,TAU),u=rand(4,27),pt=[x+u*sin(a),H+38-u*.44+rand(-5,4),z+u*cos(a)];
   rod([x,H+14,z],pt,1.35,wood);
   ell(...pt,12,9,12,tint(hex(0x79ae29),rand(.62,1.4)),8,4)
  }
 }
 if(type!=='wild'&&r>18)for(let j=0;j<7;j++){let a=j*TAU/7;house(x+r*.47*sin(a),H*.98,z+r*.47*cos(a),rand(.84,1.53),j%3?c:hex(0xcc6139))}
 finish();
 start(x,z,r*1.4,550);
 if(r>9)for(let i=0;i<r*.98;i++){
  let a=rand(0,TAU),d=rand(.28,.7)*r,px=x+d*sin(a),pz=z+d*cos(a);
  if(type==='wild'||cos(a)>-.35||d>.57*r)tree(px,H*.965,pz,rand(1.5,5.1));
  if(i%3===0)ell(x+sin(a)*r*.92,.22*H,z+cos(a)*r*.92,.19*r,.3*H,.17*r,tint(hex(0x9f9983),rand(.71,1.28)),6,3)
 }
 finish()
}
function port(p,i){
 let {x,z,color:c}=p;
 isle(x+32,z+19,29,9+i*1.7,['light','mill','dome','tree'][i],c);
 start(x+10,z,30);
 box(x+12,.63,z+9,30,.85,5,wood);box(x+7,.63,z-2,3,.85,20,wood);
 for(let j=0;j<15;j++)box(x+2*j-2,1.485,z+9,1.9,.09,5,stone);
 for(let j=0;j<6;j++)for(let k of [-1,1]){
  let X=x+5*j-2,Z=z+9+2.5*k;cone(X,-3,Z,.34,.34,5.4,wood,6);
  cone(X,2.35,Z,.35,.35,.28,cream,6)
 }
 for(let j=0;j<3;j++)cone(x+7,-3,z-j*5,.31,.31,5.3,wood,6);
 cone(x+7,1.5,z-10,.14,.075,10,cream,6);
 face(P(x+7,11.5,z-10),P(x+11,10.5,z-10),P(x+7,9.5,z-10),red);
 finish();
 for(let j=0;j<12;j++)blocks.push([x-2+2.5*j,z+9,3.6]);
 for(let j=0;j<8;j++)blocks.push([x+7,z-10+2*j,2.85])
}
// The city is built in local frames, each street following a different tangent.
function steeple(x,y,z,b,h,c,detail=1){
 box(x,y,z,b,h,b,cream);
 box(x,y+.08*h,z,b*1.09,h*.065,b*1.09,stone);
 box(x,y+.78*h,z,b*1.11,h*.05,b*1.11,gold);
 box(x,y+.93*h,z,b*1.22,h*.08,b*1.22,ivory);
 if(detail)for(let k of [-1,1])for(let j of [-1,0,1]){
  let u=x+j*b*.264;box(u,y+.23*h,z+k*b*.5,b*.123,h*.41,b*.045,slate);
  box(u,y+.83*h,z+k*b*.5,b*.125,h*.092,b*.046,teal)
 }
 cone(x,y+h,z,b*.74,b*.4,h*.18,c,8);cone(x,y+1.18*h,z,b*.39,0,h*.36,c,8);
 if(detail)cone(x,y+h*1.46,z,.52,.02,6,gold,5)
}
function arc(x,y,z,R,th,wide,len,a0,a1,yaw=0,detail=1){
 let steps=ceil((a1-a0)*R/len);
 const at=(a,b,t)=>[x+cos(yaw)*sin(a)*b+sin(yaw)*t,y+cos(a)*b,z+cos(yaw)*t-sin(yaw)*sin(a)*b];
 for(let j=0;j<steps;j++){
  let a=lerp(a0,a1,j/steps),b=lerp(a0,a1,(j+1)/steps),m=(a+b)/2;
  let [px,py,pz]=at(m,R,0);
  start(px,pz,len+wide+80);
  function band(rad,dep,d,col){
   for(let s of [-1,1])quad(at(a,rad,s*d),at(b,rad,s*d),at(b,rad+dep,s*d),at(a,rad+dep,s*d),s===1?tint(col,1.02):col);
   quad(at(a,rad,-d),at(a,rad,d),at(b,rad,d),at(b,rad,-d),tint(col,.5,.64,.76));
   quad(at(a,rad+dep,-d),at(a,rad+dep,d),at(b,rad+dep,d),at(b,rad+dep,-d),tint(col,1.1))
  }
  band(R+.05,th-.06,wide,j%3===0?stone:cream);band(R-.16,th*.115,wide+1,ivory);
  band(R+th*.87,th*.17,wide+1.2,ivory);
  if(detail)band(R+th*.18,th*.048,wide+.45,gold);
  for(let s of [-1,1]){
   let A=(u,v,d=0)=>at(lerp(a,b,u),R+th*v,(wide+.15+d)*s);
   quad(A(.19,.28),A(.81,.28),A(.81,.64),A(.19,.64),slate);
   for(let l=0;l<5;l++)face(A(.5,.64),A(.5+.31*cos(l*PI/5),.64+.18*sin(l*PI/5)),A(.5+.31*cos((l+1)*PI/5),.64+.18*sin((l+1)*PI/5)),slate);
   quad(A(.91,.13,1),A(1.08,.13,1),A(1.08,.9,1),A(.91,.9,1),stone)
  }
  if(detail){
   let old=P;
   P=(u,v,t)=>at(m+u/(R+th),R+th+v,t);
   let h=j%6===0?rand(23,40):rand(3,13);
   if(j%3===0)steeple(0,-1,0,len*.68,h,j%6===0?teal:slate,j%6===0);
   else {box(0,-1,0,len*.81,h,wide*1.52,cream);box(0,h-1,0,len*.89,1,wide*1.55,teal)}
   if(j%8===0){P=(u,v,t)=>at(m+u/R,R-v,t);steeple(0,-1,0,len*.54,rand(12,26),slate,0)}
   P=old
  }
  finish()
 }
 for(let k of [-1,1])if(R>y){
  let a=k*Math.acos(-y/(R+th*.5));if(a>a0&&a<a1){
   let [px,,pz]=at(a,R+th*.5,0);blocks.push([px,pz,max(th*.73,wide)+2])
  }
 }
}
function aqueduct(cx,z,n,b,H){
 let last=cx+n*b/2;
 start(last,z,b);box(last,-7,z,8,H+12,11,stone);box(last,-5,z,14,9,16,slate);steeple(last,H+4,z,12,19,teal,1);finish();
 blocks.push([last,z,8]);
 for(let j=0;j<n;j++){
  let x=cx+(j-n/2)*b;
  start(x,z,b+5);box(x,-7,z,7,H+7,10,stone);box(x,-4,z,12,8,14,slate);
  box(x,H-4,z,11,3,13,ivory);box(x+b/2,H,z,b+.2,4,10,cream);box(x+b/2,H+4,z,b+.3,1.4,13,gold);
  if(j%3===0)steeple(x,H+4,z,10,21,teal,0);
  let point=(t,s)=>P(x+b/2+cos(t)*(b-7)/2,H-b*.4+sin(t)*b*.4,z+s*4);
  for(let k=0;k<10;k++){
   let a=k*PI/10,d=a+PI/10;
   for(let s of [-1,1]){let A=point(a,s),B=point(d,s);quad(A,B,[B[0],H+.3,B[2]],[A[0],H+.3,A[2]],k%2?cream:stone)}
   quad(point(a,-1),point(d,-1),point(d,1),point(a,1),slate)
  }
  blocks.push([x,z,8]);finish()
 }
}
function yacht(x,z,r,col){
 start(x,z,r*12,640);
 cone(x,-.8,z,1.1*r,1.5*r,1.9*r,ivory,8,2.64);cone(x,.25*r,z,1.48*r,1.54*r,.35*r,slate,8,2.61);
 box(x,1*r,z,1.9*r,.85*r,3.8*r,stone);cone(x,r,z,.1*r,.065*r,11*r,wood,5);
 for(let s of [-1,1]){
  let A=[x,r*11.8,z],B=[x,r*2.37,z],C=[x-1.95*r*s,r*2.37,z-3*r*s],D=[x-.57*r*s+.58*r,r*6.3,z-1.87*r*s];
  face(A,B,D,s===1?ivory:col);face(B,C,D,s===1?cream:tint(col,1.28));face(C,A,D,tint(s===1?cream:col,.95))
 }
 finish();blocks.push([x,z,r*3.4])
}
function buildWorld(){
 ports.forEach(port);
 isle(-46,70,25,14,'light');isle(49,82,24,12,'wild');isle(64,85,18,25,'wild');isle(-91,91,31,32);isle(-96,133,35,18,'wild');
 isle(41,115,11,7);isle(-63,29,10,4);isle(82,23,22,14);isle(-85,254,35,24);
 isle(180,295,44,29,'dome',teal);isle(-248,205,36,29);isle(-242,545,62,53);isle(196,727,42,30);isle(70,655,22,32);isle(-377,669,44,34,'light');
 isle(-350,75,24,17,'mill');isle(343,80,43,48,'light');isle(-96,-148,41,22,'dome',teal);isle(230,-148,60,54);
 arc(21,31,374,141,17,10,12,-2.7,2.7,-.21);
 arc(21,31,374,175,6,4,16,-2.4,2.4,-.21,0);
 arc(-262,62,274,171,19,15,14,-2.5,2.46,1.2);
 arc(315,28,320,153,21,12,14,-2.5,2.46,-1.01);
 arc(6,25,897,229,31,20,19,-2.2,2.2,.26);
 arc(64,37,-319,189,24,13,17,-2.3,2.32,.12);
 aqueduct(0,260,11,58,51);aqueduct(-55,625,13,58,73);
 for(let j of [-1,1]){
  let x=j*58;start(x,156,36);steeple(x,-6,156,19,j===1?75:54,teal);finish();blocks.push([x,156,16]);
  for(let i=0;i<16;i++){
   let x=j*rand(460,640),z=rand(-245,970);
   start(x,z,60);steeple(x,-6,z,rand(23,49),rand(68,205),teal,0);finish()
  }
 }
 yacht(-16,42,.9,red);yacht(27,63,1.4,teal);yacht(-21,110,1.2,gold);yacht(118,156,1.4,red);yacht(-102,381,1.8,gold);yacht(197,501,.93,red);yacht(-82,731,1.3,teal);
 for(let i=0;i<16;i++){
  let x=(i%2?1:-1)*9,z=20+floor(i/2)*21;
  start(x,z,5,240);cone(x,-1,z,.44,.57,1.6,red,9);cone(x,.6,z,.57,.23,.72,ivory,9);cone(x,1.32,z,.22,.05,.71,red,9);finish()
 }
 trimCity();bake()
}
function trimCity(){
 // Hanging districts below the two great streets
 for(let [xx,Y,zz,R,yaw,count] of [[21,31,374,141,-.21,39],[6,25,897,229,.26,26],[-262,62,274,171,1.2,14],[315,28,320,153,-1.01,14]]){
  for(let i=0;i<count;i++){
   let a=rand(-1.13,1.13),p=[xx+cos(yaw)*sin(a)*R,Y+cos(a)*R,zz-sin(yaw)*sin(a)*R];
   start(p[0],p[2],80);
   let Old=P;
   P=(x,y,z)=>[p[0]+cos(yaw)*(x*cos(a)-y*sin(a))+z*sin(yaw),p[1]-y*cos(a)-x*sin(a),p[2]-sin(yaw)*(x*cos(a)-y*sin(a))+z*cos(yaw)];
   let u=rand(-3,7),b=rand(3,7),d=rand(7,25);
   if(i%5===2)steeple(0,-2,u,b,d*1.78,teal,1);
   else {
    box(0,-2,u,b,d,b,stone);box(0,d-2,u,b*1.15,1.4,b*1.15,cream);
    box(0,d*.3,u-b*.5,.38*b,d*.39,.13*b,slate);
    if(i%4===0)cone(0,d,u,b*.61,0,d*.45,slate,5)
   }
   P=Old;finish()
  }
 }
 for(let s of [-1,1]){
  let x=s*58,h=s>0?75:54,z=156;
  start(x,z,24);
  for(let i=0;i<5;i++){
   let y=i*7+2;
   box(x,y,z,20.7,.64,20.7,i===4?gold:stone);
   for(let j=-2;j<3;j++)box(x+j*3.53,y+.76,z-9.77,1.67,4.92,.86,ink)
  }
  for(let i of [-1,1]){
   box(x+i*9.29,1,z-9.52,1.55,h*.78,1.6,cream);
   cone(x+i*9.29,h*.78,z-9.52,1.9,0,8,teal,7);
   box(x+i*7.54,h*.69,z-11.2,2.35,h*.16,.21,red);
   face(P(x+i*7.54-1.17,h*.69,z-11.2),P(x+i*7.54+1.17,h*.69,z-11.2),P(x+i*7.54,h*.69-2,z-11.2),red)
  }
  box(x,0,z,23,4,23,slate);
  finish()
 }
}

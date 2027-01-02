"use strict";
// 海の上の看板。柱と浮きは街と同じ立体、布の文字は1枚の大きな絵（atlas）から貼る
const SZ=2048,boards=[],gates=[],drones=[];
let signMap=null;
const tone=p=>[['#f0502a','#c93413'],['#e8962a','#c26e12'],['#12848c','#0b6069'],['#2b4c74','#1b3352']][p];
const berth=p=>({x:p.x-6,z:p.z-18});
// 港iの航路で、港からs[m]の場所。a は港へ向かう向き
function lanePoint(i,s){
 const g=berth(ports[i]),t=lanes[i].d*PI/180;
 return {x:g.x+sin(t)*s,z:g.z+cos(t)*s,a:atan2(-sin(t),-cos(t))}
}
// 中心、向き、横幅、高さ、絵の位置。表と裏で字が逆にならないよう2枚貼る
function board(x,y,z,a,wide,high,u,v,uw,vh,sway){
 const c=cos(a),s=sin(a);
 for(const k of [1,-1])boards.push({sway,uv:[u/SZ,v/SZ,(u+uw)/SZ,(v+vh)/SZ],
  p:[[-1,1],[1,1],[1,-1],[-1,-1]].map(([i,j])=>[x+c*i*wide/2*k-s*k*.12,y+j*high/2,z-s*i*wide/2*k-c*k*.12])})
}
function buildGates(){
 services.forEach((v,n)=>{
  const j=n%3,q=lanePoint(v.port,lanes[v.port].s[j]),c=cos(q.a),s=sin(q.a),col=ports[v.port].color;
  gates.push({x:q.x,z:q.z,a:q.a,s:sin(q.a),c:cos(q.a),v,n,side:0});
  start(q.x,q.z,24,900);
  for(let k of [-1,1]){
   const X=q.x+c*10.4*k,K=q.z-s*10.4*k;
   cone(X,-1.4,K,1.7,1.9,2.3,col,10);cone(X,.9,K,1.9,1.5,.5,ivory,10);
   cone(X,1.2,K,.3,.2,12.6,ivory,6);cone(X,13.6,K,.5,0,1,gold,6)
  }
  rod([q.x-c*10.4,12.9,q.z+s*10.4],[q.x+c*10.4,12.9,q.z-s*10.4],.17,wood,5);
  finish();
  board(q.x,9.9,q.z,q.a,18.2,6,(n%3)*682,(n/3|0)*226,680,224,1)
 });
 ports.forEach((p,i)=>{
  // 看板と看板のあいだの赤いブイ
  for(const s of [...lanes[i].s.map(s=>s-25),lanes[i].s[0]+25])for(const k of [-1,1]){
   const q=lanePoint(i,s),x=q.x+cos(q.a)*9*k,z=q.z-sin(q.a)*9*k;
   start(x,z,5,240);cone(x,-1,z,.44,.57,1.6,red,9);cone(x,.6,z,.57,.23,.72,ivory,9);cone(x,1.32,z,.22,.05,.71,red,9);finish()
  }
  // 島の屋根の上の大看板
  const q=lanePoint(i,1),X=p.x+32-sin(q.a)*13,K=p.z+19-cos(q.a)*13,H=9+i*1.7;
  start(X,K,30,1100);
  for(const k of [-1,-.33,.33,1])rod([X+cos(q.a)*13*k,H-1,K-sin(q.a)*13*k],[X+cos(q.a)*13*k,H+17,K-sin(q.a)*13*k],.28,slate,5);
  finish();
  board(X,H+13.6,K,q.a,30,8,(i%2)*1022,912+(i/2|0)*274,1020,272,0)
 });
 // 正面の2つの塔の垂れ幕
 for(const k of [0,1])board(k?58:-58,27,143.9,0,9.4,24.5,k*234,1462,232,584,.5)
}
function paintSigns(){
 const c=document.createElement('canvas');c.width=c.height=SZ;
 const g=c.getContext('2d'),face='"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP","Yu Gothic",sans-serif';
 const plate=(x,y,w,h,i,line)=>{
  const q=g.createLinearGradient(0,y,0,y+h),[a,b]=tone(i);q.addColorStop(0,a);q.addColorStop(1,b);
  g.fillStyle=q;g.fillRect(x,y,w,h);g.strokeStyle='#fff4d6';g.lineWidth=line;g.strokeRect(x+line*1.4,y+line*1.4,w-line*2.8,h-line*2.8)
 };
 const say=(t,x,y,size,wide,color='#fffdf4')=>{
  do{g.font='900 '+size+'px '+face;size-=2}while(g.measureText(t).width>wide&&size>14);
  g.fillStyle=color;g.fillText(t,x,y)
 };
 g.textAlign='center';g.textBaseline='middle';
 services.forEach((v,n)=>{
  const x=n%3*682,y=(n/3|0)*226;plate(x,y,680,224,v.port,7);
  say(v.sign[0],x+340,y+56,42,600,'#ffe9b0');say(v.sign[1],x+340,y+138,104,616)
 });
 ports.forEach((p,i)=>{
  const x=i%2*1022,y=912+(i/2|0)*274;plate(x,y,1020,272,i,10);
  say(p.sell,x+510,y+104,112,930);say(p.place,x+510,y+208,50,900,'#ffe9b0')
 });
 ['海の手続き','伝わる広告'].forEach((t,k)=>{
  plate(k*234,1462,232,584,k?3:0,8);[...t].forEach((m,j)=>say(m,k*234+116,1462+72+j*110,104,200))
 });
 return c
}
// ジンベエザメの光の点。1点が1機のドローン
function paintWhale(n=1000){
 const c=document.createElement('canvas'),W=c.width=460,H=c.height=240,g=c.getContext('2d',{willReadFrequently:true});
 g.lineCap=g.lineJoin='round';g.translate(W/2,H/2);
 const line=(d,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.stroke(new Path2D(d))};
 const body='M-186 6 Q-190 -18 -168 -28 Q-110 -52 -30 -52 L6 -50 Q30 -62 52 -96 Q58 -64 62 -44 L108 -31 Q120 -40 134 -52 Q132 -36 136 -23 L160 -14 Q186 -40 214 -94 Q212 -40 190 -4 Q204 24 206 52 Q184 34 160 8 L100 26 Q30 46 -60 50 Q-150 48 -178 26 Z',b=new Path2D(body);
 line(body,'#35c2ff',5);line('M-70 44 Q-52 88 -10 110 Q-22 74 -28 46','#35c2ff',4.5);line('M-188 10 Q-160 20 -140 12','#b8f2ff',3.4);
 for(let k=0;k<4;k++)line('M'+(-104+k*11)+' -18 Q'+(-98+k*11)+' 0 '+(-104+k*11)+' 16','#b8f2ff',3.4);
 line('M-150 38 Q-40 58 96 18','#e9fbff',3);
 const dot=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
 for(let r=0;r<6;r++)for(let k=0;k<24;k++){
  const x=-172+k*15+(r%2)*7.5,y=-40+r*12-max(0,k-13)*(r-3)*.9;
  if(!(x>-112&&x<-60&&y>-22&&y<20)&&g.isPointInPath(b,x+W/2,y+H/2))dot(x,y,3.3,'#ffffff')
 }
 dot(-158,-8,4.4,'#ffe08a');
 const im=g.getImageData(0,0,W,H).data,on=[];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(im[(y*W+x)*4+3]>130)on.push([x,y]);
 const out=new Float32Array(n*4),ink=new Int32Array(out.buffer);
 for(let i=0;i<n;i++){
  const [x,y]=on[floor((i+rand())*on.length/n)%on.length],q=(y*W+x)*4;
  out[i*4]=(x-W/2)*.27;out[i*4+1]=(H/2-y)*.27;out[i*4+2]=rand(-.8,.8);ink[i*4+3]=im[q]|im[q+1]<<8|im[q+2]<<16|0xff000000
 }
 return out
}

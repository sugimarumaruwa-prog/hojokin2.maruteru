"use strict";
// Find water-only waypoints on a 7 m grid. A straight segment is accepted
// only when its clearance from every solid coast and pier is sufficient.
let path=[],gridMap;
function clearLine(a,b,margin=6){
 const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz||1;
 for(let i=0;i<blocks.length;i++){
  const [x,z,r]=blocks[i];
  let k=sat(((x-a.x)*dx+(z-a.z)*dz)/dd);
  if((x-a.x-k*dx)**2+(z-a.z-k*dz)**2<(r+margin)**2)return false
 }
 return true
}
function route(start,goal){
 if(clearLine(start,goal))return [goal];
 let width=145,rows=174,len=width*rows;
 let cell=i=>({x:(i%width)*7-504,z:floor(i/width)*7-226});
 if(!gridMap){
  gridMap=new Uint8Array(len);
  for(let [x,z,r] of blocks){
   for(let u=max(0,floor((x+504-r-9)/7));u<min(width,(x+504+r+10)/7);u++)
    for(let v=max(0,floor((z+226-r-9)/7));v<min(rows,(z+226+r+10)/7);v++){
     let i=u+width*v,p=cell(i);
     if((x-p.x)**2+(z-p.z)**2<(r+8)**2)gridMap[i]=1
    }
  }
 }
 function cellNear(p){
  let best=Infinity,I=-1;
  for(let i=0;i<len;i++){
   if(gridMap[i])continue;
   let d=(p.x-i%width*7+504)**2+(p.z-floor(i/width)*7+226)**2;
   if(d<best){best=d;I=i}
  }
  return I
 }
 const source=cellNear(start),dest=cellNear(goal),q=[source],last=new Int32Array(len).fill(-1);
 last[source]=source;
 for(let j=0;j<q.length&&last[dest]===-1;j++){
  let i=q[j];
  for(let step of [1,-1,width,-width,-width+1,width-1,width+1,-width-1]){
   let k=i+step;
   if(k<0||k>=len||abs(i%width-k%width)>1||gridMap[k]||last[k]!==-1)continue;
   q.push(k);last[k]=i
  }
 }
 if(last[dest]===-1)return [];
 let chain=[goal];
 for(let k=dest;k!==source;k=last[k])chain.push(cell(k));
 chain.push(cell(source));chain.reverse();
 let points=[],a=start;
 for(let i=0;i<chain.length;){
  let j=chain.length-1;for(;j>i;j--)if(clearLine(a,chain[j],6))break;
  a=chain[j];points.push(a);i=j+1
 }
 return points
}
// 目的の港まで。これから通れる看板があれば、看板の列に入ってから港へ向かう
function plan(from=ship,i=chosen){
 const L=lanes[i],g=berth(ports[i]),t=L.d*PI/180,along=(from.x-g.x)*sin(t)+(from.z-g.z)*cos(t),off=abs((from.x-g.x)*cos(t)-(from.z-g.z)*sin(t));
 const near=along<20&&off<150;
 const stops=near?[]:L.s.filter(s=>off>70||s<along-14).map(s=>lanePoint(i,s));
 if(stops.length===3&&off>25)stops.unshift(lanePoint(i,L.from));
 const all=[];let a=from;
 for(const b of [...stops,g]){all.push(...route(a,b));a=b}
 if(from===ship)path=all;
 return all
}
function trip(p){let d=0,a=p;for(const b of path){d+=hypot(a.x-b.x,a.z-b.z);a=b}return d}
function toSign(p){let d=999;for(const g of gates)if((g.x-p.x)*sin(p.a)+(g.z-p.z)*cos(p.a)>-6)d=min(d,hypot(g.x-p.x,g.z-p.z));return d}
function navigate(p){
 // 曲がりきれずに行き過ぎた中継点は飛ばす
 while(path.length>1){
  const [a,b]=path,past=(p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z)>0;
  if(hypot(p.x-a.x,p.z-a.z)<(past?24:9))path.shift();else break
 }
 if(!path.length)return 0;
 if(path.length===1&&hypot(p.x-path[0].x,p.z-path[0].z)<7){arrive();return 0}
 return clip(-1,1,turn(atan2(path[0].x-p.x,path[0].z-p.z)-p.a-slip*.6)*2.5)
}

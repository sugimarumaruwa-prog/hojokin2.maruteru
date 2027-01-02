"use strict";
// Find water-only waypoints on a 7 m grid. A straight segment is accepted
// only when its clearance from every solid coast and pier is sufficient.
let auto=false,path=[],gridMap;
function clearLine(a,b,margin=6){
 const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz||1;
 for(let i=0;i<blocks.length;i++){
  const [x,z,r]=blocks[i];
  let k=sat(((x-a.x)*dx+(z-a.z)*dz)/dd);
  if((x-a.x-k*dx)**2+(z-a.z-k*dz)**2<(r+margin)**2)return false
 }
 return true
}
function route(start,end){
 let goal={x:end.x-6,z:end.z-18};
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
function guide(){
 let p=ports[chosen];
 if(distance(p)<31){path=[];auto=false;cruising=false;ship.speed=0;note('目標の港に到着しました');return}
 path=route(ship,p);auto=!!path.length;cruising=true;
 if(auto){
  ship.a=atan2(path[0].x-ship.x,path[0].z-ship.z);camA=ship.a;ship.turn=0;
  note('自動操舵中　左右の操作で解除',2.7)
 }else note('手動で舵を切ってください')
}
function navigate(p){
 if(distance(ports[chosen])<27){
  auto=false;cruising=false;p.speed=0;note('到着しました　寄港できます',3);return 0
 }
 while(path.length>1&&distance(path[0])<7)path.shift();
 if(!path.length){auto=false;return 0}
 let delta=turn(atan2(path[0].x-p.x,path[0].z-p.z)-p.a);
 return clip(-1,1,delta*3.8)
}

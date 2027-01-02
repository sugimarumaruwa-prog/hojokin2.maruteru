"use strict";
// 操縦。指やマウスの横の動きがそのまま舵の角度になり、手を離すと目的地への航路に戻る
let rudder=0,stick=null,idle=9,assist=0,course=true,slip=0,dusk=0,show=0,pull=0;
const SPEED={cruise:15,boost:29,sign:13,auto:18,far:30,port:6.5};
// キーは押した長さだけ、指は動かした分だけ舵が切れる。離すとすぐ真っすぐに戻る
function helm(dt){
 const key=Number(held('right'))-Number(held('left')),raw=stick===null?key:stick;
 idle=raw?0:idle+dt;
 rudder+=clip(-dt*(stick!==null?9:raw?3.2:7.5),dt*(stick!==null?9:raw?3.2:7.5),raw-rudder);
 return rudder*(.45+.55*abs(rudder))
}
// 岸に近づいたら、ぶつかる前に少しだけ舵を手伝う（桟橋には効かせない）
function shy(p,s,c){
 let k=0;
 if(p.speed>3)for(const [x,z,r] of blocks){
  if(r<8||abs(p.x-x)>r+18||abs(p.z-z)>r+18)continue;
  const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz),ahead=(dx*s+dz*c)/d,right=(dx*c-dz*s)/d;
  if(ahead>.1)k-=(right<0?-1:1)*sat(1-(d-r-1.5)/15)*sat(ahead*1.5)
 }
 return clip(-.9,.9,k)
}
// 岸に触れたら止めずに、岸ぞいに滑らせる
function slide(p,dt,s,c){
 for(const [x,z,r] of blocks){
  const dx=p.x-x,dz=p.z-z;
  if(abs(dx)>r+1.5||abs(dz)>r+1.5)continue;
  const d=hypot(dx,dz)||.01;if(d>=r+1.5)continue;
  const nx=dx/d,nz=dz/d,into=-(nx*s+nz*c)*Math.sign(p.speed||1);
  p.x=x+nx*(r+1.51);p.z=z+nz*(r+1.51);
  if(into<=0)continue;
  const k=nz*s-nx*c>=0?1:-1,t=atan2(nz*k+nx*.25,-nx*k+nz*.25);
  if(p.speed>0)p.a+=clip(-dt*3.4,dt*3.4,turn(t-p.a));
  p.speed*=exp(-dt*1.6*into);
  if(p.speed>6&&p.cooldown<=0){p.cooldown=.5;splash(14)}
 }
}
function throttle(p,steer){
 if(held('brake'))return p.speed>.3?-9:-5;
 if(held('boost'))return SPEED.boost;
 if(!cruising)return 0;
 if(course&&idle>.6&&path.length){
  const left=trip(p);if(left<16)return 4;
  if(abs(steer)>.95)return 3.4;
  if(abs(steer)>.5)return 9;
  return left>280?SPEED.far:toSign(p)<62?SPEED.sign:SPEED.auto
 }
 if(nearest())return SPEED.port;
 return SPEED.cruise*(1-.22*abs(rudder))
}
function physics(dt){
 time+=dt;shown-=dt;const p=ship;
 let hand=helm(dt),s=sin(p.a),c=cos(p.a);
 // 手を離して0.6秒で、ゆっくり航路に戻る
 const ready=course&&cruising&&idle>.6;
 if(ready&&!assist)plan();
 assist=ready?min(1,assist+dt*1.5):0;
 const auto=ready?navigate(p):0,steer=clip(-1,1,hand+auto*assist);
 const target=throttle(p,steer);
 p.speed+=clip(-dt*(held('brake')?19:target===0?14:9),dt*(held('boost')?13:9),target-p.speed);
 const v=abs(p.speed),grip=sat(v/5)*lerp(1.06,.68,sat((v-12)/17))*(p.air>.13?.5:1)*(p.speed<-.2?-1:1);
 // 止まりかけで向きが大きく違うときは、その場で回ってから走り出す
 const spin=ready&&abs(auto)>.9&&v<8?.85:0;
 const yaw=(steer+(idle<.6||!ready?shy(p,s,c)*.75:shy(p,s,c)*.25))*(spin>grip?spin:grip);
 p.turn=lerp(p.turn,yaw,1-exp(-dt*(abs(yaw)<abs(p.turn)?12:7.5)));
 p.a+=p.turn*dt;
 slip=lerp(slip,p.turn*.24*sat((v-8)/16),1-exp(-dt*4));
 s=sin(p.a-slip);c=cos(p.a-slip);
 const ox=p.x,oz=p.z;
 p.x+=s*p.speed*dt;p.z+=c*p.speed*dt;p.cooldown-=dt;
 slide(p,dt,s,c);
 // 海のはしでは、ゆるく内側へ向きを変える
 if(abs(p.x)>500||p.z< -228||p.z>984){
  p.x=clip(-506,506,p.x);p.z=clip(-233,989,p.z);
  p.a+=clip(-dt*1.9,dt*1.9,turn(atan2(-p.x,376-p.z)-p.a))
 }
 passGates(ox,oz,p);
 float(p,dt);
 if(!p.air&&v>4&&spray.length<500)splash(ceil(v*dt*(11+9*sat((v-14)/12)+14*abs(p.turn))));
 camY=lerp(camY,p.y,1-exp(-dt*(cam?7:3.2)));
 // 曲がる先を少し早めに見せる
 camA+=turn(p.a+p.turn*(cam?.08:.24)-camA)*(1-exp(-dt*(cam?14:5.2)));
 if(!tracking||stick!==null)orbit*=exp(-dt*3.4);
 mood(dt)
}
// 波に乗る高さと傾き。加速して波の背を越えると跳ぶ
function float(p,dt){
 const s=sin(p.a),c=cos(p.a),level=height(p.x,p.z)+.34+.008*abs(p.speed);
 const front=height(p.x+1.9*s,p.z+1.9*c),aft=height(p.x-1.9*s,p.z-1.9*c);
 const right=height(p.x+1.35*c,p.z-1.35*s),left=height(p.x-1.35*c,p.z+1.35*s);
 const slope=(front-aft)/3.8,waterRoll=(right-left)/2.7,vertical=(level-(p.lastSea??level))/dt;
 p.lastSea=level;
 if(p.air===0&&p.speed>19&&p.vy-vertical>1.2&&p.vy>2.6&&p.cooldown<=0){p.air=.001;p.jump=0;p.vy=min(9.6,p.vy+.55)}
 if(p.air){
  p.air+=dt;p.vy-=dt*13;p.y+=p.vy*dt;p.jump=max(p.jump,p.y-level);
  if(p.y<=level){
   if(p.air>.28&&p.jump>.16){
    splash(90);best=max(best,p.jump);save();soundFrame(1);
    note('ジャンプ  '+p.jump.toFixed(1)+' m',1.4)
   }
   p.y=level;p.air=0;p.vy=vertical;p.cooldown=.26
  }
 }else{p.y=level;p.vy=lerp(p.vy,vertical,1-exp(-dt*8.1))}
 p.roll=lerp(p.roll,clip(-.44,.44,waterRoll*.4-p.turn*.27*sat(abs(p.speed)/10)),1-exp(-dt*6.5));
 p.pitch=lerp(p.pitch,clip(-.28,.37,(p.air?p.vy*.029:slope*.6)+abs(p.speed)*.0042),1-exp(-dt*8))
}
// 珊瑚の庭に近づくと日が傾き、ジンベエザメのドローンショーが上がる
function mood(dt){
 const on=phase==='play'&&hypot(ship.x-ports[2].x,ship.z-ports[2].z)<228;
 show=clip(0,1,show+(on?dt*.45:-dt*.5));
 dusk+=(max(evening?1:0,show*.96)-dusk)*(1-exp(-dt*1.6))
}
function passGates(ox,oz,p){
 for(const g of gates){
  const a=(ox-g.x)*g.s+(oz-g.z)*g.c,b=(p.x-g.x)*g.s+(p.z-g.z)*g.c;
  if(a*b<=0&&a!==b&&abs((p.x-g.x)*g.c-(p.z-g.z)*g.s)<11.5)passed(g)
 }
}

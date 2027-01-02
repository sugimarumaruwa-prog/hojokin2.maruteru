"use strict";
const islandURL='https://martell-world-harbor-preview.sugimaru-maruwa.chatgpt.site';
let gpu=null,gpuChecked=false;
const helmStart=new URLSearchParams(location.search).get('ride')==='swell';
let phase='intro',modal='',pilot,cam=0,camA=0,camY=0,orbit=0,tracking=null,cruising=true;
let sound=false,chosen=0,evening=false,shown=0,lastNote='',done=[];
const keys=new Set(),holds=new Map();
const held=key=>keys.has(key)||[...holds.values()].includes(key);
function recall(){
 try{let a=JSON.parse(localStorage.getItem('umimaru.v1')||'{}');done=ports.map((_,i)=>Boolean(a.done?.[i]));best=Number(a.best)||0;rough=[.44,1,1.75].includes(a.rough)?a.rough:1;evening=done.every(Boolean)&&a.evening===true}catch{done=ports.map(()=>false)}
}
function save(){try{localStorage.setItem('umimaru.v1',JSON.stringify({done,best,rough,evening}))}catch{}}
function count(){return done.filter(Boolean).length}
function reset(){
 auto=false;path=[];
 ship={x:0,y:0,z:0,a:0,pitch:0,roll:0,speed:0,turn:0,vy:0,air:0,jump:0,cooldown:0};
 ship.y=height(0,0)+.39;camY=ship.y;orbit=camA=0;spray=[];cruising=true;tracking=null;shown=0
}
function note(msg,sec=1.95){lastNote=msg;shown=sec}
function distance(p){return hypot(ship.x-p.x,ship.z-p.z)}
function nearest(){return ports.find(p=>distance(p)<34)}
function begin(){
 if(!loaded)return;
 if(phase==='intro'&&helmStart)cam=1;
 closePanel();phase='play';document.body.className='';time=0;reset();ship.speed=7;
 if(!gpuChecked){gpuChecked=true;try{gpu=hardware()}catch(e){gpu=null}if(!gpu)levels()}
 quality=gpu?1:min(.82,sqrt(590000/(innerWidth*innerHeight*devicePixelRatio**2)));quality=max(.48,quality);resize();
 note('自動で前進　左右で舵を切る',3.2);startSound();last=performance.now();avg=0
}
function home(){
 closePanel();document.body.className='intro';phase='intro';reset();time=0;cam=0;quality=1;resize();poster();silence();
}
let audioCtx,mainGain,wind,motor,windTone,engineGain;
function startSound(){
 if(!sound)return;
 try{
  if(!audioCtx){
   audioCtx=new (window.AudioContext||window.webkitAudioContext)();let a=audioCtx;
   mainGain=a.createGain();mainGain.gain.value=0;mainGain.connect(a.destination);
   let buf=a.createBuffer(1,3*a.sampleRate,a.sampleRate),samples=buf.getChannelData(0),p=0;
   for(let i=0;i<samples.length;i++){p=.82*p+.18*(Math.random()*2-1);samples[i]=p}
   let n=a.createBufferSource();n.buffer=buf;n.loop=true;
   windTone=a.createBiquadFilter();windTone.type='lowpass';windTone.frequency.value=520;
   wind=a.createGain();n.connect(windTone);windTone.connect(wind);wind.connect(mainGain);n.start();
   engineGain=a.createGain();engineGain.connect(mainGain);motor=[1,2.03,3.05].map((r,i)=>{
    let o=a.createOscillator(),g=a.createGain();o.type='triangle';o.frequency.value=r*46;o.connect(g);g.gain.value=.35/(i+1);g.connect(engineGain);o.start();return o})
  }
  audioCtx.resume();mainGain.gain.setTargetAtTime(.52,audioCtx.currentTime,.1);
  soundFrame(0)
 }catch{sound=false;note('この端末では音を再生できません')}
}
function silence(){if(mainGain)mainGain.gain.setTargetAtTime(0,audioCtx.currentTime,.05)}
function soundFrame(impact){
 if(!sound||!audioCtx)return;
 let t=audioCtx.currentTime,u=abs(ship.speed)/25;
 wind.gain.setTargetAtTime(.12+.59*u+impact*.5+.065*sin(time*2),t,.09);
 windTone.frequency.setTargetAtTime(450+1540*u+impact*1200,t,.08);
 engineGain.gain.setTargetAtTime(.024+.24*u,t,.1);
 motor.forEach((o,i)=>o.frequency.setTargetAtTime((32+62*u+sin(time*18)*.7)*(i+1.015*i+1)/(1+i*.28),t,.12))
}
function physics(dt){
 time+=dt;shown-=dt;let p=ship;
 let steer=Number(held('right'))-Number(held('left')),brake=held('brake'),boost=held('boost');
 if(steer||brake)auto=false;
 if(auto)steer=navigate(p);
 if(boost)cruising=true;if(brake)cruising=false;
 let target=brake?-5:boost?25:cruising?11:0;
 if(!boost&&target>0&&nearest())target=4.6;
 if(auto)target=distance(path[0])<22||abs(steer)>.42?7:boost?23:15;
 if(brake&&p.speed>0)target=-7;
 p.speed+=clip(-dt*(brake?18:8),dt*8,target-p.speed);
 p.turn=lerp(p.turn,steer*(boost?.88:1.29),1-exp(-dt*6.4));
 p.a+=p.turn*dt*(p.air>.13?.73:1);
 let s=sin(p.a),c=cos(p.a);
 p.x+=s*p.speed*dt;p.z+=c*p.speed*dt;p.cooldown-=dt;
 let hit=false;
 for(let [x,z,r] of blocks){
  let dx=p.x-x,dz=p.z-z;
  if(abs(dx)>r+1.5||abs(dz)>r+1.5)continue;
  let d=hypot(dx,dz)||.01;
  if(d<r+1.5){
   p.x=x+dx/d*(r+1.51);p.z=z+dz/d*(r+1.51);
   if((dx*s+dz*c)*p.speed<0&&abs(p.speed)>1){
    hit=true;p.speed*=.37;
    let side=Math.sign(steer||s*dz-c*dx||1);p.a+=side*.13
   }
  }
 }
 if(p.x< -508||p.x>508||p.z< -233||p.z>990){
  p.x=clip(-506,506,p.x);p.z=clip(-231,988,p.z);p.a=atan2(-p.x,376-p.z);p.speed=6;cruising=true;note('外海の潮に乗って群島へ戻ります',2.4)
 }
 if(hit&&p.cooldown<=0){p.cooldown=1.7;note(nearest()?'桟橋に到着　寄港できます':'舵を切って岸を離れよう');splash(30)}
 const level=height(p.x,p.z)+.34+.008*abs(p.speed);
 const front=height(p.x+1.9*s,p.z+1.9*c),aft=height(p.x-1.9*s,p.z-1.9*c);
 const right=height(p.x+1.35*c,p.z-1.35*s),left=height(p.x-1.35*c,p.z+1.35*s);
 let slope=(front-aft)/3.8,waterRoll=(right-left)/2.7;
 let vertical=(level-(p.lastSea??level))/dt;
 p.lastSea=level;
 let impact=0;
 if(p.air===0&&p.speed>9&&p.vy-vertical>1.2&&p.vy>2.6&&p.cooldown<=0){p.air=.001;p.jump=0;p.vy=min(9.6,p.vy+.55)}
 if(p.air){
  p.air+=dt;p.vy-=dt*13;p.y+=p.vy*dt;p.jump=max(p.jump,p.y-level);
  if(p.y<=level){
   if(p.air>.28&&p.jump>.16){
    impact=1;splash(98);best=max(best,p.jump);save();
    note('ジャンプ  '+p.jump.toFixed(1)+' m　／　'+p.air.toFixed(2)+' 秒',1.62)
   }
   p.y=level;p.air=0;p.vy=vertical;p.cooldown=.26
  }
 }else{
  p.y=level;p.vy=lerp(p.vy,vertical,1-exp(-dt*8.1))
 }
 p.roll=lerp(p.roll,clip(-.37,.37,waterRoll*.46-p.turn*.155),1-exp(-dt*7));
 p.pitch=lerp(p.pitch,clip(-.28,.37,(p.air?p.vy*.029:slope*.69)+abs(p.speed)*.0042),1-exp(-dt*9));
 if(!p.air&&abs(p.speed)>4&&spray.length<500)splash(ceil(abs(p.speed)*dt*17));
 camY=lerp(camY,p.y,1-exp(-dt*(cam?7:3.6)));
 camA+=turn(p.a-camA)*(1-exp(-dt*(cam?14:4.5)));
 if(!tracking)orbit*=exp(-dt*3.4);
 if(impact)soundFrame(impact)
}
function camera(intro){
 const portrait=w/h<1,k=sat((1-w/h)*2);
 if(intro){
  f=h*(.73-.09*k);cy=h*(.494-.072*k);
  eye.a=0;eye.x=lerp(-3.37,-.52,k);eye.z=lerp(-8.95,-10.7,k);eye.y=lerp(3.56,3.67,k);
 }else{
  let fp=cam===1,a=camA+orbit;
  f=h*((fp?.82:.79)-(portrait?.072:0)-abs(ship.speed)*.0037);
  cy=h*(fp?.49+.18*ship.pitch:.4+.045*ship.pitch);
  eye.a=a;
  let d=fp?.29:(9.38+3.6*k+abs(ship.speed)*.076);
  if(!fp){
   for(let [x,z,r] of blocks){
    let X=ship.x-x,K=ship.z-z,dot=X*sin(a)+K*cos(a),l=r*r-(X*X+K*K-dot*dot);
    if(dot>0&&l>0&&dot-sqrt(l)<d)d=max(2.1,dot-sqrt(l)-.3)
   }
  }
  eye.x=ship.x-d*sin(a);eye.z=ship.z-d*cos(a);
  let up=fp?2.51:3.5+k*.57;
  eye.y=max(camY+up,ship.y+up*.74,height(eye.x,eye.z)+1.6)
 }
 eye.s=sin(eye.a);eye.c=cos(eye.a)
}
function gulls(){
 ctx.lineCap='round';
 for(let i=0;i<19;i++){
  let u=i%3,tx=(i<7?-16:i<14?54:-70)+Math.sin(.17*time+i*.37)*13;
  let [x,y,d]=proj(tx,14+u*1.9+sin(i*3+time)*1.6,(i<7?38:i<14?136:219)+i*3);
  if(d<9||x<0||x>w)continue;
  let r=f*.84/d,dy=r*(sin(time*4+i*8)*.4-.29);
  ctx.strokeStyle=i%3?'#213c4a':'#fffcf0';ctx.lineWidth=max(1,r*.1);
  ctx.beginPath();ctx.moveTo(x-r,y+dy);ctx.quadraticCurveTo(x-.44*r,y-.57*r,x,y);ctx.quadraticCurveTo(x+r*.42,y-.52*r,x+r,y+dy);ctx.stroke();
 }
}
function cockpit(){
 const size=min(w*.93,h*.99),x=mid,y=h+size*.021;
 ctx.save();ctx.translate(x,y);ctx.scale(size,size);
 ctx.fillStyle='#07283c';ctx.beginPath();ctx.moveTo(-1,0);ctx.lineTo(-1,-.23);ctx.quadraticCurveTo(-.23,-.092,0,-.168);ctx.quadraticCurveTo(.23,-.092,1,-.23);ctx.lineTo(1,0);ctx.fill();
 ctx.strokeStyle='#df9957';ctx.lineWidth=.014;ctx.stroke();
 ctx.rotate(ship.turn*.42);ctx.beginPath();ctx.arc(0,0,.194,0,TAU);ctx.strokeStyle='#0c1a26';ctx.lineWidth=.042;ctx.stroke();ctx.lineWidth=.01;ctx.strokeStyle='#ae5530';ctx.stroke();
 for(let i=0;i<3;i++){ctx.rotate(TAU/3);ctx.fillStyle='#bcd0d7';ctx.fillRect(-.014,-.18,.028,.18)}
 ctx.restore()
}
function draw(dt,intro){
 camera(intro);
 if(!intro&&gpu){
  try{sprayFrame(dt,true);gpu();gulls();if(cam)cockpit();return}catch{gpu=null;quality=.65;resize();camera(false)}
 }
 low=!intro;atmosphere();
 for(let m of world)render(m);
 sea();render(hull,ship);if(!cam)render(pilot,ship);sprayFrame(dt);
 if(evening){
  for(let j=0;j<h;j++){
   let t=j/h,c=0xffaf63,r=.19+.24*(1-abs(t-.43)*2);
   for(let i=j*w;i<(j+1)*w;i++){
    let v=pix[i],k=(v&255)/255;
    pix[i]=rgb((v&255)*(1.02+r)+19*r,((v>>8)&255)*(.68+.25*k),((v>>16)&255)*(.91-.32*k)+6)
   }
  }
 }
 ctx.putImageData(frame,0,0);gulls();if(cam)cockpit();
}
function poster(){
 let seaMode=rough;rough=1;spray=[];
 ship.a=w/h<1?.47:.67;ship.speed=15;ship.pitch=.055;ship.roll=-.048;ship.y=.64;
 splash(165);draw(.18,true);rough=seaMode
}
function ui(){
 let q=ports[chosen],nearby=nearest();
 let dst=Math.round(distance(q));
 if($('route').textContent!==q.name+'　'+dst+' m')$('route').textContent=q.name+'　'+dst+' m';
 $('pin').style.transform='rotate('+(atan2(q.x-ship.x,q.z-ship.z)-eye.a)+'rad)';
 $('knots').textContent=Math.round(abs(ship.speed)*1.944);
 $('mode').textContent=ship.air?'跳躍':auto?'自動操舵':ship.speed<0?'後進':held('boost')?'加速':!cruising?'停止':nearby?'徐行':'巡航';
 $('alert').textContent=shown>0?lastNote:'';
 $('dock').hidden=!nearby;if(nearby)$('dock').querySelector('span').textContent=nearby.name+'に寄港';
 $('count').textContent=count()+' / 4'
}
let avg=0,last=0,ticks=0,loaded=false;
function loop(now){
 requestAnimationFrame(loop);
 if(!loaded||phase==='intro'||modal||document.hidden){last=now;return}
 let dt=min(.18,max(0,(now-last)*.001));last=now;
 let steps=ceil(dt*66);for(let j=0;j<steps;j++)physics(dt/steps);
 draw(dt,false);ui();soundFrame(0);
 let cost=performance.now()-now;
 avg=avg?.89*avg+.11*cost:cost;
 if(++ticks%12===0){
  if(avg>38&&w*h>(gpu?465000:158000))quality*=.86;
  else if(avg<21&&quality<.96)quality=min(1,quality*1.1);
  resize()
 }
}
function clearInputs(){
 keys.clear();holds.clear();tracking=null;
 document.querySelectorAll('.ctrl').forEach(b=>b.classList.remove('down'))
}
function closePanel(){
 modal='';$('veil').hidden=true;clearInputs();last=performance.now();
 if(phase==='play')startSound();
}
function header(k,t){return '<div class="label">'+k+'</div><h2 id="caption">'+t+'</h2>'}
function panel(type,html){
 clearInputs();modal=type;silence();$('sheet').className=type;$('inside').innerHTML=html;$('veil').hidden=false;$('sheet').scrollTop=0;$('dismiss').focus({preventScroll:true})
}
function choose(big=false){
 let html='<div class="toggle"><span>波の高さ</span>';
 for(let [l,m] of [[.44,'穏やか'],[1,'標準'],[1.75,'大波']])html+='<button data-wave="'+l+'" class="'+(rough===l?'on':'')+'">'+m+'</button>';
 html+='</div>';
 if(count()===4)html+='<div class="toggle"><span>時間帯</span><button data-light="0" class="'+(!evening?'on':'')+'">昼</button><button data-light="1" class="'+(evening?'on':'')+'">夕暮れ</button></div>';
 return html
}
function how(){
 panel('help',header('UMIMARU','操船ガイド')+
 '<p>赤い灯台へ出航。4つの港を好きな順に巡ると、夕暮れの海が開きます。</p>'+
 '<div class="how"><b>舵を切る</b><span>左右のボタンか A・D。自動で前進します。</span></div>'+
 '<div class="how"><b>波を跳ぶ</b><span>加速か W を長押しして、波の斜面に向かいます。</span></div>'+
 '<div class="how"><b>止まる</b><span>減速か S で停止。押し続けると後進し、加速で巡航に戻ります。</span></div>'+
 '<div class="how"><b>寄港する</b><span>海図で目標を選び、港まで34 m以内で「寄港」を押します。</span></div>'+
 '<div class="how"><b>見渡す</b><span>画面を横にドラッグ。カメラか C で操縦席に切替。</span></div>'+
 choose()+'<button class="wide primary" data-do="close">'+(phase==='intro'?'タイトルへ':'航海に戻る')+'</button>')
}
function pause(){
 panel('pause',header('UMIMARU','一時停止')+
 '<p>寄港　'+count()+' / 4　　 最高ジャンプ　'+best.toFixed(1)+' m</p>'+choose()+
 '<button class="wide primary" data-do="close">航海を続ける</button><button class="wide second" data-do="how">操船ガイド</button><button class="wide second" data-do="reset">出航地点に戻る</button><button class="wide second" data-do="home">タイトルへ</button>')
}
function chart(){
 panel('chart',header('MARTELL WORLD','海図　'+count()+' / 4')+
 '<canvas id="atlas" width="760" height="580" aria-label="空環群島の海図"></canvas>'+
 ports.map((p,i)=>'<button class="option '+(i===chosen?'chosen':'')+'" data-port="'+i+'"><b>'+(done[i]?'✓':i+1)+'</b><em>'+p.name+'</em><span>'+['うみまる','まゆぱん','OceanCare','マールテル'][i]+'</span></button>').join('')+
 '<button class="wide primary" data-do="'+(phase==='intro'?'go':'close')+'">'+(phase==='intro'?'自分で操船する':'目的地を設定')+'</button><button class="wide second" data-do="guide">'+ports[chosen].name+'へ自動操舵</button>');
 atlas()
}
function atlas(){
 let a=$('atlas'),c=a.getContext('2d'),X=x=>380+x*.49,Y=z=>474-z*.465;
 c.lineWidth=1;c.strokeStyle='#99cbd5';
 for(let j=0;j<800;j+=58){c.beginPath();c.moveTo(j,0);c.lineTo(j,580);c.moveTo(0,j);c.lineTo(760,j);c.stroke()}
 for(let {x,z,r} of islands){
  c.beginPath();c.ellipse(X(x),Y(z),r*.53,r*.48,-.62,0,TAU);c.fillStyle='#71a384';c.fill();c.strokeStyle='#e3f7ef';c.lineWidth=5;c.stroke()
 }
 c.strokeStyle='#558d98';c.lineWidth=4;
 for(let [x,z,m] of [[0,260,320],[-55,625,378]]){
  c.setLineDash([5,23]);c.beginPath();c.moveTo(X(x-m),Y(z));c.lineTo(X(x+m),Y(z));c.stroke()
 }
 c.strokeStyle='#ef612c';c.lineWidth=3;c.setLineDash([10,8]);
 c.beginPath();c.moveTo(X(ship.x),Y(ship.z));
 for(let b of (auto?path:route(ship,ports[chosen])))c.lineTo(X(b.x),Y(b.z));
 c.lineTo(X(ports[chosen].x),Y(ports[chosen].z));c.stroke();c.setLineDash([]);
 c.textAlign='center';c.textBaseline='middle';c.font='bold 24px sans-serif';
 for(let i=0;i<ports.length;i++){
  let p=ports[i],x=X(p.x),y=Y(p.z);
  c.fillStyle=chosen===i?'#f15c2f':done[i]?'#147b73':'#144866';c.beginPath();c.arc(x,y,23,0,TAU);c.fill();c.lineWidth=3;c.strokeStyle='white';c.stroke();c.fillStyle='white';c.fillText(String(i+1),x,y+2);
  c.strokeStyle='#cde8ed';c.lineWidth=6;c.strokeText(p.name,x,y-44);c.fillStyle='#063957';c.fillText(p.name,x,y-44)
 }
 c.save();c.translate(X(ship.x),Y(ship.z));c.rotate(phase==='intro'?0:ship.a);
 c.beginPath();c.moveTo(0,-22);c.lineTo(14,16);c.lineTo(0,10);c.lineTo(-14,16);c.closePath();c.fillStyle='#00283f';c.fill();c.strokeStyle='white';c.lineWidth=3;c.stroke();c.restore();
 c.fillStyle='#0d5567';c.fillText('N',697,53);c.beginPath();c.moveTo(698,80);c.lineTo(698,116);c.moveTo(686,93);c.lineTo(698,76);c.lineTo(710,93);c.strokeStyle='#0d5567';c.stroke()
 a.onclick=e=>{
  let b=a.getBoundingClientRect(),x=(e.clientX-b.left)*760/b.width,y=(e.clientY-b.top)*580/b.height;
  let i=ports.findIndex(p=>hypot(x-X(p.x),y-Y(p.z))<43);
  if(i>=0){chosen=i;chart()}
 }
}
function dock(){
 let p=nearest();if(!p||phase!=='play')return;
 auto=false;let i=ports.indexOf(p),was=done[i];done[i]=true;save();ship.speed=0;cruising=false;
 if(chosen===i){
  let next=ports.filter((p,i)=>!done[i]).sort((a,b)=>distance(a)-distance(b))[0];
  chosen=next?ports.indexOf(next):(chosen+1)%4
 }
 panel('arrive',header('PORT  '+(i+1)+'　/　'+count()+' 港 寄港済み',p.name)+
 '<div class="stamp"><svg><use href="#anchor"/></svg>寄港記念</div><p>'+p.line+'</p>'+
 (!was&&count()===4?'<p><b>全港制覇！</b> 一時停止から夕暮れの海に切り替えられます。</p>':'')+
 '<a class="wide primary" href="'+islandURL+'/room.html?shop='+p.shop+'" target="_blank" rel="noopener noreferrer">'+p.place+'へ</a>'+
 '<button class="wide second" data-do="depart">次の港へ自動操舵</button><button class="wide" data-do="chart">海図を見る</button>')
}
function depart(){
 closePanel();guide()
}
function switchView(){cam=1-cam;orbit=0;note(cam?'操縦席':'追尾カメラ',1.22)}
$('inside').onclick=e=>{
 let b=e.target.closest('button');if(!b)return;
 let d=b.dataset;
 if(d.wave){rough=+d.wave;save();if(modal==='help')how();else pause()}
 if(d.light!==undefined){evening=d.light==='1';save();if(phase==='intro')poster();if(modal==='help')how();else pause()}
 if(d.port!==undefined){chosen=+d.port;auto=false;chart()}
 if(d.do)({close:closePanel,how,reset:begin,go:begin,home,chart,depart,guide:()=>{if(phase==="intro")begin();else closePanel();guide()}})[d.do]()
};
$('dismiss').onclick=closePanel;$('veil').onclick=e=>{if(e.target===$('veil'))closePanel()};
$('go').onclick=begin;$('stop').onclick=pause;$('help').onclick=how;$('mapOpen').onclick=chart;$('chart').onclick=chart;$('camera').onclick=switchView;$('dock').onclick=dock;
$('audio').onclick=()=>{
 sound=!sound;
 if(sound)startSound();else silence();
 $('audio').querySelector('use').setAttribute('href',sound?'#speaker':'#silent');
 $('audio').setAttribute('aria-label','効果音を'+(sound?'オフ':'オン'))
};
document.querySelectorAll('[data-hold]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);holds.set(e.pointerId,b.dataset.hold);b.classList.add('down');if(b.dataset.hold!=='boost')auto=false;if(b.dataset.hold==='brake')cruising=false;if(b.dataset.hold==='boost')cruising=true};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{holds.delete(e.pointerId);b.classList.remove('down')}
});
canvas.onpointerdown=e=>{
 if(phase==='play'){tracking={id:e.pointerId,x:e.clientX,a:orbit};canvas.setPointerCapture(e.pointerId)}
};
canvas.onpointermove=e=>{if(tracking&&tracking.id===e.pointerId)orbit=clip(-PI,PI,tracking.a+(tracking.x-e.clientX)*4/innerWidth)};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>tracking=null;
const binding={a:'left',arrowleft:'left',d:'right',arrowright:'right',arrowup:'boost',w:'boost',arrowdown:'brake',s:'brake',' ':'brake'};
addEventListener('keydown',e=>{
 let k=e.key.toLowerCase();if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(k==='escape'){if(modal)closePanel();else if(phase==='play')pause();return}
 if(modal){if(k==='m'&&modal==='chart')closePanel();return}
 if(e.repeat)return;
 if(k==='m')chart();
 if(phase==='intro'){if(k==='enter'&&(e.target===document.body||e.target===$('go')))begin();return}
 if(binding[k]){e.preventDefault();keys.add(binding[k]);if(binding[k]!=='boost')auto=false;if(binding[k]==='brake')cruising=false;if(binding[k]==='boost')cruising=true}
 if(k==='c')switchView();if(k==='p')pause();if(k==='e')dock()
});
addEventListener('keyup',e=>keys.delete(binding[e.key.toLowerCase()]));
addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(phase==='play'&&!modal)pause();silence();clearInputs()}
});
addEventListener('resize',()=>{if(!loaded)return;resize();if(phase==='intro')poster();else draw(0,false)});
async function init(){
 let skyReady=skyLoad();resize();recall();
 if(helmStart){rough=1.75;$('go').lastChild.textContent='操縦席で出航'}
 ripplesInit();buildWorld();pilot=launch();reset();await skyReady;
 loaded=true;poster();$('loading').hidden=true;requestAnimationFrame(loop)
}
init().catch(e=>{$('loading').innerHTML='<p>海を読み込めませんでした</p><button class="glass" onclick="location.reload()">再読み込み</button>';console.error(e)});

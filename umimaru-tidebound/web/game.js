"use strict";
let seen=[],spot=null,asked=[],cardFor=null,cardTill=0;
const helmStart=new URLSearchParams(location.search).get('ride')==='swell';
let phase='intro',modal='',pilot,cam=0,camA=0,camY=0,orbit=0,tracking=null,cruising=true;
let sound=false,chosen=0,evening=false,shown=0,lastNote='',done=[];
const keys=new Set(),holds=new Map();
const held=key=>keys.has(key)||[...holds.values()].includes(key);
function recall(){
 try{let a=JSON.parse(localStorage.getItem('umimaru.v1')||'{}');done=ports.map((_,i)=>Boolean(a.done?.[i]));seen=services.map(v=>Boolean(a.seen?.includes?.(v.id)));best=Number(a.best)||0;rough=[.44,1,1.75].includes(a.rough)?a.rough:1;evening=a.evening===true}catch{done=ports.map(()=>false);seen=services.map(()=>false)}
}
function save(){try{localStorage.setItem('umimaru.v1',JSON.stringify({done,best,rough,evening,seen:services.filter((_,i)=>seen[i]).map(v=>v.id)}))}catch{}}
function count(){return seen.filter(Boolean).length}
function reset(at={x:0,z:0,a:0}){
 path=[];assist=rudder=slip=0;stick=null;idle=9;
 ship={x:at.x,y:0,z:at.z,a:at.a,pitch:0,roll:0,speed:0,turn:0,vy:0,air:0,jump:0,cooldown:0};
 ship.y=height(at.x,at.z)+.39;camY=ship.y;orbit=0;camA=at.a;spray=[];cruising=true;tracking=null;shown=0
}
function note(msg,sec=1.95){lastNote=msg;shown=sec}
function distance(p){return hypot(ship.x-p.x,ship.z-p.z)}
function nearest(){return ports.find(p=>distance(p)<34)}
function play(){phase='play';document.body.className='';closePanel();hideCard();startSound();last=performance.now()}
// 画面を一度ふせてから場所を移す
function fade(go){const f=$('fade');f.className='on';setTimeout(()=>{go();requestAnimationFrame(()=>f.className='')},230)}
function begin(){if(loaded)fade(()=>{if(phase==='intro'&&helmStart)cam=1;jump(0);note(matchMedia('(pointer:coarse)').matches?'画面を横になぞると舵。離すと航路に戻ります':'押したまま横に動かすと舵。離すと航路に戻ります',4.2)})}
// 港iの看板が並ぶ、少し手前から走り出す
function jump(i){
 chosen=i;course=true;const q=lanePoint(i,lanes[i].from);play();reset(q);ship.speed=12;cruising=true;plan();draw(.02,false);ui()
}
// 用件から選んだ人は、航海をとばして港の案内を開く
function visit(i){
 if(loaded)fade(()=>{chosen=i;const q=lanePoint(i,16);play();reset(q);cruising=false;camA=q.a+.3;if(i===2){show=.9;dusk=.9}draw(.02,false);ui();land(i)})
}
function home(){
 closePanel();hideCard();document.body.className='intro';phase='intro';show=0;dusk=evening?1:0;reset();cam=0;resize();poster();silence();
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
function chime(n=0){
 if(!sound||!audioCtx)return;
 [0,4,7].forEach((k,i)=>{const t=audioCtx.currentTime+i*.085,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=523*2**((k+n*2)/12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.7);o.connect(g);g.connect(mainGain);o.start(t);o.stop(t+.75)})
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
function camera(intro){
 const portrait=w/h<1,k=sat((1-w/h)*2);
 if(intro){
  f=h*(.73-.09*k);cy=h*(.494-.072*k);
  eye.a=.15*k;eye.x=lerp(-3.37,-.52,k);eye.z=lerp(-8.95,-10.7,k);eye.y=lerp(3.56,3.67,k);
 }else{
  let fp=cam===1,a=camA+orbit;
  f=h*((fp?.82:.79)-(portrait?.072:0)-max(0,ship.speed)*.0044);
  cy=h*(fp?.49+.18*ship.pitch:.4+.045*ship.pitch-(portrait?pull*.05:0));
  eye.a=a;
  let d=fp?.29:(9.38+3.6*k+abs(ship.speed)*.076+pull*17);
  if(!fp){
   for(let [x,z,r] of blocks){
    let X=ship.x-x,K=ship.z-z,dot=X*sin(a)+K*cos(a),l=r*r-(X*X+K*K-dot*dot);
    if(dot>0&&l>0&&dot-sqrt(l)<d)d=max(2.1,dot-sqrt(l)-.3)
   }
  }
  eye.x=ship.x-d*sin(a);eye.z=ship.z-d*cos(a);
  let up=fp?2.51:3.5+k*.57+pull*3;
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
// GPUが使えない、または遅すぎる端末では、CPUの軽い描き方に切りかえる
function soft(){gpu=null;document.body.dataset.cpu=1;levels();quality=.65;resize()}
function draw(dt,intro){
 camera(intro);
 if(gpu){
  try{sprayFrame(dt,true);gpu();if(cam&&!intro){ctx.clearRect(0,0,w,h);cockpit()}return}catch(e){console.warn(e);soft();camera(intro)}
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
 ctx.putImageData(frame,0,0);gulls();signs2d();if(cam&&!intro)cockpit();
}
// GPUが使えない端末では、正面の看板だけを平らに貼る
function signs2d(){
 if(!signMap)signMap=paintSigns();
 boards.filter((b,i)=>i%2===0).map(b=>{
  const q=b.p.map(p=>proj(...p));return {b,q,d:min(...q.map(v=>v[2]))}
 }).filter(({q,d})=>d>4&&d<260&&q[1][0]-q[0][0]>14&&q[0][0]<w&&q[1][0]>0).sort((a,b)=>b.d-a.d).forEach(({b,q})=>{
  const [u0,v0,u1,v1]=b.uv.map(v=>v*SZ),a=q[0],c=q[1],e=q[3];
  ctx.save();ctx.transform((c[0]-a[0])/(u1-u0),(c[1]-a[1])/(u1-u0),(e[0]-a[0])/(v1-v0),(e[1]-a[1])/(v1-v0),a[0],a[1]);
  ctx.drawImage(signMap,u0,v0,u1-u0,v1-v0,0,0,u1-u0,v1-v0);ctx.restore()
 })
}
// 始めの画面。船は波にゆれるだけで、進まない
function rest(dt){
 time+=dt;const s=sin(ship.a),c=cos(ship.a);
 ship.y=lerp(ship.y,height(ship.x,ship.z)+.45,1-exp(-dt*4));
 ship.pitch=.05+.12*(height(ship.x+1.9*s,ship.z+1.9*c)-height(ship.x-1.9*s,ship.z-1.9*c));
 ship.roll=-.03+.16*(height(ship.x+1.3*c,ship.z-1.3*s)-height(ship.x-1.3*c,ship.z+1.3*s))
}
function poster(){
 spray=[];ship.a=w/h<1?.47:.67;ship.speed=gpu?6:15;ship.pitch=.055;ship.roll=-.048;ship.y=.64;
 if(!gpu)splash(165);draw(.18,true)
}
function ui(){
 const q=ports[chosen],nearby=nearest(),dst=Math.round(distance(q)),label=q.sell+'　'+dst+' m',k=innerWidth/w;
 if($('route').firstChild.textContent!==label)$('route').firstChild.textContent=label;
 $('auto').textContent=course?'自動航路 オン':'自動航路 オフ';$('route').classList.toggle('off',!course);
 $('pin').style.transform='rotate('+(atan2(q.x-ship.x,q.z-ship.z)-eye.a)+'rad)';
 $('knots').textContent=Math.round(abs(ship.speed)*1.944);
 $('mode').textContent=ship.air?'ジャンプ':ship.speed<-.5?'後進':held('boost')?'加速':!cruising?'停止':assist>.5?'自動航路':'操船中';
 $('alert').textContent=shown>0&&!cardFor?lastNote:'';
 $('dock').hidden=!nearby||!!cardFor;if(nearby)$('dock').querySelector('span').textContent=nearby.name+'に寄る';
 $('count').textContent='看板 '+count()+' / '+services.length;
 $('knob').style.transform='translateX('+(rudder*100).toFixed(1)+'%)';
 // 遠くの港の名前。押すとそこへ向かう
 ports.forEach((p,i)=>{
  const b=tags[i],[x,y,d]=proj(p.x+32,34,p.z+19),far=distance(p),X=x*k,on=i!==chosen&&d>60&&far>150&&X>108&&X<innerWidth-108&&abs(X-innerWidth/2)>max(150,innerWidth*.2);
  b.hidden=!on;if(on){b.style.transform='translate('+X.toFixed(1)+'px,'+clip(innerHeight*.17,innerHeight*.5,y*k).toFixed(1)+'px) translate(-50%,-100%)';const t=Math.round(far/10)*10+' m';if(b.lastChild.textContent!==t)b.lastChild.textContent=t}
 });
 if(cardFor&&performance.now()>cardTill)hideCard()
}
// 看板をくぐった。案内を出し、次の看板まで残す
function passed(g){
 const fresh=!seen[g.n];seen[g.n]=true;chime(g.n%3);splash(36);tell('sign',g.v.id);
 cardFor=g.v;cardTill=performance.now()+9000;
 $('card').innerHTML='<button class="read" data-ask="'+g.v.id+'"><b>'+g.v.name+'</b><span>'+g.v.line+'</span></button><button class="primary" data-ask="'+g.v.id+'">相談する</button>';
 $('card').hidden=false;$('card').className=document.body.className='';void $('card').offsetWidth;$('card').className='in';
 if(fresh){save();if(count()===services.length)note('看板を全部見ました',3)}
}
function hideCard(){cardFor=null;$('card').hidden=true}
// 目的の港に着いた
function arrive(){path=[];course=false;cruising=false;ship.speed=min(ship.speed,3);land(chosen)}
function goTo(i){chosen=i;course=true;cruising=true;idle=9;plan();note(ports[i].sell+'の港へ向かいます',2.4)}
let gaze=null,heavy=0,calm=0,slow=0,last=0,ticks=0,loaded=false;
function loop(now){
 requestAnimationFrame(loop);
 if(!loaded||document.hidden){last=now;return}
 const gap=now-last,still=phase==='intro'||modal;
 if(still&&(!gpu||gap<30))return;
 let dt=min(.1,max(0,gap*.001));last=now;
 if(still){if(phase==='intro')rest(dt);else{time+=dt;float(ship,dt);mood(dt);camY=lerp(camY,ship.y,1-exp(-dt*3));if(gaze!==null)camA+=turn(gaze-camA)*(1-exp(-dt*2.2));orbit*=exp(-dt*3);pull=lerp(pull,gaze===null?0:1,1-exp(-dt*2.4))}draw(dt,phase==='intro');return}
 pull*=exp(-dt*3);
 const steps=ceil(dt*66);for(let j=0;j<steps;j++)physics(dt/steps);
 draw(dt,false);ui();soundFrame(0);
 // 実際のコマの間隔を見て、重い端末では絵の細かさだけを下げる
 slow=slow?.92*slow+.08*min(gap,120):gap;ticks+=min(gap,200);
 if(ticks>1100){
  ticks=0;calm=slow<17.4?calm+1:0;heavy=gpu&&slow>48?heavy+1:0;
  if(heavy>2){soft();heavy=slow=0}
  else if(slow>24&&w*h>(gpu?330000:158000)){quality*=slow>48?.72:.86;resize();slow=0}
  else if(calm>18&&quality<.97){quality=min(1,quality*1.1);calm=0;resize();slow=0}
 }
}
function clearInputs(){
 keys.clear();holds.clear();tracking=null;stick=null;
 document.querySelectorAll('.ctrl').forEach(b=>b.classList.remove('down'))
}
function closePanel(){
 modal='';spot=gaze=null;$('veil').hidden=true;document.body.dataset.open='';clearInputs();last=performance.now();
 if(phase==='play')startSound();
}
function header(k,t){return '<div class="label">'+k+'</div><h2 id="caption">'+t+'</h2>'}
function panel(type,html){
 clearInputs();modal=type;silence();hideCard();$('veil').className=type;document.body.dataset.open=type;$('sheet').className=type;$('inside').innerHTML=html;$('veil').hidden=false;$('sheet').scrollTop=0;$('dismiss').focus({preventScroll:true})
}
function choose(big=false){
 let html='<div class="toggle"><span>波の高さ</span>';
 for(let [l,m] of [[.44,'穏やか'],[1,'標準'],[1.75,'大波']])html+='<button data-wave="'+l+'" class="'+(rough===l?'on':'')+'">'+m+'</button>';
 html+='</div>';
 html+='<div class="toggle"><span>時間帯</span><button data-light="0" class="'+(!evening?'on':'')+'">昼</button><button data-light="1" class="'+(evening?'on':'')+'">夕暮れ</button></div>';
 return html+'<div class="toggle"><span>視点</span><button data-cam="0" class="'+(!cam?'on':'')+'">船の後ろ</button><button data-cam="1" class="'+(cam?'on':'')+'">操縦席</button></div>'
}
function how(){
 panel('help',header('UMIMARU','操船ガイド')+
 '<p>海の上の看板が、相談できるサービスです。くぐると案内が出て、その場で相談の文が作れます。</p>'+
 '<div class="how"><b>舵を切る</b><span>画面を押したまま横へ。動かした分だけ曲がります。A・D か ← → でも切れます。</span></div>'+
 '<div class="how"><b>任せる</b><span>手を離すと、目的の港への航路に戻ります。上の「自動航路」を押すと切れます。</span></div>'+
 '<div class="how"><b>跳ぶ</b><span>「加速」か W を押し続けて、波の背を越えます。</span></div>'+
 '<div class="how"><b>止まる</b><span>「減速」か S。止まっている間は、横に動かすと見回せます。</span></div>'+
 choose()+'<button class="wide primary" data-do="close">'+(phase==='intro'?'タイトルへ':'航海に戻る')+'</button>')
}
function pause(){
 panel('pause',header('UMIMARU','一時停止')+
 '<p>見た看板　'+count()+' / '+services.length+'　　最高ジャンプ　'+best.toFixed(1)+' m</p>'+choose()+
 '<button class="wide primary" data-do="close">航海を続ける</button><button class="wide second" data-do="how">操船ガイド</button><button class="wide second" data-do="reset">出航地点に戻る</button><button class="wide second" data-do="home">タイトルへ</button>')
}
// 海図。港を押すと、看板の並ぶ手前からすぐ走り出す
function chart(){
 panel('chart',header('MARTELL WORLD','どの港へ行きますか？')+
 '<canvas id="atlas" width="760" height="580" aria-label="空環群島の海図"></canvas>'+
 ports.map((p,i)=>'<button class="option" data-port="'+i+'"><b>'+(i+1)+'</b><em>'+p.sell+'<span>'+p.name+'</span></em><i>すぐ行く</i></button>').join('')+
 '<button class="wide second" data-do="list">サービスを全部見る</button>');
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
 for(let b of (course&&path.length?path:plan({x:ship.x,z:ship.z})))c.lineTo(X(b.x),Y(b.z));
 c.lineTo(X(ports[chosen].x),Y(ports[chosen].z));c.stroke();c.setLineDash([]);
 c.textAlign='center';c.textBaseline='middle';c.font='bold 24px sans-serif';
 for(let i=0;i<ports.length;i++){
  let p=ports[i],x=X(p.x),y=Y(p.z);
  c.fillStyle=chosen===i?'#f15c2f':'#144866';c.beginPath();c.arc(x,y,23,0,TAU);c.fill();c.lineWidth=3;c.strokeStyle='white';c.stroke();c.fillStyle='white';c.fillText(String(i+1),x,y+2);
  c.strokeStyle='#cde8ed';c.lineWidth=6;c.strokeText(p.name,x,y-44);c.fillStyle='#063957';c.fillText(p.name,x,y-44)
 }
 c.save();c.translate(X(ship.x),Y(ship.z));c.rotate(phase==='intro'?0:ship.a);
 c.beginPath();c.moveTo(0,-22);c.lineTo(14,16);c.lineTo(0,10);c.lineTo(-14,16);c.closePath();c.fillStyle='#00283f';c.fill();c.strokeStyle='white';c.lineWidth=3;c.stroke();c.restore();
 c.fillStyle='#0d5567';c.fillText('N',697,53);c.beginPath();c.moveTo(698,80);c.lineTo(698,116);c.moveTo(686,93);c.lineTo(698,76);c.lineTo(710,93);c.strokeStyle='#0d5567';c.stroke()
 a.onclick=e=>{
  let b=a.getBoundingClientRect(),x=(e.clientX-b.left)*760/b.width,y=(e.clientY-b.top)*580/b.height;
  let i=ports.findIndex(p=>hypot(x-X(p.x),y-Y(p.z))<43);
  if(i>=0)fade(()=>jump(i))
 }
}
function dock(){const p=nearest();if(p&&phase==='play'){course=false;cruising=false;ship.speed=min(ship.speed,3);land(ports.indexOf(p))}}
const row=v=>'<button class="serve" data-ask="'+v.id+'"><b>'+v.name+'</b><span>'+v.line+'</span></button>';
// 港の案内。サービスを押すと、そのまま相談の文になる
function land(i){
 const p=ports[i];done[i]=true;
 // 港の大看板が、案内の横（縦画面では上）に見えるようにカメラを振る
 if(distance(p)<60){const q=lanePoint(i,1);gaze=atan2(p.x+32-sin(q.a)*13-ship.x,p.z+19-cos(q.a)*13-ship.z)+(w>h?.33:0)}
services.forEach((v,n)=>{if(v.port===i)seen[n]=true});save();spot=i;tell('port',p.shop);
 const next=[1,2,3].map(k=>(i+k)%4).find(k=>!done[k])??(i+1)%4;
 panel('arrive',header(p.name,p.place)+services.filter(v=>v.port===i).map(row).join('')+
 '<button class="wide second" data-jump="'+next+'">次の港へ：'+ports[next].sell+'</button>'+
 '<p class="links"><button data-do="close">海に戻る</button><a href="'+LINKS.room+p.shop+'" target="_blank" rel="noopener noreferrer">お店の中を見る</a></p>')
}
function list(){
 panel('list',header('SERVICE','相談できること')+ports.map((p,i)=>'<h3>'+p.place+'</h3>'+services.filter(v=>v.port===i).map(row).join('')).join(''))
}
// 相談の画面。状況を押すと文に入る。送る先は会社ごとに変わる
let wrote=false;
function consult(id){
 const v=services.find(v=>v.id===id),who=WHO[v.who];asked=[];wrote=false;spot=v.port;
 if(id==='drone'&&show>.2)gaze=atan2(ports[2].x-88-ship.x,ports[2].z+48-ship.z)+(w>h?.3:0);
 panel('consult',header(who.name,v.name)+'<p>'+v.line+'</p><div class="asks">'+v.asks.map((a,i)=>'<button data-tick="'+i+'" aria-pressed="false">'+a+'</button>').join('')+'</div>'+
 '<label for="msg">送る文</label><textarea id="msg" data-id="'+id+'" rows="7">'+letter(v)+'</textarea>'+
 (v.who==='u'?'<a class="wide primary send" data-copy="1" href="'+LINKS.line+'" target="_blank" rel="noopener noreferrer">文をコピーしてLINEを開く</a><a class="wide second send" data-copy="1" href="'+LINKS.form+'" target="_blank" rel="noopener noreferrer">文をコピーしてフォームを開く</a>'
  :'<a class="wide primary send" id="mailto" href="#">メールで送る</a><button class="wide second" data-do="copy">文をコピーする</button><p class="to">宛先　'+LINKS.mail+'</p>')+
 '<p id="told" role="status">'+who.note+'</p>'+
 '<p class="links"><button data-port-back="'+v.port+'">ほかのサービスを見る</button><button data-do="close">海に戻る</button></p>');
 mailto();$('msg').oninput=()=>{wrote=true;mailto()};tell('consult',id)
}
function mailto(){const a=$('mailto');if(a)a.href='mailto:'+LINKS.mail+'?subject='+encodeURIComponent('「'+services.find(v=>v.id===$('msg').dataset.id).name+'」の相談')+'&body='+encodeURIComponent($('msg').value)}
// LINEの画面が先に開くと、あとからのコピーは断られる。押した瞬間に、その場でコピーを終える
function copyText(ok){
 const text=$('msg').value,say=m=>{if($('told'))$('told').textContent=m},t=document.createElement('textarea'),back=document.activeElement;
 t.value=text;t.readOnly=true;t.setAttribute('aria-hidden','true');t.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text';
 $('sheet').append(t);t.select();t.setSelectionRange(0,text.length);
 let did=false;try{did=document.execCommand('copy')}catch{}
 t.remove();back?.focus?.({preventScroll:true});
 if(did)return say(ok);
 const fail=()=>say('コピーできませんでした。上の文を長押しして、コピーしてください');
 try{navigator.clipboard.writeText(text).then(()=>say(ok),fail)}catch{fail()}
}
function switchView(){cam=1-cam;ctx.clearRect(0,0,w,h);orbit=0;note(cam?'操縦席':'追尾カメラ',1.22)}
$('inside').onclick=e=>{
 const b=e.target.closest('button,a');if(!b)return;
 const d=b.dataset,again=()=>{if(modal==='help')how();else pause()};
 if(d.copy){copyText('文をコピーしました。開いた先の入力欄に貼りつけてください');tell('send',$('msg').dataset.id)}
 if(b.id==='mailto')tell('send',$('msg').dataset.id);
 if(d.wave){rough=+d.wave;save();again()}
 if(d.light!==undefined){evening=d.light==='1';save();if(!gpu)dusk=evening?1:0;if(phase==='intro'&&!gpu)poster();again()}
 if(d.cam!==undefined){if(cam!==+d.cam)switchView();again()}
 if(d.port!==undefined)fade(()=>jump(+d.port));
 if(d.jump!==undefined)fade(()=>jump(+d.jump));
 if(d.portBack!==undefined)land(+d.portBack);
 if(d.ask)consult(d.ask);
 if(d.tick!==undefined){
  const v=services.find(v=>v.id===$('msg').dataset.id),was=letter(v,asked),t=$('msg');
  asked=asked.includes(v.asks[d.tick])?asked.filter(a=>a!==v.asks[d.tick]):[...asked,v.asks[d.tick]];
  b.setAttribute('aria-pressed',asked.includes(v.asks[d.tick]));
  // 自分で書きかえた文は消さずに、状況の行だけを入れかえる
  const line=asked.length?'いまの状況：'+asked.join('、')+'\n':'';
  t.value=!wrote||t.value===was?letter(v,asked):/いまの状況：.*\n?/.test(t.value)?t.value.replace(/いまの状況：.*\n?/,line):t.value.replace(/\n*$/,'\n'+line);mailto()
 }
 if(d.do)({close:closePanel,how,list,reset:begin,home:()=>fade(home),chart,copy:()=>{copyText('文をコピーしました');tell('send',$('msg').dataset.id)}})[d.do]()
};
$('dismiss').onclick=closePanel;$('veil').onclick=e=>{if(e.target===$('veil'))closePanel()};
$('go').onclick=begin;$('ask').onclick=()=>{if(cardFor)consult(cardFor.id);else{const p=nearest();if(p)land(ports.indexOf(p));else list()}};$('aims').onclick=e=>{const b=e.target.closest('button');if(b)visit(+b.dataset.visit)};$('card').onclick=e=>{const b=e.target.closest('button');if(b)consult(b.dataset.ask)};$('route').onclick=()=>{course=!course;idle=9;if(course){cruising=true;plan()}note(course?'手を離すと、港への航路に戻ります':'自動航路を切りました。手を離すと、まっすぐ進みます',2.6)};$('stop').onclick=pause;$('help').onclick=how;$('mapOpen').onclick=chart;$('chart').onclick=chart;$('camera').onclick=switchView;$('dock').onclick=dock;
$('audio').onclick=()=>{
 sound=!sound;
 if(sound)startSound();else silence();
 $('audio').querySelector('use').setAttribute('href',sound?'#speaker':'#silent');
 $('audio').setAttribute('aria-label','効果音を'+(sound?'オフ':'オン'))
};
document.querySelectorAll('[data-hold]').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);holds.set(e.pointerId,b.dataset.hold);b.classList.add('down');if(b.dataset.hold==='brake')cruising=false;if(b.dataset.hold==='boost')cruising=true};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{holds.delete(e.pointerId);b.classList.remove('down')}
});
// 押したところを中心に、横へ動かした分だけ舵を切る。止まっているときは見回す
const surface=[$('gl'),canvas,$('pad')];
for(const el of surface){
 el.onpointerdown=e=>{
  if(phase!=='play'||modal||tracking)return;e.preventDefault();
  const pad=el.id==='pad',b=el.getBoundingClientRect(),look=!pad&&(e.button===2||!cruising&&abs(ship.speed)<1);
  tracking={id:e.pointerId,x:pad?b.left+b.width/2:e.clientX,a:orbit,look,reach:pad?b.width*.36:clip(70,130,innerWidth*.12)};
  el.setPointerCapture(e.pointerId);if(pad){cruising=true;stick=clip(-1,1,(e.clientX-tracking.x)/tracking.reach)}
 };
 el.onpointermove=e=>{
  if(!tracking||tracking.id!==e.pointerId)return;const d=e.clientX-tracking.x;
  if(tracking.look)orbit=clip(-PI,PI,tracking.a-d*4/innerWidth);
  else if(abs(d)>4||stick!==null)stick=clip(-1,1,d/tracking.reach)
 };
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(tracking&&tracking.id===e.pointerId){tracking=null;stick=null}};
 el.oncontextmenu=e=>e.preventDefault()
}
const tags=ports.map((p,i)=>{const b=document.createElement('button');b.hidden=true;b.append(p.sell,document.createElement('small'));b.onclick=()=>goTo(i);$('tags').append(b);return b});
const binding={a:'left',arrowleft:'left',d:'right',arrowright:'right',arrowup:'boost',w:'boost',arrowdown:'brake',s:'brake',' ':'brake'};
addEventListener('keydown',e=>{
 let k=e.key.toLowerCase();if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(k==='escape'){if(modal)closePanel();else if(phase==='play')pause();return}
 if(modal){if(k==='m'&&modal==='chart')closePanel();return}
 if(e.repeat)return;
 if(k==='m')chart();
 if(phase==='intro'){if(k==='enter'&&(e.target===document.body||e.target===$('go')))begin();return}
 if(binding[k]){e.preventDefault();keys.add(binding[k]);if(binding[k]==='brake')cruising=false;if(binding[k]==='boost')cruising=true}
 if(k==='c')switchView();if(k==='p')pause();if(k==='e')dock()
});
addEventListener('keyup',e=>keys.delete(binding[e.key.toLowerCase()]));
addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(phase==='play'&&!modal)pause();silence();clearInputs()}
});
addEventListener('resize',()=>{if(!loaded)return;resize();if(phase==='intro')poster();else{draw(0,false);ui()}});
async function init(){
 let skyReady=skyLoad();resize();recall();
 if(helmStart){rough=1.75;$('go').lastChild.textContent='操縦席で出航'}
 ripplesInit();buildWorld();pilot=launch();reset();await skyReady;dusk=evening?1:0;
 try{gpu=hardware()}catch(e){console.warn(e);gpu=null}
 if(!gpu){document.body.dataset.cpu=1;levels()}
 quality=gpu?1:clip(.48,1,min(.82,sqrt(590000/(innerWidth*innerHeight*devicePixelRatio**2))));w=0;resize();
 loaded=true;poster();restore();$('loading').hidden=true;requestAnimationFrame(loop)
}
// 相談文を書いている途中でページが新しくなっても、続きから書けるようにする
function restore(){
 const hot=window.claude?.hot;if(!hot)return;
 hot.snapshot?.(()=>({id:modal==='consult'?$('msg').dataset.id:'',text:modal==='consult'?$('msg').value:''}));
 hot.ready?.(d=>{const v=d&&services.find(v=>v.id===d.id);if(!v)return;jump(v.port);consult(v.id);$('msg').value=d.text;wrote=true;mailto()})
}
init().catch(e=>{$('loading').innerHTML='<p>海を読み込めませんでした</p><button class="glass" onclick="location.reload()">再読み込み</button>';console.error(e)});

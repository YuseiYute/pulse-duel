const colors=['#49f6ff','#ff5195'],tau=Math.PI*2;
const HALF=6; // 自機の当たり判定。見た目の立方体と同じ大きさ（一辺12）
const WARN=4; // 予告が出てから当たり判定が出るまでの拍数
const keys=new Set(),action=$('#action'),pause=$('#pause'),statusText=$('#state');
let players,mode='intro',time=0,lastBeat=-1,drag=null;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const views=Array.from(document.querySelectorAll('article'),createView);
function reset(){
 players=Array.from(document.querySelectorAll('article'),(el,id)=>({
  el,id,view:views[id],color:colors[id],x:270,y:275,
  hp:3,g:0,queued:0,immune:0,bullets:[],hazards:[],trail:[],events:[],think:0,dx:0,dy:0
 }));
 players.forEach(hud);
}
function hud(p){
 p.el.querySelector('.life').innerHTML='♥'.repeat(p.hp)+'<span class="lost">'+'♥'.repeat(3-p.hp)+'</span>';
 p.el.querySelectorAll('b').forEach((e,i)=>e.classList.toggle('on',i<p.g||p.queued>0));
}
function add(p,x,y,a,v,special=false){
 p.bullets.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a),special,r:special?7:5});
}
function spawn(p,n,stage){
 const local=n%stageLength;
 if(!stage.track.hits.includes(local%4))return;
 const v=51;
 if(stage.id===0){
  const x=270+Math.sin(local*.54)*180;
  for(let j=0;j<6;j++)add(p,x,-6,.21+2.72*j/5,v);
 }else if(stage.id===1){
  const right=local%4===2;
  for(let j=0;j<5;j++)add(p,right?546:-6,210+145*Math.cos(local*.7),(right?Math.PI:0)+2.3*(j/4-.5),v);
 }else if(stage.id===2){
  const x=270+Math.sin(local*.46)*165;
  for(let j=0;j<3;j++){
   add(p,x,-6,.6+.97*j,v);
   add(p,540-x,426,-.6-.97*j,v);
  }
 }else if(stage.id===3){
  const gap=5+4*Math.sin(local*.43);
  for(let j=0;j<11;j++)if(Math.abs(j-gap)>1.5)add(p,25+j*49,-6,Math.PI/2+.12*Math.sin(local),v);
 }else{
  const angle=local*tau/16;
  const scale=Math.max(Math.abs(Math.cos(angle)),Math.abs(Math.sin(angle)));
  const x=270+278*Math.cos(angle)/scale,y=210+218*Math.sin(angle)/scale;
  const aim=Math.atan2(210-y,270-x);
  for(let j=-1;j<=1;j++)add(p,x,y,aim+j*.42,v);
 }
}
// 画面内の攻撃。床に予告を出し、WARN拍後に初めて当たり判定が付く。
// 半分は自機の位置を狙い、残りは両者に同じ場所を使う。
function spawnField(p,n,stage,rnd){
 const local=n%stageLength;
 if(local%4||local>stageLength-WARN*2)return;
 const fire=n+WARN;
 const hazard=(kind,x,y,r,more)=>p.hazards.push({kind,x,y,r,born:n,fire,end:fire+.7,...more});
 const ghost=(x,y,a,v)=>{add(p,x,y,a,v);Object.assign(p.bullets.at(-1),{born:n,live:fire})};
 if(stage.id===0){
  hazard('beam',p.x,0,26,{dir:'v'});
  hazard('beam',30+(p.x+140+rnd[0]*200)%480,0,26,{dir:'v'});
 }else if(stage.id===1){
  hazard('beam',0,p.y,23,{dir:'h'});
  hazard('beam',0,30+(p.y+110+rnd[0]*140)%360,23,{dir:'h'});
 }else if(stage.id===2){
  hazard('blast',p.x,p.y,42,{burst:6});
  hazard('blast',70+rnd[0]*400,70+rnd[1]*280,42,{burst:6});
 }else if(stage.id===3){
  hazard('drop',p.x,p.y,27);
  for(let i=0;i<5;i++)hazard('drop',50+(i%3)*165+rnd[i]*110,60+(i%2)*170+rnd[5-i]*120,27);
 }else{
  for(let i=0;i<10;i++){const a=i*tau/10+rnd[0];ghost(270+100*Math.cos(a),210+100*Math.sin(a),a+1.2,40)}
  hazard('blast',p.x,p.y,34);
 }
}
function onBeat(n){
 const stage=stageAt(n);
 if(n%stageLength===0)showStage(n);
 const rnd=Array.from({length:6},Math.random);
 for(let p of players){
  if(n%stageLength===0)p.bullets=p.bullets.filter(b=>b.special);
  spawn(p,n,stage);spawnField(p,n,stage,rnd);
  for(let h of p.hazards)if(h.burst&&h.fire===n)for(let j=0;j<h.burst;j++)add(p,h.x,h.y,(j+.5)*tau/h.burst,44);
  if(p.queued){
   let q=players[1-p.id],x=clamp(q.x,60,480),y=q.y>210?-9:429;
   for(let j=-5;j<=5;j++)add(q,x,y,(y<0?1:-1)*Math.PI/2+j*.14,78,true);
   p.queued--;hud(p);eventFx(p,'SEND »');eventFx(q,'! INCOMING',p.color);
   tone(audio.currentTime,'triangle',p.id?520:260,.32,.32,p.id?130:1040);
  }
 }
}
function eventFx(p,text,color=p.color){p.events.push({text,color,t:time,x:p.x,y:p.y})}
// 自機の四角から攻撃範囲の縁までの距離。負なら重なっている。
function gapTo(h,x,y){
 if(h.kind==='beam')return Math.abs(h.dir==='v'?x-h.x:y-h.y)-h.r-HALF;
 return Math.hypot(Math.max(0,Math.abs(x-h.x)-HALF),Math.max(0,Math.abs(y-h.y)-HALF))-h.r;
}
function hurt(p){
 p.hp--;p.immune=time+5;eventFx(p,'−1','#ff5454');hud(p);
 tone(audio.currentTime,'sawtooth',175,.38,.23,32);
}
function graze(p){
 p.g++;eventFx(p,'+1');
 if(!p.id)tone(audio.currentTime,'sine',600+p.g*115,.12,.125);
 if(p.g===4){p.g=0;p.queued++}hud(p);
}
// Sample reachable paths. Reconsider only after a short reaction delay.
function pilot(p,dt){
 p.think-=dt;if(p.think>0)return;
 p.think=.40+Math.random()*.22;
 let best=-Infinity;
 for(let i=0;i<=16;i++){
  let dx=i===16?0:Math.cos(i*tau/16),dy=i===16?0:Math.sin(i*tau/16);
  let score=Math.random()*6-(i===16?0:1);
  for(let t of [.2,.42,.64,.86]){
   let x=p.x+dx*92*t,y=p.y+dy*92*t;
   score-=Math.hypot(x-270,y-210)*.005;
   if(x<18||x>522||y<18||y>402)score-=10;
   for(let h of p.hazards){
    if(h.fire>time+3||time+t>h.end)continue;
    const gap=gapTo(h,x,y);
    if(gap<5)score-=14-gap*.5;
   }
   for(let b of p.bullets){
    if(b.live>time+t)continue;
    const s=b.live>time?t-(b.live-time):t;
    let d=Math.hypot(x-b.x-b.vx*s,y-b.y-b.vy*s);
    if(d<17)score-=(18-d)*2;
    else if(d<29&&!b.grazed)score+=.65;
   }
  }
  if(score>best){best=score;p.dx=dx;p.dy=dy}
 }
}
function move(p,dt){
 if(p.id)pilot(p,dt);
 else{
  const down=(a,b)=>Number(keys.has(a)||keys.has(b));
  let x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),y=down('KeyS','ArrowDown')-down('KeyW','ArrowUp');
  if(drag){x=drag.x-p.x;y=drag.y-p.y}
  let len=Math.max(drag?dt*108:1,Math.hypot(x,y),.001);
  p.dx=x/len;p.dy=y/len;
 }
 p.x=clamp(p.x+p.dx*dt*(p.id?92:108),14,526);p.y=clamp(p.y+p.dy*dt*(p.id?92:108),14,406);
 if(!p.trail.length||time-p.trail.at(-1).t>.035)p.trail.push({x:p.x,y:p.y,t:time});
 p.trail=p.trail.filter(a=>time-a.t<.45);
 p.bullets=p.bullets.filter(b=>{
  if(b.live>time)return true; // 予告中は動かず、当たり判定もない
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  const dx=Math.abs(p.x-b.x),dy=Math.abs(p.y-b.y),dist=Math.hypot(dx,dy);
  if(time<p.immune){if(dist<31)b.grazed=true}
  else if(Math.hypot(Math.max(0,dx-HALF),Math.max(0,dy-HALF))<b.r){hurt(p);return false}
  else if(dist<31&&!b.grazed&&dist>=b.prev){b.grazed=true;graze(p)}
  b.prev=dist;return b.x>=-12&&b.x<=552&&b.y>=-12&&b.y<=432;
 });
 p.hazards=p.hazards.filter(h=>{
  if(time>=h.fire&&time<h.end){
   const gap=gapTo(h,p.x,p.y);
   if(time<p.immune)h.spent=true;
   else if(gap<0){hurt(p);h.spent=true}
   else if(gap<18)h.near=true;
  }else if(time>=h.end&&h.near&&!h.spent){h.spent=true;graze(p)}
  return time<h.end+.35;
 });
 p.events=p.events.filter(e=>time-e.t<1.3);
}
function start(){
 if(mode==='paused'){audio.resume();mode='play'}
 else{reset();initMusic();mode='play';time=-4.2;lastBeat=-1}
 pause.hidden=false;action.hidden=true;statusText.hidden=true;keys.clear();drag=null;
}
function stop(){
 if(mode!=='play')return;
 mode='paused';audio.suspend();action.hidden=false;action.textContent='▶　再開';pause.hidden=true;
}
function finish(){
 stopMusic();mode='end';pause.hidden=true;action.hidden=false;action.textContent='↻　もう一度';
 const win=players[0].hp-players[1].hp;
 statusText.hidden=false;statusText.textContent=win===0?'DRAW':win>0?'YOU WIN':'YOU LOSE';
 statusText.style.color=win===0?'white':colors[win>0?0:1];
 (win>0?[440,554,659,880]:[440,370,294,220]).forEach((f,i)=>tone(audio.currentTime+i*.13,'triangle',f,.5,.4));
}
action.onclick=start;pause.onclick=stop;
window.onkeydown=e=>{
 if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
 keys.add(e.code);if(e.repeat)return;
 if(e.code==='Escape'||e.code==='KeyP')mode==='paused'?start():stop();
 if(e.code==='Space'&&mode!=='play')start();
};
window.onkeyup=e=>keys.delete(e.code);window.onblur=stop;
const field=$('.field');
field.onpointerdown=e=>{if(mode==='play'){field.setPointerCapture(e.pointerId);drag={x:players[0].x,y:players[0].y,sx:e.clientX,sy:e.clientY}}};
field.onpointermove=e=>{if(drag){
 const from=floorPoint(views[0],drag.sx,drag.sy),to=floorPoint(views[0],e.clientX,e.clientY);
 if(from&&to){drag.x=clamp(drag.x+to.x-from.x,14,526);drag.y=clamp(drag.y+to.y-from.y,14,406)}
 drag.sx=e.clientX;drag.sy=e.clientY;
}};
field.onlostpointercapture=()=>drag=null;
function frame(ms){
 if(mode==='play'){
  score();let target=beatsAt(audio.currentTime-zero);
  while(time<target){
   let dt=Math.min(.025,target-time);time+=dt;
   if(time<0)continue;
   if(Math.floor(time)>lastBeat)onBeat(++lastBeat);
   players.forEach(p=>move(p,dt));
   if(players.some(p=>p.hp===0)){finish();break}
  }
 }
 let clock=mode==='intro'?ms/1000*tempo(0)/60:time;
 if(analyser)analyser.getByteFrequencyData(levels);
 players.forEach(p=>render(p,clock));
 const w=$('#wave').getContext('2d');w.clearRect(0,0,72,32);
 for(let i=0;i<18;i++){
  const bin=Math.round(1.39**i);
  const h=mode==='intro'?4+Math.abs(Math.sin(i*73+clock*1.7))*24:
   mode==='play'?2+28*(levels[bin]/255)**1.7:2;
  w.fillStyle=colors[+(i>8)];w.fillRect(i*4,16-h/2,2.5,h)
 }
 requestAnimationFrame(frame)
}
reset();requestAnimationFrame(frame);

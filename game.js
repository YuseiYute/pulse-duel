const colors=['#49f6ff','#ff5195'],gold='#ffb13b',tau=Math.PI*2;
const keys=new Set(),action=$('#action'),pause=$('#pause'),statusText=$('#state');
let players,mode='intro',time=0,lastBeat=-1,drag=null;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function reset(){
 players=Array.from(document.querySelectorAll('article'),(el,id)=>({
  el,id,c:el.querySelector('canvas').getContext('2d'),color:colors[id],x:270,y:275,
  hp:3,g:0,queued:0,immune:0,bullets:[],trail:[],events:[],think:0,dx:0,dy:0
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
  for(let j=0;j<8;j++)add(p,x,-6,.21+2.72*j/7,v);
 }else if(stage.id===1){
  const right=local%4===2;
  for(let j=0;j<7;j++)add(p,right?546:-6,210+145*Math.cos(local*.7),(right?Math.PI:0)+2.3*(j/6-.5),v);
 }else if(stage.id===2){
  const x=270+Math.sin(local*.46)*165;
  for(let j=0;j<4;j++){
   add(p,x,-6,.6+.65*j,v);
   add(p,540-x,426,-.6-.65*j,v);
  }
 }else if(stage.id===3){
  const gap=5+4*Math.sin(local*.43);
  for(let j=0;j<11;j++)if(Math.abs(j-gap)>1.5)add(p,25+j*49,-6,Math.PI/2+.12*Math.sin(local),v);
 }else{
  const angle=local*tau/16;
  const scale=Math.max(Math.abs(Math.cos(angle)),Math.abs(Math.sin(angle)));
  const x=270+278*Math.cos(angle)/scale,y=210+218*Math.sin(angle)/scale;
  const aim=Math.atan2(210-y,270-x);
  for(let j=-2;j<=2;j++)add(p,x,y,aim+j*.28,v);
 }
}
function onBeat(n){
 const stage=stageAt(n);
 if(n%stageLength===0)showStage(n);
 for(let p of players){
  if(n%stageLength===0)p.bullets=p.bullets.filter(b=>b.special);
  spawn(p,n,stage);
  if(p.queued){
   let q=players[1-p.id],x=clamp(q.x,60,480),y=q.y>210?-9:429;
   for(let j=-5;j<=5;j++)add(q,x,y,(y<0?1:-1)*Math.PI/2+j*.14,78,true);
   p.queued--;hud(p);eventFx(p,'SEND »');eventFx(q,'! INCOMING',p.color);
   tone(audio.currentTime,'triangle',p.id?520:260,.32,.32,p.id?130:1040);
  }
 }
}
function eventFx(p,text,color=p.color){p.events.push({text,color,t:time,x:p.x,y:p.y})}
// Sample reachable paths. Reconsider only after a short reaction delay.
function pilot(p,dt){
 p.think-=dt;if(p.think>0)return;
 p.think=.40+Math.random()*.22;
 let best=-Infinity;
 for(let i=0;i<=16;i++){
  let dx=i===16?0:Math.cos(i*tau/16),dy=i===16?0:Math.sin(i*tau/16);
  let score=Math.random()*6-(i===16?0:1);
  for(let t of [.22,.45,.68]){
   let x=p.x+dx*92*t,y=p.y+dy*92*t;
   score-=Math.hypot(x-270,y-210)*.005;
   if(x<18||x>522||y<18||y>402)score-=10;
   for(let b of p.bullets){
    let d=Math.hypot(x-b.x-b.vx*t,y-b.y-b.vy*t);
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
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  let dist=Math.hypot(p.x-b.x,p.y-b.y);
  if(time<p.immune&&dist<31)b.grazed=true;
  if(time>=p.immune){
   if(dist<b.r+5){
    p.hp--;p.immune=time+5;eventFx(p,'−1','#ff5454');hud(p);
    tone(audio.currentTime,'sawtooth',175,.38,.23,32);return false;
   }
   if(dist<31&&!b.grazed&&dist>=b.prev){
    b.grazed=true;p.g++;eventFx(p,'+1');
    if(!p.id)tone(audio.currentTime,'sine',600+p.g*115,.12,.125);
    if(p.g===4){p.g=0;p.queued++}hud(p);
   }
  }
  b.prev=dist;return b.x>=-12&&b.x<=552&&b.y>=-12&&b.y<=432;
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
 let scale=540/field.getBoundingClientRect().width;
 drag.x=clamp(drag.x+(e.clientX-drag.sx)*scale,14,526);drag.y=clamp(drag.y+(e.clientY-drag.sy)*scale,14,406);
 drag.sx=e.clientX;drag.sy=e.clientY;
}};
field.onlostpointercapture=()=>drag=null;
function draw(p,clock){
 const c=p.c,col=p.color,intro=mode==='intro',pulse=1-(clock%1+1)%1;
 c.setTransform(2,0,0,2,0,0);
 function circle(x,y,r,color,stroke=false){
  c.beginPath();c.arc(x,y,r,0,tau);if(stroke){c.strokeStyle=color;c.stroke()}else{c.fillStyle=color;c.fill()}
 }
 let bg=c.createRadialGradient(270,210,0,270,210,330);
 bg.addColorStop(0,p.id?'#27122e':'#0b283e');bg.addColorStop(1,'#070b1c');c.fillStyle=bg;c.fillRect(0,0,540,420);
 c.lineWidth=.6;c.strokeStyle=col+'16';c.beginPath();
 for(let x=0;x<=540;x+=30){c.moveTo(x,0);c.lineTo(x,420)}
 for(let y=0;y<=420;y+=30){c.moveTo(0,y);c.lineTo(540,y)}
 c.stroke();
 for(let i=0;i<125;i++)circle((i*197.32)%540,(i*i*32.71+clock*3+440)%420,i%4===0?1:.55,'#d0eeff66');
 c.lineWidth=2;
 for(let x of [10,530])for(let y of [10,410]){
  c.strokeStyle=col;c.beginPath();c.moveTo(x+Math.sign(270-x)*19,y);c.lineTo(x,y);c.lineTo(x,y+Math.sign(210-y)*19);c.stroke()
 }
 function orb(x,y,r,special,angle){
  let color=special?colors[1-p.id]:gold;
  c.save();c.translate(x,y);c.rotate(angle);
  c.fillStyle=color+'25';c.beginPath();c.moveTo(0,-r);c.lineTo(-r*3.4,0);c.lineTo(0,r);c.fill();
  c.shadowColor=color;c.shadowBlur=13;c.fillStyle=color;
  if(special){c.rotate(Math.PI/4);c.fillRect(-r*.77,-r*.77,r*1.54,r*1.54)}
  else circle(0,0,r,color);
  c.shadowBlur=0;circle(0,0,r*.55,'#fff9da');c.restore()
 }
 if(intro){
  for(let i=0;i<6;i++)for(let j=0;j<15;j++){
   let a=i*tau/6+j*.081+clock*.048,r=72+14*j;
   orb(270+Math.cos(a)*r,205+Math.sin(a)*r,4.7+j%3*.45,i%3===1,a+.9)
  }
 }else for(let b of p.bullets)orb(b.x,b.y,b.r,b.special,Math.atan2(b.vy,b.vx));
 for(let a of p.trail)circle(a.x,a.y,7*(1-(time-a.t)/.46),col+'50');
 let x=intro?270:p.x,y=intro?205:p.y;
 c.save();c.translate(x,y);if(intro)c.scale(1.55,1.55);
 if(time<p.immune&&mode==='play')c.globalAlpha=.45+.5*Math.abs(Math.sin(time*10));
 c.lineWidth=1;circle(0,0,31,col+'72',true);circle(0,0,21+pulse*9,col+'45',true);
 c.rotate(p.dx*.28);c.shadowColor=col;c.shadowBlur=20;
 function poly(points,fill){
  c.fillStyle=fill;c.beginPath();for(let [a,b] of points)c.lineTo(a,b);c.closePath();c.fill()
 }
 poly([[-5,10],[0,22+pulse*8],[5,10]],col);
 poly([[0,-19],[16,15],[0,9],[-16,15]],col);c.shadowBlur=0;
 poly([[0,-12],[9,10],[0,6],[-9,10]],'#12152c');circle(0,0,4.6,'white');c.restore();
 if(p.immune-time>4.55){c.fillStyle='#ff325c2a';c.fillRect(0,0,540,420)}
 c.textAlign='center';c.font='bold 17px Arial';
 for(let e of p.events){
  c.globalAlpha=Math.min(1,(1.3-time+e.t)*2);c.fillStyle=e.color;
  if(e.text==='+1'||e.text==='−1')c.fillText(e.text,e.x,Math.max(22,e.y-25-(time-e.t)*22));
  else c.fillText(e.text,270,35);
 }
 c.globalAlpha=1;
 if(mode==='paused'||mode==='end'||time<0&&mode==='play'){
  c.fillStyle='#0609189f';c.fillRect(0,0,540,420);c.fillStyle=col;c.font='italic 1000 52px Arial';
  c.fillText(mode==='paused'?'PAUSE':mode==='end'?(p.hp?'WIN':players[1-p.id].hp?'LOSE':'DRAW'):time< -3?'READY':Math.ceil(-time),270,226);
 }
}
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
 players.forEach(p=>draw(p,clock));
 const w=$('#wave').getContext('2d');w.clearRect(0,0,72,32);
 if(analyser)analyser.getByteFrequencyData(levels);
 for(let i=0;i<18;i++){
  const bin=Math.round(1.39**i);
  const h=mode==='intro'?4+Math.abs(Math.sin(i*73+clock*1.7))*24:
   mode==='play'?2+28*(levels[bin]/255)**1.7:2;
  w.fillStyle=colors[+(i>8)];w.fillRect(i*4,16-h/2,2.5,h)
 }
 requestAnimationFrame(frame)
}
reset();requestAnimationFrame(frame);

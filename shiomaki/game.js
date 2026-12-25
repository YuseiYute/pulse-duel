// 潮まき日和：進行・判定・音。時刻はすべて「耳に届いている曲の位置」を基準にする。
const BPM=120,BEAT=60/BPM;                // 本番も練習も120BPM（実測済み。どちらも1拍目は0秒）
const GOOD=.055,OK=.115,EARLY=.19;        // 判定の幅（秒）。EARLY より手前なら空振り
const $=id=>document.getElementById(id);

// 合図の型。数字は合図の先頭からの拍。「トン」の1拍あとに必ず最初の「まく」が来る。
const CUE={
  S:{scoop:[0],ready:[1],hit:[2]},
  D:{scoop:[0,.5],ready:[1],hit:[2,2.5]},
  T:{scoop:[0,.5,1],ready:[1],hit:[2,2.5,3]},
  U:{scoop:[0],ready:[.5],hit:[1.5]},
};
// 1文字＝1小節。小文字=お手本 S=1回 D=2回 T=3回 U=早まき W=早まき2連 H=3拍目から始めて次の小節頭でまく .=休み
const CHART=[
  'ss','SSSSSS',            // 0–16秒  覚える
  'SSSDSSSD',               // 16–32秒 2回まき
  'SDSDUSU.','H',           // 32–50秒 早まき。48秒で曲が止まり、50秒の一発に合わせる
  '.USUDS','H',             // 50–64秒 もう一度止まって64秒の一発
  '.TDTUDTW',               // 64–80秒 3回まき
  'SUSUSDSH',               // 80–96秒 静かな場面
  '.TWDTWTDWH.',            // 96–118秒 仕上げ。最後は116秒の頭
].join('');
const PRACTICE=['.sSSSS','.dDDDD','.tTTTT','.uUUUU','.'].join(''); // 50秒。各段は 説明→お手本→自分で4回
const STEPS=['練習1「1回まき」','練習2「2回まき」','練習3「3回まき」','練習4「早まき」','つぎは 本番！'];
const FIRST={S:'「トン」の次の拍で まく！',D:'「ちゃちゃ・トン」は 2回まく！',U:'間がつまったら 早まき！',T:'「ちゃちゃちゃ」は 3回まく！'};

function build(chart,practice){
 const events=[],notes=[],pages=[],seen={};let step=0;
 [...chart].forEach((c,bar)=>{
  const put=(type,at,auto,page)=>{const q=CUE[type];
    if(page)pages.push({at,slots:Array(8).fill(null)});const p=pages[pages.length-1],slot=b=>Math.round((at+b-p.at)*2);
    q.scoop.forEach((b,i)=>{events.push({at:at+b,kind:'scoop',n:i});p.slots[slot(b)]='scoop'});
    q.ready.forEach(b=>{events.push({at:at+b,kind:'ready',n:q.scoop.length});p.slots[slot(b)]='ready'});
    q.hit.forEach((b,j)=>{const n={at:at+b,j,auto,page:p,slot:slot(b),from:at};notes.push(n);p.slots[n.slot]='hit'});
    let hint='';if(auto)hint=practice?'お手本：よく見て、よく聞いて':'お手本：ちゃぽん・トン・まく！';else if((seen[type]=(seen[type]||0)+1)<=2||practice)hint=FIRST[type];
    events.push({at:at-.5,kind:'hint',text:hint})};
  const b=bar*4;
  if(c==='.'){if(practice&&STEPS[step])events.push({at:b-.5,kind:'hint',text:STEPS[step++]});return}
  if(c>='a')put(c.toUpperCase(),b,true,true);else if(c==='H')put('S',b+2,false,true);
  else if(c==='W'){put('U',b,false,true);put('U',b+2,false,false)}
  else put(c,b,false,true)});
 events.sort((a,b)=>a.at-b.at);
 return{events,notes,pages,practice,beats:chart.length*4,total:notes.filter(n=>!n.auto).length}}
const MAIN=build(CHART,false),DRILL=build(PRACTICE,true);
let stage=MAIN;

// ---- 音 ----
if(navigator.audioSession)navigator.audioSession.type='playback'; // iPhoneの消音スイッチが入っていても鳴らす
let ctx,src,master,noiseBuf,startAt=0,playing=false,ei=0,score,lastBeat=0;
const songGain=.72;
async function loadAudio(){ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
  const decode=b64=>{const raw=atob(b64),a=new Uint8Array(raw.length);for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(i);return ctx.decodeAudioData(a.buffer)};
  [MAIN.song,DRILL.song]=await Promise.all([decode(SONG_B64),decode(PRACTICE_B64)]);
  noiseBuf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
function tone(t,f0,f1,len,vol,type='sine'){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+len);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.003);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(master);o.start(t);o.stop(t+len+.02)}
function hiss(t,f0,f1,len,vol,q=1){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noiseBuf;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+len);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.005);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(f).connect(g).connect(master);s.start(t,Math.random()*.5);s.stop(t+len+.02)}
const sfx={
  scoop:(t,n)=>{tone(t,420+n*110,980+n*160,.11,.55);hiss(t,1400,700,.1,.35)},
  ready:t=>{tone(t,1250,1180,.09,.5,'triangle');tone(t,2300,2200,.05,.28,'square');hiss(t,3200,2600,.03,.5,3)},
  good:t=>{hiss(t,900,5200,.3,.95,.7);tone(t,190,70,.13,.7);tone(t+.02,1760,1760,.22,.16,'triangle');tone(t+.07,2637,2637,.28,.14,'triangle')},
  ok:t=>{hiss(t,900,400,.16,.6)},
  miss:t=>{tone(t,210,95,.2,.4,'square')},
};
// perfMs（画面側の時計）を、耳に届いている曲の秒数へ直す
function songTime(perfMs=performance.now()){
  const safe=ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0)+(perfMs-performance.now())/1000;
  const s=ctx.getOutputTimestamp?.();if(!s||!s.performanceTime)return safe-startAt;
  const t=s.contextTime+(perfMs-s.performanceTime)/1000;return (Math.abs(t-safe)<.15?t:safe)-startAt}

// ---- 画面の部品 ----
document.querySelectorAll('[data-icon]').forEach(i=>i.src=Scene.icons[i.dataset.icon]);
const slots=Array.from({length:8},()=>{const d=document.createElement('div');d.className='slot';const i=new Image();i.hidden=true;d.append(i);$('bar').append(d);return{d,i,v:null}});
function drawBar(beat){
  let p=null;for(const q of stage.pages){if(q.at-.5<=beat)p=q;else break}
  if(p&&beat>=p.at+4)p=null;const now=p?Math.floor((beat-p.at)*2+.02):-1;
  slots.forEach((s,k)=>{const v=p?p.slots[k]:null;if(s.v!==v){s.v=v;s.i.hidden=!v;if(v)s.i.src=Scene.icons[v];s.d.classList.toggle('hit',v==='hit')}s.d.classList.toggle('now',k===now)})}
function say(text,color){const e=$('judge');e.textContent=text;e.style.color=color;e.classList.remove('show');void e.offsetWidth;e.classList.add('show')}

// ---- 判定 ----
function settle(n,kind,diff=0){n.done=true;n.page.slots[n.slot]=kind;
  if(kind==='miss'){Scene.pose('slip');Scene.splash('miss');Scene.shakeNow();sfx.miss(ctx.currentTime);say(diff<0?'はやい！':'ミス…','#ff5555')}
  else{Scene.pose('throw',.09);Scene.splash(kind,n.j);sfx[kind](ctx.currentTime);if(kind==='good')Scene.cheerNow();
    say(n.auto?'まく！':kind==='good'?'ぴったり！':diff<0?'おしい（はやい）':'おしい（おそい）',kind==='good'?'#ffff55':'#ffffff')}
  if(!n.auto){score[kind]++;if(kind!=='miss')score.diffs.push(diff);$('level').textContent=score.good*2+score.ok}}
function press(perfMs){if(!playing||!startAt)return;if(ctx.state!=='running'){ctx.resume();return}const t=songTime(perfMs);if(t<-EARLY)return;let best=null,bd=9;
  for(const n of stage.notes){if(n.done||n.auto)continue;const d=t-n.at*BEAT;if(Math.abs(d)<Math.abs(bd)){best=n;bd=d}if(d<-1)break}
  const a=Math.abs(bd);if(best&&a<=OK)settle(best,a<=GOOD?'good':'ok',bd);
  else if(best&&bd<0&&a<=EARLY)settle(best,'miss',bd);
  else{score.stray++;Scene.pose('empty',.09);hissSoft()}}
const hissSoft=()=>hiss(ctx.currentTime,700,1500,.1,.18);

// ---- 進行 ----
async function begin(next){if(playing||!next.song)return;playing=true;startAt=0;await ctx.resume();const wait=stage.practice&&!next.practice?2:.8;stage=next;
  $('title').hidden=$('result').hidden=true;$('hud').hidden=false;$('skip').hidden=!stage.practice;document.activeElement?.blur();
  score={good:0,ok:0,miss:0,stray:0,diffs:[]};ei=0;$('level').textContent='0';$('hint').textContent=stage.practice?'':'本番！';
  stage.notes.forEach(n=>{n.done=false;n.page.slots[n.slot]='hit'});Scene.reset();
  master=ctx.createGain();master.connect(ctx.destination);src=ctx.createBufferSource();src.buffer=stage.song;const g=ctx.createGain();g.gain.value=songGain;src.connect(g).connect(master);
  startAt=ctx.currentTime+wait;src.start(startAt);
  // 合図の音は曲と同じ時計で先に予約する。だから画面が重くなっても音はずれない
  for(const e of stage.events)if(sfx[e.kind])sfx[e.kind](startAt+e.at*BEAT,e.n)}
// 練習を終える（最後まで来たとき・スキップしたとき）。予約済みの音ごと止めて本番へ
function toMain(){if(!playing||!stage.practice)return;src.stop();master.disconnect();playing=false;Scene.cues([]);begin(MAIN)}
function finish(){if(stage.practice)return toMain();playing=false;Scene.cues([]);$('hud').hidden=true;$('result').hidden=false;
  const p=Math.max(0,(score.good+score.ok*.5-score.stray*.25)/stage.total),avg=score.diffs.length?score.diffs.reduce((a,b)=>a+b,0)/score.diffs.length*1000:0;
  const [r,c]=p>=.8?['極上の塩','親方「浜の風まで味方につけたな！」']:p>=.55?['ふつうの塩','親方「わるくない。トンの次をねらえ」']:['もう一汲み','親方「あわてるな。まず音を聞け」'];
  $('rank').textContent=r;$('comment').textContent=c;
  $('detail').innerHTML=`ぴったり ${score.good}　おしい ${score.ok}　ミス ${score.miss}　空振り ${score.stray}<br>`+(!score.diffs.length?'':Math.abs(avg)<12?'くせ：ほぼ真ん中':`くせ：平均 ${Math.abs(avg).toFixed(0)}ミリ秒 ${avg<0?'はやい':'おそい'}`)}
function frame(){requestAnimationFrame(frame);
  if(!playing||!startAt){Scene.render(performance.now()/1000/BEAT,.35);return}
  const t=songTime(),beat=t/BEAT,{events,notes,beats}=stage;
  while(ei<events.length&&events[ei].at<=beat){const e=events[ei++];
    if(e.kind==='scoop'){Scene.pose('scoop',.1);Scene.splash('scoop')}
    else if(e.kind==='ready'){Scene.pose('ready',.13);Scene.clapNow()}
    else $('hint').textContent=e.text}
  for(const n of notes){if(n.done)continue;const d=t-n.at*BEAT;if(d<-1)break;if(n.auto){if(d>=0)settle(n,'good')}else if(d>OK+.05)settle(n,'miss',d)}
  Scene.cues(notes.filter(n=>!n.done&&beat>=n.from&&n.at-beat<=3).map(n=>({j:n.j,beats:n.at-beat})));
  drawBar(beat);$('xp').firstElementChild.style.width=Math.min(100,Math.max(0,beat/beats*100))+'%';
  Scene.render(beat,stage.practice?0:Math.min(1,Math.max(0,beat/beats)));
  if(t>=beats*BEAT+(stage.practice?0:.2))finish()}

addEventListener('pointerdown',e=>{if(playing&&e.button===0)press(e.timeStamp)});
addEventListener('keydown',e=>{if(e.key!=='Enter'||e.repeat)return;e.preventDefault();if(playing)press(e.timeStamp);else begin(stage===MAIN&&score?MAIN:DRILL)});
$('start').onclick=()=>begin(DRILL);$('retry').onclick=()=>begin(MAIN);
$('skip').addEventListener('pointerdown',e=>e.stopPropagation());$('skip').onclick=toMain; // スキップのタップを「まく」と数えない
document.addEventListener('visibilitychange',()=>{if(playing)document.hidden?ctx.suspend():ctx.resume()});
frame();
loadAudio().then(()=>{$('start').disabled=false;$('start').textContent='はじめる'}).catch(e=>{console.error(e);$('start').textContent='音楽を読みこめませんでした'});

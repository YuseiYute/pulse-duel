const $=q=>document.querySelector(q);
const tracks=[
 {name:'VOLTAGE RUN',hits:[0,2]},
 {name:'SIDEWINDER',hits:[0,2]},
 {name:'TWIN NOVA',hits:[0,2]},
 {name:'RAIN CODE',hits:[0,3]},
 {name:'ORBIT SHIFT',hits:[0,1,3]}
];
const stageLength=16,lapLength=stageLength*tracks.length;
const tempo=lap=>144+8*lap;
let laps=[];
function lapAt(index){
 while(laps.length<=index){
  const prev=laps.at(-1),order=tracks.map((_,i)=>i);
  do{
   for(let i=order.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
   }
  }while(prev&&order[0]===prev.order.at(-1));
  laps.push({order,start:prev?prev.start+lapLength*prev.beat:0,beat:60/tempo(laps.length)});
 }
 return laps[index];
}
function stageAt(n){
 const lap=Math.max(0,Math.floor(n/lapLength)),slot=Math.floor(Math.max(0,n)%lapLength/stageLength);
 const id=lapAt(lap).order[slot];
 return {lap,slot,id,track:tracks[id]};
}
function showStage(n){
 const {lap,slot,track}=stageAt(n);
 $('#title').textContent=track.name;
 $('#position').textContent=(lap+1)+'周目 ・ '+(slot+1)+'/5 ・ '+tempo(lap)+' BPM';
}
// The scheduler can cross a tempo boundary before the display does.
function secondsAt(n){
 const index=Math.max(0,Math.floor(n/lapLength)),lap=lapAt(index);
 return lap.start+(n-index*lapLength)*lap.beat;
}
function beatsAt(seconds){
 let i=Math.max(0,Math.floor(lastBeat/lapLength)),lap=lapAt(i);
 while(seconds>=lap.start+lapLength*lap.beat)lap=lapAt(++i);
 return i*lapLength+(seconds-lap.start)/lap.beat;
}
let audio,out,zero,step,muted=false,analyser,levels;
const stems=[],playing=new Set();
function initMusic(){
 if(!audio){
  audio=new AudioContext();
  out=audio.createGain();out.gain.value=muted?0:.78;
  const limiter=audio.createDynamicsCompressor();
  analyser=audio.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.68;
  levels=new Uint8Array(analyser.frequencyBinCount);
  out.connect(limiter);limiter.connect(analyser);analyser.connect(audio.destination);
  // Decode during the four count-in beats. Embedded audio also works on file://.
  for(const [i,data] of aceMix.entries()){
   const bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0));
   audio.decodeAudioData(bytes.buffer).then(buffer=>stems[i]=buffer).catch(console.error);
  }
 }
 laps=[];showStage(0);audio.resume();zero=audio.currentTime+.08+secondsAt(4);step=-4;
}
function tone(t,type,f,d,v,end){
 const g=audio.createGain(),s=audio.createOscillator();
 s.type=type;s.frequency.setValueAtTime(f,t);
 if(end)s.frequency.exponentialRampToValueAtTime(end,t+d*.8);
 s.connect(g);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 g.connect(out);s.start(t);s.stop(t+d);
}
function stopMusic(){
 const now=audio.currentTime;
 for(const {source,gain} of playing){
  gain.cancelScheduledValues(now);gain.setTargetAtTime(0,now,.018);source.stop(now+.1);
 }
 playing.clear();
}
function score(){
 while(zero+secondsAt(step)<audio.currentTime+.2){
  const t=zero+secondsAt(step);
  if(step<0){
   if(t>=audio.currentTime-.02)tone(t,'sine',step===-1?1320:880,.15,.35);
   step++;continue;
  }
  const {id}=stageAt(step),buffer=stems[id];
  if(!buffer)return;
  step+=stageLength;
  const end=zero+secondsAt(step),start=Math.max(t,audio.currentTime);
  if(start>=end)continue;
  const source=audio.createBufferSource(),channel=audio.createGain(),gain=channel.gain;
  source.buffer=buffer;
  const rate=buffer.duration/(end-t);
  source.playbackRate.value=rate;
  gain.setValueAtTime(0,start);
  gain.linearRampToValueAtTime(1,Math.min(start+.004,end));
  gain.setValueAtTime(1,Math.max(start,end-.025));
  gain.linearRampToValueAtTime(0,end);
  source.connect(channel);channel.connect(out);
  const entry={source,gain};playing.add(entry);
  source.onended=()=>{playing.delete(entry);source.disconnect();channel.disconnect()};
  source.start(start,(start-t)*rate);source.stop(end);
 }
}
$('#sound').onclick=()=>{
 muted=!muted;if(out)out.gain.value=muted?0:.78;
 $('#arc').setAttribute('d',muted?'M15 9L22 16M22 9L15 16':'M15 8Q19 12 15 16 M18 5Q25 12 18 19');
};


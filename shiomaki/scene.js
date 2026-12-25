// 3D描画。塩田・浜士・親方・潮のしぶきを立方体だけで組み立てる。ルールは game.js が持つ。
const Scene=(()=>{
const T=THREE,rnd=(a=1,b=0)=>b+Math.random()*(a-b),lerp=(a,b,k)=>a+(b-a)*k,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const renderer=new T.WebGLRenderer({canvas:document.getElementById('view'),antialias:true});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.BasicShadowMap;
const scene=new T.Scene();scene.background=new T.Color();scene.fog=new T.Fog(0,28,75);
const camera=new T.PerspectiveCamera(38,1,.1,200);
const hemi=new T.HemisphereLight(0xffffff,0xb09a78,.68);scene.add(hemi);
const sun=new T.DirectionalLight(0xfff2d8,.5);sun.position.set(-9,18,10);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-15,right:17,top:15,bottom:-15,far:60});sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.002;scene.add(sun);

// ---- 16×16 のドット絵テクスチャ（すべてこの場で描く） ----
function pixels(size,paint){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const v=paint(x,y);if(v){g.fillStyle=v;g.fillRect(x,y,1,1)}}return c}
function tex(size,paint,rx=1,ry=1){const t=new T.CanvasTexture(pixels(size,paint));t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapLinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);return t}
const pick=(...a)=>()=>a[Math.floor(Math.random()*a.length)];
const noise={
  sand:pick('#e3d6a4','#dccd97','#d6c78f','#e9ddb0','#dfd19c'),
  grey:pick('#ffffff','#f1f1f1','#e4e4e4','#f8f8f8'),
  grass:pick('#6aa443','#5f993b','#76b04d','#578c36'),
  leaf:pick('#2f6b35','#28602e','#397a3e','#1f5227'),
  water:pick('#3f86d0','#3a7fc8','#478fd8','#3f86d0'),
};
const wood=(a,b,c)=>(x,y)=>x%4===0?c:Math.random()<.25?b:a;
const thatch=(x,y)=>y%5===4?'#7d6434':pick('#b3924f','#a68546','#bf9e5a','#97783c')();
const mat=(map,opt={})=>new T.MeshLambertMaterial({map,...opt});
const flat=color=>new T.MeshLambertMaterial({color});
const box=new T.BoxGeometry(1,1,1);
function block(parent,m,x,y,z,w=1,h=1,d=1,shadow=true){const o=new T.Mesh(box,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o}

// ---- 地形 ----
const FX=11,FZ=9,X0=-2,Z0=-4; // 塩田のマス
block(scene,mat(tex(16,noise.sand,60,18)),0,-.62,2,60,1,18,false);          // 浜
const sea=block(scene,mat(tex(16,(x,y)=>(x+y*3)%13===0?'#7db4ea':noise.water(),70,34)),0,-.85,-24,70,1,34,false);
block(scene,mat(tex(16,noise.grass,60,40)),0,-.55,30,60,1,40,false);
const dirt=mat(tex(16,pick('#8a6a48','#7d5f3f','#947350'),1,1));
for(let x=X0-1;x<=X0+FX;x++)for(const z of [Z0-1,Z0+FZ])block(scene,dirt,x,-.02,z,1,.3,1);
for(let z=Z0;z<Z0+FZ;z++)block(scene,dirt,X0+FX,-.02,z,1,.3,1);
const tiles=new T.InstancedMesh(box,mat(tex(16,(x,y)=>y%4===3?'#cfcfcf':noise.grey())),FX*FZ);
const salts=new T.InstancedMesh(box,flat(0xffffff),FX*FZ*4);
tiles.receiveShadow=salts.receiveShadow=true;salts.castShadow=true;scene.add(tiles,salts);
tiles.frustumCulled=salts.frustumCulled=false;
const wet=new Float32Array(FX*FZ),salt=new Float32Array(FX*FZ),spots=Array.from({length:FX*FZ*4},()=>[rnd(.36,-.36),rnd(.36,-.36),rnd(.3,.14)]);
const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color(),cSand=new T.Color('#e6cf93'),cWet=new T.Color('#8d7048'),cSalt=new T.Color('#ffffff');
function drawField(){for(let i=0;i<FX*FZ;i++){const x=X0+i%FX,z=Z0+Math.floor(i/FX),s=clamp(salt[i]);
  M.compose(P.set(x,-.09,z),Q,S.set(1,.2,1));tiles.setMatrixAt(i,M);
  tiles.setColorAt(i,C.copy(cSand).lerp(cSalt,s*.75).lerp(cWet,clamp(wet[i])*.8));
  for(let k=0;k<4;k++){const p=spots[i*4+k],g=clamp(s*4-k)*p[2];M.compose(P.set(x+p[0],.01+g/2,z+p[1]),Q,S.set(g+1e-4,g+1e-4,g+1e-4));salts.setMatrixAt(i*4+k,M)}}
  tiles.instanceMatrix.needsUpdate=salts.instanceMatrix.needsUpdate=tiles.instanceColor.needsUpdate=true}

// 釜屋（茅ぶきの小屋）
const plank=mat(tex(16,wood('#7a5836','#6d4d2e','#553a21'),3,2)),roof=mat(tex(16,thatch,5,1));
const hut=new T.Group();hut.position.set(11,-.1,-9);scene.add(hut);
block(hut,plank,0,1.4,0,6,2.8,4.4);block(hut,flat(0x2b1d12),-.8,1,2.22,1.5,2,.06);
for(let i=0;i<6;i++)block(hut,roof,0,3+i*.5,0,7.4-i*.5,.5,6-i*1.05);
const smoke=Array.from({length:6},()=>block(scene,new T.MeshBasicMaterial({color:0xf4f4f4,transparent:true,opacity:.7}),0,0,0,.6,.6,.6,false));
// 薪の山
const log=mat(tex(16,(x,y)=>Math.hypot(x-7.5,y-7.5)%4<1.6?'#9b774a':'#c39b64'));
for(let r=0;r<3;r++)for(let i=0;i<4-r;i++)block(scene,log,5.4+i*.62+r*.31,.2+r*.6,-6.9,.6,.6,1.3);
// 松
const bark=mat(tex(16,wood('#5b4129','#4f3722','#3f2b19'))),leaf=mat(tex(16,noise.leaf,2,2));
for(const [x,z,h] of [[-13,-7,4],[-10.5,-9,5.2],[17.5,-8,4.6],[-15.5,-3,4.4]]){block(scene,bark,x,h/2-.2,z,.7,h,.7);
  block(scene,leaf,x,h,z,3.4,1,3.4);block(scene,leaf,x,h+.9,z,2.3,.9,2.3);block(scene,leaf,x,h+1.7,z,1.1,.8,1.1)}
// 雲と四角い太陽
const cloudM=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88,fog:false}),clouds=[];
for(let i=0;i<9;i++){const g=new T.Group();g.position.set(-45+i*11,rnd(17,11),-46);for(let k=0;k<4;k++)block(g,cloudM,k*2.4-4,rnd(.8),0,rnd(5,2.5),1.3,2,false).receiveShadow=false;scene.add(g);clouds.push(g)}
const sunBox=block(scene,new T.MeshBasicMaterial({color:0xfff6c2,fog:false}),0,16,-60,5,5,.1,false);

// ---- 人（1u = ドット1つ） ----
const u=.085;
function person({shirt,trouser,band,hair,beard}){
  const skin='#d79a6b',root=new T.Group(),torso=new T.Group(),arms=new T.Group(),head=new T.Group();
  const mk=(p,m,x,y,z,w,h,d)=>block(p,m,x*u,y*u,z*u,w*u,h*u,d*u);
  const speck=c=>mat(tex(8,()=>{const k=new T.Color(c).multiplyScalar(rnd(1.06,.92));return '#'+k.getHexString()}));
  const mSkin=speck(skin),mShirt=speck(shirt),mTr=speck(trouser),mHair=speck(hair),mBand=flat(band);
  const legs=[-2,2].map(x=>{const g=new T.Group();g.position.set(x*u,12*u,0);mk(g,mTr,0,-4,0,3.9,8,4);mk(g,mSkin,0,-10,0,3.8,4,3.9);root.add(g);return g});
  torso.position.y=12*u;root.add(torso);mk(torso,mShirt,0,6,0,8,12,4);mk(torso,mBand,0,1,0,8.3,1.6,4.3);
  head.position.y=12*u;torso.add(head);
  const face=mat(tex(8,(x,y)=>{if(y<2)return hair;if(y===4&&(x===1||x===6))return '#ffffff';if(y===4&&(x===2||x===5))return '#2b1a10';if(y===3&&x!==3&&x!==4&&x!==0&&x!==7)return hair;if(beard&&(y>5||(y===5&&(x<2||x>5))))return beard;if(y===6&&x>2&&x<5)return '#8f4a37';return skin}));
  const h=new T.Mesh(box,[mSkin,mSkin,mHair,mSkin,face,mHair]);h.scale.setScalar(8*u);h.position.y=4*u;h.castShadow=true;head.add(h);
  mk(head,mHair,0,8,-.3,8.4,1.4,8.4);mk(head,mBand,0,5.6,0,8.6,1.4,8.6);mk(head,mBand,5,6,2,2.4,1.6,1.6);
  arms.position.y=10.5*u;torso.add(arms);
  const [L,R]=[-1,1].map(s=>{const g=new T.Group();g.position.x=s*5.6*u;mk(g,mShirt,0,-1.5,0,3.8,6,4);mk(g,mSkin,0,-7,0,3.5,6,3.6);arms.add(g);return g});
  scene.add(root);return{root,torso,arms,head,legs,L,R}}
const hama=person({shirt:'#2f4f8f',trouser:'#e8e2d2',band:0xffffff,hair:'#2a1c12'});
hama.root.position.set(-4.4,0,0);hama.L.rotation.z=.3;hama.R.rotation.z=-.3;
const oya=person({shirt:'#8a3b32',trouser:'#4b4b55',band:0xf2d14b,hair:'#c9c9c9',beard:'#e6e6e6'});
oya.root.position.set(-6.9,0,-3.2);oya.root.rotation.y=.75;oya.arms.rotation.x=-1.35;
const stickM=mat(tex(16,wood('#d8a45c','#c7924b','#a87434')));
for(const a of [oya.L,oya.R])block(a,stickM,0,-11*u,1.5*u,2*u,2*u,9*u);
// 打桶（まく桶）と引桶（海水をためる桶）
const tubM=mat(tex(16,wood('#c08a4e','#b07b42','#8a5c2d'),1,1)),waterM=new T.MeshLambertMaterial({color:0x5fb2f2});
const pail=new T.Group();pail.position.set(0,-13.5*u,2*u);hama.arms.add(pail);
function tub(p,w,h,t){for(const s of [-1,1]){block(p,tubM,s*(w/2-t/2),h/2,0,t,h,w);block(p,tubM,0,h/2,s*(w/2-t/2),w,h,t)}block(p,tubM,0,t/2,0,w,t,w);return block(p,waterM,0,h*.78,0,w-t*2,.04,w-t*2)}
const pailWater=tub(pail,.72,.62,.09);
const big=new T.Group();big.position.set(-3.7,-.1,2.3);scene.add(big);tub(big,1.9,1.05,.16);

// ---- まく場所の合図（閉じていく四角い枠） ----
function ring(){const m=new T.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}),g=new T.Group();g.visible=false;scene.add(g);
  const bars=[0,1,2,3].map(()=>{const o=new T.Mesh(box,m);g.add(o);return o});
  return{g,m,set(x,size,th,y){g.position.set(x,y,.5);bars.forEach((b,i)=>{const s=i%2?1:-1;i<2?(b.position.set(0,0,s*size/2),b.scale.set(size+th,.1,th)):(b.position.set(s*size/2,0,0),b.scale.set(th,.1,size+th))})}}}
const rings=[0,1,2].map(()=>({goal:ring(),near:ring()}));
const targetX=j=>.6+j*2.7;
// list: [{beats:残り拍, j:何発目, flash}]
function cues(list){rings.forEach((r,j)=>{const q=list.find(n=>n.j===j);r.goal.g.visible=r.near.g.visible=!!q;if(!q)return;
  const d=Math.max(0,q.beats),x=targetX(j),ready=d<=1.01;
  r.goal.set(x,1.7,.24,.1);r.goal.m.color.set(d<.12?0xffffff:0xffc62e);r.goal.m.opacity=1;
  r.near.set(x,1.7+d*2,.16,.16);r.near.m.color.set(ready?0xff5a36:0xffffff);r.near.m.opacity=clamp(1.15-d*.3)})}

// ---- しぶき ----
const MAX=700,drops=new T.InstancedMesh(box,flat(0xffffff),MAX),ps=Array.from({length:MAX},()=>({life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:0,w:0}));let pi=0;
drops.frustumCulled=false;drops.castShadow=true;scene.add(drops);for(let i=0;i<MAX;i++)drops.setColorAt(i,C.set(0xffffff));
function emit(x,y,z,vx,vy,vz,s,color,water,life=2){const i=pi=(pi+1)%MAX;Object.assign(ps[i],{x,y,z,vx,vy,vz,s,w:water,life});drops.setColorAt(i,C.set(color));drops.instanceColor.needsUpdate=true}
function splash(kind,j=0){
  const ox=-3,oy=1.7,blue=pick(0x8fd0ff,0x5fb2f2,0xd8f0ff,0x3f8fe0);
  if(kind==='good')for(let i=0;i<78;i++){const a=rnd(.62,-.62),v=rnd(1.25,.45)*(5.2+j*1.7);emit(ox+rnd(.3),oy+rnd(.4),rnd(.3,-.3),Math.cos(a)*v,rnd(5.4,3.2),Math.sin(a)*v,rnd(.2,.08),blue(),1)}
  if(kind==='good')for(let i=0;i<16;i++)emit(targetX(j)+rnd(1.1,-1.1),.2,.5+rnd(1.1,-1.1),rnd(1,-1),rnd(6,3.5),rnd(1,-1),rnd(.15,.08),pick(0xffffff,0xfff3a0)(),0,.7);
  if(kind==='ok')for(let i=0;i<26;i++)emit(ox,oy,0,rnd(3.4,1),rnd(3,.5),rnd(1.6,-1.6),rnd(.18,.08),blue(),.4);
  if(kind==='miss')for(let i=0;i<14;i++)emit(-3.6,1.2,.4,rnd(1,-1),rnd(2.4,.5),rnd(1,-1),rnd(.15,.08),blue(),0);
  if(kind==='scoop')for(let i=0;i<12;i++)emit(-3.7+rnd(.5,-.5),1,2.3+rnd(.5,-.5),rnd(1.3,-1.3),rnd(3.8,2),rnd(1.3,-1.3),rnd(.13,.07),blue(),0)}

// ---- 動き ----
const POSE={idle:[0,.02,.55,0],scoop:[-1.15,.55,.75,.3],ready:[-1.05,-.12,1.35,0],throw:[.75,.22,1.6,1.5],empty:[.5,.15,1.2,.6],slip:[-.2,.5,.3,1.9]};
let from=[...POSE.idle],to=POSE.idle,t0=0,dur=.1,now=0,cur=[...POSE.idle],clap=-9,shake=-9,cheer=-9;
function pose(name,d=.11){from=[...cur];to=POSE[name];t0=now;dur=d;pailWater.visible=name==='scoop'||name==='ready'}
const clapNow=()=>{clap=now},shakeNow=()=>{shake=now},cheerNow=()=>{cheer=now};
const sky=[[0,'#bcdcf2'],[.12,'#9ed4f5'],[.6,'#7fc0f2'],[.82,'#f0b27a'],[1,'#e8825a']].map(([k,c])=>[k,new T.Color(c)]);
function resize(){const w=innerWidth,h=innerHeight,a=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.setSize(w,h,false);camera.aspect=a;
  // 縦長の画面では、人と まく場所の3つが入る幅まで寄せる
  const d=Math.max(1,a<1?1.08/a:1.5/a),cx=a<1?0:1;camera.position.set(cx+.8*d,7.2*d,18.6*d);camera.lookAt(cx+.1,1.5,0);scene.fog.near=28+20*(d-1);scene.fog.far=75+20*(d-1);camera.updateProjectionMatrix()}
addEventListener('resize',resize);resize();
let last=0;
function render(beat,progress){
  now=performance.now()/1000;const dt=Math.min(.1,now-last);last=now;
  let k=clamp((now-t0)/dur);k=1-(1-k)**3;cur=from.map((v,i)=>lerp(v,to[i],k));
  const bob=Math.exp(-((beat%1+1)%1)*5),hop=Math.max(0,Math.sin(clamp((now-cheer)/.35)*Math.PI))*.35;
  hama.root.rotation.y=Math.PI/2+cur[0];hama.torso.rotation.x=cur[1]+bob*.05;hama.arms.rotation.x=-cur[2];pail.rotation.x=cur[2]-cur[1]+cur[3];
  hama.head.rotation.x=-cur[1]*.6;hama.root.position.y=hop;hama.torso.position.y=12*u-bob*.05;
  const c=clamp((now-clap)/.16),open=now-clap<.16?Math.abs(c-.35):.62;oya.L.rotation.z=.62-open*.9;oya.R.rotation.z=-.62+open*.9;
  oya.torso.position.y=12*u-bob*.06;oya.head.rotation.y=now-shake<.5?Math.sin((now-shake)*26)*.45:0;oya.head.rotation.x=bob*.14;
  for(let i=0;i<MAX;i++){const p=ps[i];if(p.life>0){p.life-=dt;p.vy-=14*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
      if(p.y<.04&&p.vy<0){p.life=0;const tx=Math.round(p.x)-X0,tz=Math.round(p.z)-Z0;if(p.w&&tx>=0&&tx<FX&&tz>=0&&tz<FZ){wet[tz*FX+tx]=Math.min(1,wet[tz*FX+tx]+.5*p.w);salt[tz*FX+tx]+=.02*p.w}}}
    const s=p.life>0?p.s:0;M.compose(P.set(p.x,p.y,p.z),Q,S.set(s,s,s));drops.setMatrixAt(i,M)}
  drops.instanceMatrix.needsUpdate=true;
  for(let i=0;i<wet.length;i++)wet[i]=Math.max(0,wet[i]-dt*.28);drawField();
  sea.position.y=-.85+Math.sin(now*.9)*.06;clouds.forEach(g=>{g.position.x+=dt*.5;if(g.position.x>52)g.position.x=-52});
  smoke.forEach((s,i)=>{const q=(now*.22+i/6)%1;s.position.set(11+Math.sin(q*5+i)*.35+q*1.4,6+q*4.5,-9);s.scale.setScalar(.45+q*.9);s.material.opacity=.65*(1-q)});
  let i=1;while(i<sky.length-1&&progress>sky[i][0])i++;const [a,ca]=sky[i-1],[b,cb]=sky[i];scene.background.copy(ca).lerp(cb,clamp((progress-a)/(b-a)));scene.fog.color.copy(scene.background);
  sunBox.position.set(lerp(-26,24,progress),5+Math.sin(progress*Math.PI)*8,-60);
  renderer.render(scene,camera)}
function reset(){wet.fill(0);salt.fill(0);ps.forEach(p=>p.life=0);pose('idle')}

// ---- 持ち物欄のアイコン ----
const art={
  scoop:['................','................','....11111111....','..11222222221...','..12333333321...','..1a3333333a1...','..1aaaaaaaaa1...','..1abaabaaba1...','...1baabaab1....','...1baabaab1....','...1baabaab1....','....1aabaa1.....','....1111111.....','................','................','................'],
  ready:['................','................','..1111....1111..','..1ba1....1ba1..','..1ba1.3..1ba1..','..1ba1....1ba1..','..1ba1.33.1ba1..','..1ba1....1ba1..','..1ba1.3..1ba1..','..1ba1....1ba1..','..1ba1....1ba1..','..1aa1....1aa1..','..1111....1111..','................','................','................'],
  hit:['................','.......99.......','......9229......','......9229......','.....922229.....','....92222229....','....92322229....','...9233222229...','...9234222229...','...9233222229...','...9223322229...','....92222229....','.....922229.....','......9999......','................','................'],
  good:['................','.......55.......','......5665......','.....566665.....','....56677665....','...5667777665...','..566777777665..','..567777777765..','..566777777665..','..556677776655..','...5566666655...','....55666655....','.....555555.....','................','................','................'],
  ok:['................','................','................','.......55.......','......5665......','.....566665.....','.....567765.....','.....566665.....','......5555......','................','................','................','................','................','................','................'],
  miss:['................','................','..88........88..','..888......888..','...888....888...','....888..888....','.....888888.....','......8888......','......8888......','.....888888.....','....888..888....','...888....888...','..888......888..','..88........88..','................','................'],
};
const ink={1:'#3b2714',2:'#3f8fe0',3:'#8fd0ff',4:'#ffffff',5:'#8fa3ad',6:'#dfeaf0',7:'#ffffff',8:'#b3312a',9:'#173a66',a:'#c08a4e',b:'#e0b078'};
const icons=Object.fromEntries(Object.entries(art).map(([k,r])=>[k,pixels(16,(x,y)=>ink[r[y][x]]).toDataURL()]));
return{render,reset,cues,splash,pose,clapNow,shakeNow,cheerNow,icons}
})();

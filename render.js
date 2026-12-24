// 3D描画。ゲームのルールは持たず、game.js の状態を床（X-Z平面）の上に立体で表示する。
const W=540,H=420,PLANE=7; // PLANE: 自機と弾の中心の高さ
const rgb=hex=>new THREE.Color(hex).toArray();
const vertex=`
varying vec3 vC,vN,vP,vV;varying vec2 vS;
void main(){
 vC=instanceColor;vP=position;
 vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
 vN=normalize(mat3(instanceMatrix)*normal);vV=cameraPosition-w.xyz;
 vS=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const varyings='varying vec3 vC,vN,vP,vV;varying vec2 vS;';
const shaders={
 // 当たり判定のある弾
 orb:`float f=max(0.,dot(normalize(vN),normalize(vV)));
  gl_FragColor=vec4(mix(vC*(.55+.45*vN.y),vec3(1.,.98,.88),smoothstep(.5,.92,f)),1.);`,
 // まだ当たり判定のない弾。縁だけが光る
 ghost:`float f=max(0.,dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vC*(.12+1.5*pow(1.-f,1.6)),1.);`,
 glow:`float a=max(0.,1.-2.*length(vP.xz));gl_FragColor=vec4(vC*a*a,1.);`,
 streak:`float a=(vP.x+.5)*max(0.,1.-2.*abs(vP.z));gl_FragColor=vec4(vC*a,1.);`,
 // 予告の床表示。vC = (明るさ, 進み具合, 判定が出ているか)
 zone:`
  vec2 h=vS*.5;
  #ifdef ROUND
   float edge=h.x-length(vP.xz)*vS.x,size=h.x;
  #else
   vec2 q=h-abs(vP.xz)*vS;float edge=min(q.x,q.y),size=min(h.x,h.y);
  #endif
  if(edge<0.)discard;
  float line=1.-smoothstep(1.4,2.8,edge),inner=step(1.-vC.y,edge/size);
  vec3 col=mix(vec3(1.,.36,.12),vec3(1.,.5,.12),vC.z);
  gl_FragColor=vec4(col*vC.x*(mix(.2+.32*inner,.62,vC.z)+line),1.);`,
 // 判定が出ている間だけ立ち上がる光の壁
 wall:`gl_FragColor=vec4(vC*pow(1.-vP.y,1.6),1.);`,
 // 自機。白い縁取りで当たり判定の四角をはっきり見せる
 cube:`vec3 q=abs(vP);float e=max(q.x,q.z);
  gl_FragColor=vec4(vN.y>.5?mix(vC,vec3(1.),step(.36,e)):vC*.55,1.);`,
 solid:`gl_FragColor=vec4(vC*(vN.y>.5?1.:vN.z>.5?.6:.38),1.);`,
 floor:`
  vec2 p=vP.xz*vS,g=abs(fract(p/30.+.5)-.5)*30.;
  float line=1.-smoothstep(.3,1.3,min(g.x,g.y)),d=length(p/vec2(270.,210.));
  float ring=exp(-pow((d-(1.-pulse)*1.5)*9.,2.))*pulse;
  gl_FragColor=vec4(vec3(.022,.035,.085)+vC*(.1*max(0.,1.-d)+line*(.13+.3*ring)+ring*.05),1.);`
};
class Batch{
 constructor(scene,geometry,shader,max,{add=false,order=0,round=false}={}){
  const material=new THREE.ShaderMaterial({
   vertexShader:vertex,
   fragmentShader:(round?'#define ROUND\n':'')+varyings+(shader==='floor'?'uniform float pulse;':'')+'void main(){'+shaders[shader]+'}',
   uniforms:{pulse:{value:0}},
   ...(add?{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}:{})
  });
  this.mesh=new THREE.InstancedMesh(geometry,material,max);
  this.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3);
  this.mesh.frustumCulled=false;this.mesh.renderOrder=order;this.max=max;this.n=0;scene.add(this.mesh);
 }
 put(x,y,z,sx,sy,sz,[r,g,b],k=1,turn=0){
  if(this.n>=this.max)return;
  const m=this.mesh.instanceMatrix.array,i=this.n*16,c=Math.cos(turn),s=Math.sin(turn);
  m[i]=c*sx;m[i+2]=-s*sx;m[i+5]=sy;m[i+8]=s*sz;m[i+10]=c*sz;m[i+12]=x-W/2;m[i+13]=y;m[i+14]=z-H/2;m[i+15]=1;
  this.mesh.instanceColor.array.set([r*k,g*k,b*k],this.n*3);this.n++;
 }
 flush(){
  this.mesh.count=this.n;this.n=0;
  this.mesh.instanceMatrix.needsUpdate=this.mesh.instanceColor.needsUpdate=true;
 }
}
function createView(el){
 const canvas=el.querySelector('.field'),hudCanvas=el.querySelector('.hud');
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
 renderer.setClearColor('#050713');
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(30,W/H,100,3000);
 const quad=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const box=new THREE.BoxGeometry(1,1,1),riser=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);
 const tube=new THREE.CylinderGeometry(.5,.5,1,40,1,true).translate(0,.5,0);
 const ball=new THREE.IcosahedronGeometry(1,3),gem=new THREE.OctahedronGeometry(1.25);
 const b={
  tower:new Batch(scene,riser,'solid',40),slab:new Batch(scene,box,'solid',8),floor:new Batch(scene,quad,'floor',1),
  star:new Batch(scene,box,'solid',90),
  rect:new Batch(scene,quad,'zone',24,{add:true,order:1}),disc:new Batch(scene,quad,'zone',32,{add:true,order:1,round:true}),
  glow:new Batch(scene,quad,'glow',700,{add:true,order:2}),streak:new Batch(scene,quad,'streak',600,{add:true,order:2}),
  wall:new Batch(scene,riser,'wall',24,{add:true,order:3}),pillar:new Batch(scene,tube,'wall',32,{add:true,order:3}),
  orb:new Batch(scene,ball,'orb',600),gem:new Batch(scene,gem,'orb',200),
  ghost:new Batch(scene,ball,'ghost',100,{add:true,order:4}),
  cube:new Batch(scene,box,'cube',1),trail:new Batch(scene,quad,'solid',30,{add:true,order:2})
 };
 new ResizeObserver(()=>{
  const ratio=Math.min(devicePixelRatio||1,2),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
  hudCanvas.width=w*ratio;hudCanvas.height=h*ratio;
 }).observe(canvas);
 const view={canvas,renderer,scene,camera,b,c:hudCanvas.getContext('2d'),hudCanvas,sway:0};
 aim(view,W/2);return view;
}
function aim(view,x,shake=0){
 view.sway+=(x-W/2-view.sway)*.08;
 const {camera}=view;
 camera.position.set(view.sway*.16+shake,790,560);camera.lookAt(view.sway*.02+shake,0,-8);camera.updateMatrixWorld();
}
// 画面上の位置を床の座標に直す（ドラッグ操作用）
const ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-PLANE);
function floorPoint(view,clientX,clientY){
 const r=view.canvas.getBoundingClientRect(),hit=new THREE.Vector3();
 ray.setFromCamera({x:(clientX-r.left)/r.width*2-1,y:1-(clientY-r.top)/r.height*2},view.camera);
 return ray.ray.intersectPlane(ground,hit)?{x:hit.x+W/2,y:hit.z+H/2}:null;
}
function toScreen(view,x,y,height){
 const v=new THREE.Vector3(x-W/2,height,y-H/2).project(view.camera);
 return [(v.x+1)*W/2,(1-v.y)*H/2];
}
const hot=rgb('#ff9a3c'),amber=rgb('#ffb13b'),white=[1,1,1],warn=[1,.3,.1],sides=[rgb('#49f6ff'),rgb('#ff5195')];
function drawHazard(b,h){
 const left=h.fire-time,live=left<=0;
 const k=clamp(1-left/(h.fire-h.born),0,1),fade=live?clamp((h.end+.35-time)/.35,0,1):1;
 const data=[(live?1:.08+.72*k*k)*fade,k,+live];
 if(h.kind==='beam'){
  const v=h.dir==='v',x=v?h.x:W/2,y=v?H/2:h.y,sx=v?h.r*2:W,sz=v?H:h.r*2;
  b.rect.put(x,.5,y,sx,1,sz,data);
  if(live)b.wall.put(x,.6,y,sx,46*Math.min(1,-left*9)*fade,sz,hot,.2*fade);
 }else{
  b.disc.put(h.x,.5,h.y,h.r*2,1,h.r*2,data);
  if(live)b.pillar.put(h.x,.6,h.y,h.r*2,85*Math.min(1,-left*9)*fade,h.r*2,hot,.32*fade);
  else if(h.kind==='drop'&&left<1.2)b.orb.put(h.x,12+left*240,h.y,11,11,11,amber);
 }
}
function render(p,clock){
 const {view}=p,{b,c,camera}=view,col=sides[p.id],intro=mode==='intro',pulse=1-(clock%1+1)%1;
 const sinceHit=p.immune-5>=0?time-(p.immune-5):9;
 aim(view,intro?W/2:p.x,sinceHit<.5?Math.sin(sinceHit*60)*9*(.5-sinceHit):0);
 // 舞台
 b.floor.mesh.material.uniforms.pulse.value=pulse;
 b.floor.put(W/2,0,H/2,W,1,H,col);
 b.slab.put(W/2,-15,H/2,W+8,28,H+8,col,.3);
 for(const x of [-3,W+3])b.slab.put(x,1,H/2,3,5,H+9,col,.8);
 for(const y of [-3,H+3])b.slab.put(W/2,1,y,W+9,5,3,col,.8);
 for(let i=0;i<30;i++){
  const level=mode==='play'&&levels?(levels[Math.round(1.24**Math.abs(i-14.5))]/255)**1.7:.2+.18*Math.sin(i*1.7+clock*1.5);
  b.tower.put(W/2+(i-14.5)*30,-90,-95,17,25+60*level,17,col,.16+.4*level);
 }
 for(let i=0;i<90;i++){
  const z=(i*i*32.7+clock*14)%1500-650,size=1.5+i%3;
  b.star.put(W/2+((i*197.3)%1800)-900,-260-i%7*40,z,size,size,size,white,.45);
 }
 const flying=(x,y,height,r,special,angle)=>{
  const color=special?sides[1-p.id]:amber;
  (special?b.gem:b.orb).put(x,height,y,r,r,r,color,1,special?clock*2:0);
  b.glow.put(x,1,y,r*6,1,r*6,color,.5);
  b.streak.put(x-Math.cos(angle)*r*2.6,height-r*.5,y-Math.sin(angle)*r*2.6,r*5.2,1,r*1.9,color,.55,-angle);
 };
 if(intro){
  for(let i=0;i<6;i++)for(let j=0;j<15;j++){
   const a=i*tau/6+j*.081+clock*.048,r=72+14*j,x=W/2+Math.cos(a)*r,y=H/2+Math.sin(a)*r;
   if(x>5&&x<W-5&&y>5&&y<H-5)flying(x,y,12+9*Math.sin(j*.6-clock*1.2),5,i%3===1,a+.9);
  }
 }else{
  for(const h of p.hazards)drawHazard(b,h);
  for(const o of p.bullets){
   const angle=Math.atan2(o.vy,o.vx),left=o.live-time;
   if(!(left>0)){flying(o.x,o.y,PLANE,o.r,o.special,angle);continue}
   const k=1-left/(o.live-o.born),light=.1+.9*k*k;
   b.ghost.put(o.x,PLANE,o.y,o.r,o.r,o.r,warn,light);
   const reach=16+30*k;
   b.streak.put(o.x+Math.cos(angle)*reach/2,2,o.y+Math.sin(angle)*reach/2,reach,1,5,warn,light*.6,Math.PI-angle);
  }
 }
 // 自機。立方体の幅がそのまま当たり判定（HALF*2）
 const x=intro?W/2:p.x,y=intro?H/2:p.y,size=intro?HALF*6:HALF*2;
 const blink=!intro&&time<p.immune&&mode==='play'&&Math.sin(time*20)<0;
 for(const t of p.trail)b.trail.put(t.x,1,t.y,HALF*1.7,1,HALF*1.7,col,.3*(1-(time-t.t)/.46));
 b.glow.put(x,1.2,y,size*4,1,size*4,col,.75);
 if(!blink){
  b.cube.put(x,intro?size/2+10:PLANE,y,size,intro?size:size*.55,size,col,1.15,intro?clock*.4:0);
 }
 for(const batch of Object.values(b))batch.flush();
 view.renderer.render(view.scene,camera);
 // 文字と被弾の赤い画面
 const s=view.hudCanvas.width/W;
 c.setTransform(s,0,0,s,0,0);c.clearRect(0,0,W,H);
 if(sinceHit<.45){c.fillStyle='#ff325c2a';c.fillRect(0,0,W,H)}
 c.textAlign='center';c.font='bold 17px Arial';
 for(const e of p.events){
  const age=time-e.t;c.globalAlpha=Math.min(1,(1.3-age)*2);c.fillStyle=e.color;
  if(e.text==='+1'||e.text==='−1'){
   const [ex,ey]=toScreen(view,e.x,e.y,28+age*26);c.fillText(e.text,ex,Math.max(22,ey));
  }else c.fillText(e.text,W/2,35);
 }
 c.globalAlpha=1;
 if(mode==='paused'||mode==='end'||time<0&&mode==='play'){
  c.fillStyle='#0609189f';c.fillRect(0,0,W,H);c.fillStyle=p.color;c.font='italic 1000 52px Arial';
  c.fillText(mode==='paused'?'PAUSE':mode==='end'?(p.hp?'WIN':players[1-p.id].hp?'LOSE':'DRAW'):time< -3?'READY':Math.ceil(-time),W/2,226);
 }
}

import * as THREE from '/vendor/three/build/three.module.js';
const moveBalance=await fetch('/balance.json').then(r=>r.json());

const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ccde2);scene.fog=new THREE.Fog(0x9ccde2,50,105);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,180);const renderer=new THREE.WebGLRenderer({canvas:document.querySelector('#world'),antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
scene.add(new THREE.HemisphereLight(0xeaf7ff,0x83909b,2.1));const sun=new THREE.DirectionalLight(0xfff4df,2.2);sun.position.set(-18,30,-16);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-42;sun.shadow.camera.right=42;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-35;scene.add(sun);
const mat=(c,rough=1)=>new THREE.MeshStandardMaterial({color:c,roughness:rough});const mats={floor:mat(0xc2ae89),wall:mat(0xddd8c8),trim:mat(0x92775b),wood:mat(0x9c6640),woodLight:mat(0xc58c53),blue:mat(0x397fa7),darkBlue:mat(0x285b78),red:mat(0xd77759),green:mat(0x76a680),paper:mat(0xf3ebd9),chalk:mat(0x31414b),metal:mat(0x788b94),rug:mat(0x596f79),skin:mat(0xd9aa86),hair:mat(0x302923),shirt:mat(0x367eaf),pants:mat(0x30485e),shoe:mat(0xeee9da),yellow:mat(0xe3bc65)};
const boxGeo=new THREE.BoxGeometry(1,1,1);function box(parent,x,y,z,w,h,d,material,opts={}){const m=new THREE.Mesh(boxGeo,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=opts.cast!==false;m.receiveShadow=true;parent.add(m);return m;}
function cylinder(parent,x,y,z,r1,r2,h,material,s=8){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,s),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const world=new THREE.Group();scene.add(world);const solid=[];const platforms=[];
function block(x,y,z,w,h,d,material,collision=true){const m=box(world,x,y,z,w,h,d,material);if(collision)solid.push({x,z,w,d,top:y+h/2,bottom:y-h/2});return m;}
// Broad, open central lane surrounded by classroom-height walls. The roof stays open like the arena references.
block(0,-.25,0,68,.5,48,mats.floor,false);block(0,0,-24,68,9,.7,mats.wall,false);block(0,0,24,68,9,.7,mats.wall,false);block(-34,0,0,.7,9,48,mats.wall,false);block(34,0,0,.7,9,48,mats.wall,false);
for(let x=-30;x<=30;x+=5){block(x,.05,-23.58,.045,8.8,.04,mat(0xc8c5ba),false);block(x,.05,23.58,.045,8.8,.04,mat(0xc8c5ba),false);}for(let z=-20;z<=20;z+=5){block(-33.58,.05,z,.04,8.8,.045,mat(0xc8c5ba),false);block(33.58,.05,z,.04,8.8,.045,mat(0xc8c5ba),false);}
// Skirting and overhead beams
block(0,.28,-23.48,68,.55,.2,mats.trim,false);block(0,.28,23.48,68,.55,.2,mats.trim,false);block(-33.48,.28,0,.2,.55,48,mats.trim,false);block(33.48,.28,0,.2,.55,48,mats.trim,false);
for(let z=-20;z<=20;z+=10)block(0,8.3,z,67,.22,.25,mats.trim,false);
// Tall daylight windows, cream mullions
for(const z of [-23.55,23.55])for(let x=-27;x<=27;x+=9){const win=mat(0x96cbe0,.45);const w=box(world,x,5.5,z,6.4,2.7,.09,win,{cast:false});w.material.transparent=true;w.material.opacity=.68;for(let xx of [-3.2,3.2])block(x+xx,5.5,z,.12,2.95,.15,mats.paper,false);block(x,5.5,z,.08,.12,.16,mats.paper,false);}
for(const x of [-33.55,33.55])for(let z=-16;z<=16;z+=9){const w=box(world,x,5.5,z,.09,2.7,6.3,mat(0x96cbe0,.45),{cast:false});w.material.transparent=true;w.material.opacity=.68;block(x,5.5,z,.16,.12,6.4,mats.paper,false);}
// Floor route markings
for(let x=-30;x<=30;x+=3){const line=box(world,x,.008,0,.035,.015,45,mat(0xb5a17e),{cast:false});line.receiveShadow=false;}for(let z=-21;z<=21;z+=3){box(world,0,.009,z,65,.015,.035,mat(0xb5a17e),{cast:false});}
// Rotated desk helpers: substantial tops with open under-space, and light collision only while upright.
function desk(x,z,color=0x9b633a,rotation=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;world.add(g);const wood=mat(color),legmat=mats.metal;const top=box(g,0,1.02,0,2.45,.18,1.35,wood);for(const dx of [-1.02,1.02])for(const dz of [-.48,.48])box(g,dx,.46,dz,.09,.92,.09,legmat);box(g,0,.52,.52,1.8,.08,.08,mats.woodLight);solid.push({x,z,w:2.45,d:1.35,top:1.11,bottom:.93,slideUnder:true,rotation});
 const chair=box(g,0,.6,1.35,.8,.12,.75,mats.blue);for(const dx of [-.3,.3])for(const dz of [1.08,1.62])box(g,dx,.3,dz,.055,.6,.055,legmat);return g;}
// Neat desk rows around the central arena, with roomy weaving lanes.
for(const z of [-15,-10,-5,5,10,15])for(const x of [-24,-18,-12,12,18,24])desk(x,z,((x+z)%2)?0x9b633a:0xa56a3c,((x+z)%3===0)?Math.PI/2:0);
// Raised whiteboard stage. Stairs create a simple ramp approach; edge blocks are climbable.
block(0,.38,-20,18,.75,5,mats.darkBlue);block(0,.82,-20.1,16,.1,3.8,mats.rug);block(0,1.68,-22.8,13,1.5,.35,mats.paper,false);block(0,1.68,-22.58,12.6,1.24,.06,mats.chalk,false);for(let x=-5;x<=5;x+=2)box(world,x,1.76,-22.53,.035,.85,.03,mats.paper,{cast:false});
for(let i=0;i<3;i++){block(-10+i*1.1,.13+i*.25,-20,.95,.26+i*.5,3,mats.woodLight);}
// Book shelves + colorful readable book spines + reading nook cushions.
function shelf(x,z){block(x,1.45,z,4.5,2.9,.65,mats.wood);for(let y of [.55,1.35,2.15,2.85])block(x,y,z-.36,4.35,.09,.15,mats.woodLight);for(let row=0;row<3;row++){let px=x-2;while(px<x+2){const w=.22+Math.random()*.24;const h=.38+Math.random()*.27;const m=[mats.red,mats.blue,mats.green,mats.yellow,mats.paper][Math.floor(Math.random()*5)];box(world,px+w/2,.55+row*.8+h/2,z-.44,w,h,.1,m);px+=w+.045;}}}
shelf(-28,-17);shelf(-28,-11);block(-23,0.22,-14,5,.35,3,mats.rug);block(-23,.48,-14.8,2.2,.45,.75,mat(0xc28b67));block(-23,.48,-13.2,2.2,.45,.75,mat(0xc28b67));
// Lockers along opposite wall with genuine walk-through bays.
for(const x of [-24,-20,-16,-12,12,16,20,24]){block(x,1.45,22.6,3.5,2.9,.85,mat(0x78919b));for(let k=-1;k<=1;k++){box(world,x+k*1.12,1.45,22.12,1.02,2.65,.08,mat(k===0?0x819ba4:0x728b96));for(let r=0;r<4;r++)box(world,x+k*1.12,2.25-r*.15,22.06,.4,.035,.025,mat(0x526c76),{cast:false});cylinder(world,x+k*1.12+.36,1.38,22.02,.035,.035,.12,mats.yellow,6);}}
// Art island and scattered books / pencils.
block(25,.84,-5,7,1.68,5,mats.woodLight);for(let dx of [-2.7,2.7])for(let dz of [-1.7,1.7])block(25+dx,.4,-5+dz,.14,.8,.14,mats.wood);for(let i=0;i<8;i++){const px=22+(i%4)*1.55,pz=-6+Math.floor(i/4)*2;box(world,px,1.73,pz,1.1,.06,.8,[mats.paper,mats.red,mats.blue,mats.green][i%4]);cylinder(world,px+.25,1.84,pz,.035,.035,.48,[mats.red,mats.blue,mats.green,mats.yellow][i%4],6).rotation.z=Math.PI/2;}
// Science zone: safe stair platforms, ramps, colorful models.
for(let i=0;i<4;i++){const x=22+i*2.35;block(x,.25+i*.28,12,2.25,.5+i*.56,3,i%2?mats.green:mats.blue);platforms.push({x,z:12,w:2.25,d:3,top:.5+i*.56});}
for(const [x,z,c] of [[20,9,0xe1a84e],[25,9,0x70a7a6],[30,9,0xce795b]]){cylinder(world,x,.46,z,.55,.6,.9,mat(c));cylinder(world,x,1,z,.15,.12,.22,mats.paper);}
// Climbable backpack pile near the back corner.
for(let i=0;i<7;i++){const x=-28+(i%3)*1.2,z=9+Math.floor(i/3)*1.1,y=.45+Math.floor(i/3)*.85;const g=new THREE.Group();g.position.set(x,y,z);world.add(g);box(g,0,0,0,.95,.85,.48,[mats.red,mats.blue,mats.green][i%3]);box(g,0,-.08,.255,.44,.35,.025,mats.yellow);const strap=box(g,.52,.02,0,.12,.7,.54,mats.trim);solid.push({x,z,w:.95,d:.48,top:y+.42,bottom:y-.42});}
// Teacher desk creates a covered hide route and gets books + a little bell.
desk(-2,-12,0x674932);box(world,-2,1.18,-12,1.4,.08,.75,mats.paper);cylinder(world,-1.4,1.35,-12,.12,.12,.18,mats.yellow);box(world,-5,1.1,-12,.1,2,.1,mats.wood);
// Wall posters
function poster(x,y,z,side,title,color){const m=mat(color);const p=box(world,x,y,z,2.5,2,.08,mats.paper,false);if(side==='x')p.rotation.y=Math.PI/2;const heading=box(world,x,y+.45,z+(side==='z'?.055:0),1.7,.24,.04,m,false);if(side==='x')heading.rotation.y=Math.PI/2;for(let i=0;i<4;i++){const l=box(world,x,y+.05-i*.23,z+(side==='z'?.06:0),1.25-i*.08,.045,.035,mats.trim,false);if(side==='x')l.rotation.y=Math.PI/2;}const art=box(world,x,y-.55,z+(side==='z'?.07:0),.58,.38,.05,[mats.green,mats.red,mats.blue][Math.floor(Math.random()*3)],false);if(side==='x')art.rotation.y=Math.PI/2;}
for(const x of [-25,-16,-7,7,16,25])poster(x,4,-23.48,'z','', [0xe4c35b,0x83b3a1,0xd2775a][Math.abs(x)%3]);for(const z of [-15,-5,5,15])poster(33.48,4,z,'x','',0xe4c35b);
// Action props: movable-looking but fixed geometry. Small placeable pencils and books around desk ends.
for(const [x,z] of [[-25,-4],[-15,6],[15,-9],[27,2],[-7,14]]){box(world,x,.13,z,1.05,.22,.8,mats.paper);box(world,x+.1,.29,z-.06,.65,.07,.46,mats.red);}

// Player rig: block-built and readable from arena camera; limbs are animated in code.
const colors={Stinklo:0x377dab,Blondini:0xd8aa58,Cosmos:0x74a98b,Thicko:0x775c91};const rigs=new Map();
function makeRig(character='Stinklo',local=false){const root=new THREE.Group();scene.add(root);const model=new THREE.Group();root.add(model);const height=character==='Thicko'?1.18:1;const c=character;
 const shirt=mats.shirt,skin=mat(c==='Cosmos'?0xc99572:c==='Thicko'?0xb77f5e:0xd9aa86),hair=mat(c==='Blondini'?0xd7b25b:0x2c2523),bottoms=[];
 const torso=box(model,0,.98*height,0,.66,.76*height,.38,shirt);const neck=cylinder(model,0,1.39*height,0,.12,.12,.17,skin);const head=box(model,0,1.67*height,0,.48,.5,.44,skin);const haircap=box(model,0,1.92*height,-.015,.51,.18,.48,hair);for(let i=-1;i<=1;i++)box(model,i*.12,1.78*height,.19,.12,.2,.11,hair);
 // button placket + eyes
box(model,0,.98*height,.205,.48,.07,.045,mat(c==='Cosmos'?0x739985:c==='Thicko'?0x624c79:0x28658c),{cast:false});box(model,0,1.05*height,.2,.045,.42,.025,mats.paper,{cast:false});box(model,0,1.31*height,.04,.42,.08,.4,shirt);for(const side of [-1,1]){box(model,side*.33,.99*height,.01,.12,.68,.31,shirt);box(model,side*.42,1.05*height,.02,.1,.17,.27,skin);}for(let y of [1.27,1.12,.97])cylinder(model,.045,y*height,.225,.018,.018,.025,mats.yellow,5).rotation.x=Math.PI/2;
for(let x of [-.1,.1]){box(model,x,1.69*height,.224,.07,.07,.025,mat(0xffffff),{cast:false});box(model,x,1.69*height,.244,.032,.042,.016,mat(0x26333a),{cast:false});}
const limbs=[];for(const x of [-.39,.39]){const arm=new THREE.Group();arm.position.set(x,1.25*height,0);model.add(arm);box(arm,0,-.22*height,0,.2,.5*height,.2,shirt);cylinder(arm,0,-.47*height,0,.105,.11,.15,skin);limbs.push({group:arm,kind:'arm',side:Math.sign(x)});}
for(const x of [-.19,.19]){const leg=new THREE.Group();leg.position.set(x,.61*height,0);model.add(leg);bottoms.push(box(leg,0,-.26*height,0,.22,.58*height,.24,mats.pants));box(leg,0,-.58*height,.06,.25,.15,.38,mats.shoe);limbs.push({group:leg,kind:'leg',side:Math.sign(x)});}
let fringe=null;if(c==='Cosmos'){fringe=box(model,0,1.73*height,.37,.26,.15,.25,hair);fringe.rotation.x=.6;}
if(c==='Stinklo'){for(let i=-1;i<=1;i++)box(model,i*.14,1.94*height,-.08,.13,.18,.33,hair);}
if(c==='Thicko'){for(let x of [-.23,.23])box(model,x,.99*height,.02,.18,.67,.4,shirt);}
const shadow=new THREE.Mesh(new THREE.CircleGeometry(.58,16),new THREE.MeshBasicMaterial({color:0x28343a,transparent:true,opacity:.2}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.03;root.add(shadow);
const label=document.createElement('div');label.className='nametag';label.textContent=local?'YOU':c;document.body.append(label);
if(c==='Stinklo'||c==='Thicko'){const bag=box(model,0,.98*height,-.25,.42,.5,.22,mat(c==='Thicko'?0x584a67:0x4c6170));for(let side of [-1,1])box(model,side*.24,.98*height,-.2,.07,.56,.08,mats.yellow);}
return {root,model,limbs,character,label,action:'',actionUntil:0,phase:Math.random()*7,shadow,bottoms,bottomKind:'',fringe};}
// Runtime client state
let meId=null,selected='Stinklo',joined=false,players=new Map(),socket=null,controlsEnabled=true;const local={x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,cameraYaw:0,onGround:true,slidingUntil:0,dashUntil:0,dashValidateUntil:0,blocking:false,sprinting:false,action:'',actionUntil:0,hp:100,ultimate:0,moveReady:[0,0,0,0],stunUntil:0,removed:false};
const key={};let mouseDown=false,lastFrame=performance.now(),toastTimer;
const chars=[['Stinklo','Air puff specialist','0x377dab'],['Blondini','Punch and kick','0xd8aa58'],['Cosmos','Springy fringe moves','0x74a98b'],['Thicko','Heavy hits, sturdy','0x775c91']];let charEl=document.querySelector('#characters');charEl.className='char-grid';
for(const [name,desc,color] of chars){const b=document.createElement('button');b.className='char-option'+(name===selected?' selected':'');b.innerHTML=`<i class="swatch" style="--c:#${color.slice(2)}"></i><span><b>${name}</b><small>${desc}</small></span>`;b.onclick=()=>{selected=name;document.querySelectorAll('.char-option').forEach(n=>n.classList.toggle('selected',n===b));drawKit();};charEl.append(b);}
document.querySelector('#play').onclick=()=>{joined=true;document.querySelector('#select').classList.add('hidden');document.querySelector('#hud').classList.remove('hidden');local.x=0;local.z=0;local.y=0;local.vx=local.vz=local.vy=0;makeLocal();connect();showToast(`Welcome to class, ${selected}!`);};
function makeLocal(){const old=rigs.get('local');if(old){scene.remove(old.root);old.label.remove();}rigs.set('local',makeRig(selected,true));}
function showToast(t){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),1500);}
function connect(){const proto=location.protocol==='https:'?'wss:':'ws:';socket=new WebSocket(`${proto}//${location.host}`);socket.onopen=()=>{document.querySelector('#status').textContent='CLASS CONNECTED';socket.send(JSON.stringify({type:'select',character:selected,name:selected}));socket.send(JSON.stringify({type:'dummyAI'}));};socket.onclose=()=>{document.querySelector('#status').textContent='RECONNECTING…';setTimeout(()=>joined&&connect(),1500);};socket.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.type==='welcome'){meId=msg.id;return;}if(msg.type==='state')syncPlayers(msg.players);};}
function emit(obj){if(socket?.readyState===1)socket.send(JSON.stringify(obj));}
function updateBottom(r,kind){if(!kind||r.bottomKind===kind)return;r.bottomKind=kind;const color=kind==='red trousers'?0xa94c47:kind==='jorts'?0x547c9c:kind==='shorts'?0x52697c:kind==='sweats'?0x46545e:kind==='joggers'?0x3b596d:kind==='skinny jeans'?0x34495e:0x30485e;for(const leg of r.bottoms){leg.material=mat(color);if(kind==='shorts'||kind==='jorts'){leg.scale.y=.34;leg.position.y=-.37;}else{leg.scale.y=1;leg.position.y=-.26;}}}
function syncPlayers(list){
 const active=new Set();
 for(const p of list){
  if(p.id===meId){
   const wasDead=local.hp<=0;
   if(wasDead&&p.hp>0){local.x=p.x;local.y=p.y;local.z=p.z;local.vx=local.vy=local.vz=0;showToast('Back in the match!');}
   local.hp=p.hp;local.ultimate=p.ultimate;
   if(p.moveCooldowns)local.moveReady=p.moveCooldowns.map(n=>performance.now()/1000+n);
   
   const self=rigs.get('local');if(self)updateBottom(self,p.respawnBottom);
   local.removed=!!p.removed;document.querySelector('#removed-overlay').classList.toggle('hidden',!local.removed);
   if(p.action&&local.lastServerAction!==p.action){if(p.action==='principalWarning')showToast('Principal warning! Move away!');if(p.action==='principal')showToast('Principal called you to the office');}
   local.lastServerAction=p.action||'';
   if(p.stunRemaining>0){local.stunUntil=performance.now()+p.stunRemaining*1000;local.x=p.x;local.y=p.y;local.z=p.z;local.vx=local.vz=0;}else local.stunUntil=0;
   if(p.knockbackRemaining>0||p.launching){local.x=p.x;local.y=p.y;local.z=p.z;local.vx=p.knockbackVX||0;local.vz=p.knockbackVZ||0;if(p.launching){local.vy=p.launchVY||0;local.onGround=false;}}
   document.querySelector('#status').textContent=p.removed?'PRINCIPAL’S OFFICE':p.stunRemaining>0?'CAUGHT OFF GUARD':p.invulnerable>0?`SPAWN SHIELD ${p.invulnerable.toFixed(1)}s`:'CLASS CONNECTED';
   continue;
  }
  active.add(p.id);let r=rigs.get(p.id);
  if(!r){r=makeRig(p.character);rigs.set(p.id,r);}
  if(r.character!==p.character){scene.remove(r.root);r.label.remove();r=makeRig(p.character);rigs.set(p.id,r);}
  updateBottom(r,p.respawnBottom);r.target=p;r.label.textContent=p.name||p.character;
  if(p.action&&r.action!==p.action){if(p.action==='principalWarning')showToast(`${p.name} called the principal!`);if(p.action==='dazzled')showToast(`${p.name} was dazzled!`);r.action=p.action;r.actionUntil=performance.now()+320;}
  else if(!p.action){r.action='';r.actionUntil=0;}
 }
 for(const [id,r] of rigs){if(id!=='local'&&!active.has(id)){scene.remove(r.root);r.label.remove();rigs.delete(id);}}
}
function attack(move){const others=[...rigs.entries()].filter(([id])=>id!=='local').map(([id,r])=>[id,r]);let best=null,bd=Infinity;for(const [id,r] of others){const t=r.target;if(!t)continue;const d=Math.hypot(t.x-local.x,t.z-local.z);if(d<bd){bd=d;best=id;}}if(best)emit({type:'attack',target:best,move});const r=rigs.get('local');r.action=move?'move'+move:'melee';r.actionUntil=performance.now()+420;local.action=r.action;local.actionUntil=r.actionUntil;}
function activateMove(i){const now=performance.now()/1000;if(local.hp<=0||local.removed||local.stunUntil>performance.now()){showToast('Catch your breath first');return;}if(local.moveReady[i-1]>now)return;local.moveReady[i-1]=now+moveBalance[selected][i-1].cooldown;attack(i);moveCue(i);showToast(moveBalance[selected][i-1].name);}
document.querySelector('#hide-controls').onclick=()=>document.querySelector('#game').classList.add('control-hidden');
// Keep all four move names contextual to selected character.
function drawKit(){const kit=document.querySelector('#kit');kit.innerHTML='';moveBalance[selected].forEach((move,i)=>{const el=document.createElement('div');el.className='move';el.id='move'+(i+1);el.innerHTML=`<b>${i+1}</b><small></small><span>${move.name}</span>`;kit.append(el);});}
function collides(nx,nz,feet,sliding){for(const o of solid){if(Math.abs(nx-o.x)>o.w/2+.42||Math.abs(nz-o.z)>o.d/2+.42)continue;if(o.rotation){const dx=nx-o.x,dz=nz-o.z,c=Math.cos(o.rotation),s=Math.sin(o.rotation),lx=dx*c-dz*s,lz=dx*s+dz*c;if(Math.abs(lx)>o.w/2+.42||Math.abs(lz)>o.d/2+.42)continue;}
 if(o.slideUnder&&sliding&&feet<.12)continue;
 // Desk surface is solid to an upright player but permits jumping onto it.
 if(feet>=o.top-.08)continue;return true;}return false;}
function updateLocal(dt){if(!joined)return;if(local.hp<=0||local.removed||local.stunUntil>performance.now()){local.vx=local.vz=0;local.blocking=false;return;}const speed=local.slidingUntil>performance.now()?4.8:key.Shift?8.4:5.7;local.sprinting=!!key.Shift&&local.slidingUntil<performance.now();const forward=(key.w?1:0)-(key.s?1:0),strafe=(key.a?1:0)-(key.d?1:0);const mag=Math.hypot(forward,strafe)||1;const fx=(forward*Math.sin(local.cameraYaw)+strafe*Math.cos(local.cameraYaw))/mag;const fz=(forward*Math.cos(local.cameraYaw)-strafe*Math.sin(local.cameraYaw))/mag;
 const accel=local.slidingUntil>performance.now()?3.5:18;local.vx+=(fx*speed-local.vx)*Math.min(1,accel*dt);local.vz+=(fz*speed-local.vz)*Math.min(1,accel*dt);if(!forward&&!strafe&&local.slidingUntil<performance.now()){local.vx*=Math.pow(.001,dt);local.vz*=Math.pow(.001,dt);}let nx=local.x+local.vx*dt,nz=local.z+local.vz*dt;
 if(collides(nx,local.z,local.y,local.slidingUntil>performance.now())){local.vx=0;nx=local.x;}if(collides(nx,nz,local.y,local.slidingUntil>performance.now())){local.vz=0;nz=local.z;}local.x=THREE.MathUtils.clamp(nx,-32.3,32.3);local.z=THREE.MathUtils.clamp(nz,-22.3,22.3);
 if(!local.onGround){local.vy-=19*dt;local.y+=local.vy*dt;if(local.y<=0){local.y=0;local.vy=0;local.onGround=true;}}
 // Land on reachable desks, shelves and science platforms while falling.
 if(local.vy<=0){let landing=null;for(const o of [...solid,...platforms]){let dx=Math.abs(local.x-o.x),dz=Math.abs(local.z-o.z);if(o.rotation){const c=Math.cos(o.rotation),sn=Math.sin(o.rotation),lx=(local.x-o.x)*c-(local.z-o.z)*sn,lz=(local.x-o.x)*sn+(local.z-o.z)*c;dx=Math.abs(lx);dz=Math.abs(lz);}if(dx<o.w/2-.12&&dz<o.d/2-.12&&local.y<=o.top&&local.y-local.vy*dt>=o.top-.025&&(!landing||o.top>landing.top))landing=o;}if(landing){local.y=landing.top;local.vy=0;local.onGround=true;}} if(local.onGround&&local.y>.01){const supported=[...solid,...platforms].some(o=>{let dx=Math.abs(local.x-o.x),dz=Math.abs(local.z-o.z);if(o.rotation){const c=Math.cos(o.rotation),sn=Math.sin(o.rotation),lx=(local.x-o.x)*c-(local.z-o.z)*sn,lz=(local.x-o.x)*sn+(local.z-o.z)*c;dx=Math.abs(lx);dz=Math.abs(lz);}return Math.abs(o.top-local.y)<.04&&dx<o.w/2-.12&&dz<o.d/2-.12;});if(!supported)local.onGround=false;}
 let moving=Math.hypot(local.vx,local.vz);if(moving>.5&&local.slidingUntil<performance.now())local.yaw=Math.atan2(local.vx,local.vz);emit({type:'input',x:local.x,y:local.y,z:local.z,vx:local.vx,vy:local.vy,vz:local.vz,yaw:local.yaw,blocking:local.blocking,sliding:local.slidingUntil>performance.now(),sprinting:local.sprinting,dashing:local.dashValidateUntil>performance.now()});
}
function updateRig(r,dt,isLocal=false){const p=isLocal?local:r.target;if(!p)return;let x=p.x,y=p.y,z=p.z,yaw=p.yaw||0;if(!isLocal){const a=1-Math.exp(-dt*10);r.root.position.lerp(new THREE.Vector3(x,y,z),a);r.root.rotation.y+=THREE.MathUtils.euclideanModulo(yaw-r.root.rotation.y+Math.PI,Math.PI*2)-Math.PI; r.root.rotation.y*=1;}
 else{r.root.position.set(x,y,z);r.root.rotation.y=local.yaw;}
 const moving=Math.hypot(p.vx||0,p.vz||0),phase=(r.phase+=dt*(5+moving*2)),ragdoll=!!(p.knockbackRemaining>0||p.launching||p.hp<=0);if(ragdoll){r.model.rotation.z=Math.sin(phase*4)*.55;r.model.rotation.x=p.launching?Math.sin(phase*3)*.35:.28;}else{r.model.rotation.z=0;if(!sliding)r.model.rotation.x=0;}const sliding=isLocal?local.slidingUntil>performance.now():p.sliding;const blocking=p.blocking;const action=isLocal?local.action:r.action;const active=(isLocal?local.actionUntil:r.actionUntil)>performance.now();
 r.model.position.y=sliding?-.34:Math.abs(Math.sin(phase*2))*Math.min(.09,moving*.012);r.model.rotation.x=sliding?.28:0;r.model.rotation.z=0;
 const moveNumber=Number(action.match(/^move([1-4])$/)?.[1]||0);
 for(const l of r.limbs){let a=Math.sin(phase+(l.kind==='leg'?0:Math.PI))*(moving>.25?.38:0);if(active){a=0;if(action==='jump'){a=l.kind==='arm'?-2.25*l.side:l.side>0?-.9:-.3;}else if(action==='melee'){a=l.kind==='arm'&&l.side<0?-1.9:0;}else if(action==='ultimate'||action==='dazzled')a=l.kind==='arm'?-1.8:0;else if(moveNumber){if(r.character==='Blondini'||r.character==='Thicko'){if(moveNumber===3)a=l.kind==='leg'?(l.side>0?-1.15:.15):-.2;else if(moveNumber===4)a=l.kind==='arm'?-2.15:l.side>0?-.45:0;else if(moveNumber===2)a=l.kind==='arm'?-1.15*l.side:0;else a=l.kind==='arm'&&l.side<0?-1.45:0;}else if(r.character==='Cosmos'){if(moveNumber===3)a=l.kind==='leg'?(l.side>0?-.8:.3):-.45;else a=l.kind==='arm'?(moveNumber===4?-1.7:-.8):0;}else a=l.kind==='arm'?(moveNumber===2?-1.4*l.side:l.side<0?-1.35:-.15):0;}else if(action==='principalWarning')a=l.kind==='arm'?-1.6:0;}if(ragdoll){l.group.rotation.x=l.kind==='arm'?Math.sin(phase*3+l.side)*1.2:Math.sin(phase*2+l.side)*.75;l.group.rotation.z=l.kind==='arm'?l.side*1.15:0;}else if(blocking&&l.kind==='arm'){l.group.rotation.x=-.65;if(l.side<0)l.group.rotation.z=-.95;else l.group.rotation.z=.95;}else{l.group.rotation.x=a;l.group.rotation.z=0;}}
 if(r.fringe){const stretch=active&&moveNumber>0?1.7+(moveNumber===2?1:0):1;r.fringe.scale.z=stretch;r.fringe.position.z=.37+(stretch-1)*.15;}
 if(sliding){r.model.rotation.x=.22;r.model.position.y=-.36;}else if(active){r.model.rotation.x=action==='jump'?Math.sin((1-(r.actionUntil-performance.now())/420)*Math.PI)*Math.PI*1.7:moveNumber===4?.2:0;}
 r.root.visible=isLocal?!local.removed:!p.removed;r.label.style.left=`${(new THREE.Vector3(x,y+2.35,z)).project(camera).x*.5*innerWidth+innerWidth/2}px`;r.label.style.top=`${-new THREE.Vector3(x,y+2.35,z).project(camera).y*.5*innerHeight+innerHeight/2}px`;r.label.style.opacity=(!r.root.visible||new THREE.Vector3(x,y+2.35,z).project(camera).z>=1)?'0':'1';
}
// Small friendly effects: dash streaks and colored rings, used only for important action cues.
const effects=[];function ring(x,y,z,color=0xf2c45c){const mesh=new THREE.Mesh(new THREE.TorusGeometry(.55,.055,6,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));mesh.rotation.x=Math.PI/2;mesh.position.set(x,y+.12,z);scene.add(mesh);effects.push({mesh,life:.4,max:.4,disposeGeometry:true});}
function moveCue(i){const color=selected==='Stinklo'?0x8db9a9:selected==='Cosmos'?0xe3bf70:selected==='Thicko'?0xd3a95a:0xf0d6a1;ring(local.x,local.y,local.z,color);const forward=new THREE.Vector3(Math.sin(local.yaw),0,Math.cos(local.yaw));const count=selected==='Stinklo'&&i===2?5:2;for(let n=0;n<count;n++){let mesh;if(selected==='Cosmos'){mesh=box(scene,0,0,0,.14,.14,.55,mat(0x302822));mesh.rotation.y=local.yaw;}else mesh=new THREE.Mesh(new THREE.SphereGeometry(.2+(n%2)*.08,8,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.82}));mesh.position.set(local.x+forward.x*(.8+n*.36),local.y+1.1+(n%2)*.12,local.z+forward.z*(.8+n*.36));scene.add(mesh);effects.push({mesh,life:.36,max:.36,velocity:forward.clone().multiplyScalar(1.8)});}}
function updateCamera(dt){const focus=new THREE.Vector3(local.x,local.y+1,local.z);const dist=9.2;const target=new THREE.Vector3(local.x-Math.sin(local.cameraYaw)*dist,local.y+4.4,local.z-Math.cos(local.cameraYaw)*dist);camera.position.lerp(target,1-Math.exp(-dt*7));camera.lookAt(focus);}
function updateHud(){if(!joined)return;document.querySelector('#healthfill').style.width=`${local.hp}%`;document.querySelector('#hptext').textContent=Math.round(local.hp);document.querySelector('#ultfill').style.width=`${local.ultimate}%`;document.querySelector('#ultbtn').textContent=local.ultimate>=100?'READY':'CHARGING';for(let i=1;i<=4;i++){const el=document.querySelector('#move'+i);if(!el)continue;const rem=Math.max(0,local.moveReady[i-1]-performance.now()/1000);el.classList.toggle('cool',rem>0);el.querySelector('small').textContent=rem?rem.toFixed(1):'';}}
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.04,(t-lastFrame)/1000);lastFrame=t;updateLocal(dt);updateCamera(dt);const lp=rigs.get('local');if(lp)updateRig(lp,dt,true);for(const [id,r] of rigs)if(id!=='local')updateRig(r,dt);for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;e.mesh.scale.multiplyScalar(1+dt*2.2);if(e.velocity)e.mesh.position.addScaledVector(e.velocity,dt);e.mesh.material.opacity=Math.max(0,e.life/e.max);if(e.life<=0){scene.remove(e.mesh);if(e.disposeGeometry)e.mesh.geometry.dispose();e.mesh.material.dispose();effects.splice(i,1);}}updateHud();renderer.render(scene,camera);}requestAnimationFrame(loop);
// Keyboard and mouse actions
addEventListener('keydown',e=>{const k=e.key.toLowerCase();key[k]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(!joined)return;if(k===' '&&local.onGround){local.vy=8.2;local.onGround=false;local.action='jump';local.actionUntil=performance.now()+420;}if(k==='q'&&performance.now()>local.dashUntil){local.dashUntil=performance.now()+900;local.dashValidateUntil=performance.now()+200;const dir=(key.w||key.s||key.a||key.d)?new THREE.Vector2((key.a?1:0)-(key.d?1:0),(key.w?1:0)-(key.s?1:0)).normalize():new THREE.Vector2(0,1);local.vx=Math.sin(local.cameraYaw)*dir.y+Math.cos(local.cameraYaw)*dir.x;local.vz=Math.cos(local.cameraYaw)*dir.y-Math.sin(local.cameraYaw)*dir.x;local.vx*=14;local.vz*=14;ring(local.x,local.y,local.z,0xd9eff1);showToast('DASH!');}if(k==='c'){local.slidingUntil=performance.now()+750;local.vx*=1.35;local.vz*=1.35;}if(k==='f')local.blocking=true;if(k==='1'||k==='2'||k==='3'||k==='4')activateMove(Number(k));if(k==='r'&&local.ultimate>=100){emit({type:'ult'});ring(local.x,local.y,local.z,0xffdc7d);showToast('ULTIMATE!');}});
addEventListener('keyup',e=>{key[e.key.toLowerCase()]=false;if(e.key.toLowerCase()==='f')local.blocking=false;});addEventListener('blur',()=>{for(const k in key)key[k]=false;local.blocking=false;});
document.querySelector('#world').addEventListener('click',()=>{if(joined&&document.pointerLockElement!==document.querySelector('#world'))document.querySelector('#world').requestPointerLock();});document.addEventListener('pointerlockchange',()=>{document.querySelector('#crosshair').style.opacity=document.pointerLockElement?'1':'.5';});addEventListener('mousedown',e=>{if(joined){if(e.button===2){if(document.pointerLockElement!==document.querySelector('#world'))document.querySelector('#world').requestPointerLock();}else if(e.button===0){mouseDown=true;attack(0);}}});addEventListener('mouseup',()=>mouseDown=false);addEventListener('mousemove',e=>{if(joined&&document.pointerLockElement===document.querySelector('#world'))local.cameraYaw-=e.movementX*.003;});addEventListener('contextmenu',e=>e.preventDefault());document.querySelector('#ultbtn').onclick=()=>{if(local.ultimate>=100){emit({type:'ult'});ring(local.x,local.y,local.z,0xffdc7d);showToast('ULTIMATE!');}};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});drawKit();




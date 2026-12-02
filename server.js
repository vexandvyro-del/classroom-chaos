const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const kits = require('./balance.json');
const THREE_PATH = path.join(__dirname, 'node_modules', 'three');
const ROOT = __dirname;
const PORT = process.env.PORT || 3000;
const mime = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.png':'image/png', '.svg':'image/svg+xml' };
const server = http.createServer((req,res) => {
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{'Allow':'GET, HEAD'});return res.end();}
  let url;try{url=decodeURIComponent((req.url||'/').split('?')[0]);}catch{res.writeHead(400);return res.end('Bad path');}
  const vendor=url.startsWith('/vendor/three/'),base=path.resolve(vendor?THREE_PATH:ROOT);
  const relative=vendor?url.slice('/vendor/three/'.length):(url==='/'?'index.html':url.replace(/^\/+/,''));
  const file=path.resolve(base,relative);
  if(file!==base&&!file.startsWith(base+path.sep)){res.writeHead(403);return res.end();}
  fs.readFile(file, (err,data) => { if(err){res.writeHead(404);return res.end('Not found');} res.writeHead(200, {'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});if(req.method==='HEAD')return res.end();res.end(data); });
});
const wss = new WebSocketServer({ server, maxPayload:16*1024 });
const peers = new Map();
const now = () => Date.now()/1000;
function send(ws,data){ if(ws.readyState===1) ws.send(JSON.stringify(data)); }
function setAction(p,name,duration=.32){p.action=name;p.actionUntil=now()+duration;}
function spawn(p){ p.x=p.dummy?0:(Math.random()-.5)*12;p.z=p.dummy?-4:(Math.random()-.5)*12;p.y=0;p.vx=0;p.vy=0;p.vz=0;p.knockbackVX=0;p.knockbackVZ=0;p.knockbackUntil=0;p.launchVY=0;p.launchUntil=0;p.hp=100;p.stun=0;p.removedUntil=0;p.blocking=false;p.sliding=false;p.sprinting=false;p.invulnerable=now()+1.5;p.ultimate=p.ultimate||0;p.dashReady=0;p.dashUntil=0;p.action='';p.actionUntil=0;p.respawnBottom=['jeans','jorts','joggers','sweats','skinny jeans','red trousers','shorts'][Math.floor(Math.random()*7)]; }
function blocked(x,z,y){if(y>1.13)return false;for(const dz of [-15,-10,-5,5,10,15])for(const dx of [-24,-18,-12,12,18,24]){const rot=(dx+dz)%3===0?Math.PI/2:0,c=Math.cos(rot),s=Math.sin(rot),lx=(x-dx)*c-(z-dz)*s,lz=(x-dx)*s+(z-dz)*c;if(Math.abs(lx)<1.45&&Math.abs(lz)<.9)return true;}return false;}
function stepPhysics(){const t=now(),dt=.05;for(const p of peers.values()){if(p.dummy&&p.aiEnabled&&process.env.CLASSROOM_TEST!=='1'){const target=[...peers.values()].filter(q=>q.ws&&q.hp>0).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];if(target){const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz)||1;p.yaw=Math.atan2(dx,dz);if(d>1.7){const nx=p.x+dx/d*1.9*dt,nz=p.z+dz/d*1.9*dt;if(!blocked(nx,p.z,p.y))p.x=nx;if(!blocked(p.x,nz,p.y))p.z=nz;p.vx=dx/d*1.9;p.vz=dz/d*1.9;}else if((p.nextHit||0)<=t){p.nextHit=t+1.35;p.action='melee';p.actionUntil=t+.4;target.hp=Math.max(0,target.hp-4);knockback(target,Math.atan2(-dx,-dz),2.2,t);if(target.hp<=0)setTimeout(()=>{if(peers.has(target.id))spawn(target)},2200);}}}if(p.knockbackUntil>t){p.x=Math.max(-32,Math.min(32,p.x+p.knockbackVX*dt));p.z=Math.max(-22,Math.min(22,p.z+p.knockbackVZ*dt));p.knockbackVX*=Math.exp(-5*dt);p.knockbackVZ*=Math.exp(-5*dt);}else{p.knockbackVX=0;p.knockbackVZ=0;}if(p.launchUntil>t){p.y+=p.launchVY*dt;p.launchVY-=19*dt;if(p.y<=0){p.y=0;p.launchVY=0;p.launchUntil=0;}}}}
function broadcast(){
  const t=now();
  const packet=JSON.stringify({type:'state',players:[...peers.values()].map(p=>({
    id:p.id,name:p.name,character:p.character,x:p.x,y:p.y,z:p.z,yaw:p.yaw,vx:p.vx,vz:p.vz,
    knockbackVX:p.knockbackVX,knockbackVZ:p.knockbackVZ,knockbackRemaining:Math.max(0,p.knockbackUntil-t),
    launching:p.launchUntil>t,launchVY:p.launchVY,hp:p.hp,blocking:p.blocking,sliding:p.sliding,sprinting:p.sprinting,
    stun:p.stun>t,stunRemaining:Math.max(0,p.stun-t),removed:p.removedUntil>t,removedRemaining:Math.max(0,p.removedUntil-t),
    invulnerable:Math.max(0,p.invulnerable-t),action:p.actionUntil>t?p.action:'',
    moveCooldowns:[1,2,3,4].map(i=>Math.max(0,(p.cooldowns[`move${i}`]||0)-t)),
    respawnBottom:p.respawnBottom,ultimate:p.ultimate
  }))});
  for(const p of peers.values())if(p.ws&&p.ws.readyState===1)p.ws.send(packet);
}
function knockback(target,angle,push,t=now()){target.knockbackVX+=Math.sin(angle)*push;target.knockbackVZ+=Math.cos(angle)*push;target.knockbackUntil=t+.45;}
function combat(attacker, message){
  const target=peers.get(message.target),t=now();
  if(attacker.hp<=0||attacker.stun>t||attacker.removedUntil>t||!target||target===attacker||target.hp<=0||target.removedUntil>t||target.invulnerable>t)return;
  const move=message.move,special=Number.isInteger(move)&&move>=1&&move<=4;
  const cfg=special?kits[attacker.character][move-1]:{range:3.2,cooldown:.65,push:4,damage:7};
  if(Math.hypot(target.x-attacker.x,target.z-attacker.z)>cfg.range)return;
  const key=special?'move'+move:'melee';if((attacker.cooldowns[key]||0)>t)return;
  attacker.cooldowns[key]=t+cfg.cooldown;setAction(attacker,special?'move'+move:'melee');
  const victims=cfg.area?[...peers.values()].filter(q=>q!==attacker&&q.hp>0&&q.removedUntil<=t&&Math.hypot(q.x-attacker.x,q.z-attacker.z)<=cfg.range):[target];let hitCount=0;
  for(const victim of victims){
    if(victim.invulnerable>t)continue;
    const dx=victim.x-attacker.x,dz=victim.z-attacker.z,a=Math.atan2(dx,dz),incoming=Math.atan2(attacker.x-victim.x,attacker.z-victim.z);
    const diff=Math.atan2(Math.sin(incoming-victim.yaw),Math.cos(incoming-victim.yaw));
    if(victim.blocking&&Math.abs(diff)<.95){setAction(victim,'block',.2);attacker.ultimate=Math.min(100,attacker.ultimate+5);continue;}
    let damage=special?cfg.damage:7,push=cfg.push;
    // Copycat echoes the selected opponent's last landed special at reduced strength.
    if(attacker.character==='Stinklo'&&move===4&&victim.lastSpecial&&t-victim.lastSpecial.time<12){damage=Math.max(4,victim.lastSpecial.damage*.6);push=Math.max(3,victim.lastSpecial.push*.6);}
    victim.hp=Math.max(0,victim.hp-damage*(victim.character==='Thicko'?.75:1));knockback(victim,a,push,t);if(cfg.launch){victim.launchVY=cfg.launch;victim.launchUntil=t+Math.max(.75,2*cfg.launch/19+.2);}
    if(cfg.disable)victim.stun=t+cfg.disable;
    if(special)attacker.lastSpecial={damage,push,time:t};hitCount++;
    if(victim.hp<=0)setTimeout(()=>{if(peers.has(victim.id))spawn(victim);},2200);
  }
  if(hitCount)attacker.ultimate=Math.min(100,attacker.ultimate+(special?10:8));
}
wss.on('connection',ws=>{
  ws.on('error',()=>{});
  const id=Math.random().toString(36).slice(2,9); const p={id,ws,name:'Student',character:'Stinklo',x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,hp:100,ultimate:0,blocking:false,sliding:false,sprinting:false,stun:0,removedUntil:0,cooldowns:{},lastInput:now(),action:''};spawn(p);peers.set(id,p);send(ws,{type:'welcome',id});
  ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return} if(m.type==='dummyAI'){const bot=peers.get('practice-dummy');if(bot)bot.aiEnabled=true;return;}if(m.type==='select'){if(['Stinklo','Blondini','Cosmos','Thicko'].includes(m.character))p.character=m.character;if(typeof m.name==='string')p.name=m.name.slice(0,18);return;}if(m.type==='input'){
      const t=now(), elapsed=t-p.lastInput;if(elapsed<.025)return;p.lastInput=t;if(p.hp<=0||p.stun>t||p.removedUntil>t)return;
      const dt=Math.min(.1,Math.max(.025,elapsed));const reqX=Number(m.x),reqZ=Number(m.z),reqY=Number(m.y);if(!Number.isFinite(reqX)||!Number.isFinite(reqZ)||!Number.isFinite(reqY))return;
      const wantsDash=!!m.dashing;if(wantsDash&&p.dashReady<=t){p.dashReady=t+.9;p.dashUntil=t+.2;}
      const maxSpeed=p.dashUntil>t?16:(m.sliding?8.5:(m.sprinting?9.5:6.5));let dx=reqX-p.x,dz=reqZ-p.z,dist=Math.hypot(dx,dz),maxStep=maxSpeed*dt+.05;if(dist>maxStep){dx*=maxStep/dist;dz*=maxStep/dist;}
      p.x=Math.max(-32,Math.min(32,p.x+dx));p.z=Math.max(-22,Math.min(22,p.z+dz));if(p.launchUntil<=t){const maxYStep=10*dt+.16;p.y=Math.max(0,Math.min(5,p.y+Math.max(-maxYStep,Math.min(maxYStep,reqY-p.y))));}
      const velocityLimit=p.dashUntil>t?16:(m.sprinting?10:8);p.vx=Math.max(-velocityLimit,Math.min(velocityLimit,Number(m.vx)||0));p.vy=Math.max(-10,Math.min(10,Number(m.vy)||0));p.vz=Math.max(-velocityLimit,Math.min(velocityLimit,Number(m.vz)||0));p.yaw=Number.isFinite(Number(m.yaw))?Number(m.yaw):p.yaw;p.blocking=!!m.blocking;p.sliding=!!m.sliding;p.sprinting=!!m.sprinting;
    }
    if(m.type==='attack')combat(p,m);if(m.type==='ult'&&p.hp>0&&p.stun<=now()&&p.removedUntil<=now()&&p.ultimate>=100){
      const targets=[...peers.values()].filter(q=>q!==p&&q.hp>0&&q.removedUntil<=now()&&q.invulnerable<=now()&&Math.hypot(q.x-p.x,q.z-p.z)<=9).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
      if(!(p.character==='Cosmos'&&!targets.length)){
        p.ultimate=0;setAction(p,'ultimate',.9);
        if(p.character==='Cosmos'){const victim=targets[0];setAction(victim,'principalWarning',1);setTimeout(()=>{if(!peers.has(victim.id)||victim.hp<=0)return;if(Math.hypot(victim.x-p.x,victim.z-p.z)>9){setAction(victim,'escaped',.5);return;}victim.removedUntil=now()+6;setAction(victim,'principal',1.2);setTimeout(()=>{if(peers.has(victim.id)&&victim.removedUntil){victim.removedUntil=0;victim.hp=100;victim.x=(Math.random()-.5)*12;victim.z=(Math.random()-.5)*12;victim.invulnerable=now()+1.5;}},6000);},1000);}
      else for(const victim of targets){const dx=victim.x-p.x,dz=victim.z-p.z,l=Math.hypot(dx,dz)||1;if(p.character==='Blondini'){victim.stun=now()+1.25;setAction(victim,'dazzled',1.25);}else{knockback(victim,Math.atan2(dx,dz),11);if(p.character==='Thicko')victim.hp=Math.max(0,victim.hp-12*(victim.character==='Thicko'?.75:1));if(victim.hp===0)setTimeout(()=>{if(peers.has(victim.id))spawn(victim)},2200);}}
      }
    }
  });ws.on('close',()=>peers.delete(id));
});
const dummy={id:'practice-dummy',ws:null,name:'Weakest Dummy',character:'Stinklo',x:0,y:0,z:-4,yaw:0,vx:0,vy:0,vz:0,hp:100,ultimate:0,blocking:false,sliding:false,sprinting:false,stun:0,removedUntil:0,cooldowns:{},lastInput:now(),action:'',dummy:true,respawnBottom:'shorts'};spawn(dummy);dummy.x=0;dummy.z=-4;dummy.invulnerable=0;peers.set(dummy.id,dummy);
setInterval(()=>{stepPhysics();broadcast();},50);
server.listen(PORT,()=>console.log(`Classroom Chaos ready on ${PORT}`));








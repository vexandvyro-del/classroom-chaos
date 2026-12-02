const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { after, afterEach, before, test } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const http = require('node:http');
const WebSocket = require('ws');
const path = require('node:path');
const balance = require('../balance.json');

let serverProcess, baseUrl, clients = [];
async function freePort() {
  const s = net.createServer(); s.listen(0, '127.0.0.1'); await once(s, 'listening');
  const port = s.address().port; await new Promise(resolve => s.close(resolve)); return port;
}
async function waitFor(fn, timeout = 2500) {
  const start = Date.now();
  while (Date.now() - start < timeout) { const value = await fn(); if (value) return value; await new Promise(r => setTimeout(r, 30)); }
  throw new Error('Timed out waiting for expected game state');
}
async function connect() {
  const ws = new WebSocket(baseUrl.replace('http', 'ws'));
  clients.push(ws); const welcomeReady = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('No welcome packet')), 2000);
    ws.on('message', raw => { const m = JSON.parse(raw); if (m.type === 'welcome') { clearTimeout(timeout); resolve(m); } });
  });
  await once(ws, 'open'); const welcome = await welcomeReady;
  return { ws, id: welcome.id, send: data => ws.send(JSON.stringify(data)) };
}
async function getState(client, predicate) {
  return new Promise((resolve, reject) => {
    let lastState;
    const timer = setTimeout(() => { client.ws.off('message', listener); reject(new Error('Timed out waiting for state packet. Last state: '+JSON.stringify(lastState?.players?.map(p=>({id:p.id,x:p.x,z:p.z,yaw:p.yaw,hp:p.hp,blocking:p.blocking}))))); }, 2000);
    function listener(raw) { const m=JSON.parse(raw); if(m.type==='state'){lastState=m;if(predicate(m)){clearTimeout(timer);client.ws.off('message',listener);resolve(m);}} }
    client.ws.on('message',listener);
  });
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function moveTo(client,x,z,yaw=0,blocking=false){
  const start=await getState(client,s=>s.players.some(p=>p.id===client.id));
  const p=start.players.find(q=>q.id===client.id),dx=x-p.x,dz=z-p.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22));
  for(let i=1;i<=steps;i++){client.send({type:'input',x:p.x+dx*i/steps,y:0,z:p.z+dz*i/steps,vx:0,vy:0,vz:0,yaw,blocking});await sleep(36);}
  return getState(client,s=>{const q=s.players.find(v=>v.id===client.id);return q&&Math.hypot(q.x-x,q.z-z)<.35;});
}

before(async () => {
  const port = await freePort(); baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  await waitFor(async () => { try { const r=await fetch(baseUrl);return r.ok; } catch { return false; } });
});
after(async () => {
  for (const ws of clients) if (ws.readyState < WebSocket.CLOSING) ws.close();
  if (serverProcess) { serverProcess.kill(); await once(serverProcess, 'exit').catch(()=>{}); }
});
afterEach(async () => {
  for (const ws of clients) if (ws.readyState < WebSocket.CLOSING) ws.close();
  await new Promise(r=>setTimeout(r,40)); clients=[];
});

test('serves the game page and the installed Three.js module', async () => {
  const page=await fetch(baseUrl), html=await page.text();
  assert.equal(page.status,200); assert.match(html,/Classroom Chaos/i); assert.match(html,/client\.js/);
  const three=await fetch(`${baseUrl}/vendor/three/build/three.module.js`);
  assert.equal(three.status,200); assert.match(three.headers.get('content-type'),/javascript/);
  const moves=await fetch(`${baseUrl}/balance.json`);assert.equal(moves.status,200);
  assert.deepEqual(await moves.json(),balance);
});

test('static file serving refuses paths that escape the game and Three.js folders', async () => {
  const port=Number(new URL(baseUrl).port);
  const response=await new Promise((resolve,reject)=>http.get({hostname:'127.0.0.1',port,path:'/vendor/three/%2e%2e/%2e%2e/server.js'},resolve).on('error',reject));
  let body='';for await(const chunk of response)body+=chunk;
  assert.ok(response.statusCode===403||response.statusCode===404,'file traversal must not serve server.js');
  assert.ok(!body.includes('WebSocketServer'));
});

test('oversized multiplayer messages are closed without stopping the game server', async () => {
  const ws=new WebSocket(baseUrl.replace('http','ws'));clients.push(ws);ws.on('error',()=>{});await once(ws,'open');
  const closed=new Promise(resolve=>ws.once('close',(code)=>resolve(code)));
  ws.send('x'.repeat(20*1024));
  assert.equal(await closed,1009);
  const next=await connect();assert.ok(next.id,'the server must accept a new player after closing bad input');
});

test('welcomes players and synchronizes selected character and health', async () => {
  const a=await connect(), b=await connect();
  a.send({type:'select',character:'Cosmos',name:'Cosmos'});
  const state=await getState(a,s=>s.players.some(p=>p.id===a.id&&p.character==='Cosmos'));
  assert.equal(state.players.length,2);
  assert.ok(state.players.every(p=>p.hp===100));
});

test('rejects invalid characters and keeps movement within arena bounds', async () => {
  const a=await connect(); a.send({type:'select',character:'Hacker'});
  await sleep(35);
  const before=await getState(a,s=>s.players.some(p=>p.id===a.id));
  const initial=before.players.find(p=>p.id===a.id);
  a.send({type:'input',x:500,y:500,z:-500,vx:18,vy:15,vz:-18,yaw:0});
  const state=await getState(a,s=>s.players.some(p=>p.id===a.id));
  const p=state.players.find(p=>p.id===a.id);
  assert.equal(p.character,'Stinklo'); assert.ok(Math.abs(p.x)<=32); assert.ok(Math.abs(p.z)<=22);
  assert.ok(Math.hypot(p.x-initial.x,p.z-initial.z)<1,'a single client packet must not teleport across the room');
  assert.ok(p.y<1,'a single client packet must not teleport vertically');
});

test('repeated movement packets cannot exceed the walk-speed budget', async () => {
  const a=await connect();await sleep(40);
  let state=await getState(a,s=>s.players.some(p=>p.id===a.id));
  const initial=state.players.find(p=>p.id===a.id),startX=initial.x,startZ=initial.z;
  for(let i=1;i<=20;i++){a.send({type:'input',x:startX+i*.4,y:0,z:startZ,vx:8,vy:0,vz:0,yaw:Math.PI/2});await sleep(30);}
  state=await getState(a,s=>s.players.some(p=>p.id===a.id&&p.x>startX+.5));
  const moved=state.players.find(p=>p.id===a.id).x-startX;
  assert.ok(moved<5.5,`walk-speed movement over 0.6s should stay bounded, got ${moved.toFixed(2)}m`);
});

test('valid nearby attacks reduce health and cooldown blocks repeat tags', async () => {
  const a=await connect(),b=await connect();
  await new Promise(r=>setTimeout(r,1550));
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,0);
  a.send({type:'attack',target:b.id,move:0});
  let state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===93));
  a.send({type:'attack',target:b.id,move:0});
  await new Promise(r=>setTimeout(r,180)); state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===93));
  assert.equal(state.players.find(p=>p.id===b.id).hp,93);
});

test('blocks guard only from the front', async () => {
  const a=await connect(),b=await connect();
  await new Promise(r=>setTimeout(r,1550));
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,-Math.PI/2,true);
  await getState(a,s=>s.players.some(p=>p.id===b.id&&p.blocking));
  a.send({type:'attack',target:b.id,move:0});
  let state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===100));
  assert.equal(state.players.find(p=>p.id===b.id).hp,100);
  await sleep(700);
  b.send({type:'input',x:2,y:0,z:0,vx:0,vy:0,vz:0,yaw:Math.PI,blocking:true});
  await sleep(35);
  await getState(a,s=>s.players.some(p=>p.id===b.id&&p.yaw===Math.PI));
  a.send({type:'attack',target:b.id,move:0});
  state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===93));
  assert.equal(state.players.find(p=>p.id===b.id).hp,93);
});

test('healing has a server-side cooldown and health cap', async () => {
  const a=await connect(),b=await connect();
  await new Promise(r=>setTimeout(r,1550));
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,0);
  b.send({type:'heal'});
  let state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===100));
  assert.equal(state.players.find(p=>p.id===b.id).healCooldown,0,'healing at full health must not waste the cooldown');
  a.send({type:'attack',target:b.id,move:0});
  await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===93));
  b.send({type:'heal'});
  state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===100));
  b.send({type:'heal'}); await new Promise(r=>setTimeout(r,150));
  state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===100&&p.healCooldown>23));
  assert.equal(state.players.find(p=>p.id===b.id).hp,100);
});

test('move cooldowns come from shared balance data and remote actions expire', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  a.send({type:'select',character:'Blondini',name:'Blondini'});
  await getState(a,s=>s.players.some(p=>p.id===a.id&&p.character==='Blondini'));
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,0);
  a.send({type:'attack',target:b.id,move:1});
  let state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===91));
  const player=state.players.find(p=>p.id===a.id);
  assert.ok(player.moveCooldowns[0]>1.7&&player.moveCooldowns[0]<=2);
  assert.equal(player.action,'move1');
  await sleep(500);
  state=await getState(a,s=>s.players.some(p=>p.id===a.id&&p.action===''));
  assert.equal(state.players.find(p=>p.id===a.id).action,'');
  assert.equal(balance.Blondini[0].cooldown,2);
});

test('long-range breath has its own range, cooldown, and server knockback', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,8,0,0);
  a.send({type:'attack',target:b.id,move:1});
  let state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===100));
  assert.equal(state.players.find(p=>p.id===a.id).moveCooldowns[0],0,'out-of-range use must not spend the move');
  a.send({type:'attack',target:b.id,move:2});
  state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===89&&p.x>8.3));
  assert.ok(state.players.find(p=>p.id===a.id).moveCooldowns[1]>5.7);
});

test('Stinklo Copycat returns a weaker version of the opponent’s landed special', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  a.send({type:'select',character:'Stinklo',name:'Stinklo'});b.send({type:'select',character:'Cosmos',name:'Cosmos'});
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,-Math.PI/2);
  b.send({type:'attack',target:a.id,move:2});
  await getState(a,s=>s.players.some(p=>p.id===a.id&&p.hp===89));await sleep(500);
  a.send({type:'attack',target:b.id,move:4});
  const state=await getState(a,s=>s.players.some(p=>p.id===b.id&&Math.abs(p.hp-93.4)<.01));
  assert.ok(state.players.find(p=>p.id===a.id).moveCooldowns[3]>11.7);
});

test('Blondini Uppercut launches an opponent and the server brings them back down', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  a.send({type:'select',character:'Blondini',name:'Blondini'});
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,0);
  a.send({type:'attack',target:b.id,move:4});
  const airborne=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.y>.15));
  assert.ok(airborne.players.find(p=>p.id===b.id).launching);
  const landed=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.y===0&&!p.launching));
  assert.equal(landed.players.find(p=>p.id===b.id).hp,84);
});

test('Cosmos gives a warning, removes one target briefly, then returns them safely', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  a.send({type:'select',character:'Cosmos',name:'Cosmos'});b.send({type:'select',character:'Stinklo',name:'Stinklo'});
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,-Math.PI/2,true);
  for(let i=1;i<=20;i++){
    a.send({type:'attack',target:b.id,move:0});
    await getState(a,s=>s.players.some(p=>p.id===a.id&&p.ultimate>=i*5));
    if(i<20)await sleep(670);
  }
  const charged=await getState(a,s=>s.players.some(p=>p.id===a.id&&p.ultimate===100));
  assert.equal(charged.players.find(p=>p.id===b.id).hp,100,'a successful block prevents damage');
  a.send({type:'ult'});
  const warning=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.action==='principalWarning'));
  assert.equal(warning.players.find(p=>p.id===a.id).ultimate,0);
  const removed=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.removed));
  assert.ok(removed.players.find(p=>p.id===b.id).removedRemaining>5);
  const fixed=removed.players.find(p=>p.id===b.id).x;
  b.send({type:'input',x:fixed+2,y:0,z:0,vx:8,vy:0,vz:0,yaw:0});await sleep(120);
  const stillRemoved=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.removed));
  assert.equal(stillRemoved.players.find(p=>p.id===b.id).x,fixed,'removed players cannot move');
  await sleep(6100);
  const returned=await getState(a,s=>s.players.some(p=>p.id===b.id&&!p.removed&&p.hp===100));
  assert.ok(returned.players.find(p=>p.id===b.id).invulnerable>0);
});

test('knockouts respawn with full health, spawn protection, and a fresh cosmetic', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,0);
  let dead;
  for(let hit=1;hit<=15;hit++){
    a.send({type:'attack',target:b.id,move:0});
    const expected=Math.max(0,100-hit*7);
    dead=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===expected));
    if(expected===0)break;
    await sleep(670);await moveTo(b,2,0,0);
  }
  assert.equal(dead.players.find(p=>p.id===b.id).hp,0);
  b.send({type:'attack',target:a.id,move:0});await sleep(100);
  const duringRespawn=await getState(a,s=>s.players.some(p=>p.id===a.id));
  assert.equal(duringRespawn.players.find(p=>p.id===a.id).hp,100,'a knocked-out player cannot attack during the respawn delay');
  await sleep(2300);
  const back=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.hp===100&&p.invulnerable>.5));
  assert.ok(['jeans','jorts','joggers','sweats','skinny jeans','red trousers','shorts'].includes(back.players.find(p=>p.id===b.id).respawnBottom));
});

test('Thicko hits harder, remains tougher, and Disable briefly stops movement', async () => {
  const a=await connect(),b=await connect();await sleep(1550);
  a.send({type:'select',character:'Thicko',name:'Thicko'});b.send({type:'select',character:'Blondini',name:'Blondini'});
  await moveTo(a,0,0,Math.PI/2);await moveTo(b,2,0,0);
  a.send({type:'attack',target:b.id,move:4});
  let state=await getState(a,s=>s.players.some(p=>p.id===b.id&&Math.abs(p.hp-82.4)<.01&&p.stunRemaining>1.3));
  await sleep(500);state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.stunRemaining>.7));
  const fixedX=state.players.find(p=>p.id===b.id).x;
  b.send({type:'input',x:fixedX+2,y:0,z:0,vx:8,vy:0,vz:0,yaw:0});
  await sleep(100);
  state=await getState(a,s=>s.players.some(p=>p.id===b.id&&p.stunRemaining>.5));
  assert.ok(Math.abs(state.players.find(p=>p.id===b.id).x-fixedX)<.1,'stunned player movement is rejected by the server');
  await sleep(1050);await moveTo(b,2,0,0);
  b.send({type:'attack',target:a.id,move:1});
  state=await getState(a,s=>s.players.some(p=>p.id===a.id&&Math.abs(p.hp-93.25)<.01));
  assert.ok(state.players.find(p=>p.id===a.id).hp<100,'Thicko receives 75% damage');
});

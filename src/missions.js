// ============================================================
// v18 optional missions: supply drop, data drives, vault
// (the v9 ones, bounty beacon, uplink and scav den, live in world.js)
// ============================================================
const SUPPLY_R = 34, SUPPLY_FALL = 3, SUPPLY_UNLOCK = 40, SUPPLY_HP = 30;
const VAULT_R = 46, VAULT_TIME = 75, VAULT_TUMBLERS = 3, VAULT_MISS = 6;
const DATA_N = 4, DATA_UPLOAD = 5;

function missionSetup(m) {
  if (m.type === 'supply') { m.o = { x: m.x, y: m.y, r: 16, kind: 'flare', low: true, rot: 0, seed: 0, m }; G.obstacles.push(m.o); }
  if (m.type === 'vault') { m.o = { x: m.x, y: m.y, r: VAULT_R, kind: 'vault', rot: 0, seed: 0, m }; G.obstacles.push(m.o); }
  if (m.type === 'data') {
    m.o = { x: m.x, y: m.y, r: 22, kind: 'terminal', low: true, rot: 0, seed: 0, m }; G.obstacles.push(m.o);
    m.drives = []; m.got = 0;
    const blds = G.blds.slice().sort(() => rnd() - .5);
    for (let i = 0; i < DATA_N; i++) { // one drive per building, on the floor
      const b = blds[i]; let s = b ? bldFloorSpot(b) : null;
      if (!s) s = freeSpot(20, 500);
      m.drives.push({ x: s.x, y: s.y, got: false, ph: rnd() * 6 });
    }
  }
}
function missionTickV18(m, dt) {
  if (m.type === 'supply') supplyTick(m, dt);
  else if (m.type === 'data') dataTick(m, dt);
  else if (m.type === 'vault') vaultTick(m, dt);
}
// enemies that come for a mission: from every side, 620-780 px out, only as many as fit under the cap
function missionWave(m, n, cx, cy, tag) {
  const pool = ['scav', 'scav', 'rat', 'gunner', ...(G.stage > 1 || G.stageTime > 50 ? ['bruiser', 'boomer'] : [])];
  for (let i = 0; i < n && capRoom() > 0; i++) {
    let x = 0, y = 0, ok = false;
    for (let k = 0; k < 6 && !ok; k++) { const a = rnd() * Math.PI * 2, R = 620 + rnd() * 160; x = clamp(cx + Math.cos(a) * R, 40, WORLD - 40); y = clamp(cy + Math.sin(a) * R, 40, WORLD - 40); ok = !hitWall(x, y) && !bldAt(x, y); }
    if (!ok) continue;
    const e = spawnEnemy(pick(pool), x, y, rnd() < .08); e.rush = true; if (tag) e.mission = m;
  }
}
function missionWaveSize() { return 2 + Math.min(3, Math.floor(G.stage / 2)) + (rnd() < .4 ? 1 : 0); }

// ---------- supply drop: call it in with the flare, keep the crate in one piece while it unlocks ----------
function callSupply(m) {
  if (m.state !== 'idle') return;
  m.state = 'falling'; m.mt = 0; AU.boss();
  addFx({ kind: 'ring', x: m.x, y: m.y, r: 10, R: 150, t: 0, life: .6, col: '#ff5a3a' });
}
function supplyTick(m, dt) {
  if (m.state === 'falling') {
    m.mt += dt;
    if (m.mt < SUPPLY_FALL) return;
    m.state = 'unlock'; m.mt = 0; m.hp = SUPPLY_HP; m.waveT = 2; m.hitT = 0;
    m.o.kind = 'supply'; m.o.r = SUPPLY_R; m.o.low = false;
    G.supplyOn = m;
    AU.boom(1.4); G.cam.shake = Math.max(G.cam.shake, 14);
    addFx({ kind: 'ring', x: m.x, y: m.y, r: 20, R: 170, t: 0, life: .45, col: '#e8d27a' });
    near(m.x, m.y, 170, e => { if (e.boss || e.nest) return; const dx = e.x - m.x, dy = e.y - m.y, dl = Math.hypot(dx, dy) || 1; e.kx += dx / dl * 520; e.ky += dy / dl * 520; });
    const pd = Math.hypot(P.x - m.x, P.y - m.y); if (pd < SUPPLY_R + P.r) { const k = (SUPPLY_R + P.r + 2) / (pd || 1); P.x = m.x + (P.x - m.x || 1) * k; P.y = m.y + (P.y - m.y) * k; }
    return;
  }
  if (m.state !== 'unlock') return;
  m.mt += dt; m.hitT -= dt; m.waveT -= dt;
  if (m.waveT <= 0) { m.waveT = 6 + rnd() * 2; missionWave(m, missionWaveSize(), m.x, m.y, true); }
  if (m.mt >= SUPPLY_UNLOCK) supplyOpen(m);
}
// who goes for the crate: its own waves, and anything near it that's closer to it than to you (unless you're in their face)
function supplyTargetFor(e) {
  const m = G.supplyOn; if (!m || m.state !== 'unlock' || e.boss || e.nest || e.wanted || e.dummy) return null;
  const dc = dist2(e.x, e.y, m.x, m.y), dp = dist2(e.x, e.y, P.x, P.y);
  if (dp < 150 * 150) return null;
  if (e.mission !== m && !(dc < 420 * 420 && dc < dp)) return null;
  const d = Math.sqrt(dc) || 1, k = (SUPPLY_R - 6) / d;
  return { x: m.x + (e.x - m.x) * k, y: m.y + (e.y - m.y) * k, supply: m, t: 0, life: 1 };
}
function supplyHit(m, n) {
  if (m.state !== 'unlock') return;
  m.hp -= n; m.hitT = .12;
  addFx({ kind: 'burst', x: m.x + (rnd() - .5) * 40, y: m.y + (rnd() - .5) * 30, t: 0, life: .25, col: '#e8d27a', n: 4, r: 6 });
  if (m.hp <= 0) supplyLost(m);
}
function supplyEnd(m) { if (G.supplyOn === m) G.supplyOn = null; for (const e of G.enemies) if (e.mission === m) e.mission = null; }
function supplyLost(m) {
  m.state = 'lost'; supplyEnd(m); AU.boom(1); G.cam.shake = Math.max(G.cam.shake, 10);
  addFx({ kind: 'burst', x: m.x, y: m.y, t: 0, life: .5, col: '#8a7a4a', n: 16, r: 24 });
  for (const t of ammoTypes().slice(0, 2)) { const g = G.loadout.find(q => q && q.type === t), mg = g ? stats(g).mag : 10; G.pickups.push({ kind: 'ammo', at: t, v: Math.max(1, Math.round(mg * .8)), x: m.x, y: m.y, vx: (rnd() - .5) * 160, vy: (rnd() - .5) * 160, t: 0 }); }
  addText(m.x, m.y - 60, 'SUPPLY DROP LOST', '#ff7a5a', 1.5);
  UI.toast('The supply crate got smashed. Some ammo survived.', 'bad', 5000);
}
function supplyOpen(m) {
  m.state = 'done'; supplyEnd(m); AU.open();
  for (const t of ammoTypes()) { const v = Math.round(G.ammoMax[t] * .5); for (let i = 0; i < 2; i++) G.pickups.push({ kind: 'ammo', at: t, v: Math.max(1, Math.round(v / 2)), x: m.x, y: m.y + 20, vx: (rnd() - .5) * 260, vy: (rnd() - .5) * 260, t: 0 }); }
  for (let i = 0; i < 2; i++) G.pickups.push({ kind: 'heal', v: 12, x: m.x, y: m.y + 20, vx: (rnd() - .5) * 200, vy: (rnd() - .5) * 200, t: 0 });
  missionReward(m, m.x, m.y + 30);
}

// ---------- data drives: four drives in four buildings, take them to the terminal ----------
function dataTick(m, dt) {
  if (m.state === 'done') return;
  for (const d of m.drives) if (!d.got && dist2(d.x, d.y, P.x, P.y) < 38 * 38) {
    d.got = true; m.got++; AU.loot(2);
    if (!m.found) missionFound(m);
    addText(d.x, d.y - 26, `DRIVE ${m.got}/${DATA_N}`, '#7dff9a', 1.3);
    addFx({ kind: 'ring', x: d.x, y: d.y, r: 4, R: 40, t: 0, life: .35, col: '#7dff9a' });
  }
  if (m.state === 'upload') { m.mt += dt; if (m.mt >= DATA_UPLOAD) { m.state = 'done'; dataLedger(m); missionReward(m, m.x, m.y + 30); } }
}
function pressTerminal(m) {
  if (m.state !== 'idle') return;
  if (m.got < DATA_N) { UI.toast(`The terminal wants all ${DATA_N} drives. You have ${m.got}.`, 'bad', 3000); AU.click(); return; }
  m.state = 'upload'; m.mt = 0; AU.install();
}
// the drives hold a fence's ledger: one synergy you haven't found goes into the book (a gem if you know them all)
function dataLedger(m) {
  const found = synFound(), left = SYN.filter(s => !found.has(s.id));
  if (!left.length) { dropGems(m.x, m.y, 1); return null; }
  const s = pick(left); found.add(s.id); synSave(); AU.synergy();
  UI.toast(`The drives held a fence's ledger. New in your synergy book: ${s.name} (${synGunText(s)} + ${synPartText(s)}).`, 'syn', 9000);
  return s.id;
}

// ---------- vault: crack three tumblers against the clock while the alarm calls them in ----------
function vaultPress(m) {
  if (m.state === 'idle') {
    m.state = 'crack'; m.time = VAULT_TIME; m.tum = 0; m.ang = 0; m.w = 3.4; m.hw = .45; m.tgt = .8 + rnd() * 4.6; m.waveT = 3; m.alT = 0; m.res = null;
    G.alarm = m; AU.boss(); return;
  }
  if (m.state !== 'crack') return;
  if (angDiff(m.ang, m.tgt) <= m.hw) {
    m.tum++; m.res = { ok: true, t: G.time }; AU.install();
    addFx({ kind: 'ring', x: m.x, y: m.y - 132, r: 30, R: 70, t: 0, life: .35, col: '#5fe36a' });
    if (m.tum >= VAULT_TUMBLERS) { vaultOpen(m); return; }
    m.w *= 1.25; m.hw *= .8; m.tgt = (m.ang + 1.6 + rnd() * 3) % (Math.PI * 2);
  } else {
    m.time -= VAULT_MISS; m.res = { ok: false, t: G.time }; AU.clank(); G.cam.shake = Math.max(G.cam.shake, 6);
    addText(m.x, m.y - 190, '−' + VAULT_MISS + 's', '#ff5a3a', 1);
  }
}
function angDiff(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); }
function vaultTick(m, dt) {
  if (m.state !== 'crack') return;
  m.time -= dt; m.ang = (m.ang + m.w * dt) % (Math.PI * 2); m.waveT -= dt; m.alT -= dt;
  if (m.alT <= 0) { m.alT = 1.3; AU.alarm(); }
  if (m.waveT <= 0) { m.waveT = 6.5 + rnd() * 1.5; missionWave(m, missionWaveSize(), P.x, P.y, false); }
  if (m.time <= 0) {
    m.state = 'lost'; G.alarm = null; AU.clank();
    addText(m.x, m.y - 70, 'LOCKDOWN', '#ff5a3a', 1.6);
    UI.toast('The vault locked down. Whatever is in there stays in there.', 'bad', 5000);
  }
}
function vaultOpen(m) {
  m.state = 'done'; G.alarm = null; AU.boom(1.2);
  const gold = Math.round(120 * costScale());
  for (let i = 0; i < 14; i++) G.pickups.push({ kind: 'gold', v: Math.max(1, Math.round(gold / 14)), x: m.x, y: m.y + 40, vx: (rnd() - .5) * 420, vy: rnd() * 260, t: 0 });
  missionReward(m, m.x, m.y + 50);
}

// ---------- dev: drop all three next to you ----------
function devMissions() {
  for (const [type, ox, oy] of [['supply', 380, 0], ['data', -380, 0], ['vault', 0, 420]]) {
    let x = clamp(P.x + ox, 120, WORLD - 120), y = clamp(P.y + oy, 120, WORLD - 120);
    if (hitWall(x, y) || bldAt(x, y)) { const s = freeSpot(60, 0); x = s.x; y = s.y; }
    const m = { type, x, y, found: true, state: 'idle', charge: 0, waveT: 0, t: 0, dev: true };
    G.missions.push(m); missionSetup(m);
  }
}

// ---------- drawing ----------
function drawFlare(o) {
  const t = G.time;
  ctx.save(); ctx.translate(o.x, o.y);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 64); g.addColorStop(0, 'rgba(255,80,50,.4)'); g.addColorStop(1, 'rgba(255,80,50,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 64, 0, 7); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  ctx.fillStyle = '#4a5a3a'; fr(-28, -4, 30, 18); ctx.strokeRect(-28, -4, 30, 18); // field radio
  ctx.fillStyle = '#222'; fr(-22, 1, 9, 7);
  ctx.strokeStyle = '#9aa0a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6, -32); ctx.stroke();
  ctx.save(); ctx.translate(14, 6); ctx.rotate(.3); ctx.fillStyle = '#c0281d'; ctx.strokeStyle = '#111'; fr(-3, -20, 6, 22); ctx.strokeRect(-3, -20, 6, 22); ctx.restore();
  ctx.fillStyle = '#fff3c0'; ctx.shadowColor = '#ff5a3a'; ctx.shadowBlur = 18; ctx.beginPath(); ctx.arc(20, -12, 3.5 + Math.sin(t * 22), 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  for (let i = 0; i < 8; i++) { // red smoke
    const k = (t * .3 + i / 8) % 1; ctx.globalAlpha = (1 - k) * .4; ctx.fillStyle = '#ff6a5a';
    ctx.beginPath(); ctx.arc(20 + Math.sin(i * 2.1 + t) * 10 * k + k * 22, -14 - k * 130, 6 + k * 24, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawSupplyBox(x, y, m, chute) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  if (chute) { // parachute while it comes down
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.5; for (const sx of [-30, -10, 10, 30]) { ctx.beginPath(); ctx.moveTo(sx * .9, -24); ctx.lineTo(sx * 1.7, -96); ctx.stroke(); }
    ctx.fillStyle = '#e8e2d0'; ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -96, 56, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0281d'; ctx.beginPath(); ctx.arc(0, -96, 56, Math.PI * 1.4, Math.PI * 1.6); ctx.lineTo(0, -96); ctx.fill();
  }
  if (m.state === 'lost') { // smashed planks
    ctx.fillStyle = '#4a5530';
    for (let i = 0; i < 7; i++) { ctx.save(); ctx.rotate(i * 0.9 + .3); ctx.fillRect(8 + (i % 3) * 7, -5, 30, 9); ctx.strokeRect(8 + (i % 3) * 7, -5, 30, 9); ctx.restore(); }
    ctx.restore(); return;
  }
  ctx.fillStyle = '#56663a'; fr(-32, -25, 64, 50); ctx.strokeRect(-32, -25, 64, 50);
  ctx.fillStyle = '#3f4c2a'; fr(-32, -6, 64, 5); fr(-14, -25, 5, 50); fr(9, -25, 5, 50);
  ctx.fillStyle = '#e8d27a'; ctx.font = 'bold 11px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SUPPLY', 0, 17);
  if (m.state === 'done') { ctx.fillStyle = '#15180f'; fr(-28, -22, 56, 13); ctx.fillStyle = '#56663a'; fr(-34, -44, 68, 15); ctx.strokeRect(-34, -44, 68, 15); }
  ctx.fillStyle = m.state === 'done' ? '#7dff6a' : (Math.sin(G.time * 8) > 0 ? '#ff3b2f' : '#7a1a14'); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(22, -15, 4, 0, 7); ctx.fill(); ctx.stroke();
  if (m.hitT > 0) { ctx.globalAlpha = .45; ctx.fillStyle = '#fff'; fr(-32, -25, 64, 50); ctx.globalAlpha = 1; }
  ctx.restore();
}
function drawSupply(o) {
  const m = o.m;
  drawSupplyBox(o.x, o.y, m, false);
  if (m.state !== 'unlock') return;
  ctx.save();
  ctx.strokeStyle = '#000a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(o.x, o.y, 54, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#e8d27a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(o.x, o.y, 54, -Math.PI / 2, -Math.PI / 2 + Math.min(1, m.mt / SUPPLY_UNLOCK) * Math.PI * 2); ctx.stroke();
  const bw = 76, by = o.y - 74, k = clamp(m.hp / SUPPLY_HP, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,.75)'; fr(o.x - bw / 2 - 2, by - 2, bw + 4, 9); ctx.fillStyle = k > .5 ? '#9be36a' : k > .25 ? '#f3c544' : '#ff5a3a'; fr(o.x - bw / 2, by, bw * k, 5);
  ctx.restore();
}
function drawTerminal(o) {
  const m = o.m, t = G.time;
  ctx.save(); ctx.translate(o.x, o.y); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  ctx.fillStyle = '#2e333b'; fr(-22, -34, 44, 50); ctx.strokeRect(-22, -34, 44, 50);
  ctx.fillStyle = m.state === 'done' ? '#1f5a30' : '#0b2416'; fr(-16, -28, 32, 20);
  ctx.fillStyle = '#7dff9a'; ctx.globalAlpha = .65 + .3 * Math.sin(t * 3);
  if (m.state === 'upload') { fr(-13, -21, 26 * Math.min(1, m.mt / DATA_UPLOAD), 5); }
  else if (m.state === 'done') { ctx.font = 'bold 9px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SENT', 0, -15); }
  else for (let i = 0; i < 3; i++) fr(-13, -25 + i * 5, 6 + ((i * 7 + Math.floor(t * 4)) % 16), 2);
  ctx.globalAlpha = 1; ctx.lineWidth = 1.5;
  for (let i = 0; i < DATA_N; i++) { ctx.fillStyle = i < m.got ? '#7dff9a' : '#15181d'; fr(-15 + i * 8, -2, 6, 10); ctx.strokeRect(-15 + i * 8, -2, 6, 10); }
  ctx.restore();
}
function drawDrives(vis) {
  for (const m of G.missions || []) if (m.drives) for (const d of m.drives) {
    if (d.got || !vis(d.x, d.y, 30)) continue;
    const b = Math.sin(G.time * 3 + d.ph) * 2;
    ctx.save(); ctx.translate(d.x, d.y + b);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 38), a = .45 + .2 * Math.sin(G.time * 4 + d.ph); g.addColorStop(0, `rgba(125,255,154,${a})`); g.addColorStop(1, 'rgba(125,255,154,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#111'; ctx.fillStyle = '#20262c'; fr(-13, -8, 26, 16); ctx.strokeRect(-13, -8, 26, 16);
    ctx.fillStyle = '#c8a548'; for (let i = 0; i < 5; i++) fr(-11 + i * 5, 8, 3, 4);
    ctx.fillStyle = '#7dff9a'; fr(-9, -4, 10, 2); fr(-9, 0, 6, 2);
    ctx.fillStyle = Math.sin(G.time * 6 + d.ph) > 0 ? '#7dff9a' : '#2a6a3a'; fr(5, -4, 5, 4);
    ctx.restore();
  }
}
function drawVault(o) {
  const m = o.m, t = G.time;
  ctx.save(); ctx.translate(o.x, o.y); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; fr(-46, 40, 100, 12);
  ctx.fillStyle = '#4a4f58'; fr(-50, -44, 100, 88); ctx.strokeRect(-50, -44, 100, 88);
  ctx.fillStyle = '#5c626c'; fr(-44, -38, 88, 76);
  ctx.fillStyle = '#2a2d33'; for (const [rx, ry] of [[-42, -36], [36, -36], [-42, 30], [36, 30]]) fr(rx, ry, 6, 6);
  if (m.state === 'done') {
    ctx.fillStyle = '#16120a'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3c544'; for (let i = 0; i < 6; i++) fr(-15 + i * 5, 8 - (i % 2) * 5, 5, 4);
    ctx.fillStyle = '#6a707a'; ctx.beginPath(); ctx.ellipse(41, 0, 9, 30, 0, 0, 7); ctx.fill(); ctx.stroke();
  } else {
    ctx.fillStyle = '#7a808a'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a3e45'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2a2d33'; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + (m.state === 'crack' ? m.ang * .25 : 0); ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a) * 25, Math.sin(a) * 25); ctx.stroke(); }
  }
  const crack = m.state === 'crack', lost = m.state === 'lost';
  ctx.lineWidth = 2; ctx.strokeStyle = '#111';
  ctx.fillStyle = crack ? (Math.sin(t * 10) > 0 ? '#ff3b2f' : '#7a1a14') : lost ? '#ff3b2f' : m.state === 'done' ? '#7dff6a' : '#3a3e45';
  fr(-8, -55, 16, 11); ctx.strokeRect(-8, -55, 16, 11);
  if (crack) { ctx.globalAlpha = .18; ctx.fillStyle = '#ff3b2f'; for (const k of [0, Math.PI]) { ctx.beginPath(); ctx.moveTo(0, -50); ctx.arc(0, -50, 160, t * 4 + k, t * 4 + k + .55); ctx.fill(); } ctx.globalAlpha = 1; }
  if (lost) { ctx.font = 'bold 13px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('LOCKED', 0, 4); ctx.fillStyle = '#ff3b2f'; ctx.fillText('LOCKED', 0, 4); }
  ctx.restore();
}
function drawVaultDial(m) {
  const R = 40;
  ctx.save(); ctx.translate(m.x, m.y - 132);
  ctx.fillStyle = 'rgba(10,10,12,.85)'; ctx.beginPath(); ctx.arc(0, 0, R + 9, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a4f58'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#5fe36a'; ctx.lineWidth = 10; ctx.shadowColor = '#5fe36a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(0, 0, R, m.tgt - m.hw, m.tgt + m.hw); ctx.stroke(); ctx.shadowBlur = 0;
  const col = m.res && G.time - m.res.t < .35 ? (m.res.ok ? '#5fe36a' : '#ff3b2f') : '#fff';
  ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(m.ang) * (R + 6), Math.sin(m.ang) * (R + 6)); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill();
  for (let i = 0; i < VAULT_TUMBLERS; i++) { ctx.fillStyle = i < m.tum ? '#5fe36a' : '#2a2d33'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-16 + i * 16, R + 22, 5, 0, 7); ctx.fill(); ctx.stroke(); }
  ctx.font = 'bold 17px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
  const s = mmss(Math.max(0, m.time)); ctx.strokeText(s, 0, -R - 16); ctx.fillStyle = m.time < 15 ? '#ff5a3a' : '#fff'; ctx.fillText(s, 0, -R - 16);
  ctx.restore();
}
// things that sit above the action: a crate on its way down, the vault's dial
function drawMissionOverlays(vis) {
  for (const m of G.missions || []) {
    if (m.type === 'supply' && m.state === 'falling' && vis(m.x, m.y, 600)) {
      const k = Math.min(1, m.mt / SUPPLY_FALL);
      ctx.save(); ctx.globalAlpha = .15 + .35 * k; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 22, 40 * (.3 + .7 * k), 14 * (.3 + .7 * k), 0, 0, 7); ctx.fill(); ctx.restore();
      drawSupplyBox(m.x, m.y - Math.pow(1 - k, 1.4) * 560, m, true);
    }
    if (m.type === 'vault' && m.state === 'crack' && vis(m.x, m.y, 240)) drawVaultDial(m);
  }
}

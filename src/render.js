// ============================================================
// World rendering
// ============================================================
let cvs, ctx, VW = 0, VH = 0, DPR = 1, ZOOM = 1, groundPat = null;

function resize() {
  DPR = Math.min(1.5, window.devicePixelRatio || 1);
  VW = window.innerWidth; VH = window.innerHeight;
  cvs.width = Math.round(VW * DPR); cvs.height = Math.round(VH * DPR);
  ZOOM = clamp(Math.min(VW, VH) / 820, .55, 1.6);
}

function makeGroundPattern() {
  const B = G.biome, s = 512, c = document.createElement('canvas'); c.width = c.height = s;
  const x = c.getContext('2d');
  x.fillStyle = B.ground; x.fillRect(0, 0, s, s);
  const idx = BIOMES.indexOf(B);
  if (idx === 1) { // docks: planks
    for (let i = 0; i < s; i += 32) { x.fillStyle = i / 32 % 2 ? B.speck : B.ground; x.fillRect(0, i, s, 31); x.fillStyle = B.dark; x.fillRect(0, i + 31, s, 1); for (let j = (i * 7) % 90; j < s; j += 140) x.fillRect(j, i, 1, 31); }
  }
  if (idx === 3) { // plaza tiles
    x.fillStyle = B.dark; for (let i = 0; i < s; i += 64) { x.fillRect(i, 0, 2, s); x.fillRect(0, i, s, 2); }
  }
  for (let i = 0; i < 40; i++) { // blotches
    x.fillStyle = rnd() < .5 ? B.dark : B.speck; x.globalAlpha = .12 + rnd() * .12;
    x.beginPath(); x.ellipse(rnd() * s, rnd() * s, 18 + rnd() * 60, 14 + rnd() * 40, rnd() * 3, 0, Math.PI * 2); x.fill();
  }
  x.globalAlpha = 1;
  for (let i = 0; i < 900; i++) { x.fillStyle = rnd() < .5 ? B.speck : B.dark; const r = rnd() * 2 + .5; x.fillRect(rnd() * s, rnd() * s, r, r); }
  x.strokeStyle = B.dark; x.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) { let px = rnd() * s, py = rnd() * s; x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 5; j++) { px += (rnd() - .5) * 40; py += (rnd() - .5) * 40; x.lineTo(px, py); } x.stroke(); }
  if (idx === 2) for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(120,190,40,.22)'; x.beginPath(); x.ellipse(rnd() * s, rnd() * s, 20 + rnd() * 40, 10 + rnd() * 20, rnd() * 3, 0, 7); x.fill(); }
  if (idx === 4) for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(243,197,68,.25)'; x.fillRect(rnd() * s, rnd() * s, 2, 2); }
  groundPat = ctx.createPattern(c, 'repeat');
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#08090b'; fr(0, 0, VW, VH);
  if (!P || !G.portal || G.state === 'title' || G.state === 'starter') return;
  const sh = G.cam.shake;
  const cx = G.cam.x + (rnd() - .5) * sh, cy = G.cam.y + (rnd() - .5) * sh;
  ctx.save();
  ctx.translate(VW / 2, VH / 2); ctx.scale(ZOOM, ZOOM); ctx.translate(-cx, -cy);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // ground + border
  if (G.hub) drawHubFloor();
  else {
    ctx.fillStyle = groundPat || G.biome.ground; fr(0, 0, WORLD, WORLD);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 24; ctx.strokeRect(-12, -12, WORLD + 24, WORLD + 24);
    ctx.save(); ctx.setLineDash([30, 30]); ctx.strokeStyle = '#e2b13c'; ctx.lineWidth = 6; ctx.strokeRect(-3, -3, WORLD + 6, WORLD + 6); ctx.restore();
  }
  const hw = VW / 2 / ZOOM + 120, hh = VH / 2 / ZOOM + 120;
  const vis = (x, y, r = 0) => Math.abs(x - cx) < hw + r && Math.abs(y - cy) < hh + r;

  if (!G.hub) drawBldFloors(vis);
  if (G.hub) drawHubProps(); else drawPortal(vis);
  for (const ch of G.chests) if (vis(ch.x, ch.y, 80)) drawChest(ch);
  for (const L of G.loot) if (vis(L.x, L.y) && canTake(L, ME)) drawLoot(L); // co-op: teammates' own drops aren't on your screen
  for (const p of G.pickups) if (vis(p.x, p.y) && canTake(p, ME)) drawPickup(p);
  for (const o of G.obstacles) if (vis(o.x, o.y, o.kind === 'pylon' ? HOLD_R : o.r + 70)) drawObstacle(o);
  if (!G.hub) drawBldWalls(vis);
  // bomb telegraphs
  drawHazards();
  for (const b of G.ebullets) if (b.bomb) { ctx.save(); ctx.globalAlpha = .25 + .2 * Math.sin(G.time * 20); ctx.fillStyle = b.pool ? '#7bd32e' : '#ff3b2f'; ctx.beginPath(); ctx.arc(b.tx, b.ty, b.blast, 0, 7); ctx.fill(); ctx.restore(); }
  for (const p of G.players) if (!p.out) asPlayer(p, () => { drawLegUnder(); drawSynUnder(); });
  const reap = legFx().execute;
  for (const e of G.enemies) if (vis(e.x, e.y, e.r)) { drawEnemy(e); if (reap && !e.under) drawReapMark(e); if (e.wanted) drawWantedTag(e); }
  for (const p of G.players) if (!p.out) asPlayer(p, () => { drawPlayer(); drawTeamTag(); }); // each in their own hand, so each shows their own gun
  for (const p of G.players) if (!p.out) asPlayer(p, () => { drawLegOver(); drawSynOver(); });
  for (const b of G.bullets) if (vis(b.x, b.y)) drawBullet(b);
  for (const b of G.ebullets) if (vis(b.x, b.y)) drawEBullet(b);
  for (const f of G.fx) if (vis(f.x, f.y, 120)) drawFx(f);
  if (!G.hub) drawBldRoofs(vis);
  if (G.hub) drawHubOver();
  if (!G.hub) drawMissionOverlays(vis);
  drawTexts();
  drawPrompt();
  ctx.restore();
  drawLegScreen();
  drawOffscreen(cx, cy);
  if (!ME.down && !ME.out) drawCrosshair();
  drawDownScreen();
  if (P.flash > 0) { ctx.fillStyle = 'rgba(220,40,30,' + (P.flash * 1.2) + ')'; fr(0, 0, VW, VH); }
  if (P.hp < P.maxHp * .3) { const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, Math.max(VW, VH) * .7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(160,20,20,' + (.25 + .1 * Math.sin(G.time * 6)) + ')'); ctx.fillStyle = g; fr(0, 0, VW, VH); }
}

function fr(x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill(); }
function shadow(x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }

function drawObstacle(o) {
  if (o.kind === 'bammo' || o.kind === 'bhealth') { drawSupplyCrate(o); return; }
  if (o.kind === 'beacon') { drawBeacon(o); return; }
  if (o.kind === 'flare') { drawFlare(o); return; }
  if (o.kind === 'supply') { drawSupply(o); return; }
  if (o.kind === 'terminal') { drawTerminal(o); return; }
  if (o.kind === 'vault') { drawVault(o); return; }
  if (o.kind === 'pylon') { drawPylon(o); return; }
  const B = G.biome;
  shadow(o.x + 6, o.y + 8, o.r * 1.02, o.r * .9);
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot);
  ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  if (o.kind === 'rock') {
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = o.r * (.82 + ((Math.sin(o.seed * 99 + i * 7.3) + 1) * .1)); i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fillStyle = B.prop; ctx.fill(); ctx.stroke();
    ctx.fillStyle = B.propHi; ctx.beginPath(); ctx.ellipse(-o.r * .25, -o.r * .3, o.r * .4, o.r * .25, -.5, 0, 7); ctx.fill();
  } else if (o.kind === 'crate') {
    const s = o.r * 1.5;
    ctx.fillStyle = '#6b5232'; fr(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#3e2e1a'; ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s / 2, -s / 2 + s * i / 3); ctx.lineTo(s / 2, -s / 2 + s * i / 3); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(s / 2, s / 2); ctx.stroke();
    ctx.fillStyle = 'rgba(226,67,42,.85)'; ctx.font = Math.round(s * .12) + 'px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('CONTRABAND', 0, s * .05, s * .9);
  } else if (o.kind === 'barrel') {
    const col = ['#3a6b4a', '#7a2f25', '#2f4a6b', '#8a6a1e'][Math.floor(o.seed * 4)];
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, o.r * .85, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, o.r * .6, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(-o.r * .25, -o.r * .25, o.r * .25, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#1c1c1e'; ctx.beginPath(); ctx.arc(0, 0, o.r * .85, 0, 7); ctx.arc(0, 0, o.r * .38, 0, 7, true); ctx.fill('evenodd'); ctx.stroke();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 2; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; ctx.beginPath(); ctx.moveTo(Math.cos(a) * o.r * .45, Math.sin(a) * o.r * .45); ctx.lineTo(Math.cos(a) * o.r * .8, Math.sin(a) * o.r * .8); ctx.stroke(); }
  }
  ctx.restore();
}

function drawPortal(vis) {
  const p = G.portal; if (!vis(p.x, p.y, 120)) return;
  const t = p.t, col = p.state === 'open' ? '#5ff2ff' : p.state === 'boss' ? '#ff3b2f' : '#a86bff';
  ctx.save(); ctx.translate(p.x, p.y);
  shadow(0, 10, 78, 34);
  ctx.fillStyle = '#16131a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 0, 80, 46, 0, 0, 7); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; ctx.fillStyle = '#3a3440'; fr(Math.cos(a) * 74 - 5, Math.sin(a) * 42 - 5, 10, 10); }
  ctx.shadowColor = col; ctx.shadowBlur = p.state === 'open' ? 30 : 14;
  const k = p.state === 'open' ? 1 : .55;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = col; ctx.globalAlpha = .9 - i * .25; ctx.lineWidth = 4 - i;
    ctx.beginPath(); ctx.ellipse(0, 0, (60 - i * 14) * k + 6 * Math.sin(t * 3 + i), (34 - i * 8) * k + 3 * Math.sin(t * 3 + i), 0, t * (1 + i * .5), t * (1 + i * .5) + 5); ctx.stroke();
  }
  ctx.globalAlpha = p.state === 'open' ? .55 + .2 * Math.sin(t * 5) : .25;
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 60 * k); g.addColorStop(0, '#fff'); g.addColorStop(.3, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 60 * k, 34 * k, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.font = '14px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = col;
  ctx.fillText(p.state === 'open' ? 'PORTAL OPEN' : p.state === 'boss' ? 'BOSS ACTIVE' : 'PORTAL', p.x, p.y - 58); ctx.restore();
}

function drawChest(ch) {
  const D = CHESTS[ch.kind];
  ctx.save(); ctx.translate(ch.x, ch.y);
  shadow(4, 14, 30, 12);
  ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  const open = ch.open;
  if (ch.kind === 'fence') {
    // stall table + 3 floating offers
    ctx.fillStyle = '#3b2a4a'; fr(-72, -6, 144, 24); ctx.strokeRect(-72, -6, 144, 24);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#6a3f8f' : '#e9dcc6'; fr(-72 + i * 24, -18, 24, 12); } ctx.strokeRect(-72, -18, 144, 12);
    ctx.fillStyle = '#e9dcc6'; ctx.font = '12px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('FENCE', 0, 12);
    ctx.restore();
    for (const o of ch.offers) {
      if (o.gone) continue;
      const bob = Math.sin(ch.t * 2 + o.x) * 3;
      const col = RAR[o.item.rarity].color;
      ctx.save(); ctx.globalAlpha = .35; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(o.x, o.y + 22, 16, 5, 0, 0, 7); ctx.fill(); ctx.restore();
      drawItemIcon(o.item, o.x, o.y + bob, 34);
    }
    if (!open) costLabel(ch, ch.y + 36);
    return;
  }
  const C = ch.kind === 'brand' ? BRANDS[ch.brand].col : null;
  const base = ch.kind === 'brand' ? C.main : D.col;
  if (ch.kind === 'med') {
    ctx.fillStyle = '#e8e4da'; fr(-18, -34, 36, 46); ctx.strokeRect(-18, -34, 36, 46);
    ctx.fillStyle = open ? '#555' : '#c23a3a'; fr(-4, -26, 8, 22); fr(-11, -19, 22, 8);
  } else {
    const w = ch.kind === 'black' ? 52 : ch.kind === 'gun' ? 60 : 44, h = ch.kind === 'gun' ? 24 : 28;
    ctx.fillStyle = open ? shade(base, -.45) : base; fr(-w / 2, -h / 2, w, h); ctx.strokeRect(-w / 2, -h / 2, w, h);
    if (ch.kind === 'black') { ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8); }
    if (ch.kind === 'brand') { ctx.fillStyle = C.acc; fr(-w / 2, -3, w, 6); ctx.fillStyle = C.dark; ctx.font = 'bold 10px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(BRANDS[ch.brand].name.split(' ')[0].toUpperCase(), 0, -h / 2 - 6); }
    if (ch.kind === 'gun') { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-w / 2 + 6, 0); ctx.lineTo(w / 2 - 6, 0); ctx.stroke(); ctx.fillStyle = '#d9d6cc'; fr(-6, -4, 12, 8); }
    if (ch.kind === 'ammo') { ctx.fillStyle = '#e8d27a'; for (let i = 0; i < 4; i++) fr(-w / 2 + 6 + i * 9, -h / 2 + 6, 5, h - 12); ctx.fillStyle = '#111'; ctx.font = 'bold 9px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('AMMO', 0, -h / 2 - 6); }
    // lid
    ctx.lineWidth = 3; ctx.strokeStyle = '#111';
    if (open) { ctx.fillStyle = shade(base, -.25); fr(-w / 2, -h / 2 - 12, w, 8); ctx.strokeRect(-w / 2, -h / 2 - 12, w, 8); }
    else { ctx.fillStyle = shade(base, .15); fr(-w / 2 - 2, -h / 2 - 4, w + 4, 8); ctx.strokeRect(-w / 2 - 2, -h / 2 - 4, w + 4, 8);
      if (ch.kind === 'black') { ctx.save(); ctx.shadowColor = '#ffcf3a'; ctx.shadowBlur = 12 + 6 * Math.sin(ch.t * 4); ctx.fillStyle = '#ffcf3a'; fr(-4, -h / 2 - 3, 8, 6); ctx.restore(); } }
  }
  ctx.restore();
  if (!open) costLabel(ch, ch.y + 30);
}
function costLabel(ch, y) {
  if (!ch.cost) return;
  const can = G.gold >= ch.cost;
  ctx.save(); ctx.font = 'bold 13px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(ch.cost + 'g', ch.x, y);
  ctx.fillStyle = can ? '#f3c544' : '#9a8a6a'; ctx.fillText(ch.cost + 'g', ch.x, y); ctx.restore();
}

const ICON_CANVAS = new Map();
function drawItemIcon(it, x, y, size) {
  const key = it.id + ':' + (it.ver || 0);
  let im = ICON_CANVAS.get(key);
  if (!im) { im = new Image(); im.src = it.kind === 'gun' ? gunImage(it, 120, 60) : partImage(it, 84, 56); ICON_CANVAS.set(key, im); }
  if (!im.complete) return;
  const w = size * 1.5, h = w * im.height / im.width;
  ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
}

function drawLoot(L) {
  const it = L.item, r = it.kind === 'gun' ? gunRarity(it) : it.rarity, col = RAR[r].color;
  ctx.save();
  const bh = 60 + r * 30;
  const g = ctx.createLinearGradient(0, L.y - bh, 0, L.y);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col);
  ctx.globalAlpha = .35 + .15 * Math.sin(G.time * 4 + L.x); ctx.fillStyle = g; fr(L.x - 5 - r, L.y - bh, 10 + r * 2, bh);
  ctx.globalAlpha = .5; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(L.x, L.y + 4, 18, 6, 0, 0, 7); ctx.fill();
  ctx.restore();
  drawItemIcon(it, L.x, L.y - L.z - 4 + Math.sin(G.time * 3 + L.x) * 2, it.kind === 'gun' ? 30 : 22);
}

function drawPickup(p) {
  if (p.kind === 'ammo') {
    const A = AMMO[p.at];
    ctx.fillStyle = '#111'; fr(p.x - 9, p.y - 6, 18, 13);
    ctx.fillStyle = A.col; fr(p.x - 8, p.y - 5, 16, 11);
    ctx.fillStyle = '#111'; ctx.font = 'bold 8px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(A.label, p.x, p.y + 3);
    return;
  }
  if (p.kind === 'gem') {
    ctx.save(); ctx.translate(p.x, p.y + Math.sin(G.time * 5 + p.x) * 2); ctx.shadowColor = '#b36bff'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#b36bff'; ctx.strokeStyle = '#2a1240'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-3, -8); ctx.lineTo(3, -8); ctx.lineTo(6, -4); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0; ctx.fillStyle = '#e3c8ff'; ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(0, -6); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    return;
  }
  if (p.kind === 'gold') {
    const s = 3 + Math.min(4, Math.sqrt(p.v));
    ctx.fillStyle = '#7a5a10'; ctx.beginPath(); ctx.arc(p.x, p.y + 1.5, s, 0, 7); ctx.fill();
    ctx.fillStyle = '#f3c544'; ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0'; fr(p.x - s * .4, p.y - s * .5, s * .35, s * .35);
  } else {
    ctx.fillStyle = '#c23a3a'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; fr(p.x - 1.5, p.y - 4.5, 3, 9); fr(p.x - 4.5, p.y - 1.5, 9, 3);
  }
}

// ---------------- characters ----------------
const SPR = new Map();
function enemySprite(e) {
  const key = e.id + (e.elite ? 'E' + e.affix : '');
  let s = SPR.get(key); if (s) return s;
  const R = e.r, pad = e.elite ? 14 : 5, K = 2;
  const size = Math.ceil(R * 2.9 + pad * 2);
  const c = document.createElement('canvas'); c.width = c.height = size * K;
  const x = c.getContext('2d'); x.scale(K, K); x.translate(size / 2, size / 2); x.lineJoin = 'round'; x.lineCap = 'round';
  const saved = ctx; ctx = x;
  try {
    if (e.elite) { const ac = e.affix ? AFFIXES[e.affix].col : '#ffcf3a'; ctx.save(); ctx.shadowColor = ac; ctx.shadowBlur = 12; ctx.strokeStyle = ac; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R + 5, 0, 7); ctx.stroke(); ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, R + 9, 0, 7); ctx.stroke(); ctx.restore(); }
    drawEnemyBody(e, R);
  } finally { ctx = saved; }
  s = { c, size }; SPR.set(key, s); return s;
}
function drawEnemyBody(e, r) {
  const col = e.D.col;
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
  switch (e.id) {
    case 'scav':
      ctx.fillStyle = shade(col, -.3); ctx.beginPath(); ctx.arc(-3, -r * .75, r * .35, 0, 7); ctx.arc(-3, r * .75, r * .35, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(r * .35, 0, r * .5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c0281d'; fr(r * .45, -r * .3, 3, 3); fr(r * .45, r * .15, 3, 3);
      break;
    case 'rat':
      ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(-r * 2, 5, -r * 2.6, 0); ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.35, r * .9, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d8a0a0'; ctx.beginPath(); ctx.arc(r * .2, -r * .8, 3, 0, 7); ctx.arc(r * .2, r * .8, 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff4a3a'; fr(r * .8, -2.5, 2, 2); fr(r * .8, 1, 2, 2);
      break;
    case 'gunner':
      ctx.fillStyle = '#333'; ctx.beginPath(); ctx.rect(4, 3, r + 10, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffb347'; fr(r * .2, -r * .45, r * .55, r * .9);
      break;
    case 'bruiser':
      ctx.fillStyle = shade(col, -.35); ctx.beginPath(); ctx.arc(r * .2, -r * .9, r * .45, 0, 7); ctx.arc(r * .2, r * .9, r * .45, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5a4a35'; ctx.beginPath(); RR(ctx, -r, -r * .85, r * 2, r * 1.7, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); RR(ctx, -r * .7, -r * .7, r * 1.3, r * 1.4, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd23f'; fr(r * .45, -4, 4, 8);
      break;
    case 'boomer':
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a1a10'; fr(-2, -r - 6, 4, 7);
      ctx.fillStyle = '#111'; fr(-5, -2, 3, 3); fr(2, -2, 3, 3);
      break;
    case 'shieldbot':
      ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, r * .5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(r * .2, 0, r * .22, 0, 7); ctx.fill();
      break;
  }
}
function drawEnemy(e) {
  if (e.dummy) { drawDummy(e); return; }
  if (e.nest) { drawNest(e); return; }
  const t = e.t;
  if (e.boss) {
    ctx.save(); ctx.translate(e.x, e.y); ctx.globalAlpha = e.alpha != null ? e.alpha : 1;
    shadow(0, e.r * .7, e.r * 1.05, e.r * .45);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
    const T = e.tgt || P; drawBoss(e, Math.atan2(T.y - e.y, T.x - e.x));
    ctx.restore();
    if (e.flash > 0) { ctx.save(); ctx.globalAlpha = .18; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); ctx.restore(); }
    return;
  }
  const T = e.tgt || P; // whoever it's after
  const face = (e.st === 'windup' || e.st === 'lunge') && e.la != null ? e.la : e.ai === 'armed' && e.aiming ? e.lockA : Math.atan2(T.y - e.y, T.x - e.x);
  // attack telegraphs
  if (e.st === 'windup') {
    const k = clamp(1 - Math.max(0, e.stT) / (e.id === 'bruiser' ? .7 : e.id === 'rat' ? .25 : .42), 0, 1);
    ctx.save(); ctx.globalAlpha = .25 + .35 * k; ctx.fillStyle = '#ff3b2f';
    if (e.id === 'bruiser') { ctx.translate(e.x, e.y); ctx.rotate(face); fr(0, -e.r * .8, 240, e.r * 1.6); }
    else { ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4 + 10 * k, 0, 7); ctx.fill(); }
    ctx.restore();
  } else if (e.st === 'lunge') {
    ctx.save(); ctx.globalAlpha = .35; ctx.strokeStyle = '#fff'; ctx.lineWidth = e.r; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - Math.cos(face) * 40, e.y - Math.sin(face) * 40); ctx.stroke(); ctx.restore();
  }
  if (e.ai === 'armed' && e.aiming && e.ag.laser) {
    ctx.save(); ctx.globalAlpha = .35 + .4 * Math.sin(G.time * 30) ** 2; ctx.strokeStyle = '#ff2a2a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(e.lockA) * 900, e.y + Math.sin(e.lockA) * 900); ctx.stroke(); ctx.restore();
  }
  shadow(e.x, e.y + e.r * .7, e.r * 1.05, e.r * .45);
  const s = enemySprite(e);
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.id === 'boomer') { const pulse = e.fuse > 0 ? 1 + Math.sin(t * 50) * .12 : 1 + Math.sin(t * 6) * .05; ctx.scale(pulse, pulse); }
  else ctx.rotate(face + (e.id === 'bruiser' ? Math.sin(t * 12) * .08 : e.id === 'shieldbot' ? t * .6 : 0));
  ctx.drawImage(s.c, -s.size / 2, -s.size / 2, s.size, s.size);
  ctx.restore();
  const x = e.x, y = e.y, r = e.r;
  if (e.gun) { // scavs hold the gun they picked up
    ctx.save(); ctx.translate(x, y); ctx.rotate(face); ctx.translate(r * .55, 5); if (Math.cos(face) < 0) ctx.scale(1, -1);
    ctx.scale(.58, .58); ctx.lineWidth = 1.8; drawGun(ctx, e.gun, { glow: false }); ctx.restore();
    if (e.aiming) { ctx.save(); ctx.globalAlpha = .6 + .4 * Math.sin(G.time * 40); ctx.fillStyle = e.bcol || '#ff5a3a'; ctx.beginPath(); ctx.arc(x + Math.cos(face) * (r + 22), y + Math.sin(face) * (r + 22), 4, 0, 7); ctx.fill(); ctx.restore(); }
  }
  if (e.berserk) { ctx.save(); ctx.translate(x, y); ctx.rotate(face); ctx.fillStyle = '#d8202a'; fr(-r * .2, -r * .95, r * .5, r * 1.9); ctx.fillRect(-r * .9, -3, r * .7, 3); ctx.restore(); }
  if ((e.ai === 'ranged' || e.ai === 'brute') && e.aiming) { ctx.save(); ctx.globalAlpha = .5 + .4 * Math.sin(G.time * 40); ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 6, 0, 7); ctx.stroke(); ctx.restore(); }
  if (e.id === 'boomer') {
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y - r - 7, 2.5 + Math.random() * 1.5, 0, 7); ctx.fill();
    if (e.fuse > 0 && Math.sin(t * 50) > 0) { ctx.globalAlpha = .7; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  }
  if (e.shield > 0) { ctx.globalAlpha = .3 + .15 * Math.sin(t * 5); ctx.strokeStyle = '#5fb8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (e.flash > 0) { ctx.globalAlpha = .45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (e.burn) { ctx.fillStyle = '#ff6a2b'; ctx.globalAlpha = .8; for (let i = 0; i < 3; i++) { const a = t * 3 + i * 2; fr(x + Math.cos(a) * r * .6 - 2, y - r * .3 - ((t * 40 + i * 7) % 14), 4, 4); } ctx.globalAlpha = 1; }
  if (e.corr) { ctx.fillStyle = '#9be32e'; for (let i = 0; i < 2; i++) fr(x - r * .5 + i * r, y + r * .2 + ((t * 25 + i * 9) % 12), 3, 5); }
  if (e.slowT > 0) { ctx.globalAlpha = .35; ctx.fillStyle = '#aef0ff'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (e.slagT > 0) { ctx.globalAlpha = .55; ctx.strokeStyle = '#c66bff'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, r + 2, t * 2, t * 2 + 6); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  if (e.hp < e.maxHp || e.shield < e.maxShield) { // red = flesh, yellow = armor, blue = shield
    const w = Math.max(28, r * 2.2), by = y - r - 11, sh = e.maxShield > 0;
    ctx.fillStyle = 'rgba(0,0,0,.75)'; fr(x - w / 2 - 1, by - (sh ? 4 : 1), w + 2, sh ? 9 : 6);
    ctx.fillStyle = e.hpType === 'armor' ? '#f0c32e' : '#e54b3c'; fr(x - w / 2, by, w * clamp(e.hp / e.maxHp, 0, 1), 4);
    if (sh) { ctx.fillStyle = '#5fb8ff'; fr(x - w / 2, by - 3, w * clamp(e.shield / e.maxShield, 0, 1), 2.5); }
  }
}

function drawReapMark(e) {
  if ((e.hp + Math.max(0, e.shield)) > (e.maxHp + e.maxShield) * (e.boss ? .08 : .25)) return;
  const x = e.x, y = e.y - e.r - 18;
  ctx.save(); ctx.globalAlpha = .75 + .25 * Math.sin(G.time * 10); ctx.fillStyle = '#c991ff'; ctx.strokeStyle = '#1a0f26'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 6, Math.PI, 0); ctx.lineTo(x + 4, y + 6); ctx.lineTo(x - 4, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1a0f26'; ctx.beginPath(); ctx.arc(x - 2.2, y, 1.4, 0, 7); ctx.arc(x + 2.2, y, 1.4, 0, 7); ctx.fill();
  ctx.restore();
}
function drawBoss(e, face) {
  const r = e.r, t = e.t, col = e.D.col;
  if (e.id === 'assembler' || e.id === 'hound' || e.id === 'kingpin') { drawNewBoss(e, face); return; }
  if (e.tele) { ctx.save(); ctx.rotate(e.cda); ctx.globalAlpha = .3 + .2 * Math.sin(t * 30); ctx.fillStyle = '#ff3b2f'; fr(0, -r * .7, 560 * .75, r * 1.4); ctx.restore(); }
  if (e.id === 'king') {
    ctx.rotate(face);
    ctx.fillStyle = shade(col, -.4); ctx.beginPath(); ctx.arc(r * .3, -r, r * .45, 0, 7); ctx.arc(r * .3, r, r * .45, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a3d2c'; ctx.beginPath(); RR(ctx, -r, -r * .9, r * 2, r * 1.8, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; for (let i = 0; i < 3; i++) { ctx.beginPath(); RR(ctx, -r * .8 + i * r * .55, -r * .75, r * .45, r * 1.5, 4); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); poly(ctx, [r * .1, -r * .5, r * .55, -r * .7, r * .45, -r * .2, r * .8, 0, r * .45, r * .2, r * .55, r * .7, r * .1, r * .5]); ctx.fill(); ctx.stroke();
  } else if (e.id === 'warden') {
    ctx.save(); ctx.rotate(t * .8);
    ctx.fillStyle = '#4a5160'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + .52; ctx.fillStyle = '#ffd23f'; fr(Math.cos(a) * r * .8 - 3, Math.sin(a) * r * .8 - 3, 6, 6); }
    ctx.restore(); ctx.rotate(face);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * .6, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111'; fr(r * .2, -r * .3, r * .5, r * .6);
    ctx.save(); ctx.shadowColor = '#ff3b2f'; ctx.shadowBlur = 14; ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(r * .45, 0, r * .16, 0, 7); ctx.fill(); ctx.restore();
    if (e.shield > 0) { ctx.globalAlpha = .3; ctx.strokeStyle = '#5fb8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  } else {
    // the fence: coat + floating guns
    for (let i = 0; i < 4; i++) { const a = t * 1.5 + i / 4 * 6.28; ctx.save(); ctx.translate(Math.cos(a) * (r + 22), Math.sin(a) * (r + 22)); ctx.rotate(a + 1.57); ctx.scale(.7, .7); ctx.lineWidth = 1.4; ctx.fillStyle = '#ffcf3a'; fr(-12, -3, 24, 6); ctx.strokeRect(-12, -3, 24, 6); ctx.restore(); }
    ctx.lineWidth = 2.5; ctx.rotate(face);
    ctx.fillStyle = '#2b1d38'; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * .8, -r); ctx.lineTo(-r * 1.1, 0); ctx.lineTo(-r * .8, r); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * .7, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(r * .2, 0, r * .42, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffcf3a'; fr(r * .3, -r * .2, 4, 4); fr(r * .3, r * .1, 4, 4);
    if (e.shield > 0) { ctx.globalAlpha = .3; ctx.strokeStyle = '#5fb8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  }
}

function drawPlayer() {
  const p = P;
  if (p.down) { drawDowned(p); return; }
  ctx.save(); ctx.translate(p.x, p.y);
  if (p.inv > 0 && p.dashT <= 0 && Math.sin(G.time * 60) > 0) ctx.globalAlpha = .5;
  shadow(0, 11, 15, 6);
  const g = curGun();
  const aim = p.aim, left = Math.cos(aim) < 0;
  const drawWeapon = () => {
    if (!g) return;
    ctx.save(); ctx.rotate(aim); ctx.translate(9, 3); if (left) ctx.scale(1, -1);
    const reload = g.reloadT > 0 ? Math.sin((1 - g.reloadT / (g.reloadMax || 1)) * Math.PI) : 0;
    ctx.rotate(reload * (left ? .9 : -.9));
    const k = .72; ctx.scale(k, k); ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    if (!(BRANDS[g.brand].toss && g.reloadT > 0 && g.reloadT > (g.reloadMax || 1) * .5)) drawGun(ctx, g, { t: G.time, glow: 4 });
    ctx.restore();
  };
  const og = offhandGun();
  const drawOff = () => {
    if (!og) return;
    ctx.save(); ctx.rotate(aim); ctx.translate(7, left ? 11 : -11); if (left) ctx.scale(1, -1);
    const reload = og.reloadT > 0 ? Math.sin((1 - og.reloadT / (og.reloadMax || 1)) * Math.PI) : 0;
    ctx.rotate(reload * (left ? .9 : -.9));
    ctx.scale(.62, .62); ctx.lineWidth = 1.6; drawGun(ctx, og, { t: G.time, glow: 3 }); ctx.restore();
  };
  drawOff();
  if (Math.sin(aim) < -.3) drawWeapon();
  const bob = p.moving ? Math.sin(p.step) * 1.5 : 0;
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
  // feet
  ctx.fillStyle = '#1e1e22'; const fs = p.moving ? Math.sin(p.step) * 4 : 0;
  ctx.beginPath(); ctx.ellipse(-6 + fs, 9, 4, 3, 0, 0, 7); ctx.ellipse(6 - fs, 9, 4, 3, 0, 0, 7); ctx.fill();
  // body
  ctx.fillStyle = '#2f5a6b'; ctx.beginPath(); ctx.arc(0, bob, 13, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = p.col || '#e2432a'; fr(-12, bob - 2, 24, 4); // each player's own colour band
  // head
  ctx.fillStyle = '#e0b38c'; ctx.beginPath(); ctx.arc(Math.cos(aim) * 2.5, bob - 9, 8, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(Math.cos(aim) * 2.5, bob - 11, 8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#111'; fr(Math.cos(aim) * 5 - 3, bob - 9, 2, 2.5); fr(Math.cos(aim) * 5 + 2, bob - 9, 2, 2.5);
  if (Math.sin(aim) >= -.3) drawWeapon();
  if (p.shield > 0 && p.shDelay > 2.6) { ctx.globalAlpha = .4; ctx.strokeStyle = '#4aa8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (p.slowT > 0) { ctx.globalAlpha = .35; ctx.fillStyle = '#aef0ff'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (p.burn) { ctx.fillStyle = '#ff6a2b'; for (let i = 0; i < 4; i++) { const a = G.time * 4 + i * 1.6; fr(Math.cos(a) * 9 - 2, -6 - ((G.time * 45 + i * 9) % 18), 4, 4); } }
  ctx.restore();
}

// ---------------- bullets ----------------
function drawBullet(b) {
  const col = b.elemResolved && ELEMENTS[b.elemResolved] && b.elemResolved !== 'explosive' ? ELEMENTS[b.elemResolved].color : '#ffe9a8';
  const a = Math.atan2(b.vy, b.vx);
  ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
  if (b.ghost) ctx.globalAlpha = .6;
  if (b.helix) { ctx.shadowColor = col; ctx.shadowBlur = 12; }
  switch (b.kind) {
    case 'boomer': ctx.rotate(G.time * 26); ctx.fillStyle = col; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 3.6); ctx.arc(1.5, 1.5, 3.5, 3.6, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'hole': ctx.fillStyle = '#000'; ctx.strokeStyle = '#c991ff'; ctx.lineWidth = 2.5; ctx.shadowColor = '#c991ff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(0, 0, 8 + Math.sin(G.time * 30), 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'eye': ctx.shadowColor = '#c991ff'; ctx.shadowBlur = 8; ctx.fillStyle = '#e3c8ff'; fr(-10, -1.8, 14, 3.6); ctx.fillStyle = '#7a3dc8'; fr(-14, -1, 5, 2); break;
    case 'toss': ctx.rotate(b.spin); ctx.scale(.7 * (b.scale || 1), .7 * (b.scale || 1)); ctx.lineWidth = 1.6; drawGun(ctx, b.toss, { glow: false }); break;
    case 'rocket': case 'gyro': {
      const s = b.kind === 'rocket' ? 1 : .55;
      ctx.fillStyle = 'rgba(255,160,40,.8)'; ctx.beginPath(); ctx.moveTo(-8 * s, -3 * s); ctx.lineTo(-20 * s - Math.random() * 8 * s, 0); ctx.lineTo(-8 * s, 3 * s); ctx.fill();
      ctx.fillStyle = b.helix ? col : b.kind === 'rocket' ? '#d9d6cc' : '#ffcf1a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(10 * s, 0); ctx.lineTo(4 * s, -4 * s); ctx.lineTo(-8 * s, -4 * s); ctx.lineTo(-8 * s, 4 * s); ctx.lineTo(4 * s, 4 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d63b2b'; fr(-8 * s, -6 * s, 4 * s, 12 * s);
      if (b.kind === 'rocket' && Math.random() < .5) addFx({ kind: 'smoke', x: b.x, y: b.y, t: 0, life: .5 });
      break;
    }
    case 'saw': { ctx.rotate(G.time * 30); ctx.fillStyle = '#d8dde3'; ctx.strokeStyle = '#2a2f35'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 8 : 12, a = i / 16 * Math.PI * 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7ef0ff'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill(); break; }
    case 'nade': ctx.fillStyle = '#4a5a3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.stroke(); break;
    case 'pellet': ctx.fillStyle = col; fr(-4, -1.5, 8, 3); break;
    case 'slug': ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fillStyle = '#fff'; fr(-26, -1.5, 30, 3); ctx.fillStyle = col; fr(-40, -1, 16, 2); break;
    default: ctx.fillStyle = b.ghost ? '#8ff0ff' : col; fr(-9, -1.6, 13, 3.2); ctx.fillStyle = '#fff'; fr(0, -1.2, 4, 2.4);
  }
  ctx.restore();
}
function drawEBullet(b) {
  ctx.save(); ctx.translate(b.x, b.y);
  if (b.pool) { const s = 7 + Math.sin(G.time * 20) * 1.5; ctx.fillStyle = '#7bd32e'; ctx.strokeStyle = '#2a4a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8ff9a'; ctx.beginPath(); ctx.arc(-2, -2, 2.5, 0, 7); ctx.fill(); ctx.restore(); return; }
  if (b.coin) { ctx.fillStyle = '#ffcf3a'; ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, b.r + 1, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff4c0'; fr(-1, -3, 2, 6); ctx.restore(); return; }
  if (b.part) { ctx.rotate(G.time * 14 + b.x); ctx.fillStyle = '#d9d6cc'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; fr(-6, -2.5, 12, 5); ctx.strokeRect(-6, -2.5, 12, 5); ctx.restore(); return; }
  if (b.bomb) { ctx.rotate(b.spin + G.time * 12); ctx.fillStyle = '#ffcf3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; fr(-12, -4, 24, 8); ctx.strokeRect(-12, -4, 24, 8); fr(-12, 2, 6, 8); ctx.restore(); return; }
  if (b.rocket) { ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.fillStyle = '#ff6a2b'; ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(-18, 0); ctx.lineTo(-8, 3); ctx.fill(); ctx.fillStyle = '#c23a3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; fr(-8, -5, 18, 10); ctx.strokeRect(-8, -5, 18, 10); ctx.restore(); return; }
  if (b.slug) { ctx.rotate(Math.atan2(b.vy, b.vx)); ctx.fillStyle = '#ff4a2a'; fr(-30, -2, 34, 4); ctx.fillStyle = '#fff'; fr(-6, -1, 10, 2); ctx.restore(); return; }
  const bc = b.col || '#ff4a2a';
  ctx.shadowColor = bc; ctx.shadowBlur = 10;
  ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(0, 0, b.r + 1, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe0b0'; ctx.beginPath(); ctx.arc(0, 0, b.r * .5, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------------- fx ----------------
function drawFx(f) {
  const k = f.t / f.life;
  ctx.save();
  switch (f.kind) {
    case 'ring': ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, lerp(f.r, f.R, k), 0, 7); ctx.stroke(); break;
    case 'boom': {
      const R = f.R * (.4 + .6 * Math.sqrt(k));
      ctx.globalAlpha = (1 - k) * .55; ctx.fillStyle = f.col; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = (1 - k); ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(f.x, f.y, R * .5 * (1 - k), 0, 7); ctx.fill();
      ctx.strokeStyle = f.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, R, 0, 7); ctx.stroke();
      break;
    }
    case 'burst': {
      ctx.fillStyle = f.col; ctx.globalAlpha = 1 - k;
      for (let i = 0; i < f.n; i++) { const a = i / f.n * 6.28 + f.x, d = (f.r + 30 * k) * (.6 + (i % 3) * .2); fr(f.x + Math.cos(a) * d - 2.5, f.y + Math.sin(a) * d - 2.5, 5, 5); }
      break;
    }
    case 'spark': ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 2; for (let i = -1; i <= 1; i++) { const a = f.a + Math.PI + i * .6; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + Math.cos(a) * 12 * (1 - k * .5), f.y + Math.sin(a) * 12 * (1 - k * .5)); ctx.stroke(); } break;
    case 'flash': { ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; const s = f.big ? 1.8 : 1; ctx.beginPath(); ctx.moveTo(0, -5 * s); ctx.lineTo(16 * s, 0); ctx.lineTo(0, 5 * s); ctx.lineTo(4 * s, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2, 0, 3 * s, 0, 7); ctx.fill(); break; }
    case 'zap': {
      ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 2.5; ctx.shadowColor = f.col; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); const n = 6;
      for (let i = 1; i < n; i++) { const t = i / n; ctx.lineTo(lerp(f.x, f.x2, t) + (Math.random() - .5) * 14, lerp(f.y, f.y2, t) + (Math.random() - .5) * 14); }
      ctx.lineTo(f.x2, f.y2); ctx.stroke(); break;
    }
    case 'ghost': ctx.globalAlpha = (1 - k) * .35; ctx.fillStyle = '#7fd3ff'; ctx.beginPath(); ctx.arc(f.x, f.y, 13, 0, 7); ctx.fill(); break;
    case 'poof': ctx.globalAlpha = 1 - k; ctx.fillStyle = f.col; for (let i = 0; i < 6; i++) { const a = i * 1.05; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 18 * k, f.y + Math.sin(a) * 18 * k, 8 * (1 - k), 0, 7); ctx.fill(); } break;
    case 'smoke': ctx.globalAlpha = (1 - k) * .3; ctx.fillStyle = '#aaa'; ctx.beginPath(); ctx.arc(f.x, f.y, 4 + k * 8, 0, 7); ctx.fill(); break;
    case 'slash': ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 20, -1, 1); ctx.stroke(); break;
  }
  ctx.restore();
}
function drawTexts() {
  ctx.save(); ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)';
  for (const t of G.texts) {
    const k = t.t / .8;
    ctx.globalAlpha = k > .6 ? (1 - k) / .4 : 1;
    const s = Math.round(13 * t.size * (k < .1 ? 1 + (.1 - k) * 4 : 1));
    ctx.font = 'bold ' + s + 'px "Chakra Petch", sans-serif';
    ctx.strokeText(t.s, t.x, t.y); ctx.fillStyle = t.col; ctx.fillText(t.s, t.x, t.y);
  }
  ctx.restore();
}

function drawPrompt() {
  const it = findInteract(); UI.inspect(it && it.kind === 'offer' ? it.o.item : it && it.kind === 'loot' ? it.L.item : null, curGun());
  if (!it) return;
  let x, y, txt, col = '#f3c544', sub = null, subCol = '#bdb6a6';
  if (it.kind === 'revive') { const q = it.q; x = q.x; y = q.y - 52; col = '#7fd69b'; txt = 'Hold to revive ' + q.name; }
  else if (it.kind === 'loot') {
    const L = it.L, item = L.item, r = item.kind === 'gun' ? gunRarity(item) : item.rarity;
    x = L.x; y = L.y - 42; col = RAR[r].color;
    txt = 'Take ' + (item.kind === 'gun' ? gunName(item) : partName(item));
    if (!lootSpace(item)) { sub = item.kind === 'gun' ? 'Stash full · hold E to swap it into your hands' : 'Parts bin full'; subCol = '#ff7a5a'; }
    else if (item.kind === 'gun') sub = 'Hold E to equip it now';
    const h = G.eHold;
    if (h && h.L === L && !h.done && item.kind === 'gun') { ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(L.x, L.y - 6, 26, -Math.PI / 2, -Math.PI / 2 + Math.min(1, h.t / .45) * Math.PI * 2); ctx.stroke(); ctx.restore(); }
  }
  else if (it.kind === 'chest') { const D = CHESTS[it.ch.kind]; x = it.ch.x; y = it.ch.y - 52; txt = (it.ch.cost ? '' : 'Open ') + (it.ch.kind === 'brand' ? BRANDS[it.ch.brand].name + ' Locker' : D.name) + (it.ch.cost ? ' · ' + it.ch.cost + 'g' : ''); if (G.gold < it.ch.cost) col = '#ff7a5a'; }
  else if (it.kind === 'lootable') { x = it.l.x; y = it.l.y - 34; txt = it.l.kind === 'locker' ? 'Open locker' : 'Open box'; }
  else if (it.kind === 'flare') { x = it.m.x; y = it.m.y - 70; col = '#e8d27a'; txt = 'Call the supply drop'; sub = 'Keep the crate in one piece while it unlocks'; }
  else if (it.kind === 'terminal') { x = it.m.x; y = it.m.y - 62; col = '#7dff9a'; txt = it.m.got < DATA_N ? `Data terminal · ${it.m.got}/${DATA_N} drives` : 'Upload the drives'; if (it.m.got < DATA_N) { col = '#9aa39a'; sub = 'The drives are in the buildings around'; } }
  else if (it.kind === 'vault') { const m = it.m; x = m.x; if (m.state === 'idle') { y = m.y - 74; col = '#c9d1dc'; txt = 'Crack the vault'; sub = `Sets off the alarm · ${VAULT_LOCKS} locks, ${VAULT_TIME} s`; } else { y = m.y - 132; col = '#5fe36a'; txt = 'Back to the locks'; } }
  else if (it.kind === 'beacon') { x = it.m.x; y = it.m.y - 96; col = '#ffcf3a'; txt = 'Call the bounty'; sub = G.wanted ? G.wanted.name + ' · ' + G.wanted.bounty + 'g bounty, gems and a rare gun' : null; }
  else if (it.kind === 'offer') { x = it.o.x; y = it.o.y - 34; txt = 'Buy · ' + it.ch.cost + 'g'; if (G.gold < it.ch.cost) col = '#ff7a5a'; }
  else if (it.kind === 'station') { const st = it.s, S = STORES[st.kind]; x = st.x; y = st.y - 44; col = S.col; txt = st.kind === 'exit' ? 'Ride to stage ' + (G.stage + 1) : st.kind === 'lockup' ? 'Open your lockup' : S.name; if (st.kind === 'exit') sub = 'Press twice. The shops stay here.'; }
  else { x = G.portal.x; y = G.portal.y - 84; txt = G.portal.state === 'idle' ? 'Summon the boss' : 'Leave for the Hideout'; col = G.portal.state === 'open' ? '#5ff2ff' : '#c991ff'; }
  ctx.save(); ctx.font = 'bold 15px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
  const label = '[E] ' + txt, w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(10,10,12,.85)'; fr(x - w / 2, y - 18, w, 26);
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(x - w / 2, y - 18, w, 26);
  ctx.fillStyle = col; ctx.fillText(label, x, y);
  if (it.kind === 'chest') sub = it.ch.kind === 'brand' ? 'A ' + BRANDS[it.ch.brand].name + ' gun, mostly its own parts' : CHESTS[it.ch.kind].desc.replace(' · free', '').replace(' Free.', '');
  if (sub) { ctx.font = '13px "Chakra Petch", sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(sub, x, y + 22); ctx.fillStyle = subCol; ctx.fillText(sub, x, y + 22); }
  ctx.restore();
}

function drawOffscreen(cx, cy) {
  const targets = [];
  if (G.boss && !G.boss.dead) targets.push({ x: G.boss.x, y: G.boss.y, col: '#ff3b2f' });
  if (G.wanted && G.wanted.e && !G.wanted.e.dead) targets.push({ x: G.wanted.e.x, y: G.wanted.e.y, col: '#ffcf3a' });
  for (const t of teamMarkers()) targets.push(t); // teammates, in their colour (coop.js)
  for (const t of targets) {
    const sx = VW / 2 + (t.x - cx) * ZOOM, sy = VH / 2 + (t.y - cy) * ZOOM;
    if (sx > 20 && sx < VW - 20 && sy > 20 && sy < VH - 20) continue;
    const a = Math.atan2(sy - VH / 2, sx - VW / 2);
    const m = 40, ex = clamp(sx, m, VW - m), ey = clamp(sy, m + 60, VH - m - 90);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = t.col; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-4, 0); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    if (t.name) { ctx.save(); ctx.font = 'bold 12px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; const lx = ex - Math.cos(a) * 26, ly = ey - Math.sin(a) * 26 + 4, s = t.down ? t.name + ' · down' : t.name; ctx.strokeText(s, lx, ly); ctx.fillStyle = t.down ? '#ff5a3a' : t.col; ctx.fillText(s, lx, ly); ctx.restore(); }
  }
}
// a downed player lies on their side
function drawDowned(p) {
  ctx.save(); ctx.translate(p.x, p.y); shadow(0, 8, 18, 6);
  ctx.rotate(Math.PI / 2); ctx.globalAlpha = .85; ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
  ctx.fillStyle = '#3a4a52'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = p.col || '#e2432a'; fr(-12, -2, 24, 4);
  ctx.fillStyle = '#c9a07e'; ctx.beginPath(); ctx.arc(0, -11, 8, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawCrosshair() {
  if (G.state !== 'play') return;
  const g = curGun(); const x = input.mx, y = input.my;
  let sp = 4;
  if (g) { const S = stats(g), B = BRANDS[g.brand]; sp = S.spread + g.bloom; if (P.focus) sp *= .5; if (B.converge) sp *= lerp(2.1, .18, g.conv); }
  const d = Math.hypot(input.wx - P.x, input.wy - P.y) * ZOOM;
  const r = clamp(Math.tan(sp * Math.PI / 180) * d, 5, 120) + 4;
  ctx.save(); ctx.strokeStyle = P.focus ? '#ffe14a' : '#fff'; ctx.lineWidth = 2; ctx.shadowColor = '#000'; ctx.shadowBlur = 3;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7)); ctx.stroke(); }
  ctx.fillStyle = '#fff'; fr(x - 1, y - 1, 2, 2);
  if (g && g.reloadT > 0) { ctx.strokeStyle = '#f3c544'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 12, -Math.PI / 2, -Math.PI / 2 + (1 - g.reloadT / (g.reloadMax || 1)) * Math.PI * 2); ctx.stroke(); }
  if (g && BRANDS[g.brand].spin && g.spin > 0) { ctx.strokeStyle = '#ff6a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r + 12, Math.PI / 2, Math.PI / 2 + g.spin * Math.PI); ctx.stroke(); }
  ctx.restore();
}

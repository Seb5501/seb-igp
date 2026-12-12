// ============================================================
// Run objective, bounties and the newer bosses
// ============================================================
function isFinalStage(st = G.stage) { return st % FINAL_STAGE === 0; }
function bossForStage(st = G.stage) {
  if (isFinalStage(st)) return BOSSES.find(b => b.final);
  const reg = BOSSES.filter(b => !b.final);
  return reg[((st - 1) % FINAL_STAGE) % reg.length];
}
function biomeForStage(st = G.stage) { return isFinalStage(st) ? FINAL_BIOME : BIOMES[((st - 1) % FINAL_STAGE) % BIOMES.length]; }

function armScav(e, type) {
  e.gun = makeGun({ level: Math.max(1, e.lvl || 1), pool: 'world', type }); e.gun.enemyGun = true; e.ai = 'armed'; e.cover = rnd() < .5;
  e.ag = ARMED[e.gun.type]; e.shootCd = .8 + rnd() * 1.2;
  const el = stats(e.gun).elem; e.bcol = el && ELEMENTS[el] && el !== 'explosive' ? ELEMENTS[el].color : null;
}

// ---------------- WANTED: one named target per stage ----------------
function setupWanted() {
  G.hazards = [];
  // the bounty only shows up when you press the button on its beacon (an optional mission)
  G.wanted = { name: pick(WANTED_NAMES), kind: pick(['bruiser', 'gunner', 'scav', 'shieldbot']), spawnT: Infinity, e: null, done: false, called: false, bounty: Math.round(70 * costScale()) };
  if (G.stage < 2 && G.wanted.kind === 'shieldbot') G.wanted.kind = 'bruiser';
}
function updateWanted() {
  const W = G.wanted; if (!W || W.done || W.e || !W.called || G.stageTime < W.spawnT || G.hub) return;
  if (capRoom() <= 0) return; // full house: the target waits until there's room
  let s = null;
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, R = 620 + rnd() * 260, x = clamp(P.x + Math.cos(a) * R, 60, WORLD - 60), y = clamp(P.y + Math.sin(a) * R, 60, WORLD - 60);
    if (!hitWall(x, y) && !bldAt(x, y)) { s = { x, y }; break; }
  }
  if (!s) s = freeSpot(30, 0);
  const e = spawnEnemy(W.kind, s.x, s.y, true);
  const tot = bossTotalHp() * wantedHpMul(diffNow()), sh = e.shield > 0 ? .35 : 0; // a fixed share of this stage's boss, whatever kind it is
  e.wanted = W.name; e.r *= 1.3; e.hp = tot * (1 - sh); e.shield = tot * sh; e.maxHp = e.hp; e.maxShield = e.shield;
  e.speed *= 1.08; e.dmg *= 1.15; e.gold *= 5; e.wx = e.x; e.wy = e.y; e.aggro = true;
  if (W.kind === 'scav') armScav(e, pick(['shotgun', 'smg', 'ar', 'sniper']));
  W.e = e;
  UI.toast(`WANTED: ${W.name} is here and coming for you.`, 'tip', 5000);
  AU.boss();
}
// the target strolls around the map until you get close
function wantedRoam(e, dt) {
  if (dist2(e.x, e.y, P.x, P.y) < 650 * 650 || e.hp < e.maxHp) { e.aggro = true; return false; }
  if (e.aggro) return false;
  if (dist2(e.x, e.y, e.wx, e.wy) < 40 * 40) { const s = freeSpot(30, 0); e.wx = s.x; e.wy = s.y; }
  const dx = e.wx - e.x, dy = e.wy - e.y, d = Math.hypot(dx, dy) || 1;
  e.x += dx / d * e.speed * .55 * dt; e.y += dy / d * e.speed * .55 * dt; e.la = Math.atan2(dy, dx);
  pushOut(e);
  return true;
}
function wantedKilled(e) {
  const W = G.wanted; if (!W || W.done) return;
  W.done = true; W.e = null; G.stats.bounties = (G.stats.bounties || 0) + 1;
  dropGems(e.x, e.y, 2);
  forLooters(() => { // co-op: a gun and a part each
    dropLoot(makeGun({ level: itemLevel(), luck: luckNow() + .1, floor: 2, pool: 'elite' }), e.x, e.y, 1.3);
    dropLoot(makePart({ luck: luckNow(), pool: 'market' }), e.x, e.y, 1.3);
  });
  for (let i = 0; i < 8; i++) G.pickups.push({ kind: 'gold', v: Math.round(W.bounty / 8), x: e.x, y: e.y, vx: (rnd() - .5) * 360, vy: (rnd() - .5) * 360, t: 0 });
  addText(e.x, e.y - 50, 'BOUNTY COLLECTED', '#ffcf3a', 1.5);
  UI.toast(`Bounty collected: ${W.name}`, 'tip', 5000);
  AU.lvl();
}

// ---------------- hazards (Hound Mother acid) ----------------
function updateHazards(dt) {
  if (!G.hazards || !G.hazards.length) return;
  for (const h of G.hazards) {
    h.t += dt;
    if (h.t > .35) for (const p of G.players) if (!p.out && !p.down && dist2(h.x, h.y, p.x, p.y) < (h.r + p.r - 6) ** 2) asPlayer(p, () => hurtPlayer(10 * Math.pow(1.08, enemyLevelF() - 1), 'toxic', false));
  }
  G.hazards = G.hazards.filter(h => h.t < h.life);
}

// ---------------- boss setup and phases ----------------
const ASM = { // how the Assembler fires each weapon type
  pistol:   { n: 6,  gap: .22, pel: 1, spread: .05, spd: 280, tele: .45 },
  smg:      { n: 22, gap: .06, pel: 1, spread: .35, spd: 250, tele: .5 },
  ar:       { n: 12, gap: .1,  pel: 1, spread: .12, spd: 300, tele: .45 },
  shotgun:  { n: 3,  gap: .45, pel: 9, spread: .9,  spd: 230, tele: .5 },
  sniper:   { n: 2,  gap: 1,   pel: 1, spread: 0,   spd: 720, tele: .9, laser: true, heavy: true },
  launcher: { n: 3,  gap: .35, pel: 1, spread: .5,  spd: 180, tele: .55, rocket: true },
};
function bossSetup(e) {
  if (e.id === 'assembler') { e.phase = 0; asmNewGun(e, null); }
  if (e.id === 'kingpin') { e.phase = 0; }
}
function asmNewGun(e, oldType) {
  const types = TYPE_IDS.filter(t => t !== oldType);
  for (let k = 0; k < 20; k++) { e.gun = makeGun({ level: itemLevel(), rarity: 3, type: pick(types), luck: luckNow() }); if (e.gun.type !== oldType) break; } // the brand picked might not make that type; reroll until it really changes
  e.gun.enemyGun = true;
  const el = stats(e.gun).elem;
  e.gunCol = el && ELEMENTS[el] && el !== 'explosive' ? ELEMENTS[el].color : '#ffb070';
  e.gunAff = el === 'fire' ? 'blazing' : el === 'cryo' ? 'glacial' : null;
}
// returns true when the boss is busy with a phase change this frame
function bossPhase(e) {
  const k = e.hp / e.maxHp;
  if (e.id === 'assembler' && e.mode !== 'rebuild') {
    const want = k < .33 ? 2 : k < .66 ? 1 : 0;
    if (want > e.phase) { e.phase = want; e.mode = 'rebuild'; e.mt = 0; e.n = 0; e.laser = false; return true; }
  }
  if (e.id === 'kingpin') {
    const want = k < .33 ? 2 : k < .66 ? 1 : 0;
    if (want > e.phase) {
      e.phase = want;
      if (want === 1) { e.maxShield = e.maxHp * .22; e.shield = e.maxShield; e.D = { ...e.D, attacks: ['spiral', 'rockets', 'charge', 'goons'] }; UI.banner('THE KINGPIN', 'Bodyguard shield up. Shock it off.', true); }
      if (want === 2) { e.D = { ...e.D, attacks: ['goldrush', 'blink', 'goldrush', 'gunbombs', 'ring'] }; UI.banner('THE KINGPIN', 'Gold rush. Everything he owns, all at once.', true); for (let i = 0, n = Math.min(2, capRoom()); i < n; i++) spawnEnemy(pick(['bruiser', 'gunner']), e.x + (i ? 90 : -90), e.y, true); }
      e.mode = 'idle'; e.atkT = 1.2; e.tele = 0; e.alpha = 1;
    }
  }
  return false;
}
// the attacks only the newer bosses use; returns true if it handled the mode
function bossAttack(e, dt, dx, dy, d) {
  const def = e.D;
  switch (e.mode) {
    case 'gunfire': {
      const A = ASM[e.gun.type];
      if (e.mt < A.tele) { e.aimA = Math.atan2(dy, dx); e.laser = !!A.laser; return true; }
      e.laser = false;
      const k = Math.floor((e.mt - A.tele) / A.gap);
      if (e.n < A.n && k >= e.n) {
        e.n++;
        const base = A.laser ? e.aimA : leadAngle(e, A.spd);
        const gx = e.x + Math.cos(base) * (e.r + 16), gy = e.y + Math.sin(base) * (e.r + 16);
        for (let i = 0; i < A.pel; i++) {
          const a = base + (A.pel > 1 ? (i / (A.pel - 1) - .5) * A.spread : (rnd() - .5) * A.spread);
          if (A.rocket) eBullet(gx, gy, a, A.spd, e.dmg * 1.4, 8, { rocket: true, blast: 60, homing: 1.4, life: 4 });
          else eBullet(gx, gy, a, A.spd * (A.pel > 1 ? .85 + rnd() * .3 : 1), e.dmg * (A.heavy ? 1.6 : 1), A.laser ? 4 : 5.5, { aff: e.gunAff, heavy: A.heavy, col: e.gunCol, slug: A.laser });
        }
        addFx({ kind: 'flash', x: gx, y: gy, a: base, t: 0, life: .06, col: e.gunCol, big: A.pel > 1 || A.laser });
        AU.shot(e.gun.type, e.gun.brand);
      }
      if (e.n >= A.n && e.mt > A.tele + A.n * A.gap + .25) { e.mode = 'idle'; e.atkT = 1.1; }
      return true;
    }
    case 'partstorm':
      if (e.n < 3 && e.mt > e.n * .35) { const k = 16; for (let i = 0; i < k; i++) eBullet(e.x, e.y, i / k * Math.PI * 2 + e.n * .2, 160 + e.n * 20, e.dmg * .8, 6, { col: '#d9d6cc', part: true }); e.n++; AU.shot('shotgun'); }
      if (e.mt > 1.3) { e.mode = 'idle'; e.atkT = 1.4; }
      return true;
    case 'rebuild':
      e.spinVis = (e.spinVis || 0) + dt * 14;
      if (e.n === 0 && e.mt > .2) {
        e.n = 1; const old = e.gun.type;
        for (let i = 0; i < 24; i++) eBullet(e.x, e.y, i / 24 * Math.PI * 2, 200, e.dmg * .8, 6, { col: '#d9d6cc', part: true });
        asmNewGun(e, old);
        UI.banner('THE ASSEMBLER', 'Rebuilt into ' + gunName(e.gun) + ' (' + TYPES[e.gun.type].name + ')', true);
        addFx({ kind: 'ring', x: e.x, y: e.y, r: 20, R: 160, t: 0, life: .5, col: '#ffcf3a' }); G.cam.shake = 10;
      }
      if (e.mt > 1.2) { e.mode = 'idle'; e.atkT = .8; e.spinVis = 0; }
      return true;
    case 'burrow': {
      const dig = .45, under = 2.0, pop = 2.5;
      if (e.mt < dig) { e.alpha = 1 - e.mt / dig; return true; }
      if (e.mt < under) { e.under = true; e.alpha = 0; const s = 250 * dt; e.x += dx / d * Math.min(s, d); e.y += dy / d * Math.min(s, d); pushOut(e); if (rnd() < .5) addFx({ kind: 'poof', x: e.x + (rnd() - .5) * 30, y: e.y + (rnd() - .5) * 20, t: 0, life: .4, col: '#5b4632' }); return true; }
      if (e.mt < pop) { e.popTele = true; return true; }
      if (e.under) {
        e.under = false; e.popTele = false; e.alpha = 1;
        for (let i = 0; i < 14; i++) eBullet(e.x, e.y, i / 14 * Math.PI * 2, 190, e.dmg, 7, { col: '#c9a25a' });
        if (d < e.r + P.r + 34) hurtPlayer(e.dmg * 1.6, null, true);
        addFx({ kind: 'boom', x: e.x, y: e.y, R: 90, t: 0, life: .4, col: '#8a6a3e' }); G.cam.shake = 12; AU.boom(1);
      }
      if (e.mt > pop + .5) { e.mode = 'idle'; e.atkT = 1.2; }
      return true;
    }
    case 'acid':
      if (e.n < 5 && e.mt > e.n * .18) {
        const tx = P.x + (rnd() - .5) * 260, ty = P.y + (rnd() - .5) * 260;
        G.ebullets.push({ x: e.x, y: e.y, sx: e.x, sy: e.y, tx, ty, fly: .9, bomb: true, pool: true, blast: 46, dmg: e.dmg, r: 8, life: 9, vx: 0, vy: 0, spin: rnd() * 6 });
        e.n++;
      }
      if (e.mt > 1.4) { e.mode = 'idle'; e.atkT = 1.3; }
      return true;
    case 'pack':
      if (e.n === 0) { const room = Math.min(8, capRoom()); for (let i = 0; i < room; i++) { const a = i / 8 * Math.PI * 2; spawnEnemy(i % 4 === 3 ? 'boomer' : 'rat', e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80); } e.n = 1; addFx({ kind: 'ring', x: e.x, y: e.y, r: 20, R: 140, t: 0, life: .4, col: def.col }); AU.boss(); }
      if (e.mt > .5 && e.n < 3) { // two pounces
        const t0 = .5 + (e.n - 1) * .8;
        if (e.mt < t0 + .4) { e.cda = Math.atan2(dy, dx); e.tele = 1; }
        else if (e.mt < t0 + .7) { e.tele = 0; e.x += Math.cos(e.cda) * 620 * dt; e.y += Math.sin(e.cda) * 620 * dt; if (d < e.r + P.r + 4 && e.atkCd <= 0) { hurtPlayer(e.dmg * 1.5, null, true); e.atkCd = .5; } }
        else e.n++;
        return true;
      }
      if (e.mt > 2.3) { e.mode = 'idle'; e.atkT = 1.2; e.tele = 0; }
      return true;
    case 'goons':
      if (e.n === 0) {
        for (let i = 0, n = Math.min(4, capRoom()); i < n; i++) { const a = i / 4 * Math.PI * 2 + .4, g = spawnEnemy('scav', e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110, i === 0); if (!g.gun) armScav(g, pick(['pistol', 'smg', 'shotgun', 'ar'])); }
        e.n = 1; addFx({ kind: 'ring', x: e.x, y: e.y, r: 30, R: 150, t: 0, life: .45, col: '#ffcf3a' }); AU.boss();
      }
      if (e.mt > .8) { e.mode = 'idle'; e.atkT = 1.6; }
      return true;
    case 'goldrush':
      if (e.n < 3 && e.mt > e.n * .4) { const k = 22; for (let i = 0; i < k; i++) eBullet(e.x, e.y, i / k * Math.PI * 2 + e.n * .14, 175 + e.n * 15, e.dmg, 6, { col: '#ffcf3a', coin: true }); e.n++; AU.coin(); AU.shot('shotgun'); }
      if (e.mt > 1.5) { e.mode = 'idle'; e.atkT = 1.1; }
      return true;
  }
  return false;
}
function bossDrops(e) {
  if (e.id === 'assembler' && e.gun) {
    const g = e.gun; g.enemyGun = false; g.level = itemLevel(); resetGunState(g); touch(g);
    dropLoot(g, e.x, e.y, 1.4);
    UI.toast('The Assembler dropped the gun it was using: ' + gunName(g), 'tip', 6000);
  }
  if (e.D.final && !G.won) {
    G.won = true; G.victoryT = 2.8;
    forLooters(() => { for (let i = 0; i < 2; i++) dropLoot(makeGun({ level: itemLevel(), luck: luckNow(), pool: 'black' }), e.x, e.y, 1.6); });
  }
}
function updateVictory(dt) {
  if (G.victoryT > 0) { G.victoryT -= dt; if (G.victoryT <= 0) { G.state = 'victory'; UI.victory(); } }
}

// ---------------- drawing ----------------
function drawHazards() {
  if (!G.hazards) return;
  for (const h of G.hazards) {
    const k = h.t / h.life, a = k > .8 ? (1 - k) / .2 : Math.min(1, h.t / .3);
    ctx.globalAlpha = .45 * a; ctx.fillStyle = '#7bd32e'; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 7); ctx.fill();
    ctx.globalAlpha = .7 * a; ctx.strokeStyle = '#c9ff6a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, h.r * (.85 + .08 * Math.sin(G.time * 6 + h.x)), 0, 7); ctx.stroke();
    ctx.fillStyle = '#d8ff9a'; for (let i = 0; i < 3; i++) { const b = (G.time * 1.5 + i * .33 + h.x * .01) % 1; ctx.globalAlpha = (1 - b) * a; ctx.beginPath(); ctx.arc(h.x + Math.cos(i * 2.1 + h.y) * h.r * .5, h.y + Math.sin(i * 2.1 + h.x) * h.r * .4, 2 + b * 4, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
function drawWantedTag(e) {
  const y = e.y - e.r - 26;
  ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 13px "Chakra Petch", sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
  ctx.strokeText('WANTED · ' + e.wanted, e.x, y); ctx.fillStyle = '#ffcf3a'; ctx.fillText('WANTED · ' + e.wanted, e.x, y);
  ctx.fillStyle = '#ffcf3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; const cy = y - 20;
  ctx.beginPath(); ctx.moveTo(e.x - 10, cy + 8); ctx.lineTo(e.x - 10, cy - 2); ctx.lineTo(e.x - 5, cy + 3); ctx.lineTo(e.x, cy - 5); ctx.lineTo(e.x + 5, cy + 3); ctx.lineTo(e.x + 10, cy - 2); ctx.lineTo(e.x + 10, cy + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawNewBoss(e, face) {
  const r = e.r, t = e.t, col = e.D.col;
  if (e.id === 'assembler') {
    if (e.laser) { ctx.save(); ctx.rotate(e.aimA); ctx.globalAlpha = .35 + .4 * Math.sin(G.time * 30) ** 2; ctx.strokeStyle = '#ff2a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1000, 0); ctx.stroke(); ctx.restore(); }
    ctx.save(); ctx.rotate(e.spinVis || 0);
    // four arms holding tools
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + .78 + Math.sin(t * 2 + i) * .15; ctx.strokeStyle = '#333'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); ctx.stroke(); ctx.fillStyle = '#ffcf3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25, 6, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#3d3d46'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + .39; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.shadowColor = e.gunCol || '#ff3b2f'; ctx.shadowBlur = 12; ctx.fillStyle = e.gunCol || '#ff3b2f'; ctx.beginPath(); ctx.arc(Math.cos(face) * r * .25, Math.sin(face) * r * .25, r * .18, 0, 7); ctx.fill(); ctx.restore();
    if (e.gun) { const a = e.mode === 'gunfire' && e.aimA != null ? e.aimA : face; ctx.save(); ctx.rotate(a); ctx.translate(r * .7, 0); if (Math.cos(a) < 0) ctx.scale(1, -1); ctx.scale(1.05, 1.05); ctx.lineWidth = 1.8; drawGun(ctx, e.gun, { t: G.time, glow: 6 }); ctx.restore(); }
    if (e.shield > 0) { ctx.globalAlpha = .3; ctx.strokeStyle = '#5fb8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 10, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  } else if (e.id === 'hound') {
    if (e.under || e.popTele) {
      ctx.globalAlpha = 1; ctx.fillStyle = '#5b4632'; ctx.strokeStyle = '#2c2016'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, r * .9, r * .55, 0, 0, 7); ctx.fill(); ctx.stroke();
      if (e.popTele) { ctx.globalAlpha = .35 + .3 * Math.sin(G.time * 30); ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(0, 0, r + 34, 0, 7); ctx.fill(); }
      return;
    }
    if (e.tele) { ctx.save(); ctx.rotate(e.cda); ctx.globalAlpha = .3 + .2 * Math.sin(t * 30); ctx.fillStyle = '#ff3b2f'; fr(0, -r * .7, 190, r * 1.4); ctx.restore(); }
    ctx.rotate(face);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-r * .9, 0); ctx.quadraticCurveTo(-r * 1.6, Math.sin(t * 6) * r * .5, -r * 2.1, Math.sin(t * 6 + 1) * r * .3); ctx.stroke();
    ctx.strokeStyle = '#c88a7a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
    ctx.fillStyle = shade(col, -.25); ctx.beginPath(); ctx.ellipse(-r * .2, 0, r * 1.05, r * .78, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(r * .55, 0, r * .55, r * .48, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c88a7a'; ctx.beginPath(); ctx.arc(r * .35, -r * .45, r * .2, 0, 7); ctx.arc(r * .35, r * .45, r * .2, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff2a2a'; ctx.shadowColor = '#ff2a2a'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(r * .78, -r * .18, 3.5, 0, 7); ctx.arc(r * .78, r * .18, 3.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#f2eee0'; for (let i = -1; i <= 1; i += 2) { ctx.beginPath(); ctx.moveTo(r * 1.05, i * 4); ctx.lineTo(r * 1.2, i * 6); ctx.lineTo(r * 1.05, i * 8); ctx.fill(); }
  } else if (e.id === 'kingpin') {
    // orbiting gold guns
    for (let i = 0; i < 6; i++) { const a = t * (e.phase === 2 ? 2.4 : 1.2) + i / 6 * 6.28; ctx.save(); ctx.translate(Math.cos(a) * (r + 30), Math.sin(a) * (r + 30)); ctx.rotate(a + 1.57); ctx.fillStyle = '#ffcf3a'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; fr(-13, -3.5, 26, 7); ctx.strokeRect(-13, -3.5, 26, 7); fr(-13, 2, 6, 8); ctx.strokeRect(-13, 2, 6, 8); ctx.restore(); }
    if (e.tele) { ctx.save(); ctx.rotate(e.cda); ctx.globalAlpha = .3 + .2 * Math.sin(t * 30); ctx.fillStyle = '#ff3b2f'; fr(0, -r * .7, 560 * .75, r * 1.4); ctx.restore(); }
    ctx.rotate(face); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
    ctx.save(); ctx.shadowColor = '#ffcf3a'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ece4cf'; ctx.beginPath(); ctx.ellipse(-r * .1, 0, r * 1.0, r * 1.05, 0, 0, 7); ctx.fill(); ctx.restore(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.ellipse(-r * .1, 0, r * 1.0, r * 1.05, 0, 0, 7); ctx.clip();
    ctx.strokeStyle = 'rgba(60,40,20,.35)'; ctx.lineWidth = 1.5; for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(-r * 1.1, i * r * .24); ctx.lineTo(r, i * r * .24); ctx.stroke(); }
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(r * .8, 0); ctx.lineTo(-r * .2, -r * .5); ctx.lineTo(-r * .2, r * .5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9b1c1c'; ctx.beginPath(); ctx.moveTo(r * .75, 0); ctx.lineTo(r * .1, -r * .12); ctx.lineTo(r * .1, r * .12); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
    ctx.fillStyle = '#1a1612'; ctx.beginPath(); ctx.ellipse(r * .15, 0, r * .66, r * .66, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a241c'; ctx.beginPath(); ctx.arc(r * .15, 0, r * .42, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r * .15, 0, r * .48, 0, 7); ctx.stroke(); ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
    ctx.fillStyle = '#7a4a2a'; fr(r * .75, r * .12, r * .32, 5); ctx.fillStyle = '#ff6a2b'; fr(r * 1.05, r * .12, 4, 5);
    if (e.shield > 0) { ctx.globalAlpha = .35; ctx.strokeStyle = '#5fb8ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r + 12, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  }
}

// ============================================================
// Legendary part mechanics. Each one does something that no brand,
// prefix or normal part can do.
// ============================================================
function legReset() {
  G.leg = { vortex: [], trail: [], allies: [], decoys: [], echoes: [], trailD: 0, lx: P.x, ly: P.y, tick: 0, tickT: 0, pc: 0 };
  G.slow = 1; P.chrono = 1; G.decoyTarget = null;
  synReset();
}
function legFx() { const g = curGun(); return g ? stats(g).fx : {}; }
function legEyePos() { return { x: P.x + Math.cos(G.time * 2.1) * 30, y: P.y - 34 + Math.sin(G.time * 4.2) * 5 }; }
function offhandGun() {
  const g = curGun(); if (!g || !stats(g).fx.akimbo) return null;
  for (let k = 1; k < 4; k++) { const o = G.loadout[(G.cur + k) % 4]; if (o && o !== g) return o; }
  return null;
}

// called by fireGun with the bullets of one shot
function legOnShot(g, S, made, dmg, elem) {
  const fx = S.fx;
  // Event Horizon: the last round of the magazine is a black hole
  if (fx.blackhole && g.ammo <= 1 && made.length) {
    const b = made[0];
    b.kind = 'hole'; b.r = 9; b.vx *= .45; b.vy *= .45; b.spd *= .45; b.life = Math.min(1.4, b.life * 2.2); b.pierce = 0; b.bounce = 0; b.homing = 0;
    b.dmg = dmg * S.pellets; b.splash = 0; b.noLeg = true;
    AU.boom(.4);
  }
  const base = made.filter(b => !b.noLeg);
  for (const b of base) {
    if (fx.wormhole) {
      const R = 150, ang = rnd() * Math.PI * 2, dev = Math.atan2(b.vy, b.vx) - P.aim, a = ang + Math.PI + dev * .8;
      b.x = input.wx + Math.cos(ang) * R; b.y = input.wy + Math.sin(ang) * R;
      b.vx = Math.cos(a) * b.spd; b.vy = Math.sin(a) * b.spd; b.life = (R * 2 + 60) / b.spd;
      addFx({ kind: 'ring', x: b.x, y: b.y, r: 3, R: 15, t: 0, life: .22, col: '#c991ff' });
    }
    if (fx.boomerang) {
      b.boomer = { t: 0, T: Math.max(.22, b.life * .9), dir: Math.atan2(b.vy, b.vx), back: false };
      b.life = b.boomer.T * 3 + .6; b.pierce = 999;
      if (b.kind === 'b' || b.kind === 'pellet' || b.kind === 'slug') b.kind = 'boomer';
    }
    if (fx.halo) { b.orbit = { a: Math.atan2(b.vy, b.vx), r: 30, w: (g.shots % 2 ? 1 : -1) * 4.2 }; b.life = 2.6; b.pierce = Math.max(b.pierce, 3); b.homing = 0; }
    if (fx.fractal) { b.frac = S.pellets > 1 ? 1 : 3; b.age = 0; b.fracAt = Math.max(.06, b.life * .2); }
  }
  // Mirror Grip: everything is mirrored through you
  if (fx.mirror) for (const b of base) {
    const m = { ...b, hit: [], x: 2 * P.x - b.x, y: 2 * P.y - b.y, vx: -b.vx, vy: -b.vy };
    if (b.boomer) m.boomer = { ...b.boomer, dir: b.boomer.dir + Math.PI };
    if (b.orbit) m.orbit = { ...b.orbit, a: b.orbit.a + Math.PI };
    G.bullets.push(m); made.push(m);
  }
  // Rewind Mag: remember every shot of this magazine
  if (fx.rewind) {
    g.echo = g.echo || [];
    for (const b of made) if (g.echo.length < 90) g.echo.push({ ...b, hit: null, life0: b.life, boomer: b.boomer ? { ...b.boomer } : null, orbit: b.orbit ? { ...b.orbit } : null });
  }
  // Third Eye: a copy of the shot at the nearest enemy
  if (fx.eye) {
    const E = legEyePos(), aimed = nearestEnemy(input.wx, input.wy, 70);
    let t = nearestEnemy(E.x, E.y, S.range, aimed ? [aimed] : null) || aimed;
    if (t) {
      const spd = Math.max(900, S.speed), a = Math.atan2(t.y - E.y, t.x - E.x);
      G.bullets.push({ x: E.x, y: E.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, dmg: dmg * S.pellets * .5, crit: S.crit, critDmg: S.critDmg, elem, elemResolved: elem, elemChance: S.elemChance, elemDmg: S.elemDmg, pierce: 0, hit: [], splash: 0, life: S.range / spd + .2, kind: 'eye', r: 4, fx: {}, brand: g.brand, tier: 0, gun: g, homing: 2, bounce: 0 });
      addFx({ kind: 'flash', x: E.x, y: E.y, a, t: 0, life: .06, col: '#c991ff' });
    }
  }
}

// per-frame movement for legendary bullets (runs before the normal integration)
function legBullet(b, dt) {
  if (dt <= 0) return;
  if (b.orbit) {
    const o = b.orbit; o.a += o.w * dt; o.r += 95 * dt;
    const nx = P.x + Math.cos(o.a) * o.r, ny = P.y + Math.sin(o.a) * o.r;
    b.vx = (nx - b.x) / dt; b.vy = (ny - b.y) / dt;
  } else if (b.boomer) {
    const m = b.boomer; m.t += dt;
    if (!m.back) {
      const k = Math.max(.05, 1 - m.t / m.T);
      b.vx = Math.cos(m.dir) * b.spd * k; b.vy = Math.sin(m.dir) * b.spd * k;
      if (m.t >= m.T) { m.back = true; b.hit = []; }
    } else {
      const dx = P.x - b.x, dy = P.y - b.y, d = Math.hypot(dx, dy) || 1, s = b.spd * Math.min(1.25, (m.t - m.T) / m.T * 1.8 + .12);
      b.vx = dx / d * s; b.vy = dy / d * s;
      if (d < 20) b.dead = true;
    }
  }
  if (b.frac > 0) {
    b.age += dt;
    if (b.age >= b.fracAt && G.bullets.length < 1100) {
      const a = Math.atan2(b.vy, b.vx), s = Math.hypot(b.vx, b.vy);
      for (const da of [-.26, .26]) G.bullets.push({ ...b, hit: b.hit.slice(), vx: Math.cos(a + da) * s, vy: Math.sin(a + da) * s, dmg: b.dmg * .62, frac: b.frac - 1, age: 0, fracAt: b.fracAt * .85, life: Math.max(b.life, .22), boomer: b.boomer ? { ...b.boomer, dir: b.boomer.dir + da } : null });
      addFx({ kind: 'spark', x: b.x, y: b.y, t: 0, life: .12, col: '#ff9c27', a });
      b.dead = true;
    }
  }
}

function legVortex(b) {
  G.leg.vortex.push({ x: b.x, y: b.y, t: 0, life: 2.2, R: 230, dmg: b.dmg, elem: b.elemResolved && b.elemResolved !== 'prism' ? b.elemResolved : null, b, tick: 0 });
  G.cam.shake = Math.min(14, G.cam.shake + 6);
}

// Puppeteer Grip: kills can come back as allies
function legOnKill(e, b) {
  if (!b || !b.fx || !b.fx.thrall || e.boss || e.wanted || G.leg.allies.length >= 8 || rnd() > .35) return;
  const S = b.gun ? stats(b.gun) : null;
  G.leg.allies.push({ x: e.x, y: e.y, r: e.r, id: e.id, D: e.D, t: 0, life: 8, hitT: .3, dmg: (S ? S.dmg * S.pellets : b.dmg) * 1.3 * P.dmgMult, spd: Math.max(170, e.speed * 1.5), face: 0 });
  addFx({ kind: 'ring', x: e.x, y: e.y, r: 4, R: e.r * 2.2, t: 0, life: .4, col: '#8ff0ff' });
}

// Smoke & Mirrors: dashing leaves a decoy
function legOnDash(g, S) {
  if (!S || !S.fx.decoy) return;
  const D = G.leg.decoys;
  if (D.length >= 2) { const o = D.shift(); legDecoyBoom(o); }
  let el = S.elem; if (el === 'prism' || el === 'explosive') el = null;
  D.push({ x: P.x, y: P.y, t: 0, life: 3, aim: P.aim, dmg: S.dmg * S.pellets * 6 * P.dmgMult, elem: el, g });
}
function legDecoyBoom(d) { explode(d.x, d.y, 120, d.dmg, d.elem || 'explosive', null, { noChain: true }); }
// enemies near any player's decoy go for it
function anyDecoys() { for (const p of G.players) if (p.leg && p.leg.decoys.length) return true; return false; }
function legDecoyFor(e) {
  let best = null, bd = 600 * 600;
  for (const p of G.players) if (p.leg) for (const d of p.leg.decoys) { const dd = dist2(d.x, d.y, e.x, e.y); if (dd < bd) { bd = dd; best = d; } }
  return best;
}

// Chrono Scope: focusing slows everything but you. Each player's meter drains on its own (legChrono, per player);
// if anyone's scope is on, the world slows (chronoSlow, once a frame)
function legChrono(dt) {
  const fx = legFx(), on = !!(fx.chrono && P.focus && P.chrono > 0);
  P.chrono = on ? Math.max(0, P.chrono - dt / 3) : Math.min(1, P.chrono + dt / 7);
  return on;
}
function chronoSlow(dt, on) {
  G.slow += ((on ? .3 : 1) - G.slow) * Math.min(1, dt * 10);
  if (G.slow > .995) G.slow = 1;
}

function legUpdate(dt) {
  const L = G.leg, g = curGun(), S = g ? stats(g) : null;
  // Scorched Earth trail
  if (S && S.fx.trail) {
    L.trailD += Math.hypot(P.x - L.lx, P.y - L.ly);
    if (L.trailD > 24) {
      L.trailD = 0;
      let el = S.elem; if (el === 'prism') el = ELEM_IDS[L.pc++ % 5]; if (!el || el === 'explosive') el = 'fire';
      L.trail.push({ x: P.x, y: P.y + 6, t: 0, life: 3, r: 24, elem: el, dps: S.dps * .35 * P.dmgMult });
      if (L.trail.length > 110) L.trail.shift();
    }
  }
  L.lx = P.x; L.ly = P.y;
  for (const p of L.trail) p.t += dt;
  if (L.trail.length && L.trail[0].t >= L.trail[0].life) L.trail = L.trail.filter(p => p.t < p.life);
  L.tickT -= dt;
  if (L.tickT <= 0) {
    L.tickT = .25; L.tick++;
    for (const p of L.trail) near(p.x, p.y, p.r + 24, e => {
      if (e._tt === L.tick || dist2(p.x, p.y, e.x, e.y) > (p.r + e.r) ** 2) return;
      e._tt = L.tick; hurtEnemy(e, p.dps * .25, p.elem, { dot: true });
      if (!e.dead && rnd() < .12) applyElem(e, p.elem, p.dps * .25, null);
    });
  }
  // black holes
  for (const v of L.vortex) {
    v.t += dt; v.tick -= dt;
    const tick = v.tick <= 0; if (tick) v.tick = .25;
    near(v.x, v.y, v.R, e => {
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1; if (d > v.R) return;
      const pull = 420 * (e.boss ? .12 : 1) * (1 - d / v.R * .5) * dt;
      e.x += dx / d * Math.min(pull, d * .8); e.y += dy / d * Math.min(pull, d * .8);
      if (tick && d < v.R * .5) hurtEnemy(e, v.dmg * .3, v.elem, { b: v.b, noText: true });
    });
    if (v.t >= v.life) { v.done = true; explode(v.x, v.y, 140, v.dmg * 2.5, v.elem || 'explosive', v.b, { noChain: true }); }
  }
  if (L.vortex.length) L.vortex = L.vortex.filter(v => !v.done);
  // ghost allies
  for (const a of L.allies) {
    a.t += dt; a.hitT -= dt;
    const t = nearestEnemy(a.x, a.y, 650);
    let tx = P.x, ty = P.y, stop = 70;
    if (t) { tx = t.x; ty = t.y; stop = a.r + t.r; }
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
    a.face = Math.atan2(dy, dx);
    if (d > stop) { const s = Math.min(a.spd * dt, d - stop); a.x += dx / d * s; a.y += dy / d * s; }
    else if (t && a.hitT <= 0) { a.hitT = .45; hurtEnemy(t, a.dmg, null, {}); t.kx += dx / d * 160; t.ky += dy / d * 160; addFx({ kind: 'slash', x: t.x, y: t.y, a: a.face, t: 0, life: .2 }); }
  }
  if (L.allies.length) L.allies = L.allies.filter(a => a.t < a.life);
  // decoys
  for (const d of L.decoys) { d.t += dt; if (d.t >= d.life) { d.done = true; legDecoyBoom(d); } }
  if (L.decoys.length) L.decoys = L.decoys.filter(d => !d.done);
  // Rewind Mag replays
  for (const r of L.echoes) {
    r.t += dt;
    while (r.i < r.list.length && r.t >= r.i * .028) {
      const s = r.list[r.i++];
      G.bullets.push({ ...s, hit: [], dead: false, ghost: true, dmg: s.dmg * .8, life: s.life0, boomer: s.boomer ? { ...s.boomer, t: 0, back: false } : null, orbit: s.orbit ? { ...s.orbit, r: 30 } : null, age: 0 });
      if (r.i % 3 === 1) addFx({ kind: 'ring', x: s.x, y: s.y, r: 2, R: 12, t: 0, life: .2, col: '#8ff0ff' });
    }
  }
  if (L.echoes.length) L.echoes = L.echoes.filter(r => r.i < r.list.length);
}
// once a frame, for the whole world (not per player)
function legWorld(dt) {
  // Plague Chip: afflicted enemies pass it on
  for (const e of G.enemies) {
    const pl = e.plague; if (!pl || e.dead || pl.n >= 2 || pl.gen >= 6) continue;
    pl.t -= dt; if (pl.t > 0) continue;
    pl.t = 1;
    let best = null, bd = 180 * 180;
    near(e.x, e.y, 180, o => { if (o === e || o.plague) return; const dd = dist2(o.x, o.y, e.x, e.y); if (dd < bd) { bd = dd; best = o; } });
    if (!best) continue;
    pl.n++;
    addFx({ kind: 'zap', x: e.x, y: e.y, x2: best.x, y2: best.y, t: 0, life: .25, col: '#9be32e' });
    applyElem(best, pl.elem, pl.base * .9, { ...pl.b, plagueGen: pl.gen + 1 }, true);
  }
}

// ---------- drawing ----------
function drawLegUnder() {
  const L = G.leg; if (!L) return;
  for (const p of L.trail) {
    const k = p.t / p.life, col = ELEMENTS[p.elem] ? ELEMENTS[p.elem].color : '#ff6a2b';
    ctx.globalAlpha = (1 - k) * .32; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.75 + .15 * Math.sin(G.time * 9 + p.x)), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const v of L.vortex) {
    const k = v.t / v.life, R = v.R * (k < .1 ? k * 10 : 1);
    ctx.save(); ctx.translate(v.x, v.y);
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, R);
    gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(.25, 'rgba(40,10,70,.6)'); gr.addColorStop(1, 'rgba(120,60,200,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c991ff'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { const a = G.time * 6 + i * 1.57; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(0, 0, R * (.25 + .18 * i), a, a + 1.6); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, 16 + 4 * Math.sin(G.time * 20), 0, 7); ctx.fill();
    ctx.strokeStyle = '#f0d8ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
}
function drawLegOver() {
  const L = G.leg; if (!L) return;
  for (const a of L.allies) {
    const s = enemySprite({ id: a.id, D: a.D, r: a.r }), fade = Math.min(1, (a.life - a.t) / .8);
    ctx.save(); ctx.translate(a.x, a.y);
    ctx.globalAlpha = .28 * fade; ctx.fillStyle = '#8ff0ff'; ctx.beginPath(); ctx.arc(0, 0, a.r + 8, 0, 7); ctx.fill();
    ctx.globalAlpha = (.55 + .15 * Math.sin(G.time * 12 + a.x)) * fade; ctx.rotate(a.face);
    ctx.drawImage(s.c, -s.size / 2, -s.size / 2, s.size, s.size);
    ctx.restore();
    ctx.globalAlpha = .8 * fade; ctx.strokeStyle = '#8ff0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.x, a.y, a.r + 5, -Math.PI / 2, -Math.PI / 2 + (1 - a.t / a.life) * Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const d of L.decoys) {
    const blink = d.t > d.life - 1 && Math.sin(G.time * 30) > 0;
    ctx.save(); ctx.translate(d.x, d.y); ctx.globalAlpha = blink ? .9 : .55;
    ctx.fillStyle = blink ? '#ff5a3a' : '#2f5a6b'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0b38c'; ctx.beginPath(); ctx.arc(0, -9, 8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = .9; ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + (1 - d.t / d.life) * Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const fx = legFx();
  if (fx.eye) {
    const E = legEyePos();
    ctx.save(); ctx.translate(E.x, E.y); ctx.shadowColor = '#c991ff'; ctx.shadowBlur = 10;
    ctx.fillStyle = '#f4ecff'; ctx.strokeStyle = '#2a1640'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    const t = nearestEnemy(E.x, E.y, 400), la = t ? Math.atan2(t.y - E.y, t.x - E.x) : P.aim;
    ctx.fillStyle = '#7a3dc8'; ctx.beginPath(); ctx.arc(Math.cos(la) * 3, Math.sin(la) * 2, 3.2, 0, 7); ctx.fill();
    ctx.restore();
  }
  if (fx.chrono && (P.chrono < 1 || G.slow < 1)) {
    ctx.save(); ctx.strokeStyle = '#7fb8ff'; ctx.lineWidth = 3; ctx.globalAlpha = .85;
    ctx.beginPath(); ctx.arc(P.x, P.y, 26, -Math.PI / 2, -Math.PI / 2 + P.chrono * Math.PI * 2); ctx.stroke(); ctx.restore();
  }
}
function drawLegScreen() {
  if (G.slow < .97) {
    const k = (1 - G.slow) / .7;
    ctx.fillStyle = `rgba(70,110,200,${(.16 * k).toFixed(3)})`; fr(0, 0, VW, VH);
    const gr = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.max(VW, VH) * .75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(20,30,70,${(.45 * k).toFixed(3)})`); ctx.fillStyle = gr; fr(0, 0, VW, VH);
  }
}

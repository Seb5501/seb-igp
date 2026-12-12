// ============================================================
// THE STAGE WORLD: buildings you walk into (lockers and boxes inside),
// breakable supply crates, fog of war, line of sight and simple
// navigation, and optional missions you only learn about by finding them.
// ============================================================
const WT = 18, DOOR = 104;   // wall thickness, door width
const FOG_CELL = 110;
const BLD_STYLES = [
  { name: 'warehouse', floor: '#4a4236', tile: '#3d362c', wall: '#2b2a2e', top: '#55525a', roof: '#5b6068', roofHi: '#737980' },
  { name: 'diner',     floor: '#5a4a3c', tile: '#c8c2b6', wall: '#3a2a26', top: '#6a4a40', roof: '#7a3b2c', roofHi: '#93503d' },
  { name: 'garage',    floor: '#3d3f42', tile: '#33363a', wall: '#24262a', top: '#4a4e55', roof: '#3f4a3a', roofHi: '#566650' },
  { name: 'office',    floor: '#40464d', tile: '#4b525a', wall: '#262b31', top: '#4e5a66', roof: '#4a4560', roofHi: '#625c7d' },
];

// ---------------- geometry ----------------
function segRect(x1, y1, x2, y2, rx, ry, rw, rh) { // Liang-Barsky: does the segment touch the rectangle?
  let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
  const p = [-dx, dx, -dy, dy], q = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
function segCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1;
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / l2, 0, 1);
  return dist2(x1 + dx * t, y1 + dy * t, cx, cy) < r * r;
}
function wallBetween(x1, y1, x2, y2) {
  for (const b of G.blds) {
    if (!segRect(x1, y1, x2, y2, b.x, b.y, b.w, b.h)) continue;
    for (const w of b.walls) if (segRect(x1, y1, x2, y2, w.x, w.y, w.w, w.h)) return b;
  }
  return null;
}
function losClear(x1, y1, x2, y2) {
  if (G.blds.length && wallBetween(x1, y1, x2, y2)) return false;
  for (const o of G.obstacles) if (!o.dead && !o.low && segCircle(x1, y1, x2, y2, o.x, o.y, o.r * .8)) return false;
  return true;
}
function bldAt(x, y) { for (const b of G.blds) if (x > b.x + WT * .5 && x < b.x + b.w - WT * .5 && y > b.y + WT * .5 && y < b.y + b.h - WT * .5) return b; return null; }
function hitWall(x, y) {
  if (!G.blds.length) return G.walls.length ? inWall(x, y) : null;
  for (const b of G.blds) {
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    for (const w of b.walls) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return w;
  }
  return null;
}
function pushOutWalls(e) {
  if (!G.blds.length) { for (const w of G.walls) pushOutRect(e, w); return; }
  for (const b of G.blds) {
    if (e.x < b.x - e.r || e.x > b.x + b.w + e.r || e.y < b.y - e.r || e.y > b.y + b.h + e.r) continue;
    for (const w of b.walls) pushOutRect(e, w);
  }
}
function inBldBox(x, y, m) { for (const b of G.blds || []) if (x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.h + m) return b; return null; }

// ---------------- navigation: doors and corners ----------------
function doorPts(b, d) {
  const c = d.c, k = 36;
  if (d.side === 'n') return [{ x: c, y: b.y - k }, { x: c, y: b.y + WT + k }];
  if (d.side === 's') return [{ x: c, y: b.y + b.h + k }, { x: c, y: b.y + b.h - WT - k }];
  if (d.side === 'w') return [{ x: b.x - k, y: c }, { x: b.x + WT + k, y: c }];
  return [{ x: b.x + b.w + k, y: c }, { x: b.x + b.w - WT - k, y: c }];
}
function bestDoor(b, x, y, tx, ty) {
  let best = null, bd = 1e18;
  for (const d of b.doors) { const [o, i] = doorPts(b, d); const c = Math.hypot(o.x - x, o.y - y) + Math.hypot(o.x - tx, o.y - ty); if (c < bd) { bd = c; best = [o, i]; } }
  return best;
}
// where an enemy should walk to get at (tx, ty), or null if it can just go straight
function wallHit(x1, y1, x2, y2) {
  for (const b of G.blds) {
    if (!segRect(x1, y1, x2, y2, b.x, b.y, b.w, b.h)) continue;
    for (const w of b.walls) if (segRect(x1, y1, x2, y2, w.x, w.y, w.w, w.h)) return { b, w };
  }
  return null;
}
// shortest walk around one rectangle (a building from outside, or a table/shelf inside): you, its 4 corners, the goal
function aroundRect(e, rx, ry, rw, rh, gx, gy, m) {
  const sx = rx + 3, sy = ry + 3, sw = rw - 6, sh = rh - 6;
  const N = [{ x: e.x, y: e.y }, { x: rx - m, y: ry - m }, { x: rx + rw + m, y: ry - m }, { x: rx - m, y: ry + rh + m }, { x: rx + rw + m, y: ry + rh + m }, { x: gx, y: gy }];
  const clear = (a, c) => !segRect(a.x, a.y, c.x, c.y, sx, sy, sw, sh);
  const D = [0, 1e18, 1e18, 1e18, 1e18, 1e18], prev = [-1, -1, -1, -1, -1, -1], done = [];
  for (let k = 0; k < 6; k++) {
    let u = -1; for (let v = 0; v < 6; v++) if (!done[v] && (u < 0 || D[v] < D[u])) u = v;
    if (D[u] >= 1e18) break; done[u] = true;
    for (let v = 0; v < 6; v++) if (!done[v] && clear(N[u], N[v])) { const c = D[u] + Math.hypot(N[u].x - N[v].x, N[u].y - N[v].y); if (c < D[v]) { D[v] = c; prev[v] = u; } }
  }
  let v = 5; if (prev[v] < 0) return null;
  while (prev[v] > 0) v = prev[v];
  if (v !== 5 && Math.hypot(N[v].x - e.x, N[v].y - e.y) < 10) { let w = 5; while (prev[w] > 0 && prev[w] !== v) w = prev[w]; return N[w]; }
  return N[v];
}
// where an enemy should walk to get at (tx, ty), or null if it can just go straight
function navTarget(e, tx, ty) {
  const be = bldAt(e.x, e.y), bt = bldAt(tx, ty);
  let gx = tx, gy = ty;
  if (be && be !== bt) { const [o, i] = bestDoor(be, e.x, e.y, tx, ty); return wallBetween(e.x, e.y, o.x, o.y) ? i : o; } // inside: walk to the door, then out
  if (bt && bt !== be) { const [o, i] = bestDoor(bt, e.x, e.y, tx, ty); if (!wallBetween(e.x, e.y, i.x, i.y)) return i; gx = o.x; gy = o.y; } // outside: head for the door
  const hit = wallHit(e.x, e.y, gx, gy);
  const goal = gx === tx && gy === ty ? null : { x: gx, y: gy };
  if (!hit) return goal;
  if (hit.b === be) { // same room: step around the table or shelf in the way
    if (hit.w.kind === 'wall') return goal;
    const w = hit.w; return aroundRect(e, w.x, w.y, w.w, w.h, gx, gy, e.r + 10) || goal;
  }
  const b = hit.b; const wp = aroundRect(e, b.x, b.y, b.w, b.h, gx, gy, e.r + 28); // a building is in the way: walk around it
  return wp && (wp.x !== gx || wp.y !== gy) ? wp : goal;
}

// ---------------- buildings ----------------
function genBuildings() {
  G.blds = []; G.walls = []; G.lootables = [];
  const want = 6 + (rnd() < .5 ? 1 : 0);
  for (let tries = 0; tries < 400 && G.blds.length < want; tries++) {
    const w = Math.round(380 + rnd() * 180), h = Math.round(300 + rnd() * 130);
    const x = 140 + rnd() * (WORLD - 280 - w), y = 140 + rnd() * (WORLD - 280 - h);
    if (Math.abs(x + w / 2 - WORLD / 2) < w / 2 + 420 && Math.abs(y + h / 2 - WORLD / 2) < h / 2 + 420) continue; // keep the start clear
    if (G.blds.some(b => x < b.x + b.w + 200 && x + w + 200 > b.x && y < b.y + b.h + 200 && y + h + 200 > b.y)) continue;
    G.blds.push(makeBuilding(x, y, w, h));
  }
  for (const b of G.blds) G.walls.push(...b.walls);
}
function makeBuilding(x, y, w, h) {
  const b = { x, y, w, h, style: pick(BLD_STYLES), doors: [], walls: [], roofA: 1, id: G.blds.length, seed: rnd() };
  const sides = ['n', 's', 'e', 'w'].sort(() => rnd() - .5).slice(0, rnd() < .55 ? 2 : 1);
  for (const side of sides) {
    const len = side === 'n' || side === 's' ? w : h;
    const at = WT + 50 + rnd() * (len - 2 * WT - 100 - DOOR);
    b.doors.push({ side, at, c: (side === 'n' || side === 's' ? x : y) + at + DOOR / 2 });
  }
  const side = (s, rect) => {
    const d = b.doors.find(o => o.side === s);
    if (!d) { b.walls.push(rect); return; }
    if (s === 'n' || s === 's') { b.walls.push({ x: rect.x, y: rect.y, w: d.at, h: rect.h }, { x: rect.x + d.at + DOOR, y: rect.y, w: rect.w - d.at - DOOR, h: rect.h }); }
    else { b.walls.push({ x: rect.x, y: rect.y, w: rect.w, h: d.at }, { x: rect.x, y: rect.y + d.at + DOOR, w: rect.w, h: rect.h - d.at - DOOR }); }
  };
  side('n', { x, y, w, h: WT }); side('s', { x, y: y + h - WT, w, h: WT });
  side('w', { x, y, w: WT, h }); side('e', { x: x + w - WT, y, w: WT, h });
  for (const wl of b.walls) wl.kind = 'wall';
  // furniture (cover) along a wall without a door, plus a table
  const free = ['n', 's', 'e', 'w'].filter(s => !b.doors.some(d => d.side === s));
  const ix0 = x + WT, iy0 = y + WT, iw = w - 2 * WT, ih = h - 2 * WT;
  if (free.length) {
    const s = pick(free), L = (s === 'n' || s === 's' ? iw : ih) * (.35 + rnd() * .2), off = 40 + rnd() * ((s === 'n' || s === 's' ? iw : ih) - L - 80);
    const f = s === 'n' ? { x: ix0 + off, y: iy0 + 4, w: L, h: 34 } : s === 's' ? { x: ix0 + off, y: iy0 + ih - 38, w: L, h: 34 } : s === 'w' ? { x: ix0 + 4, y: iy0 + off, w: 34, h: L } : { x: ix0 + iw - 38, y: iy0 + off, w: 34, h: L };
    f.kind = 'shelf'; b.walls.push(f);
  }
  const tw = 96, th = 52, tx = ix0 + iw * (.3 + rnd() * .4) - tw / 2, ty = iy0 + ih * (.35 + rnd() * .3) - th / 2;
  b.walls.push({ x: tx, y: ty, w: tw, h: th, kind: 'table' });
  // lockers against the walls, boxes on the floor
  const nL = ri(1, 2), nB = ri(1, 2);
  for (let i = 0; i < nL + nB; i++) {
    const locker = i < nL;
    for (let k = 0; k < 30; k++) {
      let px, py, rot = 0;
      if (locker) { const s = pick(['n', 's', 'e', 'w']); if (s === 'n') { px = ix0 + 30 + rnd() * (iw - 60); py = iy0 + 16; } else if (s === 's') { px = ix0 + 30 + rnd() * (iw - 60); py = iy0 + ih - 16; rot = Math.PI; } else if (s === 'w') { px = ix0 + 16; py = iy0 + 30 + rnd() * (ih - 60); rot = -Math.PI / 2; } else { px = ix0 + iw - 16; py = iy0 + 30 + rnd() * (ih - 60); rot = Math.PI / 2; } }
      else { px = ix0 + 50 + rnd() * (iw - 100); py = iy0 + 50 + rnd() * (ih - 100); }
      const blocked = b.walls.some(wl => wl.kind !== 'wall' && px > wl.x - 30 && px < wl.x + wl.w + 30 && py > wl.y - 30 && py < wl.y + wl.h + 30)
        || b.doors.some(d => { const [o, ins] = doorPts(b, d); return dist2(px, py, ins.x, ins.y) < 70 * 70; })
        || G.lootables.some(l => dist2(px, py, l.x, l.y) < 60 * 60);
      if (blocked) continue;
      G.lootables.push({ x: px, y: py, kind: locker ? 'locker' : 'box', open: false, rot, b });
      break;
    }
  }
  return b;
}
// a free spot on a building's floor (for a gun crate)
function bldFloorSpot(b) {
  for (let k = 0; k < 40; k++) {
    const px = b.x + WT + 60 + rnd() * (b.w - 2 * WT - 120), py = b.y + WT + 60 + rnd() * (b.h - 2 * WT - 120);
    if (b.walls.some(wl => wl.kind !== 'wall' && px > wl.x - 45 && px < wl.x + wl.w + 45 && py > wl.y - 45 && py < wl.y + wl.h + 45)) continue;
    if (G.lootables.some(l => dist2(px, py, l.x, l.y) < 70 * 70)) continue;
    if ((G.missions || []).some(m => m.drives && m.drives.some(d => dist2(px, py, d.x, d.y) < 80 * 80))) continue;
    return { x: px, y: py };
  }
  return null;
}

// ---------------- lockers, boxes and breakable crates ----------------
function openLootable(l) {
  l.open = true; AU.open();
  addFx({ kind: 'ring', x: l.x, y: l.y, r: 6, R: 34, t: 0, life: .3, col: '#e8d27a' });
  smallLoot(l.x, l.y, l.kind === 'locker');
  G.stats.lockers = (G.stats.lockers || 0) + 1;
}
// what you're short of: 0 = full, 1 = empty (health, and the emptiest ammo type you carry)
function needs() {
  const hp = G.hearts ? 1 - P.hearts / P.maxHearts : 1 - P.hp / P.maxHp;
  let ammo = 0, worst = null;
  if (G.limitedAmmo) for (const t of ammoTypes()) { const n = 1 - G.ammo[t] / Math.max(1, G.ammoMax[t]); if (worst == null || n > ammo) { ammo = n; worst = t; } }
  return { hp: clamp(hp, 0, 1), ammo: clamp(ammo, 0, 1), ammoType: worst, full: 1 - Math.max(clamp(hp, 0, 1), clamp(ammo, 0, 1)) };
}
// a small handout that leans toward what you need: health when you're hurt, ammo when you're low,
// gold and gems when you're doing fine. Priorities, not rules: anything can still come out.
// Co-op: what kind comes out follows the opener's needs; gold and gems are everyone's anyway, and a part, ammo or a
// heart comes out once for each player (their own, rolled for them).
function smallLoot(x, y, locker) {
  const N = needs(), cs = costScale(), types = ammoTypes();
  const w = {
    gem: (locker ? .06 : .04) * (.5 + 1.5 * N.full),
    part: locker ? .08 * (.6 + .8 * N.full) : 0,
    ammo: types.length ? .24 * (.3 + 3 * N.ammo) : 0,
    heal: .12 * (.15 + 4 * N.hp),
    gold: .5 * (.6 + .8 * N.full),
  };
  const keys = Object.keys(w), k = keys[windex(keys.map(q => w[q]))];
  if (k === 'gem') { dropGems(x, y, 1); return; }
  if (k === 'part') { forLooters(() => dropLoot(makePart({ luck: luckNow(), pool: 'crate' }), x, y, .6)); return; }
  if (k === 'ammo') {
    forLooters(() => {
      const N2 = coop() ? needs() : N, ty = coop() ? ammoTypes() : types; if (!ty.length) return;
      const t = N2.ammoType && rnd() < .75 ? N2.ammoType : pick(ty), g = G.loadout.find(q => q && q.type === t), m = g ? stats(g).mag : 10;
      G.pickups.push({ kind: 'ammo', at: t, v: Math.max(1, Math.round(m * (.35 + rnd() * .35))), x, y, vx: (rnd() - .5) * 120, vy: (rnd() - .5) * 120, t: 0 });
    });
    return;
  }
  if (k === 'heal') { forLooters(() => G.pickups.push({ kind: 'heal', v: 12, x, y, vx: (rnd() - .5) * 120, vy: (rnd() - .5) * 120, t: 0 })); return; }
  const tot = Math.max(3, Math.round((6 + rnd() * 10) * cs * (locker ? 1.4 : 1))), n = 3;
  for (let i = 0; i < n; i++) G.pickups.push({ kind: 'gold', v: Math.max(1, Math.round(tot / n)), x, y, vx: (rnd() - .5) * 160, vy: (rnd() - .5) * 160, t: 0 });
}
function genBreakables() {
  for (const [kind, n] of [['bammo', 4], ['bhealth', 2]]) for (let i = 0; i < n; i++) {
    const s = freeSpot(18, 420);
    G.obstacles.push({ x: s.x, y: s.y, r: 17, kind, breakable: true, low: true, rot: (rnd() - .5) * .5, seed: rnd() });
  }
}
function breakCrate(o) {
  if (o.dead) return; o.dead = true; G.obsDirty = true; AU.open();
  addFx({ kind: 'burst', x: o.x, y: o.y, t: 0, life: .35, col: o.kind === 'bammo' ? '#e8d27a' : '#ff6a7a', n: 10, r: 14 });
  if (o.kind === 'bhealth') { forLooters(() => { for (let i = 0; i < 2; i++) G.pickups.push({ kind: 'heal', v: 12, x: o.x, y: o.y, vx: (rnd() - .5) * 140, vy: (rnd() - .5) * 140, t: 0 }); }); return; }
  forLooters(() => { // co-op: each player's own ammo, for their own guns
    const types = ammoTypes(), cur = curGun();
    const order = cur ? [cur.type, ...types.filter(t => t !== cur.type)] : types;
    order.slice(0, 2).forEach((t, i) => {
      const g = G.loadout.find(q => q && q.type === t), m = g ? stats(g).mag : 10;
      G.pickups.push({ kind: 'ammo', at: t, v: Math.max(1, Math.round(m * (i ? .6 : 1.2))), x: o.x, y: o.y, vx: (rnd() - .5) * 140, vy: (rnd() - .5) * 140, t: 0 });
    });
  });
}

// ---------------- fog of war ----------------
function fogInit() { G.fogN = Math.ceil(WORLD / FOG_CELL); G.fog = new Uint8Array(G.fogN * G.fogN); G.fogT = 0; }
function fogReveal() {
  if (!G.fog) return;
  const n = G.fogN, R = clamp(Math.hypot(VW, VH) / 2 / ZOOM * .85, 420, 900), R2 = R * R;
  const i0 = Math.max(0, Math.floor((P.x - R) / FOG_CELL)), i1 = Math.min(n - 1, Math.floor((P.x + R) / FOG_CELL));
  const j0 = Math.max(0, Math.floor((P.y - R) / FOG_CELL)), j1 = Math.min(n - 1, Math.floor((P.y + R) / FOG_CELL));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (dist2((i + .5) * FOG_CELL, (j + .5) * FOG_CELL, P.x, P.y) < R2) G.fog[j * n + i] = 1;
}
function seen(x, y) {
  if (!G.fog) return true;
  const n = G.fogN, i = clamp(Math.floor(x / FOG_CELL), 0, n - 1), j = clamp(Math.floor(y / FOG_CELL), 0, n - 1);
  return G.fog[j * n + i] === 1;
}
function onScreen(x, y, m = 0) { return Math.abs(x - G.cam.x) < VW / 2 / ZOOM + m && Math.abs(y - G.cam.y) < VH / 2 / ZOOM + m; }

// ---------------- optional missions ----------------
const MISSION_INFO = {
  bounty: { name: 'Bounty beacon', col: '#ffcf3a' },
  hold:   { name: 'Uplink',        col: '#5ff2ff' },
  nest:   { name: 'Scav den',      col: '#ff7a5a' },
  supply: { name: 'Supply drop',   col: '#e8d27a' }, // v18
  data:   { name: 'Data drives',   col: '#7dff9a' }, // v18
  vault:  { name: 'Vault',         col: '#c9d1dc' }, // v18
};
const MISSION_FOUND = {
  bounty: () => `Found a bounty beacon. Press its button to call ${G.wanted ? G.wanted.name : 'the target'} in.`,
  hold: () => 'Found an uplink. Stand in its ring to charge it, and hold off whatever comes.',
  nest: () => 'Found a scav den. It keeps spitting out scavs until you wreck it.',
  supply: () => 'Found a supply flare. Call the drop in, then keep the crate in one piece while it unlocks.',
  data: () => `Found a data terminal. It pinged ${DATA_N} drives in the buildings around.`,
  vault: () => 'Found a vault. Cracking it sets off the alarm.',
};
function missionFound(m) {
  m.found = true; AU.loot(2);
  UI.toast(MISSION_FOUND[m.type]() + ' Optional, with better rewards.', 'tip', 7000);
}
function genMissions() {
  G.missions = []; G.supplyOn = null; G.alarm = null; G.vaultUI = null;
  const types = ['bounty', 'hold', 'nest', 'supply', 'data', 'vault'].sort(() => rnd() - .5).slice(0, rnd() < .65 ? 3 : 2);
  for (const type of types) {
    let s = null;
    for (let k = 0; k < 40; k++) { const c = freeSpot(70, 800); if (!G.missions.some(m => dist2(c.x, c.y, m.x, m.y) < 1000 * 1000)) { s = c; break; } }
    if (!s) s = freeSpot(70, 700);
    const m = { type, x: s.x, y: s.y, found: false, state: 'idle', charge: 0, waveT: 0, t: 0 };
    G.missions.push(m);
    if (type === 'bounty') G.obstacles.push({ x: s.x, y: s.y, r: 20, kind: 'beacon', low: true, rot: 0, seed: 0, m });
    if (type === 'hold') G.obstacles.push({ x: s.x, y: s.y, r: 18, kind: 'pylon', low: true, rot: 0, seed: 0, m });
    if (type === 'nest') {
      const e = spawnEnemy('bruiser', s.x, s.y);
      const lv = enemyLevelF();
      Object.assign(e, { nest: m, ai: 'nest', id: 'nest', r: 50, hx: s.x, hy: s.y, speed: 0, elite: false, immune: null, affix: null, gun: null, ag: null, hpType: 'armor', shield: 0, maxShield: 0, spawnT: 2, kids: [] });
      e.hp = e.maxHp = 285 * Math.pow(LEVEL_GROWTH, lv - 1) * 5 * (1 + .15 * (G.stage - 1));
      e.gold = 2 * GOLD_K * diffNow() * 20;
      m.e = e;
    }
    missionSetup(m);
  }
}
function missionTick(dt) {
  if (!G.missions || G.hub) return;
  for (const m of G.missions) {
    m.t += dt;
    if (!m.found && (anyNear(m.x, m.y, 560) || onScreen(m.x, m.y, -40))) missionFound(m);
    missionTickV18(m, dt);
    if (m.type === 'bounty' && m.state !== 'done' && G.wanted && G.wanted.done) { m.state = 'done'; }
    if (m.type === 'hold' && m.state !== 'done') holdTick(m, dt);
  }
  // the portal hides until you find it
  const p = G.portal;
  if (p && !p.found && (anyNear(p.x, p.y, 520) || onScreen(p.x, p.y, -60))) {
    p.found = true; AU.portal();
    UI.toast('You found the portal. It stays on your minimap now.', 'tip', 5000);
  }
}
const HOLD_R = 247, HOLD_TIME = 38, HOLD_DRAIN = 180; // v19: ring 30% bigger, drains half as fast (full drain 180 s)
function holdTick(m, dt) {
  const inside = anyNear(m.x, m.y, HOLD_R); // co-op: anyone in the ring charges it
  if (m.state === 'idle') { if (inside) { m.state = 'active'; m.waveT = 1.5; UI.toast('Uplink charging. Stay in the ring.', 'tip', 4000); AU.boss(); } return; }
  m.inside = inside;
  m.charge = clamp(m.charge + (inside ? dt / HOLD_TIME : -dt / HOLD_DRAIN), 0, 1);
  m.waveT -= dt;
  if (m.waveT <= 0) { // waves come at the uplink from every side
    m.waveT = 5.5 + rnd() * 2;
    const pool = ['scav', 'scav', 'rat', 'gunner', ...(G.stage > 1 || G.stageTime > 50 ? ['bruiser', 'boomer'] : [])];
    const n = Math.round((2 + Math.min(3, Math.floor(G.stage / 2)) + (rnd() < .4 ? 1 : 0)) * crowd()); // co-op: bigger waves
    for (let i = 0; i < n && capRoom() > 0; i++) {
      const a = rnd() * Math.PI * 2, R = 650 + rnd() * 150;
      const x = clamp(m.x + Math.cos(a) * R, 40, WORLD - 40), y = clamp(m.y + Math.sin(a) * R, 40, WORLD - 40);
      if (hitWall(x, y) || bldAt(x, y)) continue;
      const e = spawnEnemy(pick(pool), x, y, rnd() < .08); e.rush = true;
    }
  }
  if (m.charge >= 1) { m.state = 'done'; missionReward(m, m.x, m.y); }
}
function nestUpdate(e, dt) {
  e.x = e.hx; e.y = e.hy; e.kx = 0; e.ky = 0;
  const m = e.nest; if (!m.found) return;
  e.kids = e.kids.filter(k => !k.dead);
  if (dist2(e.x, e.y, P.x, P.y) > 1150 * 1150 || e.kids.length >= 6) return;
  e.spawnT -= dt;
  if (e.spawnT > 0) return;
  e.spawnT = 4 + rnd() * 1.5;
  const n = Math.min(rnd() < .4 ? 2 : 1, capRoom()); if (n <= 0) return;
  e.spawned = (e.spawned || 0) + n;
  for (let i = 0; i < n; i++) {
    const id = rnd() < .2 && G.stageTime > 25 ? 'gunner' : rnd() < .3 ? 'rat' : 'scav';
    const k = spawnEnemy(id, e.x + (rnd() - .5) * 50, e.y + e.r + 18 + rnd() * 10, false); k.gold *= .5; e.kids.push(k);
  }
  addFx({ kind: 'ring', x: e.x, y: e.y + e.r, r: 6, R: 40, t: 0, life: .3, col: '#ff7a5a' });
}
function nestDied(e) {
  const m = e.nest; m.state = 'done';
  explode(e.x, e.y, 120, 0, 'explosive', null, { noChain: true });
  G.cam.shake = Math.max(G.cam.shake, 10);
  missionReward(m, e.x, e.y);
}
// gems and gold are everyone's; the items come out once for each player (co-op), rolled for them
function missionReward(m, x, y) {
  dropGems(x, y, m.type === 'vault' ? 3 : 2);
  forLooters(() => missionItems(m, x, y));
  const tot = Math.round(60 * costScale());
  for (let i = 0; i < 8; i++) G.pickups.push({ kind: 'gold', v: Math.round(tot / 8), x, y, vx: (rnd() - .5) * 360, vy: (rnd() - .5) * 360, t: 0 });
  G.stats.missions = (G.stats.missions || 0) + 1;
  addText(x, y - 60, 'MISSION COMPLETE', MISSION_INFO[m.type].col, 1.5);
  UI.toast(`Mission complete: ${MISSION_INFO[m.type].name}. Rewards dropped.`, 'tip', 5000);
  AU.lvl();
}
function missionItems(m, x, y) {
  if (m.type === 'supply') dropLoot(makeGun({ level: itemLevel(), luck: luckNow() + .1, floor: 2, pool: 'elite' }), x, y, 1.3);
  if (m.type === 'data') dropLoot(makePart({ luck: luckNow() + .1, floor: 2, pool: 'market' }), x, y, 1.3);
  if (m.type === 'vault') { dropLoot(makeGun({ level: itemLevel(), luck: luckNow() + .15, pool: 'black' }), x, y, 1.4); dropLoot(makePart({ luck: luckNow() + .1, floor: 2, pool: 'market' }), x, y, 1.3); }
  if (m.type === 'hold') dropLoot(makeGun({ level: itemLevel(), luck: luckNow() + .1, floor: 2, pool: 'elite' }), x, y, 1.3);
  if (m.type === 'nest') { dropLoot(makePart({ luck: luckNow() + .1, floor: 2, pool: 'market' }), x, y, 1.3); dropLoot(makeGun({ level: itemLevel(), luck: luckNow(), floor: 1, pool: 'crate' }), x, y, 1.3); }
}
function pressBeacon(m) {
  const W = G.wanted; if (!W || m.state !== 'idle') return;
  m.state = 'called'; W.called = true; W.spawnT = G.stageTime + 2.5;
  AU.boss(); addFx({ kind: 'ring', x: m.x, y: m.y, r: 10, R: 160, t: 0, life: .6, col: '#ffcf3a' });
  UI.toast(`You called ${W.name}. They're on the way. Bounty: ${W.bounty}g, gems and a rare-or-better gun.`, 'tip', 6000);
}
function missionLines() {
  if (!G.missions || G.hub) return [];
  return G.missions.filter(m => m.found).map(m => {
    const I = MISSION_INFO[m.type], W = G.wanted;
    let t = '', done = m.state === 'done';
    if (m.type === 'bounty') t = done ? 'Bounty collected' : m.state === 'idle' ? `Bounty beacon · press it to call ${W ? W.name : 'the target'}` : W && W.e ? `Kill ${W.name} · ${W.bounty}g bounty` : `${W ? W.name : 'Target'} is on the way`;
    if (m.type === 'hold') t = done ? 'Uplink charged' : m.state === 'idle' ? 'Uplink · stand in the ring to charge it' : `Hold the uplink · ${Math.floor(m.charge * 100)}%${m.inside ? '' : ' · get back in the ring'}`;
    if (m.type === 'nest') t = done ? 'Scav den destroyed' : `Destroy the scav den · ${Math.ceil(m.e ? m.e.hp / m.e.maxHp * 100 : 0)}% left`;
    if (m.type === 'supply') t = done ? 'Supply drop opened' : m.state === 'lost' ? 'Supply drop lost' : m.state === 'idle' ? 'Supply drop · call it in at the flare' : m.state === 'falling' ? 'Supply drop incoming' : `Defend the supply drop · ${Math.floor(m.mt / SUPPLY_UNLOCK * 100)}% · crate ${Math.max(0, Math.round(m.hp / SUPPLY_HP * 100))}%`;
    if (m.type === 'data') t = done ? 'Data uploaded' : m.state === 'upload' ? `Uploading · ${Math.floor(m.mt / DATA_UPLOAD * 100)}%` : `Data drives ${m.got}/${DATA_N}` + (m.got < DATA_N ? '' : ' · take them to the terminal');
    if (m.type === 'vault') t = done ? 'Vault cracked' : m.state === 'lost' ? 'Vault locked down' : m.state === 'idle' ? 'Vault · crack it before the lockdown' : `Crack the vault · ${m.step}/${VAULT_LOCKS} · ${mmss(Math.max(0, m.time))}`;
    if (m.state === 'lost') done = true;
    return { t, done, col: I.col };
  });
}

// ---------------- drawing ----------------
function drawBldFloors(vis) {
  for (const b of G.blds) {
    if (!vis(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h))) continue;
    const S = b.style;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; fr(b.x + 10, b.y + 12, b.w, b.h);
    ctx.fillStyle = S.floor; fr(b.x, b.y, b.w, b.h);
    ctx.save(); ctx.beginPath(); ctx.rect(b.x + WT, b.y + WT, b.w - 2 * WT, b.h - 2 * WT); ctx.clip();
    ctx.fillStyle = S.tile; const T = S.name === 'diner' ? 36 : 48;
    for (let yy = b.y; yy < b.y + b.h; yy += T) for (let xx = b.x; xx < b.x + b.w; xx += T) if (S.name === 'diner' ? ((xx - b.x) / T + (yy - b.y) / T) % 2 < 1 : (((xx * 7 + yy * 13) | 0) % 5 === 0)) fr(xx + 1, yy + 1, T - 2, T - 2);
    ctx.restore();
    for (const d of b.doors) { // door mats
      const [o] = doorPts(b, d); ctx.fillStyle = 'rgba(0,0,0,.3)';
      if (d.side === 'n' || d.side === 's') fr(d.c - DOOR / 2 + 8, (d.side === 'n' ? b.y - 22 : b.y + b.h + 4), DOOR - 16, 18); else fr((d.side === 'w' ? b.x - 22 : b.x + b.w + 4), d.c - DOOR / 2 + 8, 18, DOOR - 16);
    }
  }
  for (const l of G.lootables) if (vis(l.x, l.y, 40)) drawLootable(l);
  drawDrives(vis);
}
function drawBldWalls(vis) {
  for (const b of G.blds) {
    if (!vis(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h))) continue;
    const S = b.style;
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#0c0c0e';
    for (const w of b.walls) {
      if (w.kind === 'wall') { ctx.fillStyle = S.wall; fr(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x, w.y, w.w, w.h); ctx.fillStyle = S.top; fr(w.x + 3, w.y + 3, w.w - 6, Math.min(5, w.h - 6)); }
      else if (w.kind === 'shelf') {
        ctx.fillStyle = '#4a3a26'; fr(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x, w.y, w.w, w.h);
        const n = Math.floor(Math.max(w.w, w.h) / 22);
        for (let i = 0; i < n; i++) { ctx.fillStyle = ['#8a6a3e', '#5c6b4a', '#7a2f25', '#2f4a6b'][(i + b.id) % 4]; const along = 6 + i * 22; if (w.w > w.h) fr(w.x + along, w.y + 6, 14, w.h - 12); else fr(w.x + 6, w.y + along, w.w - 12, 14); }
      } else if (w.kind === 'table') {
        ctx.fillStyle = 'rgba(0,0,0,.3)'; fr(w.x + 5, w.y + 6, w.w, w.h);
        ctx.fillStyle = '#6b4a2c'; fr(w.x, w.y, w.w, w.h); ctx.strokeRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#d9d6cc'; fr(w.x + 12, w.y + 10, 16, 12); ctx.fillStyle = '#2f4a6b'; fr(w.x + w.w - 34, w.y + w.h - 22, 20, 12);
      }
    }
  }
}
function drawBldRoofs(vis) {
  const inB = bldAt(P.x, P.y);
  for (const b of G.blds) {
    b.roofA += ((b === inB ? 0 : 1) - b.roofA) * Math.min(1, G.dtR * 9 || .15);
    if (b.roofA < .02 || !vis(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h))) continue;
    const S = b.style;
    ctx.save(); ctx.globalAlpha = b.roofA;
    ctx.fillStyle = S.roof; fr(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
    ctx.strokeStyle = '#0c0c0e'; ctx.lineWidth = 3; ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
    ctx.strokeStyle = S.roofHi; ctx.lineWidth = 2;
    for (let xx = b.x + 10; xx < b.x + b.w; xx += 18) { ctx.beginPath(); ctx.moveTo(xx, b.y); ctx.lineTo(xx, b.y + b.h); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; fr(b.x + b.w * .2, b.y + b.h * .3, 46, 34); fr(b.x + b.w * .65, b.y + b.h * .55, 30, 30); // vents
    ctx.strokeStyle = '#0c0c0e'; ctx.strokeRect(b.x + b.w * .2, b.y + b.h * .3, 46, 34); ctx.strokeRect(b.x + b.w * .65, b.y + b.h * .55, 30, 30);
    for (const d of b.doors) { // awnings over the doors
      ctx.fillStyle = '#e2b13c';
      if (d.side === 'n' || d.side === 's') fr(d.c - DOOR / 2, d.side === 'n' ? b.y - 10 : b.y + b.h - 2, DOOR, 12); else fr(d.side === 'w' ? b.x - 10 : b.x + b.w - 2, d.c - DOOR / 2, 12, DOOR);
    }
    if (b.roofA > .5) { ctx.font = 'bold 16px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillText(S.name.toUpperCase(), b.x + b.w / 2, b.y + b.h / 2 + 6); }
    ctx.restore();
  }
}
function drawLootable(l) {
  ctx.save(); ctx.translate(l.x, l.y); ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
  if (l.kind === 'locker') {
    ctx.rotate(l.rot);
    ctx.fillStyle = l.open ? '#3d454d' : '#5b6b78'; fr(-18, -12, 36, 22); ctx.strokeRect(-18, -12, 36, 22);
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 10); ctx.stroke();
    if (l.open) { ctx.fillStyle = '#1b1f24'; fr(-16, -2, 32, 10); ctx.fillStyle = '#7a8a98'; fr(-26, 6, 10, 18); fr(16, 6, 10, 18); }
    else { ctx.fillStyle = '#f3c544'; fr(-4, 0, 3, 5); fr(2, 0, 3, 5); ctx.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 3; i++) { fr(-14, -8 + i * 3, 10, 1.5); fr(4, -8 + i * 3, 10, 1.5); } }
  } else {
    ctx.fillStyle = l.open ? '#4a3a26' : '#8a6a3e'; fr(-13, -10, 26, 20); ctx.strokeRect(-13, -10, 26, 20);
    if (!l.open) { ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-13, -10); ctx.lineTo(13, 10); ctx.moveTo(13, -10); ctx.lineTo(-13, 10); ctx.stroke(); }
    else { ctx.fillStyle = '#1b1610'; fr(-10, -7, 20, 14); }
  }
  ctx.restore();
  if (!l.open && dist2(l.x, l.y, P.x, P.y) < 300 * 300) { ctx.save(); ctx.globalAlpha = .45 + .35 * Math.sin(G.time * 4 + l.x); ctx.fillStyle = '#f3c544'; ctx.beginPath(); ctx.arc(l.x, l.y - 22, 3, 0, 7); ctx.fill(); ctx.restore(); }
}
function drawSupplyCrate(o) {
  const ammo = o.kind === 'bammo';
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
  ctx.fillStyle = ammo ? '#4f5d3a' : '#e8e4da'; fr(-17, -13, 34, 26); ctx.strokeRect(-17, -13, 34, 26);
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; for (const yy of [-6, 6]) { ctx.beginPath(); ctx.moveTo(-17, yy); ctx.lineTo(17, yy); ctx.stroke(); }
  if (ammo) { ctx.fillStyle = '#e8d27a'; for (let i = 0; i < 4; i++) fr(-12 + i * 7, -4, 4, 8); }
  else { ctx.fillStyle = '#c23a3a'; fr(-3, -9, 6, 18); fr(-9, -3, 18, 6); }
  ctx.restore();
}
function drawBeacon(o) {
  const m = o.m, on = m.state === 'idle', t = G.time;
  ctx.save(); ctx.translate(o.x, o.y); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  ctx.fillStyle = '#3a3a40'; fr(-22, -6, 44, 22); ctx.strokeRect(-22, -6, 44, 22); // base box
  ctx.fillStyle = on ? (Math.sin(t * 6) > 0 ? '#ff3b2f' : '#8a1a14') : '#3a5a3a'; ctx.beginPath(); ctx.arc(0, 5, 6, 0, 7); ctx.fill(); ctx.stroke(); // the button
  ctx.strokeStyle = '#8a8f99'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, -70); ctx.stroke(); // mast
  ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-10 + i * 2, -20 - i * 14); ctx.lineTo(10 - i * 2, -20 - i * 14); ctx.stroke(); }
  ctx.fillStyle = '#ffcf3a'; ctx.shadowColor = '#ffcf3a'; ctx.shadowBlur = on ? 14 : 4; ctx.beginPath(); ctx.arc(0, -72, 4, 0, 7); ctx.fill();
  if (on) for (let i = 0; i < 2; i++) { const k = (t * .8 + i / 2) % 1; ctx.globalAlpha = (1 - k) * .6; ctx.strokeStyle = '#ffcf3a'; ctx.lineWidth = 2; ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(0, -72, 8 + k * 40, -2.4, -.7); ctx.stroke(); }
  ctx.restore();
}
function drawPylon(o) {
  const m = o.m, t = G.time, col = m.state === 'done' ? '#8fe38a' : '#5ff2ff';
  ctx.save(); ctx.translate(o.x, o.y);
  ctx.globalAlpha = m.state === 'active' ? .22 + .08 * Math.sin(t * 5) : .12; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, HOLD_R, 0, 7); ctx.fill();
  ctx.globalAlpha = .8; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.arc(0, 0, HOLD_R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  if (m.charge > 0) { ctx.globalAlpha = 1; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, HOLD_R - 12, -Math.PI / 2, -Math.PI / 2 + m.charge * Math.PI * 2); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  ctx.fillStyle = '#2b3138'; ctx.beginPath(); ctx.moveTo(-16, 14); ctx.lineTo(16, 14); ctx.lineTo(8, -40); ctx.lineTo(-8, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16; fr(-4, -36, 8, 40 * Math.max(.1, m.charge));
  ctx.beginPath(); ctx.arc(0, -46, 7 + 2 * Math.sin(t * 4), 0, 7); ctx.fill();
  ctx.restore();
  if (m.charge > 0 && m.state !== 'done') { ctx.save(); ctx.font = 'bold 18px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; const s = Math.floor(m.charge * 100) + '%'; ctx.strokeText(s, o.x, o.y + 40); ctx.fillStyle = col; ctx.fillText(s, o.x, o.y + 40); ctx.restore(); }
}
function drawNest(e) {
  const t = G.time, w = 108, h = 84, x = e.x, y = e.y;
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  shadow(6, 30, 60, 22);
  ctx.fillStyle = '#5a4630'; fr(-w / 2, -h / 2, w, h); ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#7a5a3a'; for (let i = 0; i < 5; i++) fr(-w / 2 + 4 + i * 21, -h / 2 + 4, 17, h - 8);
  ctx.fillStyle = '#3a3a40'; fr(-w / 2 - 6, -h / 2 - 8, w + 12, 14); ctx.strokeRect(-w / 2 - 6, -h / 2 - 8, w + 12, 14); // tin roof edge
  ctx.fillStyle = '#120d0a'; fr(-18, h / 2 - 34, 36, 34); ctx.strokeRect(-18, h / 2 - 34, 36, 34); // doorway
  ctx.fillStyle = '#ff5a3a'; ctx.globalAlpha = .5 + .4 * Math.sin(t * 5); fr(-10, h / 2 - 26, 4, 4); fr(5, h / 2 - 26, 4, 4); ctx.globalAlpha = 1; // eyes in the dark
  ctx.fillStyle = '#c0281d'; ctx.font = 'bold 13px "Black Ops One", Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('KEEP OUT', 0, -h / 2 + 30);
  if (e.flash > 0) { ctx.globalAlpha = .35; ctx.fillStyle = '#fff'; fr(-w / 2, -h / 2, w, h); ctx.globalAlpha = 1; }
  ctx.restore();
  if (e.corr) { ctx.fillStyle = '#9be32e'; for (let i = 0; i < 3; i++) fr(x - 30 + i * 30, y + ((t * 25 + i * 9) % 20), 3, 6); }
  if (e.burn) { ctx.fillStyle = '#ff6a2b'; for (let i = 0; i < 4; i++) fr(x - 40 + i * 26, y - 40 - ((t * 40 + i * 7) % 18), 5, 5); }
  if (e.hp < e.maxHp) { const bw = 110, by = y - h / 2 - 22; ctx.fillStyle = 'rgba(0,0,0,.7)'; fr(x - bw / 2 - 1, by - 1, bw + 2, 7); ctx.fillStyle = '#e8c23a'; fr(x - bw / 2, by, bw * clamp(e.hp / e.maxHp, 0, 1), 5); }
}

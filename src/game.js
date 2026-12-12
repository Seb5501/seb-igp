// ============================================================
// Core game: state, world gen, combat, enemies, bosses
// ============================================================
const WORLD = 4400; // bigger map: more to explore
const G = {
  state: 'title', stage: 1, runTime: 0, stageTime: 0, kills: 0, level: 1, xp: 0, xpNext: 20,
  enemies: [], bullets: [], ebullets: [], pickups: [], loot: [], chests: [], fx: [], texts: [], obstacles: [],
  portal: null, boss: null, credits: 0, cam: { x: WORLD / 2, y: WORLD / 2, shake: 0 }, biome: BIOMES[0],
  stats: { dmg: 0, gold: 0, kills: 0, chests: 0, bosses: 0, parts: 0, guns: 0 }, god: false, time: 0,
  leaveWarn: -99, players: [],
  blds: [], lootables: [], missions: [], walls: [], fog: null,
};

// ---------------- players (online co-op, step 2) ----------------
// Each player is one object: the body (position, hearts, dash, aim...) plus everything that is theirs: guns, stash,
// parts bin, gold, gems, ammo pools, gem upgrades, lockup, and their legendary and synergy effects (PLAYER_KEYS).
// P is "the player in hand": code written for one player works for any of them, and asPlayer(p, fn) runs it for p.
// Outside asPlayer, P is always ME, the player at this keyboard. The per-player fields of G (G.loadout, G.gold, ...)
// read and write P's own, so G.gold is always the gold of the player in hand.
let P = null;  // the player in hand (ME, except inside asPlayer)
let ME = null; // the player at this keyboard
let input = { keys: {}, mx: 0, my: 0, wx: 0, wy: 0, down: false, rdown: false, clicked: false }; // the hand's input
const LOCAL_INPUT = input; // what this keyboard and mouse write to (ME.input)
const PLAYER_KEYS = ['loadout', 'cur', 'stash', 'bin', 'gold', 'gems', 'ups', 'ammo', 'ammoMax', 'capUp', 'stashCap', 'binCap', 'stashUp', 'binUp', 'lockup', 'eHold', 'dryT', 'noAmmoT', 'bossHit', 'leg', 'syn', 'gemOffers'];
const NOBODY = { loadout: [null, null, null, null], cur: 0, stash: [], bin: [], gold: 0, stashCap: 4, binCap: 12, stashUp: 0, binUp: 0, eHold: null }; // before the first run
for (const k of PLAYER_KEYS) Object.defineProperty(G, k, { get() { return (P || NOBODY)[k]; }, set(v) { (P || NOBODY)[k] = v; }, enumerable: true, configurable: true });
const PLAYER_COLS = ['#e2432a', '#3fa7ff', '#ffd23f', '#7fd69b']; // the band across each player's chest (the first is the classic look)
let PLAYER_N = 0;
function mkInput() { return { keys: {}, mx: 0, my: 0, wx: 0, wy: 0, down: false, rdown: false, clicked: false }; }
function mkPlayer(o = {}) {
  return {
    id: o.id || 'p' + (++PLAYER_N), name: o.name || 'You', local: !!o.local, bot: !!o.bot, input: o.input || mkInput(), col: o.col || PLAYER_COLS[0], seat: o.seat || 0,
    x: WORLD / 2, y: WORLD / 2, r: 14, hp: 100, maxHp: 100, shield: 50, maxShield: 50, hearts: 6, maxHearts: 6, armor: 0, shDelay: 0, dashCd: 0, dashT: 0, dx: 1, dy: 0, inv: 0, aim: 0, dmgMult: 1, flash: 0, moving: false, focus: false, dashHit: null, step: 0, burn: null, slowT: 0,
    loadout: [null, null, null, null], cur: 0, stash: [], bin: [], gold: 0, gems: 0, ups: { brand: {}, type: {} }, ammo: {}, ammoMax: {}, capUp: {},
    stashCap: 2, binCap: 12, stashUp: 0, binUp: 0, lockup: { guns: [], parts: [], gunCap: 6, partCap: 30 }, eHold: null, dryT: 0, noAmmoT: 0, bossHit: false, leg: null, syn: null, gemOffers: [],
  };
}
// run fn with p as the player in hand (P, G.loadout, G.gold, input... are p's), then put the hand back.
// inp: use this input instead of p's own (a player in a menu stands still: see menuInput in coop.js)
function asPlayer(p, fn, inp) {
  if (!p || (p === P && !inp)) return fn();
  const keepP = P, keepI = input;
  P = p; input = inp || p.input;
  try { return fn(); } finally { P = keepP; input = keepI; }
}
// the same, and any player bullet made meanwhile belongs to p (kills, ammo and legendary effects follow the owner)
function asOwner(p, fn, inp) {
  const n0 = G.bullets.length, r = asPlayer(p, fn, inp), B = G.bullets;
  for (let i = n0; i < B.length; i++) if (!B[i].own) B[i].own = p;
  return r;
}
function playersIn() { return G.players.filter(p => !p.out); } // everyone still in this stage
function nearestPlayer(x, y, all) { // the nearest player still standing (all: anyone, down or out too)
  const L = G.players; if (L.length === 1) return L[0];
  let best = null, bd = Infinity;
  for (const p of L) { if (!all && (p.out || p.down)) continue; const d = dist2(x, y, p.x, p.y); if (d < bd) { bd = d; best = p; } }
  return best || L[0];
}
// where a player stands when a stage or the Hideout starts: the first in the middle, the others around them
function seatOffset(i) { if (!i) return { x: 0, y: 0 }; const a = -Math.PI / 2 + (i - 1) * Math.PI * 2 / 3; return { x: Math.cos(a) * 70, y: Math.sin(a) * 70 }; }

const runMin = () => G.runTime / 60;
// difficulty coefficient: coeff = (1 + minutes × 0.1012) × 1.15^stagesCompleted
// Co-op (Risk of Rain 2's player scaling): coeff = (1 + 0.3 × (players − 1) + minutes × 0.1012 × players^0.2) × 1.15^stages
function diffNow() { return (playerFactor() + runMin() * 0.1012 * Math.pow(nPlayers(), .2)) * Math.pow(1.15, G.stage - 1); }
// Easier difficulty (low coeff) = smaller waves and a softer WANTED target; both reach full strength around Very Hard.
// how many enemies may be alive at once: 12 on fresh Easy, +8 per difficulty step, 48 at most.
// While you're at the cap the director keeps (up to a limit of) its credits, and the longer it has
// been capped the likelier its next spawn is an elite, so thinning the crowd brings tougher ones.
function enemyCap(d = diffNow()) { return Math.round(clamp((9 + 6 * (d - playerFactor())) * crowd(), 9, 40)); } // co-op: × the director's crowd factor, 40 still at most // v18: 9 on fresh Easy (was 12), 40 at most (was 48)
// enemies that count toward the cap (the boss, the scav den and range dummies don't)
function enemiesAlive() { let n = 0; for (const e of G.enemies) if (!e.dead && !e.boss && !e.dummy && !e.nest) n++; return n; }
// how many more may spawn right now: every spawner (director, missions, boss summons, WANTED) asks first
function capRoom() { return Math.max(0, enemyCap() - enemiesAlive()); }
// this stage's boss: health + shield at the current level (the WANTED target is sized against it)
function bossTotalHp() { const def = bossForStage(), lv = enemyLevelF(), hpS = Math.pow(LEVEL_GROWTH, lv - 1) * (1 + .15 * (G.stage - 1)) * bossPlayers(); return (def.hp + def.shield) * hpS * 2; }
function waveScale(d) { return clamp(.5 + .17 * (d - 1), .5, 1); }
function wantedHpMul(d) { return clamp(.4 + .02 * (d - 1), .4, .5); } // WANTED health as a share of this stage's boss (v17: a third early; v18: 40% so it stays above the tougher elites, half late)
// enemy level = 1 + (coeff − 1) / 0.33 (co-op: coeff − the player factor, so enemies still start at level 1)
function enemyLevelF() { return 1 + (diffNow() - playerFactor()) / 0.33; }
function enemyLevel() { return Math.floor(enemyLevelF()); }
function itemLevel() { return Math.max(1, enemyLevel()); }
function luckNow() { return .03 * (G.stage - 1); }
// prices: baseCost × coeff^1.25, fixed when the stage loads
function costScale() { return G.costMult || 1; }
function curGun() { return G.loadout[G.cur]; }
function dist2(a, b, c, d) { const x = a - c, y = b - d; return x * x + y * y; }

// ---------------- spatial grid ----------------
const CELL = 80, GRID = new Map();
function gridBuild() {
  GRID.clear();
  for (const e of G.enemies) {
    if (e.dead) continue;
    const k = ((e.x / CELL) | 0) * 4096 + ((e.y / CELL) | 0);
    let a = GRID.get(k); if (!a) { a = []; GRID.set(k, a); } a.push(e);
  }
}
function near(x, y, r, cb) {
  const x0 = ((x - r) / CELL) | 0, x1 = ((x + r) / CELL) | 0, y0 = ((y - r) / CELL) | 0, y1 = ((y + r) / CELL) | 0;
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const a = GRID.get(cx * 4096 + cy); if (!a) continue;
    for (const e of a) if (!e.dead && cb(e) === false) return;
  }
}
function nearestEnemy(x, y, r, skip) {
  let best = null, bd = r * r;
  near(x, y, r, e => { if (skip && skip.includes(e)) return; const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } });
  return best;
}

// ---------------- run / stage ----------------
function newRun(starter) {
  PLAYER_N = 0;
  ME = P = mkPlayer({ local: true, input: LOCAL_INPUT, name: 'You' });
  G.players = [P];
  G.stage = 1; G.runTime = 0; G.gold = 0; G.kills = 0; G.costMult = 1;
  G.stats = { dmg: 0, gold: 0, kills: 0, chests: 0, bosses: 0, parts: 0, guns: 0, bounties: 0, gems: 0 };
  G.won = false; G.endless = false; G.victoryT = 0;
  G.gems = 0; G.ups = { brand: {}, type: {} }; G.upVer = (G.upVer || 0) + 1; G.gemOffers = [];
  G.lockup = { guns: [], parts: [], gunCap: 6, partCap: 30 }; G.hub = false; G.hubSeen = false; G.walls = []; G.bounds = null; G.stations = [];
  G.stashCap = 2; G.binCap = 12; G.stashUp = 0; G.binUp = 0; G.eHold = null; G.hearts = true; // every run uses hearts
  G.limitedAmmo = true; G.ammo = {}; G.ammoMax = {}; G.capUp = {}; // and per-type ammo pools
  for (const t of TYPE_IDS) { G.capUp[t] = 0; G.ammoMax[t] = AMMO[t].max; G.ammo[t] = Math.round(AMMO[t].max * (t === starter.type ? 1 : .5)); }
  resetGunState(starter);
  G.loadout = [starter, null, null, null]; G.cur = 0; G.stash = [];
  G.bin = [makePart({ rarity: 0 }), makePart({ rarity: 0 }), makePart({ rarity: 1, slot: 'grip', brand: starter.brand })];
  startStage();
}

function startStage() {
  G.hub = false; G.walls = []; G.bounds = null; G.stations = [];
  G.biome = biomeForStage();
  G.costMult = Math.pow(diffNow(), 1.25);
  G.feeMult = Math.pow(diffNow(), .5); // unbolting scales gentler than crates
  G.stageTime = 0; G.enemies = []; G.bullets = []; G.ebullets = []; G.pickups = []; G.loot = []; G.fx = []; G.texts = []; G.boss = null; G.credits = 1.5;
  G.pace = { phase: 'calm', t: (G.stage === 1 ? 16 : 12) + rnd() * 8, n: 0, budget: 0, full: 0, size: 0, a: 0, a2: null };
  rejoinAll();
  G.players.forEach((p, i) => asPlayer(p, () => {
    const o = seatOffset(i);
    P.x = WORLD / 2 + o.x; P.y = WORLD / 2 + o.y; P.dashT = 0; P.inv = 1; P.burn = null; P.slowT = 0; G.eHold = null;
    for (const g of G.loadout) if (g) { fixMag(g); g.reloadT = 0; g.spin = 0; g.conv = 0; g.cool = 0; g.burstLeft = 0; g.echo = []; }
    legReset();
  }));
  genWorld();
  setupWanted();
  fogInit(); fogReveal();
  makeGroundPattern();
  G.state = 'play';
  UI.banner(G.biome.name, isFinalStage() ? 'Stage ' + G.stage + ' · the Kingpin is waiting behind the portal' : 'Stage ' + G.stage + ' of ' + FINAL_STAGE + ' · find the portal, kill the boss');
}

function freeSpot(r, minFromCenter, tries = 60) {
  for (let i = 0; i < tries; i++) {
    const x = 160 + rnd() * (WORLD - 320), y = 160 + rnd() * (WORLD - 320);
    if (dist2(x, y, WORLD / 2, WORLD / 2) < minFromCenter * minFromCenter) continue;
    let ok = !inBldBox(x, y, r + 60);
    if (ok) for (const m of G.missions || []) if (dist2(x, y, m.x, m.y) < (m.type === 'hold' ? 360 : 200) ** 2) { ok = false; break; }
    if (ok) for (const o of G.obstacles) if (dist2(x, y, o.x, o.y) < (o.r + r + 30) ** 2) { ok = false; break; }
    if (ok) for (const c of G.chests) if (dist2(x, y, c.x, c.y) < 170 * 170) { ok = false; break; }
    if (ok && G.portal && dist2(x, y, G.portal.x, G.portal.y) < 220 * 220) ok = false;
    if (ok) return { x, y };
  }
  return { x: 200 + rnd() * (WORLD - 400), y: 200 + rnd() * (WORLD - 400) };
}

function genWorld() {
  G.obstacles = []; G.chests = []; G.portal = null; G.missions = []; G.obsDirty = false;
  genBuildings(); // walk-in buildings with lockers and boxes (world.js)
  const kinds = ['rock', 'crate', 'barrel', 'tire'];
  for (let i = 0; i < 74; i++) {
    const r = 20 + rnd() * 38;
    const s = freeSpot(r, 280);
    G.obstacles.push({ x: s.x, y: s.y, r, kind: pick(kinds), rot: rnd() * 6.28, seed: rnd() });
  }
  // the portal is far from the start, and you have to find it
  let best = null;
  for (let i = 0; i < 60; i++) { const s = freeSpot(70, 1350); const d = dist2(s.x, s.y, WORLD / 2, WORLD / 2); if (d < 2000 * 2000) { best = s; break; } }
  if (!best) best = freeSpot(70, 1100);
  G.portal = { x: best.x, y: best.y, state: 'idle', t: 0, found: false };
  genMissions();
  genBreakables();
  // at most 2 gun boxes per stage, and they're free: one usually waits inside a building
  const inside = G.blds.length && rnd() < .7 ? pick(G.blds) : null, fs = inside && bldFloorSpot(inside);
  const s1 = fs || freeSpot(30, 600), k2 = rnd() < .15 ? 'black' : 'brand', s2 = freeSpot(30, 700);
  G.chests.push({ x: s1.x, y: s1.y, kind: 'gun', cost: 0, open: false, t: rnd() * 6 });
  G.chests.push({ x: s2.x, y: s2.y, kind: k2, cost: 0, open: false, t: rnd() * 6, brand: k2 === 'brand' ? pick(BRAND_IDS) : null });
}

// ---------------- loot ----------------
function dropLoot(item, x, y, spread = 1) {
  const a = rnd() * Math.PI * 2, sp = (60 + rnd() * 90) * spread;
  G.loot.push({ item, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 0, vz: 260, t: 0 });
}
function randomLoot(o = {}) {
  const luck = luckNow() + (o.luck || 0), pool = o.pool || 'world';
  if (rnd() < (o.gunChance != null ? o.gunChance : .3)) return makeGun({ level: itemLevel(), luck, floor: o.floor || 0, brand: o.brand, pool });
  return makePart({ luck, floor: o.floor || 0, brand: o.brand, pool });
}
function lootSpace(it) { return it.kind === 'gun' ? (G.loadout.includes(null) || G.stash.length < G.stashCap) : G.bin.length < G.binCap; }
function collectLoot(L) {
  const it = L.item;
  if (!lootSpace(it)) {
    UI.toast(it.kind === 'gun' ? `Stash full (${G.stash.length}/${G.stashCap}). Hold E to swap it with the gun in your hands, or drop a gun (Tab).` : `Parts bin full (${G.bin.length}/${G.binCap}). Drop a part (Tab), or expand the bin at Nico’s parts stall in the Hideout.`, 'bad', 5000);
    AU.click(); return false;
  }
  L.dead = true;
  if (it.kind === 'gun') {
    resetGunState(it); it.ammo = stats(it).mag;
    const free = G.loadout.indexOf(null);
    if (free >= 0) G.loadout[free] = it; else G.stash.push(it);
    G.stats.guns++;
    UI.lootToast(it, free >= 0 ? 'Equipped in slot ' + (free + 1) : 'Sent to your stash');
  } else {
    G.bin.push(it); G.stats.parts++;
    UI.lootToast(it, 'Parts bin · install at the Hideout');
  }
  AU.loot(it.kind === 'gun' ? gunRarity(it) : it.rarity);
  addFx({ kind: 'ring', x: L.x, y: L.y, r: 6, R: 40, t: 0, life: .35, col: RAR[it.kind === 'gun' ? gunRarity(it) : it.rarity].color });
  return true;
}
// hold E on a gun: equip it in your hands right now
function equipLoot(L) {
  const g = L.item; if (g.kind !== 'gun' || L.dead) return;
  const old = curGun();
  resetGunState(g); g.ammo = stats(g).mag; g.cool = .25;
  G.loadout[G.cur] = g; L.dead = true; G.stats.guns++;
  let note = 'Equipped';
  if (old) {
    if (G.stash.length < G.stashCap) { G.stash.push(old); note = 'Equipped · ' + gunName(old) + ' went to your stash'; }
    else { G.loot.push({ item: old, x: P.x, y: P.y, vx: (rnd() - .5) * 90, vy: 70, z: 6, vz: 160, t: 0 }); note = 'Equipped · dropped ' + gunName(old); }
  }
  UI.lootToast(g, note); AU.loot(gunRarity(g));
  addFx({ kind: 'ring', x: L.x, y: L.y, r: 6, R: 50, t: 0, life: .35, col: RAR[gunRarity(g)].color });
}
function dropItem(it) { G.loot.push({ item: it, x: P.x, y: P.y, vx: (rnd() - .5) * 140, vy: (rnd() - .5) * 140, z: 4, vz: 150, t: 0 }); }
function unboltFee(p) { return Math.round(8 * [1, 1.6, 2.6, 4, 6, 6][p.rarity] * (G.feeMult || 1)); }
function fixMag(g) { const m = stats(g).mag; g.ammo = G.limitedAmmo && g.ammo != null ? Math.min(g.ammo, m) : m; }
// ---------------- limited ammo (one pool per weapon type) ----------------
function ammoTypes() { return [...new Set(G.loadout.filter(Boolean).map(g => g.type))]; }
// drop size follows how many rounds that enemy cost you with your gun of that type, so SMGs get handfuls and shotguns a few shells
function dropAmmo(x, y, n = 1, mult = 1, big = false, hp = 0) {
  const g = curGun(); if (!g) return;
  const fill = G.ammo[g.type] / G.ammoMax[g.type];
  for (let i = 0; i < n; i++) {
    if (!big && rnd() > .3 + .3 * (1 - fill)) continue; // 30% when full, up to 60% when you're dry
    const types = ammoTypes(); const t = rnd() < .7 ? g.type : pick(types);
    const src = G.loadout.find(x => x && x.type === t) || g, S = stats(src);
    let v = hp > 0 ? hp / (S.dmg * S.pellets) * 2.6 : AMMO[t].drop;
    v = clamp(v * (.8 + rnd() * .4) * mult, 1, AMMO[t].drop * 3 * mult);
    G.pickups.push({ kind: 'ammo', at: t, v: Math.max(1, Math.round(v)), x, y, vx: (rnd() - .5) * 140, vy: (rnd() - .5) * 140, t: 0 });
  }
}
// never a hard lock: if every gun you carry is bone dry, a small box turns up every few seconds
function ammoSafety(dt) {
  if (!G.limitedAmmo || G.hub) return;
  const dry = G.loadout.every(g => !g || stats(g).fx.infinite ? !g : g.ammo <= 0 && G.ammo[g.type] <= 0);
  if (!dry) { G.dryT = 0; return; }
  G.dryT = (G.dryT || 0) + dt;
  if (G.dryT > 5) { G.dryT = 0; const t = curGun().type, a = rnd() * 6.28; G.pickups.push({ kind: 'ammo', at: t, v: Math.max(1, Math.round(stats(curGun()).mag * .6)), x: P.x + Math.cos(a) * 90, y: P.y + Math.sin(a) * 90, vx: 0, vy: 0, t: 0 }); }
}
// v18: when a pool runs low, kills start paying some of it back (never a refill: a drop covers part of what that kind of enemy costs you)
const AMMO_LOW = .35;
function ammoFrac(t) {
  let have = G.ammo[t] || 0, cap = G.ammoMax[t] || 1;
  for (const g of G.loadout) if (g && g.type === t) { have += g.ammo || 0; cap += stats(g).mag; }
  return have / Math.max(1, cap);
}
function lowAmmoChance(f, elite) { return f >= AMMO_LOW ? 0 : Math.min(.9, (.1 + .3 * (1 - f / AMMO_LOW)) * (elite ? 2 : 1)); }
function lowAmmoDrop(e) {
  if (!G.limitedAmmo || G.hub || e.boss || e.dummy || e.nest) return;
  let t = null, f = 1;
  for (const q of ammoTypes()) { const fq = ammoFrac(q); if (fq < f) { f = fq; t = q; } }
  const g = curGun(); if (g && ammoFrac(g.type) < AMMO_LOW) { t = g.type; f = ammoFrac(t); } // the gun in your hands first
  if (!t || rnd() >= lowAmmoChance(f, e.elite)) return;
  const S = stats(G.loadout.find(q => q && q.type === t) || g);
  const rounds = (e.maxHp + (e.maxShield || 0)) / Math.max(1, S.dmg * S.pellets) * 1.5;
  const v = Math.round(clamp(rounds * (.8 + rnd() * .4), Math.max(1, AMMO[t].drop * .25), AMMO[t].drop * 2));
  G.pickups.push({ kind: 'ammo', at: t, v, x: e.x, y: e.y, vx: (rnd() - .5) * 140, vy: (rnd() - .5) * 140, t: 0 });
}
function noAmmo() { if (G.time - (G.noAmmoT || 0) > .8) { G.noAmmoT = G.time; addText(P.x, P.y - 34, 'NO AMMO', '#ff7a5a', 1.2); AU.click(); } }
function stashUpCost() { return Math.round(90 * Math.pow(1.8, G.stashUp) * costScale()); }
function binUpCost() { return Math.round(60 * Math.pow(1.8, G.binUp) * costScale()); }

function healPlayer() {
  if (G.hearts) {
    if (P.hearts < P.maxHearts) { P.hearts = Math.min(P.maxHearts, P.hearts + 2); addText(P.x, P.y - 30, '+1 HEART', '#ff6a7a', 1.3); }
    else { P.armor++; addText(P.x, P.y - 30, '+1 ARMOR', '#7cc4ff', 1.3); }
  } else { P.hp = Math.min(P.maxHp, P.hp + P.maxHp * .6); P.shield = P.maxShield; addText(P.x, P.y - 30, '+HEAL', '#6dff8a', 1.3); }
}
function openChest(ch) {
  if (G.gold < ch.cost) { UI.toast('Need ' + ch.cost + ' gold', 'bad'); AU.click(); return; }
  G.gold -= ch.cost; ch.open = true; G.stats.chests++; AU.open(); if (ch.cost) UI.goldFx(-ch.cost);
  addFx({ kind: 'ring', x: ch.x, y: ch.y, r: 10, R: 60, t: 0, life: .4, col: '#f3c544' });
  const L = luckNow(), lv = itemLevel();
  forLooters(() => { switch (ch.kind) { // a gun box gives every player their own gun (co-op)
    case 'gun': dropLoot(makeGun({ level: lv, luck: L, pool: 'crate' }), ch.x, ch.y); break;
    case 'brand': dropLoot(makeGun({ level: lv, luck: L, pool: 'brand', brand: ch.brand, matchChance: .75 }), ch.x, ch.y); break;
    case 'ammo': for (const t of TYPE_IDS) G.ammo[t] = Math.min(G.ammoMax[t], G.ammo[t] + Math.round(G.ammoMax[t] * .5)); addText(P.x, P.y - 30, '+AMMO', '#e8d27a', 1.3); break;
    case 'med': healPlayer(); break;
    case 'black':
      dropLoot(makeGun({ level: lv, luck: L, pool: 'black' }), ch.x, ch.y);
      break;
  } });
}
function buyOffer(ch, of) {
  if (G.gold < ch.cost) { UI.toast('Need ' + ch.cost + ' gold', 'bad'); AU.click(); return; }
  G.gold -= ch.cost; ch.open = true; G.stats.chests++; AU.open(); UI.goldFx(-ch.cost);
  for (const o of ch.offers) {
    if (o === of) dropFor(P, () => G.loot.push({ item: o.item, x: o.x, y: o.y, vx: 0, vy: 30, z: 10, vz: 120, t: 0 })); // what you bought is yours
    else addFx({ kind: 'poof', x: o.x, y: o.y, t: 0, life: .4, col: '#888' });
    o.gone = true;
  }
}

// ---------------- enemies ----------------
// how scavs fight with whatever gun they picked up
const ARMED = {
  pistol:   { range: [200, 320], cd: 1.6, tele: .35, shots: 1, gap: 0,   spd: 250, spread: .06, pellets: 1 },
  smg:      { range: [170, 280], cd: 2.6, tele: .4,  shots: 4, gap: .1,  spd: 235, spread: .18, pellets: 1 },
  ar:       { range: [220, 340], cd: 2.4, tele: .4,  shots: 3, gap: .12, spd: 270, spread: .08, pellets: 1 },
  shotgun:  { range: [110, 190], cd: 2.4, tele: .45, shots: 1, gap: 0,   spd: 230, spread: .5,  pellets: 5 },
  sniper:   { range: [380, 520], cd: 3.8, tele: .9,  shots: 1, gap: 0,   spd: 720, spread: 0,   pellets: 1, laser: true, heavy: true },
  launcher: { range: [300, 440], cd: 3.8, tele: .6,  shots: 1, gap: 0,   spd: 190, spread: 0,   pellets: 1, rocket: true },
};
const GOLD_K = 1.4; // gold = 2 × coeff × monsterValue × GOLD_K
const ENEMY_HP_K = 1.2, ENEMY_GOLD_K = 1.5; // v18: about half as many enemies, each a bit tougher and worth more

function spawnEnemy(id, x, y, elite = false) {
  if (G.stats && !G.hub) G.stats.spawned = (G.stats.spawned || 0) + 1;
  const D = ENEMIES[id], d = diffNow(), lv = enemyLevelF();
  const hpS = Math.pow(LEVEL_GROWTH, lv - 1), dmS = Math.pow(1.08, lv - 1);
  const e = {
    id, D, x, y, r: D.r * (elite ? 1.3 : 1), hp: D.hp * hpS * (elite ? 3 : 1) * ENEMY_HP_K, shield: D.shield * hpS * (elite ? 3 : 1) * ENEMY_HP_K,
    speed: D.speed * (elite ? 1.05 : 1) * (.92 + rnd() * .16), dmg: D.dmg * dmS * (elite ? 1.4 : 1), hpType: D.hpType, ai: D.ai, elite,
    atkCd: .6 + rnd() * .8, shootCd: 1.2 + rnd() * 1.5, slow: 0, slowT: 0, burn: null, corr: null, slagT: 0, statusT: 0, dotT: 0, flash: 0, kx: 0, ky: 0, shT: 0,
    fuse: 0, strafe: rnd() < .5 ? 1 : -1, t: rnd() * 10, st: 'approach', stT: 0, oa: rnd() * Math.PI * 2, burst: 0, burstT: 0,
    gold: 2 * GOLD_K * d * D.cost * (elite ? 3 : 1) * ENEMY_GOLD_K, lvl: Math.floor(lv),
  };
  if (id === 'scav' && (G.stage > 1 || G.stageTime > 45) && rnd() < Math.min(.35, .18 + .05 * (G.stage - 1))) {
    e.gun = makeGun({ level: Math.max(1, Math.floor(lv)), pool: 'world' }); e.gun.enemyGun = true; e.ai = 'armed'; e.gold *= 1.5;
    e.ag = ARMED[e.gun.type]; e.shootCd = .8 + rnd() * 1.2;
    const el = stats(e.gun).elem; e.bcol = el && ELEMENTS[el] && el !== 'explosive' ? ELEMENTS[el].color : null;
  }
  // personalities: some scavs go berserk, some shooters use cover, others push in; the square robot keeps its distance
  if (id === 'scav' && !e.gun && rnd() < .22 + .03 * Math.min(6, G.stage - 1)) { e.berserk = true; e.speed *= 1.25; }
  if (id === 'gunner' || e.ai === 'armed') { e.cover = rnd() < .55; e.pushy = !e.cover && id === 'gunner' && rnd() < .6; }
  if (id === 'bruiser') e.ai = 'brute';
  if (elite) {
    e.affix = pick(AFFIX_IDS); e.immune = AFFIXES[e.affix].elem;
    if (e.affix === 'overloading') e.shield += e.hp * .8;
    if (e.affix === 'toxic') e.hpType = 'armor';
  }
  e.maxHp = e.hp; e.maxShield = e.shield;
  G.enemies.push(e);
  return e;
}

const WAVE_K = .7; // v18: waves 30% smaller
function spawnTick(dt) {
  if (G.hub) return;
  if (G.portal && G.portal.state === 'open') return; // once the boss is dead: no new spawns
  const d = diffNow();
  const bossOn = G.boss && !G.boss.dead;
  // The spawn director works in waves: a quiet trickle while you explore, then a wave rolls in from one
  // side (sometimes two). Once you've thinned it out there's a clear stretch before the next one builds.
  // Nothing on screen announces it.
  const base = .34 * d * (1 + G.stageTime / 300) * crowd(), W = G.pace || (G.pace = { phase: 'calm', t: 12 + rnd() * 8, n: 0 });
  let inWave = false;
  if (bossOn) G.credits += dt * base * .45;
  else {
    W.t -= dt;
    if (W.phase === 'calm') {
      G.credits += dt * base * .05; // a thin trickle (v18: half of v10's)
      if (W.t <= 0) { W.phase = 'wave'; W.n++; W.full = W.budget = (7 + 1.2 * Math.min(W.n, 6)) * d * (1 + G.stageTime / 420) * waveScale(d) * WAVE_K * crowd(); W.size = 0; W.a = rnd() * Math.PI * 2; W.a2 = W.n > 1 && rnd() < .3 ? W.a + Math.PI * (.6 + rnd() * .8) : null; }
    } else if (W.phase === 'wave') {
      const k = Math.min(W.budget, W.full / 6 * dt); W.budget -= k; G.credits += k; inWave = true;
      if (W.budget <= 0 && G.credits < 1) { W.phase = 'fight'; W.t = 45; G.credits = 0; }
    } else if (W.phase === 'fight') {
      let alive = 0; for (const e of G.enemies) if (e.wave === W.n) alive++;
      if (alive <= Math.max(1, Math.round(W.size * .15)) || W.t <= 0) { W.phase = 'clear'; W.t = 28 + rnd() * 10; }
    } else if (W.phase === 'clear' && W.t <= 0) { W.phase = 'calm'; W.t = 24 + rnd() * 10; }
  }
  let alive = enemiesAlive();
  const cap = enemyCap(d), capped = alive >= cap;
  G.capT = capped ? (G.capT || 0) + dt : Math.max(0, (G.capT || 0) - dt * 2);
  G.credits = Math.min(G.credits, (10 + 6 * d) * crowd());
  const effT = G.stage > 1 ? 9999 : G.stageTime;
  const pool = Object.keys(ENEMIES).filter(k => ENEMIES[k].minStage <= G.stage && ENEMIES[k].minT <= effT);
  let guard = 6;
  while (G.credits > 0 && alive < cap && guard-- > 0) {
    const id = pool[windex(pool.map(k => ENEMIES[k].w))];
    const eliteCh = Math.min(.25, .03 + runMin() * .01 + (G.stage - 1) * .03) + Math.min(.2, (G.capT || 0) * .02);
    const elite = rnd() < eliteCh;
    const pack = Math.min(cap - alive, id === 'rat' ? ri(2, 4) : (id === 'scav' && rnd() < .25) ? ri(2, 3) : 1); // a pack never spills over the cap
    const cost = ENEMIES[id].cost * (elite ? 3 : 1) * pack;
    if (G.credits < cost) break;
    G.credits -= cost;
    const A = spawnAnchor(), vw = VW / ZOOM, vh = VH / ZOOM, R = Math.hypot(vw, vh) / 2 + 60, pb = bldAt(A.x, A.y); // around you (co-op: a random player standing)
    let x = 0, y = 0, ok = false;
    for (let k = 0; k < 6 && !ok; k++) {
      const a = inWave && k < 4 ? (W.a2 != null && rnd() < .45 ? W.a2 : W.a) + (rnd() - .5) * 1.3 : rnd() * Math.PI * 2;
      x = clamp(A.x + Math.cos(a) * R, 40, WORLD - 40); y = clamp(A.y + Math.sin(a) * R, 40, WORLD - 40);
      const bb = bldAt(x, y); ok = !hitWall(x, y) && (!bb || bb === pb);
    }
    if (!ok) break;
    for (let i = 0; i < pack; i++) { const e = spawnEnemy(id, x + (rnd() - .5) * 60, y + (rnd() - .5) * 60, elite && i === 0); alive++; if (inWave) { e.wave = W.n; W.size++; } }
  }
}

function killEnemy(e, o = {}) {
  if (e.dead) return;
  e.dead = true; G.kills++; G.stats.kills++;
  const b = o.b;
  const gs = (b && b.fx && b.fx.lucky ? 2 : 1) * (b && b.syn && b.syn.payday ? 1.5 : 1);
  if (!e.boss) {
    const tot = Math.max(1, Math.round(e.gold * gs * (.85 + rnd() * .3)));
    const n = Math.min(4, 1 + (tot > 10 ? 2 : tot > 5 ? 1 : 0));
    for (let i = 0; i < n; i++) G.pickups.push({ kind: 'gold', v: Math.max(1, Math.round(tot / n)), x: e.x, y: e.y, vx: (rnd() - .5) * 160, vy: (rnd() - .5) * 160, t: 0 });
    const lootCh = e.elite ? (b && b.fx && b.fx.lucky ? 1 : .3) : .015;
    forLooters(() => { // co-op: every player rolls their own heart and item drop
      if (rnd() < (e.elite ? .1 : G.hearts ? .006 : .02)) G.pickups.push({ kind: 'heal', v: 12, x: e.x, y: e.y, vx: 0, vy: 0, t: 0 });
      if (rnd() < lootCh) dropLoot(randomLoot({ gunChance: e.elite ? .6 : .5, pool: e.elite ? 'elite' : 'world' }), e.x, e.y);
    });
    if (e.elite && !e.wanted && rnd() < .25) dropGems(e.x, e.y, 1);
    forLooters(() => lowAmmoDrop(e));
  }
  if (e.id === 'boomer' && e.primed && !e.blown) boomerBlast(e);
  addFx({ kind: 'burst', x: e.x, y: e.y, t: 0, life: .35, col: e.D ? e.D.col : '#fff', n: e.elite ? 14 : 7, r: e.r });
  if (b) {
    if (b.brand === 'blastwerk' && b.tier >= 3) explode(e.x, e.y, 70, b.dmg * .5, 'explosive', null, { noChain: true });
    if (o.crit && b.brand === 'gravewood' && b.tier >= 3 && b.gun) b.gun.ammo = Math.min(stats(b.gun).mag, b.gun.ammo + 2);
  }
  legOnKill(e, b);
  synOnKill(e, b, o.crit);
  if (e.wanted) wantedKilled(e);
  if (e.nest) nestDied(e);
  if (e.boss) bossDied(e);
}


function elemVs(elem, layer) { const E = ELEMENTS[elem]; return E ? E.vs[layer] : 1; }

function hurtEnemy(e, amt, elem, o = {}) {
  if (e.dead || amt <= 0 || e.under) return 0;
  if (o.b && o.b.own) { e.hitBy = o.b.own; e.hitByT = G.time; } // co-op: it turns on whoever hurt it (coopTarget)
  if (e.slagT > 0 && elem !== 'slag') amt *= 1.5;
  const ub = o.b && o.b.up;
  if (ub && !o.dot) {
    if (ub.aetherion6 && (!!e.burn + !!e.corr + (e.slowT > 0 && e.slow >= .5) + (e.slagT > 0)) >= 2) amt *= 1.4; // Overload
    if (ub.smg6) { if (!e.shred || G.time - e.shred.t > 2) e.shred = { n: 0, t: 0 }; amt *= 1 + .04 * e.shred.n; e.shred.n = Math.min(10, e.shred.n + 1); e.shred.t = G.time; } // Shredder
    if (ub.ar6 && e.hpType === 'armor' && e.shield <= 0) amt *= 1.3; // Armor Piercing
  }
  const resist = e.immune && elem === e.immune;
  if (resist) amt *= .25;
  if (e.id === 'boomer' && (elem === 'fire' || elem === 'explosive')) e.primed = true;
  let dealt = 0, eff = 1;
  if (e.shield > 0) {
    const m = elemVs(elem, 'shield'), sd = amt * m; eff = m;
    if (sd <= e.shield) { e.shield -= sd; dealt = sd; amt = 0; }
    else { dealt = e.shield; amt = (sd - e.shield) / m; e.shield = 0; addFx({ kind: 'ring', x: e.x, y: e.y, r: e.r, R: e.r * 2, t: 0, life: .25, col: '#5fb8ff' }); }
    e.shT = 3;
  }
  if (amt > 0) { const m = elemVs(elem, e.hpType), hd = amt * m; e.hp -= hd; dealt += hd; eff = Math.max(eff, m); }
  e.flash = .07;
  G.stats.dmg += dealt;
  if (resist && (!e.resT || G.time - e.resT > .9)) { e.resT = G.time; addText(e.x, e.y - e.r - 20, 'RESIST', '#a8a294', .9); }
  if (!o.noText) {
    let col = o.crit ? '#ffe14a' : elem && ELEMENTS[elem] && elem !== 'explosive' ? ELEMENTS[elem].color : o.dot ? '#bbb' : '#fff';
    let size = o.crit ? 1.35 : o.dot ? .8 : 1;
    if (resist || eff < 1) { col = '#8f8a7e'; size *= .85; } else if (eff >= 1.5) size *= 1.2;
    addText(e.x + (rnd() - .5) * 16, e.y - e.r - 4, fmtNum(dealt) + (o.crit ? '!' : ''), col, size);
  }
  if (e.dummy) { dummyHit(e, dealt); return dealt; }
  // Reaper Sight: low enemies die outright
  if (e.hp > 0 && !o.dot && o.b && o.b.fx && o.b.fx.execute && (e.hp + Math.max(0, e.shield)) <= (e.maxHp + e.maxShield) * (e.boss ? .08 : .25)) {
    G.stats.dmg += e.hp; e.hp = 0; e.shield = 0;
    addText(e.x, e.y - e.r - 24, 'REAPED', '#c991ff', 1.25); addFx({ kind: 'ring', x: e.x, y: e.y, r: e.r, R: e.r * 2.6, t: 0, life: .35, col: '#c991ff' });
  }
  if (e.hp <= 0) killEnemy(e, o);
  return dealt;
}
function fmtNum(n) { n = Math.round(n); return n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n); }

function applyElem(e, elem, base, b, cascade = false) {
  if (e.dead && elem !== 'shock') return;
  if (e.immune === elem) return;
  const ed = b ? b.elemDmg : 1, dotM = b && b.brand === 'aetherion' && b.tier >= 2 ? 1.3 : 1;
  const dur = b && b.up && b.up.aetherion3 ? 2 : 1; // Lingering Charge
  e.statusT = 4 * dur;
  switch (elem) {
    case 'fire': e.burn = { dps: base * .45 * ed * dotM, t: 3 * dur }; break;
    case 'corrosive': e.corr = { dps: base * .45 * ed * dotM, t: 3 * dur }; break;
    case 'cryo': e.slowT = 2.5 * dur; e.slow = .5; hurtEnemy(e, base * .25 * ed, 'cryo', { noText: true, b }); break;
    case 'slag': e.slagT = 5 * dur; break;
    case 'shock': {
      hurtEnemy(e, base * .35 * ed, 'shock', { noText: true, b });
      const hit = [e];
      let from = e;
      for (let i = 0; i < 2; i++) {
        const n = nearestEnemy(from.x, from.y, 160, hit); if (!n) break;
        addFx({ kind: 'zap', x: from.x, y: from.y, x2: n.x, y2: n.y, t: 0, life: .16, col: ELEMENTS.shock.color });
        hurtEnemy(n, base * .55 * ed, 'shock', { b }); hit.push(n); from = n;
      }
      break;
    }
  }
  if (b && b.fx && b.fx.plague && !e.plague) e.plague = { elem, base, b, gen: b.plagueGen || 0, t: .8, n: 0 };
  if (!cascade && b && b.brand === 'aetherion' && b.tier >= 3) {
    const skip = [e];
    for (let i = 0; i < 2; i++) { const n = nearestEnemy(e.x, e.y, 170, skip); if (!n) break; skip.push(n); addFx({ kind: 'zap', x: e.x, y: e.y, x2: n.x, y2: n.y, t: 0, life: .2, col: ELEMENTS[elem].color }); applyElem(n, elem, base * .7, b, true); }
  }
  synOnElem(e, elem, base, b);
}

function explode(x, y, R, dmg, elem, b, o = {}) {
  addFx({ kind: 'boom', x, y, R, t: 0, life: .35, col: elem && ELEMENTS[elem] ? ELEMENTS[elem].color : '#ffb03a' });
  G.cam.shake = Math.min(14, G.cam.shake + R / 18);
  AU.boom(R / 80);
  near(x, y, R + 30, e => {
    const d = Math.hypot(e.x - x, e.y - y) - e.r; if (d > R) return;
    const f = 1 - .5 * clamp(d / R, 0, 1);
    hurtEnemy(e, dmg * f, elem, { b, noChain: o.noChain });
    if (b && b.elemChance && b.elemResolved && b.elemResolved !== 'explosive' && rnd() < b.elemChance) applyElem(e, b.elemResolved, dmg * f, b);
  });
  synOnExplode(x, y, R, dmg, b);
  for (const o of G.obstacles) if (o.breakable && !o.dead && dist2(o.x, o.y, x, y) < (R + o.r) ** 2) breakCrate(o);
  if (b && b.up && b.up.blastwerk6 && !b.bomblet && !b.clustered) { // Cluster Munitions
    b.clustered = true;
    for (let i = 0; i < 3; i++) { const a = rnd() * Math.PI * 2, s = 220 + rnd() * 120; G.bullets.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, spd: s, dmg: dmg * .35, crit: 0, critDmg: 2, elem: 'explosive', elemResolved: null, elemChance: 0, elemDmg: 1, pierce: 0, hit: [], splash: Math.max(40, R * .5), life: .3 + rnd() * .2, kind: 'nade', r: 4, fx: {}, brand: b.brand, tier: 0, gun: b.gun, homing: 0, bounce: 0, bomblet: true, fuse: true }); }
  }
}

// ---------------- firing ----------------
function fireGun(g, S, extraBurst = false, off = false) {
  const B = BRANDS[g.brand];
  const fx = S.fx;
  let spreadDeg = S.spread + g.bloom;
  if (P.focus) spreadDeg *= .5;
  if (B.converge) spreadDeg *= lerp(2.1, .18, g.conv);
  const sp = spreadDeg * Math.PI / 180;
  let dmg = S.dmg * P.dmgMult;
  const up = S.up || {};
  if (g.brand === 'dravek' && S.tier >= 2 && P.focus) dmg *= 1.12;
  let elem = S.elem, elemChance = S.elemChance;
  if (elem === 'prism') { elem = ELEM_IDS[g.prism % 5]; g.prism++; }
  // cursed effects
  if (fx.unhinged) { elem = rnd() < .2 ? null : pick(ELEM_IDS); elemChance = Math.max(elemChance, .35); }
  if (fx.starving) dmg *= 1.6;
  if (fx.feral) dmg *= .1 + rnd() * 2.3;
  const fullSpin = B.spin && g.spin > .97;
  let n = S.pellets + (fullSpin && S.tier >= 3 ? 1 : 0);
  const conv = B.converge && g.conv > .95;
  let crit = S.crit + (P.focus ? .1 : 0) + (conv && S.tier >= 2 ? .15 : 0) + (P.focus && up.dravek6 ? .2 : 0);
  if (conv && up.helix6) dmg *= 1.3;
  const bolt = up.scrapjaw6 && (g.shots + 1) % 8 === 0; // Scrap Bolt
  // the off-hand gun (Akimbo Bracket) fires from your other hand
  const side = off ? 11 : 0;
  const hx = P.x + Math.cos(P.aim) * 26 + Math.sin(P.aim) * side, hy = P.y + Math.sin(P.aim) * 26 - Math.cos(P.aim) * side;
  const made = [];
  for (let i = 0; i < n; i++) {
    let a = P.aim;
    if (S.pellets > 1 && i < S.pellets) a += ((i / (S.pellets - 1)) - .5) * sp * 1.6 + (rnd() - .5) * sp * .5;
    else a += (rnd() - .5) * 2 * sp;
    if (fx.wayward && rnd() < 1 / 6) a = rnd() * Math.PI * 2;
    const spd = S.speed * (S.pellets > 1 ? (.85 + rnd() * .3) : 1);
    const b = {
      x: hx, y: hy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, a, dmg, crit, critDmg: S.critDmg,
      elem: elem, elemResolved: elem, elemChance, elemDmg: S.elemDmg, pierce: S.pierce, hit: [],
      splash: S.splash, life: S.range / spd * (B.gyro ? 1.4 : 1), gyro: !!B.gyro, gyT: 0, homing: fx.homing ? 1 : 0,
      bounce: conv && S.tier >= 3 ? 1 : 0, fx, brand: g.brand, tier: S.tier, gun: g,
      kind: g.type === 'launcher' ? 'rocket' : B.gyro ? 'gyro' : S.pellets > 1 ? 'pellet' : g.type === 'sniper' ? 'slug' : 'b',
      r: g.type === 'launcher' ? 6 : 3,
    };
    if (fx.homing && g.type === 'launcher') b.homing = 2;
    b.up = up; b.burst = extraBurst;
    if (bolt) { b.dmg *= 3; b.pierce += 2; b.kind = 'slug'; b.r = 5; }
    G.bullets.push(b); made.push(b);
  }
  // Double Tap (pistols) and Twin Tubes (launchers): a second shot right behind the first
  if (made.length && ((up.pistol3 && rnd() < .25) || (up.launcher6 && g.type === 'launcher' && rnd() < 1 / 3))) {
    const c = { ...made[0], hit: [] }; c.a += (rnd() < .5 ? -1 : 1) * (g.type === 'launcher' ? .14 : .05);
    c.vx = Math.cos(c.a) * c.spd; c.vy = Math.sin(c.a) * c.spd; c.x -= Math.cos(c.a) * 12; c.y -= Math.sin(c.a) * 12;
    G.bullets.push(c); made.push(c);
  }
  synOnShot(g, S, made, dmg);
  legOnShot(g, S, made, dmg, elem);
  if (fx.grenadier) { g.nade = (g.nade || 0) + 1; if (g.nade >= 6) { g.nade = 0; G.bullets.push({ x: hx, y: hy, vx: Math.cos(P.aim) * 520, vy: Math.sin(P.aim) * 520, spd: 520, dmg: dmg * 3 * S.pellets, crit: 0, critDmg: 2, elem: 'explosive', elemResolved: elem, elemChance: S.elemChance, elemDmg: S.elemDmg, pierce: 0, hit: [], splash: 70, life: .9, kind: 'nade', r: 5, fx: {}, brand: g.brand, tier: 0, gun: g, homing: 0, bounce: 0 }); } }
  g.shots++;
  g.bloom = Math.min(g.bloom + S.recoil * (extraBurst ? .5 : 1), 14);
  addFx({ kind: 'flash', x: hx, y: hy, a: P.aim, t: 0, life: .06, col: elem && ELEMENTS[elem] ? ELEMENTS[elem].color : '#ffd27a', big: g.type === 'shotgun' || g.type === 'launcher' || g.type === 'sniper' });
  if ((g.type === 'sniper' || g.type === 'launcher' || g.type === 'shotgun') && P === ME) G.cam.shake = Math.min(10, G.cam.shake + 2.5);
  AU.shot(g.type, g.brand);
  // ammo
  let use = 1;
  if (fx.infinite) use = 0;
  if (g.brand === 'scrapjaw' && S.tier >= 2 && rnd() < .1) use = 0;
  if (up.zavod6 && fullSpin && rnd() < 1 / 3) use = 0;
  if (fx.starving && use) use = 2;
  g.ammo = Math.max(0, g.ammo - use);
  if (fx.cursed && !g.enemyGun) for (const p of curseOn(g, 'shot')) { curseRoll(p); touch(g); }
  if (fx.jinxed && g.ammo > 0 && rnd() < 1 / 14) { g.ammo = 0; g.burstLeft = 0; addText(P.x, P.y - 40, 'JAMMED', '#ff2e63', 1.1); AU.click(); }
}

function startReload(g, S) {
  if (g.reloadT > 0 || S.fx.infinite) return;
  if (g.ammo >= S.mag) return;
  if (G.limitedAmmo && !G.hub && G.ammo[g.type] <= 0) { if ((input.down || input.keys.KeyR) && g === curGun()) noAmmo(); return; }
  const B = BRANDS[g.brand];
  if (B.toss) { throwGun(g, S); if (G.limitedAmmo) g.ammo = 0; } // the thrown gun takes its rounds with it
  if (g.brand === 'scrapjaw' && S.tier >= 3 && g.ammo <= 0) {
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; G.bullets.push(mkSimpleBullet(P.x, P.y, a, 700, S.dmg * P.dmgMult * .8, 'b', g, S)); }
    addFx({ kind: 'ring', x: P.x, y: P.y, r: 10, R: 80, t: 0, life: .3, col: BRANDS.scrapjaw.col.acc });
  }
  if (S.fx.cursed && !g.enemyGun && !G.hub) { const cp = curseOn(g, 'reload'); for (const p of cp) curseShift(g, p, true); if (cp.length) S = stats(g); } // Fickle curses reshuffle as you reload
  g.reloadT = S.reload; g.reloadMax = S.reload; g.spin = Math.max(S.up && S.up.zavod3 ? .5 : 0, g.spin * .3); g.burstLeft = 0;
  if (S.fx.rewind && g.echo && g.echo.length) { G.leg.echoes.push({ list: g.echo, i: 0, t: 0 }); g.echo = []; }
  AU.reload();
}
function mkSimpleBullet(x, y, a, spd, dmg, kind, g, S) {
  return { x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, dmg, crit: S.crit, critDmg: S.critDmg, elem: S.elem === 'prism' ? null : S.elem, elemResolved: S.elem === 'prism' ? null : S.elem, elemChance: S.elemChance * .5, elemDmg: S.elemDmg, pierce: 0, hit: [], splash: 0, life: .5, kind, r: 3, fx: {}, brand: g.brand, tier: 0, gun: g, homing: 0, bounce: 0 };
}
function throwGun(g, S, x = P.x, y = P.y, a = P.aim, scale = 1, depth = 0) {
  const left = Math.max(0, g.ammo);
  const tier = S.tier;
  const dmg = S.dmg * S.pellets * P.dmgMult * (1.6 + .55 * left) * (tier >= 1 ? 1.3 : 1) * scale;
  G.bullets.push({ x, y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, spd: 560, dmg, crit: 0, critDmg: 2, elem: S.elem === 'prism' ? 'fire' : (S.elem || null), elemResolved: S.elem === 'prism' ? 'fire' : S.elem, elemChance: Math.min(1, S.elemChance * 2), elemDmg: S.elemDmg, pierce: 0, hit: [], splash: 70 * Math.sqrt(scale) + left * 1.5, life: .75, kind: 'toss', r: 8, spin: 0, fx: {}, brand: g.brand, tier, gun: g, toss: g, homing: tier >= 2 ? 3 : 0, bounce: 0, family: tier >= 3 && depth === 0, scale, up: depth === 0 ? S.up : null, syn: depth === 0 ? S.syn : null });
}

function finishReload(g, S) {
  g.reloadT = 0;
  if (G.limitedAmmo && !G.hub && !S.fx.infinite) { const take = Math.min(S.mag - g.ammo, G.ammo[g.type]); g.ammo += take; G.ammo[g.type] -= take; }
  else g.ammo = S.mag;
  synOnReload(g, S);
}
function updateGun(dt) { updateMainGun(dt); updateOffhand(dt); }
// Akimbo Bracket: the next loadout gun fires along with the one in your hand
function updateOffhand(dt) {
  const o = offhandGun(); if (!o) return;
  const S = stats(o);
  if (o.ammo == null) o.ammo = S.mag;
  o.cool -= dt; o.bloom = Math.max(0, o.bloom - dt * (6 + S.recoil * 3));
  if (o.reloadT > 0) { o.reloadT -= dt; o.cool = Math.max(o.cool, 0); if (o.reloadT <= 0) finishReload(o, S); return; }
  if (o.ammo <= 0) { startReload(o, S); return; }
  const held = input.down && worldOn(); // worldOn, not 'play': a teammate's menu mustn't stop your gun
  if (!held) { if (o.cool < 0) o.cool = 0; return; }
  if (o.cool < -dt) o.cool = -dt;
  let guard = 3;
  while (o.cool <= 0 && o.ammo > 0 && guard-- > 0) { fireGun(o, S, false, true); o.cool += 1 / S.rate; }
  if (o.ammo <= 0) startReload(o, S);
}
function updateMainGun(dt) {
  const g = curGun(); if (!g) return;
  const S = stats(g), B = BRANDS[g.brand];
  if (g.ammo == null) g.ammo = S.mag;
  g.cool -= dt; g.bloom = Math.max(0, g.bloom - dt * (6 + S.recoil * 3));
  if (g.rush > 0) g.rush -= dt;
  const held = input.down && worldOn(); // worldOn, not 'play': a teammate's menu mustn't stop your gun
  // spin & convergence
  const floor = S.up && S.up.zavod3 ? .5 : 0; // Warm Barrels
  if (B.spin) { const up = S.tier >= 1 ? 1.4 : .7; g.spin = held && g.reloadT <= 0 ? Math.min(1, Math.max(floor, g.spin) + dt * up) : Math.max(floor, g.spin - dt * 1.2); }
  if (B.converge) {
    if (held && g.reloadT <= 0) { g.conv = Math.min(1, g.conv + dt * (S.tier >= 1 ? 1.8 : .9)); g.idle = 0; }
    else { g.idle += dt; if (g.idle > (S.up && S.up.helix3 ? 1.5 : .35)) g.conv = Math.max(0, g.conv - dt * 2); } // Steady State
  }
  if (g.reloadT > 0) {
    g.reloadT -= dt; g.cool = Math.max(g.cool, 0); // holding the trigger during a reload doesn't bank shots
    g.burstLeft = 0;
    if (g.reloadT <= 0) finishReload(g, S);
    return;
  }
  if (input.keys['KeyR']) { startReload(g, S); return; }
  let rate = S.rate * (g.rush > 0 ? 1.4 : 1) * synRate(g, S);
  if (B.spin) rate *= .5 + g.spin * (1 + (S.tier >= 2 ? .2 : 0)) * .95;
  const interval = 1 / rate;
  // Dravek burst
  const burstMode = B.burst && (P.focus || S.tier >= 3);
  if (g.burstLeft > 0) {
    g.burstT -= dt;
    while (g.burstLeft > 0 && g.burstT <= 0 && g.ammo > 0) { fireGun(g, S, true); g.burstLeft--; g.burstT += interval / 3; }
    if (g.ammo <= 0) { g.burstLeft = 0; startReload(g, S); }
    return;
  }
  if (g.ammo <= 0) { startReload(g, S); return; }
  if (burstMode && held && g.cool <= 0) {
    const n = 3 + (S.tier >= 1 ? 1 : 0);
    g.burstLeft = n; g.burstT = 0; g.cool = interval * n * .95;
    return;
  }
  // Gravewood: fire as fast as you click
  if (B.fan && input.clicked && g.cool <= interval * (S.tier >= 1 ? .85 : .65)) { fireGun(g, S); g.cool = Math.max(g.cool, 0) + interval * .35; if (g.ammo <= 0) startReload(g, S); return; }
  if (held) {
    if (g.cool < -dt) g.cool = -dt; // only this frame's worth of fire time carries over
    let guard = 4;
    while (g.cool <= 0 && g.ammo > 0 && guard-- > 0) { fireGun(g, S); g.cool += interval; }
    if (g.ammo <= 0) startReload(g, S);
  } else if (g.cool < 0) g.cool = 0;
}

function switchGun(i) {
  if (i === G.cur || !G.loadout[i]) return;
  const old = curGun(); if (old) { old.burstLeft = 0; if (old.reloadT > 0) old.reloadT = 0; }
  G.cur = i; const g = curGun(); g.cool = Math.max(g.cool, .22); g.spin = 0; g.conv = 0;
  if (g.ammo == null) g.ammo = stats(g).mag;
  AU.click(); UI.dirty = true;
}
function cycleGun(d) { for (let k = 1; k <= 4; k++) { const i = (G.cur + d * k + 8) % 4; if (G.loadout[i]) { switchGun(i); return; } } }

// ---------------- bullets ----------------
function updateBullets(dt) {
  for (const b of G.bullets) {
    if (b.dead) continue;
    if (!b.own) b.own = P;
    if (b.own === P) stepBullet(b, dt); else asOwner(b.own, () => stepBullet(b, dt));
  }
  G.bullets = G.bullets.filter(b => !b.dead);
}
function stepBullet(b, dt) {
  {
    b.life -= dt;
    if (b.gyro) { b.gyT += dt; const m = Math.min(1.35, .3 + b.gyT * 2.4); const s = b.spd * m; const a = Math.atan2(b.vy, b.vx); b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; }
    if (b.homing) {
      const t = nearestEnemy(b.x, b.y, 260, b.hit);
      if (t) { const a = Math.atan2(b.vy, b.vx), ta = Math.atan2(t.y - b.y, t.x - b.x); let da = ta - a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const turn = (b.homing >= 2 ? 6 : 3.2) * dt; const na = a + clamp(da, -turn, turn); const s = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * s; b.vy = Math.sin(na) * s; }
    }
    if (b.kind === 'toss') b.spin += dt * 18;
    if (b.orbit || b.boomer || b.frac > 0) { legBullet(b, dt); if (b.dead) return; }
    if (b.helix) synBullet(b, dt);
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life <= 0) { bulletEnd(b); return; }
    if (b.x < 0 || b.y < 0 || b.x > WORLD || b.y > WORLD) { b.dead = true; return; }
    if (b.phase === 'phase' && !b.phased && ((G.walls.length && hitWall(b.x, b.y)) || G.obstacles.some(o => !o.dead && dist2(b.x, b.y, o.x, o.y) < o.r * o.r))) { b.phased = true; synN('phase'); }
    if (!b.phase) for (const o of G.obstacles) if (!o.dead && dist2(b.x, b.y, o.x, o.y) < o.r * o.r) { if (o.breakable) breakCrate(o); if (!synBounceObs(b, o)) bulletEnd(b); break; }
    if (!b.dead && G.walls.length && !b.phase && hitWall(b.x, b.y) && !synBounceWall(b, dt)) bulletEnd(b);
    if (G.hub && !b.dead && (b.x < HUB.x0 || b.x > HUB.x1 || b.y < HUB.y0 || b.y > HUB.y1)) bulletEnd(b);
    if (b.dead || b.fuse) return; // fused bombs only go off when their timer runs out
    near(b.x, b.y, b.r + 40, e => {
      if (b.hit.includes(e) || e.under) return;
      if (dist2(b.x, b.y, e.x, e.y) > (e.r + b.r) ** 2) return;
      bulletHit(b, e);
      if (b.dead) return false;
    });
  }
}
function bulletEnd(b) {
  if (b.dead) return; b.dead = true;
  synOnEnd(b);
  if (b.kind === 'hole') { legVortex(b); return; }
  if (b.splash > 0 && (b.kind === 'rocket' || b.kind === 'gyro' || b.kind === 'nade' || b.kind === 'toss')) {
    explode(b.x, b.y, b.splash, b.dmg * (b.kind === 'gyro' ? .6 : 1), b.kind === 'toss' ? (b.elemResolved || 'explosive') : 'explosive', b);
    if (b.family) for (let i = 0; i < 3; i++) throwGun(b.gun, stats(b.gun), b.x, b.y, i / 3 * Math.PI * 2 + rnd(), .4, 1);
    if (b.kind === 'toss' && b.up && b.up.tossco6 && !b.after) G.bullets.push({ ...b, dead: false, hit: [], vx: 0, vy: 0, life: .45, after: true, fuse: true, family: false, dmg: b.dmg * .7 }); // Aftershock
  }
}
function bulletHit(b, e) {
  b.hit.push(e);
  const crit = rnd() < b.crit, up = b.up || {};
  let dmg = b.dmg * (crit ? b.critDmg : 1);
  if (b.kind === 'toss' || b.kind === 'nade' || b.kind === 'rocket' || b.kind === 'hole') { bulletEnd(b); return; }
  if (crit && up.gravewood6 && e.hp < e.maxHp * .5) dmg *= 2; // Undertaker
  if (up.shotgun6 && dist2(e.x, e.y, P.x, P.y) < 190 * 190) dmg *= 1.6; // Point Blank
  if (up.blastwerk3 && b.kind === 'gyro') dmg *= 1.5; // Shaped Charge
  if (crit && up.pistol6) b.bounce = Math.max(b.bounce, 1); // Trick Shot
  const elem = b.elemResolved;
  hurtEnemy(e, dmg, elem, { crit, b });
  synOnHit(b, e, crit, dmg);
  if (crit) AU.crit();
  else AU.hit();
  e.kx += b.vx / (b.spd || 1) * (b.kind === 'slug' ? 140 : 40) / (e.boss ? 8 : 1);
  e.ky += b.vy / (b.spd || 1) * (b.kind === 'slug' ? 140 : 40) / (e.boss ? 8 : 1);
  if (elem && elem !== 'explosive' && rnd() < b.elemChance) applyElem(e, elem, dmg, b);
  if (up.dravek3 && b.burst && !e.dead) { e.slowT = Math.max(e.slowT, 1); e.slow = Math.max(e.slow || 0, .3); } // Covering Fire
  if (b.kind === 'gyro' && b.splash > 0) explode(b.x, b.y, b.splash, dmg * .6, 'explosive', b);
  addFx({ kind: 'spark', x: b.x, y: b.y, t: 0, life: .15, col: crit ? '#ffe14a' : '#fff', a: Math.atan2(b.vy, b.vx) });
  if (b.bounce > 0) {
    const n = nearestEnemy(b.x, b.y, 280, b.hit);
    if (n) { b.bounce--; const a = Math.atan2(n.y - b.y, n.x - b.x), s = Math.hypot(b.vx, b.vy); b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; b.life = Math.max(b.life, .5); return; }
  }
  if (b.pierce > 0) { b.pierce--; return; }
  b.dead = true;
  if (b.kind === 'gyro') return;
}

// ---------------- enemy AI ----------------
function updateEnemies(dt) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    e.t += dt; e.flash -= dt; e.atkCd -= dt; e.stT -= dt;
    // status
    if (e.slowT > 0) e.slowT -= dt;
    if (e.slagT > 0) e.slagT -= dt;
    if (e.statusT > 0) e.statusT -= dt;
    e.dotT -= dt;
    if (e.dotT <= 0) {
      e.dotT = .33;
      if (e.burn) { hurtEnemy(e, e.burn.dps * .33, 'fire', { dot: true }); e.burn.t -= .33; if (e.burn.t <= 0) e.burn = null; }
      if (!e.dead && e.corr) { hurtEnemy(e, e.corr.dps * .33, 'corrosive', { dot: true }); e.corr.t -= .33; if (e.corr.t <= 0) e.corr = null; }
      if (e.dead) continue;
    }
    if (e.maxShield > 0 && e.shield < e.maxShield) { e.shT -= dt; if (e.shT <= 0) e.shield = Math.min(e.maxShield, e.shield + e.maxShield * .25 * dt); }
    if (e.dummy) continue;
    const tgt = e.tgt = enemyTarget(e);
    if (tgt !== P) asPlayer(tgt, () => stepEnemyAny(e, dt)); else stepEnemyAny(e, dt);
  }
  G.enemies = G.enemies.filter(e => !e.dead);
}
// the player this enemy is after: the nearest one still in the stage (with one player, always them)
function enemyTarget(e) {
  if (G.players.length === 1) return G.players[0];
  return coopTarget(e); // co-op: whoever hurt it lately, else the nearest player standing (coop.js)
}
// one step of an enemy, with P as its target
function stepEnemyAny(e, dt) {
  {
    if (e.nest) { nestUpdate(e, dt); return; }
    if (e.boss) { updateBoss(e, dt); return; }
    const dec = anyDecoys() ? legDecoyFor(e) : G.supplyOn ? supplyTargetFor(e) : null;
    if (dec) { // Smoke & Mirrors decoy or a supply crate (v18): this enemy goes after it instead of you
      const px = P.x, py = P.y, pvx = P.vx, pvy = P.vy;
      P.x = dec.x; P.y = dec.y; P.vx = 0; P.vy = 0; G.decoyTarget = dec;
      stepEnemy(e, dt);
      P.x = px; P.y = py; P.vx = pvx; P.vy = pvy; G.decoyTarget = null;
    } else stepEnemy(e, dt);
  }
}
// v18: between waves, stragglers far off-screen stop hunting you and mill about where they are,
// until you come close, hit them or the next wave rolls in. That makes the quiet stretches actually quiet.
function loseInterest(e, d, dt) {
  const W = G.pace, quiet = W && (W.phase === 'clear' || W.phase === 'calm') && !(G.boss && !G.boss.dead);
  if (!quiet || e.rush || e.mission || e.wanted || G.decoyTarget) { e.idle = false; return false; }
  if (G.players.length > 1) d = closestPlayerDist(e.x, e.y); // co-op: far from everyone, not just its target
  if (e.idle) { if (d < 700 || e.flash > 0) e.idle = false; }
  else if (d > 1100 && !onScreen(e.x, e.y, 60)) { e.idle = true; e.hx = e.x; e.hy = e.y; e.wT = 0; }
  if (!e.idle) return false;
  e.wT -= dt;
  if (e.wT <= 0) { e.wT = 1.5 + rnd() * 2.5; const a = rnd() * Math.PI * 2; e.wx = clamp(e.hx + Math.cos(a) * 150, 40, WORLD - 40); e.wy = clamp(e.hy + Math.sin(a) * 150, 40, WORLD - 40); }
  const wx = e.wx - e.x, wy = e.wy - e.y, wl = Math.hypot(wx, wy) || 1, sp = wl > 10 ? e.speed * .3 : 0;
  e.x += (wx / wl * sp + e.kx) * dt; e.y += (wy / wl * sp + e.ky) * dt;
  e.kx *= Math.pow(.02, dt); e.ky *= Math.pow(.02, dt);
  pushOut(e);
  return true;
}
function stepEnemy(e, dt) {
  if (e.wanted && wantedRoam(e, dt)) return;
  {
    const sp = e.speed * (e.slowT > 0 ? 1 - e.slow : 1);
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (loseInterest(e, d, dt)) return;
    // line of sight, and a way around walls (through doors, around corners)
    e.navT = (e.navT || 0) - dt;
    if (e.navT <= 0) { e.navT = .2 + rnd() * .12; e.wp = G.blds.length ? navTarget(e, P.x, P.y) : null; e.los = !e.wp && losClear(e.x, e.y, P.x, P.y); }
    const m = { x: 0, y: 0 };
    if (e.ai === 'melee') aiMelee(e, dt, d, dx, dy, m, sp);
    else if (e.ai === 'brute') aiBrute(e, dt, d, dx, dy, m, sp);
    else if (e.ai === 'boomer') {
      if (e.primed && !(e.fuse > 0)) e.fuse = .12;
      if (e.fuse > 0) { e.fuse -= dt; if (e.fuse <= 0) { boomerBlast(e); return; } }
      else { approachSurround(e, dt, d, m); if (d < e.r + P.r + 22) e.fuse = .55; }
    } else if (e.ai === 'ranged') aiRanged(e, dt, d, dx, dy, m);
    else if (e.ai === 'armed') aiArmed(e, dt, d, dx, dy, m);
    if (e.wp && e.st !== 'lunge') { const wx = e.wp.x - e.x, wy = e.wp.y - e.y, wl = Math.hypot(wx, wy) || 1; m.x = wx / wl; m.y = wy / wl; }
    // separation so they don't stack into one blob
    near(e.x, e.y, e.r * 2 + 4, o => {
      if (o === e) return;
      const ox = e.x - o.x, oy = e.y - o.y, dd = ox * ox + oy * oy, rr = e.r + o.r;
      if (dd < rr * rr && dd > .01) { const k = (rr - Math.sqrt(dd)) / rr * .5; m.x += ox / rr * k * 3; m.y += oy / rr * k * 3; }
    });
    e.x += (m.x * sp + e.kx) * dt; e.y += (m.y * sp + e.ky) * dt;
    e.kx *= Math.pow(.02, dt); e.ky *= Math.pow(.02, dt);
    pushOut(e);
  }
}
// head for a spot around the player (each enemy has its own angle), so packs surround instead of queueing
function approachSurround(e, dt, d, m, ring = 95) {
  e.oa += dt * .35 * e.strafe;
  let tx = P.x, ty = P.y;
  if (d > ring + 50) { tx = P.x + Math.cos(e.oa) * ring; ty = P.y + Math.sin(e.oa) * ring; }
  const ddx = tx - e.x, ddy = ty - e.y, dl = Math.hypot(ddx, ddy) || 1;
  m.x = ddx / dl; m.y = ddy / dl;
}
// melee: surround → telegraphed wind-up → lunge (only the lunge hurts) → recover
function aiMelee(e, dt, d, dx, dy, m, sp) {
  const bruiser = e.id === 'bruiser', rat = e.id === 'rat', bz = !!e.berserk;
  const reach = e.r + P.r + (bruiser ? 170 : rat ? 70 : bz ? 110 : 85);
  switch (e.st) {
    case 'approach':
      approachSurround(e, dt, d, m, bz ? 30 : 95);
      if (d < reach && e.atkCd <= 0 && !e.wp) { e.st = 'windup'; e.stT = bruiser ? .7 : rat ? .25 : bz ? .3 : .42; e.la = Math.atan2(dy, dx); }
      break;
    case 'windup':
      e.la = Math.atan2(dy, dx); m.x = dx / d * .12; m.y = dy / d * .12;
      if (e.stT <= 0) { e.st = 'lunge'; e.stT = bruiser ? .55 : .2; e.hit = false; }
      break;
    case 'lunge': {
      const ls = bruiser ? 440 : Math.max(380, e.speed * 3.4);
      e.x += Math.cos(e.la) * ls * dt; e.y += Math.sin(e.la) * ls * dt;
      if (!e.hit && dist2(e.x, e.y, P.x, P.y) < (e.r + P.r) ** 2) { e.hit = true; hurtPlayer(e.dmg * (bruiser ? 1.6 : 1), e.affix, bruiser || e.elite); }
      if (e.stT <= 0) { e.st = 'recover'; e.stT = rat ? .7 : bruiser ? .8 : bz ? .3 : .5; e.atkCd = (bz ? .5 : 1) + rnd() * .7; }
      break;
    }
    case 'recover':
      if (rat) { m.x = -dx / d; m.y = -dy / d; } else { m.x = dx / d * .25; m.y = dy / d * .25; }
      if (e.stT <= 0) e.st = 'approach';
      break;
  }
}
function keepRange(e, dt, d, dx, dy, m, lo, hi) {
  if (d > hi) { approachSurround(e, dt, d, m, (lo + hi) / 2); }
  else if (d < lo) { m.x = -dx / d; m.y = -dy / d; }
  else { m.x = -dy / d * e.strafe * .8; m.y = dx / d * e.strafe * .8; if (rnd() < dt * .35) e.strafe *= -1; }
}
function leadAngle(e, spd) {
  const d = Math.hypot(P.x - e.x, P.y - e.y), t = d / spd * .6;
  return Math.atan2(P.y + (P.vy || 0) * t - e.y, P.x + (P.vx || 0) * t - e.x);
}
// gunners and shieldbots: keep distance, telegraph, then burst
function aiRanged(e, dt, d, dx, dy, m) {
  if (e.cover) aiCover(e, dt, d, dx, dy, m, 220, 360);
  else keepRange(e, dt, d, dx, dy, m, e.pushy ? 120 : 220, e.pushy ? 210 : 330);
  if (e.burst > 0) {
    e.burstT -= dt;
    if (e.burstT <= 0) { e.burst--; e.burstT = .14; const a = leadAngle(e, 240); const n = e.id === 'shieldbot' ? 3 : 1; for (let i = 0; i < n; i++) eBullet(e.x, e.y, a + (i - (n - 1) / 2) * .18, 240, e.dmg, 5, { aff: e.affix }); }
    return;
  }
  e.shootCd -= dt * (e.pushy ? 1.35 : 1); e.aiming = e.shootCd < .35 && d < 560 && e.los;
  if (e.shootCd <= 0 && d < 560) { if (!e.los) { e.shootCd = 0; return; } e.burst = e.id === 'shieldbot' ? 2 : 3; e.burstT = 0; e.shootCd = 2.3 + rnd() * .9; }
}
// take cover behind the nearest solid thing, lean out to shoot, duck back
function findCover(e, lo, hi) {
  let best = null, bd = 1e18;
  for (const o of G.obstacles) {
    if (o.dead || o.low || o.r < 22) continue;
    const de = dist2(o.x, o.y, e.x, e.y); if (de > 460 * 460 || de > bd) continue;
    const dp = Math.sqrt(dist2(o.x, o.y, P.x, P.y)); if (dp < lo - 40 || dp > hi + 170) continue;
    bd = de; best = o;
  }
  return best;
}
function aiCover(e, dt, d, dx, dy, m, lo, hi) {
  e.cvT = (e.cvT || 0) - dt;
  if (e.cvT <= 0 || (e.cv && (e.cv.dead || dist2(e.cv.x, e.cv.y, P.x, P.y) < 170 * 170))) { e.cv = findCover(e, lo, hi); e.cvT = 2 + rnd() * 1.5; }
  const o = e.cv;
  if (!o) { keepRange(e, dt, d, dx, dy, m, lo, hi); return; }
  const ox = o.x - P.x, oy = o.y - P.y, ol = Math.hypot(ox, oy) || 1, k = o.r + e.r + 4;
  let tx = o.x + ox / ol * k, ty = o.y + oy / ol * k;
  e.peek = e.shootCd < .7 || e.burst > 0 || e.aiming;
  if (e.peek) { const s = (o.r + e.r + 8) * e.strafe; tx += -oy / ol * s; ty += ox / ol * s; }
  const ddx = tx - e.x, ddy = ty - e.y, dl = Math.hypot(ddx, ddy);
  if (dl > 6) { m.x = ddx / dl; m.y = ddy / dl; }
  e.inCover = dl < 14 && !e.peek;
}
// the square robot: keeps its distance and lobs slow heavy shots; get too close and it tackles you
function aiBrute(e, dt, d, dx, dy, m, sp) {
  if (e.st === 'windup' || e.st === 'lunge' || e.st === 'recover') { aiMelee(e, dt, d, dx, dy, m, sp); return; }
  e.st = 'approach';
  if (d < e.r + P.r + 150 && e.atkCd <= 0 && !e.wp) { e.st = 'windup'; e.stT = .6; e.la = Math.atan2(dy, dx); e.aiming = false; return; }
  keepRange(e, dt, d, dx, dy, m, 240, 360); m.x *= .85; m.y *= .85;
  e.shootCd -= dt;
  e.aiming = e.shootCd < .6 && e.los && d < 640;
  if (e.shootCd > 0) return;
  if (!e.los || d > 640) { e.shootCd = .3; return; }
  const a = leadAngle(e, 230), n = e.elite ? 3 : 1;
  for (let i = 0; i < n; i++) eBullet(e.x + Math.cos(a) * (e.r + 6), e.y + Math.sin(a) * (e.r + 6), a + (i - (n - 1) / 2) * .22, 230, e.dmg * .75, 9, { aff: e.affix, col: '#ffd23f' });
  addFx({ kind: 'flash', x: e.x + Math.cos(a) * (e.r + 6), y: e.y + Math.sin(a) * (e.r + 6), a, t: 0, life: .08, col: '#ffd23f', big: true });
  e.shootCd = 2.8 + rnd() * 1.2; AU.shot('launcher', 'blastwerk');
}
// scavs carrying a gun fight like that gun: pistol taps, SMG sprays, shotgun closes in, sniper lasers then fires
function aiArmed(e, dt, d, dx, dy, m) {
  const A = e.ag;
  if (e.burst > 0) {
    m.x = 0; m.y = 0; e.burstT -= dt;
    if (e.burstT <= 0) {
      e.burst--; e.burstT = A.gap;
      const base = A.laser ? e.lockA : leadAngle(e, A.spd);
      const mx2 = e.x + Math.cos(base) * (e.r + 10), my2 = e.y + Math.sin(base) * (e.r + 10);
      for (let i = 0; i < A.pellets; i++) {
        const a = base + (A.pellets > 1 ? (i / (A.pellets - 1) - .5) * A.spread : (rnd() - .5) * A.spread);
        if (A.rocket) eBullet(mx2, my2, a, A.spd, e.dmg * 1.4, 8, { aff: e.affix, rocket: true, blast: 60, homing: .6, life: 4 });
        else eBullet(mx2, my2, a, A.spd * (A.pellets > 1 ? .85 + rnd() * .3 : 1), e.dmg * (A.heavy ? 1.8 : 1), A.laser ? 4 : 5, { aff: e.affix, heavy: A.heavy, col: e.bcol, slug: A.laser });
      }
      addFx({ kind: 'flash', x: mx2, y: my2, a: base, t: 0, life: .06, col: e.bcol || '#ffb070', big: A.pellets > 1 || A.laser });
    }
    if (e.burst <= 0) e.aiming = false;
    return;
  }
  if (e.cover) aiCover(e, dt, d, dx, dy, m, A.range[0], A.range[1]);
  else keepRange(e, dt, d, dx, dy, m, A.range[0], A.range[1]);
  if (e.aiming) {
    e.aimT -= dt; m.x *= .2; m.y *= .2;
    if (!A.laser) e.lockA = Math.atan2(dy, dx);
    if (e.aimT <= 0) { e.burst = A.shots; e.burstT = 0; e.shootCd = A.cd + rnd() * .8; }
    return;
  }
  e.shootCd -= dt;
  if (e.shootCd <= 0 && d < A.range[1] + 140) { if (!e.los) { e.shootCd = 0; return; } e.aiming = true; e.aimT = A.tele; e.lockA = leadAngle(e, A.spd); }
}
// boomers blow up their friends too; fire or explosives set them off early
function boomerBlast(e) {
  if (e.blown) return; e.blown = true;
  if (!e.dead) { if (!e.primed) e.gold = Math.ceil(e.gold * .5); killEnemy(e); }
  explode(e.x, e.y, 80, e.maxHp * 2.5, 'explosive', null, { noChain: true });
  for (const p of G.players) if (!p.out && dist2(e.x, e.y, p.x, p.y) < (80 + p.r) ** 2) asPlayer(p, () => hurtPlayer(e.dmg, null, true));
}
function pushOut(e) {
  for (const o of G.obstacles) {
    const dx = e.x - o.x, dy = e.y - o.y, rr = o.r + e.r, dd = dx * dx + dy * dy;
    if (dd < rr * rr) { const d = Math.sqrt(dd) || 1; e.x = o.x + dx / d * rr; e.y = o.y + dy / d * rr; }
  }
  if (G.walls && G.walls.length) pushOutWalls(e);
  const Bd = G.bounds;
  if (Bd) { e.x = clamp(e.x, Bd.x0 + e.r, Bd.x1 - e.r); e.y = clamp(e.y, Bd.y0 + e.r, Bd.y1 - e.r); }
  else { e.x = clamp(e.x, e.r, WORLD - e.r); e.y = clamp(e.y, e.r, WORLD - e.r); }
}
function eBullet(x, y, a, spd, dmg, r, extra = {}) {
  G.ebullets.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, r, life: 3.2, ...extra });
}
function updateEBullets(dt) {
  for (const b of G.ebullets) {
    b.life -= dt;
    if (b.homing) { const T = nearestPlayer(b.x, b.y), a = Math.atan2(b.vy, b.vx), ta = Math.atan2(T.y - b.y, T.x - b.x); let da = ta - a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; const na = a + clamp(da, -b.homing * dt, b.homing * dt), s = Math.hypot(b.vx, b.vy); b.vx = Math.cos(na) * s; b.vy = Math.sin(na) * s; }
    if (b.bomb) { b.t = (b.t || 0) + dt; const k = Math.min(1, b.t / b.fly); b.x = lerp(b.sx, b.tx, k); b.y = lerp(b.sy, b.ty, k); if (k >= 1) { b.life = 0; } }
    else { b.x += b.vx * dt; b.y += b.vy * dt; }
    if (b.life <= 0) { if (b.pool) G.hazards.push({ x: b.x, y: b.y, r: b.blast, t: 0, life: 5 }); else if (b.blast) enemyBlast(b); b.dead = true; continue; }
    if (!b.bomb) for (const o of G.obstacles) if (!o.dead && dist2(b.x, b.y, o.x, o.y) < o.r * o.r) { if (o.breakable) breakCrate(o); if (o.kind === 'supply') supplyHit(o.m, b.heavy ? 2 : 1); if (b.blast) enemyBlast(b); b.dead = true; break; }
    if (!b.bomb && !b.dead && G.walls.length && hitWall(b.x, b.y)) { if (b.blast) enemyBlast(b); b.dead = true; }
    if (b.dead) continue;
    if (!b.bomb) for (const p of G.players) {
      if (p.out || p.down || dist2(b.x, b.y, p.x, p.y) >= (b.r + p.r - 3) ** 2) continue;
      if (b.blast) enemyBlast(b); else asPlayer(p, () => hurtPlayer(b.dmg, b.aff, b.heavy));
      b.dead = true; break;
    }
  }
  G.ebullets = G.ebullets.filter(b => !b.dead);
}
function enemyBlast(b) {
  addFx({ kind: 'boom', x: b.x, y: b.y, R: b.blast, t: 0, life: .35, col: '#ff6a2b' }); AU.boom(.8);
  for (const p of G.players) if (!p.out && dist2(b.x, b.y, p.x, p.y) < (b.blast + p.r) ** 2) asPlayer(p, () => hurtPlayer(b.dmg, null, true));
  const sm = G.supplyOn; if (sm && dist2(b.x, b.y, sm.x, sm.y) < (b.blast + SUPPLY_R) ** 2) supplyHit(sm, 2);
}

// ---------------- boss ----------------
function summonBoss() {
  const def = bossForStage();
  const d = diffNow(), lv = enemyLevelF(), hpS = Math.pow(LEVEL_GROWTH, lv - 1) * (1 + .15 * (G.stage - 1));
  const a = rnd() * Math.PI * 2;
  const e = {
    id: def.id, D: def, boss: true, x: G.portal.x + Math.cos(a) * 160, y: G.portal.y + Math.sin(a) * 160, r: def.r, hp: def.hp * hpS * 2, shield: def.shield * hpS * 2, // bosses got twice as tough (v11)
    speed: def.speed, dmg: 14 * Math.pow(1.08, lv - 1), hpType: def.hpType, ai: 'boss', atkCd: 0, slow: 0, slowT: 0, burn: null, corr: null, slagT: 0, statusT: 0, dotT: 0, flash: 0,
    kx: 0, ky: 0, shT: 0, t: 0, gold: 0, xp: 60, mode: 'idle', atkT: 2, mt: 0, ai_i: 0, spin: 0, alpha: 1,
  };
  if (coop()) { const k = bossPlayers(); e.hp *= k; e.shield *= k; } // co-op: × players standing (RoR2's teleporter bosses)
  e.maxHp = e.hp; e.maxShield = e.shield;
  bossSetup(e);
  G.enemies.push(e); G.boss = e; G.portal.state = 'boss'; for (const p of G.players) p.bossHit = false;
  AU.boss(); UI.banner(def.name, def.title, true);
  G.cam.shake = 12;
}
function updateBoss(e, dt) {
  const def = e.D, dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1;
  const enr = e.hp < e.maxHp * .4 ? 1.35 : 1; // enrage
  e.mt += dt;
  const sp = def.speed * (e.slowT > 0 ? 1 - e.slow * .5 : 1);
  const melee = () => { if (d < e.r + P.r && e.atkCd <= 0) { hurtPlayer(e.dmg * 1.6, null, true); e.atkCd = .7; } };
  bossPhase(e); // phase changes interrupt whatever the boss is doing
  if (!bossAttack(e, dt, dx, dy, d)) switch (e.mode) {
    case 'idle':
      if (d > 170) { e.x += dx / d * sp * dt; e.y += dy / d * sp * dt; }
      e.atkT -= dt * enr;
      if (e.atkT <= 0) { e.mode = def.attacks[e.ai_i % def.attacks.length]; e.ai_i++; e.mt = 0; e.n = 0; e.cda = Math.atan2(dy, dx); }
      melee();
      break;
    case 'charge':
      if (e.mt < .7) { e.cda = Math.atan2(dy, dx); e.tele = 1; }
      else if (e.mt < 1.45) { e.tele = 0; e.x += Math.cos(e.cda) * 560 * dt; e.y += Math.sin(e.cda) * 560 * dt; if (d < e.r + P.r + 4 && e.atkCd <= 0) { hurtPlayer(e.dmg * 2, null, true); e.atkCd = .6; } }
      else { e.mode = 'idle'; e.atkT = 1.3; }
      break;
    case 'ring':
      if (e.n < 2 && e.mt > e.n * .45) { const k = 18; for (let i = 0; i < k; i++) eBullet(e.x, e.y, i / k * Math.PI * 2 + e.n * .17, 170, e.dmg, 7); e.n++; AU.shot('shotgun'); }
      if (e.mt > 1.1) { e.mode = 'idle'; e.atkT = 1.5; }
      break;
    case 'summon':
      if (e.n === 0) { const room = Math.min(6, capRoom()); for (let i = 0; i < room; i++) { const a = i / 6 * Math.PI * 2; spawnEnemy(i % 2 ? 'scav' : 'rat', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70); } e.n = 1; addFx({ kind: 'ring', x: e.x, y: e.y, r: 20, R: 120, t: 0, life: .4, col: def.col }); }
      if (e.mt > .8) { e.mode = 'idle'; e.atkT = 2; }
      break;
    case 'spiral':
      e.spin += dt * 4.2;
      if (e.mt > e.n * .075) { eBullet(e.x, e.y, e.spin, 165, e.dmg * .8, 6); eBullet(e.x, e.y, e.spin + Math.PI, 165, e.dmg * .8, 6); e.n++; }
      if (e.mt > 2.3) { e.mode = 'idle'; e.atkT = 1.4; }
      break;
    case 'rockets':
      if (e.n < 3 && e.mt > e.n * .3) { eBullet(e.x, e.y, Math.atan2(dy, dx) + (e.n - 1) * .7, 175, e.dmg * 1.4, 8, { homing: 1.9, blast: 55, life: 4, rocket: true }); e.n++; AU.shot('launcher'); }
      if (e.mt > 1.4) { e.mode = 'idle'; e.atkT = 1.6; }
      break;
    case 'blink':
      if (e.mt < .35) e.alpha = 1 - e.mt / .35;
      else if (e.n === 0) { const a = rnd() * Math.PI * 2; e.x = clamp(P.x + Math.cos(a) * 240, 60, WORLD - 60); e.y = clamp(P.y + Math.sin(a) * 240, 60, WORLD - 60); pushOut(e); e.n = 1; addFx({ kind: 'poof', x: e.x, y: e.y, t: 0, life: .4, col: def.col }); }
      else if (e.mt < .7) e.alpha = (e.mt - .35) / .35;
      else { e.alpha = 1; e.mode = 'shotgun'; e.mt = 0; e.n = 0; }
      break;
    case 'shotgun':
      if (e.n < 2 && e.mt > e.n * .4) { const a0 = Math.atan2(dy, dx); for (let i = 0; i < 9; i++) eBullet(e.x, e.y, a0 + (i - 4) * .1, 240, e.dmg, 6); e.n++; AU.shot('shotgun'); }
      if (e.mt > 1) { e.mode = 'idle'; e.atkT = 1.4; }
      break;
    case 'gunbombs':
      if (e.n < 4 && e.mt > e.n * .2) { const tx = P.x + (rnd() - .5) * 220, ty = P.y + (rnd() - .5) * 220; G.ebullets.push({ x: e.x, y: e.y, sx: e.x, sy: e.y, tx, ty, fly: 1.05, bomb: true, blast: 70, dmg: e.dmg * 1.5, r: 8, life: 9, vx: 0, vy: 0, spin: rnd() * 6 }); e.n++; }
      if (e.mt > 1.6) { e.mode = 'idle'; e.atkT = 1.4; }
      break;
  }
  e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.pow(.02, dt); e.ky *= Math.pow(.02, dt);
  pushOut(e);
}
function bossDied(e) {
  G.stats.bosses++;
  bossDrops(e);
  dropGems(e.x, e.y, e.D.final ? 5 : 3);
  G.portal.state = 'open';
  addFx({ kind: 'boom', x: e.x, y: e.y, R: 160, t: 0, life: .6, col: '#ffcf3a' }); G.cam.shake = 16; AU.boom(2);
  const L = luckNow(), lv = itemLevel();
  forLooters(() => { // co-op: a boss gun each, and each player's own 5% legendary roll
    dropLoot(makeGun({ level: lv, luck: L, pool: 'boss' }), e.x, e.y, 1.6);
    // 5% boss legendary, so stage 1 legendaries stay rare
    if (rnd() < .05) { dropLoot(makeGun({ level: lv, rarity: 4 }), e.x, e.y, 1.6); UI.toast('Something legendary hit the floor...', 'tip', 6000); }
  });
  // a heart container only for a boss fight with no damage taken (armor counts)
  if (G.hearts) for (const p of G.players) if (!p.out) asPlayer(p, () => { // each player who took no damage gets one
    if (!G.bossHit && !P.down) { P.maxHearts += 2; P.hearts = Math.min(P.maxHearts, P.hearts + 2); addText(P.x, P.y - 40, 'FLAWLESS! +1 HEART CONTAINER', '#ff6a7a', 1.4); UI.toast('Flawless boss kill: +1 heart container', 'tip', 6000); }
    else UI.toast('You took damage in the boss fight, so no heart container this time', 'bad', 6000);
  });
  const gold = Math.round(2 * GOLD_K * diffNow() * 25);
  for (let i = 0; i < 14; i++) G.pickups.push({ kind: 'gold', v: Math.round(gold / 14), x: e.x, y: e.y, vx: (rnd() - .5) * 420, vy: (rnd() - .5) * 420, t: 0 });
  if (e.D.final) UI.banner('THE CITY IS YOURS', 'The Kingpin is down.', false);
  else UI.banner('BOSS DOWN', 'The portal is open. Loot up, then step in.', false);
  AU.portal();
}

// ---------------- player ----------------
function hurtPlayer(dmg, aff, heavy) {
  if (G.decoyTarget) { if (G.decoyTarget.supply) supplyHit(G.decoyTarget.supply, heavy || aff === 'blazing' ? 2 : 1); else G.decoyTarget.t = Math.min(G.decoyTarget.life, G.decoyTarget.t + .4); return; }
  if (P.dashT > 0 || P.inv > 0 || G.god || !worldOn() || P.down || P.out) return;
  if (P === ME && G.state !== 'play') UI.menuHit(); // co-op: hit while in a menu, the menu flashes red
  if (G.hearts) {
    // a hit costs half a heart (heavy hits a full heart), then long i-frames
    P.inv = 1.1; P.flash = .35; if (P === ME) { G.hitstop = .08; G.cam.shake = 12; }
    near(P.x, P.y, 110, o => { if (o.boss) return; const dx = o.x - P.x, dy = o.y - P.y, dl = Math.hypot(dx, dy) || 1; o.kx += dx / dl * 380; o.ky += dy / dl * 380; });
    if (aff === 'glacial') P.slowT = 1.6;
    if (G.boss && !G.boss.dead) G.bossHit = true;
    if (P.armor > 0) { P.armor--; AU.shield(); addText(P.x, P.y - 30, 'ARMOR BROKE', '#7cc4ff', 1.1); return; }
    P.hearts -= heavy || aff === 'blazing' ? 2 : 1; AU.hurt();
    if (P.hearts <= 0) { P.hearts = 0; playerFell(); }
    return;
  }
  P.inv = .12; P.shDelay = 3; P.flash = .2;
  if (aff === 'blazing') P.burn = { dps: dmg * .3, t: 3 };
  if (aff === 'glacial') P.slowT = 1.6;
  if (P.shield > 0) { const s = Math.min(P.shield, dmg); P.shield -= s; dmg -= s; if (P.shield <= 0) AU.shield(); }
  P.hp -= dmg; AU.hurt();
  if (P === ME) G.cam.shake = Math.min(12, G.cam.shake + 5);
  if (P.hp <= 0) { P.hp = 0; playerFell(); }
}
function updatePlayer(dt) {
  const k = input.keys;
  let mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
  let my = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
  const ml = Math.hypot(mx, my); if (ml) { mx /= ml; my /= ml; }
  P.moving = ml > 0;
  P.focus = input.rdown;
  P.aim = Math.atan2(input.wy - P.y, input.wx - P.x);
  const g = curGun(), S = g ? stats(g) : null;
  let spd = 235 * (P.focus ? .62 : 1) * (1 + (S ? S.move : 0)) * (P.slowT > 0 ? .6 : 1);
  P.dashCd -= dt; P.inv -= dt; P.flash -= dt; P.slowT -= dt;
  if (P.burn && !G.hearts) {
    P.burn.t -= dt;
    if (!G.god) { let d = P.burn.dps * dt; const s = Math.min(P.shield, d); P.shield -= s; d -= s; P.hp -= d; P.shDelay = Math.max(P.shDelay, 1); }
    if (P.burn.t <= 0) P.burn = null;
    if (P.hp <= 0) { P.hp = 0; playerFell(); return; }
  }
  if (P.dashT > 0) {
    P.dashT -= dt;
    P.x += P.dx * 1050 * dt; P.y += P.dy * 1050 * dt;
    if (rnd() < .7) addFx({ kind: 'ghost', x: P.x, y: P.y, t: 0, life: .2 });
    for (const o of G.obstacles) if (o.breakable && !o.dead && dist2(o.x, o.y, P.x, P.y) < (o.r + P.r + 8) ** 2) breakCrate(o);
    if (S && S.fx.bayonet) near(P.x, P.y, P.r + 30, e => { if (P.dashHit.includes(e) || dist2(P.x, P.y, e.x, e.y) > (P.r + e.r + 6) ** 2) return; P.dashHit.push(e); hurtEnemy(e, S.dmg * S.pellets * P.dmgMult * 3, null, { crit: true, b: { fx: S.fx, gun: g, brand: g.brand, tier: S.tier } }); addFx({ kind: 'slash', x: e.x, y: e.y, a: Math.atan2(P.dy, P.dx), t: 0, life: .2 }); });
  } else {
    P.vx = mx * spd; P.vy = my * spd;
    P.x += P.vx * dt; P.y += P.vy * dt;
    if ((input.keys.Space || input.keys.ShiftLeft) && P.dashCd <= 0) {
      if (ml) { P.dx = mx; P.dy = my; } else { P.dx = Math.cos(P.aim); P.dy = Math.sin(P.aim); }
      P.dashT = .16; P.dashCd = 1; P.dashHit = []; AU.dash(); legOnDash(g, S); synOnDash(g, S);
    }
  }
  if (P.moving) P.step += dt * 10;
  pushOut(P);
  P.shDelay -= dt;
  if (!G.hearts && P.shDelay <= 0 && P.shield < P.maxShield) P.shield = Math.min(P.maxShield, P.shield + P.maxShield * .45 * dt);
}

// ---------------- pickups / loot ----------------
function updatePickups(dt) {
  for (const p of G.pickups) {
    const q = p.own || nearestPlayer(p.x, p.y); // co-op: your ammo and hearts only come to you
    if (q && (q.down || q.out)) continue;
    if (q === P) pickupStep(p, dt); else asPlayer(q, () => pickupStep(p, dt));
  }
  G.pickups = G.pickups.filter(p => !p.dead);
  updateLoot(dt);
}
function pickupStep(p, dt) {
  {
    p.t += dt;
    const d = Math.hypot(P.x - p.x, P.y - p.y) || 1;
    const full = (p.kind === 'ammo' && G.ammo[p.at] >= G.ammoMax[p.at]) || (p.kind === 'heal' && (G.hearts ? P.hearts >= P.maxHearts : P.hp >= P.maxHp));
    const mag = p.kind === 'ammo' ? 300 : p.kind === 'gem' ? 260 : 170;
    if (p.t > .3 && d < mag && !full) { const s = 650 * Math.max(0, 1 - d / (mag + 30)) + 220; p.vx = (P.x - p.x) / d * s; p.vy = (P.y - p.y) / d * s; }
    else { p.vx *= Math.pow(.05, dt); p.vy *= Math.pow(.05, dt); }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (d < P.r + 8 && p.t > .2 && !full) {
      p.dead = true;
      if (p.kind === 'ammo') { G.ammo[p.at] = Math.min(G.ammoMax[p.at], G.ammo[p.at] + p.v); addText(P.x, P.y - 22, '+' + p.v + ' ' + AMMO[p.at].label, AMMO[p.at].col, .9); AU.coin(); }
      if (p.kind === 'gold') { if (coop()) shareGold(p.v); else G.gold += p.v; G.stats.gold += p.v; AU.coin(); } // co-op: everyone gets it
      else if (p.kind === 'gem') { if (coop()) shareGems(p.v); else G.gems += p.v; G.stats.gems += p.v; addText(P.x, P.y - 26, '+' + p.v + ' GEM', '#c991ff', 1.1); AU.loot(3); asPlayer(ME, () => UI.gemFx(p.v)); }
      else if (p.kind === 'heal') { if (G.hearts) { P.hearts = Math.min(P.maxHearts, P.hearts + 1); addText(P.x, P.y - 24, '+½ HEART', '#ff6a7a'); } else { P.hp = Math.min(P.maxHp, P.hp + P.maxHp * .1); addText(P.x, P.y - 24, '+HP', '#6dff8a'); } }
    }
  }
}
function updateLoot(dt) {
  for (const L of G.loot) {
    L.t += dt;
    if (L.vz || L.z > 0) { L.z += L.vz * dt; L.vz -= 900 * dt; if (L.z <= 0) { L.z = 0; L.vz = 0; } }
    L.x += L.vx * dt; L.y += L.vy * dt; L.vx *= Math.pow(.1, dt); L.vy *= Math.pow(.1, dt);
    pushOut({ get x() { return L.x; }, set x(v) { L.x = v; }, get y() { return L.y; }, set y(v) { L.y = v; }, r: 10 });
  }
  G.loot = G.loot.filter(l => !l.dead);
}

// ---------------- interaction ----------------
function findInteract() {
  if (P.down || P.out) return null;
  if (G.players.length > 1) { const q = downedNear(P.x, P.y); if (q) return { kind: 'revive', q }; }
  let best = null, bd = 1e12;
  const consider = (d, max, obj) => { if (d < max * max && d < bd) { bd = d; best = obj; } };
  if (G.hub) { for (const L of G.loot) if (!L.dead && L.t > .35 && canTake(L, P)) consider(dist2(L.x, L.y, P.x, P.y) * .6, 58, { kind: 'loot', L }); for (const s of G.stations) consider(dist2(s.x, s.y, P.x, P.y), s.r, { kind: 'station', s }); return best; }
  for (const L of G.loot) if (!L.dead && L.t > .35 && canTake(L, P)) consider(dist2(L.x, L.y, P.x, P.y), 58, { kind: 'loot', L });
  for (const l of G.lootables) if (!l.open && dist2(l.x, l.y, P.x, P.y) < 60 * 60 && !wallBetween(P.x, P.y, l.x, l.y)) consider(dist2(l.x, l.y, P.x, P.y), 60, { kind: 'lootable', l });
  for (const m of G.missions) {
    if (m.type === 'bounty' && m.state === 'idle') consider(dist2(m.x, m.y, P.x, P.y), 85, { kind: 'beacon', m });
    if (m.type === 'supply' && m.state === 'idle') consider(dist2(m.x, m.y, P.x, P.y), 80, { kind: 'flare', m });
    if (m.type === 'data' && m.state === 'idle') consider(dist2(m.x, m.y, P.x, P.y), 80, { kind: 'terminal', m });
    if (m.type === 'vault' && (m.state === 'idle' || (m.state === 'crack' && G.vaultUI !== m))) consider(dist2(m.x, m.y, P.x, P.y) * .5, 120, { kind: 'vault', m });
  }
  for (const ch of G.chests) {
    if (ch.open) continue;
    if (ch.kind === 'fence') { for (const o of ch.offers) if (!o.gone) consider(dist2(o.x, o.y, P.x, P.y), 70, { kind: 'offer', ch, o }); continue; }
    consider(dist2(ch.x, ch.y, P.x, P.y), 70, { kind: 'chest', ch });
  }
  if (G.portal.state !== 'boss') { const pd = Math.sqrt(dist2(G.portal.x, G.portal.y, P.x, P.y)); if (pd < 90) consider(Math.max(0, pd - 40) ** 2, 90, { kind: 'portal' }); }
  return best;
}
// E: tap to take loot, hold on a gun to equip it right away
function interactDown() {
  const it = findInteract(); if (!it) return;
  if (it.kind === 'revive') return; // holding E does it (updateRevive)
  if (it.kind === 'loot') { G.eHold = { L: it.L, t: 0, done: false }; return; }
  if (it.kind === 'station') { if (it.s.kind === 'exit') tryLeaveHub(); else UI.openStation(it.s.kind); return; }
  if (it.kind === 'lootable') { openLootable(it.l); return; }
  if (it.kind === 'beacon') { pressBeacon(it.m); return; }
  if (it.kind === 'flare') { callSupply(it.m); return; }
  if (it.kind === 'terminal') { pressTerminal(it.m); return; }
  if (it.kind === 'vault') { vaultPress(it.m); return; }
  if (it.kind === 'chest') openChest(it.ch);
  else if (it.kind === 'offer') buyOffer(it.ch, it.o);
  else if (it.kind === 'portal') {
    if (G.portal.state === 'idle') summonBoss();
    else if (G.portal.state === 'open') tryLeave();
  }
}
function interactUp() {
  const h = G.eHold; G.eHold = null;
  if (!h || h.done || h.L.dead || G.state !== 'play') return;
  collectLoot(h.L);
}
function updateHold(dt) {
  const h = G.eHold; if (!h) return;
  if (h.L.dead || dist2(h.L.x, h.L.y, P.x, P.y) > 95 * 95) { G.eHold = null; return; }
  if (h.done) return;
  h.t += dt;
  if (h.t >= .45 && h.L.item.kind === 'gun') { h.done = true; equipLoot(h.L); }
}
function doInteract() { interactDown(); interactUp(); }
function tryLeave() {
  const left = G.loot.filter(l => !l.dead).length;
  if (left && G.time - G.leaveWarn > 4) {
    G.leaveWarn = G.time;
    UI.toast(`${left} item${left > 1 ? 's are' : ' is'} still on the ground. Press E again to leave without ${left > 1 ? 'them' : 'it'}.`, 'bad', 5000);
    return;
  }
  enterPortal();
}
function enterPortal() {
  G.loot = []; G.eHold = null;
  AU.portal();
  for (const p of G.players) { p.hp = p.maxHp; p.shield = p.maxShield; }
  startHub(); // walk around the hideout between stages
}
function nextStage() { G.stage++; startStage(); }

function gameOver() {
  if (G.players.length > 1) UI.showScreen(null); // co-op: you may be in a menu when the last of you goes down
  G.state = 'gameover';
  UI.gameOver();
}

// ---------------- fx ----------------
function addFx(f) { if (G.fx.length < 500) G.fx.push(f); }
function addText(x, y, s, col, size = 1) { if (G.texts.length > 140) G.texts.shift(); G.texts.push({ x, y, s, col, size, t: 0, vy: -50 - rnd() * 20, vx: (rnd() - .5) * 30 }); }
function updateFx(dt) {
  for (const f of G.fx) f.t += dt;
  G.fx = G.fx.filter(f => f.t < f.life);
  for (const t of G.texts) { t.t += dt; t.y += t.vy * dt; t.x += t.vx * dt; t.vy *= Math.pow(.15, dt); }
  G.texts = G.texts.filter(t => t.t < .8);
  G.cam.shake = Math.max(0, G.cam.shake - dt * 30);
}

// ---------------- first-stage hints ----------------
const HINTS = [[1.5, 'Explore. The portal is hidden somewhere on the map, and the minimap only shows where you have been. Gun crates are free; press E to open, E again to take. Hold E on a gun to equip it.'], [24, 'Walk into buildings: lockers and boxes inside hold gold, ammo, health and sometimes gems. Shoot or dash into supply crates to break them.'], [44, 'Optional missions show up under your hearts once you find them. They pay out gems and better guns.'], [75, 'Colored rings mark elites. Each one resists an element, so keep a second gun with a different element.'], [16, 'Hold right mouse to focus: tighter aim and more crits. Space dashes.'], [34, 'Found parts wait in your bin. You can only bolt them on at the Hideout, after the boss.'], [60, 'Gold is for the Hideout: ammo, healing, gems and the fence stalls. Press E at the portal when you are ready for the boss.'], [110, 'Health bar colors: red is flesh (fire hurts it most), yellow is armor (corrosive), blue is shield (shock).'], [95, 'Enemy level rises with time. Guns drop at the enemy level, and a gun that falls 3+ levels behind shows in red.'], [130, 'Melee enemies flash red before they lunge. Dash through, or step aside.']];
function hints() {
  if (G.stage !== 1) return;
  if (G.limitedAmmo && G.stageTime >= 8 && G.stageTime - G.dt0 < 8) UI.toast('Ammo is limited and nothing in a stage drops it. Each weapon type has its own reserve, shown next to your magazine. Restock at Boomtown Ammo in the Hideout.', 'tip', 10000);
  for (const h of HINTS) if (G.stageTime >= h[0] && G.stageTime - G.dt0 < h[0]) UI.toast(h[1], 'tip', 9000);
}

// ---------------- main update ----------------
function update(dt) {
  G.time += dt;
  if (!worldOn()) return; // solo: menus pause the game; co-op: nothing pauses it (coop.js)
  if (G.hitstop > 0) { G.hitstop -= dt; updateFx(dt * .2); return; }
  if (!G.hub) { G.runTime += dt; G.stageTime += dt; G.dt0 = dt; hints(); }
  LOCAL_INPUT.wx = G.cam.x + (LOCAL_INPUT.mx - VW / 2) / ZOOM; LOCAL_INPUT.wy = G.cam.y + (LOCAL_INPUT.my - VH / 2) / ZOOM;
  gridBuild();
  for (const p of G.players) { // each player moves and shoots with their own input, in turn
    if (p.out) continue;
    if (p.down) { asPlayer(p, () => updateDowned(dt)); if (!worldOn()) return; continue; }
    const idle = inMenu(p) ? menuInput(p) : null; // in a menu: stand still, keep your aim, don't fire
    asOwner(p, () => { if (p.think && !idle) p.think(dt); updatePlayer(dt); updateHold(dt); updateRevive(dt); updateGun(dt); }, idle);
    if (!worldOn()) return;
  }
  let chrono = false;
  for (const p of G.players) if (!p.out && !p.down && asPlayer(p, () => legChrono(dt))) chrono = true;
  chronoSlow(dt, chrono);
  updateBullets(dt);
  gridBuild();
  updateEnemies(dt * G.slow);
  updateEBullets(dt * G.slow);
  for (const p of G.players) if (!p.out) asOwner(p, () => { legUpdate(dt); synUpdate(dt); });
  legWorld(dt);
  spawnTick(dt);
  updateWanted();
  updateHazards(dt * G.slow);
  updateVictory(dt);
  if (G.hub) hubUpdate(dt);
  updatePickups(dt);
  for (const p of G.players) if (!p.out && !p.down) dropFor(p, () => ammoSafety(dt)); // the pity box is yours
  missionTick(dt);
  for (const p of G.players) if (!p.out && !p.down) asOwner(p, () => curseUpdate(dt));
  if (G.obsDirty) { G.obstacles = G.obstacles.filter(o => !o.dead); G.obsDirty = false; }
  G.fogT = (G.fogT || 0) - dt; if (G.fogT <= 0 && !G.hub) { G.fogT = .1; fogReveal(); }
  G.dtR = dt;
  updateFx(dt);
  G.portal.t += dt;
  for (const ch of G.chests) ch.t += dt;
  // camera: follows the player at this keyboard, with slight aim lead
  const C = camTarget(), lx = C.x + (LOCAL_INPUT.wx - C.x) * .12, ly = C.y + (LOCAL_INPUT.wy - C.y) * .12; // you, or a teammate while you're out
  G.cam.x += (lx - G.cam.x) * Math.min(1, dt * 8); G.cam.y += (ly - G.cam.y) * Math.min(1, dt * 8);
  for (const p of G.players) p.input.clicked = false;
}

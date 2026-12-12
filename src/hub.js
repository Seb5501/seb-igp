// ============================================================
// THE HIDEOUT: a walkable rest stop between stages.
// Shops you walk up to, a test range, your lockup and the van out.
// ============================================================
const HUB = { x0: 800, y0: 1000, x1: 2400, y1: 2150 };
const HUB_BIOME = { name: 'The Hideout', ground: '#34322e', speck: '#403d37', dark: '#26241f', prop: '#5a5448', propHi: '#7a7262', hub: true };

// the people who run the place
const STORES = {
  ammo: {
    name: 'Boomtown Ammo', owner: 'Big Bertha', role: 'ammo dealer', col: '#e8c33a', tabs: [['ammo', 'Ammo']],
    sign: 'BOOMTOWN AMMO', look: { skin: '#c98d5e', shirt: '#4e6b2a', hat: '#c7352b', hair: '#1f1712', extra: 'bandolier' },
    quips: ['BULLETS! Get your BULLETS!', 'Every round hand-counted. Twice. Okay, once.', "You can't shoot what you can't afford, sweetie.", 'I sleep on a bed of rockets. Great for the back.', 'Empty mag? Empty life. Buy something.', 'Two-for-one on shells! Kidding. Full price.'],
  },
  medic: {
    name: "Doc Stitches' Clinic", owner: 'Doc Stitches', role: 'back-alley medic', col: '#ff5b5b', tabs: [['medic', 'Clinic']],
    sign: 'DOC STITCHES · CLINIC', look: { skin: '#e9d2b8', shirt: '#eef2f3', hat: null, hair: '#8a8f99', extra: 'mirror' },
    quips: ['Hold still. Or don\'t. It\'s your blood.', 'No refunds on organs.', 'Hearts are expensive. You keep losing yours.', "I'm a real doctor. Of something.", 'Deep breaths. In. Out. Now pay.', 'That one will scar. Wear it proudly.'],
  },
  gems: {
    name: "Madame Violet's Parlor", owner: 'Madame Violet', role: 'gem tuner', col: '#b36bff', tabs: [['gems', 'Tuning']],
    sign: 'MADAME VIOLET', look: { skin: '#d9a98a', shirt: '#5b2a8f', hat: '#7a3dc8', hair: '#141018', extra: 'orb' },
    quips: ['The gems whisper. They say: pick a side.', 'Gold for gems? Of course. Gems for gold? Never.', 'One brand. One barrel. One destiny.', 'Bring me purple and I bring you power.', 'I see a shotgun in your future. Or a pistol. Mostly purple.', 'Elites and bosses carry gems. Take them. They will not mind. They are dead.'],
  },
  fparts: {
    name: "Nico's Parts Stall", owner: 'Nine-Finger Nico', role: 'parts fence', col: '#3ad1c4', tabs: [['fparts', 'Parts']],
    sign: 'NICO · PARTS', look: { skin: '#d9a98a', shirt: '#1f4f4a', hat: '#3ad1c4', hair: '#2a1a10', extra: 'mustache' },
    quips: ['Every part genuine. Genuinely stolen.', "Don't ask about the other finger.", 'Fresh off a truck. The truck is also for sale.', 'No receipts. No regrets. Some regrets.', 'I sell. Rusty bolts. Everybody wins.', 'Want different stock? I got cousins with more trucks.'],
  },
  fguns: {
    name: "Lady Lux's Gun Rack", owner: 'Lady Lux', role: 'gun fence', col: '#ff6fb1', tabs: [['fguns', 'Guns']],
    sign: 'LUX · HOT GUNS', look: { skin: '#c98d5e', shirt: '#5a1f3f', hat: '#ff6fb1', hair: '#f3e0c0', extra: 'shades' },
    quips: ['Pre-owned. Pre-loved. Pre-fired.', 'Every one of these has a story. Most end badly.', 'Serial numbers? Never heard of them, darling.', 'Try it on the range. Then pay me.', 'I only sell to people I like. Today I like gold.', 'That one used to belong to a cop. Long story.'],
  },
  lockup: { name: 'Your Lockup', owner: null, role: 'storage', col: '#9aa3ad', tabs: [['lockup', 'Lockup']], quips: [] },
  upcycle: { name: 'The Upcycler', owner: null, role: 'machine', sub: 'Four in, one better out. Free.', col: '#4fd6b5', tabs: [['upcycle', 'Upcycler']],
    quips: ['FOUR IN. ONE OUT. NO REFUNDS.', '*whirr* ...HUNGRY.', 'FEED ME. JUNK PREFERRED.', '*clunk* Cycle ready.', 'Warranty void if opened.', 'Contains 0% legal parts.'] },
  exit: { name: 'The Van', owner: 'Wheels', role: 'driver', col: '#5ff2ff', tabs: [], quips: ['Engine\'s warm. Say the word.', 'Seatbelts are for people with plans.', 'Next stop: trouble.'] },
};
const HUB_BUILDINGS = [
  { kind: 'ammo', x: 1320, y: 1030, w: 280, h: 230 },
  { kind: 'medic', x: 1680, y: 1030, w: 280, h: 230 },
  { kind: 'gems', x: 2040, y: 1020, w: 300, h: 240 },
];
// open-air fence stalls: one for parts, one for guns (in the market corner, top left)
const HUB_STALLS = [
  { kind: 'fparts', x: 860, y: 1150, w: 200, h: 78 },
  { kind: 'fguns', x: 1090, y: 1150, w: 200, h: 78 },
];

// ---------------- gems + focus upgrades ----------------
const UP_COST = [2, 3, 4, 5, 6, 7]; // gems for rank 1..6
const UP_MAX = 6, UP_PERK_RANKS = [3, 6]; // perks at rank 3 and at the top rank
const UP_BRAND = {
  scrapjaw: { k: 'mag', v: .08, txt: '+8% magazine size' },
  dravek: { k: 'crit', v: .02, txt: '+2% crit chance' },
  helix: { k: 'spread', v: -.06, txt: '6% tighter spread' },
  gravewood: { k: 'critDmg', v: .12, txt: '+12% crit damage' },
  aetherion: { k: 'elemDmg', v: .08, txt: '+8% element damage' },
  tossco: { k: 'reload', v: .06, txt: '6% faster reloads' },
  blastwerk: { k: 'splash', v: .08, txt: '+8% blast radius' },
  zavod: { k: 'rate', v: .05, txt: '+5% fire rate' },
};
const UP_TYPE = {
  pistol: { k: 'crit', v: .02, txt: '+2% crit chance' },
  smg: { k: 'mag', v: .08, txt: '+8% magazine size' },
  ar: { k: 'rate', v: .04, txt: '+4% fire rate' },
  shotgun: { k: 'spread', v: -.06, txt: '6% tighter spread' },
  sniper: { k: 'critDmg', v: .15, txt: '+15% crit damage' },
  launcher: { k: 'splash', v: .08, txt: '+8% blast radius' },
};
// every brand and gun type unlocks its own perk at rank 3 and rank 6, built around what that brand or type does
const UP_PERKS = {
  brand: {
    scrapjaw:  { 3: ['Quick Feed', 'Reloads 30% faster'], 6: ['Scrap Bolt', 'Every 8th shot is a heavy bolt: triple damage, pierces 2 enemies'] },
    dravek:    { 3: ['Covering Fire', 'Burst hits slow enemies by 30%'], 6: ['Kill Order', '+20% crit chance while focusing'] },
    helix:     { 3: ['Steady State', 'Accuracy stays locked for 1.5 s after you stop firing'], 6: ['Perfect Lock', '+30% damage at full accuracy'] },
    gravewood: { 3: ['Quick Hands', 'Reloads 40% faster'], 6: ['Undertaker', 'Crits on enemies under half health deal double damage'] },
    aetherion: { 3: ['Lingering Charge', 'Element effects last twice as long'], 6: ['Overload', 'Enemies suffering 2+ elements take +40% damage from you'] },
    tossco:    { 3: ['Fast Hands', 'Your next gun appears 35% faster after a throw'], 6: ['Aftershock', 'Thrown guns blow up a second time'] },
    blastwerk: { 3: ['Shaped Charge', 'Direct hits deal +50% damage'], 6: ['Cluster Munitions', 'Explosions scatter 3 bomblets'] },
    zavod:     { 3: ['Warm Barrels', 'Spin never drops below half'], 6: ['Endless Belt', 'At full spin, 1 in 3 shots costs no ammo'] },
  },
  type: {
    pistol:   { 3: ['Double Tap', '1 in 4 shots fires a second bullet'], 6: ['Trick Shot', 'Crits ricochet to the nearest enemy'] },
    smg:      { 3: ['Lead Storm', '+20% fire rate'], 6: ['Shredder', 'Each hit makes that enemy take +4% more from you, up to +40%'] },
    ar:       { 3: ['Trained Eye', '35% tighter spread'], 6: ['Armor Piercing', 'Bullets pierce one more enemy and deal +30% to armor'] },
    shotgun:  { 3: ['Buckshot', '+2 pellets per shot'], 6: ['Point Blank', '+60% damage to enemies right next to you'] },
    sniper:   { 3: ['Marksman', '+12% crit chance'], 6: ['Overpenetration', 'Shots go through every enemy in a line'] },
    launcher: { 3: ['Big Payload', '+35% blast radius'], 6: ['Twin Tubes', '1 in 3 shots fires a second rocket'] },
  },
};
function upPerk(cat, id, rank) { const t = UP_PERKS[cat][id]; return t && t[rank] ? t[rank] : null; }
function trackName(cat, id) { return cat === 'brand' ? BRANDS[id].name + ' Tuning' : TYPES[id].name + ' Mastery'; }
function trackRank(cat, id) { return (G.ups && G.ups[cat][id]) || 0; }
function upCost(cat, id) { const r = trackRank(cat, id); return r >= UP_MAX ? null : UP_COST[r]; }
function rankText(cat, id, rank) {
  const U = cat === 'brand' ? UP_BRAND[id] : UP_TYPE[id], who = cat === 'brand' ? BRANDS[id].name + ' guns' : TYPES[id].name + 's';
  const lines = [`${who}: +${cat === 'brand' ? 6 : 4}% damage, ${U.txt}`];
  const pk = upPerk(cat, id, rank); if (pk) lines.push('Perk: ' + pk.join(': '));
  return lines;
}
function upgradeMods(g) {
  if (!G.ups || !G.ups.brand) return null;
  const rb = G.ups.brand[g.brand] || 0, rt = G.ups.type[g.type] || 0;
  if (!rb && !rt) return null;
  const sum = {};
  if (rb) { const u = UP_BRAND[g.brand]; sum[u.k] = (sum[u.k] || 0) + u.v * rb; }
  if (rt) { const u = UP_TYPE[g.type]; sum[u.k] = (sum[u.k] || 0) + u.v * rt; }
  // perks: flags like up.zavod3, up.sniper6 (the stat ones are added straight into the sum here)
  const up = {};
  if (rb >= 3) up[g.brand + '3'] = true; if (rb >= 6) up[g.brand + '6'] = true;
  if (rt >= 3) up[g.type + '3'] = true; if (rt >= 6) up[g.type + '6'] = true;
  const add = (k, v) => { sum[k] = (sum[k] || 0) + v; };
  if (up.scrapjaw3) add('reload', .3); if (up.gravewood3) add('reload', .4); if (up.tossco3) add('reload', .35);
  if (up.smg3) add('rate', .2); if (up.ar3) add('spread', -.35); if (up.ar6) add('pierce', 1);
  if (up.shotgun3) add('pellets', 2); if (up.sniper3) add('crit', .12); if (up.sniper6) add('pierce', 99); if (up.launcher3) add('splash', .35);
  return { sum, dmg: (1 + .06 * rb) * (1 + .04 * rt), up, rb, rt };
}
function buyUpgrade(cat, id) {
  const c = upCost(cat, id); if (c == null || G.gems < c) return false;
  G.gems -= c;
  G.ups[cat][id] = trackRank(cat, id) + 1;
  const r = G.ups[cat][id];
  G.upVer++;
  return r;
}
function genGemOffers() {
  const all = [...BRAND_IDS.map(id => ({ cat: 'brand', id })), ...TYPE_IDS.map(id => ({ cat: 'type', id }))].filter(t => trackRank(t.cat, t.id) < UP_MAX);
  const own = { brand: new Set(), type: new Set() };
  for (const g of [...G.loadout, ...G.stash]) if (g) { own.brand.add(g.brand); own.type.add(g.type); }
  const w = t => 1 + (trackRank(t.cat, t.id) > 0 ? 6 : 0) + (own[t.cat].has(t.id) ? 3 : 0); // lean toward what you already use
  const out = [];
  const take = list => { list = list.filter(x => !out.some(o => o.cat === x.cat && o.id === x.id)); if (list.length) out.push(list[windex(list.map(w))]); };
  take(all.filter(t => t.cat === 'brand'));
  take(all.filter(t => t.cat === 'type'));
  const foc = all.filter(t => trackRank(t.cat, t.id) > 0 && !out.some(o => o.cat === t.cat && o.id === t.id));
  take(foc.length ? foc : all);
  while (out.length < 3 && out.length < all.length) take(all);
  G.gemOffers = out;
}
function gemGoldPrice() { return Math.round(55 * costScale() * Math.pow(1.35, UI.bench.gemBuys || 0)); }
function dropGems(x, y, n) {
  for (let i = 0; i < n; i++) G.pickups.push({ kind: 'gem', v: 1, x, y, vx: (rnd() - .5) * 260, vy: (rnd() - .5) * 260, t: 0 });
}

// ---------------- the hideout world ----------------
function startHub() {
  G.hub = true; G.state = 'play'; G.blds = []; G.lootables = []; G.missions = []; G.fog = null;
  G.enemies = []; G.bullets = []; G.ebullets = []; G.pickups = []; G.loot = []; G.hubFloor = null; G.supplyOn = null; G.alarm = null; G.vaultUI = null; G.fx = []; G.texts = []; G.boss = null; G.hazards = []; G.wanted = null; G.chests = [];
  G.leaveWarn = -99;
  rejoinAll(); // down or out: back with 1 heart
  for (const p of G.players) asPlayer(p, () => { G.eHold = null; legReset(); });
  genHub();
  G.players.forEach((p, i) => asPlayer(p, () => {
    const o = seatOffset(i);
    P.x = 1600 + o.x; P.y = 1960 + o.y; P.dashT = 0; P.inv = 1; P.burn = null; P.slowT = 0;
    for (const g of G.loadout) if (g) { g.reloadT = 0; g.cool = 0; g.burstLeft = 0; g.spin = 0; g.conv = 0; }
  }));
  G.cam.x = ME.x; G.cam.y = ME.y - 120;
  G.quips = {}; for (const k in STORES) if (STORES[k].quips.length) G.quips[k] = pick(STORES[k].quips);
  for (const p of G.players) asPlayer(p, () => UI.hubRefresh()); // each player's own stall stock for this visit
  makeGroundPattern();
  UI.banner('THE HIDEOUT', 'Stage ' + G.stage + ' cleared · rest up, rebuild, restock');
  if (!G.hubSeen) { G.hubSeen = true; UI.toast('Tab: rebuild your guns. E at a shop. Ammo is free on the range. The van leaves when you\'re ready.', 'tip', 9000); }
}
function genHub() {
  G.biome = HUB_BIOME; G.obstacles = []; G.walls = []; G.stations = []; G.bounds = HUB;
  for (const b of HUB_BUILDINGS) {
    G.walls.push({ ...b, kind: 'building', store: b.kind });
    G.stations.push({ kind: b.kind, x: b.x + b.w / 2, y: b.y + b.h + 36, r: 85, b });
  }
  // the range: fenced lane on the left
  for (const b of HUB_STALLS) {
    G.walls.push({ ...b, kind: 'stall', store: b.kind });
    G.stations.push({ kind: b.kind, x: b.x + b.w / 2, y: b.y + b.h + 36, r: 85, b });
  }
  G.walls.push({ kind: 'fence', x: 810, y: 1400, w: 420, h: 12 }, { kind: 'fence', x: 1222, y: 1400, w: 12, h: 120 }, { kind: 'fence', x: 1222, y: 2010, w: 12, h: 140 });
  // lockup, couch, van
  G.walls.push({ kind: 'lockup', x: 1560, y: 1578, w: 80, h: 46 });
  G.stations.push({ kind: 'lockup', x: 1600, y: 1600, r: 85 });
  G.walls.push({ kind: 'couch', x: 1830, y: 1640, w: 150, h: 48 });
  // the Upcycler: right side, halfway down (away from Madame Violet's tent)
  G.walls.push({ kind: 'upcycler', x: 2200, y: 1640, w: 146, h: 96 });
  G.stations.push({ kind: 'upcycle', x: 2273, y: 1792, r: 85 });
  G.walls.push({ kind: 'van', x: 2130, y: 2010, w: 250, h: 116 });
  G.stations.push({ kind: 'exit', x: 2080, y: 2068, r: 95 });
  G.obstacles.push({ x: 2040, y: 1700, r: 18, kind: 'barrel', rot: 0, seed: .3, fire: true });
  for (const [x, y, r, k] of [[1330, 1470, 24, 'crate'], [1292, 1530, 18, 'barrel'], [2350, 1420, 24, 'crate'], [2310, 1475, 18, 'barrel'], [1470, 2095, 22, 'crate'], [1730, 2105, 18, 'tire']]) G.obstacles.push({ x, y, r, kind: k, rot: rnd() * 6, seed: rnd() });
  G.portal = { x: 2250, y: 2068, state: 'hub', t: 0 };
  // practice dummies: one per damage layer, so you can see which elements work on what
  const lv = enemyLevelF();
  [['flesh', 1530], ['armor', 1730], ['shield', 1930]].forEach(([layer, y]) => {
    const e = spawnEnemy('scav', 905, y);
    Object.assign(e, { dummy: layer, hx: 905, hy: y, speed: 0, r: 22, ai: 'none', gold: 0, elite: false, immune: null, gun: null, ag: null, hp: 1e6, maxHp: 1e6, hpType: layer === 'armor' ? 'armor' : 'flesh', shield: 0, maxShield: 0, log: [], dps: 0, total: 0 });
    if (layer === 'shield') { e.maxShield = Math.round(180 * Math.pow(LEVEL_GROWTH, lv - 1)); e.shield = e.maxShield; }
  });
}
function leaveHub() {
  G.hubFloor = null; G.loot = []; // v18: whatever is left on the hideout floor is gone when the van leaves
  G.hub = false; G.walls = []; G.bounds = null; G.stations = [];
  nextStage();
}
function tryLeaveHub() {
  if (G.time - G.leaveWarn > 4) {
    G.leaveWarn = G.time;
    const left = G.loot.filter(l => !l.dead).length;
    UI.toast(`Wheels: "Ready to roll to stage ${G.stage + 1}? Press E again."` + (left ? ` ${left} item${left > 1 ? 's' : ''} on the floor stay${left > 1 ? '' : 's'} behind for good.` : ''), left ? 'bad' : 'tip', 5000);
    return;
  }
  AU.portal(); leaveHub();
}
function hubUpdate(dt) {
  for (const e of G.enemies) if (e.dummy) {
    while (e.log.length && G.time - e.log[0][0] > 3) e.log.shift();
    const span = e.log.length ? Math.max(1, G.time - e.log[0][0]) : 1;
    e.dps = e.log.reduce((s, l) => s + l[1], 0) / span;
    if (e.maxShield && G.time - (e.lastHit || 0) > 2) e.shield = e.maxShield;
    e.kx = 0; e.ky = 0; e.x = e.hx; e.y = e.hy; // black holes can't drag them off the range
  }
}
function dummyHit(e, dealt) { e.log.push([G.time, dealt]); e.total += dealt; e.lastHit = G.time; e.hp = e.maxHp; e.wob = .25; }

// circle vs rectangle push-out (walls only exist in the hideout)
function pushOutRect(e, w) {
  const cx = clamp(e.x, w.x, w.x + w.w), cy = clamp(e.y, w.y, w.y + w.h), dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= e.r * e.r) return;
  if (d2 > .0001) { const d = Math.sqrt(d2); e.x = cx + dx / d * e.r; e.y = cy + dy / d * e.r; return; }
  const l = e.x - w.x, r = w.x + w.w - e.x, t = e.y - w.y, b = w.y + w.h - e.y, m = Math.min(l, r, t, b);
  if (m === l) e.x = w.x - e.r; else if (m === r) e.x = w.x + w.w + e.r; else if (m === t) e.y = w.y - e.r; else e.y = w.y + w.h + e.r;
}
function inWall(x, y) { for (const w of G.walls) if (x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) return w; return null; }

// ---------------- drawing ----------------
function drawNPC(c, kind, x, y, s, t) {
  const L = STORES[kind].look; if (!L) return;
  c.save(); c.translate(x, y + Math.sin(t * 2 + x) * 1.2); c.scale(s, s); c.lineJoin = 'round'; c.lineCap = 'round';
  c.lineWidth = 2.2; c.strokeStyle = '#111';
  // shoulders
  c.fillStyle = L.shirt; c.beginPath(); c.moveTo(-22, 26); c.quadraticCurveTo(-22, 4, 0, 4); c.quadraticCurveTo(22, 4, 22, 26); c.closePath(); c.fill(); c.stroke();
  if (L.extra === 'bandolier') { c.strokeStyle = '#6b4a1c'; c.lineWidth = 4; c.beginPath(); c.moveTo(-16, 8); c.lineTo(14, 26); c.stroke(); c.fillStyle = '#f3c544'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-13 + i * 6.5, 10 + i * 3.6, 1.8, 0, 7); c.fill(); } c.strokeStyle = '#111'; c.lineWidth = 2.2; }
  if (kind === 'medic') { c.strokeStyle = '#c9cfd4'; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, 26); c.stroke(); c.fillStyle = '#e23b3b'; c.fillRect(8, 12, 7, 2.4); c.fillRect(10.3, 9.7, 2.4, 7); c.strokeStyle = '#111'; }
  if (kind === 'chop') { c.fillStyle = '#e8eef0'; c.fillRect(-14, 12, 9, 5); c.fillStyle = '#7a8088'; c.save(); c.translate(15, 18); c.rotate(-.7); c.fillRect(-2, -10, 4, 16); c.beginPath(); c.arc(0, -11, 4.5, 0, 7); c.fill(); c.restore(); }
  // head
  c.fillStyle = L.skin; c.beginPath(); c.arc(0, -8, 12, 0, 7); c.fill(); c.stroke();
  if (L.hair && kind !== 'gems') { c.fillStyle = L.hair; c.beginPath(); c.arc(0, -11, 12, Math.PI * 1.05, Math.PI * 1.95); c.fill(); }
  // eyes
  c.fillStyle = '#111'; c.beginPath(); c.arc(-4.2, -8, 1.7, 0, 7); c.arc(4.2, -8, 1.7, 0, 7); c.fill();
  if (L.extra === 'shades') { c.fillStyle = '#111'; c.fillRect(-9, -11, 7, 4); c.fillRect(2, -11, 7, 4); c.fillRect(-2, -10, 4, 1.5); c.fillStyle = '#ff6fb1'; c.fillRect(-8, -10.5, 2, 1); c.fillRect(3, -10.5, 2, 1); }
  if (L.extra === 'mustache') { c.fillStyle = L.hair; c.beginPath(); c.ellipse(-3.5, -2, 4.5, 2, .2, 0, 7); c.ellipse(3.5, -2, 4.5, 2, -.2, 0, 7); c.fill(); }
  else { c.strokeStyle = '#3a2018'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -3, 3.5, .3, Math.PI - .3); c.stroke(); c.strokeStyle = '#111'; c.lineWidth = 2.2; }
  if (kind === 'medic') { // head mirror + stitches
    c.fillStyle = '#dfe6ea'; c.beginPath(); c.arc(0, -19, 5, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#9fd6ff'; c.beginPath(); c.arc(0, -19, 2.5, 0, 7); c.fill();
    c.strokeStyle = '#8a2b2b'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4, -14); c.lineTo(9, -6); for (let i = 0; i < 3; i++) { c.moveTo(5 + i * 1.6, -12 + i * 2.6 - 1.5); c.lineTo(8 + i * 1.6, -12 + i * 2.6 - 2.5); } c.stroke();
  }
  if (kind === 'chop') { c.fillStyle = L.hat; c.beginPath(); c.arc(0, -12, 12.5, Math.PI, 0); c.fill(); c.stroke(); c.fillRect(-2, -14, 20, 4); c.strokeRect(-2, -14, 20, 4); }
  if (kind === 'fparts') { c.fillStyle = L.hat; c.beginPath(); c.ellipse(0, -18, 15, 4, 0, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.rect(-9, -28, 18, 10); c.fill(); c.stroke(); c.fillStyle = '#111'; c.fillRect(-9, -21, 18, 2.5); }
  if (kind === 'fguns') { c.fillStyle = L.hair; c.beginPath(); c.ellipse(-12, -2, 5, 10, .2, 0, 7); c.ellipse(12, -2, 5, 10, -.2, 0, 7); c.fill(); c.fillStyle = '#ffcf3a'; c.beginPath(); c.arc(-12, 3, 2, 0, 7); c.arc(12, 3, 2, 0, 7); c.fill(); }
  if (kind === 'ammo') { c.fillStyle = L.hat; c.beginPath(); c.arc(0, -12, 12.4, Math.PI, 0); c.fill(); c.stroke(); c.beginPath(); c.moveTo(10, -14); c.lineTo(18, -18); c.lineTo(16, -10); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-5, -17, 1.4, 0, 7); c.arc(2, -19, 1.4, 0, 7); c.fill(); }
  if (kind === 'gems') {
    c.fillStyle = L.hat; c.beginPath(); c.moveTo(-14, -6); c.quadraticCurveTo(-16, -26, 0, -24); c.quadraticCurveTo(16, -26, 14, -6); c.quadraticCurveTo(0, -18, -14, -6); c.fill(); c.stroke();
    c.fillStyle = '#ffcf3a'; c.beginPath(); c.arc(0, -19, 2.8, 0, 7); c.fill(); c.stroke();
    c.save(); c.shadowColor = '#c991ff'; c.shadowBlur = 14; c.fillStyle = '#d9b8ff'; c.beginPath(); c.arc(0, 24, 7 + Math.sin(t * 3) * .8, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#3a1a5a'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 24, 7, 0, 7); c.stroke();
  }
  c.restore();
}
const PORTRAITS = {};
function npcPortrait(kind) {
  if (PORTRAITS[kind]) return PORTRAITS[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d');
  const col = STORES[kind].col;
  const gr = c.createRadialGradient(48, 44, 6, 48, 48, 60); gr.addColorStop(0, shade(col, -.35)); gr.addColorStop(1, '#0d0f12'); c.fillStyle = gr; c.fillRect(0, 0, 96, 96);
  if (kind === 'lockup') { drawLockupChest(c, 48, 56, 1.4, 0); }
  else if (kind === 'upcycle') drawUpcycler(c, 48, 62, .74, .4);
  else drawNPC(c, kind, 48, 52, 1.6, 0);
  return (PORTRAITS[kind] = cv.toDataURL());
}
function drawLockupChest(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 2.5; c.strokeStyle = '#111'; c.lineJoin = 'round';
  c.fillStyle = '#3d4a3a'; c.fillRect(-34, -16, 68, 30); c.strokeRect(-34, -16, 68, 30);
  c.fillStyle = '#4d5d49'; c.fillRect(-34, -26, 68, 12); c.strokeRect(-34, -26, 68, 12);
  c.fillStyle = '#8a8f99'; for (const xx of [-30, 26]) { c.fillRect(xx, -26, 4, 40); }
  c.fillStyle = '#ffcf3a'; c.fillRect(-6, -16, 12, 10); c.strokeRect(-6, -16, 12, 10); c.beginPath(); c.arc(0, -16, 4, Math.PI, 0); c.stroke();
  c.fillStyle = '#e8e2cf'; c.font = 'bold 7px "Chakra Petch", sans-serif'; c.textAlign = 'center'; c.fillText('PROPERTY OF YOU', 0, 9);
  c.restore();
}
// the Upcycler: a hopper on top, four lamps, a spinning gear and a glowing chute
function drawUpcycler(c, x, y, s, t) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.strokeStyle = '#111';
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(-48, -28, 112, 76, 10); c.fill();
  c.lineWidth = 3; c.fillStyle = '#6d747d'; c.beginPath(); c.moveTo(-42, -62); c.lineTo(42, -62); c.lineTo(24, -36); c.lineTo(-24, -36); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#2a2f35'; c.fillRect(-30, -62, 60, 6);
  c.fillStyle = '#3c4f4a'; c.beginPath(); c.roundRect(-56, -37, 112, 74, 8); c.fill(); c.stroke();
  c.save(); c.beginPath(); c.rect(-56, 23, 112, 12); c.clip(); c.fillStyle = '#ffcf3a'; c.fillRect(-56, 23, 112, 12); c.fillStyle = '#1b1b1b';
  for (let i = -70; i < 70; i += 16) { c.beginPath(); c.moveTo(i, 23); c.lineTo(i + 8, 23); c.lineTo(i + 20, 35); c.lineTo(i + 12, 35); c.fill(); }
  c.restore(); c.lineWidth = 2.5; c.strokeRect(-56, 23, 112, 12);
  for (let i = 0; i < 4; i++) { const on = (Math.floor(t * 3) + i) % 4 !== 0; c.fillStyle = on ? '#4fd6b5' : '#1d3a33'; c.beginPath(); c.arc(-42 + i * 13, -22, 4.5, 0, 7); c.fill(); c.lineWidth = 2; c.stroke(); }
  c.save(); c.translate(-24, 4); c.rotate(t * 1.6); c.fillStyle = '#9aa3ad'; c.lineWidth = 2;
  for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.fillRect(-3, -14, 6, 6); }
  c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#3c4f4a'; c.beginPath(); c.arc(0, 0, 3.5, 0, 7); c.fill(); c.restore();
  c.fillStyle = '#161b20'; c.lineWidth = 3; c.beginPath(); c.roundRect(12, -28, 36, 44, 6); c.fill(); c.stroke();
  const gl = .5 + .5 * Math.sin(t * 3); c.fillStyle = `rgba(79,214,181,${.35 + .45 * gl})`; c.fillRect(17, -4, 26, 15);
  c.fillStyle = '#e8e2cf'; c.font = 'bold 10px "Chakra Petch", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('UPCYCLER', 0, -48);
  c.restore();
}
// the Upcycler's rules: the result is one rarity above the average of the four (legendary at most);
// it takes its slot / type / brand after one of the four, picked at random
function upcycleRarity(items) { const avg = items.reduce((t, it) => t + itemRarity(it), 0) / items.length; return Math.min(4, Math.floor(avg + 1e-9) + 1); }
function upcycleOk(it) { return itemRarity(it) <= 3; }
const UPCYCLE_JACKPOT = .1; // 1 in 10: the result jumps one rarity further
function upcycleMake(items, bonus = 0) {
  const r = Math.min(4, upcycleRarity(items) + bonus), tpl = pick(items);
  if (tpl.kind === 'part') return makePart({ rarity: r, slot: tpl.slot, brand: tpl.brand, type: tpl.type || undefined, noCursed: true });
  let g = null;
  for (let k = 0; k < 40; k++) { g = makeGun({ level: itemLevel(), rarity: r, brand: tpl.brand, type: tpl.type, noCursed: true }); if (gunRarity(g) === r) break; }
  return g;
}
function bubble(x, y, text, col) {
  ctx.save(); ctx.font = '600 14px "Chakra Petch", sans-serif';
  const w = Math.min(300, ctx.measureText(text).width + 22), lines = [];
  let line = '';
  for (const word of text.split(' ')) { const tl = line ? line + ' ' + word : word; if (ctx.measureText(tl).width > 270) { lines.push(line); line = word; } else line = tl; }
  lines.push(line);
  const h = 12 + lines.length * 17, bx = x - w / 2, by = y - h;
  ctx.fillStyle = 'rgba(14,16,20,.94)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x + 7, y); ctx.fillStyle = 'rgba(14,16,20,.94)'; ctx.fill();
  ctx.fillStyle = '#f2eee0'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, x, by + 7 + i * 17));
  ctx.restore();
}
function drawBuilding(w) {
  const k = w.store, S = STORES[k], t = G.time, fh = 92, fy = w.y + w.h - fh;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  // drop shadow
  ctx.fillStyle = 'rgba(0,0,0,.35)'; fr(w.x + 8, w.y + 10, w.w, w.h);
  // roof
  const roof = { chop: '#3b3f46', ammo: '#4a4a32', medic: '#5d6266', gems: '#3a1f55' }[k];
  ctx.fillStyle = roof; fr(w.x, w.y, w.w, w.h - fh); ctx.strokeRect(w.x, w.y, w.w, w.h - fh);
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 2;
  if (k === 'gems') { for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#5b2a8f' : '#3a1f55'; fr(w.x + i * w.w / 8, w.y, w.w / 8, w.h - fh); } ctx.fillStyle = '#ffcf3a'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(w.x + i * w.w / 8, w.y + w.h - fh, 3, 0, 7); ctx.fill(); } }
  else for (let yy = w.y + 14; yy < fy - 4; yy += 14) { ctx.beginPath(); ctx.moveTo(w.x + 4, yy); ctx.lineTo(w.x + w.w - 4, yy); ctx.stroke(); }
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
  // facade
  const wall = { chop: '#6b4a2c', ammo: '#6b6a45', medic: '#d9dfe2', gems: '#4a2470' }[k];
  ctx.fillStyle = wall; fr(w.x, fy, w.w, fh); ctx.strokeRect(w.x, fy, w.w, fh);
  if (k === 'medic') { ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1; for (let xx = w.x + 16; xx < w.x + w.w; xx += 16) { ctx.beginPath(); ctx.moveTo(xx, fy); ctx.lineTo(xx, fy + fh); ctx.stroke(); } ctx.strokeStyle = '#111'; ctx.lineWidth = 3; }
  if (k === 'chop') { // roll-up garage door
    ctx.fillStyle = '#7a8088'; fr(w.x + 18, fy + 14, 110, fh - 14); ctx.strokeRect(w.x + 18, fy + 14, 110, fh - 14);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2; for (let yy = fy + 24; yy < fy + fh; yy += 10) { ctx.beginPath(); ctx.moveTo(w.x + 20, yy); ctx.lineTo(w.x + 126, yy); ctx.stroke(); }
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
  }
  // window with the shopkeeper
  const wx = k === 'chop' ? w.x + 170 : w.x + w.w * .2, ww = k === 'chop' ? w.w - 200 : w.w * .6, wy = fy + 14, wh = 56;
  ctx.fillStyle = '#16181c'; fr(wx, wy, ww, wh); ctx.strokeRect(wx, wy, ww, wh);
  ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
  const glow = ctx.createRadialGradient(wx + ww / 2, wy + wh, 4, wx + ww / 2, wy + wh, ww * .7); glow.addColorStop(0, shade(S.col, -.2) + '88'); glow.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = glow; fr(wx, wy, ww, wh);
  // shelves of stock behind the keeper
  ctx.globalAlpha = .55;
  if (k === 'ammo') { for (let i = 0; i < 10; i++) { ctx.fillStyle = ['#e8d27a', '#7adfa8', '#ffb15a', '#ff7a5a'][i % 4]; fr(wx + 8 + i * (ww - 16) / 10, wy + 8, 8, 10); } }
  if (k === 'medic') { for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#ff8a9a' : '#9fd6ff'; fr(wx + 10 + i * (ww - 20) / 7, wy + 9, 9, 13); } }
  if (k === 'chop') { ctx.strokeStyle = '#c0c6cc'; ctx.lineWidth = 3; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(wx + 14 + i * 40, wy + 10); ctx.lineTo(wx + 40 + i * 40, wy + 16); ctx.stroke(); } }
  if (k === 'gems') { for (let i = 0; i < 6; i++) { ctx.fillStyle = '#c991ff'; ctx.beginPath(); const gx = wx + 14 + i * (ww - 28) / 5, gy = wy + 14; ctx.moveTo(gx, gy - 5); ctx.lineTo(gx + 4, gy); ctx.lineTo(gx, gy + 6); ctx.lineTo(gx - 4, gy); ctx.fill(); } }
  ctx.globalAlpha = 1;
  drawNPC(ctx, k, wx + ww / 2, wy + 30, 1.05, t);
  ctx.restore();
  // counter
  ctx.fillStyle = { chop: '#5a3a1f', ammo: '#3f4a22', medic: '#b8c0c6', gems: '#2a1240' }[k]; fr(wx - 8, wy + wh - 4, ww + 16, 14); ctx.strokeRect(wx - 8, wy + wh - 4, ww + 16, 14);
  if (k === 'gems') { ctx.save(); ctx.shadowColor = '#c991ff'; ctx.shadowBlur = 16; ctx.fillStyle = '#d9b8ff'; ctx.beginPath(); ctx.arc(wx + ww / 2 + 46, wy + wh - 6, 7, 0, 7); ctx.fill(); ctx.restore(); }
  // awning
  const stripes = { chop: ['#f08a2b', '#1c1c1c'], ammo: ['#e8c33a', '#2a2a1a'], medic: ['#ff5b5b', '#f4f4f4'], gems: ['#b36bff', '#ffcf3a'] }[k];
  const ax = wx - 14, aw = ww + 28, n = Math.max(6, Math.round(aw / 22));
  for (let i = 0; i < n; i++) { ctx.fillStyle = stripes[i % 2]; fr(ax + i * aw / n, fy - 6, aw / n + .5, 16); }
  ctx.strokeRect(ax, fy - 6, aw, 16);
  for (let i = 0; i < n; i++) { ctx.fillStyle = stripes[i % 2]; ctx.beginPath(); ctx.arc(ax + (i + .5) * aw / n, fy + 10, aw / n / 2, 0, Math.PI); ctx.fill(); }
  // sign on the roof edge
  ctx.font = 'bold 20px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const sw = Math.min(w.w - 30, ctx.measureText(S.sign).width + 34), sx = w.x + w.w / 2 - sw / 2, sy = fy - 50;
  ctx.fillStyle = '#121418'; fr(sx, sy, sw, 34); ctx.strokeStyle = S.col; ctx.lineWidth = 2.5; ctx.strokeRect(sx, sy, sw, 34);
  const flick = k === 'medic' && Math.sin(t * 13) > .93 ? .35 : 1;
  ctx.save(); ctx.globalAlpha = flick; ctx.shadowColor = S.col; ctx.shadowBlur = 12; ctx.fillStyle = S.col; ctx.fillText(S.sign, w.x + w.w / 2, sy + 18); ctx.restore();
  if (k === 'medic') { ctx.save(); ctx.shadowColor = '#ff3b3b'; ctx.shadowBlur = 14; ctx.fillStyle = '#ff3b3b'; fr(w.x + w.w - 46, w.y + 22, 30, 10); fr(w.x + w.w - 36, w.y + 12, 10, 30); ctx.restore(); }
  if (k === 'ammo') { ctx.fillStyle = '#8a6a3e'; for (let i = 0; i < 3; i++) { fr(w.x + 10 + i * 26, fy + fh - 22, 22, 18); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(w.x + 10 + i * 26, fy + fh - 22, 22, 18); } }
  ctx.restore();
}
function drawStall(w) {
  const k = w.store, S = STORES[k], t = G.time, parts = k === 'fparts';
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#111';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; fr(w.x + 8, w.y + 10, w.w, w.h);
  // poles and striped awning
  ctx.fillStyle = '#3a3a40'; fr(w.x + 4, w.y - 60, 6, 84); fr(w.x + w.w - 10, w.y - 60, 6, 84);
  drawNPC(ctx, k, w.x + w.w / 2, w.y + 4, 1.05, t);
  const cols = parts ? ['#3ad1c4', '#123a36'] : ['#ff6fb1', '#3a1228'], n = 9, aw = w.w + 24, ax = w.x - 12;
  for (let i = 0; i < n; i++) { ctx.fillStyle = cols[i % 2]; fr(ax + i * aw / n, w.y - 74, aw / n + .5, 18); }
  ctx.strokeRect(ax, w.y - 74, aw, 18);
  for (let i = 0; i < n; i++) { ctx.fillStyle = cols[i % 2]; ctx.beginPath(); ctx.arc(ax + (i + .5) * aw / n, w.y - 56, aw / n / 2, 0, Math.PI); ctx.fill(); }
  // the table, with this visit's stock laid out on it
  ctx.fillStyle = parts ? '#2a4a46' : '#4a2038'; fr(w.x, w.y + 22, w.w, w.h - 22); ctx.strokeRect(w.x, w.y + 22, w.w, w.h - 22);
  ctx.fillStyle = parts ? '#1b302d' : '#2e1424'; fr(w.x, w.y + 22, w.w, 8);
  ctx.restore();
  const stock = (parts ? UI.bench.fparts : UI.bench.fguns) || [];
  // each item sits in a pool of its rarity's light; rare and better throw a beam up too, so you can spot them from across the room
  stock.forEach((m, i) => {
    if (m.sold) return;
    const sx = w.x + (i + .5) * w.w / stock.length, sy = w.y + 46 + (i % 2) * 6, r = itemRarity(m.it), col = RAR[r].color, pulse = .75 + .25 * Math.sin(t * 3 + i);
    ctx.save();
    const gr = ctx.createRadialGradient(sx, sy, 1, sx, sy, 22); gr.addColorStop(0, col + 'aa'); gr.addColorStop(1, col + '00');
    ctx.globalAlpha = pulse; ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(sx, sy, 22, 14, 0, 0, 7); ctx.fill();
    if (r >= 2) { const bh = 30 + r * 12, lg = ctx.createLinearGradient(sx, sy, sx, sy - bh); lg.addColorStop(0, col + 'aa'); lg.addColorStop(1, col + '00'); ctx.fillStyle = lg; ctx.fillRect(sx - 3, sy - bh, 6, bh); }
    ctx.restore();
    drawItemIcon(m.it, sx, sy, parts ? 22 : 28);
  });
  // sign
  ctx.save(); ctx.font = 'bold 17px "Chakra Petch", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const sw = ctx.measureText(S.sign).width + 28, sx = w.x + w.w / 2 - sw / 2, sy = w.y - 108;
  ctx.fillStyle = '#121418'; fr(sx, sy, sw, 30); ctx.strokeStyle = S.col; ctx.lineWidth = 2.5; ctx.strokeRect(sx, sy, sw, 30);
  ctx.shadowColor = S.col; ctx.shadowBlur = 12; ctx.fillStyle = S.col; ctx.fillText(S.sign, w.x + w.w / 2, sy + 16); ctx.restore();
}
function drawHubFloor() {
  const H = HUB;
  ctx.fillStyle = groundPat || HUB_BIOME.ground; fr(H.x0, H.y0, H.x1 - H.x0, H.y1 - H.y0);
  // painted lot lines
  ctx.save(); ctx.strokeStyle = 'rgba(226,177,60,.25)'; ctx.lineWidth = 5; ctx.setLineDash([26, 18]);
  ctx.beginPath(); ctx.moveTo(1290, 1340); ctx.lineTo(2390, 1340); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  // the range lane
  ctx.fillStyle = '#2a2826'; fr(810, 1412, 412, H.y1 - 1412);
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 3;
  for (const y of [1630, 1830]) { ctx.beginPath(); ctx.moveTo(820, y); ctx.lineTo(1210, y); ctx.stroke(); }
  ctx.strokeStyle = '#e2b13c'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(1120, 1420); ctx.lineTo(1120, 2140); ctx.stroke(); ctx.setLineDash([]);
  ctx.save(); ctx.font = 'bold 22px "Chakra Petch", sans-serif'; ctx.fillStyle = 'rgba(226,177,60,.55)'; ctx.textAlign = 'center'; ctx.translate(1170, 1780); ctx.rotate(-Math.PI / 2); ctx.fillText('THE RANGE · AMMO IS ON THE HOUSE', 0, 0); ctx.restore();
  // perimeter fence
  ctx.save(); ctx.strokeStyle = '#111'; ctx.lineWidth = 18; ctx.strokeRect(H.x0 - 9, H.y0 - 9, H.x1 - H.x0 + 18, H.y1 - H.y0 + 18);
  ctx.strokeStyle = '#6b7078'; ctx.lineWidth = 3; ctx.setLineDash([3, 7]); ctx.strokeRect(H.x0 - 3, H.y0 - 3, H.x1 - H.x0 + 6, H.y1 - H.y0 + 6); ctx.restore();
  // rest corner rug
  ctx.fillStyle = '#5a2a2a'; ctx.beginPath(); ctx.ellipse(1910, 1730, 150, 70, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c98a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(1910, 1730, 136, 60, 0, 0, 7); ctx.stroke();
}
function drawHubProps() {
  const t = G.time;
  for (const w of G.walls) {
    if (w.kind === 'building') drawBuilding(w);
    else if (w.kind === 'stall') drawStall(w);
    else if (w.kind === 'fence') { ctx.fillStyle = '#5c6168'; fr(w.x, w.y, w.w, w.h); ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(w.x, w.y, w.w, w.h); }
    else if (w.kind === 'lockup') drawLockupChest(ctx, w.x + w.w / 2, w.y + w.h / 2 + 4, 1.15, t);
    else if (w.kind === 'upcycler') drawUpcycler(ctx, w.x + w.w / 2, w.y + w.h / 2, 1.3, t);
    else if (w.kind === 'couch') {
      ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = '#111'; ctx.fillStyle = '#7a3b2c'; ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#93503d'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.roundRect(w.x + 8 + i * 46, w.y + 14, 42, 28, 6); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    } else if (w.kind === 'van') {
      ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = '#111';
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.roundRect(w.x + 8, w.y + 10, w.w, w.h, 18); ctx.fill();
      ctx.fillStyle = '#d6d0c0'; ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 18); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b5f7a'; fr(w.x + 70, w.y + 40, w.w - 90, 36);
      ctx.fillStyle = '#1b2a33'; ctx.beginPath(); ctx.roundRect(w.x + 10, w.y + 14, 48, w.h - 28, 8); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 16px "Chakra Petch", sans-serif'; ctx.fillStyle = '#f2eee0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TOTALLY LEGAL', w.x + 70 + (w.w - 90) / 2, w.y + 58);
      ctx.fillStyle = '#ffd23f'; fr(w.x - 4, w.y + 12, 6, 14); fr(w.x - 4, w.y + w.h - 26, 6, 14);
      ctx.restore();
      if (Math.sin(t * 3) > 0) { ctx.save(); ctx.globalAlpha = .35; ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(w.x + w.w + 12, w.y + w.h - 20, 8 + (t * 20 % 10), 0, 7); ctx.fill(); ctx.restore(); }
    }
  }
  // fire barrel flames + string lights over the rest corner
  const fb = G.obstacles.find(o => o.fire);
  if (fb) for (let i = 0; i < 3; i++) { const k = (t * 1.7 + i / 3) % 1; ctx.globalAlpha = (1 - k) * .85; ctx.fillStyle = k < .4 ? '#ffd23f' : '#ff6a2b'; ctx.beginPath(); ctx.arc(fb.x + Math.sin(t * 6 + i * 2) * 5, fb.y - 10 - k * 26, 9 * (1 - k) + 3, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(1760, 1600); ctx.quadraticCurveTo(1910, 1660, 2070, 1600); ctx.stroke();
  for (let i = 0; i <= 10; i++) { const u = i / 10, x = 1760 + 310 * u, y = 1600 + 60 * 4 * u * (1 - u) * .5; ctx.fillStyle = ['#ffcf3a', '#ff5b5b', '#5fb8ff', '#8fe38a'][i % 4]; ctx.globalAlpha = .7 + .3 * Math.sin(t * 4 + i); ctx.beginPath(); ctx.arc(x, y + 4, 3.5, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
}
function drawHubOver() {
  // shopkeepers talk when you walk up
  // only the nearest shopkeeper talks, so neighbours don't talk over each other
  let near = null, nd = 260;
  for (const s of G.stations) { const d = Math.hypot(P.x - s.x, P.y - s.y); if (G.quips[s.kind] && d < nd) { nd = d; near = s; } }
  for (const s of near ? [near] : []) {
    const q = G.quips[s.kind];
    if (s.b) bubble(s.x, s.b.kind === 'fparts' || s.b.kind === 'fguns' ? s.b.y - 130 : s.b.y + s.b.h - 150, q, STORES[s.kind].col);
    else if (s.kind === 'exit') bubble(2255, 2000, q, STORES.exit.col);
    else if (s.kind === 'upcycle') bubble(s.x, 1596, q, STORES.upcycle.col);
  }
}
function drawDummy(e) {
  const t = e.t, wob = Math.max(0, e.wob || 0);
  ctx.save(); ctx.translate(e.x, e.y);
  shadow(0, 16, 22, 8);
  ctx.rotate(Math.sin(t * 40) * wob * .6);
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#111';
  ctx.fillStyle = '#6b4a2c'; fr(-3, 4, 6, 18);
  const body = e.dummy === 'armor' ? '#8a8f99' : '#d9c7a3';
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -2, 17, 20, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -26, 10, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#c7352b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -2, 10, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -2, 4, 0, 7); ctx.stroke();
  if (e.dummy === 'armor') { ctx.strokeStyle = '#4a4f57'; ctx.lineWidth = 2; for (const y of [-12, 0, 10]) { ctx.beginPath(); ctx.moveTo(-14, y); ctx.lineTo(14, y); ctx.stroke(); } }
  if (e.dummy === 'shield' && e.shield > 0) { ctx.globalAlpha = .35 + .25 * (e.shield / e.maxShield); ctx.strokeStyle = '#5fb8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -8, 32, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  if (e.flash > 0) { ctx.globalAlpha = .5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -2, 17, 20, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
  e.wob = wob - 1 / 60;
  // label + live DPS
  ctx.save(); ctx.textAlign = 'center'; ctx.font = 'bold 12px "Chakra Petch", sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
  const lab = e.dummy.toUpperCase() + ' DUMMY', col = e.dummy === 'shield' ? '#5fb8ff' : e.dummy === 'armor' ? '#ffcf3a' : '#ff8a70';
  ctx.strokeText(lab, e.x, e.y + 40); ctx.fillStyle = col; ctx.fillText(lab, e.x, e.y + 40);
  const dps = e.log.length ? 'DPS ' + fmtNum(e.dps) : 'shoot me';
  ctx.font = 'bold 15px "Chakra Petch", sans-serif'; ctx.strokeText(dps, e.x + 70, e.y - 18); ctx.fillStyle = '#f2eee0'; ctx.fillText(dps, e.x + 70, e.y - 18);
  if (e.total > 0) { ctx.font = '12px "Chakra Petch", sans-serif'; ctx.strokeText('total ' + fmtNum(e.total), e.x + 70, e.y); ctx.fillStyle = '#a8a294'; ctx.fillText('total ' + fmtNum(e.total), e.x + 70, e.y); }
  ctx.restore();
}

// ============================================================
// Items: part + gun generation, stat computation, naming
// ============================================================
let UID = 1;
const LEVEL_GROWTH = 1.13; // weapon damage and enemy health both grow 13% per level, so old guns fall behind
const rnd = Math.random;
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function windex(ws) {
  let t = 0; for (const w of ws) t += w;
  let r = rnd() * t;
  for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) return i; }
  return ws.length - 1;
}
function wkey(obj) { // obj: {key: weight}
  const ks = Object.keys(obj); return ks[windex(ks.map(k => obj[k]))];
}

function rollRarity(luck = 0, floor = 0, pool = 'world') {
  const w = LOOT_POOLS[pool] || LOOT_POOLS.world;
  return windex(w.map((x, i) => i < floor ? 0 : x * Math.pow(1 + luck, i)));
}

function scaleMods(base, rarity, variance = true) {
  const R = RAR[rarity], out = {};
  for (const k in base) {
    const v = base[k];
    if (k === 'pellets' || k === 'pierce') { out[k] = v + (rarity >= 3 && v > 0 ? 1 : 0); continue; }
    let vv = v > 0 ? v * R.mult : v * R.neg;
    if (variance) vv *= 0.88 + rnd() * 0.24;
    out[k] = Math.round(vv * 100) / 100;
  }
  return out;
}

function slotAllowed(g, slot) {
  if (slot === 'stock' && g.type === 'pistol') return false;
  if (slot === 'element' && BRANDS[g.brand].noElement) return false;
  return true;
}
function gunSlots(g) { return SLOTS.filter(s => slotAllowed(g, s)); }

function makePart(o = {}) {
  const slot = o.slot || wkey(SLOT_WEIGHTS);
  const rarity = o.rarity != null ? o.rarity : rollRarity(o.luck || 0, o.floor || 0, o.pool);
  let brand = o.brand || pick(BRAND_IDS);
  // a brand that refuses element chips doesn't make them either
  if (slot === 'element' && BRANDS[brand].noElement) brand = pick(BRAND_IDS.filter(b => !BRANDS[b].noElement));
  const p = { id: UID++, kind: 'part', slot, brand, rarity, mods: {} };
  // the top roll is legendary or cursed, 50/50 (cursed parts are as rare as legendaries)
  if ((rarity === 4 && !o.noLegendary && !o.noCursed && (o.cursed || rnd() < .5)) || rarity === 5) return makeCursed(p, o);
  if (rarity === 4 && !o.noLegendary) {
    const pool = LEGENDARIES.filter(l => l.slot === slot);
    const L = pick(pool);
    p.leg = L.id; p.name = L.name; p.mods = { ...L.mods }; p.uni = true;
    if (slot === 'element') p.elem = L.id === 'prism' ? 'prism' : (o.elem || pick(ELEM_IDS));
    if (slot === 'accessory' || slot === 'barrel') p.type = null;
    return p;
  }
  if (rarity === 4) p.rarity = 3; // non-legendary roll capped at epic
  if (slot === 'barrel' || slot === 'accessory') {
    // barrels and accessories only come from brands that make that weapon type
    p.type = o.type || (o.brand ? pick(BRANDS[brand].types) : pick(TYPE_IDS));
    if (!BRANDS[brand].types.includes(p.type)) { brand = pick(BRAND_IDS.filter(b => BRANDS[b].types.includes(p.type))); p.brand = brand; }
  }
  if (slot === 'barrel') {
    const [n, m] = BRANDS[brand].parts.barrel;
    p.name = n; p.mods = scaleMods(m, p.rarity);
  } else if (slot === 'accessory') {
    const list = ACCS[p.type];
    const A = (o.acc && list.find(a => a[0] === o.acc)) || pick(list);
    p.acc = A[0]; p.prefix = A[1]; p.name = A[2]; p.mods = scaleMods(A[3], p.rarity); p.special = A[4] || null;
  } else if (slot === 'element') {
    p.elem = o.elem || pick(ELEM_IDS);
    p.name = ELEMENTS[p.elem].name + ' Chip';
    p.mods = scaleMods({ elem: .15, elemDmg: .1 }, p.rarity);
  } else {
    const [n, m] = BRANDS[brand].parts[slot];
    p.name = n; p.mods = scaleMods(m, p.rarity);
  }
  return p;
}

function makeGun(o = {}) {
  const rarity = o.rarity != null ? o.rarity : rollRarity(o.luck || 0, o.floor || 0, o.pool);
  const brand = o.brand || pick(BRAND_IDS);
  const B = BRANDS[brand];
  const type = o.type && B.types.includes(o.type) ? o.type : pick(B.types);
  const g = { id: UID++, kind: 'gun', brand, type, level: Math.max(1, o.level || 1), rarity, parts: {}, ver: 0, seed: rnd() };
  if (B.alwaysElement) g.innate = pick(ELEM_IDS);
  // parts mostly match the rolled rarity, so a rare drop usually shows as rare (the gun's rarity comes from its parts)
  const partR = () => { const x = rnd(); return clamp(Math.min(rarity, 3) - (x < .62 ? 0 : x < .9 ? 1 : 2), 0, 3); };
  const pb = () => rnd() < (o.matchChance != null ? o.matchChance : .5) ? brand : pick(BRAND_IDS);
  for (const slot of SLOTS) {
    if (!slotAllowed(g, slot)) continue;
    if (slot === 'sight' && rarity < 2 && rnd() < .2) continue;
    if (slot === 'accessory') { const ch = [0, .5, .75, 1, 1][rarity]; if (rnd() >= ch) continue; }
    if (slot === 'element') {
      if (B.alwaysElement) { g.parts.element = makePart({ slot, brand, rarity: partR(), elem: g.innate, noLegendary: true }); continue; }
      const ch = [.1, .2, .3, .45, .5][rarity]; if (rnd() >= ch) continue;
    }
    g.parts[slot] = makePart({ slot, brand: pb(), rarity: partR(), type, noLegendary: true });
  }
  if (rarity === 4) {
    const s = pick(gunSlots(g));
    g.parts[s] = makePart({ slot: s, rarity: 4, brand: pb(), type, noCursed: o.noCursed });
  }
  resetGunState(g);
  return g;
}

function resetGunState(g) {
  g.ammo = null; g.reloadT = 0; g.cool = 0; g.spin = 0; g.conv = 0; g.idle = 9; g.bloom = 0;
  g.burstLeft = 0; g.burstT = 0; g.shots = 0; g.prism = 0; g.rush = 0; g._s = null;
}

function canInstall(g, p) {
  const cur = g.parts[p.slot];
  if (cur && cur.cursed && cur !== p) return { ok: false, why: 'A cursed ' + partName(cur) + ' is stuck in that slot for good' };
  if (!slotAllowed(g, p.slot)) {
    if (p.slot === 'stock') return { ok: false, why: "Pistols don't take stocks" };
    if (p.slot === 'element') return { ok: false, why: BRANDS[g.brand].name + ' guns refuse element chips' };
  }
  if ((p.slot === 'barrel' || p.slot === 'accessory') && !p.uni && p.type !== g.type)
    return { ok: false, why: 'Fits ' + TYPES[p.type].name + 's only' };
  return { ok: true };
}

function touch(g) { g.ver = (g.ver || 0) + 1; g._s = null; }

// cached per gun; gem upgrades belong to a player, so the cache also remembers whose upgrades went in (P, the player in hand).
// Enemies' guns never get upgrades, so theirs don't depend on the hand (armed enemies switching targets don't recompute).
function stats(g) { const v = typeof G !== 'undefined' ? G.upVer : 0, w = g.enemyGun || typeof P === 'undefined' ? null : P; if (!g._s || g._sv !== v || g._sp !== w) { g._s = computeStats(g); g._sv = v; g._sp = w; } return g._s; }

function computeStats(g) {
  const T = TYPES[g.type], B = BRANDS[g.brand], bm = B.body;
  const sum = { dmg: 0, rate: 0, mag: 0, reload: 0, spread: 0, recoil: 0, crit: 0, critDmg: 0, speed: 0, range: 0, elem: 0, elemDmg: 0, splash: 0, pellets: 0, pierce: 0, move: 0 };
  const fx = {}; let matched = 0;
  const slots = gunSlots(g);
  const U = typeof upgradeMods === 'function' && !g.enemyGun ? upgradeMods(g) : null; // gem upgrades from the hideout
  if (U) for (const m in U.sum) sum[m] += U.sum[m];
  for (const s of slots) {
    const p = g.parts[s]; if (!p) continue;
    const fit = p.brand === g.brand; if (fit) matched++;
    const k = fit ? FIT : 1;
    for (const m in p.mods) { const v = p.mods[m]; sum[m] += (m === 'pellets' || m === 'pierce') ? v : v * k; }
    if (p.special) fx[p.special] = true;
    if (p.leg) fx[p.leg] = true;
    if (p.cursed) { fx.cursed = true; fx[p.curse] = true; }
  }
  const t3 = Math.min(6, slots.length);
  const mt = matched;
  const tier = mt >= t3 ? 3 : mt >= 4 ? 2 : mt >= 2 ? 1 : 0;
  const br = g.brand;
  if (br === 'scrapjaw' && tier >= 1) sum.mag += .15;
  if (br === 'aetherion' && tier >= 1) sum.elem += .2;
  if (br === 'blastwerk' && tier >= 1) sum.splash += .15;
  if (br === 'gravewood' && tier >= 2) sum.critDmg += .6;
  if (br === 'gravewood' && tier >= 3) sum.pierce += 1;
  if (br === 'dravek' && tier >= 3) sum.rate += .05;

  const lvl = Math.pow(LEVEL_GROWTH, g.level - 1); // no hidden body-rarity bonus: power comes from level, body and parts
  const S = { sum };
  S.dmg = T.dmg * lvl * (bm.dmg || 1) * Math.max(.2, 1 + sum.dmg);
  if (br === 'blastwerk' && tier >= 2) S.dmg *= 1.2;
  if (U) S.dmg *= U.dmg;
  S.rate = T.rate * (bm.rate || 1) * Math.max(.3, 1 + sum.rate);
  S.mag = Math.max(1, Math.round(T.mag * (bm.mag || 1) * Math.max(.2, 1 + sum.mag)));
  S.reload = T.reload * (bm.reload || 1) / Math.max(.3, 1 + sum.reload);
  S.spread = T.spread * (bm.spread || 1) * Math.max(.1, 1 + sum.spread);
  S.recoil = T.recoil * (bm.recoil || 1) * Math.max(0, 1 + sum.recoil);
  S.crit = clamp(.05 + T.crit + (bm.crit || 0) + sum.crit, 0, .9);
  S.critDmg = 2 + (bm.critDmg || 0) + sum.critDmg;
  S.speed = T.speed * (bm.speed || 1) * Math.max(.3, 1 + sum.speed);
  S.range = T.range * Math.max(.4, 1 + sum.range);
  const baseSplash = T.splash || (B.gyro ? (g.type === 'shotgun' ? 30 : 50) : 0);
  S.splash = baseSplash * Math.max(.3, 1 + sum.splash);
  S.pellets = Math.max(1, Math.round(T.pellets + sum.pellets));
  S.pierce = Math.max(0, Math.round(T.pierce + sum.pierce));
  S.move = sum.move;
  let elem = null;
  if (B.gyro) elem = 'explosive';
  else if (!B.noElement) {
    const c = g.parts.element;
    if (c) elem = c.elem; else if (g.innate) elem = g.innate;
  }
  S.elem = elem;
  S.elemChance = elem && elem !== 'explosive' ? clamp(T.proc * (bm.elem || 1) * Math.max(0, 1 + sum.elem), 0, 1) : 0;
  S.elemDmg = (bm.elemDmg || 1) * Math.max(.2, 1 + sum.elemDmg);
  const syn = typeof synergiesOn === 'function' && !g.enemyGun ? synergiesOn(g) : []; // synergies: a gun plus two specific parts
  S.synList = syn; S.syn = null; if (syn.length) { S.syn = {}; for (const id of syn) S.syn[id] = true; }
  S.fx = fx; S.up = U ? U.up : {}; S.tier = tier; S.matched = matched; S.nslots = slots.length; S.t3 = t3;
  // DPS estimate (for comparing)
  // rough value of legendary effects, so the compare cards rank them sensibly
  const LEG_DPS = { boomerang: 1.5, halo: 1.25, wormhole: 1.1, rewind: 1.6, blackhole: 1.25, thrall: 1.1, mirror: 1.45, execute: 1.2, eye: 1.45, trail: 1.15, decoy: 1.05, fractal: 1.35, plague: 1.3 };
  let legK = 1; for (const k in LEG_DPS) if (fx[k]) legK *= LEG_DPS[k];
  if (fx.cursed) for (const k in CURSES) if (fx[k]) legK *= CURSES[k].dps;
  const UP_DPS = { scrapjaw6: 1.15, dravek6: 1.05, helix6: 1.15, gravewood6: 1.1, aetherion6: 1.12, tossco6: 1.1, blastwerk3: 1.12, blastwerk6: 1.15, zavod6: 1.08, pistol3: 1.25, pistol6: 1.1, smg6: 1.15, shotgun6: 1.2, launcher6: 1.33 };
  for (const k in UP_DPS) if (S.up[k]) legK *= UP_DPS[k];
  for (const id of syn) legK *= SYN_BY[id].dps;
  const perShot = S.dmg * S.pellets * (1 + S.crit * (S.critDmg - 1)) * legK;
  const effRate = S.rate * (B.spin ? 1.15 : 1);
  const cycle = fx.infinite ? S.mag / effRate : S.mag / effRate + S.reload;
  S.dps = perShot * S.mag / cycle * (S.splash > 0 ? 1.15 : 1) * (1 + S.elemChance * .6 * S.elemDmg);
  S.acc = Math.round(clamp(100 - S.spread * 4.2, 1, 100));
  return S;
}

// A gun's rarity is whatever most of its parts are (ties round up). A cursed part makes it cursed and a
// legendary part makes it legendary, since that part gives the gun its name and effect. The body has none.
function gunRarityCounts(g) {
  const c = [0, 0, 0, 0, 0, 0];
  for (const s of gunSlots(g)) { const p = g.parts[s]; if (p) c[p.cursed ? 5 : p.leg ? 4 : Math.min(3, p.rarity)]++; }
  return c;
}
function gunRarity(g) {
  const c = gunRarityCounts(g);
  if (c[5]) return 5; if (c[4]) return 4;
  let best = 0; for (let r = 0; r <= 3; r++) if (c[r] && c[r] >= c[best]) best = r;
  return best;
}

function gunElem(g) { return stats(g).elem; }

function gunName(g) {
  const B = BRANDS[g.brand];
  let pre = '';
  const legs = gunSlots(g).map(s => g.parts[s]).filter(p => p && p.leg);
  const curse = gunSlots(g).map(s => g.parts[s]).find(p => p && p.cursed);
  if (legs.length) pre = legs[0].name;
  else if (curse) pre = CURSES[curse.curse].adj;
  else if (g.parts.accessory && g.parts.accessory.prefix) pre = g.parts.accessory.prefix;
  else { const e = gunElem(g); if (e && e !== 'explosive') pre = ELEMENTS[e].prefix; }
  return (pre ? pre + ' ' : '') + B.models[g.type];
}

function partName(p) {
  if (p.leg) return p.name;
  if (p.slot === 'accessory' || p.slot === 'element') return p.name;
  return p.name;
}
function partSub(p) {
  const b = BRANDS[p.brand].name;
  if (p.uni) return b + ' · ' + SLOT_NAMES[p.slot] + ' · fits any gun';
  if (p.type) return b + ' · ' + TYPES[p.type].name + ' ' + SLOT_NAMES[p.slot];
  return b + ' · ' + SLOT_NAMES[p.slot];
}

function fmtMod(k, v) {
  const sign = v > 0 ? '+' : '−';
  const a = Math.abs(v);
  if (k === 'pellets' || k === 'pierce') return sign + a + ' ' + STAT_LABEL[k];
  if (k === 'crit') return sign + Math.round(a * 100) + '% ' + STAT_LABEL[k];
  if (k === 'reload') return sign + Math.round(a * 100) + '% ' + STAT_LABEL[k];
  return sign + Math.round(a * 100) + '% ' + STAT_LABEL[k];
}
function modGood(k, v) { return STAT_INVERT[k] ? v < 0 : v > 0; }

function scrapValue(it) {
  const r = it.kind === 'gun' ? gunRarity(it) : it.rarity;
  const base = it.kind === 'gun' ? 8 : 4;
  return Math.max(1, Math.round(base * [1, 1.8, 3.4, 6.5, 12, 12][r] * costScale()));
}

// clone for previews (parts shared by reference, that's fine for stat math)
function previewInstall(g, p) {
  const c = { ...g, parts: { ...g.parts }, _s: null };
  c.parts[p.slot] = p;
  return computeStats(c);
}
function previewRemove(g, slot) {
  const c = { ...g, parts: { ...g.parts }, _s: null };
  c.parts[slot] = null;
  return computeStats(c);
}

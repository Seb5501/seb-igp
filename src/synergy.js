// ============================================================
// SYNERGIES: a gun plus two specific parts that do something new.
// You find them by experimenting; the synergy book remembers them
// between runs. Clues name one part and hint at the other with a
// brand nickname: junk = Scrapjaw, military = Dravek, precision = Helix,
// undertaker's = Gravewood, charged = Aetherion, throwers' = Toss-Co,
// LOUD = BLASTWERK, spinning factory = Zavod.
// ============================================================
const SYN = [
  // a brand AND a gun type
  { id: 'helix2', name: 'Double Helix', gun: { brand: 'blastwerk', type: 'pistol' }, parts: [['aetherion', 'mag'], ['helix', 'barrel']], dps: 1.3,
    desc: 'Every shot splits into two strands that twist around each other. Each strand carries a random element into its explosion.',
    clue: 'A Helix barrel on a little BLASTWERK pistol, fed by something that is always charged.' },
  { id: 'splinter', name: 'Splinter Rounds', gun: { brand: 'scrapjaw', type: 'smg' }, parts: [['dravek', 'barrel'], ['zavod', 'mag']], dps: 1.25,
    desc: 'Bullets split into two shards on their first hit (45% damage each).',
    clue: 'A Scrapjaw SMG firing through military steel, fed by the spinning factory.' },
  // a brand
  { id: 'static', name: 'Static Crit', gun: { brand: 'dravek' }, parts: [['helix', 'sight'], ['zavod', 'grip']], dps: 1.15,
    desc: 'Crits arc lightning to 2 nearby enemies (40% damage).',
    clue: 'A Dravek gun with a Helix sight, held by a hand from the spinning factory.' },
  { id: 'echo', name: 'Echo Chamber', gun: { brand: 'zavod' }, parts: [['aetherion', 'grip'], ['dravek', 'mag']], dps: 1.23,
    desc: 'Every 3rd shot fires again a moment later from the same spot (70% damage).',
    clue: 'A Zavod gun with a charged grip, fed by military rounds.' },
  { id: 'recycle', name: 'Recycler', gun: { brand: 'scrapjaw' }, parts: [['tossco', 'stock'], ['aetherion', 'mag']], dps: 1.12,
    desc: 'Kills put a round back in the magazine.',
    clue: 'A Scrapjaw gun braced by a Toss-Co stock, fed by something always charged.' },
  { id: 'opening', name: 'Opening Statement', gun: { brand: 'gravewood' }, parts: [['dravek', 'sight'], ['scrapjaw', 'mag']], dps: 1.12,
    desc: 'The first shot after a reload deals triple damage and pierces 3 enemies.',
    clue: 'A Gravewood gun looking through a Dravek sight, fed by a magazine made of junk.' },
  { id: 'ret', name: 'Return to Sender', gun: { brand: 'tossco' }, parts: [['zavod', 'sight'], ['gravewood', 'grip']], dps: 1.2,
    desc: 'Thrown guns fly back toward you and blow up again on the way (60% damage).',
    clue: "A Toss-Co gun with a Zavod sight, held by an undertaker's hand." },
  { id: 'combust', name: 'Combustion', gun: { brand: 'aetherion' }, parts: [['blastwerk', 'sight'], ['tossco', 'grip']], dps: 1.2,
    desc: 'Every 3rd element effect you land makes that enemy blow up.',
    clue: 'An Aetherion gun with a LOUD sight and a grip made for throwing.' },
  { id: 'laser', name: 'Laser Focus', gun: { brand: 'helix' }, parts: [['zavod', 'mag'], ['gravewood', 'sight']], dps: 1.2,
    desc: 'At full accuracy, shots fly 50% faster, deal +25% damage and pierce 3 enemies.',
    clue: "A Helix gun fed by the spinning factory, aimed through an undertaker's sight." },
  // a gun type
  { id: 'mines', name: 'Minefield', gun: { type: 'shotgun' }, parts: [['blastwerk', 'stock'], ['tossco', 'mag']], dps: 1.15,
    desc: 'Every 4th shot leaves a mine where it lands. Mines blow up when enemies walk over them.',
    clue: "Any shotgun braced by BLASTWERK and fed by the throwers." },
  { id: 'hound', name: 'Hound Rounds', gun: { type: 'smg' }, parts: [['tossco', 'sight'], ['dravek', 'grip']], dps: 1.15,
    desc: 'Bullets bend toward enemies.',
    clue: 'Any SMG looking through a Toss-Co sight, held with military discipline.' },
  { id: 'dashfan', name: 'Dash Fan', gun: { type: 'pistol' }, parts: [['tossco', 'grip'], ['helix', 'mag']], dps: 1.08,
    desc: 'Dashing fires a ring of 10 bullets.',
    clue: 'Any pistol held with a Toss-Co grip and fed with precision.' },
  { id: 'phase', name: 'Phase Rounds', gun: { type: 'sniper' }, parts: [['helix', 'mag'], ['aetherion', 'stock']], dps: 1.1,
    desc: 'Shots pass through walls and crates.',
    clue: 'Any sniper fed by Helix and braced by something always charged.' },
  { id: 'final', name: 'Final Word', gun: { type: 'ar' }, parts: [['zavod', 'stock'], ['blastwerk', 'mag']], dps: 1.15,
    desc: 'The last round in the magazine deals 4× damage and explodes.',
    clue: 'Any assault rifle braced by the spinning factory and fed by BLASTWERK.' },
  { id: 'choke', name: 'Choke Point', gun: { type: 'shotgun' }, parts: [['helix', 'grip'], ['dravek', 'stock']], dps: 1.15,
    desc: 'While focusing, pellets fly in a tight line and pierce 1 more enemy.',
    clue: 'Any shotgun held with a Helix grip and braced like the military.' },
  { id: 'thunder', name: 'Thunder Clap', gun: { type: 'launcher' }, parts: [['dravek', 'mag'], ['zavod', 'element']], dps: 1.2,
    desc: 'Explosions throw lightning at up to 4 nearby enemies (50% damage).',
    clue: 'Any launcher fed by Dravek, with a chip from the spinning factory.' },
  // any gun
  { id: 'wildfire', name: 'Wildfire', gun: {}, parts: [['aetherion', 'element'], ['scrapjaw', 'grip']], dps: 1.1,
    desc: 'Kills leave a patch of fire on the ground for 3 s.',
    clue: 'An Aetherion chip and a grip made of junk. Where things fall, the ground catches.' },
  { id: 'shatter', name: 'Shatterpoint', gun: {}, parts: [['aetherion', 'sight'], ['gravewood', 'stock']], dps: 1.1,
    desc: 'Crit kills shatter into 6 shards that fly out (40% damage).',
    clue: "A charged sight and an undertaker's stock. Some deaths break into pieces." },
  { id: 'bank', name: 'Bank Shot', gun: {}, parts: [['helix', 'stock'], ['scrapjaw', 'sight']], dps: 1.08,
    desc: 'Bullets bounce off walls and crates up to 2 times.',
    clue: "A Helix stock and a sight made of junk. Walls aren't the end." },
  { id: 'kick', name: 'Kickback', gun: {}, parts: [['gravewood', 'mag'], ['blastwerk', 'grip']], dps: 1.1,
    desc: 'Finishing a reload sends out a shockwave that hurts and shoves nearby enemies.',
    clue: "An undertaker's magazine and a LOUD grip. Reloading could hit back." },
  { id: 'payday', name: 'Payday', gun: {}, parts: [['scrapjaw', 'stock'], ['gravewood', 'sight']], dps: 1,
    desc: 'Kills drop 50% more gold.',
    clue: "A stock made of junk and an undertaker's sight. Someone's getting paid." },
  { id: 'saw', name: 'Sawblade', gun: {}, parts: [['tossco', 'element'], ['blastwerk', 'mag']], dps: 1.15,
    desc: 'Every 6th shot launches a spinning sawblade that cuts through everything.',
    clue: 'A Toss-Co chip and a magazine from BLASTWERK. Something spins.' },
  { id: 'overclock', name: 'Overclock', gun: {}, parts: [['zavod', 'sight'], ['tossco', 'mag']], dps: 1.12,
    desc: 'Kills in quick succession speed up your fire rate, up to +30%.',
    clue: 'A Zavod sight and a magazine from the throwers. Kills feed the machine.' },
  { id: 'orbit', name: 'Grave Orbit', gun: {}, parts: [['helix', 'element'], ['scrapjaw', 'stock']], dps: 1.12,
    desc: 'Kills summon a blade that circles you for 6 s (up to 4).',
    clue: 'A Helix chip and a stock made of junk. The dead keep circling.' },
];
const SYN_BY = {}; for (const s of SYN) SYN_BY[s.id] = s;

// every synergy this gun completes
function synergiesOn(g) {
  const out = [];
  for (const s of SYN) {
    if (s.gun.brand && g.brand !== s.gun.brand) continue;
    if (s.gun.type && g.type !== s.gun.type) continue;
    if (s.parts.every(([b, sl]) => g.parts[sl] && g.parts[sl].brand === b)) out.push(s.id);
  }
  return out;
}
// slot -> synergy names, for the cyan borders
function synSlots(g) { const out = {}; for (const id of stats(g).synList || []) for (const [, sl] of SYN_BY[id].parts) (out[sl] = out[sl] || []).push(SYN_BY[id].name); return out; }
// discovered synergies this part would complete on this gun
function synWouldComplete(g, p) {
  if (p.slot === undefined || g.parts[p.slot] === p) return [];
  const have = new Set(stats(g).synList || []), found = synFound();
  const t = { brand: g.brand, type: g.type, parts: { ...g.parts, [p.slot]: p } };
  return synergiesOn(t).filter(id => !have.has(id) && found.has(id));
}
function synGunText(s) {
  const b = s.gun.brand ? BRANDS[s.gun.brand].name : '', t = s.gun.type ? TYPES[s.gun.type].name : '';
  return b && t ? `${b} ${t}` : b ? `Any ${b} gun` : t ? `Any ${t.toLowerCase()}` : 'Any gun';
}
function synPartText(s) { return s.parts.map(([b, sl]) => `${BRANDS[b].name} ${SLOT_NAMES[sl].toLowerCase()}`).join(' + '); }

// ---------- the book: kept between runs ----------
const SYN_KEY = 'igp.synergies.v1';
let SYN_FOUND = null;
function synFound() {
  if (!SYN_FOUND) { SYN_FOUND = new Set(); try { for (const id of JSON.parse(localStorage.getItem(SYN_KEY) || '[]')) if (SYN_BY[id]) SYN_FOUND.add(id); } catch (e) { /* private mode etc. */ } }
  return SYN_FOUND;
}
function synSave() { try { localStorage.setItem(SYN_KEY, JSON.stringify([...synFound()])); } catch (e) { /* not saved this time */ } }
// look for synergies you haven't seen yet on any gun you own
function synScan() {
  if (!G.loadout) return [];
  const found = synFound(), news = [];
  for (const g of UI.ownedGuns()) for (const id of stats(g).synList || []) if (!found.has(id)) { found.add(id); news.push({ id, g }); }
  if (!news.length) return news;
  synSave(); AU.synergy();
  UI.synFlash = { ids: news.map(n => n.id), t: performance.now() };
  for (const n of news) UI.toast(`Synergy discovered: ${SYN_BY[n.id].name}. ${SYN_BY[n.id].desc}`, 'syn', 8000);
  return news;
}

// ---------- combat ----------
function synReset() { G.syn = { mines: [], blades: [], later: [], oc: { n: 0, t: -9 }, scanT: 0, n: {} }; }
function synN(id) { if (G.syn) G.syn.n[id] = (G.syn.n[id] || 0) + 1; } // how often each effect fired (tests)
function synRate(g, S) { if (!S.syn || !S.syn.overclock || !G.syn) return 1; const o = G.syn.oc; if (G.time - o.t > 2.5) { o.n = 0; return 1; } return 1 + .06 * o.n; }
function synOnShot(g, S, made, dmg) {
  const sy = S.syn; if (!sy || !made.length) return;
  for (const b of made) b.syn = sy;
  g.synN = (g.synN || 0) + 1;
  if (sy.helix2) { // Double Helix: two twisting strands, each with its own element
    synN('helix2');
    for (const b of made.slice()) {
      const c = { ...b, hit: [] }; b.dmg *= .65; c.dmg = b.dmg;
      b.helix = { t: 0, off: 0, ph: 0 }; c.helix = { t: 0, off: 0, ph: Math.PI };
      for (const x of [b, c]) { x.elemResolved = x.elem = pick(ELEM_IDS); x.elemChance = 1; }
      G.bullets.push(c); made.push(c);
    }
  }
  if (sy.opening && g.synFresh) { g.synFresh = false; synN('opening'); for (const b of made) { b.dmg *= 3; b.pierce += 3; if (b.kind === 'b') b.kind = 'slug'; } addFx({ kind: 'ring', x: made[0].x, y: made[0].y, r: 4, R: 26, t: 0, life: .25, col: '#7ef0ff' }); }
  if (sy.final && g.ammo <= 1) { synN('final'); for (const b of made) { b.dmg *= 4; b.finalBoom = true; if (b.kind === 'b') b.kind = 'slug'; } }
  if (sy.laser && g.conv > .95) synN('laser');
  if (sy.laser && g.conv > .95) for (const b of made) { b.vx *= 1.5; b.vy *= 1.5; b.spd *= 1.5; b.life /= 1.5; b.dmg *= 1.25; b.pierce += 3; if (b.kind === 'b') b.kind = 'slug'; }
  if (sy.choke && P.focus) synN('choke');
  if (sy.choke && P.focus) for (const b of made) { const a = P.aim + (rnd() - .5) * .03; b.vx = Math.cos(a) * b.spd; b.vy = Math.sin(a) * b.spd; b.pierce += 1; }
  if (sy.hound) { synN('hound'); for (const b of made) b.homing = Math.max(b.homing, 1); }
  if (sy.phase) for (const b of made) b.phase = 'phase';
  if (sy.bank) for (const b of made) b.bank = 2;
  if (sy.mines && g.synN % 4 === 0) { made[0].mine = dmg * S.pellets * 1.5; synN('mines'); }
  if (sy.echo && g.synN % 3 === 0) synN('echo');
  if (sy.echo && g.synN % 3 === 0) G.syn.later.push({ t: .15, bs: made.map(b => ({ ...b, hit: [], dmg: b.dmg * .7, syn: null, helix: b.helix ? { ...b.helix } : null })) });
  if (sy.saw && g.synN % 6 === 0) {
    synN('saw');
    const b0 = made[0], a = P.aim, spd = 560;
    G.bullets.push({ x: b0.x, y: b0.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, a, dmg: dmg * S.pellets * 1.6, crit: S.crit, critDmg: S.critDmg, elem: null, elemResolved: null, elemChance: 0, elemDmg: 1, pierce: 999, hit: [], splash: 0, life: 1.2, kind: 'saw', r: 11, bank: 2, gun: g, brand: g.brand, tier: 0, fx: {} });
  }
}
// per-frame movement: the two helix strands weave around their path
function synBullet(b, dt) {
  const h = b.helix; h.t += dt;
  const amp = 15 * Math.min(1, h.t * 7), off = amp * Math.sin(h.t * 24 + h.ph), a = Math.atan2(b.vy, b.vx), d = off - h.off;
  b.x += -Math.sin(a) * d; b.y += Math.cos(a) * d; h.off = off;
}
// bounce a bullet off a wall (Bank Shot, sawblades); true if it bounced
function synBounceWall(b, dt) {
  if (!(b.bank > 0)) return false;
  if (b.syn && b.syn.bank) synN('bank');
  b.bank--; const px = b.x - b.vx * dt, py = b.y - b.vy * dt;
  if (!hitWall(px, b.y)) b.vy = -b.vy; else if (!hitWall(b.x, py)) b.vx = -b.vx; else { b.vx = -b.vx; b.vy = -b.vy; }
  b.x = px; b.y = py; b.hit = []; b.life = Math.max(b.life, .35);
  addFx({ kind: 'spark', x: b.x, y: b.y, t: 0, life: .12, col: '#7ef0ff', a: Math.atan2(b.vy, b.vx) });
  return true;
}
function synBounceObs(b, o) {
  if (!(b.bank > 0)) return false;
  if (b.syn && b.syn.bank) synN('bank');
  b.bank--; const nx = b.x - o.x, ny = b.y - o.y, d = Math.hypot(nx, ny) || 1, ux = nx / d, uy = ny / d, dot = b.vx * ux + b.vy * uy;
  b.vx -= 2 * dot * ux; b.vy -= 2 * dot * uy; b.x = o.x + ux * (o.r + 2); b.y = o.y + uy * (o.r + 2); b.hit = []; b.life = Math.max(b.life, .35);
  return true;
}
function synOnHit(b, e, crit, dmg) {
  const sy = b.syn;
  if (b.mine) { synMine(b.x, b.y, b.mine); b.mine = 0; }
  if (b.finalBoom) { b.finalBoom = false; explode(b.x, b.y, 110, b.dmg * .8, 'explosive', null, { noChain: true }); }
  if (!sy) return;
  if (sy.static && crit) { // Static Crit
    synN('static');
    const hit = [e];
    for (let i = 0; i < 2; i++) { const n = nearestEnemy(e.x, e.y, 200, hit); if (!n) break; hit.push(n); addFx({ kind: 'zap', x: e.x, y: e.y, x2: n.x, y2: n.y, t: 0, life: .18, col: '#7ef0ff' }); hurtEnemy(n, dmg * .4, 'shock', {}); }
  }
  if (sy.splinter && !b.split) { // Splinter Rounds
    synN('splinter');
    b.split = true; const a = Math.atan2(b.vy, b.vx), s = Math.hypot(b.vx, b.vy);
    for (const da of [-.6, .6]) G.bullets.push({ ...b, hit: [e], vx: Math.cos(a + da) * s, vy: Math.sin(a + da) * s, dmg: b.dmg * .45, split: true, syn: null, life: .3, pierce: 0, bounce: 0, mine: 0, finalBoom: false });
  }
}
function synOnEnd(b) {
  if (b.mine) { synMine(b.x, b.y, b.mine); b.mine = 0; }
  if (b.finalBoom) { b.finalBoom = false; explode(b.x, b.y, 110, b.dmg * .8, 'explosive', null, { noChain: true }); }
  if (b.kind === 'toss' && b.syn && b.syn.ret && !b.returned && !b.after) { // Return to Sender
    const a = Math.atan2(P.y - b.y, P.x - b.x), d = Math.hypot(P.x - b.x, P.y - b.y), spd = 520;
    synN('ret'); if (d > 90) G.bullets.push({ ...b, dead: false, hit: [], returned: true, syn: null, family: false, x: b.x, y: b.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, life: (d - 60) / spd, dmg: b.dmg * .6 });
  }
}
function synMine(x, y, dmg) { const M = G.syn.mines; if (M.length >= 8) M.shift(); M.push({ x, y, t: 0, life: 10, dmg }); }
function synOnExplode(x, y, R, dmg, b) {
  if (!b || !b.syn || !b.syn.thunder || b.thundered) return; // Thunder Clap
  b.thundered = true; synN('thunder'); const hit = [];
  for (let i = 0; i < 4; i++) { const n = nearestEnemy(x, y, R + 160, hit); if (!n) break; hit.push(n); addFx({ kind: 'zap', x, y, x2: n.x, y2: n.y, t: 0, life: .2, col: ELEMENTS.shock.color }); hurtEnemy(n, dmg * .5, 'shock', {}); }
}
function synOnElem(e, elem, base, b) {
  if (!b || !b.syn || !b.syn.combust || e.dead) return; // Combustion
  G.syn.combN = (G.syn.combN || 0) + 1;
  if (G.syn.combN >= 3) { G.syn.combN = 0; synN('combust'); addText(e.x, e.y - e.r - 26, 'COMBUSTION', '#ff8a3d', 1.05); explode(e.x, e.y, 100, base * 2, 'explosive', null, { noChain: true }); }
}
function synOnKill(e, b, crit) {
  const sy = b && b.syn; if (!sy) return;
  if (sy.recycle && b.gun && b.gun.ammo != null) synN('recycle');
  if (sy.recycle && b.gun && b.gun.ammo != null) b.gun.ammo = Math.min(stats(b.gun).mag, b.gun.ammo + 1);
  if (sy.wildfire) synN('wildfire');
  if (sy.wildfire && G.leg) G.leg.trail.push({ x: e.x, y: e.y, t: 0, life: 3, r: 46, elem: 'fire', dps: b.dmg * 1.2 });
  if (sy.shatter && crit) synN('shatter');
  if (sy.shatter && crit) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + rnd() * .3; G.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, spd: 640, dmg: b.dmg * .4, crit: 0, critDmg: 2, elem: 'cryo', elemResolved: 'cryo', elemChance: .3, elemDmg: 1, pierce: 0, hit: [e], splash: 0, life: .35, kind: 'b', r: 3, fx: {} }); }
  if (sy.payday) synN('payday');
  if (sy.overclock) { synN('overclock'); const o = G.syn.oc; o.n = Math.min(5, (G.time - o.t < 2.5 ? o.n : 0) + 1); o.t = G.time; }
  if (sy.orbit) { synN('orbit'); const B = G.syn.blades; if (B.length >= 4) B.shift(); B.push({ a: B.length ? B[B.length - 1].a + Math.PI / 2 : rnd() * 6.28, t: 0, life: 6, dmg: b.dmg * .8 }); }
}
function synOnReload(g, S) {
  if (!S.syn) return;
  if (S.syn.opening) g.synFresh = true;
  if (S.syn.kick && !G.hub) { // Kickback
    synN('kick');
    explode(P.x, P.y, 150, S.dmg * S.pellets * P.dmgMult * 2.5, null, null, { noChain: true });
    near(P.x, P.y, 200, e => { const a = Math.atan2(e.y - P.y, e.x - P.x), k = e.boss ? 40 : 260; e.kx += Math.cos(a) * k; e.ky += Math.sin(a) * k; });
    addFx({ kind: 'ring', x: P.x, y: P.y, r: 20, R: 170, t: 0, life: .3, col: '#7ef0ff' });
  }
}
function synOnDash(g, S) {
  if (!S || !S.syn || !S.syn.dashfan) return; // Dash Fan
  synN('dashfan');
  for (let i = 0; i < 10; i++) G.bullets.push(mkSimpleBullet(P.x, P.y, i / 10 * Math.PI * 2, 760, S.dmg * P.dmgMult * .8, 'b', g, S));
}
function synUpdate(dt) {
  const Y = G.syn; if (!Y) return;
  for (const L of Y.later) { L.t -= dt; if (L.t <= 0) for (const b of L.bs) G.bullets.push(b); }
  if (Y.later.length) Y.later = Y.later.filter(L => L.t > 0);
  for (const m of Y.mines) {
    m.t += dt; if (m.t < .4) continue;
    let trig = false; near(m.x, m.y, 60, e => { if (!e.under && !e.dummy && dist2(e.x, e.y, m.x, m.y) < (e.r + 26) ** 2) { trig = true; return false; } });
    if (trig || m.t >= m.life) { m.dead = true; explode(m.x, m.y, 95, trig ? m.dmg : m.dmg * .5, 'explosive', null, { noChain: true }); }
  }
  if (Y.mines.length) Y.mines = Y.mines.filter(m => !m.dead);
  for (const s of Y.blades) {
    s.t += dt; s.a += 4.2 * dt;
    const x = P.x + Math.cos(s.a) * 64, y = P.y + Math.sin(s.a) * 64;
    near(x, y, 50, e => { if (e.under || dist2(e.x, e.y, x, y) > (e.r + 12) ** 2) return; if (e._bladeT && G.time - e._bladeT < .4) return; e._bladeT = G.time; hurtEnemy(e, s.dmg, null, {}); addFx({ kind: 'spark', x, y, t: 0, life: .12, col: '#7ef0ff', a: s.a }); });
  }
  if (Y.blades.length) Y.blades = Y.blades.filter(s => s.t < s.life);
  Y.scanT -= dt; if (Y.scanT <= 0) { Y.scanT = .5; if (G.state === 'play' && P === ME) synScan(); } // the book is this browser's: only the player at this keyboard discovers
}
function drawSynUnder() {
  const Y = G.syn; if (!Y) return;
  for (const m of Y.mines) {
    ctx.save(); ctx.translate(m.x, m.y); ctx.fillStyle = '#2a2f35'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = m.t < .4 || Math.sin(G.time * 10 + m.x) > 0 ? '#ff4a2a' : '#5a1a10'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.fill();
    ctx.restore();
  }
}
function drawSynOver() {
  const Y = G.syn; if (!Y) return;
  for (const s of Y.blades) {
    const x = P.x + Math.cos(s.a) * 64, y = P.y + Math.sin(s.a) * 64, k = s.life - s.t < 1 ? (s.life - s.t) : 1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(G.time * 14); ctx.globalAlpha = .5 + .5 * k;
    ctx.shadowColor = '#7ef0ff'; ctx.shadowBlur = 10; ctx.fillStyle = '#e8f6ff'; ctx.strokeStyle = '#2a6a7a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a + .7) * 6, Math.sin(a + .7) * 6); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

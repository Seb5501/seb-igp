// ============================================================
// CURSED PARTS: as rare as legendaries. Huge, erratic stats that
// reshuffle every few seconds, one unhinged effect, and once bolted
// to a gun they never come off.
// ============================================================
const CURSES = {
  feral:     { adj: 'Feral',     dps: 1.2,  desc: 'Every shot deals anywhere from a tenth to 2.4× damage.' },
  wayward:   { adj: 'Wayward',   dps: .88,  desc: '1 in 6 shots flies off in a random direction.' },
  possessed: { adj: 'Possessed', dps: 1.05, desc: 'When you stop shooting, it sometimes fires a burst on its own at whatever is closest. It uses your ammo.' },
  starving:  { adj: 'Starving',  dps: 1.1,  desc: 'Every shot eats 2 rounds and hits 60% harder.' },
  jinxed:    { adj: 'Jinxed',    dps: .9,   desc: '1 in 14 shots jams the gun: the rest of the magazine is lost and it reloads.' },
  unhinged:  { adj: 'Unhinged',  dps: 1.05, desc: 'Every shot picks a random element, or none at all.' },
};
const CURSE_IDS = Object.keys(CURSES);
// each stat a cursed part touches swings anywhere inside its range
const CURSE_STATS = {
  dmg: [-.45, 1.3], rate: [-.5, 1.1], mag: [-.55, 1.3], reload: [-.6, .7], spread: [-.6, 1.6],
  crit: [-.08, .25], critDmg: [-.6, 1.5], speed: [-.4, .9], move: [-.15, .2], elem: [-.3, .8],
};
// when the numbers reshuffle: on a timer, every reload, or with every single shot
const CURSE_SHIFTS = {
  time:   { name: 'Restless', txt: 'every few seconds' },
  reload: { name: 'Fickle',   txt: 'every time you reload' },
  shot:   { name: 'Frenzied', txt: 'with every shot' },
};
const CURSE_SHIFT_IDS = Object.keys(CURSE_SHIFTS);
const CURSE_NOUN = { barrel: 'Barrel', mag: 'Magazine', grip: 'Grip', sight: 'Sight', stock: 'Stock', accessory: 'Rig', element: 'Chip' };

function makeCursed(p, o = {}) {
  p.rarity = 5; p.cursed = true; p.uni = true; p.type = null;
  p.curse = o.curse || pick(CURSE_IDS);
  if (p.slot === 'element') p.elem = pick(ELEM_IDS);
  p.shift = o.shift || pick(CURSE_SHIFT_IDS);
  // a part that reshuffles every shot leaves the magazine and reload alone (they'd change mid-magazine)
  const keys = Object.keys(CURSE_STATS).filter(k => !(k === 'elem' && p.slot !== 'element' && rnd() < .5) && !(p.shift === 'shot' && (k === 'mag' || k === 'reload')));
  p.cstats = [];
  while (p.cstats.length < 3 + (rnd() < .5 ? 1 : 0)) { const k = pick(keys); if (!p.cstats.includes(k)) p.cstats.push(k); }
  p.name = CURSES[p.curse].adj + ' ' + CURSE_NOUN[p.slot];
  p.shiftT = 4 + rnd() * 5;
  curseRoll(p);
  return p;
}
// reshuffle the numbers: big swings both ways, with at least one good and one bad
function curseRoll(p) {
  p.mods = {};
  const sgn = p.cstats.map(() => rnd() < .55 ? 1 : -1);
  if (!sgn.includes(1)) sgn[0] = 1; if (!sgn.includes(-1)) sgn[sgn.length - 1] = -1;
  p.cstats.forEach((k, i) => {
    const [lo, hi] = CURSE_STATS[k], good = sgn[i] > 0;
    const v = good ? (STAT_INVERT[k] ? lo : hi) * (.35 + rnd() * .65) : (STAT_INVERT[k] ? hi : lo) * (.35 + rnd() * .65);
    p.mods[k] = Math.round(v * 100) / 100;
  });
}
// reshuffle one cursed part's numbers (and give back rounds that no longer fit)
function curseShift(g, p, loud) {
  const am = g.ammo; curseRoll(p); touch(g);
  const m = stats(g).mag;
  if (G.limitedAmmo && am != null && am > m) { G.ammo[g.type] = Math.min(G.ammoMax[g.type], G.ammo[g.type] + am - m); g.ammo = m; } // spare rounds go back to the reserve
  else if (am != null && am > m) g.ammo = m;
  if (loud && g === curGun() && !G.hub) { addText(P.x, P.y - 44, 'CURSE SHIFTS', '#ff2e63', .9); UI.dirty = true; }
}
function curseOn(g, mode) { const out = []; for (const s of SLOTS) { const p = g.parts[s]; if (p && p.cursed && (p.shift || 'time') === mode) out.push(p); } return out; }
function curseRangeText(p) {
  return p.cstats.map(k => { const [lo, hi] = CURSE_STATS[k]; return STAT_LABEL[k] + ' ' + (lo < 0 ? '−' : '+') + Math.round(Math.abs(lo) * 100) + '% to +' + Math.round(hi * 100) + '%'; }).join(' · ');
}

// called every frame while playing: cursed stats shift, possessed guns fire on their own
function curseUpdate(dt) {
  for (const g of G.loadout) {
    if (!g) continue;
    for (const s of SLOTS) {
      const p = g.parts[s]; if (!p || !p.cursed) continue;
      if ((p.shift || 'time') !== 'time') continue;
      p.shiftT -= dt;
      if (p.shiftT > 0) continue;
      p.shiftT = 4 + rnd() * 5;
      curseShift(g, p, true);
    }
  }
  // Possessed: if you leave it alone, it finds something to shoot
  const g = curGun(); if (!g) return;
  const S = stats(g);
  if (!S.fx.possessed || g.reloadT > 0 || g.ammo <= 0 || G.hub) { g.possT = Math.max(g.possT || 0, 1.5); g.possN = 0; return; }
  if (input.down) { g.possT = 2 + rnd() * 2; g.possN = 0; return; }
  if (g.possN > 0) {
    g.possGap -= dt; if (g.possGap > 0) return;
    const t = nearestEnemy(P.x, P.y, 520);
    const a = t ? Math.atan2(t.y - P.y, t.x - P.x) : (g.possA != null ? g.possA : rnd() * 6.28);
    const keep = P.aim; P.aim = a; fireGun(g, S); P.aim = keep;
    g.possN--; g.possGap = .09;
    return;
  }
  g.possT = (g.possT == null ? 3 : g.possT) - dt;
  if (g.possT <= 0) { g.possN = 3; g.possGap = 0; g.possA = rnd() * 6.28; g.possT = 3 + rnd() * 3; addText(P.x, P.y - 40, 'IT FIRES ON ITS OWN', '#ff2e63', .8); }
}

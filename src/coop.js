// ============================================================
// Co-op (step 2): downed and revive, bot teammates, teammates on screen.
// A player who loses their last heart goes down instead of ending the run (with 2+ players). A teammate holds E
// next to them for REVIVE_T seconds to bring them back with 1 heart; after DOWN_T seconds they're out until the
// Hideout. The run ends only when everyone is down or out. Solo is unchanged: one player falling still ends it.
// ============================================================
const REVIVE_T = 3, DOWN_T = 30, REVIVE_R = 70;
const coop = () => G.players.length > 1;
function inStage(p) { return !p.out && !p.down; }

// the player in hand just lost their last heart
function playerFell() {
  if (!coop()) { gameOver(); return; }
  P.down = true; P.downT = DOWN_T; P.revT = 0; P.revAt = -9; P.dashT = 0; P.burn = null; P.slowT = 0; P.moving = false; P.focus = false; P.inv = 0;
  G.eHold = null;
  for (const g of G.loadout) if (g) g.burstLeft = 0;
  if (P === ME) UI.closeMenus(); // you see yourself go down
  addText(P.x, P.y - 38, 'DOWN', '#ff5a3a', 1.4); AU.hurt();
  const who = P;
  if (who !== ME) asPlayer(ME, () => UI.toast(`${who.name} is down`, 'bad', 3000));
  checkWipe();
}
function checkWipe() { if (worldOn() && G.players.every(p => p.down || p.out)) gameOver(); }
// each frame for a downed player (instead of moving and shooting)
function updateDowned(dt) {
  P.downT -= dt; P.flash = Math.max(0, P.flash - dt);
  if (G.time - P.revAt > .1) P.revT = Math.max(0, P.revT - dt * 2); // nobody holding E on them: the progress slips back
  if (P.downT > 0) return;
  P.down = false; P.out = true; P.revT = 0;
  addText(P.x, P.y - 38, 'OUT', '#8a8478', 1.3);
  const who = P;
  if (who !== ME) asPlayer(ME, () => UI.toast(`${who.name} is out until the Hideout`, 'bad', 4000));
  checkWipe();
}
// each frame for a standing player: holding E next to a downed teammate brings them back
function updateRevive(dt) {
  P.reviving = null;
  if (!coop()) return;
  const k = input.keys; if (!(k.KeyE || k.KeyF)) return;
  const q = downedNear(P.x, P.y); if (!q) return;
  P.reviving = q; q.revAt = G.time; q.revT += dt;
  if (q.revT >= REVIVE_T) revivePlayer(q);
}
function downedNear(x, y) {
  let best = null, bd = REVIVE_R * REVIVE_R;
  for (const q of G.players) if (q !== P && q.down) { const d = dist2(q.x, q.y, x, y); if (d < bd) { bd = d; best = q; } }
  return best;
}
function revivePlayer(q) {
  q.down = false; q.revT = 0; q.hearts = Math.max(q.hearts, 2); q.inv = 2; q.flash = 0;
  addText(q.x, q.y - 38, 'BACK UP', '#7fd69b', 1.3); AU.lvl();
  addFx({ kind: 'ring', x: q.x, y: q.y, r: 10, R: 60, t: 0, life: .4, col: '#7fd69b' });
}
// the Hideout (or a new stage) brings everyone back: down or out, you return with 1 heart
function rejoinAll() {
  for (const p of G.players) if (p.down || p.out) { p.down = false; p.out = false; p.revT = 0; p.hearts = Math.max(p.hearts, 2); p.inv = 1; }
}

// ---------------- menus don't pause co-op ----------------
// Solo: any menu (inventory, a store, the pause menu) stops the game, as before. With 2+ players nobody can stop it
// for the others: the world keeps running and a player in a menu stands still (keeps their aim, doesn't fire) and
// can still be hit. G.state is still this screen's menu; inMenu(p) asks it for any player.
const MENU_STATES = ['inv', 'shop', 'paused'];
function worldOn() { return G.state === 'play' || (G.players.length > 1 && MENU_STATES.includes(G.state)); }
function inMenu(p) { return p === ME ? G.state !== 'play' : !!p.menu; }
const MENU_INPUT = mkInput();
function menuInput(p) { const I = MENU_INPUT; I.keys = {}; I.down = I.rdown = I.clicked = false; I.wx = p.x + Math.cos(p.aim) * 100; I.wy = p.y + Math.sin(p.aim) * 100; return I; }

// ---------------- who enemies go after ----------------
// whoever hurt them in the last few seconds (if still close), else the nearest player still standing
function coopTarget(e) {
  let best = null, bd = Infinity;
  for (const p of G.players) { if (!inStage(p)) continue; const d = dist2(e.x, e.y, p.x, p.y); if (d < bd) { bd = d; best = p; } }
  const a = e.hitBy;
  if (a && inStage(a) && G.time - e.hitByT < 4 && dist2(e.x, e.y, a.x, a.y) < 900 * 900) return a;
  return best || nearestPlayer(e.x, e.y, true);
}
// distance from an enemy to the closest player still in the stage (losing interest needs everyone to be far)
function closestPlayerDist(x, y) {
  let bd = Infinity;
  for (const p of G.players) if (!p.out) bd = Math.min(bd, dist2(x, y, p.x, p.y));
  return Math.sqrt(bd);
}
// where the director spawns around: a random player still standing
function spawnAnchor() {
  if (!coop()) return P;
  const a = G.players.filter(inStage);
  return a.length ? a[Math.floor(rnd() * a.length)] : ME;
}
// who the camera follows: you, or a teammate while you're out
function camTarget() {
  if (!ME.out) return ME;
  return G.players.find(inStage) || G.players.find(p => !p.out) || ME;
}

// ---------------- shared rules (round 4) ----------------
// Joining: only at the start of a run (its first JOIN_START seconds, until online play has a lobby) or in the Hideout.
const JOIN_START = 20;
function canJoin() { return !!G.hub || (G.stage === 1 && G.runTime < JOIN_START); }

// Difficulty and enemy numbers scale with the player count the way Risk of Rain 2 does it (game.js: diffNow,
// enemyLevelF, enemyCap, spawnTick). Players who are out still count, as RoR2 counts disconnected players. Solo: all 1.
function nPlayers() { return Math.max(1, G.players.length); }
function playerFactor() { return 1 + .3 * (nPlayers() - 1); } // where the difficulty coefficient starts
function crowd() { return (nPlayers() + 1) / 2; } // the spawn director's credits: ×1.5 for two players, ×2.5 for four
function bossPlayers() { return coop() ? Math.max(1, G.players.filter(inStage).length) : 1; } // a boss's health × players standing

// Gold and gems: a coin or gem picked up by anyone goes to every player (each spends their own).
function shareGold(v) { for (const q of G.players) q.gold += v; }
function shareGems(v) { for (const q of G.players) q.gems += v; }

// Items, ammo and hearts on the ground are personal: each player gets their own drops (rolled for them, as in solo),
// tagged with their owner; only the owner sees and takes them. LOOT.mode = 'first' turns that back into one drop for
// the group, first to grab it. Items players drop themselves belong to nobody (that's how you hand a teammate a part).
const LOOT = { mode: 'personal' };
function personal() { return coop() && LOOT.mode === 'personal'; }
// run fn as p and tag the items, ammo and hearts it put on the ground as p's (gold and gems stay everyone's)
function dropFor(p, fn) {
  if (!personal()) return asPlayer(p, fn);
  const a = G.pickups.length, b = G.loot.length, r = asPlayer(p, fn);
  for (let i = a; i < G.pickups.length; i++) { const q = G.pickups[i]; if (q.kind === 'ammo' || q.kind === 'heal') q.own = p; }
  for (let i = b; i < G.loot.length; i++) G.loot[i].own = p;
  return r;
}
// a drop everyone gets their own of (kills, gun boxes, lockers, crates, missions, bosses); solo: just fn()
function forLooters(fn) {
  if (!personal()) return fn();
  for (const p of G.players) if (!p.out) dropFor(p, fn);
}
const canTake = (o, p) => !o.own || o.own === p; // p may take it (and this screen draws it, for p = ME)

// is any player still standing within r of (x, y)? (solo: you, as before)
function anyNear(x, y, r) {
  if (!coop()) return dist2(x, y, P.x, P.y) < r * r;
  for (const p of G.players) if (inStage(p) && dist2(x, y, p.x, p.y) < r * r) return true;
  return false;
}
// each player's synergy book: yours is kept between runs (synergy.js); a bot's starts empty each run
function bookOf(p) { return !p || p.local ? synFound() : (p.book || (p.book = new Set())); }

// ---------------- bot teammates (dev tools) ----------------
const BOT_NAMES = ['Rook', 'Vex', 'Moss'];
function addBot() {
  if (!ME || G.players.length >= 4 || G.state === 'title' || G.state === 'starter') return null;
  if (!canJoin()) { UI.toast('Teammates join at the start of a run or in the Hideout.', 'bad', 3500); return null; }
  const seat = G.players.length;
  const p = mkPlayer({ name: BOT_NAMES[seat - 1] || 'Bot', bot: true, col: PLAYER_COLS[seat], seat });
  p.think = botThink;
  G.players.push(p);
  asPlayer(p, () => {
    const g = makeGun({ level: itemLevel(), rarity: 1, type: pick(['pistol', 'smg', 'ar', 'shotgun']) });
    resetGunState(g);
    G.loadout = [g, null, null, null]; G.cur = 0; G.stash = []; G.bin = []; G.gold = 0; G.gems = 0; G.ups = { brand: {}, type: {} };
    for (const t of TYPE_IDS) { G.capUp[t] = 0; G.ammoMax[t] = AMMO[t].max; G.ammo[t] = Math.round(AMMO[t].max * (t === g.type ? 1 : .5)); }
    g.ammo = stats(g).mag;
    const o = seatOffset(seat); P.x = ME.x + o.x; P.y = ME.y + o.y; P.inv = 1;
    legReset();
  });
  G.upVer++;
  UI.toast(`${p.name} joined`, 'tip', 2500);
  return p;
}
// a simple teammate: stays near you, shoots what it can see, keeps away from melee, dodges lunges, revives the fallen
function botThink(dt) {
  const inp = P.input, S = P.bs || (P.bs = { stuckT: 0, side: 0, sideT: 0, lx: P.x, ly: P.y, chk: 0, strafe: rnd() < .5 ? 1 : -1, strafeT: 0 });
  inp.keys = {}; inp.down = false; inp.rdown = false;
  let mx = 0, my = 0;
  const lead = !ME.out && !ME.down && ME !== P ? ME : G.players.find(q => q !== P && inStage(q));
  // 1. a teammate is down: go and hold E on them
  let fallen = null, fd = 900 * 900;
  for (const q of G.players) if (q !== P && q.down) { const d = dist2(q.x, q.y, P.x, P.y); if (d < fd) { fd = d; fallen = q; } }
  // 2. something to shoot
  let t = null, td = 620 * 620;
  if (!G.hub) for (const e of G.enemies) {
    if (e.dead || e.dummy || e.under) continue;
    const d = dist2(e.x, e.y, P.x, P.y); if (d >= td) continue;
    if (!losClear(P.x, P.y, e.x, e.y)) continue;
    td = d; t = e;
  }
  if (fallen) {
    const d = Math.sqrt(fd);
    if (d > 40) { mx = (fallen.x - P.x) / d; my = (fallen.y - P.y) / d; }
    if (d < 55) inp.keys.KeyE = true;
  } else if (lead) {
    const dx = lead.x - P.x, dy = lead.y - P.y, d = Math.hypot(dx, dy) || 1;
    if (d > 240) { mx = dx / d; my = dy / d; }
    else if (d < 100) { mx = -dx / d; my = -dy / d; }
    else { S.strafeT -= dt; if (S.strafeT <= 0) { S.strafeT = 1.5 + rnd() * 2; S.strafe = rnd() < .5 ? 1 : -1; } mx = -dy / d * S.strafe * .5; my = dx / d * S.strafe * .5; }
  }
  if (t) {
    const d = Math.sqrt(td);
    inp.wx = t.x; inp.wy = t.y; inp.down = !G.hub;
    const melee = t.ai === 'melee' || t.ai === 'brute' || t.ai === 'boomer' || t.boss;
    if (!fallen && melee && d < 180) { mx = mx * .3 - (t.x - P.x) / d; my = my * .3 - (t.y - P.y) / d; } // back off from melee
    if ((t.st === 'windup' || t.st === 'lunge') && d < 140) inp.keys.Space = true; // dodge the lunge
  } else {
    inp.wx = P.x + (mx || Math.cos(P.aim)) * 100; inp.wy = P.y + (my || Math.sin(P.aim)) * 100;
  }
  // stuck on a wall or a prop: step sideways for a moment
  S.chk -= dt;
  if (S.chk <= 0) {
    S.chk = .5;
    const moved = Math.hypot(P.x - S.lx, P.y - S.ly); S.lx = P.x; S.ly = P.y;
    if ((mx || my) && moved < 20) { S.sideT = .7; S.side = rnd() * Math.PI * 2; }
  }
  if (S.sideT > 0) { S.sideT -= dt; mx = Math.cos(S.side); my = Math.sin(S.side); }
  if (mx > .3) inp.keys.KeyD = true; else if (mx < -.3) inp.keys.KeyA = true;
  if (my > .3) inp.keys.KeyS = true; else if (my < -.3) inp.keys.KeyW = true;
}

// ---------------- teammates on screen ----------------
// name tag over a teammate, and the down countdown / revive progress rings (drawn in their hand, in world space)
function drawTeamTag() {
  if (!coop()) return;
  if (P.down) {
    ctx.save();
    ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 3; ctx.globalAlpha = .9;
    ctx.beginPath(); ctx.arc(P.x, P.y, 26, -Math.PI / 2, -Math.PI / 2 + Math.max(0, P.downT / DOWN_T) * Math.PI * 2); ctx.stroke();
    if (P.revT > 0) { ctx.strokeStyle = '#7fd69b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(P.x, P.y, 33, -Math.PI / 2, -Math.PI / 2 + Math.min(1, P.revT / REVIVE_T) * Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  if (P === ME) return;
  ctx.save(); ctx.font = 'bold 13px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(P.name, P.x, P.y - 30); ctx.fillStyle = P.col; ctx.fillText(P.name, P.x, P.y - 30);
  ctx.restore();
}
// big line in the middle of the screen while you're down or out
function drawDownScreen() {
  if (!coop() || !(ME.down || ME.out)) return;
  ctx.save(); ctx.textAlign = 'center'; ctx.font = '28px "Black Ops One", Impact, sans-serif'; ctx.lineWidth = 5; ctx.strokeStyle = '#000';
  const t = ME.down ? `DOWN · ${Math.ceil(ME.downT)}` : 'OUT UNTIL THE HIDEOUT', y = VH * .3;
  ctx.strokeText(t, VW / 2, y); ctx.fillStyle = ME.down ? '#ff5a3a' : '#b8b2a4'; ctx.fillText(t, VW / 2, y);
  if (ME.down && ME.revT > 0) { ctx.font = '16px "Chakra Petch", sans-serif'; ctx.lineWidth = 4; const s = 'Being revived'; ctx.strokeText(s, VW / 2, y + 28); ctx.fillStyle = '#7fd69b'; ctx.fillText(s, VW / 2, y + 28); }
  ctx.restore();
}
// teammates off the edge of your screen get an arrow in their colour (see drawOffscreen)
function teamMarkers() {
  const out = [];
  if (coop()) for (const p of G.players) if (p !== ME && !p.out) out.push({ x: p.x, y: p.y, col: p.col, name: p.name, down: !!p.down });
  return out;
}
// the teammates list under your hearts: name, hearts, down or out
function teamHTML() {
  if (!coop()) return '';
  return G.players.filter(p => p !== ME).map(p => {
    const st = p.out ? '<em>out</em>' : p.down ? `<em>down ${Math.ceil(p.downT)}</em>` : '';
    return `<div class="tm ${p.down ? 'down' : ''} ${p.out ? 'out' : ''}" style="--pc:${p.col}"><b>${esc(p.name)}</b><span class="th">${asPlayer(p, heartsHTML)}</span>${st}</div>`;
  }).join('');
}

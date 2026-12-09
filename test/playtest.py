"""A bot that plays whole runs (not a pass/fail test): explores, fights, loots, does missions, fights bosses,
shops and tunes in the Hideout. Prints per-stage numbers and saves screenshots, for playtest feedback.
Usage: python3 test/playtest.py [runs] [seed-starter-index]"""
import asyncio, pathlib, json, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
import os
URL = os.environ.get('IGP_URL') or 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = pathlib.Path(os.environ.get('IGP_OUT') or ROOT / 'test' / 'shots' / 'playtest')
OUT.mkdir(parents=True, exist_ok=True)

BOT = r"""
window.__PT = (() => {
  const I = IGP, G = I.G, inp = I.input;
  const M = { stages: [], hubs: [], dead: false, won: false };
  let cur = null, stuckT = 0, lastX = 0, lastY = 0, wander = null, wanderT = 0, coolE = 0, holdLoot = null, pendingLeave = 0, lastHearts = 0;
  const P = () => I.P;
  const d2 = (a, b, x, y) => (a - x) ** 2 + (b - y) ** 2;
  const revealed = (x, y) => { if (!G.fog) return true; const n = G.fogN, i = Math.floor(x / 110), j = Math.floor(y / 110); return i >= 0 && j >= 0 && i < n && j < n && G.fog[j * n + i]; };
  function begin() {
    cur = { stage: G.stage, runT0: G.runTime, kills0: G.kills, gold0: G.gold, goldEarned: 0, heartsLost: 0, hitsTaken: 0, quiet: 0, fight: 0, dry: 0, opened: 0, crates: 0, gunsTaken: 0, gunsSwapped: 0, partsTaken: 0,
      missions: 0, missionsDone: 0, rounds: 0, pickedAmmo: 0, spawned0: G.stats.spawned || 0, bossT: null, bossStart: null, wantedStart: null, wantedT: null, peakAlive: 0, aliveSum: 0, frames: 0, dmg0: G.stats.dmg, explored: 0, dps0: Math.round(I.stats(G.loadout[G.cur]).dps), dashes: 0, eFound: 0 };
    M.stages.push(cur); lastHearts = P().hearts;
  }
  let prevAmmo = null;
  const ammoTotal = () => G.loadout.reduce((a, q) => a + (q && q.ammo > 0 ? q.ammo : 0), 0) + Object.values(G.ammo).reduce((a, v) => a + v, 0);
  function gunVal(g) { const S = I.stats(g); return S.dps * (G.limitedAmmo && G.ammo[g.type] <= 0 && !(g.ammo > 0) ? .2 : 1); }
  function move(dx, dy) { const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; inp.keys.KeyD = dx > .38; inp.keys.KeyA = dx < -.38; inp.keys.KeyS = dy > .38; inp.keys.KeyW = dy < -.38; }
  function goTo(x, y) {
    const p = P(); const wp = I.navTarget({ x: p.x, y: p.y, r: p.r || 14 }, x, y) || { x, y };
    if (wander && wanderT > 0) { move(wander.x, wander.y); return; }
    move(wp.x - p.x, wp.y - p.y);
  }
  function aimAt(x, y) { inp.mx = innerWidth / 2 + (x - G.cam.x) * I.ZOOM(); inp.my = innerHeight / 2 + (y - G.cam.y) * I.ZOOM(); }
  function pressE(obj) { if (coolE > 0) return; coolE = .35; I.interactDown(); I.interactUp(); }
  function pickGoal() {
    const p = P();
    { let best = null, bd = 1e12; const low = G.limitedAmmo && G.loadout.every(q => !q || (q.ammo || 0) + G.ammo[q.type] < I.stats(q).mag * 2); if (low) for (const o of G.obstacles) if (!o.dead && o.kind === 'bammo' && (revealed(o.x, o.y))) { const d = d2(o.x, o.y, p.x, p.y); if (d < bd) { bd = d; best = o; } } if (best) return { x: best.x, y: best.y, kind: 'smash', o: best }; }
    if (P().hearts < P().maxHearts) { let best = null, bd = 1e12; for (const q of G.pickups) if (q.kind === 'heal') { const d = d2(q.x, q.y, p.x, p.y); if (d < bd) { bd = d; best = q; } } if (best && bd < 1400 * 1400) return { x: best.x, y: best.y, kind: 'heal' }; }
    let best = null, bd = 1e12; const cons = (x, y, o, w = 1) => { const d = d2(x, y, p.x, p.y) * w; if (d < bd) { bd = d; best = { x, y, ...o }; } };
    for (const L of G.loot) if (!L.dead && L.t > .4 && !L.skip) cons(L.x, L.y, { kind: 'loot', L }, .5);
    for (const c of G.chests) if (!c.open && c.kind !== 'fence' && (revealed(c.x, c.y) || d2(c.x, c.y, p.x, p.y) < 900 * 900)) cons(c.x, c.y, { kind: 'chest', c }, .7);
    for (const l of G.lootables) if (!l.open && revealed(l.x, l.y) && !l.skip) cons(l.x, l.y, { kind: 'lootable', l }, 1.2);
    for (const m of G.missions) if (m.found && m.state !== 'done') { if (m.type === 'bounty' && m.state === 'idle') cons(m.x, m.y, { kind: 'beacon', m }, .8); if (m.type === 'hold' && m.state !== 'done') cons(m.x, m.y, { kind: 'hold', m }, .6); if (m.type === 'nest' && m.e && !m.e.dead) cons(m.e.x, m.e.y, { kind: 'nest', m }, .9); }
    if (best && bd < 2200 * 2200 && !(G.stageTime > 200 && G.portal && G.portal.found)) return best;
    const exploredFrac = G.fog ? G.fog.reduce((a, v) => a + v, 0) / G.fog.length : 1;
    if (G.portal && G.portal.found && (exploredFrac > .5 || G.stageTime > 200 || G.portal.state === 'open')) return { x: G.portal.x, y: G.portal.y, kind: 'portal' };
    if (G.fog) { // nearest unrevealed cell
      const n = G.fogN; let bx = null, bdd = 1e12;
      for (let k = 0; k < 220; k++) { const i = (Math.random() * n) | 0, j = (Math.random() * n) | 0; if (G.fog[j * n + i]) continue; const x = i * 110 + 55, y = j * 110 + 55; const d = d2(x, y, p.x, p.y); if (d < bdd) { bdd = d; bx = { x, y }; } }
      if (bx) { cur.exploreGoal = bx; return { ...bx, kind: 'explore' }; }
    }
    if (G.portal) return { x: G.portal.x, y: G.portal.y, kind: 'portal' };
    return null;
  }
  let goal = null, goalT = 0;
  function stage(dt) {
    const p = P(); inp.keys = {}; inp.down = false; inp.rdown = false; inp.clicked = false;
    if (!cur || cur.stage !== G.stage) begin();
    coolE -= dt; wanderT -= dt; goalT -= dt; cur.frames++;
    // bookkeeping
    if (p.hearts < lastHearts) { cur.heartsLost += (lastHearts - p.hearts) / 2; cur.hitsTaken++; } lastHearts = p.hearts;
    let alive = 0; for (const e of G.enemies) if (!e.dead && !e.boss && !e.nest && !e.dummy) alive++; cur.peakAlive = Math.max(cur.peakAlive, alive); cur.aliveSum += alive;
    if (G.boss && !G.boss.dead && cur.bossStart == null) cur.bossStart = G.stageTime;
    if (G.boss && G.boss.dead && cur.bossT == null && cur.bossStart != null) cur.bossT = +(G.stageTime - cur.bossStart).toFixed(1);
    if (G.wanted && G.wanted.e && cur.wantedStart == null) cur.wantedStart = G.stageTime;
    if (G.wanted && G.wanted.done && cur.wantedT == null && cur.wantedStart != null) cur.wantedT = +(G.stageTime - cur.wantedStart).toFixed(1);
    const g = G.loadout[G.cur], S = I.stats(g);
    const at = ammoTotal(); if (prevAmmo != null) { if (at < prevAmmo) cur.rounds += prevAmmo - at; else cur.pickedAmmo += at - prevAmmo; } prevAmmo = at;
    const dryNow = G.limitedAmmo && g.ammo <= 0 && G.ammo[g.type] <= 0;
    if (G.limitedAmmo && g.ammo <= 0 && G.ammo[g.type] <= 0 && !(S.fx && S.fx.infinite)) { cur.dry += dt; const j = G.loadout.findIndex(q => q && (q.ammo > 0 || G.ammo[q.type] > 0)); if (j >= 0 && j !== G.cur) I.switchGun(j); }
    // the nearest enemy we can see
    let near = null, nd = 1e12;
    for (const e of G.enemies) { if (e.dead || e.under || e.dummy) continue; const d = d2(e.x, e.y, p.x, p.y); if (d < 700 * 700 && d < nd && I.losClear(p.x, p.y, e.x, e.y)) { nd = d; near = e; } }
    if (G.boss && !G.boss.dead && I.losClear(p.x, p.y, G.boss.x, G.boss.y) && d2(G.boss.x, G.boss.y, p.x, p.y) < 800 * 800 && (!near || nd > 160 * 160)) { near = G.boss; nd = d2(near.x, near.y, p.x, p.y); }
    // dodge: enemy bullets about to hit
    let threat = false; for (const b of G.ebullets) { const dd = d2(b.x, b.y, p.x, p.y); if (dd < 70 * 70) { const vx = b.vx, vy = b.vy, rx = p.x - b.x, ry = p.y - b.y; if (vx * rx + vy * ry > 0) { threat = true; break; } } }
    if (near) {
      cur.fight += dt; aimAt(near.x, near.y); const eff = { sniper: 720, launcher: 460, ar: 480, pistol: 380, smg: 330, shotgun: 230 }[g.type] || 380;
      inp.down = Math.sqrt(nd) < eff; inp.rdown = (g.type === 'sniper' || g.type === 'ar') && Math.sqrt(nd) > 200;
      const d = Math.sqrt(nd), want = { sniper: 420, launcher: 340, ar: 280, pistol: 240, smg: 220, shotgun: 150 }[g.type] || 240;
      const ax = (near.x - p.x) / d, ay = (near.y - p.y) / d, side = (Math.floor(G.time / 2.3) % 2 ? 1 : -1);
      let mx = -ay * side, my = ax * side; if (d < want * .7) { mx -= ax * 1.4; my -= ay * 1.4; } else if (d > want * 1.3) { mx += ax; my += ay; }
      if (wander && wanderT > 0) { mx = wander.x; my = wander.y; }
      const push = G.stageTime > 200 || dryNow || (G.portal && G.portal.state === 'open');
      if (push) { if (!goal || goalT <= 0) { goal = pickGoal(); goalT = 4; } }
      if (push && goal) { goTo(goal.x, goal.y); const it = I.findInteract(); if (goal.kind === 'portal' && it && it.kind === 'portal') { pressE(); if (G.portal.state === 'open') pressE(); } }
      else move(mx, my);
      if ((threat || d < (near.r || 14) + 40) && p.dashCd <= 0) { inp.keys.Space = true; cur.dashes++; }
    } else {
      cur.quiet += dt;
      if (g.ammo < S.mag * .5 && g.reloadT <= 0 && (!G.limitedAmmo || G.ammo[g.type] > 0)) inp.keys.KeyR = true;
      if (!goal || goalT <= 0 || (goal.kind === 'explore' && G.fog && revealed(goal.x, goal.y))) { goal = pickGoal(); goalT = 6; }
      if (goal) {
        const dd = Math.sqrt(d2(goal.x, goal.y, p.x, p.y));
        if (goal.kind === 'smash') { aimAt(goal.x, goal.y); if (dd < 60) inp.keys.Space = P().dashCd <= 0; goTo(goal.x, goal.y); if (goal.o.dead) goal = null; }
        else if (goal.kind === 'hold') { if (dd > 80) goTo(goal.x, goal.y); else move(Math.cos(G.time), Math.sin(G.time)); }
        else if (dd > 42) goTo(goal.x, goal.y);
        else {
          const it = I.findInteract();
          if (goal.kind === 'loot' && goal.L && !goal.L.dead) {
            const L = goal.L, item = L.item;
            if (item.kind === 'gun') {
              const worst = G.loadout.reduce((w, q, i) => q && (w < 0 || gunVal(q) < gunVal(G.loadout[w])) ? i : w, -1), hasEmpty = G.loadout.some(q => !q);
              if (hasEmpty) { I.collectLoot(L); cur.gunsTaken++; }
              else if (gunVal(item) > gunVal(G.loadout[worst]) * 1.1) { I.switchGun(worst); I.equipLoot(L); cur.gunsSwapped++; }
              else if (G.stash.length < G.stashCap) { I.collectLoot(L); cur.gunsTaken++; } else L.skip = true;
            } else { const n0 = G.bin.length; I.collectLoot(L); if (G.bin.length > n0) cur.partsTaken++; else L.skip = true; }
            goal = null;
          } else if (goal.kind === 'chest') { if (it && it.kind === 'chest') { pressE(); cur.crates++; } goal = null; goalT = 0; }
          else if (goal.kind === 'lootable') { if (it && it.kind === 'lootable') { pressE(); cur.opened++; } else goal.l.skip = true; goal = null; }
          else if (goal.kind === 'beacon') { if (it && it.kind === 'beacon') pressE(); goal = null; }
          else if (goal.kind === 'portal') { if (it && it.kind === 'portal') { pressE(); if (G.portal.state === 'open') pressE(); } }
          else goal = null;
        }
      }
    }
    // unstick
    if (cur.frames % 60 === 0) { const mv = Math.hypot(p.x - lastX, p.y - lastY); if (mv < 25 && !near) { stuckT++; if (stuckT >= 2) { const a = Math.random() * 6.28; wander = { x: Math.cos(a), y: Math.sin(a) }; wanderT = .9; stuckT = 0; goal = null; } } else stuckT = 0; lastX = p.x; lastY = p.y; }
    cur.missions = G.missions.filter(m => m.found).length; cur.missionsDone = G.missions.filter(m => m.state === 'done').length;
    cur.explored = G.fog ? +(G.fog.reduce((a, v) => a + v, 0) / G.fog.length).toFixed(2) : 1;
    I.update(dt);
  }
  function finishStage() { if (!cur || cur.closed) return; cur.closed = true; cur.time = Math.round(G.runTime - cur.runT0); cur.kills = G.kills - cur.kills0; cur.dmg = Math.round(G.stats.dmg - cur.dmg0); cur.avgAlive = +(cur.aliveSum / Math.max(1, cur.frames)).toFixed(1); cur.goldAtEnd = G.gold; cur.gemsAtEnd = G.gems; cur.dpsEnd = Math.round(I.stats(G.loadout[G.cur]).dps); cur.roundsPerKill = +(cur.rounds / Math.max(1, cur.kills)).toFixed(1); cur.spawned = (G.stats.spawned || 0) - cur.spawned0; cur.lvl = Math.round(I.diffNow ? (1 + (I.diffNow() - 1) / .33) : 0); cur.bestGun = I.gunName(G.loadout[G.cur]); delete cur.exploreGoal; }
  // the hideout: heal, ammo, tune, upgrade parts, upcycle, leave
  function hub() {
    const U = I.UI, h = { stage: G.stage, gold0: G.gold, gems0: G.gems, spentAmmo: 0, spentHeal: 0, installs: 0, upcycles: 0, ranks: 0, sold: 0, synergies: I.synFound().size };
    // health
    U.openStation('medic'); for (const k of ['heart', 'heart', 'container', 'armor']) { const b = document.querySelector(`[data-act="supply"][data-k="${k}"]`); if (b && (k !== 'heart' || P().hearts < P().maxHearts)) { const g0 = G.gold; b.click(); h.spentHeal += g0 - G.gold; } } U.closeStation();
    // ammo for what we carry
    U.openStation('ammo'); for (const t of new Set(G.loadout.filter(Boolean).map(g => g.type))) { const bs = [...document.querySelectorAll(`[data-act="ammo"][data-t="${t}"]`)]; const fill = bs[bs.length - 1]; if (fill) { const g0 = G.gold; fill.click(); h.spentAmmo += g0 - G.gold; } } U.closeStation();
    // better parts: greedy DPS
    for (let pass = 0; pass < 3; pass++) for (const g of G.loadout.filter(Boolean)) {
      for (const p of G.bin.slice()) { if (!I.canInstall(g, p).ok) continue; const old = g.parts[p.slot], fee = old ? I.unboltFee(old) : 0; if (G.gold < fee) continue;
        const d0 = I.stats(g).dps; g.parts[p.slot] = p; I.touch(g); const d1 = I.stats(g).dps; g.parts[p.slot] = old; I.touch(g);
        if (d1 > d0 * 1.03) { g.parts[p.slot] = p; G.bin.splice(G.bin.indexOf(p), 1); if (old) G.bin.push(old); G.gold -= fee; I.touch(g); h.installs++; } }
    }
    // the Upcycler: four of the lowest loose parts at a time
    while (G.bin.filter(p => p.rarity <= 1 && !p.cursed).length >= 6) { const ids = G.bin.filter(p => p.rarity <= 1 && !p.cursed).sort((a, b) => a.rarity - b.rarity).slice(0, 4).map(p => p.id); U.bench.upKind = 'part'; U.bench.upIn = ids; U.upcycleRun(); h.upcycles++; }
    // sell what's left over if the bin is crowded
    while (G.bin.length > G.binCap - 3) { const p = G.bin.slice().sort((a, b) => a.rarity - b.rarity)[0]; G.gold += I.scrapValue(p); G.bin.splice(G.bin.indexOf(p), 1); h.sold++; }
    // gems: the main gun's brand, then its type
    const g = G.loadout[G.cur]; for (let k = 0; k < 10; k++) { const c1 = I.upCost('brand', g.brand), c2 = I.upCost('type', g.type); if (c1 != null && G.gems >= c1) { I.buyUpgrade('brand', g.brand); h.ranks++; } else if (c2 != null && G.gems >= c2) { I.buyUpgrade('type', g.type); h.ranks++; } else break; }
    // put the best gun in hand
    let bi = G.cur; G.loadout.forEach((q, i) => { if (q && gunVal(q) > gunVal(G.loadout[bi])) bi = i; }); I.switchGun(bi);
    h.goldLeft = G.gold; h.dps = Math.round(I.stats(G.loadout[G.cur]).dps); h.gun = I.gunName(G.loadout[G.cur]); h.synergiesAfter = I.synFound().size;
    M.hubs.push(h);
  }
  return { M, stage, hub, finishStage, begin };
})();
"""

async def run_one(b, idx, starter, shots):
    pg = await b.new_page(viewport={'width': 1440, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(300)
    await pg.click('#btnStart'); await pg.wait_for_timeout(150)
    await pg.click(f'#starterRow [data-i="{starter}"] .card'); await pg.wait_for_timeout(300)
    await pg.evaluate(BOT)
    await pg.evaluate(f'() => {{ window.__maxSt = {MAXST}; }}')
    await pg.evaluate('() => { const P = IGP.P; P.maxHearts = 200; P.hearts = 200; }')
    if GOD: await pg.evaluate('() => { IGP.G.god = true; window.__god = true; }')
    shot_n = 0
    for chunk in range(400):  # up to ~70 minutes of game time
        r = await pg.evaluate("""() => { const I = IGP, G = I.G, T = window.__PT;
          for (let f = 0; f < 600; f++) {
            if (G.state === 'gameover') { T.finishStage(); T.M.dead = true; return 'dead'; }
            if (G.state === 'victory' || G.won) { T.finishStage(); T.M.won = true; return 'won'; }
            if (G.hub) { T.finishStage(); T.hub(); I.leaveHub(); if (G.stage > window.__maxSt) return 'done'; if (window.__god) G.god = true; T.begin(); continue; }
            if (G.state !== 'play') { if (I.UI.closeStation) I.UI.closeStation(); if (I.UI.closeInv) I.UI.closeInv(); G.state = 'play'; }
            T.stage(1 / 60);
          }
          return 'go'; }""")
        if chunk % 25 == 5 and shots:
            await pg.evaluate("() => IGP.draw()"); await pg.screenshot(path=str(OUT / f'run{idx}_{shot_n:02d}.png')); shot_n += 1
        if r != 'go': break
    M = await pg.evaluate("() => window.__PT.M")
    M['result'] = r; M['errors'] = errs[:5]
    await pg.close()
    return M

GOD = 'god' in sys.argv
MAXST = next((int(a[7:]) for a in sys.argv if a.startswith('stages=')), 6)
async def main():
    runs = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 3
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        allM = []
        for i in range(runs):
            M = await run_one(b, i, i % 3, shots=(i == 0))
            allM.append(M)
            print(f'=== run {i} (starter {i % 3}): {M["result"]} errors={M["errors"]}')
            for s in M['stages']: print('  stage', json.dumps({k: s.get(k) for k in ('stage', 'time', 'kills', 'heartsLost', 'hitsTaken', 'quiet', 'fight', 'dry', 'opened', 'crates', 'gunsTaken', 'gunsSwapped', 'partsTaken', 'missions', 'missionsDone', 'bossT', 'wantedT', 'peakAlive', 'avgAlive', 'explored', 'dps0', 'dpsEnd', 'goldAtEnd', 'gemsAtEnd', 'dashes', 'rounds', 'pickedAmmo', 'roundsPerKill', 'spawned', 'bestGun')}, default=str))
            for h in M['hubs']: print('  hub  ', json.dumps(h))
        json.dump(allM, open(OUT / 'playtest.json', 'w'), default=str, indent=1)
        await b.close()

asyncio.run(main())

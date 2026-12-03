import asyncio, pathlib, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
JS = r"""
(seed) => {
  const I = IGP, G = I.G, log = []; const P = () => I.P;
  const types = ['pistol','smg','shotgun','ar'];
  I.UI.healthMode = 'hearts'; I.newRun(I.makeGun({ type: types[seed % 4], rarity: 0, level: 1, matchChance: .6 })); G.state = 'play'; window.__fees = 0; let legs = 0;
  const botStep = (f) => {
    const P = I.P, inp = I.input; let best = null, bd = 1e9;
    for (const e of G.enemies) { const d = (e.x-P.x)**2 + (e.y-P.y)**2; if (d < bd) { bd = d; best = e; } }
    if (G.boss && !G.boss.dead && bd > 110*110) { best = G.boss; bd = (best.x-P.x)**2 + (best.y-P.y)**2; }
    if (best) {
      const dx = best.x-P.x, dy = best.y-P.y, d = Math.sqrt(bd), z = I.ZOOM();
      inp.mx = innerWidth/2 + dx*z; inp.my = innerHeight/2 + dy*z; inp.down = true; inp.clicked = f % 8 == 0;
      const a = Math.atan2(dy, dx) + (d < 230 ? Math.PI*0.85 : Math.PI/2);
      inp.keys = { KeyD: Math.cos(a) > .3, KeyA: Math.cos(a) < -.3, KeyS: Math.sin(a) > .3, KeyW: Math.sin(a) < -.3, Space: d < 50 };
      if (P.x < 350) { inp.keys.KeyD = true; inp.keys.KeyA = false; } if (P.x > 2850) { inp.keys.KeyA = true; inp.keys.KeyD = false; }
      if (P.y < 350) { inp.keys.KeyS = true; inp.keys.KeyW = false; } if (P.y > 2850) { inp.keys.KeyW = true; inp.keys.KeyS = false; }
    } else inp.down = false;
    let threat = null, td = 1e9;
    for (const b of G.ebullets) { const rx = P.x - b.x, ry = P.y - b.y, d2 = rx*rx + ry*ry; const v = Math.hypot(b.vx, b.vy) || 1; if (d2 < 170*170 && (rx*b.vx + ry*b.vy) / v > 0 && d2 < td) { td = d2; threat = b; } }
    if (threat) { const v = Math.hypot(threat.vx, threat.vy) || 1, px = -threat.vy / v, py = threat.vx / v, side = ((P.x - threat.x) * px + (P.y - threat.y) * py) >= 0 ? 1 : -1;
      inp.keys = { KeyD: px*side > .3, KeyA: px*side < -.3, KeyS: py*side > .3, KeyW: py*side < -.3, Space: td < 45*45 }; }
    for (const e of G.enemies) if ((e.st === 'windup' || e.mode === 'charge') && (e.x-P.x)**2 + (e.y-P.y)**2 < 130*130) inp.keys.Space = true;
  };
  const shop = () => {
    const all = [...G.loadout, ...G.stash].filter(Boolean);
    all.sort((a, b) => I.stats(b).dps - I.stats(a).dps);
    G.loadout = [0,1,2,3].map(i => all[i] || null); G.stash = all.slice(4); G.cur = 0;
    let changed = true, n = 0;
    while (changed && n++ < 50) { changed = false;
      for (const g of G.loadout) { if (!g) continue;
        for (const p of G.bin.slice()) { if (!I.canInstall(g, p).ok) continue;
          if (I.previewInstall(g, p).dps > I.stats(g).dps * 1.05) { const old = g.parts[p.slot]; const fee = old ? I.unboltFee(old) : 0; if (G.gold < fee) continue; G.gold -= fee; window.__fees = (window.__fees || 0) + fee; G.bin.splice(G.bin.indexOf(p), 1); g.parts[p.slot] = p; if (old) G.bin.push(old); I.touch(g); changed = true; }
        } } }
    // medic
    while (G.hearts && P.hearts < P.maxHearts - 1 && G.gold >= 40 * I.costScale()) { G.gold -= Math.round(40 * I.costScale()); P.hearts += 2; }
    // scrap stash guns and weakest parts so there's room
    for (const g of G.stash) G.gold += 10; G.stash = [];
    G.bin.sort((a, b) => b.rarity - a.rarity); while (G.bin.length > G.binCap - 4) { G.bin.pop(); G.gold += 7; }
  };
  for (let stage = 1; stage <= 5; stage++) {
    let f = 0, died = false;
    const stageLen = 60 * 200;
    for (; f < stageLen; f++) {
      botStep(f);
      if (f % 300 == 0) { // walk to an affordable chest (teleport stands in for walking)
        const ch = G.chests.filter(c => !c.open && c.kind !== 'fence' && c.cost <= G.gold).sort((a,b) => a.cost - b.cost)[0];
        if (ch) { I.P.x = ch.x; I.P.y = ch.y + 40; I.doInteract(); }
        for (const L of G.loot.slice()) if (L.t > .5) { I.P.x = L.x; I.P.y = L.y; I.doInteract(); }
        let bi = 0; G.loadout.forEach((g, i) => { if (g && I.stats(g).dps > I.stats(G.loadout[bi]).dps) bi = i; }); G.cur = bi;
      }
      I.update(1/60); if (G.state !== 'play') { died = true; break; }
    }
    if (died) { log.push(['DIED stage', stage, 'during stage at', Math.round(G.runTime)]); break; }
    const dpsBefore = Math.round(I.stats(G.loadout[0]).dps * I.P.dmgMult);
    I.P.x = G.portal.x; I.P.y = G.portal.y + 60; I.doInteract();
    const bossHp = Math.round(G.boss.maxHp);
    let bf = 0;
    for (; bf < 60 * 120 && G.boss && !G.boss.dead; bf++) { botStep(bf); I.update(1/60); if (G.state !== 'play') { died = true; break; } }
    if (died) { log.push(['DIED to boss stage', stage, 'boss hp left', Math.round(G.boss.hp), 'of', bossHp]); break; }
    const bossTime = Math.round(bf / 60);
    for (let k = 0; k < 120; k++) I.update(1/60);
    for (const g of [...G.loadout, ...G.stash, ...G.bin]) if (g && (g.kind === 'gun' ? I.gunRarity(g) : g.rarity) === 4) legs++;
    log.push({ stage, gems: G.stats.gems, hearts: I.P.hearts + '/' + I.P.maxHearts, enemyLv: I.enemyLevel(), gunLv: G.loadout[0].level, legendaries: legs, t: Math.round(G.runTime), diff: +I.diffNow().toFixed(2), lvl: G.level, hp: Math.round(I.P.hp) + '/' + I.P.maxHp, gold: G.gold, chests: G.stats.chests, kills: G.kills, dps: dpsBefore, bossHp, bossTime: G.boss && G.boss.dead ? bossTime : 'timeout', parts: G.bin.length, fees: window.__fees || 0, gun: I.stats(G.loadout[0]).tier + ' ' + G.loadout[0].brand + ' ' + G.loadout[0].type + ' L' + G.loadout[0].level + ' r' + I.gunRarity(G.loadout[0]) });
    if (!G.boss || !G.boss.dead) break;
    I.enterPortal(); shop(); I.leaveHub();
  }
  return log;
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        for seed in range(int(sys.argv[1]) if len(sys.argv) > 1 else 3):
            log = await pg.evaluate(JS, seed)
            print('--- run', seed)
            for l in log: print('  ', l)
        await b.close()
asyncio.run(main())

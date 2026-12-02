import asyncio, pathlib, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
JS = r"""
([seed, god]) => {
  const I = IGP, G = I.G;
  const g = I.makeGun({ type: ['pistol','smg','shotgun','ar'][seed % 4], rarity: 0, level: 1, matchChance: .6 });
  I.UI.healthMode = 'hearts'; I.UI.ammoMode = 'limited'; I.newRun(g); let dry = 0, got = 0, lastRes = null; G.state = 'play'; G.god = god;
  const log = []; let hits = 0, lastH = I.P.hearts;
  const prices = G.chests.map(c => c.kind + ':' + c.cost).slice(0, 6).join(' ');
  for (let f = 0; f < 60 * 300; f++) {
    const P = I.P, inp = I.input; let best = null, bd = 1e9;
    for (const e of G.enemies) { const d = (e.x-P.x)**2 + (e.y-P.y)**2; if (d < bd) { bd = d; best = e; } }
    if (best) {
      const dx = best.x-P.x, dy = best.y-P.y, d = Math.sqrt(bd), z = I.ZOOM();
      inp.mx = innerWidth/2 + dx*z; inp.my = innerHeight/2 + dy*z; inp.down = true; inp.clicked = f % 8 == 0;
      const a = Math.atan2(dy, dx) + (d < 200 ? Math.PI*0.85 : Math.PI/2);
      inp.keys = { KeyD: Math.cos(a) > .3, KeyA: Math.cos(a) < -.3, KeyS: Math.sin(a) > .3, KeyW: Math.sin(a) < -.3, Space: best.st === 'lunge' && d < 120 };
      if (P.x < 350) { inp.keys.KeyD = true; inp.keys.KeyA = false; } if (P.x > 2850) { inp.keys.KeyA = true; inp.keys.KeyD = false; }
      if (P.y < 350) { inp.keys.KeyS = true; inp.keys.KeyW = false; } if (P.y > 2850) { inp.keys.KeyW = true; inp.keys.KeyS = false; }
    } else inp.down = false;
    // dodge: sidestep the nearest incoming bullet, dash through lunges
    let threat = null, td = 1e9;
    for (const b of G.ebullets) { const rx = P.x - b.x, ry = P.y - b.y, d2 = rx*rx + ry*ry; const v = Math.hypot(b.vx, b.vy) || 1; if (d2 < 170*170 && (rx*b.vx + ry*b.vy) / v > 0 && d2 < td) { td = d2; threat = b; } }
    if (threat) { const v = Math.hypot(threat.vx, threat.vy) || 1, px = -threat.vy / v, py = threat.vx / v, side = ((P.x - threat.x) * px + (P.y - threat.y) * py) >= 0 ? 1 : -1;
      inp.keys = { KeyD: px*side > .3, KeyA: px*side < -.3, KeyS: py*side > .3, KeyW: py*side < -.3, Space: td < 45*45 }; }
    for (const e of G.enemies) if (e.st === 'windup' && (e.x-P.x)**2 + (e.y-P.y)**2 < 110*110 && e.stT < .12) inp.keys.Space = true;
    I.update(1/60);
    if (G.loadout[0].ammo <= 0 && G.ammo[g.type] <= 0) dry++;
    if (lastRes != null && G.ammo[g.type] > lastRes) got += G.ammo[g.type] - lastRes; lastRes = G.ammo[g.type];
    if (I.P.hearts < lastH) hits += lastH - I.P.hearts; lastH = I.P.hearts;
    if (G.state !== 'play') { log.push(['DIED at', Math.round(G.runTime), 'kills', G.kills, 'gold', G.stats.gold]); break; }
    if (f % (60*60) == 0) log.push([Math.round(G.runTime) + 's', 'enemyLv', I.enemyLevel(), 'coeff', I.diffNow().toFixed(2), 'kills', G.kills, 'gold', G.stats.gold, 'alive', G.enemies.length, 'halfHeartsLost', hits, 'armed', G.enemies.filter(e => e.gun).length, 'mag', G.loadout[0].ammo, 'reserve', G.ammo[g.type] + '/' + G.ammoMax[g.type], 'dryFrames', dry, 'shots', G.loadout[0].shots, 'pickedUp', got, 'onGround', G.pickups.filter(p => p.kind === 'ammo').length]);
  }
  return { prices, log };
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        for seed, god in [(0, True), (1, True), (2, True), (3, True)]:
            r = await pg.evaluate(JS, [seed, god])
            print('--- seed', seed, 'god' if god else 'hearts', '| prices', r['prices'])
            for l in r['log']: print('  ', l)
        await b.close()
asyncio.run(main())

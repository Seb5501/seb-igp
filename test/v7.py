"""v7: the walkable hideout between stages, gems + upgrades, lockup, range dummies."""
import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, i)
    if not c: fails.append(n)

WALK = r"""([tx, ty]) => { const I = IGP, P = I.P;
  const go = (gx, gy) => { for (let f = 0; f < 500; f++) { const dx = gx - P.x, dy = gy - P.y; if (Math.hypot(dx, dy) < 12) break;
    I.input.keys = { KeyD: dx > 6, KeyA: dx < -6, KeyS: dy > 6, KeyW: dy < -6 }; I.update(1 / 60); } };
  go(P.x, 1350); go(tx, 1350); go(tx, ty); I.input.keys = {}; I.update(1 / 60); I.draw(); return [Math.round(P.x), Math.round(P.y)]; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for (W, H) in [(1440, 900), (1280, 720)]:
            pg = await b.new_page(viewport={'width': W, 'height': H})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(300)
            await pg.click('#btnStart'); await pg.wait_for_timeout(150)
            await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(300)
            ev = pg.evaluate
            # clear stage 1 quickly and step through the portal
            r = await ev("""() => { const I = IGP, G = I.G; G.enemies = []; G.portal.state = 'open'; G.gold = 2000; G.gems = 0; const t0 = G.runTime;
              for (let i = 0; i < 6; i++) G.bin.push(I.makePart({ level: 1 })); G.stash.push(I.makeGun({ rarity: 2, level: 1 }));
              I.enterPortal(); for (let i = 0; i < 120; i++) I.update(1 / 60); I.draw(); I.UI.hud();
              return { hub: G.hub, state: G.state, timeFrozen: G.runTime === t0, stations: G.stations.map(s => s.kind), dummies: G.enemies.filter(e => e.dummy).length, stage: document.getElementById('stageTxt').textContent }; }""")
            check(f'{W}: portal leads to the hideout (time frozen, stations, 3 dummies)', r['hub'] and r['state'] == 'play' and r['timeFrozen'] and set(r['stations']) >= {'fparts', 'fguns', 'ammo', 'medic', 'gems', 'lockup', 'exit'} and 'chop' not in r['stations'] and r['dummies'] == 3, r)
            await pg.wait_for_timeout(100); await pg.screenshot(path=str(OUT / f'v7_{W}_hub.png'))
            if W != 1440:
                # store screens must fit this smaller window too
                for kind in ['fparts', 'fguns', 'ammo', 'medic', 'gems', 'lockup']:
                    await ev(f"() => IGP.UI.openStation('{kind}')"); await pg.wait_for_timeout(100)
                    rr = await ev("() => { const b = document.getElementById('bench'); return { sh: b.scrollHeight, ch: b.clientHeight }; }")
                    check(f'{W}: {kind} screen fits without page scroll', rr['sh'] <= rr['ch'] + 1, rr)
                    await pg.screenshot(path=str(OUT / f'v7_{W}_{kind}.png'))
                    await ev("() => IGP.UI.closeStation()")
                check('no page errors', not errs, errs[:3]); await pg.close(); continue

            # walk to each shop and press E
            for kind in ['fparts', 'fguns', 'ammo', 'medic', 'gems', 'lockup']:
                pos = await ev(f"() => {{ const s = IGP.G.stations.find(s => s.kind === '{kind}'); return [s.x, s.y + 10]; }}")
                await ev(WALK, pos)
                await pg.keyboard.down('KeyE'); await pg.keyboard.up('KeyE'); await pg.wait_for_timeout(150)
                st = await ev("() => ({ state: IGP.G.state, store: IGP.UI.bench.store, tab: IGP.UI.bench.tab, name: (document.querySelector('.storehead h2') || {}).textContent, quip: (document.querySelector('.sh-q') || {}).textContent })")
                check(f'walk up to {kind} + E opens its own screen', st['state'] == 'shop' and st['store'] == kind and st['name'], st)
                await pg.screenshot(path=str(OUT / f'v7_store_{kind}.png'))
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
                check(f'Esc closes {kind}', await ev("IGP.G.state") == 'play')
            # range: shoot the dummies, ammo is free
            r = await ev("""() => { const I = IGP, G = I.G, P = I.P; P.x = 1150; P.y = 1730; const g = G.loadout[G.cur]; const pool0 = G.ammo[g.type];
              const d = G.enemies.find(e => e.dummy === 'flesh');
              for (let f = 0; f < 60 * 6; f++) { const t = G.enemies.find(e => e.dummy === 'flesh'); I.input.mx = innerWidth / 2 + (t.x - G.cam.x) * I.ZOOM(); I.input.my = innerHeight / 2 + (t.y - G.cam.y) * I.ZOOM(); I.input.down = true; I.input.clicked = f % 4 == 0; I.update(1 / 60); }
              I.input.down = false; I.draw();
              return { dps: Math.round(d.dps), total: Math.round(d.total), alive: !d.dead, x: d.x, poolSame: G.ammo[g.type] === pool0, kills: G.kills }; }""")
            check('range dummy shows DPS, never dies, ammo pool untouched', r['dps'] > 0 and r['alive'] and r['poolSame'] and r['x'] == 905, r)
            await pg.screenshot(path=str(OUT / 'v7_range.png'))
            # gems: buy upgrades, flat rank pricing (no focus tax)
            r = await ev("""() => { const I = IGP, G = I.G; G.gems = 60; const g = G.loadout[G.cur]; const d0 = I.stats(g).dps;
              const c1 = I.upCost('brand', g.brand); I.buyUpgrade('brand', g.brand); const d1 = I.stats(g).dps;
              const others = Object.keys(I.BRANDS).filter(b => b !== g.brand);
              I.buyUpgrade('brand', others[0]); I.buyUpgrade('brand', others[1]);
              const fresh = I.upCost('brand', others[2]), second = I.upCost('brand', g.brand);
              return { c1, dpsUp: d1 > d0, noFocus: G.focus === undefined, fresh, second, gems: G.gems }; }""")
            check('gem upgrade boosts that brand; a 4th brand costs the same as the 1st', r['c1'] == 2 and r['dpsUp'] and r['noFocus'] and r['fresh'] == 2 and r['second'] == 3 and r['gems'] == 54, r)
            # gem store UI: buy a card with two-step confirm
            await ev("() => { IGP.G.gems = 30; IGP.UI.openStation('gems'); }"); await pg.wait_for_timeout(100)
            g0 = await ev("IGP.G.gems")
            await pg.click('[data-act="gembuy"] >> nth=0'); await pg.wait_for_timeout(100)
            await pg.screenshot(path=str(OUT / 'v7_gem_confirm.png'))
            await pg.click('.pend [data-act="confirm"]'); await pg.wait_for_timeout(150)
            r = await ev(f"() => ({{ spent: {g0} - IGP.G.gems, pop: [...document.querySelectorAll('.goldpop.gem')].length }})")
            check('upgrade board: confirm spends gems and pops', r['spent'] > 0 and r['pop'] > 0, r)
            await pg.screenshot(path=str(OUT / 'v7_gems_after.png'))
            await ev("() => IGP.UI.closeStation()")
            # lockup: store a stash gun and a part, take them back
            r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; const g = G.stash[0], p = G.bin[0], s0 = G.stash.length, b0 = G.bin.length;
              U.openStation('lockup'); U.lockIn(g.id); U.lockIn(p.id); const inL = G.lockup.guns.includes(g) && G.lockup.parts.includes(p) && G.stash.length === s0 - 1 && G.bin.length === b0 - 1;
              U.renderBench(); const rows = document.querySelectorAll('.lk-row').length;
              U.lockOut(g.id); U.lockOut(p.id); const back = G.stash.includes(g) || G.loadout.includes(g);
              const only = G.loadout.filter(Boolean); let refused = false; if (only.length === 1) { U.lockIn(only[0].id); refused = G.loadout.includes(only[0]); } else refused = true;
              U.closeStation(); return { inL, rows, back, partBack: G.bin.includes(p), refused }; }""")
            check('lockup stores and returns guns/parts, keeps one gun on you', r['inL'] and r['back'] and r['partBack'] and r['refused'], r)
            # gems drop from elites and bosses
            r = await ev("""() => { const I = IGP, G = I.G; let n = 0; for (let i = 0; i < 400; i++) { const e = I.spawnEnemy('scav', 1600, 1700, true); G.pickups = []; I.killEnemy(e, {}); n += G.pickups.filter(p => p.kind === 'gem').length; } G.enemies = G.enemies.filter(e => e.dummy); G.pickups = [];
              return { elitesPerGem: +(400 / Math.max(1, n)).toFixed(1) }; }""")
            check('about 1 gem per 4 elites', 2.8 < r['elitesPerGem'] < 5.5, r)
            # leave in the van
            pos = await ev("() => { const s = IGP.G.stations.find(s => s.kind === 'exit'); return [s.x - 20, s.y]; }")
            await ev(WALK, pos); await pg.screenshot(path=str(OUT / 'v7_van.png'))
            await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(80)
            first = await ev("({ hub: IGP.G.hub, stage: IGP.G.stage })")
            await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(200)
            r = await ev("({ hub: IGP.G.hub, stage: IGP.G.stage, state: IGP.G.state, dummies: IGP.G.enemies.filter(e => e.dummy).length, walls: IGP.G.walls.length, hubWalls: IGP.G.walls.some(w => w.kind === 'building' || w.kind === 'stall' || w.kind === 'van') })")
            check('van needs two presses, then stage 2 starts clean', first['hub'] and not r['hub'] and r['stage'] == 2 and r['dummies'] == 0 and not r.get('hubWalls'), (first, r))
            check('no page errors', not errs, errs[:3])
            await pg.close()
        await b.close()
    print('FAILS:', fails)
if __name__ == '__main__':
    asyncio.run(main())

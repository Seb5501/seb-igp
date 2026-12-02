import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.click('#btnStart'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v3_01_starter.png'))
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(2600)
        # set the scene: armed scavs, melee in windup, a sniper aiming
        await pg.evaluate("""() => { const I = IGP, G = I.G, P = I.P; G.credits = -1e9; G.stageTime = 60; P.hearts = 3; P.armor = 1;
          const types = ['pistol','shotgun','sniper','smg','launcher'];
          types.forEach((t, i) => { const e = I.spawnEnemy('scav', P.x + 180 + i * 50, P.y - 160 + i * 70); e.gun = I.makeGun({ type: t, brand: { pistol: 'gravewood', shotgun: 'helix', sniper: 'dravek', smg: 'aetherion', launcher: 'blastwerk' }[t] }); e.ai = 'armed'; e.ag = { pistol: { range: [200,320], cd: 1.6, tele: .35, shots: 1, gap: 0, spd: 250, spread: .06, pellets: 1 }, shotgun: { range: [110,190], cd: 2.4, tele: .45, shots: 1, gap: 0, spd: 230, spread: .5, pellets: 5 }, sniper: { range: [380,520], cd: 3.8, tele: .9, shots: 1, gap: 0, spd: 720, spread: 0, pellets: 1, laser: true, heavy: true }, smg: { range: [170,280], cd: 2.6, tele: .4, shots: 4, gap: .1, spd: 235, spread: .18, pellets: 1 }, launcher: { range: [300,440], cd: 3.8, tele: .6, shots: 1, gap: 0, spd: 190, spread: 0, pellets: 1, rocket: true } }[t]; e.shootCd = 3; e.speed = 0; });
          const s = G.enemies[2]; s.aiming = true; s.aimT = 5; s.lockA = Math.atan2(P.y - s.y, P.x - s.x);
          for (let i = 0; i < 4; i++) { const m = I.spawnEnemy(i ? 'scav' : 'bruiser', P.x - 120 - i * 40, P.y + 60 + i * 30); m.st = 'windup'; m.stT = i ? .2 : .35; m.atkCd = 99; m.la = Math.atan2(P.y - m.y, P.x - m.x); m.speed = 0; }
        }""")
        await pg.mouse.move(1000, 300); await pg.wait_for_timeout(250)
        await pg.screenshot(path=str(OUT / 'v3_02_enemies.png'))
        # take a hit to see hearts drop
        await pg.evaluate("() => { const P = IGP.P; P.inv = 0; P.dashT = 0; }")
        await pg.evaluate("() => { IGP.G.god = false; }")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT / 'v3_03_hit.png'))
        st = await pg.evaluate("({ hearts: IGP.P.hearts, armor: IGP.P.armor, state: IGP.G.state })"); print('after hits', st)
        # shop with medic
        await pg.evaluate("() => { const G = IGP.G; G.enemies = []; G.boss = null; G.portal.state = 'open'; G.gold = 400; IGP.P.hearts = Math.max(IGP.P.hearts, 2); IGP.G.stash.push(IGP.makeGun({ level: 1 })); IGP.enterPortal(); }")
        await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.bin .market').scrollIntoView()")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v3_04_medic.png'))
        await pg.evaluate("document.getElementById('bench').scrollTop = 0")
        # level gap: push enemy level up and show a red outdated gun
        await pg.evaluate("() => { IGP.G.runTime = 60 * 30; IGP.UI.renderBench(); }")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v3_05_outdated.png'))
        print('errors', errs)
        await b.close()
asyncio.run(main())

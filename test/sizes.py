import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for (w, h) in [(1280, 720), (900, 760)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(2400)
            await pg.screenshot(path=str(OUT / f'sz_{w}_title.png'))
            await pg.evaluate("""() => { const I = IGP, G = I.G; I.UI.showScreen(null); document.getElementById('hud').classList.remove('hidden');
              I.newRun(I.makeGun({ type: 'ar', brand: 'dravek', rarity: 2, level: 2 }));
              for (let i = 0; i < 8; i++) G.bin.push(I.makePart({ luck: 1 })); G.stash.push(I.makeGun({ rarity: 3, level: 2 })); G.loadout[1] = I.makeGun({ rarity: 4, level: 2 });
              for (let i = 0; i < 30; i++) I.spawnEnemy(['scav','gunner','bruiser'][i%3], I.P.x + 200 + i*10, I.P.y - 150 + i*8, i%10==0); }""")
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=str(OUT / f'sz_{w}_play.png'))
            await pg.evaluate("() => { IGP.G.enemies = []; IGP.G.boss = null; IGP.enterPortal(); }")
            await pg.wait_for_timeout(600)
            await pg.screenshot(path=str(OUT / f'sz_{w}_shop.png'))
            print(w, h, 'errors', errs)
            await pg.close()
        await b.close()
asyncio.run(main())

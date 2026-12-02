import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        r = await pg.evaluate("""() => {
          const I = IGP, G = I.G, out = {}; const cv = document.getElementById('game'), c = cv.getContext('2d');
          I.newRun(I.makeGun({ type: 'smg', brand: 'aetherion', rarity: 3, level: 5 })); G.god = true; G.credits = -1e9; G.state = 'paused';
          const time = (label) => { let t = 0; for (let f = 0; f < 40; f++) { const t0 = performance.now(); I.draw(); c.getImageData(0,0,1,1); t += performance.now() - t0; } out[label] = (t/40).toFixed(2); };
          const saveObs = G.obstacles, saveCh = G.chests;
          G.obstacles = []; G.chests = []; time('ground only');
          G.obstacles = saveObs; G.chests = saveCh; time('world');
          for (let i = 0; i < 150; i++) { const a = Math.random()*6.28, d = 150 + Math.random()*400; I.spawnEnemy(['scav','rat','gunner','bruiser','shieldbot'][i%5], I.P.x + Math.cos(a)*d, I.P.y + Math.sin(a)*d, i%9==0); }
          time('150 enemies');
          for (const e of G.enemies) e.hp *= .5; time('150 + bars');
          return out;
        }""")
        print(r)
        await b.close()
asyncio.run(main())

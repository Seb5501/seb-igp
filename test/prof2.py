import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        r = await pg.evaluate("""() => { const I = IGP, G = I.G; I.newRun(I.makeGun({ type: 'smg', brand: 'aetherion', rarity: 3, level: 5 })); G.god = true; G.credits = -1e9; G.state='paused';
          for (let i = 0; i < 150; i++) { const a = Math.random()*6.28, d = 150 + Math.random()*400; I.spawnEnemy('scav', I.P.x + Math.cos(a)*d, I.P.y + Math.sin(a)*d); }
          const C = CanvasRenderingContext2D.prototype, stats = {};
          for (const fn of ['fillRect','stroke','fill','save','restore','arc','ellipse','fillText','strokeText','drawImage']) {
            const orig = C[fn]; stats[fn] = [0, 0];
            C[fn] = function(...a) { const t = performance.now(); const r = orig.apply(this, a); stats[fn][0]++; stats[fn][1] += performance.now() - t; return r; };
          }
          for (let f = 0; f < 30; f++) IGP.draw();
          const out = {}; for (const k in stats) out[k] = [stats[k][0]/30|0, (stats[k][1]/30).toFixed(2)];
          // which fillRect is slow? time big vs small
          return out; }""")
        print(r)
        await b.close()
asyncio.run(main())

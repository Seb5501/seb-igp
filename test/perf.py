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
          const I = IGP, G = I.G;
          I.newRun(I.makeGun({ type: 'smg', brand: 'aetherion', rarity: 3, level: 5 })); G.god = true;
          for (let i = 0; i < 150; i++) { const a = Math.random()*6.28, d = 150 + Math.random()*500; I.spawnEnemy(['scav','rat','gunner','bruiser','shieldbot'][i%5], I.P.x + Math.cos(a)*d, I.P.y + Math.sin(a)*d); }
          G.credits = -1e9;
          const P = I.P; let tu = 0, td = 0;
          for (let f = 0; f < 300; f++) {
            const e = G.enemies[0]; if (e) { I.input.mx = innerWidth/2 + (e.x-P.x); I.input.my = innerHeight/2 + (e.y-P.y); }
            I.input.down = true;
            let t0 = performance.now(); I.update(1/60); let t1 = performance.now(); I.draw(); let t2 = performance.now();
            tu += t1 - t0; td += t2 - t1;
            if (G.enemies.length < 140) for (let k = 0; k < 10; k++) I.spawnEnemy('scav', P.x + 400, P.y + k*20 - 100);
          }
          return { update_ms: (tu/300).toFixed(2), draw_ms: (td/300).toFixed(2), enemies: G.enemies.length, bullets: G.bullets.length, fx: G.fx.length, texts: G.texts.length };
        }""")
        print(r)
        await b.close()
asyncio.run(main())

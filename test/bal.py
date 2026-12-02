import asyncio, pathlib, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        for trial in range(int(sys.argv[1]) if len(sys.argv) > 1 else 3):
            res = await pg.evaluate("""(trial) => {
              const I = IGP, G = I.G;
              const types = ['pistol','smg','shotgun','ar'];
              const g = I.makeGun({ type: types[trial % 4], rarity: 0, level: 1, matchChance: .6 });
              I.newRun(g); G.state = 'play';
              const log = [];
              for (let f = 0; f < 60 * 300; f++) {
                const P = I.P, inp = I.input;
                let best = null, bd = 1e9;
                for (const e of G.enemies) { const d = (e.x-P.x)**2 + (e.y-P.y)**2; if (d < bd) { bd = d; best = e; } }
                if (best) {
                  const dx = best.x-P.x, dy = best.y-P.y, d = Math.sqrt(bd), z = I.ZOOM();
                  inp.mx = innerWidth/2 + dx*z; inp.my = innerHeight/2 + dy*z; inp.down = true; inp.clicked = f % 8 == 0;
                  const a = Math.atan2(dy, dx) + (d < 220 ? Math.PI*0.85 : Math.PI/2);
                  inp.keys = { KeyD: Math.cos(a) > .3, KeyA: Math.cos(a) < -.3, KeyS: Math.sin(a) > .3, KeyW: Math.sin(a) < -.3, Space: d < 45 };
                  if (P.x < 350) { inp.keys.KeyD = true; inp.keys.KeyA = false; } if (P.x > 2850) { inp.keys.KeyA = true; inp.keys.KeyD = false; }
                  if (P.y < 350) { inp.keys.KeyS = true; inp.keys.KeyW = false; } if (P.y > 2850) { inp.keys.KeyW = true; inp.keys.KeyS = false; }
                } else { inp.down = false; }
                I.update(1/60);
                if (G.state !== 'play') { log.push(['DIED', Math.round(G.runTime), G.kills, G.stats.gold]); break; }
                if (f % (60*30) == 0) log.push([Math.round(G.runTime), 'hp', Math.round(P.hp), 'kills', G.kills, 'gold', G.stats.gold, 'lvl', G.level, 'en', G.enemies.length, 'diff', I.diffNow().toFixed(2), 'dps', Math.round(I.stats(g).dps*P.dmgMult)]);
              }
              return { type: g.type, brand: g.brand, log };
            }""", trial)
            print(res['brand'], res['type'])
            for l in res['log']: print('  ', l)
        await b.close()
asyncio.run(main())

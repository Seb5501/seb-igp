import asyncio, pathlib, collections
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1920, 'height': 1080})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.evaluate("""() => { const I = IGP, G = I.G; I.newRun(I.makeGun({ type: 'smg', brand: 'aetherion', rarity: 3, level: 5 })); G.god = true; G.credits = -1e9; G.state='paused';
          for (let i = 0; i < 150; i++) { const a = Math.random()*6.28, d = 150 + Math.random()*400; I.spawnEnemy('scav', I.P.x + Math.cos(a)*d, I.P.y + Math.sin(a)*d); } }""")
        cdp = await pg.context.new_cdp_session(pg)
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {'interval': 100})
        await cdp.send('Profiler.start')
        await pg.evaluate("() => { for (let f = 0; f < 60; f++) IGP.draw(); }")
        prof = (await cdp.send('Profiler.stop'))['profile']
        nodes = {n['id']: n for n in prof['nodes']}
        self_t = collections.Counter()
        dt = prof['timeDeltas']
        for s, d in zip(prof['samples'], dt):
            n = nodes[s]; cf = n['callFrame']; self_t[cf['functionName'] + ':' + str(cf['lineNumber'])] += d
        for k, v in self_t.most_common(15): print(f'{v/1000:8.1f}ms  {k}')
        await b.close()
asyncio.run(main())

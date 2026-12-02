import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.click('#btnStart'); await pg.click('#starterRow [data-i="1"] .card'); await pg.wait_for_timeout(2500)
        await pg.evaluate("() => { const P = IGP.P; P.shield = 0; P.hp = 1; P.hearts = 1; P.armor = 0; P.inv = 0; P.shDelay = 99; for (let i = 0; i < 3; i++) { const e = IGP.spawnEnemy('scav', P.x + 60, P.y + i * 20); e.atkCd = 0; } }")
        await pg.wait_for_timeout(3000)
        print('state', await pg.evaluate("IGP.G.state"))
        await pg.screenshot(path=str(ROOT / 'test/shots/16_over.png'))
        await pg.click('[data-act2="again"]'); await pg.wait_for_timeout(300)
        print('after again', await pg.evaluate("IGP.G.state"))
        print('errors', errs)
        await b.close()
asyncio.run(main())

import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('#btnHow'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#how .scroll-y').scrollTop = 99999")
        await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(ROOT / 'test/shots/v2_10_how.png'))
        await b.close()
asyncio.run(main())

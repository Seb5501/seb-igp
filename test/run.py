import asyncio, sys, json, pathlib
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
OUT.mkdir(exist_ok=True)

BOT = """
window.__bot = setInterval(() => {
  const I = window.IGP; if (!I || I.G.state !== 'play') return;
  const P = I.P, G = I.G, inp = I.input;
  let best = null, bd = 1e9;
  for (const e of G.enemies) { const d = (e.x-P.x)**2 + (e.y-P.y)**2; if (d < bd) { bd = d; best = e; } }
  const sx = innerWidth/2, sy = innerHeight/2;
  if (best) {
    const dx = best.x - P.x, dy = best.y - P.y;
    inp.mx = sx + dx * 0.9; inp.my = sy + dy * 0.9; inp.down = true;
    // kite: move away if close, circle otherwise
    const d = Math.sqrt(bd);
    const a = Math.atan2(dy, dx) + (d < 160 ? Math.PI : Math.PI/2);
    inp.keys.KeyD = Math.cos(a) > .3; inp.keys.KeyA = Math.cos(a) < -.3;
    inp.keys.KeyS = Math.sin(a) > .3; inp.keys.KeyW = Math.sin(a) < -.3;
    inp.keys.Space = d < 60;
  } else { inp.down = false; }
}, 50);
"""

async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        pg.on('console', lambda m: errors.append('console.' + m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        await pg.goto(URL)
        await pg.wait_for_timeout(2600)
        await pg.screenshot(path=str(OUT / '01_title.png'))
        await pg.click('#btnHow'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / '02_how.png'))
        await pg.click('[data-close="how"]')
        await pg.click('#btnStart'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / '03_starter.png'))
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(300)
        await pg.evaluate(BOT)
        await pg.wait_for_timeout(9000)
        await pg.screenshot(path=str(OUT / '04_play.png'))
        info = await pg.evaluate("""() => { const G = IGP.G; return {state:G.state, t:G.runTime, kills:G.kills, gold:G.gold, hp:IGP.P.hp, enemies:G.enemies.length, bullets:G.bullets.length, lvl:G.level} }""")
        print('after 9s', info)
        # open a few chests with gold
        await pg.evaluate("IGP.G.gold += 400")
        for i in range(5):
            ok = await pg.evaluate("""(i) => { const G = IGP.G, P = IGP.P; const ch = G.chests.filter(c => !c.open && c.kind !== 'fence')[0]; if (!ch) return false; P.x = ch.x; P.y = ch.y + 40; return ch.kind; }""", i)
            await pg.wait_for_timeout(80)
            await pg.keyboard.press('KeyE')
            await pg.wait_for_timeout(900)
            print('opened', ok)
        # fence
        await pg.evaluate("""() => { const G = IGP.G, P = IGP.P; const ch = G.chests.find(c => c.kind === 'fence' && !c.open); if (ch) { P.x = ch.offers[1].x; P.y = ch.offers[1].y + 20; } }""")
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / '05_fence.png'))
        await pg.keyboard.press('KeyE')
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT / '06_loot.png'))
        # boss
        await pg.evaluate("() => { clearInterval(window.__bot); IGP.input.keys = {}; IGP.input.down = false; }")
        await pg.evaluate("""() => { const G = IGP.G, P = IGP.P; P.x = G.portal.x; P.y = G.portal.y + 60; }""")
        await pg.wait_for_timeout(200)
        await pg.keyboard.press('KeyE')
        await pg.evaluate(BOT)
        await pg.wait_for_timeout(4000)
        await pg.screenshot(path=str(OUT / '07_boss.png'))
        info = await pg.evaluate("""() => { const G = IGP.G; return {state:G.state, boss: G.boss && {hp:G.boss.hp, max:G.boss.maxHp, mode:G.boss.mode}, hp:IGP.P.hp} }""")
        print('boss', info)
        await pg.evaluate("() => { IGP.G.god = true; }")
        await pg.wait_for_timeout(8000)
        info = await pg.evaluate("""() => { const G = IGP.G; return {state:G.state, boss: G.boss && {hp:G.boss.hp, max:G.boss.maxHp, mode:G.boss.mode}, portal:G.portal.state} }""")
        print('boss after 8s', info)
        await pg.evaluate("() => { const b = IGP.G.boss; if (b && !b.dead) IGP.killEnemy(b); }")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("() => { clearInterval(window.__bot); IGP.input.keys = {}; IGP.input.down = false; }")
        await pg.evaluate("""() => { const G = IGP.G, P = IGP.P; P.x = G.portal.x; P.y = G.portal.y + 60; }""")
        await pg.wait_for_timeout(200)
        await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(200); await pg.keyboard.press('KeyE')
        await pg.wait_for_timeout(1200)
        await pg.evaluate("() => IGP.UI.openStation('chop')"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / '08_shop.png'), full_page=True)
        st = await pg.evaluate("IGP.G.state"); print('state', st)
        # hover a compatible part, then click it
        part = await pg.query_selector('.bpart:not(.no)')
        if part:
            await part.hover(); await pg.wait_for_timeout(400)
            await pg.screenshot(path=str(OUT / '09_hover.png'))
            await part.click(); await pg.wait_for_timeout(400)
            await pg.screenshot(path=str(OUT / '10_installed.png'))
        # hover a slot tile
        tile = await pg.query_selector('.ps.filled')
        if tile:
            await tile.hover(); await pg.wait_for_timeout(600)
            await pg.screenshot(path=str(OUT / '11_slot_hover.png'))
        await pg.click('[data-act="continue"], [data-act="closeinv"]'); await pg.evaluate("() => IGP.leaveHub()"); await pg.evaluate(BOT); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(OUT / '12_stage2.png'))
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=str(OUT / '13_inventory.png'))
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / '14_pause.png'))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.evaluate("() => { IGP.G.god = false; IGP.P.hp = 1; IGP.P.shield = 0; }")
        await pg.wait_for_timeout(5000)
        st = await pg.evaluate("IGP.G.state"); print('state end', st)
        if st != 'gameover':
            await pg.evaluate("() => { IGP.P.hp = 0.01; IGP.P.inv = 0; }")
            await pg.wait_for_timeout(3000)
        await pg.screenshot(path=str(OUT / '15_over.png'))
        await b.close()
    print('ERRORS:', len(errors))
    for e in errors[:30]: print(' ', e)

asyncio.run(main())

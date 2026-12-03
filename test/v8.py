"""v8: no text selection while shooting, no ammo in stages, no focus tax, clean part cards, centered store menus."""
import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
OUT.mkdir(exist_ok=True)
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, i)
    if not c: fails.append(n)

SETUP = """() => { const I = IGP, G = I.G; G.enemies = []; G.boss = null; G.portal.state = 'open'; G.gold = 900; G.loot = []; G.gems = 14;
  const t = G.loadout[0].type;
  G.stash.push(I.makeGun({ rarity: 3, level: 1, type: t }));
  if (!G.loadout[1]) G.loadout[1] = I.makeGun({ rarity: 2, level: 1, type: t === 'sniper' ? 'ar' : 'sniper' });
  for (let i = 0; i < 7; i++) G.bin.push(I.makePart({ level: 1, type: i % 2 ? t : undefined }));
  I.enterPortal(); }"""

CENTER = """(sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect();
  const host = el.closest('.placebody') || el.parentElement; const h = host.getBoundingClientRect();
  return { left: Math.round(r.left - h.left), right: Math.round(h.right - r.right), w: Math.round(r.width), hw: Math.round(h.width) }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for (W, H) in [(1440, 900), (1280, 720)]:
            pg = await b.new_page(viewport={'width': W, 'height': H})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(300); await pg.evaluate("IGP.UI.binDefault = 'all'")
            await pg.click('#btnStart'); await pg.wait_for_timeout(150)
            await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(300)
            ev = pg.evaluate
            if W == 1440:
                # hold the mouse to shoot, drag across the screen: nothing gets selected
                await pg.mouse.move(300, 300); await pg.mouse.down()
                for i in range(12): await pg.mouse.move(300 + i * 80, 300 + i * 30); await pg.wait_for_timeout(30)
                await pg.mouse.click(700, 500, click_count=2)
                await pg.mouse.up()
                sel = await ev("() => { const s = getSelection(); return { text: s.toString().length, ranges: s.rangeCount, collapsed: s.isCollapsed }; }")
                check('holding and dragging the mouse selects nothing', sel['text'] == 0 and (sel['ranges'] == 0 or sel['collapsed']), sel)
                await ev("() => { document.execCommand && document.execCommand('selectAll'); }")
                sa = await ev("() => getSelection().toString().length")
                check('select-all selects no page text either', sa == 0, sa)
                await ev("() => getSelection().removeAllRanges()")
                # stage: no ammo chests at all
                r = await ev("() => ({ caches: IGP.G.chests.filter(c => c.kind === 'ammo').length, kinds: [...new Set(IGP.G.chests.map(c => c.kind))] })")
                check('stage has no ammo boxes', r['caches'] == 0, r)
                # boss kill drops no ammo
                r = await ev("""() => { const I = IGP, G = I.G; const n0 = G.pickups.filter(p => p.kind === 'ammo').length; I.summonBoss();
                  const bo = G.boss || G.enemies.find(e => e.boss); if (bo) I.killEnemy(bo); for (let f = 0; f < 30; f++) I.update(1 / 60);
                  return { boss: !!bo, added: G.pickups.filter(p => p.kind === 'ammo').length - n0 }; }""")
                check('boss drops no ammo', r['boss'] and r['added'] == 0, r)
                await ev("() => { IGP.newRun(IGP.G.loadout[0]); IGP.G.state = 'play'; }"); await pg.wait_for_timeout(100)
                # Tab inventory: compact part cards, no stat lines
                await ev("() => { const I = IGP, G = I.G; for (let i = 0; i < 6; i++) G.bin.push(I.makePart({ level: 1 })); I.UI.openInv(); }"); await pg.wait_for_timeout(250)
                r = await ev("""() => { const c = [...document.querySelectorAll('.bpart')]; return { n: c.length, mods: document.querySelectorAll('.bpart .mods, .bpart .mod').length,
                  hasBrand: c.every(e => /·/.test(e.innerText)), maxH: Math.max(...c.map(e => e.getBoundingClientRect().height)) }; }""")
                check('inventory part cards: image + name + brand · part, no stats', r['n'] > 0 and r['mods'] == 0 and r['hasBrand'], r)
                await pg.screenshot(path=str(OUT / 'v8_inventory.png'))
                await pg.hover('.bpart'); await pg.wait_for_timeout(150)
                r = await ev("() => { const n = document.querySelector('.pv-note'); return n ? n.innerText : null; }")
                check('hovering a plain part adds no filler note under the stats', not r or 'green and red' not in r, r)
                await pg.screenshot(path=str(OUT / 'v8_inventory_hover.png'))
                await ev("() => IGP.UI.closeInv()"); await pg.wait_for_timeout(100)
            await ev(SETUP); await pg.wait_for_timeout(300)
            for kind in ['chop', 'medic', 'ammo', 'gems', 'lockup']:
                await ev(f"() => IGP.UI.openStation('{kind}')"); await pg.wait_for_timeout(250)
                await pg.screenshot(path=str(OUT / f'v8_{W}_{kind}.png'))
                if kind == 'chop':
                    r = await ev("() => ({ mods: document.querySelectorAll('.bpart .mods, .ps .mods').length, cards: document.querySelectorAll('.bpart').length })")
                    check(f'{W}: chop shop part cards have no stat lines', r['mods'] == 0 and r['cards'] > 0, r)
                if kind in ('medic', 'ammo', 'gems'):
                    r = await ev("""() => { const b = document.querySelector('.placebody'); if (!b) return null; const kids = [...b.children].filter(e => e.getBoundingClientRect().width > 0);
                      const h = b.getBoundingClientRect(); const L = Math.min(...kids.map(e => e.getBoundingClientRect().left)) - h.left, R = h.right - Math.max(...kids.map(e => e.getBoundingClientRect().right));
                      return { L: Math.round(L), R: Math.round(R), w: Math.round(h.width) }; }""")
                    check(f'{W}: {kind} content is centered', r is not None and abs(r['L'] - r['R']) <= 24, r)
                sc = await ev("() => { const b = document.getElementById('bench'); return { sh: b.scrollHeight, ch: b.clientHeight }; }")
                check(f'{W}: {kind} fits without page scroll', sc['sh'] <= sc['ch'] + 1, sc)
                await ev("() => IGP.UI.closeStation()"); await pg.wait_for_timeout(100)
            # gem prices: rank-based, same for any brand
            r = await ev("""() => { const I = IGP, G = I.G; G.gems = 99; const B = Object.keys(I.BRANDS); B.slice(0, 4).forEach(b => I.buyUpgrade('brand', b));
              return { next: I.upCost('brand', B[4]), again: I.upCost('brand', B[0]), focus: 'focus' in G }; }""")
            check(f'{W}: 5th brand costs 2 like the 1st; no focus state', r['next'] == 2 and r['again'] == 3 and not r['focus'], r)
            check(f'{W}: no page errors', not errs, errs)
            await pg.close()
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

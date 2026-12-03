import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, i)
    if not c: fails.append(n)

SETUP = """() => { const I = IGP, G = I.G; G.enemies = []; G.boss = null; G.portal.state = 'open'; G.gold = 900; G.loot = [];
  const t = G.loadout[0].type;
  G.stash.push(I.makeGun({ rarity: 3, level: 1, type: t }));
  if (!G.loadout[1]) G.loadout[1] = I.makeGun({ rarity: 2, level: 1, type: t === 'sniper' ? 'ar' : 'sniper' });
  for (let i = 0; i < 7; i++) G.bin.push(I.makePart({ level: 1, type: i % 2 ? t : undefined }));
  I.enterPortal(); I.UI.openStation('chop'); }"""

NOSCROLL = """() => { const b = document.getElementById('bench'), w = document.querySelector('.bwrap').getBoundingClientRect();
  const offs = [...document.querySelectorAll('#bench button, #bench .ps, #bench .pane')].filter(e => !e.closest('.bin-list, #stashList, .lk-list')).filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && (r.bottom > innerHeight + 1 || r.right > innerWidth + 1); }).length;
  return { sh: b.scrollHeight, ch: b.clientHeight, sw: b.scrollWidth, cw: b.clientWidth, bottom: Math.round(w.bottom), h: innerHeight, offs }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for (W, H) in [(1920, 1080), (1440, 900), (1366, 768), (1280, 720)]:
            pg = await b.new_page(viewport={'width': W, 'height': H})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(300); await pg.evaluate("IGP.UI.binDefault = 'all'")
            await pg.click('#btnStart'); await pg.wait_for_timeout(150)
            await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(300)
            ev = pg.evaluate
            await ev(SETUP); await pg.wait_for_timeout(500)
            for tab in ['bench', 'fparts', 'fguns', 'medic', 'ammo', 'gems', 'lockup']:
                await ev(f"() => {{ IGP.UI.bench.tab = '{tab}'; IGP.UI.renderBench(); }}"); await pg.wait_for_timeout(150)
                r = await ev(NOSCROLL)
                check(f'{W}x{H} {tab}: fits, no page scroll', r['sh'] <= r['ch'] + 1 and r['sw'] <= r['cw'] + 1 and r['offs'] == 0, r)
                if tab in ('bench', 'fparts', 'fguns'): await pg.screenshot(path=str(OUT / f'v5_{W}x{H}_{tab}.png'))
            await ev("() => { IGP.UI.bench.tab = 'bench'; IGP.UI.renderBench(); }")
            if W != 1440: await pg.close(); continue

            # ---- full interaction checks at 1440x900 ----
            # 1) loose part: click card -> confirm overlay, nothing changes yet
            r = await ev("""() => { const el = [...document.querySelectorAll('.bpart:not(.attached):not(.no)')][0]; const id = +el.dataset.id; const g0 = IGP.G.gold; el.querySelector('.bmods, .bs').click();
              const pend = document.querySelector('.bpart[data-id="' + id + '"] .pend'); const p = IGP.UI.findItem(id);
              return { id, pend: !!pend, txt: pend && pend.innerText, still: IGP.G.bin.includes(p), gold: IGP.G.gold - g0 }; }""")
            check('click loose part -> CONFIRM/CANCEL replaces the card, no change yet', r['pend'] and 'CONFIRM' in r['txt'] and 'CANCEL' in r['txt'] and r['still'] and r['gold'] == 0, r['txt'])
            await pg.wait_for_timeout(200); await pg.screenshot(path=str(OUT / 'v5_10_confirm_part.png'))
            await pg.click('.pend [data-act="cancel"]'); await pg.wait_for_timeout(100)
            r2 = await ev(f"() => ({{ pend: !!document.querySelector('.pend'), still: IGP.G.bin.includes(IGP.UI.findItem({r['id']})) }})")
            check('cancel closes overlay and keeps part', not r2['pend'] and r2['still'], r2)
            # 2) action button -> confirm -> installed, gold popup
            await ev("() => { const g = IGP.UI.bench.sel; const p = [...IGP.G.bin].find(p => IGP.canInstall(g, p).ok && g.parts[p.slot]); window._pid = p ? p.id : null; IGP.UI.renderBench(); }")
            pid = await ev("window._pid")
            if pid:
                await pg.click(f'.bpart[data-id="{pid}"] [data-act="bolt"]'); await pg.wait_for_timeout(100)
                lbl = await ev("document.querySelector('.pend [data-act=\"confirm\"]').innerText")
                g0 = await ev("IGP.G.gold")
                await pg.click('.pend [data-act="confirm"]'); await pg.wait_for_timeout(120)
                r = await ev(f"() => ({{ on: IGP.UI.bench.sel.parts[IGP.UI.findItem({pid}).slot] === IGP.UI.findItem({pid}), gold: IGP.G.gold, pop: (document.querySelector('.goldpop') || {{}}).textContent, tag: document.getElementById('goldTag').textContent }})")
                fee = g0 - r['gold']
                check('replace: confirm label shows cost, part installed, gold drops, "-Xg" pops', r['on'] and fee > 0 and (str(fee) + 'g') in lbl and r['pop'] == f'−{fee}g' and r['tag'] == f"{r['gold']}g", (lbl, fee, r['pop']))
                await pg.screenshot(path=str(OUT / 'v5_11_goldpop.png'))
            # 3) unbolt -> overlay on the slot tile -> confirm
            await pg.wait_for_timeout(1300)
            slot = await ev("document.querySelector('[data-act=\"remove\"]').dataset.slot")
            await pg.click(f'[data-act="remove"][data-slot="{slot}"]'); await pg.wait_for_timeout(100)
            r = await ev(f"() => ({{ inTile: !!document.querySelector('.ps[data-slot=\"{slot}\"] .pend'), still: !!IGP.UI.bench.sel.parts['{slot}'] }})")
            check('unbolt button turns the slot tile into confirm/cancel', r['inTile'] and r['still'], r)
            await pg.wait_for_timeout(200); await pg.screenshot(path=str(OUT / 'v5_12_confirm_unbolt.png'))
            g0 = await ev("IGP.G.gold")
            await pg.click(f'.ps[data-slot="{slot}"] .pend [data-act="confirm"]'); await pg.wait_for_timeout(100)
            r = await ev(f"() => ({{ gone: !IGP.UI.bench.sel.parts['{slot}'], d: {g0} - IGP.G.gold, pop: (document.querySelector('.goldpop') || {{}}).textContent }})")
            check('confirm unbolt removes part, charges fee, pops gold', r['gone'] and r['d'] > 0 and r['pop'] == f"−{r['d']}g", r)
            # 4) clicking elsewhere cancels a pending action
            await pg.click('[data-act="remove"] >> nth=0'); await pg.wait_for_timeout(80)
            await pg.click('.filters button >> nth=0'); await pg.wait_for_timeout(80)
            check('clicking elsewhere cancels', await ev("!document.querySelector('.pend') && !IGP.UI.bench.pending"))
            await pg.click('[data-act="remove"] >> nth=0'); await pg.wait_for_timeout(80)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(80)
            check('Esc cancels', await ev("!document.querySelector('.pend') && (IGP.G.state === 'shop' || IGP.G.state === 'inv')"))
            # 5) bolted part: body click jumps to host gun
            r = await ev("""() => { const el = document.querySelector('.bpart.attached'); const p = IGP.UI.findItem(+el.dataset.id); const host = IGP.UI.findHost(p);
              el.querySelector('.bn').click(); return { sel: IGP.UI.bench.sel === host, flash: !!document.querySelector('.ps.flash[data-slot="' + p.slot + '"]'), pend: !!document.querySelector('.pend') }; }""")
            check('click bolted part (not button) -> selects the gun it is on, flashes slot', r['sel'] and r['flash'] and not r['pend'], r)
            await pg.screenshot(path=str(OUT / 'v5_13_jump.png'))
            # 6) bolted part move button: says from X to Y, confirm moves it
            await ev("() => { IGP.UI.bench.sel = IGP.G.loadout[0]; IGP.UI.renderBench(); }")
            r = await ev("""() => { const b = document.querySelector('.bpart.attached [data-act="bolt"]'); if (!b) return null; const id = +b.dataset.id, p = IGP.UI.findItem(id), host = IGP.UI.findHost(p); window._mv = { id, host: host.id };
              return { txt: b.textContent, title: b.title, hostName: host && host.name }; }""")
            check('bolted part has a short "Move · Ng" button that names both guns on hover', r and r['txt'].startswith('Move') and 'Take it off' in r['title'], r)
            if r:
                mv = await ev("window._mv")
                await pg.click(f'.bpart[data-id="{mv["id"]}"] [data-act="bolt"]'); await pg.wait_for_timeout(100)
                ptxt = await ev("document.querySelector('.pend').innerText")
                await pg.wait_for_timeout(200); await pg.screenshot(path=str(OUT / 'v5_14_confirm_move.png'))
                g0 = await ev("IGP.G.gold")
                await pg.click('.pend [data-act="confirm"]'); await pg.wait_for_timeout(100)
                r2 = await ev(f"() => {{ const p = IGP.UI.findItem({mv['id']}); return {{ on: IGP.UI.bench.sel.parts[p.slot] === p, d: {g0} - IGP.G.gold }}; }}")
                check('move confirm text names both guns; confirm moves it', 'from' in ptxt and ' to ' in ptxt and r2['on'] and r2['d'] > 0, (ptxt.replace('\n', ' | ')[:120], r2))
            # 7) scrap: two-step, +Xg
            await ev("() => IGP.UI.renderBench()")
            sid = await ev("+document.querySelector('[data-act=\"scrap\"]').dataset.id")
            await pg.click(f'[data-act="scrap"][data-id="{sid}"]'); await pg.wait_for_timeout(80)
            still = await ev(f"IGP.G.bin.some(p => p.id === {sid})")
            g0 = await ev("IGP.G.gold")
            await pg.click('.pend [data-act="confirm"]'); await pg.wait_for_timeout(100)
            r = await ev(f"() => ({{ gone: !IGP.G.bin.some(p => p.id === {sid}), d: IGP.G.gold - {g0}, pop: (document.querySelector('.goldpop.plus') || {{}}).textContent }})")
            check('scrap is two-step and pops +Xg', still and r['gone'] and r['d'] > 0 and r['pop'] == f"+{r['d']}g", r)
            # 8) market buy pops gold
            await ev("() => { IGP.UI.bench.tab = 'fparts'; IGP.UI.renderBench(); }")
            g0 = await ev("IGP.G.gold")
            btn = await ev("!!document.querySelector('[data-act=\"buy\"]:not([disabled])')")
            if btn:
                await pg.click('[data-act="buy"]:not([disabled]) >> nth=0'); await pg.wait_for_timeout(100)
                r = await ev(f"() => ({{ d: {g0} - IGP.G.gold, pop: [...document.querySelectorAll('.goldpop')].map(e => e.textContent) }})")
                check('fence buy pops -Xg', r['d'] > 0 and f"−{r['d']}g" in r['pop'], r)
            # 9) chest in stage pops gold on HUD
            await ev("() => { IGP.UI.bench.tab = 'bench'; IGP.UI.renderBench(); }")
            await pg.click('[data-act="continue"], [data-act="closeinv"]'); await pg.wait_for_timeout(100); await ev("() => IGP.leaveHub()"); await pg.wait_for_timeout(200)
            r = await ev("""() => { const G = IGP.G, P = IGP.P; G.gold = 5000; const ch = G.chests.find(c => !c.open && c.kind !== 'black'); P.x = ch.x; P.y = ch.y + 30; G.enemies = []; IGP.update(1/60);
              const it = IGP.findInteract(); IGP.doInteract(); return { opened: ch.open, pop: [...document.querySelectorAll('.goldpop')].map(e => e.textContent), cost: ch.cost }; }""")
            check('gun crates in stages are free (no gold pop)', r['opened'] and r['cost'] == 0 and not r['pop'], r)
            await pg.wait_for_timeout(150)
            await pg.screenshot(path=str(OUT / 'v5_15_chestpop.png'))
            check('no page errors', not errs, errs[:3])
            await pg.close()
        await b.close()
    print('FAILS:', fails)
if __name__ == "__main__": asyncio.run(main())

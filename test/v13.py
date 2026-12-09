"""v13: HUD purse like the menus, flat restock price, stall table without frames, Violet from Seb's sketch
(6 ranks, diamonds, perk columns, one-click buy), smaller waves and softer WANTED on easier difficulty, quieter dash."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
OUT.mkdir(exist_ok=True)
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:320])
    if not c: fails.append(n)

async def boot(b, W, H):
    pg = await b.new_page(viewport={'width': W, 'height': H})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(300)
    await pg.click('#btnStart'); await pg.wait_for_timeout(150)
    await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
    return pg, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg, errs = await boot(b, 1440, 900)
        ev = pg.evaluate

        # ---- 1. the stage HUD shows gold and gems as "480g ◆7", like the menu headers
        await ev("() => { IGP.G.gold = 480; IGP.G.gems = 7; IGP.UI.hud(); }"); await pg.wait_for_timeout(100)
        r = await ev("""() => { const p = document.querySelector('#hud .purse'); return { txt: p && p.innerText.replace(/\\s+/g, ' ').trim(), icon: !!(p && p.querySelector('.gems svg.gemi')), oldWords: /gold|gems/.test(document.querySelector('.hud-tr').innerText) }; }""")
        check('stage HUD: compact purse "480g ◆7"', r['txt'] == '480g 7' and r['icon'] and not r['oldWords'], r)
        await pg.screenshot(path=str(OUT / 'v13_hud_stage.png'), clip={'x': 1100, 'y': 0, 'width': 340, 'height': 140})
        r = await ev("""() => { const before = document.querySelectorAll('.goldpop').length; IGP.UI.goldFx(25); IGP.UI.gemFx(1); return { pops: document.querySelectorAll('.goldpop').length - before, bump: document.querySelector('#hud .purse .gold').classList.contains('bump') }; }""")
        check('gold and gem pops still land on the HUD purse', r['pops'] >= 2 and r['bump'], r)

        # ---- 5/6. difficulty: smaller waves and a softer WANTED early on
        r = await ev("""() => { const I = IGP; return { e1: I.waveScale(1), e2: I.waveScale(2), m: I.waveScale(3), vh: I.waveScale(4), late: I.waveScale(8), w1: I.wantedHpMul(1), w2: I.wantedHpMul(2), w4: I.wantedHpMul(4), w9: I.wantedHpMul(9) }; }""")
        check('waves scale from half size on Easy to full size by Very Hard', abs(r['e1'] - .5) < 1e-9 and r['e1'] < r['e2'] < r['m'] < r['vh'] and r['vh'] >= .99 and r['late'] == 1, r)
        check('WANTED health grows with difficulty (a share of the stage boss: 40% early, half late)', abs(r['w1'] - .4) < 1e-9 and r['w2'] < r['w4'] < r['w9'] and r['w9'] <= .5, r)
        r = await ev("""() => { const I = IGP, G = I.G; const run = (stage, min) => { G.stage = stage; G.runTime = min * 60; G.stageTime = 0; G.enemies = []; G.credits = 0; G.portal.state = 'closed'; G.boss = null; G.pace = { phase: 'calm', t: 0, n: 0 }; I.spawnTick(.016); return { full: G.pace.full, d: I.diffNow() }; };
          const a = run(1, 0), c = run(6, 20); G.stage = 1; G.runTime = 0; G.pace = { phase: 'clear', t: 999 }; G.enemies = []; return { easy: a, late: c, ratioEasy: a.full / ((7 + 1.2) * a.d), ratioLate: c.full / ((7 + 1.2) * c.d) }; }""")
        check('the first Easy wave has half the budget of a late one (v18: both 30% smaller)', abs(r['ratioEasy'] - .35) < .02 and abs(r['ratioLate'] - .7) < .02, r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const spawn = (stage, min) => { G.stage = stage; G.runTime = min * 60; G.stageTime = 10; G.hub = false; G.enemies = [];
            G.wanted = { name: 'Test', kind: 'bruiser', spawnT: 0, e: null, done: false, called: true, bounty: 10 }; I.updateWanted(); const e = G.wanted.e; const ref = I.spawnEnemy('bruiser', P.x + 900, P.y, true); return (e.maxHp + e.maxShield) / ref.maxHp; };
          const easy = spawn(1, 0), hard = spawn(6, 25); G.enemies = []; G.wanted = null; G.stage = 1; G.runTime = 0; return { easy, hard }; }""")
        check('WANTED target: still tougher than an elite of its kind on Easy, and much tougher late', r['easy'] >= .95 and r['hard'] > 3, r)

        # ---- 7. quieter dash
        r = await ev("() => IGP.AU.dash.toString()")
        check('dash sound is quieter (gain .07, was .2)', '.07' in r and ', .2,' not in r, r)

        # ---- the hideout: purse there too, restock price, stall table
        await ev("() => { const I = IGP, G = I.G; G.gems = 40; G.gold = 5000; G.enemies = []; G.portal.state = 'open'; I.enterPortal(); }"); await pg.wait_for_timeout(250)
        r = await ev("() => document.querySelector('#hud .purse').innerText.replace(/\\s+/g, ' ').trim()")
        check('hideout HUD uses the same purse', r == '5000g 40', r)
        await ev("() => IGP.UI.openStation('fparts')"); await pg.wait_for_timeout(150)
        r = await ev("""() => { const U = IGP.UI, G = IGP.G, out = []; for (let i = 0; i < 4; i++) { const btn = document.querySelector('[data-act="reroll"][data-k="fparts"]'); out.push(U.rerollCost('fparts')); btn.click(); } return { costs: out, label: document.querySelector('[data-act="reroll"]').innerText }; }""")
        check('New stock costs the same every time (difficulty only)', len(set(r['costs'])) == 1, r)
        await ev("() => IGP.UI.closeStation()")
        await ev("() => { const P = IGP.P; P.x = 975; P.y = 1290; IGP.draw(); }"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(OUT / 'v13_stalls.png'), clip={'x': 420, 'y': 200, 'width': 700, 'height': 420})
        src = await ev("() => document.documentElement.outerHTML.includes('strokeRect(sx - 20, sy - 14, 40, 28)')")
        check('stall stock has no rarity frame', not src)

        # ---- 4. Violet: diamonds, perk columns, one click
        for W, H in [(1896, 934), (1440, 900), (1366, 768), (1280, 720)]:
            await pg.set_viewport_size({'width': W, 'height': H})
            await ev("() => { const G = IGP.G; G.ups = { brand: {}, type: {} }; G.ups.brand.scrapjaw = 6; G.ups.brand.helix = 2; G.ups.type.pistol = 5; G.upVer++; G.gems = 40; IGP.UI.bench.gemTab = 'brand'; IGP.UI.openStation('gems'); }"); await pg.wait_for_timeout(200)
            r = await ev("""() => { const sb = document.getElementById('bench'), pl = document.querySelector('.gem-place');
              const rows = [...document.querySelectorAll('.grow')];
              const cols = [3, 1, 2, 4].map(n => [...new Set([...document.querySelectorAll('.grow > :nth-child(' + n + '), .ghead > :nth-child(' + n + ')')].map(x => Math.round(x.getBoundingClientRect().left)))]);
              const sj = rows[0], dm = [...sj.querySelectorAll('.rdia .dm')];
              return { n: rows.length, fits: sb.scrollHeight <= sb.clientHeight + 1 && pl.scrollHeight <= pl.clientHeight + 1, head: document.querySelector('.ghead').innerText.replace(/\\s+/g, ' ').trim(),
                diamonds: rows.every(x => x.querySelectorAll('.rdia .dm').length === 6 && x.querySelectorAll('.rdia .ring.r3').length === 1 && x.querySelectorAll('.rdia .ring.r6').length === 1),
                sjFilled: dm.filter(x => x.classList.contains('f')).length, max: sj.querySelector('.gr-buy').innerText.trim(),
                perks: rows.every(x => x.querySelectorAll('.gr-k').length === 2), noRankBtn: !/Rank \\d/.test([...document.querySelectorAll('.gr-buy')].map(x => x.innerText).join()),
                spread: Math.max(...cols.map(c => Math.max(...c) - Math.min(...c))) }; }""")
            check(f'{W}x{H}: Violet list fits, 8 rows of 6 diamonds, rank 3 and 6 ringed, headers line up', r['n'] == 8 and r['fits'] and r['diamonds'] and r['head'].upper() == 'RANK 3 RANK 6' and r['spread'] <= 6, r)
            check(f'{W}x{H}: price buttons show only gems; maxed track says MAX', r['noRankBtn'] and r['max'] == 'MAX' and r['sjFilled'] == 6 and r['perks'], r)
            if W == 1440:
                r = await ev("""() => { const I = IGP, G = I.G; const b = [...document.querySelectorAll('[data-act="gembuy"]')].find(x => x.dataset.id2 === 'helix'); const g0 = G.gems; const shown = parseInt(b.innerText); b.click();
                  const row = [...document.querySelectorAll('.grow')][2]; return { shown, spent: g0 - G.gems, rank: I.trackRank('brand', 'helix'), pend: !!document.querySelector('.pend'), pop: !!row.querySelector('.dm.just'), filled: row.querySelectorAll('.dm.f').length, toast: [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | ') }; }""")
                check('one click buys the next rank (no confirm), the new diamond pops, rank 3 announces its perk', r['spent'] == r['shown'] == 4 and r['rank'] == 3 and not r['pend'] and r['pop'] and r['filled'] == 3 and 'Steady State' in r['toast'], r)
                await pg.screenshot(path=str(OUT / f'v13_{W}_violet.png'))
                await ev("() => document.querySelector('[data-act=\"gemtab\"][data-t=\"type\"]').click()"); await pg.wait_for_timeout(120)
                r = await ev("""() => { const I = IGP, G = I.G; const b = [...document.querySelectorAll('[data-act="gembuy"]')].find(x => x.dataset.id2 === 'pistol'); const g0 = G.gems; b.click(); return { spent: g0 - G.gems, rank: I.trackRank('type', 'pistol'), n: document.querySelectorAll('.grow').length, max: [...document.querySelectorAll('.grow')].find(x => /Pistol/.test(x.innerText)).querySelector('.gr-buy').innerText.trim() }; }""")
                check('rank 6 costs 7 gems and maxes the track (gun types tab has 6 rows)', r['spent'] == 7 and r['rank'] == 6 and r['n'] == 6 and r['max'] == 'MAX', r)
                await pg.screenshot(path=str(OUT / f'v13_{W}_violet_types.png'))
                r = await ev("""() => { const I = IGP, G = I.G; G.gems = 0; I.UI.renderBench(); const b = document.querySelector('[data-act="gembuy"]'); b.click(); return { poor: b.classList.contains('poor'), toast: [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | ') }; }""")
                check('not enough gems: the button is dimmed and says why', r['poor'] and 'gems' in r['toast'], r)
            else:
                await pg.screenshot(path=str(OUT / f'v13_{W}_violet.png'))
            await ev("() => IGP.UI.closeStation()")
        r = await ev("""() => { const I = IGP; return { max: I.UP_MAX, cost: I.UP_COST.join(','), p3: !!I.upPerk('brand', 'zavod', 3), p6: !!I.upPerk('brand', 'zavod', 6), p5: !!I.upPerk('brand', 'zavod', 5) }; }""")
        check('6 ranks, perks at 3 and 6, costs 2-7', r['max'] == 6 and r['cost'] == '2,3,4,5,6,7' and r['p3'] and r['p6'] and not r['p5'], r)
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

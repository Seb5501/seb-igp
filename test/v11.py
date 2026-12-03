"""v11: tougher bosses, Tab closes menus, no Chop Shop (the Hideout inventory is the workbench, with the
lockup inside), stalls show your guns beside the stock, Violet's full upgrade board, compact part buttons."""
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

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for (W, H) in [(1440, 900), (1280, 720)]:
            pg = await b.new_page(viewport={'width': W, 'height': H})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(300)
            await pg.click('#btnStart'); await pg.wait_for_timeout(150)
            await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
            ev = pg.evaluate
            if W == 1440:
                r = await ev("""() => { const I = IGP, G = I.G; G.enemies = []; I.summonBoss(); const b = G.boss, def = I.bossForStage(G.stage);
                  const lv = I.enemyLevel ? null : null; return { hp: b.maxHp, base: def.hp }; }""")
                check('bosses have about twice the health', r['hp'] >= r['base'] * 2 * .99, r)
                await ev("() => { const G = IGP.G; G.enemies = []; G.boss = null; G.portal.state = 'idle'; }")
                # Tab: inventory opens and closes; Tab also resumes from pause
                await pg.keyboard.press('Tab'); s1 = await ev("IGP.G.state"); await pg.keyboard.press('Tab'); s2 = await ev("IGP.G.state")
                await pg.keyboard.press('Escape'); s3 = await ev("IGP.G.state"); await pg.keyboard.press('Tab'); s4 = await ev("IGP.G.state")
                check('Tab toggles the inventory and closes the pause menu', [s1, s2, s3, s4] == ['inv', 'play', 'paused', 'play'], [s1, s2, s3, s4])
                r = await ev("() => { IGP.UI.openInv(); return { mode: IGP.UI.bench.mode, unbolt: document.querySelectorAll('[data-act=\"remove\"]').length }; }")
                check('in a stage the inventory is look-only (no unbolting)', r['mode'] == 'field' and r['unbolt'] == 0, r)
                await ev("() => IGP.UI.closeInv()")

            # ---- the Hideout
            await ev("""() => { const I = IGP, G = I.G; G.gold = 3000; G.gems = 20; G.enemies = []; G.boss = null; G.portal.state = 'open';
              G.stash.push(I.makeGun({ rarity: 2, level: 1 })); for (let i = 0; i < 4; i++) G.bin.push(I.makePart({ level: 1 }));
              I.enterPortal(); G.lockup.guns.push(I.makeGun({ rarity: 3, level: 1 })); document.getElementById('toasts').innerHTML = ''; }""")
            r = await ev("() => ({ st: IGP.G.stations.map(s => s.kind), chop: !!IGP.STORES.chop })")
            check(f'{W}: no Chop Shop in the hideout', 'chop' not in r['st'] and not r['chop'], r)
            for kind in ['fparts', 'fguns', 'gems', 'ammo', 'medic', 'lockup']:
                await ev(f"() => IGP.UI.openStation('{kind}')"); await pg.wait_for_timeout(80)
                await pg.keyboard.press('Tab'); await pg.wait_for_timeout(60)
                st = await ev("IGP.G.state")
                if st != 'play': check(f'{W}: Tab closes {kind}', False, st)
            check(f'{W}: Tab closes every store menu', True)
            await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200)
            r = await ev("""() => { const B = IGP.UI.bench; return { state: IGP.G.state, mode: B.mode, lockRow: !!document.getElementById('lockList'), lockGun: document.querySelectorAll('#lockList .rgun').length,
              unbolt: document.querySelectorAll('[data-act="remove"]').length, sb: document.getElementById('bench').scrollHeight <= document.getElementById('bench').clientHeight + 1 }; }""")
            check(f'{W}: Tab in the hideout opens the workbench inventory with your lockup in it', r['state'] == 'inv' and r['mode'] == 'shop' and r['lockRow'] and r['lockGun'] == 1 and r['unbolt'] > 0 and r['sb'], r)
            await pg.screenshot(path=str(OUT / f'v11_{W}_inv_hub.png'))
            if W == 1440:
                # work on a gun that lives in the lockup, and bolt a part straight out of the lockup
                r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, L = G.lockup, lg = L.guns[0];
                  U.bench.sel = lg; U.renderBench(); const s = I.SLOTS.find(q => lg.parts[q] && !lg.parts[q].cursed); const part = lg.parts[s], bin0 = G.bin.length;
                  U.bench.pending = null; U.doRemove(s); U.renderBench(); const unbolted = !lg.parts[s] && G.bin.includes(part) && G.bin.length === bin0 + 1;
                  const g = G.loadout[0]; U.bench.sel = g; const slot = I.SLOTS.find(q => I.slotAllowed(g, q) && q !== 'barrel' && q !== 'accessory' && g.parts[q]);
                  const lp = I.makePart({ slot, rarity: 2 }); L.parts.push(lp); const old = g.parts[slot]; U.renderBench(); U.bench.filter = slot; U.renderBench();
                  const card = document.querySelector(`.bpart[data-id="${lp.id}"]`); const tag = card && card.innerText.includes('lockup');
                  U.planPart(lp, 'part:' + lp.id); const sub = U.bench.pending && U.bench.pending.sub; U.confirmPending();
                  return { unbolted, tag, sub, on: g.parts[slot] === lp, oldInLock: L.parts.includes(old), lpGone: !L.parts.includes(lp) }; }""")
                check('unbolt a part from a gun in the lockup', r['unbolted'], r)
                check('bolt a part straight from the lockup; the old part takes its place there', r['tag'] and r['on'] and r['oldInLock'] and r['lpGone'] and 'lockup' in (r['sub'] or ''), r)
                r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, L = G.lockup; const x = G.stash[0]; const ok = U.moveGun(x, { lock: true }); const inL = L.guns.includes(x);
                  const back = U.moveGun(x, { slot: G.loadout.indexOf(null) }); return { ok, inL, back, inHand: G.loadout.includes(x) }; }""")
                check('guns move between hands, stash and lockup from the inventory', r['ok'] and r['inL'] and r['back'] and r['inHand'], r)
                # unbolting with a full bin falls back to the lockup
                r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; while (G.bin.length < G.binCap) G.bin.push(I.makePart({})); const g = G.loadout[0]; U.bench.sel = g;
                  const s = I.SLOTS.find(q => g.parts[q] && !g.parts[q].cursed), p = g.parts[s], n0 = G.lockup.parts.length; U.doRemove(s); return { inLock: G.lockup.parts.includes(p), n: G.lockup.parts.length - n0 }; }""")
                check('with a full bin, unbolted parts go to the lockup', r['inLock'] and r['n'] == 1, r)
                # compact buttons: the action sits next to Scrap
                await ev("() => { const U = IGP.UI; U.bench.filter = 'all'; U.renderBench(); }")
                r = await ev("""() => { const c = [...document.querySelectorAll('.bpart')].find(e => e.querySelector('.bacts [data-act="bolt"]') && e.querySelector('.bacts [data-act="scrap"]'));
                  if (!c) return null; const a = c.querySelector('[data-act="bolt"]').getBoundingClientRect(), s = c.querySelector('[data-act="scrap"]').getBoundingClientRect();
                  return { aw: Math.round(a.width), sameRow: Math.abs(a.top - s.top) < 4, leftOf: a.right <= s.left + 1, txt: c.querySelector('[data-act="bolt"]').innerText }; }""")
                check('the bolt/swap button is short and sits next to Scrap', r and r['aw'] < 110 and r['sameRow'] and r['leftOf'], r)
                r = await ev("""() => { const U = IGP.UI, I = IGP, g = U.bench.sel; const p = I.makePart({ slot: 'grip', rarity: 1 }); I.G.bin.push(p); U.bench.hover = p; U.renderSheet(); const n = document.querySelector('.pv-note'); U.bench.hover = null; return n ? n.innerText : null; }""")
                check('no filler note under the stats when hovering a plain part', not r or 'green and red' not in r, r)
            await ev("() => IGP.UI.closeInv()")

            # ---- the stalls: your guns on the left, the stock on the right, rarity frames
            for k in ['fparts', 'fguns']:
                await ev(f"() => IGP.UI.openStation('{k}')"); await pg.wait_for_timeout(150)
                r = await ev("""() => { const L = document.querySelector('.f-inv'), R = document.querySelector('.f-shop'); const lr = L.getBoundingClientRect(), rr = R.getBoundingClientRect();
                  const offers = [...document.querySelectorAll('.offer')].map(o => ({ r: [...o.classList].find(c => /^r\\d$/.test(c)), bc: getComputedStyle(o).borderTopColor }));
                  const sb = document.getElementById('bench'); return { leftFirst: lr.right <= rr.left + 1, guns: document.querySelectorAll('.mgun').length, slots: document.querySelectorAll('.fence2 .pslots .ps').length, sheet: !!document.querySelector('#sheet .sheet'), offers, fits: sb.scrollHeight <= sb.clientHeight + 1 }; }""")
                check(f'{W}: {k}: your guns on the left, stock on the right, fits the screen', r['leftFirst'] and r['guns'] >= 3 and r['slots'] == 7 and r['sheet'] and len(r['offers']) >= 3 and r['fits'], r)
                check(f'{W}: {k}: every offer is framed in its rarity color', all(o['r'] for o in r['offers']) and len(set(o['bc'] for o in r['offers'])) >= 1, r['offers'])
                if k == 'fparts':
                    sel = await ev("""() => { const U = IGP.UI, g = U.bench.sel; const m = U.bench.fparts.find(x => IGP.canInstall(g, x.it).ok && !x.sold); if (!m) { U.bench.fparts[0].it = IGP.makePart({ slot: 'grip', rarity: 2 }); U.renderBench(); return `.offer[data-id="${U.bench.fparts[0].it.id}"]`; } return `.offer[data-id="${m.it.id}"]`; }""")
                    await pg.hover(sel); await pg.wait_for_timeout(150)
                    r = await ev("() => ({ deltas: document.querySelectorAll('#sheet .d.up, #sheet .d.down').length, tip: !document.getElementById('tip').classList.contains('hidden') })")
                    check(f'{W}: hovering a part on the table previews it on your gun', r['deltas'] >= 1 and r['tip'], r)
                    r = await ev("""() => { const G = IGP.G, n0 = G.bin.length + G.lockup.parts.length, full = G.bin.length >= G.binCap; document.querySelector('[data-act="buy"]').click(); return { got: G.bin.length + G.lockup.parts.length - n0, full }; }""")
                    check(f'{W}: buying from Nico puts the part in your bin (or the lockup when the bin is full)', r['got'] == 1, r)
                await pg.screenshot(path=str(OUT / f'v11_{W}_{k}_t.png'))
                await ev("() => IGP.UI.closeStation()")

            # ---- Madame Violet: every upgrade at once, no cards to reroll
            await ev("() => IGP.UI.openStation('gems')"); await pg.wait_for_timeout(150)
            r = await ev("""() => { const sb = document.getElementById('bench'); return { tracks: document.querySelectorAll('.grow').length, reroll: !!document.querySelector('[data-act="gemreroll"]'), cards: document.querySelectorAll('.gcard').length, fits: sb.scrollHeight <= sb.clientHeight + 1 }; }""")
            check(f'{W}: Violet lists every upgrade (brands tab), no rerolling', r['tracks'] == 8 and not r['reroll'] and r['cards'] == 0 and r['fits'], r)
            if W == 1440:
                r = await ev("""() => { const I = IGP, G = I.G; document.querySelector('[data-act="gemtab"][data-t="type"]').click(); const b = [...document.querySelectorAll('[data-act="gembuy"]')].find(x => x.dataset.cat === 'type' && x.dataset.id2 === 'sniper'); b.click();
                  const pend = !!document.querySelector('.grow .pend'); const g0 = G.gems; document.querySelector('.pend [data-act="confirm"]').click();
                  return { pend, spent: g0 - G.gems, rank: I.trackRank('type', 'sniper') }; }""")
                check('pick any track: confirm tunes exactly that one', r['pend'] and r['spent'] == 2 and r['rank'] == 1, r)
            await ev("() => IGP.UI.closeStation()")
            await ev("() => { const P = IGP.P; P.x = 1075; P.y = 1330; IGP.draw(); }"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=str(OUT / f'v11_{W}_market.png'))
            check(f'{W}: no page errors', not errs, errs[:4])
            await pg.close()
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

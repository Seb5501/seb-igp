"""v14: the Upcycler (4 in, 1 better out), an "On other guns" list in the parts bin, buttons without gold amounts,
Scrap renamed Sell, no To stash / Store buttons, Sell on loadout guns, equal ammo bars."""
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
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate
        await ev("() => { const I = IGP, G = I.G; G.enemies = []; G.portal.state = 'open'; I.enterPortal(); G.gold = 5000; G.binCap = 40; I.UI.upJackpot = 0; }"); await pg.wait_for_timeout(300)

        # ---- the Upcycler
        r = await ev("() => { const G = IGP.G; const st = G.stations.find(s => s.kind === 'upcycle'), w = G.walls.find(w => w.kind === 'upcycler'); return { st: !!st, w: !!w, name: IGP.STORES.upcycle && IGP.STORES.upcycle.name }; }")
        check('the Hideout has the Upcycler machine and a station to use it', r['st'] and r['w'] and r['name'] == 'The Upcycler', r)
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; G.bin = []; G.lockup.parts = [];
          const mk = (r, slot) => { const p = I.makePart({ rarity: r, slot: slot || 'grip', noLegendary: r < 4, noCursed: true }); G.bin.push(p); return p; };
          const c = [0, 1, 2, 3].map(() => mk(0, 'grip')); const leg = mk(4, 'sight'); const cur = I.makePart({ rarity: 4, slot: 'stock', cursed: true }); G.bin.push(cur);
          U.openStation('upcycle'); const pool = U.upPool('part').map(e => e.it.id);
          return { listed: c.every(p => pool.includes(p.id)), noLeg: !pool.includes(leg.id) && !pool.includes(cur.id), cards: document.querySelectorAll('.upi').length, go: document.querySelector('[data-act="upgo"]').disabled }; }""")
        check('it lists loose parts but never legendary or cursed ones; Upcycle waits for 4', r['listed'] and r['noLeg'] and r['cards'] == 4 and r['go'], r)
        await pg.click('[data-act="upauto"]'); await pg.wait_for_timeout(120)
        r = await ev("""() => { const q = document.querySelector('.upc-out.q'); return { n: document.querySelectorAll('.ups-slot.full').length, q: q && q.innerText.replace(/\\s+/g, ' ').trim(), go: document.querySelector('[data-act="upgo"]').disabled }; }""")
        check('Auto-fill puts 4 in; the result slot previews "? Uncommon part"', r['n'] == 4 and r['q'].lower().startswith('? uncommon part') and not r['go'], r)
        await pg.screenshot(path=str(OUT / 'v14_upcycler_ready.png'))
        await ev("() => document.querySelector('.ups-slot.full').click()"); await pg.wait_for_timeout(80)
        r = await ev("() => document.querySelectorAll('.ups-slot.full').length")
        check('clicking a filled slot takes that item back out', r == 3, r)
        await pg.click('[data-act="upauto"]'); await pg.wait_for_timeout(80)
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; const ins = U.bench.upIn.map(id => U.findItem(id)); const g0 = G.gold; document.querySelector('[data-act="upgo"]').click();
          const res = U.bench.upLast; return { gone: ins.every(p => !G.bin.includes(p)), rarity: res.rarity, kind: res.kind, inBin: G.bin.includes(res), takesAfter: ins.some(p => p.slot === res.slot && p.brand === res.brand), free: G.gold === g0, shown: !!document.querySelector('.upc-out.got') }; }""")
        check('4 commons become 1 uncommon part, free; the 4 are gone; it takes after one of them', r['gone'] and r['rarity'] == 1 and r['kind'] == 'part' and r['inBin'] and r['takesAfter'] and r['free'] and r['shown'], r)
        await pg.screenshot(path=str(OUT / 'v14_upcycler_done.png'))
        r = await ev("""() => { const I = IGP; const P = r => ({ kind: 'part', rarity: r }); return { a: I.upcycleRarity([P(0), P(0), P(0), P(0)]), b: I.upcycleRarity([P(3), P(3), P(0), P(0)]), c: I.upcycleRarity([P(3), P(0), P(0), P(0)]), d: I.upcycleRarity([P(3), P(3), P(3), P(3)]), e: I.upcycleRarity([P(2), P(2), P(2), P(1)]) }; }""")
        check('result = one rarity above the average of the four (4 epics make a legendary)', r == {'a': 1, 'b': 2, 'c': 1, 'd': 4, 'e': 2}, r)
        r = await ev("""() => { const I = IGP; let cursed = 0, leg = 0; for (let k = 0; k < 40; k++) { const ins = [0, 1, 2, 3].map(() => I.makePart({ rarity: 3, slot: 'barrel', type: 'smg', brand: 'scrapjaw' })); const p = I.upcycleMake(ins); if (p.cursed) cursed++; if (p.leg && p.rarity === 4) leg++; } return { cursed, leg }; }""")
        check('4 epics always make a legendary, never a cursed part', r['cursed'] == 0 and r['leg'] == 40, r)
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; G.stash = []; G.stashCap = 4; G.lockup.guns = [];
          for (let k = 0; k < 2; k++) G.stash.push(I.makeGun({ rarity: 1, level: 2 })); for (let k = 0; k < 2; k++) G.lockup.guns.push(I.makeGun({ rarity: 1, level: 2 }));
          const want = [...G.stash, ...G.lockup.guns].map(I.gunRarity); document.querySelector('[data-act="uptab"][data-t="gun"]').click();
          const pool = U.upPool('gun'); const inLoad = pool.some(e => G.loadout.includes(e.it)); document.querySelector('[data-act="upauto"]').click();
          const outR = I.upcycleRarity(U.bench.upIn.map(id => U.findItem(id))); document.querySelector('[data-act="upgo"]').click(); const res = U.bench.upLast;
          return { inLoad, poolN: pool.length, outR, got: I.gunRarity(res), kind: res.kind, where: G.stash.includes(res) ? 'stash' : G.lockup.guns.includes(res) ? 'lockup' : 'nowhere', left: G.stash.length + G.lockup.guns.length, want }; }""")
        check('4 spare guns (stash + lockup, never your loadout) become 1 gun of the promised rarity', not r['inLoad'] and r['poolN'] == 4 and r['kind'] == 'gun' and r['got'] == r['outR'] and r['where'] != 'nowhere' and r['left'] == 1, r)
        for W, H in [(1896, 934), (1280, 720)]:
            await pg.set_viewport_size({'width': W, 'height': H}); await pg.wait_for_timeout(100)
            await ev("() => { const I = IGP, G = I.G; for (let k = 0; k < 30; k++) G.bin.push(I.makePart({ rarity: k % 3 })); I.UI.bench.upKind = 'part'; I.UI.renderBench(); }"); await pg.wait_for_timeout(100)
            r = await ev("() => { const sb = document.getElementById('bench'), pl = document.querySelector('.upc-place'); return { fit: sb.scrollHeight <= sb.clientHeight + 1 && pl.scrollHeight <= pl.clientHeight + 1, listScroll: document.getElementById('upList').scrollHeight > document.getElementById('upList').clientHeight }; }")
            check(f'{W}x{H}: the Upcycler fits one screen (only the list scrolls)', r['fit'], r)
            await pg.screenshot(path=str(OUT / f'v14_{W}_upcycler.png'))
        await pg.set_viewport_size({'width': 1440, 'height': 900})
        await ev("() => IGP.UI.closeStation()")

        # ---- inventory: parts bin groups, buttons, loadout
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; G.bin = []; G.lockup.parts = []; G.stash = []; G.lockup.guns = [];
          const g = G.loadout[0]; const other = I.makeGun({ rarity: 1, type: g.type }); G.loadout[1] = other; G.stash.push(I.makeGun({ rarity: 0 }));
          const slot = I.SLOTS.find(s => s !== 'barrel' && s !== 'accessory' && I.slotAllowed(g, s) && I.slotAllowed(other, s)); other.parts[slot] = I.makePart({ slot, rarity: 2, brand: 'zavod' }); I.touch(other);
          G.bin.push(I.makePart({ slot, brand: g.brand, rarity: 1 }), I.makePart({ slot, brand: g.brand === 'helix' ? 'zavod' : 'helix', rarity: 1 }), I.makePart({ slot: 'barrel', type: g.type === 'sniper' ? 'smg' : 'sniper', rarity: 0 }));
          U.openInv(); U.bench.sel = g; U.bench.filter = 'all'; U.renderBench();
          const heads = [...document.querySelectorAll('#binList .bgroup')].map(h => h.firstChild.textContent.trim());
          const filt = [...document.querySelectorAll('.bin .filters button')].map(b => b.innerText);
          return { heads, attachedBtn: filt.some(t => /other guns/i.test(t)), onOther: [...document.querySelectorAll('#binList .bpart.attached')].length }; }""")
        check('parts bin: factory fit, other brands, On other guns, doesn\'t fit, in that order', r['heads'][-2:] == ['On other guns', "Doesn't fit this gun"] and 'Other brands' in r['heads'] and r['heads'][0].endswith('factory fit ×1.25') and r['onOther'] >= 1, r)
        check('"On other guns" is a list now, not a filter button', not r['attachedBtn'], r)
        await pg.screenshot(path=str(OUT / 'v14_inventory.png'))
        r = await ev("""() => { const bin = document.querySelector('.bin'); const btn = [...document.querySelectorAll('.bin .bacts button, .pslots button, .actions button')].map(b => b.innerText.trim());
          return { btn: [...new Set(btn)], gold: btn.filter(t => /\\d+g/.test(t)), scrap: /\\bscrap\\b/i.test(document.getElementById('bench').innerText) }; }""")
        check('Swap / Move / Unbolt / Sell / Strip all show no gold amounts', not r['gold'] and any(t == 'Sell' for t in r['btn']) and any(t in ('Swap', 'Bolt on') for t in r['btn']) and 'Unbolt' in r['btn'], r)
        check('"Scrap" is now "Sell" everywhere in the inventory', not r['scrap'], r)
        r = await ev("""() => { const txt = s => [...document.querySelectorAll(s)].map(b => b.innerText.trim()); return { load: txt('[data-lslot] button'), stash: txt('.stashzone .rgun button') }; }""")
        check('loadout guns: Sell, no "To stash"; stash guns: no "Store"', 'Sell' in r['load'] and 'To stash' not in r['load'] and 'Store' not in r['stash'] and 'Sell' in r['stash'], r)
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; const x = G.loadout[1], g0 = G.gold, v = I.scrapValue(x); const b = document.querySelector(`[data-lslot="1"] [data-act="scrapgun"]`); b.click();
          const pend = document.querySelector('.pend') && document.querySelector('.pend').innerText; document.querySelector('.pend [data-act="confirm"]').click();
          const out = { pend, sold: !G.loadout.includes(x), gain: G.gold - g0, v, cur: !!G.loadout[G.cur] };
          const lastBtns = [...document.querySelectorAll('[data-lslot] button')].map(b => b.innerText.trim()); out.lastSell = lastBtns.includes('Sell'); return out; }""")
        check('selling a loadout gun asks once, pays its value, and your last gun has no Sell button', r['sold'] and r['gain'] == r['v'] and 'Sell' in r['pend'] and r['cur'] and not r['lastSell'], r)
        await ev("() => IGP.UI.closeInv()")

        # ---- ammo: equal bars
        await ev("() => { const G = IGP.G; G.ammo.pistol = 3; G.ammo.smg = G.ammoMax.smg; G.capUp.sniper = 4; IGP.UI.openStation('ammo'); }"); await pg.wait_for_timeout(150)
        r = await ev("() => [...document.querySelectorAll('.abar')].map(x => Math.round(x.getBoundingClientRect().width))")
        check('every ammo bar is the same width (full, half, maxed capacity alike)', len(set(r)) == 1 and r[0] > 200, r)
        await pg.screenshot(path=str(OUT / 'v14_ammo.png'))
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

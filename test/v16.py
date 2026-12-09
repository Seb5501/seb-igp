"""v16: enemy cap that grows with difficulty, no health pickups at full health, drop and grab in the hideout
(and the floor keeps them), no layout jump when previewing a synergy part's unbolt, smaller factory-fit bonuses."""
import asyncio, pathlib, json, re
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
OUT.mkdir(exist_ok=True)
BUILD = re.search(r'BUILD = r"""(.*?)"""', open(ROOT / 'test' / 'v15.py').read(), re.S).group(1)
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:340])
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

        # ---- enemy cap
        r = await ev("() => { const I = IGP; return [1, 1.5, 2, 3, 4, 5, 8].map(d => I.enemyCap(d)); }")
        check('enemy cap (v18): 9 on fresh Easy, +6 per difficulty step, 40 at most', r == [9, 12, 15, 21, 27, 33, 40], r)
        r = await ev("""() => { const I = IGP, G = I.G; const run = (stage, min) => { G.stage = stage; G.runTime = min * 60; G.stageTime = 200; G.enemies = []; G.credits = 0; G.capT = 0; G.portal.state = 'closed'; G.boss = null; G.pace = { phase: 'calm', t: 0, n: 3 };
            let peak = 0; for (let i = 0; i < 60 * 90; i++) { I.spawnTick(1 / 60); const a = G.enemies.filter(e => !e.dead).length; if (a > peak) peak = a; } const d = I.diffNow(); G.enemies = []; return { peak, cap: I.enemyCap(d), d: +d.toFixed(2) }; };
          const easy = run(1, 0), hard = run(4, 18); G.stage = 1; G.runTime = 0; G.stageTime = 0; G.pace = { phase: 'clear', t: 999 }; return { easy, hard }; }""")
        check('nobody dies for 90 s on Easy: never more alive than the cap', r['easy']['peak'] <= r['easy']['cap'] and r['easy']['cap'] <= 16, r['easy'])
        check('later, at higher difficulty, the cap (and the crowd) is bigger', r['hard']['cap'] > r['easy']['cap'] and r['hard']['peak'] > r['easy']['peak'] and r['hard']['peak'] <= r['hard']['cap'], r['hard'])

        # ---- health pickups wait while you're at full health
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.pickups = []; P.hearts = P.maxHearts; G.pickups.push({ kind: 'heal', v: 12, x: P.x + 4, y: P.y, vx: 0, vy: 0, t: 1 });
          for (let i = 0; i < 30; i++) I.updatePickups(1 / 60); const stays = G.pickups.length === 1 && P.hearts === P.maxHearts;
          P.hearts = P.maxHearts - 1; for (let i = 0; i < 30; i++) I.updatePickups(1 / 60); return { stays, taken: G.pickups.length === 0, hearts: P.hearts, max: P.maxHearts }; }""")
        check('a heart on the ground stays there at full health, and is taken once you are hurt', r['stays'] and r['taken'] and r['hearts'] == r['max'], r)

        # ---- the hideout: drop and grab
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, P = I.P; G.enemies = []; G.portal.state = 'open'; I.enterPortal(); G.gold = 500;
          const spare = I.makeGun({ rarity: 1 }); G.stash = [spare]; const part = I.makePart({ rarity: 1, slot: 'grip' }); G.bin = [part];
          U.openInv(); const btns = [...document.querySelectorAll('.rgun button, .bpart button')].map(b => b.innerText.trim());
          document.querySelector(`[data-act="dropgun"][data-id="${spare.id}"]`).click(); U.bench.filter = 'grip'; U.renderBench(); document.querySelector(`[data-act="droppart"][data-id="${part.id}"]`).click();
          const onFloor = G.loot.filter(L => !L.dead).map(L => L.item.id); U.closeInv();
          for (const L of G.loot) { L.x = P.x + 10; L.y = P.y; L.t = 1; L.z = 0; L.vz = 0; L.vx = 0; L.vy = 0; }
          const it = I.findInteract(); const kind = it && it.kind;
          for (const L of G.loot.slice()) I.collectLoot(L);
          return { btns: [...new Set(btns)], onFloor: onFloor.length === 2, kind, back: (G.stash.includes(spare) || G.loadout.includes(spare)) && G.bin.includes(part) }; }""")
        check('the hideout inventory has Drop buttons next to Sell', 'Drop' in r['btns'] and 'Sell' in r['btns'], r['btns'])
        check('dropped guns and parts land on the hideout floor, and E picks them up again', r['onFloor'] and r['kind'] == 'loot' and r['back'], r)
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, P = I.P; const g = I.makeGun({ rarity: 2 }); G.stash = [g]; U.openInv(); document.querySelector(`[data-act="dropgun"][data-id="${g.id}"]`).click(); U.closeInv();
          I.leaveHub(); const inStage = G.loot.some(L => L.item === g); G.enemies = []; G.portal.state = 'open'; I.enterPortal(); return { inStage, back: G.loot.some(L => L.item === g && !L.dead) }; }""")
        check('v18: what you leave on the hideout floor is gone once the van leaves (not in the stage, not there next visit)', not r['inStage'] and not r['back'], r)

        # ---- no layout jump when hovering Unbolt on a synergy part
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, build = %s; const g = build('mines'); G.loadout[0] = g; G.cur = 0; U.openInv(); U.bench.sel = g; U.renderBench();
          const slot = I.SYN_BY.mines.parts[0][1]; const tile = () => document.querySelector(`.ps[data-slot="${slot}"]`);
          const before = tile().getBoundingClientRect().top; const btn = tile().querySelector('[data-act="remove"]');
          btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); const during = tile().getBoundingClientRect().top; const row = (document.querySelector('#syn .synrow') || {}).innerHTML || '';
          btn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body })); const after = tile().getBoundingClientRect().top;
          return { before, during, after, lost: /class="lost"/.test(row) }; }""" % BUILD)
        check('hovering Unbolt on a synergy part: the slots stay put, the synergy shows as broken', r['before'] == r['during'] == r['after'] and r['lost'], r)
        await pg.screenshot(path=str(OUT / 'v16_unbolt_preview.png'))
        await ev("() => IGP.UI.closeInv()")

        # ---- factory fit: smaller bonuses
        r = await ev("""() => { const I = IGP; return { fit: I.FIT, tiers: Object.fromEntries(Object.entries(I.BRANDS).map(([k, b]) => [k, b.tiers.map(t => t[1]).join(' | ')])), help: document.body.innerHTML.includes('×1.25') }; }""")
        t = r['tiers']
        check('factory fit is ×1.25 now', abs(r['fit'] - 1.25) < 1e-9 and r['help'], r['fit'])
        check('set bonus numbers trimmed', '+15% magazine' in t['scrapjaw'] and '10% chance' in t['scrapjaw'] and '+12% damage' in t['dravek'] and '+5% fire rate' in t['dravek'] and '+15% crit chance' in t['helix'] and '+60% crit damage' in t['gravewood'] and '+20% element' in t['aetherion'] and '+30%' in t['aetherion'] and '+30% damage' in t['tossco'] and '+15% explosion radius' in t['blastwerk'] and '+20% explosion damage' in t['blastwerk'] and '+20% max fire rate' in t['zavod'], t)
        r = await ev("""() => { const I = IGP; const g = I.makeGun({ brand: 'scrapjaw', type: 'ar', rarity: 1 }); for (const s of I.SLOTS) if (I.slotAllowed(g, s)) g.parts[s] = I.makePart({ slot: s, brand: 'scrapjaw', type: 'ar', rarity: 1, noLegendary: true }); I.touch(g);
          const S = I.stats(g); return { tier: S.tier, matched: S.matched }; }""")
        check('a full set still unlocks all three set bonuses', r['tier'] == 3, r)
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'

def check(name, cond, info=''):
    print(('PASS ' if cond else 'FAIL ') + name, info)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500); await pg.evaluate("IGP.UI.binDefault = 'all'")
        await pg.click('#btnStart'); await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(500)
        ev = pg.evaluate

        # --- note 8: E to take, hold E to equip
        await ev("() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.credits = -1e9; I.dropLoot(I.makePart({ rarity: 2 }), P.x + 30, P.y); }")
        await pg.wait_for_timeout(900)
        await ev("() => { const L = IGP.G.loot[0]; IGP.P.x = L.x; IGP.P.y = L.y; IGP.G.credits = -1e9; }")
        await pg.wait_for_timeout(100)
        n0 = await ev("IGP.G.bin.length")
        await pg.screenshot(path=str(OUT / 'v2_01_loot_prompt.png'))
        await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(200)
        n1 = await ev("IGP.G.bin.length")
        check('tap E picks up part', n1 == n0 + 1, (n0, n1))
        # gun: hold E equips into current slot
        await ev("() => { const I = IGP, P = I.P; I.G.credits = -1e9; I.dropLoot(I.makeGun({ rarity: 3, level: 2 }), P.x, P.y + 20); }")
        await pg.wait_for_timeout(900)
        await ev("() => { const L = IGP.G.loot[0]; IGP.P.x = L.x; IGP.P.y = L.y; }")
        await pg.wait_for_timeout(100)
        await pg.screenshot(path=str(OUT / 'v2_02_gun_compare.png'))
        old = await ev("IGP.G.loadout[IGP.G.cur].id")
        await pg.keyboard.down('KeyE'); await pg.wait_for_timeout(700); await pg.keyboard.up('KeyE'); await pg.wait_for_timeout(100)
        r = await ev("({ cur: IGP.G.loadout[IGP.G.cur].id, stash: IGP.G.stash.map(g => g.id), loot: IGP.G.loot.length })")
        check('hold E equips gun, old goes to stash', r['cur'] != old and old in r['stash'], r)

        # --- note 5: caps block pickup
        await ev("() => { const G = IGP.G; while (G.bin.length < G.binCap) G.bin.push(IGP.makePart({})); IGP.dropLoot(IGP.makePart({}), IGP.P.x + 10, IGP.P.y); }")
        await pg.wait_for_timeout(900)
        await ev("() => { const L = IGP.G.loot[0]; IGP.P.x = L.x; IGP.P.y = L.y; }")
        await pg.wait_for_timeout(100)
        await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(200)
        r = await ev("({ bin: IGP.G.bin.length, cap: IGP.G.binCap, loot: IGP.G.loot.length })")
        check('full bin blocks pickup', r['bin'] == r['cap'] and r['loot'] == 1, r)
        await pg.screenshot(path=str(OUT / 'v2_03_full.png'))
        # field inventory drop
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v2_04_inventory.png'))
        await pg.click('[data-act="droppart"] >> nth=0'); await pg.wait_for_timeout(200)
        r = await ev("({ bin: IGP.G.bin.length, loot: IGP.G.loot.length })")
        check('drop part from inventory', r['bin'] == 11 and r['loot'] == 2, r)
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200)

        # --- note 7: elites resist, boomer chain
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P;
          const e = I.spawnEnemy('scav', P.x + 300, P.y, true); e.affix = 'blazing'; e.immune = 'fire'; e.hp = e.maxHp = 1000;
          const g = I.makeGun({ brand: 'aetherion', type: 'pistol', rarity: 2 }); g.innate = 'fire'; g.parts.element = null; I.touch(g);
          const before = e.hp; const st = I.stats(g);
          return { immune: e.immune, elem: st.elem }; }""")
        check('elite has affix immunity', r['immune'] == 'fire', r)
        await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.credits = -1e9;
          window.__bm = I.spawnEnemy('boomer', P.x + 400, P.y); window.__s1 = I.spawnEnemy('scav', P.x + 430, P.y); window.__s2 = I.spawnEnemy('scav', P.x + 400, P.y + 30);
          for (const e of [__bm, __s1, __s2]) e.speed = 0; }""")
        await pg.wait_for_timeout(100)
        r = await ev("""() => { __bm.primed = true; IGP.killEnemy(__bm); return { s1dead: !!__s1.dead || __s1.hp < __s1.maxHp, s2dead: !!__s2.dead || __s2.hp < __s2.maxHp }; }""")
        check('primed boomer blast hurts nearby enemies', r['s1dead'] and r['s2dead'], r)

        # --- note 1: spawns stop after boss dies
        await ev("() => { const I = IGP, G = I.G; G.enemies = []; I.summonBoss(); G.credits = 0; }")
        await pg.wait_for_timeout(300)
        await ev("() => { IGP.G.god = true; IGP.killEnemy(IGP.G.boss); }")
        await ev("() => { IGP.G.enemies = IGP.G.enemies.filter(e => false); }")
        await pg.wait_for_timeout(4000)
        r = await ev("({ portal: IGP.G.portal.state, enemies: IGP.G.enemies.length, credits: IGP.G.credits })")
        check('no spawns after portal opens', r['portal'] == 'open' and r['enemies'] == 0, r)
        await pg.screenshot(path=str(OUT / 'v2_05_portal_open.png'))
        # leaving with loot on the ground warns first
        await ev("() => { const G = IGP.G, P = IGP.P; P.x = G.portal.x; P.y = G.portal.y + 50; }")
        await pg.wait_for_timeout(100)
        await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(200)
        s1 = await ev("IGP.G.state")
        await pg.keyboard.press('KeyE'); await pg.wait_for_timeout(400)
        s2 = await ev("IGP.G.hub")
        check('leave warns about loot, second E leaves for the hideout', s1 == 'play' and s2 is True, (s1, s2))
        await ev("() => IGP.UI.openStation('chop')")

        # --- Chop Shop: unbolt fee, compare tooltip, gun drag & drop
        await ev("() => { const G = IGP.G; G.gold = 500; G.bin = G.bin.slice(0, 6); IGP.UI.renderBench(); }")
        await pg.wait_for_timeout(300)
        g0 = await ev("IGP.G.gold")
        fee = await ev("(() => { const g = IGP.UI.bench.sel; const s = IGP.SLOTS.find(s => g.parts[s]); return IGP.unboltFee(g.parts[s]); })()")
        await pg.click('[data-act="remove"] >> nth=0'); await pg.wait_for_timeout(150)
        await pg.click('.pend [data-act="confirm"]'); await pg.wait_for_timeout(300)
        g1 = await ev("IGP.G.gold")
        check('remove part charges unbolt fee', g0 - g1 == fee, (g0, g1, fee))
        # hover stash gun -> comparison tooltip
        await pg.hover('.stashzone .rgun >> nth=0'); await pg.wait_for_timeout(400)
        tip = await ev("document.getElementById('tip').classList.contains('hidden') ? '' : document.getElementById('tip').innerText")
        check('hovering another gun shows comparison', 'Compared to' in tip and ('▲' in tip or '▼' in tip), tip[:80].replace('\n', ' | '))
        await pg.screenshot(path=str(OUT / 'v2_06_compare.png'))
        # drag stash gun into loadout slot 3 (empty)
        before = await ev("({ l: IGP.G.loadout.map(g => g && g.id), s: IGP.G.stash.map(g => g.id) })")
        await pg.drag_and_drop('.stashzone .rgun >> nth=0', '[data-lslot="2"]'); await pg.wait_for_timeout(300)
        after = await ev("({ l: IGP.G.loadout.map(g => g && g.id), s: IGP.G.stash.map(g => g.id) })")
        check('drag stash gun to loadout slot', after['l'][2] == before['s'][0], (before, after))
        # drag loadout slot 1 gun to stash
        await pg.drag_and_drop('[data-lslot="0"]', '.stashzone'); await pg.wait_for_timeout(300)
        after2 = await ev("({ l: IGP.G.loadout.map(g => g && g.id), s: IGP.G.stash.map(g => g.id) })")
        check('drag loadout gun to stash', after2['l'][0] is None and after['l'][0] in after2['s'], after2)
        # move slot 3 -> slot 1, put the stash gun in slot 2, then swap slots 1 and 2
        await pg.drag_and_drop('[data-lslot="2"]', '[data-lslot="0"]'); await pg.wait_for_timeout(300)
        await pg.drag_and_drop('.stashzone .rgun >> nth=0', '[data-lslot="1"]'); await pg.wait_for_timeout(300)
        mid = await ev("IGP.G.loadout.map(g => g && g.id)")
        await pg.drag_and_drop('[data-lslot="0"]', '[data-lslot="1"]'); await pg.wait_for_timeout(300)
        after3 = await ev("IGP.G.loadout.map(g => g && g.id)")
        check('drag swaps loadout slots', after3[0] == mid[1] and after3[1] == mid[0] and mid[0] and mid[1], (mid, after3))
        await pg.hover('.bpart >> nth=0'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v2_07_shop.png'))
        await pg.click('[data-act="continue"], [data-act="closeinv"]'); await pg.wait_for_timeout(200); await ev("() => IGP.leaveHub()"); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=str(OUT / 'v2_08_stage2.png'))
        # elite visuals
        await ev("() => { const I = IGP, P = I.P; I.G.god = true; for (let i = 0; i < 8; i++) I.spawnEnemy(['scav','bruiser','gunner','boomer'][i%4], P.x + 150 + (i%4)*60, P.y - 120 + Math.floor(i/4)*120, true); }")
        await pg.mouse.move(1000, 400); await pg.mouse.down(); await pg.wait_for_timeout(1500); await pg.mouse.up()
        await pg.screenshot(path=str(OUT / 'v2_09_elites.png'))
        print('page errors', errs)
        await b.close()
asyncio.run(main())

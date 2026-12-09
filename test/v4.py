import asyncio, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
def check(n, c, i=''): print(('PASS ' if c else 'FAIL ') + n, i)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400); await pg.evaluate("IGP.UI.binDefault = 'all'")
        await pg.click('#btnStart'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=str(OUT / 'v4_01_starter.png'))
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate
        r = await ev("({ limited: IGP.G.limitedAmmo, hearts: IGP.G.hearts, parts: IGP.G.chests.filter(c => c.kind === 'parts').length, ammoCaches: IGP.G.chests.filter(c => c.kind === 'ammo').length })")
        check('modes applied, no parts boxes, no ammo caches in stages', r['limited'] and r['hearts'] and r['parts'] == 0 and r['ammoCaches'] == 0, r)
        r = await ev("""() => { const I = IGP, G = I.G; const n0 = G.pickups.filter(p => p.kind === 'ammo').length; for (const t of I.ammoTypes()) G.ammo[t] = G.ammoMax[t];
          const P = I.P; for (let i = 0; i < 40; i++) { const e = I.spawnEnemy(['scav','gunner','bruiser'][i % 3], P.x + 200, P.y, i % 5 === 0) || G.enemies[G.enemies.length - 1]; if (e) I.killEnemy(e); } return { added: G.pickups.filter(p => p.kind === 'ammo').length - n0, kills: G.kills }; }""")
        check('killing enemies drops no ammo while your pools are healthy (v18: only when low)', r['added'] == 0, r)
        # --- limited ammo: empty reserve -> can't reload
        r = await ev("""() => { const I = IGP, G = I.G, g = G.loadout[0]; G.credits = -1e9; G.enemies = []; G.pickups = [];
          const t = g.type, before = G.ammo[t]; g.ammo = 0; G.ammo[t] = 5;
          for (let f = 0; f < 240; f++) { I.input.keys = { KeyR: f === 1 }; I.update(1/60); }
          const after1 = { mag: g.ammo, res: G.ammo[t] };
          g.ammo = 0; G.ammo[t] = 0; for (let f = 0; f < 120; f++) { I.input.keys = { KeyR: true }; I.update(1/60); }
          return { before, after1, after2: { mag: g.ammo, res: G.ammo[t], reloading: g.reloadT > 0 } }; }""")
        check('reload draws from reserve', r['after1']['mag'] + r['after1']['res'] == 5 and r['after1']['mag'] > 0, r['after1'])
        check('no reserve -> cannot reload', r['after2']['mag'] == 0 and not r['after2']['reloading'], r['after2'])
        # ammo pickup
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, t = G.loadout[0].type; G.ammo[t] = 0; G.loadout[0].ammo = I.stats(G.loadout[0]).mag; I.input.keys = {};
          G.pickups.push({ kind: 'ammo', at: t, v: 30, x: P.x + 20, y: P.y, vx: 0, vy: 0, t: 1 });
          for (let f = 0; f < 60; f++) I.update(1/60); return G.ammo[t]; }""")
        check('ammo pickup refills reserve', r == 30, r)
        # --- flawless boss gives a heart container, hit boss fight doesn't
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; const m0 = P.maxHearts;
          I.summonBoss(); I.killEnemy(G.boss); const m1 = P.maxHearts;
          G.portal.state = 'idle'; I.summonBoss(); P.inv = 0; P.dashT = 0; G.state = 'play'; I.hurtPlayer(5, null, false); I.killEnemy(G.boss);
          return { m0, m1, m2: P.maxHearts }; }""")
        check('flawless boss -> +1 container; hit -> none', r['m1'] == r['m0'] + 2 and r['m2'] == r['m1'], r)
        # --- shop
        await ev("""() => { const I = IGP, G = I.G; G.enemies = []; G.boss = null; G.portal.state = 'open'; G.gold = 800;
          G.stash.push(I.makeGun({ rarity: 3, level: 1, type: G.loadout[0].type })); G.loot = []; I.enterPortal(); I.UI.openStation('chop'); }""")
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(OUT / 'v4_02_workbench.png'))
        n_att = await ev("document.querySelectorAll('.bpart.attached').length")
        check('bin lists parts on other guns', n_att > 0, n_att)
        # move an attached part that fits
        r = await ev("""() => { const el = [...document.querySelectorAll('.bpart.attached:not(.no)')][0]; if (!el) return null; const id = +el.dataset.id; const p = IGP.UI.findItem(id); const host = IGP.UI.findHost(p); const g0 = IGP.G.gold; const sel = IGP.UI.bench.sel; el.querySelector('[data-act="bolt"]').click(); document.querySelector('.pend [data-act="confirm"]').click(); return { moved: sel.parts[p.slot] === p && host !== sel, hostHas: host.parts[p.slot] && host.parts[p.slot].id, gold: g0 - IGP.G.gold }; }""")
        check('click moves part from other gun (with fee)', r and r['moved'] and r['gold'] > 0, r)
        # bin full feedback
        await ev("() => { const G = IGP.G; while (G.bin.length < G.binCap) G.bin.push(IGP.makePart({})); if (G.lockup) while (G.lockup.parts.length < G.lockup.partCap) G.lockup.parts.push(IGP.makePart({})); IGP.UI.renderBench(); }")
        await pg.wait_for_timeout(200)
        lbl = await ev("(document.querySelector('[data-act=\"remove\"]') || {}).textContent")
        await pg.click('[data-act="remove"] >> nth=0'); await pg.wait_for_timeout(250)
        toast = await ev("[...document.querySelectorAll('#toasts .toast')].map(t => t.innerText).join(' | ')")
        vis = await ev("(() => { const r = document.querySelector('#toasts .toast').getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; })()")
        check('unbolt with full bin explains why (visible toast)', 'Bin full' in (lbl or '') and 'full' in toast and vis, (lbl, toast[:90], vis))
        await pg.screenshot(path=str(OUT / 'v4_03_binfull.png'))
        await ev("() => { IGP.G.bin = IGP.G.bin.slice(0, 5); IGP.UI.renderBench(); }")
        await ev("() => { IGP.UI.closeStation(); IGP.UI.openStation('fparts'); }"); await pg.wait_for_timeout(300); await pg.screenshot(path=str(OUT / 'v4_04_market.png'))
        for st, name in [('medic', 'v4_05_medic'), ('ammo', 'v4_06_ammo')]:
            await ev(f"() => {{ IGP.UI.closeStation(); IGP.UI.openStation('{st}'); }}"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=str(OUT / f'{name}.png'))
        # buy ammo fill
        r = await ev("""() => { const t = IGP.G.loadout[0] ? IGP.G.loadout.find(Boolean).type : 'pistol'; const before = IGP.G.ammo[t]; const btn = document.querySelector(`[data-act="ammo"][data-t="${t}"]`); if (btn) btn.click(); return { before, after: IGP.G.ammo[t] }; }""")
        check('ammo dump sells ammo', r['after'] > r['before'], r)
        await pg.click('[data-act="continue"], [data-act="closeinv"]'); await pg.wait_for_timeout(200); await ev("() => IGP.leaveHub()"); await pg.wait_for_timeout(1300)
        await pg.mouse.move(900, 300); await pg.mouse.down(); await pg.wait_for_timeout(1200); await pg.mouse.up()
        await pg.screenshot(path=str(OUT / 'v4_07_stage2.png'))
        print('errors', errs)
        await b.close()
asyncio.run(main())

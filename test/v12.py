"""v12: unique rank 3 / 6 (was 5) perks for every brand and gun type (and that they actually do something),
Violet's two tabs with a list, stalls using the full width, less hand-holding text."""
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

# helper run inside the page: a gun of a type/brand, a rank set, and a fresh stage around you
HELP = """
window.T = {
  gun(type, brand, opts = {}) { const I = IGP; for (let k = 0; k < 400; k++) { const g = I.makeGun({ type, brand, rarity: 1, level: 3 }); if ((!type || g.type === type) && (!brand || g.brand === brand) && (!opts.ok || opts.ok(g))) return g; } return null; },
  ranks(cat, id, r) { const G = IGP.G; G.ups = { brand: {}, type: {} }; if (cat) G.ups[cat][id] = r; G.upVer++; },
  arena(g) { const I = IGP, G = I.G; const keep = G.ups; I.newRun(g); G.ups = keep; G.upVer++; G.god = true; G.state = 'play'; G.enemies = []; G.bullets = []; G.missions = []; G.pace = { phase: 'clear', t: 999 }; g.ammo = I.stats(g).mag; G.ammo[g.type] = 9999; return I.P; },
};
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate
        await ev("() => { " + HELP + " }")

        # ---- every track has its own named perk at rank 3 and 5, and the flags reach the gun
        r = await ev("""() => { const I = IGP, names = new Set(); let n = 0, flags = 0;
          for (const cat of ['brand', 'type']) for (const id of Object.keys(cat === 'brand' ? I.BRANDS : I.TYPES)) for (const rk of [3, 6]) {
            const pk = I.upPerk(cat, id, rk); if (pk) { n++; names.add(pk[0]); }
            const g = cat === 'brand' ? T.gun(null, id) : T.gun(id, null); T.ranks(cat, id, rk); if (I.computeStats(g).up[(cat === 'brand' ? g.brand : g.type) + rk]) flags++;
          }
          T.ranks(); return { n, unique: names.size, flags }; }""")
        check('28 perks, all with different names, all reaching the gun', r['n'] == 28 and r['unique'] == 28 and r['flags'] == 28, r)

        # ---- stat perks
        r = await ev("""() => { const I = IGP, out = {};
          const d = (cat, id, rk, g, f) => { T.ranks(); const a = f(I.computeStats(g)); T.ranks(cat, id, rk); const b = f(I.computeStats(g)); T.ranks(); return [+a.toFixed(3), +b.toFixed(3)]; };
          out.smg3 = d('type', 'smg', 3, T.gun('smg'), S => S.rate);
          out.ar3 = d('type', 'ar', 3, T.gun('ar'), S => S.spread);
          out.ar5 = d('type', 'ar', 6, T.gun('ar'), S => S.pierce);
          out.shotgun3 = d('type', 'shotgun', 3, T.gun('shotgun'), S => S.pellets);
          out.sniper3 = d('type', 'sniper', 3, T.gun('sniper'), S => S.crit);
          out.sniper5 = d('type', 'sniper', 6, T.gun('sniper'), S => S.pierce);
          out.launcher3 = d('type', 'launcher', 3, T.gun('launcher'), S => S.splash);
          out.scrapjaw3 = d('brand', 'scrapjaw', 3, T.gun(null, 'scrapjaw'), S => S.reload);
          out.gravewood3 = d('brand', 'gravewood', 3, T.gun(null, 'gravewood'), S => S.reload);
          out.tossco3 = d('brand', 'tossco', 3, T.gun(null, 'tossco'), S => S.reload);
          return out; }""")
        ok = r['smg3'][1] > r['smg3'][0] * 1.15 and r['ar3'][1] < r['ar3'][0] * .9 and r['ar5'][1] >= r['ar5'][0] + 1 and r['shotgun3'][1] == r['shotgun3'][0] + 2 \
            and r['sniper3'][1] > r['sniper3'][0] + .1 and r['sniper5'][1] >= 99 and r['launcher3'][1] > r['launcher3'][0] * 1.2 \
            and all(r[k][1] < r[k][0] * .85 for k in ['scrapjaw3', 'gravewood3', 'tossco3'])
        check('stat perks change the numbers they promise', ok, r)

        # ---- shooting perks
        r = await ev("""() => { const I = IGP, G = I.G, out = {};
          const shots = (g, n) => { const S = I.stats(g); let made = 0; for (let i = 0; i < n; i++) { g.ammo = 99; g.cool = 0; const b0 = G.bullets.length; I.fireGun(g, S); made += G.bullets.length - b0; G.bullets = []; } return made; };
          let g = T.gun('pistol'); T.arena(g); T.ranks(); const p0 = shots(g, 400); T.ranks('type', 'pistol', 3); const p1 = shots(g, 400); out.pistol3 = [p0, p1];
          g = T.gun('launcher', null, { ok: x => I.stats(x).pellets === 1 }); T.arena(g); T.ranks(); const l0 = shots(g, 300); T.ranks('type', 'launcher', 6); const l1 = shots(g, 300); out.launcher5 = [l0, l1];
          g = T.gun(null, 'scrapjaw'); T.arena(g); T.ranks('brand', 'scrapjaw', 6); g.shots = 0; const S = I.stats(g); let bolts = 0; for (let i = 0; i < 16; i++) { g.ammo = 99; I.fireGun(g, S); bolts += G.bullets.filter(b => b.kind === 'slug' && b.dmg > S.dmg * 2.5).length; G.bullets = []; } out.scrapjaw5 = bolts;
          T.ranks(); return out; }""")
        check('Double Tap and Twin Tubes add extra shots', r['pistol3'][1] > r['pistol3'][0] * 1.15 and r['launcher5'][1] > r['launcher5'][0] * 1.2, r)
        check('Scrap Bolt: every 8th shot is a heavy bolt', r['scrapjaw5'] >= 2, r)

        # ---- hit perks: damage bonuses measured on identical hits
        r = await ev("""() => { const I = IGP, G = I.G, out = {};
          const hit = (g, cat, id, rk, setup, opt = {}) => { const res = []; for (const on of [false, true]) { T.ranks(); if (on) T.ranks(cat, id, rk); const P = T.arena(g); const S = I.stats(g);
              const e = I.spawnEnemy(opt.enemy || 'scav', P.x + (opt.far ? 400 : 60), P.y); e.hp = e.maxHp = 1e6; e.shield = e.maxShield = 0; if (setup) setup(e);
              const b = { x: e.x, y: e.y, vx: 1, vy: 0, spd: 1, dmg: 100, crit: opt.crit ? 1 : 0, critDmg: 2, elem: null, elemResolved: opt.elem || null, elemChance: opt.elem ? 1 : 0, elemDmg: 1, pierce: 0, hit: [], splash: 0, life: 1, kind: opt.kind || 'b', r: 3, fx: {}, brand: g.brand, tier: 0, gun: g, homing: 0, bounce: 0, up: S.up, burst: !!opt.burst };
              let tot = 0; for (let i = 0; i < (opt.n || 1); i++) { const h0 = e.hp; b.hit = []; b.dead = false; I.bulletHit(b, e); tot += h0 - e.hp; }
              res.push({ dmg: Math.round(tot), e }); } T.ranks(); return res; };
          let r1 = hit(T.gun('shotgun'), 'type', 'shotgun', 6); out.shotgun5 = r1.map(x => x.dmg);
          r1 = hit(T.gun(null, 'gravewood'), 'brand', 'gravewood', 6, e => { e.hp = e.maxHp * .4; }, { crit: true }); out.gravewood5 = r1.map(x => x.dmg);
          r1 = hit(T.gun('smg'), 'type', 'smg', 6, null, { n: 10 }); out.smg5 = r1.map(x => x.dmg);
          r1 = hit(T.gun('ar'), 'type', 'ar', 6, e => { e.hpType = 'armor'; }, {}); out.ar5 = r1.map(x => x.dmg);
          r1 = hit(T.gun(null, 'aetherion'), 'brand', 'aetherion', 6, e => { e.burn = { dps: 0, t: 9 }; e.corr = { dps: 0, t: 9 }; }); out.aetherion5 = r1.map(x => x.dmg);
          r1 = hit(T.gun(null, 'aetherion'), 'brand', 'aetherion', 3, null, { elem: 'fire' }); out.aetherion3 = r1.map(x => x.e.burn ? x.e.burn.t : 0);
          r1 = hit(T.gun(null, 'dravek'), 'brand', 'dravek', 3, null, { burst: true }); out.dravek3 = r1.map(x => +(x.e.slowT || 0).toFixed(2));
          r1 = hit(T.gun(null, 'blastwerk'), 'brand', 'blastwerk', 3, null, { kind: 'gyro' }); out.blastwerk3 = r1.map(x => x.dmg);
          return out; }""")
        check('Point Blank: +60% up close', r['shotgun5'][1] > r['shotgun5'][0] * 1.5, r['shotgun5'])
        check('Undertaker: crits on hurt enemies hit twice as hard', r['gravewood5'][1] > r['gravewood5'][0] * 1.8, r['gravewood5'])
        check('Shredder: repeated hits stack damage', r['smg5'][1] > r['smg5'][0] * 1.12, r['smg5'])
        check('Armor Piercing: +30% to armor', r['ar5'][1] > r['ar5'][0] * 1.25, r['ar5'])
        check('Overload: +40% vs enemies with 2 elements', r['aetherion5'][1] > r['aetherion5'][0] * 1.3, r['aetherion5'])
        check('Lingering Charge: burns last twice as long', r['aetherion3'][1] >= r['aetherion3'][0] * 1.9, r['aetherion3'])
        check('Covering Fire: burst hits slow', r['dravek3'][0] == 0 and r['dravek3'][1] > 0, r['dravek3'])
        check('Shaped Charge: direct rocket hits +50%', r['blastwerk3'][1] > r['blastwerk3'][0] * 1.3, r['blastwerk3'])

        # ---- spin, accuracy, explosions
        r = await ev("""() => { const I = IGP, G = I.G, inp = I.input, out = {};
          let g = T.gun(null, 'zavod'); T.ranks('brand', 'zavod', 3); T.arena(g); inp.down = true; for (let f = 0; f < 90; f++) I.update(1/60); inp.down = false; for (let f = 0; f < 240; f++) I.update(1/60); out.zavod3 = +g.spin.toFixed(2);
          T.ranks(); T.arena(g); inp.down = true; for (let f = 0; f < 90; f++) I.update(1/60); inp.down = false; for (let f = 0; f < 240; f++) I.update(1/60); out.zavod0 = +g.spin.toFixed(2);
          g = T.gun(null, 'helix'); for (const rk of [0, 3]) { T.ranks(); if (rk) T.ranks('brand', 'helix', 3); T.arena(g); inp.down = true; for (let f = 0; f < 150; f++) { g.ammo = 99; I.update(1/60); } inp.down = false; for (let f = 0; f < 60; f++) I.update(1/60); out['helix' + rk] = +g.conv.toFixed(2); }
          g = T.gun(null, 'blastwerk'); T.ranks('brand', 'blastwerk', 6); let P = T.arena(g); const b = { up: I.stats(g).up, brand: 'blastwerk', gun: g }; I.explode(P.x + 200, P.y, 80, 50, 'explosive', b); out.bomblets = G.bullets.filter(x => x.bomblet).length;
          G.bullets = []; g = T.gun(null, 'tossco'); T.ranks('brand', 'tossco', 6); P = T.arena(g); g.ammo = 3; I.startReload(g, I.stats(g)); const toss = G.bullets.find(x => x.kind === 'toss'); toss.life = 0; for (let f = 0; f < 3; f++) I.update(1/60); out.aftershock = G.bullets.filter(x => x.after).length;
          inp.down = false; T.ranks(); return out; }""")
        check('Warm Barrels: spin never drops below half', r['zavod3'] >= .49 and r['zavod0'] < .1, r)
        check('Steady State: accuracy holds after you stop firing', r['helix3'] > r['helix0'] + .3, r)
        check('Cluster Munitions and Aftershock add follow-up blasts', r['bomblets'] == 3 and r['aftershock'] == 1, r)

        # ---- Violet: two tabs, a list
        await ev("() => { const I = IGP, G = I.G; G.gems = 40; G.enemies = []; G.portal.state = 'open'; I.enterPortal(); I.UI.openStation('gems'); }"); await pg.wait_for_timeout(150)
        r = await ev("""() => { const n1 = document.querySelectorAll('.grow').length; document.querySelector('[data-act="gemtab"][data-t="type"]').click(); const n2 = document.querySelectorAll('.grow').length;
          const rows = [...document.querySelectorAll('.grow')].map(x => x.innerText); const sb = document.getElementById('bench'); return { n1, n2, perks: [...document.querySelectorAll('.grow')].every(x => x.querySelectorAll('.gr-k').length === 2), fits: sb.scrollHeight <= sb.clientHeight + 1 }; }""")
        check('Violet: Brands tab lists 8, Gun types tab lists 6, each with both perks', r['n1'] == 8 and r['n2'] == 6 and r['perks'] and r['fits'], r)
        r = await ev("""() => { const xs = [...document.querySelectorAll('.grow > :nth-child(4)')].map(x => Math.round(x.getBoundingClientRect().left)); return xs; }""")
        check('Violet: list columns line up', len(set(r)) == 1, r)
        await pg.screenshot(path=str(OUT / 'v12_gems_list.png'))
        await ev("() => IGP.UI.closeStation()")

        # ---- the stalls fill the width and stay centered
        await ev("() => IGP.UI.openStation('fparts')"); await pg.wait_for_timeout(150)
        r = await ev("""() => { const pb = document.querySelector('.placebody').getBoundingClientRect(), bw = document.querySelector('.bwrap').getBoundingClientRect(); return { w: Math.round(pb.width), bw: Math.round(bw.width), l: Math.round(pb.left - bw.left), r: Math.round(bw.right - pb.right) }; }""")
        check('stalls use the full width, centered', r['w'] >= r['bw'] - 40 and abs(r['l'] - r['r']) <= 4, r)
        await ev("() => IGP.UI.closeStation()")

        # ---- less hand-holding text
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(150)
        r = await ev("() => document.getElementById('bench').innerText")
        bad = [t for t in ['drag to rearrange', 'drag a gun here', 'Spare guns land here', 'Drag one here', 'hover a part', 'Bolting into an empty slot is free', 'stays at the hideout', 'Drop or pick a part'] if t in r]
        check('obvious instructions are gone from the inventory', not bad, bad)
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

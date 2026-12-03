"""v6 checks: element-chip brands, reload burst fix, brand-first parts bin, new bosses, WANTED, victory, legendary visuals."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, i)
    if not c: fails.append(n)

STEP = r"""([secs, target, opts]) => {
  const I = IGP, G = I.G, P = I.P, inp = I.input; opts = opts || {};
  const log = { under: 0, hazards: 0, types: new Set(), phases: new Set(), shieldUp: 0, states: new Set() };
  for (let f = 0; f < secs * 60; f++) {
    if (G.state !== 'play') { log.states.add(G.state); break; }
    let t = target === 'boss' ? G.boss : null;
    if (!t) { let bd = 1e12; for (const e of G.enemies) { const d = (e.x - P.x) ** 2 + (e.y - P.y) ** 2; if (d < bd) { bd = d; t = e; } } }
    if (t) { inp.mx = innerWidth / 2 + (t.x - G.cam.x) * I.ZOOM(); inp.my = innerHeight / 2 + (t.y - G.cam.y) * I.ZOOM(); inp.down = true; } else inp.down = false;
    inp.keys = { KeyD: f % 200 < 100, KeyA: f % 200 >= 100 }; inp.rdown = !!opts.focus;
    I.update(1 / 60); if (f % 20 == 0) I.draw();
    const b = G.boss;
    if (b) { if (b.under) log.under++; if (b.gun) log.types.add(b.gun.type); if (b.phase != null) log.phases.add(b.phase); if (b.maxShield > 0 && b.id === 'kingpin') log.shieldUp++; }
    log.hazards = Math.max(log.hazards, (G.hazards || []).length);
    if (opts.dmgBoss && b && !b.dead && f % 30 == 0) { b.hp -= b.maxHp * opts.dmgBoss; if (b.hp <= 0) { b.hp = 1; I.killEnemy(b); } }
  }
  log.types = [...log.types]; log.phases = [...log.phases]; log.states = [...log.states];
  return log;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        ev = pg.evaluate
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(300)

        # 1) brands only make parts they can use
        r = await ev("""() => { const I = IGP; let badEl = 0, badBar = 0, badAcc = 0;
          for (let i = 0; i < 3000; i++) { const p = I.makePart({ slot: 'element' }); if (I.BRANDS[p.brand].noElement) badEl++; }
          for (let i = 0; i < 3000; i++) { const p = I.makePart({ slot: 'barrel' }); if (p.type && !I.BRANDS[p.brand].types.includes(p.type)) badBar++; }
          for (let i = 0; i < 3000; i++) { const p = I.makePart({ slot: 'accessory' }); if (p.type && !I.BRANDS[p.brand].types.includes(p.type)) badAcc++; }
          for (let i = 0; i < 300; i++) { const g = I.makeGun({ rarity: 3 }); for (const s of I.SLOTS) { const q = g.parts[s]; if (q && s === 'element' && I.BRANDS[q.brand].noElement) badEl++; } }
          return { badEl, badBar, badAcc }; }""")
        check('no Blastwerk/Gravewood element chips; barrels and accessories come from brands that make that type', r == {'badEl': 0, 'badBar': 0, 'badAcc': 0}, r)

        # 2) holding fire through a reload doesn't dump banked shots
        r = await ev("""() => { const I = IGP, G = I.G; const g = I.makeGun({ brand: 'scrapjaw', type: 'smg', rarity: 1, level: 1 }); I.newRun(g); G.god = true; G.state = 'play'; G.enemies = [];
          I.input.mx = innerWidth / 2 + 300; I.input.my = innerHeight / 2; I.input.down = true; I.input.keys = {};
          const S = I.stats(g); let f = 0, shotsAfter = 0, t0 = null, prevShots = 0; g.ammo = 3;
          for (f = 0; f < 60 * 12; f++) { const before = g.shots; const reloading = g.reloadT > 0; I.update(1 / 60);
            if (reloading && g.reloadT <= 0) t0 = f;
            if (t0 != null && f > t0 && f <= t0 + 15) shotsAfter += g.shots - before;
            if (t0 != null && f > t0 + 15) break; }
          return { reloaded: t0 != null, rate: +S.rate.toFixed(2), reload: +S.reload.toFixed(2), shotsInQuarterSecond: shotsAfter, maxExpected: Math.ceil(S.rate * .25) + 1 }; }""")
        check('no burst of banked shots after a reload (normal fire rate resumes)', r['reloaded'] and 1 <= r['shotsInQuarterSecond'] <= r['maxExpected'], r)

        # 3) parts bin lists the selected gun's brand first
        r = await ev("""() => { const I = IGP, G = I.G; const g = I.makeGun({ brand: 'aetherion', type: 'smg', rarity: 1, level: 1 }); I.newRun(g); G.state = 'play';
          G.bin = []; for (let i = 0; i < 6; i++) G.bin.push(I.makePart({ slot: 'sight', brand: ['zavod', 'helix', 'aetherion', 'tossco', 'aetherion', 'dravek'][i], rarity: i % 3 }));
          G.enemies = []; G.portal.state = 'open'; I.enterPortal(); I.UI.openStation('chop'); I.UI.bench.filter = 'sight'; I.UI.renderBench();
          const cards = [...document.querySelectorAll('#binList .bpart')].map(e => I.UI.findItem(+e.dataset.id).brand);
          const heads = [...document.querySelectorAll('#binList .bgroup')].map(h => h.textContent);
          return { cards, heads }; }""")
        c = r['cards']
        check('sight filter on an Aetherion gun lists Aetherion sights first, with group headers', c[:2] == ['aetherion', 'aetherion'] and 'aetherion' not in c[2:] and len(r['heads']) >= 2, r)
        await pg.screenshot(path=str(OUT / 'v6_bin_brandfirst.png'))
        await ev("() => { IGP.UI.showScreen(null); }")

        # 4) boss order
        r = await ev("() => [1,2,3,4,5,6,7,12].map(s => IGP.bossForStage(s).id)")
        check('boss per stage: king, warden, assembler, fence, hound, KINGPIN, then loops', r == ['king', 'warden', 'assembler', 'fence', 'hound', 'kingpin', 'king', 'kingpin'], r)

        async def boss_stage(stage, secs, opts, shot):
            await ev(f"""() => {{ const I = IGP, G = I.G; const g = I.makeGun({{ brand: 'dravek', type: 'ar', rarity: 3, level: 8 }}); I.newRun(g); G.god = true; G.stage = {stage}; I.startStage(); G.enemies = []; G.state = 'play';
              const P = I.P; P.x = G.portal.x + 260; P.y = G.portal.y; I.summonBoss(); }}""")
            log = await ev(STEP, [secs, 'boss', opts])
            await ev("() => IGP.draw()"); await pg.screenshot(path=str(OUT / shot))
            return log

        # 5) Assembler rebuilds its gun and drops it
        log = await boss_stage(3, 30, {'dmgBoss': .06}, 'v6_assembler.png')
        drop = await ev("() => IGP.G.loot.some(L => L.item.kind === 'gun' && L.item.parts && L.item.rarity === 3) || null")
        check('Assembler fights with several gun types (rebuilds) and drops its gun', len(log['types']) >= 2 and drop, log)
        # 6) Hound Mother burrows and leaves acid
        log = await boss_stage(5, 24, {'dmgBoss': .02}, 'v6_hound.png')
        check('Hound Mother burrows and spits acid pools', log['under'] > 0 and log['hazards'] > 0, log)
        # 7) Kingpin phases and victory screen
        log = await boss_stage(6, 40, {'dmgBoss': .03}, 'v6_kingpin.png')
        await pg.wait_for_timeout(200)
        st = await ev("() => ({ state: IGP.G.state, won: IGP.G.won, over: !document.getElementById('over').classList.contains('hidden'), title: (document.querySelector('#overBody h2') || {}).textContent })")
        check('Kingpin goes through 3 phases (bodyguard shield) and beating him shows the victory screen', set(log['phases']) >= {0, 1, 2} and log['shieldUp'] > 0 and st['state'] == 'victory' and st['over'], (log, st))
        await pg.screenshot(path=str(OUT / 'v6_victory.png'))
        await pg.click('[data-act2="endless"]'); await pg.wait_for_timeout(150)
        r = await ev("() => ({ state: IGP.G.state, endless: IGP.G.endless, hud: !document.getElementById('hud').classList.contains('hidden') })")
        check('Keep going resumes the run in endless mode', r == {'state': 'play', 'endless': True, 'hud': True}, r)

        # 8) WANTED target
        r = await ev("""() => { const I = IGP, G = I.G; G.stage = 2; I.startStage(); G.enemies = []; G.god = true; G.wanted.called = true; G.wanted.spawnT = 0; G.stageTime = 1; I.updateWanted();
          const e = G.wanted.e; if (!e) return null; const x0 = e.x, y0 = e.y; for (let i = 0; i < 120; i++) I.update(1 / 60);
          const moved = Math.hypot(e.x - x0, e.y - y0);
          const P = I.P; P.x = e.x - 200; P.y = e.y; G.cam.x = P.x; G.cam.y = P.y; for (let i = 0; i < 3; i++) I.update(1 / 60); I.draw();
          const m = G.missions.find(q => q.type === 'bounty'); if (m) { m.found = true; m.state = 'called'; } else G.missions.push({ type: 'bounty', found: true, state: 'called', x: 0, y: 0, t: 0 });
          I.UI.hud(); return { name: e.wanted, hp: Math.round(e.maxHp), moved: Math.round(moved), hud: document.getElementById('missions').textContent }; }""")
        await pg.wait_for_timeout(100); await pg.screenshot(path=str(OUT / 'v6_wanted.png'))
        check('called WANTED target comes for you and shows in the mission panel', r and r['moved'] > 20 and r['name'] in r['hud'], r)
        r = await ev("""() => { const I = IGP, G = I.G, e = G.wanted.e; const loot0 = G.loot.length, g0 = G.gold; I.killEnemy(e, {}); for (let i = 0; i < 120; i++) I.update(1 / 60);
          I.UI.hud(); return { done: G.wanted.done, loot: G.loot.length - loot0, gold: G.gold - g0, hud: document.getElementById('missions').textContent, bounties: G.stats.bounties }; }""")
        check('killing it pays the bounty: gun + part + gold', r['done'] and r['loot'] >= 2 and r['bounties'] == 1, r)

        # 9) legendary visuals
        for lid, extra in [('halo', ''), ('blackhole', ''), ('thrall', ''), ('decoy', ''), ('chrono', 'focus'), ('eye', ''), ('akimbo', ''), ('trail', ''), ('boomerang', ''), ('fractal', '')]:
            await ev(f"""() => {{ const I = IGP, G = I.G, L = I.LEG['{lid}'];
              let g; for (let k = 0; k < 200; k++) {{ g = I.makeGun({{ rarity: 2, level: 4, type: '{'smg' if lid != 'blackhole' else 'pistol'}' }}); if (I.slotAllowed(g, L.slot)) break; }}
              const p = I.makePart({{ slot: L.slot, rarity: 4, noCursed: true }}); p.leg = '{lid}'; p.name = L.name; p.mods = {{ ...L.mods }}; g.parts[L.slot] = p; I.touch(g);
              I.newRun(g); G.god = true; G.state = 'play'; G.wanted.spawnT = 999;
              if ('{lid}' === 'akimbo') G.loadout[1] = I.makeGun({{ type: 'shotgun', rarity: 2, level: 4 }});
              const P = I.P; for (let i = 0; i < 26; i++) {{ const a = i / 26 * 6.28; I.spawnEnemy(i % 3 ? 'scav' : 'rat', P.x + Math.cos(a) * 230, P.y + Math.sin(a) * 230); }} }}""")
            await ev(STEP, [2.2 if lid not in ('trail', 'blackhole') else 3.2, None, {'focus': extra == 'focus'}])
            if lid == 'decoy': await ev("() => { IGP.input.keys = { Space: true }; IGP.update(1/60); IGP.input.keys = {}; for (let i = 0; i < 30; i++) IGP.update(1/60); IGP.draw(); }")
            await ev("() => IGP.draw()")
            await pg.screenshot(path=str(OUT / f'v6_leg_{lid}.png'))
        check('no page errors', not errs, errs[:3])
        await b.close()
    print('FAILS:', fails)
asyncio.run(main())

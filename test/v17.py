"""v17: gun pictures never inherit another item's glow, every spawner respects the enemy cap, WANTED sized against
the stage boss, lockers and boxes lean toward what you need."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:360])
    if not c: fails.append(n)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        ev = pg.evaluate
        r = await ev("""() => { const I = IGP; const g = I.makeGun({ rarity: 0 }); const u1 = I.gunImage(g);
          const cur = I.makePart({ slot: 'grip', rarity: 5, cursed: true }); I.partImage(cur, 90, 60); const leg = I.makePart({ slot: 'sight', rarity: 4 }); I.partImage(leg, 91, 60);
          g.ver = (g.ver || 0) + 1; const u2 = I.gunImage(g); return { same: u1 === u2 }; }""")
        check('a common gun looks the same after a cursed or legendary picture was drawn (no stuck glow)', r['same'], r)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)

        # ---- the cap holds for everything
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.stage = 1; G.runTime = 0; G.stageTime = 100; G.hub = false; G.enemies = []; G.god = true;
          const cap = I.enemyCap(); while (I.enemiesAlive() < cap - 2) I.spawnEnemy('scav', P.x + 600 + I.enemiesAlive() * 3, P.y);
          let peak = 0; const watch = () => { peak = Math.max(peak, I.enemiesAlive()); };
          I.summonBoss(); const bs = G.boss; watch();
          for (const mode of ['summon', 'pack', 'goons']) { bs.mode = mode; bs.n = 0; bs.mt = 0; try { I.updateBoss(bs, 1 / 60); } catch (e) {} watch(); }
          const out = { cap, peak, after: I.enemiesAlive() }; G.boss = null; G.enemies = []; G.portal.state = 'closed'; return out; }""")
        check('boss summons stop at the enemy cap', r['peak'] <= r['cap'], r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; const cap = I.enemyCap(); while (I.enemiesAlive() < cap) I.spawnEnemy('scav', P.x + 700, P.y + I.enemiesAlive() * 4);
          const before = I.enemiesAlive();
          // an uplink wave and a scav den spawn while the map is full
          const m = { type: 'hold', x: P.x, y: P.y, found: true, state: 'active', waveT: 0, charge: .5, done: false }; I.holdTick(m, 1 / 60);
          const den = I.spawnEnemy('bruiser', P.x - 400, P.y); Object.assign(den, { nest: { found: true }, ai: 'nest', hx: den.x, hy: den.y, kids: [], spawnT: 0, r: 50 }); I.nestUpdate(den, 1 / 60);
          G.wanted = { name: 'Test', kind: 'gunner', spawnT: 0, e: null, done: false, called: true, bounty: 1 }; I.updateWanted(); const waited = !G.wanted.e;
          const after = I.enemiesAlive(); G.enemies.pop(); /* make room */ const kill = G.enemies.find(e => !e.nest && !e.dead); kill.dead = true; G.enemies = G.enemies.filter(e => !e.dead);
          I.updateWanted(); const came = !!G.wanted.e; const fin = I.enemiesAlive(); G.enemies = []; G.wanted = null; return { cap, before, after, waited, came, fin }; }""")
        check('at the cap: the scav den waits, and so does the WANTED target, until there is room', r['after'] <= r['cap'] and r['waited'] and r['came'] and r['fin'] <= r['cap'], r)

        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.stage = 2; G.runTime = 600; const cap = I.enemyCap(); let peak = 0;
          for (let t = 0; t < 400; t++) { while (I.enemiesAlive() < cap - 1) I.spawnEnemy('scav', P.x + 700, P.y + I.enemiesAlive() * 4); G.credits = 999; I.spawnTick(1 / 60); peak = Math.max(peak, I.enemiesAlive()); G.enemies = G.enemies.slice(0, 0); }
          G.enemies = []; G.stage = 1; G.runTime = 0; return { cap, peak }; }""")
        check('the director never spills a rat pack over the cap', r['peak'] <= r['cap'], r)

        # ---- WANTED vs boss
        r = await ev("""() => { const I = IGP, G = I.G, out = []; for (const [stage, min] of [[1, 5], [3, 18], [6, 36]]) { G.stage = stage; G.runTime = min * 60; G.enemies = []; const boss = I.bossTotalHp();
            for (const kind of ['bruiser', 'gunner', 'scav', 'shieldbot']) { G.wanted = { name: 'T', kind, spawnT: 0, e: null, done: false, called: true, bounty: 1 }; I.updateWanted(); const e = G.wanted.e; out.push(+(((e.maxHp + e.maxShield) / boss)).toFixed(3)); G.enemies = []; } }
          G.stage = 1; G.runTime = 0; G.wanted = null; return out; }""")
        check("WANTED targets have a third to half of their stage boss's health, whatever kind they are", all(.32 <= x <= .51 for x in r) and r[0] < r[-1], r)

        # ---- lockers lean toward what you need
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const types = [...new Set(G.loadout.filter(Boolean).map(g => g.type))];
          const roll = (hearts, ammoFrac) => { P.hearts = hearts; for (const t of Object.keys(G.ammo)) G.ammo[t] = Math.round(G.ammoMax[t] * ammoFrac); const n = { heal: 0, ammo: 0, gold: 0, gem: 0, part: 0 };
            for (let i = 0; i < 1500; i++) { G.pickups = []; G.loot = []; const gems0 = G.gemDrops ? G.gemDrops.length : 0; I.smallLoot(P.x + 200, P.y, true);
              if (G.loot.length) n.part++; else if (G.pickups.some(q => q.kind === 'heal')) n.heal++; else if (G.pickups.some(q => q.kind === 'ammo')) n.ammo++; else if (G.pickups.some(q => q.kind === 'gold')) n.gold++; else n.gem++; }
            for (const k in n) n[k] = +(n[k] / 1500).toFixed(3); return n; };
          const out = { hurt: roll(1, 1), dry: roll(P.maxHearts, .05), full: roll(P.maxHearts, 1) }; P.hearts = P.maxHearts; G.pickups = []; G.loot = []; return out; }""")
        check('hurt: health comes out most', r['hurt']['heal'] > max(r['hurt']['ammo'], r['hurt']['gem']) and r['hurt']['heal'] > 3 * r['full']['heal'], r['hurt'])
        check('low on ammo: ammo comes out most', r['dry']['ammo'] > r['dry']['gold'] and r['dry']['ammo'] > 3 * r['full']['ammo'], r['dry'])
        check('doing fine: mostly gold, more gems, little health or ammo', r['full']['gold'] > .5 and r['full']['gem'] > r['hurt']['gem'] and r['full']['heal'] < .05 and r['full']['ammo'] < .15, r['full'])
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

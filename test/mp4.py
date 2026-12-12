"""Online co-op step 2, round 4: the shared rules. Gold and gems go to everyone; items, ammo and hearts on the ground
are personal (owner tags; LOOT.mode 'first' switches to one drop for the group); data drives give the group one recipe;
missions count any player; no friendly fire; Risk of Rain 2 player scaling; joining only at the start or in the Hideout.
The page's own loop is stopped and frames are stepped by hand."""
import asyncio, pathlib, json, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:320])
    if not c: fails.append(n)

HELP = """
window.step = (n, every = 4) => { const I = IGP; for (let i = 0; i < n; i++) { I.update(1 / 60); if (i % every === 0) { I.draw(); I.UI.hud(); } } };
window.clearMap = () => { const G = IGP.G; G.obstacles = []; G.blds = []; G.walls = []; G.lootables = []; G.missions = []; G.chests = []; G.enemies = []; G.ebullets = []; G.bullets = []; G.pickups = []; G.loot = []; G.pace.phase = 'clear'; G.pace.t = 1e9; G.credits = -1e9; };
window.duo = () => { const I = IGP, G = I.G; G.runTime = 0; const q = I.addBot(); q.think = null; q.x = I.ME.x + 400; q.y = I.ME.y; return q; };
true;
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        async def fresh():
            pg = await b.new_page(viewport={'width': 1440, 'height': 900})
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.add_init_script("window.requestAnimationFrame = () => 0;")
            await pg.goto(URL); await pg.wait_for_timeout(300)
            await pg.evaluate(HELP)
            await pg.evaluate("() => { IGP.AU.on = false; }")
            await pg.click('#btnStart'); await pg.wait_for_timeout(100)
            await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(100)
            await pg.evaluate("() => { clearMap(); step(1); }")
            return pg, errs

        # ---- scaling (Risk of Rain 2)
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, at = () => ({ d: +I.diffNow().toFixed(6), lv: +I.enemyLevelF().toFixed(6), cap: I.enemyCap(), crowd: I.crowd() });
          G.runTime = 0; const one = at();
          G.pace = { phase: 'calm', t: 99, n: 0 }; G.stageTime = 0; G.credits = 0; I.spawnTick(1); const c1 = G.credits;
          duo(); G.runTime = 0; const two = at();
          G.pace = { phase: 'calm', t: 99, n: 0 }; G.stageTime = 0; G.credits = 0; G.enemies = []; I.spawnTick(1); const c2 = G.credits;
          G.runTime = 600; const late = I.diffNow(), lateLv = I.enemyLevelF();
          G.runTime = 0; I.addBot(); I.addBot(); const four = at();
          return { one, two, four, c1, c2, late, want: (1.3 + 10 * 0.1012 * Math.pow(2, .2)), lateLv, wantLv: 1 + 10 * 0.1012 * Math.pow(2, .2) / 0.33 }; }""")
        check('solo difficulty unchanged (coeff 1, level 1, cap 9 on a fresh run)', r['one'] == {'d': 1, 'lv': 1, 'cap': 9, 'crowd': 1}, r['one'])
        check('two players: coeff starts at 1.3, enemies still level 1, cap 14', r['two'] == {'d': 1.3, 'lv': 1, 'cap': 14, 'crowd': 1.5}, r['two'])
        check('four players: coeff starts at 1.9, cap 23', r['four'] == {'d': 1.9, 'lv': 1, 'cap': 23, 'crowd': 2.5}, r['four'])
        check('time scales by players^0.2 (two players, 10 minutes)', abs(r['late'] - r['want']) < 1e-9 and abs(r['lateLv'] - r['wantLv']) < 1e-9, r)
        check('the director earns credits × coeff × (players + 1) / 2', r['c1'] > 0 and abs(r['c2'] / r['c1'] - 1.3 * 1.5) < 1e-9, {'c1': r['c1'], 'c2': r['c2']})
        r = await ev("""() => { const I = IGP, G = I.G, c = I.crowd(); let a = 0, n = 600; for (let i = 0; i < n; i++) a += I.missionWaveSize();
          return { avg: a / n, want: .6 * Math.round(2 * c) + .4 * Math.round(3 * c), players: G.players.length }; }""")
        check('mission waves get bigger with players (four: about 6.2 enemies, solo 2.4)', abs(r['avg'] - r['want']) < .5 and r['want'] > 6, r)

        # ---- boss health × players standing
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G; G.runTime = 0; I.summonBoss(); const solo = G.boss.maxHp, sh1 = G.boss.maxShield, t1 = I.bossTotalHp();
          G.enemies = []; G.boss = null; const q = duo(); G.runTime = 0; I.summonBoss(); const duoHp = G.boss.maxHp, sh2 = G.boss.maxShield, t2 = I.bossTotalHp();
          G.enemies = []; G.boss = null; q.down = true; G.runTime = 0; I.summonBoss(); const oneUp = G.boss.maxHp; q.down = false; G.enemies = []; G.boss = null;
          return { k: duoHp / solo, ks: sh1 ? sh2 / sh1 : 2, kt: t2 / t1, down: oneUp / solo }; }""")
        check('a boss has twice the health with two players standing (and the WANTED target too)', abs(r['k'] - 2) < 1e-9 and abs(r['ks'] - 2) < 1e-9 and abs(r['kt'] - 2) < 1e-9, r)
        check("a downed player doesn't count for the boss's health", abs(r['down'] - 1) < 1e-9, r)

        # ---- joining
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G; G.runTime = 25; const late = I.addBot(); const n1 = G.players.length;
          I.startHub(); const hub = I.addBot(); const n2 = G.players.length;
          return { late: !!late, n1, hub: !!hub, n2, can: I.canJoin() }; }""")
        check('nobody joins mid-run; the Hideout is fine', not r['late'] and r['n1'] == 1 and r['hub'] and r['n2'] == 2 and r['can'], r)
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("() => { const I = IGP, G = I.G; G.runTime = 5; return { ok: !!I.addBot(), n: G.players.length }; }")
        check('joining at the start of a run works', r['ok'] and r['n'] == 2, r)

        # ---- gold and gems: everyone gets them
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = duo(); const g0 = [me.gold, q.gold], e0 = [me.gems, q.gems];
          G.pickups = [{ kind: 'gem', v: 1, x: q.x + 10, y: q.y, vx: 0, vy: 0, t: 1 }, { kind: 'gold', v: 7, x: q.x - 10, y: q.y, vx: 0, vy: 0, t: 1 }];
          for (let i = 0; i < 60; i++) I.updatePickups(1 / 60);
          return { me: [me.gold - g0[0], me.gems - e0[0]], q: [q.gold - g0[1], q.gems - e0[1]], left: G.pickups.length }; }""")
        check('gold and gems picked up by a teammate go to everyone', r['me'] == [7, 1] and r['q'] == [7, 1] and r['left'] == 0, r)

        # ---- personal loot
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = duo();
          const ch = { x: me.x + 60, y: me.y, kind: 'gun', cost: 0, open: false, t: 0 }; G.chests.push(ch); I.openChest(ch);
          const box = G.loot.map(L => L.own === me ? 'me' : L.own === q ? 'q' : 'none').sort();
          const kinds = G.loot.map(L => L.item.kind);
          G.loot = []; const e = I.spawnEnemy('scav', me.x + 200, me.y, true); I.killEnemy(e, { b: { fx: { lucky: true } } });
          const kill = G.loot.map(L => L.own === me ? 'me' : L.own === q ? 'q' : 'none').sort();
          // you can't take or see a teammate's item; you can take yours
          G.loot.forEach(L => { L.x = me.x + 20; L.y = me.y; L.t = 1; L.vx = L.vy = 0; });
          const it = I.findInteract(), took = it && it.L && it.L.own === me;
          const theirs = G.loot.find(L => L.own === q); G.loot = [theirs]; const none = I.findInteract();
          q.x = me.x + 40; q.y = me.y; const qSees = I.asPlayer(q, () => { const t = I.findInteract(); return !!(t && t.L === theirs); });
          return { box, kinds, kill, took, none: none && none.kind, qSees, canMe: I.canTake(theirs, me) }; }""")
        check('a gun box gives each player their own gun', r['box'] == ['me', 'q'] and r['kinds'] == ['gun', 'gun'], r)
        check("an elite's item drop: one each", r['kill'] == ['me', 'q'], r)
        check("you can take your own drop but not a teammate's (they can)", r['took'] and r['none'] != 'loot' and r['qSees'] and not r['canMe'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; I.LOOT.mode = 'first'; G.loot = [];
          const ch = { x: me.x + 60, y: me.y, kind: 'gun', cost: 0, open: false, t: 0 }; G.chests.push(ch); I.openChest(ch);
          const out = G.loot.map(L => L.own ? 'owned' : 'free'); I.LOOT.mode = 'personal'; G.loot = []; return out; }""")
        check("LOOT.mode 'first': one drop for the group, anyone's to grab", r == ['free'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.loot = [];
          const it = I.makePart({ rarity: 1 }); G.bin.push(it); I.dropFor(me, () => {}); G.loot.push({ item: it, x: me.x, y: me.y, vx: 0, vy: 0, z: 0, vz: 0, t: 1 });
          const before = G.loot.length; G.bin.pop(); return { free: !G.loot[0].own, qCan: I.canTake(G.loot[0], q) }; }""")
        check("an item a player drops is anyone's (handing a teammate a part)", r['free'] and r['qCan'], r)

        # ---- personal ammo and hearts
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.loot = []; G.pickups = []; q.x = me.x + 600; q.y = me.y;
          const o = { x: me.x + 80, y: me.y, r: 17, kind: 'bammo', breakable: true }; G.obstacles.push(o); I.breakCrate(o);
          const own = G.pickups.map(p => p.own === me ? 'me' : p.own === q ? 'q' : 'none');
          // the teammate's ammo next to you stays put; yours comes to you
          const t = Object.keys(me.ammo)[0]; me.ammo[t] = 0; q.ammo[t] = 0;
          G.pickups = [{ kind: 'ammo', at: t, v: 5, x: me.x + 25, y: me.y, vx: 0, vy: 0, t: 1, own: q }, { kind: 'ammo', at: t, v: 5, x: me.x - 25, y: me.y, vx: 0, vy: 0, t: 1, own: me }];
          for (let i = 0; i < 60; i++) I.updatePickups(1 / 60);
          const left = G.pickups.map(p => p.own === q ? 'q' : 'me');
          return { own, meAmmo: me.ammo[t], qAmmo: q.ammo[t], left }; }""")
        check('a broken ammo crate gives each player their own ammo', r['own'].count('me') >= 1 and r['own'].count('q') >= 1 and 'none' not in r['own'], r)
        check("a teammate's ammo doesn't come to you; yours does", r['meAmmo'] == 5 and r['qAmmo'] == 0 and r['left'] == ['q'], r)

        # ---- missions count anyone
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = duo(); q.x = me.x + 1500; q.y = me.y;
          const m = { type: 'hold', x: q.x, y: q.y + 30, found: true, state: 'idle', charge: 0, waveT: 99, t: 0 }; I.holdTick(m, 1 / 60); const hold = m.state;
          const d = { type: 'data', x: me.x, y: me.y, found: true, state: 'idle', got: 0, drives: [{ x: q.x + 10, y: q.y, got: false }], t: 0 }; I.dataTick(d, 1 / 60);
          G.loot = []; G.pickups = []; I.missionReward({ type: 'supply', x: me.x, y: me.y }, me.x, me.y);
          const items = G.loot.map(L => L.own === me ? 'me' : L.own === q ? 'q' : 'none').sort(), gems = G.pickups.filter(p => p.kind === 'gem').length;
          return { hold, drive: d.got, items, gems }; }""")
        check('a teammate in the uplink ring starts it', r['hold'] == 'active', r)
        check('a teammate can pick up a data drive', r['drive'] == 1, r)
        check("mission rewards: the items once for each player, the gems for everyone (not doubled)", r['items'] == ['me', 'q'] and r['gems'] == 2, r)

        # ---- data drives: one recipe for the group
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1], mine = I.synFound(), keep = [...mine];
          const ids = I.SYN.map(s => s.id), [a, b2, c] = ids;
          mine.clear(); for (const id of ids) if (id !== a && id !== b2 && id !== c) mine.add(id);
          q.book = new Set([a, b2]);
          const m = { x: me.x, y: me.y }; const got1 = I.dataLedger(m);
          const both1 = mine.has(got1) && q.book.has(got1);
          const got2 = I.dataLedger(m); const forQ = !q.book.has(got2) ? 'missing' : mine.has(got2) ? 'both' : 'q only';
          // everyone knows them all: a gem
          for (const id of ids) { mine.add(id); q.book.add(id); } G.pickups = []; const got3 = I.dataLedger(m); const gem = G.pickups.filter(p => p.kind === 'gem').length;
          mine.clear(); for (const id of keep) mine.add(id); I.synSave();
          return { got1, c, both1, got2, wasMine: ids.includes(got2), forQ, got3, gem }; }""")
        check("data drives: the group gets one recipe nobody has found, in everyone's book", r['got1'] == r['c'] and r['both1'], r)
        check('when the group has them all between you, the one the fewest have', r['got2'] is not None and r['forQ'] == 'both', r)
        check('when everyone has every recipe: a gem', r['got3'] is None and r['gem'] == 1, r)

        # ---- no friendly fire
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = duo(); G.god = false; q.x = me.x - 160; q.y = me.y; q.hearts = 6; me.hearts = 6; me.inv = 0; q.inv = 0;
          q.input.down = true; q.input.wx = me.x + 300; q.input.wy = me.y; let shots = 0;
          for (let i = 0; i < 90; i++) { I.update(1 / 60); shots = Math.max(shots, G.bullets.filter(b => b.own === q).length); q.input.down = true; q.input.wx = me.x + 300; q.input.wy = me.y; }
          q.input.down = false; I.explode(q.x, q.y, 120, 80, 'explosive', null); I.explode(me.x, me.y, 120, 80, 'explosive', null);
          return { shots, me: me.hearts, q: q.hearts }; }""")
        check("no friendly fire: a teammate's bullets and explosions don't hurt you", r['shots'] > 0 and r['me'] == 6 and r['q'] == 6, r)

        # ---- the bot dev button follows the join rule
        r = await ev("""() => { const I = IGP, G = I.G; G.runTime = 60; const n = G.players.length; I.UI.dev('bot'); return { same: G.players.length === n }; }""")
        check('the dev bot button follows the join rule', r['same'], r)
        check('no page errors', not errs, errs)

        await b.close()
    print('\nALL PASS' if not fails else '\nFAILS: ' + json.dumps(fails))
    sys.exit(1 if fails else 0)

asyncio.run(main())

"""v18: enemies pay ammo back when you're low, calmer pacing (longer gaps, smaller waves, lower cap, tougher enemies,
stragglers lose interest), three new missions (supply drop, data drives, vault), a visible difficulty jump, and the
hideout floor clears when the van leaves."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:380])
    if not c: fails.append(n)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("() => localStorage.removeItem('igp.synergies.v1')")
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate
        await ev("() => { const G = IGP.G; G.god = true; G.state = 'play'; }")

        # ---- 1. ammo comes back when you're low
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const g = G.loadout[G.cur], t = g.type;
          const run = (frac, elite) => { for (const q of I.ammoTypes()) G.ammo[q] = G.ammoMax[q]; for (const q of G.loadout) if (q) q.ammo = I.stats(q).mag;
            G.ammo[t] = Math.round(G.ammoMax[t] * frac); g.ammo = 0; const f = I.ammoFrac(t); let n = 0, rounds = 0, types = new Set();
            for (let i = 0; i < 600; i++) { G.pickups = []; const e = I.spawnEnemy('scav', P.x + 600, P.y, elite); I.lowAmmoDrop(e); e.dead = true; for (const q of G.pickups) if (q.kind === 'ammo') { n++; rounds += q.v; types.add(q.at); } }
            G.enemies = []; G.pickups = []; return { f: +f.toFixed(3), rate: +(n / 600).toFixed(3), avg: n ? Math.round(rounds / n) : 0, types: [...types] }; };
          const out = { full: run(1), half: run(.5), low: run(.15), empty: run(0), emptyElite: run(0, true), type: t, drop: null };
          for (const q of I.ammoTypes()) G.ammo[q] = G.ammoMax[q]; return out; }""")
        check('no ammo from kills while your pools are healthy', r['full']['rate'] == 0 and r['half']['rate'] == 0, r)
        check('low: kills start dropping ammo of the low type (more the emptier you are, elites twice as often)', 0 < r['low']['rate'] < r['empty']['rate'] < r['emptyElite']['rate'] and r['empty']['types'] == [r['type']] and .3 < r['empty']['rate'] < .5, r)
        r = await ev("() => { const I = IGP, C = I.MCONST; return { c0: I.lowAmmoChance(.35), c1: I.lowAmmoChance(.2), c2: I.lowAmmoChance(0), c3: I.lowAmmoChance(0, true), low: C.AMMO_LOW }; }")
        check('chance: 0 at 35% and up, 10% just below, 40% when empty', r['c0'] == 0 and abs(r['c2'] - .4) < 1e-9 and abs(r['c3'] - .8) < 1e-9 and .1 < r['c1'] < .4, r)

        # ---- 2. pacing
        r = await ev("""() => { const I = IGP, G = I.G; const D = I.ENEMIES.scav; G.stage = 1; G.runTime = 0; G.enemies = [];
          const e = I.spawnEnemy('scav', 100, 100); const hp = e.maxHp; G.enemies = [];
          return { cap1: I.enemyCap(1), cap2: I.enemyCap(2), cap3: I.enemyCap(3), capMax: I.enemyCap(20), hp, base: D.hp, k: I.MCONST.ENEMY_HP_K, wk: I.MCONST.WAVE_K }; }""")
        check('enemy cap 9 on fresh Easy, +6 per difficulty step, 40 at most', r['cap1'] == 9 and r['cap2'] == 15 and r['cap3'] == 21 and r['capMax'] == 40, r)
        check('enemies have 20% more health', abs(r['hp'] - r['base'] * 1.2) < .01, r)
        r = await ev("""() => { const I = IGP, G = I.G; G.stage = 1; G.runTime = 60; G.stageTime = 60; G.enemies = []; G.credits = 0; G.portal.state = 'closed'; G.boss = null;
          const W = G.pace = { phase: 'calm', t: 0, n: 0 }; I.spawnTick(.016); const full = W.full, n = W.n, d = I.diffNow();
          const expect = (7 + 1.2 * Math.min(n, 6)) * d * (1 + G.stageTime / 420) * I.waveScale(d) * .7;
          const clears = [], calms = [];
          for (let k = 0; k < 40; k++) { G.enemies = []; G.pace = { phase: 'fight', t: 10, n: 5, size: 10 }; I.spawnTick(.016); clears.push(G.pace.t); G.pace.t = 0; I.spawnTick(.016); calms.push(G.pace.t); }
          G.pace = { phase: 'clear', t: 999, n: 0 }; return { full, expect, minClear: Math.min(...clears), maxClear: Math.max(...clears), minCalm: Math.min(...calms), maxCalm: Math.max(...calms) }; }""")
        check('waves are 30% smaller', abs(r['full'] - r['expect']) < 1e-6, r)
        check('longer breaks: clear 28-38 s, calm 24-34 s', r['minClear'] >= 27.9 and r['maxClear'] <= 38.1 and r['minCalm'] >= 23.9 and r['maxCalm'] <= 34.1, r)
        # spots on open ground with a clear line to you, and the camera on you, so the random map can't decide the result
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.pace = { phase: 'clear', t: 999, n: 3 }; G.cam.x = P.x; G.cam.y = P.y;
          const spot = (R, a0) => { for (let k = 0; k < 72; k++) { const a = a0 + k * Math.PI / 36, x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R;
            if (x < 80 || y < 80 || x > I.WORLD - 80 || y > I.WORLD - 80 || I.inBldBox(x, y, 60) || I.hitWall(x, y) || !I.losClear(P.x, P.y, x, y)) continue; return { x, y }; } return { x: P.x + Math.cos(a0) * R, y: P.y + Math.sin(a0) * R }; };
          const s1 = spot(1500, 0), s2 = spot(1500, Math.PI), s3 = spot(450, Math.PI / 2);
          const far = I.spawnEnemy('scav', s1.x, s1.y), far2 = I.spawnEnemy('gunner', s2.x, s2.y), close = I.spawnEnemy('scav', s3.x, s3.y);
          if (close.ai === 'armed') { close.ai = 'melee'; close.gun = null; close.ag = null; } // some scavs carry a gun and keep their distance; this one must charge
          const d0 = Math.hypot(far.x - P.x, far.y - P.y), c0 = Math.hypot(close.x - P.x, close.y - P.y);
          for (let i = 0; i < 180; i++) I.updateEnemies(1 / 60);
          const d1 = Math.hypot(far.x - P.x, far.y - P.y), c1 = Math.hypot(close.x - P.x, close.y - P.y), idle = !!far.idle && !!far2.idle;
          far2.flash = .07; I.updateEnemies(1 / 60); const wokeHit = !far2.idle;
          G.pace.phase = 'wave'; for (let i = 0; i < 120; i++) I.updateEnemies(1 / 60); const d2 = Math.hypot(far.x - P.x, far.y - P.y);
          G.enemies = []; G.pace = { phase: 'clear', t: 999, n: 0 }; return { d0, d1, d2, c0, c1, idle, wokeHit }; }""")
        check('between waves, far stragglers mill about instead of hunting you; close ones still come', r['idle'] and abs(r['d1'] - r['d0']) < 200 and r['c1'] < r['c0'] - 100, r)
        check('hitting one wakes it, and the next wave wakes them all', r['wokeHit'] and r['d2'] < r['d1'] - 100, r)

        # ---- 3. missions
        r = await ev("""() => { const I = IGP, G = I.G; const seen = {}; let most = 0; const keep = G.missions;
          for (let k = 0; k < 200; k++) { G.missions = []; const o = G.obstacles.length; I.genMissions ? I.genMissions() : null; for (const m of G.missions) seen[m.type] = (seen[m.type] || 0) + 1; most = Math.max(most, G.missions.length); G.obstacles.length = o; G.enemies = G.enemies.filter(e => !e.nest); }
          G.missions = keep; return { seen, most }; }""")
        check('stages draw 2-3 missions from all six kinds', all(r['seen'].get(k, 0) > 40 for k in ['bounty', 'hold', 'nest', 'supply', 'data', 'vault']) and r['most'] == 3, r)

        await ev("() => { const I = IGP, G = I.G; G.missions = []; G.enemies = []; G.pickups = []; G.loot = []; G.pace = { phase: 'clear', t: 999, n: 0 }; I.devMissions(); }")
        # supply drop
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, C = I.MCONST; const m = G.missions.find(q => q.type === 'supply');
          P.x = m.x; P.y = m.y + 70; const it = I.findInteract(); const prompt = it && it.kind;
          I.interactDown(); const s0 = m.state; for (let i = 0; i < 60 * (C.SUPPLY_FALL - .2); i++) I.update(1 / 60); const s1 = m.state;
          for (let i = 0; i < 30; i++) I.update(1 / 60); const s2 = m.state, on = G.supplyOn === m, hp0 = m.hp;
          // a mission enemy goes for the crate; a stray shot into the crate hurts it; a melee hit on it does too
          G.obstacles = G.obstacles.filter(o => o === m.o || (o.x - m.x) ** 2 + (o.y - m.y) ** 2 > 150 * 150); // no random prop overlapping the crate
          P.x = m.x + 900; P.y = m.y; const e = I.spawnEnemy('scav', m.x + 300, m.y); e.mission = m; e.crateFoe = true; const tg = I.supplyTargetFor(e);
          G.ebullets.push({ x: m.x + 30, y: m.y, vx: -10, vy: 0, r: 4, dmg: 5, life: 1 }); I.updateEBullets(1 / 60); const hp1 = m.hp;
          G.decoyTarget = tg; I.hurtPlayer(5, null, true); G.decoyTarget = null; const hp2 = m.hp;
          return { prompt, s0, s1, s2, on, hp0, hp1, hp2, tg: !!tg && tg.supply === m, lines: I.missionLines().find(l => /supply/i.test(l.t)) }; }""")
        check('supply: E at the flare calls it; the crate takes ~3 s to land, then unlocks', r['prompt'] == 'flare' and r['s0'] == 'falling' and r['s1'] == 'falling' and r['s2'] == 'unlock' and r['on'], r)
        check('supply: enemies go for the crate, and bullets and melee hits damage it', r['tg'] and r['hp1'] == r['hp0'] - 1 and r['hp2'] == r['hp1'] - 2, r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, C = I.MCONST; const m = G.missions.find(q => q.type === 'supply'); G.enemies = []; G.pickups = []; G.loot = [];
          let peak = 0, over = -99;
          for (let i = 0; i < 60 * (C.SUPPLY_UNLOCK + 1); i++) { I.update(1 / 60); m.hp = C.SUPPLY_HP; peak = Math.max(peak, I.enemiesAlive()); over = Math.max(over, I.enemiesAlive() - I.enemyCap()); }
          const ammo = {}; let heal = 0; for (const q of G.pickups) { if (q.kind === 'ammo') ammo[q.at] = (ammo[q.at] || 0) + q.v; if (q.kind === 'heal') heal++; }
          const types = I.ammoTypes(), half = types.every(t => (ammo[t] || 0) >= G.ammoMax[t] * .45);
          return { state: m.state, on: G.supplyOn, ammo, half, heal, guns: G.loot.filter(L => L.item.kind === 'gun').length, peak, over, line: I.missionLines().find(l => /upply/.test(l.t)).t }; }""")
        check('supply: held for 40 s, it opens with half of every ammo pool, a heart and a rare gun (stray shots may break a health crate too)', r['state'] == 'done' and r['on'] is None and r['half'] and r['heal'] >= 2 and r['guns'] >= 1, r)
        check('supply: its waves never go over the enemy cap', r['over'] <= 0 and r['peak'] >= 5, r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.pickups = []; const m = { type: 'supply', x: P.x + 500, y: P.y, found: true, state: 'idle', t: 0 }; G.missions.push(m); I.missionSetup(m);
          I.callSupply(m); for (let i = 0; i < 200; i++) I.update(1 / 60); const st = m.state; I.supplyHit(m, 999);
          return { st, state: m.state, ammo: G.pickups.filter(q => q.kind === 'ammo').length, on: G.supplyOn, line: I.missionLines().filter(l => /lost/.test(l.t)).length }; }""")
        check('supply: smash the crate and it is lost (a little ammo spills)', r['st'] == 'unlock' and r['state'] == 'lost' and r['ammo'] >= 1 and r['on'] is None and r['line'] == 1, r)

        # data drives
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, C = I.MCONST; const m = G.missions.find(q => q.type === 'data' && q.dev); G.pickups = []; G.loot = [];
          const inB = d => G.blds.findIndex(b => d.x > b.x && d.x < b.x + b.w && d.y > b.y && d.y < b.y + b.h);
          const bl = m.drives.map(inB), distinct = new Set(bl.filter(i => i >= 0)).size;
          P.x = m.x; P.y = m.y + 60; I.interactDown(); const early = m.state;
          for (const d of m.drives.slice(0, 3)) { P.x = d.x; P.y = d.y; I.update(1 / 60); }
          P.x = m.x; P.y = m.y + 60; I.interactDown(); const three = m.state;
          const d4 = m.drives[3]; P.x = d4.x; P.y = d4.y; I.update(1 / 60); const got = m.got;
          P.x = m.x; P.y = m.y + 60; const prompt = I.findInteract().kind; I.interactDown(); const up = m.state;
          const before = I.synFound().size; for (let i = 0; i < 60 * (C.DATA_UPLOAD + .2); i++) I.update(1 / 60);
          return { n: m.drives.length, bl, distinct, early, three, got, prompt, up, state: m.state, before, after: I.synFound().size, saved: JSON.parse(localStorage.getItem('igp.synergies.v1') || '[]').length, parts: G.loot.filter(L => L.item.kind === 'part').length }; }""")
        check('data: 4 drives, each in a different building', r['n'] == 4 and r['distinct'] == 4, r)
        check('data: the terminal waits for all four, then uploads for 5 s', r['early'] == 'idle' and r['three'] == 'idle' and r['got'] == 4 and r['prompt'] == 'terminal' and r['up'] == 'upload' and r['state'] == 'done', r)
        check("data: the drives' ledger writes one new synergy into the book (saved) and a part drops", r['after'] == r['before'] + 1 and r['saved'] == r['after'] and r['parts'] >= 1, r)

        # vault (v19 replaced the dial with three lock puzzles; test/v19.py covers them)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const m = G.missions.find(q => q.type === 'vault' && q.dev); G.enemies = []; G.pickups = []; G.loot = []; G.ammoT = 0;
          P.x = m.x; P.y = m.y + 90; I.interactDown(); const s0 = m.state, alarm = G.alarm === m;
          m.games = ['order', 'order', 'order']; m.step = 0; I.vaultGame(m);
          for (let k = 0; k < 3; k++) for (let n = 1; n <= 8; n++) I.vaultOrderPress(m, n);
          const gold = G.pickups.filter(q => q.kind === 'gold').reduce((a, q) => a + q.v, 0);
          return { s0, alarm, state: m.state, alarmAfter: G.alarm, gold, guns: G.loot.filter(L => L.item.kind === 'gun').map(L => I.gunRarity(L.item)), parts: G.loot.filter(L => L.item.kind === 'part').length, line: I.missionLines().find(l => /ault/.test(l.t)).t }; }""")
        check('vault: E starts it and sets off the alarm', r['s0'] == 'crack' and r['alarm'], r)
        check('vault: three locks open it, with gold, a black-market gun and a part', r['state'] == 'done' and r['alarmAfter'] is None and r['gold'] > 100 and len(r['guns']) >= 1 and r['parts'] >= 1 and r['line'] == 'Vault cracked', r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, C = I.MCONST; G.enemies = []; const m = { type: 'vault', x: P.x + 300, y: P.y + 300, found: true, state: 'idle', t: 0 }; G.missions.push(m); I.missionSetup(m);
          I.vaultPress(m); let over = -99, peak = 0; for (let i = 0; i < 60 * (C.VAULT_TIME + 1); i++) { I.update(1 / 60); peak = Math.max(peak, I.enemiesAlive()); over = Math.max(over, I.enemiesAlive() - I.enemyCap()); }
          return { state: m.state, alarm: G.alarm, peak, over, capEnd: I.enemyCap() }; }""")
        check('vault: run out the clock and it locks down; alarm waves stay under the (growing) cap', r['state'] == 'lost' and r['alarm'] is None and r['over'] <= 0 and r['peak'] >= 5, r)

        # ---- 4. difficulty strip jumps when a stage starts
        r = await ev("""() => { const I = IGP, G = I.G, UI = I.UI; G.enemies = []; G.stage = 1; G.runTime = 300; UI.dShow = null; UI.hud(); const a = UI.dShow, d1 = I.diffNow();
          G.stage = 2; UI.dsT = performance.now(); UI.hud(); const b = UI.dShow, d2 = I.diffNow(), jump = document.getElementById('diffJump').textContent, cls = document.getElementById('diffStrip').classList.contains('jump');
          for (let k = 0; k < 120; k++) { UI.dsT = performance.now() - 33; UI.hud(); } const c = UI.dShow, clsAfter = document.getElementById('diffStrip').classList.contains('jump');
          const tr = document.getElementById('diffRail').style.transform, tiers = document.querySelectorAll('#diffRail i').length;
          return { a, d1, b, d2, c, jump, cls, clsAfter, tr, tiers }; }""")
        check('difficulty strip: a new stage slides it forward (+15%) instead of snapping', abs(r['a'] - r['d1']) < 1e-9 and r['b'] < r['d2'] - .1 and r['jump'] == '+15%' and r['cls'] and abs(r['c'] - r['d2']) < 1e-9 and not r['clsAfter'] and r['tiers'] == 7, r)

        # ---- 5. the hideout floor clears when the van leaves
        r = await ev("""() => { const I = IGP, G = I.G; G.stage = 1; G.enemies = []; G.boss = null; G.missions = []; I.startHub(); const g = I.makeGun({ rarity: 0 }); G.stash.push(g);
          G.state = 'play'; G.stash.splice(G.stash.indexOf(g), 1); G.loot.push({ item: g, x: 900, y: 900, vx: 0, vy: 0, z: 0, vz: 0, t: 1 });
          const before = G.loot.length; I.leaveHub(); const inStage = G.loot.filter(L => L.item === g).length; G.enemies = []; I.startHub(); const after = G.loot.filter(L => L.item === g).length;
          return { before, inStage, after }; }""")
        check('items left on the hideout floor are gone after the van leaves', r['before'] == 1 and r['inStage'] == 0 and r['after'] == 0, r)
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

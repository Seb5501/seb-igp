"""v9: bigger map with buildings, fog of war, hidden portal, missions, breakable crates, smarter enemies,
cursed parts, fence stalls in the hideout, gems for gold, NO AMMO only when you try to shoot."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
OUT.mkdir(exist_ok=True)
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:300])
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

        # ---- the stage itself
        r = await ev("""() => { const G = IGP.G; return { world: IGP.WORLD, blds: G.blds.length, lootables: G.lootables.length, missions: G.missions.length,
          chests: G.chests.map(c => c.kind + ':' + c.cost), kinds: [...new Set(G.chests.map(c => c.kind))], crates: G.obstacles.filter(o => o.breakable).map(o => o.kind),
          portalFound: G.portal.found, fogSeen: G.fog.reduce((a, v) => a + v, 0), fogN: G.fog.length }; }""")
        check('bigger map with walk-in buildings and lockers', r['world'] >= 4400 and r['blds'] >= 5 and r['lootables'] >= 8, r)
        check('at most 2 gun boxes, all free; no fences or health boxes', len(r['chests']) <= 2 and all(c.endswith(':0') for c in r['chests']) and not set(r['kinds']) & {'fence', 'med', 'ammo'}, r)
        check('a few breakable ammo and health crates', r['crates'].count('bammo') >= 3 and r['crates'].count('bhealth') >= 1, r)
        check('2-3 optional missions', 2 <= r['missions'] <= 3, r)
        check('portal starts hidden; fog covers most of the map', not r['portalFound'] and r['fogSeen'] < r['fogN'] * .2, r)
        r = await ev("() => document.getElementById('missions').classList.contains('hidden')")
        check('mission panel hidden until a mission is discovered', r, r)

        # ---- NO AMMO text only when trying to shoot
        r = await ev("""() => { const I = IGP, G = I.G, g = G.loadout[0]; G.enemies = []; g.ammo = 0; G.ammo[g.type] = 0; G.texts = []; I.input.down = false; I.input.keys = {};
          for (let f = 0; f < 90; f++) I.update(1/60); const idle = G.texts.filter(t => t.s === 'NO AMMO').length;
          I.input.down = true; for (let f = 0; f < 30; f++) I.update(1/60); I.input.down = false; const fire = G.texts.filter(t => t.s === 'NO AMMO').length;
          G.ammo[g.type] = G.ammoMax[g.type]; return { idle, fire }; }""")
        check('NO AMMO appears only when you pull the trigger', r['idle'] == 0 and r['fire'] >= 1, r)

        # ---- lockers and breakable crates
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const l = G.lootables[0]; const n0 = G.pickups.length + G.loot.length;
          P.x = l.x + (l.rot ? 0 : 0); P.y = l.y; const it = I.findInteract(); I.doInteract(); return { kind: it && it.kind, open: l.open, added: G.pickups.length + G.loot.length - n0 }; }""")
        check('lockers and boxes open with E and drop a small reward', r['kind'] == 'lootable' and r['open'] and r['added'] >= 1, r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const o = G.obstacles.find(q => q.kind === 'bammo'); const n0 = G.pickups.filter(p => p.kind === 'ammo').length;
          G.obstacles = G.obstacles.filter(q => q === o || Math.hypot(q.x - o.x, q.y - o.y) > 200); I.input.keys = {}; G.loadout[0].ammo = 20; G.loadout[0].reloadT = 0; G.loadout[0].cool = 0;
          let dir = [[-120, 0], [120, 0], [0, -120], [0, 120]].find(([dx, dy]) => I.losClear(o.x + dx, o.y + dy, o.x, o.y) && !IGP.G.walls.some(w => o.x + dx > w.x - 20 && o.x + dx < w.x + w.w + 20 && o.y + dy > w.y - 20 && o.y + dy < w.y + w.h + 20)) || [-120, 0];
          P.x = o.x + dir[0]; P.y = o.y + dir[1];
          I.input.mx = innerWidth / 2 + (o.x - G.cam.x) * I.ZOOM(); I.input.my = innerHeight / 2 + (o.y - G.cam.y) * I.ZOOM();
          G.cam.x = P.x; G.cam.y = P.y; I.input.mx = innerWidth / 2 + (o.x - P.x) * I.ZOOM(); I.input.my = innerHeight / 2 + (o.y - P.y) * I.ZOOM();
          I.input.down = true; for (let f = 0; f < 40 && !o.dead; f++) I.update(1/60); I.input.down = false;
          return { broken: !!o.dead, ammo: G.pickups.filter(p => p.kind === 'ammo').length - n0, gone: !G.obstacles.includes(o), dbg: [G.loadout[0].type, G.loadout[0].brand, G.loadout[0].ammo, G.loadout[0].reloadT, G.bullets.length, dir, Math.round(P.x - o.x), Math.round(P.y - o.y), G.state] }; }""")
        check('shooting an ammo crate breaks it and drops ammo', r['broken'] and r['ammo'] >= 1 and r['gone'], r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const o = G.obstacles.find(q => q.kind === 'bhealth'); const n0 = G.pickups.filter(p => p.kind === 'heal').length;
          P.x = o.x - 60; P.y = o.y; P.dashCd = 0; I.input.keys = { KeyD: true, Space: true }; for (let f = 0; f < 12; f++) I.update(1/60); I.input.keys = {};
          return { broken: !!o.dead, heal: G.pickups.filter(p => p.kind === 'heal').length - n0 }; }""")
        check('dashing into a health crate breaks it and drops health', r['broken'] and r['heal'] >= 1, r)

        # ---- missions: discovery, uplink, scav den, bounty beacon
        await ev("""() => { const G = IGP.G; for (let k = 0; k < 30 && G.missions.length < 3; k++) IGP.genMissions(); }""")
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.god = true; const m = G.missions[0]; P.x = m.x + 300; P.y = m.y; for (let f = 0; f < 10; f++) I.update(1/60);
          return { found: m.found, panel: document.getElementById('missions').innerText }; }""")
        await ev("() => IGP.UI.hud()")
        check('getting close to a mission discovers it', r['found'], r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; let m = G.missions.find(q => q.type === 'hold');
          if (!m) return { skip: true };
          m.found = true; P.x = m.x; P.y = m.y + 40;
          for (let f = 0; f < 60 * 42; f++) { P.x = m.x; P.y = m.y + 40; I.update(1/60); if (m.state === 'done') break; }
          return { state: m.state, charge: m.charge, spawned: G.enemies.filter(e => e.rush).length, loot: G.loot.length }; }""")
        check('uplink: standing in the ring charges it, waves come, rewards drop', r.get('skip') or (r['state'] == 'done' and r['loot'] >= 1), r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const m = G.missions.find(q => q.type === 'nest'); if (!m) return { skip: true };
          m.found = true; P.x = m.x; P.y = m.y + 400; G.enemies = G.enemies.filter(e => e.nest); if (!G.enemies.includes(m.e)) G.enemies.push(m.e); m.e.kids = [];
          for (let f = 0; f < 60 * 10; f++) I.update(1/60);
          const kids = m.e.spawned || 0, dbg0 = [G.enemies.includes(m.e), m.e.dead, m.e.spawnT], hpType = m.e.hpType; I.killEnemy(m.e); for (let f = 0; f < 5; f++) I.update(1/60);
          return { kids, hpType, state: m.state, loot: G.loot.length, dbg0, dbg: [m.e.spawnT, m.found, Math.round(Math.hypot(m.e.x - P.x, m.e.y - P.y)), G.state, G.enemies.length] }; }""")
        check('scav den spawns scavs, has yellow (armor) health, and pays out when destroyed', r.get('skip') or (r['kids'] >= 1 and r['hpType'] == 'armor' and r['state'] == 'done'), r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const m = G.missions.find(q => q.type === 'bounty'); if (!m) return { skip: true };
          G.enemies = []; G.pace = { phase: 'clear', t: 999, n: 0 }; // room under the cap: a full house makes the target wait (by design since v17)
          m.found = true; P.x = m.x + 40; P.y = m.y + 30; const it = I.findInteract(); I.doInteract();
          for (let f = 0; f < 60 * 3; f++) I.update(1/60);
          const W = G.wanted, spawned = !!W.e, d = W.e ? Math.hypot(W.e.x - P.x, W.e.y - P.y) : 0;
          if (W.e) I.killEnemy(W.e); for (let f = 0; f < 5; f++) I.update(1/60);
          return { it: it && it.kind, state: m.state, spawned, d: Math.round(d), done: W.done }; }""")
        check('bounty beacon: press E to call the target; killing it completes the mission', r.get('skip') or (r['it'] == 'beacon' and r['spawned'] and r['done'] and r['state'] == 'done'), r)
        await ev("() => { IGP.UI.hud(); }")
        await pg.wait_for_timeout(100)
        await pg.screenshot(path=str(OUT / 'v9_missions.png'))

        # ---- hidden portal: found only when you get near it
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const f0 = G.portal.found; P.x = G.portal.x + 300; P.y = G.portal.y; for (let f = 0; f < 6; f++) I.update(1/60); return { f0, f1: G.portal.found }; }""")
        check('the portal is discovered by getting near it', r['f1'], r)

        # ---- enemies: navigation through doors, the square robot, cover
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.ebullets = []; const b = G.blds.find(q => q.doors.length === 1) || G.blds[0];
          P.x = b.x + b.w / 2; P.y = b.y + b.h / 2; const d = b.doors[0];
          const opp = { n: [b.x + b.w / 2, b.y + b.h + 160], s: [b.x + b.w / 2, b.y - 160], w: [b.x + b.w + 160, b.y + b.h / 2], e: [b.x - 160, b.y + b.h / 2] }[d.side];
          const e = I.spawnEnemy('scav', opp[0], opp[1]); e.berserk = false; e.ai = 'melee'; e.gun = null; e.cover = false; const d0 = Math.hypot(e.x - P.x, e.y - P.y);
          let minD = d0; for (let f = 0; f < 60 * 14; f++) { P.x = b.x + b.w / 2; P.y = b.y + b.h / 2; I.update(1/60); if (e.dead) break; minD = Math.min(minD, Math.hypot(e.x - P.x, e.y - P.y)); }
          return { d0: Math.round(d0), minD: Math.round(minD), side: d.side }; }""")
        check('enemies find the door to reach you inside a building', r['minD'] < 120, r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.ebullets = []; P.x = 2200; P.y = 2200; G.blds = G.blds.filter(b => !(Math.abs(b.x + b.w/2 - 2200) < 900 && Math.abs(b.y + b.h/2 - 2200) < 900)); G.walls = G.blds.flatMap(b => b.walls);
          G.obstacles = G.obstacles.filter(o => Math.hypot(o.x - 2200, o.y - 2200) > 700);
          const e = I.spawnEnemy('bruiser', 2520, 2200); let shots = 0, minD = 999, tackled = false;
          for (let f = 0; f < 60 * 8; f++) { const n0 = G.ebullets.length; P.x = 2200; P.y = 2200; I.update(1/60); if (G.ebullets.length > n0) shots++; minD = Math.min(minD, Math.hypot(e.x - P.x, e.y - P.y)); }
          const keep = Math.round(minD);
          P.x = e.x - 150; P.y = e.y; for (let f = 0; f < 60; f++) { I.update(1/60); if (e.st === 'windup' || e.st === 'lunge') tackled = true; }
          return { ai: e.ai, shots, keep, tackled }; }""")
        check('square robot keeps its distance, shoots slowly, tackles when you close in', r['ai'] == 'brute' and r['shots'] >= 1 and r['keep'] > 200 and r['tackled'], r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; G.ebullets = []; P.x = 2200; P.y = 2200;
          G.obstacles.push({ x: 2480, y: 2200, r: 40, kind: 'rock', rot: 0, seed: .4 });
          const e = I.spawnEnemy('gunner', 2600, 2260); e.cover = true; e.pushy = false; let hid = 0, shot = 0;
          for (let f = 0; f < 60 * 8; f++) { const n0 = G.ebullets.length; P.x = 2200; P.y = 2200; I.update(1/60); if (e.inCover) hid++; if (G.ebullets.length > n0) shot++; }
          return { cover: !!e.cv, hid, shot }; }""")
        check('some shooters take cover and lean out to fire', r['cover'] and r['hid'] > 30 and r['shot'] >= 1, r)
        r = await ev("""() => { const I = IGP, G = I.G; let n = 0, bz = 0, cv = 0; for (let i = 0; i < 300; i++) { const e = I.spawnEnemy(i % 2 ? 'scav' : 'gunner', 100, 100); if (e.berserk) bz++; if (e.cover) cv++; n++; } G.enemies = []; return { bz, cv }; }""")
        check('a share of scavs are berserkers and a share of gunners use cover', r['bz'] > 10 and r['cv'] > 30, r)
        r = await ev("""() => { const I = IGP, G = I.G; I.summonBoss(); I.UI.hud(); const el = document.getElementById('bossHp'); return { armor: G.boss.hpType, cls: el.className }; }""")
        check('armored bosses get a yellow health bar', r['armor'] != 'armor' or 'armor' in r['cls'], r)
        await ev("() => { const G = IGP.G; G.enemies = []; G.boss = null; G.portal.state = 'idle'; }")

        # ---- cursed parts
        r = await ev("""() => { const I = IGP, G = I.G; let n = 0, c = 0, l = 0; for (let i = 0; i < 4000; i++) { const p = I.makePart({ rarity: 4 }); if (p.cursed) c++; else if (p.leg) l++; } return { c, l }; }""")
        check('top rolls split ~50/50 between cursed and legendary', 1500 < r['c'] < 2500 and 1500 < r['l'] < 2500, r)
        r = await ev("""() => { const I = IGP, G = I.G, g = G.loadout[0]; G.gold = 800; const p = I.makePart({ rarity: 5, slot: 'grip', shift: 'time' }); G.bin.push(p);
          I.enterPortal(); I.UI.openStation('chop'); I.UI.bench.sel = g; I.UI.planPart(p, 'part:' + p.id); const sub = I.UI.bench.pending && I.UI.bench.pending.sub; I.UI.confirmPending();
          const on = g.parts[p.slot] === p; const m0 = JSON.stringify(p.mods);
          const other = I.makePart({ slot: p.slot, rarity: 2 }); G.bin.push(other); const can = I.canInstall(g, other);
          I.UI.doRemove(p.slot); const still = g.parts[p.slot] === p; I.UI.doStrip(); const still2 = g.parts[p.slot] === p;
          I.UI.closeStation(); for (let f = 0; f < 60 * 10; f++) I.update(1/60);
          return { cursed: p.cursed, rar: p.rarity, name: p.name, sub, on, can: can.ok, why: can.why, still, still2, shifted: JSON.stringify(p.mods) !== m0, gunName: I.gunName(g), curse: p.curse }; }""")
        check('cursed part bolts on with a warning and then never comes off', r['cursed'] and r['rar'] == 5 and r['on'] and 'never' in (r['sub'] or '') and not r['can'] and r['still'] and r['still2'], r)
        check('cursed stats shift on their own', r['shifted'], r)
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; const out = {};
          for (const c of Object.keys(I.CURSES)) { const g = I.makeGun({ type: 'ar', level: 1 }); g.parts.grip = I.makePart({ slot: 'grip', rarity: 5, curse: c }); I.touch(g); G.loadout[1] = g; G.cur = 1; g.ammo = 30; G.ammo.ar = 200;
            G.enemies = []; I.spawnEnemy('scav', P.x + 200, P.y);
            I.input.down = true; for (let f = 0; f < 60; f++) I.update(1/60); I.input.down = false; for (let f = 0; f < 60 * 7; f++) I.update(1/60);
            out[c] = { ammo: g.ammo, dps: Math.round(I.stats(g).dps) }; }
          G.cur = 0; G.loadout[1] = null; return out; }""")
        check('every curse fires without errors', len(r) == 6 and not errs, r)
        await ev("() => { IGP.G.bin.push(IGP.makePart({ rarity: 5, slot: 'barrel' })); IGP.UI.openStation('chop'); }")
        await pg.wait_for_timeout(200)
        await pg.hover('.bpart[style*="#ff2e63"]') if await pg.query_selector('.bpart[style*="#ff2e63"]') else None
        await pg.wait_for_timeout(150)
        await pg.screenshot(path=str(OUT / 'v9_cursed_bench.png'))
        await ev("() => IGP.UI.closeStation()")

        # ---- the hideout: two fences, no back room, gems for gold
        r = await ev("""() => { const I = IGP, G = I.G; const st = G.stations.map(s => s.kind); return { st, chop: !!I.STORES.chop }; }""")
        check('hideout has a parts fence and a gun fence; no Chop Shop', 'fparts' in r['st'] and 'fguns' in r['st'] and 'chop' not in r['st'] and not r['chop'], r)
        await ev("() => { IGP.G.gold = 2000; IGP.UI.openStation('fparts'); }"); await pg.wait_for_timeout(150)
        await pg.screenshot(path=str(OUT / 'v9_fparts.png'))
        r = await ev("""() => { const I = IGP, G = I.G, B = I.UI.bench; const ids0 = B.fparts.map(m => m.it.id).join(); const g0 = G.gold, bin0 = G.bin.length + G.lockup.parts.length; // a full bin sends the part to the lockup (by design)
          document.querySelector('[data-act="buy"][data-k="fparts"]').click(); const bought = G.bin.length + G.lockup.parts.length === bin0 + 1 && G.gold < g0;
          document.querySelector('[data-act="reroll"][data-k="fparts"]').click(); const rerolled = B.fparts.map(m => m.it.id).join() !== ids0;
          const sc = document.getElementById('bench'); return { n: B.fparts.length, bought, rerolled, fits: sc.scrollHeight <= sc.clientHeight + 1, binUp: !!document.querySelector('[data-act="upbin"]') }; }""")
        check('parts fence: buy, reroll, bin expansion, fits the screen', r['n'] == 4 and r['bought'] and r['rerolled'] and r['fits'] and r['binUp'], r)
        await ev("() => { IGP.UI.closeStation(); IGP.UI.openStation('fguns'); }"); await pg.wait_for_timeout(150)
        await pg.screenshot(path=str(OUT / 'v9_fguns.png'))
        r = await ev("""() => { const I = IGP, G = I.G, B = I.UI.bench; const ids0 = B.fguns.map(m => m.it.id).join();
          document.querySelector('[data-act="reroll"][data-k="fguns"]').click(); const sc = document.getElementById('bench');
          return { n: B.fguns.length, rerolled: B.fguns.map(m => m.it.id).join() !== ids0, fits: sc.scrollHeight <= sc.clientHeight + 1, stashUp: !!document.querySelector('[data-act="upstash"]') }; }""")
        check('gun fence: 3 guns, reroll, stash expansion, fits the screen', r['n'] == 3 and r['rerolled'] and r['fits'] and r['stashUp'], r)
        await ev("() => { IGP.UI.closeStation(); IGP.UI.openStation('gems'); }"); await pg.wait_for_timeout(150)
        r = await ev("""() => { const G = IGP.G; const g0 = G.gems, gold0 = G.gold; const b = document.querySelector('[data-act="gemgold"]'); const p1 = b.innerText; b.click();
          const p2 = document.querySelector('[data-act="gemgold"]').innerText; return { gems: G.gems - g0, spent: gold0 - G.gold, p1, p2 }; }""")
        check('Madame Violet sells gems for gold, pricier each time', r['gems'] == 1 and r['spent'] > 0 and r['p1'] != r['p2'], r)
        await pg.screenshot(path=str(OUT / 'v9_gems.png'))
        await ev("() => IGP.UI.closeStation()")
        await ev("() => { const P = IGP.P; P.x = 1700; P.y = 1900; IGP.G.cam.x = 1800; IGP.G.cam.y = 1720; }"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v9_hub.png'))
        check('no page errors', not errs, errs[:5])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

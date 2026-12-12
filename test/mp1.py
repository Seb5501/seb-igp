"""Online co-op step 2, round 1: "the player" becomes a list.
Each player is an object with their own body, guns, stash, bin, gold, gems, ammo, upgrades, lockup and legendary /
synergy state; P is the player in hand (ME outside asPlayer); G's per-player fields forward to P. Solo must play
exactly as before (test/solo_same.py checks that); this file checks the plumbing with a second player added by hand."""
import asyncio, pathlib, json, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:300])
    if not c: fails.append(n)

# a second player standing next to you, with a gun and ammo of their own
ADD = """() => { const I = IGP, G = I.G;
  const q = I.mkPlayer({ name: 'Two', col: '#3fa7ff', seat: 1 });
  G.players.push(q);
  I.asPlayer(q, () => { const g = I.makeGun({ type: 'smg', brand: 'scrapjaw', level: 1, rarity: 0 }); G.loadout = [g, null, null, null]; G.cur = 0;
    for (const t of Object.keys(I.ME.ammoMax)) { G.ammoMax[t] = I.ME.ammoMax[t]; G.ammo[t] = I.ME.ammoMax[t]; G.capUp[t] = 0; }
    g.ammo = I.stats(g).mag; G.leg = null; });
  q.x = I.ME.x + 200; q.y = I.ME.y; I.asPlayer(q, () => I.legReset ? I.legReset() : null);
  return true; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.evaluate("() => { IGP.AU.on = false; }")
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(500)
        ev = pg.evaluate
        await ev("() => { const G = IGP.G; G.god = true; G.enemies = []; G.missions = []; G.pace.phase = 'clear'; G.pace.t = 1e9; }")

        r = await ev("""() => { const I = IGP, G = I.G, P = I.P;
          return { n: G.players.length, me: P === I.ME && G.players[0] === P, local: P.local, input: P.input === I.LOCAL_INPUT,
            fwd: ['loadout', 'stash', 'bin', 'ammo', 'ammoMax', 'ups', 'lockup', 'leg', 'syn'].every(k => G[k] === P[k]), gold: G.gold === P.gold }; }""")
        check('a run starts with one player, who is ME and P, on this keyboard', r['n'] == 1 and r['me'] and r['local'] and r['input'], r)
        check("G's per-player fields are the player's own (guns, stash, bin, ammo, upgrades, lockup, legendary, synergy, gold)", r['fwd'] and r['gold'], r)

        await ev(ADD)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          me.gold = 100; q.gold = 7;
          const inQ = I.asPlayer(q, () => ({ gold: G.gold, gun: G.loadout[0] && G.loadout[0].type, P: I.P === q }));
          I.asPlayer(q, () => { G.gold += 5; });
          const back = I.P === me && G.gold === 100;
          let threw = false; try { I.asPlayer(q, () => { throw new Error('x'); }); } catch (e) { threw = true; }
          return { inQ, qGold: q.gold, meGold: me.gold, back, restored: threw && I.P === me }; }""")
        check("asPlayer: inside it G.gold and the guns are the other player's", r['inQ']['gold'] == 7 and r['inQ']['gun'] == 'smg' and r['inQ']['P'], r)
        check('asPlayer: writes go to that player only; the hand comes back, even after an error', r['qGold'] == 12 and r['meGold'] == 100 and r['back'] and r['restored'], r)

        # bullets belong to whoever fired them
        r = await ev("""() => { const I = IGP, G = I.G, q = G.players[1]; G.bullets = [];
          I.asOwner(q, () => { const g = G.loadout[0]; q.aim = 0; I.fireGun(g, I.stats(g)); });
          const g0 = I.ME.loadout[0]; I.asOwner(I.ME, () => I.fireGun(g0, I.stats(g0)));
          return G.bullets.map(b => b.own && b.own.name); }""")
        check('bullets belong to the player who fired them', r and r[0] == 'Two' and r[-1] == 'You', r)

        # enemies go after the nearest player, and face them
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.bullets = [];
          const e = I.spawnEnemy('scav', q.x + 120, q.y + 40); const f = I.spawnEnemy('scav', me.x - 120, me.y);
          return { e: I.enemyTarget(e) === q, f: I.enemyTarget(f) === me }; }""")
        check('enemies go after the nearest player', r['e'] and r['f'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          const x0 = G.enemies[0].x; for (let i = 0; i < 30; i++) I.updateEnemies(1 / 60);
          const e = G.enemies[0]; return { tgt: e.tgt === q, closer: Math.hypot(e.x - q.x, e.y - q.y) < 130 }; }""")
        check('an enemy walks toward its target (the other player)', r['tgt'] and r['closer'], r)

        # enemy bullets and blasts hurt whoever they reach
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.god = false; G.enemies = [];
          me.hearts = 6; q.hearts = 6; me.inv = 0; q.inv = 0; me.armor = 0; q.armor = 0;
          G.ebullets = [{ x: q.x - 5, y: q.y, vx: 10, vy: 0, dmg: 5, r: 5, life: 1 }];
          I.updateEBullets(1 / 60);
          const hitQ = { me: me.hearts, q: q.hearts };
          me.inv = 0; q.inv = 0; q.x = me.x + 40; q.y = me.y;
          G.ebullets = [{ x: me.x + 20, y: me.y, vx: 0, vy: 0, dmg: 5, r: 8, life: 0, blast: 90 }];
          I.updateEBullets(1 / 60);
          const blast = { me: me.hearts, q: q.hearts }; G.god = true; me.hearts = 6; q.hearts = 6; return { hitQ, blast }; }""")
        check('an enemy bullet hurts the player it reaches (and only them)', r['hitQ']['q'] == 5 and r['hitQ']['me'] == 6, r)
        check('an enemy blast hurts every player inside it', r['blast']['q'] < 5 and r['blast']['me'] < 6, r)

        # pickups go to the nearest player
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; q.x = me.x + 400; q.y = me.y; q.hearts = 3; me.hearts = 6;
          G.pickups = [{ kind: 'heal', v: 12, x: q.x + 30, y: q.y, vx: 0, vy: 0, t: 1 }, { kind: 'gold', v: 9, x: me.x + 20, y: me.y, vx: 0, vy: 0, t: 1 }];
          const g0 = { me: me.gold, q: q.gold };
          for (let i = 0; i < 60; i++) I.updatePickups(1 / 60);
          return { qHearts: q.hearts, meGold: me.gold - g0.me, qGold: q.gold - g0.q, left: G.pickups.length }; }""")
        # (round 4: gold picked up by anyone goes to everyone)
        check('a pickup goes to the nearest player (heart to the hurt one nearby; the gold I pick up, everyone gets)', r['qHearts'] == 4 and r['meGold'] == 9 and r['qGold'] == 9 and r['left'] == 0, r)

        # gem upgrades are per player, and so are the gun stats they produce
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          const g = I.makeGun({ type: 'smg', brand: 'zavod', level: 1, rarity: 0 });
          const base = I.asPlayer(q, () => I.stats(g).dmg);
          me.ups.brand.zavod = 3; G.upVer++;
          const mine = I.asPlayer(me, () => I.stats(g).dmg), theirs = I.asPlayer(q, () => I.stats(g).dmg);
          me.ups.brand.zavod = 0; G.upVer++;
          return { base, mine, theirs }; }""")
        check("gem upgrades apply to their owner's guns only (cached stats follow the player)", r['mine'] > r['base'] * 1.1 and abs(r['theirs'] - r['base']) < 1e-9, r)

        # another player's pickups don't show messages here; the synergy book only learns from this keyboard
        r = await ev("""() => { const I = IGP, G = I.G, q = G.players[1];
          const n0 = document.querySelectorAll('.toast').length;
          const it = I.makePart({ rarity: 1 }); const L = { item: it, x: q.x, y: q.y, vx: 0, vy: 0, z: 0, vz: 0, t: 1 };
          G.loot.push(L); const ok = I.asPlayer(q, () => I.collectLoot(L));
          return { ok, inBin: q.bin.includes(it), toasts: document.querySelectorAll('.toast').length - n0 }; }""")
        check("another player's loot goes to their bin, with no message on this screen", r['ok'] and r['inBin'] and r['toasts'] == 0, r)

        # decoys of any player pull enemies
        r = await ev("""() => { const I = IGP, G = I.G, q = G.players[1]; G.enemies = [];
          q.leg.decoys.push({ x: q.x, y: q.y + 300, t: 0, life: 3, aim: 0, dmg: 1, elem: null, g: null });
          const e = I.spawnEnemy('scav', q.x + 60, q.y + 330); const x0 = Math.hypot(e.x - q.x, e.y - (q.y + 300));
          for (let i = 0; i < 20; i++) I.updateEnemies(1 / 60);
          const d = Math.hypot(e.x - q.x, e.y - (q.y + 300)); q.leg.decoys.length = 0; G.enemies = []; return { x0, d }; }""")
        check("another player's decoy draws enemies too", r['d'] < r['x0'] - 5, r)

        # two players through whole frames: moving with their own inputs, shooting, drawing
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.enemies = []; G.bullets = [];
          q.x = me.x + 150; q.y = me.y; const x0 = q.x, mx0 = me.x;
          q.input.keys = { KeyS: true }; q.input.down = true; q.input.wx = q.x + 300; q.input.wy = q.y;
          q.think = null;
          for (let i = 0; i < 60; i++) { I.update(1 / 60); I.draw(); }
          const own = G.bullets.filter(b => b.own === q).length, mine = G.bullets.filter(b => b.own === me).length;
          q.input.keys = {}; q.input.down = false;
          return { qMoved: q.y - me.y, meStill: Math.abs(me.x - mx0) < 1, own, mine, err: window.__igpErr ? String(window.__igpErr) : null }; }""")
        check("each player moves and shoots with their own input (the other walks and fires; I stand still)", r['qMoved'] > 150 and r['meStill'] and r['own'] > 0 and r['mine'] == 0 and not r['err'], r)

        # stage start and the Hideout place every player
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          I.startStage(); const st = { d: Math.hypot(q.x - me.x, q.y - me.y), legs: me.leg !== q.leg && !!q.leg && !!q.syn && me.syn !== q.syn };
          I.startHub(); const hub = { d: Math.hypot(q.x - me.x, q.y - me.y), hub: G.hub };
          for (let i = 0; i < 30; i++) { I.update(1 / 60); I.draw(); } I.leaveHub();
          return { st, hub, err: window.__igpErr ? String(window.__igpErr) : null }; }""")
        check('a new stage places both players apart, each with their own legendary and synergy state', 50 < r['st']['d'] < 100 and r['st']['legs'], r)
        check('the Hideout places both players too, and runs with two', r['hub']['hub'] and 50 < r['hub']['d'] < 100 and not r['err'], r)

        check('no page errors', not errs, errs[:5])
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())

"""Online co-op step 2, round 3: menus don't pause co-op (solo still pauses); the Hideout with several players, each
with their own stall stock. The page's own loop is stopped and frames are stepped by hand."""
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
window.clearMap = () => { const G = IGP.G; G.obstacles = []; G.blds = []; G.walls = []; G.lootables = []; G.missions = []; G.chests = []; G.enemies = []; G.ebullets = []; G.bullets = []; G.pickups = []; G.pace.phase = 'clear'; G.pace.t = 1e9; G.credits = -1e9; };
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

        # ---- solo: menus still pause
        pg, errs = await fresh(); ev = pg.evaluate
        r = await ev("""() => { const I = IGP, G = I.G; const t0 = G.stageTime; I.UI.openInv(); step(60); const inv = G.stageTime - t0;
          I.UI.closeInv(); I.UI.pause(); const title = document.querySelector('#pause h2').textContent; step(60); const paused = G.stageTime - t0; I.UI.resume();
          return { inv, paused, title, state: G.state }; }""")
        check('solo: the inventory and the pause menu still stop the game', r['inv'] == 0 and r['paused'] == 0 and r['title'] == 'Paused', r)

        # ---- co-op: nothing pauses
        pg2, errs2 = await fresh(); ev = pg2.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME; const q = I.addBot(); step(5);
          const e = I.spawnEnemy('gunner', q.x + 280, q.y); e.speed = 0; e.shootCd = 99; const hp0 = e.hp + e.shield;
          I.LOCAL_INPUT.keys.KeyD = true; I.LOCAL_INPUT.down = true; const x0 = me.x, t0 = G.stageTime;
          I.UI.openInv(); const st = G.state; step(120);
          const out = { st, time: G.stageTime - t0, meMoved: Math.abs(me.x - x0), botHit: hp0 - (e.hp + e.shield), myShots: G.bullets.filter(b => b.own === me).length };
          I.LOCAL_INPUT.keys.KeyD = false; I.LOCAL_INPUT.down = false;
          me.inv = 0; me.armor = 0; const h0 = me.hearts; I.hurtPlayer(5, null, false);
          out.hurt = h0 - me.hearts; out.flash = document.body.classList.contains('menuhit');
          I.UI.closeInv(); G.enemies = []; return out; }""")
        check('co-op: with your inventory open the game goes on (time runs, the bot keeps shooting)', r['st'] == 'inv' and r['time'] > 1.9 and r['botHit'] > 0, r)
        check("in a menu you stand still and don't fire, even holding keys and the mouse", r['meMoved'] < 1 and r['myShots'] == 0, r)
        check('...and you can be hit (the menu flashes red)', r['hurt'] == 1 and r['flash'], r)
        r = await ev("""() => { const I = IGP, G = I.G; const t0 = G.stageTime; I.UI.pause(); const title = document.querySelector('#pause h2').textContent; step(60);
          const t = G.stageTime - t0; I.UI.resume(); return { title, t }; }""")
        check('co-op: Esc opens the menu (called "Menu") and the game goes on', r['title'] == 'Menu' and r['t'] > .9, r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME; I.UI.openInv(); me.inv = 0; me.armor = 0; me.hearts = 1; I.hurtPlayer(5, null, false);
          return { down: !!me.down, state: G.state, bench: !document.getElementById('bench').classList.contains('hidden') }; }""")
        check('going down while in a menu closes it', r['down'] and r['state'] == 'play' and not r['bench'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; I.revivePlayer(me); me.hearts = 6;
          I.UI.openInv(); I.asPlayer(q, () => { q.inv = 0; q.dashT = 0; q.armor = 0; q.hearts = 1; I.hurtPlayer(5, null, false); });
          const botDown = !!q.down; me.down = true; me.downT = 0.01; step(12); // past the hit-pause from the last hit
          return { botDown, meOut: !!me.out, state: G.state, over: !document.getElementById('over').classList.contains('hidden'), bench: !document.getElementById('bench').classList.contains('hidden') }; }""")
        check('everyone down while you are in a menu: the run-over screen, not the menu', r['state'] == 'gameover' and r['over'] and not r['bench'], r)

        # ---- the Hideout with several players: each their own stall stock
        pg3, errs3 = await fresh(); ev = pg3.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME; const q = I.addBot(); G.portal.state = 'open'; I.enterPortal(); step(4);
          const B = I.UI.bench;
          const mine = B.fparts, theirs = I.asPlayer(q, () => I.UI.bench.fparts);
          const own = mine === I.shopOf(me).fparts && theirs === I.shopOf(q).fparts && mine !== theirs;
          return { own, n: [mine.length, theirs.length, (B.fguns || []).length, I.asPlayer(q, () => I.UI.bench.fguns.length)], d: Math.hypot(q.x - me.x, q.y - me.y), hub: G.hub }; }""")
        check('at the Hideout both players are there, each with their own stall stock (4 parts, 3 guns)', r['hub'] and r['own'] and r['n'] == [4, 4, 3, 3] and r['d'] < 100, r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1], B = I.UI.bench;
          me.gold = 99999; const sup = B.supplies.find(s => s.k === 'container');
          I.UI.openStation('medic'); const btn = document.querySelector('[data-act="supply"][data-k="container"], [data-k="container"]');
          if (btn) btn.click(); else { sup.sold = true; }
          const mineSold = B.supplies.find(s => s.k === 'container').sold, theirsSold = I.asPlayer(q, () => I.UI.bench.supplies.find(s => s.k === 'container').sold);
          I.UI.closeStation();
          B.gemBuys = 3; const myPrice = I.gemGoldPrice(), botPrice = I.asPlayer(q, () => I.gemGoldPrice());
          return { mineSold, theirsSold, myPrice, botPrice }; }""")
        check("buying Doc's one heart container this visit leaves the bot's on sale", r['mineSold'] and not r['theirsSold'], r)
        check("Madame Violet's gem price rises with your own buys only", r['myPrice'] > r['botPrice'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; I.leaveHub(); step(4);
          return { stage: G.stage, hub: G.hub, n: G.players.length, d: Math.hypot(q.x - me.x, q.y - me.y), err: window.__igpErr ? String(window.__igpErr) : null }; }""")
        check('the van takes everyone to the next stage', r['stage'] == 2 and not r['hub'] and r['n'] == 2 and r['d'] < 100 and not r['err'], r)

        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          const g = I.makeGun({ level: 3, rarity: 1 }); g.enemyGun = true;
          const a = I.asPlayer(me, () => I.stats(g)), b = I.asPlayer(q, () => I.stats(g));
          const mine = I.makeGun({ level: 3, rarity: 1 }); const c = I.asPlayer(me, () => I.stats(mine)), d = I.asPlayer(q, () => I.stats(mine));
          return { enemySame: a === b, playerRecomputed: c !== d }; }""")
        check("an enemy's gun stats don't depend on which player it's after (no recompute when it switches)", r['enemySame'] and r['playerRecomputed'], r)
        check('no page errors', not (errs + errs2 + errs3), (errs + errs2 + errs3)[:5])
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())

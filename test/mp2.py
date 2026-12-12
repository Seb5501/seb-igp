"""Online co-op step 2, round 2: a bot teammate (dev tools), who enemies go after, teammates on screen, downed and revive.
The page's own loop is stopped; frames are stepped by hand (1/60 s), so timings are exact."""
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
        pg, errs = await fresh(); ev = pg.evaluate

        # ---- the dev tools add bots (up to 4 players)
        r = await ev("""() => { const I = IGP, G = I.G; I.UI.dev('bot'); step(8);
          const q = G.players[1];
          return { n: G.players.length, name: q && q.name, bot: q && q.bot, gun: !!(q && q.loadout[0]), ammo: q && q.loadout[0] && q.loadout[0].ammo > 0, d: q && Math.hypot(q.x - I.ME.x, q.y - I.ME.y),
            panel: document.getElementById('team').innerText.replace(/\\s+/g, ' ').trim(), hidden: document.getElementById('team').classList.contains('hidden') }; }""")
        check('"Add a bot teammate" adds a second player with a loaded gun, next to you', r['n'] == 2 and r['bot'] and r['gun'] and r['ammo'] and r['d'] < 120, r)
        check('the teammate shows under your hearts', not r['hidden'] and 'Rook' in r['panel'], r)
        r = await ev("() => { const I = IGP; for (let i = 0; i < 4; i++) I.UI.dev('bot'); return IGP.G.players.length; }")
        check('at most 4 players', r == 4, r)
        await ev("() => { const G = IGP.G; G.players.length = 2; }")

        # ---- the bot follows you, and fights
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          me.x += 700; step(240); const d = Math.hypot(q.x - me.x, q.y - me.y); return { d }; }""")
        check('the bot follows you (700 px away, back within 260 px in 4 s)', r['d'] < 260, r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.enemies = [];
          const e = I.spawnEnemy('gunner', q.x + 300, q.y); e.speed = 0; e.shootCd = 99; const hp0 = e.hp + e.shield;
          step(150); const shots = G.bullets.filter(b => b.own === q).length;
          return { dmg: hp0 - (e.hp + e.shield), dead: e.dead, hitBy: e.hitBy === q, shots }; }""")
        check('the bot shoots what it can see (and its bullets are its own)', (r['dmg'] > 0 or r['dead']) and r['hitBy'], r)

        # ---- who enemies go after
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.enemies = []; G.bullets = [];
          q.x = me.x + 400; q.y = me.y;
          const e = I.spawnEnemy('scav', me.x + 80, me.y);
          const near = I.enemyTarget(e) === me;
          e.hitBy = q; e.hitByT = G.time; const hurt = I.enemyTarget(e) === q;
          q.think = null; q.input.down = false; q.input.keys = {}; e.speed = 0; e.atkCd = 99; // the bot stops shooting it
          step(300); const later = I.enemyTarget(e) === me; q.think = I.botThink;
          me.down = true; const skipDown = I.enemyTarget(e) === q; me.down = false;
          return { near, hurt, later, skipDown }; }""")
        check('an enemy goes after the nearest player', r['near'], r)
        check('...but turns on whoever hurt it, for a few seconds', r['hurt'] and r['later'], r)
        check('downed players are left alone', r['skipDown'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.enemies = [];
          q.think = null; q.input.keys = {}; q.input.down = false; q.x = me.x + 1400; q.y = me.y;
          const e = I.spawnEnemy('scav', q.x + 250, q.y); G.pace.phase = 'calm';
          const idleNearBot = I.loseInterest(e, 1600, 1 / 60);
          q.x = me.x + 60; const f = I.spawnEnemy('scav', me.x + 1600, me.y); const idleFar = I.loseInterest(f, 1600, 1 / 60);
          G.pace.phase = 'clear'; q.think = I.botThink; G.enemies = [];
          return { idleNearBot, idleFar }; }""")
        check('between waves, an enemy close to any player keeps hunting (only one far from everyone mills about)', r['idleNearBot'] is False and r['idleFar'] is True, r)

        # ---- down, out, revive
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; G.enemies = []; G.ebullets = [];
          q.think = null; q.input.keys = {}; q.input.down = false; q.x = me.x + 600; q.y = me.y; me.inv = 0;
          I.asPlayer(q, () => { q.inv = 0; q.armor = 0; q.hearts = 1; I.hurtPlayer(5, null, false); });
          const down = q.down, state = G.state;
          I.asPlayer(q, () => I.hurtPlayer(5, null, true)); const stillDown = q.down && q.hearts === 0;
          G.ebullets = [{ x: q.x - 5, y: q.y, vx: 10, vy: 0, dmg: 5, r: 5, life: 1 }]; step(1); const bulletLived = G.ebullets.length === 1;
          G.ebullets = [];
          return { down, state, stillDown, bulletLived, tag: document.getElementById('team').innerText.replace(/\\s+/g, ' ') }; }""")
        check('a player who loses their last heart goes down; the run goes on', r['down'] and r['state'] == 'play', r)
        check("a downed player can't be hurt again, and enemy bullets fly over them", r['stillDown'] and r['bulletLived'], r)
        check('the teammates list says DOWN with the seconds left', 'DOWN' in r['tag'].upper(), r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          me.x = q.x - 40; me.y = q.y; step(1);
          const prompt = (I.findInteract() || {}).kind;
          I.LOCAL_INPUT.keys.KeyE = true; step(90); const half = q.revT;
          I.LOCAL_INPUT.keys.KeyE = false; step(120); const slipped = q.revT;
          I.LOCAL_INPUT.keys.KeyE = true; step(Math.ceil(I.REVIVE_T * 60) + 4); I.LOCAL_INPUT.keys.KeyE = false;
          return { prompt, half, slipped, up: !q.down, hearts: q.hearts }; }""")
        check('next to a downed teammate, E is "hold to revive"', r['prompt'] == 'revive', r)
        check('letting go early: the revive progress slips back', r['half'] > 1.3 and r['slipped'] < .1, r)
        check('holding E for 3 s brings them back with 1 heart', r['up'] and r['hearts'] == 2, r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          q.x = me.x + 800; I.asPlayer(q, () => { q.inv = 0; q.hearts = 1; I.hurtPlayer(5, null, false); });
          step(Math.ceil(I.DOWN_T * 60) + 10);
          const out = { out: !!q.out, down: !!q.down, state: G.state, target: (() => { const e = I.spawnEnemy('scav', q.x, q.y); const t = I.enemyTarget(e); G.enemies = []; return t === me; })(),
            tag: document.getElementById('team').innerText.replace(/\\s+/g, ' ') };
          G.portal.state = 'open'; I.enterPortal(); step(2);
          return { ...out, back: !q.out && !q.down, hearts: q.hearts, hub: G.hub }; }""")
        check('not revived within 30 s: out until the Hideout (enemies ignore them, the list says OUT)', r['out'] and not r['down'] and r['state'] == 'play' and r['target'] and 'OUT' in r['tag'].upper(), r)
        check('at the Hideout they are back, with 1 heart', r['hub'] and r['back'] and r['hearts'] == 2, r)

        # ---- the bot revives you; everyone down ends the run
        await ev("() => { IGP.leaveHub(); clearMap(); step(2); }")
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; q.think = I.botThink; q.x = me.x + 220; q.y = me.y;
          me.inv = 0; me.armor = 0; me.hearts = 1; I.hurtPlayer(5, null, false); const meDown = me.down;
          let t = 0; while (me.down && t < 600) { step(10); t += 10; }
          return { meDown, back: !me.down, secs: t / 60, hearts: me.hearts }; }""")
        check('when you go down, the bot comes and revives you', r['meDown'] and r['back'] and r['secs'] < 8, r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1];
          me.down = true; me.downT = 0.01; step(2); const cam = I.camTarget() === q;
          me.out = false; me.down = false; me.hearts = 6; return { cam }; }""")
        check("while you're out, the camera follows a teammate", r['cam'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; q.think = null; q.x = me.x + 900;
          I.asPlayer(q, () => { q.inv = 0; q.hearts = 1; I.hurtPlayer(5, null, false); });
          const after1 = G.state;
          me.inv = 0; me.armor = 0; me.hearts = 1; I.hurtPlayer(5, null, false);
          return { after1, after2: G.state }; }""")
        check('the run ends only when everyone is down', r['after1'] == 'play' and r['after2'] == 'gameover', r)

        # ---- on screen: arrows, minimap, a flawless boss counts per player
        pg2, errs2 = await fresh(); ev = pg2.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME; I.addBot(); const q = G.players[1]; q.think = null; q.x = me.x + 1500;
          step(5); I.UI.minimap(); const m = I.teamMarkers();
          return { m: m.map(x => x.name), err: window.__igpErr ? String(window.__igpErr) : null }; }""")
        check('a teammate off screen gets an arrow with their name; the minimap shows them', r['m'] == ['Rook'] and not r['err'], r)
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME, q = G.players[1]; q.x = me.x + 100; G.portal.found = true; G.god = false;
          I.summonBoss(); const B = G.boss; B.x = me.x + 2000; B.y = me.y; B.atkT = 99;
          me.inv = 0; me.armor = 1; I.hurtPlayer(5, null, false);
          const m0 = me.maxHearts, q0 = q.maxHearts; I.killEnemy(B);
          return { me: me.maxHearts - m0, bot: q.maxHearts - q0 }; }""")
        check('a flawless boss fight counts per player (the one who got hit gets no heart container)', r['me'] == 0 and r['bot'] == 2, r)
        r = await ev("""() => { const I = IGP, G = I.G; const seen = new Set(); for (let i = 0; i < 40; i++) seen.add(I.spawnAnchor().name); return [...seen].sort(); }""")
        check('enemies spawn around any player standing', r == ['Rook', 'You'], r)

        # ---- solo: one player falling still ends the run
        pg3, errs3 = await fresh(); ev = pg3.evaluate
        r = await ev("""() => { const I = IGP, G = I.G, me = I.ME; me.inv = 0; me.armor = 0; me.hearts = 1; I.hurtPlayer(5, null, false); return { state: G.state, down: !!me.down }; }""")
        check('solo: losing your last heart still ends the run (no downed state)', r['state'] == 'gameover' and not r['down'], r)

        check('no page errors', not (errs + errs2 + errs3), (errs + errs2 + errs3)[:5])
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())

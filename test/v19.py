"""v19: easier uplink (bigger ring, slower drain), fairer supply drop (half of each wave goes for the crate, crate
health doubled), and the vault as three small lock puzzles (wires, code, order, dial) in a panel that never pauses."""
import asyncio, pathlib, json, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
SHOTS = '--shots' in sys.argv
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:380])
    if not c: fails.append(n)

SOLVE = """const solve = m => { const I = IGP, g = m.g, s0 = m.step;
  if (g.kind === 'wires') for (let c = 0; c < 4; c++) { if (!g.done[c]) I.vaultWire(m, g.left.indexOf(c), g.right.indexOf(c)); }
  if (g.kind === 'code') { g.showT = 0; for (const ch of g.code) I.vaultDigit(m, +ch); }
  if (g.kind === 'order') for (let n = 1; n <= 8; n++) I.vaultOrderPress(m, n);
  if (g.kind === 'dial') for (let k = 0; k < 5 && m.step === s0 && m.state === 'crack'; k++) { m.g.ang = m.g.tgt; I.vaultDialStop(m); }
  return m.step > s0 || m.state === 'done'; };
const newVault = (games) => { const I = IGP, G = I.G, P = I.P; const m = { type: 'vault', x: P.x, y: P.y - 90, found: true, state: 'idle', t: 0, dev: true }; G.missions.push(m); I.missionSetup(m);
  I.vaultPress(m); if (games) { m.games = games; m.step = 0; I.vaultGame(m); } return m; };"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate
        await ev("() => { const G = IGP.G; G.god = true; G.state = 'play'; G.missions = []; G.enemies = []; }")

        # ---- 1. uplink
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, C = I.MCONST; G.enemies = [];
          const m = { type: 'hold', x: P.x, y: P.y, found: true, state: 'idle', charge: 0, waveT: 0, t: 0 };
          P.x = m.x + 235; P.y = m.y; I.holdTick(m, 1 / 60); const startedAt235 = m.state === 'active';
          m.waveT = 999; m.charge = 0; for (let i = 0; i < 600; i++) I.holdTick(m, 1 / 60); const up = m.charge;
          m.waveT = 999; P.x = m.x + 300; const c0 = m.charge; for (let i = 0; i < 600; i++) I.holdTick(m, 1 / 60); const down = c0 - m.charge;
          G.enemies = []; return { R: C.HOLD_R, drain: C.HOLD_DRAIN, startedAt235, up, down }; }""")
        check('uplink: the ring is 30% bigger (190 -> 247 px)', r['R'] == 247 and r['startedAt235'], r)
        check('uplink: charges in 38 s, drains half as fast as before (full drain 180 s)', abs(r['up'] - 10 / 38) < 1e-6 and abs(r['down'] - 10 / 180) < 1e-6, r)

        # ---- 2. supply drop
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P, C = I.MCONST; G.enemies = []; G.pickups = [];
          const m = { type: 'supply', x: P.x + 500, y: P.y, found: true, state: 'idle', t: 0 }; G.missions.push(m); I.missionSetup(m);
          I.callSupply(m); for (let i = 0; i < 60 * (C.SUPPLY_FALL + .2); i++) I.update(1 / 60);
          G.enemies = []; m.waveT = 0; const st = m.state; I.update(1 / 60);
          const wave = G.enemies.filter(e => e.mission === m), foes = wave.filter(e => e.crateFoe).length;
          P.x = m.x + 900; P.y = m.y;
          const foe = wave.find(e => e.crateFoe), calm = wave.find(e => !e.crateFoe);
          const stray = I.spawnEnemy('scav', m.x + 120, m.y); // close to the crate, far from you
          const tFoe = I.supplyTargetFor(foe), tCalm = I.supplyTargetFor(calm), tStray = I.supplyTargetFor(stray);
          foe.x = P.x - 100; foe.y = P.y; const tClose = I.supplyTargetFor(foe);
          const hp = m.hp; G.enemies = []; G.supplyOn = null; m.state = 'done'; return { st, hp, max: C.SUPPLY_HP, n: wave.length, foes, tFoe: !!tFoe, tCalm: !!tCalm, tStray: !!tStray, tClose: !!tClose }; }""")
        check('supply: the crate has twice the health (60)', r['max'] == 60 and r['hp'] == 60 and r['st'] == 'unlock', r)
        check('supply: only half of each wave goes for the crate', r['n'] >= 2 and r['foes'] == (r['n'] + 1) // 2, r)
        check('supply: the rest, and other enemies near the crate, come for you instead', r['tFoe'] and not r['tCalm'] and not r['tStray'] and not r['tClose'], r)

        # ---- 3. vault
        r = await ev("() => { " + SOLVE + """ const I = IGP, G = I.G, C = I.MCONST; G.enemies = [];
          const kinds = {}; for (let k = 0; k < 200; k++) { const m = newVault(); for (const g of m.games) kinds[g] = (kinds[g] || 0) + 1; if (new Set(m.games).size !== 3) return { bad: m.games }; m.state = 'done'; I.vaultCloseUI(); G.alarm = null; }
          G.missions = []; return { kinds, time: C.VAULT_TIME, locks: C.VAULT_LOCKS, miss: C.VAULT_MISS, all: I.VAULT_GAMES }; }""")
        check('vault: 60 s, 3 locks picked from 4 different puzzles, never the same one twice', r.get('time') == 60 and r.get('locks') == 3 and len(r.get('kinds', {})) == 4 and all(v > 100 for v in r['kinds'].values()), r)

        r = await ev("() => { " + SOLVE + """ const I = IGP, G = I.G, P = I.P, C = I.MCONST; G.enemies = []; G.pickups = []; G.loot = [];
          const m = { type: 'vault', x: P.x, y: P.y - 90, found: true, state: 'idle', t: 0 }; G.missions.push(m); I.missionSetup(m);
          const it0 = I.findInteract().kind; I.interactDown(); const s0 = m.state, alarm = G.alarm === m, open = G.vaultUI === m;
          I.vaultPanelFrame(); const shown = !document.getElementById('vault').classList.contains('hidden');
          const itOpen = I.findInteract(); const steps = [];
          for (let k = 0; k < 3; k++) { steps.push([m.games[m.step], solve(m)]); }
          I.vaultPanelFrame(); const hidden = document.getElementById('vault').classList.contains('hidden');
          const gold = G.pickups.filter(q => q.kind === 'gold').reduce((a, q) => a + q.v, 0);
          return { it0, s0, alarm, open, shown, itOpen: itOpen && itOpen.kind, steps, state: m.state, alarmAfter: G.alarm, ui: G.vaultUI, hidden, gold, guns: G.loot.filter(L => L.item.kind === 'gun').length, parts: G.loot.filter(L => L.item.kind === 'part').length, line: I.missionLines().find(l => /ault/.test(l.t)).t }; }""")
        check('vault: E starts it, sets off the alarm and opens the lock panel', r['it0'] == 'vault' and r['s0'] == 'crack' and r['alarm'] and r['open'] and r['shown'], r)
        check('vault: no [E] prompt for the vault while its panel is open', r['itOpen'] != 'vault', r)
        check('vault: solve the three locks and it opens (gold, a black-market gun, a part); the panel closes', all(s[1] for s in r['steps']) and r['state'] == 'done' and r['alarmAfter'] is None and r['ui'] is None and r['hidden'] and r['gold'] > 100 and r['guns'] >= 1 and r['parts'] >= 1 and r['line'] == 'Vault cracked', r)

        # mistakes: each kind costs 12 s and brings an alarm wave straight away
        r = await ev("() => { " + SOLVE + """ const I = IGP, G = I.G, P = I.P; G.missions = []; const out = {};
          for (const kind of ['wires', 'code', 'order', 'dial']) {
            G.enemies = []; const m = newVault([kind, 'wires', 'order']); m.waveT = 5; const g = m.g, t0 = m.time;
            let extra = {};
            if (kind === 'wires') { const c = g.left[0], wrong = g.right.findIndex(x => x !== c); I.vaultWire(m, 0, wrong); extra = { done: g.done.filter(Boolean).length }; }
            if (kind === 'code') { const showing = g.code; I.vaultDigit(m, (+g.code[0] + 1) % 10); const ignored = m.time === t0; g.showT = 0; I.vaultDigit(m, (+g.code[0] + 1) % 10); extra = { ignored, newCode: m.g.code !== showing || m.g.showT > 0, reshow: m.g.showT > 0 }; }
            if (kind === 'order') { I.vaultOrderPress(m, 1); I.vaultOrderPress(m, 2); I.vaultOrderPress(m, 5); extra = { next: m.g.next }; }
            if (kind === 'dial') { g.ang = (g.tgt + Math.PI) % (Math.PI * 2); I.vaultDialStop(m); extra = { hits: g.hits }; }
            const lost = +(t0 - m.time).toFixed(2), waveNow = m.waveT <= 0; I.update(1 / 60); const came = G.enemies.length;
            out[kind] = { lost, waveNow, came, miss: m.miss, step: m.step, ...extra };
            m.state = 'done'; I.vaultCloseUI(); G.alarm = null; }
          G.enemies = []; G.missions = []; return out; }""")
        check('vault: a wrong wire costs 12 s and calls the alarm; the wire stays unplugged', r['wires']['lost'] == 12 and r['wires']['waveNow'] and r['wires']['came'] > 0 and r['wires']['done'] == 0, r['wires'])
        check('vault: the code can\'t be typed while it shows; a wrong digit costs 12 s and shows a new code', r['code']['lost'] == 12 and r['code']['miss'] == 1 and r['code']['reshow'], r['code'])
        check('vault: pressing out of order costs 12 s and starts the count again', r['order']['lost'] == 12 and r['order']['next'] == 1, r['order'])
        check('vault: stopping the dial outside the green costs 12 s', r['dial']['lost'] == 12 and r['dial']['hits'] == 0 and r['dial']['came'] > 0, r['dial'])

        # five mistakes lock it down
        r = await ev("() => { " + SOLVE + """ const I = IGP, G = I.G; G.enemies = []; G.missions = []; const m = newVault(['order', 'wires', 'code']);
          for (let k = 0; k < 5; k++) I.vaultOrderPress(m, 8); I.update(1 / 60); const st = m.state, ui = G.vaultUI; G.enemies = []; return { st, ui, time: m.time }; }""")
        check('vault: five mistakes (60 s) and it locks down; the panel closes', r['st'] == 'lost' and r['ui'] is None, r)

        # keys: digits type the code (and don't swap guns), E stops the dial, digits swap guns in other puzzles
        r = await ev("() => { " + SOLVE + """ const I = IGP, G = I.G; G.enemies = []; G.missions = []; const m = newVault(['code', 'dial', 'order']); m.g.showT = 0;
          const code = m.g.code, cur0 = G.cur; const used = I.vaultKey('Digit' + code[0]), numpad = I.vaultKey('Numpad' + code[1]); const typed = m.g.typed, cur1 = G.cur;
          for (const ch of code.slice(2)) I.vaultKey('Digit' + ch); const afterCode = m.g.kind;
          m.g.ang = m.g.tgt; const eUsed = I.vaultKey('KeyE'); const hits = m.g.hits; m.g.ang = m.g.tgt; I.vaultKey('KeyE');
          const orderDigit = I.vaultKey('Digit1'); const st = m.g.kind;
          m.state = 'done'; I.vaultCloseUI(); G.alarm = null; return { used, numpad, typed, ok: typed === code.slice(0, 2), cur0, cur1, afterCode, eUsed, hits, orderDigit, st }; }""")
        check('vault keys: digit and numpad keys type the code without swapping guns', r['used'] and r['numpad'] and r['ok'] and r['cur0'] == r['cur1'] and r['afterCode'] == 'dial', r)
        check('vault keys: E stops the dial; digits still swap guns during the other puzzles', r['eUsed'] and r['hits'] == 1 and r['st'] == 'order' and not r['orderDigit'], r)

        # walking off closes the panel but the clock keeps going; E brings it back
        r = await ev("() => { " + SOLVE + """ const I = IGP, G = I.G, P = I.P; G.enemies = []; G.missions = []; G.loot = []; G.pickups = []; const m = newVault(); const t0 = m.time;
          P.y = m.y + 260; I.update(1 / 60); const closed = G.vaultUI === null, ticking = m.time < t0;
          for (let i = 0; i < 60; i++) I.update(1 / 60); const t1 = m.time;
          P.y = m.y + 90; const it = I.findInteract(); I.interactDown(); const back = G.vaultUI === m;
          m.state = 'done'; I.vaultCloseUI(); G.alarm = null; G.enemies = []; return { closed, ticking, dt: +(t0 - t1).toFixed(2), it: it && it.kind, back }; }""")
        check('vault: walking off closes the panel, the clock keeps going, E reopens it', r['closed'] and r['ticking'] and r['dt'] > 1 and r['it'] == 'vault' and r['back'], r)

        # ---- 4. the panel with a real mouse: clicks work the locks and never fire the gun
        async def setup(kind):
            await ev("(kind) => { " + SOLVE + """ const I = IGP, G = I.G; G.enemies = []; G.missions = []; G.bullets = []; G.vaultUI = null; const m = newVault([kind, 'wires', 'code']); m.waveT = 999; I.vaultPanelFrame(); }""", kind)
            await pg.wait_for_timeout(60)
        shots = []
        await setup('order')
        box = await pg.locator('#vault').bounding_box()
        btn1 = await pg.locator('#vault .v-num[data-n="1"]').bounding_box()
        await pg.mouse.click(btn1['x'] + btn1['width'] / 2, btn1['y'] + btn1['height'] / 2); await pg.wait_for_timeout(80)
        r = await ev("() => { const G = IGP.G, m = G.vaultUI; return { next: m.g.next, bullets: G.bullets.length, down: IGP.P && window.IGP ? null : null }; }")
        inp = await ev("() => { const G = IGP.G; return { bullets: G.bullets.length }; }")
        check('panel: clicking "1" presses it; no bullets fired', r['next'] == 2 and inp['bullets'] == 0, {**r, **inp, 'box': box})
        check('panel: sits to the right of you, inside the screen, not over the middle', box and box['x'] > 720 and box['x'] + box['width'] <= 1440 and box['y'] >= 0 and box['y'] + box['height'] <= 900, box)
        if SHOTS: await pg.screenshot(path='/tmp/v19_order.png'); shots.append('order')

        await setup('code')
        if SHOTS: await pg.screenshot(path='/tmp/v19_code_show.png')
        code = await ev("() => { const m = IGP.G.vaultUI; m.g.showT = 0; IGP.vaultPanelFrame(); return m.g.code; }")
        await pg.wait_for_timeout(40)
        for ch in code[:2]:
            k = await pg.locator(f'#vault .v-key[data-d="{ch}"]').bounding_box()
            await pg.mouse.click(k['x'] + k['width'] / 2, k['y'] + k['height'] / 2); await pg.wait_for_timeout(40)
        r = await ev("() => { const G = IGP.G, m = G.vaultUI; IGP.vaultPanelFrame(); return { typed: m.g.typed, shown: document.getElementById('vCode').textContent, bullets: G.bullets.length }; }")
        check('panel: keypad clicks type the code', r['typed'] == code[:2] and r['shown'] == code[:2] + '__' and r['bullets'] == 0, {**r, 'code': code})
        if SHOTS: await pg.screenshot(path='/tmp/v19_code.png')

        await setup('wires')
        info = await ev("() => { const g = IGP.G.vaultUI.g; const c = g.left[0]; return { ri: g.right.indexOf(c) }; }")
        pl = await pg.locator('#vault .v-plug[data-l="0"] rect').bounding_box()
        so = await pg.locator(f'#vault .v-sock[data-r="{info["ri"]}"] rect').bounding_box()
        await pg.mouse.move(pl['x'] + pl['width'] / 2, pl['y'] + pl['height'] / 2); await pg.mouse.down()
        await pg.mouse.move((pl['x'] + so['x']) / 2, (pl['y'] + so['y']) / 2, steps=5)
        if SHOTS: await pg.screenshot(path='/tmp/v19_wires_drag.png')
        await pg.mouse.move(so['x'] + so['width'] / 2, so['y'] + so['height'] / 2, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(60)
        r = await ev("() => { const G = IGP.G, g = G.vaultUI.g; IGP.vaultPanelFrame(); return { done: g.done.filter(Boolean).length, plugged: g.done[g.left[0]], bullets: G.bullets.length, miss: G.vaultUI.miss }; }")
        check('panel: dragging a wire onto its match plugs it in', r['done'] == 1 and r['plugged'] and r['miss'] == 0 and r['bullets'] == 0, r)
        # click-click works too (touch-friendly)
        info = await ev("() => { const g = IGP.G.vaultUI.g; const c = g.left[1]; return { ri: g.right.indexOf(c) }; }")
        await pg.wait_for_timeout(40)
        pl = await pg.locator('#vault .v-plug[data-l="1"] rect').bounding_box()
        await pg.mouse.click(pl['x'] + pl['width'] / 2, pl['y'] + pl['height'] / 2); await pg.wait_for_timeout(40)
        so = await pg.locator(f'#vault .v-sock[data-r="{info["ri"]}"] rect').bounding_box()
        await pg.mouse.click(so['x'] + so['width'] / 2, so['y'] + so['height'] / 2); await pg.wait_for_timeout(40)
        r = await ev("() => { const g = IGP.G.vaultUI.g; return { done: g.done.filter(Boolean).length }; }")
        check('panel: click a plug, then its socket, also works', r['done'] == 2, r)
        if SHOTS: await ev("() => IGP.vaultPanelFrame()"); await pg.wait_for_timeout(30); await pg.screenshot(path='/tmp/v19_wires.png')

        await setup('dial')
        await pg.wait_for_timeout(200)
        await ev("() => { const m = IGP.G.vaultUI; m.g.ang = m.g.tgt; m.g.w = 0; }")
        d = await pg.locator('#vault .v-dial').bounding_box()
        await pg.mouse.click(d['x'] + d['width'] / 2, d['y'] + d['height'] / 2); await pg.wait_for_timeout(40)
        r = await ev("() => { const G = IGP.G; return { hits: G.vaultUI.g.hits, bullets: G.bullets.length }; }")
        check('panel: clicking the dial stops it', r['hits'] == 1 and r['bullets'] == 0, r)
        if SHOTS: await ev("() => { IGP.G.vaultUI.g.w = 3.4; IGP.vaultPanelFrame(); }"); await pg.screenshot(path='/tmp/v19_dial.png')

        # a click outside the panel still fires
        # (counts rounds spent too: a slow starter shotgun's pellets from the real loop can be gone by the time we look)
        r = await ev("() => { const G = IGP.G, g = G.loadout[G.cur]; G.bullets = []; g.ammo = Math.max(g.ammo, 2); g.reloadT = 0; window._a0 = g.ammo; return 0; }")
        await pg.mouse.move(300, 450); await pg.mouse.down(); await pg.wait_for_timeout(250)
        r = await ev("() => { const G = IGP.G, g = G.loadout[G.cur]; for (let i = 0; i < 20; i++) IGP.update(1 / 60); return { bullets: G.bullets.length + (G.shots || 0), spent: window._a0 - g.ammo, reloading: g.reloadT > 0 }; }")
        await pg.mouse.up()
        check('panel: clicking outside the panel still shoots', r['bullets'] > 0 or r['spent'] > 0 or r['reloading'], r)

        # pause hides it; the hideout clears it
        r = await ev("""() => { const I = IGP, G = I.G; G.state = 'paused'; I.vaultPanelFrame(); const hidPaused = document.getElementById('vault').classList.contains('hidden');
          G.state = 'play'; I.vaultPanelFrame(); const back = !document.getElementById('vault').classList.contains('hidden');
          G.enemies = []; G.boss = null; G.missions = []; I.startHub(); const ui = G.vaultUI; G.state = 'play'; I.vaultPanelFrame(); const hidHub = document.getElementById('vault').classList.contains('hidden');
          I.leaveHub(); return { hidPaused, back, ui, hidHub }; }""")
        check('panel: hidden while paused, gone in the hideout', r['hidPaused'] and r['back'] and r['ui'] is None and r['hidHub'], r)

        check('no page errors', not errs, errs[:3])
        await b.close()
    print('\n%d failed' % len(fails) if fails else '\nALL PASS')
    for f in fails: print(' -', f)

asyncio.run(main())

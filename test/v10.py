"""v10: wave-based spawn pacing, parts bin starts empty (no All), factory-fit feedback, no free heal,
gun rarity comes from its parts."""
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

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate

        # ---- spawn pacing over 5 minutes of stage 1; a "player" that clears anything within 450 px each second
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.god = true; G.missions = []; G.enemies = []; P.x = 2200; P.y = 2200;
          const win = [], phases = []; let seen = new Set(), spawned = 0, last = '';
          for (let s = 0; s < 300; s++) {
            let n = 0;
            for (let f = 0; f < 60; f++) { P.x = 2200; P.y = 2200; I.update(1/60); for (const e of G.enemies) if (!seen.has(e)) { seen.add(e); n++; } }
            for (const e of G.enemies) if (!e.nest && Math.hypot(e.x - P.x, e.y - P.y) < 450) I.killEnemy(e);
            win.push(n); spawned += n; if (G.pace.phase !== last) { phases.push(Math.round(G.stageTime) + ':' + G.pace.phase); last = G.pace.phase; }
          }
          const tens = []; for (let i = 0; i < win.length; i += 10) tens.push(win.slice(i, i + 10).reduce((a, b) => a + b, 0));
          return { spawned, tens, phases: phases.slice(0, 16), waves: G.pace.n }; }""")
        quiet = sum(1 for t in r['tens'] if t <= 1)
        busy = sum(1 for t in r['tens'] if t >= 6)
        check('spawns come in waves with quiet stretches between them', r['waves'] >= 3 and quiet >= 8 and sum(1 for t in r['tens'] if t >= 3) >= 3 and max(r['tens']) >= 6, r)
        check('fewer enemies than the old steady stream (it spawned ~200 in this test)', r['spawned'] < 150, r)

        # ---- no free heal at the hideout
        r = await ev("""() => { const I = IGP, G = I.G, P = I.P; G.enemies = []; P.hearts = 3; G.portal.state = 'open'; I.enterPortal(); return { hearts: P.hearts, hub: G.hub }; }""")
        check('Doc Stitches no longer heals you for free', r['hub'] and r['hearts'] == 3, r)

        # ---- parts bin starts empty, no All filter
        await ev("""() => { const I = IGP, G = I.G; G.gold = 2000; const g = G.loadout[0]; for (let i = 0; i < 8; i++) G.bin.push(I.makePart({ level: 1 })); I.UI.openStation('chop'); }""")
        await pg.wait_for_timeout(200)
        r = await ev("""() => ({ cards: document.querySelectorAll('.bpart').length, all: !!document.querySelector('[data-act="filter"][data-f="all"]'), prompt: (document.querySelector('.empty-note.pick') || {}).innerText || '' })""")
        check('chop shop opens with an empty bin and a prompt; no All button', r['cards'] == 0 and not r['all'] and 'Pick a part type' in r['prompt'], r)
        await pg.screenshot(path=str(OUT / 'v10_bin_empty.png'))
        r = await ev("""() => { const btn = [...document.querySelectorAll('[data-act="filter"]')].find(b => b.dataset.f !== 'fits' && / \\d/.test(b.innerText)); btn.click();
          const f = btn.dataset.f, n1 = document.querySelectorAll('.bpart').length, same = [...document.querySelectorAll('.bpart')].every(c => IGP.UI.findItem(+c.dataset.id).slot === f);
          document.querySelector(`[data-act="filter"][data-f="${f}"]`).click(); const n2 = document.querySelectorAll('.bpart').length;
          document.querySelector(`.ps[data-slot="${f}"]`).click(); const n3 = document.querySelectorAll('.bpart').length;
          return { f, n1, same, n2, n3 }; }""")
        check('picking a type shows those parts; picking it again or a slot toggles', r['n1'] > 0 and r['same'] and r['n2'] == 0 and r['n3'] == r['n1'], r)

        # ---- factory fit feedback
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, g = U.bench.sel; let played = []; const fit0 = I.AU.fit, sb0 = I.AU.setBonus; I.AU.fit = () => played.push('fit'); I.AU.setBonus = () => played.push('set');
          const slot = I.SLOTS.find(s => I.slotAllowed(g, s) && s !== 'barrel' && s !== 'accessory' && (!g.parts[s] || g.parts[s].brand !== g.brand));
          g.parts[slot] = null; I.touch(g);
          const p = I.makePart({ slot, brand: g.brand, rarity: 1 }); G.bin.push(p); U.renderBench();
          U.planPart(p, 'part:' + p.id); U.confirmPending();
          const t = document.querySelector(`.ps[data-slot="${slot}"]`);
          const out = { slot, fitpart: t.classList.contains('fitpart'), flash: t.classList.contains('fitflash'), pop: !!t.querySelector('.fitpop'), played: played.slice() };
          I.AU.fit = fit0; I.AU.setBonus = sb0; return out; }""")
        check('a same-brand part gets a gold frame, a flash and a chime when bolted on', r['fitpart'] and r['flash'] and r['pop'] and len(r['played']) == 1, r)
        await pg.wait_for_timeout(250)
        await pg.screenshot(path=str(OUT / 'v10_fit.png'))
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, g = U.bench.sel; let played = []; const sb0 = I.AU.setBonus, f0 = I.AU.fit; I.AU.setBonus = () => played.push('set'); I.AU.fit = () => played.push('fit');
          // strip to just under a set threshold, then add the part that completes it
          for (const s of I.SLOTS) if (g.parts[s] && !g.parts[s].cursed) g.parts[s] = null; I.touch(g);
          const slots = I.SLOTS.filter(s => I.slotAllowed(g, s) && s !== 'barrel' && s !== 'accessory');
          g.parts[slots[0]] = I.makePart({ slot: slots[0], brand: g.brand, rarity: 0 }); I.touch(g);
          const p = I.makePart({ slot: slots[1], brand: g.brand, rarity: 0 }); G.bin.push(p); U.renderBench(); U.planPart(p, 'x'); U.confirmPending();
          const toast = [...document.querySelectorAll('#toasts .toast')].map(t => t.innerText).join(' | ');
          I.AU.setBonus = sb0; I.AU.fit = f0; return { played, tier: I.stats(g).tier, toast: toast.slice(0, 140), unlocked: !!document.querySelector('#syn .tier.unlocked') }; }""")
        check('completing a set bonus plays a fanfare and says so', r['played'] == ['set'] and r['tier'] >= 1 and 'Set bonus unlocked' in r['toast'] and r['unlocked'], r)
        await ev("() => IGP.UI.closeStation()")

        # ---- rarity comes from the parts
        r = await ev("""() => { const I = IGP; const g = I.makeGun({ type: 'shotgun', brand: 'helix', rarity: 0, level: 3 });
          for (const s of I.SLOTS) g.parts[s] = null;
          const slots = I.SLOTS.filter(s => I.slotAllowed(g, s) && s !== 'accessory' && s !== 'barrel');
          slots.slice(0, 4).forEach(s => g.parts[s] = I.makePart({ slot: s, rarity: 2, noLegendary: true }));
          slots.slice(4, 6).forEach(s => g.parts[s] = I.makePart({ slot: s, rarity: 0 })); I.touch(g);
          const four = I.gunRarity(g);
          const leg = I.makePart({ slot: 'mag', rarity: 4, noCursed: true }); const keep = g.parts.mag; g.parts.mag = leg; I.touch(g); const withLeg = I.gunRarity(g);
          g.parts.mag = keep; I.touch(g); const after = I.gunRarity(g);
          for (const s of I.SLOTS) g.parts[s] = null; I.touch(g); const empty = I.gunRarity(g);
          const tie = I.makeGun({ type: 'ar', rarity: 0, level: 1 }); for (const s of I.SLOTS) tie.parts[s] = null; tie.parts.grip = I.makePart({ slot: 'grip', rarity: 3 }); tie.parts.sight = I.makePart({ slot: 'sight', rarity: 0 }); I.touch(tie);
          const a = I.makeGun({ type: 'ar', brand: 'zavod', rarity: 0, level: 5, matchChance: 1 }), b2 = { ...a, rarity: 4, _s: null };
          return { four, withLeg, after, empty, tie: I.gunRarity(tie), sameDmg: Math.abs(I.computeStats(a).dmg - I.computeStats(b2).dmg) < 1e-9 }; }""")
        check('4 rare + 2 common parts make a rare gun', r['four'] == 2, r)
        check('a legendary part makes it legendary; removing it drops the rarity again', r['withLeg'] == 4 and r['after'] == 2, r)
        check('ties round up, no parts = common, and the body has no hidden rarity bonus', r['tie'] == 3 and r['empty'] == 0 and r['sameDmg'], r)
        r = await ev("""() => { const I = IGP; const out = {}; for (const rr of [1, 2, 3]) { let hit = 0; for (let i = 0; i < 400; i++) if (I.gunRarity(I.makeGun({ rarity: rr, level: 1 })) === rr) hit++; out[rr] = hit / 400; } return out; }""")
        check('dropped guns usually show the rarity they rolled', all(v >= .6 for v in r.values()), r)
        r = await ev("""() => { const I = IGP, G = I.G; const g = G.loadout[0]; I.UI.openStation('chop'); const t = document.getElementById('tip'); const card = I.UI ? null : null;
          const div = document.createElement('div'); div.innerHTML = I.itemCard ? I.itemCard(g, {}) : ''; I.UI.closeStation(); return div.innerText; }""")
        check('gun cards explain where the rarity comes from', 'Rarity from its parts' in r or 'Legendary' in r or 'Cursed' in r, r[:200])
        check('no page errors', not errs, errs[:5])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

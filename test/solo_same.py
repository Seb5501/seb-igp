"""Solo must play exactly as before: the same seeded run on two builds of the game must match number for number.
Usage: python3 test/solo_same.py [BASE_HTML] [NEW_HTML]
  defaults: BASE = the game at the merge-base with origin/main (before this branch's work), NEW = dist/index.html.
Both pages get the same seeded Math.random before the game loads, and a scripted player drives them frame by frame
(1/60 s; update, draw and HUD, like the real loop). Every 30 frames a digest is taken: positions, hearts, gold, gems,
kills, enemies (count, total health, positions), bullets, pickups, loot, ammo, the director, and how many random
numbers have been drawn. Any difference means solo play changed. Sound is off in both (its timing follows the real
audio clock and draws random numbers). --quick runs two shorter scenarios.
Scenarios: a god-mode tour (stage 1, the 3 newer missions, the boss, the Hideout with an upgrade, stage 2) and a
mortal run until death or 3 minutes, on two seeds."""
import asyncio, json, pathlib, subprocess, sys
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent

def base_html():
    mb = subprocess.run(['git', '-C', str(ROOT), 'merge-base', 'HEAD', 'origin/main'], capture_output=True, text=True).stdout.strip()
    html = subprocess.run(['git', '-C', str(ROOT), 'show', f'{mb}:public/igp/index.html'], capture_output=True, text=True).stdout
    p = pathlib.Path('/tmp/igp_base.html'); p.write_text(html); return p, mb[:7]

SEED = """(() => { let s = %d >>> 0; window.__rn = 0;
  Math.random = () => { window.__rn++; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  window.requestAnimationFrame = () => 0; })();"""

DRIVER = r"""
window.__f = 0;
window.__dig = () => { const I = IGP, G = I.G, P = I.P, r = v => Math.round(v * 1000) / 1000;
  let eh = 0, ex = 0; for (const e of G.enemies) { eh += (e.hp || 0) + (e.shield || 0); ex += e.x * 1.3 + e.y; }
  return [window.__f, G.state, G.stage, r(G.stageTime), r(P.x), r(P.y), P.hearts, P.armor, r(G.gold), G.gems, G.kills, G.enemies.length, r(eh), r(ex),
    G.bullets.length, G.ebullets.length, G.pickups.length, G.loot.length, JSON.stringify(G.ammo), G.loadout.map(g => g ? g.ammo : -1).join(','),
    r(G.credits || 0), G.pace && G.pace.phase, G.stash.length, G.bin.length, G.cur, (G.missions || []).map(m => m.type + ':' + m.state).join(','), window.__rn].join('|'); };
window.__bot = (opts) => { const I = IGP, G = I.G, P = I.P, inp = I.input, f = window.__f;
  const ph = Math.floor(f / 120) % 6, K = [['KeyD'], ['KeyS'], ['KeyA', 'KeyW'], ['KeyW'], ['KeyD', 'KeyS'], []][ph];
  inp.keys = {}; for (const k of K) inp.keys[k] = true;
  if (f % 180 === 0) inp.keys.Space = true;
  let best = null, bd = 1e12;
  for (const e of G.enemies) if (!e.dead && !e.dummy) { const d = (e.x - P.x) ** 2 + (e.y - P.y) ** 2; if (d < bd) { bd = d; best = e; } }
  const tx = best ? best.x : P.x + 100, ty = best ? best.y : P.y + 30, Z = I.ZOOM();
  inp.mx = innerWidth / 2 + (tx - G.cam.x) * Z; inp.my = innerHeight / 2 + (ty - G.cam.y) * Z;
  inp.down = !!best && bd < 620 * 620 && !opts.noFire; inp.rdown = ph === 3;
  if (f % 240 === 120 && !opts.noE) I.interactDown();
  if (f % 240 === 125 && !opts.noE) I.interactUp();
  if (f % 600 === 300 && G.loadout[1]) I.switchGun(G.cur ? 0 : 1);
};
window.__run = (n, opts = {}) => { const I = IGP, out = [];
  for (let i = 0; i < n; i++) {
    if (I.G.state === 'gameover' || I.G.state === 'victory') break;
    if (I.G.state === 'play') window.__bot(opts);
    I.update(1 / 60); I.draw(); I.UI.hud(); I.vaultPanelFrame();
    window.__f++; if (window.__f % 30 === 0) out.push(window.__dig());
  }
  return out; };
"""

async def scenario(b, html, seed, kind):
    pg = await b.new_page(viewport={'width': 1440, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script(SEED % seed)
    await pg.goto('file://' + str(html)); await pg.wait_for_timeout(300)
    await pg.evaluate(DRIVER)
    await pg.evaluate("() => { IGP.AU.on = false; }") # sound timing follows the real audio clock (and draws random numbers), so it's off
    await pg.click('#btnStart'); await pg.wait_for_timeout(100)
    await pg.click(f'#starterRow [data-i="{seed % 3}"] .card'); await pg.wait_for_timeout(100)
    ev = pg.evaluate
    out = [await ev("() => window.__dig()")]
    if kind == 'tour':
        await ev("() => { IGP.G.god = true; }")
        out += await ev("() => window.__run(5400)")
        await ev("() => IGP.devMissions()")
        out += await ev("() => window.__run(2400)")
        await ev("() => { if (IGP.G.vaultUI) IGP.vaultCloseUI(); IGP.G.portal.found = true; IGP.summonBoss(); }")
        out += await ev("() => window.__run(240)")
        await ev("() => { const B = IGP.G.boss; if (B) { B.hp = Math.min(B.hp, 40); B.shield = 0; } }")
        out += await ev("() => window.__run(1200)")
        await ev("() => { if (IGP.G.state === 'play' && IGP.G.portal.state === 'open') IGP.enterPortal(); }")
        out += await ev("() => window.__run(600, { noE: true, noFire: true })")
        await ev("() => { const G = IGP.G; G.gems = (G.gems || 0) + 9; const g = G.loadout[0]; IGP.buyUpgrade('brand', g.brand); IGP.buyUpgrade('type', g.type); }")
        out += await ev("() => window.__run(300, { noE: true })")
        await ev("() => { if (IGP.G.hub) IGP.leaveHub(); }")
        out += await ev("() => window.__run(3600)")
    else:
        out += await ev("() => window.__run(10800)")
    out.append(await ev("() => window.__dig()"))
    await pg.close()
    return out, errs

async def main():
    quick = '--quick' in sys.argv
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) >= 2: base, new, label = pathlib.Path(args[0]), pathlib.Path(args[1]), 'given'
    else:
        base, label = base_html(); new = ROOT / 'dist' / 'index.html'
    print(f'base: {base} ({label})  new: {new}')
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for seed, kind in ([(11, 'tour'), (31, 'mortal')] if quick else [(11, 'tour'), (12, 'mortal'), (29, 'tour'), (31, 'mortal')]):
            A, ea = await scenario(b, base, seed, kind)
            B, eb = await scenario(b, new, seed, kind)
            diff = next((i for i in range(max(len(A), len(B))) if i >= len(A) or i >= len(B) or A[i] != B[i]), None)
            ok = diff is None and not eb
            print(('PASS ' if ok else 'FAIL ') + f'seed {seed} {kind}: {len(A)} digests, last: {A[-1][:120]}')
            if not ok:
                fails.append(f'{seed} {kind}')
                if diff is not None:
                    print('  first difference at digest', diff)
                    print('  base:', A[diff] if diff < len(A) else '(none)')
                    print('  new: ', B[diff] if diff < len(B) else '(none)')
                if eb: print('  new page errors:', eb[:3])
            if ea: print('  base page errors:', ea[:3])
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())

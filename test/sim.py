import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')

SIM = r"""
(opts) => {
  const I = IGP, G = I.G;
  const out = [];
  function bot() {
    const P = I.P, inp = I.input;
    let best = null, bd = 1e9;
    for (const e of G.enemies) { const d = (e.x-P.x)**2 + (e.y-P.y)**2; if (d < bd) { bd = d; best = e; } }
    if (!best) { inp.down = false; inp.keys = {}; return; }
    const sx = innerWidth/2, sy = innerHeight/2, dx = best.x-P.x, dy = best.y-P.y, d = Math.sqrt(bd);
    inp.mx = sx + dx * I.ZOOM(); inp.my = sy + dy * I.ZOOM(); inp.down = true; inp.clicked = (G.time*10|0)%2==0;
    inp.rdown = opts.focus || false;
    const a = Math.atan2(dy, dx) + (d < 200 ? Math.PI*0.8 : Math.PI/2);
    inp.keys = { KeyD: Math.cos(a) > .3, KeyA: Math.cos(a) < -.3, KeyS: Math.sin(a) > .3, KeyW: Math.sin(a) < -.3, Space: d < 50, KeyR: false };
    // steer back toward the middle when near the walls
    if (P.x < 300) inp.keys.KeyD = true, inp.keys.KeyA = false; if (P.x > 2900) inp.keys.KeyA = true, inp.keys.KeyD = false;
    if (P.y < 300) inp.keys.KeyS = true, inp.keys.KeyW = false; if (P.y > 2900) inp.keys.KeyW = true, inp.keys.KeyS = false;
  }
  return { bot };
}
"""

async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'ERR_TUNNEL' not in m.text and 'Failed to load resource' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(500)
        # ---------- coverage: every brand x type, every legendary ----------
        res = await pg.evaluate("""() => {
          const I = IGP, G = I.G, errs = [];
          const BR = Object.keys(I.BRANDS);
          const runGun = (g, secs, focus) => {
            I.newRun(g); G.god = true; G.state = 'play';
            for (let i = 0; i < 40; i++) { const a = i/40*6.28; const e = IGP.spawnEnemy(['scav','gunner','bruiser','shieldbot','boomer','rat'][i%6], I.P.x + Math.cos(a)*260, I.P.y + Math.sin(a)*260, i%7==0); }
            for (let f = 0; f < secs*60; f++) {
              const P = I.P; const e = G.enemies[0];
              if (e) { I.input.mx = innerWidth/2 + (e.x-P.x); I.input.my = innerHeight/2 + (e.y-P.y); }
              I.input.down = true; I.input.rdown = focus; I.input.clicked = f % 6 == 0;
              I.input.keys = { KeyR: f % 400 == 399, Space: f % 90 == 0, KeyD: f % 120 < 60 };
              I.update(1/60); if (f % 10 == 0) I.draw();
              if (f % 50 == 0) { for (let k = 0; k < 4; k++) IGP.spawnEnemy('scav', P.x + 250, P.y + (k-2)*30); }
            }
            return { kills: G.kills, dmg: Math.round(G.stats.dmg) };
          };
          const rows = [];
          for (const br of BR) for (const t of I.BRANDS[br].types) {
            for (let tier of [0, 3]) {
              try {
                const g = I.makeGun({ brand: br, type: t, rarity: 3, level: 3, matchChance: tier ? 1 : 0 });
                const r = runGun(g, 6, tier == 3);
                rows.push([br, t, tier, I.stats(g).tier, r.kills, r.dmg, Math.round(I.stats(g).dps)]);
              } catch (e) { errs.push(br + ' ' + t + ': ' + e.stack); }
            }
          }
          const legs = [];
          for (const L of Object.keys(I.LEG)) {
            try {
              let g; for (let tries = 0; tries < 200; tries++) { g = I.makeGun({ rarity: 2, level: 3 }); if (I.slotAllowed(g, I.LEG[L].slot)) break; }
              const p = I.makePart({ slot: I.LEG[L].slot, rarity: 4, noCursed: true }); p.leg = L; p.name = I.LEG[L].name; p.mods = { ...I.LEG[L].mods }; if (L === 'prism') p.elem = 'prism';
              g.parts[p.slot] = p; I.touch(g);
              const r = runGun(g, 5, false); legs.push([L, g.brand, g.type, r.kills, r.dmg]);
            } catch (e) { errs.push('leg ' + L + ': ' + e.stack); }
          }
          return { rows, legs, errs, igpErr: window.__igpErr ? String(window.__igpErr.stack) : null };
        }""")
        for r in res['rows']: print('gun', r)
        for r in res['legs']: print('leg', r)
        print('coverage errors:', res['errs'][:5], res['igpErr'])
        await b.close()
    print('page errors:', errs[:10])

asyncio.run(main())

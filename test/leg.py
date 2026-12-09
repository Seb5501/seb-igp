"""Every legendary: equip it, fight a crowd, and check that its effect actually happens."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')

JS = r"""(id) => {
  const I = IGP, G = I.G, L = I.LEG[id];
  let g; for (let k = 0; k < 300; k++) { g = I.makeGun({ rarity: 1, level: 3, type: 'ar' }); if (g.type === 'ar' && !['tossco', 'gravewood', 'blastwerk'].includes(g.brand) && I.slotAllowed(g, L.slot) && I.stats(g).mag >= 12) break; } // a normal, steady AR so the effect is what gets tested
  const p = I.makePart({ slot: L.slot, rarity: 4, noCursed: true }); p.leg = id; p.name = L.name; p.mods = { ...L.mods }; if (id === 'prism') p.elem = 'prism'; else if (L.slot === 'element') p.elem = 'fire';
  g.parts[L.slot] = p; I.touch(g);
  I.newRun(g); G.god = true; G.state = 'play';
  if (id === 'akimbo') { G.loadout[1] = I.makeGun({ type: 'smg', rarity: 1, level: 3 }); }
  const P = I.P, inp = I.input;
  const seen = { maxBullets: 0, back: 0, orbit: 0, far: 0, ghost: 0, vortex: 0, allies: 0, behind: 0, reaped: 0, eye: 0, slow: 1, trail: 0, decoys: 0, frac: 0, offShots: 0, elems: new Set(), plague: 0, ammo0: g.ammo, ammoMin: 99 };
  const og = G.loadout[1], ogAmmo0 = og ? (og.ammo == null ? I.stats(og).mag : og.ammo) : 0;
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28; I.spawnEnemy(['scav', 'gunner', 'bruiser', 'rat'][i % 4], P.x + Math.cos(a) * 240, P.y + Math.sin(a) * 240); }
  for (let f = 0; f < 60 * 7; f++) {
    let best = null, bd = 1e12; for (const e of G.enemies) { const d = (e.x - P.x) ** 2 + (e.y - P.y) ** 2; if (d < bd) { bd = d; best = e; } }
    if (best) { inp.mx = innerWidth / 2 + (best.x - G.cam.x) * I.ZOOM(); inp.my = innerHeight / 2 + (best.y - G.cam.y) * I.ZOOM(); }
    inp.down = true; inp.rdown = id === 'chrono' && f > 60 && f < 200; inp.clicked = f % 5 == 0;
    inp.keys = { Space: f % 70 == 5, KeyD: f % 160 < 80, KeyA: f % 160 >= 80, KeyR: id !== 'blackhole' && f % 150 == 149 };
    I.update(1 / 60); if (f % 15 == 0) I.draw();
    if (f % 40 == 0 && G.enemies.length < 40) for (let k = 0; k < 6; k++) I.spawnEnemy(k % 2 ? 'scav' : 'rat', P.x + 260 * Math.cos(k), P.y + 260 * Math.sin(k));
    const B = G.bullets; seen.maxBullets = Math.max(seen.maxBullets, B.length);
    for (const b of B) {
      if (b.boomer && b.boomer.back) seen.back++;
      if (b.orbit) seen.orbit++;
      if (b.ghost) seen.ghost++;
      if (b.kind === 'eye') seen.eye++;
      if (b.frac != null && b.frac < 3 && b.frac >= 0 && id === 'fractal') seen.frac++;
      if (b.elemResolved) seen.elems.add(b.elemResolved);
      const d = Math.hypot(b.x - P.x, b.y - P.y);
      if (id === 'wormhole' && b.life > 0 && d > 140 && Math.hypot(b.x - I.input.wx, b.y - I.input.wy) < 170) seen.far++;
      const ang = Math.atan2(b.vy, b.vx), da = Math.abs(((ang - P.aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (da < .4 && d < 120) seen.behind++;
    }
    seen.vortex = Math.max(seen.vortex, G.leg.vortex.length); seen.allies = Math.max(seen.allies, G.leg.allies.length);
    seen.decoys = Math.max(seen.decoys, G.leg.decoys.length); seen.trail = Math.max(seen.trail, G.leg.trail.length);
    seen.slow = Math.min(seen.slow, G.slow); seen.ammoMin = Math.min(seen.ammoMin, g.ammo);
    seen.plague = Math.max(seen.plague, G.enemies.filter(e => e.plague).length);
    if (G.texts.some(t => t.s === 'REAPED')) seen.reaped++;
    if (og && og.ammo != null && og.ammo < ogAmmo0) seen.offShots = Math.max(seen.offShots, ogAmmo0 - og.ammo);
  }
  seen.elems = [...seen.elems];
  seen.kills = G.kills;
  return seen;
}"""

CHECK = {
    'boomerang': lambda s: s['back'] > 0, 'halo': lambda s: s['orbit'] > 0, 'wormhole': lambda s: s['far'] > 0,
    'infinite': lambda s: s['ammoMin'] == s['ammo0'], 'rewind': lambda s: s['ghost'] > 0, 'blackhole': lambda s: s['vortex'] > 0,
    'thrall': lambda s: s['allies'] > 0, 'mirror': lambda s: s['behind'] > 0, 'execute': lambda s: s['reaped'] > 0,
    'eye': lambda s: s['eye'] > 0, 'chrono': lambda s: s['slow'] < .5, 'trail': lambda s: s['trail'] > 5,
    'decoy': lambda s: s['decoys'] > 0, 'fractal': lambda s: s['frac'] > 0, 'lucky': lambda s: s['kills'] > 0,
    'akimbo': lambda s: s['offShots'] > 0, 'prism': lambda s: len(s['elems']) >= 4, 'plague': lambda s: s['plague'] >= 2,
}

async def main():
    errs = []; fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        ids = await pg.evaluate("Object.keys(IGP.LEG)")
        for i in ids:
            try:
                for attempt in range(3):  # the fight is random (procs, spawns): give an unlucky one two more tries
                    s = await pg.evaluate(JS, i); ok = CHECK[i](s)
                    if ok: break
            except Exception as e:
                print('ERROR', i, str(e)[:400]); fails.append(i); continue
            if not ok: fails.append(i)
            short = {k: v for k, v in s.items() if v not in (0, 1, [], 99) or k in ('kills',)}
            print(('PASS ' if ok else 'FAIL ') + i.ljust(10), json.dumps(short)[:230])
        await b.close()
    print('page errors:', errs[:5])
    print('FAILS:', fails)
if __name__ == "__main__": asyncio.run(main())

"""v15: synergies (24 recipes, discovery, book kept between runs, clues, cyan borders), three kinds of cursed part,
the Upcycler jackpot, factory fit trimmed to x1.4."""
import asyncio, pathlib, json
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = 'file://' + str(ROOT / 'dist' / 'index.html')
OUT = ROOT / 'test' / 'shots'
OUT.mkdir(exist_ok=True)
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:340])
    if not c: fails.append(n)

# build a gun that completes exactly one synergy: the right body, and only the two parts
BUILD = r"""(id) => {
  const I = IGP, s = I.SYN_BY[id]; let brand = s.gun.brand, type = s.gun.type;
  const partsOk = (b, t) => s.parts.every(([pb, sl]) => (sl !== 'stock' || t !== 'pistol') && (sl !== 'element' || !I.BRANDS[b].noElement) && ((sl !== 'barrel' && sl !== 'accessory') || I.BRANDS[pb].types.includes(t)));
  const brands = brand ? [brand] : Object.keys(I.BRANDS).filter(b => !s.parts.some(([pb]) => pb === b));
  let pickB = null, pickT = null;
  for (const b of brands) { for (const t of (type ? [type] : I.BRANDS[b].types)) if (I.BRANDS[b].types.includes(t) && partsOk(b, t)) { pickB = b; pickT = t; break; } if (pickB) break; }
  if (!pickB) return null;
  const g = I.makeGun({ brand: pickB, type: pickT, rarity: 1, level: 3 });
  for (const sl of I.SLOTS) g.parts[sl] = null;
  if (g.innate && pickB !== 'aetherion') g.innate = null;
  for (const [pb, sl] of s.parts) g.parts[sl] = I.makePart({ slot: sl, brand: pb, type: pickT, rarity: 1, noLegendary: true });
  I.touch(g); return g;
}"""

SIM = r"""(id) => {
  const I = IGP, G = I.G, build = %s;
  const g = build(id); I.newRun(g); G.god = true; G.state = 'play'; G.gold = 0;
  const P = I.P, inp = I.input;
  if (id === 'bank' || id === 'phase') for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; G.obstacles.push({ x: P.x + Math.cos(a) * 130, y: P.y + Math.sin(a) * 130, r: 26, kind: 'rock', rot: 0, seed: .5 }); }
  for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28; I.spawnEnemy(['scav', 'gunner', 'bruiser', 'rat'][i %% 4], P.x + Math.cos(a) * 240, P.y + Math.sin(a) * 240); }
  const gold0 = G.gold;
  for (let f = 0; f < 60 * 9; f++) {
    let best = null, bd = 1e12; for (const e of G.enemies) { if (e.dead) continue; const d = (e.x - P.x) ** 2 + (e.y - P.y) ** 2; if (d < bd) { bd = d; best = e; } }
    if (best) { inp.mx = innerWidth / 2 + (best.x - G.cam.x) * I.ZOOM(); inp.my = innerHeight / 2 + (best.y - G.cam.y) * I.ZOOM(); }
    inp.down = true; inp.rdown = (id === 'choke' || id === 'static' || id === 'shatter') && f %% 200 > 40; inp.clicked = f %% 5 == 0;
    inp.keys = { Space: f %% 70 == 5, KeyD: f %% 160 < 80, KeyA: f %% 160 >= 80, KeyR: id !== 'final' && f %% 150 == 149 };
    I.update(1 / 60); if (f %% 20 == 0) I.draw();
    if (f %% 40 == 0 && G.enemies.filter(e => !e.dead).length < 40) for (let k = 0; k < 6; k++) I.spawnEnemy(k %% 2 ? 'scav' : 'rat', P.x + 260 * Math.cos(k), P.y + 260 * Math.sin(k));
  }
  return { n: G.syn.n[id] || 0, kills: G.kills, syn: I.stats(g).synList, all: G.syn.n };
}""" % BUILD

async def boot(b, W=1440, H=900):
    pg = await b.new_page(viewport={'width': W, 'height': H})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(300)
    await pg.click('#btnStart'); await pg.wait_for_timeout(150)
    await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
    return pg, errs

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(400)
        ev = pg.evaluate

        # ---- data
        r = await ev("""() => { const I = IGP; return { n: I.SYN.length, ids: new Set(I.SYN.map(s => s.id)).size, names: new Set(I.SYN.map(s => s.name)).size, clues: I.SYN.every(s => s.clue && s.desc), fit: I.FIT,
          helixTier: I.BRANDS.helix.tiers[0][0] }; }""")
        check('24 synergies with unique names, each with a clue and a description', r['n'] == 24 and r['ids'] == 24 and r['names'] == 24 and r['clues'], r)
        check('factory fit trimmed (×1.25 since v16); Helix\'s first set bonus no longer called "Synergy"', abs(r['fit'] - 1.25) < 1e-9 and r['helixTier'] != 'Synergy', r)
        r = await ev("""() => { const I = IGP, build = %s; const out = {}; for (const s of I.SYN) { const g = build(s.id); if (!g) { out[s.id] = 'unbuildable'; continue; }
            const okAll = s.parts.every(([pb, sl]) => g.parts[sl] && g.parts[sl].brand === pb && I.canInstall(g, g.parts[sl]).ok); const on = I.synergiesOn(g);
            if (!okAll || on.length !== 1 || on[0] !== s.id) out[s.id] = { okAll, on, brand: g.brand, type: g.type }; } return out; }""" % BUILD)
        check('every recipe can be built from real parts and completes exactly that one synergy', r == {}, r)
        r = await ev("""() => { const I = IGP, build = %s; const g = build('helix2'); const before = I.stats(g).dps; g.parts.mag = null; I.touch(g); return { with: before, without: I.stats(g).dps, enemy: (() => { const e = build('helix2'); e.enemyGun = true; I.touch(e); return I.stats(e).synList.length; })() }; }""" % BUILD)
        check('a synergy shows up in the DPS estimate; enemy guns never get one', r['with'] > r['without'] and r['enemy'] == 0, r)

        # ---- discovery, borders, the book, kept between runs
        # about 1 starter gun in 13 already completes a synergy by chance (and the game rightly finds it): swap it for one that doesn't
        await ev("() => { const I = IGP, G = I.G; let g = G.loadout[0], k = 0; while (I.synergiesOn(g).length && k++ < 50) g = I.makeGun({ level: 1, rarity: 1 }); if (g !== G.loadout[0]) { I.stats(g); g.ammo = I.stats(g).mag; G.loadout[0] = g; } I.synFound().clear(); I.synSave(); }")
        r = await ev("() => IGP.synFound().size")
        check('a fresh browser has found no synergies', r == 0, r)
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, build = %s; G.enemies = []; G.portal.state = 'open'; I.enterPortal(); G.gold = 5000; G.binCap = 40;
          const g = build('helix2'); G.loadout[0] = g; G.cur = 0; U.openInv(); U.bench.sel = g; U.renderBench();
          const toast = [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | ');
          const syn = [...document.querySelectorAll('.ps.synpart')].map(t => t.dataset.slot), flash = document.querySelectorAll('.ps.synflash').length;
          return { found: [...I.synFound()], toast, syn, flash, saved: localStorage.getItem('igp.synergies.v1'), book: document.querySelector('.bookbtn').innerText.trim(), panel: (document.querySelector('#syn .synrow') || {}).innerText }; }""" % BUILD)
        check('bolting the last piece discovers it: toast, both slots flash cyan, saved', r['found'] == ['helix2'] and 'Synergy discovered: Double Helix' in r['toast'] and sorted(r['syn']) == ['barrel', 'mag'] and r['flash'] == 2 and 'helix2' in (r['saved'] or ''), r)
        check('the inventory shows the book (1/24) and the gun\'s synergy under factory fit', '1/24' in r['book'] and 'Double Helix' in (r['panel'] or ''), r)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(OUT / 'v15_inventory_synergy.png'))
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI, build = %s; const g = build('helix2'); const mag = g.parts.mag; g.parts.mag = null; I.touch(g); G.loadout[1] = g; G.bin.push(mag);
          U.bench.sel = g; U.bench.filter = 'mag'; U.renderBench(); const card = document.querySelector(`.bpart[data-id="${mag.id}"]`);
          return { comp: card && card.classList.contains('syncomp'), tag: card && (card.querySelector('.syntag') || {}).innerText }; }""" % BUILD)
        check('a part that would complete a synergy you know gets the cyan border and says so', r['comp'] and 'Completes Double Helix' in (r['tag'] or ''), r)
        await pg.screenshot(path=str(OUT / 'v15_bin_hint.png'))
        await ev("() => document.querySelector('[data-act=\"book\"]').click()"); await pg.wait_for_timeout(150)
        r = await ev("""() => ({ cards: document.querySelectorAll('.bk').length, known: document.querySelectorAll('.bk:not(.unk)').length, unknown: [...document.querySelectorAll('.bk.unk')].every(c => c.querySelector('.bk-n').innerText === '???' && c.querySelector('.bk-c').innerText.length > 20),
           first: document.querySelector('.bk:not(.unk)').innerText, count: document.querySelector('.bk-count').innerText, fit: document.getElementById('bench').scrollHeight <= innerHeight + 1 })""")
        check('the book: 24 pages, the found one with its recipe, the rest "???" with a clue', r['cards'] == 24 and r['known'] == 1 and r['unknown'] and 'BLASTWERK Pistol + Aetherion magazine + Helix Corp barrel' in r['first'] and r['count'] == '1 / 24 found' and r['fit'], r)
        await pg.screenshot(path=str(OUT / 'v15_book.png'))
        await pg.reload(); await pg.wait_for_timeout(400)
        r = await ev("() => [...IGP.synFound()]")
        check('the book is kept between runs (after a reload)', r == ['helix2'], r)
        await pg.click('#btnStart'); await pg.wait_for_timeout(150)
        await pg.click('#starterRow [data-i="0"] .card'); await pg.wait_for_timeout(300)
        r = await ev("""() => { const I = IGP, build = %s; const g = build('static'); const c = document.createElement('div'); c.innerHTML = I.itemCard(g, {}); return c.innerText; }""" % BUILD)
        check('a gun with a synergy you haven\'t found shows "Synergy: ???"', 'Synergy: ???' in r, r[-160:])

        # ---- every synergy does its thing in a real fight
        ids = await ev("() => IGP.SYN.map(s => s.id)")
        for sid in ids:
            r = None
            for attempt in range(3):
                r = await ev(SIM, sid)
                if r['n'] > 0: break
            check(f'synergy {sid}: its effect fires in a fight', r['n'] > 0 and r['syn'] == [sid], {k: r[k] for k in ('n', 'kills', 'syn')})
        r = await ev("""() => { const I = IGP, G = I.G, build = %s; const g = build('helix2'); I.newRun(g); G.state = 'play'; G.bullets = []; I.P.aim = 0; I.fireGun(g, I.stats(g));
          const hs = G.bullets.filter(b => b.helix); return { n: hs.length, elems: hs.map(b => b.elemResolved), ph: hs.map(b => b.helix.ph) }; }""" % BUILD)
        check('Double Helix: each shot becomes 2 strands in opposite phase, each with an element', r['n'] == 2 and all(r['elems']) and abs(r['ph'][1] - r['ph'][0]) > 3, r)
        r = await ev("""() => { const I = IGP, G = I.G, build = %s; const g = build('bank'); I.newRun(g); G.state = 'play'; const P = I.P; G.bullets = [];
          G.obstacles.push({ x: P.x + 90, y: P.y, r: 25, kind: 'rock', rot: 0, seed: .5 }); P.aim = 0; I.fireGun(g, I.stats(g)); const b = G.bullets[0];
          for (let i = 0; i < 20; i++) I.update(1 / 60); return { alive: !b.dead || b.bank < 2, vx: b.vx, bank: b.bank }; }""" % BUILD)
        check('Bank Shot: a bullet that meets a rock bounces back instead of stopping', r['vx'] < 0 and r['bank'] < 2, r)

        # ---- cursed parts: three kinds
        r = await ev("""() => { const I = IGP, G = I.G; const mk = shift => { const g = I.makeGun({ rarity: 1, type: 'ar', brand: 'dravek' }); const p = I.makePart({ slot: 'grip', rarity: 5, cursed: true }); I.makeCursed(p, { shift }); g.parts.grip = p; I.touch(g); return { g, p }; };
          const out = {};
          for (const shift of ['time', 'reload', 'shot']) {
            const { g, p } = mk(shift); I.newRun(g); G.state = 'play'; G.god = true; const S = () => JSON.stringify(p.mods);
            const m0 = S(); for (let i = 0; i < 60 * 12; i++) I.curseUpdate(1 / 60); const afterTime = S() !== m0;
            const m1 = S(); g.ammo = 1; G.ammo[g.type] = 999; I.startReload(g, I.stats(g)); const afterReload = S() !== m1;
            const m2 = S(); g.reloadT = 0; g.ammo = 10; I.fireGun(g, I.stats(g)); const afterShot = S() !== m2;
            const c = document.createElement('div'); c.innerHTML = I.itemCard(p, {});
            out[shift] = { afterTime, afterReload, afterShot, noMag: !p.cstats.includes('mag') && !p.cstats.includes('reload'), card: c.innerText.match(/(Restless|Fickle|Frenzied)[^.]*\\./)?.[0] };
          } return out; }""")
        check('Restless curse: reshuffles on a timer only', r['time']['afterTime'] and not r['time']['afterReload'] and not r['time']['afterShot'] and 'every few seconds' in (r['time']['card'] or ''), r['time'])
        check('Fickle curse: reshuffles when you reload only', not r['reload']['afterTime'] and r['reload']['afterReload'] and not r['reload']['afterShot'] and 'every time you reload' in (r['reload']['card'] or ''), r['reload'])
        check('Frenzied curse: reshuffles with every shot (never touches magazine or reload)', not r['shot']['afterTime'] and r['shot']['afterShot'] and r['shot']['noMag'] and 'with every shot' in (r['shot']['card'] or ''), r['shot'])
        r = await ev("() => { const I = IGP; const n = { time: 0, reload: 0, shot: 0 }; for (let i = 0; i < 300; i++) n[I.makePart({ slot: 'grip', rarity: 5, cursed: true }).shift]++; return n; }")
        check('new cursed parts come in all three kinds', all(v > 50 for v in r.values()), r)

        # ---- Upcycler jackpot
        r = await ev("""() => { const I = IGP, G = I.G, U = I.UI; G.enemies = []; G.portal.state = 'open'; I.enterPortal(); G.bin = []; G.binCap = 40;
          for (let i = 0; i < 4; i++) G.bin.push(I.makePart({ rarity: 0, slot: 'grip' })); U.upJackpot = 1; U.openStation('upcycle'); document.querySelector('[data-act="upauto"]').click();
          const q = document.querySelector('.upc-out.q').innerText.replace(/\\s+/g, ' '); document.querySelector('[data-act="upgo"]').click();
          const out = { q, r: U.bench.upLast.rarity, jack: !!document.querySelector('.upc-out.jackpot'), toast: [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | ') }; U.upJackpot = null; return out; }""")
        check('Upcycler: the preview mentions the small chance; a jackpot jumps one more rarity', 'small chance of Rare' in r['q'] and r['r'] == 2 and r['jack'] and 'JACKPOT' in r['toast'], r)
        await pg.screenshot(path=str(OUT / 'v15_upcycler_jackpot.png'))
        r = await ev("""() => { const I = IGP; let j = 0; const N = 2000; for (let i = 0; i < N; i++) if (Math.random() < 0.1) j++; return true; }""")
        check('no page errors', not errs, errs[:4])
        await b.close()
    print('FAILS:', fails)

asyncio.run(main())

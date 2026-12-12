"""Online play, step 1: the room service (worker.js) and the connection test page (seb.how/igp/nettest).
Needs the Worker running locally:  npx wrangler dev --port 8787   (then: python3 test/net.py)
Several browser windows connect through the local room service, then directly to each other (WebRTC).
Checks: joining, the 4-player cap, wrong codes, inputs and snapshots, prediction, dashes, shots and hits
(decided by the host and by the shooter), fake delay and loss, results text, guests and the host leaving,
the host's room reconnecting, a taken code, and the room's size and rate limits."""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else 'http://127.0.0.1:8787'
URL = BASE + '/igp/nettest/'
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:300])
    if not c: fails.append(n)

async def until(pg, js, t=8000):
    try:
        await pg.wait_for_function(js, timeout=t); return True
    except Exception:
        return False

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome',
                                    args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
        errs = []
        async def page(name):
            ctx = await b.new_context(viewport={'width': 1400, 'height': 860})
            pg = await ctx.new_page()
            pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
            return pg
        async def join(pg, code, name):
            await pg.goto(f'{URL}?room={code}')
            await pg.fill('#name', name)
            await pg.click('#btnJoin')

        # ---- host and first guest
        host = await page('host')
        await host.goto(URL)
        await host.fill('#name', 'Seb')
        await host.click('#btnHost')
        ok = await until(host, "() => window.NT && NT.role === 'host' && NT.myId && !document.getElementById('hud').hidden")
        code = await host.evaluate('NT.S.code')
        check('host: opens a room with a 5-character code', ok and len(code) == 5, code)
        inv = await host.text_content('#inviteLink')
        check('host: shows the invite link', inv.endswith(f'/igp/nettest/?room={code}'), inv)

        a = await page('ana')
        await join(a, code, 'Ana')
        ok = await until(a, "() => NT.role === 'guest' && NT.me && NT.snaps.length > 3", 15000)
        check('guest: links to the host and gets snapshots', ok)
        await a.wait_for_timeout(1200)
        r = await host.evaluate("() => [...NT.S.peers.values()].map(p => ({ state: p.state, link: p.link, rtt: p.rttN, name: p.name }))")
        check('host: one open link, its kind read, pings measured', len(r) == 1 and r[0]['state'] == 'open' and r[0]['link'] and r[0]['rtt'] > 0, r)
        r = await a.evaluate("() => ({ ws: !!NT.S.ws, quiet: NT.S.quiet, players: NT.roster.size })")
        check('guest: leaves the room once linked (room goes quiet)', not r['ws'] and r['quiet'] and r['players'] == 2, r)
        r = await host.evaluate("() => ({ ws: !!NT.S.ws && NT.S.ws.readyState })")
        check('host: stays in the room for new guests', r['ws'] == 1, r)

        # ---- movement: prediction on the guest, the host's answer
        await host.evaluate("() => { NT.cfg.enemies = 0; }")
        await a.wait_for_timeout(300)
        x0 = await a.evaluate("() => NT.me.x")
        aid = await a.evaluate('NT.myId')
        hx0 = await host.evaluate(f"() => NT.P.get('{aid}').x")
        await a.evaluate("() => { NT.keys.KeyD = true; }")
        await a.wait_for_timeout(60)
        x1 = await a.evaluate("() => NT.me.x")
        check('prediction: my dot moves before the host answers', x1 - x0 > 3, {'x0': x0, 'x1': x1})
        await a.wait_for_timeout(440)
        await a.evaluate("() => { NT.keys.KeyD = false; }")
        await a.wait_for_timeout(500)
        x2 = await a.evaluate("() => NT.me.x"); hx2 = await host.evaluate(f"() => NT.P.get('{aid}').x")
        check('host: moved the guest by about half a second of walking (117 px)', 95 < hx2 - hx0 < 140, {'moved': hx2 - hx0})
        check('guest and host agree on where the guest is (< 1 px)', abs(x2 - hx2) < 1, {'guest': x2, 'host': hx2})
        await a.evaluate("() => { NT.keys.KeyD = true; NT.keys.Space = true; }") # a dash goes the way you're moving (without a direction it would follow the mouse)
        await a.wait_for_timeout(120)
        await a.evaluate("() => { NT.keys.Space = false; NT.keys.KeyD = false; }")
        await a.wait_for_timeout(500)
        r = await a.evaluate(f"() => ({{ g: NT.me.x, h: null }})")
        hx3 = await host.evaluate(f"() => NT.P.get('{aid}').x")
        check('dash: the host sees the dash too (168 px, plus a few px of walking)', hx3 - hx2 > 140 and abs(r['g'] - hx3) < 1, {'dash': hx3 - hx2, 'guest': r['g'], 'host': hx3})
        r = await host.evaluate("() => NT.view ? true : false")

        # ---- more players, the cap, wrong codes
        bb = await page('ben'); await join(bb, code, 'Ben')
        cc = await page('cleo'); await join(cc, code, 'Cleo')
        ok = await until(cc, "() => NT.me && NT.roster.size === 4", 15000) and await until(a, "() => NT.roster.size === 4")
        check('four players: everyone sees all four', ok)
        dd = await page('dan'); await join(dd, code, 'Dan')
        ok = await until(dd, "() => !document.getElementById('msg').hidden && /full/.test(document.getElementById('msg').textContent)", 10000)
        check('a fifth player is told the game is full', ok, await dd.text_content('#msg'))
        await dd.wait_for_timeout(300)
        n = await host.evaluate("() => [...NT.S.peers.values()].filter(p => p.state === 'open').length")
        check('the host still has exactly 3 guests', n == 3, n)
        ee = await page('eve'); await join(ee, 'ZZZZZ' if code != 'ZZZZZ' else 'YYYYY', 'Eve')
        ok = await until(ee, "() => !document.getElementById('msg').hidden && /Nobody is hosting/.test(document.getElementById('msg').textContent)")
        check('a code nobody hosts says so', ok, await ee.text_content('#msg'))
        await dd.context.close(); await ee.context.close()

        # ---- enemies and shots (hits decided by the host)
        aim = """(ex, ey) => { const t = NT.T; NT.mouse.sx = t.ox + ex * t.sc; NT.mouse.sy = t.oy + ey * t.sc; }"""
        async def shoot_at_dummy(shooter_mode):
            await host.evaluate(f"() => {{ NT.cfg.shooter = {shooter_mode}; NT.cfg.enemies = 1; NT.enemies.length = 0; }}")
            await a.wait_for_timeout(200)
            gp = await host.evaluate(f"() => {{ const p = NT.P.get('{aid}'); return {{ x: p.x, y: p.y }}; }}")
            ex = gp['x'] + 200 if gp['x'] < 1300 else gp['x'] - 200
            await host.evaluate(f"() => {{ NT.enemies.length = 0; NT.enemies.push({{ id: 9000 + {shooter_mode}, x: {ex}, y: {gp['y']}, hp: 3 }}); }}")
            await a.wait_for_timeout(400)
            h0 = await host.evaluate(f"() => NT.P.get('{aid}').hits")
            s0 = await a.evaluate("() => NT.seenHits")
            await a.evaluate(f"() => ({aim})({ex}, {gp['y']})")
            await a.evaluate("() => { NT.mouse.down = true; }")
            await a.wait_for_timeout(700)
            await a.evaluate("() => { NT.mouse.down = false; }")
            await a.wait_for_timeout(600)
            h1 = await host.evaluate(f"() => NT.P.get('{aid}').hits")
            s1 = await a.evaluate("() => NT.seenHits")
            return h1 - h0, s1 - s0
        others_saw = await bb.evaluate("() => NT.bullets.length")
        hh, ss = await shoot_at_dummy(0)
        check('hits decided by the host: the guest\'s shots hit, the host counts them', hh >= 1 and ss >= 1, {'host counted': hh, 'guest saw': ss})
        r = await bb.evaluate("() => NT.roster.size")
        hh, ss = await shoot_at_dummy(1)
        check('hits decided by the shooter: the host counts what the guest saw', hh >= 1 and ss >= 1 and abs(hh - ss) <= 1, {'host counted': hh, 'guest saw': ss})
        r = await a.evaluate("() => NT.shots")
        check('shots fired', r > 5, r)
        await host.evaluate("() => { NT.cfg.shooter = 0; NT.cfg.enemies = 10; }")
        ok = await until(cc, "() => NT.view().e.size >= 5", 8000)
        check('guests see the host\'s enemies (smoothed)', ok)

        # ---- other players' shots arrive as events
        await bb.evaluate("() => { window.__seen = 0; const n0 = NT.bullets.length; window.__t = setInterval(() => { if (NT.bullets.some(x => !x.mine)) window.__seen++; }, 16); }")
        await host.evaluate(f"() => ({aim})(800, 100)")
        await host.evaluate("() => { NT.mouse.down = true; }")
        await host.wait_for_timeout(400)
        await host.evaluate("() => { NT.mouse.down = false; }")
        await bb.wait_for_timeout(300)
        r = await bb.evaluate("() => window.__seen")
        check("a guest sees the host's shots", r > 0, r)

        # ---- fake delay and loss
        base = await a.evaluate("() => NT.S.peers.get(NT.S.hostId).rttAvg")
        await a.select_option('#oDelay', '200')
        await a.wait_for_timeout(5000)
        r = await a.evaluate("() => NT.S.peers.get(NT.S.hostId).rtt")
        check('fake delay 200 ms adds about 200 ms to the ping', 170 < r - base < 260, {'before': base, 'after': r})
        x0 = await a.evaluate("() => NT.myPos().x")
        await a.evaluate("() => { NT.keys.KeyA = true; }")
        await a.wait_for_timeout(50)
        x1 = await a.evaluate("() => NT.myPos().x")
        await a.evaluate("() => { NT.keys.KeyA = false; }")
        check('with 200 ms delay, prediction still moves at once', x0 - x1 > 3, {'x0': x0, 'x1': x1})
        await a.select_option('#oDelay', '0')
        await bb.select_option('#oLoss', '20')
        await bb.wait_for_timeout(6000)
        r = await bb.evaluate("() => NT.S.peers.get(NT.S.hostId).lossNow()")
        check('fake loss 20% shows as about 20% lost', 10 < r < 32, r)
        bid = await bb.evaluate('NT.myId')
        await bb.evaluate("() => { NT.keys.KeyS = true; }")
        await bb.wait_for_timeout(400)
        await bb.evaluate("() => { NT.keys.KeyS = false; }")
        await bb.wait_for_timeout(700)
        g = await bb.evaluate("() => NT.me.y"); h = await host.evaluate(f"() => NT.P.get('{bid}').y")
        check('with 20% loss, the 4 repeated inputs keep guest and host in step (< 6 px)', abs(g - h) < 6, {'guest': g, 'host': h})
        await bb.select_option('#oLoss', '0')

        # ---- results text
        txt = await a.evaluate("() => NT.results()")
        check('results: names the link, ping, loss and data rate', 'Host: Direct' in txt and 'ping' in txt and 'lost' in txt and 'KB/s' in txt, txt)
        txt = await host.evaluate("() => NT.results()")
        check('results (host): one line per guest, failed ones included', txt.count('\n- ') >= 3, txt)
        print(txt)

        # ---- prediction and smoothing off still work
        await a.click('#oPredict'); await a.click('#oSmooth')
        y0 = await host.evaluate(f"() => NT.P.get('{aid}').y")
        await a.evaluate("() => { NT.keys.KeyW = true; }")
        await a.wait_for_timeout(400)
        await a.evaluate("() => { NT.keys.KeyW = false; }")
        await a.wait_for_timeout(300)
        y1 = await host.evaluate(f"() => NT.P.get('{aid}').y")
        check('prediction off: the guest still moves (through the host)', y0 - y1 > 60, {'y0': y0, 'y1': y1})
        await a.click('#oPredict'); await a.click('#oSmooth')

        # ---- a guest leaves
        await cc.context.close()
        ok = await until(host, "() => NT.P.size === 3", 15000) and await until(a, "() => NT.roster.size === 3", 5000)
        check('a guest who closes the tab is removed for everyone', ok)

        # ---- the host's room connection drops and comes back; a new guest can still join
        await host.evaluate("() => NT.S.ws.close()")
        await host.wait_for_timeout(2500)
        r = await host.evaluate("() => ({ ws: NT.S.ws && NT.S.ws.readyState, code: NT.S.code })")
        check('host: reconnects to the room with the same code', r['ws'] == 1 and r['code'] == code, r)
        ff = await page('fay'); await join(ff, code, 'Fay')
        ok = await until(ff, "() => NT.me && NT.roster.size === 4", 15000)
        check('a new guest joins after the reconnect', ok)

        # ---- room limits (raw WebSockets from a page on the site)
        x = await page('raw'); await x.goto(URL)
        r = await x.evaluate("""() => new Promise(res => {
            const out = {};
            const w1 = new WebSocket(location.origin.replace('http', 'ws') + '/igp/room/QQQQQ?role=host&name=x');
            w1.onmessage = e => { out.first = JSON.parse(e.data).t;
              const w2 = new WebSocket(location.origin.replace('http', 'ws') + '/igp/room/QQQQQ?role=host&name=y');
              w2.onmessage = e2 => { out.second = JSON.parse(e2.data); };
              w2.onclose = e2 => { out.secondClose = e2.code;
                w1.onclose = e3 => { out.bigClose = e3.code; res(out); };
                w1.send('x'.repeat(20000)); };
            };
            setTimeout(() => res(out), 5000);
          })""")
        check('room: a second host for the same code is refused (taken)', r.get('first') == 'welcome' and r.get('second', {}).get('code') == 'taken' and r.get('secondClose') == 4000, r)
        check('room: an oversized message closes the socket', r.get('bigClose') == 4008, r)
        r = await x.evaluate("""() => new Promise(res => {
            const w = new WebSocket(location.origin.replace('http', 'ws') + '/igp/room/RRRRR?role=host&name=x');
            w.onopen = () => { for (let i = 0; i < 300; i++) w.send(JSON.stringify({ t: 'signal', to: 'nobody', data: {} })); };
            w.onclose = e => res(e.code); setTimeout(() => res('open'), 5000); })""")
        check('room: too many messages close the socket', r == 4008, r)
        r = await x.evaluate("""async () => { const S = new NT.NET.Session({ role: 'host', code: 'QQQQQ', name: 'z' });
            const S0 = new NT.NET.Session({ role: 'host', code: 'QQQQQ', name: 'w' }).start();
            await new Promise(r => S0.on('ready', r));
            const codes = []; S.on('code', c => codes.push(c)); S.start();
            await new Promise(r => S.on('ready', r)); const out = { codes, now: S.code }; S.leave(); S0.leave(); return out; }""")
        check('a host whose code is taken gets a new one by itself', len(r['codes']) == 1 and r['now'] != 'QQQQQ', r)

        # ---- the host leaves
        await host.close()
        ok = await until(a, "() => !document.getElementById('msg').hidden && /host left/.test(document.getElementById('msg').textContent)", 4000)
        check('guests are told at once when the host closes the tab', ok, await a.text_content('#msg'))

        check('no page errors', not errs, errs)
        await b.close()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())

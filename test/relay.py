"""The relay: POST /igp/relay (worker.js) hands out short-lived TURN passwords; src/net.js asks for them before
connecting and adds the relay to its routes (browsers still prefer a direct one).
Self-contained: starts a fake of Cloudflare's credentials API on port 8899 and a local Worker on port 8788 with test
secrets pointing at it (needs wrangler: WRANGLER=/path/to/wrangler, else `npx wrangler`). Also checks the Worker on
port 8787 without secrets (as on branch previews) if one is running there.
Can't be tested here: a real relayed connection through Cloudflare (try seb.how/igp/nettest/?relay=force)."""
import asyncio, json, os, pathlib, subprocess, sys, threading, time, urllib.request, urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
MOCK, PORT = 8899, 8788
fails = []
def check(n, c, i=''):
    print(('PASS ' if c else 'FAIL ') + n, json.dumps(i, default=str)[:320])
    if not c: fails.append(n)

calls = []
class Mock(BaseHTTPRequestHandler):
    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
        calls.append({'path': self.path, 'auth': self.headers.get('Authorization'), 'body': body})
        if self.path != '/v1/turn/keys/test-key/credentials/generate-ice-servers' or self.headers.get('Authorization') != 'Bearer test-secret':
            self.send_response(401); self.end_headers(); return
        out = json.dumps({'iceServers': [
            {'urls': ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53']},
            {'urls': ['turn:127.0.0.1:3479?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turns:127.0.0.1:5349?transport=tcp'], 'username': 'u-test', 'credential': 'c-test'}]}).encode()
        self.send_response(201); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)
    def log_message(self, *a): pass

def post(url, origin=None, method='POST'):
    req = urllib.request.Request(url, method=method, data=b'' if method == 'POST' else None)
    if origin: req.add_header('Origin', origin)
    try:
        with urllib.request.urlopen(req, timeout=10) as r: return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')

async def main():
    srv = ThreadingHTTPServer(('127.0.0.1', MOCK), Mock); threading.Thread(target=srv.serve_forever, daemon=True).start()
    wr = os.environ.get('WRANGLER', 'npx wrangler').split()
    env = dict(os.environ, CI='1', NO_PROXY='127.0.0.1,localhost', no_proxy='127.0.0.1,localhost')
    proc = subprocess.Popen(wr + ['dev', '--port', str(PORT), '--ip', '127.0.0.1', '--var', 'TURN_KEY_ID:test-key', '--var', 'TURN_KEY_API_TOKEN:test-secret', '--var', f'TURN_API:http://127.0.0.1:{MOCK}'],
                            cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    BASE = f'http://127.0.0.1:{PORT}'
    try:
        for _ in range(60):
            try: urllib.request.urlopen(BASE + '/igp/nettest/', timeout=2); break
            except Exception: time.sleep(1)
        # ---- the endpoint
        st, d = post(BASE + '/igp/relay', origin=BASE)
        turn = [s for s in d.get('iceServers', []) if s.get('username')]
        urls = [u for s in d.get('iceServers', []) for u in s['urls']]
        check('a page on the site gets relay passwords (TURN address, username, password)', st == 200 and turn and turn[0]['username'] == 'u-test' and turn[0]['credential'] == 'c-test', {'status': st, 'd': d})
        import re
        check("port-53 addresses are left out (browsers block that port)", urls and not any(re.search(r':53(\?|$)', u) for u in urls), urls)
        c = calls[-1] if calls else {}
        check('the Worker asks Cloudflare with the key secret, for 4-hour passwords', c.get('auth') == 'Bearer test-secret' and json.loads(c.get('body') or '{}').get('ttl') == 14400, c)
        st2, _ = post(BASE + '/igp/relay', origin='https://evil.example')
        st3, _ = post(BASE + '/igp/relay')
        st4, _ = post(BASE + '/igp/relay', origin=BASE, method='GET')
        check('other sites, no origin, or a GET are refused (403, 403, 405)', (st2, st3, st4) == (403, 403, 405), [st2, st3, st4])
        codes = [post(BASE + '/igp/relay', origin=BASE)[0] for _ in range(30)]
        check('more than 20 a minute from one address are refused (429)', 429 in codes and codes[0] == 200, codes)

        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--disable-features=WebRtcHideLocalIpsWithMdns'])
            errs = []
            async def page(url, name):
                ctx = await b.new_context(viewport={'width': 1200, 'height': 800}); pg = await ctx.new_page()
                pg.on('pageerror', lambda e: errs.append(f'{name}: {e}')); await pg.goto(url); return pg
            async def host(url):
                h = await page(url, 'host'); await h.fill('#name', 'Seb'); await h.click('#btnHost')
                await h.wait_for_function("() => window.NT && NT.myId", timeout=15000); return h
            async def join(url, code):
                base, _, q = url.partition('?')
                g = await page(f'{base}?room={code}' + (f'&{q}' if q else ''), 'guest'); await g.fill('#name', 'Ana'); await g.click('#btnJoin'); return g
            # wait out the rate limit window from the burst above
            await asyncio.sleep(61)
            # ---- a normal game with the relay available: the passwords are in the routes, the link is still direct
            h = await host(BASE + '/igp/nettest/')
            r = await h.evaluate("() => ({ n: NT.S.relay.servers.length, why: NT.S.relay.why, turn: NT.S.ice.some(s => [].concat(s.urls).some(u => u.startsWith('turn'))) })")
            check('the page asks for the relay before connecting and adds it to its routes', r['n'] == 2 and r['turn'] and r['why'] == '', r)
            code = await h.evaluate('NT.S.code')
            g = await join(BASE + '/igp/nettest/', code)
            ok = False
            try: await g.wait_for_function("() => NT.me && NT.S.peers.get(NT.S.hostId).link", timeout=20000); ok = True
            except Exception: pass
            link = await g.evaluate("() => { const p = NT.S.peers.get(NT.S.hostId); return p && p.link; }")
            cfg = await g.evaluate("() => { const p = NT.S.peers.get(NT.S.hostId); return p && p.pc.getConfiguration().iceServers.map(s => [].concat(s.urls)).flat(); }")
            check('with the relay ready, a direct route is still used when there is one', ok and link and link['kind'] != 'relay', {'link': link})
            check("the connection was set up with the relay's addresses", cfg and any(u.startswith('turn') for u in cfg), cfg)
            txt = await g.evaluate('NT.results()')
            check('results say the relay was ready', 'Relay: ready' in txt, txt.split('\n')[:3])
            await h.context.close(); await g.context.close()
            # ---- relay only (?relay=force): with no relay reachable here, the guest is told even the relay failed
            h = await host(BASE + '/igp/nettest/?relay=force')
            r = await h.evaluate("() => ({ force: NT.S.forceRelay, inv: document.getElementById('inviteLink').textContent })")
            check('?relay=force uses only the relay, and the invite link keeps it', r['force'] and r['inv'].endswith('&relay=force'), r)
            code = await h.evaluate('NT.S.code')
            g = await join(BASE + '/igp/nettest/?relay=force', code)
            ok = False
            try: await g.wait_for_function("() => !document.getElementById('msg').hidden && /even through the relay/.test(document.getElementById('msg').textContent)", timeout=30000); ok = True
            except Exception: pass
            check('relay only, relay unreachable: "couldn\'t connect, even through the relay"', ok, await g.text_content('#msg'))
            await h.context.close(); await g.context.close()
            # ---- the Worker without secrets (as on branch previews): 503, and games still connect directly
            try:
                urllib.request.urlopen('http://127.0.0.1:8787/igp/nettest/', timeout=2); have = True
            except Exception: have = False
            if have:
                st, d = post('http://127.0.0.1:8787/igp/relay', origin='http://127.0.0.1:8787')
                check('without the secrets the Worker answers 503 not-configured', st == 503 and d.get('error') == 'not-configured', {'st': st, 'd': d})
                h = await host('http://127.0.0.1:8787/igp/nettest/'); code = await h.evaluate('NT.S.code')
                g = await join('http://127.0.0.1:8787/igp/nettest/', code)
                ok = False
                try: await g.wait_for_function("() => NT.me && NT.snaps.length > 2", timeout=20000); ok = True
                except Exception: pass
                txt = await g.evaluate('NT.results()')
                check('...and players still connect directly; results say why there is no relay', ok and 'Relay: not available (not-configured)' in txt, txt.split('\n')[:3])
            else: print('skipped: no Worker without secrets on port 8787')
            check('no page errors', not errs, errs[:5])
            await b.close()
    finally:
        proc.terminate(); srv.shutdown()
    print('\n' + ('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + ', '.join(fails)))
    sys.exit(1 if fails else 0)

asyncio.run(main())

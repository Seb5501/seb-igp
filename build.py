#!/usr/bin/env python3
"""Bundle src/ into single self-contained pages:
- the game: public/igp/index.html (served at seb.how/igp) and dist/index.html (for the tests);
- the connection test for online play: public/igp/nettest/index.html (seb.how/igp/nettest)."""
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'

def bundle(page, order, css=None):
    js = '\n'.join((src / f).read_text() for f in order)
    js = "{\n'use strict';\n" + js + "\n}\n"
    html = (src / page).read_text()
    if css: html = html.replace('/*__CSS__*/', (src / css).read_text())
    return html.replace('/*__JS__*/', js)

order = ['data.js', 'items.js', 'draw.js', 'audio.js', 'game.js', 'legend.js', 'curse.js', 'synergy.js', 'content.js', 'world.js', 'missions.js', 'vault.js', 'hub.js', 'render.js', 'ui.js', 'coop.js', 'main.js']
html = bundle('index.html', order, 'style.css')
out = root / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
pub = root / 'public' / 'igp'  # served by Cloudflare at seb.how/igp (see wrangler.jsonc)
pub.mkdir(parents=True, exist_ok=True)
(pub / 'index.html').write_text(html)
print(out, len(html), 'bytes')

net = bundle('nettest.html', ['net.js', 'nettest.js'])
(pub / 'nettest').mkdir(exist_ok=True)
(pub / 'nettest' / 'index.html').write_text(net)
print(pub / 'nettest' / 'index.html', len(net), 'bytes')

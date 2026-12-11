#!/usr/bin/env python3
"""Bundle src/ into a single self-contained dist/index.html."""
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
order = ['data.js', 'items.js', 'draw.js', 'audio.js', 'game.js', 'legend.js', 'curse.js', 'synergy.js', 'content.js', 'world.js', 'missions.js', 'hub.js', 'render.js', 'ui.js', 'main.js']
js = '\n'.join((src / f).read_text() for f in order)
js = "{\n'use strict';\n" + js + "\n}\n"
css = (src / 'style.css').read_text()
html = (src / 'index.html').read_text()
html = html.replace('/*__CSS__*/', css).replace('/*__JS__*/', js)
out = root / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
(root / 'index.html').write_text(html)  # served by Vercel (until the move to seb.how is done)
pub = root / 'public' / 'igp'  # served by Cloudflare at seb.how/igp (see wrangler.jsonc)
pub.mkdir(parents=True, exist_ok=True)
(pub / 'index.html').write_text(html)
print(out, len(html), 'bytes')

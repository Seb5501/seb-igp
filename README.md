# Illegal Gun Parts

A top-down survival shooter about building guns from illegal parts. Enemies swarm you while you explore a big, fogged-in map: raid buildings for lockers, take on optional missions, and find the hidden portal to fight the boss. Every gun is assembled from brand parts with matching-brand bonuses, and you can only rebuild your guns between stages, at the Hideout: a walkable rest stop where you rebuild guns from your inventory, with fence stalls, a test range and a gem parlor where you specialize in your favorite brands and gun types. Watch out for cursed parts: they never come off.

**Play:** [seb.how/igp](https://seb.how/igp), or open `public/igp/index.html` in a browser.

## What's in here

- `public/igp/` is what Cloudflare serves at seb.how/igp: the built game (`index.html`, the whole game in one file) and its share picture (`og.png`). `wrangler.jsonc` and `worker.js` are the Cloudflare settings; pushing to `main` deploys.
- Online co-op (in progress): `worker.js` also runs the room service (a Durable Object per room at `wss://seb.how/igp/room/<CODE>`) that introduces browsers to each other; `src/net.js` is the browser side (rooms, direct WebRTC links, stats). `public/igp/nettest/` is the connection test at seb.how/igp/nettest, built from `src/nettest.html` and `src/nettest.js`.
- `vercel.json` sends the old address (seb-igp.vercel.app) to seb.how/igp.
- `src/` holds the source: data tables, item generation, combat, legendaries, cursed parts, bosses, the stage world (buildings, fog, missions), the Hideout, rendering and UI.
- `build.py` bundles `src/` into `public/igp/index.html` and `dist/index.html` (for the tests), and the connection test into `public/igp/nettest/index.html`: `python3 build.py`.
- `test/` has Playwright checks and balance bots. `test/net.py` tests online play against the Worker running locally (`npx wrangler dev --port 8787`).
- `docs/design.md` is the design reference: formulas, drop rates, brands, legendaries, bosses and changelog.

## Credits

Game design by Seb. Code and art built with Claude (Anthropic).

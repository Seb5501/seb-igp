# Illegal Gun Parts

A top-down survival shooter about building guns from illegal parts. Enemies swarm you, their gold buys crates, and you open the portal and fight the boss whenever you're ready. Every gun is assembled from brand parts with matching-brand bonuses, and you can only rebuild your guns between stages, at the Hideout: a walkable rest stop with shops, a test range and a gem parlor where you specialize in your favorite brands and gun types.

**Play:** open `index.html` in a browser, or play the hosted version on Vercel.

## What's in here

- `index.html` is the whole game in one file (the version Vercel serves).
- `src/` holds the source: data tables, item generation, combat, legendaries, bosses, the Hideout, rendering and UI.
- `build.py` bundles `src/` into `index.html` (and `dist/index.html` for the tests): `python3 build.py`.
- `test/` has Playwright checks and balance bots.
- `docs/design.md` is the design reference: formulas, drop rates, brands, legendaries, bosses and changelog.

## Credits

Game design by Seb. Code and art built with Claude (Anthropic).

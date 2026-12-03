# Illegal Gun Parts

A top-down survival shooter about building guns from illegal parts. Enemies swarm you while you explore a big, fogged-in map: raid buildings for lockers, take on optional missions, and find the hidden portal to fight the boss. Every gun is assembled from brand parts with matching-brand bonuses, and you can only rebuild your guns between stages, at the Hideout: a walkable rest stop where you rebuild guns from your inventory, with fence stalls, a test range and a gem parlor where you specialize in your favorite brands and gun types. Watch out for cursed parts: they never come off.

**Play:** open `index.html` in a browser, or play the hosted version on Vercel.

## What's in here

- `index.html` is the whole game in one file (the version Vercel serves).
- `src/` holds the source: data tables, item generation, combat, legendaries, cursed parts, bosses, the stage world (buildings, fog, missions), the Hideout, rendering and UI.
- `build.py` bundles `src/` into `index.html` (and `dist/index.html` for the tests): `python3 build.py`.
- `test/` has Playwright checks and balance bots.
- `docs/design.md` is the design reference: formulas, drop rates, brands, legendaries, bosses and changelog.

## Credits

Game design by Seb. Code and art built with Claude (Anthropic).

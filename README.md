# Illegal Gun Parts

A top-down survivor shooter about building guns from illegal parts. Enemies come to you like in Vampire Survivors, you progress like in Risk of Rain (gold, crates, a portal and a boss every stage), and every gun is assembled from Borderlands 2-style brand parts that you can only swap between stages, like Noita's wands.

**Play:** open `index.html` in a browser, or play the hosted version on Vercel.

## What's in here

- `index.html` is the whole game in one file (the version Vercel serves).
- `src/` holds the source: data tables, item generation, combat, legendaries, bosses, rendering and UI.
- `build.py` bundles `src/` into `index.html` (and `dist/index.html` for the tests): `python3 build.py`.
- `test/` has Playwright checks and balance bots.
- `docs/design.md` is the design reference: formulas, drop rates, brands, legendaries, bosses and changelog.

## Credits

Game design by Seb. Code and art built with Claude (Anthropic).

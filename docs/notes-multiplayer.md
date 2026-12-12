# Multiplayer workstream: working notes

Branch `multiplayer` of Seb5501/seb-igp. These are the multiplayer chat's working notes; the main chat folds them into `docs/design.md` when it merges a round. Plan and decisions: the handbook ("Plans in progress") and the walkthrough doc (https://claude.ai/artifact/8tw8Do6mS1dGbrJcrqgr7Q).

## Status (2026-12-12, night; Seb asleep, main chat reviewing behind)
- **Step 1** (connection test) is live at https://seb.how/igp/nettest. First friend test: no direct link, so the relay is next (main chat's decision); built first thing tomorrow, once Seb has made the Cloudflare TURN key.
- **Step 2, round 1** ("the player" becomes a list) and **round 2** (bot teammate, targeting, teammates on screen, downed and revive): on the branch, every suite passing. Solo plays exactly as on `main` (`test/solo_same.py`).
- **Next:** round 3 (menus don't pause in co-op; the Hideout with several players), then round 4 (the shared rules).

## Decisions to confirm
Choices made overnight where the decisions didn't say; each is the option closest to them, and easy to change.
- **(R1) The minimap's fog is per player.** Each player uncovers their own map, as each online player's browser would. A shared map is possible later if it feels better.
- **(R1) Hit-pause and screen shake are only for the player who is hit or fires.** A whole-game pause whenever anyone gets hit wouldn't work online (the host can't freeze for one player).
- **(R2) A revive gives 1 heart and 2 s of invulnerability** (the 2 s are mine, so you aren't knocked straight back down). Letting go of E early drains the progress at twice the speed it fills.
- **(R2) Out players come back at the Hideout with 1 heart**, like a revive (no free full heal, in line with "nothing at the Hideout is free"). Skipping straight to a new stage (dev tools) brings them back the same way.
- **(R2) "Whoever hurt them" lasts 4 s and only within 900 px;** otherwise an enemy goes for the nearest player standing.
- **(R2) Bot teammates can be added at any time from the dev tools.** "Join only at the start or the Hideout" is for real players (step 3); for testing, any time is handier.
- **(R2) Holding E to revive doesn't stop you shooting** (with a mouse it doesn't need to).

## How to test (all suites)
`sh test/suites.sh` builds and runs every suite one after another, one line each (logs in `/tmp/igp-suites/`); `SKIP_SOLO=1` skips the 8-minute solo comparison. `test/net.py` needs `npx wrangler dev --port 8787` running and is skipped otherwise.
- **`test/solo_same.py`** proves solo is unchanged: the game at the merge-base with `main` and this branch's build play the same seeded runs (Math.random replaced by a seeded generator before the page loads; the game stepped by hand at 1/60 s with update, draw and HUD; a scripted player walks, aims, shoots, dashes, presses E and switches guns). A digest every 30 frames (positions, hearts, gold, gems, kills, enemies and their health and positions, bullets, pickups, loot, ammo, the director, missions, and the count of random numbers drawn) must match exactly. Four runs: two god-mode tours (stage 1, the three newer missions, the boss, the Hideout with two gem upgrades, stage 2) and two mortal runs. Sound is off in both: its rate limit follows the real audio clock and its noise draws random numbers, which made even two runs of the same build differ (found while building the harness; no gameplay effect).
- Test fixes on the way (no game change): `test/v15.py` swaps the starter gun if it already completes a synergy (about 1 in 13 do, on `main` too, which made "a fresh browser has found no synergies" fail by luck); `test/net.py` holds a direction while dashing (a dash with no direction follows the mouse, which the test never placed). `test/leg.py` "plague" still fails now and then on `main` as on the branch (known, in the design doc). Also luck-dependent, on `main` too: `test/v9.py` "bounty beacon" (failed 1 of 4 runs on each build) and, rarely, "enemies find the door" (1 failure in 21 runs on the branch, 0 in 10 on `main`; the map is random); "parts fence: buy" is the known one.

## Step 2, round 2: a bot teammate, who enemies go after, teammates on screen, downed and revive (2026-12-12)
Solo is unchanged (`test/solo_same.py`). Everything here only happens with 2+ players; try it with **Esc > Prototype dev tools > Add a bot teammate** (up to 3 bots).
- **Bots** (`src/coop.js`, `addBot`, `botThink`): Rook, Vex and Moss, in blue, yellow and green, each with a random uncommon pistol, SMG, AR or shotgun at the current item level and ammo like a new run. A bot stays 100-240 px from you, shoots the nearest enemy it can see within 620 px, backs off from melee enemies, dashes away from lunges, steps sideways when stuck on a wall, and walks over to hold E on a downed teammate. It doesn't pick up items, shop, use missions or the portal. Pickups (gold, ammo, hearts) go to whoever is nearest until round 4.
- **Who enemies go after** (`coopTarget`): whoever hurt them in the last 4 s (if within 900 px), otherwise the nearest player standing; downed and out players are left alone. Between waves an enemy only loses interest when it's far from everyone. The director spawns around a random player standing. Acid pools hurt any player.
- **Downed and revive:** losing your last heart puts you **down** (lying on your side, a red ring counting down 30 s). A teammate who holds E within 70 px for 3 s brings you back with 1 heart (green ring; E there shows "Hold to revive <name>"). Not revived in 30 s: **out** until the Hideout (not drawn, not targeted), then back with 1 heart. **The run ends only when everyone is down or out.** While you're down the middle of the screen says "DOWN · 24"; while you're out it says "OUT UNTIL THE HIDEOUT" and the camera follows a teammate. A flawless boss fight now counts per player.
- **Teammates on screen:** a list under your hearts (colour, name, hearts, DOWN n or OUT), name tags over their heads, an arrow in their colour with their name at the screen edge when they're off screen ("· down" when down), and dots on the minimap (red when down).
- **Tests:** `test/mp2.py`, 25 checks (the page's own loop stopped and frames stepped by hand, so the 3 s and 30 s timings are exact): adding bots (at most 4 players), the bot following you and shooting, nearest / whoever-hurt-it / downed-ignored targeting, losing interest only when far from everyone, going down, can't be hurt while down, the list, the revive prompt, slipping back, reviving, going out, coming back at the Hideout, the bot reviving you, the camera while you're out, everyone down ends the run, arrows and minimap, per-player flawless boss, spawning around any player, and solo still ending on your last heart.

## Step 2, round 1: "the player" becomes a list (2026-12-12)
Nothing visible changes in solo. Under the hood every player is now an object, so a second player (a bot in round 2, a friend online in step 3) can exist.
- **Players** (`src/game.js`, top): `mkPlayer()` makes a player: the body (what `P` used to be) plus everything that is theirs: guns (`loadout`, `cur`), `stash`, `bin`, `gold`, `gems`, gem upgrades (`ups`), ammo pools (`ammo`, `ammoMax`, `capUp`), bin and stash sizes, `lockup`, the hold-E state, their legendary and synergy effects (`leg`, `syn`: decoys, ghost allies, trails, orbiting blades, mines...), and their own `input`. `G.players` lists them; `ME` is the player at this keyboard.
- **How the old code keeps working:** `P` now means "the player in hand". `asPlayer(p, fn)` runs `fn` with `p` in hand and puts the hand back (even after an error). The per-player fields on `G` (`G.loadout`, `G.gold`, `G.ammo`... see `PLAYER_KEYS`) forward to `P`'s own, so the ~470 places that say "the player" or "G.gold" work for whoever is in hand without being rewritten. Outside `asPlayer`, `P` is always `ME`, so the HUD, menus and camera are untouched. (The other way, passing the player into every function, would have touched all 470 places in one night with no way to see a mistake; this way solo is provably unchanged and the multi-player paths are tested on their own.)
- **The frame** (`update`): each player moves, holds E and shoots with their own input, in turn; enemies, enemy bullets, pickups and effects then run once for the world. Each bullet remembers who fired it (`b.own`, set by `asOwner`) and flies in its owner's hand, so kill effects, ammo give-backs and legendary/synergy effects go to the right player.
- **The world sees every player:** an enemy goes after the nearest player (`enemyTarget`, kept on `e.tgt`; it also faces them); enemy bullets, blasts and boomers hurt whichever players they reach; a pickup flies to the nearest player; any player's decoy draws enemies; a Chrono Scope slows the world if anyone's is on (each player's meter drains on its own); the Plague Chip spreads once per frame, not once per player (`legWorld`).
- **Kept for the player at this keyboard:** synergy discovery (the book is per browser), toasts and gold/gem pops, hit-pause and screen shake, the fog, the camera.
- **Gun stats** are cached per gun; gem upgrades belong to a player now, so the cache also remembers whose upgrades went in.
- **Stage start and the Hideout** place every player (the first in the middle, the others 70 px around) and reset each one's legendary and synergy state. Each player has a colour band across the chest (the first keeps the classic red).
- **Tests:** `test/mp1.py`, 17 checks with a second player added by hand: forwarding, `asPlayer` (including after an error), bullet owners, targeting and walking toward the target, enemy bullets and blasts, pickups, per-player upgrades and cached stats, no messages for another player's loot, decoys, two players through whole frames (each moving and shooting with their own input), stage start and the Hideout with two.
- **Still on `ME` only, handled in later rounds:** where enemies spawn, missions (discovery, the uplink ring, drives, the vault), the WANTED target, acid pools, game over.

## Step 1: what was built
- **Room service** (`worker.js`, class `Room`): one Cloudflare Durable Object per room, at `wss://seb.how/igp/room/<CODE>`. It only does the introduction ("signaling"): passes the WebRTC offer, answer and network addresses between the host and each guest. It hibernates between messages and stores nothing, so an idle room costs nothing.
  - The first in is the host (`?role=host`); guests join with `?role=guest`. Refusals: `taken` (a host is already there), `nohost` (nobody hosting), `busy` (8 sockets).
  - Guests only talk to the host; the host can talk to any guest.
  - Limits: same-site pages only (the browser's Origin must match), 16 KB per message, 240 messages a minute per socket. Keep-alive `ping` every 25 s is answered without waking the room.
  - A guest leaves the room as soon as its direct link opens; only the host stays, to let new players in. So a game never depends on the room.
- **Browser side** (`src/net.js`, `NET`): written to be reused by the game in step 3.
  - `NET.Session({ role, code, name })`: joins the room, makes the direct links (host = offerer, Cloudflare STUN `stun.cloudflare.com:3478`, no relay), reconnects the host's room socket if it drops (links already open are unaffected), picks a new code if one is taken.
  - Two data channels per link, created on both sides ("negotiated"): `u` unreliable and unordered (inputs, snapshots, pings), `r` reliable and ordered (events).
  - Per link: type (same network / over the internet / relay, read from the browser's connection report), ping every second (average, min, max, jitter), loss on `u` (sequence numbers; last 5 s and whole session), bytes up and down. A link silent for 10 s counts as closed. Closing the tab closes the links at once (`pagehide`).
  - `sim.delay` and `sim.loss` fake a worse network on this browser's links.
  - `NET.ticker(fn, hz)`: a clock from a Web Worker, meant to keep the host's game running in a background tab (browsers slow normal timers there). Untested in a real hidden tab.
- **Test page** (`src/nettest.html`, `src/nettest.js`, built to `public/igp/nettest/index.html`): host a game or join from an invite link (`?room=CODE`); up to 4 dots that walk, dash and shoot like the game's player (speed 235, dash 1050 px/s for 0.16 s, radius 14), and 0-40 enemies that chase the nearest player.
  - The host runs the real simulation at 60 ticks a second and sends snapshots 20 times a second. Guests send their keys every tick, each message carrying the newest 4 inputs, so one lost message costs nothing.
  - Prediction (guests move at once, then replay unacknowledged inputs on each snapshot and fade out the difference), smoothing (others drawn 100 ms in the past between two snapshots), shots as events (each browser flies the bullet).
  - Options: prediction, smoothing, "host's view of me" (a ring where the host last placed you), fake delay (0-400 ms), fake loss (0-20%); host only: enemies (0/10/20/40) and **hits decided by host or shooter**.
  - Stats panel per player (link, ping, loss, KB/s, kills) and **Copy results**: a text summary to paste back into a chat, including failed links with the address types each side found.
- **Tests:** `test/net.py`, 35 checks with up to 6 browsers against `npx wrangler dev --port 8787`: joining, the 4-player cap, wrong codes, prediction and agreement with the host (< 1 px), dashes, hits both ways, others' shots, fake delay and loss, results text, guests and host leaving, the host's room reconnecting, taken codes, the room's size and rate limits.

## Measured locally (one computer, Chrome, 4 windows; real homes will differ)
- Data, as JSON: guest to host 3-4.5 KB/s (60 input messages a second); host to each guest 6 KB/s with 10 enemies, 8.5 KB/s with 20. The host's upload with 3 guests and 20 enemies: about 25 KB/s (0.2 Mbit/s), small for any home connection.
- Fake 200 ms delay: ping rose by 200 ms; with prediction the guest's own dot still moved at once.
- Fake 20% loss: measured 18-20%; the repeated inputs kept guest and host within 1 px.
- Hits decided by the host can disagree with what the guest saw even at 1 ms (once: saw 3, host counted 4). With 100+ ms between homes expect more misses on moving enemies; shooter mode always agrees.

## Testing step 1 with a friend (what to send back)
1. Seb opens seb.how/igp/nettest, types a name, **Host a game**, and sends the invite link (Copy next to it).
2. The friend opens the link in another home, types a name, **Join**. Within a few seconds both see two dots. The Link column says *Internet* when the direct link worked. If it fails, the page says so: press Copy results anyway.
3. Play for a few minutes: walk, dash, shoot the enemies. Then try:
   - Prediction off (friend's side) and Smoothing off: feel what each trick does.
   - Hits decided by **host** vs **shooter** (Seb's side), shooting moving enemies: which feels right?
   - Enemies 40: does anything stutter?
   - Optional: Seb switches to another tab for 30 s. Does the friend's game keep going, or show a red banner?
   - Optional: another browser (Firefox, Safari) or a phone hotspot.
4. Both press **Copy results** and paste them into this chat.

## Branch previews and the rooms
Cloudflare doesn't make the usual per-branch preview links (Version URLs and branch aliases) for a Worker that contains a Durable Object, and since step 1 the game's Worker does. The newer **Worker Previews** (open beta since September 2026; Workers Builds can create them automatically) do support Durable Objects, giving each preview its own rooms, but only for bindings declared again in a `previews` block of `wrangler.jsonc`. Without it, a preview's room service fails (error 1101) while the game pages still load. This branch adds that block (`wrangler deploy --dry-run` with wrangler 4.173 accepts it). Not confirmed: that Worker Previews are on the Workers Free plan, and what the preview address looks like; Seb will see both once branch builds are on. The room service checks that the page and the room are on the same host, so it works on a preview address too.

## Decisions taken in step 1 (and why)
- **Rooms live in the game's own Worker, at seb.how/igp/room/<CODE>**, not on a separate `play.seb.how`: the page and the rooms share one address (no cross-site rules), nothing new to set up in Cloudflare, and they deploy together. If another project ever needs rooms, the class can move to a shared Worker.
- **Room codes:** 5 characters from 32 (no I, O, 0 or 1, easy to read out): 33 million codes; a taken code is replaced automatically.
- **The 4-player cap is the host's**, since joined guests have left the room; the room only caps sockets (8) as protection.
- **STUN from Cloudflare only**, no Google (same reason as the self-hosted fonts).
- **JSON messages for now.** Switch to binary only if the real numbers (40 enemies with more fields) call for it.
- **Usage:** a join costs one room request plus 10-30 messages (Cloudflare counts 20 WebSocket messages as one request), so a few requests per player against 100,000 a day free. On the Free plan, going over stops new rooms for the rest of the day; nothing is billed.

## Open questions for step 3 (after the friend test)
- **Who decides hits:** the host (fair, but with delay some shots that look like hits won't count) or the shooter (always matches what you saw; fine among friends). Seb to decide after trying both. My suggestion: the shooter decides for players' bullets against enemies, the host decides everything else.
- Smoothing delay: keep 100 ms or adjust to the measured jitter.
- The relay: only if a friend can't connect.
- Snapshot size with the real game's enemies (shields, armor, status effects).
- Does the Web Worker clock keep the host's game running in a background tab?

## Step 2 plan (on this branch)
Proposed in the main chat (2026-12-12), about 3-4 rounds. Each round starts by merging the latest `main`, ends with every test suite passing, solo playing exactly as before, and notes here; then Seb asks the main chat to review.
1. "The player" becomes a list (`G.players`, with the local player as `P`); nothing visible changes. About 470 places read the player directly across 10 files.
2. A bot second player on the same screen (no network yet): enemy targets, teammates on the HUD, downed and revive.
3. Menus that don't pause; the Hideout with several players.
4. Gold, gems and loot rules, and Risk of Rain 2 player scaling.

## Log
- **2026-12-12** Step 1 built and pushed to `main` (before the cross-chat rules). Branch `multiplayer` created from `main` at ddfaf59. Added the `previews` binding for Worker Previews. Tests on the branch: `test/net.py` all 35 pass; game suites v2 and v4-v19 pass, with two problems that are already on `main` (the game file is identical):
  - `test/v3.py` stops at once: it is a v3-era screenshot script that looks for an element the game no longer has (`scrollIntoView` of null). Retire it or update it.
  - `test/v18.py` "far stragglers mill about" failed 2 of 4 runs and passed 2: a check that depends on luck. Worth making steadier before step 2 changes enemy targeting, so a real break isn't hidden.
- **2026-12-12 (night)** Main chat's overnight brief: no relay tonight (Seb makes the TURN key in the morning); do all of step 2 on this branch, pushing each round when every suite passes. Merged `main` (v19.1). Round 1 pushed: players as a list, `test/mp1.py`, `test/solo_same.py`, `test/suites.sh`.

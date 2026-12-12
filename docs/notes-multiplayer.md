# Multiplayer workstream: working notes

Branch `multiplayer` of Seb5501/seb-igp. These are the multiplayer chat's working notes; the main chat folds them into `docs/design.md` when it merges a round. Plan and decisions: the handbook ("Plans in progress") and the walkthrough doc (https://claude.ai/artifact/8tw8Do6mS1dGbrJcrqgr7Q).

## Status (2026-12-12)
- **Step 1, connection test:** live at https://seb.how/igp/nettest (commit ddfaf59 on `main`, pushed before the cross-chat rules; checked by the main chat). Waiting for Seb and a friend in another home to try it (see "Testing step 1 with a friend").
- **On this branch, ready for review:** `wrangler.jsonc` declares the room binding for branch previews too (see "Branch previews and the rooms"), plus these notes. The game is unchanged (`public/igp/index.html` is byte-identical to `main`).
- **Step 2:** not started. Plan below.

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

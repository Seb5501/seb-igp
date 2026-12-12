# Illegal Gun Parts — Prototype design reference (v21)

Play it at https://seb.how/igp (single HTML file, keyboard + mouse). The old claude.ai artifact (https://claude.ai/artifact/1egW7J9PwjcB6MADBJkBPg) stopped at v18; since v19 rounds ship straight to seb.how.

Hosted: https://seb.how/igp (the game's home since 11 Dec 2026), deployed automatically by Cloudflare (Workers Builds) from the `main` branch of GitHub repo `Seb5501/seb-igp`: the built game is `public/igp/index.html`, source in `src/`, build with `python3 build.py`. The old address seb-igp.vercel.app redirects there. The site around it, seb.how, is repo `Seb5501/seb-how`; shared conventions are in its `docs/handbook.md`. Naming convention for Seb's projects: `seb-<project>`.

## Changelog
- **v21 (12 Dec 2026): co-op step 2 complete (rounds 3 and 4), built by the multiplayer chat, reviewed and merged by the main chat.** Solo plays exactly as v20 (`test/solo_same.py`, four seeded runs). Co-op still only through the dev tools: Esc > Prototype dev tools > Add a bot teammate (now only in the first 20 s of a run or in the Hideout).
  - **Round 3:** in co-op nothing pauses; a player in a menu stands still and can be hit (the menu flashes red). The Hideout takes several players, each with their own stall stock; its floor is shared, so you can hand a teammate a part. The van takes everyone.
  - **Round 4, Seb's shared rules:** gold and gems go to every player (each spends their own); guns, parts, ammo and hearts on the ground are personal (rolled for each player, tagged with an owner, only the owner sees them); the data drives give the whole group one recipe; missions count any player; no friendly fire; Risk of Rain 2 player scaling (difficulty, enemy cap and spawns, mission waves, boss and WANTED health); joining only at the start or in the Hideout.
  - Decisions to confirm: Online co-op below.
- **v20 (12 Dec 2026): co-op groundwork (step 2, rounds 1 and 2), built by the multiplayer chat, reviewed and merged by the main chat.** Solo plays exactly as v19.1 (proven by `test/solo_same.py`: four seeded runs compared at 1,644 checkpoints). Co-op is only reachable through the dev tools for now: Esc > Prototype dev tools > **Add a bot teammate** (up to 3).
  - **Round 1:** "the player" became a list of players; each has their own guns, stash, bin, gold, gems, ammo, gem upgrades, lockup and legendary/synergy effects. Enemies chase, and enemy bullets, blasts and pickups reach, any player.
  - **Round 2:** bot teammates (Rook, Vex, Moss) that follow you, shoot, dodge and revive; enemies go after whoever hurt them in the last 4 s, else the nearest player standing; downed and revive (hold E 3 s; out until the Hideout after 30 s; the run ends when everyone is down); teammates on the HUD, name tags, off-screen arrows, minimap dots.
  - Cost: game logic about 8% slower per frame with ~145 enemies (0.82 → 0.89 ms), far inside the frame budget.
  - Details and decisions to confirm: Online co-op below.
- **v19.1 (12 Dec 2026)**: data drives now skip a building with no free floor spot instead of dropping the drive outside, so all 4 really sit in 4 different buildings. Test fixes, no gameplay change: the v18 stragglers and supply-drop checks no longer depend on the random map (16 of 16 clean runs with four suites at once), and the old v3 screenshot script is retired.
- **Online co-op step 1 (12 Dec 2026, not a game version)**: a connection test page at https://seb.how/igp/nettest and the room service behind it, built by the multiplayer chat. See Online co-op.
- **v19 (playtest notes, 12 Dec 2026)**: Seb on v18: "its ok, few easy tweaks". The data drives mission stays as it is (he likes getting a synergy recipe).
  - **Uplink easier**: the ring is 30% bigger (247 px, was 190) and drains half as fast when you step out (full drain 180 s, was 90; charging still takes 38 s). Seb asked for draining at half the charging speed; it already drained slower than that (90 s vs 38 s), so taking it literally would have made it harder. We halved the existing drain instead.
  - **Supply drop fairer**: only half of each of its waves goes for the crate; the other half, and every other enemy, comes for you (v18 sent the whole wave plus anything nearby). Crate health doubled to 60.
  - **Vault reworked as lock puzzles**: 60 s on the clock (was 75), three small puzzles in a panel beside you, picked at random from four (wires, a code to remember, numbers in order, the old dial). The panel never pauses: the alarm keeps calling enemies in, and clicks outside the panel still shoot. A mistake costs 12 s (was 6) and the next alarm wave comes at once; five mistakes lock it down. See Optional missions.
  - Message toasts move to the bottom-right corner while the vault panel is open, so they never cover it.
  - Multiplayer: a walkthrough of how online co-op would work, with costs, design decisions and a three-step plan: https://claude.ai/artifact/8tw8Do6mS1dGbrJcrqgr7Q
- **v18 (playtest notes, 9 Dec 2026)**:
  - **Ammo from kills when you're low**: once a pool (reserve + loaded magazines of that type) drops under 35%, kills can drop ammo of your lowest type (the gun in your hands first): 10% chance just under 35%, rising to 40% when empty, doubled for elites. A drop covers about 1.5× the rounds that enemy cost you (¼ to 2× a normal ammo drop). Healthy pools get nothing, so it's a lifeline, not a refill.
  - **Calmer pacing** (Seb's proposal plus one addition):
    - Longer breaks: clear stretch 28–38 s (was 18–28), calm 24–34 s (was 16–26), first calm 16–24 s on stage 1 (was 12–18); the calm trickle is half as thick.
    - Waves 30% smaller.
    - Lower cap: 9 on fresh Easy, +6 per difficulty step, 40 at most (was 12, +8, 48).
    - Tougher enemies: +20% health, +50% gold each.
    - New: **stragglers lose interest**. Between waves, an enemy more than 1100 px away and off-screen stops hunting you and mills about where it is, until you come within 700 px, hit it, or the next wave rolls in.
    - Measured on the director alone (5 minutes, half of what's alive dies each second): stage 1 spawns 32 enemies (was 72), stage 3 spawns 167 (was 311); seconds with anything alive 37 (was 54) on stage 1 and 62 (was 96) on stage 3; stage 3 peak 19 alive (was 29).
  - **Three new missions**: Supply drop, Data drives, Vault (see Optional missions). Stages now draw 2–3 of 6 kinds.
  - **The difficulty jump is visible**: the HUD bar is now a strip that scrolls through the tiers in their colors, with a notch at every enemy level. The 15% jump on arriving at a new stage (Risk of Rain 2's environment jump, which we've used since v3) slides the strip forward over about a second, glows, and pops "+15%".
  - **Hideout floor clears**: whatever is on the hideout floor when the van leaves is gone (v16 kept it). Wheels' leave prompt says how many items stay behind.
  - **WANTED** now has 40% of the stage boss's health on Easy (was 33% in v17), rising 2 points per difficulty step to half, so it stays above the now-tougher elites.
  - Dev menu: "Add the 3 new missions here".
- **v17 (playtest notes, 9 Dec 2026)**:
  - **Fix: stuck glow on gun pictures**: a cursed or legendary picture could leave its glow switched on in the shared drawing canvas, so the next gun drawn (e.g. the 3 starters) showed a cursed red light. Every picture now starts from a clean canvas state.
  - **Everything respects the enemy cap**: boss summons (Scrap King adds, Hound Mother's rat pack, Kingpin goons and bodyguards), uplink waves and the scav den only spawn into free room under the cap; the WANTED target waits until there's room. The director also trims a rat or scav pack so it can't spill over (the bot playtest caught 51 alive with a cap of 48).
  - **Softer WANTED**: its health is now a share of this stage's boss, whatever kind it is: a third on Easy rising 3 points per difficulty step to half (35% of a stage-1 boss, 41% on stage 3, 50% from stage 6). Before, elite health × 1.6–4 put it at or above the stage boss early on. Shielded kinds keep 35% of it as shield.
  - **Lockers and boxes lean toward what you need** (soft weights, not rules): health is weighted by how hurt you are, ammo by how empty your emptiest pool is (75% of ammo drops are that type), and gold, gems and parts by how full both are. Measured over 1,500 lockers: at 1 heart, 42% health; nearly dry, 62% ammo; full on both, 68% gold, 11% gems, 2% health, 7% ammo.
  - **Bot playtest** (test/playtest.py): a bot plays whole runs (explores, fights, opens everything, shops, installs parts, upcycles, ranks up) and logs per-stage numbers. Findings are in Playtest notes.
- **v16 (playtest notes, 9 Dec 2026)**:
  - **Enemy cap by difficulty**: at most 12 alive on fresh Easy, +8 per difficulty step (coeff), 48 at most (was a flat 60). Bosses, the scav den and range dummies don't count. While you're at the cap the director keeps its credits (up to 10 + 6 × coeff), and the longer it stays capped the likelier its next spawn is an elite (+2% per second capped, up to +20%). Inspired by Risk of Rain 2's directors, which bank credits that grow with coeff and spend them on groups of up to four, saving up for bigger spawns when cheap ones don't fit.
  - **Health on the ground waits**: heart pickups aren't pulled in or taken while you're at full health (they used to turn into a little gold).
  - **Drop and grab in the Hideout**: the inventory there has Drop next to Sell for spare/loadout guns and loose parts; E picks floor items up again (hold E equips a gun). Whatever is on the hideout floor when the van leaves is still there next visit.
  - **Fix: layout jump when previewing a synergy part**: hovering Unbolt on a synergy part removed the synergy line from the factory-fit panel, the row shrank, the slots moved out from under the cursor and the preview flickered on and off. The stats / factory-fit row now keeps its height while previews come and go, and a synergy the change would break stays listed, struck through in red ("This change breaks it."); one it would complete shows as "+ Name".
  - **Factory fit weaker**: matching parts ×1.25 (was ×1.4; ×1.5 before v15), and the set-bonus numbers are trimmed: Overstuffed +15% mag (was 25), Scavenger 10% (15), Steady Hands +12% (20), Full Doctrine +5% fire rate (10), Leverage +15% crit (25), Dead Eye +60% crit damage (100), Attunement +20% element chance (30), Resonance DoT +30% (50), Bulk Order +30% (50), LOUDER +15% radius (25), BIGGER +20% explosion damage (30), Five-Year Plan +20% max fire rate (30). The non-numeric effects are unchanged.
- **v15 (playtest notes, 9 Dec 2026)**:
  - **Synergies** (24): a gun plus two specific parts from other brands make something new. Discovered by bolting the last piece (both slots flash cyan, chime, toast), kept between runs in the **synergy book** (localStorage), with a clue for every one not found yet. See Synergies.
  - **Factory fit trimmed**: matching parts ×1.4 (was ×1.5; ×1.25 since v16), so synergies can compete. Helix's 2-part bonus renamed Calibrated (it was called "Synergy").
  - **Cursed parts come in three kinds**: Restless (reshuffle every 4–9 s, as before), Fickle (reshuffle as you reload), Frenzied (reshuffle with every shot; never rolls magazine or reload). The card names the kind.
  - **Upcycler jackpot**: 1 in 10 runs jump one rarity further than promised (gold flash, fanfare, "JACKPOT!"). The preview says "small chance of <next rarity>".
  - Combat sims check that each synergy's effect actually fires (test/v15.py).
- **v14 (playtest notes, 9 Dec 2026)**:
  - **The Upcycler** (new Hideout machine; v14.1 moved it to the middle of the right side): feed it 4 loose parts or 4 spare guns (stash or lockup), get 1 back, free. See The Hideout.
  - **Parts bin**: "On other guns" is its own list (always shown) instead of a filter button. Order: factory fit · other brands · on other guns · doesn't fit.
  - **Cleaner buttons**: Swap, Move, Unbolt, Sell and Strip all no longer show gold; the amount appears in the confirm (and on hover).
  - **Scrap is now Sell** everywhere.
  - **Loadout**: the "To stash" and "Store" buttons are gone (drag instead). Loadout guns get a **Sell** button in the Hideout (not on your last gun).
  - **Ammo store**: every bar is the same width whatever the buttons beside it say (fixed button columns).
  - Test harness: the legendary combat check retries an unlucky random fight up to 3 times.
- **v13 (playtest notes, 7 Dec 2026)**:
  - **HUD purse**: gold and gems sit together as "480g ◆7" (the menu-header format) in stages and the Hideout, replacing the two boxed counters.
  - **New stock** costs 20g × coeff^1.25 every time; it no longer goes up with each restock in a visit.
  - **Stall tables**: the rarity frames around items are gone; each item keeps a smaller pool of rarity light (rare and better still throw a thinner, shorter beam).
  - **Madame Violet, from Seb's sketch**: columns Rank 3 perk | Rank 6 perk | name with the per-rank bonus over a row of 6 diamonds | price. Owned ranks fill gold; the rank-3 diamond is ringed light blue (fills light blue), the rank-6 diamond is ringed dark red (fills dark red); the next one pulses. The price button shows only the gem cost (or MAX). **One click buys**, no confirm; the new diamond pops and a perk rank names the perk in a toast.
  - **6 ranks** (was 5): the capstone perk moved from rank 5 to rank 6; costs 2/3/4/5/6/7 gems (27 to max a track).
  - **Easier difficulty = smaller waves**: wave budget × clamp(0.5 + 0.17 × (coeff − 1), 0.5, 1), so the first Easy waves are half size and full size arrives around Very Hard (coeff ≈ 4). The calm trickle and boss-fight spawns are unchanged.
  - **Softer WANTED early**: health × clamp(1.6 + 0.8 × (coeff − 1), 1.6, 4) on top of elite health (was always ×4), shield × 0.75 of that (was ×3).
  - **Quieter dash** sound (gain 0.07, was 0.2).
- **v12 (playtest notes, 3 Dec 2026)**:
  - **Unique perks**: every brand and gun type unlocks its own perk at rank 3 and rank 5 (rank 6 since v13; 28 in total, see Gems and upgrades), replacing the generic ones.
  - **Madame Violet**: two tabs (Brands, Gun types), each a list: name and rank, the per-rank bonus, both perks, the buy button.
  - **Stalls** use the whole width and stay centered; the selected gun is shown big when the screen is tall enough; stock cards grow on big screens and sit in a grid.
  - **Less hand-holding text**: no "drag to rearrange", "drag a gun here", "hover to compare", fee notes or long store intros. Empty slots just say Empty.
  - **Pathing fix**: melee enemies inside a room walk around tables and shelves instead of pushing into them.
  - **Fix**: the Assembler always rebuilds into a different gun type.
- **v11 (playtest notes, 3 Dec 2026)**:
  - **Bosses have twice the health** (and twice the shield).
  - **Tab closes any menu** (stores, inventory, pause, How it works); Esc still works too.
  - **No more Chop Shop.** In the Hideout, Tab opens your inventory as the workbench: bolt, swap, unbolt, strip and scrap there. Your lockup's guns and parts are inside it: work on a lockup gun, bolt a part straight out of the lockup, drag guns into or out of it. Unbolted or bought items overflow into the lockup when your bin or stash is full. In a stage the inventory stays look-only.
  - **Nico's and Lux's stalls** were remade: your guns, the selected gun's parts and stats on the left; the stock on the right as compact cards framed and lit in their rarity color. Hovering a part previews it on your gun. The stalls moved to the old Chop Shop corner, and the stock on their tables sits in pools of rarity-colored light (rare and better throw a beam), so you can judge it from across the room.
  - **Madame Violet** shows all 14 upgrades (8 brands, 6 gun types) on one board with ranks, per-rank bonuses and perks. Pick any one; no cards, no rerolls.
  - **Part buttons** are short ("Bolt on", "Swap · 13g", "Move · 21g") and sit next to Scrap.
  - The generic "green and red show what changes" note is gone; a note only appears for legendary/cursed effects or when a part doesn't fit.
  - Only the nearest shopkeeper talks.
- **v10 (playtest notes, 3 Dec 2026)**:
  - **Waves**: the spawn director now alternates quiet stretches with waves that roll in from one side (sometimes two). Thin a wave out and you get a clear stretch to explore. Never announced. About 35% fewer enemies overall.
  - **Parts bin** in the Chop Shop and inventory starts empty: pick a part type (or click a slot on the gun) to see parts. The "All" filter is gone.
  - **Factory-fit feedback**: same-brand parts on the gun get a gold frame; bolting one on plays a chime, flashes the slot and pops "Factory fit ×1.5". Unlocking a set bonus plays a fanfare and says which one.
  - **Doc Stitches** no longer heals you for free when you arrive at the Hideout.
  - **Gun rarity comes from its parts** (see Gear treadmill). The body's hidden rarity and its +8% damage per step are gone.
- **v9 (the "huge update", 3 Dec 2026)**:
  - **Bigger map** (4400 px, was 3200) with **walk-in buildings**: walls stop bullets and movement, roofs hide the inside until you walk in, and lockers and boxes inside hold small rewards.
  - **Fog of war** on a bigger minimap, and the **portal is hidden**: no arrow; it shows on the minimap once you've seen it.
  - **Stage crates**: no fence stalls, no health vendors, no paid crates. At most **2 gun boxes per stage, both free** (one usually inside a building). A few **breakable** ammo and health crates (shoot or dash into them).
  - **Optional missions** (2–3 per stage, shown only once discovered): bounty beacon, uplink to hold, scav den to destroy.
  - **Smarter enemies**: shooters use cover or push in, berserker scavs rush, the square robot (bruiser) keeps its distance, shoots slowly and tackles when you close in. Enemies path through doors and around buildings.
  - **Health bars by layer**: red flesh, yellow armor (robots), blue shield. Armored bosses now get a yellow bar too.
  - **Cursed parts**: a new rarity, as rare as legendaries. Erratic stats that reshuffle every few seconds, one chaotic effect, and they never come off.
  - **Hideout**: two fence stalls (Nico's parts, Lady Lux's guns) with paid restocks; the Chop Shop back room is gone; Madame Violet sells gems for gold.
  - "NO AMMO" only appears when you pull the trigger (or press R) with nothing left.
- **v8 (playtest notes, 3 Dec 2026)**:
  - Fixed: holding the mouse to shoot no longer selects the page like an image (no text selection, dragging or double-click select on the game).
  - **No ammo in stages.** Enemies and bosses never drop ammo, and stages have no Ammo Cache crates. Ammo comes only from Boomtown Ammo in the Hideout. The anti-softlock box (when every gun is completely dry) stays.
  - **No focus tax.** Gem upgrades cost the same whichever brand or gun type you tune. Focusing on one or two is still the smart play because gems are scarce and perks wait at ranks 3 and 5, but nothing punishes spreading out.
  - Part cards in the inventory, the Chop Shop and the lockup share one clean layout: image, rarity color on the left, name, brand · part type. Stats left the cards; hovering a part previews the change in the gun's stats sheet (green/red) with a one-line note.
  - Store menus are centered (Doc Stitches, Boomtown Ammo, Madame Violet).
- **v7 (3 Dec 2026)**:
  - The shop screen between stages is now **the Hideout**, a walkable area with stores, a test range, a lockup and a van.
  - New currency: **gems**, spent on **focus upgrades** for brands and gun types.
  - Each store has an owner, look, voice and color.
- **v6.3 (2 Dec 2026)**: removed every mention of other games from the game's text (starter screen, How it works, Ammo Dump), the code comments and the README. Inspirations and sources stay in this design doc only.
- **v6.2 (2 Dec 2026)**: the health and ammo options are gone. Every run uses Hearts and Limited ammo; the starter screen just says so in one line. (The Classic health and Unlimited ammo code paths are still in the source but can't be selected.)
- **v6.1 (2 Dec 2026)**: new players start on Hearts + Limited ammo (the hard mode); Unlimited ammo is now the easier option. Enemy ammo drops are rarer: 30% chance per kill when your current type is full, up to 60% when it's empty (was 50% to 90%).
- **v6 (playtest notes #5, 2 Dec 2026)**:
  - Fixed: element chips only come from brands that accept them (no more Blastwerk or Gravewood chips). Barrels and accessories only come from brands that make that weapon type.
  - Fixed: holding fire through a reload no longer fires the banked shots in a burst afterwards.
  - Parts bin lists parts that fit the selected gun and match its brand first, then other brands, then parts that don't fit, with group headers.
  - All legendaries reworked so each does something no normal gun can (18 in total).
  - Run objective: beat the Kingpin on stage 6 to win, then optionally keep going (endless).
  - Three new bosses: the Assembler, the Hound Mother and the Kingpin (final).
  - WANTED bounty target on every stage.
- **v5 (playtest notes #4, 2 Dec 2026)**:
  - Every part action in the Chop Shop takes two clicks: the card or slot turns into CONFIRM Xg / CANCEL.
  - Gold spent or earned pops as "−Xg" / "+Xg" next to the gold counter. This covers shop purchases, scrapping, and chests and fence stalls in the stage.
  - The whole Chop Shop fits one screen with no page scroll.
  - Parts bolted to other guns get a "Move from X → Y · Ng" button. Clicking the card itself jumps to the gun it's on.
- **v4 (playtest notes #3, 2 Dec 2026)**:
  - Heart containers only for a flawless boss fight (Enter the Gungeon Master Round rule), with a live "flawless" tracker.
  - Toasts now show in every screen (shop errors were invisible).
  - Clear "Bin full" feedback on unbolting.
  - Part color stripe = rarity only, brand written as text.
  - Chop Shop split into places (Workbench / Black Market / Medic / Ammo Dump).
  - The parts bin also lists parts bolted to your other guns, with move-and-swap.
  - Unbolt fee scales with coeff^0.5 instead of coeff^1.25.
  - Parts Box removed and other sources trimmed, so parts mainly come from stripping guns.
  - Optional **Limited ammo (hard)** mode.
- **v3**: Risk of Rain 2 difficulty/economy formulas; enemy level + Borderlands gear treadmill; XP removed; BL2 drop odds; smarter enemies and armed scavs; Hearts health; stash 2.
- **v2**: spawns stop after boss; E to take / hold E to equip; storage limits; paid unbolting; BL2 compare cards; gun drag-and-drop; elemental elite affixes; boomer chain reactions.
- **v1**: first playable.

## Difficulty, levels and economy (Risk of Rain 2 formulas)
Source: Risk of Rain 2 wiki, "Difficulty" page (riskofrain2.wiki.gg/wiki/Difficulty).
- **coeff** = (1 + minutes × 0.1012) × 1.15^stagesCompleted (solo, Rainstorm).
- **Enemy level** = 1 + (coeff − 1) / 0.33, shown on the HUD.
- **Stage crates are free (v9).** Gold is spent only at the Hideout (prices = base × coeff^1.25). Each stage has 2 gun boxes: a Gun Crate (70% inside a building) and a Brand Locker (85%) or Black Market Case (15%). There are no fence stalls, health vendors or parts boxes in stages.
- **Enemy gold** = 2 × coeff × monsterValue × 1.4 (× 1.5 since v18).
- **The HUD strip (v18)**: 90 px per coeff unit (one tier), a notch every 0.33 coeff (one enemy level), the marker 66 px from the left. Time scrolls it; a stage change (× 1.15) animates over ~1 s with a glow and a "+15%" pop. In RoR2 terms: coeff jumps 15% on entering a new environment, and because the time term sits inside that multiplier, the bar also fills 15% faster afterwards.
- **Director (v10, waves)**: base = 0.34 × coeff × (1 + stageTime/300) credits/s. Alive cap = clamp(9 + 6 × (coeff − 1), 9, 40) since v18 (v16–v17: 12 + 8 × (coeff − 1), max 48; before: 60), and since v17 every spawner (boss adds, missions, WANTED, packs) stays under it; credits bank to 10 + 6 × coeff while capped, and elite chance rises 2%/s capped (max +20%); stops once the portal opens; during the boss it's a steady 45% of base.
  - **Calm** (24–34 s; the first one 16–24 s on stage 1, 12–20 s later; v18): a trickle at 5% of base (10% before v18).
  - **Wave**: a budget of (7 + 1.2 × min(wave #, 6)) × coeff × (1 + stageTime/420) credits × waveScale (0.5 on Easy up to 1 by Very Hard, v13) × 0.7 (v18), spent over ~6 s. Enemies come from one direction (±37°), and from wave 2 on, 30% of waves also come from a second side.
  - **Fight**: no spawns until 85% of that wave is dead (or 45 s pass).
  - **Clear** (28–38 s, v18; was 18–28): no spawns at all, time to explore. Then back to calm.
  - **Stragglers lose interest (v18)**: during calm and clear (not during a boss), an enemy > 1100 px away and off-screen goes idle and wanders within ~150 px at 30% speed. It wakes when you're within 700 px, when it's hit, or when the next wave starts. Mission enemies and the WANTED target never idle.
  - **Regular enemies (v18)**: health × 1.2 and gold × 1.5 on top of the formulas here (bosses, the WANTED target and the scav den are sized separately).
  - Nothing on screen announces the phases. In a test where everything near you dies within seconds, 5 minutes of stage 1 spawns ~135 enemies (the old steady stream: ~200); real fights take longer, so fewer.
- Chop Shop market, expansions, medic, ammo and scrap value scale with coeff^1.25.
- **Unbolt fees scale with coeff^0.5** (stage 5 ≈ ×2.2 vs crates ≈ ×7).

## Gun rarity (v10)
- A gun's rarity comes only from its parts: whatever rarity most parts share, ties round up (4 rare + 2 common = rare). A cursed part makes it cursed; otherwise a legendary part makes it legendary. No parts = common. It changes live as you swap parts.
- The body has no rarity of its own, and the old hidden +8% damage per body rarity step is gone.
- Dropped guns roll a rarity and build their parts around it: 62% at that rarity, 28% one below, 10% two below, so a rare drop shows as rare ~80% of the time.
- Gun cards say why: "Rarity from its parts: 4 Rare · 2 Common".

## Gear treadmill (Borderlands-style)
- Guns drop at the enemy level.
- Weapon damage and enemy health both ×1.13 per level.
- Cards and the HUD flag guns 3+ levels behind in red.
- Parts have no level.

## Where parts come from
- Parts sources:
  - Stripping guns you find (main source).
  - Nico's parts stall in the Hideout (4 parts, restock for gold).
  - Lockers inside buildings (8% chance of a part).
  - Mission rewards (uplink: rare+ gun; scav den: rare+ part and a gun).
  - Enemy drops (50% part / 50% gun).
  - 3 starter parts.
- These give **guns only**:
  - Gun Crates.
  - Brand Lockers (gun of that brand, 75% own-brand parts).
  - Black Market Cases (rare+ gun).
  - Bosses (rare+ gun).

## Drop rates (Borderlands 2 odds)
Sources:
- Gearbox, "Inside the Box: The Borderlands 2 Loot System": Common 89.92%, Uncommon 8.99%, Rare 0.89%, Very Rare 0.09%, Legendary 0.009%.
- BL2 bosses ≈10% dedicated legendary (community data).

Since v9 the last column is "legendary **or cursed**": its weight was doubled and a top roll is split 50/50, so legendaries keep their old odds and cursed parts are exactly as rare.

| Pool | C | U | R | E | L+Cursed | Used by |
|---|---|---|---|---|---|---|
| world | 100 | 10 | 1 | 0.1 | 0.02 | enemy drops (1.5% per kill) |
| crate | 100 | 30 | 6 | 0.8 | 0.06 | Gun Crate, lockers |
| brand | 60 | 30 | 8 | 1.2 | 0.1 | Brand Locker |
| elite | 60 | 30 | 8 | 1 | 0.1 | elites (30% drop), bounty and uplink rewards |
| market | 100 | 40 | 12 | 2 | 0.2 | Nico's and Lady Lux's fence stalls, scav den reward |
| black | 0 | 0 | 100 | 15 | 1.2 | Black Market Case |
| boss | 0 | 0 | 100 | 18 | 0 | boss gun (+5% dedicated legendary, never cursed) |

## Health
- **Hearts** (always on): 3 hearts.
  - A normal hit costs ½ heart.
  - A heavy hit costs 1 heart: elite/bruiser lunges, explosions, rockets, sniper shots, boss contact/charges, Blazing.
  - 1.1 s i-frames, hitstop, push-back.
  - Armor blocks one hit.
- **Heart containers = Enter the Gungeon Master Rounds**. Source: Enter the Gungeon wiki, "Master Round".
  - Earned only by beating a boss without taking any damage during the fight (armor loss counts).
  - The boss bar shows "Flawless so far" / "Hit taken".
  - The Medic also sells one container per shop.
- No free healing (v10): Doc Stitches sells Bandage (1 heart), Armor plate and a heart container.
- In stages (v9): no health vendors. Health crates (2 per stage, break them) drop 1 heart; lockers and boxes sometimes drop ½ heart.
- Heart pickups stay on the ground while you're at full health (v16), so you can come back for them.

## Limited ammo (always on)
- Every run uses limited ammo; there is no option to turn it off.
- **Pools**: Borderlands 2 pools per weapon type, shared by all guns of that type. Source: BL2 wiki (wikiwiki.jp) SDU table.
  - Pistol 200, SMG 360, AR 280, shotgun 80, sniper 48, launcher 12.
  - Capacity upgrades at the Ammo Dump: +100/+180/+140/+20/+12/+3 (BL2/BL3 SDU sizes), max 4 each.
- **Start and reloading**:
  - Start: the starter's type is full, others half.
  - Magazines carry over between stages and when moving guns (no free refills).
  - Reloading draws from the pool; Toss-Co throws lose the rounds left in the magazine.
- **No ammo drops in stages (v8)**: enemies, elites and bosses drop none while your pools are healthy, and there are no Ammo Cache crates.
- **Low-ammo payback (v18)**: when a carried type's fill (reserve + loaded magazines ÷ capacity + magazine sizes) is under 35%, each kill has a chance (0.1 + 0.3 × (1 − fill/0.35), ×2 for elites, max 0.9) to drop ammo of the lowest type (the gun in your hands if it's low too). Size = 1.5 × (enemy health ÷ shot damage) rounds, ±20%, clamped to 0.25–2× that type's normal drop.
- **Supply drop mission (v18)**: half of every pool plus a heart when it opens.
- **v9 scraps of ammo**: 4 breakable ammo crates per stage (1.2 magazines of your current type + 0.6 of another), and lockers and boxes (24% chance of 35–70% of a magazine).
- **Buying ammo**: only at Boomtown Ammo in the Hideout: +25% or Fill (base 60–90g for a full pool × coeff^1.25), and capacity.
- **Anti-softlock**: if every carried gun is empty with an empty pool, a small box (60% of a magazine) appears every 5 s.
- **Bot check** (v8, no stage ammo): a bot that holds fire at the nearest enemy all the time and never switches guns empties its starting pool in about 1–3 minutes, then lives on the anti-softlock box (dry for 90–140 s of the first 4 minutes). A real player who aims, picks up a second gun type and stocks up at Boomtown lasts much longer, but ammo is now a real budget. Knobs if it's too tight: starting reserve, the safety box size, Boomtown prices.

## Workbench (v5 layout; since v11 it's the Hideout inventory, Tab)
- **One screen, no page scroll**, tested at 1920×1080, 1440×900, 1366×768 and 1280×720.
  - A header row holds the title, the place tabs, gold and the Enter-stage button.
  - Only the stash list and the parts bin scroll, inside their own panels, when they hold more than fits.
  - Windows narrower than 1100px or shorter than 600px fall back to a scrolling layout.
- **Workbench**:
  - Left: loadout and stash (drag to rearrange; since v14 dragging is the only way to move guns between loadout, stash and lockup, apart from Equip).
  - Center: the gun on the mat, slot tiles in 4 columns, stats in two compact columns (Element and Est. DPS on full-width rows), and the factory-fit tracker.
  - Right: the parts bin.
- **Two-step actions**: Bolt on, Replace, Unbolt, Move, Strip all and Scrap all open a confirm in place.
  - The card, slot tile or gun card says what will happen, then shows CONFIRM Xg / CANCEL.
  - Clicking anywhere else or pressing Esc cancels.
  - While a confirm is open, the stats and factory-fit panels preview the result.
  - Gold, bin-space and fit checks run on the first click, so a blocked action explains itself with a toast instead of opening a confirm.
- **Gold feedback**: every gold change pops "−Xg" (red) or "+Xg" (green) beside the gold counter, which bumps. This covers the shop, chests and fence stalls in the stage.
- **Parts bin starts empty (v10)**: no "All" filter. Pick a part type (Fits, Barrel, Mag, …) or click a slot on the gun to list parts; click it again to clear. The filter buttons show counts.
- **Factory-fit feedback (v10)**: slot tiles holding a same-brand part get a gold frame. Bolting one on: chime, gold flash, "Factory fit · ×1.5" tag on the tile; if it unlocks a set tier, a fanfare, the tier row lights up and a toast names the bonus.
- **Parts bin order** (v14): loose factory-fit parts → loose parts of other brands → **On other guns** (always listed; parts that fit first) → doesn't fit, each with a header and count. Within a group: rarity first. Before v14, parts on other guns were mixed in behind an "On other guns" filter.
- **Cursed parts (v9)**: slot tile shows "Cursed · stuck" instead of Unbolt; Strip all skips them; a cursed part bolted to another gun shows "stuck on X" and can't be moved; bolting one asks for confirmation with "it never comes off".
- **Parts bin cards** (v8 clean layout, same as the lockup): image, rarity color bar on the left, name in rarity color, "Brand · part type" (brand highlighted when it matches the gun), "on <gun>" for bolted parts, and one action button. No stat lines: hovering a card previews the change in the stats sheet, with a one-line note (legendary effect, why it doesn't fit, or "green and red show what changes"). Slot tiles show image, name and brand only. Buttons:
  - "Bolt on" for an empty slot.
  - "Swap" when the slot is filled (no gold shown since v14).
  - "Move" for parts on other guns (no gold shown since v14; the confirm shows the fee).
  - Parts that don't fit show why and have no button.
  - Sell (was Scrap until v14) sits on loose parts.
- **Bolted parts**:
  - Clicking the card (not the button) selects the gun it's bolted to and flashes that slot. This also works in the in-stage inventory.
  - Moving costs the part's unbolt fee plus the fee for the part it replaces.
  - The replaced part goes onto the donor gun if it fits, otherwise into the bin.
- **Full bin**: red warning bar, Unbolt buttons read "Bin full", and a toast explains why (swapping still works).
- **Back room removed (v9)**: its stock moved to the two fence stalls in the Hideout.
- **Medic** (Hearts only; its tab shows current hearts) and **Ammo Dump** (Limited ammo only).

## The Hideout (v7)
Between stages the portal leads to a walkable hideout instead of a menu. Time and difficulty don't advance there.
- **Arrival:** stock, gem cards and prices refresh once per visit. No free heal (v10).
- **Stores** (walk up and press E; each opens its own screen with the owner's portrait, a quip and its color; Esc or "Back to the hideout" closes it):
  - **The inventory (Tab, v11)** replaces Rusty's Chop Shop: the full workbench with your lockup inside (see Workbench).
  - **Nico's Parts Stall** (teal; Nine-Finger Nico, parts fence, v9): 4 parts, "New stock" reroll (20g × coeff^1.25, flat since v13; it was +1× per reroll this visit), +4 bin slots. His table shows the actual stock, each item in a small pool of its rarity's light (no frames since v13).
  - **Stall screens (v11)**: left = your guns (hands, stash, lockup) as chips, the selected gun's 7 slots and its stats; right = the stock as rarity-framed cards (rare+ glow and pulse) with Buy, plus restock and expansion buttons. Hovering a part previews the change on the selected gun; hovering a gun shows a full compare card. Since v12 the two halves split the full screen width, centered, with a big picture of the selected gun on tall screens.
  - **Lady Lux's Gun Rack** (pink; Lady Lux, gun fence, v9): 3 guns, reroll, +1 stash slot. Prices: parts 25g, guns 50g × rarity (1 / 1.8 / 3.4 / 6.5 / 12, cursed 9) × coeff^1.25. Cards compare against the gun in your hands.
  - **Boomtown Ammo** (yellow; Big Bertha, loud ammo dealer): ammo refills and capacity upgrades.
  - **Doc Stitches' Clinic** (red and white; dark-humor back-alley medic): bandage, armor plate, heart container (one per visit).
  - **Madame Violet's Parlor** (purple tent; mystic gem tuner): spend gems on brand and gun-type upgrades, and **buy gems for gold** (v9): 55g × coeff^1.25, ×1.35 for each gem bought in the same visit.
- **The Upcycler (v14)** (machine on the right side, halfway down, mint; moved there from beside Madame Violet in v14.1): a Parts / Guns toggle, 4 input slots, a result slot and an "Upcycle" button; the right side lists what it accepts (loose parts from the bin and lockup; spare guns from the stash and lockup, never your loadout; no legendary or cursed items), lowest rarity first, with Auto-fill and Clear.
  - **Jackpot (v15)**: 1 in 10 runs go one rarity further (legendary at most), with a gold flash and "JACKPOT!"; the preview mentions the small chance.
  - Result rarity = floor(average rarity of the four) + 1, legendary at most (4 commons → uncommon, 2 epic + 2 common → rare, 4 epics → legendary, never cursed). The result slot previews it as "? <Rarity> part/gun" once 4 are in.
  - The result takes its slot, brand and (barrel/accessory) gun type, or for guns its brand and type, after one of the four, picked at random. Guns come out at the current item level and are rerolled until their parts show the promised rarity.
  - Free. The four are destroyed (a gun's parts go with it). Parts land in the bin (lockup if full), guns in the stash (lockup if full). One click, no confirm: filling the slots is the deliberate step.
- **The floor (v16)**: Drop in the hideout inventory puts a gun or part on the floor at your feet; E picks it up (hold E equips a gun). Since v18 whatever is still on the floor when the van leaves is gone (v16–v17 kept it for the next visit); Wheels' leave prompt counts it.
- **Your lockup** (chest in the middle): stores up to 6 guns and 30 parts that stay at the hideout. Moving things in and out is free. You must keep at least one gun on you. Since v11 the inventory reaches into it directly.
- **The range** (fenced lane on the left): three dummies (flesh, armor, shield) that never die. Each shows live DPS over the last 3 s and total damage, so you can test guns and elements. The shield dummy's shield refills after 2 s without hits. Ammo is free in the hideout (reloads don't use your pools).
- **Rest corner:** couch, fire barrel, string lights. Decoration only.
- **The van** (Wheels): press E twice to leave for the next stage.
- Shopkeepers say a random line in a speech bubble when you walk close. The line changes after each visit to their store.

## Synergies (v15)
- **What**: a gun (any gun, a gun type, a brand, or a brand + type) plus two specific parts (brand + slot). The two parts are from brands other than the gun's, so a synergy competes with factory fit instead of stacking on it. Several can be active on one gun. Enemy guns never get them.
- **Also from data drives (v18)**: the Data drives mission writes one unfound synergy into the book.
- **Found** the moment you own a gun that completes one (checked whenever the inventory renders and twice a second in play): both slots flash, a chime plays, a cyan toast names it, and it's written into the book. Saved in localStorage key `igp.synergies.v1`, so it survives runs and reloads.
- **Look**: synergy parts get a shimmering cyan border and a link icon on their slot (instead of the gold factory-fit frame); the factory-fit panel lists the gun's synergies; gun cards show "Synergy: <name>" (or "???" if you haven't found it); the HUD gun line adds the name. Loose parts (and Nico's stock) that would complete a synergy you already know get the cyan border and "Completes <name>".
- **The book**: a button top left of the inventory ("Synergy book n/24"). Found entries show the recipe and effect (and which of your guns has it); the rest show "???" and a clue that names one part and hints at the other with a brand nickname: junk = Scrapjaw, military = Dravek, precision = Helix, undertaker's = Gravewood, charged = Aetherion, throwers = Toss-Co, LOUD = BLASTWERK, spinning factory = Zavod.
- **The 24** (gun · parts · effect):

  | Synergy | Gun | Parts | Effect |
  |---|---|---|---|
  | Double Helix | BLASTWERK pistol | Aetherion mag + Helix barrel | Each shot becomes 2 strands (65% dmg each) weaving a helix; each strand carries a random element into its explosion |
  | Splinter Rounds | Scrapjaw SMG | Dravek barrel + Zavod mag | First hit splits the bullet into 2 shards (45%) |
  | Static Crit | Dravek | Helix sight + Zavod grip | Crits arc to 2 nearby enemies (40%, shock) |
  | Echo Chamber | Zavod | Aetherion grip + Dravek mag | Every 3rd shot repeats 0.15 s later (70%) |
  | Recycler | Scrapjaw | Toss-Co stock + Aetherion mag | Kills put a round back in the magazine |
  | Opening Statement | Gravewood | Dravek sight + Scrapjaw mag | First shot after a reload: ×3, pierce +3 |
  | Return to Sender | Toss-Co | Zavod sight + Gravewood grip | Thrown guns fly back toward you and blow up again (60%) |
  | Combustion | Aetherion | BLASTWERK sight + Toss-Co grip | Every 3rd element effect you land blows that enemy up (R 100, 2× base) |
  | Laser Focus | Helix | Zavod mag + Gravewood sight | At full accuracy: +50% speed, +25% dmg, pierce +3 |
  | Minefield | shotgun | BLASTWERK stock + Toss-Co mag | Every 4th shot leaves a mine where it lands (R 95, 1.5× shot) |
  | Hound Rounds | SMG | Toss-Co sight + Dravek grip | Bullets home in |
  | Dash Fan | pistol | Toss-Co grip + Helix mag | Dashing fires a ring of 10 bullets (80%) |
  | Phase Rounds | sniper | Helix mag + Aetherion stock | Shots pass through walls and crates |
  | Final Word | AR | Zavod stock + BLASTWERK mag | Last round of the magazine: ×4 and explodes (R 110) |
  | Choke Point | shotgun | Helix grip + Dravek stock | While focusing, pellets fly in a tight line, pierce +1 |
  | Thunder Clap | launcher | Dravek mag + Zavod element chip | Explosions arc to up to 4 enemies (50%, shock) |
  | Wildfire | any | Aetherion chip + Scrapjaw grip | Kills leave a fire patch for 3 s |
  | Shatterpoint | any | Aetherion sight + Gravewood stock | Crit kills burst into 6 cryo shards (40%) |
  | Bank Shot | any | Helix stock + Scrapjaw sight | Bullets bounce off walls and crates up to 2 times |
  | Kickback | any | Gravewood mag + BLASTWERK grip | Finishing a reload: shockwave R 150 (2.5× shot) that shoves enemies |
  | Payday | any | Scrapjaw stock + Gravewood sight | Kills drop 50% more gold |
  | Sawblade | any | Toss-Co chip + BLASTWERK mag | Every 6th shot launches a sawblade (1.6×, cuts through everything, bounces twice) |
  | Overclock | any | Zavod sight + Toss-Co mag | Kills within 2.5 s of each other: +6% fire rate each, up to +30% |
  | Grave Orbit | any | Helix chip + Scrapjaw stock | Kills summon a blade that circles you for 6 s (max 4, 80% dmg per touch) |

- **Balance**: each is worth roughly the 4-part factory-fit tier; the DPS estimate includes a per-synergy factor (×1.0 to ×1.3).
- **Code**: `src/synergy.js` (recipes, detection, effects, book save, drawing); hooks in fireGun, bulletHit, bulletEnd, updateBullets, killEnemy, applyElem, explode, finishReload, dash and the update/render loops.

## Gems and upgrades (v7, focus tax removed in v8)
- **Gem sources:**
  - Elites: 25% chance of 1 gem.
  - WANTED bounty: 2 gems. Other missions: 2 gems (the vault: 3).
  - Bosses: 3 gems (the Kingpin drops 5).
  - Estimate: about 6 gems on stage 1, rising with the elite rate to about 10 on stages 3 to 5, so about 40 a run.
- **Tracks:** 8 brands + 6 gun types, each with ranks 1–6 (1–5 before v13).
  - Every brand rank gives that brand's guns +6% damage plus one secondary stat:
    - Scrapjaw: +8% magazine
    - Dravek: +2% crit chance
    - Helix: 6% tighter spread
    - Gravewood: +12% crit damage
    - Aetherion: +8% element damage
    - Toss-Co: 6% faster reload
    - BLASTWERK: +8% blast radius
    - Zavod: +5% fire rate
  - Every gun-type rank gives +4% damage plus one secondary stat:
    - Pistol: +2% crit chance
    - SMG: +8% magazine
    - AR: +4% fire rate
    - Shotgun: 6% tighter spread
    - Sniper: +15% crit damage
    - Launcher: +8% blast radius
  - **Perks (v12, unique per track):**

    | Track | Rank 3 | Rank 6 (was 5 in v12) |
    |---|---|---|
    | Scrapjaw | Quick Feed: reloads 30% faster | Scrap Bolt: every 8th shot is a heavy bolt (×3 damage, pierces 2) |
    | Dravek Military | Covering Fire: burst hits slow enemies 30% for 1 s | Kill Order: +20% crit chance while focusing |
    | Helix Corp | Steady State: accuracy holds 1.5 s after you stop firing | Perfect Lock: +30% damage at full accuracy |
    | Gravewood & Sons | Quick Hands: reloads 40% faster | Undertaker: crits on enemies under half health deal double |
    | Aetherion | Lingering Charge: element effects last twice as long | Overload: +40% damage to enemies with 2+ elements on them |
    | Toss-Co | Fast Hands: reloads (the new gun) 35% faster | Aftershock: thrown guns blow up again 0.45 s later (70% damage) |
    | BLASTWERK | Shaped Charge: direct hits +50% | Cluster Munitions: explosions scatter 3 bomblets (35% damage) |
    | Zavod | Warm Barrels: spin never drops below half | Endless Belt: at full spin, 1 in 3 shots costs no ammo |
    | Pistol | Double Tap: 1 in 4 shots fires a second bullet | Trick Shot: crits ricochet to the nearest enemy |
    | SMG | Lead Storm: +20% fire rate | Shredder: each hit adds +4% damage taken from you on that enemy (max +40%, resets after 2 s) |
    | Assault Rifle | Trained Eye: 35% tighter spread | Armor Piercing: +1 pierce, +30% vs armor |
    | Shotgun | Buckshot: +2 pellets | Point Blank: +60% damage within 190 px |
    | Sniper | Marksman: +12% crit chance | Overpenetration: shots go through every enemy |
    | Launcher | Big Payload: +35% blast radius | Twin Tubes: 1 in 3 shots fires a second rocket |

    The old generic perks (one fewer part for factory-fit tiers, ×1.75 matching parts, +25% ammo capacity, +15% damage / faster reloads) are gone. Each rank still gives +6% (brand) or +4% (type) damage plus its stat.
- **Cost:** 2/3/4/5/6/7 gems for ranks 1–6 (27 to max a track; v12: 2–6, 20).
- **No focus tax (v8):** every track costs the same. The game nudges you toward 1–2 brands or types implicitly: gems are scarce (~40 a run, 27 to max one track), perks sit at ranks 3 and 6, and the list tags the tracks you already use ("in use").
- **The list (v13 layout, see changelog):** Rank 3 perk, Rank 6 perk, name + per-rank bonus over 6 diamonds, gem price; one click buys. **v12:** two tabs, Brands (8 rows) and Gun types (6 rows). Each row: name, "in use" tag, rank pips; the per-rank bonus; Rank 3 and Rank 5 perks (lit once unlocked); "Rank N · gems" button. Buying takes two clicks. (v11 showed all 14 as tiles on one board; v7–v10 used 3 random cards with a 1-gem redraw.)
- Upgrades apply through the gun's stats, so cards, compare deltas and DPS include them. They never apply to enemies' guns.
- The HUD shows gold and gems together ("480g ◆7", v13). Picking up a gem shows "+1 GEM"; spending pops "−N" by the gem counter.

## Legendary parts (v6)
Each one fits any gun and does something no brand, prefix or normal part can do.

| Slot | Legendary | Effect |
|---|---|---|
| Barrel | Homecoming | Shots fly out, stop and fly back to you, hitting everything on both trips |
| Barrel | Saturn Ring | Shots spiral around you in a widening ring |
| Barrel | Backdoor | Shots come out of portals around the crosshair and close in on it |
| Magazine | Ouroboros Coil | Never consumes ammo, never reloads (−15% damage) |
| Magazine | Rewind Mag | Reloading replays the whole magazine as ghost bullets (80% damage) from where each shot was fired |
| Magazine | Event Horizon | The last round of every magazine is a black hole: pulls enemies in for 2.2 s, damages the core, then collapses in an explosion (−20% magazine size) |
| Grip | Puppeteer Grip | Kills have a 35% chance to rise as a ghost ally for 8 s (max 8) |
| Grip | Mirror Grip | Every shot is mirrored straight behind you |
| Sight | Reaper Sight | Hitting an enemy at ≤25% health kills it (bosses ≤8%); a purple mark shows who is in range |
| Sight | Third Eye | A floating eye fires a copy of every shot (50% of the shot's damage) at the nearest enemy |
| Sight | Chrono Scope | Focusing slows enemies and their bullets to 30% speed; 3 s meter, refills in 7 s |
| Stock | Scorched Earth | You leave a 3 s trail of your gun's element (fire if none) that deals 35% of the gun's DPS to enemies on it |
| Stock | Smoke & Mirrors | Dashing leaves a decoy (max 2) that nearby enemies attack instead of you; it explodes after 3 s |
| Accessory | Fractal Module | Shots split in two three times in flight (once for shotguns), 62% damage per split |
| Accessory | Lucky Charm | Double gold from kills, elites always drop loot |
| Accessory | Akimbo Bracket | Your next loadout gun fires from your other hand with its own fire rate, ammo and reload |
| Element | Prism Chip | Cycles Fire, Shock, Corrosive, Cryo and Slag every shot |
| Element | Plague Chip | Element effects jump to the nearest unaffected enemy every second (each enemy passes it on twice, up to 6 jumps deep) |

Removed in v6 (they overlapped with brands or plain stats): Twin Fang, Railspike, Dead Man's Mag, Leech Grip, Hair Trigger, Hunter's Eye, Overclock Optic, Carom Stock, Momentum Brace, MIRV Module, Chain Reactor.

## Run objective, bosses and bounties (v6)
- **Goal**: 6 stages. Stage 6 (Kingpin's Vault) holds the final boss. Beating him shows a victory screen with run stats and your best gun, plus "Keep going (endless)": stages continue, and the boss order loops with the Kingpin every 6th stage.
- **Boss health** is doubled since v11 (base × level scaling × (1 + 0.15 per stage) × 2), shields too.
- **Boss order**:
  1. The Scrap King
  2. Warden Unit-9
  3. **The Assembler** (new)
  4. The Fence
  5. **The Hound Mother** (new)
  6. **The Kingpin** (new, final)
- **The Assembler** carries a real generated rare gun and fires it the way that weapon type works (pistol taps, SMG spray, AR stream, shotgun fans, sniper laser then slug, homing rockets). At 66% and 33% health it rebuilds into a new gun of a different type, throwing a ring of parts. It drops the gun it was using when it dies.
- **The Hound Mother** burrows and tunnels toward you, then erupts with a ring of bullets (red warning circle first). She also lobs acid that leaves damaging pools for 5 s, and calls in a rat pack before pouncing twice.
- **The Kingpin** has three phases:
  - Phase 1: shotgun volleys, armed goons and gun bombs.
  - Phase 2 (66% health): a bodyguard shield worth 22% of his health, plus spirals, rockets and charges.
  - Phase 3 (33% health): a gold rush of coin rings, blinks and 2 elite bodyguards.
  - He drops 2 black-market guns.
- Boss phase changes interrupt the current attack, so damage bursts can't skip a phase.
- **WANTED** (v9: only via the bounty beacon mission): a named elite (bruiser, gunner, armed scav or shieldbot) arrives 2.5 s after you press the beacon, 620–880 px away, and comes straight for you.
  - Health = this stage's boss health × clamp(0.4 + 0.02 × (coeff − 1), 0.4, 0.5) (v18; v17 used 0.33 + 0.03 per step); shielded kinds put 35% of it in shield. (v13–v16: elite health × 1.6 on Easy to × 4 by Very Hard; always × 4 before.) It has a gold crown and name tag, a gold off-screen arrow and a minimap marker.
  - It only arrives when there's room under the enemy cap (v17).
  - Bounty: 70g × coeff^1.25, a rare-or-better gun (elite pool) and a black-market-pool part.
  - Bounties collected appear on the end screens.

## The stage world (v9)
- **Size**: 4400 × 4400 (was 3200), ~74 props, 6–7 buildings.
- **Buildings**: 380–560 × 300–430 px, 18 px walls, 1–2 doors (104 px gaps), a shelf and a table inside (cover), 2–4 lockers/boxes. Styles: warehouse, diner, garage, office.
  - Walls block players, enemies and both sides' bullets. Roofs cover the inside and fade out when you walk in; the building you're in has no roof.
  - Lockers and boxes (press E): ½ heart, ammo (35–70% of a magazine), a gem, a part (lockers only) or 6–16g × coeff^1.25 (×1.4 for lockers). Can't be opened through a wall.
  - **Weights by need (v17)**: hp = how hurt you are (0–1), ammo = how empty your emptiest pool is, full = how close both are to full. Heal 0.12 × (0.15 + 4 × hp); ammo 0.24 × (0.3 + 3 × ammo), 75% of it for the emptiest type; gem 0.06 (lockers) or 0.04 (boxes), × (0.5 + 1.5 × full); part 0.08 × (0.6 + 0.8 × full), lockers only; gold 0.5 × (0.6 + 0.8 × full). (v9–v16: flat 4–6% gem, 8% part, 24% ammo, 12% heart.)
- **Supply crates**: 4 ammo + 2 health per stage, out in the open. Shooting, explosions or dashing into one breaks it. They don't block line of sight.
- **Fog of war**: 110 px cells, revealed within ~85% of half the screen diagonal (420–900 px). The minimap (180 px) shows only revealed ground, props, buildings, crates and found missions; enemies show within 900 px.
- **Hidden portal**: 1350–2000 px from the start, no off-screen arrow. It's "found" when it's on screen or within 520 px; then it appears on the minimap (toast).

## Optional missions (v9)
- 2 (35%) or 3 (65%) per stage, drawn from 6 kinds since v18 (3 before), one of each at most, ≥ 800 px from the start and ≥ 1000 px apart.
- Hidden until discovered (on screen or within 560 px). Then a toast and a line in the **Missions** panel under the hearts; a diamond marks it on the minimap.
- **Bounty beacon**: an antenna with a blinking button. Press E to call the WANTED target (see bounties). Reward: 70g × coeff^1.25, 2 gems, rare+ elite gun, market-pool part.
- **Uplink**: a 247 px ring around a pylon (190 until v19). Standing inside charges it in 38 s; outside it drains (1/180 per s since v19, 1/90 before). Every 5.5–7.5 s a wave of 2–5 enemies arrives from 650–800 px, only as many as fit under the enemy cap (v17). Reward: rare+ elite gun, 2 gems, 60g × coeff^1.25.
- **Scav den**: an armored shack (5× bruiser health, yellow bar) that spawns 1–2 scavs/rats/gunners every 4–5.5 s while you're within 1150 px (max 6 alive, and never over the enemy cap since v17). Reward: rare+ market part, a crate gun, 2 gems, 60g × coeff^1.25.
- **Supply drop (v18)**: a red flare with a field radio. E calls it in; 3 s later a crate parachutes onto the flare (landing shoves nearby enemies away). It unlocks over 40 s while waves of 2–6 (bigger on later stages; from 620–780 px, every 6–8 s, under the cap) come for it. Since v19, half of each of its own waves (every other enemy spawned) targets the crate, unless you're within 150 px of that enemy; the rest of the wave and every other enemy hunt you (stray shots can still hit the crate). In v18 the whole wave went for it, plus any enemy within 420 px closer to the crate than to you. The crate has 60 hit points (30 in v18): an enemy bullet costs 1 (heavy 2), a melee hit 1 (heavy 2), a blast nearby 2. At 0 it's smashed (mission lost, a magazine or two of ammo spills). Opened: half of every ammo pool, 1 heart, 2 gems, a rare-or-better gun (elite pool), 60g × coeff^1.25.
- **Data drives (v18)**: a terminal, plus 4 drives on the floors of 4 different buildings (they glow; roofs hide them until you walk in). Finding the terminal (or picking up a drive) shows the drives on the minimap. Walk over a drive to take it. With all 4, E at the terminal uploads them in 5 s. Reward: 2 gems, 60g × coeff^1.25, a rare-or-better part (market pool), and **a fence's ledger**: one synergy you haven't found is written into your book (saved), recipe and all; if you know them all, a gem instead.
- **Vault (v18, reworked in v19)**: a steel safe. E starts cracking: 60 s on the clock and the alarm sounds, calling 2–6 rushers at you every 6.5–8 s (under the cap). A panel opens beside you (right of the screen centre; above the gun panel on narrow screens) with three locks in a row, picked at random from four, never the same one twice:
  - **Wires**: 4 coloured plugs on the left, 4 sockets on the right in a different order; each colour also has a shape (●▲■◆), so it works without colour. Drag a plug to its socket, or click the plug and then the socket. A wrong socket is a mistake.
  - **Code**: a 4-digit code shows for 2.2 s, then you type it on the keypad (or the number keys). A wrong digit is a mistake and shows a new code.
  - **Order**: 8 buttons numbered 1–8 in a shuffled grid; press them in order. A wrong one is a mistake and starts the count again.
  - **Dial**: the old needle, inside the panel: click the dial or press E while the needle is in the green, twice (after a hit the needle speeds up 30% and the window shrinks 20%).
  - A mistake costs 12 s and the next alarm wave comes at once (five mistakes = lockdown). The panel never pauses the game: clicks on it never fire, clicks outside it still shoot, and walking more than 190 px away closes it while the clock keeps going (E at the vault reopens it; above the vault a clock and three lights show progress). Esc, Tab and the Hideout hide it.
  - Three locks open it: 3 gems, 180g × coeff^1.25 in total, a black-market gun and a rare-or-better part. Time out and it locks down (mission lost).
- **Ideas not built yet**: fleeing courier, sniper nest, cursed shrine, challenge shrine, ambush room, armored convoy.

## Playtest notes (v17 bot)
A bot (test/playtest.py) played full runs on random starters. It explores toward fog, fights at each gun's effective range, dashes away from threats, opens every locker and crate, goes for ammo crates when low, and heads for the portal after 200 s or when dry. In the Hideout it buys health and ammo, bolts on parts by DPS, upcycles, sells and buys ranks. It dodges far worse than a person, so hits taken are pessimistic; time, kills, ammo and gold are the useful numbers.
- **Real 3 hearts**: died on stage 1 at ~4 min (5 hits, 75 kills, 68% explored).
- **10 hearts** (3 runs): all died on stage 1; dry for 127–247 s of each stage; 67–190 enemies spawned in 5–8 min; fighting ~80–90% of stage time.
- **100 hearts**: best run beat the stage 1 boss in 65 s (147 kills, 155 spawned, DPS 94 → 118) and died on stage 2 after 127 hits (peak 29 alive, 14 on average). Hideout: 7 installs, 2 ranks; 400g on healing, 262g on ammo, 41g left.
- **Invincible run**: stage 1 in 197 s (59 kills, boss 31 s), stage 2 in 214 s (60 kills, boss 83 s); stage 3 turned into an hour-long dry fight it couldn't leave (peak 51 alive with a cap of 48, which exposed the pack overflow fixed in v17).
- **Takeaways**: ammo is the tightest budget (the bot lived on the safety box for minutes); stages longer than ~4 minutes become nonstop fighting; most gold goes to healing and ammo, little to parts; synergies are almost never completed by chance (1 in all runs); stage 2+ bosses take 1–1.5 min at typical DPS.
- **Mission ideas** (Supply drop, Data drives and Vault were built in v18; the rest are not): **Supply drop** (a crate lands; defend it while it unlocks), **Courier** (a fast scav with a loot bag runs for the map edge), **Vault** (crack a safe in 3 timed steps while the alarm calls waves), **Data drives** (4 drives scattered across buildings, deliver to a terminal), **Sniper nest** (a rooftop sniper pins an area until you get inside), **Cursed shrine** (take a curse on one gun for a legendary-pool reward), **Challenge shrine** (kill 25 in 30 s), **Ambush room** (a building locks its doors and fills with enemies), **Armored convoy** (a slow armored truck crosses the map; break it before it leaves).

### v18 check (invincible bot, 2 stages, 4 runs each, same starters)
- **Before v18**: 3 of 4 runs ran dry and stayed stuck for an hour (stage 1 or 2), never finishing stage 2; dry for 30–40 minutes of that hour.
- **v18**: 3 of 4 runs finished both stages; dry time on finished stages 0–23 s. One run still got stuck dry on stage 2 (the bot is a poor shot: up to 16 rounds per kill).
- The bot's own fight/quiet split barely moved, because it hunts down every enemy on the map, idle stragglers included. The director-only numbers in the changelog are the cleaner measure.

## Online co-op (in progress)
Plan, decisions and costs: the walkthrough doc (https://claude.ai/artifact/8tw8Do6mS1dGbrJcrqgr7Q) and the handbook's "Plans in progress". The multiplayer chat keeps working notes in `docs/notes-multiplayer.md` on the `multiplayer` branch; this section summarises what is merged.
- **Step 1, merged 12 Dec 2026: connection test.**
  - **Rooms** (`worker.js`, class `Room`): one Cloudflare Durable Object per room at `wss://seb.how/igp/room/<CODE>`, inside the game's own Worker. It only introduces browsers (WebRTC signaling), hibernates between messages and stores nothing. Codes: 5 characters from 32 (no I, O, 0, 1). Limits: same-site pages only, 8 sockets, 16 KB per message, 240 messages a minute. A guest leaves the room once its direct link opens.
  - **Browser side** (`src/net.js`): direct links only (Cloudflare STUN, no relay, per Seb), two data channels per link (unreliable for inputs and snapshots, reliable for events), ping, loss and data-rate stats, fake delay and loss, and a Web Worker clock for a host in a background tab (untested in a real hidden tab).
  - **Test page** (`src/nettest.*` → `public/igp/nettest/`): up to 4 players with prediction, smoothing and shots as events; hits decided by host or shooter; Copy results for reporting back. Tests: `test/net.py`, 35 checks against `wrangler dev` (needs wrangler, so it runs in the multiplayer chat's workspace, not the main chat's).
  - **Measured on one computer:** guest → host 3–4.5 KB/s; host → each guest 6 KB/s with 10 enemies, 8.5 KB/s with 20; host upload with 3 guests and 20 enemies about 25 KB/s.
  - **Branch previews:** `wrangler.jsonc` declares the room binding again in a `previews` block, so branch previews get their own rooms.
  - **Review notes (main chat):** on a guest's screen, a few values from the host (player colour, kill and ping numbers) go into the page without escaping; harmless among friends, but the real game in step 3 must treat everything from another player as untrusted. The same-site check stops other websites, not scripts; anyone flooding rooms could use up the free 100,000 requests a day, which only stops new rooms until midnight UTC (no bill on the free plan).
- **Step 2, rounds 1 and 2, merged 12 Dec 2026 (v20).** How it works: each player is one object (`mkPlayer`, `G.players`, `ME` = the player at this keyboard). `P` means "the player in hand"; `asPlayer(p, fn)` runs code with `p` in hand, and the old per-player fields on `G` (`G.loadout`, `G.gold`, ... `PLAYER_KEYS`) forward to `P`'s own, so the ~470 old references work for any player unchanged. Bullets remember their owner (`b.own`), so kills and effects go to the right player. Co-op code lives in `src/coop.js` (downed and revive, targeting, bots, spawn anchor, camera). Full notes: `docs/notes-multiplayer.md`. Tests: `test/mp1.py` (17), `test/mp2.py` (25), `test/solo_same.py` (solo identical to the previous build), `test/suites.sh` (everything, one line each).
  - **Decisions to confirm (made by the multiplayer chat, each close to Seb's choices and easy to change):** fog of war per player; hit-pause and screen shake only for the player hit or firing; a revive gives 1 heart plus 2 s of invulnerability, and letting go of E drains the progress at twice the speed; out players come back at the Hideout with 1 heart; "whoever hurt it" lasts 4 s within 900 px; bots can be added any time (real players only at the start or the Hideout); holding E to revive doesn't stop you shooting.
  - **Review notes (main chat):** gun stats are cached per gun and now also per player in hand, so in co-op armed enemies switching targets recompute their gun stats more often; measure it once 4 players run. Still on the local player only, for later rounds: missions (discovery, uplink ring, drives, vault), the WANTED target, game-over screens.
- **First friend test (12 Dec 2026, night):** the two homes couldn't link directly (a strict network on one side). Decision: add the Cloudflare TURN relay as a fallback (handbook, Plans in progress).
- **Step 2, rounds 3 and 4, merged 12 Dec 2026 (v21).** Code: `src/coop.js` ("menus don't pause co-op", "shared rules": `worldOn`, `inMenu`, `canJoin`, `playerFactor`, `crowd`, `bossPlayers`, `shareGold`, `forLooters`, `dropFor`, `canTake`, `LOOT.mode` = 'personal' or 'first'). Difficulty (checked against the RoR2 wiki): coeff = (1 + 0.3 × (players − 1) + minutes × 0.1012 × players^0.2) × 1.15^stages; enemy level uses coeff minus the player part; the director, enemy cap and mission waves × (players + 1) / 2 (cap still 40 at most: 14 for two players, 23 for four on a fresh run); boss and WANTED health × players standing. Tests: `test/mp3.py` (13), `test/mp4.py` (27).
  - **More decisions to confirm (rounds 3-4):** a player in a menu stands still and can be hit, and the pause menu reads "Menu"; the van leaves when anyone uses it, taking everyone (online will need a ready check); the Hideout floor is shared; personal loot = each player's own roll (one may get a legendary, the other a common); a locker's kind of handout follows the opener's needs; the Assembler's own gun, effect drops and anything a player drops belong to nobody; your ammo and hearts wait for you while you're down; a bot joining in the Hideout starts with 0 gold and gems; the data drives give the recipe the fewest of you have when someone already knows all the others.
  - **Balance to watch (multiplayer chat's note):** everyone gets every kill's gold and there are more enemies, so each co-op player ends up richer than in solo. Risk of Rain 2 adds chests per extra player instead, which doesn't fit our two free gun boxes; check it when we play.
- **Relay, merged 12 Dec 2026 (not a game version):** `POST seb.how/igp/relay` hands out Cloudflare TURN passwords (4 hours, only to seb.how pages, at most 20 a minute per address); browsers still try a direct link first and use the relay only when that fails (the test page's Link column then says Relay; `?relay=force` uses only the relay, to check it). The TURN key is two Worker secrets (`TURN_KEY_ID`, `TURN_KEY_API_TOKEN`), production only; until Seb adds them, players connect directly or not at all. Review note (main chat): a script can pretend to be a seb.how page and borrow relay passwords (20 a minute per address); acceptable at friends scale, and the $5 Cloudflare billing alert would flag real cost.
- **Relay live, 12 Dec 2026 12:05:** Seb added the TURN key; the main chat checked `?relay=force` with two tabs in Seb's Chrome: Link "Relay", ping 123 ms, 0% lost, 3.5 KB/s up and 5.6 KB/s down for the guest. The host's tab was in the background the whole time and the game kept running (the Web Worker clock works).
- **Next:** Seb tests with the friend; then step 3 (online play), when Seb says go. Brief below.

### Step 3 brief (draft by the main chat, 12 Dec 2026; waiting for Seb's go)
- **Goal:** real online co-op on seb.how/igp for 2-4 players. The host's browser runs the game; friends' browsers send their inputs and draw what the host sends. Done when Seb and at least one friend finish a run online from two homes (six stages or a game over) and every suite still passes.
- **Already decided:** Seb's decisions table (walkthrough doc) and the rules merged in v21; host-authoritative; rooms at seb.how/igp/room/<CODE>; the relay as a fallback (live); about 20 snapshots a second, your own movement predicted, others smoothed, shots sent as events (all tried on the connection test page); joining only at the start or in the Hideout; nothing pauses; if the host leaves, the run ends.
- **Rounds (proposal, each on the `multiplayer` branch, reviewed and merged by the main chat):**
  1. **Lobby and joining:** "Play with friends" on the title screen; the host gets an invite link (`?room=CODE`); friends join at the start or while the group is in the Hideout; names and colours; a ready check before the van leaves.
  2. **The game over the network (the biggest round):** the host sends players, enemies, shots, pickups and loot (with owner tags), missions and effects; guests send inputs and draw; each guest sees their own HUD, fog, minimap and personal drops.
  3. **Menus over the network:** inventory, stalls, gem upgrades and the Upcycler become requests the host checks and applies (each player's own stock, gold and gems).
  4. **Holding up:** a guest who drops can rejoin their seat in the Hideout; the host leaving ends the run with a clear message; the host's tab in the background; Firefox and Safari; everything from other players treated as untrusted (names and colours escaped, numbers checked; from the step 1 review).
- **Not to touch:** solo must stay identical (`test/solo_same.py`); balance stays as it is until played.
- **Decisions Seb needs to make (before or during step 3):**
  - **Who decides hits:** the host (fair, but with delay some shots that looked like hits won't count) or the shooter (always matches what you saw; fine among friends). Multiplayer chat's suggestion: the shooter for players' bullets against enemies, the host for everything else. Best decided after the friend test.
  - **The van:** everyone must be ready (recommended), or anyone can leave and take the group.
  - **A friend joining in the Hideout:** starts with 0 gold and gems, or with the group's lowest amount (recommended, so a latecomer can shop).
  - **Testing rounds with friends before they go live:** branch preview links have no relay (its key is production-only), so a friend who needs the relay can't join a preview. Either add the same two secrets to the Previews Base too (about 2 minutes, recommended), or test each round only after it's merged.
, then step 2 round 3 (menus that don't pause in co-op, the Hideout with several players) and round 4 (Seb's shared rules: gold and gems, personal loot, shared synergy recipe, Risk of Rain 2 player scaling), each reviewed and merged by the main chat.

## Enemies
- Surround and telegraphed lunges; rat hit-and-run; burst-firing gunners and shieldbots; armed scavs fight like their gun; elemental elites; boomer chain reactions.
- **Furniture (v12)**: inside a room, an enemy whose way is blocked by a table or shelf walks around its corners.
- **Line of sight and pathing (v9)**: every ~0.25 s each enemy checks for walls between it and you. If a building is in the way it walks around the corners (shortest path over the 4 corners) or through the nearest door. Shooters only fire with a clear line.
- **Personalities (v9)**:
  - Berserker scavs (22% + 3%/stage, red headband): +25% speed, longer reach, faster wind-ups, half the cooldown, charge straight in.
  - Cover users (55% of gunners and ~50% of armed scavs): pick the nearest big prop 220–360 px from you, hide behind it, lean out when about to fire, duck back.
  - Pushy gunners (the rest, 60%): hold 120–210 px and fire 35% more often.
  - **The square robot (bruiser)**: keeps 240–360 px away, fires a slow heavy shot every 2.8–4 s (elites: 3-shot spread), and tackles (0.6 s wind-up, charge) if you get within ~185 px.
- **Health bar colors**: red = flesh (fire ×1.5), yellow = armor (corrosive ×1.6), blue = shield (shock ×2). Robots (bruiser, shieldbot, Warden, Assembler, Scrap King, Kingpin, scav den) are armor.

## Cursed parts (v9)
- Rarity 6, color #ff2e63, as rare as legendary (see drop rates). Fit any gun.
- Name = curse adjective + slot noun (Possessed Grip, Starving Magazine…). The gun takes the adjective as its prefix unless it has a legendary.
- **Three kinds (v15)**: Restless (reshuffles every 4–9 s), Fickle (reshuffles as a reload starts, so the refill uses the new magazine), Frenzied (reshuffles after every shot; never rolls magazine size or reload speed). Random on creation; the card names it.
- **Erratic stats**: 3–4 stats, each swinging inside a wide range (e.g. damage −45% to +130%, fire rate −50% to +110%, spread −60% to +160%); at least one good and one bad. They reshuffle every 4–9 s ("CURSE SHIFTS"). If the magazine shrinks, the spare rounds go back to the reserve.
- **One curse effect**:
  - Feral: each shot deals 0.1× to 2.4× damage.
  - Wayward: 1 in 6 shots flies in a random direction.
  - Possessed: when you stop shooting, it fires 3-round bursts on its own every 3–6 s at the nearest enemy within 520 px (uses ammo).
  - Starving: each shot uses 2 rounds and hits 60% harder.
  - Jinxed: 1 in 14 shots jams (the rest of the magazine is lost, it reloads).
  - Unhinged: each shot gets a random element (or none), with at least 35% proc chance.
- **Permanent**: once bolted on it can't be unbolted, replaced, moved or stripped. The whole gun can still be scrapped, stashed or stored.

## Gun anatomy and brands
- The body sets brand, type and gimmick; 7 slots; the accessory sets the prefix.
- Factory fit ×1.25 since v16 (×1.4 in v15, ×1.5 before), with 2/4/all set bonuses (numbers trimmed in v16, see changelog). 8 brands.
- Brands only make parts they can use: element chips never come from Blastwerk or Gravewood & Sons (they refuse chips), and barrels and accessories only come from brands that make that weapon type.

## Open questions / next steps
- Tests that sometimes fail only when several suites run at once (they pass alone): v2 hold-E, leg plague, v12 Tossco aftershock. (v9's "bounty beacon" and "parts fence: buy" were test setup flaws, fixed 12 Dec: a full enemy cap made the target wait, and a full bin sends a bought part to the lockup; v9 then ran clean 8 of 8 times under load.) (v18's stragglers and supply checks were made steady in v19.1.)
- Character levels as BL2-style skill points?
- Swap the body (keep parts, change brand)?
- Blanks or an active ability as a Hearts-mode panic button?
- Stage variety, shields/grenade mods, meta-progression.
- Endless-mode scaling past stage 6 is untested beyond a few stages.
- **Mixed builds (Seb, 9 Dec 2026; done in v15 as Synergies)**: full factory-fit bonuses are strong enough that mixing brands never feels worth trying. Options floated: (a) a "mixed" set bonus for 3+ / 5+ different brands on one gun; (b) every part carries a small trait of its brand whatever the body, so mixing stacks different traits; (c) named two-brand combos (2+ parts of each) that you discover by experimenting. Possibly trim the all-6 factory-fit tier alongside.
  - **Seb picked (c), as discoverable synergies with a book** (9 Dec 2026): dozens of specific recipes, e.g. a BLASTWERK pistol + Aetherion magazine + Helix barrel = a helix-DNA pattern of elemental explosives. The parts in an active synergy get a light-blue border instead of the gold factory-fit one. Decided: 24 to start, discoveries carry over between runs, undiscovered entries give clues (built in v15, see Synergies; the border is a shimmering cyan so it doesn't read as the blue Rare color).

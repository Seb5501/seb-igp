# Illegal Gun Parts — Prototype design reference (v8)

Playable prototype: https://claude.ai/artifact/1egW7J9PwjcB6MADBJkBPg (single HTML file, keyboard + mouse).

Hosted: https://seb-igp.vercel.app, deployed automatically by Vercel from the `main` branch of GitHub repo `Seb5501/seb-igp` (game in `index.html`, source in `src/`, build with `python3 build.py`). Naming convention for Seb's projects: `seb-<project>`.

## Changelog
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
- **Crate prices** = base × coeff^1.25, fixed when a stage loads. Bases:
  - Gun Crate 40
  - Brand Locker 60
  - Fence Stall 40
  - Med Vendor 30
  - Black Market Case 180
  - There is no Parts Box.
- **Enemy gold** = 2 × coeff × monsterValue × 1.4.
- **Director**: 0.34 × coeff × (1 + stageTime/300) credits/s, half during the boss, max 60 alive, stops once the portal opens.
- Chop Shop market, expansions, medic, ammo and scrap value scale with coeff^1.25.
- **Unbolt fees scale with coeff^0.5** (stage 5 ≈ ×2.2 vs crates ≈ ×7).

## Gear treadmill (Borderlands-style)
- Guns drop at the enemy level.
- Weapon damage and enemy health both ×1.13 per level.
- Cards and the HUD flag guns 3+ levels behind in red.
- Parts have no level.

## Where parts come from
- Parts sources:
  - Stripping guns you find (main source).
  - Fence Stalls (pick 1 of 3).
  - The Black Market (2 parts + 2 guns per stage).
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

| Pool | C | U | R | E | L | Used by |
|---|---|---|---|---|---|---|
| world | 100 | 10 | 1 | 0.1 | 0.01 | enemy drops (1.5% per kill) |
| crate | 100 | 30 | 6 | 0.8 | 0.03 | Gun Crate, Fence Stall |
| brand | 60 | 30 | 8 | 1.2 | 0.05 | Brand Locker |
| elite | 60 | 30 | 8 | 1 | 0.05 | elites (30% drop) |
| market | 100 | 40 | 12 | 2 | 0.1 | Chop Shop black market |
| black | 0 | 0 | 100 | 15 | 0.6 | Black Market Case |
| boss | 0 | 0 | 100 | 18 | 0 | boss gun (+5% dedicated legendary) |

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
- Chop Shop arrival heals 1 heart; the Medic sells Bandage (1 heart) and Armor plate.

## Limited ammo (always on)
- Every run uses limited ammo; there is no option to turn it off.
- **Pools**: Borderlands 2 pools per weapon type, shared by all guns of that type. Source: BL2 wiki (wikiwiki.jp) SDU table.
  - Pistol 200, SMG 360, AR 280, shotgun 80, sniper 48, launcher 12.
  - Capacity upgrades at the Ammo Dump: +100/+180/+140/+20/+12/+3 (BL2/BL3 SDU sizes), max 4 each.
- **Start and reloading**:
  - Start: the starter's type is full, others half.
  - Magazines carry over between stages and when moving guns (no free refills).
  - Reloading draws from the pool; Toss-Co throws lose the rounds left in the magazine.
- **No ammo in stages (v8)**: enemies, elites and bosses drop none, and there are no Ammo Cache crates. (The drop code is still in the source, unused.)
- **Buying ammo**: only at Boomtown Ammo in the Hideout: +25% or Fill (base 60–90g for a full pool × coeff^1.25), and capacity.
- **Anti-softlock**: if every carried gun is empty with an empty pool, a small box (60% of a magazine) appears every 5 s.
- **Bot check** (v8, no stage ammo): a bot that holds fire at the nearest enemy all the time and never switches guns empties its starting pool in about 1–3 minutes, then lives on the anti-softlock box (dry for 90–140 s of the first 4 minutes). A real player who aims, picks up a second gun type and stocks up at Boomtown lasts much longer, but ammo is now a real budget. Knobs if it's too tight: starting reserve, the safety box size, Boomtown prices.

## Chop Shop / Workbench (v5 layout, now inside Rusty's Chop Shop)
- **One screen, no page scroll**, tested at 1920×1080, 1440×900, 1366×768 and 1280×720.
  - A header row holds the title, the place tabs, gold and the Enter-stage button.
  - Only the stash list and the parts bin scroll, inside their own panels, when they hold more than fits.
  - Windows narrower than 1100px or shorter than 600px fall back to a scrolling layout.
- **Workbench**:
  - Left: loadout and stash (drag to rearrange).
  - Center: the gun on the mat, slot tiles in 4 columns, stats in two compact columns (Element and Est. DPS on full-width rows), and the factory-fit tracker.
  - Right: the parts bin.
- **Two-step actions**: Bolt on, Replace, Unbolt, Move, Strip all and Scrap all open a confirm in place.
  - The card, slot tile or gun card says what will happen, then shows CONFIRM Xg / CANCEL.
  - Clicking anywhere else or pressing Esc cancels.
  - While a confirm is open, the stats and factory-fit panels preview the result.
  - Gold, bin-space and fit checks run on the first click, so a blocked action explains itself with a toast instead of opening a confirm.
- **Gold feedback**: every gold change pops "−Xg" (red) or "+Xg" (green) beside the gold counter, which bumps. This covers the shop, chests and fence stalls in the stage.
- **Parts bin order**: fits the selected gun and same brand (factory fit) → fits, other brands → doesn't fit, each with a header and count. Within a group: rarity, then loose before bolted.
- **Parts bin cards** (v8 clean layout, same as the lockup): image, rarity color bar on the left, name in rarity color, "Brand · part type" (brand highlighted when it matches the gun), "on <gun>" for bolted parts, and one action button. No stat lines: hovering a card previews the change in the stats sheet, with a one-line note (legendary effect, why it doesn't fit, or "green and red show what changes"). Slot tiles show image, name and brand only. Buttons:
  - "Bolt on · free" for an empty slot.
  - "Replace <part> · Ng" when the slot is filled.
  - "Move from <gun> → <selected gun> · Ng" for parts on other guns.
  - Parts that don't fit show why and have no button.
  - Scrap (+Ng) sits on loose parts.
- **Bolted parts**:
  - Clicking the card (not the button) selects the gun it's bolted to and flashes that slot. This also works in the in-stage inventory.
  - Moving costs the part's unbolt fee plus the fee for the part it replaces.
  - The replaced part goes onto the donor gun if it fits, otherwise into the bin.
- **Full bin**: red warning bar, Unbolt buttons read "Bin full", and a toast explains why (swapping still works).
- **Black Market**: one top row (intro, reroll, stash/bin expansions) and 4 cards (2 parts + 2 guns) compared against the selected gun.
- **Medic** (Hearts only; its tab shows current hearts) and **Ammo Dump** (Limited ammo only).

## The Hideout (v7)
Between stages the portal leads to a walkable hideout instead of a menu. Time and difficulty don't advance there.
- **Arrival:** Doc Stitches heals 1 heart. Stock, gem cards and prices refresh once per visit.
- **Stores** (walk up and press E; each opens its own screen with the owner's portrait, a quip and its color; Esc or "Back to the hideout" closes it):
  - **Rusty's Chop Shop** (orange; Rusty, gruff mechanic): the Workbench, plus the **Back room** (the old Black Market: 2 parts + 2 guns, reroll, stash/bin expansions).
  - **Boomtown Ammo** (yellow; Big Bertha, loud ammo dealer): ammo refills and capacity upgrades.
  - **Doc Stitches' Clinic** (red and white; dark-humor back-alley medic): bandage, armor plate, heart container (one per visit).
  - **Madame Violet's Parlor** (purple tent; mystic gem tuner): spend gems on brand and gun-type upgrades.
- **Your lockup** (chest in the middle): stores up to 6 guns and 30 parts that stay at the hideout. Moving things in and out is free. You must keep at least one gun on you.
- **The range** (fenced lane on the left): three dummies (flesh, armor, shield) that never die. Each shows live DPS over the last 3 s and total damage, so you can test guns and elements. The shield dummy's shield refills after 2 s without hits. Ammo is free in the hideout (reloads don't use your pools).
- **Rest corner:** couch, fire barrel, string lights. Decoration only.
- **The van** (Wheels): press E twice to leave for the next stage.
- Shopkeepers say a random line in a speech bubble when you walk close. The line changes after each visit to their store.

## Gems and upgrades (v7, focus tax removed in v8)
- **Gem sources:**
  - Elites: 25% chance of 1 gem.
  - WANTED bounty: 2 gems.
  - Bosses: 3 gems (the Kingpin drops 5).
  - Estimate: about 6 gems on stage 1, rising with the elite rate to about 10 on stages 3 to 5, so about 40 a run.
- **Tracks:** 8 brands + 6 gun types, each with ranks 1–5.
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
  - **Perks:**
    - Brand rank 3: factory-fit tiers need one fewer matching part.
    - Brand rank 5: matching parts boost ×1.75 instead of ×1.5.
    - Type rank 3: +25% ammo capacity for that type.
    - Type rank 5: +15% damage and 20% faster reloads.
- **Cost:** 2/3/4/5/6 gems for ranks 1–5 (20 to max a track).
- **No focus tax (v8):** every track costs the same. The game nudges you toward 1–2 brands or types implicitly: gems are scarce (~40 a run, 20 to max one track), perks sit at ranks 3 and 5, and the cards lean toward what you already use.
- **Cards:** Madame Violet shows 3 cards: one brand, one gun type and one wildcard.
  - Cards lean toward tracks you've already tuned and the guns you own. If you have tuned tracks that aren't maxed, one card is always one of them.
  - Buying one draws 3 new cards. A redraw costs 1 gem.
  - Buying takes two clicks, like the Workbench.
- Upgrades apply through the gun's stats, so cards, compare deltas and DPS include them. They never apply to enemies' guns.
- The HUD shows gems under gold. Picking up a gem shows "+1 GEM"; spending pops "−N" by the gem counter.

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
- **WANTED**: every stage, a named elite (bruiser, gunner, armed scav or shieldbot) appears 18–40 s in.
  - It has ×4 elite health, a gold crown and name tag, a gold off-screen arrow and a minimap marker. The HUD reads "WANTED: name · Ng bounty".
  - It wanders until you get within 650 px or hurt it.
  - Bounty: 70g × coeff^1.25, a rare-or-better gun (elite pool) and a black-market-pool part.
  - Bounties collected appear on the end screens.

## Enemies
Unchanged from v3:
- Surround and telegraphed lunges.
- Bruiser charge lanes; rat hit-and-run.
- Burst-firing gunners and shieldbots.
- Armed scavs (18%+): they fight like their gun and don't drop it.
- Elemental elites; boomer chain reactions.

## Gun anatomy and brands
- The body sets brand, type and gimmick; 7 slots; the accessory sets the prefix.
- Factory fit ×1.5, with 2/4/all set bonuses. 8 brands.
- Brands only make parts they can use: element chips never come from Blastwerk or Gravewood & Sons (they refuse chips), and barrels and accessories only come from brands that make that weapon type.

## Open questions / next steps
- Character levels as BL2-style skill points?
- Swap the body (keep parts, change brand)?
- Blanks or an active ability as a Hearts-mode panic button?
- Stage variety, shields/grenade mods, meta-progression.
- Endless-mode scaling past stage 6 is untested beyond a few stages.

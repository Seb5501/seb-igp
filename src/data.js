// ============================================================
// ILLEGAL GUN PARTS — data tables
// Brands, weapon types, parts, prefixes, legendaries, enemies
// ============================================================

const RAR = [
  { name: 'Common',    color: '#d9d6cc', mult: 1.00, neg: 1.00, w: 58 },
  { name: 'Uncommon',  color: '#5fd35a', mult: 1.25, neg: 0.85, w: 27 },
  { name: 'Rare',      color: '#4f9dff', mult: 1.55, neg: 0.70, w: 11 },
  { name: 'Epic',      color: '#b770ff', mult: 1.90, neg: 0.55, w: 3.4 },
  { name: 'Legendary', color: '#ff9c27', mult: 2.30, neg: 0.40, w: 0.6 },
  { name: 'Cursed',    color: '#ff2e63', mult: 2.30, neg: 1.00, w: 0.6 }, // as rare as legendary; erratic, and it never comes off
];

// Loot pools: rarity weights [common, uncommon, rare, epic, legendary-or-cursed].
// The last weight is doubled and split 50/50 between legendary and cursed in makePart,
// so cursed parts are exactly as rare as legendaries ('world' ≈ 89.9 / 9 / 0.9 / 0.09 / 0.009 / 0.009 %).
const LOOT_POOLS = {
  world:  [100, 10, 1, .1, .02],
  crate:  [100, 30, 6, .8, .06],
  brand:  [60, 30, 8, 1.2, .1],
  elite:  [60, 30, 8, 1, .1],
  market: [100, 40, 12, 2, .2],
  black:  [0, 0, 100, 15, 1.2],
  boss:   [0, 0, 100, 18, 0],
};
const SLOTS = ['barrel', 'mag', 'grip', 'sight', 'stock', 'accessory', 'element'];
const SLOT_NAMES = { barrel: 'Barrel', mag: 'Magazine', grip: 'Grip', sight: 'Sight', stock: 'Stock', accessory: 'Accessory', element: 'Element Chip' };
const SLOT_WEIGHTS = { barrel: 17, mag: 16, grip: 16, sight: 14, stock: 12, accessory: 14, element: 11 };
const FIT = 1.4; // matched-brand part multiplier ("Factory Fit"; 1.5 until v15, trimmed so synergies can compete)

// Base stats for each weapon type (level 1, no parts)
const TYPES = {
  pistol:   { name: 'Pistol',        dmg: 16,  rate: 4.5, mag: 12, reload: 1.1, spread: 3.5, recoil: 1.1, speed: 950,  pellets: 1, pierce: 0, range: 620,  crit: 0,   proc: .14, splash: 0 },
  smg:      { name: 'SMG',           dmg: 8.5, rate: 10,  mag: 30, reload: 1.4, spread: 6,   recoil: .55, speed: 900,  pellets: 1, pierce: 0, range: 540,  crit: 0,   proc: .07, splash: 0 },
  ar:       { name: 'Assault Rifle', dmg: 12,  rate: 7,   mag: 26, reload: 1.8, spread: 3.2, recoil: .6,  speed: 1100, pellets: 1, pierce: 0, range: 760,  crit: 0,   proc: .09, splash: 0 },
  shotgun:  { name: 'Shotgun',       dmg: 7,   rate: 1.5, mag: 6,  reload: 2.0, spread: 15,  recoil: 2,   speed: 820,  pellets: 7, pierce: 0, range: 380,  crit: 0,   proc: .05, splash: 0 },
  sniper:   { name: 'Sniper',        dmg: 72,  rate: 1.1, mag: 5,  reload: 2.1, spread: .6,  recoil: 2.5, speed: 1900, pellets: 1, pierce: 1, range: 1200, crit: .08, proc: .35, splash: 0 },
  launcher: { name: 'Launcher',      dmg: 80,  rate: .8,  mag: 3,  reload: 2.5, spread: 2,   recoil: 2,   speed: 520,  pellets: 1, pierce: 0, range: 900,  crit: 0,   proc: .40, splash: 85 },
};
const TYPE_IDS = Object.keys(TYPES);

// ---------------- BRANDS ----------------
// body: multipliers on the gun's base stats (the brand gimmick lives on the body)
// parts: each brand's signature part for every universal slot [name, mods]
// tiers: brand set bonus at 2 / 4 / full matched parts
const BRANDS = {
  scrapjaw: {
    name: 'Scrapjaw', motto: 'If it fires, it sells.',
    gimmick: 'Massive magazines. Aim is more of a suggestion.',
    col: { main: '#a5532f', dark: '#4f2616', acc: '#e3b446', metal: '#857b6e' },
    types: ['pistol', 'smg', 'ar', 'shotgun', 'launcher'],
    body: { dmg: .95, mag: 1.5, spread: 1.3 },
    models: { pistol: 'Shank', smg: 'Rattletrap', ar: 'Junkrifle', shotgun: 'Gutspreader', launcher: 'Boomstick' },
    parts: {
      barrel: ['Pipe Barrel',  { dmg: .08, rate: .06, spread: .25 }],
      mag:    ['Drum Mag',     { mag: .5, reload: -.12 }],
      grip:   ['Taped Grip',   { mag: .2 }],
      sight:  ['Iron Notch',   { crit: .02, range: .1 }],
      stock:  ['Rebar Stock',  { reload: .1, recoil: .15 }],
    },
    tiers: [['Overstuffed', '+25% magazine size'], ['Scavenger', '15% chance a shot uses no ammo'], ['Junk Avalanche', 'Reloading an empty mag sprays shrapnel all around you']],
  },
  dravek: {
    name: 'Dravek Military', motto: 'Discipline in every burst.',
    gimmick: 'Low recoil. Fires tight 3-round bursts while focusing (right mouse).',
    col: { main: '#727848', dark: '#34371f', acc: '#dccb8c', metal: '#5f625a' },
    types: ['pistol', 'smg', 'ar', 'sniper'],
    body: { recoil: .65 }, burst: true,
    models: { pistol: 'Sidearm', smg: 'Hornet', ar: 'Warden', sniper: 'Longwatch' },
    parts: {
      barrel: ['Heatshield Barrel', { spread: -.2, recoil: -.15, speed: .1 }],
      mag:    ['Service Mag',       { mag: .1, reload: .1 }],
      grip:   ['Combat Grip',       { recoil: -.3 }],
      sight:  ['Red Dot',           { crit: .04, spread: -.1 }],
      stock:  ['Folding Stock',     { recoil: -.25, move: .1 }],
    },
    tiers: [['Drilled', 'Bursts fire +1 round'], ['Steady Hands', '+20% damage while focusing'], ['Full Doctrine', 'Bursts fire even without focusing, +10% fire rate']],
  },
  helix: {
    name: 'Helix Corp', motto: 'Accuracy is a quarterly target.',
    gimmick: 'Reverse recoil: starts wild, gets more accurate the longer you fire.',
    col: { main: '#ebe6d8', dark: '#8d8878', acc: '#f2b705', metal: '#b8bcc3' },
    types: ['pistol', 'smg', 'shotgun', 'sniper'],
    body: { crit: .03 }, converge: true,
    models: { pistol: 'Executive', smg: 'Synergy', shotgun: 'Downsizer', sniper: 'Clearance' },
    parts: {
      barrel: ['Linear Barrel',  { spread: -.25, crit: .03 }],
      mag:    ['Quick-Clip',     { reload: .15, mag: -.05 }],
      grip:   ['Ergo Grip',      { spread: -.2 }],
      sight:  ['Exec Scope',     { crit: .06, critDmg: .25 }],
      stock:  ['Skeleton Stock', { spread: -.1, move: .08 }],
    },
    tiers: [['Calibrated', 'Accuracy converges 2x faster'], ['Leverage', '+25% crit chance at full accuracy'], ['Hostile Takeover', 'At full accuracy, shots ricochet to another enemy']],
  },
  gravewood: {
    name: 'Gravewood & Sons', motto: 'More gun than you deserve.',
    gimmick: 'Fires as fast as you can click. Big damage, big crits. Never elemental.',
    col: { main: '#80502a', dark: '#3c220e', acc: '#d8a64c', metal: '#55524d' },
    types: ['pistol', 'ar', 'shotgun', 'sniper'],
    body: { dmg: 1.35, critDmg: .5, rate: .85 }, noElement: true, fan: true,
    models: { pistol: 'Six-Gun', ar: 'Ranger', shotgun: 'Coachman', sniper: 'Longrifle' },
    parts: {
      barrel: ['Octagon Barrel', { dmg: .22, rate: -.1 }],
      mag:    ['Cylinder',       { dmg: .08, mag: -.15 }],
      grip:   ['Walnut Grip',    { dmg: .12 }],
      sight:  ['Brass Scope',    { critDmg: .6 }],
      stock:  ['Walnut Stock',   { dmg: .06, recoil: -.1 }],
    },
    tiers: [['Fanning', 'Click-firing is even faster'], ['Dead Eye', '+100% crit damage'], ['Last Rites', 'Crit kills refund 2 ammo; shots pierce +1']],
  },
  aetherion: {
    name: 'Aetherion', motto: 'Elegance, weaponized.',
    gimmick: 'Always elemental. Much higher element chance and damage.',
    col: { main: '#22948f', dark: '#0e4043', acc: '#c991ff', metal: '#cfd8e0' },
    types: ['pistol', 'smg', 'shotgun', 'sniper', 'launcher'],
    body: { dmg: .88, elem: 1.6, elemDmg: 1.4 }, alwaysElement: true,
    models: { pistol: 'Aura', smg: 'Flux', shotgun: 'Bloom', sniper: 'Lance', launcher: 'Nova' },
    parts: {
      barrel: ['Coil Barrel', { elem: .35, elemDmg: .15 }],
      mag:    ['Plasma Cell', { elemDmg: .25 }],
      grip:   ['Silk Grip',   { elem: .4 }],
      sight:  ['Halo Sight',  { crit: .03, elem: .15 }],
      stock:  ['Gel Stock',   { elemDmg: .15, move: .05 }],
    },
    tiers: [['Attunement', '+30% element chance'], ['Resonance', 'Elemental damage over time +50%'], ['Cascade', 'Elemental effects spread to 2 nearby enemies']],
  },
  tossco: {
    name: 'Toss-Co', motto: "Don't reload. Replace!",
    gimmick: 'Reloading throws the gun like a grenade. More ammo left = bigger boom.',
    col: { main: '#f07c1e', dark: '#8a3e05', acc: '#f6f2e8', metal: '#cbc5b8' },
    types: ['pistol', 'smg', 'shotgun', 'launcher'],
    body: { dmg: .92, reload: .6 }, toss: true,
    models: { pistol: 'Tosser', smg: 'Spritz', shotgun: 'Bargain Bin', launcher: 'Yeeter' },
    parts: {
      barrel: ['Snap-On Barrel', { reload: .15, dmg: .04 }],
      mag:    ['Refill Pod',     { reload: .3 }],
      grip:   ['Foam Grip',      { reload: .25 }],
      sight:  ['Peep Hole',      { range: .15, crit: .02 }],
      stock:  ['Foam Stock',     { reload: .1, move: .12 }],
    },
    tiers: [['Bulk Order', 'Thrown guns deal +50% damage'], ['Smart Toss', 'Thrown guns seek enemies'], ['Family Pack', 'Thrown guns burst into 3 more guns']],
  },
  blastwerk: {
    name: 'BLASTWERK', motto: 'EXPLOSIONS!!!',
    gimmick: 'Slow rocket rounds that accelerate and EXPLODE. Explosive only.',
    col: { main: '#3d3d46', dark: '#16161a', acc: '#ffcf1a', metal: '#d63b2b' },
    types: ['pistol', 'ar', 'shotgun', 'launcher'],
    body: { dmg: 1.45, rate: .75, mag: .75, speed: .9 }, gyro: true, noElement: true,
    models: { pistol: 'Kaboomer', ar: 'Blasthammer', shotgun: 'Megaboom', launcher: 'Hellbringer' },
    parts: {
      barrel: ['Boom Tube',   { dmg: .2, speed: -.2, splash: .2 }],
      mag:    ['Payload Box', { dmg: .1, mag: -.2 }],
      grip:   ['Fist Grip',   { dmg: .1, recoil: .2 }],
      sight:  ['BOOM Scope',  { splash: .25 }],
      stock:  ['Recoil Pad',  { recoil: -.2, splash: .1 }],
    },
    tiers: [['LOUDER', '+25% explosion radius'], ['BIGGER', '+30% explosion damage'], ['EVERYTHING EXPLODES', 'Enemies you kill explode']],
  },
  zavod: {
    name: 'Zavod', motto: 'Production quota: exceeded.',
    gimmick: 'Barrels spin up: fire rate climbs the longer you hold the trigger.',
    col: { main: '#a8251f', dark: '#4d0f0c', acc: '#eadba8', metal: '#70757a' },
    types: ['pistol', 'ar', 'sniper', 'launcher'],
    body: { mag: 1.25 }, spin: true,
    models: { pistol: 'Comrade', ar: 'Harvester', sniper: 'Lighthouse', launcher: 'Hailstorm' },
    parts: {
      barrel: ['Rotary Barrel', { rate: .2, spread: .1 }],
      mag:    ['Belt Box',      { mag: .3 }],
      grip:   ["Worker's Grip", { rate: .15 }],
      sight:  ['Rangefinder',   { rate: .05, crit: .02 }],
      stock:  ['Factory Stock', { recoil: -.15, rate: .05 }],
    },
    tiers: [['Overtime', 'Spin-up is 2x faster'], ['Five-Year Plan', '+30% max fire rate'], ['Hero of Labor', 'Fully spun: +1 projectile per shot']],
  },
};
const BRAND_IDS = Object.keys(BRANDS);

// ---------------- ACCESSORIES (type-specific, they decide the prefix) ----------------
// [key, prefix, part name, mods, special]
const ACCS = {
  pistol: [
    ['dmg', 'Ferocious', 'Hammer Spur', { dmg: .18 }],
    ['rate', 'Feral', 'Slide Spring', { rate: .18 }],
    ['acc', 'Precise', 'Laser Sight', { spread: -.3 }],
    ['mag', 'Packed', 'Extended Well', { mag: .3 }],
    ['crit', 'Lethal', 'Hollow Tips', { crit: .03, critDmg: .4 }],
    ['bayonet', 'Stabby', 'Bayonet', { dmg: .05 }, 'bayonet'],
    ['reload', 'Nimble', 'Speed Loader', { reload: .3 }],
  ],
  smg: [
    ['dmg', 'Vicious', 'Compensator', { dmg: .16 }],
    ['rate', 'Frenzied', 'Bump Spring', { rate: .2 }],
    ['acc', 'Steady', 'Foregrip', { recoil: -.35, spread: -.1 }],
    ['mag', 'Hoarding', 'Double Feed', { mag: .35 }],
    ['crit', 'Wicked', 'Laser Dot', { crit: .04, critDmg: .25 }],
    ['bayonet', 'Slicing', 'Blade Guard', { dmg: .04 }, 'bayonet'],
    ['elem', 'Infectious', 'Catalyst Rail', { elem: .5, elemDmg: .1 }],
  ],
  ar: [
    ['dmg', 'Brutal', 'Heavy Bolt', { dmg: .16 }],
    ['rate', 'Rampaging', 'Hot Trigger', { rate: .18 }],
    ['acc', 'Disciplined', 'Bipod Rail', { spread: -.3, recoil: -.2 }],
    ['mag', 'Stocked', 'Mag Coupler', { mag: .35 }],
    ['crit', 'Ruthless', 'Match Trigger', { crit: .04, critDmg: .3 }],
    ['bayonet', 'Gutting', 'Bayonet', { dmg: .04 }, 'bayonet'],
    ['nade', 'Grenadier', 'Underbarrel Launcher', { dmg: .03 }, 'grenadier'],
  ],
  shotgun: [
    ['dmg', "Butcher's", 'Choke Tube', { dmg: .15 }],
    ['rate', 'Roaring', 'Pump Slide', { rate: .2 }],
    ['acc', 'Tight', 'Full Choke', { spread: -.35 }],
    ['mag', 'Loaded', 'Shell Holder', { mag: .4 }],
    ['crit', 'Savage', 'Slug Rail', { crit: .03, critDmg: .4 }],
    ['bayonet', 'Gored', 'Bayonet', { dmg: .04 }, 'bayonet'],
    ['pel', 'Scattering', 'Spreader Choke', { pellets: 2, dmg: -.08, spread: .15 }],
  ],
  sniper: [
    ['dmg', 'Execution', 'Heavy Rounds', { dmg: .18 }],
    ['rate', 'Snapping', 'Bolt Kit', { rate: .25 }],
    ['crit', 'Patient', 'Wind Gauge', { crit: .07 }],
    ['mag', 'Ready', 'Stripper Clip', { mag: .3, reload: .15 }],
    ['cdmg', "Assassin's", 'Hollowpoint Kit', { critDmg: .7 }],
    ['pierce', 'Skewering', 'Penetrator Tips', { pierce: 2 }],
    ['bayonet', 'Pointed', 'Bayonet', { dmg: .04 }, 'bayonet'],
  ],
  launcher: [
    ['dmg', 'Devastating', 'Warhead Kit', { dmg: .18 }],
    ['rate', 'Rapid', 'Autoloader', { rate: .25 }],
    ['splash', 'Wide', 'Frag Sleeve', { splash: .35 }],
    ['mag', 'Twin-Load', 'Twin Tube', { mag: .5 }],
    ['home', 'Seeking', 'Guidance Module', { dmg: .03 }, 'homing'],
    ['speed', 'Swift', 'Booster', { speed: .45, dmg: .05 }],
  ],
};

// ---------------- LEGENDARY PARTS (fit any gun) ----------------
// Every legendary does something no brand, prefix or normal part can do.
const LEGENDARIES = [
  { id: 'boomerang', slot: 'barrel',    name: 'Homecoming',      flavor: 'Everything comes back eventually.', desc: 'Shots fly out, stop, and fly back to you, hitting everything on both trips.', mods: { range: .25 } },
  { id: 'halo',      slot: 'barrel',    name: 'Saturn Ring',     flavor: 'Personal space, enforced.',         desc: 'Shots spiral around you in a widening ring instead of flying straight.',   mods: { dmg: .15 } },
  { id: 'wormhole',  slot: 'barrel',    name: 'Backdoor',        flavor: 'Knock knock.',                      desc: 'Shots come out of portals around your crosshair and close in on it.',      mods: { dmg: .1 } },
  { id: 'infinite',  slot: 'mag',       name: 'Ouroboros Coil',  flavor: 'It never ends.',                    desc: 'Never consumes ammo. Never reloads.',                                      mods: { dmg: -.15 } },
  { id: 'rewind',    slot: 'mag',       name: 'Rewind Mag',      flavor: 'Déjà vu, but louder.',              desc: 'Reloading replays every shot of that magazine as ghost bullets, from where you fired them.', mods: { reload: .1 } },
  { id: 'blackhole', slot: 'mag',       name: 'Event Horizon',   flavor: 'Last call.',                        desc: 'The last round in every magazine is a black hole that drags enemies in and crushes them.', mods: { mag: -.2 } },
  { id: 'thrall',    slot: 'grip',      name: 'Puppeteer Grip',  flavor: 'The dead work for me now.',         desc: 'Enemies you kill can rise as ghosts that fight for you for 8 seconds.',    mods: { dmg: .08 } },
  { id: 'mirror',    slot: 'grip',      name: 'Mirror Grip',     flavor: 'Watch your back. It does.',         desc: 'Every shot also fires straight behind you.',                                mods: { rate: .1 } },
  { id: 'execute',   slot: 'sight',     name: 'Reaper Sight',    flavor: 'Your time is up.',                  desc: 'Hitting an enemy at 25% health or less kills it outright (bosses at 8%).', mods: { crit: .04 } },
  { id: 'eye',       slot: 'sight',     name: 'Third Eye',       flavor: 'It sees what you miss.',            desc: 'A floating eye copies every shot at the nearest enemy.',                    mods: { crit: .03 } },
  { id: 'chrono',    slot: 'sight',     name: 'Chrono Scope',    flavor: 'Take your time. Take theirs too.',  desc: 'Focusing (right mouse) slows time for everything but you, while the meter lasts.', mods: { crit: .05 } },
  { id: 'trail',     slot: 'stock',     name: 'Scorched Earth',  flavor: 'Leave a mark.',                     desc: "You leave a trail of your gun's element that hurts enemies who cross it.", mods: { move: .12 } },
  { id: 'decoy',     slot: 'stock',     name: 'Smoke & Mirrors', flavor: 'Not me. Never was.',                desc: 'Dashing leaves a decoy that enemies go after. It explodes after 3 seconds.', mods: { recoil: -.2 } },
  { id: 'fractal',   slot: 'accessory', name: 'Fractal Module',  flavor: 'Infinite regress, finite enemies.', desc: 'Shots split in two in flight, then split again, and again.',               mods: { dmg: .05 } },
  { id: 'lucky',     slot: 'accessory', name: 'Lucky Charm',     flavor: 'Found it on a dead guy. Lucky me.', desc: 'Kills drop double gold. Elites always drop loot.',                         mods: { crit: .03 } },
  { id: 'akimbo',    slot: 'accessory', name: 'Akimbo Bracket',  flavor: 'Two hands. Two guns. No plan.',     desc: 'Your next loadout gun fires alongside this one, with its own fire rate and ammo.', mods: { recoil: -.1 } },
  { id: 'prism',     slot: 'element',   name: 'Prism Chip',      flavor: 'Why choose?',                       desc: 'Cycles Fire, Shock, Corrosive, Cryo, Slag every shot.',                    mods: { elem: .5, elemDmg: .2 } },
  { id: 'plague',    slot: 'element',   name: 'Plague Chip',     flavor: 'Sharing is caring.',                desc: 'Element effects jump from enemy to enemy on their own, spreading through crowds.', mods: { elem: .4, elemDmg: .1 } },
];
const LEG = Object.fromEntries(LEGENDARIES.map(l => [l.id, l]));

// ---------------- ELEMENTS ----------------
// vs: damage multiplier against each health layer
const ELEMENTS = {
  fire:      { name: 'Incendiary', prefix: 'Burning',  color: '#ff6a2b', vs: { flesh: 1.5, armor: .75, shield: .75 }, desc: 'Burns over time. Strong vs flesh.' },
  shock:     { name: 'Shock',      prefix: 'Charged',  color: '#5fb8ff', vs: { flesh: 1, armor: 1, shield: 2 },        desc: 'Arcs to nearby enemies. Shreds shields.' },
  corrosive: { name: 'Corrosive',  prefix: 'Caustic',  color: '#9be32e', vs: { flesh: .8, armor: 1.6, shield: .75 },   desc: 'Melts over time. Strong vs armor.' },
  cryo:      { name: 'Cryo',       prefix: 'Frosty',   color: '#aef0ff', vs: { flesh: 1, armor: 1, shield: 1 },        desc: 'Slows enemies down.' },
  slag:      { name: 'Slag',       prefix: 'Slagged',  color: '#c66bff', vs: { flesh: 1, armor: 1, shield: 1 },        desc: 'Slagged enemies take +50% damage from other sources.' },
  explosive: { name: 'Explosive',  prefix: '',         color: '#ffd23f', vs: { flesh: 1, armor: 1, shield: .9 },       desc: 'Area damage.' },
};
const ELEM_IDS = ['fire', 'shock', 'corrosive', 'cryo', 'slag'];

const STAT_LABEL = {
  dmg: 'Damage', rate: 'Fire Rate', mag: 'Mag Size', reload: 'Reload Speed', spread: 'Spread', recoil: 'Recoil',
  crit: 'Crit Chance', critDmg: 'Crit Damage', speed: 'Bullet Speed', range: 'Range', elem: 'Element Chance',
  elemDmg: 'Element Damage', splash: 'Blast Radius', pellets: 'Pellets', pierce: 'Pierce', move: 'Move Speed',
};
// stats where a negative number is good
const STAT_INVERT = { spread: true, recoil: true };

// ---------------- ENEMIES ----------------
const ENEMIES = {
  scav:    { name: 'Scav',      r: 12, hp: 66,  shield: 0,  speed: 92,  dmg: 10, cost: 1,   gold: 3,  xp: 2, hpType: 'flesh', ai: 'melee',  w: 10, minT: 0,   minStage: 1, col: '#c46a3c' },
  rat:     { name: 'Rat',       r: 8,  hp: 28,  shield: 0,  speed: 150, dmg: 6,  cost: .6,  gold: 2,  xp: 1, hpType: 'flesh', ai: 'melee',  w: 6,  minT: 0,   minStage: 1, col: '#8f7a68' },
  gunner:  { name: 'Gunner',    r: 12, hp: 70,  shield: 60, speed: 80,  dmg: 9,  cost: 2.5, gold: 6,  xp: 4, hpType: 'flesh', ai: 'ranged', w: 4,  minT: 25,  minStage: 1, col: '#5d7088' },
  bruiser: { name: 'Bruiser',   r: 20, hp: 285, shield: 0,  speed: 58,  dmg: 22, cost: 4,   gold: 9,  xp: 6, hpType: 'armor', ai: 'melee',  w: 3,  minT: 50,  minStage: 1, col: '#b5953a' },
  boomer:  { name: 'Boomer',    r: 11, hp: 45,  shield: 0,  speed: 118, dmg: 28, cost: 1.8, gold: 4,  xp: 3, hpType: 'flesh', ai: 'boomer', w: 3,  minT: 100, minStage: 1, col: '#d8402e' },
  shieldbot:{name: 'Shieldbot', r: 16, hp: 185, shield: 170, speed: 68,  dmg: 15, cost: 5,   gold: 12, xp: 8, hpType: 'armor', ai: 'ranged', w: 2.2,minT: 0,   minStage: 2, col: '#7f8aa0' },
};

// elite affixes: each resists one element
const AFFIXES = {
  blazing:     { name: 'Blazing',     elem: 'fire',      col: '#ff6a2b', desc: 'Resists Incendiary. Its hits set you on fire.' },
  overloading: { name: 'Overloading', elem: 'shock',     col: '#5fb8ff', desc: 'Resists Shock. Wrapped in a huge shield.' },
  glacial:     { name: 'Glacial',     elem: 'cryo',      col: '#aef0ff', desc: 'Resists Cryo. Its hits slow you down.' },
  toxic:       { name: 'Toxic',       elem: 'corrosive', col: '#9be32e', desc: 'Resists Corrosive. Armor-plated.' },
};
const AFFIX_IDS = Object.keys(AFFIXES);
const ENEMY_NOTES = {
  scav: ['Flesh', 'Weak to Incendiary. Some pick up a random gun and fight like that gun (they don\'t drop it); some go berserk (red headband).'],
  rat: ['Flesh', 'Fast and fragile. Comes in packs.'],
  gunner: ['Shield + flesh', 'Shock the shield off, then burn it. Some take cover and lean out to shoot.'],
  bruiser: ['Armor', 'The square robot. Keeps its distance and lobs slow heavy shots; tackles you if you get close. Weak to Corrosive.'],
  boomer: ['Flesh', 'Incendiary or explosive hits set it off early, blowing up its friends.'],
  shieldbot: ['Shield + armor', 'Shock, then Corrosive. Shows up from stage 2.'],
};

const BOSSES = [
  { id: 'king',     name: 'THE SCRAP KING',  title: 'Monarch of the Junkyard',          r: 46, hp: 1250, shield: 0,   hpType: 'armor', speed: 72,  col: '#b5953a', attacks: ['charge', 'ring', 'summon'] },
  { id: 'warden',   name: 'WARDEN UNIT-9',   title: 'Corporate Security Solution',      r: 42, hp: 900,  shield: 520, hpType: 'armor', speed: 60,  col: '#7f8aa0', attacks: ['spiral', 'rockets', 'ring'] },
  { id: 'assembler',name: 'THE ASSEMBLER',   title: 'Builds its arsenal mid-fight',     r: 40, hp: 1150, shield: 250, hpType: 'armor', speed: 64,  col: '#c8682a', attacks: ['gunfire', 'gunfire', 'partstorm'] },
  { id: 'fence',    name: 'THE FENCE',       title: 'Buys low. Kills high.',            r: 36, hp: 1000, shield: 300, hpType: 'flesh', speed: 95,  col: '#6a3f8f', attacks: ['blink', 'shotgun', 'gunbombs'] },
  { id: 'hound',    name: 'THE HOUND MOTHER',title: 'Queen of the rat warrens',         r: 38, hp: 1500, shield: 0,   hpType: 'flesh', speed: 110, col: '#7d6450', attacks: ['burrow', 'acid', 'pack'] },
  { id: 'kingpin',  name: 'THE KINGPIN',     title: 'Owns every illegal part in the city', r: 52, hp: 3000, shield: 0, hpType: 'armor', speed: 70, col: '#d9a62a', attacks: ['shotgun', 'goons', 'gunbombs'], final: true },
];
const FINAL_STAGE = 6; // beat the Kingpin on stage 6 to win the run (then keep going if you like)
const WANTED_NAMES = ['Big Skrit', 'Two-Gun Tula', 'Rustjaw Remy', 'Lady Volts', 'The Accountant', 'Mad Moxie', 'Knuckles Okafor', 'Grease Monkey Gus', 'Sister Shrapnel', 'Lefty Lazlo', 'Barrel-Chest Bo', 'Pinstripe Pete'];
const BIOMES = [
  { name: 'Junkyard Flats',   ground: '#3a3127', speck: '#4b4134', dark: '#2a231b', prop: '#5e4c38', propHi: '#7d664a' },
  { name: "Smuggler's Docks", ground: '#25303a', speck: '#33414d', dark: '#1a232b', prop: '#4e5b66', propHi: '#6c7c88' },
  { name: 'Toxic Refinery',   ground: '#2e3326', speck: '#3d4432', dark: '#20241a', prop: '#4f5a3b', propHi: '#6c7a50' },
  { name: 'Corporate Plaza',  ground: '#3a3b42', speck: '#474853', dark: '#2b2c32', prop: '#5d5f6c', propHi: '#81838f' },
  { name: 'The Vault Market', ground: '#2c2331', speck: '#3a2f41', dark: '#201925', prop: '#53405e', propHi: '#72597f' },
];
const FINAL_BIOME = { name: "Kingpin's Vault", ground: '#2b2620', speck: '#3d3426', dark: '#1d1914', prop: '#6b5a2c', propHi: '#a08440', final: true };

const CHESTS = {
  gun:   { name: 'Gun Crate',         cost: 0,   w: 5,   col: '#5c6b4a', desc: '1 random gun · free' },
  brand: { name: 'Brand Locker',      cost: 0,   w: 3,   col: '#555',    desc: 'A gun from one brand, mostly its own parts · free' },
  fence: { name: 'Fence Stall',       cost: 40,  w: 2.4, col: '#6a3f8f', desc: 'Pick 1 of 3 parts on display' },
  med:   { name: 'Med Vendor',        cost: 30,  w: 1.6, col: '#c23a3a', desc: 'Heal (1 heart, or armor if you are full)' },
  black: { name: 'Black Market Case', cost: 0,   w: .8,  col: '#1c1c1c', desc: 'A rare-or-better gun. Maybe legendary. Free.' },
  ammo:  { name: 'Ammo Cache',        cost: 20,  w: 2.6, col: '#4f5d3a', desc: 'Refill half of every ammo type', limited: true },
};
// base ammo capacity per weapon type and how much each capacity upgrade adds
const AMMO = {
  pistol:   { max: 200, capUp: 100, drop: 24, label: 'P',   col: '#e8d27a', price: 60 },
  smg:      { max: 360, capUp: 180, drop: 48, label: 'SMG', col: '#7adfa8', price: 70 },
  ar:       { max: 280, capUp: 140, drop: 36, label: 'AR',  col: '#ffb15a', price: 70 },
  shotgun:  { max: 80,  capUp: 20,  drop: 10, label: 'SG',  col: '#ff7a5a', price: 60 },
  sniper:   { max: 48,  capUp: 12,  drop: 6,  label: 'SR',  col: '#9ad1ff', price: 70 },
  launcher: { max: 12,  capUp: 3,   drop: 2,  label: 'RL',  col: '#d98aff', price: 90 },
};

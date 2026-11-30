// config.js — every number that defines Paper Clash: Origami Desk Fighters: the desk
// arena, the clock, and the four folded fighters' paper bodies and movesets. Nothing
// here draws or updates; it only says what the fighters are, so balancing is one file
// of edits. Every move carries a name, a damage and a reach in centimetres — the desk
// is measured on the ruler the fighters stand on, and the game calls the numbers out
// on paper caption tags whenever a move lands. Reaches run 3 cm (a throw) to 14 cm
// (the longest fold) for strikes, and up to 52 cm for a dart shot across the desk.
// Each fighter's paper grammage (GSM) sets its class: light sheet, fast and fragile;
// heavy card, slow and hard to crease.

export const ARENA = {
  width: 1280,
  height: 720,
  groundY: 612, // y of the ruler the fighters stand on
  leftWall: 70,
  rightWall: 1210,
  gravity: 0.85,
  rulerCm: 75, // the ruler spans 0..75 cm between the walls
};

export const MATCH = {
  roundTime: 99, // seconds on the clock each round
  roundsToWin: 2, // best of 3
  maxMeter: 100,
  meterOnHit: 14,
  meterOnBlock: 6,
  meterOnTakeHit: 8,
  chipPercent: 0.12, // blocked hits still deal this share of damage
  // Parry: blocking JUST as a hit lands (within parryWindow frames of raising the
  // fan) turns the hit back on its maker — the attacker takes parryDamage, is
  // knocked into parryStun frames of hitstun, and the defender banks FOLD meter.
  parryWindow: 8,
  parryDamage: 6,
  parryStun: 18,
  parryMeter: 25,
  // Crease (guard) meter: blocked hits crease the paper fan, shown in the HUD as
  // CREASE n OF 5 pips. When a fighter's crease runs out the fan crumples —
  // CREASE BREAK — and the fighter is stunned, wide open to a guaranteed punish,
  // while the crease slowly re-folds itself.
  creaseMax: 100,
  creasePerDamage: 2.4, // crease lost per point of blocked damage
  creaseBreakStun: 58,
  creaseRefold: 55, // crease a fighter gets back after a break
  creaseRegen: 0.12, // per frame while not blocking
  walkSpeed: 3.4,
  jumpSpeed: -15.5,
  dashSpeed: 11,
};

// A move: how long before the hit lands (startup), how long it can hit (active), how
// long you are stuck afterwards (recovery), what it does when it connects, and its
// reach in centimetres for the caption tag and the ruler bracket. Projectile moves
// are flagged `shot`: their captions read the reach as a shot across the desk.
export const MOVE_TEMPLATE = {
  light: { damage: 5, range: 64, reachCm: 10, startup: 5, active: 4, recovery: 9, hitstun: 13, blockstun: 9, knockback: 3.2, launch: 0, meter: 10 },
  heavy: { damage: 11, range: 88, reachCm: 13, startup: 11, active: 5, recovery: 18, hitstun: 20, blockstun: 14, knockback: 7, launch: -6, meter: 16 },
};

// Four original origami fighters, folded from different weights of paper: Hane the
// crane (70 GSM) is the zoner, all darts and distance; Pon the frog (90 GSM) owns
// the air; Inari the fox (140 GSM) is the fast all-rounder; Tsuno the bull
// (300 GSM) is heavy card that barely creases. Eleven moves each — 44 in all.
export const FIGHTERS = [
  {
    id: 'hane',
    name: 'HANE',
    title: 'Origami Crane',
    arch: 'ZONER',
    gsm: 70,
    color: '#e84a5f',
    dark: '#8e2438',
    accent: '#ffd166',
    paper: '#fdf6ec',
    height: 158,
    width: 54,
    speed: 4.3,
    jump: -16.5,
    health: 92,
    blurb: '70 GSM tissue-light. The fastest sheet on the desk, kept alive by its darts.',
    light: { name: 'Wing Peck', ...MOVE_TEMPLATE.light, damage: 5, range: 64, reachCm: 10, startup: 4, recovery: 8 },
    heavy: { name: 'Beak Lance', ...MOVE_TEMPLATE.heavy, damage: 10, range: 92, reachCm: 13, startup: 10, recovery: 16, launch: -5 },
    low: { name: 'Sweep Fold', damage: 6, range: 70, reachCm: 11, startup: 7, active: 4, recovery: 12, hitstun: 15, blockstun: 10, knockback: 4, launch: 0, meter: 10 },
    airLight: { name: 'Peck Tap', damage: 4, range: 62, reachCm: 9, startup: 3, active: 4, recovery: 8, hitstun: 12, blockstun: 8, knockback: 3, launch: 0, meter: 10 },
    airHeavy: { name: 'Dive Beak', damage: 10, range: 88, reachCm: 13, startup: 9, active: 6, recovery: 14, hitstun: 18, blockstun: 12, knockback: 6, launch: -8, meter: 16 },
    dashAttack: { name: 'Glide Slash', damage: 8, range: 84, reachCm: 12, startup: 4, active: 5, recovery: 12, hitstun: 15, blockstun: 10, knockback: 5, launch: 0, meter: 12, kind: 'dash' },
    special: {
      id: 'paper-dart', name: 'Paper Dart', cost: 25, damage: 7, range: 520, reachCm: 48,
      startup: 13, active: 4, recovery: 27, hitstun: 16, blockstun: 12, knockback: 4, launch: 0,
      kind: 'projectile', speed: 10.5, shot: true, desc: 'A dart folded from a receipt, shot the length of the desk.',
    },
    special2: {
      id: 'dart-fan', name: 'Dart Fan', cost: 25, damage: 9, range: 520, reachCm: 48,
      startup: 11, active: 4, recovery: 24, hitstun: 17, blockstun: 12, knockback: 4, launch: 0,
      kind: 'projectile', speed: 10.5, hits: 2, shot: true, desc: 'The air special: a double-thick dart thrown on the way down.',
    },
    throwMove: { name: 'Paper Snatch', damage: 9, range: 58, reachCm: 3, startup: 6, active: 3, recovery: 20, hitstun: 24, blockstun: 0, knockback: 8, launch: -5, meter: 12, kind: 'throw' },
    super: {
      id: 'thousand-wing', name: 'Thousand-Wing Flurry', cost: 100, damage: 26, range: 560, reachCm: 52,
      startup: 14, active: 6, recovery: 26, hitstun: 28, blockstun: 18, knockback: 8, launch: -7,
      kind: 'projectile', speed: 15, shot: true, desc: 'One enormous dart, folded a thousand times. The crane FOLD super.',
    },
    unique: {
      id: 'mirror-fold', name: 'Mirror Fold Peck', cost: 25, damage: 12, range: 112, reachCm: 14,
      startup: 9, active: 12, recovery: 18, hitstun: 20, blockstun: 13, knockback: 6, launch: -4,
      kind: 'multi', hits: 3, desc: 'Hane refolds mid-pose and pecks three times from the mirror crease.',
    },
  },
  {
    id: 'tsuno',
    name: 'TSUNO',
    title: 'Origami Bull',
    arch: 'HEAVY',
    gsm: 300,
    color: '#5b7fa6',
    dark: '#2e4356',
    accent: '#f4a259',
    paper: '#eef3f8',
    height: 172,
    width: 78,
    speed: 2.8,
    jump: -13.5,
    health: 125,
    blurb: '300 GSM mounting card. Barely folds, barely creases, hits like a dropped book.',
    light: { name: 'Horn Jab', ...MOVE_TEMPLATE.light, damage: 7, range: 76, reachCm: 11, startup: 7, recovery: 12, hitstun: 15, knockback: 4.5 },
    heavy: { name: 'Mountain Horn', ...MOVE_TEMPLATE.heavy, damage: 15, range: 102, reachCm: 14, startup: 15, recovery: 27, hitstun: 24, knockback: 10, launch: -8 },
    low: { name: 'Hoof Sweep', damage: 8, range: 80, reachCm: 12, startup: 10, active: 4, recovery: 16, hitstun: 17, blockstun: 12, knockback: 6, launch: 0, meter: 10 },
    airLight: { name: 'Horn Tap', damage: 6, range: 74, reachCm: 10, startup: 6, active: 4, recovery: 10, hitstun: 14, blockstun: 9, knockback: 4.5, launch: 0, meter: 10 },
    airHeavy: { name: 'Bull Drop', damage: 14, range: 98, reachCm: 13, startup: 13, active: 6, recovery: 20, hitstun: 22, blockstun: 14, knockback: 9, launch: -9, meter: 16 },
    dashAttack: { name: 'Charging Shoulder', damage: 11, range: 98, reachCm: 14, startup: 6, active: 6, recovery: 16, hitstun: 19, blockstun: 13, knockback: 8, launch: -4, meter: 12, kind: 'dash' },
    special: {
      id: 'desk-quake', name: 'Desk Quake', cost: 25, damage: 13, range: 126, reachCm: 13,
      startup: 16, active: 6, recovery: 22, hitstun: 24, blockstun: 16, knockback: 9, launch: -9,
      kind: 'slam', desc: 'Both front folds into the desk. A shockwave that launches anyone close.',
    },
    special2: {
      id: 'meteor-fold-drop', name: 'Meteor Fold Drop', cost: 25, damage: 15, range: 102, reachCm: 13,
      startup: 10, active: 8, recovery: 22, hitstun: 24, blockstun: 15, knockback: 9, launch: -10,
      kind: 'slam', desc: 'The air special: the whole bull comes down like a dropped book.',
    },
    throwMove: { name: 'Horn Toss', damage: 12, range: 64, reachCm: 4, startup: 8, active: 3, recovery: 24, hitstun: 26, blockstun: 0, knockback: 11, launch: -8, meter: 12, kind: 'throw' },
    super: {
      id: 'mountain-fold-charge', name: 'Mountain Fold Charge', cost: 100, damage: 30, range: 222, reachCm: 14,
      startup: 14, active: 26, recovery: 34, hitstun: 32, blockstun: 20, knockback: 13, launch: -11,
      kind: 'dash', hits: 4, desc: 'An unstoppable horn charge that carries the foe to the end of the ruler.',
    },
    unique: {
      id: 'iron-crease-stomp', name: 'Iron Crease Stomp', cost: 25, damage: 14, range: 112, reachCm: 12,
      startup: 14, active: 6, recovery: 22, hitstun: 24, blockstun: 16, knockback: 9, launch: -9,
      kind: 'slam', desc: 'One hoof, folded double-thick, straight through the desk mat.',
    },
  },
  {
    id: 'inari',
    name: 'INARI',
    title: 'Origami Fox',
    arch: 'ALL-ROUNDER',
    gsm: 140,
    color: '#e07b39',
    dark: '#8a4416',
    accent: '#7ef0ff',
    paper: '#fdf1e3',
    height: 150,
    width: 56,
    speed: 3.9,
    jump: -15.5,
    health: 108,
    blurb: '140 GSM all-rounder. Nine tails, no gaps: fast in, fast out, gone.',
    light: { name: 'Tail Whip', ...MOVE_TEMPLATE.light, damage: 5, range: 62, reachCm: 12, startup: 4, recovery: 8 },
    heavy: { name: 'Nine-Tail Swipe', ...MOVE_TEMPLATE.heavy, damage: 11, range: 96, reachCm: 14, startup: 12, recovery: 18, hitstun: 19, knockback: 6 },
    low: { name: 'Low Tail Sweep', damage: 6, range: 78, reachCm: 12, startup: 7, active: 4, recovery: 12, hitstun: 15, blockstun: 10, knockback: 4, launch: 0, meter: 10 },
    airLight: { name: 'Paw Tap', damage: 5, range: 70, reachCm: 11, startup: 4, active: 4, recovery: 8, hitstun: 13, blockstun: 9, knockback: 3.2, launch: 0, meter: 10 },
    airHeavy: { name: 'Foxfire Dive', damage: 11, range: 96, reachCm: 13, startup: 11, active: 5, recovery: 16, hitstun: 19, blockstun: 13, knockback: 6, launch: -7, meter: 16 },
    dashAttack: { name: 'Sly Dash Bite', damage: 8, range: 86, reachCm: 12, startup: 5, active: 5, recovery: 12, hitstun: 15, blockstun: 10, knockback: 5, launch: 0, meter: 12, kind: 'dash' },
    special: {
      id: 'tail-cyclone', name: 'Tail Cyclone', cost: 25, damage: 11, range: 142, reachCm: 13,
      startup: 9, active: 12, recovery: 18, hitstun: 19, blockstun: 13, knockback: 7, launch: -4,
      kind: 'dash', desc: 'All nine tails spin the fox through the guard line in one charge.',
    },
    special2: {
      id: 'aerial-tail-spin', name: 'Aerial Tail Spin', cost: 25, damage: 12, range: 100, reachCm: 12,
      startup: 8, active: 14, recovery: 16, hitstun: 19, blockstun: 12, knockback: 6, launch: -5,
      kind: 'multi', hits: 3, desc: 'The air special: three tail arcs on the way down.',
    },
    throwMove: { name: 'Tail Snare', damage: 9, range: 60, reachCm: 3, startup: 6, active: 3, recovery: 20, hitstun: 24, blockstun: 0, knockback: 8, launch: -5, meter: 12, kind: 'throw' },
    super: {
      id: 'nine-tail-storm', name: 'Nine-Tail Origami Storm', cost: 100, damage: 24, range: 200, reachCm: 14,
      startup: 13, active: 30, recovery: 28, hitstun: 28, blockstun: 18, knockback: 8, launch: -6,
      kind: 'multi', hits: 6, desc: 'Six tails, six arcs, one storm. The fox FOLD super.',
    },
    unique: {
      id: 'clone-feint', name: 'Paper Clone Feint', cost: 25, damage: 12, range: 132, reachCm: 13,
      startup: 8, active: 8, recovery: 18, hitstun: 19, blockstun: 12, knockback: 7, launch: -4,
      kind: 'dash', desc: 'A paper double takes the hit line while the real fox folds in from behind.',
    },
  },
  {
    id: 'pon',
    name: 'PON',
    title: 'Origami Frog',
    arch: 'AERIALIST',
    gsm: 90,
    color: '#3ec98f',
    dark: '#14663f',
    accent: '#ffe066',
    paper: '#e9f9f0',
    height: 138,
    width: 84,
    speed: 4.0,
    jump: -17.5,
    health: 104,
    doubleJump: true,
    blurb: '90 GSM and born bouncing. Double jump, huge leaps, dives out of the lamplight.',
    light: { name: 'Palm Slap', ...MOVE_TEMPLATE.light, damage: 5, range: 70, reachCm: 10, startup: 4, recovery: 8 },
    heavy: { name: 'Leap Kick', ...MOVE_TEMPLATE.heavy, damage: 12, range: 96, reachCm: 13, startup: 10, recovery: 16, launch: -7 },
    low: { name: 'Crouch Sweep', damage: 6, range: 76, reachCm: 11, startup: 7, active: 4, recovery: 12, hitstun: 15, blockstun: 10, knockback: 4, launch: 0, meter: 10 },
    airLight: { name: 'Toe Tap', damage: 5, range: 68, reachCm: 9, startup: 4, active: 4, recovery: 7, hitstun: 12, blockstun: 8, knockback: 3, launch: 0, meter: 10 },
    airHeavy: { name: 'Pond Dive', damage: 12, range: 96, reachCm: 13, startup: 9, active: 7, recovery: 13, hitstun: 19, blockstun: 12, knockback: 7, launch: -8, meter: 16 },
    dashAttack: { name: 'Hop Tackle', damage: 9, range: 92, reachCm: 12, startup: 5, active: 5, recovery: 13, hitstun: 16, blockstun: 11, knockback: 6, launch: -3, meter: 12, kind: 'dash' },
    special: {
      id: 'lotus-kick', name: 'Lotus Kick', cost: 25, damage: 13, range: 114, reachCm: 13,
      startup: 6, active: 12, recovery: 14, hitstun: 19, blockstun: 13, knockback: 7, launch: -6,
      kind: 'dive', desc: 'A spinning dive kick off an invisible lily pad. Deadly from above.',
    },
    special2: {
      id: 'double-lotus-dive', name: 'Double Lotus Dive', cost: 25, damage: 13, range: 106, reachCm: 13,
      startup: 6, active: 12, recovery: 15, hitstun: 20, blockstun: 13, knockback: 7, launch: -7,
      kind: 'dive', desc: 'The air special: two folds, two kicks, one long green arc.',
    },
    throwMove: { name: 'Lily Pad Flip', damage: 11, range: 62, reachCm: 3, startup: 7, active: 3, recovery: 21, hitstun: 24, blockstun: 0, knockback: 9, launch: -6, meter: 12, kind: 'throw' },
    super: {
      id: 'lotus-slam', name: 'Lotus Slam', cost: 100, damage: 24, range: 202, reachCm: 14,
      startup: 14, active: 30, recovery: 28, hitstun: 26, blockstun: 16, knockback: 6, launch: -5,
      kind: 'multi', hits: 6, desc: 'Six pond-petal slams fold the foe flat. The frog FOLD super.',
    },
    unique: {
      id: 'spring-fold-leap', name: 'Spring Fold Leap', cost: 25, damage: 12, range: 122, reachCm: 13,
      startup: 7, active: 12, recovery: 16, hitstun: 19, blockstun: 13, knockback: 7, launch: -6,
      kind: 'dive', desc: 'Pon compresses like a spring, then unfolds straight through the guard line.',
    },
  },
];

export const FIGHTER_BY_ID = Object.fromEntries(FIGHTERS.map((f) => [f.id, f]));

// The move slots in table order, with the input that throws each one per player.
export const MOVE_SLOTS = [
  { key: 'light', label: 'Light', p1: 'F', p2: ',' },
  { key: 'heavy', label: 'Heavy', p1: 'G', p2: '.' },
  { key: 'low', label: 'Low', p1: 'S+F', p2: '↓+,' },
  { key: 'airLight', label: 'Air light', p1: 'AIR F', p2: 'AIR ,' },
  { key: 'airHeavy', label: 'Air heavy', p1: 'AIR G', p2: 'AIR .' },
  { key: 'dashAttack', label: 'Dash attack', p1: 'DASH F', p2: 'DASH ,' },
  { key: 'special', label: 'Special', p1: 'H', p2: '/' },
  { key: 'special2', label: 'Air special', p1: 'AIR H', p2: 'AIR /' },
  { key: 'throwMove', label: 'Throw', p1: 'F+G', p2: ',+.' },
  { key: 'unique', label: 'Unique', p1: 'S+H', p2: '↓+/' },
  { key: 'super', label: 'FOLD super', p1: 'J', p2: 'SHIFT' },
];

// The content counts the select screen footer quotes — computed from the data
// itself, so the line can never lie about the game it describes.
export function contentLine() {
  let min = Infinity;
  let max = 0;
  let moves = 0;
  for (const f of FIGHTERS) {
    for (const s of MOVE_SLOTS) {
      const m = f[s.key];
      if (!m) continue;
      moves += 1;
      min = Math.min(min, m.reachCm);
      max = Math.max(max, m.reachCm);
    }
  }
  return `${FIGHTERS.length} FIGHTERS · ${STAGES.length} STAGES · ${moves} MOVES · REACH ${min} TO ${max} CM`;
}

// The 7-rung CPU title ladder: who you meet, and how sharp their folds are.
export const LADDER = [
  { foe: 'pon', level: 1 },
  { foe: 'hane', level: 1 },
  { foe: 'inari', level: 2 },
  { foe: 'tsuno', level: 2 },
  { foe: 'hane', level: 2 },
  { foe: 'inari', level: 3 },
  { foe: 'tsuno', level: 3 },
];

export const STAGES = [
  { id: 'night', name: 'NIGHT DESK' },
  { id: 'window', name: 'RAIN WINDOW' },
];

// What each control does, shown on the menu and the select screen.
export const CONTROLS = {
  p1: [
    ['Move', 'A / D'],
    ['Jump', 'W'],
    ['Block — fan (hold away)', 'hold away from foe'],
    ['Fan parry (fan up as a hit lands)', 'timed block'],
    ['Light attack', 'F'],
    ['Heavy attack', 'G'],
    ['Low attack', 'S + F'],
    ['Throw (light + heavy together)', 'F + G'],
    ['Dash attack (attack while dashing)', 'F / G in dash'],
    ['Special (25 FOLD)', 'H'],
    ['Air special (25 FOLD)', 'H in air'],
    ['Unique (25 FOLD)', 'S + H'],
    ['FOLD super (full FOLD meter)', 'J'],
    ['Dash', 'A A / D D'],
  ],
  p2: [
    ['Move', '← / →'],
    ['Jump', '↑'],
    ['Block — fan (hold away)', 'hold away from foe'],
    ['Fan parry (fan up as a hit lands)', 'timed block'],
    ['Light attack', ','],
    ['Heavy attack', '.'],
    ['Low attack', '↓ + ,'],
    ['Throw (light + heavy together)', ', + .'],
    ['Dash attack (attack while dashing)', ', / . in dash'],
    ['Special (25 FOLD)', '/'],
    ['Air special (25 FOLD)', '/ in air'],
    ['Unique (25 FOLD)', '↓ + /'],
    ['FOLD super (full FOLD meter)', 'Right Shift'],
    ['Dash', '← ← / → →'],
  ],
};

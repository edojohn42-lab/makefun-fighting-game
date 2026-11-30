// config.js — every number that defines Ember Clash: the arena, the clock, and the
// four fighters' bodies and movesets. Nothing here draws or updates; it only says what
// the fighters are, so balancing is one file of edits.

export const ARENA = {
  width: 1280,
  height: 720,
  groundY: 612, // y of the floor the fighters stand on
  leftWall: 70,
  rightWall: 1210,
  gravity: 0.85,
};

export const MATCH = {
  roundTime: 99, // seconds on the clock each round
  roundsToWin: 2, // best of 3
  maxMeter: 100,
  meterOnHit: 14,
  meterOnBlock: 6,
  meterOnTakeHit: 8,
  chipPercent: 0.12, // blocked hits still deal this share of damage
  // Parry: blocking JUST as a hit lands (within parryWindow frames of pressing
  // block) turns the hit back on its maker — the attacker takes parryDamage,
  // is knocked into parryStun frames of hitstun, and the defender banks meter.
  parryWindow: 8,
  parryDamage: 6,
  parryStun: 18,
  parryMeter: 25,
  walkSpeed: 3.4,
  jumpSpeed: -15.5,
  dashSpeed: 11,
};

// A move: how long before the hit lands (startup), how long it can hit (active), how
// long you are stuck afterwards (recovery), and what it does when it connects.
export const MOVE_TEMPLATE = {
  light: { damage: 5, range: 64, reach: 46, startup: 5, active: 4, recovery: 9, hitstun: 13, blockstun: 9, knockback: 3.2, launch: 0, meter: 10 },
  heavy: { damage: 11, range: 88, reach: 62, startup: 11, active: 5, recovery: 18, hitstun: 20, blockstun: 14, knockback: 7, launch: -6, meter: 16 },
};

// Four original fighters. Same skeleton, different bodies, speeds, reach and specials:
// the match-up is in the numbers — Kira is fast and short, Brutus slow and huge,
// Volta fights at range, Mira owns the air.
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'Ember Blade',
    color: '#ff5a3c',
    dark: '#a12715',
    accent: '#ffb347',
    height: 118,
    width: 46,
    speed: 4.1,
    jump: -16.5,
    health: 100,
    blurb: 'Fast rushdown. Her flame slash closes distance in a blink.',
    light: { ...MOVE_TEMPLATE.light, damage: 5, range: 62, reach: 44, startup: 4, recovery: 8 },
    heavy: { ...MOVE_TEMPLATE.heavy, damage: 10, range: 86, reach: 60, startup: 10, recovery: 16, launch: -5 },
    airLight: { damage: 4, range: 60, reach: 44, startup: 3, active: 4, recovery: 8, hitstun: 12, blockstun: 8, knockback: 3, launch: 0, meter: 10 },
    airHeavy: { name: 'Ember Dive', damage: 10, range: 84, reach: 58, startup: 9, active: 6, recovery: 14, hitstun: 18, blockstun: 12, knockback: 6, launch: -8, meter: 16 },
    special: {
      id: 'ember-dash', name: 'Ember Dash', cost: 25, damage: 9, range: 150, reach: 120,
      startup: 8, active: 10, recovery: 16, hitstun: 18, blockstun: 12, knockback: 8, launch: -4,
      kind: 'dash', desc: 'A blazing dash-slash that carries Kira across the arena.',
    },
    super: {
      id: 'inferno', name: 'Inferno Spiral', cost: 100, damage: 26, range: 190, reach: 150,
      startup: 12, active: 22, recovery: 30, hitstun: 30, blockstun: 18, knockback: 11, launch: -10,
      kind: 'multi', hits: 5, desc: 'Five spinning flame slashes. Unblockable pressure, huge damage.',
    },
  },
  {
    id: 'brutus',
    name: 'BRUTUS',
    title: 'Stone Breaker',
    color: '#8d9bb5',
    dark: '#4a5468',
    accent: '#d8e2f2',
    height: 138,
    width: 62,
    speed: 2.9,
    jump: -13.5,
    health: 115,
    blurb: 'A walking wall. Slow, armoured, and every hit hurts like a landslide.',
    light: { ...MOVE_TEMPLATE.light, damage: 7, range: 72, reach: 52, startup: 7, recovery: 11, hitstun: 15, knockback: 4.5 },
    heavy: { ...MOVE_TEMPLATE.heavy, damage: 15, range: 96, reach: 70, startup: 15, recovery: 24, hitstun: 24, knockback: 10, launch: -8 },
    airLight: { damage: 6, range: 70, reach: 52, startup: 6, active: 4, recovery: 10, hitstun: 14, blockstun: 9, knockback: 4.5, launch: 0, meter: 10 },
    airHeavy: { damage: 14, range: 92, reach: 68, startup: 13, active: 6, recovery: 20, hitstun: 22, blockstun: 14, knockback: 9, launch: -9, meter: 16 },
    special: {
      id: 'quake-slam', name: 'Quake Slam', cost: 25, damage: 13, range: 120, reach: 96,
      startup: 16, active: 6, recovery: 22, hitstun: 24, blockstun: 16, knockback: 9, launch: -9,
      kind: 'slam', desc: 'Both fists into the floor. A shockwave that launches anyone close.',
    },
    super: {
      id: 'avalanche', name: 'Avalanche Rush', cost: 100, damage: 30, range: 220, reach: 180,
      startup: 14, active: 26, recovery: 34, hitstun: 32, blockstun: 20, knockback: 13, launch: -11,
      kind: 'dash', hits: 4, desc: 'An unstoppable shoulder charge that carries the foe to the wall.',
    },
  },
  {
    id: 'volta',
    name: 'VOLTA',
    title: 'Storm Caller',
    color: '#f2c531',
    dark: '#8a6d0b',
    accent: '#7ef0ff',
    height: 124,
    width: 48,
    speed: 3.3,
    jump: -15,
    health: 95,
    blurb: 'A zoner with a whip of lightning. Keep them out, then punish the approach.',
    light: { ...MOVE_TEMPLATE.light, damage: 5, range: 78, reach: 58, startup: 6, recovery: 9 },
    heavy: { ...MOVE_TEMPLATE.heavy, damage: 11, range: 104, reach: 82, startup: 14, recovery: 19, hitstun: 19, knockback: 6 },
    airLight: { damage: 5, range: 76, reach: 58, startup: 5, active: 4, recovery: 9, hitstun: 13, blockstun: 9, knockback: 3.2, launch: 0, meter: 10 },
    airHeavy: { damage: 11, range: 100, reach: 80, startup: 12, active: 5, recovery: 17, hitstun: 19, blockstun: 13, knockback: 6, launch: -7, meter: 16 },
    special: {
      id: 'arc-bolt', name: 'Arc Bolt', cost: 25, damage: 7, range: 520, reach: 520,
      startup: 12, active: 4, recovery: 24, hitstun: 16, blockstun: 12, knockback: 4, launch: 0,
      kind: 'projectile', speed: 11, desc: 'A crackling bolt of lightning that flies the full arena.',
    },
    super: {
      id: 'storm-surge', name: 'Storm Surge', cost: 100, damage: 24, range: 560, reach: 560,
      startup: 16, active: 6, recovery: 26, hitstun: 28, blockstun: 18, knockback: 8, launch: -7,
      kind: 'projectile', speed: 14, hits: 3, desc: 'Three storm bolts in a row. Full-screen pressure.',
    },
  },
  {
    id: 'mira',
    name: 'MIRA',
    title: 'Gale Dancer',
    color: '#3ec98f',
    dark: '#14663f',
    accent: '#c8ffe9',
    height: 112,
    width: 44,
    speed: 3.8,
    jump: -17.5,
    health: 105,
    blurb: 'The aerialist. Double jump, dive kick, and a tornado that controls space.',
    light: { ...MOVE_TEMPLATE.light, damage: 5, range: 66, reach: 48, startup: 5, recovery: 8 },
    heavy: { ...MOVE_TEMPLATE.heavy, damage: 11, range: 90, reach: 58, startup: 10, recovery: 16, launch: -7, desc: 'Dive kick in the air.' },
    airLight: { damage: 5, range: 64, reach: 48, startup: 4, active: 4, recovery: 7, hitstun: 12, blockstun: 8, knockback: 3, launch: 0, meter: 10 },
    airHeavy: { damage: 11, range: 90, reach: 60, startup: 9, active: 7, recovery: 13, hitstun: 19, blockstun: 12, knockback: 7, launch: -8, meter: 16 },
    special: {
      id: 'gale-kick', name: 'Gale Dive', cost: 25, damage: 12, range: 110, reach: 84,
      startup: 6, active: 12, recovery: 14, hitstun: 19, blockstun: 13, knockback: 7, launch: -6,
      kind: 'dive', desc: 'A spinning dive kick. Deadly from above, safe on the way down.',
    },
    super: {
      id: 'cyclone', name: 'Cyclone', cost: 100, damage: 22, range: 200, reach: 160,
      startup: 14, active: 30, recovery: 28, hitstun: 26, blockstun: 16, knockback: 6, launch: -5,
      kind: 'tornado', hits: 6, desc: 'A walking tornado that drags the foe in and shreds them.',
    },
  },
];

export const FIGHTER_BY_ID = Object.fromEntries(FIGHTERS.map((f) => [f.id, f]));

// What each control does, shown on the menu and the select screen.
export const CONTROLS = {
  p1: [
    ['Move', 'A / D'],
    ['Jump', 'W'],
    ['Block', 'S (hold)'],
    ['Parry (block just as a hit lands)', 'S, timed'],
    ['Light attack', 'F'],
    ['Heavy attack', 'G'],
    ['Special (25 meter)', 'H'],
    ['Super (full meter)', 'J'],
    ['Dash', 'A A / D D'],
  ],
  p2: [
    ['Move', '← / →'],
    ['Jump', '↑'],
    ['Block', '↓ (hold)'],
    ['Parry (block just as a hit lands)', '↓, timed'],
    ['Light attack', ','],
    ['Heavy attack', '.'],
    ['Special (25 meter)', '/'],
    ['Super (full meter)', 'Right Shift'],
    ['Dash', '← ← / → →'],
  ],
};

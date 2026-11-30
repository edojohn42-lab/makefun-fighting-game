// render.js — all drawing. Canvas 1280x800 (1.60); scenes compose in a
// 720-tall space the Renderer offsets by +40.
// Layout rectangles live in UI below, shared with main.js hit-tests.
import { ARENA, MATCH, FIGHTERS, MOVE_SLOTS, PATTERNS, STAGES, LADDER, TRIAL_TYPES, contentLine, badgeFor, isLocked } from './config.js';
import { stepLabel } from './trials.js';

export const GOLD = '#ffd94a';
const INK = '#141824';
const PAPER = '#fdf6ec';
const CREAM = '#fff6da';
const FONT = (s) => `bold ${s}px Arial, sans-serif`;
const FONTX = (s) => `900 ${s}px 'Arial Black', Arial, sans-serif`;


function hx(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mix(a, b, t) {
  const A = hx(a), B = hx(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
function alpha(c, a) { const A = hx(c); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }

function rnd(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }


let X = null; // ctx
function poly(pts, fill) {
  X.beginPath();
  X.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) X.lineTo(pts[i], pts[i + 1]);
  X.closePath();
  X.fillStyle = fill;
  X.fill();
}
function pathOf(pts) {
  X.beginPath();
  X.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) X.lineTo(pts[i], pts[i + 1]);
  X.closePath();
}
function rect(x, y, w, h, fill) { X.fillStyle = fill; X.fillRect(x, y, w, h); }
function rrect(x, y, w, h, r, fill, stroke, lw = 2) {
  X.beginPath();
  X.moveTo(x + r, y);
  X.arcTo(x + w, y, x + w, y + h, r);
  X.arcTo(x + w, y + h, x, y + h, r);
  X.arcTo(x, y + h, x, y, r);
  X.arcTo(x, y, x + w, y, r);
  X.closePath();
  if (fill) { X.fillStyle = fill; X.fill(); }
  if (stroke) { X.strokeStyle = stroke; X.lineWidth = lw; X.stroke(); }
}
function circ(x, y, r, fill) { X.beginPath(); X.arc(x, y, r, 0, Math.PI * 2); X.fillStyle = fill; X.fill(); }
function line(x0, y0, x1, y1, stroke, lw) {
  X.beginPath(); X.moveTo(x0, y0); X.lineTo(x1, y1);
  X.strokeStyle = stroke; X.lineWidth = lw; X.stroke();
}
function txt(s, x, y, size, color, align = 'center', font = FONT) {
  X.font = font(size);
  X.textAlign = align;
  X.textBaseline = 'middle';
  X.fillStyle = color;
  X.fillText(s, x, y);
}
function bigTxt(s, x, y, size, color, align = 'center') {
  X.font = FONTX(size);
  X.textAlign = align;
  X.textBaseline = 'middle';
  X.lineJoin = 'round';
  X.fillStyle = 'rgba(35,20,5,0.35)';
  X.fillText(s, x + size * 0.045, y + size * 0.065);
  X.lineWidth = Math.max(3.5, size / 5.2);
  X.strokeStyle = '#2b1a08';
  X.strokeText(s, x, y);
  X.fillStyle = color;
  X.fillText(s, x, y);
}
function wrap(s, x, y, size, color, maxW, lh, align = 'center') {
  X.font = FONT(size);
  const words = s.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (X.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  lines.forEach((l, i) => txt(l, x, y + i * lh, size, color, align));
  return lines.length;
}

function button(r, title, sub, hot) {
  rrect(r.x, r.y, r.w, r.h, 10, hot ? '#fff3cf' : 'rgba(16,22,40,0.92)', hot ? GOLD : 'rgba(255,255,255,0.75)', hot ? 3 : 2);
  circ(r.x + r.w / 2, r.y + 2, 4, '#e84a5f');
  if (sub) {
    txt(title, r.x + r.w / 2, r.y + r.h / 2 - 11, 23, hot ? INK : '#ffffff', 'center', FONTX);
    txt(sub, r.x + r.w / 2, r.y + r.h / 2 + 15, 13, hot ? '#7a5b12' : 'rgba(255,255,255,0.66)');
  } else {
    txt(title, r.x + r.w / 2, r.y + r.h / 2 + 1, 23, hot ? INK : '#ffffff', 'center', FONTX);
  }
}
function inR(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

// frame-data derivations from the engine's own move definitions.
export function advOnBlock(m) { return m.kind === 'throw' ? null : m.blockstun - ((m.active - 1) + m.recovery); }
export function advOnHit(m) { return m.kind === 'throw' ? null : m.hitstun - ((m.active - 1) + m.recovery); }
export function fmtAdv(n) { return n > 0 ? `+${n}` : n < 0 ? `${n}` : '±0'; }
export function bestReach(def) {
  let r = 0;
  for (const s of MOVE_SLOTS) r = Math.max(r, def[s.key].reachCm);
  return r;
}

export function punishableCount(aDef, bDef) {
  const fastest = Math.min(...['light', 'heavy', 'low', 'dashAttack'].map((k) => aDef[k].startup));
  let n = 0, total = 0;
  for (const s of MOVE_SLOTS) {
    const m = bDef[s.key];
    if (m.kind === 'throw') continue;
    total += 1;
    if (advOnBlock(m) <= -fastest) n += 1;
  }
  return { n, total, fastest };
}


export const UI = {
  titleBtns: [
    { id: 'fight', x: 455, y: 398, w: 370, h: 42 },
    { id: 'ladder', x: 455, y: 446, w: 370, h: 42 },
    { id: 'trials', x: 455, y: 494, w: 370, h: 42 },
    { id: 'how', x: 455, y: 542, w: 370, h: 42 },
    { id: 'training', x: 455, y: 590, w: 370, h: 42 },
  ],
  fightBtn: { x: 984, y: 656, w: 276, h: 54 },
  selLadderBtn: { x: 20, y: 656, w: 276, h: 54 },
  stageChip: (i) => ({ x: 322 + i * 92, y: 656, w: 86, h: 48 }),
  gridCell: (i) => ({ x: 322 + (i % 6) * 108, y: 50 + Math.floor(i / 6) * 116, w: 100, h: 108 }),
  panel: (side) => (side === 1 ? { x: 20, y: 76, w: 276, h: 486 } : { x: 984, y: 76, w: 276, h: 486 }),
  trialRow: (i) => ({ x: 340, y: 196 + i * 62, w: 600, h: 54 }),
  trialPrev: { x: 322, y: 102, w: 44, h: 52 },
  trialNext: { x: 914, y: 102, w: 44, h: 52 },
  ladderRowY: 186,
  ladderBtn: { x: 455, y: 600, w: 370, h: 50 },
  resBtns: [
    { id: 'rematch', x: 180, y: 622, w: 210, h: 62 },
    { id: 'fighters', x: 505, y: 622, w: 270, h: 62 },
    { id: 'menu', x: 840, y: 622, w: 260, h: 62 },
  ],
  pauseBtns: [
    { id: 'resume', x: 455, y: 352, w: 370, h: 44 },
    { id: 'quit', x: 455, y: 406, w: 370, h: 44 },
  ],
  howBack: { x: 455, y: 636, w: 370, h: 46 },
};


function drawPattern(kind, w, h, dark) {
  X.save();
  X.globalAlpha = 0.16;
  X.strokeStyle = dark;
  X.fillStyle = dark;
  if (kind === 1) { // GRID
    X.lineWidth = 2;
    for (let gx = -w / 2; gx <= w / 2; gx += 13) line(gx, -h, gx, 0, dark, 2);
    for (let gy = -h; gy <= 0; gy += 13) line(-w / 2, gy, w / 2, gy, dark, 2);
  } else if (kind === 2) { // DOTS
    for (let gy = -h + 8; gy < 0; gy += 14) for (let gx = -w / 2 + 6; gx < w / 2; gx += 14) circ(gx, gy, 2.2, dark);
  } else if (kind === 3) { // STRIPES
    X.lineWidth = 5;
    for (let gx = -w; gx < w; gx += 15) line(gx, 0, gx + h * 0.5, -h, dark, 5);
  } else if (kind === 4) { // BLOOM
    X.lineWidth = 2;
    const spots = [[-0.22, -0.72], [0.2, -0.5], [-0.05, -0.28], [0.28, -0.8]];
    for (const [fx, fy] of spots) {
      const cx = fx * w, cy = fy * h;
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2;
        circ(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 3, dark);
      }
      circ(cx, cy, 2.4, dark);
    }
  }
  X.restore();
}

// fighter art: facet polygons, design space x -50..50, y -100..0, feet at 0.
// shades: p paper c colour l light s shadow m mid d dark e cream g gold
// a accent w white k black. PAL deepens config hues (render-only).
const PAL = {
  hane: ['#e5324e', '#7e1a2c'], tsuno: ['#2b4bd8', '#16255e'],
  inari: ['#e86a17', '#7e3405'], pon: ['#22b455', '#0d5c2a'],
  cho: ['#e84fa8', '#7e1e5c'], kamakiri: ['#4fc41a', '#256b08'],
  komori: ['#4a3fb8', '#241a5e'], kani: ['#e63c22', '#7e1a0c'],
  kame: ['#12805f', '#0a4634'], kabuto: ['#c07f16', '#5e3a08'],
  moriko: ['#7a55c0', '#3a2566'], ryu: ['#0da05c', '#065032'],
};
function shadeOf(def, code) {
  switch (code) {
    case 'p': return def.paper;
    case 'c': return def.color;
    case 'd': return def.dark;
    case 'a': return def.accent;
    case 'e': return CREAM;
    case 'g': return GOLD;
    case 'w': return '#ffffff';
    case 'k': return '#20242e';
    case 'l': return mix(def.color, '#ffffff', 0.3);
    case 's': return mix(def.color, def.dark, 0.52);
    default: return mix(def.color, def.dark, 0.28);
  }
}
const ART = {
  hane: { parts: [
    ['s',-26,-66,-58,-80,-50,-58,-24,-56],['c',-26,-60,-62,-62,-52,-46,-24,-50],
    ['l',-24,-52,-56,-40,-44,-34,-22,-44],
    ['d',-7,-40,-2,0,-11,0,-13,-38],['d',7,-40,12,0,3,0,1,-38],
    ['c',-30,-64,2,-88,30,-68,6,-44,-20,-44],['e',-20,-44,6,-44,16,-58,-8,-56],
    ['s',-24,-66,8,-84,22,-64,-4,-52],['l',-16,-64,10,-78,18,-60,-2,-52],
    ['c',-8,-62,12,-70,14,-56,0,-50],['g',10,-78,18,-60,12,-70],
    ['c',20,-72,30,-96,38,-94,30,-66],['e',26,-80,32,-94,36,-92,30,-72],
    ['c',28,-96,40,-100,42,-92,30,-90],['g',30,-98,24,-108,36,-100],
    ['g',40,-97,62,-91,40,-90],
  ], detail(def) { circ(34, -95, 2.6, INK); circ(34.9, -95.9, 1, '#ffffff'); } },
  tsuno: { parts: [
    ['d',-47,-68,-58,-46,-48,-44],
    ['d',-38,-32,-30,0,-19,0,-20,-32],['s',-14,-32,-7,0,2,0,1,-32],
    ['d',14,-32,20,0,30,0,28,-32],['s',30,-32,36,0,44,0,42,-32],
    ['e',-30,-6,-19,-6,-19,0,-30,0],['e',-7,-6,2,-6,2,0,-7,0],
    ['e',20,-6,30,-6,30,0,20,0],['e',36,-6,44,-6,44,0,36,0],
    ['c',-46,-80,28,-86,46,-58,36,-28,-32,-24,-48,-52],['l',-46,-80,28,-86,36,-64,-38,-62],
    ['s',-18,-84,8,-93,22,-84,0,-75],
    ['e',-32,-24,36,-28,28,-50,-26,-48],
    ['s',26,-68,50,-62,48,-32,28,-28],['e',36,-48,53,-45,51,-30,34,-28],
    ['e',28,-66,18,-92,40,-72],['e',42,-64,44,-88,54,-66],
    ['g',19,-91,24,-80,27,-74],['g',45,-87,50,-76,52,-68],
  ], detail(def) {
    circ(38, -52, 2.8, INK); circ(38.9, -52.9, 1, '#ffffff'); circ(48, -38, 1.8, INK);
    X.beginPath(); X.arc(44, -29, 4.2, 0.3, Math.PI - 0.4); X.strokeStyle = GOLD; X.lineWidth = 2; X.stroke();
  } },
  inari: { parts: [
    ['c',-27,-70,-53,-99,-33,-62],['e',-45,-92,-53,-99,-40,-84],
    ['l',-29,-58,-60,-84,-41,-46],['e',-52,-78,-60,-84,-46,-68],
    ['s',-28,-58,-58,-88,-44,-46,-26,-44],['s',-26,-46,-58,-30,-34,-28],
    ['d',-19,-30,-15,0,-8,0,-6,-28],['d',9,-28,15,0,21,0,19,-28],
    ['e',-15,-5,-8,-5,-8,0,-15,0],['e',15,-5,21,-5,21,0,15,0],
    ['c',-27,-60,16,-66,29,-44,10,-26,-17,-28],['l',-27,-60,16,-66,20,-54,-18,-50],
    ['e',-2,-62,16,-66,21,-44,2,-38],
    ['d',13,-48,10,-68,23,-54],['c',24,-52,27,-72,36,-50],['a',26,-57,28,-66,32,-55],
    ['c',14,-50,32,-44,30,-28,12,-34],['e',24,-46,40,-40,30,-30,20,-36],
    ['k',36,-42,42,-39,37,-35],
  ], detail(def) { circ(27, -44, 2.6, INK); circ(27.9, -44.9, 1, '#ffffff'); } },
  pon: { parts: [
    ['s',-30,-30,-47,-8,-38,0,-19,-16],['d',25,-28,41,-9,33,0,17,-15],
    ['g',-47,-5,-22,-5,-22,0,-47,0],['g',19,-5,44,-5,44,0,19,0],
    ['c',-47,-52,-31,-78,26,-80,47,-54,34,-26,-33,-24],['l',-31,-78,26,-80,36,-58,-28,-58],
    ['e',-31,-28,33,-28,27,-52,-25,-52],['s',-41,-48,-53,-29,-45,-22,-33,-36],
    ['m',-28,-56,-10,-60,-12,-34,-27,-36],['c',-24,-78,-12,-78,-14,-88,-22,-88],
    ['c',12,-78,24,-78,22,-88,14,-88],
  ], detail(def) {
    circ(-18, -90, 8.5, '#ffffff'); circ(18, -90, 8.5, '#ffffff');
    circ(-17, -90, 3.4, INK); circ(19, -90, 3.4, INK);
    circ(-18.2, -91.4, 1.3, '#ffffff'); circ(17.8, -91.4, 1.3, '#ffffff');
    X.beginPath(); X.arc(0, -44, 17, 0.25, Math.PI - 0.25); X.strokeStyle = def.dark; X.lineWidth = 2.4; X.stroke();
  } },
  cho: { parts: [
    ['c',-5,-70,-53,-106,-59,-62,-19,-50],['l',-14,-66,-44,-93,-46,-66,-18,-55],
    ['a',-38,-84,-31,-77,-38,-70,-45,-77],['e',-24,-58,-18,-53,-24,-48,-30,-53],
    ['c',7,-68,43,-95,47,-58,15,-49],['l',14,-64,36,-82,38,-58,16,-52],
    ['e',24,-72,30,-66,24,-60,18,-66],
    ['s',-7,-48,-47,-52,-41,-19,-9,-25],['l',-12,-44,-36,-46,-32,-28,-10,-32],
    ['s',7,-46,41,-50,37,-22,9,-26],
    ['d',-6,-73,6,-73,8,-19,-7,-19],['c',-5,-58,5,-58,6,-40,-5,-40],
  ], detail(def) {
    circ(0, -81, 8, def.dark); circ(-3, -82, 2.4, '#ffffff'); circ(3, -82, 2.4, '#ffffff');
    circ(-3.6, -82.6, 1.2, INK); circ(3.6, -82.6, 1.2, INK);
    line(-3, -87, -13, -101, def.dark, 2); line(3, -87, 13, -101, def.dark, 2);
    circ(-14, -102, 3, def.accent); circ(14, -102, 3, def.accent);
    line(-2, -30, -4, 0, def.dark, 2); line(3, -30, 5, 0, def.dark, 2);
  } },
  kamakiri: { parts: [
    ['s',-45,-52,-20,-65,-13,-44,-35,-35],['l',-45,-52,-56,-68,-36,-58],
    ['d',-17,-44,-25,0,-19,0,-8,-42],['d',1,-42,7,0,13,0,9,-40],['d',-31,-46,-41,-15,-35,-13,-24,-44],
    ['c',-19,-67,8,-73,15,-50,-9,-41],['e',-12,-52,4,-55,6,-44,-10,-43],
    ['s',4,-46,18,-36,14,-28,2,-36],
    ['s',10,-52,26,-40,22,-32,8,-42],['c',22,-40,44,-30,42,-20,20,-30],
    ['d',26,-31,30,-26,24,-27],['d',32,-28,36,-23,30,-24],
    ['l',20,-30,40,-18,38,-12,18,-22],['k',38,-14,44,-10,36,-8],
    ['c',10,-72,34,-78,24,-58],['l',14,-70,30,-74,24,-62],
  ], detail(def) {
    circ(16, -70, 5.5, '#eaffd0'); circ(28, -72, 4.6, '#eaffd0');
    circ(16.8, -69.6, 2.6, INK); circ(28.6, -71.6, 2.2, INK);
    circ(15.6, -71, 1.1, '#ffffff'); circ(27.4, -73, 1, '#ffffff');
    line(13, -77, 3, -93, def.dark, 1.8); line(22, -79, 18, -96, def.dark, 1.8);
    line(-38, -50, -24, -56, def.dark, 1.6); line(-34, -42, -22, -47, def.dark, 1.6);
  } },
  komori: { parts: [
    ['s',-13,-63,-59,-86,-56,-40,-46,-48,-38,-36,-30,-44,-22,-34,-14,-43],
    ['c',9,-61,54,-80,52,-36,43,-44,35,-32,27,-40,19,-30,8,-41],
    ['l',16,-56,43,-69,43,-43,18,-44],
    ['c',-13,-67,12,-67,17,-27,-13,-27],['e',-7,-60,8,-60,10,-32,-8,-32],
    ['d',-11,-67,11,-67,13,-79,-13,-79],['d',-10,-77,-16,-96,-3,-81],['d',10,-77,16,-96,3,-81],
    ['a',-8,-80,-11,-90,-5,-82],['a',8,-80,11,-90,5,-82],
  ], detail(def) {
    circ(-5, -71, 2.6, def.accent); circ(5, -71, 2.6, def.accent);
    circ(-5.7, -71.7, 0.9, '#ffffff'); circ(4.3, -71.7, 0.9, '#ffffff');
    poly([-4, -64, -1.5, -59, 1, -64], '#ffffff'); poly([1.5, -64, 4, -64, 2.8, -59], '#ffffff');
    line(-13, -63, -46, -48, alpha(def.dark, 0.55), 1.6); line(-13, -63, -30, -44, alpha(def.dark, 0.55), 1.6);
    line(9, -61, 43, -44, alpha(def.dark, 0.55), 1.6); line(9, -61, 27, -40, alpha(def.dark, 0.55), 1.6);
  } },
  kani: { parts: [
    ['d',-41,-28,-54,-7,-47,-3,-33,-21],['d',-25,-26,-32,-3,-26,-1,-15,-24],
    ['d',21,-26,17,-3,23,-1,30,-24],['d',37,-28,50,-6,44,-3,30,-21],
    ['s',-47,-41,-30,-35,-31,-22,-47,-26],['l',-44,-38,-34,-34,-35,-27,-44,-29],
    ['c',-50,-38,-39,-74,0,-86,39,-74,50,-38,36,-25,-37,-25],
    ['l',-39,-74,0,-86,39,-74,14,-58,-17,-58],
    ['m',-36,-68,-14,-56,-15,-34,-34,-38],['m',14,-56,36,-68,34,-38,15,-34],
    ['s',-17,-58,14,-58,11,-30,-13,-30],['e',-13,-30,11,-30,9,-24,-11,-24],
    ['d',-11,-84,-7,-98,-2,-84],['d',7,-84,11,-98,16,-84],
    ['s',28,-48,44,-52,46,-38,30,-34],
    ['c',40,-56,62,-58,64,-42,46,-34],['l',46,-36,64,-40,62,-30,44,-28],
    ['k',52,-44,58,-42,52,-38],
  ], detail(def) {
    circ(-4, -100, 5, '#ffffff'); circ(13, -100, 5, '#ffffff');
    circ(-4, -100, 2.4, INK); circ(13, -100, 2.4, INK);
    circ(-4.8, -100.9, 1.1, '#ffffff'); circ(12.2, -100.9, 1.1, '#ffffff');
    line(-8, -38, 10, -38, def.dark, 2.4);
  } },
  kame: { parts: [
    ['d',-41,-24,-54,-7,-41,-3,-28,-15],['d',27,-22,45,-5,33,-1,19,-13],
    ['c',-49,-30,-41,-74,0,-88,41,-74,49,-30],
    ['m',-38,-70,-16,-52,-17,-32,-38,-34],['m',16,-52,38,-70,38,-34,17,-32],
    ['s',-12,-80,12,-80,17,-62,8,-50,-8,-50,-17,-62],['l',-9,-82,9,-82,12,-68,-12,-68],
    ['m',-8,-48,8,-48,12,-32,-12,-32],
    ['g',-49,-30,49,-30,44,-19,-45,-19],
    ['e',35,-45,56,-41,54,-25,35,-23],['c',46,-43,56,-41,55,-31,44,-32],
  ], detail(def) {
    circ(48, -36, 2.6, INK); circ(48.9, -36.9, 1, '#ffffff');
    X.beginPath(); X.arc(47, -30, 5, 0.4, 1.7); X.strokeStyle = def.dark; X.lineWidth = 1.8; X.stroke();
  } },
  kabuto: { parts: [
    ['k',-29,-26,-36,0,-27,0,-19,-24],['k',-3,-24,-1,0,7,0,5,-24],['k',23,-26,31,0,38,0,29,-24],
    ['c',-41,-74,24,-80,43,-52,34,-25,-29,-23,-45,-46],
    ['s',-38,-70,-2,-74,-4,-30,-28,-28,-40,-44],['l',-2,-74,24,-78,34,-54,26,-32,-4,-30],
    ['l',-35,-68,-8,-71,-9,-58,-34,-56],
    ['d',-29,-23,34,-25,30,-34,-25,-33],
    ['d',23,-65,45,-59,43,-35,23,-31],
    ['g',29,-61,43,-98,54,-100,46,-57],['g',43,-98,62,-106,53,-88],
    ['g',17,-71,29,-90,36,-65],
  ], detail(def) {
    circ(35, -48, 2.8, INK); circ(35.9, -48.9, 1, '#ffffff');
    line(0, -78, -2, -34, def.dark, 2.6); line(38, -90, 48, -99, alpha(GOLD, 0.65), 2);
  } },
  moriko: { parts: [
    ['s',-37,-71,-52,-39,-39,-17,-28,-39],['s',37,-71,52,-39,39,-17,28,-39],
    ['l',-40,-60,-47,-40,-38,-24,-31,-42],['l',40,-60,47,-40,38,-24,31,-42],
    ['c',-35,-79,0,-92,35,-79,41,-33,24,-13,-25,-13,-41,-33],
    ['l',-23,-85,23,-85,25,-57,-25,-57],['e',-21,-57,21,-57,25,-15,-25,-15],
    ['e',-20,-88,20,-88,22,-62,-22,-62],['s',-22,-88,22,-88,14,-74,-14,-74],
    ['d',-25,-85,-32,-104,-12,-89],['d',25,-85,32,-104,12,-89],
    ['g',-8,-16,0,-8,8,-16,4,0,-4,0],
  ], detail(def) {
    circ(-11, -73, 7.5, '#ffffff'); circ(11, -73, 7.5, '#ffffff');
    circ(-11, -73, 3.6, INK); circ(11, -73, 3.6, INK);
    circ(-12.4, -74.4, 1.4, '#ffffff'); circ(9.6, -74.4, 1.4, '#ffffff');
    poly([-3, -64, 3, -64, 0, -58], GOLD);
  } },
  ryu: { parts: [
    ['g',-49,-31,-67,-47,-53,-14],['s',-47,-54,-22,-60,-20,-29,-45,-27],
    ['c',-25,-74,-2,-82,0,-49,-23,-45],['e',-20,-44,0,-48,-1,-36,-19,-34],
    ['l',-3,-86,24,-90,29,-57,1,-53],['e',3,-52,26,-56,25,-44,4,-42],
    ['d',-9,-48,-5,-23,2,-23,0,-46],['d',17,-56,23,-31,29,-31,25,-54],
    ['g',-6,-25,2,-25,-1,-19],['g',22,-33,30,-33,27,-27],
    ['s',21,-90,14,-78,20,-70],['c',21,-90,42,-94,47,-76,28,-67,19,-75],
    ['e',39,-86,58,-80,41,-69],['s',28,-67,44,-70,40,-62,26,-62],
    ['g',25,-92,19,-108,32,-96],['g',-14,-80,-20,-94,-6,-85],['g',8,-87,4,-100,16,-91],
  ], detail(def) {
    circ(33, -83, 2.8, INK); circ(33.9, -83.9, 1, '#ffffff'); circ(49, -80, 1.5, INK);
    line(46, -74, 61, -70, def.accent, 2.2); line(44, -69, 58, -62, def.accent, 1.7);
  } },
};

// pose-aware figure, facing +x. pose = {state, stateT, move, flashT, parryT, t}
function figure(def, pattern, pose) {
  const art = ART[def.id];
  if (!art) return;
  const P = PAL[def.id];
  if (P) def = { ...def, color: P[0], dark: P[1] };
  const st = pose.state || 'idle';
  X.save();
  if (st === 'crouch' || st === 'block') { X.translate(0, 2); X.scale(1.04, 0.9); }
  if (st === 'hit') X.rotate(-0.09);
  if (st === 'blockstun') X.rotate(-0.05);
  if (st === 'crumpled') { X.translate(0, 1); X.scale(1.18, 0.46); X.rotate(0.1); }
  if (st === 'attack') { X.rotate(0.05); X.translate(5, 0); }
  if (st === 'win') X.translate(0, -2 - Math.sin((pose.t || 0) * 0.12) * 1.6);
  if (st === 'walk') X.translate(0, Math.abs(Math.sin(pose.walkPhase || 0)) * -1.6);
  for (const part of art.parts) {
    const pts = part.slice(1);
    poly(pts, shadeOf(def, part[0]));
    pathOf(pts);
    X.strokeStyle = 'rgba(26,15,4,0.36)';
    X.lineWidth = 1.25;
    X.stroke();
  }
  // interior fold seams: two crease strokes per major facet, centroid to corners
  for (const part of art.parts) {
    const pts = part.slice(1);
    const n = pts.length / 2;
    let cx = 0, cy = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < pts.length; i += 2) {
      cx += pts[i]; cy += pts[i + 1];
      x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]);
      y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]);
    }
    cx /= n; cy /= n;
    if (x1 - x0 < 26 || y1 - y0 < 26) continue;
    const far = [];
    for (let i = 0; i < pts.length; i += 2) far.push([(pts[i] - cx) ** 2 + (pts[i + 1] - cy) ** 2, i]);
    far.sort((a, b) => b[0] - a[0]);
    line(cx, cy, pts[far[0][1]], pts[far[0][1] + 1], alpha(def.dark, 0.38), 1.15);
    if (far.length > 1) line(cx, cy, pts[far[1][1]], pts[far[1][1] + 1], alpha(def.dark, 0.28), 1);
  }
  if (pattern > 0) {
    X.save();
    X.beginPath();
    for (const part of art.parts) {
      const pts = part.slice(1);
      X.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) X.lineTo(pts[i], pts[i + 1]);
      X.closePath();
    }
    X.clip();
    drawPattern(pattern, 110, 104, '#1c1508');
    X.restore();
  }
  art.detail(def);
  if (st === 'attack' && pose.move) {
    const m = pose.move.def;
    const t = pose.stateT || 0;
    const pr = t < m.startup ? 0.35 + 0.65 * (t / Math.max(1, m.startup)) : Math.max(0.25, 1 - (t - m.startup - m.active) / Math.max(1, m.recovery + m.active));
    if (m.kind === 'projectile') {
      if (t <= m.startup + 2) poly([44, -60, 62, -54, 44, -48], def.paper);
    } else {
      const ext = 26 + m.range * 0.62 * pr;
      const col = pose.move.kind === 'super' || pose.move.kind === 'special' ? def.accent : mix(def.color, '#ffffff', 0.3);
      poly([30, -64, 44 + ext, -55, 44 + ext * 0.9, -43, 30, -45], col);
      if (m.damage >= 10) poly([36, -70, 44 + ext * 0.94, -58, 36, -50], alpha(def.accent, 0.5));
    }
  }
  X.restore();
  if (st === 'block' || st === 'blockstun') drawFan(def, pose);
}
function drawFan(def, pose) {
  // undo the unequal figure scale so the fan stays round, in body pixels
  const ux = def.width / 100, uy = def.height / 100;
  const px = 60 * ux, py = -60 * uy;
  const R = def.height * (pose.state === 'blockstun' ? 0.37 : 0.40);
  X.save();
  X.translate(px, py);
  X.scale(1 / ux, 1 / uy);

  X.rotate(pose.state === 'blockstun' ? 0.30 : 0.38);
  const blades = 11, a0 = -2.92, a1 = -0.24;
  for (let i = 0; i < blades; i += 1) {
    const a = a0 + ((a1 - a0) * i) / blades;
    const b = a0 + ((a1 - a0) * (i + 1)) / blades;
    poly([0, 0, Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R],
      i % 2 ? mix(def.color, def.paper, 0.5) : def.paper);
    line(0, 0, Math.cos(a) * R, Math.sin(a) * R, alpha(def.dark, 0.35), 1.1);
  }
  X.beginPath();
  X.arc(0, 0, R, a0, a1);
  X.strokeStyle = def.accent;
  X.lineWidth = 3.2;
  X.stroke();
  X.beginPath();
  X.arc(0, 0, R * 0.66, a0, a1);
  X.strokeStyle = alpha(def.dark, 0.3);
  X.lineWidth = 1.4;
  X.stroke();
  if ((pose.parryT ?? 99) <= MATCH.parryWindow) {
    X.beginPath();
    X.arc(0, 0, R * 0.84, a0, a1);
    X.strokeStyle = alpha(GOLD, 0.9);
    X.lineWidth = 2.6;
    X.stroke();
  }
  line(0, 0, 3, 15, def.dark, 4.4);
  line(0, 0, -4, 14, def.dark, 3.4);
  circ(0, 0, 3.4, def.dark);
  X.restore();
}
function paperBall(def, x, y, s) {
  X.save();
  X.translate(x, y);
  X.scale(s, s);
  const cols = ['#cfc4ae', def.paper, '#b7ab93', mix(def.paper, def.dark, 0.35), '#ded2ba'];
  const lumps = [[-26, -6, -12, -26, 4, -24, 10, -4, -6, 2, -22, 2], [2, -24, 20, -20, 27, -4, 10, -4], [-22, 2, -4, -4, 8, 2, -4, 6, -18, 6], [6, -2, 24, -2, 18, 6, 4, 6], [-2, -28, 10, -26, 4, -16, -6, -18]];
  lumps.forEach((p, i) => poly(p, cols[i % cols.length]));
  poly([14, -14, 30, -22, 24, -6], def.accent);
  poly([-38, -2, -26, -8, -28, 4], mix(def.paper, def.dark, 0.2));
  X.restore();
}
// world-space fighter (reflection is the caller's job)
export function drawFighter(f, t, refl = false) {
  const def = f.def;
  if (refl) {
    if (f.state === 'ko') { paperBall(def, f.x, f.y, def.width / 88); return; }
    X.save();
    X.translate(f.x, f.y);
    X.scale(f.facing * (def.width / 100) * 1.07, (def.height / 100) * 1.07);
    figure(def, f.pattern || 0, f);
    X.restore();
    return;
  }
  X.save();
  X.translate(f.x, ARENA.groundY + 10);
  X.beginPath();
  X.ellipse(0, 0, def.width * 0.74, 11, 0, 0, Math.PI * 2);
  X.fillStyle = 'rgba(0,0,0,0.15)';
  X.fill();
  X.beginPath();
  X.ellipse(0, 0, def.width * 0.5, 7, 0, 0, Math.PI * 2);
  X.fillStyle = 'rgba(0,0,0,0.30)';
  X.fill();
  X.restore();
  if (f.state === 'ko') { paperBall(def, f.x, f.y, def.width / 88); return; }
  X.save();
  X.translate(f.x, f.y);
  X.scale(f.facing * (def.width / 100) * 1.07, (def.height / 100) * 1.07);
  figure(def, f.pattern || 0, f);
  X.restore();
}
export function drawFigureAt(def, pattern, x, y, heightPx, facing = 1, pose = {}) {
  X.save();
  X.translate(x, y);
  X.scale(facing * ((heightPx * def.width) / (100 * def.height)), heightPx / 100);
  figure(def, pattern, { state: 'idle', t: 0, ...pose });
  X.restore();
}
export function drawBallAt(def, x, y, s) { paperBall(def, x, y, s); }


function drawProjectile(pr) {
  X.save();
  X.translate(pr.x, pr.y);
  const dir = pr.vx >= 0 ? 1 : -1;
  X.scale(dir, 1);
  if (pr.disc) {
    X.rotate(pr.x * 0.04 * dir);
    circ(0, 0, pr.radius * 0.8, mix(pr.color, '#ffffff', 0.25));
    circ(0, 0, pr.radius * 0.45, pr.color);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      line(0, 0, Math.cos(a) * pr.radius * 0.75, Math.sin(a) * pr.radius * 0.75, 'rgba(20,16,8,0.4)', 2);
    }
  } else {
    poly([16, 0, -11, -8, -6, 0, -11, 8], PAPER);
    poly([16, 0, -6, 0, -11, -8], pr.color);
    line(-11, -8, -11, 8, 'rgba(20,16,8,0.35)', 1.5);
  }
  X.restore();
}
function starPts(cx, cy, r, rot) {
  const pts = [];
  for (let i = 0; i < 8; i += 1) {
    const a = rot + (i / 8) * Math.PI * 2;
    const rr = i % 2 ? r * 0.42 : r;
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  return pts;
}

function burstPts(cx, cy, r, rot) {
  const pts = [];
  for (let i = 0; i < 16; i += 1) {
    const a = rot + (i / 16) * Math.PI * 2;
    const rr = i % 2 ? r * 0.38 : r;
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  return pts;
}
function drawParticles(fx) {
  // hero burst: a tight star cluster also gets one big layered burst at its centroid
  const stars = fx.particles.filter((p) => p.kind === 'star');
  let hero = null;
  if (stars.length >= 5) {
    const mx = stars.map((p) => p.x).sort((a, b) => a - b)[stars.length >> 1];
    const my = stars.map((p) => p.y).sort((a, b) => a - b)[stars.length >> 1];
    const cl = stars.filter((p) => Math.abs(p.x - mx) < 135 && Math.abs(p.y - my) < 135);
    if (cl.length >= 5) {
      hero = {
        x: cl.reduce((s, p) => s + p.x, 0) / cl.length,
        y: cl.reduce((s, p) => s + p.y, 0) / cl.length,
        a: cl.reduce((s, p) => s + Math.max(0, p.life / p.max), 0) / cl.length,
        rot: cl[0].rot, block: cl[0].color === '#9fd8ff', set: new Set(cl),
      };
    }
  }
  for (const p of fx.particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'spark') {
      X.globalAlpha = a;
      line(p.x, p.y, p.x - p.vx * 1.6, p.y - p.vy * 1.6, p.color, p.size * 0.8);
    } else if (p.kind === 'star') {
      X.globalAlpha = a;
      const r = p.size * (0.75 + a * 0.5) * (hero && hero.set.has(p) ? 0.38 : 1);
      if (p.color === '#9fd8ff') { // blocked hit: silver-white burst
        poly(burstPts(p.x, p.y, r, p.rot), '#d7e5f2');
        poly(burstPts(p.x, p.y, r * 0.6, p.rot), '#ffffff');
        circ(p.x, p.y, r * 0.2, '#9fd8ff');
      } else { // signature burst: red star, white star, gold core
        poly(burstPts(p.x, p.y, r, p.rot), '#d93625');
        poly(burstPts(p.x, p.y, r * 0.62, p.rot), '#ffffff');
        poly(burstPts(p.x, p.y, r * 0.32, p.rot), GOLD);
      }
    } else if (p.kind === 'ring') {
      X.globalAlpha = a * 0.9;
      X.beginPath(); X.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      X.strokeStyle = p.color; X.lineWidth = 3; X.stroke();
    } else if (p.kind === 'paper') {
      X.globalAlpha = a;
      X.save(); X.translate(p.x, p.y); X.rotate(p.rot);
      rect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66, p.color);
      X.restore();
    } else if (p.kind === 'dust') {
      X.globalAlpha = a * 0.5;
      circ(p.x, p.y, p.size, p.color);
    }
  }
  X.globalAlpha = 1;
  if (hero) {
    const r = 62 + (1 - hero.a) * 14;
    X.globalAlpha = Math.min(1, hero.a * 1.25);
    if (hero.block) { // blocked hit: silver-white hero burst
      poly(burstPts(hero.x, hero.y, r, hero.rot), '#d7e5f2');
      poly(burstPts(hero.x, hero.y, r * 0.62, hero.rot), '#ffffff');
      circ(hero.x, hero.y, r * 0.2, '#9fd8ff');
    } else { // signature burst: red star, white star, gold core
      poly(burstPts(hero.x, hero.y, r, hero.rot), '#d93625');
      poly(burstPts(hero.x, hero.y, r * 0.62, hero.rot), '#ffffff');
      poly(burstPts(hero.x, hero.y, r * 0.32, hero.rot), GOLD);
    }
    X.globalAlpha = 1;
  }
}


const STAGE_STYLE = {
  night: { wall: ['#c8ad76', '#a5854f'], desk: ['#a87e4f', '#77562f'], tint: 'rgba(255,186,92,0.06)' },
  window: { wall: ['#bcc7ba', '#94a58e'], desk: ['#a87e4f', '#77562f'], tint: 'rgba(190,220,255,0.05)' },
  drafting: { wall: ['#bfcbd2', '#93a7b1'], desk: ['#a87e4f', '#77562f'], tint: 'rgba(150,200,255,0.05)' },
  shelf: { wall: ['#c9ae7c', '#a5854f'], desk: ['#9a6c3e', '#6f4a26'], tint: 'rgba(255,186,92,0.06)' },
  kitchen: { wall: ['#e0d0a6', '#bfa87a'], desk: ['#a87e4f', '#77562f'], tint: 'rgba(255,230,170,0.06)' },
  class: { wall: ['#cfbc94', '#ab9668'], desk: ['#a87e4f', '#77562f'], tint: 'rgba(255,210,120,0.05)' },
  piano: { wall: ['#a37f4e', '#7d5a30'], desk: ['#54381e', '#38240f'], tint: 'rgba(255,200,120,0.05)' },
};
function vgrad(x, y, w, h, c0, c1) {
  const g = X.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  X.fillStyle = g; X.fillRect(x, y, w, h);
}
function lampP(x, flip, t) {
  line(x, 612, x + 34 * flip, 468, '#0e0c10', 9);
  poly([x + 8 * flip, 470, x + 62 * flip, 470, x + 48 * flip, 428, x + 20 * flip, 428], '#14100c');
  const g = X.createRadialGradient(x + 36 * flip, 478, 6, x + 36 * flip, 478, 120);
  g.addColorStop(0, 'rgba(255,214,130,0.5)'); g.addColorStop(1, 'rgba(255,214,130,0)');
  X.fillStyle = g; X.fillRect(x + 36 * flip - 120, 358, 240, 240);
}
function plantP(x, y, s, dark = false) {
  poly([x - 13 * s, y, x + 13 * s, y, x + 9 * s, y - 18 * s, x - 9 * s, y - 18 * s], dark ? '#0c0e12' : '#7a4a2c');
  const c = dark ? '#0c0e12' : '#2e7d4f';
  poly([x, y - 16 * s, x - 20 * s, y - 40 * s, x - 2 * s, y - 34 * s], c);
  poly([x, y - 16 * s, x + 4 * s, y - 46 * s, x + 10 * s, y - 30 * s], c);
  poly([x, y - 16 * s, x + 22 * s, y - 36 * s, x + 6 * s, y - 26 * s], c);
}
function booksH(x, y, n, seed) {
  const r = rnd(seed);
  const cols = ['#96543a', '#5f6b4a', '#a08b57', '#6b7040', '#7a6248'];
  let cy = y;
  for (let i = 0; i < n; i += 1) {
    const w = 92 + r() * 42, h = 15 + r() * 7;
    cy -= h;
    rect(x - w / 2, cy, w, h, cols[Math.floor(r() * cols.length)]);
    rect(x - w / 2 + 8, cy + h / 2 - 1.5, w - 16, 3, 'rgba(255,255,255,0.35)');
  }
}
function booksRow(x, yBase, w, seed, hMax) {
  const r = rnd(seed);
  const cols = ['#8a6d3b', '#6b7040', '#a08b57', '#96543a', '#7a6248', '#5f6b4a', '#b09a68', '#74604a'];
  let cx = x;
  while (cx < x + w - 16) {
    const bw = 17 + r() * 16, bh = hMax * (0.72 + r() * 0.28);
    rect(cx, yBase - bh, bw, bh, cols[Math.floor(r() * cols.length)]);
    rect(cx + 3, yBase - bh + 8, bw - 6, 3, 'rgba(255,255,255,0.28)');
    cx += bw + 2.5;
  }
}
function frameP(x, y, w, h, glyph) {
  rect(x - 6, y - 6, w + 12, h + 12, '#6b4f2a');
  rect(x, y, w, h, '#7d94a8');
  if (glyph === 'mountain') {
    poly([x + w * 0.16, y + h * 0.82, x + w * 0.5, y + h * 0.28, x + w * 0.84, y + h * 0.82], '#5f7d95');
    poly([x + w * 0.5, y + h * 0.28, x + w * 0.64, y + h * 0.52, x + w * 0.5, y + h * 0.62, x + w * 0.38, y + h * 0.5], '#e8eef7');
  } else {
    for (let i = 0; i < 5; i += 1) {
      const a = -2.5 + i * 0.42;
      poly([x + w / 2, y + h * 0.78, x + w / 2 + Math.cos(a) * w * 0.34, y + h * 0.78 + Math.sin(a) * w * 0.34, x + w / 2 + Math.cos(a + 0.2) * w * 0.34, y + h * 0.78 + Math.sin(a + 0.2) * w * 0.34], i % 2 ? '#9fb6d8' : '#e8eef7');
    }
  }
}
function mugP(x, y, c) {
  rect(x - 11, y - 20, 22, 20, c);
  X.beginPath(); X.arc(x + 14, y - 10, 7, -1.2, 1.2); X.strokeStyle = c; X.lineWidth = 3.4; X.stroke();
}
function stackP(x, y) {
  rect(x - 34, y - 8, 68, 8, '#e9e2d0'); rect(x - 30, y - 15, 62, 7, '#f5efdd'); rect(x - 33, y - 22, 58, 7, '#e2dac4');
}
function cupP(x, y) {
  poly([x - 14, y, x + 14, y, x + 10, y - 26, x - 10, y - 26], '#31435f');
  line(x - 6, y - 24, x - 12, y - 58, '#c9a227', 3.4); line(x + 1, y - 25, x + 2, y - 62, '#a03d4a', 3.4); line(x + 7, y - 24, x + 14, y - 54, '#4a7a5b', 3.4);
}
function luxe(t, gloss) {

  for (const cx of [305, 975]) {
    const g = X.createLinearGradient(0, -20, 0, 620);
    g.addColorStop(0, 'rgba(255,242,205,0.17)'); g.addColorStop(1, 'rgba(255,242,205,0.02)');
    poly([cx - 26, -20, cx + 26, -20, cx + 185, 620, cx - 185, 620], g);
    const r = rnd(cx);
    for (let i = 0; i < 5; i += 1) {
      const mx = cx + (r() - 0.5) * 190 + Math.sin(t * 0.011 + i * 1.7 + cx) * 9;
      const my = 70 + ((r() * 430 + t * 0.32 + i * 61) % 430);
      X.globalAlpha = 0.22;
      circ(mx, my, 1.7, '#fff3cf');
    }
    X.globalAlpha = 1;
    const pg = X.createRadialGradient(cx, 614, 8, cx, 614, 250);
    pg.addColorStop(0, `rgba(255,236,190,${gloss})`); pg.addColorStop(1, 'rgba(255,236,190,0)');
    X.save(); X.translate(cx, 614); X.scale(1, 0.12); X.translate(-cx, -614);
    X.fillStyle = pg; X.fillRect(cx - 250, 364, 500, 500);
    X.restore();
  }
  const sg = X.createLinearGradient(0, 612, 0, 690);
  sg.addColorStop(0, 'rgba(255,255,255,0.10)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  X.fillStyle = sg; X.fillRect(-200, 612, 1680, 78);
}
function drawStage(id, t) {
  const st = STAGE_STYLE[id] || STAGE_STYLE.night;
  vgrad(-200, -140, 1680, 700, st.wall[0], st.wall[1]);
  vgrad(-200, 545, 1680, 480, st.desk[0], st.desk[1]);
  if (id === 'night') {
    lampP(150, 1, t); cupP(405, 612); stackP(255, 612); booksH(950, 612, 3, 7); frameP(1058, 66, 168, 196, 'mountain');
    rect(58, 196, 34, 34, 'rgba(255,217,74,0.75)'); rect(104, 226, 30, 30, 'rgba(255,159,176,0.7)'); rect(72, 268, 32, 32, 'rgba(159,216,255,0.7)');
  } else if (id === 'window') {
    rect(238, 30, 804, 448, '#3a2e22'); vgrad(254, 46, 772, 416, '#b9cbdd', '#84a0b8');
    line(640, 46, 640, 462, '#3a2e22', 12); line(254, 254, 1026, 254, '#3a2e22', 12);
    poly([254, 462, 420, 330, 560, 462], '#7d8f6d'); poly([520, 462, 700, 350, 850, 462], '#67795a');
    const r = rnd(31);
    X.globalAlpha = 0.35;
    for (let i = 0; i < 9; i += 1) { const sx = 280 + r() * 720, sy = 60 + r() * 200; line(sx, sy, sx - 5, sy + 34 + r() * 40, '#dfeaf7', 2); }
    X.globalAlpha = 1;
    rect(196, 24, 58, 486, '#6b4438'); rect(1026, 24, 58, 486, '#6b4438');
    plantP(168, 478, 1.1);
    X.globalAlpha = 0.12; circ(430, 640, 60, '#ffffff'); circ(880, 652, 44, '#ffffff'); X.globalAlpha = 1;
  } else if (id === 'drafting') {
    rect(296, 56, 688, 384, '#4a7ba6');
    X.globalAlpha = 0.22;
    for (let gx = 330; gx < 984; gx += 34) line(gx, 56, gx, 440, '#ffffff', 1);
    for (let gy = 90; gy < 440; gy += 34) line(296, gy, 984, gy, '#ffffff', 1);
    X.globalAlpha = 0.85;
    poly([430, 380, 700, 380, 700, 160], 'rgba(255,255,255,0)');
    X.beginPath(); X.moveTo(430, 380); X.lineTo(700, 380); X.lineTo(700, 160); X.closePath(); X.strokeStyle = '#eaf4ff'; X.lineWidth = 3; X.stroke();
    X.beginPath(); X.arc(800, 200, 62, 0, Math.PI * 2); X.strokeStyle = '#eaf4ff'; X.lineWidth = 3; X.stroke();
    line(738, 200, 862, 200, '#eaf4ff', 2); line(560, 420, 900, 420, '#eaf4ff', 2);
    X.globalAlpha = 1;
    lampP(1140, -1, t);
    for (let i = 0; i < 3; i += 1) { rrect(118 + i * 40, 548, 30, 64, 13, i % 2 ? '#7fa8cc' : '#a8c4de', 'rgba(0,0,0,0.25)', 1.5); }
    X.globalAlpha = 0.2; X.beginPath(); X.arc(760, 648, 22, 0, Math.PI * 2); X.strokeStyle = '#2a1a0c'; X.lineWidth = 4; X.stroke(); X.globalAlpha = 1;
  } else if (id === 'shelf') {
    rect(46, 470, 1188, 15, '#6f4a26'); booksRow(58, 470, 1160, 5, 168);
    rect(46, 298, 1188, 15, '#6f4a26'); booksRow(58, 298, 1160, 11, 118);
    lampP(120, 1, t); frameP(1010, 484, 118, 128, 'fan'); plantP(1150, 612, 1.1); stackP(300, 612);
  } else if (id === 'kitchen') {
    for (let gy = 120; gy < 480; gy += 46) line(-200, gy, 1480, gy, 'rgba(122,92,40,0.30)', 1.6);
    for (let gx = -160; gx < 1480; gx += 58) line(gx, 110, gx, 480, 'rgba(122,92,40,0.30)', 1.2);
    line(490, 168, 930, 168, '#191512', 6);
    line(560, 168, 560, 216, '#191512', 4); circ(560, 232, 15, '#191512');
    line(700, 168, 700, 208, '#191512', 4); rect(686, 208, 28, 40, '#191512');
    line(830, 168, 830, 204, '#191512', 4); X.beginPath(); X.ellipse(830, 228, 13, 24, 0, 0, Math.PI * 2); X.strokeStyle = '#191512'; X.lineWidth = 4; X.stroke();
    rect(852, 322, 308, 12, '#241c14');
    for (let i = 0; i < 3; i += 1) { rrect(876 + i * 96, 268, 58, 54, 8, 'rgba(200,220,235,0.4)', 'rgba(0,0,0,0.3)', 1.5); rect(890 + i * 96, 258, 30, 10, '#5a4632'); }
    X.beginPath(); X.arc(150, 606, 46, 0.15, Math.PI - 0.15); X.fillStyle = '#5a4632'; X.fill();
    circ(128, 592, 14, '#d94f3d'); circ(158, 586, 15, '#e8a13c'); circ(172, 594, 13, '#7fae4c');
    mugP(1062, 612, '#a03d4a');
    rect(838, 692, 364, 150, '#17181d'); rect(858, 716, 324, 8, '#3c3f47');
  } else if (id === 'class') {
    rect(232, 44, 816, 358, '#5a4632'); rect(244, 56, 792, 334, '#24382c');
    txt('3 + 4 = 7', 330, 116, 30, 'rgba(255,255,255,0.82)', 'left');
    txt('a² + b² = c²', 700, 300, 24, 'rgba(255,255,255,0.66)', 'left');
    X.beginPath();
    { const sp = starPts(880, 156, 34, -0.4); X.moveTo(sp[0], sp[1]); for (let i = 2; i < sp.length; i += 2) X.lineTo(sp[i], sp[i + 1]); X.closePath(); }
    X.strokeStyle = 'rgba(255,255,255,0.65)'; X.lineWidth = 2.6; X.stroke();
    X.beginPath(); X.moveTo(330, 330); X.lineTo(430, 250); X.lineTo(530, 330); X.closePath(); X.strokeStyle = 'rgba(255,255,255,0.7)'; X.lineWidth = 3; X.stroke();
    rect(244, 390, 792, 8, '#6b4f2a');
    circ(1136, 128, 36, '#e8e2d0'); circ(1136, 128, 30, '#f7f2df');
    line(1136, 128, 1136, 108, '#232833', 3.4); line(1136, 128, 1152, 138, '#232833', 3.4); circ(1136, 128, 3.6, '#232833');
    booksH(140, 612, 3, 21); stackP(950, 612);
    circ(1088, 598, 14, '#d94f3d'); poly([1088, 584, 1096, 574, 1102, 584], '#4a7a5b');
  } else if (id === 'piano') {
    poly([-200, 200, 700, -140, 1480, -140, 500, 300], 'rgba(255,255,255,0.08)');
    rect(36, 612, 1208, 34, '#e8e4da');
    for (let kx = 36; kx < 1244; kx += 24) line(kx, 612, kx, 646, '#9a958a', 1.4);
    for (let kx = 52; kx < 1244; kx += 24) { if ((kx / 24) % 7 !== 3 && (kx / 24) % 7 !== 0) rect(kx, 612, 13, 21, '#0c0c10'); }
    rect(36, 612, 1208, 34, 'rgba(30,16,4,0.22)');
    poly([138, 612, 168, 470, 198, 612], '#241a12'); rect(128, 606, 80, 8, '#171008');
    const sw = Math.sin(t * 0.045) * 0.32;
    line(168, 486, 168 + Math.sin(sw) * 62, 486 - Math.cos(sw) * 62, GOLD, 3.4); circ(168 + Math.sin(sw) * 62, 486 - Math.cos(sw) * 62, 5, GOLD);
    rect(948, 292, 158, 116, CREAM); rect(948, 292, 158, 116, 'rgba(0,0,0,0)');
    for (let i = 0; i < 5; i += 1) line(962, 318 + i * 16, 1092, 318 + i * 16, '#8a8272', 1.6);
    const r = rnd(9);
    for (let i = 0; i < 9; i += 1) circ(970 + r() * 110, 312 + Math.floor(r() * 5) * 16, 3.2, '#3a362c');
    line(1027, 408, 1000, 612, '#0c0c10', 5); line(1027, 408, 1056, 612, '#0c0c10', 5);
    plantP(1168, 612, 1.25, true);
  }
  luxe(t, id === 'piano' ? 0.14 : 0.15);
  rect(-200, -140, 1680, 1170, st.tint);
}

// fight view
function camMap(cam, wx, wy) {
  return [(wx - cam.cx) * cam.scale + 640, (wy - ARENA.groundY) * cam.scale + 604];
}
function drawRuler(gy, alphaV) {
  const y0 = gy + 26;
  X.save();
  X.globalAlpha = alphaV;
  const g = X.createLinearGradient(0, y0, 0, y0 + 64);
  g.addColorStop(0, '#cfa75f'); g.addColorStop(1, '#a37c3c');
  X.fillStyle = g; X.fillRect(0, y0, 1280, 64);
  rect(0, y0, 1280, 3, 'rgba(255,240,200,0.5)');
  rect(0, y0 + 61, 1280, 3, 'rgba(60,40,10,0.45)');
  for (let cm = 0; cm <= ARENA.rulerCm; cm += 1) {
    const x = (cm / ARENA.rulerCm) * 1280;
    line(x, y0 + 4, x, y0 + (cm % 5 === 0 ? 20 : 12), 'rgba(74,52,16,0.8)', 1.6);
    if (cm % 5 === 0) txt(`${cm}`, x + (cm === 0 ? 8 : cm === ARENA.rulerCm ? -8 : 0), y0 + 40, 13, '#4a3410');
  }
  X.restore();
}
function drawCaption(cap, gy) {
  const s = cap.line2 ? `${cap.line1} — ${cap.line2}` : cap.line1;
  X.font = FONT(23);
  const w = X.measureText(s).width + 48;
  const x = 640 - w / 2, y = gy - 28;
  X.save();
  X.globalAlpha = Math.min(1, cap.life / 10);
  rrect(x, y, w, 46, 7, 'rgba(10,13,20,0.92)', 'rgba(255,255,255,0.22)', 1.5);
  rect(x, y, 7, 46, cap.color);
  txt(s, 640 + 4, y + 24, 23, '#ffffff');
  X.restore();
}
function starShape(cx, cy, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  poly(pts, fill);
}
function hpBar(f, x, y, w, mirror) {
  const frac = Math.max(0, f.hp / f.maxHp);
  const ghost = Math.max(frac, Math.min(1, (f._ghost ?? f.hp) / f.maxHp));
  rrect(x, y, w, 30, 6, 'rgba(10,14,26,0.92)', 'rgba(20,14,6,0.9)', 2);
  X.save();
  rrect(x + 3, y + 3, w - 6, 24, 4, 'rgba(0,0,0,0)');
  X.clip();
  const gx = mirror ? x + w - w * ghost : x;
  rect(gx, y + 3, w * ghost, 24, '#ffe9a8');
  const hx2 = mirror ? x + w - w * frac : x;
  const g = X.createLinearGradient(0, y + 3, 0, y + 27);
  if (mirror) { g.addColorStop(0, '#7db1ff'); g.addColorStop(1, '#2f5fd0'); }
  else { g.addColorStop(0, '#ff8a5c'); g.addColorStop(1, '#d93a26'); }
  X.fillStyle = g; X.fillRect(hx2, y + 3, w * frac, 24);
  X.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 10; i += 1) X.fillRect(x + (w * i) / 10, y + 3, 1.6, 24);
  X.restore();
  rect(mirror ? x + 1 : x + w - 7, y + 3, 6, 24, GOLD);
  if (ghost > frac + 0.01) {
    const bx = mirror ? x + w - w * frac : x + w * frac;
    X.beginPath();
    X.moveTo(bx, y + 3);
    for (let yy = y + 3; yy < y + 27; yy += 6) X.lineTo(bx + ((yy / 6) % 2 ? -3.5 : 3.5), Math.min(y + 27, yy + 6));
    X.strokeStyle = '#ffffff'; X.lineWidth = 2.4; X.stroke();
  }
}
// floating fight HUD: portrait, tabs, segmented bar, crease squares, stars
function hudFloat(g, f, side) {
  const left = side === 1;
  const d = f.def;
  const px = left ? 12 : 1152;
  rrect(px, 8, 116, 116, 10, d.dark, d.color, 2.5);
  drawFigureAt(d, f.pattern || 0, px + 58, 118, 94, left ? 1 : -1);
  const sideLabel = g.training && side === 2 ? 'TRAINING DUMMY' : `PLAYER ${side}`;
  X.font = FONTX(21);
  const nw = Math.max(104, X.measureText(d.name).width + 26);
  X.font = FONT(15);
  const sw = X.measureText(sideLabel).width + 24;
  if (left) {
    rrect(140, 28, nw, 42, 6, CREAM);
    txt(d.name, 140 + nw / 2, 50, 21, INK, 'center', FONTX);
    rrect(146 + nw, 28, sw, 42, 6, 'rgba(13,17,30,0.92)');
    txt(sideLabel, 146 + nw + sw / 2, 50, 15, CREAM, 'center', FONTX);
  } else {
    rrect(1140 - nw, 28, nw, 42, 6, CREAM);
    txt(d.name, 1140 - nw / 2, 50, 21, INK, 'center', FONTX);
    rrect(1134 - nw - sw, 28, sw, 42, 6, 'rgba(13,17,30,0.92)');
    txt(sideLabel, 1134 - nw - sw / 2, 50, 15, CREAM, 'center', FONTX);
  }
  hpBar(f, left ? 140 : 704, 82, 436, !left);
  const n = Math.max(0, Math.min(7, Math.ceil((f.crease / MATCH.creaseMax) * 7)));
  for (let i = 0; i < 7; i += 1) {
    const sx = left ? 140 + i * 29 : 1117 - i * 29;
    rrect(sx, 122, 23, 23, 2, i < n ? '#ffffff' : 'rgba(255,255,255,0.16)', 'rgba(0,0,0,0.4)', 1.2);
    if (i < n) poly([sx + 5, 138, sx + 11.5, 129, sx + 18, 138], 'rgba(90,60,10,0.5)');
  }
  txt(`CREASE ${n} OF 7 · ${d.arch} · ${d.gsm} GSM`, left ? 140 : 1140, 163, 11.5, 'rgba(255,246,218,0.85)', left ? 'left' : 'right');
  for (let i = 0; i < MATCH.roundsToWin; i += 1) {
    const sx = left ? 512 - i * 34 : 768 + i * 34;
    starShape(sx, 149, 11, i < f.roundsWon ? GOLD : 'rgba(160,170,190,0.4)');
  }
}
function foldMeter(g, f, side, t) {
  const left = side === 1;
  const x = left ? 40 : 940, w = 300;
  const frac = Math.max(0, Math.min(1, f.meter / MATCH.maxMeter));
  if (frac >= 1) {
    const pulse = 0.72 + 0.28 * Math.sin(t * 0.16);
    txt(left ? 'MASTER FOLD READY — J' : 'MASTER FOLD READY — SHIFT', left ? x : x + w, 686, 16, alpha(GOLD, pulse), left ? 'left' : 'right', FONTX);
  }
  rrect(x - 6, 698, w + 12, 30, 5, 'rgba(8,8,12,0.92)');
  const segW = (w - 24) / 4;
  const g2 = X.createLinearGradient(x, 0, x + w, 0);
  g2.addColorStop(0, '#fdf6ec'); g2.addColorStop(1, GOLD);
  for (let i = 0; i < 4; i += 1) {
    const sx = x + i * (segW + 8);
    poly([sx + 6, 722, sx, 704, sx + segW, 704, sx + segW + 6, 722], 'rgba(255,255,255,0.14)');
    const ff = Math.max(0, Math.min(1, frac * 4 - i));
    if (ff > 0) {
      X.fillStyle = g2;
      if (left) poly([sx + 6, 722, sx, 704, sx + segW * ff, 704, sx + segW * ff + 6, 722], g2);
      else poly([sx + segW + 6, 722, sx + segW, 704, sx + segW * (1 - ff), 704, sx + segW * (1 - ff) + 6, 722], g2);
    }
  }
  txt('FOLD', left ? x : x + w, 742, 12, 'rgba(255,255,255,0.8)', left ? 'left' : 'right', FONTX);
}
function drawFloaters(fx, cam) {
  for (const fl of fx.floaters) {
    const [sx, sy] = camMap(cam, fl.x, fl.y);
    const sc = Math.min(1.06, 0.5 + (fl.age || 0) * 0.13);
    X.save();
    X.translate(sx, sy);
    X.scale(sc, sc);
    X.globalAlpha = Math.min(1, fl.life / 12);
    if (fl.chip) { // staged info pill: dark plate, coloured edge, chunky label
      X.font = FONTX(15);
      const w = X.measureText(fl.text).width + 28;
      rrect(-w / 2, -16, w, 32, 7, fl.bg || 'rgba(10,13,20,0.94)', fl.color, 2);
      txt(fl.text, 0, 1, 15, '#ffffff', 'center', FONTX);
    } else {
      bigTxt(fl.text, 0, 0, fl.huge ? 96 : fl.big ? 58 : 30, fl.color);
    }
    X.restore();
  }
  X.globalAlpha = 1;
}
// analyst strips under a staged combo: read / per-hit damage / frame maths
function drawComboStrips(ci) {
  const titles = [ci.readTitle, ci.comboTitle, ci.frameTitle];
  const lines = [ci.readLines, ci.comboLines, ci.frameLines];
  const cols = ['#ff7a4d', GOLD, '#7db1ff'];
  for (let i = 0; i < 3; i += 1) {
    const x = 10 + i * 422;
    rrect(x, 684, 414, 68, 9, 'rgba(10,13,20,0.95)', 'rgba(255,246,218,0.35)', 1.5);
    rect(x, 684, 414, 5, cols[i]);
    txt(titles[i], x + 16, 706, 13.5, cols[i], 'left', FONTX);
    lines[i].forEach((l, j) => txt(l, x + 16, 727 + j * 18, 12.5, '#ffffff', 'left'));
  }
}
// training overlay: boxes, frame bar, press log, frame-data readout
function drawTraining(g) {
  const cam = g.cam || { cx: 640, scale: 1 };
  const box = (b, col, lw) => {
    if (!b) return;
    const [x0, y0] = camMap(cam, b.x, b.y);
    const [x1, y1] = camMap(cam, b.x + b.w, b.y + b.h);
    X.strokeStyle = col; X.lineWidth = lw;
    X.strokeRect(x0, y0, x1 - x0, y1 - y0);
  };
  for (const f of [g.p1, g.p2]) {
    box(f.hurtBox(), 'rgba(87,227,137,0.9)', 2);
    const ab = f.attackBox();
    if (ab) box(ab, f.move && f.move.def.kind === 'throw' ? 'rgba(196,132,255,0.95)' : 'rgba(255,64,40,0.95)', 2.4);
  }
  const mv = g.trainMove || g.p1.def.light;
  const adv = advOnBlock(mv);

  bigTxt('TRAINING ROOM, HIT BOXES ON', 640, 208, 43, '#ffffff');
  rrect(344, 262, 592, 62, 9, 'rgba(9,12,20,0.92)', 'rgba(255,217,74,0.4)', 1.4);
  txt(`FRAME DATA: ${mv.name.toUpperCase()} · REACH ${mv.reachCm} CM`, 640, 280, 14.5, GOLD, 'center', FONTX);
  txt(`STARTUP ${mv.startup} · ACTIVE ${mv.active} · RECOVERY ${mv.recovery}`, 640, 300, 13.5, '#ffffff');
  const advLine = mv.kind === 'throw' ? 'UNBLOCKABLE — A THROW BEATS THE FAN' : `${fmtAdv(adv)} ON BLOCK${adv <= -5 ? ' · PUNISHABLE' : ''}`;
  txt(advLine, 640, 316, 11.5, mv.kind === 'throw' ? GOLD : adv <= -5 ? '#ff8a7a' : '#8ff0b3');

  const total = mv.startup + mv.active + mv.recovery;
  rrect(948, 262, 324, 62, 9, 'rgba(9,12,20,0.92)', 'rgba(255,246,218,0.3)', 1.4);
  txt(`FRAME BAR — ${mv.name.toUpperCase()}`, 962, 278, 11.5, '#ffffff', 'left', FONTX);
  const bx = 962, bw = 296, seg = [[mv.startup, '#57e389'], [mv.active, '#ff5a3c'], [mv.recovery, '#5a8fff']];
  let cxp = bx;
  for (const [n, col] of seg) { const w = (bw * n) / total; rect(cxp, 288, Math.max(1.5, w - 1), 15, col); cxp += w; }
  if (g.p1.state === 'attack' && g.p1.move && g.p1.move.def === mv) {
    const mx = bx + (bw * Math.min(total, g.p1.stateT)) / total;
    line(mx, 284, mx, 307, '#ffffff', 2.4);
  }
  txt('START-UP', bx, 315, 9, 'rgba(255,255,255,0.65)', 'left');
  txt('ACTIVE', bx + (bw * mv.startup) / total, 315, 9, 'rgba(255,255,255,0.65)', 'left');
  txt('RECOVERY', bx + bw, 315, 9, 'rgba(255,255,255,0.65)', 'right');

  rrect(8, 262, 196, 300, 9, 'rgba(9,12,20,0.92)', 'rgba(255,246,218,0.3)', 1.4);
  txt('LAST 8 PRESSES', 22, 282, 12.5, GOLD, 'left', FONTX);
  for (let i = 0; i < 8; i += 1) {
    const e = g.pressLog[g.pressLog.length - 1 - i];
    const y = 310 + i * 30;
    if (e) {
      txt(e.label, 22, y, 14, '#ffffff', 'left', FONTX);
      txt(`${g.frame - e.frame}F`, 190, y, 12, 'rgba(255,255,255,0.6)', 'right');
    } else {
      txt('—', 22, y, 14, 'rgba(255,255,255,0.3)', 'left');
    }
  }
  txt('ESC — LEAVE TRAINING', 22, 548, 10.5, 'rgba(255,255,255,0.55)', 'left');

  const leg = [['rgba(87,227,137,0.9)', 'HURT BOX'], ['rgba(255,64,40,0.95)', 'HIT BOX'], ['rgba(196,132,255,0.95)', 'THROW REACH']];
  let lx = 470;
  for (const [col, label] of leg) {
    rect(lx, 745, 13, 13, col);
    txt(label, lx + 20, 752, 11, 'rgba(255,255,255,0.85)', 'left');
    lx += 20 + X.measureText(label).width + 34;
  }
}
function drawTrialPanel(g) {
  const tr = g.trial;
  const def = FIGHTERS[g.trialFighter];
  rrect(320, 130, 640, 104, 10, 'rgba(9,13,24,0.9)', GOLD, 1.6);
  txt(`TRIAL T${tr.typeIdx + 1} — ${tr.type.name} · ${def.name}`, 640, 150, 15, GOLD);
  const n = tr.steps.length;
  const cw = Math.min(196, (640 - 32 - (n - 1) * 10) / n);
  const total = cw * n + (n - 1) * 10;
  tr.steps.forEach((s, i) => {
    const cx = 640 - total / 2 + i * (cw + 10);
    const done = s.done, cur = i === tr.idx && !tr.cleared;
    rrect(cx, 164, cw, 34, 6, done ? 'rgba(87,227,137,0.2)' : cur ? 'rgba(255,217,74,0.13)' : 'rgba(255,255,255,0.05)',
      done ? '#57e389' : cur ? GOLD : 'rgba(255,255,255,0.2)', 1.6);
    txt(`${done ? '✓ ' : ''}${stepLabel(def, s.key)}`, cx + cw / 2, 182, 12.5, done ? '#8ff0b3' : cur ? '#ffffff' : 'rgba(255,255,255,0.5)');
  });
  txt('ESC — QUIT TRIAL', 640, 220, 11, 'rgba(255,255,255,0.5)');
}
function drawFight(g) {
  const cam = g.cam || { cx: 640, scale: 1 };
  const t = g.frame || 0;
  const shX = g.fx && g.fx.shake ? (Math.random() - 0.5) * 2 * g.fx.shake : 0;
  const shY = g.fx && g.fx.shake ? (Math.random() - 0.5) * 2 * g.fx.shake : 0;
  X.save();
  X.translate(640 - cam.cx * cam.scale + shX, 604 - ARENA.groundY * cam.scale + shY);
  X.scale(cam.scale, cam.scale);
  drawStage(g.stage, t);
  if (g.p1 && g.p2) {

    X.save();
    X.beginPath(); X.rect(-240, 644, 1760, 96); X.clip();
    X.translate(0, 972); X.scale(1, -0.5);
    X.globalAlpha = g.stage === 'piano' ? 0.22 : 0.13;
    drawFighter(g.p2, t, true);
    drawFighter(g.p1, t, true);
    X.restore();
    X.globalAlpha = 1;
    drawFighter(g.p2, t);
    drawFighter(g.p1, t);
    for (const pr of g.fx.projectiles) drawProjectile(pr);
    drawParticles(g.fx);
  }
  X.restore();

  const vg = X.createRadialGradient(640, 400, 370, 640, 400, 840);
  vg.addColorStop(0, 'rgba(43,26,8,0)'); vg.addColorStop(1, 'rgba(43,26,8,0.22)');
  X.fillStyle = vg; X.fillRect(0, -40, 1280, 840);
  if (g.training) rect(0, -40, 1280, 840, 'rgba(14,16,52,0.42)');
  if (g.p1 && g.p2) {
    if (g.fx.reachMark) {
      const rm = g.fx.reachMark;
      const [ax] = camMap(cam, rm.x0, 0);
      const [bx] = camMap(cam, rm.x1, 0);
      X.save();
      X.globalAlpha = Math.max(0, rm.life / rm.max) * 0.95;
      rect(Math.min(ax, bx), 604 + 26 + 26, Math.abs(bx - ax), 7, rm.color);
      X.restore();
    }
    drawRuler(604, 1);
    if (g.fx.captions.length) drawCaption(g.fx.captions[0], 604);
    if (!g.comboInfo) txt('PAPER CLASH', 640, 658, 26, 'rgba(0,0,0,0.16)', 'center', FONTX);
    drawFloaters(g.fx, cam);
    hudFloat(g, g.p1, 1);
    hudFloat(g, g.p2, 2);

    rrect(576, 16, 128, 104, 12, CREAM, '#241a0e', 3.5);
    circ(640, 19, 5, '#e84a5f');
    txt(g.training ? '∞' : `${Math.max(0, Math.ceil(g.timerFrames / 60))}`, 640, 70, 46, INK, 'center', FONTX);
    rrect(552, 132, 176, 32, 7, CREAM, '#241a0e', 2);
    txt(g.training ? 'TRAINING' : `ROUND ${g.round} OF 3`, 640, 149, 14.5, INK, 'center', FONTX);
    if (g.ladder && g.ladder.active) {
      const s = `★ TITLE LADDER — RUNG ${g.ladder.rung} OF 9`;
      X.font = FONT(14);
      const w = X.measureText(s).width + 36;
      rrect(640 - w / 2, 172, w, 27, 13, 'rgba(9,12,20,0.85)', 'rgba(255,217,74,0.4)', 1.2);
      txt(s, 640, 186, 14, GOLD);
    }
    for (const [f, side] of [[g.p1, 1], [g.p2, 2]]) {
      if (f.combo >= 2 && f.comboTimer > 0) {
        bigTxt(`${f.combo} HITS`, side === 1 ? 36 : 1244, 200, 40, GOLD, side === 1 ? 'left' : 'right');
        txt('COMBO', side === 1 ? 38 : 1242, 230, 14, '#ffffff', side === 1 ? 'left' : 'right');
      }
    }
    if (!g.comboInfo) {
      foldMeter(g, g.p1, 1, t);
      foldMeter(g, g.p2, 2, t);
    }
    if (g.comboInfo) drawComboStrips(g.comboInfo);
    if (g.training) drawTraining(g);

    if (g.phase === 'intro') {
      if (g.trial) {
        bigTxt(`TRIAL T${g.trial.typeIdx + 1}`, 640, 322, 84, GOLD);
        txt(g.trial.type.name, 640, 392, 26, '#ffffff', 'center', FONTX);
      } else if (g.phaseT < 52) bigTxt(`ROUND ${g.round}`, 640, 330, 84, '#ffffff');
      else bigTxt('FIGHT!', 640, 330, 84, GOLD);
    } else if (g.phase === 'roundEnd') {
      if (g.roundEndKind === 'ko') bigTxt('K.O.!', 640, 322, 96, '#ff5a3c');
      else if (g.roundEndKind === 'time') bigTxt('TIME UP', 640, 322, 74, '#ffffff');
      else bigTxt('DRAW', 640, 322, 84, '#ffffff');
    } else if (g.phase === 'trialClear') {
      bigTxt('TRIAL CLEAR!', 640, 322, 76, GOLD);
    }
    if (g.trial) drawTrialPanel(g);
  }
  if (g.paused) {
    rect(0, -40, 1280, 840, 'rgba(5,7,14,0.66)');
    bigTxt('PAUSED', 640, 292, 62, '#ffffff');
    UI.pauseBtns.forEach((b, i) => button(b, i === 0 ? 'RESUME' : 'QUIT TO TITLE', i === 0 ? 'Esc — back to the fight' : 'leave the match', g.hover === `pause:${b.id}`));
  }
  if (g.announceT > 0 && g.announce) {
    X.font = FONT(16);
    const w = X.measureText(g.announce).width + 40;
    rrect(640 - w / 2, 452, w, 36, 8, 'rgba(60,16,20,0.92)', 'rgba(255,120,120,0.5)', 1.4);
    txt(g.announce, 640, 471, 16, '#ffd7d7');
  }
}

// menu screens
function menuBg(g, dim) {
  drawStage(g.stage, g.frame || 0);
  rect(0, -40, 1280, 840, `rgba(24,15,5,${dim})`);
  drawRuler(612, 0.5);
  txt('PAPER CLASH', 640, 692, 22, 'rgba(0,0,0,0.18)', 'center', FONTX);
}
function drawTitle(g) {
  menuBg(g, 0.22);
  bigTxt('PAPER', 640, 148, 112, '#ffffff');
  bigTxt('CLASH', 640, 258, 112, GOLD);
  txt('O R I G A M I   D E S K   F I G H T E R S', 640, 340, 23, '#ffffff', 'center', FONTX);
  txt('Twelve folded fighters, 132 moves. Every reach measured in centimetres, on the ruler they stand on.', 640, 368, 15, 'rgba(255,255,255,0.85)');
  const subs = {
    fight: 'local versus · keyboard',
    ladder: '9 CPU rungs to the paper crown',
    trials: `cleared ${g.trialsCleared.size} / 72 · 6 per fighter`,
    how: 'controls for both players',
    training: 'standing dummy · hit boxes · frame bar',
  };
  const names = { fight: 'FIGHT', ladder: 'TITLE LADDER', trials: 'COMBO TRIALS', how: 'HOW TO PLAY', training: 'TRAINING ROOM' };
  for (const b of UI.titleBtns) button(b, names[b.id], subs[b.id], g.hover === `title:${b.id}`);
  txt('P1: A/D move · W jump · F/G attacks · H special · J FOLD super', 640, 656, 13, 'rgba(255,255,255,0.8)');
  txt('P2: Arrows move · , / . attacks · / special · Shift FOLD super', 640, 678, 13, 'rgba(255,255,255,0.8)');
  txt('M mute · Esc pause · click or press Enter to start', 640, 700, 11.5, 'rgba(255,255,255,0.5)');
}
function drawHow(g) {
  menuBg(g, 0.45);
  rrect(190, 64, 900, 528, 14, 'rgba(10,15,28,0.95)', 'rgba(255,255,255,0.3)', 2);
  txt('HOW TO PLAY', 640, 108, 34, GOLD, 'center', FONTX);
  const col = (x, head, color, lines) => {
    txt(head, x, 152, 18, color, 'left', FONTX);
    lines.forEach((l, i) => txt(l, x, 186 + i * 27, 15, 'rgba(255,255,255,0.85)', 'left'));
  };
  col(228, 'PLAYER 1', '#ff8a7a', [
    'A / D — move · W — jump', 'S — crouch · hold away: fan-block',
    'F — light · G — heavy', 'S+F — low · F+G — throw',
    'H — special · J — MASTER FOLD', 'double-tap A/D — dash',
    'on select: W/S pattern · A/D fighter',
  ]);
  col(688, 'PLAYER 2', '#8fb6ff', [
    '← / → — move · ↑ — jump', '↓ — crouch · hold away: fan-block',
    ', — light · . — heavy', '↓+, — low · ,+. — throw',
    '/ — special · Shift — MASTER FOLD', 'double-tap ←/→ — dash',
    'on select: ↑/↓ pattern · ←/→ fighter',
  ]);
  const rules = [
    'Fan-block inside 8 frames to PARRY — the hit folds back for 6 damage.',
    'Blocked heavies crease your fan. Seven creases and it BREAKS, wide open.',
    'Fill FOLD to 100, then unleash your MASTER FOLD super.',
    'Clear TITLE LADDER rungs to unlock MORIKO (rung 5) and RYU (rung 8).',
  ];
  rules.forEach((l, i) => txt(l, 640, 428 + i * 28, 15.5, i < 2 ? '#ffd7d7' : 'rgba(255,255,255,0.85)'));
  button(UI.howBack, 'BACK', 'Esc — title screen', g.hover === 'how:back');
}
function statFracs(def) {
  let reach = 0, power = 0;
  for (const s of MOVE_SLOTS) {
    const m = def[s.key];
    if (m.kind !== 'projectile') reach = Math.max(reach, m.reachCm);
  }
  power = (def.heavy.damage + def.throwMove.damage) / 26;
  return [Math.min(1, reach / 15), Math.min(1, def.speed / 4.6), Math.min(1, power)];
}
function sidePanel(g, side) {
  const p = UI.panel(side);
  const def = FIGHTERS[side === 1 ? g.sel.p1 : g.sel.p2];
  const pat = side === 1 ? g.pat.p1 : g.pat.p2;
  const sideCol = side === 1 ? '#ff5a5a' : '#5a8fff';
  const focus = (g.sel.focus || 1) === side;
  const cx = p.x + p.w / 2;
  rrect(p.x, p.y, p.w, p.h, 14, side === 1 ? 'rgba(122,30,26,0.95)' : 'rgba(28,50,108,0.95)', focus ? GOLD : sideCol, focus ? 4 : 3);
  rrect(p.x + 14, p.y + 10, 98, 24, 6, sideCol);
  txt(`PLAYER ${side}`, p.x + 63, p.y + 27, 13, '#ffffff');
  if (focus) txt('PICKING', p.x + p.w - 46, p.y + 27, 11, GOLD, 'center', FONTX);
  X.save();
  X.beginPath(); X.ellipse(cx, p.y + 252, 78, 10, 0, 0, Math.PI * 2); X.fillStyle = 'rgba(0,0,0,0.30)'; X.fill();
  X.restore();
  drawFigureAt(def, pat, cx, p.y + 250, 198, side === 1 ? 1 : -1);
  txt(def.name, cx, p.y + 282, 30, '#ffffff', 'center', FONTX);
  rrect(cx - 95, p.y + 294, 190, 24, 6, 'rgba(0,0,0,0.35)');
  txt(`${def.arch} · ${def.gsm} GSM`, cx, p.y + 307, 12.5, '#ffffff');
  txt(`RULE: ${def.ruleName}`, cx, p.y + 340, 14.5, GOLD);
  txt(`PATTERN: ${PATTERNS[pat]}`, cx, p.y + 362, 12.5, 'rgba(255,255,255,0.85)');
  const fr = statFracs(def);
  rrect(p.x + 14, p.y + 380, p.w - 28, 56, 8, '#fdf3d8');
  ['REACH', 'SPEED', 'POWER'].forEach((lb, i) => {
    const y = p.y + 397 + i * 18;
    txt(lb, p.x + 26, y, 10.5, 'rgba(74,54,22,0.85)', 'left');
    rrect(p.x + 84, y - 5, 168, 9, 3, 'rgba(0,0,0,0.18)');
    rect(p.x + 84, y - 5, 168 * fr[i], 9, def.color);
  });
  txt(side === 1 ? 'A/D FIGHTER · W/S PATTERN' : '←/→ FIGHTER · ↑/↓ PATTERN', cx, p.y + 464, 11, 'rgba(255,255,255,0.6)');
}
// one cell of the shared centre roster grid, with P1/P2 corner tags
function gridCellDraw(g, i) {
  const c = UI.gridCell(i);
  const def = FIGHTERS[i];
  const locked = isLocked(def.id, g.maxBeaten);
  const isP1 = g.sel.p1 === i, isP2 = g.sel.p2 === i;
  const hov = g.hover === `grid:${i}`;
  if (locked) {
    rrect(c.x, c.y, c.w, c.h, 8, '#23242c', hov ? '#ffffff' : 'rgba(255,255,255,0.25)', hov ? 2.4 : 1.4);
    rrect(c.x + 38, c.y + 42, 24, 20, 3, 'rgba(200,205,220,0.5)');
    X.beginPath(); X.arc(c.x + 50, c.y + 42, 8, Math.PI, 0); X.strokeStyle = 'rgba(200,205,220,0.5)'; X.lineWidth = 3.4; X.stroke();
  } else {
    const P = PAL[def.id];
    rrect(c.x, c.y, c.w, c.h, 8, P ? mix(P[0], P[1], 0.3) : def.color,
      isP1 ? '#ff5a5a' : isP2 ? '#5a8fff' : hov ? '#ffffff' : 'rgba(255,255,255,0.3)', isP1 || isP2 ? 3 : hov ? 2.4 : 1.2);
    drawFigureAt(def, 0, c.x + c.w / 2, c.y + 84, 74, 1);
  }
  rect(c.x + 2, c.y + c.h - 22, c.w - 4, 20, 'rgba(8,9,14,0.94)');
  txt(locked ? 'LOCKED' : def.name, c.x + c.w / 2, c.y + c.h - 11, def.name.length > 7 ? 10 : 11.5, locked ? 'rgba(255,255,255,0.5)' : '#ffffff', 'center', FONTX);
  if (isP1) { rrect(c.x + 4, c.y + 4, 30, 19, 4, '#e5324e'); txt('P1', c.x + 19, c.y + 14, 11, '#ffffff', 'center', FONTX); }
  if (isP2) { rrect(c.x + c.w - 34, c.y + 4, 30, 19, 4, '#2f5fd0'); txt('P2', c.x + c.w - 19, c.y + 14, 11, '#ffffff', 'center', FONTX); }
}
function onBlockChip(m, x, y) {
  if (m.kind === 'throw') {
    rrect(x, y, 92, 20, 5, 'rgba(255,190,40,0.45)');
    txt('THROW', x + 46, y + 11, 12, '#7a5b12');
    return;
  }
  const adv = advOnBlock(m);
  const safe = adv >= -4;
  rrect(x, y, 92, 20, 5, safe ? 'rgba(87,180,100,0.4)' : '#d9502e');
  txt(safe ? `SAFE ${adv > 0 ? '+' + adv : adv}` : `PUNISH ${adv}`, x + 46, y + 11, 12, safe ? '#175c28' : '#ffffff');
}
function drawSelect(g) {
  drawStage(g.stage, g.frame || 0);
  rect(0, -40, 1280, 840, 'rgba(12,17,36,0.62)');
  bigTxt('CHOOSE YOUR FIGHTER', 640, 24, 40, '#ffffff');
  sidePanel(g, 1);
  sidePanel(g, 2);
  for (let i = 0; i < FIGHTERS.length; i += 1) gridCellDraw(g, i);
  const focus = g.sel.focus || 1;
  const def = FIGHTERS[focus === 1 ? g.sel.p1 : g.sel.p2];
  rrect(314, 292, 652, 308, 14, '#fdf3d8', '#3a2a16', 2.5);
  txt(`${def.name} FRAME DATA`, 332, 322, 23, INK, 'left', FONTX);
  txt(`${def.title.toUpperCase()} · PLAYER ${focus} KEYS`, 948, 322, 11, 'rgba(74,54,22,0.65)', 'right', FONTX);
  txt('INPUT', 332, 348, 10, 'rgba(74,54,22,0.6)', 'left');
  txt('MOVE', 386, 348, 10, 'rgba(74,54,22,0.6)', 'left');
  txt('STARTUP', 630, 348, 9.5, 'rgba(74,54,22,0.6)');
  txt('ACTIVE', 692, 348, 9.5, 'rgba(74,54,22,0.6)');
  txt('RECOVERY', 758, 348, 9.5, 'rgba(74,54,22,0.6)');
  txt('REACH CM', 818, 348, 9.5, 'rgba(74,54,22,0.6)');
  txt('ON BLOCK', 884, 348, 9.5, 'rgba(74,54,22,0.6)');
  MOVE_SLOTS.forEach((s, i) => {
    const m = def[s.key];
    const ry = 360 + i * 21;
    if (i % 2 === 0) rect(326, ry + 1, 628, 20, 'rgba(74,54,22,0.06)');
    const key = focus === 1 ? s.p1 : s.p2;
    rrect(330, ry + 1, 44, 19, 4, INK);
    txt(key, 352, ry + 11, key.length <= 2 ? 11.5 : key.length <= 4 ? 9.5 : 8, '#ffffff', 'center', FONTX);
    X.font = FONT(13);
    const nw = X.measureText(m.name).width;
    txt(m.name, 386, ry + 11, nw > 205 ? Math.max(9, (13 * 205) / nw) : 13, s.key === 'super' ? '#c23b2a' : INK, 'left');
    txt(`${m.startup}`, 630, ry + 11, 13, INK);
    txt(`${m.active}`, 692, ry + 11, 13, INK);
    txt(`${m.recovery}`, 758, ry + 11, 13, INK);
    txt(`${m.reachCm}`, 818, ry + 11, 13, INK);
    onBlockChip(m, 838, ry);
  });
  const other = FIGHTERS[focus === 1 ? g.sel.p2 : g.sel.p1];
  const ra = bestReach(def), rb = bestReach(other);
  const mu1 = ra > rb ? `MATCH-UP: ${def.name} OUT-REACHES ${other.name} BY ${ra - rb} CM`
    : rb > ra ? `MATCH-UP: ${other.name} OUT-REACHES ${def.name} BY ${rb - ra} CM`
      : `MATCH-UP: EVEN REACH — ${ra} CM APIECE`;
  const pc = punishableCount(def, other);
  txt(mu1, 640, 622, 13.5, '#ff7a5c', 'center', FONTX);
  txt(`${pc.n} OF ${other.name}'S ${pc.total} BLOCKABLE MOVES ARE PUNISHABLE ON BLOCK`, 640, 645, 13, '#ff7a5c', 'center', FONTX);
  STAGES.forEach((st, i) => {
    const c = UI.stageChip(i);
    const sel = g.stage === st.id;
    rrect(c.x, c.y, c.w, c.h, 8, sel ? 'rgba(255,246,218,0.94)' : 'rgba(13,19,34,0.9)', sel ? GOLD : 'rgba(255,255,255,0.3)', sel ? 2.6 : 1.4);
    X.save();
    rrect(c.x + 4, c.y + 4, c.w - 8, 27, 4, 'rgba(0,0,0,0)');
    X.clip();
    const sty = STAGE_STYLE[st.id];
    vgrad(c.x + 4, c.y + 4, c.w - 8, 16, sty.wall[0], sty.wall[1]);
    vgrad(c.x + 4, c.y + 20, c.w - 8, 11, sty.desk[0], sty.desk[1]);
    if (st.id === 'piano') { rect(c.x + 4, c.y + 18, c.w - 8, 6, '#e8e4da'); for (let kx = 0; kx < 6; kx += 1) rect(c.x + 10 + kx * 12, c.y + 18, 5, 4, '#0c0c10'); }
    if (st.id === 'shelf') for (let b = 0; b < 5; b += 1) rect(c.x + 8 + b * 14, c.y + 8, 9, 16, ['#96543a', '#5f6b4a', '#a08b57', '#6b7040', '#7a6248'][b]);
    if (st.id === 'window') { rect(c.x + 22, c.y + 7, 34, 20, '#637ea6'); line(c.x + 39, c.y + 7, c.x + 39, c.y + 27, '#3a2e22', 2); }
    if (st.id === 'class') rect(c.x + 14, c.y + 8, 50, 18, '#24382c');
    if (st.id === 'drafting') rect(c.x + 14, c.y + 8, 50, 18, '#4a7ba6');
    if (st.id === 'kitchen') { rect(c.x + 8, c.y + 11, 62, 3, '#191512'); circ(c.x + 24, c.y + 22, 4.5, '#d94f3d'); circ(c.x + 38, c.y + 22, 4.5, '#e8a13c'); }
    if (st.id === 'night') { circ(c.x + 18, c.y + 15, 5, 'rgba(255,214,130,0.8)'); rect(c.x + 48, c.y + 9, 16, 16, '#22314e'); }
    X.restore();
    txt(st.name, c.x + c.w / 2, c.y + 43, 8.5, sel ? INK : '#ffffff', 'center', FONTX);
  });
  txt(g.cpuLevel === 0 ? 'P2 is a second player (2P) — press C to change · T for stage'
    : `P2 is the CPU (${['', 'EASY', 'NORMAL', 'HARD'][g.cpuLevel]}) — press C to change · T for stage`, 640, 718, 11.5, 'rgba(255,255,255,0.78)');
  button(UI.selLadderBtn, 'TITLE LADDER', '9 CPU rungs · your fighter', g.hover === 'select:ladder');
  button(UI.fightBtn, 'FIGHT!', g.ladder.active ? 'title ladder · your fighter' : 'best of 3 · 99 seconds', true);
  txt('12 FIGHTERS · 7 STAGES · 132 MOVES · 72 COMBO TRIALS', 640, 744, 30, '#ffffff', 'center', FONTX);
  if (g.announceT > 0 && g.announce) {
    X.font = FONT(15);
    const w = X.measureText(g.announce).width + 36;
    rrect(640 - w / 2, 624, w, 34, 8, 'rgba(60,16,20,0.94)', 'rgba(255,120,120,0.5)', 1.4);
    txt(g.announce, 640, 642, 15, '#ffd7d7');
  }
}
function drawTrials(g) {
  menuBg(g, 0.35);
  bigTxt('COMBO TRIALS', 640, 64, 44, GOLD);
  const def = FIGHTERS[g.trialFighter];
  txt('‹', 344, 128, 46, '#ffffff');
  txt('›', 936, 128, 46, '#ffffff');
  txt(def.name, 640, 128, 36, def.color, 'center', FONTX);
  txt(`${def.title} · ${def.arch} · ${def.gsm} GSM — A/D or click arrows`, 640, 162, 14, 'rgba(255,255,255,0.7)');
  TRIAL_TYPES.forEach((type, i) => {
    const r = UI.trialRow(i);
    const cleared = g.trialsCleared.has(`${def.id}:${i}`);
    rrect(r.x, r.y, r.w, r.h, 9, 'rgba(13,19,34,0.88)', g.hover === `trial:${i}` ? GOLD : 'rgba(255,255,255,0.28)', g.hover === `trial:${i}` ? 2.4 : 1.4);
    txt(`T${i + 1}`, r.x + 36, r.y + 28, 19, GOLD, 'center', FONTX);
    txt(type.name, r.x + 74, r.y + 19, 17, '#ffffff', 'left');
    txt(type.steps.map((s) => stepLabel(def, s)).join('  →  '), r.x + 74, r.y + 41, 12, 'rgba(255,255,255,0.55)', 'left');
    txt(cleared ? '✓' : '—', r.x + r.w - 34, r.y + 28, cleared ? 22 : 18, cleared ? '#57e389' : 'rgba(255,255,255,0.4)');
  });
  txt(`TRIALS CLEARED ${g.trialsCleared.size} / 72`, 640, 640, 19, GOLD, 'center', FONTX);
  txt('Click a trial to step onto the desk · Esc — back to title', 640, 668, 13.5, 'rgba(255,255,255,0.75)');
}
function ladderRow(g, i, x, y, w, small) {
  const foeId = LADDER[i].foe;
  const foe = FIGHTERS.find((f) => f.id === foeId);
  const done = i < g.ladder.beaten;
  const cur = i === g.ladder.rung - 1;
  const col = done ? '#57e389' : cur ? GOLD : 'rgba(255,255,255,0.45)';
  const col2 = done ? 'rgba(140,240,180,0.9)' : cur ? '#ffffff' : 'rgba(255,255,255,0.45)';
  if (!small) rrect(x, y, w, 40, 8, cur ? 'rgba(255,217,74,0.1)' : 'rgba(255,255,255,0.04)', cur ? GOLD : 'rgba(255,255,255,0.08)', cur ? 2 : 1);
  if (small && cur) rrect(x - 10, y - 14, w + 20, 27, 7, 'rgba(255,217,74,0.16)', GOLD, 1.6);
  txt(`RUNG ${i + 1}`, x + (small ? 0 : 26), y + (small ? 0 : 21), small ? 13.5 : 15, col, 'left', FONTX);
  txt(small ? `${foe.name} · CPU LV ${LADDER[i].level}` : `${foe.name} — ${foe.title}`, x + (small ? 112 : 140), y + (small ? 0 : 21), small ? 13.5 : 16.5, col2, 'left');
  if (!small) txt(`CPU LV ${LADDER[i].level}`, x + 460, y + 21, 13.5, 'rgba(255,255,255,0.55)', 'left');
  if (small && cur) txt('YOU ARE HERE', x + w, y, 11.5, GOLD, 'right', FONTX);
  else txt(done ? '✓' : cur ? 'NEXT →' : '—', x + w - (small ? 0 : 26), y + (small ? 0 : 21), small ? 13.5 : 17, col, 'right', small ? FONTX : FONT);
}
function drawLadder(g) {
  menuBg(g, 0.35);
  bigTxt('TITLE LADDER', 640, 112, 52, GOLD);
  const left = 9 - g.ladder.beaten;
  txt(`${g.ladder.beaten} OF 9 RUNGS FOLDED — the paper crown is ${left} rung${left === 1 ? '' : 's'} away`, 640, 156, 16, '#ffffff');
  for (let i = 0; i < 9; i += 1) ladderRow(g, i, 330, UI.ladderRowY + i * 45, 620, false);
  const foe = FIGHTERS.find((f) => f.id === LADDER[Math.min(8, g.ladder.rung - 1)].foe);
  if (g.ladder.beaten >= 9) button(UI.ladderBtn, 'PAPER CHAMPION!', 'every rung folded — Enter for a victory lap', g.hover === 'ladder:go');
  else button(UI.ladderBtn, `NEXT RUNG — ${foe.name}`, 'press Enter', g.hover === 'ladder:go');
  txt('Esc — abandon the climb', 640, 682, 13, 'rgba(255,255,255,0.6)');
}
function drawResults(g) {
  drawStage(g.stage, g.frame || 0);
  drawRuler(612, 0.4);
  rect(0, -40, 1280, 840, 'rgba(26,17,7,0.38)');
  const winner = g.matchWinner || g.p1;
  const loser = winner === g.p1 ? g.p2 : g.p1;
  const wSide = winner === g.p1 ? 1 : 2;
  const st = g.stats;
  const badge = badgeFor(wSide === 1 ? st.p1 : st.p2, g.roundLog, wSide);
  bigTxt(`${winner.def.name} WINS!`, 640, 64, 84, GOLD);
  rrect(250, 96, 780, 33, 4, 'rgba(10,10,12,0.92)');
  bigTxt(`${wSide === 1 ? 'PLAYER 1' : 'PLAYER 2'} TAKES THE MATCH, ${winner.roundsWon} ROUNDS TO ${loser.roundsWon}`, 640, 117, 19, '#ffffff');

  const glow = X.createRadialGradient(246, 420, 30, 246, 420, 265);
  glow.addColorStop(0, 'rgba(255,226,150,0.20)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
  X.fillStyle = glow; X.fillRect(-60, 150, 560, 500);
  X.save();
  X.beginPath(); X.ellipse(246, 640, 118, 13, 0, 0, Math.PI * 2); X.fillStyle = 'rgba(0,0,0,0.32)'; X.fill();
  X.restore();
  drawFigureAt(winner.def, winner.pattern || 0, 246, 636, 412, wSide === 1 ? 1 : -1, { state: 'win', t: g.frame || 0 });
  X.save();
  X.beginPath(); X.ellipse(445, 642, 62, 10, 0, 0, Math.PI * 2); X.fillStyle = 'rgba(0,0,0,0.30)'; X.fill();
  X.restore();
  drawBallAt(loser.def, 445, 626, 2.0);

  if (badge && badge.earned) {
    rrect(24, 172, 152, 150, 12, 'rgba(13,17,30,0.95)', GOLD, 2.5);
    txt('NEW BADGE', 100, 196, 12.5, GOLD, 'center', FONTX);
    X.beginPath(); X.arc(100, 240, 31, 0, Math.PI * 2); X.fillStyle = '#2a2118'; X.fill();
    X.beginPath(); X.arc(100, 240, 31, 0, Math.PI * 2); X.strokeStyle = GOLD; X.lineWidth = 3.4; X.stroke();
    X.beginPath(); X.arc(100, 240, 23, 0, Math.PI * 2); X.strokeStyle = 'rgba(255,217,74,0.45)'; X.lineWidth = 1.6; X.stroke();
    poly(starPts(100, 240, 17, -Math.PI / 2), GOLD);
    wrap(badge.name, 100, 292, 14, '#ffffff', 140, 16);
  }

  rrect(492, 176, 384, 444, 12, '#fdf3d8', '#3a2a16', 2);
  txt('THE ROUNDS', 516, 204, 15, 'rgba(74,54,22,0.65)', 'left', FONTX);
  g.roundLog.forEach((r, i) => {
    const y = 240 + i * 38;
    const wDef = r.winnerSide === 1 ? g.p1.def : g.p2.def;
    txt(`ROUND ${i + 1}`, 516, y, 15, 'rgba(40,28,12,0.8)', 'left', FONTX);
    X.font = FONTX(18);
    const nw = X.measureText(wDef.name).width;
    txt(wDef.name, 618, y, nw > 100 ? Math.max(11, (18 * 100) / nw) : 18, mix(wDef.color, wDef.dark, 0.3), 'left', FONTX);
    if (r.ko) txt('KNOCK-OUT', 852, y, 15, '#d93625', 'right', FONTX);
    else txt(`ON TIME — ${r.timeLeft} S LEFT`, 852, y, 13.5, '#2f6fb3', 'right', FONTX);
  });
  if (g.ladder && g.ladder.active && g.ladder.beaten > 0) {
    X.save();
    X.translate(800, 188); X.rotate(-0.21);
    rrect(-86, -17, 172, 34, 6, 'rgba(217,54,37,0.10)', '#d93625', 2.6);
    txt(`RUNG ${g.ladder.beaten} CLEARED`, 0, 1, 15.5, '#d93625', 'center', FONTX);
    X.restore();
  }

  const folds = st.p1.folds + st.p2.folds;
  rect(516, 352, 336, 2, 'rgba(74,54,22,0.22)');
  txt(g.p1.def.name, 516, 380, 15, mix(g.p1.def.color, g.p1.def.dark, 0.3), 'left', FONTX);
  txt('FULL TIME', 684, 380, 11.5, 'rgba(74,54,22,0.6)', 'center', FONTX);
  txt(g.p2.def.name, 852, 380, 15, mix(g.p2.def.color, g.p2.def.dark, 0.3), 'right', FONTX);
  const statRows = [
    ['DAMAGE', st.p1.damage, st.p2.damage],
    ['HITS', st.p1.hits, st.p2.hits],
    ['BEST COMBO', st.p1.maxCombo, st.p2.maxCombo],
    ['PUNISHES', st.p1.punishes, st.p2.punishes],
    ['BLOCKS', st.p1.blocks, st.p2.blocks],
    ['THROWS', st.p1.throws, st.p2.throws],
    ['GUARD BREAKS', st.p1.breaks, st.p2.breaks],
  ];
  statRows.forEach((r, i) => {
    const y = 408 + i * 27;
    if (r[1] > r[2]) rrect(508, y - 11, 104, 22, 5, 'rgba(255,201,40,0.55)');
    if (r[2] > r[1]) rrect(756, y - 11, 104, 22, 5, 'rgba(255,201,40,0.55)');
    txt(`${r[1]}`, 516, y, 16, INK, 'left', FONTX);
    txt(r[0], 684, y, 11.5, 'rgba(74,54,22,0.75)', 'center', FONTX);
    txt(`${r[2]}`, 852, y, 16, INK, 'right', FONTX);
  });
  txt(badge && !badge.earned ? `BADGE IN REACH: ${badge.name} — ${badge.value}/${badge.goal}` : `${folds} MASTER FOLDS LANDED THIS MATCH`, 684, 600, 11.5, '#8a5a10');

  const rec = (g.h2h || {})[`${g.p1.def.id}:${g.p2.def.id}`];
  const hA = rec ? rec.aWins : 0, hB = rec ? rec.bWins : 0;
  const streakDef = rec && rec.streakId ? (rec.streakId === g.p1.def.id ? g.p1.def : g.p2.def) : winner.def;
  rrect(892, 176, 364, 244, 12, 'rgba(13,17,30,0.94)', 'rgba(255,246,218,0.3)', 1.5);
  txt('HEAD TO HEAD', 916, 204, 15, GOLD, 'left', FONTX);
  txt('PLAYER 1', 988, 240, 11.5, '#ff8a7a', 'center', FONTX);
  txt('PLAYER 2', 1160, 240, 11.5, '#8fb6ff', 'center', FONTX);
  txt(`${hA}`, 988, 300, 72, '#ffffff', 'center', FONTX);
  txt(`${hB}`, 1160, 300, 72, '#ffffff', 'center', FONTX);
  txt(rec && rec.streak > 1 ? `${streakDef.name}, ${rec.streak} IN A ROW` : `${winner.def.name} TOOK THE LATEST`, 1074, 348, 12.5, GOLD, 'center', FONTX);
  txt(`${hA + hB} MATCHES PLAYED`, 1074, 372, 11.5, 'rgba(255,255,255,0.65)', 'center', FONTX);
  const nextLine = g.ladder && g.ladder.active
    ? (g.ladder.beaten >= 9 ? 'NEXT: THE PAPER CROWN' : `NEXT: RUNG ${g.ladder.rung} — ${FIGHTERS.find((f) => f.id === LADDER[g.ladder.rung - 1].foe).name}`)
    : 'NEXT: REMATCH OR NEW FIGHTERS';
  txt(nextLine, 1074, 396, 11.5, 'rgba(255,255,255,0.75)', 'center', FONTX);
  if (g.ladder && g.ladder.active) {
    rrect(892, 432, 364, 188, 12, 'rgba(13,17,30,0.94)', 'rgba(255,246,218,0.3)', 1.5);
    txt('TITLE LADDER', 916, 458, 14, GOLD, 'left', FONTX);
    for (let i = 0; i < 9; i += 1) ladderRow(g, i, 916, 484 + i * 15, 316, true);
  } else {
    rrect(892, 432, 364, 188, 12, 'rgba(13,17,30,0.94)', 'rgba(255,246,218,0.3)', 1.5);
    txt(`${winner.def.name} — ${winner.def.title.toUpperCase()}`, 1074, 484, 18, '#ffffff', 'center', FONTX);
    wrap(winner.def.blurb, 1074, 518, 13.5, 'rgba(255,255,255,0.78)', 320, 19);
    txt(`RULE: ${winner.def.ruleName}`, 1074, 566, 14, GOLD, 'center', FONTX);
    wrap(winner.def.ruleText, 1074, 590, 12.5, 'rgba(255,255,255,0.7)', 320, 17);
  }
  const subs = { rematch: g.ladder && g.ladder.active ? 'retry the rung' : 'same fighters again', fighters: 'back to select', menu: 'title screen' };
  const names = { rematch: 'REMATCH', fighters: 'NEW FIGHTERS', menu: 'MENU' };
  for (const b of UI.resBtns) button(b, names[b.id], subs[b.id], true);
}

// renderer entry point
export class Renderer {
  constructor(canvas) { this.ctx = canvas.getContext('2d'); }
  draw(g) {
    X = this.ctx;
    X.save();
    X.clearRect(0, 0, 1280, 800);
    X.translate(0, 40);
    if (g.screen === 'title') drawTitle(g);
    else if (g.screen === 'how') drawHow(g);
    else if (g.screen === 'select') drawSelect(g);
    else if (g.screen === 'trials') drawTrials(g);
    else if (g.screen === 'ladder') drawLadder(g);
    else if (g.screen === 'matchend') drawResults(g);
    else drawFight(g);
    X.restore();
    X = null;
  }
}

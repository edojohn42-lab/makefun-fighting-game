// render.js — every pixel of Paper Clash: stages, origami fighters, HUD and
// screens, drawn with flat facet polygons on a 1280x720 canvas. All layout
// rectangles live in UI below so the mouse hit-tests in main.js and the
// drawing here can never drift apart.
import { ARENA, MATCH, FIGHTERS, MOVE_SLOTS, PATTERNS, STAGES, LADDER, TRIAL_TYPES, contentLine, badgeFor, isLocked } from './config.js';
import { stepLabel } from './trials.js';

export const GOLD = '#ffd94a';
const INK = '#141824';
const PAPER = '#fdf6ec';
const CREAM = '#fff6da';
const FONT = (s) => `bold ${s}px Arial, sans-serif`;
const FONTX = (s) => `900 ${s}px 'Arial Black', Arial, sans-serif`;

// hex colour helpers
function hx(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function mix(a, b, t) {
  const A = hx(a), B = hx(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
function alpha(c, a) { const A = hx(c); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }
// deterministic scatter for dust, rain and book spines
function rnd(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// canvas micro-helpers (bound to the active context)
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
// a cream menu button with the little red pin on its top edge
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

// frame-data derivations from the engine's own move definitions: advantage
// = defender stun - attacker busy time ((active-1)+recovery). Throws: none.
export function advOnBlock(m) { return m.kind === 'throw' ? null : m.blockstun - ((m.active - 1) + m.recovery); }
export function advOnHit(m) { return m.kind === 'throw' ? null : m.hitstun - ((m.active - 1) + m.recovery); }
export function fmtAdv(n) { return n > 0 ? `+${n}` : n < 0 ? `${n}` : '±0'; }
export function bestReach(def) {
  let r = 0;
  for (const s of MOVE_SLOTS) r = Math.max(r, def[s.key].reachCm);
  return r;
}
// how many of bDef's blockable moves aDef can punish on block: the defender
// is free -adv frames before the attacker, and aDef's fastest grounded
// normal starts up inside that window.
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

// layout rectangles shared with main.js hit-tests
export const UI = {
  titleBtns: [
    { id: 'fight', x: 455, y: 398, w: 370, h: 42 },
    { id: 'ladder', x: 455, y: 446, w: 370, h: 42 },
    { id: 'trials', x: 455, y: 494, w: 370, h: 42 },
    { id: 'how', x: 455, y: 542, w: 370, h: 42 },
    { id: 'training', x: 455, y: 590, w: 370, h: 42 },
  ],
  fightBtn: { x: 380, y: 628, w: 225, h: 56 },
  selLadderBtn: { x: 650, y: 628, w: 290, h: 56 },
  stageChip: (i) => ({ x: 24 + i * 178, y: 556, w: 172, h: 46 }),
  cell: (side, i) => ({ x: (side === 1 ? 36 : 892) + (i % 6) * 60, y: 448 + Math.floor(i / 6) * 40, w: 56, h: 36 }),
  panel: (side) => (side === 1 ? { x: 24, y: 70, w: 376, h: 470 } : { x: 880, y: 70, w: 376, h: 470 }),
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

// paper patterns: drawn clipped inside the body silhouette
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

// fighter art: facet polygons in design space (x -50..50, y -100..0, feet at 0).
// shade codes: p paper, c colour, d dark, a accent, w white, k near-black,
// l colour lightened, m colour/dark mid.
function shadeOf(def, code) {
  switch (code) {
    case 'p': return def.paper;
    case 'c': return def.color;
    case 'd': return def.dark;
    case 'a': return def.accent;
    case 'w': return '#ffffff';
    case 'k': return '#232833';
    case 'l': return mix(def.color, '#ffffff', 0.48);
    default: return mix(def.color, def.dark, 0.5);
  }
}
const ART = {
  hane: { parts: [
    ['c', -36, -76, -54, -100, -28, -82], ['d', -28, -82, -40, -104, -20, -84],
    ['d', -7, -40, -2, 0, -11, 0, -13, -38], ['d', 7, -40, 12, 0, 3, 0, 1, -38],
    ['p', -30, -62, 0, -85, 27, -66, 4, -45, -19, -44], ['c', 0, -85, 27, -66, 4, -45],
    ['c', -25, -64, 10, -73, 17, -51, -9, -47], ['p', 13, -63, 25, -93, 33, -91, 23, -59],
    ['c', 23, -93, 35, -97, 37, -88, 25, -85], ['a', 33, -94, 60, -88, 33, -86],
  ], detail(def) { circ(29, -91, 2.6, INK); } },
  tsuno: { parts: [
    ['d', -47, -68, -58, -46, -48, -44],
    ['d', -37, -30, -29, 0, -20, 0, -21, -30], ['d', -13, -30, -7, 0, 1, 0, 0, -30],
    ['d', 15, -30, 21, 0, 29, 0, 27, -30], ['d', 31, -30, 37, 0, 43, 0, 41, -30],
    ['c', -45, -79, 30, -83, 45, -58, 36, -29, -31, -25, -47, -52], ['l', -45, -79, 30, -83, 37, -63, -37, -61],
    ['p', -31, -25, 36, -29, 30, -52, -25, -50],
    ['d', 27, -67, 50, -61, 48, -33, 29, -29], ['p', 37, -49, 53, -45, 51, -31, 35, -29],
    ['w', 29, -65, 20, -90, 40, -71], ['w', 43, -63, 44, -86, 53, -65], ['a', 25, -57, 11, -66, 23, -45],
  ], detail(def) { circ(40, -52, 2.6, INK); circ(47, -38, 1.8, INK); } },
  inari: { parts: [
    ['c', -29, -60, -59, -85, -40, -47], ['d', -31, -51, -63, -58, -41, -36],
    ['l', -27, -71, -53, -97, -33, -61], ['c', -25, -43, -57, -29, -33, -29], ['a', -33, -79, -45, -101, -25, -75],
    ['d', -19, -30, -15, 0, -8, 0, -6, -28], ['d', 9, -28, 15, 0, 21, 0, 19, -28],
    ['c', -27, -59, 16, -65, 29, -44, 10, -27, -17, -29], ['p', -4, -61, 16, -65, 21, -45, 1, -39],
    ['d', 13, -45, 31, -37, 29, -27, 11, -33],
    ['l', 15, -65, 34, -73, 41, -56, 26, -45, 13, -50], ['p', 31, -61, 49, -54, 33, -47],
    ['d', 15, -65, 11, -85, 24, -71], ['d', 27, -69, 29, -87, 39, -67],
  ], detail(def) { circ(29, -59, 2.6, INK); } },
  pon: { parts: [
    ['d', -31, -28, -45, -7, -37, 0, -20, -15], ['d', 25, -28, 41, -9, 33, 0, 17, -15],
    ['a', -46, -5, -23, -5, -23, 0, -46, 0], ['a', 20, -5, 43, -5, 43, 0, 20, 0],
    ['c', -47, -52, -31, -77, 26, -79, 47, -54, 34, -27, -33, -25], ['l', -31, -77, 26, -79, 35, -59, -27, -59],
    ['p', -31, -29, 33, -29, 27, -53, -25, -53], ['d', -41, -48, -53, -29, -45, -23, -33, -37],
  ], detail(def) {
    circ(-18, -81, 9, def.color); circ(18, -81, 9, def.color);
    circ(-18, -82, 5.5, '#ffffff'); circ(18, -82, 5.5, '#ffffff');
    circ(-17, -82, 2.8, INK); circ(19, -82, 2.8, INK);
    X.beginPath(); X.arc(0, -44, 17, 0.25, Math.PI - 0.25); X.strokeStyle = def.dark; X.lineWidth = 2.4; X.stroke();
  } },
  cho: { parts: [
    ['c', -5, -70, -53, -105, -59, -63, -19, -50], ['l', -14, -66, -44, -92, -46, -66, -18, -55],
    ['d', -7, -47, -47, -51, -41, -19, -9, -25], ['l', 7, -67, 41, -93, 45, -57, 15, -49],
    ['a', -38, -84, -31, -77, -38, -70, -45, -77],
    ['d', -6, -73, 6, -73, 8, -19, -7, -19], ['c', -13, -52, -1, -58, 0, -40, -12, -38],
  ], detail(def) {
    circ(0, -81, 8, def.color); circ(-3, -82, 2.2, INK); circ(3, -82, 2.2, INK);
    line(-3, -87, -13, -101, def.dark, 2); line(3, -87, 13, -101, def.dark, 2);
    circ(-14, -102, 3, def.accent); circ(14, -102, 3, def.accent);
    line(-2, -30, -4, 0, def.dark, 2); line(3, -30, 5, 0, def.dark, 2);
  } },
  kamakiri: { parts: [
    ['d', -45, -52, -20, -65, -13, -44, -35, -35], ['c', -45, -52, -56, -68, -36, -58],
    ['d', -17, -44, -25, 0, -19, 0, -8, -42], ['d', 1, -42, 7, 0, 13, 0, 9, -40], ['d', -31, -46, -41, -15, -35, -13, -24, -44],
    ['c', -19, -67, 8, -73, 15, -50, -9, -41],
    ['l', 9, -73, 31, -79, 25, -57, 7, -57],
    ['d', 11, -56, 31, -48, 27, -39, 9, -45], ['p', 25, -49, 49, -35, 51, -26, 27, -35],
    ['c', 7, -44, 27, -32, 25, -23, 5, -33], ['l', 23, -32, 41, -20, 41, -13, 21, -23],
  ], detail(def) {
    circ(17, -69, 4.6, def.dark); circ(27, -71, 3.8, def.dark);
    circ(18, -70, 1.8, def.accent); circ(28, -72, 1.4, def.accent);
    line(14, -76, 4, -92, def.dark, 1.8); line(22, -78, 18, -95, def.dark, 1.8);
  } },
  komori: { parts: [
    ['d', -13, -63, -59, -85, -55, -39, -39, -47, -31, -33, -15, -43],
    ['c', 9, -61, 53, -79, 51, -35, 35, -43, 25, -29, 7, -41], ['l', 16, -56, 42, -68, 42, -42, 18, -44],
    ['c', -13, -67, 12, -67, 17, -27, -13, -27], ['p', -7, -60, 8, -60, 10, -32, -8, -32],
    ['d', -11, -67, 11, -67, 13, -79, -13, -79], ['d', -10, -77, -15, -95, -3, -81], ['d', 10, -77, 15, -95, 3, -81],
  ], detail(def) {
    circ(-5, -71, 2.4, def.accent); circ(5, -71, 2.4, def.accent);
    poly([-3, -64, 0, -59, 3, -64], '#ffffff');
  } },
  kani: { parts: [
    ['d', -41, -28, -53, -7, -47, -3, -33, -21], ['d', -25, -26, -31, -3, -25, -1, -15, -24],
    ['d', 21, -26, 17, -3, 23, -1, 29, -24], ['d', 37, -28, 49, -6, 43, -3, 29, -21],
    ['a', -47, -41, -30, -35, -31, -22, -47, -26],
    ['c', -50, -38, -39, -73, 0, -85, 39, -73, 50, -38, 36, -25, -37, -25],
    ['l', -39, -73, 0, -85, 39, -73, 14, -57, -17, -57], ['d', -17, -57, 14, -57, 11, -29, -13, -29],
    ['d', -11, -83, -7, -97, -2, -83], ['d', 7, -83, 11, -97, 16, -83],
    ['a', 29, -47, 55, -55, 59, -39, 41, -33], ['a', 31, -31, 53, -31, 55, -20, 35, -19],
  ], detail(def) {
    circ(-4, -99, 4.6, def.accent); circ(13, -99, 4.6, def.accent);
    circ(-4, -99, 2.2, INK); circ(13, -99, 2.2, INK);
    line(-8, -38, 10, -38, def.dark, 2.4);
  } },
  kame: { parts: [
    ['d', -41, -24, -53, -7, -41, -3, -28, -15], ['d', 27, -22, 44, -5, 32, -1, 19, -13],
    ['c', -49, -30, -41, -73, 0, -87, 41, -73, 49, -30], ['l', -15, -85, 15, -85, 19, -49, -17, -49],
    ['d', -41, -71, -16, -49, -18, -31, -39, -33], ['d', 16, -49, 41, -71, 39, -33, 18, -31],
    ['a', -49, -30, 49, -30, 44, -19, -45, -19],
    ['p', 35, -45, 55, -41, 53, -25, 35, -23],
  ], detail(def) { circ(46, -36, 2.6, INK); } },
  kabuto: { parts: [
    ['k', -29, -26, -35, 0, -27, 0, -19, -24], ['k', -3, -24, -1, 0, 7, 0, 5, -24], ['k', 23, -26, 31, 0, 37, 0, 29, -24],
    ['c', -41, -73, 24, -79, 43, -52, 34, -25, -29, -23, -45, -46], ['l', -41, -73, 24, -79, 31, -57, -35, -55],
    ['d', -29, -23, 34, -25, 30, -34, -25, -33],
    ['d', 23, -65, 45, -59, 43, -35, 23, -31],
    ['a', 29, -61, 43, -97, 53, -99, 45, -57], ['a', 43, -97, 61, -105, 52, -87],
    ['a', 17, -71, 29, -89, 35, -65],
  ], detail(def) { circ(35, -48, 2.6, INK); line(0, -78, -2, -34, def.dark, 2); } },
  moriko: { parts: [
    ['d', -37, -71, -51, -39, -39, -17, -28, -39], ['d', 37, -71, 51, -39, 39, -17, 28, -39],
    ['c', -35, -79, 0, -91, 35, -79, 41, -33, 24, -13, -25, -13, -41, -33],
    ['l', -23, -85, 23, -85, 25, -57, -25, -57], ['p', -21, -57, 21, -57, 25, -15, -25, -15],
    ['d', -25, -85, -31, -103, -12, -89], ['d', 25, -85, 31, -103, 12, -89],
    ['a', -8, -16, 0, -8, 8, -16, 4, 0, -4, 0],
  ], detail(def) {
    circ(-11, -73, 7.5, '#ffffff'); circ(11, -73, 7.5, '#ffffff');
    circ(-11, -73, 3.6, INK); circ(11, -73, 3.6, INK);
    poly([-3, -64, 3, -64, 0, -58], def.accent);
  } },
  ryu: { parts: [
    ['a', -49, -31, -66, -46, -53, -15], ['d', -47, -53, -22, -59, -20, -29, -45, -27],
    ['c', -25, -73, -2, -81, 0, -49, -23, -45], ['l', -3, -85, 24, -89, 29, -57, 1, -53],
    ['p', -20, -44, 0, -48, -1, -36, -19, -34], ['p', 3, -52, 26, -56, 25, -44, 4, -42],
    ['d', -9, -48, -5, -23, 2, -23, 0, -46], ['d', 17, -56, 23, -31, 29, -31, 25, -54],
    ['c', 21, -89, 42, -93, 47, -76, 28, -67, 19, -75], ['p', 39, -85, 57, -79, 41, -69],
    ['a', 25, -91, 19, -107, 32, -95], ['a', -14, -79, -20, -93, -6, -84], ['a', 8, -86, 4, -99, 16, -90],
  ], detail(def) { circ(33, -82, 2.6, INK); line(44, -74, 56, -70, def.accent, 2); } },
};

// pose-aware figure: draws one fighter in design space at the current origin,
// facing +x. pose = {state, stateT, move, flashT, parryT, t}
function figure(def, pattern, pose) {
  const art = ART[def.id];
  if (!art) return;
  const st = pose.state || 'idle';
  X.save();
  if (st === 'crouch' || st === 'block') { X.translate(0, 2); X.scale(1.04, 0.9); }
  if (st === 'hit') X.rotate(-0.09);
  if (st === 'blockstun') X.rotate(-0.05);
  if (st === 'crumpled') { X.translate(0, 1); X.scale(1.18, 0.46); X.rotate(0.1); }
  if (st === 'attack') { X.rotate(0.05); X.translate(5, 0); }
  if (st === 'win') X.translate(0, -2 - Math.sin((pose.t || 0) * 0.12) * 1.6);
  if (st === 'walk') X.translate(0, Math.abs(Math.sin(pose.walkPhase || 0)) * -1.6);
  // body facets
  for (const part of art.parts) {
    const pts = part.slice(1);
    poly(pts, shadeOf(def, part[0]));
    pathOf(pts);
    X.strokeStyle = 'rgba(26,15,4,0.36)';
    X.lineWidth = 1.25;
    X.stroke();
  }
  // paper pattern clipped into the silhouette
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
  // strike limb while attacking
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
  // the paper fan, held in front while blocking
  if (st === 'block' || st === 'blockstun') drawFan(def, pose);
}
function drawFan(def, pose) {
  // the figure transform scales x and y unequally, which would stretch the
  // fan into a sail — undo it and draw the fan round, in body pixels
  const ux = def.width / 100, uy = def.height / 100;
  const px = 60 * ux, py = -60 * uy;
  const R = def.height * (pose.state === 'blockstun' ? 0.37 : 0.40);
  X.save();
  X.translate(px, py);
  X.scale(1 / ux, 1 / uy);
  // angled toward the incoming strike, held out to the front side of the body
  // so the blocker's own figure stays visible beside the fan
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
// world-space fighter: shadow, reflection handled by caller, body + fan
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
  X.ellipse(0, 0, def.width * 0.58, 8, 0, 0, Math.PI * 2);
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

// effects drawing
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
// eight long spikes, for the layered impact burst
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
  // hero burst: a tight cluster of star particles also gets ONE large layered
  // star at its centroid, so a contact reads as a single signature burst
  // instead of a ring of small stars (the small stars shrink to satellites)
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

// stage painting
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
  // twin spotlight cones + drifting dust + desk gloss pools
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
  return [(wx - cam.cx) * cam.scale + 640, (wy - ARENA.groundY) * cam.scale + 532];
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
function hpBar(f, x, w, mirror) {
  const frac = Math.max(0, f.hp / f.maxHp);
  const ghost = Math.max(frac, Math.min(1, (f._ghost ?? f.hp) / f.maxHp));
  rrect(x, 79, w, 24, 5, 'rgba(8,10,16,0.9)', 'rgba(20,14,6,0.9)', 2);
  X.save();
  rrect(x + 2, 81, w - 4, 20, 4, 'rgba(0,0,0,0)');
  X.clip();
  const gx = mirror ? x + w - w * ghost : x;
  rect(gx, 81, w * ghost, 20, '#ffe9a8');
  const hx2 = mirror ? x + w - w * frac : x;
  const g = X.createLinearGradient(0, 81, 0, 101);
  if (mirror) { g.addColorStop(0, '#7db1ff'); g.addColorStop(1, '#2f5fd0'); }
  else { g.addColorStop(0, '#ff8a5c'); g.addColorStop(1, '#d93a26'); }
  X.fillStyle = g; X.fillRect(hx2, 81, w * frac, 20);
  X.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 10; i += 1) X.fillRect(x + (w * i) / 10, 81, 1.6, 20);
  X.restore();
  // jagged white notch where fresh damage meets the ghost bar
  if (ghost > frac + 0.01) {
    const bx = mirror ? x + w - w * frac : x + w * frac;
    X.beginPath();
    X.moveTo(bx, 81);
    for (let yy = 81; yy < 101; yy += 5) X.lineTo(bx + ((yy / 5) % 2 ? -3.5 : 3.5), Math.min(101, yy + 5));
    X.strokeStyle = '#ffffff'; X.lineWidth = 2.4; X.stroke();
  }
}
function creaseRow(f, x, mirror) {
  const n = Math.max(0, Math.min(7, Math.ceil((f.crease / MATCH.creaseMax) * 7)));
  txt('CREASE', mirror ? x + 8 : x, 118, 11, 'rgba(255,246,218,0.78)', 'left');
  for (let i = 0; i < 7; i += 1) {
    const slot = mirror ? 6 - i : i;
    const px = mirror ? x - 30 - slot * 25 : x + 52 + slot * 25;
    const lit = mirror ? slot >= 7 - n : slot < n;
    rrect(px, 110, 20, 13, 1.5, lit ? '#ffffff' : 'rgba(255,255,255,0.16)', 'rgba(0,0,0,0.35)', 1);
    if (lit) poly([px + 4, 120, px + 10, 113, px + 16, 120], 'rgba(90,60,10,0.5)');
  }
  txt(`${n} OF 7`, mirror ? x - 215 : x + 235, 118, 12, 'rgba(255,246,218,0.8)', mirror ? 'right' : 'left');
}
function hudPlate(g, f, side) {
  const left = side === 1;
  const px = left ? 8 : 706;
  rrect(px, 6, 566, 130, 12, 'rgba(15,20,36,0.88)', 'rgba(255,246,218,0.25)', 1.5);
  const chipX = left ? 22 : 1206;
  rrect(chipX, 20, 52, 52, 9, f.def.dark, f.def.color, 2.5);
  drawFigureAt(f.def, f.pattern || 0, chipX + 26, 70, 42, left ? 1 : -1);
  txt(f.def.name, left ? 86 : 1194, 34, 25, CREAM, left ? 'left' : 'right', FONTX);
  txt(`${f.def.arch} · ${f.def.gsm} GSM`, left ? 86 : 1194, 60, 12, 'rgba(255,230,170,0.85)', left ? 'left' : 'right');
  hpBar(f, left ? 108 : 714, 458, !left);
  creaseRow(f, left ? 108 : 1172, !left);
  // round stars beside the timer
  for (let i = 0; i < MATCH.roundsToWin; i += 1) {
    const sx = left ? 548 + i * 26 : 706 - i * 26;
    starShape(sx, 24, 10, i < f.roundsWon ? GOLD : 'rgba(160,170,190,0.4)');
  }
}
function foldMeter(g, f, side, t) {
  const left = side === 1;
  const x = left ? 40 : 940, w = 300;
  const frac = Math.max(0, Math.min(1, f.meter / MATCH.maxMeter));
  if (frac >= 1) {
    const pulse = 0.72 + 0.28 * Math.sin(t * 0.16);
    txt(left ? 'MASTER FOLD READY — J' : 'MASTER FOLD READY — SHIFT', left ? x : x + w, 654, 16, alpha(GOLD, pulse), left ? 'left' : 'right', FONTX);
  }
  rrect(x - 6, 666, w + 12, 30, 5, 'rgba(8,8,12,0.92)');
  const segW = (w - 24) / 4;
  const g2 = X.createLinearGradient(x, 0, x + w, 0);
  g2.addColorStop(0, '#fdf6ec'); g2.addColorStop(1, GOLD);
  for (let i = 0; i < 4; i += 1) {
    const sx = x + i * (segW + 8);
    poly([sx + 6, 690, sx, 672, sx + segW, 672, sx + segW + 6, 690], 'rgba(255,255,255,0.14)');
    const ff = Math.max(0, Math.min(1, frac * 4 - i));
    if (ff > 0) {
      X.fillStyle = g2;
      if (left) poly([sx + 6, 690, sx, 672, sx + segW * ff, 672, sx + segW * ff + 6, 690], g2);
      else poly([sx + segW + 6, 690, sx + segW, 672, sx + segW * (1 - ff), 672, sx + segW * (1 - ff) + 6, 690], g2);
    }
  }
  txt('FOLD', left ? x : x + w, 710, 12, 'rgba(255,255,255,0.8)', left ? 'left' : 'right', FONTX);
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
      bigTxt(fl.text, 0, 0, fl.big ? 58 : 30, fl.color);
    }
    X.restore();
  }
  X.globalAlpha = 1;
}
// the three analyst strips under a staged combo shot: the read, the combo's
// per-hit damage, the frame maths — all values staged from real move data
function drawComboStrips(ci) {
  const titles = [ci.readTitle, ci.comboTitle, ci.frameTitle];
  const lines = [ci.readLines, ci.comboLines, ci.frameLines];
  const cols = ['#ff7a4d', GOLD, '#7db1ff'];
  for (let i = 0; i < 3; i += 1) {
    const x = 10 + i * 422;
    rrect(x, 628, 414, 80, 9, 'rgba(10,13,20,0.95)', 'rgba(255,246,218,0.35)', 1.5);
    rect(x, 628, 414, 5, cols[i]);
    txt(titles[i], x + 16, 652, 13.5, cols[i], 'left', FONTX);
    lines[i].forEach((l, j) => txt(l, x + 16, 674 + j * 20, 12.5, '#ffffff', 'left'));
  }
}
// training room overlay: hit/hurt boxes, the frame bar, the press log and a
// live frame-data readout for the player's current (or last) move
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
  // frame-data readout, top centre
  rrect(344, 142, 592, 62, 9, 'rgba(9,12,20,0.92)', 'rgba(255,217,74,0.4)', 1.4);
  txt(`FRAME DATA: ${mv.name.toUpperCase()} · REACH ${mv.reachCm} CM`, 640, 160, 14.5, GOLD, 'center', FONTX);
  txt(`STARTUP ${mv.startup} · ACTIVE ${mv.active} · RECOVERY ${mv.recovery}`, 640, 180, 13.5, '#ffffff');
  txt(mv.kind === 'throw' ? 'UNBLOCKABLE — A THROW BEATS THE FAN' : `${fmtAdv(adv)} ON BLOCK${adv <= -5 ? ' · PUNISHABLE' : ''}`, 640, 196, 11.5, mv.kind === 'throw' ? GOLD : adv <= -5 ? '#ff8a7a' : '#8ff0b3');
  // frame bar, top right: green startup, red active, blue recovery
  const total = mv.startup + mv.active + mv.recovery;
  rrect(948, 142, 324, 62, 9, 'rgba(9,12,20,0.92)', 'rgba(255,246,218,0.3)', 1.4);
  txt(`FRAME BAR — ${mv.name.toUpperCase()}`, 962, 158, 11.5, '#ffffff', 'left', FONTX);
  const bx = 962, bw = 296, seg = [[mv.startup, '#57e389'], [mv.active, '#ff5a3c'], [mv.recovery, '#5a8fff']];
  let cxp = bx;
  for (const [n, col] of seg) { const w = (bw * n) / total; rect(cxp, 168, Math.max(1.5, w - 1), 15, col); cxp += w; }
  if (g.p1.state === 'attack' && g.p1.move && g.p1.move.def === mv) {
    const mx = bx + (bw * Math.min(total, g.p1.stateT)) / total;
    line(mx, 164, mx, 187, '#ffffff', 2.4);
  }
  txt('START-UP', bx, 195, 9, 'rgba(255,255,255,0.65)', 'left');
  txt('ACTIVE', bx + (bw * mv.startup) / total, 195, 9, 'rgba(255,255,255,0.65)', 'left');
  txt('RECOVERY', bx + bw, 195, 9, 'rgba(255,255,255,0.65)', 'right');
  // last presses, left column
  rrect(8, 142, 196, 300, 9, 'rgba(9,12,20,0.92)', 'rgba(255,246,218,0.3)', 1.4);
  txt('LAST 8 PRESSES', 22, 162, 12.5, GOLD, 'left', FONTX);
  for (let i = 0; i < 8; i += 1) {
    const e = g.pressLog[g.pressLog.length - 1 - i];
    const y = 190 + i * 30;
    if (e) {
      txt(e.label, 22, y, 14, '#ffffff', 'left', FONTX);
      txt(`${g.frame - e.frame}F`, 190, y, 12, 'rgba(255,255,255,0.6)', 'right');
    } else {
      txt('—', 22, y, 14, 'rgba(255,255,255,0.3)', 'left');
    }
  }
  txt('ESC — LEAVE TRAINING', 22, 428, 10.5, 'rgba(255,255,255,0.55)', 'left');
  // box legend along the bottom
  const leg = [['rgba(87,227,137,0.9)', 'HURT BOX'], ['rgba(255,64,40,0.95)', 'HIT BOX'], ['rgba(196,132,255,0.95)', 'THROW REACH']];
  let lx = 470;
  for (const [col, label] of leg) {
    rect(lx, 700, 13, 13, col);
    txt(label, lx + 20, 707, 11, 'rgba(255,255,255,0.85)', 'left');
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
  X.translate(640 - cam.cx * cam.scale + shX, 532 - ARENA.groundY * cam.scale + shY);
  X.scale(cam.scale, cam.scale);
  drawStage(g.stage, t);
  if (g.p1 && g.p2) {
    // glossy reflections, mirrored under the desk edge (axis 648, squash 0.5)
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
  // vignette
  const vg = X.createRadialGradient(640, 360, 330, 640, 360, 760);
  vg.addColorStop(0, 'rgba(43,26,8,0)'); vg.addColorStop(1, 'rgba(43,26,8,0.22)');
  X.fillStyle = vg; X.fillRect(0, 0, 1280, 720);
  if (g.p1 && g.p2) {
    if (g.fx.reachMark) {
      const rm = g.fx.reachMark;
      const [ax] = camMap(cam, rm.x0, 0);
      const [bx] = camMap(cam, rm.x1, 0);
      X.save();
      X.globalAlpha = Math.max(0, rm.life / rm.max) * 0.95;
      rect(Math.min(ax, bx), 532 + 26 + 26, Math.abs(bx - ax), 7, rm.color);
      X.restore();
    }
    drawRuler(532, 1);
    if (g.fx.captions.length) drawCaption(g.fx.captions[0], 532);
    if (!g.comboInfo) txt('PAPER CLASH', 640, 658, 26, 'rgba(0,0,0,0.16)', 'center', FONTX);
    drawFloaters(g.fx, cam);
    hudPlate(g, g.p1, 1);
    hudPlate(g, g.p2, 2);
    // timer + round label
    rrect(586, 24, 108, 76, 10, CREAM, '#241a0e', 3.5);
    circ(640, 26, 4.5, '#e84a5f');
    txt(g.training ? '∞' : `${Math.max(0, Math.ceil(g.timerFrames / 60))}`, 640, 64, 40, INK, 'center', FONTX);
    rrect(562, 110, 156, 24, 6, CREAM, '#241a0e', 2);
    txt(g.training ? 'TRAINING' : `ROUND ${g.round} OF 3`, 640, 122, 13, INK, 'center', FONTX);
    if (g.ladder && g.ladder.active) {
      const s = `★ TITLE LADDER — RUNG ${g.ladder.rung} OF 9`;
      X.font = FONT(14);
      const w = X.measureText(s).width + 36;
      rrect(640 - w / 2, 136, w, 27, 13, 'rgba(9,12,20,0.85)', 'rgba(255,217,74,0.4)', 1.2);
      txt(s, 640, 150, 14, GOLD);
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
    // phase banners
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
    rect(0, 0, 1280, 720, 'rgba(5,7,14,0.66)');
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
  rect(0, 0, 1280, 720, `rgba(24,15,5,${dim})`);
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
  const cx = p.x + p.w / 2;
  rrect(p.x, p.y, p.w, p.h, 14, side === 1 ? 'rgba(122,30,26,0.95)' : 'rgba(28,50,108,0.95)', sideCol, 3);
  rrect(p.x + 14, 84, 98, 24, 6, sideCol);
  txt(`PLAYER ${side}`, p.x + 63, 97, 13, '#ffffff');
  X.save();
  X.beginPath(); X.arc(cx, 172, 66, 0, Math.PI * 2); X.clip();
  circ(cx, 172, 66, def.dark);
  drawFigureAt(def, pat, cx, 230, 128, side === 1 ? 1 : -1);
  X.restore();
  X.beginPath(); X.arc(cx, 172, 66, 0, Math.PI * 2); X.strokeStyle = def.color; X.lineWidth = 2.4; X.stroke();
  txt(def.name, cx, 264, 35, '#ffffff', 'center', FONTX);
  rrect(cx - 95, 278, 190, 24, 6, 'rgba(0,0,0,0.35)');
  txt(`${def.arch} · ${def.gsm} GSM`, cx, 291, 13, '#ffffff');
  wrap(def.blurb, cx, 312, 13.5, 'rgba(255,255,255,0.88)', 322, 17);
  txt(`RULE: ${def.ruleName}`, cx, 352, 15, GOLD);
  txt(`PATTERN: ${PATTERNS[pat]}`, cx, 372, 13, 'rgba(255,255,255,0.85)');
  const fr = statFracs(def);
  ['REACH', 'SPEED', 'POWER'].forEach((lb, i) => {
    const y = 392 + i * 22;
    txt(lb, p.x + 18, y, 11, 'rgba(255,255,255,0.78)', 'left');
    rrect(p.x + 82, y - 5, 262, 10, 3, 'rgba(0,0,0,0.3)');
    rect(p.x + 82, y - 5, 262 * fr[i], 10, def.color);
  });
  for (let i = 0; i < FIGHTERS.length; i += 1) {
    const c = UI.cell(side, i);
    const f2 = FIGHTERS[i];
    const locked = isLocked(f2.id, g.maxBeaten);
    const sel = (side === 1 ? g.sel.p1 : g.sel.p2) === i;
    rrect(c.x, c.y, c.w, c.h, 5, locked ? 'rgba(5,7,12,0.92)' : sel ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.28)',
      sel ? sideCol : 'rgba(255,255,255,0.35)', sel ? 2.4 : 1.1);
    if (!locked) drawFigureAt(f2, 0, c.x + c.w / 2, c.y + 25, 21, side === 1 ? 1 : -1);
    else rect(c.x + 3, c.y + 3, c.w - 6, c.h - 12, 'rgba(3,4,8,0.55)');
    txt(locked ? 'LOCKED' : f2.name, c.x + c.w / 2, c.y + c.h - 5, 7.5, locked ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.92)');
  }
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
  rect(0, 0, 1280, 720, 'rgba(12,17,36,0.5)');
  drawRuler(612, 0.35);
  bigTxt('CHOOSE YOUR FIGHTER', 640, 40, 42, '#ffffff');
  sidePanel(g, 1);
  sidePanel(g, 2);
  const focus = g.sel.focus || 1;
  const def = FIGHTERS[focus === 1 ? g.sel.p1 : g.sel.p2];
  rrect(408, 70, 464, 470, 14, '#fdf3d8', '#3a2a16', 2.5);
  txt(`${def.name} — MOVE LIST`, 640, 102, 27, INK, 'center', FONTX);
  txt(`${def.title} · ${def.arch} · ${def.gsm} GSM · PLAYER ${focus} KEYS`, 640, 128, 13, 'rgba(74,54,22,0.8)');
  txt('INPUT', 424, 154, 10.5, 'rgba(74,54,22,0.6)', 'left');
  txt('MOVE', 470, 154, 10.5, 'rgba(74,54,22,0.6)', 'left');
  txt('STARTUP', 594, 154, 9.5, 'rgba(74,54,22,0.6)');
  txt('ACTIVE', 640, 154, 9.5, 'rgba(74,54,22,0.6)');
  txt('RECOVERY', 692, 154, 9.5, 'rgba(74,54,22,0.6)');
  txt('REACH CM', 748, 154, 9.5, 'rgba(74,54,22,0.6)');
  txt('ON BLOCK', 808, 154, 9.5, 'rgba(74,54,22,0.6)');
  MOVE_SLOTS.forEach((s, i) => {
    const m = def[s.key];
    const ry = 164 + i * 27;
    if (i % 2 === 0) rect(420, ry + 1, 440, 25, 'rgba(74,54,22,0.06)');
    txt(focus === 1 ? s.p1 : s.p2, 424, ry + 12, 11.5, '#9a6a12', 'left');
    X.font = FONT(12.5);
    const nw = X.measureText(m.name).width;
    txt(m.name, 470, ry + 12, nw > 110 ? Math.max(9, (12.5 * 110) / nw) : 12.5, s.key === 'super' ? '#c23b2a' : INK, 'left');
    txt(`${m.startup}`, 594, ry + 12, 12.5, INK);
    txt(`${m.active}`, 640, ry + 12, 12.5, INK);
    txt(`${m.recovery}`, 692, ry + 12, 12.5, INK);
    txt(`${m.reachCm}`, 748, ry + 12, 12.5, INK);
    onBlockChip(m, 762, ry + 2);
  });
  const other = FIGHTERS[focus === 1 ? g.sel.p2 : g.sel.p1];
  const ra = bestReach(def), rb = bestReach(other);
  const mu1 = ra > rb ? `MATCH-UP: ${def.name} OUT-REACHES ${other.name} BY ${ra - rb} CM`
    : rb > ra ? `MATCH-UP: ${other.name} OUT-REACHES ${def.name} BY ${rb - ra} CM`
      : `MATCH-UP: EVEN REACH — ${ra} CM APIECE`;
  const pc = punishableCount(def, other);
  txt(mu1, 640, 476, 13, '#c23b2a', 'center', FONTX);
  txt(`${pc.n} OF ${other.name}'S ${pc.total} BLOCKABLE MOVES ARE PUNISHABLE ON BLOCK`, 640, 497, 12.5, '#c23b2a', 'center', FONTX);
  txt(focus === 1 ? 'W / S — PATTERN · A / D — FIGHTER' : '↑ / ↓ — PATTERN · ← / → — FIGHTER', 640, 524, 12, 'rgba(74,54,22,0.65)');
  STAGES.forEach((st, i) => {
    const c = UI.stageChip(i);
    const sel = g.stage === st.id;
    rrect(c.x, c.y, c.w, c.h, 8, sel ? 'rgba(255,246,218,0.94)' : 'rgba(13,19,34,0.9)', sel ? GOLD : 'rgba(255,255,255,0.3)', sel ? 2.6 : 1.4);
    X.save();
    rrect(c.x + 5, c.y + 6, 54, 34, 4, 'rgba(0,0,0,0)');
    X.clip();
    const sty = STAGE_STYLE[st.id];
    vgrad(c.x + 5, c.y + 6, 54, 22, sty.wall[0], sty.wall[1]);
    vgrad(c.x + 5, c.y + 26, 54, 14, sty.desk[0], sty.desk[1]);
    if (st.id === 'piano') { rect(c.x + 5, c.y + 24, 54, 7, '#e8e4da'); for (let kx = 0; kx < 4; kx += 1) rect(c.x + 12 + kx * 13, c.y + 24, 6, 4, '#0c0c10'); }
    if (st.id === 'shelf') for (let b = 0; b < 5; b += 1) rect(c.x + 9 + b * 10, c.y + 10, 7, 18, ['#96543a', '#5f6b4a', '#a08b57', '#6b7040', '#7a6248'][b]);
    if (st.id === 'window') { rect(c.x + 16, c.y + 9, 32, 22, '#637ea6'); line(c.x + 32, c.y + 9, c.x + 32, c.y + 31, '#3a2e22', 2); }
    if (st.id === 'class') rect(c.x + 12, c.y + 10, 40, 20, '#24382c');
    if (st.id === 'drafting') rect(c.x + 12, c.y + 10, 40, 20, '#4a7ba6');
    if (st.id === 'kitchen') { rect(c.x + 10, c.y + 12, 44, 3, '#191512'); circ(c.x + 22, c.y + 26, 5, '#d94f3d'); circ(c.x + 36, c.y + 26, 5, '#e8a13c'); }
    if (st.id === 'night') { circ(c.x + 20, c.y + 18, 6, 'rgba(255,214,130,0.8)'); rect(c.x + 38, c.y + 12, 14, 18, '#22314e'); }
    X.restore();
    txt(st.name, c.x + 66, c.y + c.h / 2 + 1, 11.5, sel ? INK : '#ffffff', 'left');
  });
  txt(g.cpuLevel === 0 ? 'P2 is a second player (2P) — press C to change · T for stage'
    : `P2 is the CPU (${['', 'EASY', 'NORMAL', 'HARD'][g.cpuLevel]}) — press C to change · T for stage`, 640, 620, 13.5, 'rgba(255,255,255,0.78)');
  button(UI.fightBtn, 'FIGHT!', g.ladder.active ? 'title ladder · your fighter' : 'best of 3 · 99 seconds', true);
  button(UI.selLadderBtn, 'TITLE LADDER', '9 CPU rungs · your fighter', g.hover === 'select:ladder');
  txt(contentLine(), 640, 704, 13.5, 'rgba(255,255,255,0.85)', 'center', FONTX);
  if (g.announceT > 0 && g.announce) {
    X.font = FONT(15);
    const w = X.measureText(g.announce).width + 36;
    rrect(640 - w / 2, 560, w, 34, 8, 'rgba(60,16,20,0.94)', 'rgba(255,120,120,0.5)', 1.4);
    txt(g.announce, 640, 578, 15, '#ffd7d7');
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
  rect(0, 0, 1280, 720, 'rgba(26,17,7,0.38)');
  const winner = g.matchWinner || g.p1;
  const loser = winner === g.p1 ? g.p2 : g.p1;
  const wSide = winner === g.p1 ? 1 : 2;
  const st = g.stats;
  const badge = badgeFor(wSide === 1 ? st.p1 : st.p2, g.roundLog, wSide);
  bigTxt(`${winner.def.name} WINS!`, 640, 86, 84, GOLD);
  bigTxt(`${wSide === 1 ? 'PLAYER 1' : 'PLAYER 2'} TAKES THE MATCH, ${winner.roundsWon} ROUNDS TO ${loser.roundsWon}`, 640, 128, 19, '#ffffff');
  // the winner large and triumphant on the left, the loser a crumpled ball at its feet
  const glow = X.createRadialGradient(212, 400, 30, 212, 400, 265);
  glow.addColorStop(0, 'rgba(255,226,150,0.20)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
  X.fillStyle = glow; X.fillRect(-60, 130, 560, 500);
  X.save();
  X.beginPath(); X.ellipse(212, 620, 118, 13, 0, 0, Math.PI * 2); X.fillStyle = 'rgba(0,0,0,0.32)'; X.fill();
  X.restore();
  drawFigureAt(winner.def, winner.pattern || 0, 212, 616, 428, wSide === 1 ? 1 : -1, { state: 'win', t: g.frame || 0 });
  X.save();
  X.beginPath(); X.ellipse(340, 622, 62, 10, 0, 0, Math.PI * 2); X.fillStyle = 'rgba(0,0,0,0.30)'; X.fill();
  X.restore();
  drawBallAt(loser.def, 340, 606, 1.8);
  // an earned badge gets its own framed panel, top-left, medallion large
  if (badge && badge.earned) {
    rrect(24, 148, 152, 150, 12, 'rgba(13,17,30,0.95)', GOLD, 2.5);
    txt('NEW BADGE', 100, 172, 12.5, GOLD, 'center', FONTX);
    X.beginPath(); X.arc(100, 216, 31, 0, Math.PI * 2); X.fillStyle = '#2a2118'; X.fill();
    X.beginPath(); X.arc(100, 216, 31, 0, Math.PI * 2); X.strokeStyle = GOLD; X.lineWidth = 3.4; X.stroke();
    X.beginPath(); X.arc(100, 216, 23, 0, Math.PI * 2); X.strokeStyle = 'rgba(255,217,74,0.45)'; X.lineWidth = 1.6; X.stroke();
    poly(starPts(100, 216, 17, -Math.PI / 2), GOLD);
    wrap(badge.name, 100, 268, 14, '#ffffff', 140, 16);
  }
  // rounds panel: cream, centre, with a rotated stamp when a ladder rung was cleared
  rrect(372, 148, 424, 158, 12, '#fdf3d8', '#3a2a16', 2);
  txt('THE ROUNDS', 396, 172, 15, 'rgba(74,54,22,0.65)', 'left', FONTX);
  g.roundLog.forEach((r, i) => {
    const y = 204 + i * 40;
    const wDef = r.winnerSide === 1 ? g.p1.def : g.p2.def;
    txt(`ROUND ${i + 1}`, 396, y, 15, 'rgba(40,28,12,0.8)', 'left', FONTX);
    txt(wDef.name, 520, y, 19, mix(wDef.color, wDef.dark, 0.3), 'left', FONTX);
    if (r.ko) txt('KNOCK-OUT', 772, y, 15, '#d93625', 'right', FONTX);
    else txt(`ON TIME — ${r.timeLeft} S LEFT`, 772, y, 15, '#2f6fb3', 'right', FONTX);
  });
  if (g.ladder && g.ladder.active && g.ladder.beaten > 0) {
    X.save();
    X.translate(706, 158); X.rotate(-0.21);
    rrect(-86, -17, 172, 34, 6, 'rgba(217,54,37,0.10)', '#d93625', 2.6);
    txt(`RUNG ${g.ladder.beaten} CLEARED`, 0, 1, 15.5, '#d93625', 'center', FONTX);
    X.restore();
  }
  // full-time stat table: engine-tracked rows, stronger side gilded
  const folds = st.p1.folds + st.p2.folds;
  rrect(372, 318, 424, 248, 12, '#fdf3d8', '#3a2a16', 2);
  txt(g.p1.def.name, 396, 342, 15, mix(g.p1.def.color, g.p1.def.dark, 0.3), 'left', FONTX);
  txt('FULL TIME', 584, 342, 11.5, 'rgba(74,54,22,0.6)', 'center', FONTX);
  txt(g.p2.def.name, 772, 342, 15, mix(g.p2.def.color, g.p2.def.dark, 0.3), 'right', FONTX);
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
    const y = 372 + i * 26;
    if (r[1] > r[2]) rrect(388, y - 11, 118, 22, 5, 'rgba(255,201,40,0.55)');
    if (r[2] > r[1]) rrect(662, y - 11, 118, 22, 5, 'rgba(255,201,40,0.55)');
    txt(`${r[1]}`, 396, y, 16, INK, 'left', FONTX);
    txt(r[0], 584, y, 11.5, 'rgba(74,54,22,0.75)', 'center', FONTX);
    txt(`${r[2]}`, 772, y, 16, INK, 'right', FONTX);
  });
  txt(badge && !badge.earned ? `BADGE IN REACH: ${badge.name} — ${badge.value}/${badge.goal}` : `${folds} MASTER FOLDS LANDED THIS MATCH`, 584, 550, 11.5, '#8a5a10');
  // head to head: session record between these two fighters
  const rec = (g.h2h || {})[`${g.p1.def.id}:${g.p2.def.id}`];
  const hA = rec ? rec.aWins : 0, hB = rec ? rec.bWins : 0;
  const streakDef = rec && rec.streakId ? (rec.streakId === g.p1.def.id ? g.p1.def : g.p2.def) : winner.def;
  rrect(812, 148, 436, 152, 12, 'rgba(13,17,30,0.94)', 'rgba(255,246,218,0.3)', 1.5);
  txt('HEAD TO HEAD', 836, 172, 15, GOLD, 'left', FONTX);
  txt('PLAYER 1', 918, 196, 11.5, '#ff8a7a', 'center', FONTX);
  txt('PLAYER 2', 1142, 196, 11.5, '#8fb6ff', 'center', FONTX);
  txt(`${hA}`, 918, 234, 42, '#ffffff', 'center', FONTX);
  txt(`${hB}`, 1142, 234, 42, '#ffffff', 'center', FONTX);
  txt(rec && rec.streak > 1 ? `${streakDef.name}, ${rec.streak} IN A ROW` : `${winner.def.name} TOOK THE LATEST`, 1030, 268, 12.5, GOLD, 'center', FONTX);
  const nextLine = g.ladder && g.ladder.active
    ? (g.ladder.beaten >= 9 ? 'NEXT: THE PAPER CROWN' : `NEXT: RUNG ${g.ladder.rung} — ${FIGHTERS.find((f) => f.id === LADDER[g.ladder.rung - 1].foe).name}`)
    : 'NEXT: REMATCH OR NEW FIGHTERS';
  txt(nextLine, 1030, 288, 11.5, 'rgba(255,255,255,0.75)', 'center', FONTX);
  if (g.ladder && g.ladder.active) {
    rrect(812, 312, 436, 254, 12, 'rgba(13,17,30,0.94)', 'rgba(255,246,218,0.3)', 1.5);
    txt('TITLE LADDER', 836, 336, 15, GOLD, 'left', FONTX);
    for (let i = 0; i < 9; i += 1) ladderRow(g, i, 836, 362 + i * 23, 388, true);
  } else {
    rrect(812, 312, 436, 254, 12, 'rgba(13,17,30,0.94)', 'rgba(255,246,218,0.3)', 1.5);
    txt(`${winner.def.name} — ${winner.def.title.toUpperCase()}`, 1030, 384, 20, '#ffffff', 'center', FONTX);
    wrap(winner.def.blurb, 1030, 424, 14.5, 'rgba(255,255,255,0.78)', 380, 20);
    txt(`RULE: ${winner.def.ruleName}`, 1030, 486, 15, GOLD, 'center', FONTX);
    wrap(winner.def.ruleText, 1030, 512, 13.5, 'rgba(255,255,255,0.7)', 380, 18);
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
    X.clearRect(0, 0, 1280, 720);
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

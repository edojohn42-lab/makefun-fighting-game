// render.js — everything the eye sees: two desk-diorama stages with a centimetre
// ruler for a floor, four origami fighters drawn as faceted paper polygons with
// visible crease lines, the paper fan that is a block, hit sparks, paper caption
// tags, the paper-and-desk HUD, and every menu screen. No game logic lives here;
// it only draws the state main.js hands it.

import { ARENA, FIGHTERS, LADDER, FIGHTER_BY_ID, MOVE_SLOTS, STAGES, contentLine } from './config.js';

// The stage the next frames are drawn on; main.js and shots.js set it.
let currentStage = 'night';
export function setStage(id) { currentStage = id; }
export function getStage() { return currentStage; }

// ---------- small drawing helpers ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 800, font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function outlineText(ctx, str, x, y, size, color, stroke = 'rgba(0,0,0,0.65)', weight = 900) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 8);
  ctx.strokeStyle = stroke;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// One paper facet: a filled polygon with a crease-dark edge. `flash` turns the
// whole sheet white — the hit-flash that sells a connection.
function facet(ctx, pts, fill, flash) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = flash ? '#ffffff' : fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 48, 24, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

// A crease line across a sheet: the fold marks every origami body carries.
function crease(ctx, x0, y0, x1, y1, flash) {
  if (flash) return;
  ctx.strokeStyle = 'rgba(74, 48, 24, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function star(ctx, cx, cy, r, fill, strokeOnly = false) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  if (strokeOnly) {
    ctx.strokeStyle = fill;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

// ---------- the ruler floor (shared by both stages) ----------
export function cmToPx(cm) {
  return ARENA.leftWall + (cm / ARENA.rulerCm) * (ARENA.rightWall - ARENA.leftWall);
}

function drawRuler(ctx) {
  const { groundY, leftWall, rightWall, rulerCm } = ARENA;
  const g = ctx.createLinearGradient(0, groundY, 0, groundY + 36);
  g.addColorStop(0, '#e8c88f');
  g.addColorStop(1, '#c49a5c');
  ctx.fillStyle = g;
  ctx.fillRect(leftWall - 14, groundY, rightWall - leftWall + 28, 36);
  ctx.strokeStyle = '#7a5a2e';
  ctx.lineWidth = 2;
  ctx.strokeRect(leftWall - 14, groundY, rightWall - leftWall + 28, 36);
  ctx.fillStyle = '#4a3418';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let cm = 0; cm <= rulerCm; cm += 1) {
    const x = cmToPx(cm);
    const tall = cm % 5 === 0;
    ctx.fillRect(x - 0.75, groundY, 1.5, tall ? 13 : 7);
    if (tall) ctx.fillText(String(cm), x, groundY + 25);
  }
}

// The fight view's ruler, drawn in screen space across the full frame width
// with its top edge on the fighters' ground line: every number from 0 to 75
// stays readable whatever the camera does, and the fold meters sit below it.
export function drawScreenRuler(ctx, topY) {
  const x0 = 16;
  const x1 = ARENA.width - 16;
  const h = 48;
  const g = ctx.createLinearGradient(0, topY, 0, topY + h);
  g.addColorStop(0, '#e8c88f');
  g.addColorStop(1, '#c49a5c');
  ctx.fillStyle = g;
  ctx.fillRect(x0, topY, x1 - x0, h);
  ctx.strokeStyle = '#7a5a2e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, topY, x1 - x0, h);
  ctx.fillStyle = '#4a3418';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let cm = 0; cm <= ARENA.rulerCm; cm += 1) {
    const x = x0 + (cm / ARENA.rulerCm) * (x1 - x0);
    const tall = cm % 5 === 0;
    ctx.fillRect(x - 0.75, topY, 1.5, tall ? 16 : 9);
    // The end labels are nudged onto the strip: centred on their ticks they
    // would hang halfway onto the dark desk and lose a digit to it.
    if (tall) ctx.fillText(String(cm), Math.max(x0 + 13, Math.min(x1 - 13, x)), topY + 35);
  }
}

// The lit reach bracket: drawn over the screen ruler while a strike is live —
// the bar and its end ticks only. The move's name and reach are captioned on
// the bottom strip (drawCaptions), never on a second tag down here.
export function drawReachBracketScreen(ctx, fx, mapX, topY) {
  const m = fx && fx.reachMark;
  if (!m) return;
  const a = Math.max(0, m.life / m.max);
  ctx.save();
  ctx.globalAlpha = Math.min(1, a * 1.8) * 0.92;
  ctx.fillStyle = m.color;
  const bx0 = mapX ? mapX(m.x0) : m.x0;
  const bx1 = mapX ? mapX(m.x1) : m.x1;
  ctx.fillRect(bx0, topY + 3, bx1 - bx0, 6);
  ctx.fillRect(bx0, topY - 1, 4, 13);
  ctx.fillRect(bx1 - 4, topY - 1, 4, 13);
  ctx.restore();
}

// ---------- the stages: two desk dioramas ----------
function drawNightDesk(ctx, t) {
  const { width, groundY } = ARENA;
  // Wall: deep night blue.
  const wall = ctx.createLinearGradient(0, 0, 0, groundY);
  wall.addColorStop(0, '#101c33');
  wall.addColorStop(1, '#1d2f52');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, groundY);
  // Picture frame with a tiny paper crane inside — hung low on the wall, right
  // of centre, so the screenshot close-up keeps it below the HUD band and clear
  // of both name panels.
  ctx.fillStyle = '#0a1220';
  ctx.fillRect(800, 330, 190, 135);
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 8;
  ctx.strokeRect(800, 330, 190, 135);
  ctx.fillStyle = '#274268';
  ctx.fillRect(812, 342, 166, 111);
  ctx.fillStyle = '#fdf6ec';
  ctx.beginPath();
  ctx.moveTo(850, 424);
  ctx.lineTo(905, 364);
  ctx.lineTo(930, 419);
  ctx.lineTo(892, 402);
  ctx.lineTo(878, 430);
  ctx.closePath();
  ctx.fill();
  // Stack of books on the right of the desk.
  const books = [
    [850, 584, 150, 28, '#7a2e35'], [862, 554, 132, 28, '#2e5a7a'], [874, 526, 112, 26, '#8a6d2e'],
  ];
  for (const [x, y, w, h, c] of books) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(253, 246, 236, 0.85)';
    ctx.fillRect(x + 8, y + 5, w - 16, 4);
    ctx.fillRect(x + 8, y + h - 9, w - 16, 3);
  }
  // Pencil cup on the desk, left of centre.
  ctx.fillStyle = '#31435f';
  ctx.fillRect(398, 556, 54, 56);
  ctx.strokeStyle = '#e8c88f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(410, 556); ctx.lineTo(402, 506);
  ctx.moveTo(426, 556); ctx.lineTo(428, 498);
  ctx.moveTo(442, 556); ctx.lineTo(454, 510);
  ctx.stroke();
  // The desk lamp: stand, shade, and its pool of light. The shade hangs at
  // mid-wall height so the close-up camera keeps it in frame, left of the
  // action and below the HUD.
  ctx.strokeStyle = '#0a0f1a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(185, 612);
  ctx.lineTo(222, 418);
  ctx.lineTo(282, 348);
  ctx.stroke();
  ctx.fillStyle = '#0a0f1a';
  ctx.beginPath();
  ctx.moveTo(252, 320);
  ctx.lineTo(356, 344);
  ctx.lineTo(330, 396);
  ctx.lineTo(238, 368);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(420, 390, 40, 420, 390, 540);
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.30)');
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, groundY);
  // Dust motes drifting in the lamplight.
  ctx.fillStyle = 'rgba(255, 230, 170, 0.7)';
  for (let i = 0; i < 16; i += 1) {
    const ex = 200 + ((i * 149 + t * 0.3) % 700);
    const ey = 250 + ((i * 83 + t * 0.18) % 310);
    ctx.globalAlpha = 0.15 + 0.3 * Math.abs(Math.sin(t * 0.02 + i));
    ctx.fillRect(ex, ey, 3, 3);
  }
  ctx.globalAlpha = 1;
  // Desk surface.
  const desk = ctx.createLinearGradient(0, groundY, 0, ARENA.height);
  desk.addColorStop(0, '#4a3421');
  desk.addColorStop(1, '#241708');
  ctx.fillStyle = desk;
  ctx.fillRect(0, groundY, width, ARENA.height - groundY);
}

function drawRainWindow(ctx, t) {
  const { width, groundY } = ARENA;
  // The world outside the glass: grey-green rain light.
  const out = ctx.createLinearGradient(0, 0, 0, groundY);
  out.addColorStop(0, '#8fa8a0');
  out.addColorStop(0.6, '#6d8a80');
  out.addColorStop(1, '#55705f');
  ctx.fillStyle = out;
  ctx.fillRect(0, 0, width, groundY);
  // Blurred garden shapes beyond the pane.
  ctx.fillStyle = 'rgba(46, 74, 54, 0.5)';
  for (const [x, y, r] of [[220, 420, 130], [520, 470, 170], [880, 430, 150], [1150, 480, 120]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rain streaks running down the glass.
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 173) % width;
    const y = ((i * 211 + t * (2.2 + (i % 4) * 0.5)) % (groundY + 80)) - 40;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 26 + (i % 3) * 8);
    ctx.stroke();
  }
  // Droplets clinging to the pane.
  ctx.fillStyle = 'rgba(240, 248, 255, 0.65)';
  for (let i = 0; i < 34; i += 1) {
    const x = (i * 97 + 40) % width;
    const y = (i * 61 + 30) % (groundY - 60);
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  // The window frame: four panes in painted wood.
  ctx.strokeStyle = '#e8e2d4';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, width - 16, groundY - 8);
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, groundY);
  ctx.moveTo(0, groundY * 0.52);
  ctx.lineTo(width, groundY * 0.52);
  ctx.stroke();
  // A potted plant on the left of the sill, a mug on the right.
  ctx.fillStyle = '#a34d2e';
  ctx.beginPath();
  ctx.moveTo(250, 612);
  ctx.lineTo(262, 548);
  ctx.lineTo(322, 548);
  ctx.lineTo(334, 612);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2e6b3e';
  ctx.lineWidth = 6;
  for (let i = 0; i < 5; i += 1) {
    const a = -0.5 + i * 0.28;
    ctx.beginPath();
    ctx.moveTo(292, 548);
    ctx.quadraticCurveTo(292 + Math.sin(a) * 40, 548 - 44 - Math.cos(a) * 10, 292 + Math.sin(a) * 62, 548 - 62 - Math.cos(a) * 22);
    ctx.stroke();
  }
  ctx.fillStyle = '#31556e';
  ctx.fillRect(936, 560, 58, 52);
  ctx.strokeStyle = '#31556e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(1002, 586, 13, -1.1, 1.1);
  ctx.stroke();
  // The sill itself: pale painted wood the ruler is screwed onto.
  const sill = ctx.createLinearGradient(0, groundY, 0, ARENA.height);
  sill.addColorStop(0, '#ddd5c2');
  sill.addColorStop(1, '#a89a7c');
  ctx.fillStyle = sill;
  ctx.fillRect(0, groundY, width, ARENA.height - groundY);
}

// In the fight view the ruler is drawn in screen space instead (drawScreenRuler
// in the HUD pass), so the close-up camera can never crop its numbers; menu
// views keep the world-space ruler drawn here.
export function drawStage(ctx, t, withRuler = true) {
  if (currentStage === 'window') drawRainWindow(ctx, t);
  else drawNightDesk(ctx, t);
  if (withRuler) drawRuler(ctx);
  // Centre emblem on the desk, under the fighters' feet.
  ctx.fillStyle = currentStage === 'window' ? 'rgba(38, 30, 16, 0.35)' : 'rgba(255, 200, 120, 0.20)';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAPER CLASH', ARENA.width / 2, ARENA.groundY + 56);
}

// ---------- poses ----------
// A pose for the paper bodies: lean, squash, how far the strike has unfolded
// (extend: -0.3 wound back, 1 fully out), whether the fan is up, whether the
// sheet has crumpled. Computed from state so one drawing code poses every fold.
function poseFor(f) {
  const t = f.stateT;
  const p = {
    lean: 0.04, squash: 0, extend: 0, guard: false, crumple: 0, spin: 0,
    lying: false, wingUp: 0, hop: 0, kind: null, slot: null,
  };
  switch (f.state) {
    case 'walk':
      p.lean = 0.1;
      break;
    case 'crouch':
      p.squash = 0.3;
      p.lean = 0.18;
      break;
    case 'block':
      p.guard = true;
      p.squash = 0.16;
      p.lean = -0.08;
      break;
    case 'blockstun':
      p.guard = true;
      p.squash = 0.2;
      p.lean = -0.16;
      break;
    case 'jump':
      p.lean = 0.08;
      p.wingUp = 1;
      break;
    case 'attack': {
      const m = f.move;
      if (!m) break;
      p.slot = m.kind;
      p.kind = m.def.kind || m.kind;
      if (t < m.def.startup) p.extend = -0.3 * (1 - t / Math.max(1, m.def.startup));
      else if (t < m.def.startup + m.def.active) p.extend = 1;
      else p.extend = 0.35;
      if (p.kind === 'slam') { p.squash = 0.22; p.lean = 0.3; }
      if (p.kind === 'multi') p.spin = Math.min(1, t / Math.max(1, m.def.startup + m.def.active)) * Math.PI * 2;
      if (m.kind === 'low') p.squash = 0.34;
      if (m.kind === 'throw') p.lean = 0.24;
      break;
    }
    case 'hit':
      p.lean = -0.3;
      p.wingUp = 0.4;
      break;
    case 'crumpled':
      p.crumple = 1;
      break;
    case 'ko':
      p.ball = true; // a beaten fighter is a crumpled paper ball
      break;
    case 'win':
      p.hop = Math.abs(Math.sin(t * 0.18)) * 10;
      p.wingUp = 1;
      break;
    case 'dash':
      p.lean = 0.38;
      break;
    default:
      break;
  }
  return p;
}

// The block, drawn as it is played: a paper FAN opened in front of the fighter.
// Fresh fans (inside the parry window) edge gold; a worn fan sags with its crease.
function drawFan(ctx, f, H, flash) {
  const def = f.def;
  const fresh = f.parryT <= 8;
  const worn = 1 - f.crease / 100; // 0 crisp .. 1 about to crumple
  const px = H * 0.30;
  const py = -H * 0.58;
  const len = H * (0.52 - worn * 0.08);
  const blades = 7;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.12 + worn * 0.15);
  for (let i = 0; i < blades; i += 1) {
    const a0 = -1.25 + (i / blades) * 1.85;
    const a1 = -1.25 + ((i + 1) / blades) * 1.85;
    const mid = (a0 + a1) / 2;
    const tip = [Math.cos(mid) * len, Math.sin(mid) * len];
    const fill = flash ? '#ffffff' : i % 2 === 0 ? def.paper : def.color;
    facet(ctx, [[0, 0], [Math.cos(a0) * len * 0.94, Math.sin(a0) * len * 0.94], tip, [Math.cos(a1) * len * 0.94, Math.sin(a1) * len * 0.94]], fill, flash);
  }
  // Fan ribs and the gold parry edge.
  ctx.strokeStyle = fresh && !flash ? '#ffd94a' : def.dark;
  ctx.lineWidth = fresh ? 3.4 : 2;
  ctx.beginPath();
  ctx.arc(0, 0, len, -1.25, 0.6);
  ctx.stroke();
  ctx.fillStyle = def.dark;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Blue block sparks live in combat.js; a fresh fan also throws two of its own.
  if (fresh && !flash) {
    ctx.strokeStyle = 'rgba(255, 217, 74, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, len + 8 + Math.sin(f.stateT * 0.6) * 2, -1.1, 0.45);
    ctx.stroke();
  }
}

// ---------- the four folded fighters ----------
// All bodies are drawn in local space: origin at the feet, +x toward the foe,
// units scaled by s = height/160. Facets + crease lines, never outlines of people.

function drawCrane(ctx, f, p, flash) {
  const def = f.def;
  const H = def.height;
  const s = H / 160;
  const C = def.color; const D = def.dark; const A = def.accent; const P = def.paper;
  const wp = f.walkPhase || 0;
  const legSwing = f.state === 'walk' ? Math.sin(wp) * 10 * s : 0;
  // Back leg + front leg: two thin folded struts.
  facet(ctx, [[-3 * s, -62 * s], [4 * s, -62 * s], [8 * s - legSwing, 0], [-2 * s - legSwing, 0]], D, flash);
  facet(ctx, [[0, -62 * s], [7 * s, -62 * s], [14 * s + legSwing, 0], [4 * s + legSwing, 0]], C, flash);
  // Tail fan: three triangles sweeping back.
  for (let i = 0; i < 3; i += 1) {
    const a = -0.5 - i * 0.28;
    facet(ctx, [[-14 * s, -104 * s], [-14 * s - Math.cos(a) * 52 * s, -104 * s + Math.sin(a) * 52 * s - 14 * s], [-6 * s, -88 * s]], i % 2 ? P : A, flash);
  }
  // Body: a diamond split along its crease.
  facet(ctx, [[-26 * s, -102 * s], [6 * s, -128 * s], [34 * s, -100 * s], [4 * s, -88 * s]], P, flash);
  facet(ctx, [[-26 * s, -102 * s], [4 * s, -88 * s], [34 * s, -100 * s], [2 * s, -62 * s]], C, flash);
  crease(ctx, -26 * s, -102 * s, 34 * s, -100 * s, flash);
  // The great wing: folded down at rest, swept up in the air, slashing on attacks.
  const wingA = p.wingUp ? -2.2 : p.extend > 0.5 && (p.slot === 'light' || p.slot === 'special' || p.slot === 'super') ? -0.4 : -0.9 + Math.sin(f.stateT * 0.05) * 0.05;
  ctx.save();
  ctx.translate(0, -108 * s);
  ctx.rotate(wingA + (p.spin ? Math.sin(p.spin) * 0.6 : 0));
  facet(ctx, [[0, 0], [-58 * s, 12 * s], [-16 * s, 30 * s]], C, flash);
  facet(ctx, [[0, 0], [-16 * s, 30 * s], [8 * s, 12 * s]], P, flash);
  crease(ctx, 0, 0, -40 * s, 18 * s, flash);
  ctx.restore();
  // Neck + head + the famous beak. Pecks unfold the beak to full reach.
  const peck = Math.max(0, p.extend) * (p.slot === 'light' || p.slot === 'heavy' || p.slot === 'airHeavy' || p.slot === 'throw' ? 1 : 0.25);
  const neckTop = [30 * s + peck * 16 * s, -136 * s];
  facet(ctx, [[16 * s, -112 * s], neckTop, [38 * s, -104 * s], [26 * s, -96 * s]], P, flash);
  facet(ctx, [neckTop, [neckTop[0] + 16 * s, neckTop[1] + 4 * s], [neckTop[0] + 8 * s, neckTop[1] + 14 * s]], C, flash);
  // Beak: a long paper lance.
  const beakLen = (34 + peck * 30) * s;
  facet(ctx, [[neckTop[0] + 12 * s, neckTop[1] + 3 * s], [neckTop[0] + 12 * s + beakLen, neckTop[1] + 8 * s], [neckTop[0] + 10 * s, neckTop[1] + 11 * s]], A, flash);
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(neckTop[0] + 8 * s, neckTop[1] + 6 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  // Crest fold.
  facet(ctx, [[neckTop[0] - 2 * s, neckTop[1] - 2 * s], [neckTop[0] - 14 * s, neckTop[1] - 12 * s], [neckTop[0] + 6 * s, neckTop[1] - 4 * s]], A, flash);
}

function drawBull(ctx, f, p, flash) {
  const def = f.def;
  const H = def.height;
  const s = H / 172;
  const C = def.color; const D = def.dark; const A = def.accent; const P = def.paper;
  const wp = f.walkPhase || 0;
  const legSwing = f.state === 'walk' ? Math.sin(wp) * 7 * s : 0;
  const charge = Math.max(0, p.extend) * (p.slot === 'heavy' || p.slot === 'dash' || p.slot === 'super' ? 1 : 0.2);
  const headDrop = charge * 14 * s + (p.kind === 'slam' ? 10 * s : 0);
  // Legs: four stubby folds, two visible each side.
  facet(ctx, [[-38 * s, -58 * s], [-18 * s, -58 * s], [-16 * s - legSwing, 0], [-36 * s - legSwing, 0]], D, flash);
  facet(ctx, [[26 * s, -58 * s], [46 * s, -58 * s], [48 * s + legSwing, 0], [28 * s + legSwing, 0]], D, flash);
  // Tail: a thin triangle with a tuft.
  facet(ctx, [[-50 * s, -108 * s], [-72 * s, -70 * s], [-56 * s, -66 * s]], D, flash);
  facet(ctx, [[-72 * s, -70 * s], [-78 * s, -52 * s], [-64 * s, -54 * s]], A, flash);
  // Body: a broad trapezoid of card, split by the spine crease.
  facet(ctx, [[-52 * s, -58 * s], [52 * s, -58 * s], [42 * s, -122 * s], [-44 * s, -122 * s]], C, flash);
  facet(ctx, [[-44 * s, -122 * s], [42 * s, -122 * s], [30 * s, -140 * s], [-30 * s, -140 * s]], P, flash);
  facet(ctx, [[-20 * s, -58 * s], [16 * s, -58 * s], [10 * s, -104 * s], [-14 * s, -104 * s]], P, flash);
  crease(ctx, -44 * s, -122 * s, 42 * s, -60 * s, flash);
  crease(ctx, -50 * s, -80 * s, 50 * s, -96 * s, flash);
  // Shoulder hump.
  facet(ctx, [[8 * s, -140 * s], [40 * s, -140 * s], [26 * s, -156 * s]], D, flash);
  // Head: low and forward, dropping further as the charge unfolds.
  const hx = 40 * s + charge * 16 * s;
  const hy = -128 * s + headDrop;
  facet(ctx, [[hx - 26 * s, hy - 20 * s], [hx + 24 * s, hy - 14 * s], [hx + 20 * s, hy + 22 * s], [hx - 20 * s, hy + 24 * s]], C, flash);
  facet(ctx, [[hx + 2 * s, hy + 8 * s], [hx + 22 * s, hy + 12 * s], [hx + 18 * s, hy + 24 * s], [hx, hy + 24 * s]], P, flash); // muzzle
  // Horns: two great paper triangles.
  facet(ctx, [[hx - 22 * s, hy - 16 * s], [hx - 34 * s, hy - 48 * s], [hx - 6 * s, hy - 26 * s]], P, flash);
  facet(ctx, [[hx + 16 * s, hy - 18 * s], [hx + 30 * s, hy - 50 * s], [hx + 26 * s, hy - 14 * s]], P, flash);
  // Nose ring.
  ctx.strokeStyle = flash ? '#ffffff' : A;
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.arc(hx + 12 * s, hy + 26 * s, 6 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#14100c';
  ctx.beginPath();
  ctx.arc(hx + 10 * s, hy - 2 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawFox(ctx, f, p, flash) {
  const def = f.def;
  const H = def.height;
  const s = H / 150;
  const C = def.color; const D = def.dark; const A = def.accent; const P = def.paper;
  const wp = f.walkPhase || 0;
  const legSwing = f.state === 'walk' ? Math.sin(wp) * 9 * s : 0;
  const sway = Math.sin(f.stateT * 0.09) * 4 * s;
  // Legs: quick thin folds.
  facet(ctx, [[-24 * s, -52 * s], [-14 * s, -52 * s], [-12 * s - legSwing, 0], [-22 * s - legSwing, 0]], D, flash);
  facet(ctx, [[18 * s, -52 * s], [28 * s, -52 * s], [32 * s + legSwing, 0], [22 * s + legSwing, 0]], C, flash);
  // The nine tails, drawn as five great fan triangles (the rest are folded inside).
  const tailSweep = Math.max(0, p.extend) * (p.slot === 'heavy' || p.slot === 'low' ? 1 : 0);
  for (let i = 0; i < 5; i += 1) {
    const a = -0.4 - i * 0.24 + sway * 0.004 - tailSweep * 0.9;
    const len = (58 - Math.abs(i - 2) * 6) * s;
    facet(ctx, [[-26 * s, -88 * s], [-26 * s - Math.cos(a) * len, -88 * s + Math.sin(a) * len - 10 * s], [-16 * s, -70 * s]], i % 2 ? P : C, flash);
  }
  // Body: a sleek folded diamond.
  facet(ctx, [[-30 * s, -84 * s], [8 * s, -106 * s], [36 * s, -82 * s], [2 * s, -66 * s]], C, flash);
  facet(ctx, [[-30 * s, -84 * s], [2 * s, -66 * s], [36 * s, -82 * s], [4 * s, -50 * s]], P, flash);
  crease(ctx, -30 * s, -84 * s, 36 * s, -82 * s, flash);
  // Head: pointed snout, tall ears with paper inners.
  const hx = 34 * s + Math.max(0, p.extend) * (p.slot === 'dash' ? 12 * s : 3 * s);
  const hy = -102 * s;
  facet(ctx, [[hx - 14 * s, hy - 12 * s], [hx + 10 * s, hy - 14 * s], [hx + 30 * s, hy + 2 * s], [hx + 6 * s, hy + 12 * s], [hx - 12 * s, hy + 8 * s]], C, flash);
  facet(ctx, [[hx + 12 * s, hy - 2 * s], [hx + 30 * s, hy + 2 * s], [hx + 8 * s, hy + 10 * s]], P, flash); // snout tip
  facet(ctx, [[hx - 12 * s, hy - 10 * s], [hx - 16 * s, hy - 40 * s], [hx + 0 * s, hy - 16 * s]], C, flash);
  facet(ctx, [[hx + 2 * s, hy - 13 * s], [hx + 8 * s, hy - 42 * s], [hx + 14 * s, hy - 12 * s]], C, flash);
  facet(ctx, [[hx - 11 * s, hy - 14 * s], [hx - 13 * s, hy - 32 * s], [hx - 4 * s, hy - 16 * s]], P, flash);
  facet(ctx, [[hx + 5 * s, hy - 15 * s], [hx + 8 * s, hy - 34 * s], [hx + 12 * s, hy - 14 * s]], P, flash);
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(hx + 6 * s, hy, 2.8 * s, 0, Math.PI * 2);
  ctx.fill();
  // A paper shuriken in the front paw while a projectile move unfolds.
  if (p.kind === 'projectile' && p.extend > 0) {
    const sx = hx + 26 * s;
    const sy = hy + 26 * s;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(f.stateT * 0.5);
    ctx.fillStyle = flash ? '#ffffff' : P;
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(13 * s, -4 * s);
      ctx.lineTo(4 * s, 6 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = A;
    ctx.beginPath();
    ctx.arc(0, 0, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFrog(ctx, f, p, flash) {
  const def = f.def;
  const H = def.height;
  const s = H / 138;
  const C = def.color; const D = def.dark; const A = def.accent; const P = def.paper;
  const air = !f.grounded;
  const kick = Math.max(0, p.extend) * (p.slot === 'heavy' || p.kind === 'dive' ? 1 : 0.2);
  // Hind legs: the signature zigzag folds, tucked at rest, straight when leaping.
  const hindTop = air || kick > 0.4 ? -34 * s : -58 * s;
  facet(ctx, [[-34 * s, -52 * s], [-58 * s, hindTop + 16 * s], [-30 * s, hindTop + 30 * s]], D, flash);
  facet(ctx, [[-30 * s, hindTop + 30 * s], [-52 * s, hindTop + 14 * s], [-14 * s + kick * 30 * s, -2]], D, flash);
  facet(ctx, [[30 * s, -52 * s], [54 * s, hindTop + 16 * s], [28 * s, hindTop + 30 * s]], C, flash);
  facet(ctx, [[28 * s, hindTop + 30 * s], [50 * s, hindTop + 14 * s], [20 * s + kick * 44 * s, -4 - kick * 18 * s]], C, flash);
  // Body: a wide round sheet, belly facet in paper white.
  facet(ctx, [[-44 * s, -30 * s], [-40 * s, -84 * s], [0, -100 * s], [40 * s, -84 * s], [44 * s, -30 * s], [20 * s, -16 * s], [-20 * s, -16 * s]], C, flash);
  facet(ctx, [[-24 * s, -24 * s], [-18 * s, -66 * s], [0, -74 * s], [18 * s, -66 * s], [24 * s, -24 * s], [0, -14 * s]], P, flash);
  crease(ctx, -40 * s, -84 * s, 40 * s, -84 * s, flash);
  crease(ctx, 0, -100 * s, 0, -16 * s, flash);
  // Front arms: small folded triangles.
  facet(ctx, [[-30 * s, -56 * s], [-40 * s, -12 * s], [-24 * s, -16 * s]], D, flash);
  facet(ctx, [[30 * s, -56 * s], [42 * s + kick * 20 * s, -14 * s], [26 * s, -16 * s]], C, flash);
  // Head band with the two great eye cones.
  facet(ctx, [[-38 * s, -84 * s], [38 * s, -84 * s], [30 * s, -100 * s], [-30 * s, -100 * s]], D, flash);
  for (const ex of [-20 * s, 20 * s]) {
    facet(ctx, [[ex - 10 * s, -98 * s], [ex, -122 * s], [ex + 10 * s, -98 * s]], C, flash);
    ctx.fillStyle = flash ? '#ffffff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, -118 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14100c';
    ctx.beginPath();
    ctx.arc(ex + 2.5 * s, -118 * s, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Smile crease.
  ctx.strokeStyle = 'rgba(20, 60, 40, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(6 * s, -86 * s, 16 * s, 0.25, 1.15);
  ctx.stroke();
  // Throat pouch in accent when a move unfolds.
  if (p.extend > 0.3) {
    facet(ctx, [[-8 * s, -78 * s], [16 * s, -78 * s], [4 * s, -62 * s]], A, flash);
  }
}

function drawFighter(ctx, f, t) {
  const def = f.def;
  const p = poseFor(f);
  const flash = f.flashT > 0 && (t >> 1) % 2 === 0;
  ctx.save();
  // Shadow on the desk.
  const airH = Math.max(0, ARENA.groundY - f.y);
  const shScale = Math.max(0.4, 1 - airH / 500);
  ctx.fillStyle = `rgba(0,0,0,${0.32 * shScale})`;
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.groundY + 6, (def.width * 0.9 + 14) * shScale, 8 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(f.x, f.y - p.hop);
  ctx.scale(f.facing, 1);
  if (p.ball) {
    // The crumpled paper ball: a faceted wad of the fighter's own sheet, creases
    // zigzagging across it, resting on the ruler where the fighter fell.
    const R = def.height * 0.30;
    ctx.translate(0, -R * 0.92);
    const flashB = flash;
    const facetsN = 9;
    for (let i = 0; i < facetsN; i += 1) {
      const a0 = (i / facetsN) * Math.PI * 2 + 0.35;
      const a1 = ((i + 1) / facetsN) * Math.PI * 2 + 0.35;
      const r0 = R * (0.82 + ((i * 37) % 10) / 38);
      const r1 = R * (0.82 + (((i + 1) * 37) % 10) / 38);
      facet(ctx, [[0, 0], [Math.cos(a0) * r0, Math.sin(a0) * r0], [Math.cos(a1) * r1, Math.sin(a1) * r1]], i % 3 === 0 ? def.paper : i % 3 === 1 ? def.color : def.dark, flashB);
    }
    if (!flashB) {
      ctx.strokeStyle = 'rgba(40, 26, 12, 0.6)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-R * 0.7, -R * (0.3 - i * 0.3));
        ctx.lineTo(-R * 0.15, -R * (0.05 - i * 0.3));
        ctx.lineTo(R * 0.3, -R * (0.38 - i * 0.3));
        ctx.lineTo(R * 0.68, -R * (0.12 - i * 0.3));
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }
  if (p.crumple) {
    // The crumple: the whole sheet folds flat and wide, creases everywhere.
    ctx.translate(0, -def.height * 0.06);
    ctx.rotate(0.1);
    ctx.scale(1.22, 0.5);
  } else {
    ctx.rotate(p.lean * 0.35);
    if (p.squash) ctx.scale(1 + p.squash * 0.22, 1 - p.squash * 0.3);
  }
  if (def.id === 'hane') drawCrane(ctx, f, p, flash);
  else if (def.id === 'tsuno') drawBull(ctx, f, p, flash);
  else if (def.id === 'inari') drawFox(ctx, f, p, flash);
  else drawFrog(ctx, f, p, flash);
  // Extra crease chaos on a crumpled sheet.
  if (p.crumple && !flash) {
    ctx.strokeStyle = 'rgba(40, 26, 12, 0.65)';
    ctx.lineWidth = 2;
    const H = def.height;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-H * 0.3, -H * (0.2 + i * 0.14));
      ctx.lineTo(-H * 0.05, -H * (0.3 + i * 0.14));
      ctx.lineTo(H * 0.12, -H * (0.18 + i * 0.14));
      ctx.lineTo(H * 0.3, -H * (0.28 + i * 0.14));
      ctx.stroke();
    }
  }
  ctx.restore();
  // The fan is drawn un-squashed, in front of the body, in world space.
  if (p.guard) {
    ctx.save();
    ctx.translate(f.x, f.y - p.hop);
    ctx.scale(f.facing, 1);
    drawFan(ctx, f, def.height, flash);
    ctx.restore();
  }
}

// ---------- projectiles, particles, floaters, captions ----------
export function drawProjectiles(ctx, fx, t) {
  for (const pr of fx.projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    if (pr.kind === 'tornado') {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, -40, 34, t * 0.2, t * 0.2 + 4.4);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    if (pr.shot) {
      // A paper dart: a long folded plane, nose toward the foe, wings swept back.
      const dir = pr.vx >= 0 ? 1 : -1;
      const L = pr.radius * (pr.radius > 20 ? 3.4 : 2.6);
      ctx.scale(dir, 1);
      facet(ctx, [[L, 0], [-L * 0.7, -L * 0.16], [-L * 0.45, 0]], '#fdf6ec', false);
      facet(ctx, [[L, 0], [-L * 0.45, 0], [-L * 0.7, L * 0.16]], '#e8dcc4', false);
      facet(ctx, [[-L * 0.45, 0], [-L * 0.95, -L * 0.34], [-L * 0.8, 0]], pr.color, false);
      facet(ctx, [[-L * 0.45, 0], [-L * 0.8, 0], [-L * 0.95, L * 0.34]], pr.color, false);
      ctx.restore();
      continue;
    }
    // A spinning paper star: four folded points around a bright core.
    ctx.rotate(t * 0.45 + pr.x * 0.02);
    const r = pr.radius * 1.5;
    ctx.fillStyle = '#fdf6ec';
    for (let i = 0; i < 4; i += 1) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r, -r * 0.28);
      ctx.lineTo(r * 0.3, r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(74, 48, 24, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.8);
    g.addColorStop(0, pr.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawParticles(ctx, fx) {
  for (const p of fx.particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.globalAlpha = a;
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillRect(-p.size, -1.5, p.size * 2, 3);
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'paper') {
      ctx.fillStyle = p.color;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.strokeStyle = 'rgba(74, 48, 24, 0.4)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
    }
    ctx.restore();
  }
  for (const f of fx.floaters) {
    const a = Math.max(0, f.life / f.max);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.6);
    outlineText(ctx, f.text, f.x, f.y, f.big ? 34 : 24, f.color);
    ctx.restore();
  }
}

// Move captions: the move that landed, its reach and its damage, set on one
// dark strip along the bottom of the frame, just above the ruler — the desk-
// fight scoreboard. Drawn in screen space (the HUD pass hands in the ground
// line), so the strip never lands on a fighter or a HUD element.
export function drawCaptions(ctx, fx, groundScreenY) {
  for (const c of fx.captions) {
    const a = Math.max(0, c.life / c.max);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 2);
    const label = `${c.line1} — ${c.line2}`;
    ctx.font = '900 20px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 46;
    const h = 40;
    const x = ARENA.width / 2 - w / 2;
    const y = groundScreenY - h - 8;
    ctx.fillStyle = 'rgba(20, 14, 8, 0.35)';
    rr(ctx, x + 3, y + 4, w, h, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(14, 10, 6, 0.92)';
    rr(ctx, x, y, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 246, 236, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.fillRect(x, y, 9, h);
    text(ctx, label, ARENA.width / 2 + 5, y + h / 2 + 1, 20, '#fdf6ec');
    ctx.restore();
  }
}

// ---------- HUD ----------
function miniGlyph(ctx, def, cx, cy, s) {
  // A pocket origami: a split diamond in the fighter's colours + its signature mark.
  facet(ctx, [[cx - s, cy], [cx, cy - s * 0.8], [cx, cy + s * 0.8]], def.color, false);
  facet(ctx, [[cx + s, cy], [cx, cy - s * 0.8], [cx, cy + s * 0.8]], def.dark, false);
  ctx.fillStyle = def.accent;
  if (def.id === 'hane') {
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.4, cy - s * 0.15);
    ctx.lineTo(cx + s * 1.5, cy);
    ctx.lineTo(cx + s * 0.4, cy + s * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'tsuno') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.7, cy - s * 0.6);
    ctx.lineTo(cx - s * 0.9, cy - s * 1.3);
    ctx.lineTo(cx - s * 0.3, cy - s * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.7, cy - s * 0.6);
    ctx.lineTo(cx + s * 0.9, cy - s * 1.3);
    ctx.lineTo(cx + s * 0.3, cy - s * 0.75);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'inari') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.6, cy - s * 0.55);
    ctx.lineTo(cx - s * 0.5, cy - s * 1.35);
    ctx.lineTo(cx - s * 0.05, cy - s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + s * 0.6, cy - s * 0.55);
    ctx.lineTo(cx + s * 0.5, cy - s * 1.35);
    ctx.lineTo(cx + s * 0.05, cy - s * 0.7);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx - s * 0.4, cy - s * 0.85, s * 0.2, 0, Math.PI * 2);
    ctx.arc(cx + s * 0.4, cy - s * 0.85, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function portraitChip(ctx, x, y, f) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 9, 6, 0.72)';
  rr(ctx, x, y, 58, 58, 9);
  ctx.fill();
  ctx.strokeStyle = f.def.color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  miniGlyph(ctx, f.def, x + 29, y + 32, 15);
  ctx.restore();
}

function healthBar(ctx, x, y, w, f, alignRight) {
  const ratio = Math.max(0, f.hp / f.maxHp);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#5a1010';
  ctx.fillRect(x, y, w, 20);
  const gw = w * Math.max(0, (f._ghost ?? f.hp) / f.maxHp);
  ctx.fillStyle = '#ffd94a';
  if (alignRight) ctx.fillRect(x + w - gw, y, gw, 20);
  else ctx.fillRect(x, y, gw, 20);
  const hw = w * ratio;
  const grad = ctx.createLinearGradient(x, y, x, y + 20);
  grad.addColorStop(0, '#7dff6a');
  grad.addColorStop(0.55, '#2ecc40');
  grad.addColorStop(1, '#1a7a2a');
  ctx.fillStyle = grad;
  if (alignRight) ctx.fillRect(x + w - hw, y, hw, 20);
  else ctx.fillRect(x, y, hw, 20);
  // Segment dividers + the jagged break where the bar tore.
  ctx.strokeStyle = 'rgba(20, 14, 8, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 10; i += 1) {
    const sx = x + (w / 10) * i;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx, y + 20);
    ctx.stroke();
  }
  if (ratio > 0 && ratio < 1) {
    const bx = alignRight ? x + w - hw : x + hw;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx, y - 2);
    ctx.lineTo(bx + (alignRight ? 4 : -4), y + 5);
    ctx.lineTo(bx, y + 10);
    ctx.lineTo(bx + (alignRight ? 4 : -4), y + 15);
    ctx.lineTo(bx, y + 22);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(253, 246, 236, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 20);
  ctx.restore();
}

// The guard meter as five paper pips: CREASE n OF 5. A fan at one pip is a
// breath away from crumpling, and the pips flash the warning.
function creasePips(ctx, x, y, f, alignRight, t) {
  const filled = Math.max(0, Math.min(5, Math.ceil(f.crease / 20)));
  ctx.save();
  const label = 'CREASE';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  const labelW = ctx.measureText(label).width;
  let px = alignRight ? x - labelW - 8 - 5 * 28 : x + labelW + 8;
  ctx.fillText(label, alignRight ? x : x, y + 6);
  if (alignRight) px = x - labelW - 8 - 5 * 28 + 4;
  const danger = filled <= 1 && f.state !== 'crumpled';
  const flashOn = danger && (t >> 3) % 2 === 0;
  for (let i = 0; i < 5; i += 1) {
    const pipX = alignRight ? px + (4 - i) * 28 : px + i * 28;
    const on = i < filled;
    ctx.fillStyle = on ? (flashOn ? '#ff5a3c' : '#bfe3ff') : 'rgba(255,255,255,0.18)';
    rr(ctx, pipX, y, 24, 12, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 30, 50, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (on) {
      ctx.strokeStyle = 'rgba(40, 70, 110, 0.5)';
      ctx.beginPath();
      ctx.moveTo(pipX + 4, y + 9);
      ctx.lineTo(pipX + 12, y + 3);
      ctx.lineTo(pipX + 20, y + 8);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 11px system-ui, sans-serif';
  const ofText = `${filled} OF 5`;
  if (alignRight) {
    ctx.textAlign = 'right';
    ctx.fillText(ofText, px - 8, y + 6);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(ofText, px + 5 * 28 + 4, y + 6);
  }
  ctx.restore();
}

function foldMeter(ctx, x, y, w, f, alignRight, keyHint) {
  const ratio = f.meter / 100;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 2, y - 2, w + 4, 17, 5);
  ctx.fill();
  ctx.fillStyle = '#16233d';
  ctx.fillRect(x, y, w, 13);
  const mw = w * ratio;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#37b6ff');
  grad.addColorStop(1, '#ffe14a');
  ctx.fillStyle = ratio >= 1 ? '#ffe14a' : grad;
  if (alignRight) ctx.fillRect(x + w - mw, y, mw, 13);
  else ctx.fillRect(x, y, mw, 13);
  ctx.strokeStyle = 'rgba(253, 246, 236, 0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 4; i += 1) {
    const sx = x + (w / 4) * i;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx, y + 13);
    ctx.stroke();
  }
  if (ratio >= 1) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x, y, w, 13);
  }
  ctx.restore();
  text(ctx, 'FOLD', alignRight ? x + w : x, y + 26, 11, 'rgba(255,255,255,0.8)', alignRight ? 'right' : 'left', 800);
  if (ratio >= 1) {
    text(ctx, `MASTER FOLD READY — ${keyHint}`, alignRight ? x + w : x, y - 14, 15, '#ffe14a', alignRight ? 'right' : 'left', 900);
  }
}

export function drawHUD(ctx, game, t) {
  const { p1, p2, round, timer } = game;
  const W = ARENA.width;
  // Desk-label plates behind each name block: whatever the stage dressing
  // does, both fighters' names, classes and crease rows stay fully readable.
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 6, 0.45)';
  rr(ctx, 20, 6, 560, 56, 10);
  ctx.fill();
  rr(ctx, W - 580, 6, 560, 56, 10);
  ctx.fill();
  ctx.restore();
  portraitChip(ctx, 30, 12, p1);
  portraitChip(ctx, W - 88, 12, p2);
  text(ctx, p1.def.name, 98, 28, 23, p1.def.color, 'left');
  text(ctx, `${p1.def.arch} · ${p1.def.gsm} GSM`, 98, 52, 12, 'rgba(255,255,255,0.85)', 'left', 700);
  text(ctx, p2.def.name, W - 98, 28, 23, p2.def.color, 'right');
  text(ctx, `${p2.def.arch} · ${p2.def.gsm} GSM`, W - 98, 52, 12, 'rgba(255,255,255,0.85)', 'right', 700);
  for (let i = 0; i < 2; i += 1) {
    if (i < p1.roundsWon) star(ctx, 560 + i * 24, 24, 9, '#ffd94a');
    else star(ctx, 560 + i * 24, 24, 9, 'rgba(255,255,255,0.4)', true);
    if (i < p2.roundsWon) star(ctx, W - 560 - i * 24, 24, 9, '#ffd94a');
    else star(ctx, W - 560 - i * 24, 24, 9, 'rgba(255,255,255,0.4)', true);
  }
  healthBar(ctx, 98, 64, 470, p1, false);
  healthBar(ctx, W - 568, 64, 470, p2, true);
  creasePips(ctx, 98, 92, p1, false, t);
  creasePips(ctx, W - 98, 92, p2, true, t);
  // The timer: a big paper tag pinned to the top centre of the desk.
  ctx.save();
  ctx.translate(W / 2, 62);
  ctx.rotate(-0.03);
  ctx.fillStyle = 'rgba(20, 14, 8, 0.35)';
  rr(ctx, -50, -28, 104, 58, 7);
  ctx.fill();
  ctx.fillStyle = '#fdf6ec';
  rr(ctx, -54, -32, 104, 58, 7);
  ctx.fill();
  ctx.strokeStyle = timer <= 10 ? '#e84a5f' : '#7a5a2e';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#b03a2e';
  ctx.beginPath();
  ctx.arc(0, -24, 4.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, String(Math.max(0, Math.ceil(timer))), 0, 0, 36, timer <= 10 ? '#e84a5f' : '#26221c');
  ctx.restore();
  star(ctx, W / 2 - 62, 112, 8, '#ffd94a');
  text(ctx, `ROUND ${round} OF 3`, W / 2 + 6, 112, 14, 'rgba(255,255,255,0.92)', 'center', 800);
  if (game.ladder && game.ladder.active) {
    ctx.fillStyle = 'rgba(12, 9, 6, 0.72)';
    const label = `TITLE LADDER — RUNG ${game.ladder.rung} OF 7`;
    ctx.font = '900 15px system-ui, sans-serif';
    const lw = ctx.measureText(label).width + 44;
    rr(ctx, W / 2 - lw / 2, 126, lw, 28, 6);
    ctx.fill();
    star(ctx, W / 2 - lw / 2 + 16, 140, 8, '#ffd94a');
    text(ctx, label, W / 2 + 8, 140, 15, '#ffd94a');
  }
  if (p1.combo >= 2) {
    outlineText(ctx, `${p1.combo} HITS`, 96, 196, 32, '#ffd94a');
    text(ctx, 'COMBO', 96, 224, 12, 'rgba(255,255,255,0.85)', 'center', 800);
  }
  if (p2.combo >= 2) {
    outlineText(ctx, `${p2.combo} HITS`, W - 96, 196, 32, '#ffd94a');
    text(ctx, 'COMBO', W - 96, 224, 12, 'rgba(255,255,255,0.85)', 'center', 800);
  }
  foldMeter(ctx, 36, 678, 300, p1, false, 'J');
  foldMeter(ctx, W - 336, 678, 300, p2, true, 'SHIFT');
}

export function drawBanner(ctx, line1, line2, color = '#ffffff', big = 84) {
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
  ctx.fillRect(0, 250, ARENA.width, 190);
  ctx.restore();
  outlineText(ctx, line1, ARENA.width / 2, 320, big, color);
  if (line2) text(ctx, line2, ARENA.width / 2, 392, 22, 'rgba(255,255,255,0.9)', 'center', 700);
}

// ---------- menus ----------
export function drawButton(ctx, rect, label, hover, sub = null) {
  ctx.save();
  ctx.fillStyle = hover ? '#ffb347' : 'rgba(20, 12, 32, 0.85)';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = hover ? '#ffffff' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 10 : 0), 24, hover ? '#1a1026' : '#ffffff');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 18, 13, hover ? '#3a2a10' : 'rgba(255,255,255,0.7)', 'center', 600);
  ctx.restore();
}

// A paper-tag button: cream card, dark ink, a pin through the top.
export function drawTagButton(ctx, rect, label, hover, sub = null) {
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.rotate(-0.015);
  ctx.fillStyle = 'rgba(20, 14, 8, 0.35)';
  rr(ctx, -rect.w / 2 + 3, -rect.h / 2 + 4, rect.w, rect.h, 7);
  ctx.fill();
  ctx.fillStyle = hover ? '#ffe9b0' : '#fdf6ec';
  rr(ctx, -rect.w / 2, -rect.h / 2, rect.w, rect.h, 7);
  ctx.fill();
  ctx.strokeStyle = '#7a5a2e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b03a2e';
  ctx.beginPath();
  ctx.arc(0, -rect.h / 2 + 7, 4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, label, 0, sub ? -8 : 2, 23, '#26221c');
  if (sub) text(ctx, sub, 0, 17, 12, '#8a5a17', 'center', 700);
  ctx.restore();
}

export function drawTitle(ctx, t, hover) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'PAPER', ARENA.width / 2, 168, 108, '#fdf6ec');
  outlineText(ctx, 'CLASH', ARENA.width / 2, 278, 108, '#ffb347');
  text(ctx, 'O R I G A M I   D E S K   F I G H T E R S', ARENA.width / 2, 348, 21, '#ffffff', 'center', 800);
  text(ctx, 'Four folded fighters. Every reach measured in centimetres, on the ruler they stand on.', ARENA.width / 2, 380, 17, 'rgba(255,255,255,0.9)', 'center', 600);
  drawButton(ctx, { x: 490, y: 414, w: 300, h: 58 }, 'FIGHT', hover.start, 'local versus · keyboard');
  drawButton(ctx, { x: 490, y: 484, w: 300, h: 54 }, 'TITLE LADDER', hover.ladder, '7 CPU rungs to the paper crown');
  drawButton(ctx, { x: 490, y: 550, w: 300, h: 50 }, 'HOW TO PLAY', hover.how, 'controls for both players');
  text(ctx, 'P1: A/D move · W jump · F/G attacks · H special · J FOLD super', ARENA.width / 2, 632, 15, 'rgba(255,255,255,0.85)', 'center', 600);
  text(ctx, 'P2: Arrows move · , . attacks · / special · Shift FOLD super', ARENA.width / 2, 656, 15, 'rgba(255,255,255,0.85)', 'center', 600);
  text(ctx, 'M mute · Esc pause · click or press Enter to start', ARENA.width / 2, 690, 13, 'rgba(255,255,255,0.6)', 'center', 600);
}

export function drawHowTo(ctx, hoverBack) {
  drawStage(ctx, 0);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.74)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'HOW TO PLAY', ARENA.width / 2, 58, 46, '#ffb347');
  const cols = [
    { title: 'PLAYER 1 — left side', rows: [['Move', 'A / D'], ['Jump', 'W'], ['Block — raise the fan', 'hold away from foe'], ['Fan parry — fan up as a hit lands', 'timed block'], ['Light attack', 'F'], ['Heavy attack', 'G'], ['Low attack', 'S + F'], ['Throw (beats the fan)', 'F + G'], ['Dash attack', 'F / G while dashing'], ['Special — 25 FOLD', 'H'], ['Air special — 25 FOLD', 'H in air'], ['Unique — 25 FOLD', 'S + H'], ['FOLD super — full meter', 'J'], ['Dash', 'tap A A / D D']] },
    { title: 'PLAYER 2 — right side', rows: [['Move', '← / →'], ['Jump', '↑'], ['Block — raise the fan', 'hold away from foe'], ['Fan parry — fan up as a hit lands', 'timed block'], ['Light attack', ','], ['Heavy attack', '.'], ['Low attack', '↓ + ,'], ['Throw (beats the fan)', ', + .'], ['Dash attack', ', / . while dashing'], ['Special — 25 FOLD', '/'], ['Air special — 25 FOLD', '/ in air'], ['Unique — 25 FOLD', '↓ + /'], ['FOLD super — full meter', 'Right Shift'], ['Dash', 'tap ← ← / → →']] },
  ];
  cols.forEach((col, ci) => {
    const x0 = 130 + ci * 570;
    text(ctx, col.title, x0, 112, 21, '#ffffff', 'left', 800);
    col.rows.forEach((row, ri) => {
      const y = 142 + ri * 29;
      text(ctx, row[0], x0, y, 15, 'rgba(255,255,255,0.9)', 'left', 600);
      text(ctx, row[1], x0 + 420, y, 15, '#ffd94a', 'right', 800);
    });
  });
  text(ctx, 'Hold AWAY to raise your paper fan — fanned hits only chip, but every one creases the fan (CREASE pips under your health).', ARENA.width / 2, 566, 16, '#ffffff', 'center', 600);
  text(ctx, 'At CREASE 0 OF 5 the fan crumples: CREASE BREAK, and the next hit is a free punish. Raise the fan just as a hit lands to PARRY it back.', ARENA.width / 2, 590, 16, '#ffffff', 'center', 600);
  text(ctx, 'One player? Pick a CPU opponent on the select screen, or climb the 7-rung TITLE LADDER.', ARENA.width / 2, 614, 16, '#ffd94a', 'center', 600);
  drawButton(ctx, { x: 490, y: 640, w: 300, h: 48 }, 'BACK', hoverBack);
}

// ---------- character select: two fighter panels + the move-list table ----------
function wrapLines(str, max) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

function drawFighterPanel(ctx, x, side, def, t, active) {
  const y = 66;
  const w = 340;
  const h = 478;
  const sideColor = side === 1 ? '#ff5a3c' : '#37b6ff';
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 24, 0.82)';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = active ? sideColor : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = active ? 3.5 : 2;
  ctx.stroke();
  ctx.fillStyle = sideColor;
  rr(ctx, x + 12, y + 10, 92, 26, 6);
  ctx.fill();
  text(ctx, `PLAYER ${side}`, x + 58, y + 24, 15, '#ffffff');
  // Portrait: the fighter itself, large on a coloured disc.
  ctx.fillStyle = def.dark;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 128, 80, 0, Math.PI * 2);
  ctx.fill();
  const ghost = { def, x: x + w / 2, y: y + 214, facing: side === 1 ? 1 : -1, state: 'idle', stateT: t % 60, walkPhase: 0, flashT: 0, move: null, parryT: 99, crease: 100 };
  drawFighter(ctx, ghost, t);
  text(ctx, def.name, x + w / 2, y + 252, 32, def.color);
  ctx.fillStyle = 'rgba(253, 246, 236, 0.92)';
  const chipLabel = `${def.arch} · ${def.gsm} GSM`;
  ctx.font = '800 14px system-ui, sans-serif';
  const cw = ctx.measureText(chipLabel).width + 22;
  rr(ctx, x + w / 2 - cw / 2, y + 272, cw, 24, 6);
  ctx.fill();
  text(ctx, chipLabel, x + w / 2, y + 284, 14, '#26221c');
  wrapLines(def.blurb, 42).forEach((line, i) => {
    text(ctx, line, x + w / 2, y + 318 + i * 17, 12.5, 'rgba(255,255,255,0.78)', 'center', 600);
  });
  const reach = Math.max(...MOVE_SLOTS.map((s) => def[s.key]).filter((m) => !m.shot).map((m) => m.reachCm));
  const stats = [
    ['REACH', reach / 14],
    ['SPEED', def.speed / 4.3],
    ['POWER', def.heavy.damage / 15],
  ];
  stats.forEach((s, si) => {
    const sy = y + 356 + si * 25;
    text(ctx, s[0], x + 22, sy, 11, 'rgba(255,255,255,0.75)', 'left', 700);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 86, sy - 5, 232, 10);
    ctx.fillStyle = def.color;
    ctx.fillRect(x + 86, sy - 5, 232 * Math.min(1, s[1]), 10);
  });
  // Roster chips: the whole fold, one click away.
  FIGHTERS.forEach((d, i) => {
    const cx = x + 14 + i * 80;
    const cy = y + 434;
    const picked = d === def;
    ctx.fillStyle = picked ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)';
    rr(ctx, cx, cy, 72, 36, 7);
    ctx.fill();
    ctx.strokeStyle = picked ? sideColor : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = picked ? 3 : 1.5;
    ctx.stroke();
    miniGlyph(ctx, d, cx + 36, cy + 15, 8);
    text(ctx, d.name, cx + 36, cy + 29, 9, picked ? '#ffffff' : 'rgba(255,255,255,0.65)');
  });
  ctx.restore();
}

export function drawSelect(ctx, game, t, sel) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'CHOOSE YOUR FIGHTER', ARENA.width / 2, 34, 38, '#ffffff');
  const p1d = FIGHTERS[sel.p1];
  const p2d = FIGHTERS[sel.p2];
  drawFighterPanel(ctx, 20, 1, p1d, t, sel.focus === 1);
  drawFighterPanel(ctx, 920, 2, p2d, t, sel.focus === 2);
  // Centre: the move-list table for the focused fighter.
  const focusDef = sel.focus === 1 ? p1d : p2d;
  const tx = 372;
  const tw = 536;
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 24, 0.82)';
  rr(ctx, tx, 66, tw, 478, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${focusDef.name} — MOVE LIST`, tx + tw / 2, 92, 23, focusDef.color);
  text(ctx, `${focusDef.title} · ${focusDef.arch} · ${focusDef.gsm} GSM · PLAYER ${sel.focus} KEYS`, tx + tw / 2, 118, 13, 'rgba(255,255,255,0.8)', 'center', 700);
  text(ctx, 'INPUT', tx + 16, 144, 12, 'rgba(255,255,255,0.6)', 'left', 800);
  text(ctx, 'MOVE', tx + 104, 144, 12, 'rgba(255,255,255,0.6)', 'left', 800);
  text(ctx, 'REACH', tx + 268, 144, 12, 'rgba(255,255,255,0.6)', 'left', 800);
  text(ctx, 'RECOVERY', tx + tw - 16, 144, 12, 'rgba(255,255,255,0.6)', 'right', 800);
  MOVE_SLOTS.forEach((slot, i) => {
    const m = focusDef[slot.key];
    const ry = 168 + i * 33;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(tx + 8, ry - 14, tw - 16, 29);
    }
    const isSuper = slot.key === 'super';
    text(ctx, sel.focus === 1 ? slot.p1 : slot.p2, tx + 16, ry, 13.5, '#ffd94a', 'left', 800);
    text(ctx, m.name, tx + 104, ry, 14.5, isSuper ? '#ffe14a' : '#ffffff', 'left', isSuper ? 900 : 700);
    const bw = 96 * Math.min(1, m.reachCm / 52);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(tx + 268, ry - 5, 96, 10);
    ctx.fillStyle = m.shot ? '#7ef0ff' : focusDef.color;
    ctx.fillRect(tx + 268, ry - 5, bw, 10);
    text(ctx, `${m.reachCm} CM${m.shot ? ' SHOT' : ''}`, tx + 372, ry, 12.5, 'rgba(255,255,255,0.9)', 'left', 700);
    text(ctx, `${m.recovery}F`, tx + tw - 16, ry, 13, 'rgba(255,255,255,0.85)', 'right', 700);
  });
  text(ctx, 'Fan up (hold away) to block · timed fan = PARRY · CREASE 0 = BREAK', tx + tw / 2, 520, 12.5, 'rgba(255,255,255,0.65)', 'center', 600);
  ctx.restore();
  // Stage select, on the same screen.
  text(ctx, 'STAGE', 400, 574, 14, 'rgba(255,255,255,0.85)', 'right', 800);
  STAGES.forEach((s, i) => {
    const sx = 416 + i * 216;
    const on = game.stage === s.id;
    ctx.fillStyle = on ? '#fdf6ec' : 'rgba(12, 8, 24, 0.8)';
    rr(ctx, sx, 556, 200, 36, 7);
    ctx.fill();
    ctx.strokeStyle = on ? '#ffd94a' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, s.name, sx + 100, 574, 15, on ? '#26221c' : '#ffffff');
  });
  text(ctx, game.cpu ? `P2 is the CPU (${['', 'EASY', 'NORMAL', 'HARD'][game.cpuLevel] || 'NORMAL'}) — press C to change` : 'P2 is human — press C for a CPU opponent (easy / normal / hard)', ARENA.width / 2, 616, 15, '#ffffff', 'center', 600);
  drawTagButton(ctx, { x: 376, y: 630, w: 250, h: 50 }, 'FIGHT!', sel.hoverFight, 'best of 3 · 99 seconds');
  drawTagButton(ctx, { x: 654, y: 630, w: 250, h: 50 }, 'TITLE LADDER', sel.hoverLadder, '7 CPU rungs · your fighter');
  text(ctx, contentLine(), ARENA.width / 2, 702, 14, 'rgba(255,255,255,0.75)', 'center', 700);
}

// ---------- the ladder progress screen ----------
export function drawLadderScreen(ctx, game, t, hoverNext) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.62)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  const ladder = game.ladder;
  outlineText(ctx, 'TITLE LADDER', ARENA.width / 2, 108, 52, '#ffd94a');
  text(ctx, `${ladder.beaten} OF 7 RUNGS FOLDED — the paper crown is ${7 - ladder.beaten} rung${7 - ladder.beaten === 1 ? '' : 's'} away`, ARENA.width / 2, 152, 17, '#ffffff', 'center', 600);
  LADDER.forEach((rung, i) => {
    const foe = FIGHTER_BY_ID[rung.foe];
    const ry = 196 + i * 46;
    const beaten = i < ladder.beaten;
    const next = i === ladder.beaten;
    ctx.fillStyle = next ? 'rgba(255, 217, 74, 0.14)' : 'rgba(255,255,255,0.04)';
    rr(ctx, 330, ry - 19, 620, 38, 8);
    ctx.fill();
    if (next) {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    text(ctx, `RUNG ${i + 1}`, 352, ry, 16, beaten ? '#7dff6a' : next ? '#ffd94a' : 'rgba(255,255,255,0.5)', 'left', 900);
    text(ctx, `${foe.name} — ${foe.title}`, 460, ry, 17, beaten || next ? '#ffffff' : 'rgba(255,255,255,0.55)', 'left', 700);
    text(ctx, `CPU LV ${rung.level}`, 800, ry, 14, 'rgba(255,255,255,0.75)', 'right', 700);
    text(ctx, beaten ? '✓ FOLDED' : next ? 'NEXT →' : '—', 928, ry, 15, beaten ? '#7dff6a' : next ? '#ffd94a' : 'rgba(255,255,255,0.4)', 'right', 900);
  });
  const nextFoe = FIGHTER_BY_ID[LADDER[Math.min(6, ladder.beaten)].foe];
  drawTagButton(ctx, { x: 490, y: 540, w: 300, h: 54 }, `NEXT RUNG — ${nextFoe.name}`, hoverNext, 'press Enter');
  text(ctx, 'Esc — abandon the climb', ARENA.width / 2, 626, 14, 'rgba(255,255,255,0.6)', 'center', 600);
}

export function drawPause(ctx, hoverResume, hoverQuit) {
  ctx.fillStyle = 'rgba(8, 4, 16, 0.7)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'PAUSED', ARENA.width / 2, 260, 72, '#ffffff');
  drawButton(ctx, { x: 490, y: 330, w: 300, h: 56 }, 'RESUME', hoverResume);
  drawButton(ctx, { x: 490, y: 400, w: 300, h: 56 }, 'QUIT TO MENU', hoverQuit);
}

// ---------- the results screen ----------
export function drawResults(ctx, game, t, hover) {
  const winner = game.matchWinner;
  const loser = winner === game.p1 ? game.p2 : game.p1;
  const W = ARENA.width;
  ctx.fillStyle = 'rgba(8, 4, 16, 0.5)';
  ctx.fillRect(0, 0, W, ARENA.height);
  outlineText(ctx, `${winner.def.name} WINS!`, W / 2, 78, 64, winner.def.color);
  text(ctx, `PLAYER ${winner.side} TAKES THE MATCH, ${winner.roundsWon} ROUNDS TO ${loser.roundsWon}`, W / 2, 126, 19, '#ffffff', 'center', 800);
  const ladder = game.ladder;
  const champion = ladder && ladder.active && ladder.beaten >= 7;
  if (champion) {
    text(ctx, '★ PAPER CHAMPION — THE WHOLE LADDER, FOLDED ★', W / 2, 156, 19, '#ffd94a', 'center', 900);
  }
  // The podium corner: the winner, mid-celebration, and the loser beside them —
  // a crumpled paper ball, exactly as they fell.
  {
    const scaleDef = (f) => ({ ...f.def, height: f.def.height * 0.52, width: f.def.width * 0.52 });
    const winFig = { def: scaleDef(winner), x: 108, y: 162, facing: 1, state: 'win', stateT: t % 140, walkPhase: 0, flashT: 0, move: null, parryT: 99, crease: 100 };
    const ballFig = { def: scaleDef(loser), x: 196, y: 162, facing: 1, state: 'ko', stateT: 0, walkPhase: 0, flashT: 0, move: null, parryT: 99, crease: 100 };
    drawFighter(ctx, ballFig, t);
    drawFighter(ctx, winFig, t);
  }
  // Rounds table.
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 24, 0.85)';
  rr(ctx, 36, 168, 596, 196, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'ROUNDS', 60, 194, 16, 'rgba(255,255,255,0.7)', 'left', 900);
  (game.roundLog || []).forEach((r, i) => {
    const ry = 230 + i * 38;
    const wDef = r.winnerSide === 1 ? game.p1.def : game.p2.def;
    text(ctx, `ROUND ${i + 1}`, 60, ry, 16, 'rgba(255,255,255,0.75)', 'left', 800);
    text(ctx, wDef.name, 190, ry, 17, wDef.color, 'left', 900);
    text(ctx, r.ko ? 'KNOCK-OUT' : `ON TIME — ${r.timeLeft} S LEFT`, 608, ry, 15, '#ffffff', 'right', 700);
  });
  if (!(game.roundLog || []).length) {
    text(ctx, 'No rounds recorded.', 60, 230, 15, 'rgba(255,255,255,0.6)', 'left', 600);
  }
  ctx.restore();
  // Highlights line.
  const st = game.stats || { p1: {}, p2: {} };
  const tot = (k) => (st.p1[k] || 0) + (st.p2[k] || 0);
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 24, 0.85)';
  rr(ctx, 36, 380, 596, 56, 12);
  ctx.fill();
  text(ctx, `HIGHLIGHTS — ${tot('throws')} THROWS · ${tot('folds')} MASTER FOLD${tot('folds') === 1 ? '' : 'S'} · ${tot('breaks')} GUARD BREAKS`, 334, 408, 16, '#ffd94a', 'center', 800);
  ctx.restore();
  // Three stat boxes.
  const boxes = [
    ['BEST COMBO', 'maxCombo', (v) => `${v} HITS`],
    ['DAMAGE DEALT', 'damage', (v) => `${v}`],
    ['BLOCKS', 'blocks', (v) => `${v}`],
  ];
  boxes.forEach((b, i) => {
    const bx = 36 + i * 206;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 8, 24, 0.85)';
    rr(ctx, bx, 452, 190, 106, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, b[0], bx + 95, 476, 13, 'rgba(255,255,255,0.7)', 'center', 900);
    text(ctx, `${game.p1.def.name}  ${b[2](st.p1[b[1]] || 0)}`, bx + 95, 506, 16, game.p1.def.color, 'center', 800);
    text(ctx, `${game.p2.def.name}  ${b[2](st.p2[b[1]] || 0)}`, bx + 95, 534, 16, game.p2.def.color, 'center', 800);
    ctx.restore();
  });
  // Right column: the ladder panel, or the winner's paper profile.
  ctx.save();
  ctx.fillStyle = 'rgba(12, 8, 24, 0.85)';
  rr(ctx, 660, 168, 584, 390, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (ladder && ladder.active) {
    text(ctx, 'TITLE LADDER', 684, 194, 16, '#ffd94a', 'left', 900);
    LADDER.forEach((rung, i) => {
      const foe = FIGHTER_BY_ID[rung.foe];
      const ry = 228 + i * 36;
      const beaten = i < ladder.beaten;
      const next = i === ladder.beaten && !champion;
      text(ctx, `RUNG ${i + 1}`, 684, ry, 14, beaten ? '#7dff6a' : next ? '#ffd94a' : 'rgba(255,255,255,0.5)', 'left', 800);
      text(ctx, `${foe.name} · CPU LV ${rung.level}`, 770, ry, 14.5, beaten || next ? '#ffffff' : 'rgba(255,255,255,0.55)', 'left', 700);
      text(ctx, beaten ? '✓' : next ? 'NEXT' : '—', 1220, ry, 14, beaten ? '#7dff6a' : next ? '#ffd94a' : 'rgba(255,255,255,0.4)', 'right', 900);
    });
    text(ctx, champion ? 'LADDER COMPLETE — YOU ARE THE PAPER CHAMPION' : `NEXT RIVAL: ${FIGHTER_BY_ID[LADDER[Math.min(6, ladder.beaten)].foe].name}`, 684, 508, 16, '#ffd94a', 'left', 800);
    text(ctx, champion ? 'Seven rungs, seven folds. The crown is paper, and it is yours.' : 'Win the rung to fold it. Lose, and the ladder keeps your place.', 684, 534, 13, 'rgba(255,255,255,0.7)', 'left', 600);
  } else {
    text(ctx, 'THE WINNER, IN PAPER', 684, 194, 16, 'rgba(255,255,255,0.7)', 'left', 900);
    miniGlyph(ctx, winner.def, 760, 268, 44);
    text(ctx, winner.def.name, 830, 252, 30, winner.def.color, 'left');
    text(ctx, `${winner.def.title} · ${winner.def.arch} · ${winner.def.gsm} GSM`, 830, 284, 14, 'rgba(255,255,255,0.85)', 'left', 700);
    wrapLines(winner.def.blurb, 52).forEach((line, i) => {
      text(ctx, line, 684, 330 + i * 20, 14, 'rgba(255,255,255,0.8)', 'left', 600);
    });
    text(ctx, `Longest fold: ${winner.def.super.name} — REACH ${winner.def.super.reachCm} CM${winner.def.super.shot ? ' SHOT' : ''}`, 684, 396, 15, '#ffd94a', 'left', 700);
    text(ctx, `The loser lies crumpled beside the ruler — a paper ball,`, 684, 440, 14, 'rgba(255,255,255,0.75)', 'left', 600);
    text(ctx, 'ready to be smoothed out and folded again for the rematch.', 684, 464, 14, 'rgba(255,255,255,0.75)', 'left', 600);
  }
  ctx.restore();
  drawTagButton(ctx, { x: 180, y: 596, w: 260, h: 54 }, 'REMATCH', hover.rematch, ladder && ladder.active && !champion ? 'retry the rung' : 'same fighters');
  drawTagButton(ctx, { x: 510, y: 596, w: 260, h: 54 }, 'NEW FIGHTERS', hover.newFighters, 'back to select');
  drawTagButton(ctx, { x: 840, y: 596, w: 260, h: 54 }, 'MENU', hover.menu, 'title screen');
}

// Re-export the fighter drawer for the main loop.
export { drawFighter };

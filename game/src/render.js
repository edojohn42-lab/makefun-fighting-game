// render.js — everything the eye sees: the sunset arena, the four fighters drawn as
// procedural vector characters (distinct silhouettes, colours and poses per state),
// hit sparks, the HUD, and every menu screen. No game logic lives here; it only
// draws the state main.js hands it.

import { ARENA, FIGHTERS } from './config.js';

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

function limb(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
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

// ---------- the arena ----------
export function drawStage(ctx, t) {
  const { width, height, groundY } = ARENA;
  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#5b2350');
  sky.addColorStop(0.75, '#c94b3a');
  sky.addColorStop(1, '#f08a3c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, groundY + 4);
  // Low sun with a slow pulse.
  const sunX = width * 0.5;
  const sunY = 250 + Math.sin(t * 0.008) * 4;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 150, 80, 0.45)');
  glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
  ctx.fill();
  // Distant mountains and a pagoda silhouette.
  ctx.fillStyle = '#3a1c44';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(0, 470);
  ctx.lineTo(180, 380);
  ctx.lineTo(340, 470);
  ctx.lineTo(520, 400);
  ctx.lineTo(700, 478);
  ctx.lineTo(900, 390);
  ctx.lineTo(1080, 472);
  ctx.lineTo(1280, 420);
  ctx.lineTo(1280, groundY);
  ctx.closePath();
  ctx.fill();
  // Pagoda on the right ridge.
  ctx.fillStyle = '#2a1430';
  for (let i = 0; i < 3; i += 1) {
    const w = 92 - i * 20;
    const y = 392 - i * 34;
    ctx.fillRect(1060 - w / 2, y, w, 26);
    ctx.beginPath();
    ctx.moveTo(1060 - w / 2 - 14, y + 2);
    ctx.lineTo(1060, y - 16);
    ctx.lineTo(1060 + w / 2 + 14, y + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(1052, 392, 16, 60);
  // Paper lanterns swaying on the left.
  for (let i = 0; i < 3; i += 1) {
    const lx = 120 + i * 90;
    const sway = Math.sin(t * 0.02 + i * 1.7) * 6;
    ctx.strokeStyle = '#241028';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 300);
    ctx.lineTo(lx + sway, 330);
    ctx.stroke();
    ctx.fillStyle = i === 1 ? '#ff5a3c' : '#f2c531';
    ctx.beginPath();
    ctx.ellipse(lx + sway, 352, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(lx + sway - 10, 344, 20, 3);
    ctx.fillRect(lx + sway - 10, 358, 20, 3);
  }
  // Drifting embers.
  ctx.fillStyle = 'rgba(255, 180, 90, 0.8)';
  for (let i = 0; i < 24; i += 1) {
    const ex = (i * 173 + t * 0.35) % width;
    const ey = groundY - ((i * 97 + t * 0.22) % 420);
    ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 0.03 + i));
    ctx.fillRect(ex, ey, 3, 3);
  }
  ctx.globalAlpha = 1;
  // Wooden floor with boards and a centre emblem.
  const floor = ctx.createLinearGradient(0, groundY, 0, height);
  floor.addColorStop(0, '#7a5230');
  floor.addColorStop(0.12, '#5d3d24');
  floor.addColorStop(1, '#2e1c10');
  ctx.fillStyle = floor;
  ctx.fillRect(0, groundY, width, height - groundY);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const y = groundY + 12 + i * 12;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(width / 2, groundY + 52, 150, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 200, 120, 0.22)';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EMBER CLASH', width / 2, groundY + 52);
}

// ---------- fighters ----------
// Pose: angles (radians, 0 = pointing forward/down) for the limbs, a crouch amount
// and a lean. Computed from state so the same drawing code poses every fighter.
function poseFor(f) {
  const t = f.stateT;
  const bob = Math.sin((f.walkPhase || 0) * 2 + t * 0.08) * 2;
  const p = {
    lean: 0.06, crouch: 0, armF: -0.5, armB: 0.5, legF: 0.12, legB: -0.12,
    bob, armExtend: 0, legExtend: 0, spin: 0, lying: false, guard: true,
  };
  switch (f.state) {
    case 'walk':
      p.legF = Math.sin(f.walkPhase) * 0.55;
      p.legB = -Math.sin(f.walkPhase) * 0.55;
      p.armF = -0.5 + Math.sin(f.walkPhase) * 0.2;
      p.armB = 0.5 - Math.sin(f.walkPhase) * 0.2;
      p.lean = 0.12;
      break;
    case 'crouch':
    case 'block':
      p.crouch = 0.3;
      p.lean = f.state === 'block' ? -0.12 : 0.22;
      p.armF = -1.2;
      p.armB = -1.0;
      break;
    case 'jump':
      p.legF = 0.9;
      p.legB = 0.5;
      p.armF = -1.6;
      p.armB = 0.9;
      p.lean = 0.1;
      break;
    case 'attack': {
      const m = f.move;
      if (!m) break;
      const prog = Math.min(1, t / Math.max(1, m.def.startup + m.def.active));
      if (m.kind === 'light') { p.armExtend = 1; p.armF = -1.57; p.lean = 0.22; }
      else if (m.kind === 'heavy') {
        if (f.grounded) { p.legExtend = 1; p.legF = -1.5; p.lean = 0.3; p.armF = -2.2; }
        else { p.legExtend = 1; p.legF = 1.2; p.legB = 0.9; p.lean = 0.5; } // dive kick
      } else if (m.def.kind === 'dash') { p.lean = 0.55; p.armExtend = 1; p.armF = -1.57; p.legF = 0.7; p.legB = -0.6; }
      else if (m.def.kind === 'slam') { p.armF = 1.4; p.armB = 1.4; p.crouch = 0.25; p.lean = 0.35; }
      else if (m.def.kind === 'projectile') { p.armExtend = 1; p.armF = -1.57; p.lean = 0.18; }
      else if (m.def.kind === 'tornado') { p.spin = prog * Math.PI * 4; p.armF = -2.6; p.armB = 2.6; }
      else if (m.def.kind === 'dive') { p.legExtend = 1; p.legF = 1.2; p.lean = 0.5; }
      else { p.spin = prog * Math.PI * 3; p.armF = -2.4; p.armB = 2.4; } // multi-hit super spin
      break;
    }
    case 'hit':
      p.lean = -0.35;
      p.armF = -2.4;
      p.armB = 1.6;
      p.legF = 0.3;
      break;
    case 'blockstun':
      p.lean = -0.18;
      p.armF = -1.3;
      p.armB = -1.1;
      p.crouch = 0.12;
      break;
    case 'ko':
      p.lying = true;
      break;
    case 'win':
      p.armF = -2.9;
      p.armB = -2.9;
      p.lean = -0.08;
      break;
    case 'dash':
      p.lean = 0.4;
      p.legF = 0.7;
      p.legB = -0.6;
      p.armF = -1.2;
      break;
    default:
      break;
  }
  return p;
}

function drawFighter(ctx, f, t) {
  const def = f.def;
  const p = poseFor(f);
  ctx.save();
  // Shadow on the floor.
  const airH = Math.max(0, ARENA.groundY - f.y);
  const shScale = Math.max(0.4, 1 - airH / 500);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shScale})`;
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.groundY + 8, 46 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (p.lying) {
    ctx.rotate(-Math.PI / 2 * 0.94);
    ctx.translate(0, -6);
  }
  const H = def.height;
  const crouchDrop = H * p.crouch;
  const hipY = -H * 0.48 + crouchDrop;
  const shoulderY = -H * 0.82 + crouchDrop;
  const headY = -H * 0.94 + crouchDrop;
  const s = H / 118; // scale to the fighter's height

  ctx.rotate(p.lean * 0.4);
  // Back leg, back arm first. Leg endpoints swing with the pose so walking, jumping
  // and kicking read as motion, not a static paper doll.
  limb(ctx, 0, hipY, -14 * s + p.legB * 18 * s, -2 - Math.abs(p.legB) * 10 * s, 11 * s, def.dark);
  limb(ctx, 0, shoulderY, -20 * s * (1 + p.armExtend * 0.4), shoulderY + 26 * s, 9 * s, def.dark);
  // Torso.
  ctx.fillStyle = f.flashT > 0 && (t >> 1) % 2 === 0 ? '#ffffff' : def.color;
  rr(ctx, -17 * s, shoulderY - 4, 34 * s, (hipY - shoulderY) + 10, 9 * s);
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-17 * s, hipY - 2, 34 * s, 7 * s);
  // Front leg: a kick extends it forward and up into a proper roundhouse.
  if (p.legExtend) limb(ctx, 0, hipY, 54 * s, hipY * 0.5, 12 * s, def.color);
  else limb(ctx, 0, hipY, 16 * s + p.legF * 18 * s, -2 - Math.abs(p.legF) * 10 * s, 12 * s, def.color);
  // Head.
  ctx.fillStyle = f.flashT > 0 && (t >> 1) % 2 === 0 ? '#ffffff' : '#f2c9a0';
  ctx.beginPath();
  ctx.arc(4 * s, headY, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  // Fighter-specific silhouette: hair, horns, antenna, scarf.
  ctx.fillStyle = def.color;
  if (def.id === 'kira') {
    // Flame hair sweeping back.
    ctx.beginPath();
    ctx.moveTo(-6 * s, headY - 10 * s);
    ctx.quadraticCurveTo(-26 * s, headY - 26 * s, -14 * s, headY - 6 * s);
    ctx.quadraticCurveTo(-20 * s, headY - 16 * s, -2 * s, headY - 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(2 * s, headY - 14 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'brutus') {
    // Heavy brow and shoulder plates.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-4 * s, headY - 16 * s, 20 * s, 5 * s);
    ctx.fillStyle = def.accent;
    rr(ctx, -24 * s, shoulderY - 8, 16 * s, 12 * s, 5 * s);
    ctx.fill();
    rr(ctx, 8 * s, shoulderY - 8, 16 * s, 12 * s, 5 * s);
    ctx.fill();
  } else if (def.id === 'volta') {
    // Lightning antenna and high collar.
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(4 * s, headY - 12 * s);
    ctx.lineTo(10 * s, headY - 30 * s);
    ctx.lineTo(4 * s, headY - 24 * s);
    ctx.lineTo(12 * s, headY - 36 * s);
    ctx.stroke();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(12 * s, headY - 38 * s, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'mira') {
    // Flowing scarf.
    const wave = Math.sin(t * 0.15) * 6 * s;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 7 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, headY + 4 * s);
    ctx.quadraticCurveTo(-22 * s, headY + 2 * s + wave, -38 * s, headY - 8 * s + wave);
    ctx.stroke();
    // Headband tails.
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, headY - 8 * s);
    ctx.quadraticCurveTo(-24 * s, headY - 18 * s + wave, -34 * s, headY - 6 * s + wave);
    ctx.stroke();
  }
  // Eyes: determined, facing forward.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(10 * s, headY - 2 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();
  // Front arm (extended on punches).
  const armReach = p.armExtend ? 30 * s : 0;
  limb(ctx, 0, shoulderY + 2, 20 * s + armReach, shoulderY + 8 * s, 10 * s, def.color);
  // Gloves / fists.
  ctx.fillStyle = def.accent;
  ctx.beginPath();
  ctx.arc(20 * s + armReach, shoulderY + 8 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-20 * s, shoulderY + 26 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  // Special-move glow at the fist.
  if (f.state === 'attack' && f.move && (f.move.def.kind === 'projectile' || f.move.def.kind === 'tornado')) {
    const g = ctx.createRadialGradient(22 * s + armReach, shoulderY + 8 * s, 2, 22 * s + armReach, shoulderY + 8 * s, 30 * s);
    g.addColorStop(0, def.accent);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(22 * s + armReach, shoulderY + 8 * s, 30 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- projectiles, particles, floaters ----------
export function drawProjectiles(ctx, fx, t) {
  for (const pr of fx.projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    if (pr.kind === 'tornado') {
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 3; i += 1) {
        ctx.strokeStyle = i === 0 ? '#ffffff' : pr.color;
        ctx.lineWidth = 10 - i * 2.5;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2; a += 0.3) {
          const r = 12 + (a / (Math.PI * 2)) * 26;
          const x = Math.cos(a + t * 0.25 + i) * r;
          const y = -((a / (Math.PI * 2)) * 150) - 10;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.radius * 2.2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, pr.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, pr.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, pr.radius * 0.55, 0, Math.PI * 2);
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

// ---------- HUD ----------
function healthBar(ctx, x, y, w, f, alignRight) {
  const ratio = Math.max(0, f.hp / f.maxHp);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  // Ghost of lost health drains slowly (handled by caller passing ghost via f._ghost).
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
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, 20);
  ctx.restore();
}

function meterBar(ctx, x, y, w, f, alignRight) {
  const ratio = f.meter / 100;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 2, y - 2, w + 4, 12, 5);
  ctx.fill();
  ctx.fillStyle = '#16233d';
  ctx.fillRect(x, y, w, 8);
  const mw = w * ratio;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#37b6ff');
  grad.addColorStop(1, '#ffe14a');
  ctx.fillStyle = ratio >= 1 ? '#ffe14a' : grad;
  if (alignRight) ctx.fillRect(x + w - mw, y, mw, 8);
  else ctx.fillRect(x, y, mw, 8);
  if (ratio >= 1) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, 8);
  }
  ctx.restore();
}

export function drawHUD(ctx, game) {
  const { p1, p2, round, timer } = game;
  const W = ARENA.width;
  // Fighter names, with their archetype titles beside them.
  text(ctx, p1.def.name, 40, 26, 22, p1.def.color, 'left');
  ctx.font = '800 22px system-ui, sans-serif';
  const p1NameW = ctx.measureText(p1.def.name).width;
  text(ctx, p1.def.title, 40 + p1NameW + 14, 27, 13, 'rgba(255,255,255,0.85)', 'left', 800);
  text(ctx, p2.def.name, W - 40, 26, 22, p2.def.color, 'right');
  ctx.font = '800 22px system-ui, sans-serif';
  const p2NameW = ctx.measureText(p2.def.name).width;
  text(ctx, p2.def.title, W - 40 - p2NameW - 14, 27, 13, 'rgba(255,255,255,0.85)', 'right', 800);
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffd94a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(48 + i * 22, 52, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffd94a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(W - 48 - i * 22, 52, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  healthBar(ctx, 40, 62, 480, p1, false);
  healthBar(ctx, W - 520, 62, 480, p2, true);
  meterBar(ctx, 40, 92, 300, p1, false);
  meterBar(ctx, W - 340, 92, 300, p2, true);
  text(ctx, 'METER', 40, 112, 11, 'rgba(255,255,255,0.75)', 'left', 700);
  text(ctx, 'METER', W - 40, 112, 11, 'rgba(255,255,255,0.75)', 'right', 700);
  // Timer in the middle.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, W / 2 - 52, 52, 104, 52, 8);
  ctx.fill();
  ctx.strokeStyle = timer <= 10 ? '#ff5a3c' : 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 52, 52, 104, 52);
  text(ctx, String(Math.max(0, Math.ceil(timer))), W / 2, 79, 34, timer <= 10 ? '#ff6a4a' : '#ffffff');
  text(ctx, `ROUND ${round}`, W / 2, 122, 13, 'rgba(255,255,255,0.85)', 'center', 800);
  // Combo counters at the screen edges.
  if (p1.combo >= 2) {
    outlineText(ctx, `${p1.combo} HITS`, 90, 190, 30, '#ffd94a');
    text(ctx, 'COMBO', 90, 216, 12, 'rgba(255,255,255,0.8)', 'center', 800);
  }
  if (p2.combo >= 2) {
    outlineText(ctx, `${p2.combo} HITS`, W - 90, 190, 30, '#ffd94a');
    text(ctx, 'COMBO', W - 90, 216, 12, 'rgba(255,255,255,0.8)', 'center', 800);
  }
  // Super-ready flash.
  if (p1.meter >= 100) text(ctx, 'SUPER READY — J', 200, 150, 15, '#ffe14a', 'center', 900);
  if (p2.meter >= 100) text(ctx, 'SUPER READY — SHIFT', W - 200, 150, 15, '#ffe14a', 'center', 900);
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

export function drawTitle(ctx, t, hoverStart, hoverHow) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.45)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'EMBER', ARENA.width / 2, 190, 110, '#ff5a3c');
  outlineText(ctx, 'CLASH', ARENA.width / 2, 300, 110, '#ffb347');
  text(ctx, 'A two-player fighting game — four fighters, one arena, best of three.', ARENA.width / 2, 380, 20, '#ffffff', 'center', 600);
  drawButton(ctx, { x: 490, y: 430, w: 300, h: 64 }, 'FIGHT', hoverStart, 'local versus · keyboard');
  drawButton(ctx, { x: 490, y: 510, w: 300, h: 56 }, 'HOW TO PLAY', hoverHow, 'controls for both players');
  text(ctx, 'P1: A/D move · W jump · F/G attacks · H special · J super', ARENA.width / 2, 610, 15, 'rgba(255,255,255,0.8)', 'center', 600);
  text(ctx, 'P2: Arrows move · , . attacks · / special · Shift super', ARENA.width / 2, 634, 15, 'rgba(255,255,255,0.8)', 'center', 600);
  text(ctx, 'M mute · Esc pause · click or press Enter to start', ARENA.width / 2, 668, 13, 'rgba(255,255,255,0.55)', 'center', 600);
}

export function drawHowTo(ctx, hoverBack) {
  drawStage(ctx, 0);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.72)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'HOW TO PLAY', ARENA.width / 2, 80, 52, '#ffb347');
  const cols = [
    { title: 'PLAYER 1 — left side', rows: [['Move', 'A / D'], ['Jump', 'W'], ['Block (hold back)', 'hold away from foe'], ['Parry — block just as a hit lands', 'hold away, timed'], ['Light attack', 'F'], ['Heavy attack', 'G'], ['Special — 25 meter', 'H'], ['Super — full meter', 'J'], ['Dash', 'tap A A / D D']] },
    { title: 'PLAYER 2 — right side', rows: [['Move', '← / →'], ['Jump', '↑'], ['Block (hold back)', 'hold away from foe'], ['Parry — block just as a hit lands', 'hold away, timed'], ['Light attack', ','], ['Heavy attack', '.'], ['Special — 25 meter', '/'], ['Super — full meter', 'Right Shift'], ['Dash', 'tap ← ← / → →']] },
  ];
  cols.forEach((col, ci) => {
    const x0 = 140 + ci * 560;
    text(ctx, col.title, x0, 140, 22, '#ffffff', 'left', 800);
    col.rows.forEach((row, ri) => {
      const y = 178 + ri * 40;
      text(ctx, row[0], x0, y, 17, 'rgba(255,255,255,0.9)', 'left', 600);
      text(ctx, row[1], x0 + 400, y, 17, '#ffd94a', 'right', 800);
    });
  });
  text(ctx, 'Hold AWAY from your opponent to block — blocked hits only chip. Time the block just as a hit lands to PARRY:', ARENA.width / 2, 540, 17, '#ffffff', 'center', 600);
  text(ctx, 'the attacker recoils and takes damage while you bank meter. Spend 25 on a special, 100 on a super. First to 2 rounds wins.', ARENA.width / 2, 566, 17, '#ffffff', 'center', 600);
  text(ctx, 'One player? Pick a CPU opponent on the select screen and fight the machine.', ARENA.width / 2, 592, 17, '#ffd94a', 'center', 600);
  drawButton(ctx, { x: 490, y: 622, w: 300, h: 52 }, 'BACK', hoverBack);
}

export function drawSelect(ctx, game, t, sel) {
  drawStage(ctx, t);
  ctx.fillStyle = 'rgba(10, 6, 20, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'CHOOSE YOUR FIGHTER', ARENA.width / 2, 74, 48, '#ffffff');
  const cardW = 260;
  const gap = 30;
  const total = FIGHTERS.length * cardW + (FIGHTERS.length - 1) * gap;
  const x0 = (ARENA.width - total) / 2;
  FIGHTERS.forEach((def, i) => {
    const x = x0 + i * (cardW + gap);
    const y = 120;
    const isP1 = sel.p1 === i;
    const isP2 = sel.p2 === i;
    const hover = sel.hover === i;
    ctx.save();
    ctx.fillStyle = isP1 || isP2 ? 'rgba(255,255,255,0.16)' : 'rgba(12, 8, 24, 0.8)';
    rr(ctx, x, y, cardW, 400, 14);
    ctx.fill();
    ctx.strokeStyle = isP1 ? '#ff5a3c' : isP2 ? '#37b6ff' : hover ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = isP1 || isP2 ? 4 : 2;
    ctx.stroke();
    // Portrait: the fighter drawn large on a coloured disc.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.arc(x + cardW / 2, y + 130, 86, 0, Math.PI * 2);
    ctx.fill();
    const ghost = { def, x: x + cardW / 2, y: y + 215, facing: 1, state: 'idle', stateT: t % 60, walkPhase: 0, flashT: 0 };
    drawFighter(ctx, ghost, t);
    text(ctx, def.name, x + cardW / 2, y + 250, 30, def.color);
    text(ctx, def.title, x + cardW / 2, y + 282, 15, '#ffffff', 'center', 700);
    // Mini stat bars.
    const stats = [
      ['SPEED', def.speed / 4.2],
      ['POWER', (def.light.damage + def.heavy.damage) / 24],
      ['REACH', def.heavy.range / 120],
      ['HEALTH', def.health / 120],
    ];
    stats.forEach((s, si) => {
      const sy = y + 312 + si * 18;
      text(ctx, s[0], x + 22, sy, 11, 'rgba(255,255,255,0.75)', 'left', 700);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(x + 88, sy - 4, 150, 8);
      ctx.fillStyle = def.color;
      ctx.fillRect(x + 88, sy - 4, 150 * Math.min(1, s[1]), 8);
    });
    if (isP1) {
      ctx.fillStyle = '#ff5a3c';
      rr(ctx, x + 10, y + 8, 52, 26, 6);
      ctx.fill();
      text(ctx, 'P1', x + 36, y + 22, 15, '#ffffff');
    }
    if (isP2) {
      ctx.fillStyle = '#37b6ff';
      rr(ctx, x + cardW - 62, y + 8, 52, 26, 6);
      ctx.fill();
      text(ctx, 'P2', x + cardW - 36, y + 22, 15, '#ffffff');
    }
    ctx.restore();
  });
  const p1d = FIGHTERS[sel.p1];
  const p2d = FIGHTERS[sel.p2];
  text(ctx, `P1: ${p1d.name} — ${p1d.special.name} (H) · ${p1d.super.name} (J)`, ARENA.width / 2, 548, 17, p1d.accent, 'center', 700);
  text(ctx, `P2: ${p2d.name} — ${p2d.special.name} (/) · ${p2d.super.name} (Shift)`, ARENA.width / 2, 574, 17, p2d.accent, 'center', 700);
  text(ctx, game.cpu ? `P2 is the CPU (${['', 'EASY', 'NORMAL', 'HARD'][game.cpuLevel] || 'NORMAL'}) — press C to change` : 'P2 is human — press C for a CPU opponent (easy / normal / hard)', ARENA.width / 2, 604, 16, '#ffffff', 'center', 600);
  text(ctx, 'P1: A/D pick · F lock in      P2: ←/→ pick · , lock in      Enter: fight!', ARENA.width / 2, 634, 15, 'rgba(255,255,255,0.85)', 'center', 600);
  drawButton(ctx, { x: 490, y: 652, w: 300, h: 52 }, 'FIGHT!', sel.hoverFight, 'best of 3 · 99 seconds');
}

export function drawPause(ctx, hoverResume, hoverQuit) {
  ctx.fillStyle = 'rgba(8, 4, 16, 0.7)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, 'PAUSED', ARENA.width / 2, 260, 72, '#ffffff');
  drawButton(ctx, { x: 490, y: 330, w: 300, h: 56 }, 'RESUME', hoverResume);
  drawButton(ctx, { x: 490, y: 400, w: 300, h: 56 }, 'QUIT TO MENU', hoverQuit);
}

export function drawMatchEnd(ctx, game, hoverRematch, hoverMenu) {
  const winner = game.matchWinner;
  ctx.fillStyle = 'rgba(8, 4, 16, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  outlineText(ctx, `${winner.def.name} WINS!`, ARENA.width / 2, 250, 84, winner.def.color);
  text(ctx, `${winner.def.name} takes the match ${game.p1.roundsWon} – ${game.p2.roundsWon} and keeps the arena.`, ARENA.width / 2, 330, 20, '#ffffff', 'center', 600);
  text(ctx, 'A rematch starts a fresh best-of-three with the same fighters.', ARENA.width / 2, 360, 16, 'rgba(255,255,255,0.8)', 'center', 600);
  drawButton(ctx, { x: 420, y: 420, w: 200, h: 60 }, 'REMATCH', hoverRematch, 'same fighters');
  drawButton(ctx, { x: 660, y: 420, w: 200, h: 60 }, 'MENU', hoverMenu, 'pick new fighters');
}

// Re-export the fighter drawer for the main loop.
export { drawFighter };

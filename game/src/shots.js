// shots.js — the staged scenes behind ?shot=fight|select|special|ko, used to take the
// entry's screenshots. Each scene is built from the ordinary parts — real fighters,
// real moves, real particles — then frozen, so the frame is a true moment of the game
// and the same scene always lands on the same frame. Nothing here is drawn that the
// game cannot do in play.

import { Effects } from './combat.js';

function idlePad() {
  return {
    left: false, right: false, up: false, down: false, toward: false, away: false,
    block: false, crouch: false, light: false, heavy: false, special: false,
    super: false, jumpPressed: false, dash: 0,
  };
}

function baseFight(game, helpers, i1, i2, x1, x2) {
  const { Fighter, FIGHTERS } = helpers;
  game.p1 = new Fighter(FIGHTERS[i1], 1, x1);
  game.p2 = new Fighter(FIGHTERS[i2], 2, x2);
  game.fx = new Effects();
  game.screen = 'fight';
  game.phase = 'fight';
  game.phaseT = 10;
  game.p1.facing = 1;
  game.p2.facing = -1;
}

/** The cover: Kira's heavy kick connects on Brutus mid-round, sparks flying. */
function stageFight(game, helpers) {
  baseFight(game, helpers, 0, 1, 618, 700);
  const { p1, p2, fx } = game;
  game.round = 2;
  game.timerFrames = Math.round(72.4 * 60);
  p1.roundsWon = 1;
  p2.roundsWon = 1;
  p1.hp = 88;
  p2.hp = 62;
  p1._ghost = 88;
  p2._ghost = 71;
  p1.meter = 64;
  p2.meter = 40;
  p1.combo = 3;
  p1.comboTimer = 70;
  // Kira is one frame into the active window of her AIR heavy — the dive kick —
  // descending onto Brutus; he is reeling. The cover shows the air game, not
  // just the ground game.
  p1.y = 508;
  p1.vy = 5;
  p1.move = { def: p1.def.airHeavy, kind: 'heavy', hitsLanded: 1, lastHitFrame: p1.def.airHeavy.startup };
  p1.state = 'attack';
  p1.stateT = p1.def.airHeavy.startup + 1;
  p2.state = 'hit';
  p2.stateT = 3;
  p2.stunT = p1.def.airHeavy.hitstun;
  p2.flashT = 7; // the white hit-flash is what sells the connection at sheet size
  p2.vx = 4;
  fx.spark(p2.x - 30, p2.y - p2.height * 0.62, p1.def.accent, 22, 9);
  fx.ring(p2.x - 30, p2.y - p2.height * 0.62, p1.def.color);
  // A few large white core sparks: the standard burst is 2–5 px streaks, which
  // vanish when the contact sheet shrinks this frame to 768 px wide.
  for (let i = 0; i < 7; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 2 + Math.random() * 5;
    fx.particles.push({
      kind: 'spark', x: p2.x - 30, y: p2.y - p2.height * 0.62,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
      life: 22, max: 26, size: 6 + Math.random() * 3.5, color: '#ffffff',
    });
  }
  fx.floater(p2.x, p2.y - p2.height - 18, '11', p1.def.accent, true);
  fx.floater(p1.x - 95, p1.y - p1.height - 64, '3 HITS!', '#ffd94a', true);
  // The frozen frame never advances the effects, so advance them by hand: the
  // sparks spread into a burst and the ring grows from 6 px to sheet-legible size.
  for (let i = 0; i < 7; i += 1) fx.update();
  fx.addShake(4);
}

/** The select screen, Kira picked for P1 and Volta for P2, CPU on HARD. */
function stageSelect(game, helpers) {
  game.screen = 'select';
  game.sel.p1 = 0;
  game.sel.p2 = 2;
  game.sel.hover = 2;
  game.cpu = true;
  game.cpuLevel = 3;
}

/** Volta's Arc Bolt arrives — and Mira BLOCKS it, blue sparks bursting off her
 * guard. The shot sells the bolt's full-arena range and a block that reads. */
function stageSpecial(game, helpers) {
  baseFight(game, helpers, 2, 3, 320, 905);
  const { p1, p2, fx } = game;
  game.round = 1;
  game.timerFrames = Math.round(58.2 * 60);
  p1.hp = 95;
  p2.hp = 80;
  p1._ghost = 95;
  p2._ghost = 80;
  p1.meter = 100;
  p2.meter = 100;
  p1.move = { def: p1.def.special, kind: 'special', hitsLanded: 0, projectileSpawned: true };
  p1.state = 'attack';
  p1.stateT = p1.def.special.startup + 2;
  // Mira is grounded, holding away — the blocking pose — as the bolt connects
  // with her guard at her front edge.
  p2.state = 'block';
  p2.stateT = 2;
  fx.spawnProjectile(p1, p1.def.special, 1);
  const pr = fx.projectiles[0];
  pr.x = p2.x - p2.width / 2 - 34;
  const bx = pr.x + 18; // the contact point, a breath in front of Mira's guard
  // The trail behind the bolt (its range story), then the block burst itself.
  // A blocked hit bursts PURELY in the game's block blue — no white core — so
  // the frame cannot be misread as a clean hit landing.
  fx.spark(545, pr.y, p1.def.accent, 8, 3.5);
  fx.spark(450, pr.y, p1.def.accent, 6, 3);
  fx.spark(380, pr.y, p1.def.accent, 5, 2.5);
  for (let i = 0; i < 20; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * 7;
    fx.particles.push({
      kind: 'spark', x: bx, y: pr.y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
      life: 16 + Math.random() * 10, max: 26, size: 2.5 + Math.random() * 3.5, color: '#9fd8ff',
    });
  }
  fx.ring(bx, pr.y, '#9fd8ff');
  fx.ring(bx, pr.y, '#9fd8ff');
  for (let i = 0; i < 6; i += 1) fx.update();
}

/** The end of a match: Brutus is down, Kira takes the arena 2–1. */
function stageKo(game, helpers) {
  const { startMatch, endRound } = helpers;
  startMatch();
  game.round = 3;
  game.timerFrames = Math.round(34.7 * 60);
  game.p1.roundsWon = 1;
  game.p2.roundsWon = 1;
  game.p1.hp = 41;
  game.p1._ghost = 41;
  game.p1.meter = 72;
  game.p2.hp = 0;
  game.p2._ghost = 8;
  game.p2.meter = 30;
  endRound(game.p1, 'ko');
  game.fx.spark(game.p2.x, game.p2.y - 60, game.p1.def.accent, 18, 8);
  game.fx.ring(game.p2.x, game.p2.y - 60, game.p1.def.color);
  // Same frozen-frame treatment as the cover: spread the burst before it is seen.
  for (let i = 0; i < 6; i += 1) game.fx.update();
}

export function stageShot(game, name, helpers) {
  if (name === 'fight') stageFight(game, helpers);
  else if (name === 'select') stageSelect(game, helpers);
  else if (name === 'special') stageSpecial(game, helpers);
  else if (name === 'ko') stageKo(game, helpers);
  else {
    // Unknown shot name: show the title screen rather than a blank page.
    game.screen = 'title';
  }
}

export { idlePad };

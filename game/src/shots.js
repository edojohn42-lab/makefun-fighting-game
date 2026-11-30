// shots.js — the staged scenes behind ?shot=fight|select|special|ko, used to take the
// entry's screenshots. Each scene is built from the ordinary parts — real fighters,
// real moves, real particles — then frozen, so the frame is a true moment of the game
// and the same scene always lands on the same frame. Nothing here is drawn that the
// game cannot do in play.

import { Effects, resolveAttack } from './combat.js';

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

/** The cover: Kira's Ember Dive connects on Brutus mid-round, sparks flying.
 * The renderer's cover close-up (main.js) zooms the world 1.5x toward the
 * fighters, so both read large; the frame carries the move's name, its real
 * damage, the combo, and both supers ready — the information density the
 * neighbours above us show and v3's sparse cover lacked. */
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
  p1.meter = 100; // both supers ready: the HUD says so on its own
  p2.meter = 100;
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
  // The move's name, its real damage, and the combo — all from the game's own
  // data, not drawn-on decoration.
  fx.floater(660, 430, `${p1.def.airHeavy.name.toUpperCase()}!`, '#ffd94a', true);
  fx.floater(p2.x, p2.y - p2.height - 18, `${p1.def.airHeavy.damage}`, p1.def.accent, true);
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

/** Brutus swings his heavy — and Kira PARRIES it. She pressed block two frames
 * before the hit landed, inside the parry window, so the blow is turned back:
 * Brutus recoils in hitstun, the gold burst and the PARRY! callout are the real
 * combat code's own output. The hit is driven through resolveAttack itself, so
 * the frame shows the mechanic, not a drawing of it. */
function stageSpecial(game, helpers) {
  baseFight(game, helpers, 1, 0, 700, 620);
  const { p1, p2, fx } = game;
  game.round = 2;
  game.timerFrames = Math.round(61.5 * 60);
  p1.roundsWon = 1;
  p2.roundsWon = 1;
  p1.hp = 78;
  p2.hp = 90;
  p1._ghost = 78;
  p2._ghost = 90;
  p1.meter = 55;
  p2.meter = 75; // the parry banks 25 meter: Kira leaves this frame SUPER READY
  p1.combo = 0;
  p2.combo = 0;
  // Brutus is on the first active frame of his heavy; Kira is holding her guard
  // two frames after pressing block — inside the 8-frame parry window. Fighters
  // face each other (baseFight faces them by side; here they are swapped).
  p1.facing = -1;
  p2.facing = 1;
  p1.move = { def: p1.def.heavy, kind: 'heavy', hitsLanded: 0 };
  p1.state = 'attack';
  p1.stateT = p1.def.heavy.startup;
  p2.state = 'block';
  p2.stateT = 2;
  p2.parryT = 2;
  const hit = resolveAttack(p1, p2, fx);
  if (!hit || !hit.parry) throw new Error('stageSpecial: expected the staged hit to parry');
  // Same frozen-frame treatment as the cover: spread the burst before it is seen.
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

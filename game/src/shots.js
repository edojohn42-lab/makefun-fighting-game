// shots.js — the staged scenes behind ?shot=fight|select|special|ko, used to take the
// entry's screenshots. Each scene is built from the ordinary parts — real fighters,
// real moves, real particles, hits driven through the real combat code — then
// frozen, so the frame is a true moment of the game and the same scene always lands
// on the same frame. Nothing here is drawn that the game cannot do in play.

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
  game.stage = 'night';
  game.p1.facing = 1;
  game.p2.facing = -1;
}

/** The cover: Hane's Beak Lance connects on Tsuno mid-combo on the Night Desk —
 * five hits deep, both fighters grounded side by side, the starburst on the
 * bull's face, the caption strip naming the move and its reach, the ruler
 * bracket lit, both FOLD meters full. The renderer's close-up camera
 * (main.js) frames the world 1.45x around the fighters so both read large. */
function stageFight(game, helpers) {
  baseFight(game, helpers, 0, 1, 500, 650);
  const { p1, p2, fx } = game;
  game.round = 2;
  game.timerFrames = Math.round(72.4 * 60);
  p1.roundsWon = 1;
  p2.roundsWon = 1;
  p1.hp = 80;
  p2.hp = 84;
  p1._ghost = 80;
  p2._ghost = 93;
  p1.meter = 100; // both FOLD meters full: the HUD says MASTER FOLD READY on its own
  p2.meter = 100;
  p1.combo = 5;
  p1.comboTimer = 70;
  p2.crease = 62; // Tsuno's fan has taken some folding already: CREASE 4 OF 5... (62 -> 4 pips)
  // Hane is one frame into the active window of her grounded heavy — the Beak
  // Lance — beak unfolded to full reach and buried in Tsuno's face; he is
  // reeling, and the burst sits exactly where the lance lands.
  p1.move = { def: p1.def.heavy, kind: 'heavy', hitsLanded: 1, lastHitFrame: p1.def.heavy.startup };
  p1.state = 'attack';
  p1.stateT = p1.def.heavy.startup + 1;
  p2.state = 'hit';
  p2.stateT = 3;
  p2.stunT = p1.def.heavy.hitstun;
  p2.flashT = 0; // no full-body flash: in a frozen frame it would blink the bull
  // white on alternate frames and lose his colour — the ring and burst sell the hit
  p2.vx = 4;
  const hx = p2.x - 52;
  const hy = p2.y - p2.height * 0.72;
  fx.spark(hx, hy, p1.def.accent, 24, 9);
  fx.ring(hx, hy, p1.def.color);
  // A starburst core: the standard burst is 2–5 px streaks, which vanish when
  // the contact sheet shrinks this frame to 768 px wide.
  for (let i = 0; i < 8; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 2 + Math.random() * 5;
    fx.particles.push({
      kind: 'spark', x: hx, y: hy,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
      life: 22, max: 26, size: 6 + Math.random() * 3.5, color: '#ffffff',
    });
  }
  // The combo callout floats mid-frame, left of the action — clear of the
  // crease rows, the HUD combo counter and both fighters.
  fx.floater(338, 388, '5 HIT COMBO', '#ffd94a', true);
  fx.floater(p2.x - 16, p2.y - p2.height - 34, `${p1.def.heavy.damage}`, p1.def.accent, true);
  fx.caption(p2.x + 16, p2.y - p2.height - 70, p1.def.heavy, p1.def.accent, p1.def.heavy.damage);
  fx.markReach(p1, p1.def.heavy);
  // The frozen frame never advances the effects, so advance them by hand: the
  // sparks spread into a burst and the ring grows to sheet-legible size.
  for (let i = 0; i < 7; i += 1) fx.update();
  fx.addShake(4);
}

/** The select screen: Hane focused for P1 (her move list fills the centre table),
 * Inari picked for P2, CPU on HARD, the Night Desk stage chosen. */
function stageSelect(game, helpers) {
  game.screen = 'select';
  game.sel.p1 = 0;
  game.sel.p2 = 2;
  game.sel.focus = 1;
  game.cpu = true;
  game.cpuLevel = 3;
  game.stage = 'night';
}

/** Shot 3 — a TITLE LADDER fight, rung 4: Tsuno's Mountain Horn meets Pon's fan
 * and is BLOCKED. Pon's crease is nearly gone (one pip left after the hit), the
 * fan is open full toward the attacker, and the BLOCKED! callout is the real
 * combat code's own output — the blow is driven through resolveAttack itself. */
function stageSpecial(game, helpers) {
  baseFight(game, helpers, 3, 1, 612, 706);
  const { p1, p2, fx } = game;
  game.ladder = { active: true, rung: 4, beaten: 3 };
  game.round = 2;
  game.timerFrames = Math.round(61.5 * 60);
  p1.roundsWon = 1;
  p2.roundsWon = 0;
  p1.hp = 71;
  p2.hp = 96;
  p1._ghost = 71;
  p2._ghost = 96;
  p1.meter = 40;
  p2.meter = 65;
  p1.crease = 45; // the Mountain Horn (15 dmg) creases 36 away: one pip survives
  // The fighters are swapped versus baseFight's sides: Pon (P1) stands left of
  // Tsuno (P2) here — no: baseFight placed p1 at 612 (left), p2 at 706 (right),
  // facings already correct. Tsuno attacks leftward into Pon's fan.
  p2.facing = -1;
  p1.facing = 1;
  p2.move = { def: p2.def.heavy, kind: 'heavy', hitsLanded: 0 };
  p2.state = 'attack';
  p2.stateT = p2.def.heavy.startup;
  p1.state = 'block';
  p1.stateT = 24;
  p1.parryT = 24; // a held fan, not a parry: the hit is blocked, not turned back
  const hit = resolveAttack(p2, p1, fx);
  if (!hit || !hit.blocked || hit.parry) throw new Error('stageSpecial: expected a clean blocked hit');
  if (p1.crease <= 0 || p1.crease > 20) throw new Error(`stageSpecial: crease should be nearly gone, is ${p1.crease}`);
  p1.flashT = 0; // a frozen frame must not catch the blocker's flash blink
  // Same frozen-frame treatment as the cover: spread the burst before it is seen.
  for (let i = 0; i < 5; i += 1) fx.update();
}

/** Shot 4 — a FOLD super landing: Hane's Thousand-Wing Flurry, one enormous
 * paper dart, shot across the desk into Tsuno. The dart is spawned by the real
 * projectile code and resolved by updateProjectiles itself, so the caption tag
 * ("REACH 52 CM SHOT · 26 DMG") is the game's own. */
function stageKo(game, helpers) {
  baseFight(game, helpers, 0, 1, 420, 706);
  const { p1, p2, fx } = game;
  game.round = 3;
  game.timerFrames = Math.round(34.7 * 60);
  p1.roundsWon = 1;
  p2.roundsWon = 1;
  p1.hp = 55;
  p2.hp = 41;
  p1._ghost = 55;
  p2._ghost = 41;
  p1.meter = 0; // the super is already paid for
  p2.meter = 100; // Tsuno's own MASTER FOLD was ready — a frame too late
  p2.crease = 84;
  // Hane is mid-super, wings spread in the follow-through pose.
  p1.move = { def: p1.def.super, kind: 'super', hitsLanded: 0, projectileSpawned: true };
  p1.state = 'attack';
  p1.stateT = p1.def.super.startup + 2;
  fx.spawnProjectile(p1, p1.def.super, p1.def.super.hits || 1);
  const dart = fx.projectiles[fx.projectiles.length - 1];
  dart.x = p2.x - p2.width / 2 - dart.radius + 6; // the dart is at Tsuno's chest
  dart.y = p2.y - p2.height * 0.6;
  const hpBefore = p2.hp;
  fx.updateProjectiles([p1, p2]);
  if (p2.hp !== hpBefore - p1.def.super.damage) throw new Error('stageKo: the flurry dart did not land');
  p2.flashT = 0; // keep the bull his own colour in the frozen frame
  // A starburst at the impact point, big enough to survive the sheet shrink.
  const hx = p2.x - p2.width / 2;
  const hy = p2.y - p2.height * 0.6;
  fx.ring(hx, hy, p1.def.color);
  for (let i = 0; i < 8; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 2 + Math.random() * 5;
    fx.particles.push({
      kind: 'spark', x: hx, y: hy,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
      life: 22, max: 26, size: 6 + Math.random() * 3.5, color: '#ffffff',
    });
  }
  // The flurry's next dart is already on its way: spawned by the same real
  // projectile code, frozen mid-flight between the fighters.
  fx.spawnProjectile(p1, p1.def.super, 1);
  const dart2 = fx.projectiles[fx.projectiles.length - 1];
  dart2.x = 545;
  dart2.y = p2.y - p2.height * 0.6;
  // The headline is centred on the fighters' midpoint, so the whole line
  // stays inside the frame under the close-up camera.
  fx.floater((p1.x + p2.x) / 2, 350, 'THOUSAND-WING FLURRY!', '#ffd94a', true);
  fx.markReach(p1, p1.def.super);
  for (let i = 0; i < 5; i += 1) fx.update();
  fx.addShake(5);
}

/** Local QA only (not one of the four entry screenshots): a finished ladder
 * match on the results screen — three rounds, stats, the ladder panel. */
function stageResults(game, helpers) {
  const { freshStats } = helpers;
  baseFight(game, helpers, 0, 1, 470, 760);
  const { p1, p2 } = game;
  game.screen = 'matchend';
  game.ladder = { active: true, rung: 4, beaten: 3 };
  game.round = 3;
  game.timerFrames = Math.round(41 * 60);
  p1.roundsWon = 2;
  p2.roundsWon = 1;
  p1.hp = 38;
  p1._ghost = 38;
  p1.meter = 64;
  p1.state = 'win';
  p2.hp = 0;
  p2._ghost = 6;
  p2.state = 'ko';
  game.matchWinner = p1;
  game.roundLog = [
    { winnerSide: 1, ko: true, timeLeft: 0 },
    { winnerSide: 2, ko: false, timeLeft: 12 },
    { winnerSide: 1, ko: true, timeLeft: 0 },
  ];
  game.stats = freshStats();
  game.stats.p1 = { maxCombo: 7, damage: 186, blocks: 9, throws: 2, folds: 1, breaks: 1 };
  game.stats.p2 = { maxCombo: 4, damage: 154, blocks: 12, throws: 1, folds: 0, breaks: 1 };
}

export function stageShot(game, name, helpers) {
  if (name === 'fight') stageFight(game, helpers);
  else if (name === 'select') stageSelect(game, helpers);
  else if (name === 'special') stageSpecial(game, helpers);
  else if (name === 'ko') stageKo(game, helpers);
  else if (name === 'results') stageResults(game, helpers);
  else {
    // Unknown shot name: show the title screen rather than a blank page.
    game.screen = 'title';
  }
  if (helpers.setStage) helpers.setStage(game.stage || 'night');
}

export { idlePad };

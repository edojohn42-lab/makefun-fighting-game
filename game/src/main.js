// main.js — Paper Clash's spine: the screens, the round flow, the frame loop, the
// title ladder. It owns the two fighters, the clock, the match stats and the
// banners, and asks fighter.js, combat.js and render.js to do their own jobs. A
// `?shot=` query hands the scene to shots.js, which stages one frozen frame for
// screenshots.

import { ARENA, FIGHTERS, FIGHTER_BY_ID, LADDER, MATCH } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Fighter } from './fighter.js';
import { Effects, resolveAttack, spawnMoveEffects } from './combat.js';
import {
  drawStage, drawFighter, drawProjectiles, drawParticles, drawCaptions, drawScreenRuler,
  drawReachBracketScreen, drawHUD, drawBanner, drawTitle, drawHowTo, drawSelect, drawPause,
  drawLadderScreen, drawResults, setStage,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input();
const sound = new SoundBank();

const game = {
  screen: 'title', // title | howto | select | ladder | fight | matchend
  paused: false,
  cpu: false,
  cpuLevel: 0, // 0 = P2 human, 1 easy, 2 normal, 3 hard (C cycles on the select screen)
  stage: 'night', // 'night' | 'window' (T cycles on the select screen)
  phase: 'intro', // intro | fight | roundEnd (inside screen 'fight')
  phaseT: 0,
  round: 1,
  timerFrames: MATCH.roundTime * 60,
  p1: null,
  p2: null,
  fx: new Effects(),
  banner: null, // { line1, line2, color, t, dur }
  matchWinner: null,
  roundWinner: null,
  ladder: null, // { active, rung, beaten } while climbing the title ladder
  roundLog: [], // { winnerSide, ko, timeLeft } per finished round, for the results screen
  stats: null, // per-player match stats for the results screen
  sel: { p1: 0, p2: 1, focus: 1, hoverFight: false, hoverLadder: false },
  frame: 0,
  frozen: false, // shot mode: render one staged frame, never advance
  shotName: null,
};

function freshStats() {
  return {
    p1: { maxCombo: 0, damage: 0, blocks: 0, throws: 0, folds: 0, breaks: 0 },
    p2: { maxCombo: 0, damage: 0, blocks: 0, throws: 0, folds: 0, breaks: 0 },
  };
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function showBanner(line1, line2, color, dur = 90) {
  game.banner = { line1, line2, color: color || '#ffffff', t: 0, dur };
}

function startMatch() {
  const d1 = FIGHTERS[game.sel.p1];
  const d2 = FIGHTERS[game.sel.p2];
  game.p1 = new Fighter(d1, 1, 380);
  game.p2 = new Fighter(d2, 2, 900);
  game.p2.isCPU = game.cpu;
  game.p2.aiLevel = game.cpuLevel || 2;
  game.round = 1;
  game.screen = 'fight';
  game.paused = false;
  game.matchWinner = null;
  game.roundLog = [];
  game.stats = freshStats();
  game.fx = new Effects();
  startRound();
  sound.ensure(); // startMatch only runs from a key press or click, a real gesture
  sound.startMusic();
  announce(`${d1.name} versus ${d2.name}. Round 1. Fight!`);
}

// One rung of the title ladder: your fighter (P1) against the rung's CPU rival.
function startLadderMatch() {
  const rung = LADDER[game.ladder.rung - 1];
  const d1 = FIGHTERS[game.sel.p1];
  const d2 = FIGHTER_BY_ID[rung.foe];
  game.sel.p2 = FIGHTERS.indexOf(d2);
  game.p1 = new Fighter(d1, 1, 380);
  game.p2 = new Fighter(d2, 2, 900);
  game.p2.isCPU = true;
  game.p2.aiLevel = rung.level;
  game.round = 1;
  game.screen = 'fight';
  game.paused = false;
  game.matchWinner = null;
  game.roundLog = [];
  game.stats = freshStats();
  game.fx = new Effects();
  startRound();
  sound.ensure();
  sound.startMusic();
  announce(`Title ladder, rung ${game.ladder.rung} of 7. ${d1.name} versus ${d2.name}.`);
}

function startLadder() {
  game.ladder = { active: true, rung: 1, beaten: 0 };
  game.screen = 'ladder';
  sound.ensure();
  announce('The title ladder. Seven rungs to the paper crown.');
}

function startRound() {
  game.p1.resetRound(380);
  game.p2.resetRound(900);
  game.fx.projectiles = [];
  game.fx.particles = [];
  game.fx.floaters = [];
  game.timerFrames = MATCH.roundTime * 60;
  game.phase = 'intro';
  game.phaseT = 0;
  game._prevHp = { p1: game.p1.maxHp, p2: game.p2.maxHp };
  showBanner(`ROUND ${game.round}`, `${game.p1.def.name} vs ${game.p2.def.name}`, '#ffffff', 110);
  sound.roundCall();
}

function endRound(winner, reason) {
  const loser = winner === game.p1 ? game.p2 : game.p1;
  game.roundWinner = winner;
  game.roundLog.push({
    winnerSide: winner.side,
    ko: reason === 'ko',
    timeLeft: Math.max(0, Math.ceil(game.timerFrames / 60)),
  });
  winner.roundsWon += 1;
  winner.state = 'win';
  winner.stateT = 0;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.hp = Math.max(0, loser.hp);
  game.phase = 'roundEnd';
  game.phaseT = 0;
  game.fx.flash = 10;
  game.fx.addShake(10);
  // The KO moment gets the full treatment: a held breath of hitstop, then the
  // world resumes at half speed while the loser settles.
  game.fx.hitstop = 11;
  game.fx.slowmo = 26;
  showBanner(reason === 'time' ? 'TIME UP!' : 'K.O.!', `${winner.def.name} takes round ${game.round}`, winner.def.color, 150);
  sound.ko();
  announce(`${winner.def.name} wins round ${game.round}.`);
}

function endMatch() {
  game.matchWinner = game.p1.roundsWon > game.p2.roundsWon ? game.p1 : game.p2;
  game.phaseT = 0;
  sound.stopMusic();
  sound.winJingle();
  announce(`${game.matchWinner.def.name} wins the match ${game.p1.roundsWon} to ${game.p2.roundsWon}.`);
  if (game.ladder && game.ladder.active && game.matchWinner === game.p1 && game.ladder.rung < 7) {
    // A rung folded, more to climb: the ladder screen, not the results screen.
    game.ladder.beaten = game.ladder.rung;
    game.ladder.rung += 1;
    game.screen = 'ladder';
    return;
  }
  if (game.ladder && game.ladder.active && game.matchWinner === game.p1) {
    game.ladder.beaten = 7; // the crown rung: champion
  }
  game.screen = 'matchend';
}

function quitToMenu() {
  game.screen = 'title';
  game.paused = false;
  game.p1 = null;
  game.p2 = null;
  game.matchWinner = null;
  game.ladder = null;
  sound.stopMusic();
}

// --- per-frame fight update ---
function updateFight() {
  const { p1, p2, fx } = game;
  game.phaseT += 1;

  // Slow motion (armed by a KO) runs the world at half speed for its duration.
  if (fx.slowmo > 0) {
    fx.slowmo -= 1;
    if (game.frame % 2 === 0) return;
  }

  // Hitstop freezes the fighters for a few frames after a heavy hit: the punch
  // lands, the world holds its breath, then the fight resumes.
  if (fx.hitstop > 0) {
    fx.hitstop -= 1;
    return;
  }

  if (game.phase === 'intro') {
    if (game.phaseT === 62) {
      showBanner('FIGHT!', '', '#ffd94a', 45);
      sound.fightCall();
    }
    if (game.phaseT >= 105) {
      game.phase = 'fight';
      game.phaseT = 0;
      game.banner = null;
    }
    // Fighters idle through the intro; keep them facing each other.
    p1.update({ left: false, right: false, up: false, down: false, toward: false, away: false, block: false, crouch: false, light: false, heavy: false, special: false, super: false, jumpPressed: false, dash: 0 }, p2, fxHooks);
    p2.update({ left: false, right: false, up: false, down: false, toward: false, away: false, block: false, crouch: false, light: false, heavy: false, special: false, super: false, jumpPressed: false, dash: 0 }, p1, fxHooks);
    fx.update();
    return;
  }

  if (game.phase === 'roundEnd') {
    fx.update();
    p1.update(IDLE_PAD, p2, fxHooks);
    p2.update(IDLE_PAD, p1, fxHooks);
    if (game.phaseT >= 170) {
      if (p1.roundsWon >= MATCH.roundsToWin || p2.roundsWon >= MATCH.roundsToWin) endMatch();
      else {
        game.round += 1;
        startRound();
      }
    }
    return;
  }

  // Phase 'fight': the clock runs, the pads are live.
  game.timerFrames -= 1;
  // The last ten seconds tick aloud, faster in the final three.
  if (game.timerFrames > 0 && game.timerFrames % 60 === 0) {
    const secsLeft = game.timerFrames / 60;
    if (secsLeft <= 10) sound.countdownTick(secsLeft <= 3);
  }
  const pad1 = input.pad(1, p1.facing);
  const pad2 = p2.isCPU ? p2.aiPad(p1, game.frame) : input.pad(2, p2.facing);
  foldBuffers(p1, pad1, 1);
  foldBuffers(p2, pad2, 2);
  p1.update(pad1, p2, fxHooks);
  p2.update(pad2, p1, fxHooks);

  // Attacks, specials and projectiles.
  spawnMoveEffects(p1, fx);
  spawnMoveEffects(p2, fx);
  const hit1 = resolveAttack(p1, p2, fx);
  const hit2 = resolveAttack(p2, p1, fx);
  for (const hit of [hit1, hit2]) {
    if (!hit) continue;
    if (hit.parry) sound.parry();
    else if (hit.blocked) sound.blockHit();
    else if (hit.move.damage >= 10) sound.heavyHit();
    else sound.lightHit();
    if (hit.creaseBreak) sound.creaseBreak();
    // Match stats for the results screen: blocks, throws and guard breaks come
    // from the hit events themselves.
    if (game.stats) {
      const atkKey = hit.attacker === p1 ? 'p1' : 'p2';
      const defKey = hit.attacker === p1 ? 'p2' : 'p1';
      if (hit.blocked) game.stats[defKey].blocks += 1;
      if (hit.move.kind === 'throw' && !hit.parry) game.stats[atkKey].throws += 1;
      if (hit.creaseBreak) game.stats[atkKey].breaks += 1;
    }
  }
  // A swing whose active window closes on empty air whooshes, once per move.
  for (const f of [p1, p2]) {
    if (f.state === 'attack' && f.move && !f.move.whooshed
      && f.stateT >= f.move.def.startup + f.move.def.active && f.move.hitsLanded === 0) {
      f.move.whooshed = true;
      sound.whoosh();
    }
  }
  fx.updateProjectiles([p1, p2]);
  fx.update();

  // Damage and best combo, measured from the health bars themselves so darts,
  // tornadoes and parry ripostes all count exactly once.
  if (game.stats && game._prevHp) {
    game.stats.p1.damage += Math.max(0, game._prevHp.p2 - p2.hp);
    game.stats.p2.damage += Math.max(0, game._prevHp.p1 - p1.hp);
    game.stats.p1.maxCombo = Math.max(game.stats.p1.maxCombo, p1.combo);
    game.stats.p2.maxCombo = Math.max(game.stats.p2.maxCombo, p2.combo);
  }
  game._prevHp = { p1: p1.hp, p2: p2.hp };

  // Ghost health bars drain toward real health.
  for (const f of [p1, p2]) {
    if (f._ghost === undefined) f._ghost = f.hp;
    f._ghost += (f.hp - f._ghost) * 0.06;
    if (Math.abs(f._ghost - f.hp) < 0.5) f._ghost = f.hp;
  }

  // A round ends on a KO or on the clock.
  if (p1.hp <= 0 && p2.hp <= 0) endRound(p1.x < p2.x ? p1 : p2, 'ko'); // double KO: the one still standing further left takes it
  else if (p1.hp <= 0) endRound(p2, 'ko');
  else if (p2.hp <= 0) endRound(p1, 'ko');
  else if (game.timerFrames <= 0) {
    if (p1.hp === p2.hp) {
      // A drawn round is replayed: nobody scores, the round starts over.
      game.round += 1;
      startRound();
    } else {
      endRound(p1.hp > p2.hp ? p1 : p2, 'time');
    }
  }
}

// Buffered attacks: a button pressed while busy comes out the moment the fighter
// is free, for up to 10 frames.
function foldBuffers(f, pad, player) {
  if (f.busy) return;
  if (!pad.light && input.buffered(player, 'light')) pad.light = true;
  if (!pad.heavy && input.buffered(player, 'heavy')) pad.heavy = true;
  if (!pad.special && input.buffered(player, 'special')) pad.special = true;
  if (!pad.super && input.buffered(player, 'super')) pad.super = true;
}

const IDLE_PAD = {
  left: false, right: false, up: false, down: false, toward: false, away: false,
  block: false, crouch: false, light: false, heavy: false, special: false,
  super: false, jumpPressed: false, dash: 0,
};

// Hooks the fighters call for sounds and effects.
const fxHooks = {
  onJump(f) { sound.jump(); },
  onDash(f) { sound.dash(); game.fx.dust(f.x, ARENA.groundY, 5); },
  onLand(f) { game.fx.dust(f.x, ARENA.groundY, 8); game.fx.addShake(2); },
  onSpecial(f) { sound.special(); },
  onSuper(f) {
    sound.super();
    game.fx.flash = 6;
    if (game.stats) game.stats[f === game.p1 ? 'p1' : 'p2'].folds += 1;
  },
  // A strike goes live: light its reach bracket on the ruler.
  onAttackActive(f) { game.fx.markReach(f, f.move.def); },
};

// --- menu input ---
function pointIn(mx, my, r) {
  return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
}

function updateMenus() {
  const { mouse } = input;
  const clicked = input.consumeClick();
  const enter = input.wasPressed('Enter');
  if (input.wasPressed('m')) {
    const muted = sound.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  // Audio may only start after a real gesture; create the context on the first
  // key press or click, never on page load, so the browser never warns.
  if (input.pressed.size > 0 || clicked) sound.ensure();

  if (game.screen === 'title') {
    const startR = { x: 490, y: 414, w: 300, h: 58 };
    const ladderR = { x: 490, y: 484, w: 300, h: 54 };
    const howR = { x: 490, y: 550, w: 300, h: 50 };
    game._hoverTitle = {
      start: pointIn(mouse.x, mouse.y, startR),
      ladder: pointIn(mouse.x, mouse.y, ladderR),
      how: pointIn(mouse.x, mouse.y, howR),
    };
    if ((clicked && game._hoverTitle.start) || enter) {
      sound.uiPick();
      game.screen = 'select';
    } else if (clicked && game._hoverTitle.ladder) {
      sound.uiPick();
      game.screen = 'select'; // pick your fighter first; the ladder starts there
      game._ladderIntent = true;
    } else if (clicked && game._hoverTitle.how) {
      sound.uiPick();
      game.screen = 'howto';
    }
  } else if (game.screen === 'howto') {
    const backR = { x: 490, y: 640, w: 300, h: 48 };
    game._hoverBack = pointIn(mouse.x, mouse.y, backR);
    if ((clicked && game._hoverBack) || input.wasPressed('Escape')) {
      sound.uiPick();
      game.screen = 'title';
    }
  } else if (game.screen === 'select') {
    // Roster chips inside each fighter panel pick for that side.
    for (let i = 0; i < FIGHTERS.length; i += 1) {
      if (clicked && pointIn(mouse.x, mouse.y, { x: 20 + 14 + i * 80, y: 66 + 434, w: 72, h: 36 })) {
        game.sel.p1 = i;
        game.sel.focus = 1;
        sound.uiMove();
      }
      if (clicked && pointIn(mouse.x, mouse.y, { x: 920 + 14 + i * 80, y: 66 + 434, w: 72, h: 36 })) {
        game.sel.p2 = i;
        game.sel.focus = 2;
        sound.uiMove();
      }
    }
    if (input.wasPressed('a')) { game.sel.p1 = (game.sel.p1 + FIGHTERS.length - 1) % FIGHTERS.length; game.sel.focus = 1; sound.uiMove(); }
    if (input.wasPressed('d')) { game.sel.p1 = (game.sel.p1 + 1) % FIGHTERS.length; game.sel.focus = 1; sound.uiMove(); }
    if (input.wasPressed('ArrowLeft')) { game.sel.p2 = (game.sel.p2 + FIGHTERS.length - 1) % FIGHTERS.length; game.sel.focus = 2; sound.uiMove(); }
    if (input.wasPressed('ArrowRight')) { game.sel.p2 = (game.sel.p2 + 1) % FIGHTERS.length; game.sel.focus = 2; sound.uiMove(); }
    if (input.wasPressed('c')) {
      game.cpuLevel = (game.cpuLevel + 1) % 4; // human → easy → normal → hard → human
      game.cpu = game.cpuLevel > 0;
      sound.uiPick();
    }
    if (input.wasPressed('t')) {
      game.stage = game.stage === 'night' ? 'window' : 'night';
      sound.uiPick();
    }
    if (clicked) {
      for (let i = 0; i < 2; i += 1) {
        if (pointIn(mouse.x, mouse.y, { x: 416 + i * 216, y: 556, w: 200, h: 36 })) {
          game.stage = i === 0 ? 'night' : 'window';
          sound.uiPick();
        }
      }
    }
    if (input.wasPressed('Escape')) { game.screen = 'title'; game._ladderIntent = false; }
    const fightR = { x: 376, y: 630, w: 250, h: 50 };
    const ladderR = { x: 654, y: 630, w: 250, h: 50 };
    game.sel.hoverFight = pointIn(mouse.x, mouse.y, fightR);
    game.sel.hoverLadder = pointIn(mouse.x, mouse.y, ladderR);
    if ((clicked && game.sel.hoverFight) || (enter && !game._ladderIntent)) {
      sound.uiPick();
      startMatch();
    } else if ((clicked && game.sel.hoverLadder) || (enter && game._ladderIntent) || input.wasPressed('l')) {
      sound.uiPick();
      game._ladderIntent = false;
      startLadder();
    }
  } else if (game.screen === 'ladder') {
    const nextR = { x: 490, y: 540, w: 300, h: 54 };
    game._hoverNext = pointIn(mouse.x, mouse.y, nextR);
    if ((clicked && game._hoverNext) || enter) {
      sound.uiPick();
      startLadderMatch();
    }
    if (input.wasPressed('Escape')) {
      game.ladder = null;
      game.screen = 'select';
    }
  } else if (game.screen === 'fight') {
    if (input.wasPressed('Escape') || input.wasPressed('p')) {
      game.paused = !game.paused;
      sound.uiPick();
    }
    if (game.paused) {
      const resR = { x: 490, y: 330, w: 300, h: 56 };
      const quitR = { x: 490, y: 400, w: 300, h: 56 };
      game._hoverResume = pointIn(mouse.x, mouse.y, resR);
      game._hoverQuit = pointIn(mouse.x, mouse.y, quitR);
      if ((clicked && game._hoverResume) || input.wasPressed('Enter')) game.paused = false;
      if (clicked && game._hoverQuit) quitToMenu();
    }
  } else if (game.screen === 'matchend') {
    const remR = { x: 180, y: 596, w: 260, h: 54 };
    const newR = { x: 510, y: 596, w: 260, h: 54 };
    const menR = { x: 840, y: 596, w: 260, h: 54 };
    game._hoverResults = {
      rematch: pointIn(mouse.x, mouse.y, remR),
      newFighters: pointIn(mouse.x, mouse.y, newR),
      menu: pointIn(mouse.x, mouse.y, menR),
    };
    if ((clicked && game._hoverResults.rematch) || enter) {
      sound.uiPick();
      if (game.ladder && game.ladder.active) {
        // Retry the rung that beat you — or, as champion, climb it all again.
        if (game.ladder.beaten >= 7) { game.ladder.rung = 1; game.ladder.beaten = 0; }
        startLadderMatch();
      } else {
        game.p1.fullReset(380);
        game.p2.fullReset(900);
        game.round = 1;
        game.roundLog = [];
        game.stats = freshStats();
        game.screen = 'fight';
        startRound();
        sound.startMusic();
      }
    }
    if (clicked && game._hoverResults.newFighters) {
      sound.uiPick();
      game.ladder = null;
      game.screen = 'select';
      sound.stopMusic();
    }
    if (clicked && game._hoverResults.menu) {
      sound.uiPick();
      quitToMenu();
    }
  }
}

// --- render ---
// The frozen screenshot frames use a close-up camera: the world scales 1.45x
// around the fighters' midpoint, with the ground line pinned at screen y 600,
// so both fighters read ~35% of the frame height and the action rides high in
// the frame. The ruler, reach bracket and move caption are drawn afterwards in
// screen space, so the camera can never crop or cover them.
const SHOT_SCALE = 1.45;
const SHOT_GROUND_Y = 600;
function render() {
  const t = game.frame;
  setStage(game.stage);
  const shotCam = game.frozen && (game.shotName === 'fight' || game.shotName === 'special' || game.shotName === 'ko') && game.p1 && game.p2;
  const camMidX = shotCam ? Math.max(440, Math.min(840, (game.p1.x + game.p2.x) / 2)) : 0;
  ctx.save();
  // KO slow motion comes with a slow punch-in: the camera leans toward the
  // midpoint between the fighters while the moment hangs.
  if (game.fx.slowmo > 0 && game.p1 && game.p2 && (game.screen === 'fight' || game.screen === 'matchend')) {
    const zoom = 1 + 0.035 * (game.fx.slowmo / 26);
    const cx = (game.p1.x + game.p2.x) / 2;
    const cy = 360;
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
  }
  if (game.fx.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.fx.shake, (Math.random() - 0.5) * game.fx.shake);
  }
  if (shotCam) {
    ctx.translate(ARENA.width / 2, SHOT_GROUND_Y);
    ctx.scale(SHOT_SCALE, SHOT_SCALE);
    ctx.translate(-camMidX, -ARENA.groundY);
  }
  // The fight view's ruler lives in screen space (drawn in the overlay pass);
  // every other screen keeps the world-space ruler on the stage.
  drawStage(ctx, t, game.screen !== 'fight');
  if (game.screen === 'title') {
    drawTitle(ctx, t, game._hoverTitle || {});
  } else if (game.screen === 'howto') {
    drawHowTo(ctx, game._hoverBack);
  } else if (game.screen === 'select') {
    drawSelect(ctx, game, t, game.sel);
  } else if (game.screen === 'ladder') {
    drawLadderScreen(ctx, game, t, game._hoverNext);
  } else if (game.screen === 'fight' || game.screen === 'matchend') {
    if (game.p1 && game.p2) {
      if (game.screen === 'matchend') drawReachBracketScreen(ctx, game.fx, null, ARENA.groundY);
      drawFighter(ctx, game.p2, t);
      drawFighter(ctx, game.p1, t);
      drawProjectiles(ctx, game.fx, t);
      drawParticles(ctx, game.fx);
      if (game.screen === 'matchend') drawCaptions(ctx, game.fx, ARENA.groundY);
    }
  }
  ctx.restore();
  // Overlays without the camera transforms: the screen-space ruler, the reach
  // bracket, the caption strip, the HUD, banners, pause and the results screen
  // always sit full-frame, even under the close-up or KO punch-in.
  if (game.screen === 'fight' && game.p1 && game.p2) {
    const groundScreenY = shotCam ? SHOT_GROUND_Y : ARENA.groundY;
    const mapX = shotCam ? (wx) => ARENA.width / 2 + (wx - camMidX) * SHOT_SCALE : null;
    drawScreenRuler(ctx, groundScreenY);
    drawReachBracketScreen(ctx, game.fx, mapX, groundScreenY);
    drawCaptions(ctx, game.fx, groundScreenY);
    drawHUD(ctx, { p1: game.p1, p2: game.p2, round: game.round, timer: game.timerFrames / 60, ladder: game.ladder }, t);
    if (game.banner) drawBanner(ctx, game.banner.line1, game.banner.line2, game.banner.color);
    if (game.paused) drawPause(ctx, game._hoverResume, game._hoverQuit);
  }
  // The results screen carries its own numbers — no HUD behind it.
  if (game.screen === 'matchend' && game.p1 && game.p2) {
    drawResults(ctx, game, t, game._hoverResults || {});
  }
  // Super flash: a white frame on the biggest moments.
  if (game.fx.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, game.fx.flash / 14)})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    game.fx.flash -= 1;
  }
}

// --- the loop ---
function frame() {
  game.frame += 1;
  if (game.banner) {
    game.banner.t += 1;
    if (game.banner.t >= game.banner.dur) game.banner = null;
  }
  if (!game.frozen) {
    updateMenus();
    if (game.screen === 'fight' && !game.paused) updateFight();
  }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// Shot mode: ?shot=fight|select|special|ko stages one frozen frame of the real game.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.shotName = shot;
  stageShot(game, shot, { startMatch, startRound, endRound, showBanner, Fighter, FIGHTERS, sound, setStage, freshStats });
  game.frozen = true;
}

requestAnimationFrame(frame);

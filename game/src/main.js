// main.js — Paper Clash game flow: title / select / versus / title ladder /
// combo trials, round and match rulings, camera, sound wiring and the
// ?shot= staging hook the screenshot harness drives. Combat maths lives in
// fighter.js + combat.js; every pixel lives in render.js.
import { ARENA, MATCH, FIGHTERS, FIGHTER_BY_ID, STAGES, LADDER, TRIAL_TYPES, isLocked } from './config.js';
import { Fighter } from './fighter.js';
import { Effects, resolveAttack, spawnMoveEffects } from './combat.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { createTrial, trialEvent } from './trials.js';
import { Renderer, UI } from './render.js';
import { stageShot } from './shots.js';

const IDLE = {
  left: false, right: false, up: false, down: false, toward: false, away: false,
  block: false, crouch: false, light: false, heavy: false, special: false,
  super: false, jumpPressed: false, dash: 0,
};
function freshStats() {
  const z = () => ({ maxCombo: 0, damage: 0, hits: 0, punishes: 0, blocks: 0, throws: 0, folds: 0, breaks: 0 });
  return { p1: z(), p2: z() };
}

class Game {
  constructor(canvas) {
    this.screen = 'title';
    this.phase = 'intro';
    this.phaseT = 0;
    this.frame = 0;
    this.stage = 'night';
    this.p1 = null;
    this.p2 = null;
    this.fx = new Effects();
    this.cam = { cx: 640, scale: 1 };
    this.sel = { p1: 0, p2: 1, focus: 1 };
    this.pat = { p1: 0, p2: 0 };
    this.cpu = false;
    this.cpuLevel = 0;
    this.ladder = { active: false, rung: 1, beaten: 0 };
    this.maxBeaten = 0;
    this.trial = null;
    this.trialFighter = 0;
    this.trialState = null;
    this.trialsCleared = new Set();
    this.stats = freshStats();
    this.h2h = {};
    this.training = false;
    this.pressLog = [];
    this.trainMove = null;
    this.roundLog = [];
    this.matchWinner = null;
    this.round = 1;
    this.timerFrames = MATCH.roundTime * 60;
    this.paused = false;
    this.hover = '';
    this.announce = '';
    this.announceT = 0;
    this.roundEndKind = 'ko';
    this.lastMatch = null;
    this.shotMode = false;
    this._lastScreen = '';
    this.input = new Input();
    this.sound = new SoundBank();
    this.renderer = new Renderer(canvas);
    this.fxHooks = {
      onJump: () => this.sound.jump(),
      onDash: (f) => {
        this.sound.dash();
        if (this.trial && f === this.p1) this.feedTrial({ type: 'dash' });
      },
      onLand: () => this.sound.dash(),
      onSpecial: () => this.sound.special(),
      onSuper: () => this.sound.super(),
      onAttackActive: () => this.sound.whoosh(),
    };
  }
  newFx() {
    const fx = new Effects();
    fx.onHit = (ev) => this.onHitEvent(ev);
    return fx;
  }
  // one combat event -> sounds, match stats, trial progress
  onHitEvent(ev) {
    if (ev.parry) this.sound.parry();
    else if (ev.creaseBreak) this.sound.creaseBreak();
    else if (ev.blocked) this.sound.blockHit();
    else if ((ev.damage || 0) >= 10) this.sound.heavyHit();
    else this.sound.lightHit();
    const aKey = ev.attacker === this.p1 ? 'p1' : 'p2';
    const dKey = aKey === 'p1' ? 'p2' : 'p1';
    if (ev.blocked) this.stats[dKey].blocks += 1;
    if (!ev.blocked && !ev.parry) {
      this.stats[aKey].damage += ev.damage || 0;
      this.stats[aKey].hits += 1;
      if (ev.punish) this.stats[aKey].punishes += 1;
      if (ev.creaseBreak) this.stats[aKey].breaks += 1;
      if (ev.move) {
        if (ev.projectile) {
          if (ev.move.kind === ev.attacker.def.super.id) this.stats[aKey].folds += 1;
        } else {
          if (ev.move.kind === 'throw') this.stats[aKey].throws += 1;
          if (ev.move === ev.attacker.def.super) this.stats[aKey].folds += 1;
        }
      }
    }
    if (this.trial && !this.trial.cleared && ev.attacker === this.p1) {
      if (ev.parry) this.feedTrial({ type: 'parry' });
      else if (!ev.blocked) this.feedTrial({ type: 'hit', move: ev.move, projectile: !!ev.projectile, defender: ev.defender });
    }
  }
  feedTrial(ev) {
    if (!this.trial || this.trial.cleared) return;
    if (trialEvent(this.trial, ev, this.frame) && this.trial.cleared) {
      this.trialsCleared.add(`${FIGHTERS[this.trialFighter].id}:${this.trial.typeIdx}`);
      this.sound.winJingle();
      this.phase = 'trialClear';
      this.phaseT = 0;
    }
  }
  // match / round flow ------------------------------------------------------
  startMatch(kind) {
    const p1Def = FIGHTERS[this.sel.p1];
    let p2Def, aiLevel = 0;
    if (kind === 'ladder') {
      const rung = LADDER[this.ladder.rung - 1];
      p2Def = FIGHTER_BY_ID[rung.foe];
      aiLevel = rung.level;
    } else {
      p2Def = FIGHTERS[this.sel.p2];
    }
    this.p1 = new Fighter(p1Def, 1, 430);
    this.p2 = new Fighter(p2Def, 2, 850);
    this.p1.pattern = this.pat.p1;
    this.p2.pattern = kind === 'ladder' ? this.ladder.rung % 5 : this.pat.p2;
    this.p2.isCPU = kind === 'ladder' ? true : this.cpuLevel > 0;
    this.cpu = this.p2.isCPU;
    this.p2.aiLevel = kind === 'ladder' ? aiLevel : this.cpuLevel;
    this.p1.fullReset(430);
    this.p2.fullReset(850);
    this.fx = this.newFx();
    this.stats = freshStats();
    this.roundLog = [];
    this.matchWinner = null;
    this.round = 1;
    this.lastMatch = { kind, rung: this.ladder.rung };
    this.screen = 'fight';
    this.paused = false;
    this.startRound();
  }
  startRound() {
    this.p1.resetRound(430);
    this.p2.resetRound(850);
    this.p1._ghost = this.p1.hp;
    this.p2._ghost = this.p2.hp;
    this.p1._ghostT = 0;
    this.p2._ghostT = 0;
    this.timerFrames = MATCH.roundTime * 60;
    this.phase = 'intro';
    this.phaseT = 0;
    this.roundEndKind = 'ko';
    this.updateCamSnap();
    this.sound.roundCall();
  }
  koRound() {
    const p1Down = this.p1.hp <= 0, p2Down = this.p2.hp <= 0;
    if (p1Down && p2Down) {
      this.roundEndKind = 'draw';
    } else {
      const winner = p1Down ? this.p2 : this.p1;
      const loser = p1Down ? this.p1 : this.p2;
      winner.roundsWon += 1;
      winner.state = 'win';
      loser.state = 'ko';
      this.roundLog.push({
        winnerSide: winner.side, ko: true,
        hpPct: Math.round((winner.hp / winner.maxHp) * 100),
        timeLeft: Math.ceil(this.timerFrames / 60),
      });
      this.roundEndKind = 'ko';
      this.sound.ko();
    }
    this.phase = 'roundEnd';
    this.phaseT = 0;
  }
  timeoutRound() {
    if (this.p1.hp === this.p2.hp) {
      this.roundEndKind = 'draw';
    } else {
      const winner = this.p1.hp > this.p2.hp ? this.p1 : this.p2;
      winner.roundsWon += 1;
      winner.state = 'win';
      this.roundLog.push({
        winnerSide: winner.side, ko: false,
        hpPct: Math.round((winner.hp / winner.maxHp) * 100),
        timeLeft: 0,
      });
      this.roundEndKind = 'time';
    }
    this.phase = 'roundEnd';
    this.phaseT = 0;
  }
  afterRound() {
    if (this.roundEndKind === 'draw') {
      this.round += 1;
      this.startRound();
      return;
    }
    if (this.p1.roundsWon >= MATCH.roundsToWin || this.p2.roundsWon >= MATCH.roundsToWin) {
      this.endMatch();
      return;
    }
    this.round += 1;
    this.startRound();
  }
  endMatch() {
    this.matchWinner = this.p1.roundsWon > this.p2.roundsWon ? this.p1 : this.p2;
    // session head-to-head for this pairing, shown on the results screen
    const a = this.p1.def.id, b = this.p2.def.id;
    const key = `${a}:${b}`;
    const rec = this.h2h[key] || { a, b, aWins: 0, bWins: 0, streakId: null, streak: 0 };
    if (this.matchWinner === this.p1) rec.aWins += 1; else rec.bWins += 1;
    const wid = this.matchWinner.def.id;
    rec.streak = rec.streakId === wid ? rec.streak + 1 : 1;
    rec.streakId = wid;
    this.h2h[key] = rec;
    this.phase = 'matchEnd';
    this.phaseT = 0;
    this.sound.winJingle();
    if (this.ladder.active && this.lastMatch && this.lastMatch.kind === 'ladder') {
      if (this.matchWinner === this.p1) {
        this.ladder.beaten = Math.max(this.ladder.beaten, this.ladder.rung);
        this.maxBeaten = Math.max(this.maxBeaten, this.ladder.beaten);
        if (this.ladder.rung >= 9) {
          this.screen = 'matchend';
        } else {
          this.ladder.rung = this.ladder.beaten + 1;
          this.screen = 'ladder';
        }
      } else {
        this.screen = 'matchend';
      }
    } else {
      this.screen = 'matchend';
    }
  }
  rematch() {
    if (this.lastMatch && this.lastMatch.kind === 'ladder') {
      this.ladder.rung = this.lastMatch.rung;
      this.ladder.active = true;
      this.startMatch('ladder');
    } else {
      this.startMatch('versus');
    }
  }
  quitToTitle() {
    this.paused = false;
    this.trial = null;
    this.trialState = null;
    this.ladder.active = false;
    this.p1 = null;
    this.p2 = null;
    this.screen = 'title';
  }
  // training room
  startTraining() {
    this.training = true;
    this.trial = null;
    this.trialState = null;
    this.ladder.active = false;
    this.p1 = new Fighter(FIGHTERS[this.sel.p1], 1, 430);
    this.p2 = new Fighter(FIGHTERS[this.sel.p2], 2, 850);
    this.p1.pattern = this.pat.p1;
    this.p2.pattern = this.pat.p2;
    this.p1.fullReset(430);
    this.p2.fullReset(850);
    this.p1.state = 'idle';
    this.p2.state = 'idle';
    this.fx = this.newFx();
    this.stats = freshStats();
    this.pressLog = [];
    this.trainMove = null;
    this.phase = 'fight';
    this.phaseT = 0;
    this.paused = false;
    this.screen = 'fight';
    this.updateCamSnap();
  }
  exitTraining() {
    this.training = false;
    this.pressLog = [];
    this.trainMove = null;
    this.quitToTitle();
  }
  trainingTick(pad1) {
    // last-presses log: the pad's attack buttons are already edge-triggered
    const push = (label) => {
      this.pressLog.push({ label, frame: this.frame });
      if (this.pressLog.length > 8) this.pressLog.shift();
    };
    if (pad1.light && pad1.heavy) push('THROW');
    else if (pad1.crouch && pad1.light) push('LOW');
    else if (pad1.light) push('LIGHT');
    else if (pad1.heavy) push('HEAVY');
    if (pad1.special) push('SPECIAL');
    if (pad1.super) push('SUPER');
    if (pad1.jumpPressed) push('JUMP');
    if (pad1.dash !== 0) push('DASH');
    if (this.p1.state === 'attack' && this.p1.move) this.trainMove = this.p1.move.def;
    // the dummy never falls for good: a KO or a long knockdown refolds it
    if (this.p2.hp <= 0 || this.p2.state === 'ko') {
      this.p2.hp = this.p2.maxHp;
      this.p2.state = 'idle';
      this.p2.stateT = 0;
      this.p2.x = 850;
      this.p2.vx = 0;
      this.p2.crease = MATCH.creaseMax;
      this.p1.combo = 0;
      this.p1.comboTimer = 0;
    }
    if (this.p1.hp < this.p1.maxHp) this.p1.hp = this.p1.maxHp;
  }
  // trials ------------------------------------------------------------------
  startTrial(typeIdx) {
    const def = FIGHTERS[this.trialFighter];
    this.p1 = new Fighter(def, 1, 430);
    this.p2 = new Fighter(FIGHTER_BY_ID.tsuno, 2, 790);
    this.p1.pattern = this.pat.p1;
    this.p2.pattern = 1;
    this.p1.fullReset(430);
    this.p2.fullReset(790);
    this.p1.meter = TRIAL_TYPES[typeIdx].meter;
    this.fx = this.newFx();
    this.trial = createTrial(def, typeIdx);
    this.trialState = { scriptT: 0 };
    this.timerFrames = MATCH.roundTime * 60;
    this.screen = 'fight';
    this.phase = 'intro';
    this.phaseT = 0;
    this.paused = false;
    this.updateCamSnap();
  }
  resetTrial() {
    if (this.trial) this.startTrial(this.trial.typeIdx);
  }
  exitTrial() {
    this.trial = null;
    this.trialState = null;
    this.screen = 'trials';
  }
  trialTick() {
    const ts = this.trialState;
    if (!ts || !this.trial) return;
    if (this.trial.type.script === 'attack') {
      ts.scriptT += 1;
      if (ts.scriptT === 64 && this.p2.state === 'idle') this.p2.startAttack(this.p2.def.heavy, 'heavy');
      if (ts.scriptT >= 176) ts.scriptT = 0;
    }
  }
  trialResetCheck() {
    const d = this.p2;
    if (d.hp < 60 || this.p1.hp <= 0 || d.x < 280 || d.x > 1000) this.resetTrial();
  }
  // per-frame simulation ------------------------------------------------------
  updateGhosts() {
    for (const f of [this.p1, this.p2]) {
      if (!f) continue;
      if (f._ghost === undefined || f._ghost < f.hp) { f._ghost = f.hp; f._ghostT = 0; continue; }
      if (f._ghost > f.hp) {
        f._ghostT = (f._ghostT || 0) + 1;
        if (f._ghostT > 22) f._ghost = Math.max(f.hp, f._ghost - Math.max(0.35, (f._ghost - f.hp) * 0.03));
      }
    }
  }
  idleUpdate() {
    this.p1.update(IDLE, this.p2, this.fxHooks);
    this.p2.update(IDLE, this.p1, this.fxHooks);
  }
  step() {
    this.frame += 1;
    if (this.announceT > 0) this.announceT -= 1;
    this.updateGhosts();
    const fx = this.fx;
    if (this.phase === 'intro') {
      this.phaseT += 1;
      this.idleUpdate();
      fx.update();
      if (this.phaseT === 52) this.sound.fightCall();
      if (this.phaseT >= 80) { this.phase = 'fight'; this.phaseT = 0; }
      this.updateCamLerp();
      return;
    }
    if (this.phase !== 'fight') {
      this.phaseT += 1;
      this.idleUpdate();
      fx.update();
      if (this.phase === 'roundEnd' && this.phaseT >= 135) this.afterRound();
      else if (this.phase === 'trialClear' && this.phaseT >= 105) this.exitTrial();
      this.updateCamLerp();
      return;
    }
    if (fx.hitstop > 0) {
      fx.hitstop -= 1;
      fx.update();
      this.updateCamLerp();
      return;
    }
    let pad1, pad2;
    if (this.trial || this.training) {
      pad1 = this.input.pad(1, this.p1.facing);
      pad2 = IDLE;
    } else {
      pad1 = this.input.pad(1, this.p1.facing);
      pad2 = this.p2.isCPU ? this.p2.aiPad(this.p1, this.frame) : this.input.pad(2, this.p2.facing);
    }
    this.p1.update(pad1, this.p2, this.fxHooks);
    this.p2.update(pad2, this.p1, this.fxHooks);
    spawnMoveEffects(this.p1, fx);
    spawnMoveEffects(this.p2, fx);
    resolveAttack(this.p1, this.p2, fx);
    resolveAttack(this.p2, this.p1, fx);
    fx.updateProjectiles([this.p1, this.p2]);
    if (this.trial) this.trialTick();
    fx.update();
    this.stats.p1.maxCombo = Math.max(this.stats.p1.maxCombo, this.p1.combo);
    this.stats.p2.maxCombo = Math.max(this.stats.p2.maxCombo, this.p2.combo);
    if (this.training) this.trainingTick(pad1);
    if (this.trial) {
      if (!this.trial.cleared) this.trialResetCheck();
    } else if (!this.training) {
      this.timerFrames -= 1;
      if (this.timerFrames <= 0) { this.timeoutRound(); this.updateCamLerp(); return; }
      if (this.p1.hp <= 0 || this.p2.hp <= 0) { this.koRound(); this.updateCamLerp(); return; }
    }
    this.updateCamLerp();
  }
  camTarget() {
    const dist = Math.abs(this.p1.x - this.p2.x);
    const scale = Math.max(1, Math.min(1.78, 1280 / (dist + 520)));
    const vw = 1280 / scale;
    let cx = (this.p1.x + this.p2.x) / 2;
    cx = Math.max(vw / 2, Math.min(ARENA.width - vw / 2, cx));
    return { cx, scale };
  }
  updateCamSnap() {
    if (this.p1 && this.p2) this.cam = this.camTarget();
  }
  updateCamLerp() {
    if (!this.p1 || !this.p2) return;
    const t = this.camTarget();
    this.cam.cx += (t.cx - this.cam.cx) * 0.14;
    this.cam.scale += (t.scale - this.cam.scale) * 0.14;
  }
  // input: menus, buttons, pause ---------------------------------------------
  announceMsg(s) {
    this.announce = s;
    this.announceT = 220;
  }
  moveSel(side, dir) {
    const key = side === 1 ? 'p1' : 'p2';
    let i = this.sel[key];
    for (let n = 0; n < FIGHTERS.length; n += 1) {
      i = (i + dir + FIGHTERS.length) % FIGHTERS.length;
      if (!isLocked(FIGHTERS[i].id, this.maxBeaten)) break;
    }
    this.sel[key] = i;
    this.sel.focus = side;
    this.sound.uiMove();
  }
  cycleTrialFighter(dir) {
    let i = this.trialFighter;
    for (let n = 0; n < FIGHTERS.length; n += 1) {
      i = (i + dir + FIGHTERS.length) % FIGHTERS.length;
      if (!isLocked(FIGHTERS[i].id, this.maxBeaten)) break;
    }
    this.trialFighter = i;
    this.sound.uiMove();
  }
  cycleStage() {
    const ids = STAGES.map((s) => s.id);
    const i = ids.indexOf(this.stage);
    this.stage = ids[(i + 1) % ids.length];
    this.sound.uiMove();
  }
  armLadder() {
    this.ladder.active = true;
    this.ladder.rung = Math.min(9, this.ladder.beaten + 1);
  }
  confirmSelect() {
    this.sound.uiPick();
    if (this.ladder.active) {
      this.ladder.rung = Math.min(9, Math.max(this.ladder.rung, this.ladder.beaten + 1));
      this.screen = 'ladder';
    } else {
      this.startMatch('versus');
    }
  }
  computeHover() {
    const { x, y } = this.input.mouse;
    const hit = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    this.hover = '';
    if (this.screen === 'title') {
      for (const b of UI.titleBtns) if (hit(b)) this.hover = `title:${b.id}`;
    } else if (this.screen === 'how') {
      if (hit(UI.howBack)) this.hover = 'how:back';
    } else if (this.screen === 'select') {
      if (hit(UI.fightBtn)) this.hover = 'select:fight';
      else if (hit(UI.selLadderBtn)) this.hover = 'select:ladder';
    } else if (this.screen === 'trials') {
      for (let i = 0; i < 6; i += 1) if (hit(UI.trialRow(i))) this.hover = `trial:${i}`;
    } else if (this.screen === 'ladder') {
      if (hit(UI.ladderBtn)) this.hover = 'ladder:go';
    } else if (this.screen === 'matchend') {
      for (const b of UI.resBtns) if (hit(b)) this.hover = `res:${b.id}`;
    } else if (this.screen === 'fight' && this.paused) {
      for (const b of UI.pauseBtns) if (hit(b)) this.hover = `pause:${b.id}`;
    }
  }
  uiStep() {
    const inp = this.input;
    const clicked = inp.consumeClick();
    const { x, y } = inp.mouse;
    const hit = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    this.computeHover();
    if (!this.sound.ctx && (clicked || inp.pressed.size > 0)) {
      this.sound.ensure();
      if (this.sound.ctx && !this.sound.started) {
        this.sound.started = true;
        this.sound.startMusic();
      }
    }
    if (inp.wasPressed('m')) this.sound.toggleMute();
    const esc = inp.wasPressed('Escape');
    const enter = inp.wasPressed('Enter');
    if (this.screen === 'title') {
      let act = null;
      if (clicked) for (const b of UI.titleBtns) if (hit(b)) act = b.id;
      if (enter) act = 'fight';
      if (act === 'fight') { this.ladder.active = false; this.sound.uiPick(); this.screen = 'select'; }
      else if (act === 'training') { this.sound.uiPick(); this.startTraining(); }
      else if (act === 'ladder') { this.armLadder(); this.sound.uiPick(); this.screen = 'select'; }
      else if (act === 'trials') { this.sound.uiPick(); this.screen = 'trials'; }
      else if (act === 'how') { this.sound.uiPick(); this.screen = 'how'; }
    } else if (this.screen === 'how') {
      if (esc || enter || (clicked && hit(UI.howBack))) { this.sound.uiPick(); this.screen = 'title'; }
    } else if (this.screen === 'select') {
      if (inp.wasPressed('a')) this.moveSel(1, -1);
      if (inp.wasPressed('d')) this.moveSel(1, 1);
      if (inp.wasPressed('ArrowLeft')) this.moveSel(2, -1);
      if (inp.wasPressed('ArrowRight')) this.moveSel(2, 1);
      if (inp.wasPressed('w')) { this.pat.p1 = (this.pat.p1 + PATTERNS_LEN - 1) % PATTERNS_LEN; this.sound.uiMove(); }
      if (inp.wasPressed('s')) { this.pat.p1 = (this.pat.p1 + 1) % PATTERNS_LEN; this.sound.uiMove(); }
      if (inp.wasPressed('ArrowUp')) { this.pat.p2 = (this.pat.p2 + PATTERNS_LEN - 1) % PATTERNS_LEN; this.sound.uiMove(); }
      if (inp.wasPressed('ArrowDown')) { this.pat.p2 = (this.pat.p2 + 1) % PATTERNS_LEN; this.sound.uiMove(); }
      if (inp.wasPressed('c')) {
        this.cpuLevel = (this.cpuLevel + 1) % 4;
        this.cpu = this.cpuLevel > 0;
        this.sound.uiMove();
      }
      if (inp.wasPressed('t')) this.cycleStage();
      if (clicked) {
        for (const side of [1, 2]) {
          for (let i = 0; i < FIGHTERS.length; i += 1) {
            if (hit(UI.cell(side, i))) {
              const f = FIGHTERS[i];
              if (isLocked(f.id, this.maxBeaten)) {
                this.announceMsg(`${f.name} is locked — clear title ladder rung ${f.id === 'moriko' ? 5 : 8} to unlock`);
                this.sound.uiMove();
              } else {
                this.sel[side === 1 ? 'p1' : 'p2'] = i;
                this.sel.focus = side;
                this.sound.uiMove();
              }
            }
          }
          const p = UI.panel(side);
          if (hit(p)) this.sel.focus = side;
        }
        STAGES.forEach((st, i) => { if (hit(UI.stageChip(i))) { this.stage = st.id; this.sound.uiMove(); } });
        if (hit(UI.fightBtn)) this.confirmSelect();
        else if (hit(UI.selLadderBtn)) { this.armLadder(); this.sound.uiPick(); this.screen = 'ladder'; }
      }
      if (enter) this.confirmSelect();
      else if (esc) { this.ladder.active = false; this.screen = 'title'; }
    } else if (this.screen === 'ladder') {
      if (enter || (clicked && hit(UI.ladderBtn))) { this.sound.uiPick(); this.startMatch('ladder'); }
      else if (esc) { this.ladder.active = false; this.screen = 'title'; }
    } else if (this.screen === 'trials') {
      if (inp.wasPressed('a') || inp.wasPressed('ArrowLeft')) this.cycleTrialFighter(-1);
      if (inp.wasPressed('d') || inp.wasPressed('ArrowRight')) this.cycleTrialFighter(1);
      if (clicked) {
        if (hit(UI.trialPrev)) this.cycleTrialFighter(-1);
        else if (hit(UI.trialNext)) this.cycleTrialFighter(1);
        else for (let i = 0; i < 6; i += 1) if (hit(UI.trialRow(i))) { this.sound.uiPick(); this.startTrial(i); }
      }
      if (enter) { this.sound.uiPick(); this.startTrial(0); }
      else if (esc) this.screen = 'title';
    } else if (this.screen === 'fight') {
      if (this.trial) {
        if (esc) this.exitTrial();
      } else if (this.training) {
        if (esc) this.exitTraining();
      } else if (this.paused) {
        if (esc || inp.wasPressed('p')) this.paused = false;
        else if (clicked) {
          for (const b of UI.pauseBtns) {
            if (hit(b)) {
              if (b.id === 'resume') this.paused = false;
              else this.quitToTitle();
            }
          }
        }
      } else if (esc || inp.wasPressed('p')) {
        if (this.phase !== 'matchEnd') this.paused = true;
      }
    } else if (this.screen === 'matchend') {
      let act = null;
      if (clicked) for (const b of UI.resBtns) if (hit(b)) act = b.id;
      if (enter) act = 'rematch';
      if (act === 'rematch') { this.sound.uiPick(); this.rematch(); }
      else if (act === 'fighters') { this.sound.uiPick(); this.screen = 'select'; }
      else if (act === 'menu') { this.sound.uiPick(); this.quitToTitle(); }
      else if (esc) this.quitToTitle();
    }
  }
  run() {
    let last = performance.now();
    let acc = 0;
    const tick = (now) => {
      requestAnimationFrame(tick);
      let dt = now - last;
      last = now;
      if (dt > 120) dt = 120;
      acc += dt;
      this.uiStep();
      if (!this.shotMode && this.screen === 'fight' && !this.paused) {
        const stepMs = 1000 / 60;
        let guard = 0;
        while (acc >= stepMs && guard < 4) {
          this.step();
          acc -= stepMs;
          guard += 1;
          if (this.screen !== 'fight') { acc = 0; break; }
        }
        if (guard >= 4) acc = 0;
      } else {
        acc = 0;
      }
      this.input.endFrame();
      this.renderer.draw(this);
      if (this.screen !== this._lastScreen) {
        this._lastScreen = this.screen;
        const el = document.getElementById('status');
        if (el) el.textContent = `Paper Clash: ${this.screen}`;
      }
    };
    requestAnimationFrame(tick);
  }
}

const PATTERNS_LEN = 5;
const canvas = document.getElementById('game');
const game = new Game(canvas);
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  game.shotMode = true;
  stageShot(game, shotName, {
    Fighter,
    FIGHTERS,
    freshStats,
    setStage: (id) => { game.stage = id; },
  });
  game.updateCamSnap();
}
game.run();

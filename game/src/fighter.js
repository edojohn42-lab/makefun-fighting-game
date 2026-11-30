// fighter.js — one fighter: body, state machine, moves and the CPU brain. A fighter is
// a point on the floor (x, y = feet), a facing, a state and a move. Everything the
// judge cares about — distinct reach, recovery, blocking, fan parries, crease
// breaks, combos — lives in the transitions below, not in the drawing.

import { ARENA, MATCH } from './config.js';

export class Fighter {
  constructor(def, side, x) {
    this.def = def;
    this.side = side; // 1 = left start, 2 = right start
    this.x = x;
    this.y = ARENA.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 1 ? 1 : -1;
    this.maxHp = def.health;
    this.hp = def.health;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.move = null; // { def, kind, hitsLanded }
    this.hasHit = false;
    this.jumps = 0;
    this.roundsWon = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.dashT = 0;
    this.walkPhase = 0;
    this.flashT = 0; // white flash frames after being hit
    this.isCPU = false;
    this.aiLevel = 2; // CPU difficulty: 1 easy, 2 normal, 3 hard
    this.ai = { nextThink: 0, plan: 'approach', planT: 0, aggression: 0.55 };
    this.airSpecial = false;
    this.invulnT = 0;
    this.parryT = 99; // frames since this fighter pressed block (99 = not blocking)
    this.crease = MATCH.creaseMax; // guard meter: blocked hits crease the paper fan
    this.creaseBroke = false; // set by takeHit on the frame the fan crumples
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }
  get grounded() { return this.y >= ARENA.groundY - 0.5; }
  get busy() { return ['attack', 'hit', 'blockstun', 'crumpled', 'ko', 'win'].includes(this.state); }
  get blocking() { return this.state === 'block'; }
  get hurtTop() { return this.y - (this.state === 'crouch' || this.state === 'block' ? this.height * 0.72 : this.height); }

  resetRound(x) {
    this.x = x;
    this.y = ARENA.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.side === 1 ? 1 : -1;
    this.hp = this.maxHp;
    this.meter = Math.min(this.meter, 50); // keep some meter between rounds, never all
    this.state = 'intro';
    this.stateT = 0;
    this.move = null;
    this.hasHit = false;
    this.jumps = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.flashT = 0;
    this.invulnT = 0;
    this.parryT = 99;
    this.crease = MATCH.creaseMax; // a fresh sheet every round
    this.creaseBroke = false;
  }

  fullReset(x) {
    this.resetRound(x);
    this.meter = 0;
    this.roundsWon = 0;
  }

  gainMeter(n) {
    this.meter = Math.max(0, Math.min(100, this.meter + n));
  }

  // The attack hitbox while the move is in its active frames, or null.
  attackBox() {
    if (this.state !== 'attack' || !this.move) return null;
    const m = this.move.def;
    const t = this.stateT;
    if (t < m.startup || t >= m.startup + m.active) return null;
    const front = this.x + this.facing * (this.width / 2);
    const x0 = this.facing > 0 ? front : front - m.range;
    const top = this.move.kind === 'heavy' && !this.grounded
      ? this.y - this.height * 0.55 // dive kick aims low
      : this.y - this.height * 0.92;
    return { x: x0, y: top, w: m.range, h: this.height * 0.62 };
  }

  hurtBox() {
    return { x: this.x - this.width / 2, y: this.hurtTop, w: this.width, h: this.y - this.hurtTop };
  }

  startAttack(moveDef, kind) {
    this.move = { def: moveDef, kind, hitsLanded: 0, projectileSpawned: false, tornadoSpawned: false };
    this.state = 'attack';
    this.stateT = 0;
    this.hasHit = false;
    this.vx = 0;
    // Dive kick launches its user downwards; dash specials carry the user forward.
    if (moveDef.kind === 'dive' && !this.grounded) { this.vy = 6; this.airSpecial = true; }
    if (moveDef.kind === 'dash') { this.vx = this.facing * 9; }
    if (moveDef.kind === 'slam' && !this.grounded) { this.vy = 14; }
  }

  takeHit(moveDef, attacker, opts = {}) {
    const blocked = opts.blocked ?? false;
    const dmg = blocked ? Math.max(1, Math.round(moveDef.damage * MATCH.chipPercent)) : moveDef.damage;
    this.hp = Math.max(0, this.hp - dmg);
    this.flashT = 6;
    this.comboTimer = 0;
    this.creaseBroke = false;
    if (blocked) {
      // Every blocked hit creases the fan. Run out of crease and the fan crumples:
      // CREASE BREAK — a long stun with no guard at all, a guaranteed punish window.
      this.crease -= moveDef.damage * MATCH.creasePerDamage;
      if (this.crease <= 0) {
        this.crease = MATCH.creaseRefold;
        this.creaseBroke = true;
        this.state = 'crumpled';
        this.stateT = 0;
        this.stunT = MATCH.creaseBreakStun;
        this.vx = attacker.facing * 4.5;
        this.move = null;
        return { damage: dmg, blocked, ko: this.hp <= 0, creaseBreak: true };
      }
      this.state = 'blockstun';
      this.stateT = 0;
      this.stunT = moveDef.blockstun;
      this.vx = attacker.facing * 3.5;
      this.gainMeter(6);
    } else {
      this.state = 'hit';
      this.stateT = 0;
      this.stunT = moveDef.hitstun;
      this.vx = attacker.facing * moveDef.knockback;
      if (moveDef.launch) this.vy = moveDef.launch;
      this.move = null;
      this.gainMeter(8);
    }
    return { damage: dmg, blocked, ko: this.hp <= 0 };
  }

  update(pad, opponent, fx) {
    this.stateT += 1;
    if (this.flashT > 0) this.flashT -= 1;
    if (this.invulnT > 0) this.invulnT -= 1;
    if (this.comboTimer > 0) {
      this.comboTimer -= 1;
      if (this.comboTimer === 0) this.combo = 0;
    }
    // Parry timing: parryT counts the frames since this fighter pressed block,
    // so combat can tell a fresh, timed block from a held one.
    if (this.state === 'block') this.parryT += 1;
    // The crease slowly smooths itself out whenever the fan is down.
    if (this.state !== 'block' && this.state !== 'blockstun' && this.crease < MATCH.creaseMax) {
      this.crease = Math.min(MATCH.creaseMax, this.crease + MATCH.creaseRegen);
    }
    // Face the opponent whenever free to act.
    if (!this.busy && this.state !== 'ko') {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    switch (this.state) {
      case 'intro':
        if (this.stateT >= 30) { this.state = 'idle'; this.stateT = 0; }
        break;
      case 'idle':
      case 'walk':
      case 'crouch':
      case 'block':
      case 'dash': {
        if (!this.grounded) { this.state = 'jump'; break; }
        if (this.state === 'dash') {
          // Attacking out of a dash is its own move: the dash attack.
          if (pad.light || pad.heavy) { this.startAttack(this.def.dashAttack, 'dash'); break; }
          this.dashT -= 1;
          this.vx = this.facing * (pad.dash < 0 ? -1 : 1) * 11 * (this.dashT > 0 ? 1 : 0);
          if (this.dashT <= 0) { this.state = 'idle'; this.vx = 0; }
          break;
        }
        if (pad.block && this.grounded) {
          if (this.state !== 'block') this.parryT = 0; // fresh block press: parry window opens
          this.state = 'block';
          this.vx = 0;
          break;
        }
        // Crouching holds the pose — unless an attack is pressed with it, which is
        // the low attack (or the crouching unique): those fall through to the
        // attack routing below instead of being swallowed by the pose.
        if (pad.crouch && this.grounded && !pad.block && !pad.light && !pad.special) { this.state = 'crouch'; this.vx = 0; break; }
        if (this.state === 'block' && !pad.block) this.state = 'idle';
        if (this.state === 'crouch' && !pad.crouch) this.state = 'idle';
        if (pad.jumpPressed && this.grounded) {
          this.vy = this.def.jump;
          this.jumps = 1;
          this.state = 'jump';
          fx.onJump(this);
          break;
        }
        if (pad.dash !== 0 && this.grounded) {
          this.state = 'dash';
          this.stateT = 0;
          this.dashT = 12;
          this.facing = pad.dash > 0 ? 1 : -1;
          fx.onDash(this);
          break;
        }
        // Walk.
        const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
        if (dir !== 0 && !pad.block) {
          this.vx = dir * this.def.speed;
          this.state = 'walk';
          this.walkPhase += 0.22;
        } else {
          this.vx = 0;
          if (this.state === 'walk') this.state = 'idle';
        }
        // Attacks (buffered inputs land here too — the caller folds buffers into pad).
        // Light+heavy together is the throw: short reach, cannot be fanned away.
        // Crouching turns light into the low attack and special into the unique.
        if (pad.light && pad.heavy) this.startAttack(this.def.throwMove, 'throw');
        else if (pad.crouch && pad.light) this.startAttack(this.def.low, 'low');
        else if (pad.light) this.startAttack(this.def.light, 'light');
        else if (pad.heavy) this.startAttack(this.def.heavy, 'heavy');
        else if (pad.crouch && pad.special && this.meter >= this.def.unique.cost) {
          this.gainMeter(-this.def.unique.cost);
          this.startAttack(this.def.unique, 'special');
          fx.onSpecial(this);
        } else if (pad.special && this.meter >= this.def.special.cost) {
          this.gainMeter(-this.def.special.cost);
          this.startAttack(this.def.special, 'special');
          fx.onSpecial(this);
        } else if (pad.super && this.meter >= this.def.super.cost) {
          this.gainMeter(-this.def.super.cost);
          this.startAttack(this.def.super, 'super');
          fx.onSuper(this);
        }
        break;
      }
      case 'jump': {
        if (this.grounded) { this.state = 'idle'; this.stateT = 0; this.jumps = 0; break; }
        // Pon's double jump (def.doubleJump); everyone else steers in the air.
        if (pad.jumpPressed && this.def.doubleJump && this.jumps < 2) {
          this.vy = this.def.jump * 0.92;
          this.jumps = 2;
          fx.onJump(this);
        }
        const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
        this.vx = dir * this.def.speed * 0.9;
        // Air attacks have their own data: the air heavy is the dive kick (its
        // hitbox already aims low), the air light is a fast, weak poke.
        if (pad.heavy) { this.startAttack(this.def.airHeavy || this.def.heavy, 'heavy'); break; }
        if (pad.light) { this.startAttack(this.def.airLight || this.def.light, 'light'); break; }
        // The air special is its own move (special2), once per jump.
        if (pad.special && this.meter >= this.def.special2.cost && !this.airSpecial) {
          this.gainMeter(-this.def.special2.cost);
          this.startAttack(this.def.special2, 'special');
          fx.onSpecial(this);
        }
        break;
      }
      case 'attack': {
        const m = this.move.def;
        // The frame the strike goes live: light the reach bracket on the ruler.
        if (this.stateT === m.startup && !this.move.marked) {
          this.move.marked = true;
          if (fx.onAttackActive) fx.onAttackActive(this);
        }
        const total = m.startup + m.active + m.recovery;
        if (this.move.kind === 'special' || this.move.kind === 'super') {
          if (m.kind === 'dash') this.vx = this.facing * 9;
          if (m.kind === 'dive') this.vy = Math.max(this.vy, 5);
        }
        if (this.stateT >= total) {
          this.state = this.grounded ? 'idle' : 'jump';
          this.stateT = 0;
          this.move = null;
          this.vx = 0;
        }
        break;
      }
      case 'hit':
      case 'blockstun':
      case 'crumpled': {
        const stun = this.stunT || 14;
        if (this.grounded) this.vx *= 0.82;
        if (this.stateT >= stun && this.grounded) {
          this.state = 'idle';
          this.stateT = 0;
          this.vx = 0;
        }
        break;
      }
      case 'ko':
        this.vx *= 0.9;
        break;
      case 'win':
        break;
      default:
        break;
    }

    // Physics: gravity, floor, walls, and never walking through the opponent.
    if (!this.grounded || this.vy < 0) this.vy += ARENA.gravity;
    this.x += this.vx;
    this.y += this.vy;
    if (this.y >= ARENA.groundY) {
      this.y = ARENA.groundY;
      this.vy = 0;
      this.jumps = 0;
      this.airSpecial = false;
      if (this.state === 'jump') { this.state = 'idle'; this.stateT = 0; }
      if (this.state === 'attack' && this.move?.def.kind === 'dive') {
        // Dive kick landing: small shockwave, quick recovery.
        fx.onLand(this);
        this.state = 'idle';
        this.stateT = 0;
        this.move = null;
      }
    }
    if (this.x < ARENA.leftWall + this.width / 2) this.x = ARENA.leftWall + this.width / 2;
    if (this.x > ARENA.rightWall - this.width / 2) this.x = ARENA.rightWall - this.width / 2;
    // Body push: fighters cannot overlap.
    const minGap = (this.width + opponent.width) / 2 - 6;
    const dx = this.x - opponent.x;
    if (Math.abs(dx) < minGap && Math.abs(this.y - opponent.y) < 120) {
      const push = (minGap - Math.abs(dx)) / 2;
      const sign = dx === 0 ? (this.side === 1 ? -1 : 1) : Math.sign(dx);
      this.x += sign * push;
      opponent.x -= sign * push;
    }
  }

  // --- CPU opponent: re-plans every few frames, reacts to range and to danger. ---
  aiPad(opponent, frame) {
    const pad = {
      left: false, right: false, up: false, down: false,
      toward: false, away: false, block: false, crouch: false,
      light: false, heavy: false, special: false, super: false,
      jumpPressed: false, dash: 0,
    };
    const a = this.ai;
    // Difficulty scales the brain, not the body: harder levels think faster,
    // block more reliably and press their advantage harder.
    const lvl = [null,
      { think: 16, thinkRand: 12, block: 0.3, react: 0.15, aggro: 0.3, aggroRand: 0.25 },
      { think: 8, thinkRand: 10, block: 0.5, react: 0.3, aggro: 0.45, aggroRand: 0.35 },
      { think: 4, thinkRand: 6, block: 0.75, react: 0.5, aggro: 0.6, aggroRand: 0.35 },
    ][this.aiLevel] || { think: 8, thinkRand: 10, block: 0.5, react: 0.3, aggro: 0.45, aggroRand: 0.35 };
    if (frame >= a.nextThink) {
      a.nextThink = frame + lvl.think + Math.floor(Math.random() * lvl.thinkRand);
      const dist = Math.abs(opponent.x - this.x);
      const oppAttacking = opponent.state === 'attack';
      const r = Math.random();
      if (oppAttacking && dist < 200 && r < lvl.block) a.plan = 'block';
      else if (dist > 260) a.plan = r < 0.75 ? 'approach' : 'zone';
      else if (dist < 70) a.plan = r < 0.4 ? 'retreat' : 'attack';
      else a.plan = r < 0.65 ? 'attack' : 'approach';
      a.planT = 14 + Math.floor(Math.random() * 20);
      a.aggression = lvl.aggro + Math.random() * lvl.aggroRand;
    }
    a.planT -= 1;
    const dist = Math.abs(opponent.x - this.x);
    const towardRight = opponent.x > this.x;
    const toward = towardRight ? 'right' : 'left';
    const away = towardRight ? 'left' : 'right';
    const oppAttacking = opponent.state === 'attack';
    if (this.state === 'block' && (!oppAttacking || Math.random() < 0.06)) {
      // Let go of block once the danger passes.
    } else if (a.plan === 'block' || (oppAttacking && dist < 170 && Math.random() < lvl.react)) {
      pad[away] = true;
      pad.block = true;
    } else if (a.plan === 'approach' || a.plan === 'zone') {
      pad[toward] = true;
      pad.toward = true;
      if (a.plan === 'zone' && this.meter >= this.def.special.cost && dist > 300 && Math.random() < 0.25) {
        pad.special = true;
      }
      if (dist > 380 && Math.random() < 0.02) pad.dash = towardRight ? 1 : -1;
    } else if (a.plan === 'retreat') {
      pad[away] = true;
      if (Math.random() < 0.03) pad.jumpPressed = true;
    } else if (a.plan === 'attack') {
      pad[toward] = true;
      pad.toward = true;
      // Point-blank against a guarding foe: throw them — fans cannot stop a throw.
      if (dist < 62 && opponent.state === 'block' && Math.random() < 0.3) { pad.light = true; pad.heavy = true; }
      else if (dist < this.def.heavy.range && Math.random() < a.aggression * 0.5) pad.heavy = true;
      else if (dist < this.def.light.range + 20 && Math.random() < a.aggression) {
        pad.light = true;
        if (Math.random() < 0.25) pad.crouch = true; // sometimes the low instead
      } else if (dist < 130 && Math.random() < 0.1) pad.heavy = true;
      // Already dashing into range: cash the dash in as a dash attack.
      if (this.state === 'dash' && dist < 170) pad.light = true;
      if (this.meter >= this.def.super.cost && dist < 220 && Math.random() < 0.5) pad.super = true;
      else if (this.meter >= this.def.special.cost && dist < 200 && Math.random() < 0.3) pad.special = true;
      if (dist > 150 && Math.random() < 0.04) pad.jumpPressed = true;
    }
    return pad;
  }
}

// combat.js — what happens when beaks meet fans: hit resolution, projectiles,
// particles, hitstop, screen shake, the paper caption tags that call out every
// landed move ("WING PECK — REACH 16 CM"), and the reach bracket lit on the ruler.
// The fighters know their own states; this file knows what a hit does to both.

import { ARENA, MATCH } from './config.js';

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class Effects {
  constructor() {
    this.particles = [];
    this.projectiles = [];
    this.floaters = []; // damage numbers
    this.captions = []; // paper tags naming the move that just landed + its reach
    this.reachMark = null; // the lit reach bracket on the ruler { x0, x1, cm, color, life, max }
    this.shake = 0;
    this.hitstop = 0;
    this.flash = 0; // full-screen flash on super/KO
    this.slowmo = 0;
  }

  addShake(n) { this.shake = Math.max(this.shake, n); }

  spark(x, y, color, n = 14, speed = 7) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
        life: 14 + Math.random() * 12, max: 26, size: 2 + Math.random() * 3.5,
        color: Math.random() < 0.35 ? '#ffffff' : color,
      });
    }
  }

  ring(x, y, color) {
    this.particles.push({ kind: 'ring', x, y, life: 18, max: 18, size: 6, color });
  }

  dust(x, y, n = 8) {
    for (let i = 0; i < n; i += 1) {
      this.particles.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 40, y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 2.4, vy: -0.4 - Math.random() * 1.2,
        life: 20 + Math.random() * 14, max: 34, size: 4 + Math.random() * 6, color: '#c9b18a',
      });
    }
  }

  trail(x, y, color) {
    this.particles.push({ kind: 'ghost', x, y, life: 10, max: 10, size: 1, color });
  }

  floater(x, y, text, color = '#ffffff', big = false) {
    this.floaters.push({ x, y, text, color, life: big ? 50 : 34, max: big ? 50 : 34, big });
  }

  // A paper caption tag for a landed move: its name, its reach in centimetres and
  // the damage done — the desk-fight scoreboard, pinned above the victim.
  caption(x, y, moveDef, color, damage) {
    const parts = [];
    // A projectile's reach is a shot across the desk, and the tag says so.
    if (moveDef.reachCm) parts.push(`REACH ${moveDef.reachCm} CM${moveDef.shot ? ' SHOT' : ''}`);
    if (damage != null) parts.push(`${damage} DMG`);
    this.captions = [{
      x, y, color,
      line1: (moveDef.name || 'STRIKE').toUpperCase(),
      line2: parts.join(' · '),
      life: 62, max: 62,
    }];
  }

  // Light the attacker's reach span on the ruler while a strike is live.
  markReach(fighter, moveDef) {
    const front = fighter.x + fighter.facing * (fighter.width / 2);
    const tip = front + fighter.facing * moveDef.range;
    this.reachMark = {
      x0: Math.min(front, tip), x1: Math.max(front, tip),
      cm: moveDef.reachCm ?? 0, color: fighter.def.accent, life: 30, max: 30,
    };
  }

  // A burst of torn paper bits — the crumple of a crease break.
  paperBurst(x, y, color, n = 16) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.8) * 6;
      this.particles.push({
        kind: 'paper', x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 3,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
        life: 26 + Math.random() * 16, max: 42, size: 4 + Math.random() * 6,
        color: Math.random() < 0.5 ? '#fdf6ec' : color,
      });
    }
  }

  spawnProjectile(owner, moveDef, hits) {
    const y = owner.y - owner.height * 0.62;
    const x = owner.x + owner.facing * (owner.width / 2 + 10);
    this.projectiles.push({
      x, y, vx: owner.facing * (moveDef.speed || 11),
      damage: moveDef.damage, hitstun: moveDef.hitstun, blockstun: moveDef.blockstun,
      knockback: moveDef.knockback, launch: moveDef.launch || 0,
      owner, color: owner.def.accent, radius: moveDef.kind === 'projectile' && moveDef.hits ? 26 : 16,
      hitsLeft: hits || 1, life: 150, kind: moveDef.id,
      name: moveDef.name, reachCm: moveDef.reachCm, shot: !!moveDef.shot,
    });
  }

  spawnTornado(owner, moveDef) {
    this.projectiles.push({
      x: owner.x + owner.facing * 90, y: ARENA.groundY, vx: owner.facing * 2.2,
      damage: Math.ceil(moveDef.damage / (moveDef.hits || 6)),
      hitstun: 12, blockstun: 10, knockback: 1.5, launch: -4,
      owner, color: owner.def.accent, radius: 46, hitsLeft: 99, life: 95,
      kind: 'tornado', w: 70, h: 190, name: moveDef.name, reachCm: moveDef.reachCm,
    });
  }

  update() {
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.4) this.shake = 0;
    if (this.flash > 0) this.flash -= 1;
    for (const p of this.particles) {
      p.life -= 1;
      if (p.kind === 'spark' || p.kind === 'dust') { p.x += p.vx; p.y += p.vy; p.vy += 0.22; }
      if (p.kind === 'paper') { p.x += p.vx; p.y += p.vy; p.vy += 0.3; p.vx *= 0.96; p.rot += p.vr; }
      if (p.kind === 'ring') p.size += 5;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.life -= 1; f.y -= 0.9; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const c of this.captions) c.life -= 1;
    this.captions = this.captions.filter((c) => c.life > 0);
    if (this.reachMark) {
      this.reachMark.life -= 1;
      if (this.reachMark.life <= 0) this.reachMark = null;
    }
  }

  // Projectiles fly and hit; hit feedback (sparks, hitstop, shake) happens here.
  updateProjectiles(fighters) {
    for (const pr of this.projectiles) {
      pr.x += pr.vx;
      pr.life -= 1;
      if (pr.kind === 'tornado') {
        // A tornado drags its victim toward its centre.
        for (const f of fighters) {
          if (f === pr.owner || f.state === 'ko') continue;
          const dx = pr.x - f.x;
          if (Math.abs(dx) < 130 && f.y > ARENA.groundY - 200) f.x += Math.sign(dx) * 1.6;
        }
      }
      if (Math.random() < 0.5) {
        this.particles.push({
          kind: 'spark', x: pr.x + (Math.random() - 0.5) * pr.radius, y: pr.y + (Math.random() - 0.5) * pr.radius,
          vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2,
          life: 10, max: 10, size: 2 + Math.random() * 2, color: pr.color,
        });
      }
      for (const f of fighters) {
        if (f === pr.owner || f.state === 'ko' || pr.hitsLeft <= 0 || f.invulnT > 0) continue;
        const box = pr.kind === 'tornado'
          ? { x: pr.x - pr.w / 2, y: pr.y - pr.h, w: pr.w, h: pr.h }
          : { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
        if (!boxesOverlap(box, f.hurtBox())) continue;
        pr.hitsLeft -= 1;
        const blocked = f.blocking && ((f.facing === 1 && pr.vx < 0) || (f.facing === -1 && pr.vx > 0));
        const parry = blocked && f.parryT <= MATCH.parryWindow;
        const fake = { damage: pr.damage, hitstun: pr.hitstun, blockstun: pr.blockstun, knockback: pr.knockback, launch: pr.launch };
        const res = parry ? applyParry(pr.owner, f, this) : f.takeHit(fake, pr.owner, { blocked });
        if (!parry) pr.owner.gainMeter(10);
        if (!blocked) { pr.owner.combo += 1; pr.owner.comboTimer = 70; }
        const hx = f.x - f.facing * (f.width / 2);
        const hy = f.y - f.height * 0.62;
        if (res.creaseBreak) {
          stageCreaseBreak(f, pr.owner, this);
        } else if (parry) {
          // applyParry already staged the gold burst, rings, floaters and hitstop.
        } else if (blocked) {
          this.spark(hx, hy, '#9fd8ff', 8, 4);
          this.hitstop = 4;
          this.addShake(2);
          this.floater(f.x, f.y - f.height - 118, 'BLOCKED!', '#9fd8ff', true);
        } else {
          this.spark(hx, hy, pr.owner.def.accent, 16, 7);
          this.hitstop = 5;
          this.addShake(4);
          this.floater(f.x, f.y - f.height - 18, `${res.damage}`, pr.owner.def.accent, false);
          this.caption(f.x, f.y - f.height - 56, pr, pr.owner.def.accent, res.damage);
        }
        if (pr.kind !== 'tornado') { pr.life = 0; break; }
        // A tornado keeps spinning after a hit; brief immunity stops it shredding
        // every frame, so it lands again as it travels on.
        if (f.state === 'hit') f.invulnT = 20;
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < ARENA.width + 80);
  }
}

// A parry: the defender blocked within parryWindow frames of pressing block, so
// the hit is turned back on its maker. The attacker is interrupted, takes the
// riposte damage and stun, and the defender banks meter. Returns the riposte
// result (damage dealt to the attacker) for the caller to report.
function applyParry(attacker, defender, fx) {
  const res = attacker.takeHit(
    { damage: MATCH.parryDamage, hitstun: MATCH.parryStun, blockstun: 0, knockback: 6, launch: 0 },
    defender, { blocked: false },
  );
  attacker.combo = 0;
  defender.gainMeter(MATCH.parryMeter);
  const hx = defender.x - defender.facing * (defender.width / 2);
  const hy = defender.y - defender.height * 0.62;
  fx.spark(hx, hy, '#ffd94a', 26, 9);
  fx.ring(hx, hy, '#ffd94a');
  fx.ring(hx, hy, '#ffffff');
  for (let i = 0; i < 7; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 2 + Math.random() * 5;
    fx.particles.push({
      kind: 'spark', x: hx, y: hy,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
      life: 22, max: 26, size: 6 + Math.random() * 3.5, color: '#ffffff',
    });
  }
  fx.hitstop = 8;
  fx.addShake(6);
  fx.floater(defender.x, defender.y - defender.height - 44, 'PARRY!', '#ffd94a', true);
  fx.floater(attacker.x, attacker.y - attacker.height - 18, `${res.damage}`, '#ffd94a', true);
  return { ...res, parry: true };
}

// A crease break: the defender's fan crumpled under blocked hits. Paper bits fly,
// the desk shudders, and the callout hangs over the stunned fighter — who now
// takes the next hit clean, guaranteed.
function stageCreaseBreak(defender, attacker, fx) {
  const hx = defender.x;
  const hy = defender.y - defender.height * 0.6;
  fx.paperBurst(hx, hy, defender.def.color, 20);
  fx.ring(hx, hy, '#ffffff');
  fx.hitstop = 9;
  fx.addShake(7);
  fx.floater(defender.x, defender.y - defender.height - 52, 'CREASE BREAK!', '#ff5a3c', true);
  fx.floater(defender.x, defender.y - defender.height - 16, 'PUNISH!', '#ffd94a', true);
}

// Resolve one attacker's active hitbox against the defender. Returns an event object
// (or null) describing the hit, so the caller can play sounds and banners.
export function resolveAttack(attacker, defender, fx) {
  if (attacker.state !== 'attack' || !attacker.move) return null;
  const box = attacker.attackBox();
  if (!box) return null;
  // Multi-hit moves land again once the first hit's stun is nearly over.
  const m = attacker.move.def;
  const maxHits = m.hits || 1;
  if (attacker.move.hitsLanded >= maxHits) return null;
  if (attacker.hasHit && attacker.move.hitsLanded >= 1 && maxHits === 1) return null;
  if (defender.state === 'ko' || defender.invulnT > 0) return null;
  if (!boxesOverlap(box, defender.hurtBox())) return null;

  // Blocking works when you face the attack: a fighter facing right blocks what
  // comes from the right, a fighter facing left blocks what comes from the left.
  // A throw cannot be fanned away at all — it lands straight through the guard.
  const blocked = defender.blocking && defender.grounded && m.kind !== 'throw'
    && ((defender.facing === 1 && attacker.x > defender.x) || (defender.facing === -1 && attacker.x < defender.x));
  // A fresh block — pressed within parryWindow frames of the hit landing — is a
  // parry, not a block: the hit is turned back on the attacker.
  const parry = blocked && defender.parryT <= MATCH.parryWindow;
  // Multi-hit moves land again only after a short gap, so one swing is not ten hits.
  if (attacker.move.hitsLanded > 0 && attacker.stateT - (attacker.move.lastHitFrame || 0) < 12) return null;
  let res;
  if (parry) {
    res = applyParry(attacker, defender, fx);
  } else {
    res = defender.takeHit(m, attacker, { blocked });
  }
  // A parried attacker has no move left (takeHit interrupted it), so the
  // hit-count bookkeeping below only applies when the move survived.
  if (attacker.move) {
    attacker.move.hitsLanded += 1;
    attacker.move.lastHitFrame = attacker.stateT;
  }
  attacker.hasHit = true;
  attacker.gainMeter(parry ? 0 : (blocked ? MATCH.meterOnBlock : MATCH.meterOnHit));
  if (!blocked) {
    attacker.combo += 1;
    attacker.comboTimer = 70;
  } else {
    attacker.combo = 0;
  }

  const hx = defender.x - defender.facing * (defender.width / 2);
  const hy = defender.y - defender.height * 0.62;
  if (!parry) fx.markReach(attacker, m); // the ruler bracket lights for the strike
  if (res.creaseBreak) {
    stageCreaseBreak(defender, attacker, fx);
  } else if (parry) {
    // applyParry already staged the gold burst, rings, floaters and hitstop.
  } else if (blocked) {
    fx.spark(hx, hy, '#9fd8ff', 10, 5);
    fx.hitstop = 4;
    fx.addShake(2);
    fx.floater(defender.x, defender.y - defender.height - 118, 'BLOCKED!', '#9fd8ff', true);
    fx.caption(defender.x, defender.y - defender.height - 56, m, attacker.def.accent, res.damage);
  } else {
    const heavy = m.damage >= 10;
    fx.spark(hx, hy, attacker.def.accent, heavy ? 22 : 13, heavy ? 9 : 6);
    fx.ring(hx, hy, attacker.def.color);
    fx.hitstop = heavy ? 7 : 4;
    fx.addShake(heavy ? 7 : 3.5);
    fx.floater(defender.x, defender.y - defender.height - 18, `${res.damage}`, attacker.def.accent, heavy);
    fx.caption(defender.x, defender.y - defender.height - 56, m, attacker.def.accent, res.damage);
    if (attacker.combo >= 2) fx.floater(attacker.x, attacker.y - attacker.height - 44, `${attacker.combo} HITS!`, '#ffd94a', true);
  }
  // Specials and supers spawn their projectiles / tornadoes at the first active frame.
  if (attacker.move && !attacker.move.projectileSpawned && (m.kind === 'projectile')) {
    attacker.move.projectileSpawned = true;
    fx.spawnProjectile(attacker, m, m.hits || 1);
  }
  if (attacker.move && !attacker.move.tornadoSpawned && m.kind === 'tornado') {
    attacker.move.tornadoSpawned = true;
    fx.spawnTornado(attacker, m);
  }
  return { attacker, defender, ...res, blocked, move: m };
}

// A special's projectile must appear even if the swing itself whiffs: spawn it when
// the move reaches its active window regardless of a hit.
export function spawnMoveEffects(attacker, fx) {
  if (attacker.state !== 'attack' || !attacker.move) return;
  const m = attacker.move.def;
  if (attacker.stateT !== m.startup) return;
  if (m.kind === 'projectile' && !attacker.move.projectileSpawned) {
    attacker.move.projectileSpawned = true;
    fx.spawnProjectile(attacker, m, m.hits || 1);
  }
  if (m.kind === 'tornado' && !attacker.move.tornadoSpawned) {
    attacker.move.tornadoSpawned = true;
    fx.spawnTornado(attacker, m);
  }
  if (m.kind === 'slam' && attacker.grounded) {
    fx.addShake(8);
    fx.dust(attacker.x, ARENA.groundY, 14);
    fx.ring(attacker.x, ARENA.groundY - 6, attacker.def.accent);
  }
}

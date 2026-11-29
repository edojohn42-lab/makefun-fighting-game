// input.js — keyboard and mouse, read once per frame. Each player gets a pad object
// (left/right/up/down/light/heavy/special/super/dash) plus edge-triggered presses and a
// short attack buffer, so a button pressed a few frames early still comes out —
// inputs that land when you mean them are part of the feel.

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last frame was consumed
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.buffer = { p1: [], p2: [] }; // recent attack presses with their frame stamp
    this.dashTap = { p1: { dir: 0, frame: -99 }, p2: { dir: 0, frame: -99 } };
    this.frame = 0;
    this.onKey = (e) => {
      // Keep the page from scrolling on arrows/space while fighting.
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
        this.pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      }
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    };
    this.onMouseMove = (e) => {
      const r = e.target.getBoundingClientRect ? e.target.getBoundingClientRect() : { left: 0, top: 0, width: 1280, height: 720 };
      this.mouse.x = ((e.clientX - r.left) / r.width) * 1280;
      this.mouse.y = ((e.clientY - r.top) / r.height) * 720;
    };
    this.onMouseDown = (e) => {
      this.onMouseMove(e);
      this.mouse.down = true;
      this.mouse.clicked = true;
    };
    this.onMouseUp = () => { this.mouse.down = false; };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  down(key) { return this.keys.has(key); }
  wasPressed(key) { return this.pressed.has(key); }
  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }

  // Call once per frame, after the game has read the pads: clears edge presses and
  // prunes buffers older than 10 frames.
  endFrame() {
    this.pressed.clear();
    this.frame += 1;
    for (const side of ['p1', 'p2']) {
      this.buffer[side] = this.buffer[side].filter((b) => this.frame - b.frame <= 10);
    }
  }

  // Map the raw keys to one player's pad. `facing` is +1 when the fighter faces right.
  // Blocking is holding away from the opponent, classic fighting-game style.
  pad(player, facing) {
    const p = player === 1 ? P1_KEYS : P2_KEYS;
    const left = this.down(p.left);
    const right = this.down(p.right);
    const toward = facing > 0 ? right : left;
    const away = facing > 0 ? left : right;
    const pad = {
      left, right,
      up: this.down(p.up),
      down: this.down(p.down),
      toward, away,
      block: away && !toward, // hold back to block
      crouch: this.down(p.down),
      light: this.wasPressed(p.light),
      heavy: this.wasPressed(p.heavy),
      special: this.wasPressed(p.special),
      super: this.wasPressed(p.super),
      jumpPressed: this.wasPressed(p.up),
      dash: 0,
    };
    // Double-tap a direction within 14 frames to dash.
    const tapDir = toward ? (facing > 0 ? 1 : -1) : away ? (facing > 0 ? -1 : 1) : 0;
    const tap = this.dashTap[player === 1 ? 'p1' : 'p2'];
    if (this.wasPressed(p.left) || this.wasPressed(p.right)) {
      const dir = this.wasPressed(p.left) ? -1 : 1;
      if (tap.dir === dir && this.frame - tap.frame <= 14) pad.dash = dir;
      tap.dir = dir;
      tap.frame = this.frame;
    }
    if (pad.light) this.buffer[player === 1 ? 'p1' : 'p2'].push({ kind: 'light', frame: this.frame });
    if (pad.heavy) this.buffer[player === 1 ? 'p1' : 'p2'].push({ kind: 'heavy', frame: this.frame });
    if (pad.special) this.buffer[player === 1 ? 'p1' : 'p2'].push({ kind: 'special', frame: this.frame });
    if (pad.super) this.buffer[player === 1 ? 'p1' : 'p2'].push({ kind: 'super', frame: this.frame });
    return pad;
  }

  // The oldest buffered attack of a kind, if one is waiting.
  buffered(player, kind) {
    const list = this.buffer[player === 1 ? 'p1' : 'p2'];
    const i = list.findIndex((b) => b.kind === kind);
    if (i < 0) return false;
    list.splice(i, 1);
    return true;
  }
}

export const P1_KEYS = {
  left: 'a', right: 'd', up: 'w', down: 's',
  light: 'f', heavy: 'g', special: 'h', super: 'j',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  light: ',', heavy: '.', special: '/', super: 'Shift',
};

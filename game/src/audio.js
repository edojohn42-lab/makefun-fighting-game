// audio.js — every sound in Paper Clash is synthesized with WebAudio: no audio files,
// no network, just oscillators, noise buffers and envelopes. A tiny step sequencer
// plays a tense bass-and-hat groove behind the fight.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.started = false;
  }

  // Browsers only let audio start after a user gesture; call from any key/click handler.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone({ freq = 440, freqEnd = null, type = 'square', dur = 0.1, vol = 0.3, when = 0, slide = null }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    else if (slide !== null) osc.frequency.linearRampToValueAtTime(Math.max(1, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.15, vol = 0.3, freq = 1200, q = 1, when = 0, type = 'bandpass' }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // --- named effects used by the fight ---
  uiMove() { this.tone({ freq: 620, dur: 0.05, vol: 0.15, type: 'sine' }); }
  uiPick() { this.tone({ freq: 520, dur: 0.07, vol: 0.22 }); this.tone({ freq: 780, dur: 0.09, vol: 0.22, when: 0.06 }); }
  roundCall() { this.tone({ freq: 220, dur: 0.35, vol: 0.3, type: 'sawtooth' }); this.tone({ freq: 330, dur: 0.3, vol: 0.2, when: 0.05 }); }
  fightCall() {
    this.tone({ freq: 440, dur: 0.12, vol: 0.3, type: 'sawtooth' });
    this.tone({ freq: 880, dur: 0.3, vol: 0.3, type: 'sawtooth', when: 0.12 });
    this.noise({ dur: 0.2, vol: 0.12, freq: 3000 });
  }
  whoosh() { this.noise({ dur: 0.12, vol: 0.16, freq: 900, q: 2 }); }
  lightHit() { this.noise({ dur: 0.09, vol: 0.4, freq: 2400 }); this.tone({ freq: 180, freqEnd: 70, dur: 0.09, vol: 0.35, type: 'triangle' }); }
  heavyHit() {
    this.noise({ dur: 0.18, vol: 0.5, freq: 1500 });
    this.tone({ freq: 120, freqEnd: 40, dur: 0.2, vol: 0.5, type: 'triangle' });
    this.tone({ freq: 60, freqEnd: 30, dur: 0.22, vol: 0.4, type: 'sine' });
  }
  blockHit() { this.tone({ freq: 900, freqEnd: 500, dur: 0.07, vol: 0.25, type: 'square' }); this.noise({ dur: 0.06, vol: 0.18, freq: 4000 }); }
  parry() {
    // A bright metallic chime: two rising tones over a high shimmer — the sound
    // of a blow turned back on its maker, distinct from the dull block thud.
    this.tone({ freq: 1240, dur: 0.1, vol: 0.3, type: 'triangle' });
    this.tone({ freq: 1860, dur: 0.16, vol: 0.28, type: 'triangle', when: 0.05 });
    this.noise({ dur: 0.14, vol: 0.2, freq: 5200 });
  }
  creaseBreak() {
    // Paper giving up: three descending crumple bursts over a low tear.
    this.noise({ dur: 0.16, vol: 0.4, freq: 2600, q: 1.5 });
    this.noise({ dur: 0.14, vol: 0.34, freq: 1700, q: 1.5, when: 0.07 });
    this.noise({ dur: 0.2, vol: 0.3, freq: 900, q: 1.2, when: 0.14 });
    this.tone({ freq: 220, freqEnd: 55, dur: 0.3, vol: 0.3, type: 'triangle', when: 0.02 });
  }
  jump() { this.tone({ freq: 300, freqEnd: 620, dur: 0.12, vol: 0.12, type: 'sine' }); }
  dash() { this.noise({ dur: 0.1, vol: 0.14, freq: 1800, q: 3 }); }
  special() {
    this.tone({ freq: 220, freqEnd: 990, dur: 0.25, vol: 0.25, type: 'sawtooth' });
    this.noise({ dur: 0.25, vol: 0.2, freq: 2600 });
  }
  super() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, dur: 0.16, vol: 0.25, when: i * 0.07, type: 'sawtooth' }));
    this.noise({ dur: 0.5, vol: 0.22, freq: 3200 });
  }
  ko() {
    [392, 311, 233, 175].forEach((f, i) => this.tone({ freq: f, dur: 0.28, vol: 0.3, when: i * 0.16, type: 'triangle' }));
    this.noise({ dur: 0.6, vol: 0.3, freq: 900 });
  }
  winJingle() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ freq: f, dur: 0.22, vol: 0.22, when: i * 0.09, type: 'triangle' }));
  }
  countdownTick(final) {
    this.tone({ freq: final ? 880 : 440, dur: 0.1, vol: 0.25, type: 'square' });
  }

  // --- the fight groove: 16-step loop, minor-key bass riff + hats + snare ---
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this.musicStep = 0;
    // A-minor-ish riff: A1 A1 C2 E2 | A1 G1 E2 D2 …
    const bass = [55, 0, 55, 0, 65.4, 0, 82.4, 0, 55, 0, 49, 0, 82.4, 0, 73.4, 0];
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const s = this.musicStep % 16;
      const b = bass[s];
      if (b) this.musicNote(b, 0.22, 'sawtooth', 0.5);
      if (s % 4 === 2) this.musicNote(220, 0.05, 'square', 0.12); // hat tick
      if (s === 4 || s === 12) this.musicNoise(0.12, 0.25); // snare
      if (s === 0 || s === 8) this.musicNote(110, 0.3, 'sine', 0.5);
      this.musicStep += 1;
    }, 132); // ~113 BPM eighth notes
  }

  stopMusic() {
    if (this.musicTimer) { window.clearInterval(this.musicTimer); this.musicTimer = null; }
  }

  musicNote(freq, dur, type, vol) {
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  musicNoise(dur, vol) {
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }
}

'use strict';
// Everything you hear is synthesised: short chip effects and a gothic 16-bar loop.

const Sound = {
  ctx: null, sfxBus: null, musBus: null, sfxOn: true, musOn: true, last: {}, mode: 'title', step: 0, next: 0, noise: null,

  /** Browsers only allow audio after a user gesture, so this is called from input. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const c = (this.ctx = new AC());
      const comp = c.createDynamicsCompressor();
      comp.connect(c.destination);
      this.sfxBus = c.createGain();
      this.musBus = c.createGain();
      this.sfxBus.connect(comp);
      this.musBus.connect(comp);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolume();
      this.next = c.currentTime + 0.1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  applyVolume() {
    if (!this.ctx) return;
    this.sfxBus.gain.value = this.sfxOn ? 0.5 : 0;
    this.musBus.gain.value = this.musOn ? 0.3 : 0;
  },

  tone(type, f0, f1, dur, vol, when = 0, bus = this.sfxBus) {
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  hiss(freq, dur, vol, type = 'bandpass', when = 0, bus = this.sfxBus, f1 = freq) {
    const t = this.ctx.currentTime + when;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (f1 !== freq) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t, Math.random() * 0.5, dur + 0.02);
  },

  /** Play a named effect. Each one is rate limited so hordes do not turn to noise. */
  play(name) {
    if (!this.ctx || !this.sfxOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const gap = { hit: 0.05, kill: 0.06, gem: 0.04, throw: 0.07, flame: 0.12 }[name] || 0.08;
    if (now - (this.last[name] || -1) < gap) return;
    const since = now - (this.last[name] || -1);
    this.last[name] = now;
    switch (name) {
      case 'hit': this.hiss(1600, 0.05, 0.22); this.tone('square', 210, 120, 0.05, 0.05); break;
      case 'kill': this.hiss(700, 0.1, 0.3, 'lowpass', 0, this.sfxBus, 200); this.tone('square', 180, 60, 0.09, 0.07); break;
      case 'gem':
        this.gemRun = since < 0.5 ? Math.min(14, (this.gemRun || 0) + 1) : 0;
        this.tone('square', 660 * Math.pow(1.059, this.gemRun), 990 * Math.pow(1.059, this.gemRun), 0.07, 0.07);
        break;
      case 'throw': this.hiss(2200, 0.08, 0.14, 'bandpass', 0, this.sfxBus, 900); break;
      case 'swing': this.hiss(500, 0.18, 0.4, 'bandpass', 0, this.sfxBus, 1800); break;
      case 'clang': this.tone('triangle', 880, 840, 0.25, 0.18); this.tone('square', 1320, 1290, 0.12, 0.04); break;
      case 'flame': this.hiss(900, 0.16, 0.16, 'lowpass', 0, this.sfxBus, 400); break;
      case 'splash': this.hiss(1200, 0.2, 0.25, 'lowpass', 0, this.sfxBus, 300); this.tone('sine', 300, 120, 0.12, 0.15); break;
      case 'pop': this.tone('square', 300, 900, 0.08, 0.1); break;
      case 'whistle': this.tone('sine', 1500, 2300, 0.5, 0.06); break;
      case 'boom': this.hiss(500, 0.45, 0.8, 'lowpass', 0, this.sfxBus, 60); this.tone('sine', 130, 35, 0.4, 0.6); break;
      case 'hurt': this.tone('sawtooth', 240, 90, 0.14, 0.2); this.hiss(400, 0.1, 0.25, 'lowpass'); break;
      case 'coin': this.tone('square', 988, 988, 0.06, 0.08); this.tone('square', 1319, 1319, 0.16, 0.08, 0.06); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.14, 0.2, i * 0.06)); break;
      case 'level': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.16, 0.1, i * 0.06)); break;
      case 'chest': [262, 330, 392, 523, 392, 523, 659, 784, 1047].forEach((f, i) => { this.tone('square', f, f, 0.2, 0.09, i * 0.11); this.tone('triangle', f / 2, f / 2, 0.2, 0.2, i * 0.11); }); break;
      case 'fuse': [294, 370, 440, 587, 740, 880, 1175].forEach((f, i) => { this.tone('sawtooth', f, f * 1.01, 0.4, 0.07, i * 0.07); this.tone('square', f * 2, f * 2, 0.3, 0.04, i * 0.07); }); this.hiss(3000, 0.9, 0.2, 'highpass'); break;
      case 'boss': this.tone('sawtooth', 110, 55, 1.1, 0.3); this.tone('sawtooth', 116, 58, 1.1, 0.3); this.hiss(200, 1, 0.4, 'lowpass'); break;
      case 'move': this.tone('square', 520, 520, 0.03, 0.05); break;
      case 'select': this.tone('square', 520, 780, 0.09, 0.1); break;
      case 'deny': this.tone('square', 180, 130, 0.14, 0.1); break;
      case 'dead': [440, 415, 392, 370, 349, 294, 220].forEach((f, i) => this.tone('square', f, f * 0.97, 0.3, 0.1, i * 0.16)); break;
      case 'win': [523, 523, 523, 698, 880, 784, 698, 880, 1047].forEach((f, i) => { this.tone('square', f, f, 0.24, 0.1, i * 0.14); this.tone('triangle', f / 2, f / 2, 0.24, 0.2, i * 0.14); }); break;
    }
  },

  // -------------------------------------------------------------- music
  // 16 bars, 16 steps each. Lead cells are eighth notes; '.' holds a rest.
  chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A', 'F', 'C', 'Dm', 'A', 'Bb', 'C', 'Dm', 'A'],
  chordNotes: { Dm: [50, 53, 57, 62], Bb: [46, 50, 53, 58], Gm: [43, 46, 50, 55], A: [45, 49, 52, 57], F: [41, 45, 48, 53], C: [48, 52, 55, 60] },
  lead: [
    '74 . 77 76 74 . 69 .', '70 . 74 72 70 . 65 .', '67 . 70 69 67 70 74 70', '73 . 76 . 81 . 79 76',
    '77 . 81 79 77 76 74 .', '74 . 77 76 74 72 70 .', '70 69 67 . 70 . 74 .', '73 74 76 73 69 . . .',
    '77 . 81 . 84 . 81 .', '79 . 76 . 72 . 76 79', '77 76 74 . 69 . 74 77', '76 . 73 . 69 . 73 76',
    '74 . 70 . 74 77 . .', '76 . 72 . 76 79 . .', '81 79 77 76 77 76 74 .', '73 . 76 . 81 . . .',
  ].map((b) => b.split(' ').map((n) => (n === '.' ? 0 : +n))),

  /** Called every frame; schedules notes slightly ahead of the clock. */
  update() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const sp = 60 / (this.mode === 'boss' ? 168 : this.mode === 'title' ? 112 : 146) / 4;
    if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.14) {
      if (this.musOn) this.scheduleStep(this.next - this.ctx.currentTime, sp);
      this.next += sp;
      this.step = (this.step + 1) % 256;
    }
  },
  scheduleStep(w, sp) {
    const bar = this.step >> 4;
    const s = this.step & 15;
    const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const ch = this.chordNotes[this.chords[bar]];
    const B = this.musBus;
    const full = this.mode !== 'title';
    const arp = [0, 1, 2, 3, 2, 1, 2, 1][s % 8];
    if (full || s % 2 === 0) this.tone('square', hz(ch[arp] + 12), hz(ch[arp] + 12), sp * 0.9, full ? 0.06 : 0.09, w, B);
    if (s % 2 === 0) {
      const oct = s % 4 === 2 ? 0 : -12;
      if (full || s % 8 === 0) this.tone('triangle', hz(ch[0] + oct), hz(ch[0] + oct), sp * (full ? 1.9 : 7), 0.42, w, B);
      const n = this.lead[bar][s / 2];
      if (n) {
        this.tone(full ? 'sawtooth' : 'triangle', hz(n), hz(n), sp * 3, full ? 0.1 : 0.22, w, B);
        if (full) this.tone('square', hz(n + 12), hz(n + 12), sp * 1.6, 0.025, w, B);
      }
    }
    if (full) {
      if (s === 0 || s === 8 || (s === 10 && bar % 2) || (this.mode === 'boss' && s % 4 === 0)) this.tone('sine', 140, 42, 0.13, 0.75, w, B);
      if (s === 4 || s === 12) this.hiss(1800, 0.11, 0.32, 'bandpass', w, B);
      if (s % 2 === 0) this.hiss(7000, 0.03, s % 4 === 2 ? 0.14 : 0.07, 'highpass', w, B);
    }
  },
};

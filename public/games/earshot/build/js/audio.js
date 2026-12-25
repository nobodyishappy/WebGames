// The band. Nothing is recorded: every note is worked out and synthesised as it plays.
import { random, clamp } from './math.js';

const SCALE = [0, 2, 4, 7, 9]; // five notes that never argue
const CHORDS = [[0, 9, 5, 7], [0, 5, 2, 7], [9, 5, 0, 7], [0, 4, 9, 5]]; // roots in semitones, one a bar
const MINOR = new Set([9, 2, 4]);
const STEPS = 16;

export class Band {
  constructor() {
    this.parts = []; this.volume = .8; this.life = 0; this.towers = 0; this.onNote = () => {};
    this.beat = 0; this.next = 0; this.key = 0; this.tempo = 92; this.wild = new Set(); this.seed = 1; this.playing = false;
  }
  /** Browsers only allow sound after a click or key press. */
  start() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    const ac = this.ac = new AC();
    this.out = ac.createGain(); this.out.gain.value = this.volume ** 1.6;
    const squash = ac.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 5;
    this.out.connect(squash).connect(ac.destination);
    this.band = ac.createGain(); this.band.gain.value = .8; this.band.connect(this.out);
    const hall = ac.createConvolver(), n = ac.sampleRate * 2.4, ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    hall.buffer = ir;
    this.hall = ac.createGain(); this.hall.gain.value = .34; this.hall.connect(hall).connect(this.out);
    const len = ac.sampleRate * 2, buf = this.noise = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // wind over bare ground, and the hiss of the towers
    const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(0, Math.random()); return { b, g }; };
    this.wind = loop('bandpass', 320, 1.1);
    this.hiss = loop('highpass', 2600, .4);
    this.stream = loop('bandpass', 1500, .7);
  }
  get now() { return this.ac?.state === 'running' ? this.ac.currentTime : performance.now() / 1000; }
  setVolume(v) { this.volume = v; if (this.out) this.out.gain.setTargetAtTime(v ** 1.6, this.ac.currentTime, .05); }
  /** The tune of a level. */
  tune(key, seed) {
    this.key = key; this.seed = seed; this.tempo = 84 + (seed % 5) * 5; this.chords = CHORDS[seed % CHORDS.length]; this.beat = 0; this.next = 0; this.wild.clear(); this.parts = [];
    const r = random(seed * 77 + 3);
    let at = 5 + Math.floor(r() * 3);
    // eight bars of melody: a walk up and down the scale with room to breathe
    this.melody = Array.from({ length: 32 }, (_, k) => { if (k % 4 === 0) at = 4 + Math.floor(r() * 5); else at = clamp(at + Math.floor(r() * 5) - 2, 2, 10); return r() < (k % 4 === 3 ? .35 : .72) ? at : null; });
    this.chime = Array.from({ length: STEPS }, () => r());
  }
  setParts(list) { this.parts = list; }
  scale(n, base) { return base + this.key + 12 * Math.floor(n / 5) + SCALE[((n % 5) + 5) % 5]; }
  /** Call every frame: books the notes that fall in the next moment. */
  update() {
    const now = this.now, len = 60 / this.tempo / 4;
    if (this.ac) {
      const t = this.ac.currentTime, hush = 1 - this.life;
      this.wind.g.gain.setTargetAtTime(.012 + hush * .05 * (1 + .5 * Math.sin(now * .37)), t, .4);
      this.wind.b.frequency.setTargetAtTime(300 + 130 * Math.sin(now * .23) + 60 * Math.sin(now * .71), t, .5);
      this.hiss.g.gain.setTargetAtTime(this.towers ? .006 + .012 * Math.random() * this.towers : 0, t, .06);
      this.stream.g.gain.setTargetAtTime(.010 * clamp((this.water ?? 0) / 8), t, .6);
    }
    if (!this.playing) { this.next = 0; return; }
    if (!this.next || this.next < now - .5 || this.next > now + 2) this.next = now + .08;
    while (this.next < now + .14) { this.step(this.beat++, this.next, len); this.next += len; }
  }
  step(beat, t, len) {
    const k = beat % STEPS, bar = Math.floor(beat / STEPS), root = this.chords[bar % 4], count = {};
    t += k % 2 ? len * .12 : 0; // a little swing
    if (this.life > .3 && Math.random() < .018 * this.life) this.chirp(t, Math.random() * 1.6 - .8, .05);
    for (const p of this.parts) {
      const n = (count[p.tool] = (count[p.tool] ?? -1) + 1), pan = clamp(p.pan ?? 0, -.7, .7), wild = this.wild.has(p.id);
      const say = (f, ...a) => { this[f](t, ...a); this.onNote(p, t); };
      const soft = 1 / Math.sqrt(1 + n);
      if (p.tool === 'bell') {
        if (k % 4 === (n * 2) % 4 && this.chime[(k + n * 3) % STEPS] < .5) { const m = this.scale(this.near(root, 5 + Math.floor(this.chime[(k * 3 + n + bar) % STEPS] * 6)), 72); say(wild ? 'chirp' : 'ding', ...(wild ? [pan, .11, m] : [m, .15 * soft, pan])); }
      } else if (p.tool === 'drum') {
        const hit = n % 2 ? [3, 6, 11, 14] : [0, 7, 10];
        if (hit.includes(k)) say(wild ? 'croak' : 'thump', (k === 0 ? 1 : .6) * soft, pan, n);
      } else if (p.tool === 'tuba') {
        const hit = { 0: 0, 6: n % 2 ? 12 : 0, 8: 7, 14: bar % 2 ? 7 : null }[k];
        if (hit !== undefined && hit !== null && !(n > 1 && k !== 0)) say(wild ? 'hoot' : 'oompah', 36 + this.key + (root > 6 ? root - 12 : root) + hit + (n % 2 ? 12 : 0), len * (k === 0 ? 4 : 1.8), .3 * soft, pan);
      } else if (p.tool === 'horn') {
        if (k % 4 === 0) { const m = this.melody[(bar % 8) * 4 + k / 4]; if (m !== null) say(wild ? 'whistle' : 'blow', this.scale(this.near(root, m - (n % 2) * 2), 60), len * 3.6, .13 * soft, pan); }
      } else if (p.tool === 'harp') {
        const chord = [0, MINOR.has(root) ? 3 : 4, 7, 12, MINOR.has(root) ? 15 : 16, 19], up = [0, 2, 3, 4, 5, 4, 3, 2];
        if (k % 2 === n % 2) say(wild ? 'cricket' : 'pluck', 60 + this.key + (root > 6 ? root - 12 : root) + chord[up[(k >> 1) % 8]], .13 * soft, pan);
      }
    }
  }
  /** The scale step nearest to one that sits well on the bar's chord. */
  near(root, n) { const at = SCALE.indexOf(root); return at < 0 ? n : n + (Math.abs(((n - at) % 5 + 5) % 5) === 1 ? -1 : 0); }

  // ---------- voices ----------
  env(t, peak, attack, decay, pan = 0, wet = .5) {
    const ac = this.ac, g = ac.createGain(), p = ac.createStereoPanner(), w = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0004, t + attack + decay);
    p.pan.value = pan; w.gain.value = wet;
    g.connect(p); p.connect(this.band); p.connect(w).connect(this.hall);
    return g;
  }
  osc(type, f, t, len, to) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(t + len + .05); return o; }
  live(t) { return this.ac?.state === 'running' && this.volume > 0 && t >= this.ac.currentTime - .02; }
  ding(t, m, v = .16, pan = 0, long = 2.2) {
    if (!this.live(t)) return;
    const f = 440 * 2 ** ((m - 69) / 12);
    for (const [k, a, d] of [[1, 1, 1], [2.01, .45, .7], [3.02, .28, .45], [4.7, .16, .22], [6.8, .08, .12]]) this.osc('sine', f * k, t, long * d, this.env(t, v * a, .002, long * d, pan, .7));
  }
  pluck(t, m, v = .13, pan = 0) {
    if (!this.live(t)) return;
    const f = 440 * 2 ** ((m - 69) / 12), g = this.env(t, v, .003, .9, pan, .6), l = this.ac.createBiquadFilter();
    l.type = 'lowpass'; l.frequency.setValueAtTime(f * 7, t); l.frequency.exponentialRampToValueAtTime(f * 1.3, t + .35); l.connect(g);
    this.osc('triangle', f, t, .9, l); this.osc('sawtooth', f * 1.003, t, .5, this.gain(.22, l));
  }
  gain(v, to) { const g = this.ac.createGain(); g.gain.value = v; g.connect(to); return g; }
  thump(t, v = 1, pan = 0, n = 0) {
    if (!this.live(t)) return;
    const o = this.osc('sine', 150 + n * 26, t, .4, this.env(t, .42 * v, .002, .32, pan, .25));
    o.frequency.exponentialRampToValueAtTime(58 + n * 14, t + .13);
    this.hush(t, .05, 1700, .16 * v, pan);
  }
  hush(t, len, f, v, pan = 0, type = 'bandpass') { const s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(); s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = .8; s.connect(b).connect(this.env(t, v, .003, len, pan, .4)); s.start(t, Math.random()); s.stop(t + len + .1); return b; }
  brass(t, m, len, v, pan, bright, slide) {
    if (!this.live(t)) return;
    const f = 440 * 2 ** ((m - 69) / 12), ac = this.ac, g = ac.createGain(), l = ac.createBiquadFilter(), p = ac.createStereoPanner(), w = ac.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setValueAtTime(v * .85, t + len * .7); g.gain.linearRampToValueAtTime(0, t + len + .12);
    l.type = 'lowpass'; l.Q.value = 1.2; l.frequency.setValueAtTime(f * 1.5, t); l.frequency.linearRampToValueAtTime(f * bright, t + .09); l.frequency.linearRampToValueAtTime(f * bright * .6, t + len);
    p.pan.value = pan; w.gain.value = .55; l.connect(g).connect(p); p.connect(this.band); p.connect(w).connect(this.hall);
    for (const [type, k, a] of [['sawtooth', 1, .7], ['sawtooth', 1.004, .45], ['triangle', 1, .7]]) {
      const o = this.osc(type, f * k * (slide ? .97 : 1), t, len + .12, this.gain(a, l));
      if (slide) { o.frequency.linearRampToValueAtTime(f * k, t + .07); const s = this.osc('sine', 5.2, t + .2, Math.max(.05, len - .1), this.gain(f * .006, o.frequency)); s.onended = null; }
    }
  }
  oompah(t, m, len, v = .3, pan = 0) { this.brass(t, m, len * .8, v, pan, 5, false); }
  blow(t, m, len, v = .13, pan = 0) { this.brass(t, m, len, v, pan, 4.2, true); }
  // the same parts, once the animals have learned them
  chirp(t, pan = 0, v = .1, m = 0) {
    if (!this.live(t)) return;
    const f = m ? 440 * 2 ** ((m + 12 - 69) / 12) : 2400 + Math.random() * 1600, n = m ? 2 : 2 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const a = t + k * .085, o = this.osc('sine', f * 1.22, a, .08, this.env(a, v * (m ? 2 : 1), .008, m ? .13 : .075, pan, .8)); o.frequency.exponentialRampToValueAtTime(f * (k % 2 ? 1.1 : .97), a + .07); }
  }
  croak(t, v = 1, pan = 0, n = 0) {
    if (!this.live(t)) return;
    const b = this.ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.setValueAtTime(420 + n * 160, t); b.frequency.linearRampToValueAtTime(900 + n * 200, t + .12); b.Q.value = 5; b.connect(this.env(t, 1.7 * v, .01, .2, pan, .5));
    const o = this.osc('sawtooth', 74 + n * 22, t, .18, b); o.frequency.linearRampToValueAtTime(108 + n * 22, t + .14);
  }
  hoot(t, m, len, v = .3, pan = 0) {
    if (!this.live(t)) return;
    const f = 440 * 2 ** ((m + 24 - 69) / 12), o = this.osc('sine', f * .94, t, len, this.env(t, v * 1.25, .05, len * 1.3, pan, .9));
    o.frequency.linearRampToValueAtTime(f, t + .07); this.hush(t, len * .6, f * 2, v * .06, pan);
  }
  whistle(t, m, len, v = .13, pan = 0) {
    if (!this.live(t)) return;
    const f = 440 * 2 ** ((m + 12 - 69) / 12), o = this.osc('sine', f * .96, t, len, this.env(t, v * 1.7, .05, len * 1.3, pan, .9));
    o.frequency.linearRampToValueAtTime(f, t + .06); this.osc('sine', 6, t + .15, len, this.gain(f * .012, o.frequency));
  }
  cricket(t, m, v = .13, pan = 0) {
    if (!this.live(t)) return;
    const f = 440 * 2 ** ((m + 24 - 69) / 12);
    for (let k = 0; k < 2; k++) this.osc('triangle', f, t + k * .04, .1, this.env(t + k * .04, v * 1.1, .003, .09, pan, .6));
  }

  // ---------- one-off sounds ----------
  /** The first note of an instrument that has just been put down. */
  place(tool) {
    const t = this.ac?.currentTime ?? 0;
    if (!this.live(t)) return;
    const k = this.key;
    if (tool === 'bell') { this.ding(t, 72 + k, .26, 0, 3.4); this.ding(t + .09, 79 + k, .14); this.hush(t + .1, 1.6, 3400, .035, 0, 'highpass'); }
    if (tool === 'drum') for (const [d, v] of [[0, 1], [.13, .7], [.26, 1.2]]) this.thump(t + d, v);
    if (tool === 'tuba') { this.oompah(t, 36 + k, .5, .42); this.oompah(t + .22, 43 + k, .7, .36); }
    if (tool === 'horn') { this.blow(t, 60 + k, .22, .2); this.blow(t + .2, 67 + k, .95, .24); }
    if (tool === 'harp') [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.pluck(t + i * .055, 55 + k + n, .15));
  }
  ui(kind) {
    const t = this.ac?.currentTime ?? 0;
    if (!this.live(t)) return;
    if (kind === 'pick') this.pluck(t, 72 + this.key, .1);
    if (kind === 'turn') this.pluck(t, 67 + this.key, .08);
    if (kind === 'no') { this.oompah(t, 34, .14, .16); this.oompah(t + .13, 33, .2, .16); }
    if (kind === 'undo') { this.pluck(t, 67 + this.key, .1); this.pluck(t + .08, 60 + this.key, .1); }
    if (kind === 'home') [0, 4, 7, 12].forEach((n, i) => this.ding(t + i * .08, 72 + this.key + n, .1, 0, 1.2));
    if (kind === 'zap') { for (let k = 0; k < 6; k++) this.hush(t + k * .05 + Math.random() * .03, .05, 900 + Math.random() * 3000, .22); const o = this.osc('sawtooth', 420, t, .8, this.env(t, .12, .01, .75)); o.frequency.exponentialRampToValueAtTime(30, t + .7); }
    if (kind === 'bow') this.ding(t, 84 + this.key + SCALE[Math.floor(Math.random() * 5)], .12, 0, 1.4);
    if (kind === 'end') [0, 7, 12, 16, 19, 24].forEach((n, i) => { this.ding(t + i * .12, 60 + this.key + n, .14, 0, 3); this.pluck(t + i * .12, 60 + this.key + n, .12); });
  }
}

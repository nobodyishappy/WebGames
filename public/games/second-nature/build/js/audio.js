// Music and sound, all synthesised. The land starts with wind and one far-off piano, and gains voices as it heals.
const SCALE = [0, 2, 4, 7, 9], CHORDS = [[0, 7, 14, 16], [-3, 4, 12, 16], [-7, 5, 12, 21], [-5, 7, 14, 19], [-10, 2, 9, 17], [-3, 9, 16, 19]];
const hz = (m) => 440 * 2 ** ((m - 69) / 12), rand = (a, b) => a + Math.random() * (b - a);

export class Sound {
  constructor() { this.music = .7; this.effects = .8; this.life = 0; this.water = 0; this.dusk = 0; this.rain = 0; this.last = {}; this.run = 0; this.runAt = 0; this.bar = 0; this.next = 0; }
  /** Browsers only allow sound after a click or key press. */
  start() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; } const AC = window.AudioContext ?? window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC(), g = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; }, press = ac.createDynamicsCompressor(); press.threshold.value = -14; press.ratio.value = 5; press.knee.value = 12; press.connect(ac.destination);
    this.out = g(3.4, press); this.song = g(this.music, this.out); this.fx = g(this.effects, this.out); this.air = g(this.effects, this.out);
    const n = ac.sampleRate * 3.4, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * (.55 - .4 * i / n); d[i] = lp * (1 - i / n) ** 2.6; } } const hall = ac.createConvolver(); hall.buffer = ir; this.hall = g(.55, hall); hall.connect(this.out);
    const len = ac.sampleRate * 3, b = this.noise = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = ac.createBufferSource(), k = ac.createBiquadFilter(), v = g(0, this.air); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; s.connect(k).connect(v); s.start(0, Math.random() * 2); return { k, v: v.gain }; };
    this.wind = loop('bandpass', 380, .8); this.brook = loop('bandpass', 1300, .5); this.shower = loop('highpass', 1900, .3); this.leaves = loop('bandpass', 3300, .5);
  }
  set(music, effects) { this.music = music; this.effects = effects; if (this.ac) { this.song.gain.setTargetAtTime(music, this.ac.currentTime, .1); this.fx.gain.setTargetAtTime(effects, this.ac.currentTime, .1); this.air.gain.setTargetAtTime(effects, this.ac.currentTime, .1); } }
  // ---------- instruments ----------
  tone(t, f, len, v, { type = 'sine', to = this.fx, attack = .005, wet = .4, pan = 0, slide = 0, cut = 0 } = {}) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(attack + .02, len)); p.pan.value = pan; let n = o; if (cut) { const k = ac.createBiquadFilter(); k.type = 'lowpass'; k.frequency.value = cut; o.connect(k); n = k; } n.connect(g).connect(p).connect(to); if (wet) { const w = ac.createGain(); w.gain.value = wet * (to === this.song ? this.music : this.effects); p.connect(w).connect(this.hall); } o.start(t); o.stop(t + len + .05); }
  hiss(t, len, v, f, q = 1, { type = 'bandpass', to = 0, wet = .2, attack = .01 } = {}) { const ac = this.ac, s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; k.type = type; k.frequency.setValueAtTime(f, t); if (to) k.frequency.exponentialRampToValueAtTime(to, t + len); k.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(k).connect(g).connect(this.fx); if (wet) { const w = ac.createGain(); w.gain.value = wet * this.effects; g.connect(w).connect(this.hall); } s.start(t, Math.random() * 2); s.stop(t + len + .05); }
  piano(t, m, v, len = 3.4, pan = 0) { const o = { to: this.song, wet: .5, pan, attack: .008 }; this.tone(t, hz(m), len, v, { ...o, type: 'triangle', cut: 1100 + v * 6000 }); this.tone(t, hz(m) * 2.001, len * .55, v * .28, o); this.tone(t, hz(m) * 3.004, len * .25, v * .10, o); }
  kalimba(t, m, v, pan = 0, to = this.fx) { this.tone(t, hz(m), .95, v, { to, pan, wet: .45, attack: .003 }); this.tone(t, hz(m) * 5.4, .07, v * .22, { to, pan, wet: .2, attack: .001 }); }
  pad(t, m, v, len) { for (const d of [-.06, .05]) this.tone(t, hz(m + d), len, v, { type: 'sawtooth', to: this.song, attack: len * .42, wet: .6, cut: 480 + this.life * 420, pan: d * 9 }); }
  bird(t, v = .03) { const f = rand(2300, 4200), n = 2 + Math.floor(rand(0, 5)), pan = rand(-.9, .9), up = Math.random() < .5; for (let k = 0; k < n; k++) this.tone(t + k * rand(.09, .15), f * (1 + .07 * Math.sin(k * 2.2)), .085, v * rand(.6, 1), { pan, slide: up ? 1.25 : .8, wet: .6, attack: .012 }); }
  // ---------- every frame ----------
  update() {
    if (!this.ac || this.ac.state !== 'running') return; const t = this.ac.currentTime, L = this.life, dry = 1 - L;
    this.wind.v.setTargetAtTime(.022 + .05 * dry * (1 + .5 * Math.sin(t * .31)), t, .6); this.wind.k.frequency.setTargetAtTime(330 + 150 * Math.sin(t * .19) + 60 * Math.sin(t * .63), t, .8); this.brook.v.setTargetAtTime(.030 * this.water, t, .5); this.leaves.v.setTargetAtTime(.010 * L * (1 + .7 * Math.sin(t * .27 + 1)), t, .8); this.shower.v.setTargetAtTime(.060 * this.rain, t, .5);
    if (Math.random() < .0022 + .010 * L * (1 - this.dusk) && L > .22) this.bird(t + .05, .012 + .018 * L); if (this.dusk > .4 && Math.random() < .03) for (let k = 0; k < 3; k++) this.tone(t + k * .045, 4300 + rand(-60, 60), .03, .006, { pan: rand(-.8, .8), wet: .3 });
    if (!this.next || this.next < t - 1) this.next = t + .4; while (this.next < t + .3) { this.phrase(this.next); this.next += 6.4; }
  }
  phrase(t) {
    const L = this.life, c = CHORDS[Math.floor(this.bar / 2) % CHORDS.length], root = 50, b = this.bar++; if (b % 9 === 8) return; // room to breathe
    this.piano(t, root - 12 + c[0] + (c[0] < -6 ? 12 : 0), .075, 6); const n = 2 + Math.floor(L * 4 + rand(0, 2)); for (let k = 0; k < n; k++) this.piano(t + rand(.2, 5.6), root + 12 + c[1 + Math.floor(rand(0, 3))] + (Math.random() < .25 * L ? 12 : 0), rand(.028, .06), rand(2.6, 4.6), rand(-.5, .5));
    if (L > .12) for (const m of c.slice(1)) this.pad(t, root + m, .0042 + .0058 * L, 8.4);
    if (L > .38 && b % 2) { let at = Math.floor(rand(3, 8)); for (let k = 0; k < 7; k++) { if (Math.random() < .7) this.kalimba(t + k * .8 + rand(0, .02), root + 24 + 12 * Math.floor(at / 5) + SCALE[at % 5] - 12, .035 * L, rand(-.6, .6), this.song); at = Math.max(1, Math.min(10, at + Math.floor(rand(-2, 3)))); } }
    if (L > .62) this.pad(t + .4, root - 12 + c[0] + (c[0] < -6 ? 12 : 0), .011 * L, 7);
  }
  // ---------- things that happen ----------
  often(k, gap) { const t = this.ac.currentTime; if (t - (this.last[k] ?? -9) < gap) return false; this.last[k] = t; return true; }
  play(what, i, extra) {
    if (!this.ac || this.ac.state !== 'running') return; const t = this.ac.currentTime + .01, T = (...a) => this.tone(t, ...a);
    if (what === 'grow') { if (!this.often('grow', .042)) return; if (t - this.runAt > .7) this.run = 0; this.runAt = t; const k = this.run++, m = 62 + 12 * Math.floor(k / 5) + SCALE[k % 5]; this.kalimba(t, k < 21 ? m : m - 12 * Math.ceil((k - 20) / 10), .095 / (1 + k * .035), rand(-.4, .4)); }
    else if (what === 'drop') { T(900, .55, .035, { slide: .45, attack: .1 }); this.hiss(t, .6, .03, 700, 1, { to: 1500, attack: .3 }); }
    else if (what === 'land') { T(120, .22, .22, { slide: .5 }); this.hiss(t, .18, .10, 500, .8); }
    else if (what === 'unfold') for (let k = 0; k < 6; k++) { this.hiss(t + k * .055, .03, .2, 1800 + k * 260, 5); this.tone(t + k * .055, 330 * (1 + k * .16), .06, .06, { type: 'triangle', wet: .15 }); }
    else if (what === 'mast') { this.hiss(t, 1.1, .08, 300, 1.4, { to: 900, attack: .4 }); [0, 7, 12].forEach((m, k) => this.kalimba(t + k * .09, 62 + m, .07)); }
    else if (what === 'purifier') { this.tone(t, 70, .9, .10, { type: 'triangle', slide: 1.7, attack: .2 }); this.hiss(t, .9, .05, 400, 2, { to: 1400, attack: .4 }); }
    else if (what === 'pump') { for (let k = 0; k < 4; k++) this.tone(t + k * .1, 260 + k * 70, .13, .08, { slide: 1.6 }); }
    else if (what === 'sprinkler') this.hiss(t, .9, .07, 4200, 1.2, { attack: .1 });
    else if (what === 'reeds') [0, 4, 7, 11].forEach((m, k) => this.kalimba(t + k * .07, 57 + m, .06)); else if (what === 'nursery') [0, 4, 7, 12].forEach((m, k) => this.kalimba(t + k * .08, 62 + m, .06));
    else if (what === 'hive') for (let k = 0; k < 5; k++) this.tone(t + k * .13, 210 + rand(-25, 25), .18, .045, { type: 'sawtooth', cut: 900, attack: .05 }); else if (what === 'hut') [0, 5, 9].forEach((m, k) => this.piano(t + k * .1, 62 + m, .08, 1.6));
    else if (what === 'water') { if (this.often('water', .05)) this.tone(t, rand(480, 1100), .12, .07, { slide: rand(1.3, 1.9), pan: rand(-.5, .5) }); }
    else if (what === 'fire') { this.hiss(t, .7, .16, 300, .7, { to: 900, attack: .15 }); } else if (what === 'burn') { if (this.often('burn', .05)) { this.hiss(t, .4, .16, rand(500, 1200), .8); if (Math.random() < .5) this.hiss(t + rand(0, .2), .02, .3, 2600, 3); } }
    else if (what === 'dig') { if (this.often('dig', .08)) { this.hiss(t, .18, .3, 260, 1.2); this.tone(t, 85, .14, .22, { type: 'triangle' }); } } else if (what === 'rumble') { this.tone(t, 52, .9, .26, { slide: .7, attack: .06 }); this.hiss(t, .8, .13, 170, .9); }
    else if (what === 'fold') { if (this.often('fold', .05)) for (let k = 0; k < 4; k++) this.tone(t + k * .05, 640 * (1 - k * .13), .06, .09, { type: 'triangle' }); } else if (what === 'lift') { if (this.often('lift', .1)) this.kalimba(t, 74 + SCALE[Math.floor(rand(0, 5))], .045); } else if (what === 'step') { if (this.often('step', .15)) this.tone(t, 520, .06, .02, { slide: 1.4 }); }
    else if (what === 'tick') T(1250, .05, .09, { type: 'triangle', wet: 0 }); else if (what === 'no') { T(196, .14, .11, { type: 'triangle' }); this.tone(t + .09, 165, .18, .10, { type: 'triangle' }); } else if (what === 'page') this.hiss(t, .28, .22, 1600, .8, { to: 3600, attack: .08 }); else if (what === 'back') [7, 4, 0].forEach((m, k) => this.kalimba(t + k * .06, 62 + m, .05));
    else if (what === 'chapter') [0, 7, 12, 16, 19, 24].forEach((m, k) => { this.piano(t + k * .16, 50 + m, .11, 4.2, (k - 3) * .15); this.kalimba(t + k * .16 + .05, 62 + m, .04); }); else if (what === 'rain') { this.tone(t, 48, 2.6, .20, { slide: .75, attack: .25 }); this.hiss(t, 2.4, .10, 140, .7, { attack: .3 }); [0, 4, 9, 14].forEach((m, k) => this.piano(t + 1 + k * .2, 62 + m, .08, 3.4)); } else if (what === 'mist') [14, 9, 7].forEach((m, k) => this.piano(t + k * .24, 62 + m, .07, 3.6));
    else if (what === 'home') { [0, 4, 7, 9, 12].forEach((m, k) => this.kalimba(t + k * .1, 64 + m, .08)); this.piano(t, 52, .10, 3); } else if (what === 'ship') { [0, 7, 14, 16].forEach((m) => this.pad(t, 50 + m, .014, 9)); this.piano(t, 38, .12, 7); } else if (what === 'away') [0, 7, 12, 16, 19, 23, 24, 28].forEach((m, k) => this.piano(t + k * .3, 50 + m, .10, 5, (k - 4) * .12));
  }
}

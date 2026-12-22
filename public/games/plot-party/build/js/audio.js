// Sound, all synthesised. Nothing plays until the first click or key.
import { NOTES } from './data.js';

let ctx, out, noise, volume = .7, nextNote = 0;

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = volume;
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(v, ctx.currentTime, .03); }

function tone(f, { to = f, t = .15, v = .2, type = 'sine', at = 0, attack = .008 } = {}) {
  if (!ctx || v <= .001) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f, s);
  o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(0, s);
  g.gain.linearRampToValueAtTime(v, s + attack);
  g.gain.exponentialRampToValueAtTime(.0001, s + t);
  o.connect(g).connect(out);
  o.start(s);
  o.stop(s + t + .02);
}
function hiss(f, { t = .15, v = .2, q = 1, at = 0 } = {}) {
  if (!ctx || v <= .001) return;
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at;
  n.buffer = noise;
  b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(v, s);
  g.gain.exponentialRampToValueAtTime(.0001, s + t);
  n.connect(b).connect(g).connect(out);
  n.start(s, Math.random() * .5, t + .02);
}

export const sfx = {
  step: () => hiss(700 + Math.random() * 300, { t: .06, v: .07 }),
  hop: () => tone(240, { to: 420, t: .12, v: .1 }),
  till: () => { hiss(320, { t: .16, v: .4 }); tone(130, { to: 70, t: .12, v: .25 }); },
  plant: () => { tone(420, { to: 640, t: .1, v: .18 }); hiss(900, { t: .08, v: .12 }); },
  pour: () => hiss(1500 + Math.random() * 900, { t: .12, v: .1, q: 2 }),
  perfect: () => [660, 880, 1320].forEach((f, i) => tone(f, { t: .22, v: .13, at: i * .06 })),
  okay: () => tone(520, { t: .12, v: .12 }),
  soggy: () => tone(300, { to: 130, t: .28, v: .16, type: 'triangle' }),
  tug: (p = 0) => { tone(170 + p * 260, { to: 240 + p * 330, t: .09, v: .2, type: 'triangle' }); hiss(500, { t: .06, v: .14 }); },
  pop: () => { tone(280, { to: 900, t: .12, v: .25 }); [523, 659, 784].forEach((f, i) => tone(f, { t: .25, v: .12, at: .08 + i * .07 })); },
  rare: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, { t: .5, v: .13, at: i * .08, type: 'triangle' })),
  coin: () => [990, 1320].forEach((f, i) => tone(f, { t: .18, v: .1, at: i * .06, type: 'triangle' })),
  no: () => tone(210, { to: 160, t: .16, v: .14, type: 'triangle' }),
  click: () => tone(620, { t: .05, v: .08 }),
  heart: () => [587, 784, 988].forEach((f, i) => tone(f, { t: .3, v: .11, at: i * .09 })),
};
export function babble(pitch, near = 1, n = 6) {
  for (let i = 0; i < n; i++) { const f = pitch * (.85 + Math.random() * .5); tone(f, { to: f * 1.12, t: .08, v: .1 * near, at: i * .085, type: 'triangle' }); }
}
export function horn(i, near = 1) {
  tone(NOTES[i], { t: .55, v: .2 * near, type: 'triangle', attack: .02 });
  tone(NOTES[i] * 2, { t: .35, v: .05 * near, type: 'sawtooth', attack: .02 });
}
/** Call every frame: a sparse tune that is slower and lower at night. */
export function ambience(night, wet) {
  if (!ctx || ctx.state !== 'running') return;
  if (wet > .1 && Math.random() < .5) hiss(2400 + Math.random() * 2500, { t: .1, v: .025 * wet, q: .6 });
  if (ctx.currentTime < nextNote) return;
  nextNote = ctx.currentTime + (.45 + night * .35) * (1 + Math.floor(Math.random() * 3));
  const f = NOTES[Math.floor(Math.random() * 6)] * (night > .5 ? .5 : 1);
  tone(f, { t: 1.8, v: .035, attack: .05 });
  if (Math.random() < .3) tone(f / 2, { t: 2.6, v: .04, attack: .2 });
}

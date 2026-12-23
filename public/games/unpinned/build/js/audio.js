// Sound, all synthesised. Nothing plays until the first click or key.
import { clamp } from './math.js';
let ctx, out, noise, wind, windGain, volume = .7, next = 0, beat = 0;

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = volume;
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true;
    wind = ctx.createBiquadFilter(); wind.type = 'bandpass'; wind.Q.value = 1.2; wind.frequency.value = 300;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    n.connect(wind).connect(windGain).connect(out); n.start();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(v, ctx.currentTime, .03); }
export function hush(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }

function tone(f, { to = f, t = .2, v = .2, type = 'sine', at = 0, attack = .01, cut = 0 } = {}) {
  if (!ctx || v < .002) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + attack); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  let last = o;
  if (cut) { const b = ctx.createBiquadFilter(); b.frequency.value = cut; o.connect(b); last = b; }
  last.connect(g).connect(out);
  o.start(s); o.stop(s + t + .02);
}
function hiss(f, { t = .2, v = .2, q = 1, at = 0 } = {}) {
  if (!ctx || v < .002) return;
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at;
  n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  n.connect(b).connect(g).connect(out); n.start(s, Math.random(), t + .02);
}
export const sfx = {
  step: () => hiss(500 + Math.random() * 300, { t: .07, v: .06 }),
  grab: () => { hiss(1400, { t: .09, v: .14 }); tone(190, { to: 130, t: .08, v: .12 }); },
  hop: () => hiss(900, { t: .12, v: .07 }),
  open: () => { hiss(700, { t: .22, v: .22, q: .6 }); tone(260, { to: 390, t: .14, v: .05 }); },
  land: (v = .2) => { hiss(260, { t: .16, v }); tone(95, { to: 50, t: .14, v }); },
  hurt: () => { tone(220, { to: 80, t: .3, v: .22, type: 'triangle' }); hiss(400, { t: .2, v: .25 }); },
  thud: (n = 1) => { tone(62, { to: 27, t: .75, v: .6 * n }); hiss(120, { t: .55, v: .55 * n, q: .7 }); hiss(900, { t: .3, v: .08 * n, at: .05 }); },
  crash: (n = 1) => { for (let i = 0; i < 9; i++) hiss(160 + Math.random() * 900, { t: .5, v: .2 * n, at: i * .16 + Math.random() * .1, q: .8 }); tone(48, { to: 24, t: 1.8, v: .4 * n }); },
  groan: (p = 1, n = 1) => { for (const k of [1, 1.51, 2.02]) tone(58 * p * k, { to: 41 * p * k, t: 1.7, v: .16 * n / k, type: 'sawtooth', cut: 420 * p, attack: .35 }); },
  creak: (k) => { tone(150 + k * 260, { to: 170 + k * 300, t: .12, v: .1, type: 'sawtooth', cut: 1300 }); hiss(2600, { t: .05, v: .05, q: 5 }); },
  pin: () => { hiss(3000, { t: .4, v: .2, q: 4 }); [196, 293.7, 440, 587.3, 880].forEach((f, i) => tone(f, { t: 1.6, v: .13, at: i * .07, type: 'triangle' })); },
  free: () => [146.8, 220, 293.7, 370, 440, 587.3, 740].forEach((f, i) => tone(f, { t: 4, v: .1, at: i * .22, attack: .2, type: 'triangle' })),
  call: () => { tone(587, { to: 880, t: .2, v: .13 }); tone(880, { to: 660, t: .4, v: .13, at: .2 }); },
  click: () => tone(520, { t: .06, v: .08 }),
};
// Two five-note scales: still and open when walking, restless when climbing.
const CALM = [146.8, 164.8, 220, 246.9, 293.7, 329.6, 440], TENSE = [146.8, 174.6, 196, 233.1, 293.7, 349.2, 392];
/** Call every frame. tension 0 to 1; height and speed drive the wind. */
export function music(tension, gust) {
  if (!ctx || ctx.state !== 'running') return;
  windGain.gain.setTargetAtTime(.025 + clamp(gust) * .16, ctx.currentTime, .3);
  wind.frequency.setTargetAtTime(240 + clamp(gust) * 620, ctx.currentTime, .3);
  if (ctx.currentTime < next) return;
  const gap = tension > .25 ? .27 : .62, scale = tension > .25 ? TENSE : CALM;
  next = ctx.currentTime + gap; beat++;
  if (beat % 16 === 1) for (const k of [.5, .75, 1.0]) tone(scale[(beat >> 4) % 3] * k, { t: gap * 17, v: .045, attack: gap * 5, type: 'triangle' });
  if (tension > .25) {
    if ([0, 3, 6, 8, 11, 14].includes(beat % 16)) { tone(88, { to: 44, t: .22, v: .1 + tension * .16 }); }
    if (tension > .6 && beat % 2) hiss(1900, { t: .06, v: .035 });
    if (beat % 4 === 2 || (tension > .6 && Math.random() < .5)) tone(scale[(Math.random() * 7) | 0] / 2, { t: .4, v: .07, type: 'sawtooth', cut: 700 });
  } else if (Math.random() < .38) { const f = scale[(Math.random() * 7) | 0]; tone(f * 2, { t: 2.2, v: .035, attack: .02 }); tone(f * 2, { t: 1.6, v: .014, at: .4 }); }
}

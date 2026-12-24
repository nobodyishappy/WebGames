// Sound, all synthesised. Nothing plays until the first click or key.
let ctx, out, noise, volume = .7, next = 0, beat = 0;
export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = volume;
    out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(v, ctx.currentTime, .03); }
export function hush(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
function tone(f, { to = f, t = .2, v = .2, type = 'sine', at = 0, attack = .005, cut = 0 } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at; o.type = type;
  o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + attack); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  let last = o; if (cut) { const b = ctx.createBiquadFilter(); b.frequency.value = cut; o.connect(b); last = b; }
  last.connect(g).connect(out); o.start(s); o.stop(s + t + .02);
}
function hiss(f, { t = .2, v = .2, q = 1, at = 0 } = {}) {
  if (!ctx) return;
  const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at;
  n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  n.connect(b).connect(g).connect(out); n.start(s, Math.random() * .5, t + .02);
}
const run = (fs, gap, o) => fs.forEach((f, i) => tone(f, { ...o, at: i * gap }));
export const sfx = {
  click: () => tone(520, { t: .06, v: .08 }), pour: () => hiss(700 + Math.random() * 900, { t: .05, v: .05, q: 3 }),
  down: () => tone(210, { to: 130, t: .7, v: .06, type: 'sawtooth', cut: 700 }), close: () => { hiss(2200, { t: .06, v: .16, q: 3 }); tone(330, { to: 220, t: .1, v: .1, type: 'square', cut: 1200 }); },
  lift: () => tone(130, { to: 220, t: 1, v: .06, type: 'sawtooth', cut: 700 }), open: () => { hiss(1500, { t: .08, v: .14, q: 2 }); tone(240, { to: 360, t: .08, v: .07, type: 'square', cut: 1200 }); },
  out: () => tone(660 + Math.random() * 120, { to: 990, t: .12, v: .12, type: 'triangle' }), none: () => run([330, 262, 196], .13, { t: .2, v: .1, type: 'triangle' }),
  hit: () => { hiss(900, { t: .1, v: .25 }); tone(170, { to: 70, t: .16, v: .28, type: 'triangle' }); }, block: () => { tone(880, { t: .16, v: .09, type: 'triangle' }); tone(1320, { t: .2, v: .06 }); },
  hurt: () => { tone(150, { to: 55, t: .3, v: .35, type: 'triangle' }); hiss(400, { t: .18, v: .3 }); }, heal: () => run([523, 659, 784], .07, { t: .25, v: .09 }),
  pearl: () => run([1175, 1568], .06, { t: .25, v: .08 }), good: () => run([392, 523, 659], .06, { t: .2, v: .08, type: 'triangle' }), bad: () => run([233, 196], .1, { t: .25, v: .1, type: 'sawtooth', cut: 800 }),
  water: () => { hiss(500, { t: 1.2, v: .2, q: .6 }); hiss(1200, { t: .9, v: .08, q: .7, at: .1 }); }, bump: () => { tone(80, { to: 38, t: .3, v: .5 }); hiss(300, { t: .2, v: .3 }); },
  fell: () => { tone(400, { to: 60, t: .5, v: .16, type: 'triangle' }); hiss(700, { t: .3, v: .12, at: .1 }); }, win: () => run([392, 494, 587, 784, 988], .1, { t: .5, v: .11, type: 'triangle' }), lose: () => run([294, 262, 233, 175], .24, { t: .6, v: .12, type: 'triangle' }),
};
// A plucked bass line; quicker in a fight. Three moods for three zones.
const ROOT = [110, 98, 92.5], LINE = [[1, 0, 1.5, 0, 1.2, 0, 1.78, 1.5], [1, 0, 0, 1.33, 0, 1.5, 0, 1.2], [1, 1, 0, 1.06, 0, 1.41, 0, 1.2]];
export function music(zone, busy) {
  if (!ctx || ctx.state !== 'running' || ctx.currentTime < next) return;
  next = Math.max(next + (busy ? .21 : .36), ctx.currentTime + .05); const n = LINE[zone][beat++ % 8], r = ROOT[zone] * (beat % 64 > 48 ? 1.2 : 1);
  if (n) tone(r * n, { t: .32, v: .09, type: 'triangle' });
  if (busy && beat % 4 === 3) hiss(4200, { t: .04, v: .03, q: 2 });
  if (Math.random() < .13) { const f = r * [4, 4.8, 6, 7.12][(Math.random() * 4) | 0]; tone(f, { t: .9, v: .03 }); tone(f, { t: .7, v: .012, at: .3 }); }
}

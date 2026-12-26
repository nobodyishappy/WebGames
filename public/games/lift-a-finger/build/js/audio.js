// Sound, all synthesised. Nothing plays until the first click or key.
let ctx, out, tune, noise, sound = true, music = true, next = 0, beat = 0, quiet = false, lastHit = 0;
export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); out = ctx.createGain(); out.gain.value = sound ? .8 : 0; tune = ctx.createGain(); tune.gain.value = music ? .5 : 0;
    const squash = ctx.createDynamicsCompressor(); out.connect(squash); tune.connect(squash); squash.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
export const setSound = on => { sound = on; if (out) out.gain.setTargetAtTime(on ? .8 : 0, ctx.currentTime, .03); };
export const setMusic = on => { music = on; if (tune) tune.gain.setTargetAtTime(on && !quiet ? .5 : 0, ctx.currentTime, .1); };
/** Hush the tune while a machine is running, so its own noises can be heard. */
export const duck = on => { if (quiet === on) return; quiet = on; if (tune) tune.gain.setTargetAtTime(music && !on ? .5 : 0, ctx.currentTime, on ? .12 : .5); };
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

function tone(f, { to = f, t = .2, v = .2, type = 'sine', at = 0, attack = .004, cut = 0, to2 = null, bus = out, when = 0 } = {}) {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), s = (when || ctx.currentTime) + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t * (to2 ? .4 : 1)); if (to2) o.frequency.exponentialRampToValueAtTime(to2, s + t);
  g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + attack); g.gain.exponentialRampToValueAtTime(.0001, s + t); let last = o; if (cut) { const b = ctx.createBiquadFilter(); b.frequency.value = cut; o.connect(b); last = b; } last.connect(g).connect(bus ?? out); o.start(s); o.stop(s + t + .02);
}
function hiss(f, { t = .2, v = .2, q = 1, at = 0, to = f } = {}) {
  if (!ctx) return; const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at; n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t); b.Q.value = q;
  g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t); n.connect(b).connect(g).connect(out); n.start(s, Math.random() * .5); n.stop(s + t + .02);
}
const hz = n => 440 * 2 ** ((n - 69) / 12);
/** A knock on a bone: a xylophone, more or less. */
function knock(n, { v = .2, at = 0, bus = out, when = 0 } = {}) { const f = hz(n); tone(f, { t: .42, v, bus: bus ?? out, at, when, attack: .002 }); tone(f * 3.93, { t: .09, v: v * .4, bus: bus ?? out, at, when, attack: .001 }); tone(f * 9.5, { t: .03, v: v * .18, bus: bus ?? out, at, when, attack: .001 }); }
const SCALE = [62, 64, 65, 67, 69, 70, 73, 74, 76, 77, 79, 81, 82, 85, 86, 88, 89];
export const step = n => knock(SCALE[Math.min(SCALE.length - 1, n)] + 0, { v: .17 });
const MADE = { marble: 'glass', bowling: 'heavy', tennis: 'soft', balloon: 'soft', books: 'paper', teeth: 'teeth', toast: 'paper', anvil: 'iron', gutter: 'tin', hoist: 'tin', toaster: 'tin', fan: 'tin', crate: 'wood', shelf: 'wood', ramp: 'wood', seesaw: 'wood', room: 'floor' };
export const sfx = {
  pick: () => knock(74, { v: .07 }), put: () => { knock(62, { v: .13 }); hiss(300, { t: .04, v: .2 }); }, turn: () => { knock(69, { v: .08 }); knock(74, { v: .08, at: .05 }); }, bin: () => { knock(69, { v: .08 }); knock(62, { v: .08, at: .05 }); }, no: () => tone(150, { to: 110, t: .14, v: .16, type: 'square', cut: 500 }), tap: () => knock(81, { v: .06 }),
  go: () => [62, 69, 74].forEach((n, i) => knock(n, { v: .12, at: i * .06 })), stop: () => [69, 62].forEach((n, i) => knock(n, { v: .1, at: i * .07 })), flick: () => { tone(900, { to: 500, t: .05, v: .12, type: 'triangle' }); },
  boom: v => { tone(150, { to: 62, t: .34, v: .5 * Math.min(1, .5 + v * .4) }); hiss(420, { t: .1, v: .2 }); }, boing: () => { tone(130, { to: 520, to2: 240, t: .32, v: .2, type: 'triangle' }); hiss(900, { t: .06, v: .16 }); }, click: () => { tone(1500, { t: .03, v: .16, type: 'square', cut: 3000 }); tone(700, { t: .05, v: .16, at: .05, type: 'square', cut: 2000 }); },
  whirr: () => { hiss(320, { t: 2.8, v: .13, q: .7, to: 700 }); tone(70, { to: 150, t: 1.2, v: .06, type: 'sawtooth', cut: 500 }); }, tick: () => { for (let i = 0; i < 8; i++) tone(1900, { t: .02, v: .06, at: i * .105, type: 'square', cut: 4000 }); }, ding: () => { tone(2093, { t: .9, v: .17 }); tone(4186, { t: .4, v: .05 }); hiss(1200, { t: .07, v: .22 }); },
  radio: () => { hiss(2400, { t: .3, v: .08 }); [69, 73, 76, 75, 76, 73, 69, 68, 69].forEach((n, i) => tone(hz(n), { t: .2, v: .07, at: .15 + i * .15, type: 'square', cut: 1500 })); }, strike: () => { hiss(3200, { t: .22, v: .24, q: .8 }); hiss(900, { t: .5, v: .09, at: .16 }); }, fuse: () => hiss(5200, { t: .85, v: .1, q: 2 }), whoosh: () => { hiss(500, { t: 1.25, v: .34, q: .8, to: 2600 }); tone(200, { to: 900, t: 1.2, v: .05, type: 'sawtooth', cut: 1500 }); },
  bang: () => { tone(190, { to: 38, t: .5, v: .55 }); hiss(700, { t: .45, v: .5, q: .5 }); hiss(3000, { t: .5, v: .12, at: .06 }); }, pop: () => { tone(700, { to: 120, t: .07, v: .4, type: 'triangle' }); hiss(1500, { t: .09, v: .4 }); }, snip: () => { hiss(4200, { t: .05, v: .2, q: 3 }); hiss(5200, { t: .06, v: .22, q: 3, at: .07 }); }, snap: () => tone(420, { to: 190, t: .24, v: .16, type: 'sawtooth', cut: 1600 }),
  ring: () => { for (const [k, v] of [[1, .2], [2.76, .09], [5.4, .04]]) tone(1318 * k, { t: 1.1 / Math.sqrt(k), v }); }, meow: () => { tone(420, { to: 860, to2: 380, t: .55, v: .13, type: 'sawtooth', cut: 1500, attack: .06 }); }, chatter: () => { for (let i = 0; i < 26; i++) tone(900 + (i % 2) * 260, { t: .025, v: .1 * (1 - i / 34), at: i * .075, type: 'square', cut: 2600 }); },
  smash: () => { hiss(2600, { t: .3, v: .34 }); [90, 86, 93, 81].forEach((n, i) => knock(n, { v: .1, at: .03 + i * .05 })); tone(120, { to: 60, t: .2, v: .3 }); }, crack: () => { hiss(1900, { t: .05, v: .34 }); hiss(1300, { t: .09, v: .26, at: .06 }); }, splat: () => { hiss(700, { t: .1, v: .4 }); tone(240, { to: 90, t: .12, v: .22 }); }, splash: () => { tone(320, { to: 900, t: .13, v: .2 }); hiss(1100, { t: .4, v: .18, to: 500 }); }, clink: () => { tone(2500, { t: .3, v: .1 }); tone(3700, { t: .2, v: .06 }); }, pour: () => hiss(1400, { t: 1.6, v: .16, q: 1.4, to: 800 }),
  win: () => { [62, 65, 69, 74, 77, 81, 86].forEach((n, i) => knock(n, { v: .19, at: i * .075 })); [74, 77, 81].forEach(n => knock(n, { v: .13, at: .62 })); }, bone: n => { knock(74 + n * 5, { v: .22 }); knock(81 + n * 5, { v: .12, at: .06 }); }, sad: () => [65, 64, 61, 57].forEach((n, i) => knock(n, { v: .1, at: i * .2 })), type: () => knock(SCALE[Math.random() * 8 | 0] + 12, { v: .035 }),
};
/** Two things meeting, at some speed. */
export function hit(a, b, v) {
  if (!ctx || ctx.currentTime - lastHit < .022) return; lastHit = ctx.currentTime; const k = Math.min(1, v / 620) ** 1.2, all = [MADE[a], MADE[b]], has = m => all.includes(m);
  if (has('iron')) { tone(340, { t: .4, v: .2 * k + .05, type: 'triangle' }); tone(907, { t: .3, v: .1 * k }); tone(70, { to: 40, t: .22, v: .5 * k }); } else if (has('heavy')) { tone(95, { to: 52, t: .2, v: .5 * k + .05 }); hiss(260, { t: .08, v: .25 * k }); } else if (has('soft')) tone(210, { to: 120, t: .1, v: .26 * k + .02 });
  else if (has('paper')) hiss(800, { t: .06, v: .7 * k + .08 }); else if (has('tin')) { tone(620, { t: .16, v: .13 * k + .02, type: 'triangle' }); tone(1490, { t: .1, v: .06 * k }); } else { knock(has('wood') ? 57 : 50, { v: .22 * k + .02 }); tone(2300, { t: .03, v: .1 * k }); }
}
// A lazy waltz for bones, sixteen bars round.
const TUNE = [[74, 0, 77, 0, 81, 0], [80, 81, 77, 0, 74, 0], [79, 0, 82, 0, 79, 0], [76, 77, 76, 0, 73, 0], [74, 0, 77, 0, 81, 0], [82, 81, 82, 0, 86, 0], [82, 0, 79, 0, 75, 0], [76, 0, 0, 0, 69, 0], [77, 0, 81, 0, 84, 0], [83, 84, 79, 0, 76, 0], [77, 0, 81, 0, 77, 0], [76, 74, 73, 0, 69, 0], [70, 0, 74, 0, 79, 0], [77, 76, 77, 0, 81, 0], [79, 77, 76, 0, 73, 0], [74, 0, 0, 0, 0, 0]];
const BASS = [[38, 57, 62], [38, 57, 62], [43, 58, 62], [45, 57, 61], [38, 57, 62], [46, 58, 62], [43, 58, 62], [45, 57, 61], [41, 57, 60], [48, 55, 60], [38, 57, 62], [45, 57, 61], [43, 58, 62], [38, 57, 62], [45, 57, 61], [38, 57, 62]];
export function play() {
  if (!ctx || ctx.state !== 'running' || !music || quiet) { next = 0; return; } if (next < ctx.currentTime) next = ctx.currentTime + .1;
  while (next < ctx.currentTime + .25) {
    const bar = (beat / 6 | 0) % 32, i = beat % 6, k = bar % 16, rest = bar > 23 && bar < 28; const n = TUNE[k][i]; if (n && !rest) knock(n, { v: .15 + (i ? 0 : .04), bus: tune, when: next + (i % 2 ? .035 : 0) });
    if (i % 2 === 0) { const [r, x, y] = BASS[k]; if (!i) tone(hz(r), { t: .5, v: .24, type: 'triangle', cut: 420, bus: tune, when: next }); else for (const m of [x, y]) tone(hz(m), { t: .12, v: .045, type: 'triangle', bus: tune, when: next }); } beat++; next += .235;
  }
}

// Quiet, synthesised sound. Nothing plays until the first click or key.
let ctx, out, rainGain, volume = .6, last = 0, chirp = 0;
export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); out = ctx.createGain(); out.gain.value = volume; out.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ctx.noise = b;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); n.buffer = b; n.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .4; rainGain = ctx.createGain(); rainGain.gain.value = 0; n.connect(f).connect(rainGain).connect(out); n.start();
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(v, ctx.currentTime, .05); }
export function hush(on) { if (ctx) on ? ctx.suspend() : ctx.resume(); }
function puff(f, t, v, q = 1.5) { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime; n.buffer = ctx.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t); n.connect(b).connect(g).connect(out); n.start(s, Math.random() * 1.5, t); }
function peep(f, to, t, v, at = 0) { const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + t * .2); g.gain.exponentialRampToValueAtTime(.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t + .02); }
const VOICE = { seed: [1900, .04, .2], sugar: [3600, .05, .1] };
export function work(tool) { if (!ctx || ctx.currentTime - last < .07 || !VOICE[tool]) return; last = ctx.currentTime; const [f, t, v] = VOICE[tool]; puff(f * (.8 + Math.random() * .4), t, v); }
export function note() { if (ctx) { peep(392, 392, .5, .05); peep(587, 587, .7, .05, .14); } }
export function air(w) {
  if (!ctx || ctx.state !== 'running') return; rainGain.gain.setTargetAtTime(w.cold ? 0 : w.rain * .13, ctx.currentTime, .4);
  if (ctx.currentTime < chirp || w.rain > .2 || w.cold) return;
  if (w.sun < .25) { chirp = ctx.currentTime + .7 + Math.random() * 1.2; for (let k = 0; k < 3; k++) peep(4300, 4250, .035, .012, k * .055); }
  else { chirp = ctx.currentTime + 3 + Math.random() * 9; const f = 2100 + Math.random() * 1400; for (let k = 0, n = 2 + Math.random() * 3; k < n; k++) peep(f, f * (Math.random() < .5 ? 1.25 : .8), .09, .018, k * .13); }
}

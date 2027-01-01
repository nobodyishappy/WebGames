// Sparks, smoke, comic bursts. Each bit is one card for the renderer (see FX_VS in shaders.js).
const R = Math.random, { PI, cos, sin, max, min } = Math;
export const INK = { hot: [1, .24, .42], gold: [1, .82, .30], cyan: [.45, .92, 1], white: [1, 1, 1], smoke: [.93, .90, 1], dust: [.86, .78, .80], blood: [.42, .30, .72], fire: [1, .55, .15], green: [.62, 1, .42], ice: [.62, .88, 1], violet: [.70, .45, 1], pink: [1, .5, .72] };
export class Fx {
  constructor() { this.l = []; this.still = []; }
  /** p: {at, v, g: fall, size, grow, c, a, k: kind, life, turn, spin, dir, flat, add, drag, wait} */
  add(p) { if (this.l.length < 1500) this.l.push({ g: 0, size: .2, grow: 0, c: INK.white, a: 1, k: 1, life: .5, turn: 0, spin: 0, drag: 0, wait: 0, seed: R(), t: 0, v: [0, 0, 0], ...p, at: [...p.at] }); return this; }
  /** One card for this frame only. */
  now(k, at, size, c, { a = 1, t = 0, turn = 0, seed = 0, dir = null, flat = false, add = false } = {}) { this.still.push([at[0], at[1], at[2], size, c[0], c[1], c[2], a, k, t, turn, seed, dir ? dir[0] : 0, dir ? dir[1] : 0, dir ? dir[2] : 0, (flat ? 1 : 0) + (add ? 2 : 0)]); }
  update(dt) { for (const p of this.l) { if (p.wait > 0) { p.wait -= dt; continue; } p.t += dt; const d = Math.exp(-p.drag * dt); p.v[0] *= d; p.v[1] = p.v[1] * d - p.g * dt; p.v[2] *= d; for (let i = 0; i < 3; i++) p.at[i] += p.v[i] * dt; if (p.g && p.at[1] < .03) { p.at[1] = .03; p.v[1] *= -.35; p.v[0] *= .6; p.v[2] *= .6; } p.size = max(.001, p.size + p.grow * dt); p.turn += p.spin * dt; } this.l = this.l.filter((p) => p.t < p.life); }
  cards() { const o = this.still; this.still = []; for (const p of this.l) { if (p.wait > 0) continue; const t = p.t / p.life, soft = [1, 15, 18].includes(p.k) ? min(1, (1 - t) * 3) : p.k === 16 ? 1 - t : 1; o.push([...p.at, p.size, ...p.c, p.a * soft, p.k, t, p.turn, p.seed, ...(p.dir ?? [0, 0, 0]), (p.flat ? 1 : 0) + (p.add ? 2 : 0)]); } return o; }
  clear() { this.l = []; this.still = []; }
  // ---------- ready-made ----------
  puff(at, n = 6, s = 1, c = INK.smoke) { for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + R(), v = (.7 + R() * .8) * s; this.add({ at: [at[0] + cos(a) * .12 * s, at[1] + .1 * s, at[2] + sin(a) * .12 * s], v: [cos(a) * v, .5 * s + R() * .4, sin(a) * v], drag: 4, size: (.16 + R() * .12) * s, grow: .25 * s, c, k: 0, life: .45 + R() * .25, turn: R() * 6 }); } return this; }
  ring(at, size, c, life = .4, flat = true) { return this.add({ at, size: size * .25, grow: size * .75 / life, c, k: 2, life, flat, add: !flat }); }
  star(at, size, c, life = .2) { return this.add({ at, size, grow: size * .8, c, k: 4, life, turn: R() * 6 }); }
  sparks(at, n, c, { speed = 2.4, size = .05, g = 7, k = 18, life = .5, up = 1.2 } = {}) { for (let i = 0; i < n; i++) { const a = R() * PI * 2, v = speed * (.4 + R() * .6); this.add({ at, v: [cos(a) * v, up * (1 + R() * 1.4), sin(a) * v], g, size: size * (.7 + R() * .7), c, k, life: life * (.7 + R() * .6), spin: 8, add: k === 16 }); } return this; }
  streak(a, b, w, c, life = .16, k = 5) { return this.add({ at: a, dir: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], size: w, c, k, life, add: k !== 5 }); }
  glow(at, size, c, life = .3, a = .8) { return this.add({ at, size, c, k: 16, life, add: true, a }); }
}

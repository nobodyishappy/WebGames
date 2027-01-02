// Sparks, smoke, rings, beams, warnings on the ground and floating numbers. Everything ends up in one list of sprites.
import { lin, clamp, TAU } from './math.js';
const MAX = 6000;
export const C = { white: [1, 1, 1], cyan: lin('#4fe0ff'), red: lin('#ff3a24'), orange: lin('#ff8a2a'), amber: lin('#ffc04a'), green: lin('#5dff9a'), purple: lin('#b57bff'), pink: lin('#ff6fa8'), smoke: [.10, .10, .115], steam: [.5, .55, .6], dark: [.01, .012, .015], spark: lin('#ffd28a') };
export const short = (n) => (n < 1000 ? String(Math.round(n)) : n < 99950 ? (n / 1e3).toFixed(1) + 'K' : n < 999500 ? Math.round(n / 1e3) + 'K' : n < 1e9 ? (n / 1e6).toFixed(1) + 'M' : (n / 1e9).toFixed(1) + 'B');
export class Fx {
  constructor(atlas) { this.d = new Float32Array(MAX * 16); this.n = 0; this.p = []; this.words = []; this.lights = []; this.atlas = atlas; }
  clear() { this.p.length = this.words.length = this.lights.length = 0; this.n = 0; }
  /** One sprite for this frame only. dir makes it a strip from here to there; flat lays it on the ground. */
  put(kind, x, y, z, size, c, a = 1, age = 0, turn = 0, seed = 0, dir = null, mode = 2) { if (this.n >= MAX) return; const d = this.d, o = this.n++ * 16; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = a; d[o + 8] = kind; d[o + 9] = age; d[o + 10] = turn; d[o + 11] = seed; if (dir) { d[o + 12] = dir[0]; d[o + 13] = dir[1]; d[o + 14] = dir[2]; } else d[o + 12] = d[o + 13] = d[o + 14] = 0; d[o + 15] = mode; }
  /** A sprite that lives for a while. */
  add(o) { if (this.p.length > 2200) return null; const q = { kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: .1, grow: 0, c: C.white, a: 1, life: .5, turn: 0, spin: 0, seed: Math.random(), dir: null, mode: 2, drag: 0, grav: 0, streak: 0, fade: 1, floor: false, t: 0, ...o }; this.p.push(q); return q; }
  light(x, y, z, r, c, k, life = .15) { if (this.lights.length < 40) this.lights.push({ at: [x, y, z], r, c, k0: k, k, life, t: 0 }); }
  say(text, x, y, z, { size = .17, c = C.white, life = .8, vy = 1.1, vx = 0 } = {}) { if (this.words.length < 70) this.words.push({ text, x, y, z, size, c, life, vy, vx, t: 0 }); }
  // ready-made bursts
  sparks(x, y, z, n = 6, c = C.spark, speed = 4, dir = null) { for (let i = 0; i < n; i++) { const a = dir === null ? Math.random() * TAU : dir + (Math.random() - .5) * 1.5, s = speed * (.4 + Math.random() * .8); this.add({ kind: 1, x, y, z, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: 1 + Math.random() * 3.2, size: .018, streak: .055, c, life: .25 + Math.random() * .3, grav: 12, floor: true }); } }
  smoke(x, y, z, n = 4, c = C.smoke, size = .3, rise = .9, life = 1.1) { for (let i = 0; i < n; i++) this.add({ kind: 2, x: x + (Math.random() - .5) * size, y: y + Math.random() * .15, z: z + (Math.random() - .5) * size, vx: (Math.random() - .5) * .9, vz: (Math.random() - .5) * .9, vy: rise * (.5 + Math.random()), size: size * (.6 + Math.random() * .6), grow: size * 1.5, c, a: .5, life: life * (.6 + Math.random() * .7), turn: Math.random() * TAU, spin: (Math.random() - .5) * 1.2, drag: 1.5, mode: 0 }); }
  ring(x, z, r, c = C.amber, life = .4, y = .05, a = .9) { this.add({ kind: 3, x, y, z, size: r * .25, grow: r * .75 / life, c, a, life, mode: 3, keep: true }); }
  blast(x, z, r, c = C.orange, y = .4) { this.add({ kind: 0, x, y, z, size: r * 1.1, c, a: 1.3, life: .22 }); this.add({ kind: 19, x, y: y + .2, z, size: r * .9, c, a: 1, life: .18, turn: Math.random() * 3 }); this.ring(x, z, r * 1.15, c, .34); this.sparks(x, y, z, 7 + r * 4, C.spark, 5 + r); this.smoke(x, y, z, 3 + r * 2, C.smoke, .3 + r * .16); this.light(x, y + .6, z, r * 3.4, c, 4, .28); this.add({ kind: 20, x, y: .012, z, size: r * .9, c: C.dark, a: .55, life: 5, mode: 1 }); }
  step(dt) {
    const p = this.p; let k = 0; for (let i = 0; i < p.length; i++) { const q = p[i]; q.t += dt; if (q.t >= q.life) continue; if (q.drag) { const f = Math.exp(-q.drag * dt); q.vx *= f; q.vy *= f; q.vz *= f; } q.vy -= q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.floor && q.y < .03 && q.vy < 0) { q.y = .03; q.vy *= -.35; q.vx *= .6; q.vz *= .6; } q.size += q.grow * dt; q.turn += q.spin * dt; p[k++] = q; } p.length = k;
    k = 0; for (const q of this.words) { q.t += dt; if (q.t >= q.life) continue; q.y += q.vy * dt; q.x += q.vx * dt; q.z -= q.vx * dt; q.vy *= Math.exp(-2.4 * dt); this.words[k++] = q; } this.words.length = k; k = 0; for (const q of this.lights) { q.t += dt; if (q.t >= q.life) continue; q.k = q.k0 * (1 - q.t / q.life); this.lights[k++] = q; } this.lights.length = k;
  }
  begin() { this.n = 0; }
  /** Writes out everything that is alive. */
  flush() {
    for (const q of this.p) { const u = q.t / q.life, a = q.a * (q.keep ? 1 : q.fade ? 1 - u ** 2 : 1) * (q.kind === 2 ? clamp(u * 8) : 1); let dir = q.dir; if (q.streak) { dir = [q.vx * q.streak, q.vy * q.streak, q.vz * q.streak]; } this.put(q.kind, q.x, q.y, q.z, q.size, q.c, a, q.age ?? u, q.turn, q.seed, dir, q.mode); }
    for (const w of this.words) { const u = w.t / w.life, pop = w.t < .09 ? .6 + w.t / .09 * .55 : w.t < .16 ? 1.15 - (w.t - .09) / .07 * .15 : 1; this.text(w.text, w.x, w.y, w.z, w.size * pop, w.c, 1 - clamp((u - .65) / .35)); }
  }
  text(t, x, y, z, size, c, a = 1) { const A = this.atlas; let w = 0; for (const ch of t) w += A.at(ch).step; let at = -w * size; for (const ch of t) { const g = A.at(ch), step = g.step * size * 2; if (ch !== ' ' && this.n < MAX) { const d = this.d, o = this.n++ * 16; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = a; d[o + 8] = 99; d[o + 9] = 0; d[o + 10] = g.v; d[o + 11] = g.w; d[o + 12] = at + step / 2; d[o + 13] = g.a; d[o + 14] = g.u; d[o + 15] = 0; } at += step; } }
  /** A small bar that faces the eye. */
  bar(x, y, z, w, h, fill, c, a = 1) { const k = .7071; this.put(16, x - k * w / 2, y, z + k * w / 2, h, c, a, clamp(fill), 0, 0, [k * w, 0, -k * w], 0); }
}

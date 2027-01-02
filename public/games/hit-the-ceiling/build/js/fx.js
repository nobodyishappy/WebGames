// Sparks, smoke, rings, beams and numbers in the air.
import { GLYPH } from './art.js';
const R = Math.random;
export class Fx {
  constructor() { this.d = new Float32Array(5000 * 16); this.n = 0; this.list = []; }
  put(x, y, z, size, c, a, kind, age = 0, turn = 0, seed = 0, dx = 0, dy = 0, dz = 0, mode = 2) { if (this.n >= 4990) return; const o = this.n++ * 16, d = this.d; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; d[o + 7] = a; d[o + 8] = kind; d[o + 9] = age; d[o + 10] = turn; d[o + 11] = seed; d[o + 12] = dx; d[o + 13] = dy; d[o + 14] = dz; d[o + 15] = mode; }
  /** A line of letters, always on top. */
  text(s, x, y, z, size, c, a = 1, turn = 0) { let w = 0; for (const ch of s) w += (GLYPH[ch] ?? GLYPH['?']).w * 2; let at = -w / 2; for (const ch of s) { const g = GLYPH[ch] ?? GLYPH['?'], k = g.w * 2; if (!g.blank) this.put(x, y, z, size, c, a, 99, 0, turn, g.v, at + k / 2, 1, g.u, 0); at += k; } }
  /** Something that flies, fades and is forgotten. o: v speed, life, size, grow, g gravity, drag, kind, c, a, mode, spin, streak */
  add(o) { if (this.list.length < 1400) this.list.push({ t: 0, life: .5, vx: 0, vy: 0, vz: 0, size: .2, grow: 0, g: 0, drag: 0, kind: 0, a: 1, mode: 2, spin: 0, turn: R() * 6.28, seed: R(), ...o }); }
  burst(x, y, z, n, c, { v = 9, up = 5, life = .5, size = .08, g = 22, kind = 1, spread = 6.283, dir = 0, a = 1, mode = 2, drag = 1.2, streak = .05 } = {}) { for (let i = 0; i < n; i++) { const t = dir + (R() - .5) * spread, q = v * (.35 + R() * .8); this.add({ x, y, z, vx: Math.cos(t) * q, vz: -Math.sin(t) * q, vy: up * (.3 + R()), life: life * (.5 + R() * .8), size: size * (.6 + R() * .8), g, c, kind, a, mode, drag, streak: kind === 1 ? streak : 0 }); } }
  ring(x, y, z, size, c, life = .4, a = 1, from = .2) { this.add({ x, y, z, size: size * from, grow: size * (1 - from) / life, life, c, a, kind: 3, mode: 3, turn: 0, ease: true, full: size }); }
  say(s, x, y, z, size, c, { life = .9, rise = 3, pop = 1, hold = .5 } = {}) { this.add({ text: s, x, y, z, size, c, life, vy: rise, drag: 2.4, pop, hold, turn: 0 }); }
  step(dt) {
    this.n = 0; const L = this.list; let k = 0;
    for (const p of L) {
      p.t += dt; if (p.t >= p.life) continue; L[k++] = p; const q = p.t / p.life, dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr - p.g * dt; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .08 && p.g > 0) { p.y = .08; p.vy *= -.45; } p.turn += p.spin * dt;
      const size = p.ease ? p.full * (.15 + .85 * (1 - (1 - q) ** 3)) : p.size + p.grow * p.t; if (p.text) { const s = p.size * (1 + p.pop * Math.max(0, 1 - p.t / .13) ** 2), a = q < p.hold ? 1 : 1 - (q - p.hold) / (1 - p.hold); this.text(p.text, p.x, p.y, p.z, s, p.c, a, 0); continue; }
      const fade = p.kind === 2 ? Math.min(1, q * 8) * (1 - q) : p.kind === 1 || p.kind === 4 || p.kind === 5 ? 1 : 1 - q * q; if (p.streak) this.put(p.x - p.vx * p.streak, p.y - p.vy * p.streak, p.z - p.vz * p.streak, size, p.c, p.a * (1 - q), p.kind, q, 0, p.seed, p.vx * p.streak * 2, p.vy * p.streak * 2, p.vz * p.streak * 2, 2); else this.put(p.x, p.y, p.z, size, p.c, p.a * fade, p.kind, q, p.turn, p.seed, p.dx ?? 0, p.dy ?? 0, p.dz ?? 0, p.mode);
    } L.length = k;
  }
}

// The grid of a round planet: a cube wrapped onto a ball. Six faces of n x n cells.
// Directions 0..3 are +u, +v, -u, -v of the face a cell is on. Walking over a seam changes both the face and the heading.
import { rng, norm, cross, dot, clamp } from './math.js';

const FACES = [[[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0]], [[0, -1, 0], [1, 0, 0]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]]].map(([n, u]) => ({ n, u, v: cross(n, u) }));
const Q = Math.PI / 4, kept = new Map();
/** One grid per size: every planet of that size shares it. */
export const ball = (n) => { let b = kept.get(n); if (!b) kept.set(n, b = new Ball(n)); return b; };

export class Ball {
  constructor(n) {
    this.n = n; const size = this.size = 6 * n * n; this.R = 4 * n / (2 * Math.PI);
    this.pos = new Float32Array(size * 3); this.nb = new Int32Array(size * 4); this.nd = new Uint8Array(size * 4); this.tan = new Float32Array(size * 6);
    for (let f = 0; f < 6; f++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const c = this.id(f, i, j), p = this.at(f, i + .5, j + .5); this.pos.set(p, c * 3);
      const a = this.at(f, i, j + .5), b = this.at(f, i + 1, j + .5), d = this.at(f, i + .5, j), e = this.at(f, i + .5, j + 1);
      for (let k = 0; k < 3; k++) { this.tan[c * 6 + k] = (b[k] - a[k]) * this.R; this.tan[c * 6 + 3 + k] = (e[k] - d[k]) * this.R; }
      for (let h = 0; h < 4; h++) { const x = i + [1, 0, -1, 0][h], y = j + [0, 1, 0, -1][h]; if (x >= 0 && y >= 0 && x < n && y < n) { this.nb[c * 4 + h] = this.id(f, x, y); this.nd[c * 4 + h] = h; } else this.seam(c, f, i, j, h); }
    }
    this.corner = new Uint8Array(size); for (let f = 0; f < 6; f++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = Math.min(i, n - 1 - i), y = Math.min(j, n - 1 - j); if (x + y < 6) this.corner[this.id(f, i, j)] = 1; }
  }
  id(f, i, j) { return (f * this.n + j) * this.n + i; }
  face(c) { return Math.floor(c / (this.n * this.n)); }
  ij(c) { const n = this.n, q = c % (n * n); return [q % n, Math.floor(q / n)]; }
  /** Point on the unit ball for face coordinates 0..n. */
  at(f, x, y) { const F = FACES[f], a = Math.tan((x / this.n * 2 - 1) * Q), b = Math.tan((y / this.n * 2 - 1) * Q), l = Math.sqrt(a * a + b * b + 1); return [0, 1, 2].map((k) => (F.n[k] + F.u[k] * a + F.v[k] * b) / l); }
  seam(c, f, i, j, h) {
    const F = FACES[f], n = this.n, side = h % 2 ? F.v : F.u, s = h < 2 ? 1 : -1, g = FACES.findIndex((G) => dot(G.n, side) * s > .9), G = FACES[g];
    const along = Math.tan((((h % 2 ? i : j) + .5) / n * 2 - 1) * Q), o = h % 2 ? F.u : F.v, p = [0, 1, 2].map((k) => F.n[k] + side[k] * s + o[k] * along), d = dot(p, G.n), a = dot(p, G.u) / d, b = dot(p, G.v) / d, cell = (q) => clamp(Math.floor((Math.atan(q) / Q + 1) / 2 * n), 0, n - 1);
    this.nb[c * 4 + h] = this.id(g, cell(a), cell(b)); this.nd[c * 4 + h] = Math.abs(a) > .9999 ? (a > 0 ? 2 : 0) : (b > 0 ? 3 : 1);
    if (Math.abs(a) > .9999 && Math.abs(b) > .9999) throw new Error('corner');
  }
  /** Cell under a point (any length). */
  cell(x, y, z) {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), f = ax >= ay && ax >= az ? (x > 0 ? 0 : 1) : ay >= az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5, F = FACES[f], n = this.n;
    const d = x * F.n[0] + y * F.n[1] + z * F.n[2], a = (x * F.u[0] + y * F.u[1] + z * F.u[2]) / d, b = (x * F.v[0] + y * F.v[1] + z * F.v[2]) / d;
    return this.id(f, clamp(Math.floor((Math.atan(a) / Q + 1) / 2 * n), 0, n - 1), clamp(Math.floor((Math.atan(b) / Q + 1) / 2 * n), 0, n - 1));
  }
  p(c) { return [this.pos[c * 3], this.pos[c * 3 + 1], this.pos[c * 3 + 2]]; }
  /** Straight-line distance between two cells, in cells. */
  far(a, b) { const P = this.pos, x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return Math.sqrt(x * x + y * y + z * z) * this.R; }
  /** Distance along the ground. */
  walk(a, b) { return 2 * Math.asin(Math.min(1, this.far(a, b) / this.R / 2)) * this.R; }
  /** n steps in direction h: [cell, heading there]. */
  go(c, h, n = 1) { while (n-- > 0) { const k = c * 4 + h; h = this.nd[k]; c = this.nb[k]; } return [c, h]; }
  /** The cell x to the front and y to the left of c, for something facing d; and which way d points there. */
  off(c, d, x, y) { let [a, h] = this.go(c, x < 0 ? (d + 2) % 4 : d, Math.abs(x)); if (x < 0) h = (h + 2) % 4; let e; [a, e] = this.go(a, (h + (y < 0 ? 3 : 1)) % 4, Math.abs(y)); return [a, (e + (y < 0 ? 1 : 3)) % 4]; }
  /** Footprint of something s cells wide. */
  foot(c, d, s) { if (s === 1) return [c]; const r = (s - 1) / 2, out = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) out.push(this.off(c, d, x, y)[0]); return out; }
  /** How to get from a to b as seen from a: [steps along +u, steps along +v], or null if b is round the back. */
  offset(a, b) {
    const n = this.n, f = this.face(a), g = this.face(b), [i, j] = this.ij(a); if (f === g) { const [x, y] = this.ij(b); return [x - i, y - j]; }
    for (let h = 0; h < 4; h++) { // unfold the neighbouring face
      const edge = (k) => h % 2 ? this.id(f, k, h === 1 ? n - 1 : 0) : this.id(f, h === 0 ? n - 1 : 0, k), [c0, d] = this.go(edge(0), h); if (this.face(c0) !== g) continue;
      const [x0, y0] = this.ij(c0), [x1, y1] = this.ij(this.go(edge(1), h)[0]), [x, y] = this.ij(b), depth = d === 0 ? x : d === 2 ? n - 1 - x : d === 1 ? y : n - 1 - y, k = d % 2 ? (x - x0) * (x1 - x0) : (y - y0) * (y1 - y0);
      const X = h === 0 ? n + depth : h === 2 ? -1 - depth : k, Y = h === 1 ? n + depth : h === 3 ? -1 - depth : k; return [X - i, Y - j];
    }
    return null;
  }
  /** Unit vector of heading d on cell c, lying on the ground. */
  dir(c, d) { const o = c * 6 + (d % 2 ? 3 : 0), s = d < 2 ? 1 : -1; return norm([this.tan[o] * s, this.tan[o + 1] * s, this.tan[o + 2] * s]); }
  /** All cells within r cells of c. */
  near(c, r) { const out = [], seen = new Set([c]), q = [c]; for (let k = 0; k < q.length; k++) { const a = q[k]; if (this.far(a, c) > r) continue; out.push(a); for (let h = 0; h < 4; h++) { const b = this.nb[a * 4 + h]; if (!seen.has(b)) { seen.add(b); q.push(b); } } } return out; }
}

/** Smooth random hills: -1..1 for any point. */
export function hills(seed) {
  const r = rng(seed), P = new Uint8Array(512), G = new Float32Array(256); for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r() * 2 - 1; } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const one = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - X), v = f(y - Y), w = f(z - Z), g = (a, b, c) => G[P[P[P[(X + a) & 255] + ((Y + b) & 255)] + ((Z + c) & 255)]], m = (a, b, t) => a + (b - a) * t; return m(m(m(g(0, 0, 0), g(1, 0, 0), u), m(g(0, 1, 0), g(1, 1, 0), u), v), m(m(g(0, 0, 1), g(1, 0, 1), u), m(g(0, 1, 1), g(1, 1, 1), u), v), w); };
  return (x, y, z, s = 1, n = 3) => { let t = 0, a = .55, k = 0; for (let i = 0; i < n; i++) { t += one(x * s + 31.7 * i, y * s + 17.3 * i, z * s + 9.1 * i) * a; k += a; a *= .5; s *= 2.03; } return t / k; };
}

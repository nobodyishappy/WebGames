// Model building. A vertex is position 3, normal 3, colour 3, sway 1 (how far wind moves it).
import { hash, hex, norm, cross, trs, point, turn, sub, dot, TAU } from './math.js';
import { has, each } from './sculpt.js';
export const STRIDE = 10;

const mid2 = (a, b) => a.map((v, i) => (v + b[i]) / 2);
const rgb = (c) => (typeof c === 'string' ? hex(c) : c);
export class Geo {
  data = [];
  /** A flat triangle, turned to face away from `centre`. */
  tri(a, b, c, color, centre) {
    let n = norm(cross(sub(b, a), sub(c, a)));
    if (centre && dot(n, sub(a, centre)) < 0) n = n.map((v) => -v);
    for (const p of [a, b, c]) this.data.push(...p, ...n, ...color, 0);
  }
  /** Copy another model in, moved by a rigid matrix. */
  stamp(other, m) {
    const s = other.data;
    for (let i = 0; i < s.length; i += STRIDE) this.data.push(...point(m, s[i], s[i + 1], s[i + 2]), ...turn(m, [s[i + 3], s[i + 4], s[i + 5]]), s[i + 6], s[i + 7], s[i + 8], s[i + 9]);
    return this;
  }
  box(color, at, size, rot = [0, 0, 0]) {
    const m = trs(...at, ...rot, ...size), col = rgb(color);
    for (const s of [-.5, .5]) for (let k = 0; k < 3; k++) {
      const q = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([u, v]) => { const p = [0, 0, 0]; p[k] = s; p[(k + 1) % 3] = u; p[(k + 2) % 3] = v; return point(m, ...p); });
      this.tri(q[0], q[1], q[2], col, at); this.tri(q[0], q[2], q[3], col, at);
    }
    return this;
  }
  /** Rings [height, radius] joined up along y. Radius 0 closes an end. */
  lathe(color, rings, { at = [0, 0, 0], rot = [0, 0, 0], size = [1, 1, 1], sides = 7, rough = 0, seed = 1, shade = .1, paint } = {}) {
    const m = trs(...at, ...rot, ...size), col = rgb(color);
    const pt = (i, j) => { const [y, r] = rings[i], k = r * (1 + (hash(seed, i, j % sides) - .5) * rough), a = (j % sides) / sides * TAU; return point(m, Math.sin(a) * k, y, Math.cos(a) * k); };
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
      const mid = point(m, 0, (rings[i][0] + rings[i + 1][0]) / 2, 0), a = pt(i, j), b = pt(i, j + 1), c = pt(i + 1, j), d = pt(i + 1, j + 1);
      const k = 1 + (hash(seed, i, j, 9) - .5) * shade * 2, cc = (paint?.(sub(mid2(a, d), mid), i, j) ?? col).map((v) => v * k);
      if (rings[i][1]) this.tri(a, b, d, cc, mid);
      if (rings[i + 1][1]) this.tri(a, d, c, cc, mid);
    }
    return this;
  }
  ball(color, at, size, o = {}) {
    const s = typeof size === 'number' ? [size, size, size] : size;
    const n = o.rings ?? 5, r = Array.from({ length: n + 1 }, (_, i) => [-Math.cos(i / n * Math.PI), i % n ? Math.sin(i / n * Math.PI) : 0]);
    return this.lathe(color, r, { ...o, at, size: s });
  }
  /** A model sculpted in Blender. Its turf grows blades, `o` being the part it belongs to. */
  sculpt(id, o = {}) {
    const dense = (o.thick ?? 2.6) / (1 + ((o.ra ?? 0) + (o.rb ?? 0)) * .06), base = hex(o.turf?.[1] ?? '#a8641c'), tips = (o.tips ?? ['#f0b23a', '#e59a2c', '#ffcb58', '#d98a2e']).map(hex), k = o.blade ?? 1, sd = o.seed ?? 1;
    each(id, (a, b, c, col, kind, i) => {
      this.tri(a, b, c, col); if (!kind) return;
      const u = sub(b, a), v = sub(c, a), x = cross(u, v), l = Math.hypot(...x), n = x.map((q) => q / (l || 1)), long = kind > 1, want = l / 2 * (long ? 2.4 : dense), many = Math.floor(want + hash(sd, i, 0));
      for (let j = 0; j < many; j++) {
        const h = (q) => hash(sd, i, j, q); let s = h(1), t = h(2); if (s + t > 1) { s = 1 - s; t = 1 - t; }
        const p = a.map((q, m) => q + u[m] * s + v[m] * t - n[m] * .04), tip = tips[(h(3) * tips.length) | 0], dim = [base, tip].map((q) => q.map((w, m) => w * .72 + col[m] * .28));
        if (long) this.tuft(p, n, norm([n[0] * .25 + h(4) * .3 - .15, -1, h(5) * .4 - .2]), 1.3 + h(6) * 1.5, .1 + h(7) * .12, dim[0].map((q) => q * .8), dim[1].map((q) => q * .8));
        else this.tuft(p, n, norm([n[0] * .1 + h(4) - .5, -.25 + h(5) - .5, (o.lean ?? 1) + .1]), (.8 + h(6) * .8) * k, (.2 + h(7) * .16) * k, ...dim);
      }
    });
    return this;
  }
  /** One leaning blade of the shaggy, climbable moss, lit like the skin under it. */
  tuft(p, n, lean, size, wide, base, tip) {
    const side = norm(cross(n, lean)), end = [0, 1, 2].map((i) => p[i] + n[i] * size * .42 + lean[i] * size * .9);
    const a = [0, 1, 2].map((i) => p[i] - side[i] * wide), b = [0, 1, 2].map((i) => p[i] + side[i] * wide);
    this.data.push(...a, ...n, ...base, 0, ...b, ...n, ...base, 0, ...end, ...n, ...tip, size * .5);
  }
}

/** Patches with nothing to hold, each [from, to] along the length and [from, to] in angle from the back. */
export const isBare = (list, t, a) => list.some(([t0, t1, a0, a1]) => t > t0 && t < t1 && a > a0 && a < a1);
/** The body of one capsule part: ra at the origin to rb at z = len, in its own frame (y is its back). */
export function limb(o) {
  if (has(o.id)) { const g = new Geo().sculpt(o.id, o); o.kit?.(g); return g; }
  const g = new Geo(), { ra, rb, len, seed } = o, col = rgb(o.color), sides = o.sides ?? 11, rings = [];
  for (const a of [0, .3, .62]) rings.push([-ra * Math.cos(a * Math.PI / 2), ra * Math.sin(a * Math.PI / 2)]);
  const n = Math.max(1, Math.round(len / (o.seg ?? 3))), bare = (z, x, y) => o.bare && isBare(o.bare, z / len, Math.atan2(x, y));
  for (let i = 0; i <= n; i++) rings.push([len * i / n, ra + (rb - ra) * i / n]);
  for (const a of [.62, .3, 0]) rings.push([len + rb * Math.cos(a * Math.PI / 2), rb * Math.sin(a * Math.PI / 2)]);
  // golden turf wherever there is something to hold
  const turf = (o.turf ?? ['#b9762a', '#a96a28', '#c58632']).map(hex), paint = o.moss && ((v, i, j) => (!bare((rings[i][0] + rings[i + 1][0]) / 2, v[0], v[1]) && norm(v)[1] > -(o.belly ?? 9) ? turf[(hash(seed, i, j, 3) * 3) | 0] : null));
  g.lathe(col, rings, { paint: paint || undefined, rot: [Math.PI / 2, 0, 0], sides, rough: o.rough ?? .09, seed, shade: o.shade ?? .13 });
  if (o.moss) {
    const count = Math.round(TAU * (ra + rb) / 2 * (len + (ra + rb) * .7) * (o.thick ?? 2.6) / (1 + (ra + rb) * .06));
    const base = hex(o.turf?.[1] ?? '#a8641c'), tips = (o.tips ?? ['#f0b23a', '#e59a2c', '#ffcb58', '#d98a2e']).map(hex), k = o.blade ?? 1;
    for (let i = 0; i < count; i++) {
      const z = -ra * .75 + hash(seed, i, 1) * (len + (ra + rb) * .75), a = hash(seed, i, 2) * TAU, t = Math.min(1, Math.max(0, z / (len || 1))), r = ra + (rb - ra) * t;
      const cap = z < 0 ? z / ra : z > len ? (z - len) / rb : 0, s = Math.sqrt(Math.max(0, 1 - cap * cap));
      const nn = [Math.sin(a) * s, Math.cos(a) * s, cap];
      if ((o.belly && nn[1] < -o.belly) || bare(z, nn[0], nn[1])) continue;
      const c = Math.min(len, Math.max(0, z)), p = [nn[0] * r * .97, nn[1] * r * .97, c + nn[2] * r * .97];
      const lean = norm([nn[0] * .1 + hash(seed, i, 3) - .5, -.25 + hash(seed, i, 4) - .5, (o.lean ?? 1) + .1]);
      g.tuft(p, nn, lean, (.8 + hash(seed, i, 5) * .8) * k, (.2 + hash(seed, i, 6) * .16) * k, base, tips[(hash(seed, i, 7) * 4) | 0]);
    }
  }
  o.deco?.(g); o.kit?.(g);
  return g;
}

// Builds hard-surface models out of bevelled boxes, turned shapes and extruded outlines.
// Every face carries a colour slot, and bevels are marked so the shader can show worn edges on them.
import { trs, mul, cross, norm, TAU } from './math.js';

export class Shape {
  constructor() { this.p = []; this.n = []; this.s = []; this.uv = []; this.i = []; this.m = null; this.slot = 0; }
  /** Everything built inside fn is moved, turned and scaled. */
  at(x, y, z, rx, ry, rz, fn, sx = 1, sy = sx, sz = sx) { const keep = this.m, t = Float32Array.from(trs(x, y, z, rx, ry, rz, sx, sy, sz)); this.m = keep ? Float32Array.from(mul(keep, t)) : t; fn(this); this.m = keep; return this; }
  move(x, y, z, fn) { return this.at(x, y, z, 0, 0, 0, fn); }
  paint(slot) { this.slot = slot; return this; }
  vert(v, n, edge, uv) {
    const m = this.m; let [x, y, z] = v, [a, b, c] = n;
    if (m) { const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14], s0 = m[0] ** 2 + m[1] ** 2 + m[2] ** 2, s1 = m[4] ** 2 + m[5] ** 2 + m[6] ** 2, s2 = m[8] ** 2 + m[9] ** 2 + m[10] ** 2; a /= s0; b /= s1; c /= s2; [a, b, c] = norm([m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c]); x = X; y = Y; z = Z; }
    this.p.push(x, y, z); this.n.push(a, b, c); this.s.push(this.slot, edge ? 255 : 0); this.uv.push(...(uv ?? [0, 0])); return this.p.length / 3 - 1;
  }
  /** A flat face from 3 or more points, counter-clockwise from outside. */
  face(pts, edge = false, normal = null, uvs = null) {
    if (!normal) { normal = [0, 0, 0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; normal[0] += (a[1] - b[1]) * (a[2] + b[2]); normal[1] += (a[2] - b[2]) * (a[0] + b[0]); normal[2] += (a[0] - b[0]) * (a[1] + b[1]); } if (Math.hypot(...normal) < 1e-9) return; normal = norm(normal); }
    const id = pts.map((p, i) => this.vert(p, normal, edge, uvs?.[i])); for (let i = 1; i < id.length - 1; i++) this.i.push(id[0], id[i], id[i + 1]);
  }
  /** Box by centre and size. b: bevel. top: [x, z] scale of the upper face. skip: letters of hidden sides (d for down). */
  box(x, y, z, w, h, d, { b = .02, top = [1, 1], lean = [0, 0], skip = '' } = {}) {
    b = Math.min(b, w * .49, h * .49, d * .49); const hx = w / 2, hy = h / 2, hz = d / 2;
    const P = (sx, sy, sz, ix, iy, iz) => { const t = (sy * (hy - (iy ? b : 0)) + hy) / h, kx = 1 + (top[0] - 1) * t, kz = 1 + (top[1] - 1) * t; return [x + sx * (hx * kx - (ix ? b : 0)) + lean[0] * t, y + sy * (hy - (iy ? b : 0)), z + sz * (hz * kz - (iz ? b : 0)) + lean[1] * t]; };
    const q = (k, s) => k === 0 ? [[s, -1, -s], [s, 1, -s], [s, 1, s], [s, -1, s]] : k === 1 ? [[-1, s, s], [1, s, s], [1, s, -s], [-1, s, -s]] : [[-s, -1, s], [s, -1, s], [s, 1, s], [-s, 1, s]];
    const names = ['lr', 'du', 'bf']; for (let k = 0; k < 3; k++) for (const s of [-1, 1]) if (!skip.includes(names[k][s > 0 ? 1 : 0])) this.face(q(k, s).map((c) => P(...c, k !== 0, k !== 1, k !== 2)));
    if (b <= 0) return this; const S = [-1, 1];
    for (const a of S) for (const c of S) {
      const quad = (l, out) => { const n = norm(cross([l[1][0] - l[0][0], l[1][1] - l[0][1], l[1][2] - l[0][2]], [l[2][0] - l[0][0], l[2][1] - l[0][1], l[2][2] - l[0][2]])); this.face(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? l.reverse() : l, true); };
      if (!(skip.includes('d') && a < 0)) quad([P(-1, a, c, 1, 0, 1), P(1, a, c, 1, 0, 1), P(1, a, c, 1, 1, 0), P(-1, a, c, 1, 1, 0)], [0, a, c]);
      if (!(skip.includes('d') && a < 0)) quad([P(c, a, -1, 0, 1, 1), P(c, a, 1, 0, 1, 1), P(c, a, 1, 1, 0, 1), P(c, a, -1, 1, 0, 1)], [c, a, 0]);
      quad([P(a, -1, c, 0, 1, 1), P(a, 1, c, 0, 1, 1), P(a, 1, c, 1, 1, 0), P(a, -1, c, 1, 1, 0)], [a, 0, c]);
      for (const e of S) if (!(skip.includes('d') && e < 0)) { const l = [P(a, e, c, 0, 1, 1), P(a, e, c, 1, 0, 1), P(a, e, c, 1, 1, 0)], n = cross([l[1][0] - l[0][0], l[1][1] - l[0][1], l[1][2] - l[0][2]], [l[2][0] - l[0][0], l[2][1] - l[0][1], l[2][2] - l[0][2]]); this.face(n[0] * a + n[1] * e + n[2] * c < 0 ? l.reverse() : l, true); }
    }
    return this;
  }
  /** Turned shape around y. prof: [radius, height] from bottom to top; a third value of 1 marks the band up to the next point as an edge. flat: hard sides. */
  lathe(prof, seg = 12, { flat = false, caps = true, from = 0, arc = TAU } = {}) {
    const full = arc > TAU - .001, at = (r, y, k) => { const a = from + k / seg * arc; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0, e] = prof[j], [r1, y1] = prof[j + 1]; if (r0 === r1 && y0 === y1) continue; const l = Math.hypot(r1 - r0, y1 - y0), ny = (r0 - r1) / l, nr = (y1 - y0) / l;
      for (let k = 0; k < seg; k++) {
        const nAt = (q) => { const a = from + q / seg * arc; return [Math.sin(a) * nr, ny, Math.cos(a) * nr]; }, n0 = flat ? nAt(k + .5) : nAt(k), n1 = flat ? n0 : nAt(k + 1);
        const a = this.vert(at(r0, y0, k), n0, e), b = this.vert(at(r0, y0, k + 1), n1, e), c = this.vert(at(r1, y1, k + 1), n1, e), d = this.vert(at(r1, y1, k), n0, e); if (r0 > 1e-6) this.i.push(a, b, c); if (r1 > 1e-6) this.i.push(a, c, d);
      }
    }
    if (caps) { const [rb, yb] = prof[0], [rt, yt] = prof.at(-1); if (rb > 1e-6) this.face(Array.from({ length: full ? seg : seg + 1 }, (_, k) => at(rb, yb, k)).reverse(), false, [0, -1, 0]); if (rt > 1e-6) this.face(Array.from({ length: full ? seg : seg + 1 }, (_, k) => at(rt, yt, k)), false, [0, 1, 0]); }
    return this;
  }
  /** Cylinder along an axis, by centre. */
  cyl(x, y, z, r, h, { axis = 'y', seg = 12, b = .012, r2 = r, flat = false } = {}) {
    b = Math.min(b, r * .45, h * .45); const turn = axis === 'x' ? [0, 0, -Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    return this.at(x, y, z, ...turn, () => this.lathe([[r - b, -h / 2, 1], [r, -h / 2 + b], [r2, h / 2 - b, 1], [r2 - b, h / 2]], seg, { flat }));
  }
  ball(x, y, z, r, { seg = 14, rings = 8, sy = 1, from = -1, to = 1 } = {}) { const prof = []; for (let i = 0; i <= rings; i++) { const a = (from + (to - from) * i / rings) * Math.PI / 2; prof.push([Math.max(0, Math.cos(a)) * r, Math.sin(a) * r * sy]); } return this.round(x, y, z, prof, seg); }
  /** Like lathe, but with normals that run smoothly along the outline too. */
  round(x, y, z, prof, seg = 14, axis = 'y') {
    const ns = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), turn = axis === 'x' ? [0, 0, -Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    return this.at(x, y, z, ...turn, () => {
      const ids = prof.map(([r, h], j) => Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * TAU; return this.vert([Math.sin(a) * r, h, Math.cos(a) * r], norm([Math.sin(a) * ns[j][0], ns[j][1], Math.cos(a) * ns[j][0]]), false); }));
      for (let j = 0; j < prof.length - 1; j++) for (let k = 0; k < seg; k++) { const a = ids[j][k], b = ids[j][k + 1], c = ids[j + 1][k + 1], d = ids[j + 1][k]; if (prof[j][0] > 1e-6) this.i.push(a, b, c); if (prof[j + 1][0] > 1e-6) this.i.push(a, c, d); }
    });
  }
  /** An outline in x and y (counter-clockwise), pushed out along z around its centre, with bevelled rims. */
  slab(pts, depth, { b = .015, z = 0 } = {}) {
    let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; area += a[0] * c[1] - c[0] * a[1]; } if (area < 0) pts = pts.slice().reverse();
    const n = pts.length, inset = pts.map((p, i) => { const a = pts[(i + n - 1) % n], c = pts[(i + 1) % n], u = norm([p[0] - a[0], p[1] - a[1]]), v = norm([c[0] - p[0], c[1] - p[1]]), m = norm([-(u[1] + v[1]), u[0] + v[0]]), k = b / Math.max(.35, -u[1] * m[0] + u[0] * m[1]); return [p[0] + m[0] * k, p[1] + m[1] * k]; }), tri = ears(inset), h = depth / 2;
    for (const s of [1, -1]) { const ids = inset.map(([x, y]) => this.vert([x, y, z + s * h], [0, 0, s], false)); for (const [a, c, d] of tri) s > 0 ? this.i.push(ids[a], ids[c], ids[d]) : this.i.push(ids[a], ids[d], ids[c]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = pts[i], c = pts[j], e = inset[i], f = inset[j]; this.face([[a[0], a[1], z + h - b], [a[0], a[1], z - h + b], [c[0], c[1], z - h + b], [c[0], c[1], z + h - b]]); if (b > 0) { this.face([[a[0], a[1], z + h - b], [c[0], c[1], z + h - b], [f[0], f[1], z + h], [e[0], e[1], z + h]], true); this.face([[c[0], c[1], z - h + b], [a[0], a[1], z - h + b], [e[0], e[1], z - h], [f[0], f[1], z - h]], true); } }
    return this;
  }
  /** Same, pushed out along x: pts are [z, y]. */
  side(x, pts, depth, o) { return this.at(x, 0, 0, 0, Math.PI / 2, 0, () => this.slab(pts.map(([z, y]) => [-z, y]), depth, o)); }
  /** Same, lying flat: pts are [x, z], pushed out along y. */
  plate(y, pts, depth, o) { return this.at(0, y, 0, -Math.PI / 2, 0, 0, () => this.slab(pts.map(([x, z]) => [x, -z]), depth, o)); }
  tube(path, r, seg = 7) {
    let up = [0, 1, 0]; const rings = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (Math.abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > .95) up = Math.abs(t[0]) < .8 ? [1, 0, 0] : [0, 0, 1]; const u = norm(cross(up, t)), v = cross(t, u); up = v; const R = Array.isArray(r) ? r[i] : r; return Array.from({ length: seg + 1 }, (_, k) => { const q = k / seg * TAU, n = [0, 1, 2].map((d) => u[d] * Math.cos(q) + v[d] * Math.sin(q)); return this.vert([p[0] + n[0] * R, p[1] + n[1] * R, p[2] + n[2] * R], n, false); }); });
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) this.i.push(rings[j][k], rings[j][k + 1], rings[j + 1][k + 1], rings[j][k], rings[j + 1][k + 1], rings[j + 1][k]);
    for (const e of [0, rings.length - 1]) { const l = rings[e].slice(0, seg); for (let k = 1; k < seg - 1; k++) e ? this.i.push(l[0], l[k], l[k + 1]) : this.i.push(l[0], l[k + 1], l[k]); } return this;
  }
  /** Flat picture: centre, size, facing +z. uv is the rectangle in the sign sheet. */
  card(x, y, z, w, h, uv = [0, 0, 1, 1]) { const a = w / 2, b = h / 2; this.face([[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z]], false, [0, 0, 1], [[uv[0], uv[3]], [uv[2], uv[3]], [uv[2], uv[1]], [uv[0], uv[1]]]); return this; }
  bolts(list, r = .014, axis = 'z', h = .014) { for (const [x, y, z] of list) this.cyl(x, y, z, r, h, { axis, seg: 6, b: .004, flat: true }); return this; }
  done() {
    const n = this.p.length / 3, buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf); let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { const v = this.p[i * 3 + k]; f[i * 7 + k] = v; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); b[i * 28 + 12 + k] = Math.round(this.n[i * 3 + k] * 127); } u[i * 28 + 16] = this.s[i * 2]; u[i * 28 + 17] = this.s[i * 2 + 1]; f[i * 7 + 5] = this.uv[i * 2]; f[i * 7 + 6] = this.uv[i * 2 + 1]; }
    // the floor it takes up between ankle and head height: [x0, z0, x1, z1]
    let foot = null; for (let i = 0; i < this.i.length; i += 3) { const t = [this.i[i], this.i[i + 1], this.i[i + 2]], y = t.map((v) => this.p[v * 3 + 1]); if (Math.max(...y) < .15 || Math.min(...y) > 1.05) continue; foot ??= [9e9, 9e9, -9e9, -9e9]; for (const v of t) { const x = this.p[v * 3], z = this.p[v * 3 + 2]; foot[0] = Math.min(foot[0], x); foot[1] = Math.min(foot[1], z); foot[2] = Math.max(foot[2], x); foot[3] = Math.max(foot[3], z); } }
    return { foot, verts: new Uint8Array(buf), index: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), lo, hi };
  }
  mirrored() { const s = new Shape(); s.p = this.p.map((v, i) => (i % 3 ? v : -v)); s.n = this.n.map((v, i) => (i % 3 ? v : -v)); s.s = this.s.slice(); s.uv = this.uv.slice(); for (let i = 0; i < this.i.length; i += 3) s.i.push(this.i[i], this.i[i + 2], this.i[i + 1]); return s; }
}
function ears(p) { // cuts an outline into triangles
  const id = p.map((_, i) => i), out = [], A = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 500;
  while (id.length > 3 && guard--) { let cut = false; for (let i = 0; i < id.length; i++) { const a = id[(i + id.length - 1) % id.length], b = id[i], c = id[(i + 1) % id.length]; if (A(p[a], p[b], p[c]) <= 1e-9) continue; if (id.some((q) => q !== a && q !== b && q !== c && A(p[a], p[b], p[q]) >= 0 && A(p[b], p[c], p[q]) >= 0 && A(p[c], p[a], p[q]) >= 0)) continue; out.push([a, b, c]); id.splice(i, 1); cut = true; break; } if (!cut) break; }
  for (let i = 1; i < id.length - 1; i++) out.push([id[0], id[i], id[i + 1]]); return out;
}
/** Regular outline with n corners. */
export const ngon = (n, r, turn = 0, rx = r) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * TAU; return [Math.cos(a) * rx, Math.sin(a) * r]; });
/** Rectangle with its corners cut off. */
export const cut = (w, h, c) => { const a = w / 2, b = h / 2; return [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]]; };
export const shape = (fn) => { const s = new Shape(); fn(s); return s; };

// A small 2D rigid-body solver: circles and convex shapes, contacts with friction and bounce, ropes and pulleys.
// It only ever uses + - * / and Math.sqrt, which every browser computes identically, so a machine that works
// once works the same way everywhere, every time.
export const DT = 1 / 240, G = 1400;
const ITERATIONS = 8, SLOP = .4, PUSH = .18, MAX_PUSH = 160;

export const circle = (r, x = 0, y = 0) => ({ r, x, y, wx: 0, wy: 0 });
/** A convex shape from corner points, in either winding. */
export function poly(...pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length]; area += a * d - c * b; }
  if (area < 0) pts = pts.slice().reverse();
  const nrm = pts.map(([a, b], i) => { const [c, d] = pts[(i + 1) % pts.length], ex = c - a, ey = d - b, l = Math.sqrt(ex * ex + ey * ey); return [ey / l, -ex / l]; });
  return { pts, nrm, wp: pts.map(() => [0, 0]), wn: pts.map(() => [0, 0]) };
}
export const box = (x0, y0, x1, y1) => poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]);

/** mass 0 is fixed in place (it can still be given a velocity, and will shove whatever it meets). */
export function body(x, y, shapes, o = {}) {
  let R = 0;
  for (const s of shapes) {
    if (s.r) R = Math.max(R, Math.sqrt(s.x * s.x + s.y * s.y) + s.r);
    else for (const [a, b] of s.pts) R = Math.max(R, Math.sqrt(a * a + b * b));
  }
  const m = o.mass || 0, I = o.inertia ?? m * R * R * (shapes[0].r ? .5 : .42);
  const b = {
    x, y, a: 0, c: 1, s: 0, vx: 0, vy: 0, w: 0, shapes, R, mass: m,
    ix: o.slideX === false ? 0 : m ? 1 / m : 0, iy: m ? 1 / m : 0, iI: I && o.spin !== false ? 1 / I : 0,
    mu: o.mu ?? .5, e: o.e ?? .1, lift: o.lift ?? 1, air: o.air ?? 0, sail: o.sail ?? 0, wind: 0, roll: o.roll ?? 0, part: o.part, role: o.role, mate: o.mate, off: false,
    x0: 0, y0: 0, x1: 0, y1: 0, ox: x, oy: y, oa: 0,
  };
  if (o.angle) turn(b, o.angle);
  place(b);
  return b;
}
/** Turn by [cos, sin, angle], so that no trigonometry is needed. */
export function turn(b, [c, s, a]) { const l = Math.sqrt(c * c + s * s); b.c = c / l; b.s = s / l; b.a = a; }

export function place(b) {
  const { x, y, c, s } = b; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const h of b.shapes) {
    if (h.r) {
      h.wx = x + h.x * c - h.y * s; h.wy = y + h.x * s + h.y * c;
      if (h.wx - h.r < x0) x0 = h.wx - h.r; if (h.wx + h.r > x1) x1 = h.wx + h.r;
      if (h.wy - h.r < y0) y0 = h.wy - h.r; if (h.wy + h.r > y1) y1 = h.wy + h.r;
    } else for (let i = 0; i < h.pts.length; i++) {
      const p = h.pts[i], n = h.nrm[i], q = h.wp[i], k = h.wn[i];
      q[0] = x + p[0] * c - p[1] * s; q[1] = y + p[0] * s + p[1] * c; k[0] = n[0] * c - n[1] * s; k[1] = n[0] * s + n[1] * c;
      if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1];
    }
  }
  b.x0 = x0; b.y0 = y0; b.x1 = x1; b.y1 = y1;
}

// ---------- shape against shape: normals always point from A to B ----------
const hitCC = (a, b, out) => {
  const dx = b.wx - a.wx, dy = b.wy - a.wy, r = a.r + b.r, d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  const d = Math.sqrt(d2) || 1e-6, nx = d2 ? dx / d : 0, ny = d2 ? dy / d : 1;
  out.push({ nx, ny, x: a.wx + nx * a.r, y: a.wy + ny * a.r, sep: d - r, id: 0 });
};
function hitPC(p, k, flip, out) {
  let best = -1e9, i = 0; const n = p.wp.length;
  for (let j = 0; j < n; j++) { const s = (k.wx - p.wp[j][0]) * p.wn[j][0] + (k.wy - p.wp[j][1]) * p.wn[j][1]; if (s > k.r) return; if (s > best) { best = s; i = j; } }
  const a = p.wp[i], b = p.wp[(i + 1) % n]; let [nx, ny] = p.wn[i], sep = best - k.r;
  if (best > 0) {
    const ex = b[0] - a[0], ey = b[1] - a[1], t = ((k.wx - a[0]) * ex + (k.wy - a[1]) * ey) / (ex * ex + ey * ey);
    if (t < 0 || t > 1) {
      const v = t < 0 ? a : b, dx = k.wx - v[0], dy = k.wy - v[1], d2 = dx * dx + dy * dy;
      if (d2 >= k.r * k.r) return;
      const d = Math.sqrt(d2) || 1e-6; nx = dx / d; ny = dy / d; sep = d - k.r;
    }
  }
  out.push({ nx: flip ? -nx : nx, ny: flip ? -ny : ny, x: k.wx - nx * k.r, y: k.wy - ny * k.r, sep, id: 0 });
}
function face(a, b) {
  let best = -1e9, edge = 0;
  for (let i = 0; i < a.wp.length; i++) {
    let low = 1e9; const [nx, ny] = a.wn[i], [px, py] = a.wp[i];
    for (const q of b.wp) { const s = (q[0] - px) * nx + (q[1] - py) * ny; if (s < low) low = s; }
    if (low > best) { best = low; edge = i; }
  }
  return [best, edge];
}
function hitPP(A, B, out) {
  const [sa, ea] = face(A, B); if (sa > 0) return;
  const [sb, eb] = face(B, A); if (sb > 0) return;
  const swap = sb > sa + .1, p = swap ? B : A, q = swap ? A : B, e = swap ? eb : ea;
  const v1 = p.wp[e], v2 = p.wp[(e + 1) % p.wp.length], [nx, ny] = p.wn[e], tx = -ny, ty = nx;
  let k = 0, low = 1e9;
  for (let i = 0; i < q.wn.length; i++) { const d = q.wn[i][0] * nx + q.wn[i][1] * ny; if (d < low) { low = d; k = i; } }
  const k2 = (k + 1) % q.wp.length; let c = [[...q.wp[k], k], [...q.wp[k2], k2]];
  for (const [ax, ay, o] of [[-tx, -ty, -(tx * v1[0] + ty * v1[1])], [tx, ty, tx * v2[0] + ty * v2[1]]]) {
    const d0 = c[0][0] * ax + c[0][1] * ay - o, d1 = c[1][0] * ax + c[1][1] * ay - o, r = [];
    if (d0 <= 0) r.push(c[0]); if (d1 <= 0) r.push(c[1]);
    if (d0 * d1 < 0) { const t = d0 / (d0 - d1); r.push([c[0][0] + (c[1][0] - c[0][0]) * t, c[0][1] + (c[1][1] - c[0][1]) * t, 8 + (d0 > 0 ? c[0][2] : c[1][2])]); }
    if (r.length < 2) return; c = r;
  }
  for (const [x, y, id] of c) {
    const sep = (x - v1[0]) * nx + (y - v1[1]) * ny;
    if (sep <= 0) out.push({ nx: swap ? -nx : nx, ny: swap ? -ny : ny, x, y, sep, id: (swap ? 256 : 0) + e * 16 + id });
  }
}

export class World {
  constructor() { this.bodies = []; this.contacts = []; this.old = new Map(); this.ropes = []; this.pulleys = []; this.hinges = []; }
  add(b) { b.id = this.bodies.length; this.bodies.push(b); return b; }

  find() {
    const all = this.bodies, was = this.old, now = new Map(); this.contacts = [];
    for (let i = 0; i < all.length; i++) {
      const a = all[i]; if (a.off) continue;
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j];
        if (b.off || a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0) continue;
        if (!(a.iy + a.iI) && !(b.iy + b.iI) && !a.kin && !b.kin) continue;
        if (a.mate && a.mate === b.mate || a.shy && a.shy === b.part || b.shy && b.shy === a.part) continue;
        for (let m = 0; m < a.shapes.length; m++) for (let n = 0; n < b.shapes.length; n++) {
          const p = a.shapes[m], q = b.shapes[n], pts = [];
          if (p.r) q.r ? hitCC(p, q, pts) : hitPC(q, p, true, pts); else q.r ? hitPC(p, q, false, pts) : hitPP(p, q, pts);
          for (const c of pts) {
            const key = i * 1e8 + j * 1e5 + m * 1e4 + n * 1e3 + c.id, o = was.get(key);
            c.a = a; c.b = b; c.jn = o ? o.jn : 0; c.jt = o ? o.jt : 0; c.fresh = !o; now.set(key, c); this.contacts.push(c);
          }
        }
      }
    }
    this.old = now;
  }

  step() {
    for (const b of this.bodies) if (b.iy && !b.off) {
      b.vy += G * b.lift * DT;
      if (b.air) { const k = 1 - b.air * DT; b.vx *= k; b.vy *= k; }
      if (b.wind) { b.vx += (b.wind - b.vx) * b.sail * DT; b.wind = 0; }
    }
    this.find();
    for (const c of this.contacts) {
      const { a, b, nx, ny } = c, tx = -ny, ty = nx;
      c.ax = c.x - a.x; c.ay = c.y - a.y; c.bx = c.x - b.x; c.by = c.y - b.y;
      const ra = c.ax * ny - c.ay * nx, rb = c.bx * ny - c.by * nx, sa = c.ax * ty - c.ay * tx, sb = c.bx * ty - c.by * tx;
      c.mn = 1 / ((a.ix + b.ix) * nx * nx + (a.iy + b.iy) * ny * ny + a.iI * ra * ra + b.iI * rb * rb);
      c.mt = 1 / ((a.ix + b.ix) * tx * tx + (a.iy + b.iy) * ty * ty + a.iI * sa * sa + b.iI * sb * sb);
      c.mu = Math.sqrt(a.mu * b.mu);
      const v = (b.vx - b.w * c.by - a.vx + a.w * c.ay) * nx + (b.vy + b.w * c.bx - a.vy - a.w * c.ax) * ny;
      c.hit = -v; // how fast they came together
      c.bias = Math.min(MAX_PUSH, PUSH / DT * Math.max(0, -c.sep - SLOP));
      const e = Math.max(a.e, b.e); c.back = v < -60 ? -e * v : 0;
      if (!isFinite(c.mn)) c.mn = 0; if (!isFinite(c.mt)) c.mt = 0;
    }
    for (const c of this.contacts) push(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt);
    for (const r of this.ropes) {
      if (!r.cut) { r.b.vx *= 1 - .9 * DT; r.b.w *= 1 - .9 * DT; } // a string soaks up a swing
      const b = r.b, px = r.lx * b.c - r.ly * b.s, py = r.lx * b.s + r.ly * b.c, dx = b.x + px - r.x, dy = b.y + py - r.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      r.nx = dx / d; r.ny = dy / d; r.px = px; r.py = py; const k = px * r.ny - py * r.nx;
      r.taut = d >= r.len; r.m = 1 / (b.ix * r.nx * r.nx + b.iy * r.ny * r.ny + b.iI * k * k); r.bias = PUSH / DT * (d - r.len);
    }
    for (let i = 0; i < ITERATIONS; i++) {
      for (const r of this.ropes) if (r.taut && !r.cut) {
        const b = r.b, v = (b.vx - b.w * r.py) * r.nx + (b.vy + b.w * r.px) * r.ny, j = Math.min(0, -(v + r.bias) * r.m);
        b.vx += j * r.nx * b.ix; b.vy += j * r.ny * b.iy; b.w += j * (r.px * r.ny - r.py * r.nx) * b.iI;
      }
      for (const p of this.pulleys) {
        const { a, b } = p; let j = -(a.vy + b.vy + PUSH / DT * (a.y + b.y - p.sum)) / (a.iy + b.iy);
        a.vy += j * a.iy; b.vy += j * b.iy;
        const over = a.y < p.top ? a.y - p.top : a.y > p.low ? a.y - p.low : 0;
        if (over && over * (a.vy + PUSH / DT * over) > 0) { j = -(a.vy + PUSH / DT * over); a.vy += j; b.vy -= j; }
      }
      for (const h of this.hinges) { const b = h.b, over = b.a < h.lo ? b.a - h.lo : b.a > h.hi ? b.a - h.hi : 0; if (over && over * (b.w + PUSH / DT * over) > 0) b.w = -PUSH / DT * over; }
      for (const c of this.contacts) {
        const { a, b, nx, ny } = c;
        let vx = b.vx - b.w * c.by - a.vx + a.w * c.ay, vy = b.vy + b.w * c.bx - a.vy - a.w * c.ax;
        const lim = c.mu * c.jn, t0 = c.jt; let j = -(-ny * vx + nx * vy) * c.mt;
        c.jt = Math.max(-lim, Math.min(lim, t0 + j)); j = c.jt - t0; push(c, -ny * j, nx * j);
        vx = b.vx - b.w * c.by - a.vx + a.w * c.ay; vy = b.vy + b.w * c.bx - a.vy - a.w * c.ax;
        const n0 = c.jn; j = (Math.max(c.bias, c.back) - (vx * nx + vy * ny)) * c.mn;
        c.jn = Math.max(0, n0 + j); j = c.jn - n0; push(c, nx * j, ny * j);
      }
    }
    for (const c of this.contacts) for (const b of [c.a, c.b]) if (b.roll) { const d = b.roll * DT / b.R; b.w = b.w > d ? b.w - d : b.w < -d ? b.w + d : 0; }
    for (const b of this.bodies) {
      if (b.off) continue; b.ox = b.x; b.oy = b.y; b.oa = b.a;
      if (!b.vx && !b.vy && !b.w) continue;
      b.x += b.vx * DT; b.y += b.vy * DT; b.a += b.w * DT;
      const c = b.c - b.s * b.w * DT, s = b.s + b.c * b.w * DT, l = Math.sqrt(c * c + s * s); b.c = c / l; b.s = s / l;
      place(b);
    }
  }
}
function push({ a, b, ax, ay, bx, by }, jx, jy) {
  a.vx -= jx * a.ix; a.vy -= jy * a.iy; a.w -= (ax * jy - ay * jx) * a.iI;
  b.vx += jx * b.ix; b.vy += jy * b.iy; b.w += (bx * jy - by * jx) * b.iI;
}

/** Does the segment pass through the shape-bodies given? Used for wind, which walls and shelves block. */
export function blocked(bodies, x0, y0, x1, y1) {
  for (const b of bodies) for (const h of b.shapes) {
    if (h.r) continue; let lo = 0, hi = 1;
    for (let i = 0; i < h.wp.length && lo <= hi; i++) {
      const [nx, ny] = h.wn[i], d0 = (x0 - h.wp[i][0]) * nx + (y0 - h.wp[i][1]) * ny, d1 = (x1 - h.wp[i][0]) * nx + (y1 - h.wp[i][1]) * ny;
      if (d0 > 0 && d1 > 0) { lo = 2; break; }
      if (d0 !== d1) { const t = d0 / (d0 - d1); if (d0 > 0) lo = Math.max(lo, t); else if (d1 > 0) hi = Math.min(hi, t); }
    }
    if (lo <= hi) return true;
  }
  return false;
}

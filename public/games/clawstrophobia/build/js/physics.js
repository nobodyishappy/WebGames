// Small 2D rigid-body solver. Things are clusters of circles; the claw's fingers are hinged capsules
// driven by a motor with limited strength, so grip, slips and jams all come from the simulation.
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const G = 1000;
let nextId = 1;
const fixed = () => ({ id: nextId++, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, im: 0, iI: 0, mu: .5 });

/** circles: [x, y, r] in the drawing's own coordinates; the body's origin becomes their centre of mass. */
export function makeBody(circles, { dens = 1, mu = .5, float = 1 } = {}) {
  let area = 0, ox = 0, oy = 0;
  for (const [x, y, r] of circles) { area += r * r; ox += x * r * r; oy += y * r * r; }
  ox /= area; oy /= area;
  const m = dens * area / 400, c = circles.map(([x, y, r]) => ({ lx: x - ox, ly: y - oy, r, x: 0, y: 0, k: r * r / area }));
  let I = 0, R = 0;
  for (const p of c) { const d = Math.hypot(p.lx, p.ly); I += m * p.k * (p.r * p.r / 2 + d * d); R = Math.max(R, d + p.r); }
  return { ...fixed(), m, im: 1 / m, I, iI: 1 / I, c, R, ox, oy, mu, float };
}
export function place(b) {
  const s = Math.sin(b.a), k = Math.cos(b.a);
  for (const p of b.c) { p.x = b.x + p.lx * k - p.ly * s; p.y = b.y + p.lx * s + p.ly * k; }
}

/** A finger hinged at (x, y). side 1 is the right one; the angle is 0 when closed and grows as it opens. */
export function makeFinger(side, points, r, mu) {
  const I = 14000;
  return { ...fixed(), side, pts: points.map(([x, y]) => [x * side, y]), wp: points.map(() => [0, 0]), r, mu, I, iI: 1 / I, want: 0, torque: 0, jm: 0 };
}
export function placeFinger(f) {
  const s = Math.sin(f.a), k = Math.cos(f.a);
  f.pts.forEach(([x, y], i) => { f.wp[i][0] = f.x + x * k - y * s; f.wp[i][1] = f.y + x * s + y * k; });
}

export class World {
  constructor() {
    this.bodies = []; this.fingers = []; this.hub = { ...fixed(), r: 15, mu: .3 };
    this.ground = fixed(); this.walls = []; // [x1, y1, x2, y2, radius]
    this.water = Infinity; this.waterRight = Infinity; this.slick = 1; this.pull = null;
    this.old = new Map(); this.load = 0;
  }
  contact(A, B, nx, ny, px, py, pen, mu, key) {
    const c = { A, B, nx, ny, pen, mu, key, jn: 0, jt: 0,
      ax: px - A.x, ay: py - A.y, bx: px - B.x, by: py - B.y };
    const an = c.ax * ny - c.ay * nx, bn = c.bx * ny - c.by * nx, at = c.ax * nx + c.ay * ny, bt = c.bx * nx + c.by * ny;
    const im = A.im + B.im;
    c.mn = 1 / (im + an * an * A.iI + bn * bn * B.iI); c.mt = 1 / (im + at * at * A.iI + bt * bt * B.iI);
    const o = this.old.get(key);
    if (o) { c.jn = o.jn * .9; c.jt = o.jt * .9; }
    this.list.push(c);
  }
  circleSeg(A, B, p, x1, y1, x2, y2, r, mu, key) {
    const dx = x2 - x1, dy = y2 - y1, t = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy));
    const nx = p.x - x1 - dx * t, ny = p.y - y1 - dy * t, d2 = nx * nx + ny * ny, rr = r + p.r;
    if (d2 >= rr * rr || d2 < 1e-6) return;
    const d = Math.sqrt(d2);
    this.contact(A, B, nx / d, ny / d, x1 + dx * t + nx / d * r, y1 + dy * t + ny / d * r, rr - d, mu, key);
  }
  detect() {
    this.list = [];
    const B = this.bodies, slick = this.slick;
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      for (let j = i + 1; j < B.length; j++) {
        const o = B[j], X = o.x - b.x, Y = o.y - b.y, R = b.R + o.R;
        if (X * X + Y * Y > R * R) continue;
        const mu = Math.sqrt(b.mu * o.mu) * slick;
        for (let p = 0; p < b.c.length; p++) for (let q = 0; q < o.c.length; q++) {
          const u = b.c[p], v = o.c[q], dx = v.x - u.x, dy = v.y - u.y, rr = u.r + v.r, d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
          this.contact(b, o, nx, ny, u.x + nx * u.r, u.y + ny * u.r, rr - d, mu, ((b.id * 4096 + o.id) * 16 + p) * 16 + q);
        }
      }
      for (let p = 0; p < b.c.length; p++) {
        const u = b.c[p];
        this.walls.forEach((w, k) => this.circleSeg(this.ground, b, u, w[0], w[1], w[2], w[3], w[4], .45 * slick, -(((b.id * 64) + k) * 16 + p)));
        if (this.ghost) continue;
        this.fingers.forEach((f, n) => {
          for (let k = 0; k < f.wp.length - 1; k++) this.circleSeg(f, b, u, f.wp[k][0], f.wp[k][1], f.wp[k + 1][0], f.wp[k + 1][1], f.r, Math.sqrt(f.mu * b.mu) * slick, -(((b.id * 64) + 32 + n * 8 + k) * 16 + p));
        });
        const h = this.hub, dx = u.x - h.x, dy = u.y - h.y, rr = h.r + u.r, d = Math.hypot(dx, dy);
        if (d < rr && d > .01) this.contact(h, b, dx / d, dy / d, h.x + dx / d * h.r, h.y + dy / d * h.r, rr - d, .3, -(((b.id * 64) + 63) * 16 + p));
      }
    }
  }
  apply(c, jx, jy) {
    const { A, B } = c;
    A.vx -= jx * A.im; A.vy -= jy * A.im; A.w -= (c.ax * jy - c.ay * jx) * A.iI;
    B.vx += jx * B.im; B.vy += jy * B.im; B.w += (c.bx * jy - c.by * jx) * B.iI;
  }
  step(h) {
    for (const b of this.bodies) {
      b.vy += G * h;
      if (this.pull && b.metal) {
        const dx = this.pull.x - b.x, dy = this.pull.y - b.y, d = Math.hypot(dx, dy);
        if (d < this.pull.r && d > 8) { const f = 2300 * (1 - d / this.pull.r) * h; b.vx += dx / d * f; b.vy += dy / d * f; }
      }
      if (b.x < this.waterRight) for (const p of b.c) {
        const f = clamp((p.y + p.r - this.water) / (2 * p.r));
        if (!f) continue;
        const j = G * b.m * p.k * f * b.float * h, rx = p.x - b.x;
        b.vy -= j * b.im; b.w -= rx * j * b.iI;
        const k = 1 - 4 * f * p.k * h; b.vx *= k; b.vy *= k; b.w *= k;
      }
      b.w *= 1 - 1.2 * h; b.vx *= 1 - .15 * h;
      place(b);
    }
    for (const f of this.fingers) { placeFinger(f); f.jm = 0; }
    this.detect();
    const L = this.list;
    for (const c of L) this.apply(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt);
    for (let it = 0; it < 8; it++) {
      for (const f of this.fingers) {
        const goal = clamp((f.want - f.a) * 14, -5, 5), max = f.torque * h, was = f.jm;
        f.jm = clamp(was + (goal - f.w) * f.I, -max, max); f.w += (f.jm - was) * f.iI;
      }
      for (const c of L) {
        const { A, B, nx, ny } = c;
        let vx = B.vx - B.w * c.by - A.vx + A.w * c.ay, vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
        const bias = Math.min(Math.max(0, c.pen - .4) * .15 / h, 90);
        const was = c.jn; c.jn = Math.max(0, was - (vx * nx + vy * ny - bias) * c.mn);
        const dn = c.jn - was; this.apply(c, nx * dn, ny * dn);
        vx = B.vx - B.w * c.by - A.vx + A.w * c.ay; vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
        const wt = c.jt, lim = c.mu * c.jn; c.jt = clamp(wt - (vy * nx - vx * ny) * c.mt, -lim, lim);
        const dt = c.jt - wt; this.apply(c, -ny * dt, nx * dt);
      }
    }
    this.old.clear(); this.load = 0;
    for (const c of L) { this.old.set(c.key, c); if (c.A === this.hub || c.A.pts) this.load += Math.max(0, c.ny * c.jn) / h; }
    for (const b of this.bodies) {
      const v = Math.hypot(b.vx, b.vy); if (v > 900) { b.vx *= 900 / v; b.vy *= 900 / v; }
      b.w = clamp(b.w, -14, 14);
      b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; place(b);
    }
    for (const f of this.fingers) { f.a += f.w * h; const lo = f.side > 0 ? -.95 : 0, hi = f.side > 0 ? 0 : .95; if (f.a < lo || f.a > hi) { f.a = clamp(f.a, lo, hi); f.w = 0; } }
  }
}

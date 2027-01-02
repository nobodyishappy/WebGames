// A steel ball on a sloping table, seen from above. x runs to the right, y runs up the table towards the boss.
// One unit is about the width of a ball. Small fixed steps, so nothing is ever fast enough to pass through a wall.
export const STEP = 1 / 960, BALL = .58, MAXV = 98;
const hyp = (x, y) => Math.sqrt(x * x + y * y), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** A wall with round ends. e: how bouncy, r: half its thickness. oneWay: only stops balls that come from its left side (seen from a to b). */
export const seg = (ax, ay, bx, by, o = {}) => ({ t: 'seg', ax, ay, bx, by, r: .3, e: .42, ...o, lx: bx - ax, ly: by - ay, ll: (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9 });
export const disc = (x, y, r, o = {}) => ({ t: 'disc', x, y, r, e: .5, ...o });
/** The inside of a round corner, from angle a0 to a1 (radians, anticlockwise). */
export const bow = (x, y, r, a0, a1, o = {}) => ({ t: 'bow', x, y, r, a0, a1, e: .3, ...o });

/** Where a ball touches a shape: pushes out along (nx, ny) by d. Null when it does not. */
const C = { nx: 0, ny: 0, d: 0, u: 0 };
export function touch(s, x, y, rb) {
  if (s.t === 'seg') {
    const u = clamp(((x - s.ax) * s.lx + (y - s.ay) * s.ly) / s.ll, 0, 1), dx = x - s.ax - s.lx * u, dy = y - s.ay - s.ly * u, l = hyp(dx, dy), d = rb + s.r - l; if (d <= 0) return null;
    if (s.oneWay && s.lx * (y - s.ay) - s.ly * (x - s.ax) < 0) return null;
    if (l > 1e-6) { C.nx = dx / l; C.ny = dy / l; } else { const q = Math.sqrt(s.ll); C.nx = -s.ly / q; C.ny = s.lx / q; } C.d = d; C.u = u; return C;
  }
  if (s.t === 'disc') { const dx = x - s.x, dy = y - s.y, l = hyp(dx, dy), d = rb + s.r - l; if (d <= 0) return null; C.nx = l > 1e-6 ? dx / l : 0; C.ny = l > 1e-6 ? dy / l : -1; C.d = d; C.u = 0; return C; }
  const dx = x - s.x, dy = y - s.y, l = hyp(dx, dy), d = l + rb - s.r; if (d <= 0 || d > rb + 1.2) return null; let a = Math.atan2(dy, dx); while (a < s.a0) a += Math.PI * 2; if (a > s.a1) return null; C.nx = -dx / l; C.ny = -dy / l; C.d = d; C.u = (a - s.a0) / (s.a1 - s.a0); return C;
}

/** side: -1 left, 1 right. Angles are measured for the left flipper and mirrored for the right one. */
export class Flipper {
  constructor(side, x, y, { len = 3.7, rest = -.50, top = .54, r0 = .56, r1 = .33 } = {}) { Object.assign(this, { side, x, y, len, rest, top, r0, r1, a: rest, w: 0, on: false, weak: 0 }); }
  get dx() { return Math.cos(this.a) * -this.side; } get dy() { return Math.sin(this.a); }
  step(dt) {
    const k = this.weak > 0 ? .42 : 1, go = this.on ? 430 * k : -240; this.w = clamp(this.w + go * dt, -17, 23.5 * (this.weak > 0 ? .62 : 1)); this.a += this.w * dt;
    if (this.a >= this.top) { this.a = this.top; if (this.w > 0) this.w = 0; } if (this.a <= this.rest) { this.a = this.rest; if (this.w < 0) this.w = 0; }
  }
  /** Bounces a ball off. Returns how hard it was, or 0. */
  hit(b) {
    const dx = this.dx, dy = this.dy, px = b.x - this.x, py = b.y - this.y, along = px * dx + py * dy, u = clamp(along / this.len, 0, 1), cx = dx * u * this.len, cy = dy * u * this.len, r = this.r0 + (this.r1 - this.r0) * u; let nx = px - cx, ny = py - cy; const l = hyp(nx, ny), d = b.r + r - l; if (d <= 0) return 0;
    if (l > 1e-6) { nx /= l; ny /= l; } else { nx = 0; ny = 1; } b.x += nx * d; b.y += ny * d;
    const qx = cx + nx * r, qy = cy + ny * r, w = this.w * -this.side, vx = -w * qy, vy = w * qx, vn = (b.vx - vx) * nx + (b.vy - vy) * ny; if (vn >= 0) return 0;
    const fast = -vn, e = fast < 5 ? 0 : clamp(.46 - fast * .0022, .2, .46), j = -(1 + e) * vn; b.vx += nx * j; b.vy += ny * j; b.touched = this; return fast;
  }
}

/** Bounce off something that stands still, or kicks. Returns how hard the ball hit. */
export function bounce(b, c, e, kick = 0) {
  b.x += c.nx * c.d; b.y += c.ny * c.d; const vn = b.vx * c.nx + b.vy * c.ny; if (vn >= 0) return 0; const hard = -vn, k = hard < 4 ? 0 : e; let out = hard * k; if (kick) out = Math.max(out, kick);
  b.vx += c.nx * (hard + out); b.vy += c.ny * (hard + out); const tx = -c.ny, ty = c.nx, vt = b.vx * tx + b.vy * ty, loss = vt * Math.min(.02, hard * .002); b.vx -= tx * loss; b.vy -= ty * loss; return hard;
}
export function pair(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l = hyp(dx, dy), d = a.r + b.r - l; if (d <= 0 || l < 1e-6) return 0; const nx = dx / l, ny = dy / l; a.x -= nx * d / 2; a.y -= ny * d / 2; b.x += nx * d / 2; b.y += ny * d / 2;
  const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (v <= 0) return 0; const j = v * .94; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; return v;
}
export function cap(b, v = MAXV) { const s = hyp(b.vx, b.vy); if (s > v) { b.vx *= v / s; b.vy *= v / s; } return Math.min(s, v); }

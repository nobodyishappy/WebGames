// Column-major 4x4 matrices and small helpers. A yaw of 0 faces +z.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** A screen colour turned into light, which is what the renderer adds up. */
export const lin = (h) => hex(h).map((c) => Math.pow(c, 2.2));
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const turnTo = (a, b) => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export const turnDamp = (a, b, rate, dt) => a + turnTo(a, b) * (1 - Math.exp(-rate * dt));
/** Length of a step on the floor. Much quicker than Math.hypot, and fights ask thousands of times a second. */
export const hypot = (x, z) => Math.sqrt(x * x + z * z);
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);

/** Seeded random numbers: call for 0..1, or use the helpers. */
export function rng(seed) {
  let s = (Math.floor(seed) >>> 0) || 1;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.range = (a, b) => a + r() * (b - a);
  r.pick = (l) => l[Math.floor(r() * l.length)];
  r.chance = (p) => r() < p;
  r.shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  /** pick from [[thing, weight], ...] */
  r.weigh = (l) => { let t = 0; for (const [, w] of l) t += w; let q = r() * t; for (const [v, w] of l) { q -= w; if (q <= 0) return v; } return l[l.length - 1][0]; };
  return r;
}

// Matrices for one frame come from a ring, so drawing makes no garbage.
const RING = 16384, ring = new Float32Array(RING * 16), views = Array.from({ length: RING }, (_, i) => ring.subarray(i * 16, i * 16 + 16)); let at = 0;
export const mat = () => views[at = (at + 1) % RING];

export function mul(a, b, o = mat()) {
  for (let c = 0; c < 16; c += 4) { const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3]; for (let r = 0; r < 4; r++) o[c + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w; }
  return o;
}
/** Move, then turn (y, x, z), then scale. */
export function trs(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, o = mat()) {
  const cx = Math.cos(rx), nx = Math.sin(rx), cy = Math.cos(ry), ny = Math.sin(ry), cz = Math.cos(rz), nz = Math.sin(rz);
  o[0] = (cy * cz + ny * nx * nz) * sx; o[1] = cx * nz * sx; o[2] = (-ny * cz + cy * nx * nz) * sx; o[3] = 0;
  o[4] = (-cy * nz + ny * nx * cz) * sy; o[5] = cx * cz * sy; o[6] = (ny * nz + cy * nx * cz) * sy; o[7] = 0;
  o[8] = ny * cx * sz; o[9] = -nx * sz; o[10] = cy * cx * sz; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
}
export const point = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
export const ortho = (w, h, near, far) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function lookAt(eye, to) { const z = norm([eye[0] - to[0], eye[1] - to[1], eye[2] - to[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x), d = (v) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); }
export function invert(m) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m, b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32, d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  return new Float32Array([(a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d, (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d, (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d, (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d]);
}

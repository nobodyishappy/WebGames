// Column-major 4x4 matrices, as WebGL wants them.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
/** Overshoots a little, then settles at 1. */
export const pop = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.cos(t * Math.PI * 2.6) * (1 - t) ** 2.2);
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3];
  return o;
}
/** Looks along `dir` at `at`; everything within w, h and depth d of it is in view. */
export function orthoView(at, dir, w, h, d) {
  const z = norm(dir.map((v) => -v)), x = norm(cross(Math.abs(z[1]) > .99 ? [0, 0, 1] : [0, 1, 0], z)), y = cross(z, x);
  const m = new Float32Array([
    x[0] / w, y[0] / h, -z[0] / d, 0, x[1] / w, y[1] / h, -z[1] / d, 0, x[2] / w, y[2] / h, -z[2] / d, 0,
    -dot(x, at) / w, -dot(y, at) / h, dot(z, at) / d, 1]);
  return { m, x, y, z };
}
/** Repeatable random numbers from a seed. */
export function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (a, b = 0, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };

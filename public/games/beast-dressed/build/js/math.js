// Column-major 4x4 matrices and small helpers. A yaw of 0 faces +z.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const turnTo = (a, b) => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export function rng(seed) { let s = (seed * 7919 + 17) % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }

export function mul(a, b, o = new Float32Array(16), at = 0, bt = 0, ot = 0) {
  for (let c = 0; c < 16; c += 4) { const x = b[bt + c], y = b[bt + c + 1], z = b[bt + c + 2], w = b[bt + c + 3]; for (let r = 0; r < 4; r++) o[ot + c + r] = a[at + r] * x + a[at + 4 + r] * y + a[at + 8 + r] * z + a[at + 12 + r] * w; }
  return o;
}
/** Move, then turn (y, x, z), then scale. */
export function trs(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, o = new Float32Array(16), at = 0) {
  const cx = Math.cos(rx), nx = Math.sin(rx), cy = Math.cos(ry), ny = Math.sin(ry), cz = Math.cos(rz), nz = Math.sin(rz);
  o[at] = (cy * cz + ny * nx * nz) * sx; o[at + 1] = cx * nz * sx; o[at + 2] = (-ny * cz + cy * nx * nz) * sx; o[at + 3] = 0;
  o[at + 4] = (-cy * nz + ny * nx * cz) * sy; o[at + 5] = cx * cz * sy; o[at + 6] = (ny * nz + cy * nx * cz) * sy; o[at + 7] = 0;
  o[at + 8] = ny * cx * sz; o[at + 9] = -nx * sz; o[at + 10] = cy * cx * sz; o[at + 11] = 0; o[at + 12] = x; o[at + 13] = y; o[at + 14] = z; o[at + 15] = 1; return o;
}
export const point = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
export function perspective(fov, aspect, near, far) { const f = 1 / Math.tan(fov / 2), n = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * n, -1, 0, 0, 2 * far * near * n, 0]); }
export const ortho = (w, h, near, far) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((n) => n / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function lookAt(eye, to) { const z = norm([eye[0] - to[0], eye[1] - to[1], eye[2] - to[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x), d = (v) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); }

// The Shape builder, plus moving parts: every corner remembers which part it belongs to, where that part turns, and how dark its corner is.
import { Shape } from './mesh.js';
export const ANIM = { none: 0, spinY: 1, spinX: 2, bob: 3, spinZ: 4, swing: 5, yaw: 6, pulse: 7, slow: 8, held: 9, flap: 10, belt: 11, nod: 12, sway: 13, load: 14, walk: 15, card: 16 };
export class Model extends Shape {
  constructor() { super(); this.part = 0; this.piv = [0, 0, 0]; this.a = []; }
  vert(v, n, e, uv) { const id = super.vert(v, n, e, uv); const p = this.part === ANIM.card || this.part === ANIM.belt ? [uv?.[0] ?? 0, uv?.[1] ?? 0, 0] : this.piv; this.a.push(this.part, p[0], p[1], p[2]); return id; }
  /** Everything built inside moves as one part round a point. */
  move2(kind, piv, fn) { const k = this.part, p = this.piv; this.part = ANIM[kind]; this.piv = piv; fn(this); this.part = k; this.piv = p; return this; }
  /** A square that shows an item picture, lying flat and facing up. */
  sign(x, y, z, w, up = true) { const k = this.part, h = w / 2, s = this.slot; this.part = ANIM.card; this.slot = 9; const uv = [[0, 1], [0, 0], [1, 0], [1, 1]]; if (up) this.face([[x + h, y, z - h], [x - h, y, z - h], [x - h, y, z + h], [x + h, y, z + h]], false, [0, 1, 0], uv.map(([a, b]) => [1 - a, b])); else this.face([[x, y - h, z + h], [x, y - h, z - h], [x, y + h, z - h], [x, y + h, z + h]], false, [1, 0, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]); this.part = k; this.slot = s; return this; }
  pack() {
    const n = this.p.length / 3, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf); let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, this.p[i * 3 + 1]);
    for (let i = 0; i < n; i++) { const o = i * 32, y = this.p[i * 3 + 1]; f[i * 8] = this.p[i * 3]; f[i * 8 + 1] = y; f[i * 8 + 2] = this.p[i * 3 + 2]; for (let k = 0; k < 3; k++) b[o + 12 + k] = Math.round(this.n[i * 3 + k] * 127); u[o + 16] = this.s[i * 2]; u[o + 17] = this.s[i * 2 + 1]; u[o + 18] = this.a[i * 4]; u[o + 19] = Math.round(255 * Math.min(1, .45 + .55 * Math.min(1, Math.max(0, y + .05) / .55)) * (this.n[i * 3 + 1] < -.3 ? .6 : 1)); f[i * 8 + 5] = this.a[i * 4 + 1]; f[i * 8 + 6] = this.a[i * 4 + 2]; f[i * 8 + 7] = this.a[i * 4 + 3]; }
    return { verts: new Uint8Array(buf), index: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), top };
  }
}
export const model = (fn) => { const m = new Model(); fn(m); return m.pack(); };

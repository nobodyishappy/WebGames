// A ticket being scratched: how much foil is left at every point, and which spots are open enough to count.
import * as GL from './gl.js';
import { DESIGNS, paper, foil, gloss, plan, ring, canvas } from './prints.js';
import { ATLAS } from './atlas.js';
import { see, open, read, firstTouch, byId } from './rules.js';
const shared = {}, plans = {}; let things = null; export const useSheet = img => { things = img; };
const crop = (name, k, size) => { const e = ATLAS[name], [x, y] = e.at[0], c = canvas(size * k, size * k), q = c.getContext('2d'), s = k / e.k; q.imageSmoothingQuality = 'high'; q.drawImage(things, x, y, e.w, e.h, c.width / 2 - e.ax * s, c.height / 2 - e.ay * s, e.w * s, e.h * s); return c; };
export const COIN = { w: 256, h: 256, holo: 1, cells: [{ k: 'c', x: 128, y: 128, r: 104 }] };
DESIGNS.coin = COIN; COIN.gloss = () => {}; COIN.foil = ['#000', '#000'];
const layers = (id, k) => shared[id + k] ??= id === 'coin' ? { foil: GL.texture(crop('filth', k, 256), { mip: true }), shine: GL.texture(gloss(id, .1)) } : { foil: GL.texture(foil(id, k), { mip: true }), shine: GL.texture(gloss(id, k), { mip: true }) };
/** Draws a design's layers ahead of time, so that the first ticket of its kind doesn't stutter. */
export const warm = (id, k) => { layers(id, k); };
const GRAIN = Float32Array.from({ length: 128 }, (_, i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return .35 + 1.15 * (v - Math.floor(v)); });
const OPEN = .6, THIN = 108;

export class Live {
  constructor(t, k) {
    const d = DESIGNS[t.id]; this.t = t; this.k = k; this.id = t.id; this.d = d; this.w = d.w; this.h = d.h; if (d.hide && !t.spots) t.spots = d.hide(Math.random); this.spots = t.spots ?? d.cells; this.risky = !!byId[t.id]?.risky; this.wiped = new Set(); this.ringed = new Set();
    this.plan = d.hide ? plan(t.id, this.spots) : plans[t.id] ??= plan(t.id, this.spots); this.left = new Uint8Array(this.w * this.h).fill(255); this.size = new Uint32Array(256); this.gone = new Uint32Array(256); for (const v of this.plan) this.size[v]++;
    this.art = t.id === 'coin' ? crop('face_' + t.face, k, 256) : paper(t.id, t, k); this.tex = { ...layers(t.id, k), art: GL.texture(this.art, { mip: true }), mask: GL.texture(null, { one: true, w: this.w, h: this.h, data: this.left }), w: this.w, h: this.h };
    this.y0 = this.h; this.y1 = 0; this.melting = []; this.x = this.y = this.rot = 0; this.s = 1; this.flash = 0; this.seed = Math.random() * 9; for (const i of t.order ?? []) this.wipe(i);
  }
  touchRows(a, b) { this.y0 = Math.min(this.y0, Math.max(0, a)); this.y1 = Math.max(this.y1, Math.min(this.h, b)); }
  /** Clears one spot at once. */
  wipe(i) { this.wiped.add(i); for (let j = 0; j < this.plan.length; j++) if (this.plan[j] === i + 1) this.left[j] = 0; this.gone[i + 1] = this.size[i + 1]; this.touchRows(0, this.h); }
  /** Lets the foil of a spot crumble away by itself (255: the foil between spots). */
  melt(i, rate = 9) { if (!this.melting.some(m => m.i === i)) this.melting.push({ i, rate }); }
  meltAll(rate) { this.spots.forEach((_, i) => this.melt(i, rate)); if (this.size[255]) this.melt(254, rate); }
  spotAt(x, y) { x |= 0; y |= 0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.plan[y * this.w + x]; }
  /** Where a point on the table is on this ticket. */
  local(px, py) { const c = Math.cos(-this.rot), s = Math.sin(-this.rot), x = (px - this.x) / this.s, y = (py - this.y) / this.s; return [x * c - y * s + this.w / 2, x * s + y * c + this.h / 2]; }
  world(lx, ly) { const c = Math.cos(this.rot), s = Math.sin(this.rot), x = (lx - this.w / 2) * this.s, y = (ly - this.h / 2) * this.s; return [this.x + x * c - y * s, this.y + x * s + y * c]; }
  /** Rubs from one point to another. `only` limits it to one spot. Returns how much came off. */
  rub(x0, y0, x1, y1, r, force, only = 0) {
    const len = Math.hypot(x1 - x0, y1 - y0), gap = Math.max(2, r * .3), n = Math.max(1, Math.ceil(len / gap)), ux = len ? (x1 - x0) / len : 1, uy = len ? (y1 - y0) / len : 0, { left, plan, gone, w, h } = this, P = 255 * .1 * Math.max(.1, Math.min(4, force)) * (len ? 1 : .4), r2 = r * r; let off = 0;
    for (let k = 1; k <= n; k++) {
      const cx = x0 + (x1 - x0) * k / n, cy = y0 + (y1 - y0) * k / n, a = Math.max(0, Math.floor(cx - r)), b = Math.min(w - 1, Math.ceil(cx + r)), c = Math.max(0, Math.floor(cy - r)), e = Math.min(h - 1, Math.ceil(cy + r)); if (a > b || c > e) continue; this.touchRows(c, e + 1);
      for (let y = c; y <= e; y++) for (let x = a, o = y * w + a; x <= b; x++, o++) {
        const was = left[o]; if (!was) continue; const id = plan[o]; if (only && id && id !== only) continue; const dx = x - cx, dy = y - cy, q = dx * dx + dy * dy; if (q > r2) continue;
        const m = q / r2, amount = P * (1 - m * m) * GRAIN[((-dx * uy + dy * ux) * .9 + 640 + this.seed * 40 | 0) & 127], now = was > amount ? was - amount | 0 : 0; left[o] = now; if (id) { off += was - now; if (was >= THIN && now < THIN) gone[id]++; }
      }
    }
    return off / 255;
  }
  /** Spots that have just been opened far enough to read. */
  opened() { const out = []; this.spots.forEach((_, i) => { if (!this.wiped.has(i) && this.gone[i + 1] > this.size[i + 1] * (this.need ?? OPEN)) { this.wiped.add(i); out.push(i); } }); return out; }
  tick(dt) {
    for (const m of this.melting) { let any = 0; const id = m.i + 1, sub = Math.max(1, m.rate * dt * 60); for (let o = 0; o < this.plan.length; o++) if (this.plan[o] === id && this.left[o]) { const v = this.left[o] - sub * GRAIN[(o * 7 + (o / this.w | 0) * 13) & 127]; this.left[o] = v > 0 ? v : 0; any = 1; } this.touchRows(0, this.h); m.end = !any; } this.melting = this.melting.filter(m => !m.end); this.flash = Math.max(0, this.flash - dt * 1.1);
  }
  repaint() { this.art = paper(this.id, this.t, this.k); GL.redraw(this.tex.art, this.art); }
  ring(list) { const fresh = list.filter(i => !this.ringed.has(i)); if (!fresh.length) return; fresh.forEach(i => this.ringed.add(i)); ring(this.art.getContext('2d'), this.k, this.spots, fresh); GL.redraw(this.tex.art, this.art); }
  draw(o) { if (this.y1 > this.y0) { GL.rows(this.tex.mask, this.left, this.y0, this.y1); this.y0 = this.h; this.y1 = 0; } GL.sheetOfPaper(this.tex, { x: this.x, y: this.y, s: this.s, rot: this.rot, holo: this.d.holo ?? 1, flash: this.flash, seed: this.seed, ...o }); }
  free() { GL.free(this.tex.art, this.tex.mask); this.dead = true; }
}
export { see, open, read, firstTouch };

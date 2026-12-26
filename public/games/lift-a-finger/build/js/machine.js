// One run of a machine. Besides moving things about, it writes down what set off what: that log is
// how steps are counted and how the newspaper caption gets written.
import { World, body, box, poly, blocked, DT } from './physics.js';
import { PARTS, CELL, COLS, ROWS, sizeOf, chairCells } from './parts.js';
export const W = COLS * CELL, H = ROWS * CELL;
const WAKE = 16, REST = 6;

export class Machine {
  constructor(level, placed) {
    this.world = new World(); this.t = 0; this.steps = 0; this.log = []; this.out = []; this.parts = []; this.moving = []; this.fixedBodies = []; this.won = null; this.quiet = 0;
    const walls = { type: 'room' }, [cx, cy, cw, ch] = chairCells(level.side).map(n => n * CELL);
    for (const b of [box(-200, H, W + 200, H + 200), box(-200, -400, 0, H + 200), box(W, -400, W + 200, H + 200), box(-200, -400, W + 200, 0)]) this.fixed(walls, 0, 0, [b]);
    // the armchair: a high back against the wall, an arm, and Mort in between
    const f = level.side === 'right' ? -1 : 1, x0 = f > 0 ? cx : cx + cw, at = (x, y) => [x0 + x * f, cy + y];
    this.fixed({ type: 'chair' }, 0, 0, [poly(at(0, 0), at(44, 0), at(66, ch), at(0, ch)), poly(at(44, 40), at(110, 60), at(cw - 4, 100), at(cw - 4, ch), at(60, ch))], { mu: .4 });
    for (const p of [...level.fixed, ...placed]) this.parts.push(this.live(p));
    for (const p of this.parts.slice()) PARTS[p.type].build(this, p);
  }
  live(p) { const [w, h] = sizeOf(p); return { ...p, src: p, ox: (p.x + w / 2) * CELL, oy: (p.y + h) * CELL, dir: p.flip ? -1 : 1 }; }

  // ---------- building ----------
  body(p, x, y, shapes, o) { const b = this.world.add(body(p.ox + x * p.dir, p.oy + y, shapes, { ...o, part: p })); b.n = o.n; b.moving = false; b.still = 0; b.near = new Map(); b.beside = new Map(); b.odd = 0; b.last = null; b.from = null; b.trod = new Set(); this.moving.push(b); return b; }
  fixed(p, x, y, shapes, o = {}) { const b = this.world.add(body((p.ox ?? 0) + x, (p.oy ?? 0) + y, shapes, { ...o, part: p })); this.fixedBodies.push(b); return b; }
  kin(p, x, y, shapes, o = {}) { const b = this.world.add(body(p.ox + x, p.oy + y, shapes, { ...o, part: p, role: 'kin' })); b.kin = true; return b; }
  /** Mirror a shape if its part is turned round. */
  face(p, s) { return p.dir > 0 ? s : poly(...s.pts.map(([x, y]) => [-x, y])); }
  extra(type, owner) { const p = { type, ox: owner.ox, oy: owner.oy, dir: 1, owner, src: owner.src, sub: true }; this.parts.push(p); return p; }
  hold(b) { b.held = [b.ix, b.iy, b.iI]; b.ix = b.iy = b.iI = 0; }
  free(b) { if (b.held) [b.ix, b.iy, b.iI] = b.held; b.held = null; }
  tie(p, x, y, lx, ly, len) { p.rope = { x, y, b: p.b, lx, ly, len, p }; this.world.ropes.push(p.rope); }
  untie(p, e, how) { if (p.rope.cut) return; p.rope.cut = true; p.cutAt = this.t; p.b.moving = true; p.b.still = 0; p.b.last = this.say(p, how, [e]); this.fx('snap', p.rope.x, (p.rope.y + p.b.y) / 2, 1, p); }

  // ---------- what happened ----------
  /** p had something done to it, because of the events in `from`; `by` is the part that did it. */
  say(p, kind, from, by) { const e = { n: this.log.length, t: this.t, p, kind, from: from.filter(Boolean), by: by ?? from[0]?.p }; this.log.push(e); return e; }
  fx(kind, x, y, v = 1, p = null) { this.out.push({ kind, x, y, v, p }); }
  awake(b) { return b.kin ? !!b.pushing : b.moving && !!b.last; }
  /** Something without a will of its own (a boot, a spring) moves b. */
  shove(b, p, e) { b.last = this.say(b.part, 'shove', [e, b.moving && b.last], p); b.moving = true; b.still = 0; b.from = p; PARTS[b.part.type].wake?.(this, b.part, b); }
  nudge(b, p, e, v) { b.near.set(p, { t: this.t, e, v, blow: true }); }
  /** A moving thing meets a shelf, a drum or the like. */
  touched(b, p) { if (b.trod.has(p)) return; b.trod.add(p); if (this.awake(b)) b.last = this.say(p, 'touch', [b.last], b.part); }
  stands(b) { return this.world.contacts.some(c => c.a === b && c.ny > .7 || c.b === b && c.ny < -.7); }
  on(b, p) { return this.world.contacts.some(c => c.a === b && c.ny > .6 && (c.b.part === p || c.b.part === p.slice) || c.b === b && c.ny < -.6 && (c.a.part === p || c.a.part === p.slice)); }
  clear(x0, y0, x1, y1) { return !blocked(this.fixedBodies, x0, y0, x1, y1); }
  power(e) { for (const p of this.parts) if (PARTS[p.type].plug) PARTS[p.type].power(this, p, e); }
  noise(p) { const e = this.log.findLast(e => e.p === p); this.fx('noise', p.b?.x ?? p.ox, p.b?.y ?? p.oy - 20); for (const q of this.parts) PARTS[q.type].hear?.(this, q, e); }
  cut(x, y, r, e) { for (const k of this.world.ropes) if (!k.cut && near(k, x, y) < r) PARTS[k.p.type].snap(this, k.p, e, 'cut'); }
  /** A flame: burns string beside it, pops balloons, lights the fuse of a rocket above. */
  burn(x, y, r, e) {
    for (const k of this.world.ropes) if (!k.cut && near(k, x, y) < r) PARTS[k.p.type].snap(this, k.p, e, 'burn');
    for (const p of this.parts) {
      if (p.b && !p.b.off && p.type === 'balloon') { const dx = p.b.x - x, dy = p.b.y - y; if (dx * dx + dy * dy < (r + 12) * (r + 12)) PARTS.balloon.pop(this, p, e); }
      if (p.type === 'rocket' && !p.lit) { const dx = p.ox - x, dy = p.oy - y; if (dx * dx + dy * dy < (r + 6) * (r + 6)) PARTS.rocket.light(this, p, e); }
    }
  }
  win(p, kind, from, by) {
    if (this.won || !p.goal) return; this.won = from.p === p ? from : this.say(p, kind, [from], by); this.wonAt = this.t;
    if (!this.chain().some(e => e.kind === 'lift')) { this.won = null; this.cheat = true; return; } // it has to start with the finger
    this.fx('win', p.ox, p.oy - 30, 1, p);
  }

  // ---------- time ----------
  step() {
    this.world.step(); this.t = ++this.steps * DT;
    const t = this.t;
    for (const c of this.world.contacts) {
      const { a, b } = c, p = a.part, q = b.part;
      if (c.fresh && c.hit > 45) this.out.push({ kind: 'hit', x: c.x, y: c.y, v: c.hit, a: p.type, b: q.type, m: Math.min(a.mass || 9, b.mass || 9) });
      PARTS[p.type]?.touch?.(this, p, a, b, c); PARTS[q.type]?.touch?.(this, q, b, a, c);
      if (PARTS[q.type]?.passive && a.near) this.touched(a, q); else if (PARTS[p.type]?.passive && b.near) this.touched(b, p);
      if (a.near && !a.moving) a.beside.set(b, t); if (b.near && !b.moving) b.beside.set(a, t);
      if (b.near && this.awake(a)) b.near.set(a, { t, e: a.last, v: a.kin ? 1e4 : c.hit });
      if (a.near && this.awake(b)) a.near.set(b, { t, e: b.last, v: b.kin ? 1e4 : c.hit });
    }
    let busy = false;
    for (const b of this.moving) {
      if (b.off || b.held) continue;
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy) + (b.w < 0 ? -b.w : b.w) * b.R * .5;
      if (!b.moving) {
        if (v > WAKE) this.stir(b); else b.odd = 0;
      } else {
        for (const [k, s] of b.near) if (s.t === t && s.e && b.from !== k && (k.kin || s.blow || s.v > 60) && (k.part ?? k) !== b.part && k.from !== b) {
          b.from = k; b.last = this.say(b.part, s.blow ? 'blow' : 'knock', [s.e, b.last], k.part ?? k);
        }
        b.still = v < REST ? b.still + DT : 0;
        if (b.still > .3) { b.moving = false; b.from = null; b.near.clear(); b.trod.clear(); } else busy = true;
      }
    }
    for (const p of this.parts) { const k = PARTS[p.type]; k.step?.(this, p); if (p.at && t - p.at < 1.7 || p.running || p.lit && !p.done) busy = true; }
    this.quiet = busy || t < 1.2 ? 0 : this.quiet + DT;
  }
  /** Something at rest has started to move. Who did it? */
  stir(b) {
    let best = null, from = null;
    for (const [k, s] of b.near) if (this.t - s.t < .25 && s.e && (!best || s.v > best.v)) { best = s; from = k; }
    // what it was leaning on may have gone from under it, or be about to stir as well
    if (!best) for (const [k, at] of b.beside) if (this.t - at < .3 && this.awake(k)) { best = { e: k.last }; from = k; }
    if (!best && !b.pair?.moving && (b.odd += DT) < .06) return;
    b.beside.clear(); b.odd = 0;
    if (!best && b.pair?.moving) { b.moving = true; b.still = 0; b.last = b.pair.last; return; }
    b.moving = true; b.still = 0; b.from = from;
    if (!best && this.t < .5) return; // only settling into place
    b.last = best ? (from.part ?? from) === b.part ? best.e : this.say(b.part, best.blow ? 'blow' : 'knock', [best.e], from.part ?? from) : this.say(b.part, 'self', []);
    PARTS[b.part.type].wake?.(this, b.part, b);
  }
  get stopped() { return this.quiet > 1 || this.t > 60; }

  /** Everything that led to the chore being done, in the order it joined in. */
  chain() {
    if (!this.won) return []; const seen = new Set(), todo = [this.won];
    while (todo.length) { const e = todo.pop(); if (seen.has(e)) continue; seen.add(e); todo.push(...e.from); }
    return [...seen].sort((a, b) => a.n - b.n);
  }
  get count() { return new Set(this.chain().map(e => e.p)).size; }
}
function near(r, x, y) {
  const b = r.b, x1 = b.x + r.lx * b.c - r.ly * b.s, y1 = b.y + r.lx * b.s + r.ly * b.c, dx = x1 - r.x, dy = y1 - r.y;
  const t = Math.max(0, Math.min(1, ((x - r.x) * dx + (y - r.y) * dy) / (dx * dx + dy * dy || 1))), ex = r.x + dx * t - x, ey = r.y + dy * t - y;
  return Math.sqrt(ex * ex + ey * ey);
}

/** Run a machine to the end without showing it. */
export function run(level, placed, limit = 60) {
  const m = new Machine(level, placed);
  while (!m.won && !m.stopped && m.t < limit) { m.step(); m.out.length = 0; }
  return m;
}

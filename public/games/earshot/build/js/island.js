// What you see of a level: the land, the water, everything that grows, the band and the animals.
import * as L from './logic.js';
import { clamp, lerp, smooth, pop, hash, random } from './math.js';

export const STEP = .42, SEA = .27; // height of one step of ground, and of water in a hollow
const BEAT = .13; // seconds for a change to travel one tile
export const HUES = { bell: [.36, .62, 1], drum: [1, .42, .34], tuba: [1, .78, .3], horn: [1, .55, .62], harp: [.3, .85, .75] };
const DEAD_TINT = [.86, .82, .86];
const j = (x, z, k) => hash(x * 1.31 + 5, z * 1.77 + 3, k) - .5;

export class Island {
  constructor(state, time, seed = 1) {
    this.w = state.w; this.h = state.h; this.seed = seed;
    const n = state.w * state.h;
    this.high = Float32Array.from(state.high); // as drawn, still moving
    this.from = Float32Array.from(state.high); this.goal = Float32Array.from(state.high); this.moved = new Float64Array(n).fill(-9);
    this.was = new Uint8Array(state.life); this.now = new Uint8Array(state.life); this.since = new Float64Array(n).fill(-9);
    this.tower = new Uint8Array(state.tower); this.towerSince = new Float64Array(n).fill(-9);
    this.tools = new Map(); this.animals = new Map(); this.bits = []; this.waves = [];
    this.tileData = new Uint8Array(n * 4); this.markData = new Uint8Array(n * 4);
    this.state = state;
    this.dirty = true; this.wet = true; this.shake = 0;
    this.growTime = time;
    for (let i = 0; i < n; i++) if (state.tool[i]) this.tools.set(i, { ...state.tool[i], born: time, hit: -9 });
    this.radius = Math.max(state.w, state.h) * .5 + 1.4;
  }
  x(i) { return (i % this.w) - this.w / 2 + .5; }
  z(i) { return ((i / this.w) | 0) - this.h / 2 + .5; }
  top(i) { return this.high[i] * STEP; }
  /** Move towards a new state. `log` says when each tile is reached; without it everything changes at once. */
  sync(state, time, log = null) {
    const delay = new Map((log ?? []).map(([i, d]) => [i, d * BEAT]));
    for (let i = 0; i < state.high.length; i++) {
      const t = time + (delay.get(i) ?? 0) + (log ? .12 : 0);
      if (state.high[i] !== this.goal[i]) { this.from[i] = this.high[i]; this.goal[i] = state.high[i]; this.moved[i] = t; }
      if (state.life[i] !== this.now[i]) { this.was[i] = this.now[i]; this.now[i] = state.life[i]; this.since[i] = t; }
      if (state.tower[i] !== this.tower[i]) { this.tower[i] = state.tower[i]; this.towerSince[i] = t; if (log) this.spark(i, t); }
      const a = state.tool[i], b = this.tools.get(i);
      if (a && !b) this.tools.set(i, { ...a, born: time, hit: -9 });
      if (!a && b) { this.tools.delete(i); this.puff(i, time, [1, .95, .85], 7); }
    }
    this.state = state;
    this.busy = time + 1.6;
  }

  // ---------- particles and rings ----------
  bit(o) { this.bits.push({ vx: 0, vy: 0, vz: 0, g: 0, size: .04, life: 1, tint: [1, 1, 1], glow: 0, spin: 0, ...o }); }
  puff(i, t, tint, n = 10, y = this.top(i)) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, v = .5 + Math.random(); this.bit({ x: this.x(i), y: y + .08, z: this.z(i), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: .6 + Math.random(), g: 2.2, size: .035 + Math.random() * .05, born: t, life: .5 + Math.random() * .4, tint }); }
  }
  spark(i, t) {
    for (let k = 0; k < 26; k++) { const a = Math.random() * 6.3, v = Math.random() * 1.6; this.bit({ x: this.x(i), y: this.top(i) + 1.3, z: this.z(i), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: Math.random() * 2.6, g: 5, size: .025, born: t + Math.random() * .3, life: .7, tint: [1, .8, .35], glow: 1.6 }); }
  }
  wave(i, col, reach, t, strength = .5, speed = 5) { this.waves.push({ x: this.x(i), z: this.z(i), col, reach, born: t, strength, speed }); if (this.waves.length > 24) this.waves.shift(); }
  /** The show that goes with playing a tool. */
  flourish(state, tool, i, dir, log, t) {
    const x = this.x(i), z = this.z(i), y = this.top(i), hue = HUES[tool];
    this.wave(i, hue, tool === 'horn' ? 1.6 : 3.2, t, 1.1, 4.6);
    this.puff(i, t, this.now[i] ? [.75, .9, .5] : [.85, .76, .72], 8);
    if (tool === 'bell') for (const [k, d] of L.earshot(state, i)) for (let n = 0; n < 12; n++)
      this.bit({ x: this.x(k) + Math.random() - .5, y: 2.6 + Math.random() * 1.2, z: this.z(k) + Math.random() - .5, vy: -5.5, size: [.011, .13, .011], born: t + d * BEAT + Math.random() * .8, life: .5, tint: [.62, .82, 1], glow: .35 });
    if (tool === 'horn') { const [dx, dz] = L.DIRS[dir], n = L.line(state, i, dir).length; for (let k = 0; k < n * 9; k++) { const s = 4.4 + Math.random() * 2.4;
      this.bit({ x: x + dx * .5, y: y + .5 + Math.random() * .3, z: z + dz * .5, vx: dx * s + (Math.random() - .5) * .8, vz: dz * s + (Math.random() - .5) * .8, vy: .35 - Math.random() * .7, size: [.05, .012, .035], born: t + Math.random() * .35, life: n / s * 1.05, tint: [[1, .62, .66], [1, .85, .5], [1, .97, .92], [.75, .6, .95]][k & 3], spin: 5 }); } }
    if (tool === 'harp') for (const [k, d] of L.earshot(state, i)) for (let n = 0; n < 5; n++)
      this.bit({ x: this.x(k) + Math.random() - .5, y: (state.high[k] || 0) * STEP + .05, z: this.z(k) + Math.random() - .5, vy: .7 + Math.random() * .6, size: .028, born: t + d * BEAT + Math.random() * .3, life: 1, tint: [.6, 1, .85], glow: .9, spin: 3 });
    if (tool === 'drum' || tool === 'tuba') { this.shake = t; for (const [k, d] of log) this.puffLater(k, t + d * BEAT); }
  }
  puffLater(i, t) { for (let k = 0; k < 12; k++) { const a = Math.random() * 6.3; this.bit({ x: this.x(i) + Math.cos(a) * .4, y: this.top(i) + .05, z: this.z(i) + Math.sin(a) * .4, vx: Math.cos(a) * .7, vz: Math.sin(a) * .7, vy: .5 + Math.random() * .8, g: 1.8, size: .04 + Math.random() * .05, born: t + .1, life: .6 + Math.random() * .4, tint: [.84, .74, .7] }); } }

  // ---------- land ----------
  /** Drawn height at a column and row, or -1 past the edge. */
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h || this.state.kind[y * this.w + x] === L.VOID ? -1 : this.high[y * this.w + x]; }
  buildLand() {
    const out = [], { w, h } = this, B = .1, cuts = [0, B, .5, 1 - B, 1];
    const near = (a, b) => Math.abs(a - b) < .02;
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const me = this.at(tx, ty);
      if (me < 0) continue;
      const topY = me * STEP, lower = (dx, dy) => this.at(tx + dx, ty + dy) < me - .02, higher = (dx, dy) => this.at(tx + dx, ty + dy) > me + .02;
      const ox = tx - w / 2, oz = ty - h / 2;
      const pts = [];
      for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) {
        const u = cuts[a], v = cuts[b], ex = a === 0 ? -1 : a === 4 ? 1 : 0, ey = b === 0 ? -1 : b === 4 ? 1 : 0;
        const drop = (ex && lower(ex, 0)) || (ey && lower(0, ey)) || (ex && ey && lower(ex, ey));
        let x = ox + u, z = oz + v, y = topY - (drop ? .075 : 0), ao = 1;
        // corners and edges wander a little; the same corner always wanders the same way
        const gx = tx + u, gz = ty + v;
        if (ex || ey) { x += j(gx, gz, 1) * .09; z += j(gx, gz, 2) * .09; } else { x += j(gx, gz, 1) * .1; z += j(gx, gz, 2) * .1; y += j(gx, gz, 4) * .035; }
        for (const [dx, dy, d] of [[-1, 0, u], [1, 0, 1 - u], [0, -1, v], [0, 1, 1 - v], [-1, -1, Math.hypot(u, v)], [1, -1, Math.hypot(1 - u, v)], [-1, 1, Math.hypot(u, 1 - v)], [1, 1, Math.hypot(1 - u, 1 - v)]])
          if (higher(dx, dy)) ao = Math.min(ao, lerp(.52, 1, clamp(d / .55)));
        pts.push([x, y, z, tx, ty, topY, ao]);
      }
      const quad = (p, q, r, s) => out.push(...p, ...q, ...r, ...p, ...r, ...s);
      for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) {
        const p = pts[b * 5 + a], q = pts[b * 5 + a + 1], r = pts[b * 5 + a + 6], s = pts[b * 5 + a + 5];
        if ((a + b) & 1) out.push(...p, ...q, ...s, ...q, ...r, ...s); else quad(p, q, r, s);
      }
      for (const [dx, dy, ids] of [[1, 0, [4, 9, 14, 19, 24]], [-1, 0, [20, 15, 10, 5, 0]], [0, 1, [24, 23, 22, 21, 20]], [0, -1, [0, 1, 2, 3, 4]]]) {
        const other = this.at(tx + dx, ty + dy);
        if (near(other, me) || other > me) continue;
        const end = other < 0 ? -2.5 : other * STEP - .08, levels = [];
        // rows sit at fixed heights and every corner is nudged by its own position, so neighbouring walls always meet
        for (let k = Math.floor((topY - .16) / .24); k * .24 > end + .05; k--) levels.push([k * .24, k]);
        levels.push([end, 99]);
        let prev = ids.map((k) => pts[k]);
        for (const [y, n] of levels) {
          const row = ids.map((k) => { const p = pts[k], r = n === 99 && other >= 0 ? 0 : .13; return [p[0] + j(p[0] * 3.1, p[2] * 3.1, n + 20) * r, y, p[2] + j(p[0] * 2.3, p[2] * 4.1, n + 50) * r, tx, ty, topY, other < 0 ? 1 : lerp(1, .55, clamp(1 - (y - other * STEP) / .4))]; });
          for (let k = 0; k < 4; k++) quad(prev[k], prev[k + 1], row[k + 1], row[k]);
          prev = row;
        }
      }
    }
    return out;
  }
  buildWater(time) {
    const out = [], { w, h } = this;
    const level = (x, y) => { const i = y * w + x; if (x < 0 || y < 0 || x >= w || y >= h || this.now[i] !== L.WATER) return null; return smooth((time - this.since[i]) / .7); };
    for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
      const f = level(tx, ty);
      if (f === null) continue;
      const y = lerp(.02, SEA, f), x0 = tx - w / 2, z0 = ty - h / 2, p = (a, b) => [x0 + a, y, z0 + b, tx, ty, 0, f];
      out.push(...p(0, 0), ...p(1, 0), ...p(1, 1), ...p(0, 0), ...p(1, 1), ...p(0, 1));
      for (const [dx, dy] of L.DIRS) {
        if (this.at(tx + dx, ty + dy) >= 0) continue;
        // over the edge it goes
        const cx = x0 + .5 + dx * .5, cz = z0 + .5 + dy * .5;
        let prev = null;
        for (let k = 0; k <= 7; k++) {
          const t = k / 7, push = .02 + .16 * Math.sin(Math.min(1, t * 2.4) * 1.57), yy = y - 2.6 * t ** 1.5 * f;
          const row = [-.5, .5].map((s) => [cx + dx * push - dy * s, yy, cz + dy * push + dx * s, tx, ty, Math.max(.01, t), f]);
          if (prev) out.push(...prev[0], ...prev[1], ...row[1], ...prev[0], ...row[1], ...row[0]);
          prev = row;
        }
      }
    }
    return out;
  }

  // ---------- every frame ----------
  update(gl, time, marks) {
    const n = this.high.length;
    for (let i = 0; i < n; i++) if (this.high[i] !== this.goal[i]) {
      const t = (time - this.moved[i]) / .55;
      this.high[i] = t >= 1 ? this.goal[i] : t <= 0 ? this.from[i] : lerp(this.from[i], this.goal[i], pop(t * .8 + .2));
      this.dirty = this.wet = true;
    }
    if (this.dirty) { gl.fill(gl.landMesh, this.buildLand()); this.dirty = false; }
    if (this.wet || time < (this.busy ?? 0)) { gl.fill(gl.waterMesh, this.buildWater(time)); this.wet = false; }
    const d = this.tileData, s = this.state;
    const live = [];
    for (let i = 0; i < n; i++) if (this.tower[i] === 1 || (this.tower[i] === 2 && time < this.towerSince[i])) live.push(i);
    for (let i = 0; i < n; i++) {
      const gone = s.kind[i] === L.VOID, k = i * 4;
      d[k] = gone ? 255 : this.was[i] * 16 + this.now[i];
      d[k + 1] = 255 * clamp((time - this.since[i]) / .85);
      d[k + 2] = this.goal[i] * 40;
      d[k + 3] = live.some((t) => Math.abs((t % this.w) - (i % this.w)) <= 1 && Math.abs(((t / this.w) | 0) - ((i / this.w) | 0)) <= 1) ? 255 : 0;
    }
    gl.setTiles(gl.tiles, this.w, this.h, d);
    this.markData.fill(0);
    for (const [i, [r, g, b, kind]] of marks) this.markData.set([r * 255, g * 255, b * 255, kind], i * 4);
    gl.setTiles(gl.marks, this.w, this.h, this.markData);
    this.waves = this.waves.filter((v) => (time - v.born) * v.speed < v.reach);
    const show = this.waves.filter((v) => time >= v.born).slice(-gl.rings.length);
    gl.rings.forEach((r, k) => {
      const v = show[k];
      if (!v) { r.a = 0; return; }
      const age = (time - v.born) * v.speed;
      r.x = v.x; r.z = v.z; r.r = age; r.a = v.strength * (1 - age / v.reach) ** 1.3; r.col = v.col;
    });
  }
  /** Everything standing on the land. */
  draw(gl, time, { hide = -1 } = {}) {
    const s = this.state;
    for (let i = 0; i < this.high.length; i++) {
      if (s.kind[i] === L.VOID) continue;
      const x = this.x(i), z = this.z(i), y = this.top(i), r = random(i * 97 + this.seed * 13 + 5);
      if (s.kind[i] === L.STONE) { gl.draw('pipes', { x, y: y - .5, z, yaw: Math.floor(r() * 4) * Math.PI / 2, size: [1.12, 1, 1.12] }); continue; }
      if (this.tower[i]) {
        const off = this.tower[i] === 2 && time > this.towerSince[i], age = time - this.towerSince[i], yaw = .5 + r() * .8;
        if (off) gl.draw('tower_off', { x, y: y - .02, z, yaw, pitch: .07 * pop(age / .9), size: .95 });
        else gl.draw('tower', { x: x + (Math.sin(time * 61) * .006), y: y - .02, z, yaw, size: .95, lamp: Math.sin(time * 5) > .3 ? 2 : -1.6 });
      }
      const age = time - this.since[i], grow = pop(age / .9), shrink = 1 - smooth(age / .35);
      const busy = this.tools.has(i) || i === hide || this.tower[i];
      if (age < .35 && this.was[i] !== this.now[i]) this.plants(gl, i, this.was[i], x, y, z, random(i * 97 + 5), shrink, busy);
      this.plants(gl, i, this.now[i], x, y, z, random(i * 97 + 5), grow, busy);
    }
    for (const [i, t] of this.tools) this.drawTool(gl, t.tool, t.dir, this.x(i), this.ground(i), this.z(i), time, t);
    this.bits = this.bits.filter((b) => time < b.born + b.life);
    for (const b of this.bits) {
      const a = time - b.born;
      if (a < 0) continue;
      const k = 1 - (a / b.life) ** 3, sz = Array.isArray(b.size) ? b.size.map((v) => v * k) : b.size * k;
      gl.draw('bit', { x: b.x + b.vx * a, y: b.y + b.vy * a - b.g * a * a * .5, z: b.z + b.vz * a, yaw: b.spin * a * 1.3, pitch: b.spin * a, size: sz, tint: b.tint, glow: b.glow, flat: true });
    }
  }
  ground(i) { return this.top(i); }
  plants(gl, i, life, x, y, z, r, g, busy) {
    if (g <= .01) return;
    const put = (name, dx, dz, size, o) => gl.draw(name, { x: x + dx, y: y - .01, z: z + dz, yaw: r() * 6.28, size: size * g, ...o });
    const spot = (k, n, out) => { const a = (k / n) * 6.28 + r() * 1.1 + i, d = out * (.75 + r() * .4); return [Math.cos(a) * d, Math.sin(a) * d]; };
    if (life === L.DUST) {
      const n = r();
      if (n < .24 && !busy) put('dead1', r() * .5 - .25, r() * .5 - .25, .9 + r() * .5, { tint: DEAD_TINT });
      if (n > .55) put('dead2', r() < .5 ? .3 : -.3, r() * .6 - .3, .7 + r() * .6, { tint: DEAD_TINT });
    } else if (life === L.GRASS) {
      const n = 4 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) { const [a, b] = spot(k, n, busy ? .4 : .32); put(r() < .75 ? 'grass1' : 'grass2', a, b, .8 + r() * .7, { flat: true }); }
    } else if (life === L.FLOWER) {
      const kinds = ['flower1', 'flower2', 'flower3'], main = kinds[Math.floor(hash(i, this.seed) * 3)];
      for (let k = 0; k < 4; k++) { const [a, b] = spot(k, 4, busy ? .38 : .27); put(r() < .6 ? main : kinds[Math.floor(r() * 3)], a, b, .75 + r() * .45); }
      put('grass1', r() * .4 - .2, r() * .4 - .2, 1, { flat: true });
    } else if (life === L.REED) {
      for (let k = 0; k < 4; k++) { const [a, b] = spot(k, 4, busy ? .4 : .25); put('reed1', a, b, (busy ? .5 : .72) + r() * .35); }
    } else if (life === L.WOOD) {
      if (!busy) {
        const kind = ['tree1', 'tree2', 'tree3', 'tree1'][Math.floor(r() * 4)], t = .92 + r() * .16;
        put(kind, -.08 + r() * .1, -.08 + r() * .1, .95 + r() * .2, { tint: [t, t, t * .97] });
      }
      const [a, b] = spot(1, 3, .36); put(busy ? 'tree3' : 'tree2', a, b, busy ? .34 : .5);
      put('grass1', .3, .3, 1, { flat: true }); put('grass2', -.32, .28, 1.1, { flat: true });
    } else if (life === L.WATER && hash(i, 3, this.seed) < .4 && !busy) {
      gl.draw('lily', { x: x + hash(i, 5) * .4 - .2, y: SEA * Math.min(1, g) + .01, z: z + hash(i, 6) * .4 - .2, yaw: hash(i, 7) * 6 + Math.sin(performance.now() / 2400 + i) * .12, size: g, flat: true });
    }
  }
  /** t: born, hit (when it last played a note), and gone for the bow at the end. */
  drawTool(gl, tool, dir, x, y, z, time, t = {}, look = {}) {
    const age = time - (t.born ?? -9), since = time - (t.hit ?? -9), kick = since < .5 ? Math.exp(-since * 9) : 0;
    let s = age < .6 ? pop(age / .6) : 1, lift = age < .28 ? (1 - age / .28) ** 2 * 1.4 : 0, yaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2][dir ?? 0], spin = 0;
    if (t.gone && time > t.gone) { const g = (time - t.gone) / .9; if (g >= 1) return; lift += Math.sin(g * 1.9) * 1.5; spin = g * g * 9; s *= 1 - g ** 4; }
    if (!L.TOOLS[tool].turns) yaw = tool === 'bell' ? .42 : -.5;
    if (t.view !== undefined) yaw = t.view;
    const o = { x, y: y + lift - .01, z, yaw: yaw + spin, size: [s * (1 + kick * .07), s * (1 - kick * .1), s * (1 + kick * .07)], ...look };
    gl.draw(tool, o);
    const moving = { bell: ['bell_swing', .95, 0], drum: ['drum_stick', .1, -.42] }[tool];
    if (moving) {
      const swing = tool === 'bell' ? Math.sin(since * 9) * Math.exp(-since * 1.6) * .55 : -.95 + Math.min(1, since * 5) * .75 - (since < .06 ? .3 : 0);
      gl.draw(moving[0], { ...o, x: x + Math.cos(o.yaw) * moving[2] * s, z: z + Math.sin(o.yaw) * moving[2] * s, y: o.y + moving[1] * o.size[1], pitch: tool === 'bell' ? swing : swing });
    }
  }
}

// ---------------------------------------------------------------- animals

const SPEED = { hare: 1.7, heron: .5, frog: 1.1, owl: 0, fox: 1, otter: .55, bees: 1 };
/** One animal at home: wanders about its patch. */
export class Animal {
  constructor(who, group, time, isle) { group = Animal.clear(group, isle); this.who = who; this.born = time; this.left = Infinity; this.group = group; this.i = this.to = group[(group.length / 2) | 0]; this.t = 1; this.wait = time + 1.4; this.yaw = 0; this.sing = -9; this.k = Math.random() * 9; }
  /** The tiles of a patch with nothing standing on them, if there are any. */
  static clear(group, isle) { const free = group.filter((i) => !isle.state.tool[i] && !isle.state.tower[i]); return free.length ? free : group; }
  /** Called when the patch changes shape. */
  settle(group, time, isle) { this.group = group = Animal.clear(group, isle); if (!group.includes(this.to)) { this.i = this.to = group[(Math.random() * group.length) | 0]; this.t = 1; this.born = time; } }
  draw(gl, isle, time, dt) {
    const age = time - this.born, out = time - this.left, s = pop(age / .7) * (1 - smooth(out / .4));
    if (s <= 0) return;
    if (this.t >= 1 && time > this.wait && SPEED[this.who]) {
      this.i = this.to;
      const next = L.neighbours(isle.state, this.i).filter((k) => this.group.includes(k) && Math.abs(isle.goal[k] - isle.goal[this.i]) < 2);
      if (next.length) { this.to = next[(Math.random() * next.length) | 0]; this.t = 0; }
      this.wait = time + 1 + Math.random() * (this.who === 'heron' ? 5 : 2.4);
    }
    if (this.t < 1) this.t = Math.min(1, this.t + dt * SPEED[this.who]);
    const ax = isle.x(this.i), az = isle.z(this.i), bx = isle.x(this.to), bz = isle.z(this.to), t = smooth(this.t);
    // keep to the side of the tile that faces the camera, clear of trunks and instruments
    const c = gl.side ?? [.7, .7], off = { hare: .22, frog: .24, fox: .33, heron: .1, otter: 0 }[this.who] ?? 0;
    let x = lerp(ax, bx, t) + c[0] * off, z = lerp(az, bz, t) + c[1] * off, y = lerp(isle.top(this.i), isle.top(this.to), t);
    if (this.i !== this.to) { const want = Math.atan2(bz - az, bx - ax); this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 8); }
    else if (this.yaw === 0) this.yaw = Math.atan2(c[1], c[0]) - .5;
    const note = time - this.sing, hop = note < .3 ? Math.sin((note / .3) * Math.PI) * .09 : 0;
    const o = { x, y: y + hop, z, yaw: this.yaw, size: s };
    if (this.who === 'hare') { o.y += Math.abs(Math.sin(this.t * Math.PI * 3)) * .17 * (this.t < 1); o.pitch = this.t < 1 ? Math.cos(this.t * Math.PI * 6) * .2 : 0; o.size *= 1.1; }
    if (this.who === 'frog') { o.y += Math.sin(this.t * Math.PI) * .42 * (this.t < 1); o.size = [s * 1.15, s * (1.15 + Math.sin(time * 3) * .04 + hop * 2), s * 1.15]; }
    if (this.who === 'fox') { o.y += Math.abs(Math.sin(this.t * Math.PI * 5)) * .04 * (this.t < 1); o.size *= 1.05; }
    if (this.who === 'heron') { o.y = y + .02; o.size *= 1.12; o.pitch = this.t >= 1 && (time + this.k) % 7 < .8 ? -Math.sin((((time + this.k) % 7) / .8) * Math.PI) * .35 : 0; }
    if (this.who === 'otter') { o.y = SEA + .01 + Math.sin(time * 1.7) * .012 + hop * .4; o.roll = Math.sin(time * .9) * .16; }
    if (this.who === 'owl') { x = isle.x(this.to) - .04; z = isle.z(this.to) - .04; Object.assign(o, { x, z, y: y + 1.02 + hop, yaw: Math.atan2(c[1], c[0]) + Math.sin(Math.floor(time * .7 + this.k) * 2.4) * .8 }); }
    if (this.who === 'bees') {
      for (let k = 0; k < 6; k++) { const a = time * (1.1 + k * .13) + k * 1.9, e = .34 + .12 * Math.sin(time * .8 + k); gl.draw('bee', { x: x + Math.cos(a) * e, y: y + .5 + Math.sin(time * 2.1 + k * 2) * .1 + k * .035 + hop, z: z + Math.sin(a) * e, yaw: a + 1.57, size: s * 1.05, roll: Math.sin(time * 40 + k) * .12 }); }
      return;
    }
    gl.draw(this.who, o);
  }
}

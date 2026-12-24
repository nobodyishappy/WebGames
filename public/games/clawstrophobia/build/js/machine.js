// The claw machine: a box of things, the claw's routine, and the chute. No drawing here, so tests can run it.
import { World, makeBody, makeFinger, placeFinger, clamp } from './physics.js';
import { ITEMS } from './items.js';

export const BOX = { w: 480, h: 440, wall: 362, top: 226, chute: 422, rail: 40 };
const FINGER = [[0, 0], [33, 22], [35, 56], [-4, 82]];
export const SIZE = 1.24; // everything in the machine is drawn and simulated at this scale
export const TUNE = { k: 1.25, torque: 1.3e6, dig: 35000, mu: .9 };
const STEP = 1 / 240, OPEN = .78, IDLE = .45;

export class Machine {
  constructor(parts = [], rnd = Math.random) {
    const has = (p) => parts.includes(p), k = (has('long') ? 1.17 : 1) * TUNE.k;
    this.rnd = rnd; this.k = k;
    const w = this.world = new World(), H = BOX.h, X = BOX.wall;
    w.waterRight = X;
    w.walls = [[-20, H + 20, X, H + 20, 20], [-20, -900, -20, H, 20], [X, BOX.top, X, H + 20, 4], [BOX.w + 20, -900, BOX.w + 20, H + 200, 20], [-10, H - 26, 26, H + 10, 6], [X - 22, H + 8, X + 6, H - 22, 6]];
    this.torque = TUNE.torque * (has('motor') ? 2 : 1);
    const mu = has('rubber') ? 2.2 : TUNE.mu;
    w.fingers = [-1, 1].map((s) => makeFinger(s, FINGER.map(([x, y]) => [x * k, y * k]), 5, mu));
    for (const f of w.fingers) f.a = -f.side * IDLE;
    this.head = { x: 180, y: BOX.rail + 26, vx: 0, vy: 0 };
    this.aim = 180; this.state = 'idle'; this.t = 0; this.time = 0; this.acc = 0; this.queue = []; this.wait = 0;
    this.out = []; this.magnetic = false; this.flooded = false; this.level = H + 30; this.bumped = 0;
    this.onEvent = () => {};
    this.sync();
  }
  get minX() { return 66 * this.k; }
  get maxX() { return BOX.wall - 70 * this.k; }
  get ready() { return this.state === 'idle' && !this.queue.length && this.wait <= 0; }
  /** Drop things in from above, a few at a time. */
  pour(items) { for (const it of items) this.queue.push(it); }
  add(it, x, y) {
    const d = ITEMS[it.id], b = makeBody(d.shape.map((c) => c.map((v) => v * SIZE)), d);
    b.metal = !!d.metal; b.jumpy = d.jumpy; b.item = it;
    b.x = x; b.y = y; b.a = this.rnd() * 6.28; b.w = (this.rnd() - .5) * 4; b.vy = 150;
    this.world.bodies.push(b);
    return b;
  }
  remove(b) { const B = this.world.bodies, i = B.indexOf(b); if (i >= 0) B.splice(i, 1); }
  inside() { return this.world.bodies.filter((b) => b.x < BOX.wall).map((b) => b.item).concat(this.queue); }
  drop() { if (!this.ready) return false; this.go('down'); return true; }
  bump() {
    if (!this.ready) return false;
    for (const b of this.world.bodies) { b.vy -= 260 + this.rnd() * 260; b.vx += (this.rnd() - .5) * 420; b.w += (this.rnd() - .5) * 14; }
    this.wait = 1; this.bumped = 1; this.onEvent('bump');
    return true;
  }
  go(s) { this.state = s; this.t = 0; this.onEvent(s); }
  grip(a, torque = this.torque) { for (const f of this.world.fingers) { f.want = -f.side * a; f.torque = torque; } }
  sync() {
    const { head: h, world: w } = this;
    w.hub.x = h.x; w.hub.y = h.y; w.hub.vx = h.vx; w.hub.vy = h.vy;
    for (const f of w.fingers) { f.x = h.x + f.side * 8; f.y = h.y + 8; f.vx = h.vx; f.vy = h.vy; placeFinger(f); }
  }
  tick(h) {
    const { head, world: w } = this, home = BOX.rail + 26;
    this.t += h; this.time += h; this.bumped = Math.max(0, this.bumped - h * 2.5);
    const glide = (to, max, acc) => {
      const d = to - head.x, want = clamp(d * 7, -max, max);
      head.vx += clamp(want - head.vx, -acc * h, acc * h);
      return Math.abs(d) < 2 && Math.abs(head.vx) < 25;
    };
    let vy = 0;
    if (this.state === 'idle') { glide(clamp(this.aim, this.minX, this.maxX), 520, 3600); this.grip(IDLE); vy = (home - head.y) * 8; }
    else if (this.state === 'down') {
      head.vx *= 1 - 14 * h; this.grip(OPEN); vy = Math.min(330, this.t * 1100);
      if (w.load > TUNE.dig) this.push = (this.push ?? 0) + h; else this.push = 0;
      if (head.y >= BOX.h - (90 * this.k + 6) || this.push > .06) { this.go('close'); vy = 0; }
    } else if (this.state === 'close') { head.vx = 0; this.grip(0); if (this.t > .6) this.go('lift'); }
    else if (this.state === 'lift') { this.grip(0); vy = -Math.min(270, this.t * 600); if (head.y <= home) { vy = 0; this.go('carry'); } }
    else if (this.state === 'carry') { this.grip(0); if (glide(BOX.chute, 330, 800)) this.go('open'); }
    else if (this.state === 'open') {
      head.vx = 0; this.grip(OPEN);
      if (this.t > .8 && (this.t > 2.2 || !w.bodies.some((b) => b.x > BOX.wall))) { this.go('idle'); this.onEvent('done'); }
    }
    w.ghost = this.state === 'idle'; // the parked claw lets things fall past
    head.vy = vy; head.x += head.vx * h; head.y += vy * h; this.sync();
    w.pull = this.magnetic && ['close', 'lift', 'carry'].includes(this.state) ? { x: head.x, y: head.y + 45, r: 135 } : null;
    this.level += clamp((this.flooded ? BOX.top + 18 : BOX.h + 30) - this.level, -170 * h, 170 * h); w.water = this.level;
    if (this.queue.length) {
      this.wait = .9; this.pourT = (this.pourT ?? 0) - h;
      if (this.pourT <= 0) { this.pourT = .055; this.add(this.queue.shift(), 40 + this.rnd() * 280, -30 - this.rnd() * 30); this.onEvent('pour'); }
    } else this.wait -= h;
    for (const b of w.bodies) {
      if (Math.abs(b.x - BOX.wall) < 12 && b.y < BOX.top) b.vx -= 160 * h; // nothing balances on the divider
      if (b.jumpy && this.state !== 'carry' && this.rnd() < h * .5) { b.vy -= 90; b.w += (this.rnd() - .5) * 10; }
    }
    w.step(h);
    for (let i = w.bodies.length - 1; i >= 0; i--) {
      const b = w.bodies[i];
      if (b.x > BOX.wall && b.y > BOX.top + 110) { w.bodies.splice(i, 1); this.out.push(b.item); this.onEvent('out', b); }
      else if (!(Math.abs(b.x) < 2000 && Math.abs(b.y) < 2000)) { w.bodies.splice(i, 1); this.queue.push(b.item); }
    }
  }
  update(dt) { this.acc = Math.min(this.acc + dt, .06); while (this.acc >= STEP) { this.acc -= STEP; this.tick(STEP); } }
}

// The climber. On a giant, position is kept in the frame of whichever part is underfoot.
import { clamp, smooth, damp, add, sub, len, norm, dot, cross, lerp } from './math.js';
import { floor, ground, shove } from './land.js';

const G = 27, STAND = .9, HANG = .62, UP = [0, 1, 0];
export const HEARTS = 4;
const tangent = (v, n) => { const t = add(v, n, -dot(v, n)); return len(t) > 1e-3 ? norm(t) : [0, 0, 0]; };

export class Player {
  constructor(emit) { this.emit = emit; this.reset([0, 0, 40]); }
  reset(p) { Object.assign(this, { p: [p[0], floor(p[0], p[2], 99) + STAND, p[2]], v: [0, 0, 0], mode: 'ground', n: UP, face: [0, 0, -1], grip: 100, hearts: HEARTS, safe: 1.5, lock: 0, air: 0, spent: false, glide: false, gripping: false, pulling: null, move: 0, stride: 0, heal: 0, stun: 0, part: null, carry: [0, 0, 0] }); }
  get on() { return this.mode === 'on'; }
  hurt(dir, n = 1) {
    if (this.safe > 0) return;
    this.hearts -= n; this.safe = 1.6; this.heal = 0; this.stun = .5; this.emit('hurt');
    if (!this.on) { this.mode = 'air'; this.air = .3; this.v = [dir[0] * 13, 9, dir[2] * 13]; }
  }
  attach(h, giant) {
    this.mode = 'on'; this.part = h.part; this.n = h.n; this.v = [0, 0, 0]; this.glide = false; this.carry = [0, 0, 0];
    this.settle(giant, h.n[1] > .6 ? STAND : HANG);
  }
  settle(giant, off) {
    for (let i = 0; i < 3; i++) {
      // in the groove where two parts meet, the one you can stand on wins over the wall beside it
      let h = giant.near(this.p);
      // clinging to a wall, stay on it until something else is clearly closer
      const wall = this.gripping && this.n[1] <= .6 && this.part?.near(this.p), keep = wall && wall.n[1] <= .6 && wall.d < h.d + .45 && this.part.holds(wall.n, wall.t); if (keep) h = wall;
      const s = !keep && h.n[1] <= .6 && giant.stand(this.p, h.d + (this.gripping ? .35 : .9)); if (s) { h = s; off = STAND; }
      else if (!keep && this.gripping && h.n[1] <= .6 && !h.part.holds(h.n, h.t)) h = giant.hold(this.p, h.d + .6) ?? h; // bare skin beside the moss doesn't shake you off it
      this.part = h.part; this.n = h.n; this.at = h.t; this.p = add(this.p, h.n, off - h.d);
    }
    this.loc = this.part.local(this.p);
  }
  leave(v) { this.mode = 'air'; this.air = 0; this.v = v; this.lock = .28; this.part = null; this.pulling = null; this.glide = false; this.gripping = false; }
  update(dt, input, look, giant) {
    this.safe -= dt; this.lock -= dt; this.stun -= dt; this.pulling = null;
    if (this.grip > 22 || !input.grip) this.spent = false;
    if (!this.on && this.mode === 'ground' && this.hearts < HEARTS && (this.heal += dt) > 11) { this.hearts++; this.heal = 0; }
    const f = [look[0], 0, look[2]], right = [-f[2], 0, f[0]], stick = Math.min(1, Math.hypot(input.x, input.y));
    let want = stick > .05 && this.stun < 0 ? norm(add(f.map((v) => v * input.y), right, input.x)) : [0, 0, 0];
    this.move = stick > .05 ? stick : 0;
    if (this.on) this.climb(dt, input, f, stick, giant); else if (this.mode === 'ground') this.run(dt, input, want, giant); else this.fly(dt, input, want, giant);
    const r = Math.hypot(this.p[0], this.p[2]);
    if (!this.on && r > 126) { this.p[0] *= 126 / r; this.p[2] *= 126 / r; }
    this.stride += dt * (this.mode === 'air' ? 3 : this.move * (this.gripping ? 7 : 11));
  }
  canHold(h, reach) { return h.part.holds(h.n, h.t) && h.d < reach && !this.spent && this.grip > 1 && this.lock < 0; }
  climb(dt, input, f, stick, g) {
    const old = this.p, now = this.part.world(this.loc);
    this.carry = this.carry.map((v, i) => damp(v, clamp((now[i] - old[i]) / dt, -40, 40), 12, dt)); this.p = now;
    this.settle(g, this.n[1] > .6 ? STAND : HANG);
    const n = this.n, isFlat = n[1] > .6, was = this.gripping;
    this.gripping = input.grip && !this.spent && this.grip > 0 && (this.part.holds(n, this.at) || isFlat || was); // carried onto something bare, you can scrabble back but it costs you
    const bare = this.gripping && !isFlat && !this.part.holds(n, this.at);
    if (this.gripping && !was) this.emit('grab');
    if (!this.gripping && !isFlat) return this.leave(add(this.carry, n, 2.5));
    if (g.shake > .45 && !this.gripping) { this.emit('thrown'); return this.leave(add(add(this.carry.map((v) => v * .4), n, 8), UP, 9)); }
    // W is up on a wall you face, onward over a crest, and down the far side
    const over = add(add(f, n, -dot(f, n) / (1 + Math.max(-.95, n[1]))), UP, 0), rot = tangent(add(over, UP, -dot(f, n) / (1 + Math.max(-.95, n[1]))), n), up = tangent(UP, n);
    const k = Math.max(smooth(.5, .8, n[1]), smooth(-.1, .35, dot(n, f))), fwd = tangent(add(up.map((v) => v * (1 - k)), rot, k), n), side = norm(cross(fwd, n));
    let dir = tangent(add(fwd.map((v) => v * input.y), side, input.x), n); if (stick < .05) dir = [0, 0, 0];
    // pulling a pin
    let near = null;
    for (const pin of g.pins) if (!pin.out) { const d = len(sub(g.pinAt(pin).p, this.p)); if (d < 2.9 && (!near || d < near.d)) near = { pin, d }; }
    this.nearPin = near?.pin ?? null;
    if (near && input.pull && g.shake < .15 && this.grip > 0) {
      const pin = near.pin, before = pin.k; this.pulling = pin; pin.k += dt / 4.8; dir = [0, 0, 0]; this.move = 0;
      this.face = tangent(sub(g.pinAt(pin).p, this.p), n);
      if (Math.floor(before * 14) !== Math.floor(pin.k * 14)) this.emit('creak', { k: pin.k });
      for (const s of [.34, .7]) if (before < s && pin.k >= s) g.startShake();
      if (pin.k >= 1) { pin.out = true; this.pulling = null; this.nearPin = null; this.grip = 100; this.emit('pin', { pin }); }
    }
    if (stick > .05 && len(dir) > 0) {
      const speed = (this.gripping ? 3.1 : 6.4) * stick * (1 - g.shake * .75), from = this.p, base = this.part;
      this.p = add(this.p, dir, speed * dt); this.face = dir;
      if (this.gripping && isFlat) { // holding on and walking into a wall: take hold of it
        const w = g.parts.filter((q) => q !== this.part).map((q) => q.near(this.p)).find((h) => h.d < 1.1 && h.n[1] <= .6 && dot(dir, h.n) < -.3 && h.part.holds(h.n, h.t));
        if (w) { this.part = w.part; this.n = w.n; this.settle(g, HANG); return this.drain(3 * g.tire * dt); }
      }
      this.settle(g, isFlat ? STAND : HANG);
      if (this.gripping && !bare && !this.part.holds(this.n, this.at) && this.n[1] < .6) { this.p = from; this.settle(g, HANG); }
      if (!this.gripping && isFlat && this.n[1] <= .6 && this.part !== base && g.stand(from, 1.3)) { this.p = from; this.settle(g, STAND); } // walked into a wall
      if (!this.gripping && Math.floor(this.stride / Math.PI) !== Math.floor((this.stride + dt * 11) / Math.PI)) this.emit('step');
    } else this.face = tangent(this.face, n);
    const steep = this.n[1] < .6;
    const drain = !this.gripping ? (this.pulling ? 3 : -26) : g.shake > .3 ? g.buck : ((steep ? 3 + this.move * 1.6 : 1) + (this.pulling ? 3 : 0)) * g.tire + (bare ? 9 : 0);
    this.drain(drain * dt);
    if (this.p[1] - ground(this.p[0], this.p[2]) < .6 && !this.gripping) return this.leave([0, 0, 0]);
    if (input.jump) {
      const wall = this.gripping && steep, power = wall ? [dir[0] * 8 + n[0] * 3.5, 6 + Math.max(0, dir[1]) * 6, dir[2] * 8 + n[2] * 3.5] : [dir[0] * 8, 11, dir[2] * 8];
      this.leave(add(power, this.carry, .85)); if (wall) this.drain(6); this.emit('hop');
    }
  }
  drain(v) { this.grip = clamp(this.grip - v, 0, 100); if (this.grip <= 0 && !this.spent) { this.spent = true; this.emit('slip'); } }
  /** Keep out of the giant and the ruins. Returns the closest bit of giant. */
  push(giant) {
    const h = giant.near(this.p);
    shove(this.p, this.p[1] - STAND);
    return h;
  }
  run(dt, input, want, giant) {
    const s = 9.2 * this.move; this.v = [damp(this.v[0], want[0] * s, 12, dt), 0, damp(this.v[2], want[2] * s, 12, dt)];
    this.p = add(this.p, this.v, dt); if (len(want)) this.face = norm(want.map((v, i) => damp(this.face[i], v, 14, dt)));
    if (this.move && Math.floor(this.stride / Math.PI) !== Math.floor((this.stride + dt * 11) / Math.PI)) this.emit('step');
    this.n = UP; this.gripping = false; this.nearPin = null; this.drain(-32 * dt);
    const h = this.push(giant);
    if (input.grip && this.canHold(h, 1.9)) { this.emit('grab'); return this.attach(h, giant); }
    if (h.d < .6) { const o = norm([h.n[0], 0, h.n[2]]); this.p = add(this.p, o, Math.min(.6 - h.d, 14 * dt)); }
    const y = floor(this.p[0], this.p[2], this.p[1] - STAND) + STAND;
    if (y < this.p[1] - .8) { this.mode = 'air'; this.air = 0; } else this.p[1] = y;
    if (input.jump) { this.mode = 'air'; this.air = 0; this.v[1] = 11.5; this.lock = .08; this.emit('hop'); }
  }
  fly(dt, input, want, giant) {
    this.air += dt; this.n = UP; this.gripping = false; this.nearPin = null;
    const open = input.hold && this.air > .32 && this.v[1] < 1 && this.stun < 0;
    if (open && !this.glide) this.emit('open'); this.glide = open;
    const s = open ? 12.5 : 9, a = open ? 2.4 : 2.8;
    if (this.move) { this.v[0] = damp(this.v[0], want[0] * s, a, dt); this.v[2] = damp(this.v[2], want[2] * s, a, dt); this.face = norm(want.map((v, i) => damp(this.face[i], v, 8, dt))); }
    this.v[1] -= G * dt; if (open) this.v[1] = Math.max(this.v[1], damp(this.v[1], -4.2, 9, dt)); this.v[1] = Math.max(this.v[1], -48);
    this.p = add(this.p, this.v, dt);
    const h = this.push(giant);
    if (input.grip && this.canHold(h, 1.7)) { this.emit('grab'); return this.attach(h, giant); }
    const spot = this.lock < 0 && (h.n[1] > .6 ? h.d < STAND && h : giant.stand(this.p, STAND + .1));
    if (spot) { this.emit('land', { v: .15 }); return this.attach(spot, giant); }
    if (h.d < .6) { this.p = add(this.p, h.n, .6 - h.d); const k = dot(this.v, h.n); if (k < 0) this.v = add(this.v, h.n, -k); }
    const y = floor(this.p[0], this.p[2], this.p[1] - STAND + .3) + STAND;
    if (this.p[1] <= y && this.v[1] <= 0) {
      const hit = this.v[1]; this.p[1] = y; this.mode = 'ground'; this.glide = false; this.v[1] = 0; this.emit('land', { v: clamp(-hit / 60, .06, .5) });
      if (hit < -31) { this.safe = 0; this.hurt([0, 0, 0]); this.mode = 'ground'; this.v = [0, 0, 0]; this.stun = .8; }
    }
  }
}

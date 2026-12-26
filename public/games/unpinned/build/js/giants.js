// The giants. Each is a set of tapered capsules placed every frame; the same capsules are what
// the player walks on, climbs and is pushed by.
import { limb, Geo, isBare } from './geo.js';
import { has } from './sculpt.js';
import { clamp, lerp, damp, smooth, hash, trs, mul, point, turn, unturn, frame, add, sub, len, norm, dot, angleTo, TAU } from './math.js';
import { ground } from './land.js';
import { part, tower, plates, ledge } from './ruins.js';

const UP = [0, 1, 0];
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

class Part {
  constructor(o) { Object.assign(this, { moss: false, seed: 1 }, o); this.len0 = o.len; this.m = trs(0, 0, 0); this.geo = o.shape ?? (() => limb({ ...o, len: this.len0 })); }
  set(m, length = this.len0) { this.m = m; this.len = length; }
  between(a, b, up, roll) { this.set(frame(a, sub(b, a), up, roll), Math.max(.1, len(sub(b, a)))); }
  /** World point for a position kept as [x, y, z along the length]. */
  world(l) { return point(this.m, l[0], l[1], l[2] >= 0 && l[2] <= 1 ? l[2] * this.len : l[2] < 0 ? l[2] : this.len + l[2] - 1); }
  local(p) { const q = unturn(this.m, sub(p, [this.m[12], this.m[13], this.m[14]])), z = q[2]; return [q[0], q[1], z < 0 ? z : z > this.len ? z - this.len + 1 : z / this.len]; }
  /** Is there moss here? `n` is the direction out of the surface, `t` how far along. */
  holds(n, t = -1) { if (!this.moss) return false; const l = unturn(this.m, n); return l[1] > -(this.belly ?? 9) - .12 && !(this.bare && isBare(this.bare, t, Math.atan2(l[0], l[1]))); }
  near(p) {
    const q = unturn(this.m, sub(p, [this.m[12], this.m[13], this.m[14]])), t = clamp(q[2] / this.len), v = [q[0], q[1], q[2] - t * this.len], l = len(v) || 1e-6;
    return { part: this, t, d: l - lerp(this.ra, this.rb, t), n: turn(this.m, v.map((k) => k / l)) };
  }
}

export class Giant {
  parts = []; props = []; pins = []; shake = 0; shakeT = -1; nextShake = 9; t = 0; state = 'walk'; st = 0; cool = 4; pos = [0, 0, 0]; yaw = 0; events = []; low = 0; free = false; freeT = 0; crouch = 0; tire = .75; buck = 15;
  add(o) { const p = new Part(o); this.parts.push(p); return p; }
  /** Drive a pin into a part: how far along it (0-1), and the angle around it from its back. */
  pin(part, t, angle = 0) { const r = lerp(part.ra, part.rb, t); this.pins.push({ part, loc: [Math.sin(angle) * r, Math.cos(angle) * r, clamp(t, .001, .999)], n: [Math.sin(angle), Math.cos(angle), 0], k: 0, out: false }); }
  pinAt(p) { return { p: p.part.world(p.loc), n: turn(p.part.m, p.n) }; }
  near(p) { let best = null; for (const part of this.parts) { const h = part.near(p); if (!best || h.d < best.d) best = h; } return best; }
  /** The closest surface flat enough to stand on, if any is within reach. */
  stand(p, reach) { let best = null; for (const part of this.parts) { const h = part.near(p); if (h.n[1] > .6 && h.d < (best?.d ?? reach)) best = h; } return best; }
  /** The closest surface with something to hold, if any is within reach. */
  hold(p, reach) { let best = null; for (const part of this.parts) { const h = part.near(p); if (h.d < (best?.d ?? reach) && part.holds(h.n, h.t)) best = h; } return best; }
  emit(type, data) { this.events.push({ type, ...data }); }
  go(state) { this.state = state; this.st = 0; }
  startShake() { if (this.shakeT < 0 && !this.free) { this.shakeT = 0; this.emit('groan', { p: this.pitch }); } }
  get warned() { return this.shakeT >= 0 && this.shakeT < 1; }
  update(dt, foe) {
    this.t += dt; this.st += dt; this.cool -= dt;
    if (this.free) { this.freeT += dt; this.shakeT = -1; }
    if (foe.on && !this.free) { this.nextShake -= dt; if (this.nextShake < 0) this.startShake(); }
    if (this.shakeT >= 0) {
      this.shakeT += dt;
      this.shake = smooth(.8, 1.2, this.shakeT) * (1 - smooth(this.shakeLen + .7, this.shakeLen + 1.1, this.shakeT));
      if (this.shakeT > this.shakeLen + 1.1) { this.shakeT = -1; this.nextShake = this.shakeGap * (.8 + Math.random() * .5); }
    } else this.shake = damp(this.shake, 0, 8, dt);
    this.think(dt, foe);
    this.pose(dt);
  }
  toward(p, turnRate, speed, dt) {
    const want = Math.atan2(p[0] - this.pos[0], p[2] - this.pos[2]), d = angleTo(this.yaw, want);
    this.yaw += clamp(d, -turnRate * dt, turnRate * dt);
    const s = speed * clamp(1.3 - Math.abs(d));
    this.vel = [Math.sin(this.yaw) * s, 0, Math.cos(this.yaw) * s];
    this.pos = add(this.pos, this.vel, dt);
  }
  stroll(dt, speed) { // walk a lazy loop about the middle, for when someone is aboard
    const a = Math.atan2(this.pos[0], this.pos[2]) + .5;
    this.toward([Math.sin(a) * 34, 0, Math.cos(a) * 34], .22, speed, dt);
  }
}

/** A leg that keeps its foot planted until the body has moved on, then steps. */
class Leg {
  step = -1; held = null; tip = 0;
  constructor(g, o) { Object.assign(this, o); this.g = g; this.foot = null; if (has(o.paw)) g.props.push(this.paw = { geo: () => new Geo().sculpt(o.paw, { ...o.skin, seed: 60 + g.props.length }), m: trs(0, 0, 0) }); }
  rest(lead = 0) {
    const g = this.g, c = Math.cos(g.yaw), s = Math.sin(g.yaw), [x, z] = this.stand;
    const p = [g.pos[0] + x * c + z * s + (g.vel?.[0] ?? 0) * lead, 0, g.pos[2] - x * s + z * c + (g.vel?.[2] ?? 0) * lead];
    p[1] = ground(p[0], p[2]) + this.sole; return p;
  }
  update(dt, canStep) {
    this.foot ??= this.rest();
    if (this.held) { this.foot = this.held; this.step = -1; return; }
    if (this.step < 0) { if (canStep && flat(this.foot, this.rest()) > this.reach) { this.step = 0; this.from = this.foot; } else return; }
    this.step += dt / this.time;
    const to = this.rest(.55), k = smooth(0, 1, this.step);
    this.foot = this.from.map((v, i) => lerp(v, to[i], k)); this.foot[1] += (this.heavy ? smooth(0, .55, this.step) * (1 - smooth(.72, 1, this.step) ** 2) : Math.sin(clamp(this.step) * Math.PI)) * this.lift;
    if (this.step >= 1) { this.step = -1; this.g.emit('thud', { p: this.foot, r: this.hurt, n: this.weight }); }
  }
  pose(hip, pole) {
    const d = sub(this.foot, hip), l = Math.min(len(d), (this.l1 + this.l2) * .995), u = norm(d), a = (this.l1 ** 2 - this.l2 ** 2 + l * l) / (2 * l);
    const side = norm(add(pole, u, -dot(pole, u))), knee = add(add(hip, u, a), side, Math.sqrt(Math.max(0, this.l1 ** 2 - a * a)));
    this.upper.between(hip, knee, side); this.lower.between(knee, this.foot, side);
    // the foot itself stays level, and only dips its toes on the way up
    if (this.paw) { const up = this.foot[1] - ground(this.foot[0], this.foot[2]) - this.sole; this.tip = damp(this.tip, clamp(up / this.lift) * this.droop, 7, 1 / 60); this.turn = this.step >= 0 || this.held || this.turn === undefined ? this.g.yaw : this.turn; this.paw.m = trs(...this.foot, this.tip, this.turn, 0); }
  }
}
const eye = (g, x, y, z, r) => g.ball('#241a2c', [x, y, z], r, { rings: 4, sides: 6 });

/** Four legs and half a street on its back. Slams a foot at you, then leaves it planted. */
const SKIN = { thick: 11, blade: .46, turf: ['#94713a', '#8d6b37', '#9a763d'], tips: ['#d2a044', '#bb8a38', '#e0b257', '#a87a34'] };
const B = 1.6; // how many times larger than it was drawn; its limbs, stride and stomp all follow
export class Barrow extends Giant {
  static title = 'Old Barrow'; name = 'Old Barrow'; line = 'It used to bring the rain.'; pitch = 1; shakeLen = 2.1; shakeGap = 13; ring = null; ringMax = 34; tire = .33; dip = 0; buck = 9; pos = [0, 0, -24];
  hint = 'Bait a stomp, dodge the ring, then climb the leg it leaves planted.'; eyes = [[2.5 * B, 1.2 * B, 3.4 * B], [-2.5 * B, 1.2 * B, 3.4 * B]]; eyeSize = .6 * B;
  // short, dense, dusty moss: long blades would make it look like a small animal
  add(o) {
    const big = { ra: o.ra * B, rb: o.rb * B, len: o.len * B, bare: o.bare };
    return super.add({ sides: 30, seg: 1.5, rough: .05, shade: .05, ...SKIN, ...o, ...big, deco: (g) => { if (o.deco) g.stamp(part(o.deco), trs(0, 0, 0, 0, 0, 0, B)); }, kit: (g) => { if (o.kit) g.stamp(part(o.kit), trs(0, 0, 0, 0, 0, 0, B)); if (o.bare) plates(g, big, ['#a09688', '#8d857c', '#a8917a', '#7d7a78'], o.seed); } });
  }
  shelf(put) { const l = 4.4, seed = 80 + this.shelves.length, p = super.add({ ra: 1, rb: 1, len: l, moss: true, seed, shape: () => ledge(l, seed) }); p.put = put; this.shelves.push(p); }
  shelves = [];
  constructor() {
    super(); const stone = '#6d6a6c', dark = '#59565c';
    this.torso = this.add({ id: 'barrow.torso', ra: 7, rb: 7.6, len: 17, color: stone, moss: true, seed: 3, belly: .35, bare: [[.3, .7, .85, 1.75], [.3, .7, -1.75, -.85]], lean: -1, kit: (g) => {
      for (let i = 0; i < 6; i++) { // the block it was lying under when it got up
        const x = (i % 2 ? 1 : -1) * (4.5 + hash(i, 5) * .7), z = .8 + i * 2.5, h = 2.2 + hash(i, 6) * 2.6;
        g.stamp(tower({ w: 2.7, d: 2.6, h, color: ['#a39a90', '#b08a70', '#8f8078'][i % 3], seed: i + 3, bay: 1.35, floor: 1.9, low: .35, sunk: 1.5 }), trs(x, Math.sqrt(49 - x * x) - .5, z, 0, hash(i, 7) * .6, -x * .06));
      }
    }, deco: (g) => {
      for (let i = 0; i < 16; i++) { const a = (i % 2 ? 1 : -1) * (1.15 + hash(i, 1) * .5); g.ball(dark, [Math.sin(a) * 7, Math.cos(a) * 7, i * 1.05], [1.3, 1.6, 1.5], { rough: .4, seed: i, rings: 4, sides: 6 }); }
    } });
    this.hump = this.add({ id: 'barrow.hump', ra: 5.2, rb: 4.4, len: 6, color: stone, moss: true, seed: 5, lean: -1, bare: [[.55, 1.01, .75, 1.9], [.55, 1.01, -1.9, -.75]] });
    this.neck = this.add({ id: 'barrow.neck', ra: 4.6, rb: 3.4, len: 8, color: stone, moss: true, seed: 6, lean: -1 });
    this.head = this.add({ id: 'barrow.head', ra: 3.4, rb: 2.7, len: 4.5, color: dark, moss: true, seed: 7, belly: -.35, lean: -1, deco: (g) => {
      for (const s of [1, -1]) {
        eye(g, s * 2.4, 1.1, 3.2, .85);
        g.lathe('#8a4a34', [[0, .7], [3, .6], [5.5, .5], [5.5, 0]], { at: [s * 2.5, .4, .6], rot: [.9, 0, -s * 1.15], sides: 4 });
      }
      g.ball('#4c4950', [0, -.6, 6.6], [1.9, 1.5, 1.2], { rough: .2, rings: 4, sides: 7 });
    } });
    this.tail = this.add({ id: 'barrow.tail', ra: 2.6, rb: .9, len: 8, color: stone, moss: true, seed: 8 });
    this.legs = [[6, 7.5], [-6, 7.5], [6, -7], [-6, -7]].map(([x, z], i) => new Leg(this, {
      stand: [x * 1.15 * B, z * B], hip: [x, -1.5, z], sole: 1.6 * B, reach: 3.2 * B, time: 2.1, heavy: true, lift: 3.4 * B, paw: 'barrow.foot', droop: .45, skin: SKIN, l1: 8 * B, l2: 8 * B, hurt: 7, weight: 1,
      upper: this.add({ id: 'barrow.upper', ra: 4.1, rb: 3, len: 8, color: stone, moss: true, seed: 20 + i, bare: [[.56, .88, -.42, .42]] }), lower: this.add({ id: i < 2 ? 'barrow.fore' : 'barrow.hind', ra: 2.9, rb: 3.1, len: 8, color: dark, moss: true, seed: 30 + i, bare: [[.12, .4, -.45, .45]], deco: (g) => { for (let k = 0; k < 5; k++) g.ball('#efe3cf', [Math.sin(k - 2) * 2.7, Math.cos(k - 2) * 2.7, 9.4], [.8, .7, 1.2], { rings: 3, sides: 5 }); } }),
    }));
    // somewhere to rest: one ledge on the outside of each thigh, and one above it on the flank
    [[6, 7.5], [-6, 7.5], [6, -7], [-6, -7]].forEach(([x], i) => {
      const s = Math.sign(x) * (i < 2 ? 1 : -1), leg = this.legs[i];
      this.shelf((p) => { const m = leg.upper.m, r = lerp(leg.upper.ra, leg.upper.rb, .5) + .7, c = point(m, s * r, 0, leg.upper.len * .5), along = norm([m[4], 0, m[6]]); p.between(add(c, along, -2.2), add(c, along, 2.2), UP); });
      const t = i < 2 ? .86 : .16, a = 1.22 * Math.sign(x);
      this.shelf((p) => { const r = lerp(this.torso.ra, this.torso.rb, t) + .7, q = (z) => point(this.torso.m, Math.sin(a) * r, Math.cos(a) * r, this.torso.len * t + z); p.between(q(-2.2), q(2.2), UP); });
    });
    this.pin(this.torso, .06, .1); this.pin(this.hump, .7, 0); this.pin(this.head, .35, 0);
  }
  think(dt, foe) {
    this.vel = [0, 0, 0]; this.low = damp(this.low, this.free ? 1 : 0, .8, dt); this.rear = damp(this.rear ?? 0, this.state === 'windup' ? 1 : 0, 3, dt);
    if (this.free) { this.legs.forEach((l) => { l.held = null; }); return; }
    const d = flat(foe.p, this.pos);
    if (this.state === 'walk') {
      if (foe.on) return this.shakeT < 0 ? this.stroll(dt, 2) : undefined;
      this.toward(foe.p, .2, d > 13 * B ? 2.9 : 0, dt);
      const ahead = Math.abs(angleTo(this.yaw, Math.atan2(foe.p[0] - this.pos[0], foe.p[2] - this.pos[2])));
      if (d < 27 * B && ahead < 1 && this.cool < 0) { this.leg = this.legs[0].rest() && flat(this.legs[0].foot, foe.p) < flat(this.legs[1].foot, foe.p) ? this.legs[0] : this.legs[1]; this.from = this.leg.foot; this.go('windup'); this.emit('groan', { p: 1.3 }); }
    } else if (this.state === 'windup') {
      if (this.st < 1.5) { const r = this.leg.rest(), v = sub(foe.p, r), l = Math.hypot(v[0], v[2]) || 1, k = Math.min(l, 9 * B) / l; this.aim = [r[0] + v[0] * k, 0, r[2] + v[2] * k]; this.aim[1] = ground(this.aim[0], this.aim[2]) + 1.6 * B; }
      const k = smooth(0, 1.5, this.st), down = smooth(2, 2.2, this.st) ** 2, p = this.from.map((v, i) => lerp(v, this.aim[i], k)); p[1] += k * 8.5 * B * (1 - down);
      this.leg.held = p;
      if (this.st > 2.2) { this.dip = 2.2; this.ring = { p: this.aim, r: 2 }; this.emit('thud', { p: this.aim, r: 7.5, n: 1.6, ring: true }); this.go('rest'); }
    } else if (this.state === 'rest' && this.st > 5.5) { this.leg.held = null; this.leg.foot = this.leg.foot.slice(); this.cool = 3; this.go('walk'); }
    if (this.ring) { this.ring.r += 17 * dt; if (this.ring.r > this.ringMax) this.ring = null; }
  }
  pose(dt) {
    const moving = this.legs.some((l) => l.step >= 0), pair = Math.floor(this.t / 2.4) % 4, order = [0, 3, 1, 2];
    // each footfall drives the whole body down a little, then it heaves back up
    this.legs.forEach((l, i) => { const up = l.step >= 0; l.update(dt, !moving && order[pair] === i); if (up && l.step < 0) this.dip = 1; });
    this.dip = damp(this.dip, 0, 1.8, dt); this.sag = damp(this.sag ?? 0, this.dip, 9, dt);
    const lowest = this.legs.reduce((s, l) => s + ground(l.foot[0], l.foot[2]), 0) / 4, w = this.shake, t = this.t;
    this.y = damp(this.y ?? lowest, lowest, 2, dt);
    const m = trs(this.pos[0], this.y + (14.6 - this.low * 5.5) * B + Math.sin(t * .8) * .25 - this.sag * .8, this.pos[2], -this.rear * .13 + this.sag * .012 + w * .07 * Math.sin(t * 4.6), this.yaw + w * .06 * Math.sin(t * 4), Math.sin(t * .65) * .025 + w * .15 * Math.sin(t * 5.4));
    const at = (x, y, z) => point(m, x * B, y * B, z * B), up = turn(m, UP);
    this.torso.set(mul(m, trs(0, 0, -8.5 * B)));
    this.hump.set(mul(m, trs(0, 4.6 * B, -.5 * B)));
    const nod = Math.sin(t * .7) * .5 - this.low * 4 + this.rear * 2, sway = Math.sin(t * .45) * 1.4 + w * 2.2 * Math.sin(t * 5.4 - .9) ;
    const a = at(0, 1.5, 9.5), b = at(sway * .6, 1.6 + nod * .6, 17);
    this.neck.between(a, b, up); this.head.between(b, at(sway, .2 + nod, 21.4), up);
    this.tail.between(at(0, 0, -11), at(Math.sin(t * .9) * 3 - w * 3 * Math.sin(t * 8), -5, -18), up);
    const f = turn(m, [0, 0, 1]);
    this.legs.forEach((l, i) => l.pose(at(...l.hip), i < 2 ? f : f.map((v) => -v)));
    this.shelves.forEach((p) => p.put(p));
  }
}

/** Two bare stilts. Nothing to climb until its beak is stuck in the ground. */
export class Stilt extends Giant {
  static title = 'The Long Stilt'; name = 'The Long Stilt'; line = 'It used to carry the wind.'; pitch = 1.7; shakeLen = 1.9; shakeGap = 9;
  hint = 'Its legs are bare. Dodge the beak, then grab its head while it is stuck.'; eyes = [[1.9, .85, 1.7], [-1.9, .85, 1.7]]; eyeSize = .62; neckN = 7;
  constructor() {
    super(); const bone = '#c9bda8', dark = '#2f4a55', mid = '#3f6470';
    this.torso = this.add({ id: 'stilt.torso', ra: 4.6, rb: 5, len: 10, color: mid, moss: true, seed: 3, belly: .2, lean: -1 });
    this.wings = [1, -1].map((s) => this.add({ id: s > 0 ? 'stilt.wingL' : 'stilt.wingR', ra: 3, rb: 1.3, len: 13, color: dark, seed: 9 + s, deco: (g) => { for (let i = 0; i < 6; i++) g.lathe(i % 2 ? '#a9a294' : '#a4513d', [[0, .1], [2, 1], [6 + i * .5, .7], [8 + i * .6, 0]], { at: [s * 1.2, -.5 - i * .1, 2 + i * 2], rot: [1.9 - i * .06, s * .2, 0], size: [1, 1, .3], sides: 5 }); } }));
    this.tail = this.add({ id: 'stilt.tail', ra: 3.4, rb: 1.5, len: 12, color: mid, moss: true, seed: 8, lean: -1, deco: (g) => { for (let i = -2; i <= 2; i++) g.lathe(i % 2 ? '#a9a294' : '#c08b3e', [[0, .3], [3, .9], [7, .8], [9.5, 0]], { at: [i * .6, 0, 12], rot: [1.5 + Math.abs(i) * .05, i * .25, 0], size: [1, 1, .25], sides: 5 }); } });
    this.neck = Array.from({ length: this.neckN }, (_, i) => this.add({ id: `stilt.neck${i}`, ra: 2.7 - i * .14, rb: 2.56 - i * .14, len: 4, color: i % 2 ? dark : mid, moss: true, seed: 40 + i, thick: 1.8, lean: -1 }));
    this.head = this.add({ id: 'stilt.head', ra: 2.5, rb: 2, len: 3, color: dark, moss: true, seed: 7, lean: -1, deco: (g) => { for (const s of [1, -1]) eye(g, s * 1.75, .8, 1.5, .75); for (let i = 0; i < 4; i++) g.lathe('#e8705f', [[0, .3], [2, .45], [4.6 - i * .5, 0]], { at: [0, 1.8, 1 - i], rot: [-.9 - i * .15, 0, 0], sides: 4 }); } });
    this.beak = this.add({ id: 'stilt.beak', ra: 1.5, rb: .35, len: 8.5, color: bone, seed: 11 });
    this.legs = [1, -1].map((s, i) => new Leg(this, {
      stand: [s * 4.6, 0], hip: [s * 3.8, -2.5, -.5], sole: 1, reach: 4.5, time: .85, lift: 5, paw: 'stilt.foot', droop: .9, l1: 13.5, l2: 14, hurt: 3.4, weight: .4,
      upper: this.add({ id: 'stilt.upper', ra: 2, rb: 1.05, len: 13.5, color: mid, seed: 20 + i }), lower: this.add({ id: 'stilt.lower', ra: 1, rb: 1.15, len: 14, color: bone, seed: 30 + i, deco: (g) => { for (let k = 0; k < 6; k++) g.box(k % 2 ? '#a4513d' : '#6f4a3c', [0, 0, 1.4 + k * 2.2], [2.5, 2.5, .3], [0, 0, k * .4]); for (const a of [-.6, 0, .6]) g.lathe(bone, [[0, .7], [4, .25], [5, 0]], { at: [0, 0, 14.4], rot: [0, a + Math.PI, Math.PI / 2 + a], sides: 5 }); } }),
    }));
    this.headP = null;
    this.pin(this.tail, .85, 0); this.pin(this.torso, .55, 0); this.pin(this.head, .3, 0);
  }
  think(dt, foe) {
    this.vel = [0, 0, 0]; this.low = damp(this.low, this.free ? 1 : 0, .8, dt);
    if (this.free) { this.mark = null; return; }
    const d = flat(foe.p, this.pos);
    if (this.state === 'walk') {
      if (foe.on) return this.shakeT < 0 ? this.stroll(dt, 4) : undefined;
      this.toward(foe.p, .75, d > 19 ? 8 : 0, dt);
      const ahead = Math.abs(angleTo(this.yaw, Math.atan2(foe.p[0] - this.pos[0], foe.p[2] - this.pos[2])));
      if (d < 26 && d > 7 && ahead < .6 && this.cool < 0) { this.mark = foe.p.slice(); this.go('windup'); this.emit('groan', { p: 2 }); }
    } else if (this.state === 'windup') {
      if (this.st < 1) { this.mark = add(foe.p, foe.v ?? [0, 0, 0], .12); const v = sub(this.mark, this.pos), l = Math.hypot(v[0], v[2]) || 1, k = clamp(l, 10, 25) / l; this.mark = [this.pos[0] + v[0] * k, 0, this.pos[2] + v[2] * k]; this.mark[1] = ground(this.mark[0], this.mark[2]); }
      if (this.st > 1.62) { this.emit('thud', { p: this.mark, r: 4, n: 1 }); this.go('stuck'); }
    } else if (this.state === 'stuck') { if (this.st > (foe.on ? 1.2 : 6)) { this.cool = 3.2; this.mark = null; this.go('walk'); } }
  }
  pose(dt) {
    const w = this.shake, t = this.t, moving = this.legs.some((l) => l.step >= 0), late = flat(this.legs[0].foot ?? [0, 0, 0], this.legs[0].rest()) > flat(this.legs[1].foot ?? [0, 0, 0], this.legs[1].rest()) ? 0 : 1;
    this.legs.forEach((l, i) => l.update(dt, !moving && i === late));
    const g = ground(this.pos[0], this.pos[2]), down = this.state === 'stuck' || (this.state === 'windup' && this.st > 1.35);
    this.y = damp(this.y ?? g, g, 2, dt); this.crouch = damp(this.crouch, down ? 1 : 0, down ? 9 : 1.3, dt);
    const m = trs(this.pos[0], this.y + 24 - this.crouch * 5 - this.low * 12 + Math.sin(t * 1.3) * .4, this.pos[2], this.crouch * .3 + w * .1 * Math.sin(t * 8), this.yaw, Math.sin(t * .9) * .03 + w * .17 * Math.sin(t * 9.5));
    const at = (x, y, z) => point(m, x, y, z), up = turn(m, UP), f = turn(m, [0, 0, 1]);
    this.torso.set(mul(m, trs(0, 0, -5)));
    this.tail.between(at(0, .6, -6.5), at(Math.sin(t) * 1.2 + w * 3 * Math.sin(t * 9), 2.2, -18.4), up);
    this.wings.forEach((p, i) => { const s = i ? -1 : 1, flap = w * Math.sin(t * 11) * 5; p.between(at(s * 4.6, 1, 4), at(s * (6.2 + Math.abs(flap)), -.5 + flap, -8.5), up); });
    this.legs.forEach((l) => l.pose(at(...l.hip), f.map((v) => -v)));
    // where the head wants to be: held high, or driven beak-first into the mark
    const s = Math.sin(t * .6) * 2.5, base = at(0, 1.5, 6);
    let goal = at(s + w * 4 * Math.sin(t * 7), 12.5 - this.low * 5, 11), look = norm([f[0], -.25 - this.low * .3, f[2]]), rate = 2.2;
    if (this.state === 'windup' && this.st < 1.35) { goal = at(0, 17, 7); look = norm(sub(this.mark, goal)); rate = 5; }
    else if (down) { const back = norm([this.pos[0] - this.mark[0], 0, this.pos[2] - this.mark[2]]), tug = this.state === 'stuck' && this.st > 1 ? Math.sin(t * 6) * .25 : 0; goal = add([this.mark[0], this.mark[1] + 4.6 + tug, this.mark[2]], back, 2.2); look = norm([-back[0] * .55, -1, -back[2] * .55]); rate = 17; }
    this.headP ??= goal; this.look ??= look;
    this.headP = this.headP.map((v, i) => damp(v, goal[i], rate, dt)); this.look = norm(this.look.map((v, i) => damp(v, look[i], rate, dt)));
    const back = add(this.headP, this.look, -1), reach = len(sub(back, base)), c1 = add(add(base, f, reach * .2), up, reach * .42), c2 = add(add(back, this.look, -reach * .34), UP, reach * .08);
    const curve = (k) => { const q = 1 - k; return base.map((v, i) => q * q * q * v + 3 * q * q * k * c1[i] + 3 * q * k * k * c2[i] + k * k * k * back[i]); };
    let ref = f.map((v) => -v);
    for (let i = 0, a = base; i < this.neckN; i++) { const b = curve((i + 1) / this.neckN); this.neck[i].between(a, b, ref); ref = [this.neck[i].m[4], this.neck[i].m[5], this.neck[i].m[6]]; a = b; }
    this.head.set(frame(this.headP, this.look, ref)); this.beak.set(frame(add(this.headP, this.look, 2.6), this.look, ref));
  }
}

/** A long swimmer in the dust, wearing the train it went through. Charges; once boarded it takes to the air and rolls. */
export class Tide extends Giant {
  static title = 'The Slow Tide'; name = 'The Slow Tide'; line = 'It used to pull the night in behind it.'; pitch = .75; shakeLen = 2.7; shakeGap = 9; N = 22; seg = 5;
  hint = 'Stand on a broken pillar, or let it rush past, and leap on.'; eyes = [[2.5, 1.5, 3.2], [-2.5, 1.5, 3.2]]; eyeSize = .6; lift = 0; speed = 11; dist = 0; roll = 0;
  constructor() {
    super(); const deep = '#2b3f6b', pale = '#a8967f';
    this.pos = [50, 0, 0]; this.yaw = 0; this.trail = [];
    this.segs = Array.from({ length: this.N }, (_, i) => {
      const r = (k) => (k < 2 ? 2.9 : 3.5) * (1 - smooth(9, this.N, k) * .68), ring = i % 5 === 4;
      return this.add({ id: `tide.seg${i}`, ra: r(i), rb: r(i + 1), len: this.seg, color: ring ? pale : i % 2 ? deep : '#33497a', moss: !ring, seed: 50 + i, belly: .25, lean: 1, sides: 10, deco: (g) => {
        if (ring) for (const s of [1, -1]) { const q = r(i); g.box('#b8a487', [s * q * .72, 0, 2.5], [q * .62, q * 1.1, 5.6]); g.box('#a4513d', [s * q * .73, -q * .3, 2.5], [q * .64, q * .22, 5.65]); for (let k = 0; k < 3; k++) g.box('#2b2a33', [s * q * .74, q * .18, .8 + k * 1.7], [q * .64, q * .42, 1.2]); }
        if (i % 5 === 2 && i < 18) for (const s of [1, -1]) g.lathe(i % 2 ? '#8d7bd0' : '#b48ae0', [[0, 1.5], [4, 1.1], [7.5, 0]], { at: [s * r(i) * .8, -.6, 2], rot: [.9, 0, -s * 1.75], size: [.22, 1, 1], sides: 5 });
        if (i === this.N - 1) for (const s of [1, -1]) g.lathe('#8d7bd0', [[0, .7], [5, 1.4], [9, 0]], { at: [0, 0, 4], rot: [Math.PI / 2, 0, -s * .5], size: [1, 1, .25], sides: 5 });
      } });
    });
    this.head = this.add({ id: 'tide.head', ra: 3.3, rb: 2.2, len: 5, color: '#24345a', moss: true, seed: 7, belly: -.3, lean: -1, deco: (g) => {
      for (const s of [1, -1]) { eye(g, s * 2.45, 1.4, 3, .85); g.lathe(pale, [[0, .6], [3, .4], [7, 0]], { at: [s * 1.7, -1, 5], rot: [2.2, 0, -s * .5], sides: 5 }); g.lathe('#b48ae0', [[0, .8], [3, 1], [6, 0]], { at: [s * 2.4, 1.2, .4], rot: [-.8, 0, -s * .9], size: [.3, 1, 1], sides: 5 }); }
    } });
    this.pin(this.segs[17], .5, 0); this.pin(this.segs[8], .5, 0); this.pin(this.head, .3, 0);
  }
  think(dt, foe) {
    const R = Math.hypot(this.pos[0], this.pos[2]), d = flat(foe.p, this.pos);
    let want = 11, target, rate = .55;
    if (this.free) { want = 7; rate = .3; }
    if (foe.on && !this.free) { this.up = 6; if (this.state === 'charge') this.go('walk'); } else this.up = (this.up ?? 0) - dt;
    this.lift = damp(this.lift, this.up > 0 ? 17 : 0, this.up > 0 ? .8 : .7, dt);
    if (this.state === 'charge') {
      want = this.st < 1.1 ? 5 : 23; rate = this.st < 1.1 ? 1.6 : .35;
      if (this.st < 2.2) this.aim = foe.p.slice();
      target = this.aim;
      if (this.st > 1.2 && (d < 7 || this.st > 6)) { this.go('pass'); this.cool = 7; }
    } else if (this.state === 'pass') { want = 17; if (this.st > 1.6) this.go('walk'); }
    else if (!this.free && !foe.on && this.cool < 0 && this.up < 0 && R < 85) { this.go('charge'); this.emit('groan', { p: 1.1 }); }
    if (!target) { const c = this.up > 0 || this.free ? [0, 0, 0] : foe.p, a = Math.atan2(this.pos[0] - c[0], this.pos[2] - c[2]) + .5, r = this.up > 0 || this.free ? 40 : 27; target = [c[0] + Math.sin(a) * r, 0, c[2] + Math.cos(a) * r]; }
    if (R > 95) { target = [0, 0, 0]; rate = 1; }
    this.speed = damp(this.speed, want, 1.6, dt);
    if (this.state !== 'pass') this.yaw += clamp(angleTo(this.yaw, Math.atan2(target[0] - this.pos[0], target[2] - this.pos[2])), -rate * dt, rate * dt);
    this.pos = add(this.pos, [Math.sin(this.yaw), 0, Math.cos(this.yaw)], this.speed * dt); this.dist += this.speed * dt;
    this.roll = this.shake * Math.sin(this.t * 3.6) * 1.15;
  }
  pose(dt) {
    if (!this.trail.length) for (let i = 260; i >= 0; i--) this.trail.push([this.pos[0] - Math.sin(this.yaw) * i * .5, this.pos[2] - Math.cos(this.yaw) * i * .5, this.dist - i * .5]);
    const last = this.trail[this.trail.length - 1];
    if (this.dist - last[2] > .5) { this.trail.push([this.pos[0], this.pos[2], this.dist]); if (this.trail.length > 330) this.trail.shift(); }
    let j = this.trail.length - 1; const pts = [], air = this.lift / 17, charge = this.state === 'charge' ? 1 : 0; this.rise = damp(this.rise ?? 0, charge, 2.5, dt);
    for (let i = 0; i <= this.N + 1; i++) {
      const s = this.dist - i * this.seg; let x = this.pos[0], z = this.pos[2];
      if (i) { while (j > 0 && this.trail[j][2] > s) j--; const a = this.trail[j], b = this.trail[j + 1] ?? [this.pos[0], this.pos[2], this.dist], k = clamp((s - a[2]) / ((b[2] - a[2]) || 1)); x = lerp(a[0], b[0], k); z = lerp(a[1], b[1], k); }
      const wave = Math.sin(i * .72 - this.t * (.85 - air * .25)), front = clamp(1 - i / 4);
      const y = ground(x, z) * (1 - air * .6) + lerp(wave * 3.1 - .3, wave * 3.4 + 2, air) + this.lift * (1 - i * .008) + front * (1.6 + this.rise * 2.2) + this.shake * Math.sin(this.t * 6 - i * .7) * 1.1;
      pts.push([x, y, z]);
    }
    const roll = (i) => this.roll * (1 - i / this.N * .3);
    for (let i = 0; i < this.N; i++) this.segs[i].between(pts[i], pts[i + 1], UP, roll(i));
    const f = norm(sub(pts[0], pts[1])); f[1] = clamp(f[1], -.4, .4);
    this.head.set(frame(pts[0], f, UP, -roll(0)));
  }
}
export const KINDS = [Barrow, Stilt, Tide];
export function pinGeo() {
  const g = new Geo();
  g.lathe('#2a2130', [[-1, .16], [2.6, .3], [2.9, .62], [3.2, .55], [3.25, 0]], { sides: 6 });
  g.lathe('#2a2130', [[0, .42], [.35, .42]], { at: [0, 1.5, 0], sides: 6 });
  return g;
}

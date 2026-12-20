// Tier 3: Planet (orbit). Click a passing body inside the dashed ring when its shrinking ring
// is in the green band to capture it as a moon. Moons earn mass but drain Stability; at 0 the
// outermost one is flung away. A capture at low Stability unsettles its ring for a while, and
// a second capture onto an unsettled ring is a moon collision (failure).
import { Big, ZERO } from "../bignum.js";
import { balance, bus, state, view, input, rand, clamp, TAU, alpha, lighter, darker } from "../core.js";
import { label, css } from "../fx.js";
import { Tier } from "./base.js";

const RINGS = [0, 1, 2];
const MOON_COLORS = [
  [0.75, 0.78, 0.82, 1],
  [0.6, 0.8, 0.95, 1],
  [0.85, 0.75, 0.6, 1],
  [0.7, 0.9, 0.85, 1],
];
const moonColor = (hue) => MOON_COLORS[Math.floor(hue * 4) % 4];
const bodyRadius = (size) => 5 + 5 * size;

export class Planet extends Tier {
  stability = 100;
  moons = []; // { ring, angle, size, base, hue } plus acc, the mass since its last number
  bodies = []; // { x, y, vx, vy, size, phase, missed, hue, shape }
  unsettled = [0, 0, 0];
  flung = [];
  fx = [];
  spawnT = 0;
  floatT = 0;
  atmoAcc = ZERO;
  tried = new WeakSet(); // bot

  enter() {
    this.rig.snap(0, 0);
    const s = state.local(3);
    this.restoreBody(s);
    const max = this.param("stability_max");
    this.stability = clamp(Number(s.stability ?? max), 0, max);
    for (const d of Array.isArray(s.moons) ? s.moons : [])
      this.addMoon(clamp(d.ring | 0, 0, 2), +d.angle || 0, +d.size || 1, Big.from(d.base), +d.hue || 0);
    if (Array.isArray(s.unsettled)) this.unsettled = RINGS.map((i) => Number(s.unsettled[i]) || 0);
    for (let i = 0; i < 3; i++) this.spawnBody(rand(0.25, 0.65));
  }
  addMoon(ring, angle, size, base, hue) {
    this.moons.push({ ring, angle, size, base, hue, acc: ZERO });
  }
  snapshot() {
    const moons = this.moons.map(({ acc, ...m }) => m);
    return { stability: this.stability, moons, unsettled: [...this.unsettled], body: this.body() };
  }

  ringRadius(i) {
    return this.param("ring_r0") + this.param("ring_gap") * i;
  }
  captureRadius() {
    return this.param("capture_radius") * balance.cmod("radius_mult", 1);
  }
  planetRadius() {
    const l = this.body().isZero() ? 6 : this.body().log10();
    return this.param("planet_radius") + 2.5 * clamp(l - balance.startLog10(3), 0, 6);
  }
  slots() {
    return this.param("base_slots") + Math.floor(state.effect("t3_orbit_slots"));
  }
  window() {
    return clamp(this.param("capture_window") + state.effect("t3_capture_window"), 0.05, 0.8);
  }
  yieldMult() {
    return state.effect("t3_moon_yield", 1) * Math.pow(this.param("tidal_yield"), state.effect("t3_tidal"));
  }
  regen() {
    return this.param("stability_regen") * state.effect("t3_stability_regen", 1);
  }
  moonsOn(ring) {
    return this.moons.reduce((n, m) => n + (m.ring === ring), 0);
  }
  drain() {
    let d = 0;
    for (const i of RINGS) {
      const n = this.moonsOn(i);
      d += n * this.param("moon_drain") + n * (n - 1) * 0.5 * this.param("crowd_drain");
    }
    return d * Math.pow(this.param("tidal_drain"), state.effect("t3_tidal"));
  }
  moonYield(m) {
    return m.base.times(m.size * m.size * this.yieldMult());
  }
  moonBase() {
    return this.body().times(this.param("moon_frac"));
  }
  angularSpeed(ring) {
    return this.param("orbit_speed") * Math.pow(this.ringRadius(0) / this.ringRadius(ring), 1.5);
  }
  low() {
    return this.stability < this.param("low_stability");
  }

  // --- capturing
  down(button) {
    if (this.failed || button !== 0) return;
    const b = this.bodyAt(...this.rig.pointer());
    if (b) this.capture(b);
  }
  bodyAt(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.bodies) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d <= bodyRadius(b.size) + 16 * view.ts && d < bestD) [best, bestD] = [b, d];
    }
    return best;
  }
  inWindow(b) {
    return b.phase >= 1 - this.window();
  }
  // Ring a captured body would land on (-1 if none), and the moon it would replace.
  target(b) {
    const d = Math.hypot(b.x, b.y);
    const order = [...RINGS].sort((p, q) => Math.abs(this.ringRadius(p) - d) - Math.abs(this.ringRadius(q) - d));
    const slots = this.slots();
    for (const ring of order) if (this.moonsOn(ring) < slots) return { ring, replace: null };
    // All full: replace the weakest moon on the nearest ring if this one is better.
    const worth = (m) => m.base.times(m.size * m.size);
    let weakest = null;
    for (const m of this.moons) if (m.ring === order[0] && (!weakest || worth(m).lt(worth(weakest)))) weakest = m;
    if (weakest && this.moonBase().times(b.size * b.size).gt(worth(weakest))) return { ring: order[0], replace: weakest };
    return { ring: -1, replace: null };
  }
  wouldCollide(ring) {
    return ring >= 0 && this.low() && this.unsettled[ring] > 0;
  }
  captureCost(ring) {
    return this.param("capture_cost") + this.param("capture_cost_per_moon") * this.moonsOn(ring);
  }
  capture(b) {
    if (b.missed) return;
    if (Math.hypot(b.x, b.y) > this.captureRadius()) {
      bus.emit("toast", "Too far: wait until it's inside the dashed ring");
      return;
    }
    if (!this.inWindow(b)) {
      b.missed = true;
      b.vx *= 1.6;
      b.vy *= 1.6;
      this.fx.push({ x: b.x, y: b.y, t: 0, c: [1, 0.4, 0.3], r: bodyRadius(b.size) });
      bus.emit("sfx", "blip", 0.5);
      return;
    }
    const { ring, replace } = this.target(b);
    if (ring < 0) {
      bus.emit("toast", "Orbits full: buy Orbit Slots or catch a bigger body");
      return;
    }
    const angle = Math.atan2(b.y, b.x);
    this.bodies.splice(this.bodies.indexOf(b), 1);
    if (this.wouldCollide(ring)) {
      this.failed = true;
      const rr = this.ringRadius(ring);
      this.fx.push({ x: Math.cos(angle) * rr, y: Math.sin(angle) * rr, t: 0, c: [1, 0.3, 0.2], r: 30 });
      bus.emit("sfx", "shatter", 0.8);
      bus.emit("burst", 0, 0, [1, 0.4, 0.2, 1], 120, 420);
      bus.emit("shake", 12);
      bus.emit("tierFailed", 3, "Moon collision!");
      return;
    }
    if (replace) this.fling(replace);
    if (this.low()) this.unsettled[ring] = this.param("unsettle_time");
    this.stability = Math.max(0, this.stability - this.captureCost(ring));
    this.addMoon(ring, angle, b.size, this.moonBase(), b.hue);
    const teal = [0.5, 1, 0.9, 1];
    this.gain(this.body().times(this.param("capture_gain") * b.size * b.size), b.x, b.y, "active", teal);
    this.fx.push({ x: b.x, y: b.y, t: 0, c: teal, r: bodyRadius(b.size) });
    bus.emit("sfx", "capture", 1.3 - 0.15 * b.size);
    bus.emit("burst", b.x, b.y, teal, 18, 120);
    bus.emit("shake", 2);
  }
  moonPos(m) {
    const r = this.ringRadius(m.ring);
    return [Math.cos(m.angle) * r, Math.sin(m.angle) * r];
  }
  fling(m) {
    const [x, y] = this.moonPos(m);
    const v = this.angularSpeed(m.ring) * 2.5;
    const out = 120 / Math.hypot(x, y);
    this.flung.push({ x, y, vx: -y * v + x * out, vy: x * v + y * out, size: m.size, hue: m.hue, t: 0 });
    this.moons.splice(this.moons.indexOf(m), 1);
  }

  tick(dt) {
    if (this.failed) return;
    this.stability = clamp(this.stability + (this.regen() - this.drain()) * dt, 0, this.param("stability_max"));
    if (this.stability <= 0 && this.moons.length) {
      this.fling(this.moons.reduce((a, b) => (b.ring >= a.ring ? b : a)));
      this.stability = this.param("fling_restore");
      bus.emit("toast", "Orbit unstable: the outermost moon was flung away");
      bus.emit("sfx", "launch", 0.6);
      bus.emit("burst", 0, 0, [0.6, 0.9, 0.9, 1], 30, 300);
      bus.emit("shake", 5);
    }
    this.unsettled = this.unsettled.map((t) => (this.low() ? Math.max(0, t - dt) : 0));
    for (const m of this.moons) m.acc = m.acc.add(state.addMass(this.moonYield(m).times(dt), "passive"));
    const atmo = state.effect("t3_atmosphere");
    if (atmo > 0) this.atmoAcc = this.atmoAcc.add(state.addMass(state.mass.times(atmo * dt), "passive"));
    this.floatT += dt;
    if (this.floatT >= 2.5) {
      this.floatT = 0;
      for (const m of this.moons) {
        if (!m.acc.isZero()) bus.emit("float", ...this.moonPos(m), "+" + m.acc.format(), [0.55, 0.95, 0.9, 0.85]);
        m.acc = ZERO;
      }
      if (!this.atmoAcc.isZero()) bus.emit("float", 0, -this.planetRadius() - 18, "+" + this.atmoAcc.format(), [0.7, 0.9, 1, 0.75]);
      this.atmoAcc = ZERO;
    }
  }
  update(dt) {
    this.time += dt;
    for (const m of this.moons) m.angle = (m.angle + this.angularSpeed(m.ring) * dt) % TAU;
    const far = Math.max(this.captureRadius(), 400) + 500;
    this.bodies = this.bodies.filter((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.phase = (b.phase + dt / this.param("timing_period")) % 1;
      return Math.hypot(b.x, b.y) <= far || b.x * b.vx + b.y * b.vy <= 0;
    });
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = (this.param("spawn_interval") / balance.cmod("spawn_mult", 1)) * rand(0.6, 1.4);
      this.spawnBody(0);
    }
    for (const f of this.flung) {
      f.t += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    this.flung = this.flung.filter((f) => f.t < 3);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < 0.7);
  }
  // A body on a straight path past the planet. advance (0-1) starts it partway.
  spawnBody(advance) {
    const roll = Math.random();
    const large = this.param("chance_large");
    const size = roll < large ? rand(1.9, 2.6) : roll < large + this.param("chance_medium") ? rand(1.4, 1.9) : rand(1, 1.4);
    const cr = this.captureRadius();
    const start = Math.max(cr, 400) + 380;
    const a = rand(0, TAU);
    const [sx, sy] = [Math.cos(a) * start, Math.sin(a) * start];
    const off = rand(0.22, 0.85) * cr * (Math.random() < 0.5 ? 1 : -1);
    const dir = Math.atan2(Math.cos(a) * off - sy, -Math.sin(a) * off - sx);
    const speed = rand(this.param("body_speed_min"), this.param("body_speed_max"));
    const [dx, dy] = [Math.cos(dir), Math.sin(dir)];
    this.bodies.push({
      x: sx + dx * 2 * start * advance,
      y: sy + dy * 2 * start * advance,
      vx: dx * speed,
      vy: dy * speed,
      size,
      phase: Math.random(),
      missed: false,
      hue: Math.random(),
      shape: Array.from({ length: 9 }, (_, k) => {
        const d = rand(0.8, 1.05);
        return [Math.cos((TAU * k) / 9) * d, Math.sin((TAU * k) / 9) * d];
      }),
    });
  }

  offlineRate() {
    return this.moons.reduce((sum, m) => sum.add(this.moonYield(m)), state.mass.times(state.effect("t3_atmosphere")));
  }
  resource() {
    const max = this.param("stability_max");
    const text = `Stability  ${Math.floor((this.stability / max) * 100)}%   moons ${this.moons.length}/${this.slots() * 3}   regen ${this.regen().toFixed(1)}  drain ${this.drain().toFixed(1)} /s`;
    return { value: this.stability, max, warn: [0.5, 0.7], color: [0.3, 0.9, 0.8], text };
  }
  goal() {
    return this.moons.length ? "" : "Capture moons for passive income";
  }
  hint() {
    if (this.moons.length && this.time > 10) return "";
    return `${input.touch ? "Tap" : "Click"} a passing body inside the dashed ring\nwhen its shrinking ring is inside the green band.`;
  }

  draw(r) {
    const teal = this.data.color;
    const cr = this.captureRadius();
    for (let k = 0; k < 72; k += 2) {
      const a = (TAU * k) / 72 + this.time * 0.05;
      r.arc(0, 0, cr, a, a + TAU / 72, 4, alpha(teal, 0.35), 1.5);
    }
    const slots = this.slots();
    for (const i of RINGS) {
      const rr = this.ringRadius(i);
      const risky = this.wouldCollide(i);
      r.ring(0, 0, rr, risky ? [1, 0.3, 0.25, 0.45 + 0.3 * Math.sin(this.time * 8)] : alpha(teal, 0.22), 2, 96);
      const n = this.moonsOn(i);
      for (let s = 0; s < slots; s++) {
        const a = -TAU / 4 - 0.09 * (slots - 1) * 0.5 + 0.09 * s;
        r.circle(Math.cos(a) * rr, Math.sin(a) * rr, 2.6, s < n ? [0.6, 1, 0.95, 0.9] : [1, 1, 1, 0.18]);
      }
    }
    const pr = this.planetRadius();
    if (state.effect("t3_atmosphere") > 0) r.ring(0, 0, pr * 1.28, [0.6, 0.95, 1, 0.18 + 0.06 * Math.sin(this.time * 2)], 5);
    for (let k = 5; k > 0; k--) r.circle(0, 0, pr * (1 + 0.18 * k), teal, 0.16 * (1 - k * 0.12));
    r.circle(0, 0, pr, darker(teal, 0.45));
    r.circle(-0.18 * pr, -0.18 * pr, pr * 0.74, teal, 0.55);
    r.circle(-0.32 * pr, -0.32 * pr, pr * 0.42, lighter(teal, 0.45), 0.45);
    r.ring(0, 0, pr, [0.7, 1, 0.97, 0.6], 1.5);
    for (const m of this.moons) r.glow(...this.moonPos(m), bodyRadius(m.size), moonColor(m.hue), 1.8, 3);
    for (const f of this.flung) r.circle(f.x, f.y, bodyRadius(f.size), moonColor(f.hue), 1 - f.t / 3);
    const win = this.window();
    for (const b of this.bodies) {
      const br = bodyRadius(b.size);
      const live = !b.missed && Math.hypot(b.x, b.y) <= cr;
      let c = b.missed ? [0.6, 0.35, 0.3, 1] : [0.62, 0.66, 0.72, 1];
      if (live) c = lighter(c, 0.25);
      const v = Math.hypot(b.vx, b.vy);
      r.line(b.x, b.y, b.x - (b.vx / v) * br * 3, b.y - (b.vy / v) * br * 3, c, br * 0.8, 0.2);
      r.fan(b.x, b.y, b.shape.flatMap(([x, y]) => [b.x + x * br, b.y + y * br]), darker(c, 0.2));
      r.circle(b.x - br * 0.25, b.y - br * 0.25, br * 0.3, c, 0.6);
      if (live) {
        const span = this.param("timing_span");
        r.ring(b.x, b.y, br + 3 + (span * win) / 2, [0.4, 1, 0.7, 0.18], span * win, 32);
        r.ring(b.x, b.y, br + 3 + span * (1 - b.phase), this.inWindow(b) ? [0.5, 1, 0.75, 0.95] : [1, 1, 1, 0.55], 2, 32);
      }
    }
    for (const f of this.fx) {
      const t = f.t / 0.7;
      r.ring(f.x, f.y, f.r * (1 + 3 * t), alpha(f.c, 1 - t), 2.5, 32);
    }
  }

  // What capturing the body under the pointer would do.
  drawOverlay(o) {
    if (this.failed || input.touch) return;
    const b = this.bodyAt(...this.rig.pointer());
    if (!b || b.missed) return;
    const [sx, sy] = this.rig.toScreen(b.x, b.y);
    const say = (text, c) => label(o, sx + 16, sy - 18, text, c);
    if (Math.hypot(b.x, b.y) > this.captureRadius()) return say("Wait for the dashed ring", [0.8, 0.85, 0.9]);
    const { ring, replace } = this.target(b);
    if (ring < 0) return say("Orbits full", [1, 0.75, 0.3]);
    const y = this.moonBase().times(b.size * b.size * this.yieldMult() * state.incomeMult("passive"));
    let text = `Ring ${ring + 1}  ·  +${y.format()}/s${replace ? "  (replaces weakest)" : ""}`;
    let c = [0.55, 1, 0.85];
    if (this.wouldCollide(ring)) {
      text = `COLLISION RISK!  Ring ${ring + 1} is unsettled`;
      c = [1, 0.35, 0.3];
    } else if (this.low()) {
      text += "  ·  low stability";
      c = [1, 0.8, 0.3];
    }
    // Where it will settle.
    const k = this.ringRadius(ring) / Math.hypot(b.x, b.y);
    o.strokeStyle = css(c, 0.5);
    o.lineWidth = 1.5;
    o.setLineDash([6, 6]);
    o.beginPath();
    o.moveTo(sx, sy);
    o.lineTo(...this.rig.toScreen(b.x * k, b.y * k));
    o.stroke();
    o.setLineDash([]);
    say(text, c);
  }

  // Careful player: one click per body in its window, never unsettles a ring, misses 15%.
  bot() {
    for (const b of [...this.bodies]) {
      if (this.failed || b.missed || this.tried.has(b) || Math.hypot(b.x, b.y) > this.captureRadius() || !this.inWindow(b)) continue;
      const { ring } = this.target(b);
      if (ring < 0 || this.wouldCollide(ring)) continue;
      if (this.stability - this.captureCost(ring) < this.param("low_stability") + 2) continue;
      this.tried.add(b);
      if (Math.random() < 0.15) b.phase = 0;
      this.capture(b);
    }
  }
}

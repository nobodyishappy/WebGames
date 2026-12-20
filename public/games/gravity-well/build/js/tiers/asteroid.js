// Tier 2: Asteroid (collide). Drag back to aim and release to launch yourself through an
// asteroid belt. Small rocks are absorbed; rocks over half your mass can shatter you.
// Rocks keep their size relative to you, and the odds use your body mass, so buying upgrades
// never makes the belt suddenly deadly.
import { Big, ZERO } from "../bignum.js";
import { balance, bus, state, view, input, rand, randInt, clamp, lerp, mix, lighter, darker, alpha, TAU } from "../core.js";
import { inside, label } from "../fx.js";
import { Tier } from "./base.js";
import { edgeSpawn } from "./dust.js";

const ROCK_COLORS = [
  [0.62, 0.68, 0.78, 1],
  [0.5, 0.56, 0.68, 1],
  [0.42, 0.46, 0.58, 1],
];

export const shatterChance = (ratio, hull, add) => clamp((ratio - 0.5) * 0.6 - hull + add, 0, 0.9);
const ratioOf = (a, b) => (b.isZero() ? 1000 : Math.min(a.div(b).toNumber(), 1000));
const riskColor = (c) => (c <= 0 ? [0.55, 0.85, 1, 1] : mix([1, 0.8, 0.3, 1], [1, 0.25, 0.2, 1], clamp(c / 0.6, 0, 1)));

export class Asteroid extends Tier {
  player = { x: 0, y: 0 };
  vx = 0;
  vy = 0;
  momentum = 0;
  rocks = []; // { x, y, vx, vy, ratio, size (0-2), rot, spin, shape }
  aiming = false;
  start = [0, 0];
  spawnAcc = 0;
  passiveAcc = ZERO;
  passiveT = 0;
  cooldown = 0; // bot

  enter() {
    const s = state.local(2);
    this.restoreBody(s);
    this.momentum = this.param("momentum_max");
    if ("px" in s) {
      this.player = { x: Number(s.px) || 0, y: Number(s.py) || 0 };
      this.momentum = clamp(Number(s.momentum) || 0, 0, this.momentum);
      for (const d of Array.isArray(s.rocks) ? s.rocks : []) {
        const r = this.makeRock(clamp(d.c | 0, 0, 2), ratioOf(Big.from(d.m), this.body()));
        this.rocks.push(Object.assign(r, { x: +d.x || 0, y: +d.y || 0, vx: +d.vx || 0, vy: +d.vy || 0 }));
      }
    }
    this.rig.follow = this.player;
    this.rig.snap(this.player.x, this.player.y);
    if (!this.rocks.length) this.seed();
  }
  snapshot() {
    const rocks = this.rocks.map((r) => ({ x: r.x, y: r.y, vx: r.vx, vy: r.vy, m: this.body().times(r.ratio), c: r.size }));
    return { px: this.player.x, py: this.player.y, momentum: this.momentum, rocks, body: this.body() };
  }

  launchSpeed() {
    return this.param("launch_speed") * state.effect("t2_launch_power", 1);
  }
  debrisRate() {
    return state.effect("t2_debris");
  }
  spawnFactor() {
    return state.effect("t2_spawn_rate", 1) * balance.cmod("spawn_mult", 1);
  }
  maxRocks() {
    return Math.max(4, Math.floor(this.param("base_max_rocks") * this.spawnFactor()));
  }
  radius() {
    const lo = balance.startLog10(2);
    const l = this.body().isZero() ? lo : this.body().log10();
    return this.param("player_radius") * lerp(0.5, 2, clamp((l - lo) / Math.max(balance.thresholdLog10(2) - lo, 0.001), 0, 1));
  }
  rockRadius(r, pr = this.radius()) {
    return Math.max(this.param("rock_min_radius"), pr * Math.max(0.45, Math.cbrt(r.ratio)));
  }
  chance(r) {
    return shatterChance(r.ratio, state.effect("t2_hull"), balance.cmod("shatter_add", 0));
  }
  isBig(r) {
    return r.ratio >= this.param("big_hit_ratio");
  }
  reward(r) {
    return this.body().times(r.ratio * (this.isBig(r) ? state.effect("t2_impact", 1) : 1));
  }

  down(button) {
    if (this.failed) return;
    if (button === 0) {
      this.aiming = true;
      this.start = [input.x, input.y];
    } else if (button === 2) this.aiming = false;
  }
  up(button) {
    if (button !== 0 || !this.aiming) return;
    this.aiming = false;
    this.launch();
  }
  cancel() {
    this.aiming = false;
  }

  // Pull direction and strength, limited by the Momentum you have.
  aim() {
    const dx = this.start[0] - input.x;
    const dy = this.start[1] - input.y;
    const len = Math.hypot(dx, dy);
    const frac = clamp(len / this.param("max_pull_px"), 0, 1);
    const eff = Math.min(frac, clamp(this.momentum / this.param("launch_cost"), 0, 1));
    const [ux, uy] = len > 0.001 ? [dx / len, dy / len] : [0, 0];
    return { ux, uy, len, frac, eff };
  }
  launch() {
    const a = this.aim();
    if (a.frac < this.param("min_pull_frac")) return;
    if (a.eff <= 0.02) {
      bus.emit("toast", "Not enough Momentum");
      return;
    }
    this.momentum = Math.max(0, this.momentum - a.eff * this.param("launch_cost"));
    const v = this.launchSpeed() * a.eff;
    this.vx = a.ux * v;
    this.vy = a.uy * v;
    bus.emit("sfx", "launch", 0.8 + 0.5 * a.eff);
    bus.emit("shake", 1 + 2 * a.eff);
  }
  predict(a) {
    const k = this.param("damping");
    const v = this.launchSpeed() * a.eff;
    return Array.from({ length: 28 }, (_, i) => {
      const d = (v * (1 - Math.exp((-k * (i + 1) * 3) / 28))) / k;
      return [this.player.x + a.ux * d, this.player.y + a.uy * d];
    });
  }

  tick(dt) {
    if (this.failed) return;
    this.momentum = Math.min(this.param("momentum_max"), this.momentum + this.param("momentum_regen") * state.effect("t2_momentum_regen", 1) * dt);
    const rate = this.debrisRate();
    if (rate > 0) {
      this.passiveAcc = this.passiveAcc.add(state.addMass(state.mass.times(rate * dt), "passive"));
      this.passiveT += dt;
      if (this.passiveT >= 3) {
        if (!this.passiveAcc.isZero())
          bus.emit("float", this.player.x, this.player.y - this.radius() - 14, "+" + this.passiveAcc.format(), [0.7, 0.8, 1, 0.8]);
        this.passiveAcc = ZERO;
        this.passiveT = 0;
      }
    }
  }
  update(dt) {
    this.time += dt;
    if (!this.failed) this.movePlayer(dt);
    const bounds = this.rig.rect(this.param("despawn_margin"));
    this.rocks = this.rocks.filter((r) => {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.rot += r.spin * dt;
      return inside(bounds, r.x, r.y);
    });
    this.spawn(dt);
  }
  movePlayer(dt) {
    const steps = Math.max(1, Math.ceil((Math.hypot(this.vx, this.vy) * dt) / 6));
    for (let i = 0; i < steps; i++) {
      this.player.x += (this.vx * dt) / steps;
      this.player.y += (this.vy * dt) / steps;
      if (this.collide()) return;
    }
    const damp = Math.exp(-this.param("damping") * dt);
    this.vx *= damp;
    this.vy *= damp;
    if (Math.hypot(this.vx, this.vy) < 2) this.vx = this.vy = 0;
  }
  // Returns true if you shattered.
  collide() {
    const p = this.player;
    for (let i = 0; i < this.rocks.length; ) {
      const pr = this.radius();
      const r = this.rocks[i];
      const rr = this.rockRadius(r, pr);
      const d = Math.hypot(r.x - p.x, r.y - p.y);
      if (d > pr + rr) {
        i++;
        continue;
      }
      const chance = this.chance(r);
      if (chance > 0 && Math.hypot(this.vx, this.vy) < this.param("min_impact_speed")) {
        // It drifted into you: nudge it away, no risk.
        const [ux, uy] = d > 0.01 ? [(r.x - p.x) / d, (r.y - p.y) / d] : [1, 0];
        const sp = Math.max(Math.hypot(r.vx, r.vy), 30);
        Object.assign(r, { x: p.x + ux * (pr + rr + 1), y: p.y + uy * (pr + rr + 1), vx: ux * sp, vy: uy * sp });
        i++;
        continue;
      }
      if (chance > 0 && Math.random() < chance) {
        this.shatter(r);
        return true;
      }
      this.absorb(r, rr, chance > 0);
      this.rocks.splice(i, 1);
    }
    return false;
  }
  absorb(r, rr, risky) {
    const isBig = this.isBig(r);
    this.gain(this.reward(r), r.x, r.y, "active", risky ? [1, 0.85, 0.4, 1] : isBig ? [0.8, 0.9, 1, 1] : [0.7, 0.8, 0.95, 1]);
    bus.emit("burst", r.x, r.y, ROCK_COLORS[r.size], 6 + Math.floor(Math.min(r.ratio, 2) * 10) + Math.floor(rr / 10), 180);
    // Heavier rocks slow you more.
    const slow = 1 + Math.min(r.ratio, 3);
    this.vx /= slow;
    this.vy /= slow;
    bus.emit("sfx", isBig ? "capture" : "blip", clamp(1.4 - r.ratio * 0.4, 0.6, 1.6));
    if (isBig) bus.emit("shake", 3 + Math.min(r.ratio, 2) * 4);
  }
  shatter(r) {
    this.failed = true;
    this.aiming = false;
    this.vx = this.vy = 0;
    bus.emit("burst", this.player.x, this.player.y, this.data.color, 60, 260);
    bus.emit("burst", r.x, r.y, ROCK_COLORS[r.size], 20, 180);
    bus.emit("sfx", "shatter", 1);
    bus.emit("shake", 14);
    bus.emit("tierFailed", 2, "Shattered!");
  }

  spawn(dt) {
    const cap = this.maxRocks();
    if (this.rocks.length >= cap) return;
    this.spawnAcc += dt * this.param("spawn_rate") * this.spawnFactor();
    while (this.spawnAcc >= 1 && this.rocks.length < cap) {
      this.spawnAcc--;
      const e = edgeSpawn(this.rig.rect(), 40, 0.6);
      const sp = rand(this.param("rock_speed_min"), this.param("rock_speed_max"));
      this.rocks.push(Object.assign(this.randomRock(), { x: e.x, y: e.y, vx: e.dx * sp, vy: e.dy * sp }));
    }
  }
  seed() {
    const v = this.rig.rect(120);
    const n = Math.floor(this.maxRocks() * 0.8);
    for (let tries = 0; this.rocks.length < n && tries < n * 10; tries++) {
      const x = rand(v.x, v.x2);
      const y = rand(v.y, v.y2);
      if (Math.hypot(x - this.player.x, y - this.player.y) < 150) continue;
      const a = rand(0, TAU);
      const sp = rand(5, 22);
      this.rocks.push(Object.assign(this.randomRock(), { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }));
    }
  }
  randomRock() {
    const roll = Math.random();
    const large = this.param("chance_l");
    const size = roll < large ? 2 : roll < large + this.param("chance_m") ? 1 : 0;
    const [lo, hi] = this.param(["s_range", "m_range", "l_range"][size]);
    return this.makeRock(size, Math.exp(rand(Math.log(lo), Math.log(hi))));
  }
  makeRock(size, ratio) {
    const n = randInt(8, 11);
    const shape = Array.from({ length: n }, (_, k) => [(TAU * k) / n + rand(-0.2, 0.2), rand(0.72, 1.08)]);
    return { x: 0, y: 0, vx: 0, vy: 0, size, ratio, rot: rand(0, TAU), spin: rand(-0.6, 0.6), shape };
  }

  offlineRate() {
    return state.mass.times(this.debrisRate());
  }
  resource() {
    const max = this.param("momentum_max");
    const text = `Momentum  ${Math.floor(this.momentum)} / ${max}   (drag back, release to launch)`;
    return { value: this.momentum, max, warn: [0.6, 0.85], color: [0.55, 0.7, 1], text };
  }
  hint() {
    if (this.time > 12) return "";
    return `Drag back from anywhere to aim, release to launch.\nRocks over half your mass can shatter you: ${input.touch ? "aim at one" : "hover"} to see the odds.`;
  }

  draw(r) {
    const { x, y } = this.player;
    const pr = this.radius();
    if (!this.failed && this.debrisRate() > 0)
      for (let k = 0; k < 18; k++) {
        const a = this.time * 0.6 + (TAU * k) / 18;
        const d = pr * 1.9 + Math.sin(a * 3 + this.time) * 2;
        r.circle(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.6, [0.7, 0.78, 0.95, 0.55]);
      }
    for (const k of this.rocks) {
      const rad = this.rockRadius(k, pr);
      const col = ROCK_COLORS[k.size];
      const pts = k.shape.flatMap(([a, d]) => [k.x + Math.cos(a + k.rot) * d * rad, k.y + Math.sin(a + k.rot) * d * rad]);
      r.circle(k.x, k.y, rad * 1.5, col, 0.06);
      r.fan(k.x, k.y, pts, darker(col, 0.35));
      const chance = this.chance(k);
      pts.push(pts[0], pts[1]);
      r.polyline(pts, alpha(riskColor(chance), chance > 0 ? 0.85 : 0.45), chance > 0 ? 1.6 : 1);
      const a = k.rot + (TAU * 5) / 8;
      r.circle(k.x + Math.cos(a) * rad * 0.354, k.y + Math.sin(a) * rad * 0.354, rad * 0.22, col, 0.5);
    }
    if (this.failed) return;
    const base = this.data.color;
    if (this.aiming) {
      const a = this.aim();
      if (a.frac > 0.01) {
        this.predict(a).forEach(([px, py], i) => r.circle(px, py, 2.4, [0.8, 0.9, 1, (1 - i / 28) * 0.85]));
        // Rubber band behind you.
        const band = Math.min(a.len, this.param("max_pull_px")) / this.rig.zoom;
        r.line(x, y, x - a.ux * band, y - a.uy * band, [1, 1, 1, 0.35], 2);
        r.circle(x - a.ux * band, y - a.uy * band, 4, [1, 1, 1, 0.5]);
        r.arc(x, y, pr + 8, -TAU / 4, -TAU / 4 + TAU * a.eff, 48, [0.7, 0.85, 1, 0.9], 3);
      }
    }
    r.glow(x, y, pr, base, 2.2, 4);
    const rim = [];
    for (let k = 0; k < 13; k++) {
      const a = (TAU * k) / 12 + this.time * 0.15;
      const d = pr * (0.96 + 0.05 * Math.sin((k % 12) * 2.3));
      rim.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    r.polyline(rim, lighter(base, 0.4), 1.5);
  }

  // Odds and rewards for rocks under the pointer or on your path.
  drawOverlay(o) {
    if (this.failed) return;
    const rig = this.rig;
    const pr = this.radius();
    let path = [];
    if (this.aiming) {
      const a = this.aim();
      if (a.frac > 0.01) {
        path = this.predict(a);
        const low = a.frac > a.eff + 0.01;
        const [x, y] = rig.toScreen(this.player.x, this.player.y);
        const cost = Math.floor(a.eff * this.param("launch_cost"));
        label(o, x + 18, y - pr - 26, `-${cost} Momentum${low ? "  (low!)" : ""}`, low ? [1, 0.75, 0.3] : [0.8, 0.9, 1]);
      }
    }
    const [mx, my] = rig.pointer();
    for (const r of this.rocks) {
      const rr = this.rockRadius(r, pr);
      const hover = !input.touch && Math.hypot(r.x - mx, r.y - my) <= rr + 8;
      if (!hover && !path.some(([px, py]) => Math.hypot(px - r.x, py - r.y) <= rr + pr)) continue;
      const chance = this.chance(r);
      const gain = "+" + this.reward(r).times(state.incomeMult()).format();
      const [x, y] = rig.toScreen(r.x, r.y);
      label(o, x - 60 * view.ts, y - rr * rig.zoom - 22, (chance > 0 ? `Shatter ${Math.round(chance * 100)}%` : "Safe") + "  ·  " + gain, riskColor(chance));
    }
  }

  // Careful player: once nearly stopped, launch at the best rock whose risk is acceptable and
  // whose whole flight path is clear of riskier ones.
  bot(dt) {
    this.cooldown -= dt;
    if (this.failed || this.cooldown > 0 || Math.hypot(this.vx, this.vy) > 25) return;
    const maxRisk = 0.08;
    const cost = this.param("launch_cost");
    const reach = this.launchSpeed() / this.param("damping");
    const p = this.player;
    const pr = this.radius();
    const dist = (a) => Math.hypot(a.x - p.x, a.y - p.y);
    const blocked = (target, len) => {
      const d = dist(target);
      const sx = ((target.x - p.x) / d) * len;
      const sy = ((target.y - p.y) / d) * len;
      return this.rocks.some((r) => {
        if (r === target || this.chance(r) <= maxRisk) return false;
        const t = clamp(((r.x - p.x) * sx + (r.y - p.y) * sy) / (len * len), 0, 1);
        return Math.hypot(p.x + sx * t - r.x, p.y + sy * t - r.y) < pr + this.rockRadius(r, pr) + 10;
      });
    };
    const go = (x, y, eff) => {
      const d = Math.hypot(x - p.x, y - p.y);
      this.momentum = Math.max(0, this.momentum - eff * cost);
      this.vx = ((x - p.x) / d) * this.launchSpeed() * eff;
      this.vy = ((y - p.y) / d) * this.launchSpeed() * eff;
      this.cooldown = 2.5;
    };
    let best = null;
    let bestScore = -1;
    let near = null;
    for (const r of this.rocks) {
      const c = this.chance(r);
      if (c > maxRisk) continue;
      const d = dist(r);
      if (!near || d < dist(near)) near = r;
      if (d > reach * 0.95) continue;
      const eff = clamp((d / reach) * 1.15 + 0.05, 0.1, 1);
      if (this.momentum < eff * cost || blocked(r, reach * eff)) continue;
      const score = (r.ratio * (1 - c)) / eff;
      if (score > bestScore) [best, bestScore] = [r, score];
    }
    if (best) {
      const lead = Math.min((dist(best) / this.launchSpeed()) * 1.5, 2);
      const [x, y] = [best.x + best.vx * lead, best.y + best.vy * lead];
      go(x, y, clamp((Math.hypot(x - p.x, y - p.y) / reach) * 1.15 + 0.05, 0.1, 1));
    } else if (near && this.momentum >= cost * 0.7 && !blocked(near, reach * 0.7)) go(near.x, near.y, 0.7);
  }
}

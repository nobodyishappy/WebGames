// Tier 1: Dust (cling). Drift through a nebula and hold to charge a pulse that pulls nearby
// motes in. Static Field attracts motes by itself.
import { big, ZERO } from "../bignum.js";
import { balance, bus, state, input, rand, randInt, clamp, lerp, TAU, alpha } from "../core.js";
import { inside, prune } from "../fx.js";
import { Tier } from "./base.js";

const FREE = 0;
const PULSE = 1;
const STATIC = 2;

export class Dust extends Tier {
  player = { x: 0, y: 0 };
  vx = 0;
  vy = 0;
  charge = 0;
  holding = false;
  drifting = false;
  motes = []; // { x, y, vx, vy, gold, st }
  pulses = []; // { t, max }
  spawnAcc = 0;
  botDir = null;
  botCharge = false;

  enter() {
    const s = state.local(1);
    if ("px" in s) {
      this.player = { x: Number(s.px) || 0, y: Number(s.py) || 0 };
      this.charge = clamp(Number(s.charge) || 0, 0, 100);
    }
    const p = this.player;
    this.rig.follow = p;
    this.rig.snap(p.x, p.y);
    const v = this.rig.rect();
    for (let i = Math.floor(this.maxMotes() * 0.7); i > 0; i--) {
      const a = rand(0, TAU);
      const sp = rand(4, 16);
      this.add(p.x + rand(-0.55, 0.55) * v.w, p.y + rand(-0.58, 0.58) * v.h, Math.cos(a) * sp, Math.sin(a) * sp);
    }
  }
  snapshot() {
    return { px: this.player.x, py: this.player.y, charge: this.charge };
  }

  clingRadius() {
    return this.param("cling_radius") * state.effect("cling_radius", 1) * balance.cmod("radius_mult", 1);
  }
  staticRadius() {
    const lv = state.effect("static_field");
    return lv > 0 ? this.param("static_base_radius") + lv : 0;
  }
  maxMotes() {
    return Math.floor(this.param("base_max_motes") * state.effect("mote_density", 1) * balance.cmod("spawn_mult", 1));
  }
  radius() {
    return this.param("player_radius") * (1 + 0.12 * Math.max(0, state.mass.log10()));
  }

  down(button) {
    if (button === 0) this.holding = true;
    else if (button === 2) this.drifting = true;
  }
  move() {
    // On touch screens one finger both charges and steers.
    if (input.touch && this.holding) this.drifting = true;
  }
  up(button) {
    if (button === 0) {
      this.holding = false;
      this.release();
      if (input.touch) this.drifting = false;
    } else if (button === 2) this.drifting = false;
  }
  cancel() {
    this.holding = this.drifting = false;
  }
  key(code, isDown) {
    if (code === "Space" && !isDown) this.release();
  }

  release() {
    if (this.charge < this.param("min_pulse_charge")) return;
    const r = this.clingRadius() * (0.35 + 0.65 * (this.charge / 100));
    this.charge = 0;
    const { x, y } = this.player;
    let caught = 0;
    for (const m of this.motes)
      if ((m.x - x) ** 2 + (m.y - y) ** 2 <= r * r) {
        m.st = PULSE;
        caught++;
      }
    this.pulses.push({ t: 0, max: r });
    bus.emit("sfx", "launch", 1.6 + rand(0, 0.2));
    if (!caught) bus.emit("shake", 1.5);
  }
  charging() {
    return this.holding || this.botCharge || input.keys.has("Space");
  }

  update(dt) {
    this.time += dt;
    if (this.charging()) this.charge = Math.min(100, this.charge + this.param("charge_rate") * state.effect("charge_speed", 1) * dt);
    this.movePlayer(dt);
    this.updateMotes(dt);
    this.spawn(dt);
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter((p) => p.t < 0.6);
  }
  movePlayer(dt) {
    const k = (...codes) => (codes.some((c) => input.keys.has(c)) ? 1 : 0);
    let dx = k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft");
    let dy = k("KeyS", "ArrowDown") - k("KeyW", "ArrowUp");
    if (this.botDir) [dx, dy] = this.botDir;
    if (this.drifting) {
      const [mx, my] = this.rig.pointer();
      if (Math.hypot(mx - this.player.x, my - this.player.y) > 20) [dx, dy] = [mx - this.player.x, my - this.player.y];
    }
    const len = Math.hypot(dx, dy);
    const speed = state.effect("drift_speed", 1);
    if (len > 0) {
      const acc = (this.param("accel") * speed * dt) / len;
      this.vx += dx * acc;
      this.vy += dy * acc;
    }
    let damp = Math.exp(-this.param("damping") * dt);
    const v = Math.hypot(this.vx, this.vy) * damp;
    const max = this.param("max_speed") * speed;
    if (v > max) damp *= max / v;
    this.vx *= damp;
    this.vy *= damp;
    this.player.x += this.vx * dt;
    this.player.y += this.vy * dt;
  }
  updateMotes(dt) {
    const { x: px, y: py } = this.player;
    const collect = (this.radius() + this.param("collect_margin")) ** 2;
    const sr2 = this.staticRadius() ** 2;
    const bounds = this.rig.rect(320);
    const k = clamp(dt * 6, 0, 1);
    prune(this.motes, (m) => {
      const dx = px - m.x;
      const dy = py - m.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= collect) {
        this.collect(m);
        return false;
      }
      if (m.st === FREE && d2 <= sr2) m.st = STATIC;
      if (m.st !== FREE) {
        const pull = this.param(m.st === PULSE ? "pulse_pull" : "static_pull") / Math.sqrt(d2);
        m.vx = lerp(m.vx, dx * pull + this.vx, k);
        m.vy = lerp(m.vy, dy * pull + this.vy, k);
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      return m.st !== FREE || inside(bounds, m.x, m.y);
    });
  }
  collect(m) {
    const col = m.gold ? [1, 0.85, 0.3, 1] : [1, 0.75, 0.5, 1];
    this.gain(big(this.param(m.gold ? "gold_value" : "mote_value")), m.x, m.y, m.st === STATIC ? "passive" : "active", col);
    bus.emit("sfx", m.gold ? "gold" : "blip", rand(0.85, 1.35));
    bus.emit("burst", m.x, m.y, col, m.gold ? 12 : 3, m.gold ? 90 : 40);
  }
  spawn(dt) {
    const cap = this.maxMotes();
    if (this.motes.length >= cap) return;
    this.spawnAcc += dt * this.param("spawn_rate") * state.effect("mote_density", 1) * balance.cmod("spawn_mult", 1);
    while (this.spawnAcc >= 1 && this.motes.length < cap) {
      this.spawnAcc--;
      const e = edgeSpawn(this.rig.rect(), 20, 0.7);
      const sp = rand(12, this.param("mote_speed"));
      this.add(e.x, e.y, e.dx * sp, e.dy * sp);
    }
  }
  add(x, y, vx, vy) {
    const gold = Math.random() < this.param("gold_chance") + state.effect("gold_chance");
    this.motes.push({ x, y, vx, vy, gold, st: FREE });
  }

  offlineRate() {
    const sr = this.staticRadius();
    return sr > 0 ? big(this.param("offline_per_px") * sr * state.effect("mote_density", 1)) : ZERO;
  }
  resource() {
    const how = input.touch ? "hold and steer, let go to pulse" : "hold Click / Space, release to pulse";
    return { value: this.charge, max: 100, warn: [], color: [1, 0.75, 0.35], text: `Charge  ${Math.floor(this.charge)}%   (${how})` };
  }
  hint() {
    if (this.time > 12) return "";
    return input.touch ? "Touch and hold to drift toward your finger." : "Drift with WASD, the arrow keys or the right mouse button.";
  }

  bot() {
    const { x, y } = this.player;
    let best = null;
    let bestD = Infinity;
    for (const m of this.motes) {
      const d = (m.x - x) ** 2 + (m.y - y) ** 2;
      if (m.st === FREE && d < bestD) [best, bestD] = [m, d];
    }
    this.botDir = best && [best.x - x, best.y - y];
    this.botCharge = this.charge < 80;
    if (!this.botCharge) this.release();
  }

  draw(r) {
    const amber = this.data.color;
    const mote = [1, 0.72, 0.45, 0.85];
    for (const m of this.motes) {
      if (m.gold) r.glow(m.x, m.y, 3.6, [1, 0.85, 0.25, 1], 2.6, 3);
      else {
        r.circle(m.x, m.y, 5, mote, 0.12);
        r.circle(m.x, m.y, 2, mote);
      }
    }
    const { x, y } = this.player;
    const sr = this.staticRadius();
    if (sr > 0) r.ring(x, y, sr, [0.6, 0.8, 1, 0.12 + 0.05 * Math.sin(this.time * 3)], 1.5);
    const body = this.radius();
    if (this.charge > 0) {
      const f = this.charge / 100;
      r.ring(x, y, this.clingRadius() * (0.35 + 0.65 * f), alpha(amber, 0.15 + 0.35 * f), 2);
      r.arc(x, y, body + 6, -TAU / 4, -TAU / 4 + TAU * f, 48, [1, 0.9, 0.6, 0.9], 2.5);
    }
    for (const p of this.pulses) r.ring(x, y, p.max * Math.min(1, p.t / 0.25), [1, 0.85, 0.55, (1 - p.t / 0.6) * 0.7], 3);
    r.glow(x, y, body, amber, 2.6, 5);
  }
}

// A point just outside a random edge of the view, with a direction roughly toward its centre.
export function edgeSpawn(v, margin, spread) {
  const side = randInt(0, 3);
  const x = side < 2 ? rand(v.x, v.x2) : side === 2 ? v.x - margin : v.x2 + margin;
  const y = side > 1 ? rand(v.y, v.y2) : side === 0 ? v.y - margin : v.y2 + margin;
  const a = Math.atan2(v.y + v.h / 2 - y, v.x + v.w / 2 - x) + rand(-spread, spread);
  return { x, y, dx: Math.cos(a), dy: Math.sin(a) };
}

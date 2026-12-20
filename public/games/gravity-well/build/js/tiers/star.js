// Tier 4: Star (fuse). The fusion rate drives output and Heat. Heavier elements multiply the
// output but need a minimum rate and mass, and run hotter. Heat 100% is a premature nova
// (failure). To move on, fuse iron for a few seconds and reach the mass goal.
import { Big, big, ZERO } from "../bignum.js";
import { balance, bus, state, input, rand, clamp, lerp, mix, alpha, lighter, darker, TAU, WHITE } from "../core.js";
import { css, prune } from "../fx.js";
import { el, setText } from "../dom.js";
import { Tier } from "./base.js";

const ELEMENTS = ["H", "He", "C", "O", "Si", "Fe"];
const FE = 5;
const COLORS = [
  [0.75, 0.88, 1, 1],
  [1, 0.95, 0.6, 1],
  [1, 0.62, 0.3, 1],
  [0.5, 0.85, 1, 1],
  [0.85, 0.7, 1, 1],
  [1, 0.5, 0.35, 1],
];
const PLANETS = [
  [0.75, 0.55, 0.4, 1],
  [0.45, 0.7, 0.9, 1],
  [0.6, 0.85, 0.6, 1],
  [0.9, 0.75, 0.5, 1],
  [0.7, 0.6, 0.9, 1],
  [0.85, 0.5, 0.45, 1],
  [0.5, 0.8, 0.8, 1],
  [0.9, 0.85, 0.7, 1],
  [0.6, 0.6, 0.75, 1],
  [0.8, 0.65, 0.85, 1],
];
const pct = (x) => Math.round(x * 100);

export class Star extends Tier {
  rate = 0.35;
  heat = 0;
  cap = FE; // heaviest element you allow
  active = 0; // element being fused
  feTime = 0;
  feDone = false;
  trend = 0;
  output = ZERO;
  floatAcc = ZERO;
  floatT = 0;
  warnT = 0;
  bits = []; // { x, y, vx, vy, life, c, gas }
  sparkAcc = 0;
  gasAcc = 0;

  enter() {
    this.rig.snap(0, 0);
    const s = state.local(4);
    this.rate = clamp(Number(s.rate ?? 0.35), 0, 1);
    this.heat = clamp(Number(s.heat) || 0, 0, 60); // never come back to an instant nova
    this.cap = clamp(Math.trunc(s.cap ?? FE), 0, FE);
    this.feTime = Number(s.fe_time) || 0;
    this.feDone = !!s.fe_done;
    this.pickActive();
  }
  snapshot() {
    return { rate: this.rate, heat: this.heat, cap: this.cap, fe_time: this.feTime, fe_done: this.feDone };
  }

  minRate(k) {
    return k > 0 ? Math.max(0, this.param("elem_min_rate")[k] - state.effect("t4_shell_burning")) : 0;
  }
  // Uses current mass: after a nova the heavier elements must be earned again.
  massOk(k) {
    return k === 0 || state.mass.log10() >= this.param("elem_gate_log10")[k];
  }
  canFuse(k, rate) {
    return this.massOk(k) && rate + 0.0001 >= this.minRate(k);
  }
  cooling() {
    return this.param("cooling") * (1 + state.effect("t4_cooling"));
  }
  heatFactor(k) {
    return this.param("heat_k") * this.param("elem_heat")[k] * state.effect("t4_convection", 1) * balance.cmod("heat_mult", 1);
  }
  heatDelta(rate, k, heat) {
    return rate * rate * this.heatFactor(k) - this.cooling() * (this.param("cool_floor") + heat / 100);
  }
  // Highest rate that settles at or below this heat.
  safeRate(k, heat = 100) {
    return clamp(Math.sqrt((this.cooling() * (this.param("cool_floor") + heat / 100)) / Math.max(this.heatFactor(k), 1e-4)), 0, 1);
  }
  planets() {
    return Math.floor(state.effect("t4_tithe") + 0.001);
  }
  tithe() {
    return this.planets() * this.param("tithe_per_planet");
  }
  fusion(rate, k) {
    const mult = state.effect("t4_core_pressure", 1) * state.effect("t4_element_eff", 1) * balance.cmod("fusion_mult", 1);
    return rate > 0 ? big(this.param("fusion_base")).times(rate * this.param("elem_mult")[k] * mult) : ZERO;
  }
  wind() {
    const e = state.effect("t4_stellar_wind", 1);
    return e > 1 ? big(this.param("wind_base")).times((e - 1) / 0.12) : ZERO;
  }
  radius() {
    const orders = state.mass.isZero() ? 0 : Math.max(0, state.mass.log10() - balance.startLog10(4));
    return this.param("star_radius") + this.param("star_growth") * Math.min(orders, 14);
  }
  pickActive() {
    let a = 0;
    for (let k = this.cap; k > 0 && !a; k--) if (this.canFuse(k, this.rate)) a = k;
    if (a > this.active) bus.emit("sfx", "capture", 0.8 + 0.1 * a);
    this.active = a;
  }

  tick(dt) {
    if (this.failed) return;
    this.pickActive();
    this.trend = this.heatDelta(this.rate, this.active, this.heat);
    this.heat = clamp(this.heat + this.trend * dt, 0, 100);
    if (this.heat >= 100) {
      this.failed = true;
      bus.emit("sfx", "nova", 1);
      bus.emit("burst", 0, 0, [1, 0.85, 0.5, 1], 250, 700);
      bus.emit("burst", 0, 0, [1, 0.35, 0.2, 1], 150, 450);
      bus.emit("shake", 14);
      bus.emit("tierFailed", 4, "Premature nova!");
      return;
    }
    this.output = this.fusion(this.rate, this.active);
    this.floatAcc = this.floatAcc
      .add(state.addMass(this.output.times(dt * (1 + this.tithe())), "active"))
      .add(state.addMass(this.wind().times(dt), "passive"));
    if (this.active === FE && !this.feDone) {
      this.feTime += dt;
      if (this.feTime >= this.param("fe_seconds")) {
        this.feDone = true;
        bus.emit("sfx", "evolve", 1.4);
        bus.emit("burst", 0, 0, [1, 0.55, 0.35, 1], 80, 360);
        bus.emit("toast", `Iron produced! Evolve at ${balance.threshold(4)} mass.`);
        bus.emit("shake", 4);
      }
    }
  }

  offlineRate() {
    // Fuse at a rate that can't overheat.
    let k = this.active;
    let rate = Math.min(this.rate, this.safeRate(k, 85));
    if (!this.canFuse(k, rate)) {
      k = 0;
      rate = Math.min(this.rate, this.safeRate(0, 85));
    }
    return this.fusion(rate, k).times(1 + this.tithe()).add(this.wind());
  }
  ready() {
    return this.feDone && super.ready();
  }
  goal() {
    if (this.feDone) return "";
    if (!this.massOk(FE)) return `Produce iron (Fe)  -  unlocks at ${Big.fromLog10(this.param("elem_gate_log10")[FE])}`;
    return `Produce iron (Fe)  -  ${Math.floor(this.feTime)} / ${this.param("fe_seconds")} s`;
  }
  resource() {
    const sign = this.trend > 0.05 ? "+" : this.trend < -0.05 ? "-" : "=";
    const text = `Heat  ${Math.floor(this.heat)}%  (${sign}${Math.abs(this.trend).toFixed(1)}/s)   fusing ${ELEMENTS[this.active]} at ${pct(this.rate)}%`;
    return { value: this.heat, max: 100, warn: [0.7, 0.9], high: true, color: [1, 0.8, 0.35], text };
  }

  setRate(r) {
    this.rate = clamp(r, 0, 1);
    if (this.ui) this.ui.slider.value = pct(this.rate);
  }
  key(code, isDown, repeat) {
    if (!isDown) return;
    if (code === "KeyW" || code === "ArrowUp") this.setRate(this.rate + 0.05);
    else if (code === "KeyS" || code === "ArrowDown") this.setRate(this.rate - 0.05);
    else if (/^(Digit|Numpad)[1-6]$/.test(code) && !repeat) this.cap = Number(code.at(-1)) - 1;
  }
  buildPanel(root) {
    root.style.setProperty("--edge", "rgba(255,204,115,.35)");
    const title = el("h2", "", root, "Fusion");
    title.style.color = "#ffd980";
    const rate = el("label", "rate", root);
    const rateText = el("span", "", rate);
    const slider = el("input", "", rate);
    Object.assign(slider, { type: "range", min: 0, max: 100, step: 1, value: pct(this.rate) });
    slider.addEventListener("input", () => (this.rate = slider.value / 100));
    el("p", "dim ladder-title", root, input.touch ? "Element ladder" : "Element ladder  (keys 1-6)");
    const ladder = el("div", "ladder", root);
    const rows = ELEMENTS.map((name, k) => {
      const b = el("button", "", ladder);
      b.style.order = FE - k;
      b.addEventListener("click", () => (this.cap = k));
      const parts = [el("b", "", b), el("span", "", b, `×${this.param("elem_mult")[k]}`), el("span", "heat", b, `heat ×${this.param("elem_heat")[k].toFixed(1)}`), el("span", "req", b)];
      return { b, name: parts[0], req: parts[3] };
    });
    const info = el("p", "info", root);
    const iron = el("p", "iron", root);
    el("p", "dim tip", root, (input.touch ? "" : "W/S or slider: rate.  ") + "Hot = more output.\nHeat 100% = premature nova!");
    this.ui = { rateText, slider, rows, info, iron };
  }
  updatePanel() {
    const ui = this.ui;
    setText(ui.rateText, `Fusion rate  ${pct(this.rate)}%   (safe ≤ ${Math.floor(this.safeRate(this.active) * 100)}%)`);
    ui.rows.forEach(({ b, name, req }, k) => {
      const ok = this.massOk(k);
      const on = k === this.active;
      setText(name, (on ? "▶ " : k === this.cap ? "• " : "") + ELEMENTS[k]);
      setText(req, !ok ? `needs ${Big.fromLog10(this.param("elem_gate_log10")[k])}` : k ? `rate ≥ ${pct(this.minRate(k))}%` : "");
      b.disabled = !ok;
      const c = on ? css(COLORS[k]) : k > this.cap ? "rgba(255,255,255,.4)" : css(mix(COLORS[k], [0.7, 0.7, 0.7, 1], 0.45));
      if (b.style.color !== c) b.style.color = c;
    });
    const lines = [`Output  ${this.output.times((1 + this.tithe()) * state.incomeMult())} /s`];
    if (this.planets()) lines.push(`Planetary tithe  +${pct(this.tithe())}%`);
    if (!this.wind().isZero()) lines.push(`Stellar wind  ${this.wind().times(state.incomeMult("passive"))} /s`);
    lines.push(`Cooling  ${(this.cooling() * (this.param("cool_floor") + this.heat / 100)).toFixed(1)} /s`);
    setText(ui.info, lines.join("\n"));
    setText(ui.iron, this.feDone ? "Iron produced ✓" : `Iron: ${this.feTime.toFixed(1)} / ${this.param("fe_seconds")} s at the Fe stage`);
    ui.iron.style.color = this.feDone ? "#99ff99" : "#ff9973";
  }

  update(dt) {
    this.time += dt;
    if (this.heat > 90 && !this.failed) {
      this.warnT -= dt;
      if (this.warnT <= 0) {
        this.warnT = 0.6;
        bus.emit("shake", 2.5);
        bus.emit("sfx", "blip", 0.5);
      }
    }
    this.floatT += dt;
    if (this.floatT >= 1) {
      this.floatT = 0;
      const a = rand(0, TAU);
      const r = this.radius() * 1.1;
      if (!this.floatAcc.isZero()) bus.emit("float", Math.cos(a) * r, Math.sin(a) * r, "+" + this.floatAcc, mix(COLORS[this.active], WHITE, 0.4));
      this.floatAcc = ZERO;
    }
    this.updateBits(dt);
  }
  updateBits(dt) {
    const r = this.radius();
    // Sparks leave the surface, more and faster at higher rates.
    this.sparkAcc += dt * (4 + 40 * this.rate * this.rate);
    for (; this.sparkAcc >= 1; this.sparkAcc--) {
      const a = rand(0, TAU);
      const b = a + rand(-0.4, 0.4);
      const v = rand(30, 90 + 140 * this.rate);
      const c = this.heat > 70 && Math.random() < 0.5 ? [1, 0.4, 0.2, 1] : COLORS[this.active];
      this.addBit({ x: Math.cos(a) * r * 1.02, y: Math.sin(a) * r * 1.02, vx: Math.cos(b) * v, vy: Math.sin(b) * v, life: rand(0.8, 2), c });
    }
    // Stellar Wind: gas drifting in from the edges.
    const wind = state.effect("t4_stellar_wind", 1);
    if (wind > 1) {
      this.gasAcc += dt * Math.min(30, 4 + (2 * Math.log(wind)) / Math.log(1.12));
      const v = this.rig.rect();
      const far = Math.max(v.w, v.h) * 0.55;
      for (; this.gasAcc >= 1; this.gasAcc--) {
        const a = rand(0, TAU);
        const b = a + Math.PI + 0.5;
        const sp = rand(60, 110);
        this.addBit({ x: Math.cos(a) * far, y: Math.sin(a) * far, vx: Math.cos(b) * sp, vy: Math.sin(b) * sp, life: 14, c: [0.6, 0.75, 1, 0.6], gas: true });
      }
    }
    const drag = Math.exp(-0.9 * dt);
    prune(this.bits, (b) => {
      b.life -= dt;
      const d = Math.hypot(b.x, b.y);
      if (b.life <= 0 || (b.gas && d < r * 0.9)) return false;
      if (b.gas) {
        b.vx = lerp(b.vx, (-b.x / d) * 120, dt * 0.6);
        b.vy = lerp(b.vy, (-b.y / d) * 120, dt * 0.6);
      } else {
        b.vx *= drag;
        b.vy *= drag;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      return true;
    });
  }
  addBit(b) {
    if (this.bits.length < 500) this.bits.push(b);
  }

  orbit(i) {
    return this.radius() * 1.9 + 46 * i;
  }
  drawPlanets(r, front) {
    const tilt = this.param("orbit_tilt");
    for (let i = 0; i < 2 + this.planets(); i++) {
      const a = (this.time * 0.9) / Math.pow(1 + 0.45 * i, 1.5) + i * 2.399;
      const x = Math.cos(a) * this.orbit(i);
      const y = Math.sin(a) * this.orbit(i) * tilt;
      if (y >= 0 !== front) continue;
      const pr = 5 + ((i * 7) % 5);
      const c = PLANETS[i % PLANETS.length];
      const d = Math.hypot(x, y);
      const lx = (-x / d) * pr;
      const ly = (-y / d) * pr;
      r.circle(x, y, pr * 1.8, c, 0.08);
      r.circle(x, y, pr, darker(c, 0.55));
      r.circle(x + lx * 0.3, y + ly * 0.3, pr * 0.72, c);
      r.circle(x + lx * 0.5, y + ly * 0.5, pr * 0.3, lighter(c, 0.4));
      if (i >= 2) {
        // Tithing planets send mass to the star.
        const t = (this.time * 0.7 + i * 0.37) % 1;
        r.circle(x * (1 - t), y * (1 - t), 1.8, [1, 0.85, 0.5, 0.7 * (1 - t)]);
      }
    }
  }
  draw(r) {
    const rad = this.radius();
    const tilt = this.param("orbit_tilt");
    for (let i = 0; i < 2 + this.planets(); i++) {
      r.m = [1, 0, 0, tilt, 0, 0];
      r.ring(0, 0, this.orbit(i), [1, 0.9, 0.7, i < 2 ? 0.06 : 0.12], 1);
      r.m = null;
    }
    this.drawPlanets(r, false);
    for (const b of this.bits) r.circle(b.x, b.y, b.gas ? 2.6 : 2, b.c, b.c[3] * (b.gas ? 0.6 * Math.min(1, b.life) : clamp(b.life, 0, 1)));
    // Solid base, so planets behind don't show through the glow.
    r.circle(0, 0, rad * 0.99, [0.35, 0.18, 0.05, 1]);
    const half = rad * this.param("corona_extent");
    const pulse = this.heat > 90 ? 0.5 + 0.5 * Math.sin(this.time * 22) : this.heat > 70 ? 0.25 + 0.25 * Math.sin(this.time * 9) : 0;
    r.effect("star", -half, -half, half * 2, half * 2, {
      time: this.time,
      star_r: rad / half,
      heat: this.heat / 100,
      activity: this.rate,
      pulse,
      limb_color: mix(COLORS[this.active], [1, 0.72, 0.28, 1], 0.55),
    });
    this.drawPlanets(r, true);
    if (this.heat > 70) {
      const a = (this.heat - 70) / 30;
      r.ring(0, 0, rad * (1.25 + 0.05 * Math.sin(this.time * 12)), alpha([1, 0.3, 0.15], 0.25 + 0.45 * a), 2 + 3 * a);
    }
  }

  // Runs the best element that settles around 85% heat, and pulses into iron when cool enough.
  bot() {
    let best = [0, 0, 0]; // output, element, rate
    for (let k = 0; k <= FE; k++) {
      const rate = this.safeRate(k, 85);
      const out = rate * this.param("elem_mult")[k];
      if (this.canFuse(k, rate) && out > best[0]) best = [out, k, rate];
    }
    this.cap = FE;
    this.setRate(Math.floor(best[2] * (this.heat > 92 ? 0.6 : 1) * 100) / 100);
    const fe = this.minRate(FE);
    if (best[1] < FE && !this.feDone && this.massOk(FE) && this.heat < 55 && this.heatDelta(fe, FE, this.heat) * 8 + this.heat < 97) this.setRate(fe);
  }
}

// Tier 5: Black Hole (consume). Click star systems inside your reach to pull them in. They fill
// the accretion disk, which pays out a share of itself every second. Spin builds up as you eat
// and widens your reach. Overfilling the disk fires a quasar jet: 30 s of income is lost.
// The hole keeps its own mass, which spending never lowers, so upgrades can't shrink the disk.
import { Big, ZERO } from "../bignum.js";
import { balance, bus, state, view, input, rand, randInt, clamp, lerp, smoothstep, mix, alpha, TAU, WHITE } from "../core.js";
import { css, prune } from "../fx.js";
import { el, setText } from "../dom.js";
import { Tier } from "./base.js";

const FREE = 0;
const EATING = 1;
const RETURN = 2;
const STAR_COLORS = [
  [0.45, [1, 0.92, 0.7, 1]],
  [0.7, [0.7, 0.85, 1, 1]],
  [0.88, [1, 0.65, 0.4, 1]],
  [1, [1, 0.5, 0.45, 1]],
];

export class BlackHole extends Tier {
  spin = 0;
  disk = ZERO;
  hole = ZERO;
  jet = 0;
  jetFlash = 0;
  systems = []; // { homeX, homeY, x, y, frac, col, planets, seed, st, t, amount, ang, dist, shown }
  streams = []; // { a, r, c }
  spawnAcc = 0;
  warned = false;
  floatT = 0;
  floatAcc = ZERO;
  stripping = ZERO; // per second
  payout = ZERO; // per second

  enter() {
    this.rig.snap(0, 0);
    this.rig.userZoomMax = 1; // zooming out only, so systems stay on screen
    const s = state.local(5);
    this.spin = clamp(Number(s.spin) || 0, 0, 100);
    this.jet = Math.max(0, Number(s.jet_t) || 0);
    this.hole = Big.max(Big.from(s.hole), state.mass);
    const cap = this.capacity();
    // A fresh hole starts with some gas; a restored one never with an overfull disk.
    this.disk = "spin" in s ? Big.from(s.disk) : cap.times(this.param("start_disk_fill"));
    if (this.disk.gt(cap.times(0.8))) this.disk = cap.times(0.8);
    for (let i = this.maxSystems(); i > 0; i--) this.spawn();
  }
  snapshot() {
    return { spin: this.spin, disk: this.disk, jet_t: this.jet, hole: this.hole };
  }

  ref() {
    return Big.max(state.mass, this.hole);
  }
  orders() {
    return this.ref().isZero() ? 0 : Math.max(0, this.ref().log10() - balance.startLog10(5));
  }
  horizon() {
    return this.param("horizon_base") + this.param("horizon_growth") * Math.min(this.orders(), 30);
  }
  outer() {
    return this.horizon() * this.param("disk_outer_mult");
  }
  reach() {
    const base = this.param("reach_base") + this.horizon() * this.param("reach_horizon_mult");
    return base * (1 + this.param("spin_reach") * this.spin) * (1 + state.effect("t5_horizon_reach")) * balance.cmod("radius_mult", 1);
  }
  capacity() {
    return this.ref().times(this.param("disk_cap_frac") * (1 + state.effect("t5_disk_capacity")));
  }
  payoutRate() {
    return this.param("payout_rate") * (1 + state.effect("t5_viscosity")) * (1 + this.param("spin_payout") * this.spin);
  }
  // Share of the payout lost late in the tier.
  evaporation() {
    const span = Math.max(1, balance.thresholdLog10(5) - balance.startLog10(5));
    return this.param("evap_max") * Math.pow(clamp(this.orders() / span, 0, 1), 1.5) * state.effect("t5_hawking_shield", 1);
  }
  consumeTime() {
    return this.param("consume_time") / (1 + state.effect("t5_accretion_rate"));
  }
  maxSystems() {
    return Math.max(3, Math.floor(this.param("max_systems") * balance.cmod("spawn_mult", 1)));
  }
  share(amount) {
    const cap = this.capacity();
    return cap.isZero() ? 0 : amount.div(cap).toNumber();
  }
  fill() {
    return this.share(this.disk);
  }
  // Fill once everything on its way in has arrived.
  projected() {
    return this.share(this.systems.reduce((sum, s) => (s.st === EATING ? sum.add(s.amount.times(1 - s.t)) : sum), this.disk));
  }

  // --- systems
  spawn() {
    const zoom = Math.max(this.rig.current() / Math.max(this.rig.userZoom, 0.01), 0.01);
    const w = view.w / zoom;
    let h = view.h / zoom;
    if (view.narrow) h = Math.min(h, this.reach() * 2.6); // tall screens: keep them near the reach ring
    const hor = this.horizon();
    const outer = this.outer();
    for (let tries = 0; tries < 30; tries++) {
      const x = view.narrow ? rand(-0.42, 0.42) * w : rand(-0.42, 0.2) * w;
      const y = rand(-0.38, 0.34) * h;
      if (!view.narrow && x < -0.26 * w && y < -0.08 * h) continue; // under the panel
      if ((x / (outer * 1.15)) ** 2 + (y / (outer * 0.26 + hor * 2.2)) ** 2 < 1 || Math.hypot(x, y) < hor * 3.2) continue;
      if (this.systems.some((s) => Math.hypot(s.homeX - x, s.homeY - y) < 70)) continue;
      const hue = Math.random();
      this.systems.push({
        homeX: x,
        homeY: y,
        x,
        y,
        frac: rand(this.param("sys_frac_min"), this.param("sys_frac_max")),
        col: STAR_COLORS.find(([top]) => hue < top)[1],
        planets: randInt(1, 4),
        seed: rand(0, 100),
        st: FREE,
        t: 0,
        amount: ZERO,
        ang: 0,
        dist: 0,
        shown: 0,
      });
      return;
    }
  }
  size(s) {
    return 4 + 120 * s.frac;
  }
  inReach(s) {
    return Math.hypot(s.x, s.y) <= this.reach();
  }
  consume(s) {
    if (this.jet > 0) {
      bus.emit("float", s.x, s.y, "Jet active!", [1, 0.4, 0.4, 1]);
      return;
    }
    Object.assign(s, { st: EATING, t: 0, amount: this.ref().times(s.frac), ang: Math.atan2(s.y, s.x), dist: Math.hypot(s.x, s.y) });
    bus.emit("sfx", "capture", rand(0.8, 1));
    bus.emit("burst", s.x, s.y, [1, 0.75, 0.45, 1], 16, 90);
    if (this.projected() > 0.85) bus.emit("float", 0, -this.horizon() * 2, "Disk nearly full!", [1, 0.5, 0.3, 1]);
  }
  systemAt(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const s of this.systems) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (s.st === FREE && d < this.size(s) + 22 * view.ts && d < bestD) [best, bestD] = [s, d];
    }
    return best;
  }
  down(button) {
    if (button !== 0) return;
    const [x, y] = this.rig.pointer();
    const s = this.systemAt(x, y);
    if (!s) return;
    if (this.inReach(s)) this.consume(s);
    else {
      bus.emit("float", x, y, "Out of reach", [0.7, 0.7, 0.8, 1]);
      bus.emit("sfx", "blip", 0.5);
    }
  }
  key(code, isDown, repeat) {
    if (code === "Space" && isDown && !repeat) this.consumeBest();
  }
  consumeBest(ok = () => true) {
    let best = null;
    for (const s of this.systems) if (s.st === FREE && this.inReach(s) && s.frac > (best?.frac ?? 0) && ok(s)) best = s;
    if (best) this.consume(best);
  }

  tick(dt) {
    const cap = this.capacity();
    const ref = this.ref();
    const step = dt / this.consumeTime();
    let inflow = ZERO;
    let stripped = ZERO;
    for (const s of this.systems) {
      if (s.st === EATING) {
        const k = Math.min(step, 1 - s.t);
        inflow = inflow.add(s.amount.times(k));
        s.t += k;
      } else if (s.st === RETURN) {
        s.t -= dt / 1.5;
        if (s.t <= 0) Object.assign(s, { t: 0, st: FREE, x: s.homeX, y: s.homeY });
      }
    }
    // Tidal Stripping: free systems in reach slowly lose mass to the disk.
    const strip = state.effect("t5_tidal_stripping");
    if (strip > 0 && this.jet <= 0 && this.projected() < 0.85)
      for (const s of this.systems)
        if (s.st === FREE && this.inReach(s)) {
          const df = s.frac * strip * dt;
          s.frac -= df;
          stripped = stripped.add(ref.times(df));
        }
    this.stripping = stripped.times(1 / dt);
    this.disk = this.disk.add(inflow).add(stripped);
    if (!inflow.isZero()) {
      const gain = this.param("spin_gain") * (1 + state.effect("t5_spin_eff"));
      this.spin = Math.min(100, this.spin + inflow.div(ref).toNumber() * gain);
    }
    this.spin = Math.max(0, this.spin - this.spin * this.param("spin_decay") * dt);

    this.systems = this.systems.filter((s) => {
      if (s.st === EATING && s.t >= 0.999) {
        bus.emit("float", rand(-30, 30), -this.horizon() * 1.6, `+${s.amount.times(state.incomeMult())} disk`, [1, 0.65, 0.3, 1]);
        bus.emit("sfx", "capture", 0.6);
        bus.emit("shake", 1.5);
        return false;
      }
      return s.st !== FREE || s.frac >= this.param("sys_frac_min") * 0.15; // fully stripped
    });

    if (this.disk.gt(cap) && this.jet <= 0) this.quasar(cap);
    const pay = this.disk.times(Math.min(1, this.payoutRate() * dt));
    this.disk = this.disk.sub(pay);
    if (this.disk.isNeg()) this.disk = ZERO;
    if (this.jet > 0) {
      this.jet = Math.max(0, this.jet - dt);
      this.payout = ZERO;
      if (this.jet <= 0) bus.emit("toast", "Quasar jet subsided - income restored");
    } else {
      const net = pay.times(1 - this.evaporation());
      this.payout = net.times(1 / dt);
      const got = state.addMass(net, "active");
      this.hole = this.hole.add(got);
      this.floatAcc = this.floatAcc.add(got);
    }
    const p = this.projected();
    if (p >= 0.85 && !this.warned && this.jet <= 0) {
      this.warned = true;
      bus.emit("toast", "Accretion disk near capacity! Overfilling fires a quasar jet.");
      bus.emit("sfx", "blip", 0.45);
    } else if (p < 0.7) this.warned = false;

    this.spawnAcc += dt;
    if (this.spawnAcc >= this.param("spawn_interval")) {
      this.spawnAcc = 0;
      if (this.systems.length < this.maxSystems()) this.spawn();
    }
  }
  quasar(cap) {
    this.jet = this.param("jet_seconds");
    this.disk = cap.times(this.param("jet_vent_to"));
    this.jetFlash = 1;
    this.warned = false;
    // Systems on their way in are flung back out, partly eaten.
    for (const s of this.systems)
      if (s.st === EATING) {
        s.frac *= 1 - s.t;
        s.st = RETURN;
      }
    bus.emit("sfx", "quasar", 1);
    bus.emit("burst", 0, 0, [0.8, 0.7, 1, 1], 200, 600);
    bus.emit("shake", 12);
    bus.emit("toast", `QUASAR JET! The next ${this.jet} s of income is blasted away.`);
  }

  offlineRate() {
    return this.stripping.times(1 - this.evaporation());
  }
  resource() {
    const disk = Math.floor(this.projected() * 100);
    const spin = Math.floor(this.spin);
    let text = `Spin  ${spin}%   reach ${Math.floor(this.reach())}   disk ${disk}%`;
    if (this.jet > 0) text = `!! QUASAR JET  ${Math.ceil(this.jet)}s  -  income lost   (spin ${spin}%)`;
    else if (disk >= 85) text = `!! DISK ${disk}% - overfill = quasar jet   (spin ${spin}%)`;
    return { value: this.spin, max: 100, warn: [], color: [0.7, 0.45, 1], text };
  }

  buildPanel(root) {
    root.style.setProperty("--edge", "rgba(166,115,255,.35)");
    el("h2", "", root, "Singularity").style.color = "#c799ff";
    const meter = el("div", "meter", root);
    const meterText = el("span", "", meter);
    const bar = el("div", "meter-bar", meter);
    const inbound = el("i", "inbound", bar);
    const fill = el("i", "", bar);
    const info = el("p", "info", root);
    const how = input.touch ? "Tap a star system inside the ring\nto consume it." : "Click a star system inside the ring\nto consume it (Space: biggest in reach).";
    el("p", "dim tip", root, how + "\nDon't overfill the disk!");
    this.ui = { meterText, inbound, fill, info };
  }
  updatePanel() {
    const ui = this.ui;
    const f = clamp(this.fill(), 0, 1);
    const p = clamp(this.projected(), 0, 1.2);
    const danger = p >= 0.85 && this.jet <= 0;
    let text = `Accretion disk  ${Math.floor(f * 100)}%`;
    if (p > f + 0.005) text += `   (+${Math.floor((p - f) * 100)}% inbound)`;
    if (danger) text = `!! ${text}`;
    if (this.jet > 0) text = `QUASAR JET: income lost for ${Math.ceil(this.jet)} s`;
    setText(ui.meterText, text);
    const c = this.jet > 0 ? "#b380ff" : danger ? (this.time % 0.5 < 0.3 ? "#ff4d33" : "#ff8c33") : "#ff9933";
    ui.meterText.style.color = c;
    ui.fill.style.cssText = `width:${f * 100}%;background:${c}`;
    ui.inbound.style.cssText = `width:${Math.min(p, 1) * 100}%;color:${c}`;
    const lines = [
      `Event horizon  ${Math.floor(this.horizon())} px`,
      `Reach  ${Math.floor(this.reach())} px  (spin +${Math.floor(this.param("spin_reach") * this.spin * 100)}%)`,
      `Disk payout  ${this.payout.times(state.incomeMult())} /s`,
    ];
    if (!this.stripping.isZero()) lines.push(`Tidal stripping  ${this.stripping} /s`);
    lines.push(`Payout rate  ${(this.payoutRate() * 100).toFixed(1)}% of disk /s`);
    if (this.evaporation() > 0.005) lines.push(`Hawking evaporation  -${Math.floor(this.evaporation() * 100)}%`);
    setText(ui.info, lines.join("\n"));
  }

  update(dt) {
    this.time += dt;
    this.jetFlash = Math.max(0, this.jetFlash - dt * 1.5);
    const tilt = this.param("disk_tilt");
    const hor = this.horizon();
    for (const s of this.systems) {
      if (s.st === FREE) {
        s.x = s.homeX + Math.sin(this.time * 0.3 + s.seed) * 4;
        s.y = s.homeY + Math.cos(this.time * 0.23 + s.seed * 1.3) * 4;
        s.shown = Math.min(1, s.shown + dt * 1.5);
        continue;
      }
      // Spiral into the disk.
      const e = s.t * s.t * (3 - 2 * s.t);
      const d = lerp(s.dist, hor * 1.3, e);
      const a = s.ang - e * 2.6;
      s.x = Math.cos(a) * d;
      s.y = Math.sin(a) * d * lerp(1, tilt, e);
      if (s.st === EATING && this.streams.length < 600 && Math.random() < dt * 30)
        this.streams.push({ a: Math.atan2(s.y, s.x) + rand(-0.05, 0.05), r: Math.hypot(s.x, s.y) + rand(-6, 6), c: mix(s.col, [1, 0.6, 0.25, 1], 0.4) });
    }
    const inner = hor * this.param("disk_inner_mult");
    prune(this.streams, (p) => {
      p.a -= (1.8 * Math.pow(inner / Math.max(p.r, inner * 0.5), 1.2) + 0.25) * dt;
      p.r -= (40 + 0.35 * p.r) * dt;
      return p.r >= hor * 1.05;
    });
    this.floatT += dt;
    if (this.floatT >= 1) {
      this.floatT = 0;
      const a = rand(Math.PI * 0.15, Math.PI * 0.85);
      if (!this.floatAcc.isZero())
        bus.emit("float", Math.cos(a) * this.outer() * 0.6, Math.sin(a) * this.outer() * 0.15, "+" + this.floatAcc, [1, 0.8, 0.5, 1]);
      this.floatAcc = ZERO;
    }
  }

  draw(r) {
    const reach = this.reach();
    const hor = this.horizon();
    const outer = this.outer();
    for (let k = 0; k < 96; k += 2) {
      const a = (TAU * k) / 96 + this.time * 0.03;
      r.arc(0, 0, reach, a, a + TAU / 96, 3, [0.7, 0.5, 1, 0.22], 1.5);
    }
    const hovered = input.touch ? null : this.systemAt(...this.rig.pointer());
    for (const s of this.systems) {
      const free = s.st === FREE;
      const shown = free ? s.shown : 1;
      const size = this.size(s) * shown * (s.st === EATING ? 1 - 0.75 * s.t : 1);
      const near = free && this.inReach(s);
      const a = (near || !free ? 1 : 0.55) * shown;
      for (let k = 0; k < s.planets; k++) {
        const orb = size * (2 + 1.1 * k);
        r.arc(s.x, s.y, orb, 0, TAU, 32, [1, 1, 1, 0.06 * a], 1);
        const pa = (this.time * 0.8) / (k + 1) + s.seed + k * 1.7;
        r.circle(s.x + Math.cos(pa) * orb, s.y + Math.sin(pa) * orb, 1.6, [0.8, 0.85, 1, 0.7 * a]);
      }
      r.glow(s.x, s.y, size * 0.55, alpha(s.col, a), 2.8, 4);
      if (s === hovered) r.ring(s.x, s.y, size * 2.6 + 6 + 2 * Math.sin(this.time * 6), near ? [0.75, 0.55, 1, 0.8] : [1, 0.4, 0.4, 0.6], 1.5, 32);
      else if (near) r.ring(s.x, s.y, size * 2.6 + 6, [0.7, 0.5, 1, 0.18], 1, 32);
    }

    const lens = hor * 6;
    r.effect("lens", -lens, -lens, lens * 2, lens * 2, { einstein: (hor * 1.55) / lens, shadow: (hor * 0.98) / lens });
    const half = [outer * 1.05, Math.max(outer * 0.4, hor * 2.2)];
    const hot = this.projected() >= 0.85 && this.jet <= 0 ? [1, 0.75 + 0.2 * Math.sin(this.time * 10), 0.55] : [1, 0.93, 0.75];
    const disk = (layer) =>
      r.effect("disk", -half[0], -half[1], half[0] * 2, half[1] * 2, {
        layer,
        time: this.time,
        half_size: half,
        inner_r: hor * this.param("disk_inner_mult"),
        outer_r: outer,
        horizon_r: hor,
        tilt: this.param("disk_tilt"),
        fill_level: this.jet > 0 ? 0.1 : Math.max(0.15, this.fill()),
        spin: this.spin / 100,
        jet: clamp(this.jet / 4, 0, 1),
        hot_color: hot,
      });
    disk(0);
    r.circle(0, 0, hor, [0, 0, 0, 1]);
    disk(1);
    r.add = true;
    this.drawStreams(r, reach, hor, outer);
    if (this.jet > 0 || this.jetFlash > 0) this.drawJet(r, hor);
    r.add = false;
  }
  drawStreams(r, reach, hor, outer) {
    const tilt = this.param("disk_tilt");
    for (const p of this.streams) {
      const x = Math.cos(p.a) * p.r;
      const y = Math.sin(p.a) * p.r * lerp(tilt, 1, smoothstep(outer * 0.6, outer * 1.4, p.r));
      if (y < 0 && Math.hypot(x, y) < hor) continue; // behind the hole
      r.circle(x, y, 2.2, p.c, 0.55);
      r.circle(x, y, 5, p.c, 0.08);
    }
    if (state.effect("t5_tidal_stripping") > 0 && this.jet <= 0)
      for (const s of this.systems) {
        if (s.st !== FREE || Math.hypot(s.x, s.y) > reach) continue;
        const t = (this.time * 0.4 + s.seed) % 1;
        r.circle(s.x * (1 - t * 0.6), s.y * (1 - t * 0.6), 1.5, [1, 0.7, 0.4, 0.35 * (1 - t)]);
      }
  }
  drawJet(r, hor) {
    const v = this.rig.rect();
    const len = Math.max(v.w, v.h) * 0.6;
    const power = this.jet > 0 ? clamp(this.jet / 6, 0.25, 1) : this.jetFlash;
    const flick = 0.85 + 0.15 * Math.sin(this.time * 40);
    for (const dir of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const wb = hor * (0.18 + 0.22 * k) * flick;
        const wt = hor * (0.5 + 0.9 * k) * flick;
        const near = [0.9, 0.85, 1, (0.55 - 0.12 * k) * power];
        const far = [0.5, 0.35, 1, 0];
        r.quad([-wb, dir * hor * 0.6, wb, dir * hor * 0.6, wt, dir * len, -wt, dir * len], [near, near, far, far]);
      }
      for (let k = 0; k < 6; k++) {
        const t = (this.time * 1.3 + k / 6) % 1;
        r.circle(0, dir * (hor + t * len), hor * 0.25 * (1 - t) + 2, [0.85, 0.8, 1, 0.5 * power * (1 - t)]);
      }
    }
    if (this.jetFlash > 0) r.circle(0, 0, hor * (2 + 6 * (1 - this.jetFlash)), mix([0.8, 0.7, 1, 1], WHITE, 0), 0.4 * this.jetFlash);
  }

  // Keeps the disk well fed without overfilling it.
  bot() {
    if (this.jet > 0) return;
    const p = this.projected();
    if (p <= 0.6) this.consumeBest((s) => p + this.share(this.ref().times(s.frac)) < 0.8);
  }
}

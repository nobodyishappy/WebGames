// Tier 6: Supermassive (warp). Galaxies drift toward you along the cosmic web. Spend Influence on
// gravity anchors that bend their paths into each other (mergers: big payouts and more Big Bang
// points) or into you. The Big Bang unlocks at 1e100 mass or when every galaxy is gone.
import { balance, bus, state, view, input, rand, randInt, clamp, mix, alpha, TAU, WHITE } from "../core.js";
import { ZERO } from "../bignum.js";
import { FONT, inside, prune } from "../fx.js";
import { el, setText } from "../dom.js";
import { seeded } from "../galaxy-art.js";
import { Tier } from "./base.js";

const SUBSTEP = 0.05;
const BLUE = [0.32, 0.45, 1, 1];
const MAGENTA = [0.92, 0.3, 0.88, 1];
const ANCHOR = [0.45, 0.75, 1, 1];
const GLOW = 4; // picture number in the atlas

const num = (x, def = 0) => (Number.isFinite(Number(x)) ? Number(x) : def);

export class Supermassive extends Tier {
  galaxies = []; // { x, y, vx, vy, size, merges, variant, spin, spinRate, tilt, incl, hue, flash }
  anchors = []; // { x, y, life, max, age }
  influence = 0;
  total = 200;
  left = 200; // galaxies that haven't appeared yet
  spawnAcc = 0;
  seed = 1;
  bits = [];
  rings = [];
  deny = 0;
  botT = 0;

  enter() {
    this.rig.snap(0, 0);
    const spawn = balance.cmod("spawn_mult", 1);
    this.total = Math.max(1, Math.round(this.param("galaxy_budget") * spawn));
    const s = state.local(6);
    if ("left" in s) {
      this.total = num(s.total, this.total);
      this.left = clamp(Math.trunc(num(s.left)), 0, this.total);
      this.influence = num(s.inf);
      this.spawnAcc = num(s.acc);
      this.seed = num(s.seed, 1);
      for (const a of Array.isArray(s.g) ? s.g : []) {
        if (!Array.isArray(a) || a.length < 12) continue;
        const [x, y, vx, vy, size, merges, variant, spin, spinRate, tilt, incl, hue] = a.map((v) => num(v));
        this.galaxies.push({ x, y, vx, vy, size: Math.max(0.1, size), merges, variant: variant & 3, spin, spinRate, tilt, incl: clamp(incl, 0.2, 1), hue, flash: 0 });
      }
      for (const a of Array.isArray(s.a) ? s.a : [])
        if (Array.isArray(a) && a.length >= 4) this.anchors.push({ x: num(a[0]), y: num(a[1]), life: num(a[2]), max: num(a[3], 10), age: 1 });
    } else {
      this.left = this.total;
      this.influence = this.param("max_influence") * 0.6;
      this.seed = randInt(1, 4e9);
      const n = Math.min(this.left, Math.max(3, Math.floor(this.param("initial_galaxies") * spawn)));
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n + rand(0, 0.5);
        const d = rand(280, 600);
        const [x, y] = [Math.cos(a) * d, Math.sin(a) * d * 0.58];
        const v = rand(14, 24);
        const len = Math.hypot(x, y);
        this.addGalaxy(x, y, -Math.sin(a) * v - (x / len) * 3, Math.cos(a) * v - (y / len) * 3);
      }
      this.left -= n;
    }
    this.buildWeb();
  }
  snapshot() {
    const g = this.galaxies.map((g) => [g.x, g.y, g.vx, g.vy, g.size, g.merges, g.variant, g.spin, g.spinRate, g.tilt, g.incl, g.hue]);
    const a = this.anchors.map((a) => [a.x, a.y, a.life, a.max]);
    return { total: this.total, left: this.left, inf: this.influence, acc: this.spawnAcc, seed: this.seed, g, a };
  }

  density() {
    return state.effect("t6_cosmic_web", 1);
  }
  maxAnchors() {
    return this.param("base_anchors") + Math.floor(state.effect("t6_anchor_count"));
  }
  anchorRadius() {
    return this.param("anchor_radius") * Math.sqrt(state.effect("t6_anchor_strength", 1)) * balance.cmod("radius_mult", 1);
  }
  fieldCap() {
    return Math.max(4, Math.floor(this.param("field_cap") * this.density() * balance.cmod("spawn_mult", 1)));
  }
  galaxyRadius(g) {
    return this.param("galaxy_radius") * Math.sqrt(g.size);
  }
  coreRadius() {
    const orders = state.mass.isZero() ? 0 : clamp(state.mass.log10() - balance.startLog10(6), 0, 60);
    return this.param("core_radius") + this.param("core_growth") * orders;
  }
  remaining() {
    return this.left + this.galaxies.length;
  }

  ready() {
    return super.ready() || this.remaining() <= 0;
  }
  goal() {
    return `Galaxies left: ${this.remaining()} / ${this.total}   ·   merged: ${state.galaxies_merged}`;
  }
  offlineRate() {
    return state.mass.times(state.effect("t6_dark_matter_halo"));
  }
  resource() {
    const max = this.param("max_influence");
    const how = input.touch ? `tap: anchor ${this.param("anchor_cost")}` : `click: anchor ${this.param("anchor_cost")} · right-click: remove`;
    return { value: this.influence, max, warn: [], color: [0.6, 0.45, 1], text: `Influence  ${Math.floor(this.influence)} / ${max}   (${how})` };
  }
  hint() {
    return this.time < 12 ? "Place an anchor between two galaxies to pull them together.\nMergers pay best and earn extra Big Bang points." : "";
  }
  buildPanel(root) {
    root.classList.add("plain");
    this.ui = el("p", "info", root);
  }
  updatePanel() {
    setText(this.ui, `Universe   ${this.remaining()} / ${this.total} galaxies remain\nAnchors ${this.anchors.length} / ${this.maxAnchors()}   ·   Mergers ${state.galaxies_merged}`);
  }

  down(button) {
    const [x, y] = this.rig.pointer();
    if (button === 0) this.place(x, y);
    else if (button === 2) {
      let best = -1;
      let bestD = 90;
      this.anchors.forEach((a, i) => {
        const d = Math.hypot(a.x - x, a.y - y);
        if (d < bestD) [best, bestD] = [i, d];
      });
      if (best < 0) return;
      this.anchors.splice(best, 1);
      bus.emit("sfx", "blip", 0.7);
    }
  }
  place(x, y) {
    const cost = this.param("anchor_cost");
    if (this.influence < cost) {
      this.deny = 0.5;
      bus.emit("sfx", "blip", 0.45);
      return;
    }
    this.influence -= cost;
    if (this.anchors.length >= this.maxAnchors()) this.anchors.shift();
    const life = this.param("anchor_life");
    this.anchors.push({ x, y, life, max: life, age: 0 });
    this.addRing(x, y, this.anchorRadius(), 0.6, ANCHOR);
    bus.emit("sfx", "capture", 0.6);
  }

  tick(dt) {
    this.influence = Math.min(this.param("max_influence"), this.influence + this.param("influence_regen") * state.effect("t6_influence_regen", 1) * dt);
    const halo = state.effect("t6_dark_matter_halo");
    if (halo > 0) state.addMass(state.mass.times(halo * dt), "passive");
    if (this.left <= 0 || this.galaxies.length >= this.fieldCap()) return;
    const every = this.param("spawn_interval") / Math.max(0.05, this.density() * balance.cmod("spawn_mult", 1));
    // Never leave the view empty for long.
    this.spawnAcc += (dt / every) * (this.galaxies.length < 2 ? 1.5 : 1);
    if (this.spawnAcc >= 1) {
      this.spawnAcc--;
      this.left--;
      this.spawn();
    }
  }
  update(dt) {
    this.time += dt;
    const steps = clamp(Math.ceil(dt / SUBSTEP), 1, 40);
    for (let i = 0; i < steps; i++) this.simulate(dt / steps);
    this.deny = Math.max(0, this.deny - dt);
    const drag = Math.exp(-1.6 * dt);
    prune(this.bits, (p) => {
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return (p.life -= dt) > 0;
    });
    prune(this.rings, (g) => (g.t += dt) < g.dur);
  }
  fade(a) {
    return clamp(a.age / 0.35, 0, 1) * clamp(a.life / 1.5, 0, 1);
  }
  simulate(dt) {
    for (const a of this.anchors) {
      a.age += dt;
      a.life -= dt;
    }
    this.anchors = this.anchors.filter((a) => a.life > 0);
    let pull = this.param("central_pull");
    let drag = this.param("drag");
    // At the end, the last few galaxies fall in quickly instead of orbiting for minutes.
    if (this.left <= 0 && this.galaxies.length <= 3) {
      drag *= 40;
      pull *= 3;
    }
    const near = this.param("central_near");
    const vmax = this.param("max_speed");
    const apull = this.param("anchor_pull") * state.effect("t6_anchor_strength", 1);
    const arad = this.anchorRadius();
    const adrag = this.param("anchor_drag");
    const bounds = this.rig.rect(this.param("edge_margin"));
    const slow = Math.exp(-drag * dt);
    for (const g of this.galaxies) {
      const d = Math.max(Math.hypot(g.x, g.y), 1);
      const acc = pull * clamp(near / d, 0.4, 3) + (inside(bounds, g.x, g.y) ? 0 : this.param("edge_pull"));
      let ax = (-g.x / d) * acc;
      let ay = (-g.y / d) * acc;
      for (const a of this.anchors) {
        const dx = a.x - g.x;
        const dy = a.y - g.y;
        const da = Math.hypot(dx, dy);
        if (da >= arad || da <= 0.5) continue;
        const f = 1 - da / arad;
        const k = (apull * (0.35 + 0.65 * f) * this.fade(a)) / da;
        ax += dx * k;
        ay += dy * k;
        const s = Math.exp(-adrag * f * this.fade(a) * dt);
        g.vx *= s;
        g.vy *= s;
      }
      g.vx = (g.vx + ax * dt) * slow;
      g.vy = (g.vy + ay * dt) * slow;
      const v = Math.hypot(g.vx, g.vy);
      if (v > vmax) {
        g.vx *= vmax / v;
        g.vy *= vmax / v;
      }
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.spin += g.spinRate * dt;
      g.flash = Math.max(0, g.flash - dt);
    }
    this.interact(dt);
    const cr = this.coreRadius();
    for (const g of [...this.galaxies]) if (Math.hypot(g.x, g.y) < cr + this.galaxyRadius(g) * 0.2) this.consume(g);
  }
  interact(dt) {
    const range = this.param("mutual_range");
    const pull = this.param("mutual_pull") * 2 * dt;
    const list = this.galaxies;
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        const rs = this.galaxyRadius(a) + this.galaxyRadius(b);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < rs * this.param("merge_overlap")) {
          this.merge(a, b);
          return;
        }
        if (d < rs * range && d > 0.5) {
          const k = pull / d / (a.size + b.size);
          a.vx += dx * k * b.size;
          a.vy += dy * k * b.size;
          b.vx -= dx * k * a.size;
          b.vy -= dy * k * a.size;
        }
      }
  }
  merge(a, b) {
    const s = a.size + b.size;
    const avg = (key) => (a[key] * a.size + b[key] * b.size) / s;
    const large = a.size >= b.size ? a : b;
    const g = {
      ...large,
      x: avg("x"),
      y: avg("y"),
      vx: avg("vx"),
      vy: avg("vy"),
      size: s,
      merges: a.merges + b.merges + 1,
      spinRate: large.spinRate * 0.85,
      incl: clamp(large.incl + rand(-0.1, 0.15), 0.35, 1),
      hue: clamp(avg("hue") + 0.1, 0, 1),
      flash: 1.6,
    };
    state.galaxies_merged++;
    const mult = state.effect("t6_merger_bonus", 1) * balance.cmod("merger_mult", 1);
    this.gain(state.mass.times(this.param("merge_frac") * s * mult), g.x, g.y - 24, "active", [1, 0.55, 0.95, 1]);
    bus.emit("float", g.x, g.y + 14, `MERGER  ×${g.merges + 1}`, [0.75, 0.7, 1, 1]);
    this.galaxies = this.galaxies.filter((x) => x !== a && x !== b);
    this.galaxies.push(g);
    this.burst(g.x, g.y, 40 + Math.floor(10 * s), this.galaxyRadius(g) * 2.2);
    this.addRing(g.x, g.y, this.galaxyRadius(g) * 3, 0.9, [1, 0.6, 1, 1]);
    bus.emit("sfx", "merge", clamp(1.25 - 0.06 * s, 0.55, 1.25));
    bus.emit("shake", Math.min(4 + 1.5 * s, 16));
  }
  consume(g) {
    const cr = this.coreRadius();
    const worth = this.param("consume_frac") * g.size * (1 + this.param("consume_merge_bonus") * g.merges) * state.effect("t6_tidal_feast", 1);
    this.gain(state.mass.times(worth), 0, -cr - 26, "active", [0.7, 0.75, 1, 1]);
    this.galaxies.splice(this.galaxies.indexOf(g), 1);
    this.burst(0, 0, 30 + Math.floor(6 * g.size), cr * 2.5, true);
    this.addRing(0, 0, cr * 3.5, 0.7, [0.6, 0.7, 1, 1]);
    bus.emit("sfx", "capture", clamp(1.1 - 0.05 * g.size, 0.6, 1.1));
    bus.emit("shake", Math.min(3 + g.size, 10));
  }

  spawn() {
    const v = this.rig.rect();
    const band = this.rig.rect(90);
    const speed = rand(this.param("spawn_speed_min"), this.param("spawn_speed_max"));
    // Along a filament of the cosmic web, where it crosses the edge of the view.
    if (Math.random() < clamp(0.35 + 2 * (this.density() - 1), 0, 0.95))
      for (let i = 0; i < 16; i++) {
        const [a, b] = this.edges[randInt(0, this.edges.length - 1)];
        const t = Math.random();
        const x = a[0] + (b[0] - a[0]) * t;
        const y = a[1] + (b[1] - a[1]) * t;
        if (!inside(band, x, y) || inside(v, x, y)) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let [dx, dy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        if (dx * -x + dy * -y <= 0) [dx, dy] = [-dx, -dy];
        this.addGalaxy(x, y, dx * speed, dy * speed);
        return;
      }
    const side = randInt(0, 3);
    const x = side < 2 ? rand(v.x, v.x2) : side === 2 ? band.x : band.x2;
    const y = side > 1 ? rand(v.y, v.y2) : side === 0 ? band.y : band.y2;
    const a = Math.atan2(-y, -x) + rand(0.8, 1.3) * (Math.random() < 0.5 ? 1 : -1);
    this.addGalaxy(x, y, Math.cos(a) * speed, Math.sin(a) * speed);
  }
  addGalaxy(x, y, vx, vy) {
    this.galaxies.push({
      x,
      y,
      vx,
      vy,
      size: rand(this.param("size_min"), this.param("size_max")),
      merges: 0,
      variant: randInt(0, 3),
      spin: rand(0, TAU),
      spinRate: rand(0.08, 0.22) * (Math.random() < 0.5 ? 1 : -1),
      tilt: rand(0, TAU),
      incl: rand(0.42, 1),
      hue: Math.random(),
      flash: 0,
    });
  }

  buildWeb() {
    const rnd = seeded(this.seed);
    const normal = (sd) => sd * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
    this.nodes = Array.from({ length: 48 }, () => [(rnd() * 2 - 1) * 2000, (rnd() * 2 - 1) * 1200]);
    this.edges = [];
    this.dots = []; // { x, y, phase }
    const dot = (x, y) => {
      const phase = rnd() * TAU;
      this.dots.push({ x, y, phase, c: mix(BLUE, MAGENTA, 0.5 + 0.5 * Math.sin(phase * 3)) });
    };
    const seen = new Set();
    this.nodes.forEach((a, i) => {
      // Connect each node to its two nearest neighbours.
      const near = this.nodes
        .map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1]), j])
        .filter(([, j]) => j !== i)
        .sort((p, q) => p[0] - q[0])
        .slice(0, 2);
      for (const [len, j] of near) {
        const key = Math.min(i, j) * 1000 + Math.max(i, j);
        if (seen.has(key)) continue;
        seen.add(key);
        const b = this.nodes[j];
        this.edges.push([a, b]);
        for (let k = Math.floor(len / 16); k > 0; k--) {
          const t = rnd();
          const off = normal(9) / len;
          dot(a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) * off, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) * off);
        }
      }
      for (let k = 0; k < 14; k++) dot(a[0] + normal(26), a[1] + normal(26));
    });
  }

  burst(x, y, count, spread, inward = false) {
    for (let k = 0; k < count && this.bits.length < 700; k++) {
      const a = rand(0, TAU);
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const sp = rand(0.3, 1) * spread;
      const life = rand(0.7, 1.6);
      const off = inward ? sp * 1.4 : rand(0, 10);
      const out = inward ? -sp * 1.2 : sp;
      const side = inward ? sp * 0.8 : sp * rand(-0.6, 0.6);
      this.bits.push({ x: x + dx * off, y: y + dy * off, vx: dx * out + dy * side, vy: dy * out - dx * side, life, max: life, c: mix(BLUE, MAGENTA, Math.random()) });
    }
  }
  addRing(x, y, max, dur, c) {
    this.rings.push({ x, y, max, t: 0, dur, c });
  }

  draw(r) {
    r.add = true;
    this.drawWeb(r);
    this.drawField(r);
    r.add = false;
    this.drawCore(r);
  }
  drawWeb(r) {
    const v = this.rig.rect(160);
    const web = clamp(1 + 3 * (this.density() - 1), 1, 3);
    for (const [a, b] of this.edges) {
      if (Math.max(a[0], b[0]) < v.x || Math.min(a[0], b[0]) > v.x2 || Math.max(a[1], b[1]) < v.y || Math.min(a[1], b[1]) > v.y2) continue;
      r.line(...a, ...b, [0.5, 0.2, 0.8, 0.035 * web], 22);
      r.line(...a, ...b, [0.55, 0.3, 0.95, 0.05 * web], 7);
      r.line(...a, ...b, [0.7, 0.5, 1, 0.06 * web], 1.5);
    }
    for (const [x, y] of this.nodes) if (inside(v, x, y)) r.image(GLOW, x, y, 70, [0.6, 0.3, 0.9, 0.1 * web]);
    for (const d of this.dots) {
      if (!inside(v, d.x, d.y)) continue;
      const tw = 0.5 + 0.5 * Math.sin(this.time * 0.8 + d.phase);
      r.circle(d.x, d.y, 1.2 + 0.6 * tw, d.c, (0.12 + 0.22 * tw) * Math.min(web, 1.6));
    }
    this.drawGrid(r);
  }
  // Spacetime grid, pulled toward you and every anchor.
  drawGrid(r) {
    const v = this.rig.rect(80);
    const step = Math.max(64, v.w / 34);
    const x0 = Math.floor(v.x / step) * step;
    const y0 = Math.floor(v.y / step) * step;
    const cols = Math.ceil((v.x2 - x0) / step) + 1;
    const rows = Math.ceil((v.y2 - y0) / step) + 1;
    const arad = this.anchorRadius();
    const wells = [[0, 0, this.coreRadius() * 4.5], ...this.anchors.map((a) => [a.x, a.y, arad * 0.42 * this.fade(a)])];
    const pts = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const px = x0 + i * step;
        const py = y0 + j * step;
        let x = px;
        let y = py;
        for (const [wx, wy, size] of wells) {
          const s2 = size * size;
          const k = (0.65 * s2) / ((wx - px) ** 2 + (wy - py) ** 2 + s2 || 1);
          x += (wx - px) * k;
          y += (wy - py) * k;
        }
        pts.push([x, y]);
      }
    const c = [0.3, 0.38, 0.95, 0.1];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const p = pts[j * cols + i];
        if (i + 1 < cols) r.line(...p, ...pts[j * cols + i + 1], c, 1);
        if (j + 1 < rows) r.line(...p, ...pts[(j + 1) * cols + i], c, 1);
      }
  }
  shrink(g) {
    const cr = this.coreRadius();
    return clamp((Math.hypot(g.x, g.y) - cr) / (cr * 2.5), 0.12, 1);
  }
  drawField(r) {
    // Bridges between galaxies about to merge.
    this.galaxies.forEach((a, i) => {
      for (const b of this.galaxies.slice(i + 1)) {
        const rs = this.galaxyRadius(a) + this.galaxyRadius(b);
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d >= rs * 1.8) continue;
        const k = clamp(1 - (d - rs * 0.55) / (rs * 1.25), 0, 1);
        r.line(a.x, a.y, b.x, b.y, [0.9, 0.4, 1, 0.25 * k], 3 + 6 * k);
      }
    });
    for (const g of this.galaxies) {
      const rr = this.galaxyRadius(g) * this.shrink(g) * (1 + 0.12 * g.flash);
      const tint = mix(BLUE, MAGENTA, g.hue);
      r.image(GLOW, g.x, g.y, rr * 2.3, tint, 0.16 + 0.12 * g.flash);
      // Spin, then squash for the viewing angle, then turn.
      const [cs, sn, ct, st] = [Math.cos(g.spin), Math.sin(g.spin), Math.cos(g.tilt), Math.sin(g.tilt)];
      r.m = [ct * cs - st * g.incl * sn, st * cs + ct * g.incl * sn, -ct * sn - st * g.incl * cs, -st * sn + ct * g.incl * cs, g.x, g.y];
      const c = mix(WHITE, tint, 0.22).map((x) => x * (1 + 0.5 * g.flash));
      r.image(g.variant, 0, 0, rr, c, 1);
      r.m = null;
    }
    for (const p of this.bits) {
      const f = p.life / p.max;
      r.circle(p.x, p.y, 1.2 + 1.6 * f, p.c, 0.85 * f);
    }
    for (const g of this.rings) {
      const f = g.t / g.dur;
      r.ring(g.x, g.y, g.max * (0.2 + 0.8 * f), alpha(g.c, 0.6 * (1 - f)), 3);
    }
    const arad = this.anchorRadius();
    for (const a of this.anchors) {
      const f = this.fade(a);
      r.ring(a.x, a.y, arad, alpha(ANCHOR, 0.1 * f), 1.5);
      for (let k = 0; k < 3; k++) {
        const ph = (this.time * 0.6 + k / 3) % 1;
        r.ring(a.x, a.y, arad * (1 - ph), [0.55, 0.7, 1, 0.22 * ph * f], 2);
      }
      r.arc(a.x, a.y, 16, -TAU / 4, -TAU / 4 + (TAU * a.life) / a.max, 32, [0.8, 0.85, 1, 0.6 * f], 2);
      r.glow(a.x, a.y, 5, [0.6, 0.8, 1, f], 3, 4);
    }
    // Where an anchor would go.
    if (input.touch) return;
    const [mx, my] = this.rig.pointer();
    const ok = this.influence >= this.param("anchor_cost");
    const c = ok ? ANCHOR : [1, 0.35, 0.4, 1];
    const a = (ok ? 0.1 : 0.06) + 0.25 * this.deny;
    r.ring(mx, my, arad, alpha(c, a), 1);
    r.circle(mx, my, 3, c, a * 2);
  }
  drawCore(r) {
    const cr = this.coreRadius();
    const pulse = 1 + 0.04 * Math.sin(this.time * 1.7);
    r.image(GLOW, 0, 0, cr * 9, [0.25, 0.25, 0.95, 0.28]);
    r.image(GLOW, 0, 0, cr * 4.5 * pulse, [0.95, 0.35, 0.9, 0.38]);
    // Jets.
    const [ax, ay] = [Math.sin(-0.35), -Math.cos(-0.35)];
    for (const s of [1, -1]) {
      const base = s * cr * 0.6;
      const tip = s * cr * (6.5 + 0.5 * Math.sin(this.time * 2.3 + s));
      for (const [w, len, near, far] of [
        [cr * 0.16, 1, [0.6, 0.55, 1, 0.22], [0.3, 0.4, 1, 0]],
        [cr * 0.048, 0.75, [1, 0.9, 1, 0.35], [0.8, 0.6, 1, 0]],
      ]) {
        const [tx, ty] = [ax * tip * len, ay * tip * len];
        r.quad([ax * base - ay * w, ay * base + ax * w, ax * base + ay * w, ay * base - ax * w, tx, ty, tx, ty], [near, near, far, far]);
      }
    }
    const turned = (sy) => [Math.cos(0.22), Math.sin(0.22), -Math.sin(0.22) * sy, Math.cos(0.22) * sy, 0, 0];
    r.m = turned(0.3);
    this.drawDisk(r, cr, false);
    r.m = null;
    r.circle(0, 0, cr * 1.12, [0.85, 0.7, 1, 0.35]);
    // The far side of the disk, bent up over the hole.
    r.m = turned(0.88);
    for (let k = 0; k < 7; k++) {
      const f = k / 6;
      const c = mix([1, 0.85, 0.97, 1], MAGENTA, f);
      const d = cr * (1.1 + 0.42 * f);
      r.arc(0, 0, d, Math.PI * 1.03, TAU * 0.985, 48, alpha(c, 0.5 * (1 - f) + 0.06), cr * 0.09);
      r.arc(0, 0, d * 0.97, 0.06 * Math.PI, 0.94 * Math.PI, 48, alpha(c, 0.2 * (1 - f)), cr * 0.05);
    }
    r.m = null;
    r.circle(0, 0, cr, [0, 0, 0.01, 1]);
    r.ring(0, 0, cr * 1.03, [1, 0.88, 1, 0.9], 1.5);
    r.m = turned(0.3);
    this.drawDisk(r, cr, true);
    r.m = null;
  }
  // The back half goes behind the hole, the front half over it.
  drawDisk(r, cr, front) {
    const seg = TAU / 36;
    for (let k = 0; k < 16; k++) {
      const f = k / 15;
      const c = mix(mix([1, 0.9, 0.97, 1], MAGENTA, clamp(f / 0.4, 0, 1)), BLUE, clamp((f - 0.4) / 0.6, 0, 1));
      const strength = ((1 - f) * 0.55 + 0.08) * (front ? 1.35 : 1);
      for (let i = 0; i < 36; i++) {
        const a = i * seg + this.time * (1.2 - 0.8 * f);
        if (Math.sin(a + seg / 2) > 0 !== front) continue;
        // The side turning toward you is brighter.
        const light = (0.75 - 0.35 * Math.cos(a)) * (0.7 + 0.3 * Math.sin(a * 3 - f * 9 + this.time * 0.5));
        r.arc(0, 0, cr * (1.25 + 2.1 * f), a, a + seg * 1.08, 3, alpha(c, strength * light), cr * 0.2);
      }
    }
  }
  drawOverlay(o) {
    o.font = `${12 * view.ts}px ${FONT}`;
    o.textAlign = "center";
    o.fillStyle = "rgba(255,179,255,.75)";
    for (const g of this.galaxies) {
      if (!g.merges || this.shrink(g) <= 0.5) continue;
      const [x, y] = this.rig.toScreen(g.x, g.y + this.galaxyRadius(g) * 0.9);
      o.fillText(`×${g.merges + 1}`, x, y + 16 * view.ts);
    }
  }

  // Drops anchors between the closest pairs.
  bot(dt) {
    this.botT += dt;
    if (this.botT < 0.5 || this.influence < this.param("anchor_cost") || this.anchors.length >= this.maxAnchors()) return;
    this.botT = 0;
    const far = this.galaxies.filter((g) => Math.hypot(g.x, g.y) >= this.coreRadius() * 4);
    let best = null;
    let bestD = 700;
    far.forEach((a, i) => {
      for (const b of far.slice(i + 1)) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < bestD) [best, bestD] = [[a, b], d];
      }
    });
    if (!best) return;
    const [a, b] = best;
    this.place((a.x * a.size + b.x * b.size) / (a.size + b.size), (a.y * a.size + b.y * b.size) / (a.size + b.size));
  }
}

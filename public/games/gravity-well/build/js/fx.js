// Camera, stars, particles, floating numbers and the transitions between tiers.
import { balance, bus, state, view, input, rand, clamp, lerp, mod, mix, lighter, TAU, WHITE } from "./core.js";

const reduced = () => !!state.settings.reduce_motion;

// --- camera --------------------------------------------------------------------------------
export class Rig {
  x = 0; // where the camera wants to be
  y = 0;
  cx = 0; // where it is (eased)
  cy = 0;
  ox = 0; // shake
  oy = 0;
  zoom = 1;
  baseZoom = 1;
  userZoom = 1;
  userZoomMax = 2;
  transition = 1;
  follow = null;
  shake = 0;
  tier = 1;

  constructor() {
    bus.on("shake", (s) => {
      if (!reduced()) this.shake = Math.max(this.shake, s);
    });
  }
  configure(d) {
    this.tier = d.tier;
    this.baseZoom = d.base_zoom;
    this.userZoom = 1;
    this.userZoomMax = 2;
    this.transition = 1;
    this.follow = null;
    this.snap(0, 0);
  }
  snap(x, y) {
    this.x = this.cx = x;
    this.y = this.cy = y;
    this.zoom = this.current();
  }
  // Zooms out gently as you grow within a tier.
  massZoom() {
    if (state.mass.isZero()) return 1;
    const start = balance.startLog10(this.tier);
    const span = Math.max(1, balance.thresholdLog10(this.tier) - start);
    const orders = (Math.max(0, state.mass.log10() - start) / span) * 6;
    return Math.max(0.55, Math.pow(0.9, orders));
  }
  current() {
    return this.baseZoom * this.userZoom * this.massZoom() * this.transition;
  }
  update(dt) {
    if (this.follow) {
      this.x = this.follow.x;
      this.y = this.follow.y;
    }
    const k = clamp(6 * dt, 0, 1);
    this.cx = lerp(this.cx, this.x, k);
    this.cy = lerp(this.cy, this.y, k);
    this.zoom = this.current();
    this.ox = this.oy = 0;
    if (this.shake > 0) {
      this.ox = (rand(-1, 1) * this.shake) / this.zoom;
      this.oy = (rand(-1, 1) * this.shake) / this.zoom;
      this.shake = Math.max(0, this.shake - 40 * dt);
    }
  }
  zoomBy(f) {
    this.userZoom = clamp(this.userZoom * f, 0.5, this.userZoomMax);
  }
  rect(grow = 0) {
    const w = view.w / Math.max(this.zoom, 1e-4);
    const h = view.h / Math.max(this.zoom, 1e-4);
    return rect(this.cx - w / 2 - grow, this.cy - h / 2 - grow, w + grow * 2, h + grow * 2);
  }
  toWorld(x, y) {
    return [(x - view.w / 2) / this.zoom + this.cx + this.ox, (y - view.h / 2) / this.zoom + this.cy + this.oy];
  }
  toScreen(x, y) {
    return [(x - this.cx - this.ox) * this.zoom + view.w / 2, (y - this.cy - this.oy) * this.zoom + view.h / 2];
  }
  pointer() {
    return this.toWorld(input.x, input.y);
  }
}
export const rect = (x, y, w, h) => ({ x, y, w, h, x2: x + w, y2: y + h });
export const inside = (r, x, y) => x >= r.x && y >= r.y && x < r.x2 && y < r.y2;

// --- background stars ------------------------------------------------------------------------
export class Starfield {
  time = 0;
  tint = [1, 0.8, 0.5, 1];
  target = [1, 0.8, 0.5, 1];
  layers = [
    [140, 0.05, 1, 0.35],
    [80, 0.15, 1.5, 0.55],
    [35, 0.35, 2.2, 0.8],
  ].map(([n, parallax, size, a]) => ({ parallax, size, a, stars: Array.from({ length: n }, () => [rand(), rand(), rand(0, TAU)]) }));

  update(dt) {
    this.time += dt;
    this.tint = mix(this.tint, this.target, clamp(dt * 1.5, 0, 1));
  }
  draw(r, rig) {
    const { w, h } = view;
    r.blob(w * 0.3, h * 0.35, Math.max(w, h) * 0.45, this.tint, 0.096);
    r.blob(w * 0.75, h * 0.7, Math.max(w, h) * 0.35, this.tint, 0.072);
    const c = mix(WHITE, this.tint, 0.35);
    for (const l of this.layers)
      for (const [x, y, phase] of l.stars)
        r.circle(
          mod(x * w - rig.x * l.parallax, w),
          mod(y * h - rig.y * l.parallax, h),
          l.size,
          c,
          l.a * (0.75 + 0.25 * Math.sin(this.time * 1.3 + phase * 5))
        );
  }
}

// --- particles and floating numbers ------------------------------------------------------------
// Removes dead items in place without keeping their order.
export function prune(list, alive) {
  for (let i = 0; i < list.length; )
    if (alive(list[i])) i++;
    else {
      list[i] = list[list.length - 1];
      list.pop();
    }
}

export class Particles {
  list = [];
  constructor(rig) {
    bus.on("burst", (x, y, color, count, speed) => {
      if (reduced()) count = Math.max(1, Math.floor(count / 3));
      const inv = 1 / Math.max(rig.zoom, 1e-4);
      for (let i = 0; i < count && this.list.length < 1500; i++) {
        const a = rand(0, TAU);
        const s = speed * rand(0.3, 1) * inv;
        const life = rand(0.4, 1.1);
        const c = mix(color, WHITE, rand(0, 0.4));
        this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, r: rand(1.2, 3.2) * inv, c });
      }
    });
    bus.on("tierLoaded", () => (this.list.length = 0));
  }
  update(dt) {
    const drag = Math.exp(-2.5 * dt);
    prune(this.list, (p) => (p.life -= dt) > 0);
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= drag;
      p.vy *= drag;
    }
  }
  draw(r) {
    for (const p of this.list) r.circle(p.x, p.y, p.r * (0.5 + p.life / p.max), p.c, p.life / p.max);
  }
}

export const css = (c, a = c[3] ?? 1) => `rgba(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0},${a.toFixed(3)})`;
export const FONT = 'system-ui, "Segoe UI", sans-serif';

export class FloatText {
  list = [];
  constructor() {
    bus.on("float", (x, y, text, color) => {
      if (this.list.length >= 30) this.list.shift();
      this.list.push({ x: x + rand(-8, 8), y, text, c: color, t: 0 });
    });
    bus.on("tierLoaded", () => (this.list.length = 0));
  }
  update(dt) {
    for (const f of this.list) f.t += dt;
    this.list = this.list.filter((f) => f.t < 1.1);
  }
  draw(o, rig) {
    o.font = `600 ${18 * view.ts}px ${FONT}`;
    o.textAlign = "center";
    o.lineJoin = "round";
    o.lineWidth = 4 * view.ts;
    for (const f of this.list) {
      const [x, y] = rig.toScreen(f.x, f.y);
      const a = clamp(1.4 - f.t * 1.3, 0, 1) * (f.c[3] ?? 1);
      o.strokeStyle = `rgba(0,0,0,${0.8 * a})`;
      o.fillStyle = css(f.c, a);
      o.strokeText(f.text, x, y - 60 * f.t);
      o.fillText(f.text, x, y - 60 * f.t);
    }
  }
}

// Small text label with a dark box, kept on screen and clear of the interface.
export function label(o, x, y, text, color) {
  const k = view.ts;
  o.font = `${15 * k}px ${FONT}`;
  o.textAlign = "left";
  const w = o.measureText(text).width;
  y = clamp(y, view.top, view.h - 12);
  x = clamp(x, 8, Math.max(8, view.w - w - view.right));
  o.fillStyle = "rgba(8,9,18,0.82)";
  o.fillRect(x - 6 * k, y - 15 * k, w + 12 * k, 21 * k);
  o.fillStyle = css(color, 1);
  o.fillText(text, x, y);
}

// --- transitions between tiers -------------------------------------------------------------------
const linear = (t) => t;
const expoIn = (t) => (t <= 0 ? 0 : Math.pow(2, 10 * (t - 1)));
const expoOut = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

export class Transitions {
  steps = null;
  hostMod = [1, 1, 1, 1];
  flash = [1, 1, 1, 0];
  card = 0;
  burst = null; // [kind, t]
  skippable = false;
  seeds = Array.from({ length: 140 }, () => [rand(0, TAU), rand(0.3, 1)]);

  // el: { layer, flash, card, title, sub, skip }
  constructor(rig, el) {
    this.rig = rig;
    this.el = el;
    el.layer.addEventListener("pointerdown", () => {
      if (!this.skippable || !this.steps) return;
      this.skippable = false;
      el.skip.hidden = true;
      while (this.steps) this.update(99);
    });
  }

  update(dt) {
    if (!this.steps) return;
    const step = this.steps[0];
    step.t += dt;
    for (const [dur, fn, ease = linear] of step.anims) fn(ease(clamp(step.t / dur, 0, 1)));
    if (step.t >= step.dur) {
      this.steps.shift();
      step.done?.();
      if (!this.steps.length) {
        this.steps = null;
        this.finish();
      }
    }
    this.show();
  }
  show() {
    this.el.flash.style.background = css(this.flash);
    this.el.card.style.opacity = this.card;
  }
  // Each step is [seconds, animations, callback when done]; an animation is
  // [seconds, function of 0..1, easing].
  run(steps) {
    this.steps = steps.map(([dur, anims = [], done]) => ({ t: 0, dur, anims, done }));
    return new Promise((resolve) => (this.finish = resolve));
  }
  begin(key) {
    this.el.layer.hidden = false;
    const seen = state.settings.seen_transitions;
    this.skippable = seen.includes(key);
    this.el.skip.hidden = !this.skippable;
    if (!this.skippable) seen.push(key);
  }
  end() {
    this.el.layer.hidden = true;
    this.skippable = false;
    this.flash[3] = 0;
    this.card = 0;
    this.burst = null;
    this.rig.transition = 1;
    this.hostMod = [1, 1, 1, 1];
    this.show();
  }
  setCard(t, text) {
    const d = balance.tier(t);
    this.el.title.textContent = d.display_name;
    this.el.title.style.color = css(lighter(d.color, 0.3));
    this.el.sub.textContent = text ?? `Tier ${t}  ·  verb: ${d.verb}`;
  }

  // For "Reduce motion": a fade, the swap and a fade back.
  short(swap, peak) {
    return this.run([
      [0.25, [[0.25, (t) => (this.flash[3] = peak * t)]], swap],
      [0.25, [[0.25, (t) => (this.flash[3] = peak * (1 - t))], [0.2, (t) => (this.card = t)]]],
      [0.15],
      [0.1, [[0.1, (t) => (this.card = 1 - t)]]],
    ]);
  }
  // Zoom out on the old tier, flash white, zoom in on the new one.
  async evolve(to, swap) {
    this.begin("evolve_" + to);
    this.setCard(to);
    this.flash = [1, 1, 1, 0];
    if (reduced()) await this.short(swap, 1);
    else
      await this.run([
        [0.12, [[0.12, (t) => (this.flash[3] = 0.85 * t)]]],
        [
          2.5,
          [
            [0.3, (t) => (this.flash[3] = 0.85 * (1 - t))],
            [2.5, (t) => (this.rig.transition = lerp(1, 0.1, t)), expoIn],
            [2.5, (t) => (this.hostMod[3] = 1 - t)],
          ],
        ],
        [0.25, [[0.25, (t) => (this.flash[3] = t)]], swap],
        [
          1,
          [
            [0.6, (t) => (this.flash[3] = 1 - t)],
            [1, (t) => (this.rig.transition = lerp(4, 1, t)), expoOut],
            [0.8, (t) => (this.hostMod[3] = t)],
            [0.4, (t) => (this.card = t)],
          ],
        ],
        [1.4],
        [0.4, [[0.4, (t) => (this.card = 1 - t)]]],
      ]);
    this.end();
  }
  // Star to black hole: a controlled supernova first.
  async supernova() {
    if (reduced()) return;
    this.begin("supernova");
    bus.emit("sfx", "nova", 0.8);
    bus.emit("shake", 20);
    bus.emit("burst", 0, 0, [1, 0.9, 0.6], 300, 900);
    bus.emit("burst", 0, 0, [0.6, 0.7, 1], 200, 600);
    this.flash = [1, 0.92, 0.75, 0];
    await this.run([
      [2.2, [[0.15, (t) => (this.flash[3] = 0.4 * t)], [2.2, (t) => (this.burst = ["nova", t])]]],
      [0.9, [[0.9, (t) => (this.flash[3] = 0.4 * (1 - t))]]],
    ]);
    this.burst = null;
  }
  // Zoom in with a red tint, then settle back out on the lower tier.
  async fail(to, text, swap) {
    this.begin("fail");
    this.setCard(to, text);
    this.flash = [0.9, 0.1, 0.05, 0];
    if (reduced()) await this.short(swap, 0.9);
    else
      await this.run([
        [0.3, [[0.3, (t) => (this.flash[3] = 0.45 * t)]]],
        [
          1.8,
          [
            [1.8, (t) => (this.rig.transition = lerp(1, 6, t)), expoIn],
            [1.8, (t) => (this.hostMod = mix(WHITE, [1, 0.3, 0.3, 0], t))],
          ],
        ],
        [0.25, [[0.25, (t) => (this.flash[3] = lerp(0.45, 1, t))]], swap],
        [
          1.2,
          [
            [0.8, (t) => (this.flash[3] = 1 - t)],
            [1.2, (t) => (this.rig.transition = lerp(0.15, 1, t)), expoOut],
            [1.2, (t) => (this.hostMod = mix([1, 0.4, 0.4, 0], WHITE, t))],
            [0.4, (t) => (this.card = t)],
          ],
        ],
        [1.4],
        [0.4, [[0.4, (t) => (this.card = 1 - t)]]],
      ]);
    this.end();
  }
  // Big Bang, part 1: everything falls into one point. Stays white for the prestige screen.
  async collapse() {
    this.begin("big_bang");
    this.flash = [1, 1, 1, 0];
    if (reduced()) await this.run([[0.4, [[0.4, (t) => (this.flash[3] = t)]]]]);
    else
      await this.run([
        [
          3,
          [
            [3, (t) => (this.rig.transition = lerp(1, 0.02, t)), expoIn],
            [3, (t) => (this.hostMod = mix(WHITE, [1.5, 1.5, 1.5, 0], t))],
            [3, (t) => (this.burst = ["point", t])],
          ],
        ],
        [0.3, [[0.3, (t) => (this.flash[3] = t)]]],
      ]);
    this.burst = null;
    this.skippable = false;
    this.el.skip.hidden = true;
  }
  // Part 2: the new universe bursts outward.
  async expand() {
    this.el.layer.hidden = false;
    this.flash = [1, 1, 1, 1];
    if (reduced()) await this.run([[0.4, [[0.4, (t) => (this.flash[3] = 1 - t)]]]]);
    else
      await this.run([
        [
          2.6,
          [
            [2.6, (t) => (this.burst = ["expand", t])],
            [1.2, (t) => (this.flash[3] = 1 - t)],
            [2.6, (t) => (this.rig.transition = lerp(0.05, 1, t)), expoOut],
            [2, (t) => (this.hostMod = [1, 1, 1, t])],
          ],
        ],
      ]);
    this.end();
  }

  // Drawn on its own canvas, above the flash.
  drawBurst(o) {
    if (!this.burst) return;
    const [kind, t] = this.burst;
    const cx = view.w / 2;
    const cy = view.h / 2;
    const ring = (r, c, w) => {
      o.strokeStyle = css(c);
      o.lineWidth = w;
      o.beginPath();
      o.arc(cx, cy, Math.max(r, 0), 0, TAU);
      o.stroke();
    };
    const dot = (x, y, r, c) => {
      o.fillStyle = css(c);
      o.beginPath();
      o.arc(x, y, r, 0, TAU);
      o.fill();
    };
    const glow = (r, c) => {
      for (let i = 4; i > 0; i--) dot(cx, cy, r * (1 + 0.5 * i), [c[0], c[1], c[2], c[3] * 0.18 * (1 - i * 0.15)]);
      dot(cx, cy, r, c);
    };
    if (kind === "point") {
      o.strokeStyle = "rgba(255,230,204,0.6)";
      o.lineWidth = 2;
      o.beginPath();
      for (const [a, k] of this.seeds) {
        const r = 900 * k * (1 - t);
        const dx = Math.cos(a + t * 2);
        const dy = Math.sin(a + t * 2);
        o.moveTo(cx + dx * r, cy + dy * r);
        o.lineTo(cx + dx * (r + 30 * (1 - t)), cy + dy * (r + 30 * (1 - t)));
      }
      o.stroke();
      glow(4 + 30 * t * t, [1, 1, 1, 1]);
    } else if (kind === "nova") {
      const e = 1 - Math.pow(1 - t, 3);
      for (let k = 0; k < 3; k++) ring(1100 * e * (1 - 0.22 * k), [1, 0.75 - 0.2 * k, 0.4 + 0.25 * k, (1 - t) * 0.8], 14 * (1 - t) + 2);
      glow(60 * (1 - t) + 6, [1, 0.95, 0.8, 1 - t]);
      if (t > 0.55) {
        const k = (t - 0.55) / 0.45;
        dot(cx, cy, 18 * k, [0, 0, 0, k]);
        ring(18 * k + 3, [0.75, 0.5, 1, k], 2);
      }
    } else {
      const r = 1400 * t;
      ring(r, [1, 0.85, 0.6, 1 - t], 18 * (1 - t) + 2);
      ring(r * 0.7, [1, 0.5, 0.9, (1 - t) * 0.7], 8);
      for (const [a, k] of this.seeds) dot(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k, 2.5 * (1 - t) + 0.5, [1, 0.9, 0.7, 1 - t]);
    }
  }
}

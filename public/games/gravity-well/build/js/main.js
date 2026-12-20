// Starts the game, runs the loop, passes input to the tier and moves between tiers.
import { Big } from "./bignum.js";
import { balance, bus, state, saves, view, input, clamp, TICK, MAX_TIER, OFFLINE_MIN_SECONDS } from "./core.js";
import { Renderer } from "./gl.js";
import { Rig, Starfield, Particles, FloatText, Transitions } from "./fx.js";
import { sfx } from "./sfx.js";
import { ui } from "./ui.js";
import { createTier } from "./tiers/index.js";

const $ = (id) => document.getElementById(id);
try {
  sessionStorage.removeItem("gravity-well.tries"); // everything loaded (see index.html)
} catch {}
const world = $("world");
const overlay = $("overlay").getContext("2d");
const burst = $("burst").getContext("2d");

let r;
try {
  r = new Renderer(world);
} catch (err) {
  console.error(err);
  document.body.innerHTML = '<p class="broken">Gravity Well needs WebGL 2, which this browser or device doesn\'t offer.<br>Try a recent version of Chrome, Edge, Firefox or Safari.</p>';
  throw err;
}

const rig = new Rig();
const stars = new Starfield();
const particles = new Particles(rig);
const floats = new FloatText();
const transitions = new Transitions(rig, {
  layer: $("transition"),
  flash: $("flash"),
  card: $("card"),
  title: $("card").firstElementChild,
  sub: $("card").lastElementChild,
  skip: $("skip"),
});
resize();
ui.init();

let tier = null;
let busy = false; // during transitions
let acc = 0;
let autoT = 0;

// --- tiers -----------------------------------------------------------------------------------------
function load() {
  state.tierNode = null;
  const d = balance.tier(state.tier);
  rig.configure(d);
  tier = createTier(state.tier, rig);
  tier.enter();
  state.tierNode = tier;
  stars.target = d.color;
  sfx.setTier(state.tier);
  bus.emit("tierLoaded", tier);
}

// Runs a transition with the game paused and the interface hidden.
async function during(fn) {
  busy = true;
  tier.cancel();
  bus.emit("transition", true);
  await fn();
  busy = false;
  bus.emit("transition", false);
}

bus.on("evolve", () => {
  if (busy || state.tier >= MAX_TIER || !tier.ready()) return;
  const from = state.tier;
  bus.emit("sfx", "evolve", 1);
  during(async () => {
    if (from === 4) await transitions.supernova();
    await transitions.evolve(from + 1, () => {
      state.evolve();
      load();
      saves.save();
    });
  });
});

bus.on("tierFailed", (t, reason) => {
  if (busy || t !== state.tier) return;
  bus.emit("shake", 18);
  const drops = balance.cmod("no_tier_drop", 0) <= 0 && t > 1;
  const to = drops ? t - 1 : t;
  const text = `${reason}  —  ${drops ? `fell back to tier ${to}` : "half your mass is gone"}`;
  during(() =>
    transitions.fail(to, text, () => {
      state.fail(t);
      load();
      saves.save();
    })
  );
});

bus.on("bigBang", () => {
  if (busy || state.tier !== MAX_TIER || !tier.ready()) return;
  bus.emit("sfx", "big_bang", 1);
  during(async () => {
    await transitions.collapse();
    state.tierNode = null;
    const gained = state.beginBigBang();
    saves.save();
    const chosen = await new Promise((resolve) => ui.prestige(gained, resolve));
    state.startUniverse(chosen);
    load();
    await transitions.expand();
    saves.save();
  });
});

bus.on("reload", () => {
  load();
  ui.refreshT = 0;
});

function offline(seconds) {
  if (seconds < OFFLINE_MIN_SECONDS) return;
  const raw = tier.offlineRate().times(seconds * balance.offlineEfficiency());
  if (raw.isZero()) return;
  ui.offline(seconds, raw.times(state.incomeMult("offline")), () => state.addMass(raw, "offline"));
}

// --- size ----------------------------------------------------------------------------------------------
function resize() {
  const w = Math.max(innerWidth, 1);
  const h = Math.max(innerHeight, 1);
  const narrow = w < h && w < 900;
  // At least 1280x720 units are visible; upright screens show the same area in another shape.
  const s = narrow ? Math.sqrt((w * h) / (1280 * 720)) : Math.min(w / 1280, h / 720);
  const hud = narrow ? clamp(w / 400, 0.85, 1.5) : Math.max(s, h < 480 ? 0.7 : 0.85);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  document.documentElement.style.fontSize = `${10 * hud}px`;
  document.body.classList.toggle("narrow", narrow);
  Object.assign(view, { w: w / s, h: h / s, s, ts: Math.max(1, hud / s), narrow });
  view.right = narrow ? 8 : (345 * hud) / s;
  view.top = ((narrow ? 175 : 150) * hud) / s;
  for (const c of [world, overlay.canvas, burst.canvas]) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  measureGoal();
}
// The tier panel sits below the goal box on upright phones.
function measureGoal() {
  if (view.narrow) document.body.style.setProperty("--goal-end", `${$("goal").getBoundingClientRect().bottom}px`);
}
new ResizeObserver(measureGoal).observe($("goal"));
addEventListener("resize", resize);

// --- input ------------------------------------------------------------------------------------------------
input.touch = matchMedia("(pointer: coarse)").matches; // until the first touch or click tells
const fingers = new Map();
let pinch = 0;
const place = (e) => {
  input.x = e.clientX / view.s;
  input.y = e.clientY / view.s;
  input.touch = e.pointerType === "touch";
};
const live = () => tier && !busy;
const spread = () => {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};

world.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  document.activeElement?.blur?.();
  try {
    world.setPointerCapture(e.pointerId);
  } catch {}
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size > 1) {
    // Two fingers zoom.
    tier?.cancel();
    pinch = spread();
    return;
  }
  place(e);
  if (live()) tier.down(e.button);
});
addEventListener("pointermove", (e) => {
  const f = fingers.get(e.pointerId);
  if (f) Object.assign(f, { x: e.clientX, y: e.clientY });
  if (fingers.size > 1) {
    const d = spread();
    if (pinch > 0) rig.zoomBy(d / pinch);
    pinch = d;
    return;
  }
  place(e);
  if (live()) tier.move();
});
const lift = (e) => {
  if (!fingers.delete(e.pointerId)) return;
  if (pinch) {
    if (!fingers.size) pinch = 0;
    return;
  }
  place(e);
  if (!live()) return;
  if (e.type === "pointercancel") tier.cancel();
  else tier.up(e.button);
};
addEventListener("pointerup", lift);
addEventListener("pointercancel", lift);
// Extra mouse buttons pressed while another is held don't send pointerdown.
world.addEventListener("mousedown", (e) => {
  if (e.button === 2 && e.buttons & 1 && live()) tier.down(2);
});
addEventListener("mouseup", (e) => {
  if (e.button === 2 && e.buttons & 1 && live()) tier.up(2);
});
world.addEventListener("contextmenu", (e) => e.preventDefault());
world.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (live()) rig.zoomBy(Math.pow(1.1, -clamp(e.deltaY / 100, -1, 1)));
}, { passive: false });

const typing = (e) => ui.busy() || e.target.matches?.("input, textarea") || (e.code === "Space" && e.target.matches?.("button"));
addEventListener("keydown", (e) => {
  sfx.unlock();
  if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  input.keys.add(e.code);
  if (live()) tier.key(e.code, true, e.repeat);
});
addEventListener("keyup", (e) => {
  if (input.keys.delete(e.code) && live()) tier.key(e.code, false, false);
});
addEventListener("pointerdown", sfx.unlock);
addEventListener("pointerup", sfx.unlock); // phones only allow sound here

// --- saving and leaving ----------------------------------------------------------------------------------------
setInterval(() => saves.save(), 30000);
let hiddenAt = 0;
document.addEventListener("visibilitychange", () => {
  sfx.pause(document.hidden);
  if (document.hidden) {
    hiddenAt = Date.now();
    input.keys.clear();
    tier?.cancel();
    saves.save();
  } else if (hiddenAt && live() && !ui.busy()) offline(Math.min((Date.now() - hiddenAt) / 1000, balance.offlineCapSeconds()));
});
addEventListener("pagehide", () => saves.save());
addEventListener("blur", () => {
  input.keys.clear();
  saves.save();
});

// --- loop -------------------------------------------------------------------------------------------------------------
let speed = 1; // only changed for testing
function step(dt) {
  if (!busy) {
    acc += dt;
    while (acc >= TICK && !busy) {
      acc -= TICK;
      tier.tick(TICK);
      state.tick(TICK);
      automate(TICK);
    }
  }
  stars.update(dt);
  rig.update(dt);
  if (!busy) tier.update(dt);
  particles.update(dt);
  floats.update(dt);
  transitions.update(dt);
}
function automate(dt) {
  autoT += dt;
  if (autoT < 1) return;
  autoT = 0;
  if (state.perm("auto_buy") && state.toggles.auto_buy) state.buyCheapest(tier.upgrades());
  if (state.perm("auto_evolve") && state.toggles.auto_evolve && state.tier < MAX_TIER && tier.ready()) bus.emit("evolve");
}

function draw() {
  if (r.lost) return;
  r.begin();
  r.mod = [1, 1, 1, 1];
  r.look(view.w / 2, view.h / 2, view.w, view.h);
  stars.draw(r, rig);
  r.look(rig.cx + rig.ox, rig.cy + rig.oy, view.w / rig.zoom, view.h / rig.zoom);
  r.mod = transitions.hostMod;
  tier.draw(r);
  r.mod = [1, 1, 1, 1];
  particles.draw(r);
  r.flush();

  const k = world.width / view.w;
  overlay.setTransform(1, 0, 0, 1, 0, 0);
  overlay.clearRect(0, 0, world.width, world.height);
  overlay.setTransform(k, 0, 0, k, 0, 0);
  floats.draw(overlay, rig);
  if (!busy) tier.drawOverlay(overlay);
  if (busy) {
    burst.setTransform(1, 0, 0, 1, 0, 0);
    burst.clearRect(0, 0, world.width, world.height);
    burst.setTransform(k, 0, 0, k, 0, 0);
    transitions.drawBurst(burst);
  }
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.25);
  last = now;
  sfx.update(dt);
  let left = dt * speed;
  while (left > 0) {
    step(Math.min(left, 0.1));
    left -= 0.1; // long frames are split, so fast things don't pass through each other
  }
  draw();
  ui.update(dt);
}

// --- start ------------------------------------------------------------------------------------------------------------------
if (!saves.load()) await saves.importGodotSave();
load();
offline(saves.pendingOffline);
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});

// Testing from the browser console, on your own computer only.
if (["localhost", "127.0.0.1"].includes(location.hostname))
  window.GW = {
    state, saves, balance, rig, bus, Big, view, draw, step,
    get tier() { return tier; },
    speed: (x) => (speed = x),
    jump(t, log10) {
      state.jumpTo(t);
      if (log10 !== undefined) state.setMass(Big.fromLog10(log10));
      load();
    },
  };

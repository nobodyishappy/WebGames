// Game rules without any drawing: events, balance formulas, state and saving.
import { Big, ZERO, ONE, big } from "./bignum.js";
import { TIERS, UPGRADES, CONSTANTS } from "./data.js";

// --- events -------------------------------------------------------------------
// mass, threshold(tier), tierChanged(old, new), tierFailed(tier, reason), bought, prestige,
// evolve, bigBang, reload, float(x, y, text, color), shake(strength), burst(x, y, color, n, speed),
// sfx(name, pitch), toast(text), settings, transition(on), tierLoaded(tier)
const handlers = new Map();
export const bus = {
  on(name, fn) {
    if (!handlers.has(name)) handlers.set(name, []);
    handlers.get(name).push(fn);
  },
  emit(name, ...args) {
    for (const fn of handlers.get(name) ?? []) fn(...args);
  },
};

// --- shared view and input, filled in by main.js ----------------------------------
// w, h: view size in game units. s: CSS pixels per unit. ts: text enlargement on small screens.
// right, top: space taken by the interface, in game units.
export const view = { w: 1280, h: 720, s: 1, ts: 1, right: 345, top: 150, narrow: false };
export const input = { x: 640, y: 360, keys: new Set(), touch: false };

// --- small helpers -----------------------------------------------------------------
export const TAU = Math.PI * 2;
export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const mod = (a, n) => ((a % n) + n) % n;
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3] ?? 1, b[3] ?? 1, t)];
export const WHITE = [1, 1, 1, 1];
export const lighter = (c, t) => [lerp(c[0], 1, t), lerp(c[1], 1, t), lerp(c[2], 1, t), c[3] ?? 1];
export const darker = (c, t) => [c[0] * (1 - t), c[1] * (1 - t), c[2] * (1 - t), c[3] ?? 1];
export const alpha = (c, a) => [c[0], c[1], c[2], a];

// --- balance -----------------------------------------------------------------------
export const TICK = 0.1;
export const MAX_TIER = 6;
export const OFFLINE_MIN_SECONDS = 60;
const OFFLINE_EFFICIENCY = 0.5;

const byId = new Map(UPGRADES.map((u) => [u.id, u]));
const byEffect = groupBy(UPGRADES, (u) => u.effect_key);
const constants = new Map(CONSTANTS.map((c) => [c.id, c]));
const byTier = groupBy(UPGRADES, (u) => u.tier);
for (const list of byTier.values()) list.sort((a, b) => a.sort_order - b.sort_order || (a.id < b.id ? -1 : 1));

function groupBy(list, key) {
  const out = new Map();
  for (const x of list) {
    const k = key(x);
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(x);
  }
  return out;
}

export const balance = {
  constants: [...CONSTANTS].sort((a, b) => (a.id < b.id ? -1 : 1)),
  tier: (t) => TIERS[t - 1],
  param: (t, key, def = 0) => TIERS[t - 1].params[key] ?? def,
  upgrade: (id) => byId.get(id),
  upgrades: (t) => byTier.get(t) ?? [],

  thresholdLog10: (t) => TIERS[t - 1].threshold_log10 + Math.log10(balance.cmod("threshold_mult", 1)),
  threshold: (t) => Big.fromLog10(balance.thresholdLog10(t)),
  // Mass at which a tier starts: the previous tier's threshold.
  startLog10: (t) => (t <= 1 ? 0 : balance.thresholdLog10(t - 1)),

  cost: (u, level) => big(u.base_cost).mul(big(u.cost_growth).pow(level)),
  // base * g^level * (g^n - 1) / (g - 1)
  bulkCost(u, level, n) {
    if (n <= 0) return ZERO;
    const g = u.cost_growth;
    if (Math.abs(g - 1) < 1e-5) return big(u.base_cost * n);
    return balance.cost(u, level).mul(big(g).pow(n).sub(ONE).over(g - 1));
  },
  maxAffordable(u, level, mass) {
    if (mass.m <= 0) return 0;
    const g = u.cost_growth;
    const first = balance.cost(u, level);
    let n;
    if (Math.abs(g - 1) < 1e-5) n = Math.floor(mass.div(first).toNumber());
    else {
      n = Math.floor(mass.times(g - 1).div(first).add(ONE).log10() / Math.log10(g) + 1e-9);
      while (n > 0 && balance.bulkCost(u, level, n).gt(mass)) n--;
    }
    if (u.max_level >= 0) n = Math.min(n, u.max_level - level);
    return Math.max(n, 0);
  },
  permCost: (u, level) => Math.floor(u.base_cost * Math.pow(u.cost_growth, level)),

  spAward(peak, merged) {
    const base = Math.floor(peak.log10() - 49);
    return base > 0 ? Math.floor(base * (1 + (0.05 * merged) / 10)) : 0;
  },
  constantSlots: (universes) => Math.min(4, 1 + Math.floor(universes / 3)),

  // Combined effect of the active physical constants: "_mult" keys multiply, "_add" keys add,
  // others take the highest.
  cmod(key, def) {
    let v = def;
    let found = false;
    for (const id of state.active_constants) {
      const x = constants.get(id)?.modifiers[key];
      if (x === undefined) continue;
      if (key.endsWith("_mult")) v *= x;
      else if (key.endsWith("_add")) v += x;
      else v = found ? Math.max(v, x) : x;
      found = true;
    }
    return v;
  },
  offlineEfficiency: () => Math.max(OFFLINE_EFFICIENCY, balance.cmod("offline_efficiency", OFFLINE_EFFICIENCY)),
  offlineCapSeconds: () => (8 + 4 * state.perm("long_sleep")) * 3600,

  isMaxed: (u, level) => u.max_level >= 0 && level >= u.max_level,
  effectAt: (u, level) => (u.effect_mode === 1 ? Math.pow(u.effect_per_level, level) : u.effect_per_level * level),
  describe(u, level) {
    let v = balance.effectAt(u, level);
    if (u.effect_mode === 1) v -= 1;
    v *= u.display_mult;
    // Hide floating point noise such as 30.000000000000004.
    v = Math.round(v * 1e6) / 1e6;
    return u.description.replace("{value}", Math.abs(v) >= 100 || v === Math.floor(v) ? v.toFixed(0) : v.toFixed(1));
  },
};

// --- state ---------------------------------------------------------------------------
const freshRun = () => ({
  mass: ZERO,
  peak_mass: ZERO,
  tier: 1,
  upgrade_levels: {},
  tier_local: {},
  resilience: 0,
  stardust: 0,
  galaxies_merged: 0,
});
const freshMeta = () => ({ sp: 0, universes: 0, perm_levels: {}, unlocked_constants: [], active_constants: [] });
const freshStats = () => ({
  play_time: 0,
  total_mass: ZERO,
  evolutions: 0,
  failures: 0,
  galaxies_merged_total: 0,
  best_peak: ZERO,
});

export const state = {
  ...freshRun(),
  ...freshMeta(),
  toggles: { auto_evolve: true, auto_buy: true },
  settings: {
    always_scientific: false,
    reduce_motion: false,
    colorblind: false,
    mute: false,
    music_volume: 0.6,
    sfx_volume: 0.8,
    ui_scale: 1,
    seen_transitions: [],
  },
  stats: freshStats(),

  // Not saved.
  tierNode: null,
  income: ZERO, // smoothed mass per second
  _accum: ZERO,
  _accumT: 0,
  _cache: new Map(),
  _announced: false,

  // Failure bonuses x prestige x constants. kind: active (clicks), passive or offline.
  incomeMult(kind = "active") {
    const failure = 1 + 0.1 * state.resilience + 0.15 * state.stardust;
    const prestige = 1 + 0.25 * state.perm("primordial_density");
    return failure * prestige * balance.cmod("income_mult", 1) * balance.cmod(kind === "active" ? "active_mult" : "passive_mult", 1);
  },
  // Adds raw mass, with multipliers applied here. Returns what was really gained.
  addMass(raw, kind = "active") {
    if (raw.m <= 0) return ZERO;
    const gained = raw.times(state.incomeMult(kind));
    state.mass = state.mass.add(gained);
    state._accum = state._accum.add(gained);
    state.stats.total_mass = state.stats.total_mass.add(gained);
    if (state.mass.gt(state.peak_mass)) state.peak_mass = state.mass;
    checkThreshold();
    return gained;
  },
  setMass(v) {
    state.mass = v;
    if (v.gt(state.peak_mass)) state.peak_mass = v;
    checkThreshold();
  },
  spend(cost) {
    if (state.mass.lt(cost)) return false;
    const left = state.mass.sub(cost);
    state.mass = left.isNeg() ? ZERO : left;
    return true;
  },
  progress() {
    const lo = balance.startLog10(state.tier);
    const hi = balance.thresholdLog10(state.tier);
    return clamp((Math.max(state.mass.log10(), 0) - lo) / Math.max(hi - lo, 0.001), 0, 1);
  },
  tick(dt) {
    state.stats.play_time += dt;
    state._accumT += dt;
    if (state._accumT >= 1) {
      state.income = state.income.times(0.5).add(state._accum.times(0.5 / state._accumT));
      state._accum = ZERO;
      state._accumT = 0;
    }
  },

  // --- upgrades
  level: (id) => state.upgrade_levels[id] ?? 0,
  perm: (id) => state.perm_levels[id] ?? 0,
  levelOf: (u) => (u.tier === 0 ? state.perm(u.id) : state.level(u.id)),
  // All upgrades with this effect: additive ones add to the base, then the others multiply.
  effect(key, base = 0) {
    const ck = key + "|" + base;
    const hit = state._cache.get(ck);
    if (hit !== undefined) return hit;
    let v = base;
    let mult = 1;
    for (const u of byEffect.get(key) ?? []) {
      const lv = state.levelOf(u);
      if (lv <= 0) continue;
      if (u.effect_mode === 1) mult *= balance.effectAt(u, lv);
      else v += balance.effectAt(u, lv);
    }
    v *= mult;
    state._cache.set(ck, v);
    return v;
  },
  unlocked: (u) => u.requires.every((r) => !byId.has(r) || state.levelOf(byId.get(r)) > 0),
  // mode: 1, 10 or -1 (max)
  quote(u, mode) {
    const lv = state.levelOf(u);
    if (balance.isMaxed(u, lv)) return { n: 0, cost: ZERO, ok: false };
    if (u.tier === 0) {
      const c = balance.permCost(u, lv);
      return { n: 1, cost: big(c), ok: state.sp >= c };
    }
    let n = mode < 0 ? Math.max(1, balance.maxAffordable(u, lv, state.mass)) : mode;
    if (u.max_level >= 0) n = Math.min(n, u.max_level - lv);
    const cost = balance.bulkCost(u, lv, n);
    return { n, cost, ok: state.mass.gte(cost) };
  },
  buy(u, mode = 1) {
    const q = state.quote(u, mode);
    if (!q.ok || q.n <= 0 || !state.unlocked(u)) return false;
    if (u.tier === 0) {
      state.sp -= balance.permCost(u, state.perm(u.id));
      state.perm_levels[u.id] = state.perm(u.id) + 1;
      state._cache.clear();
      bus.emit("bought", u.id);
      return true;
    }
    if (!state.spend(q.cost)) return false;
    state.upgrade_levels[u.id] = state.level(u.id) + q.n;
    state._cache.clear();
    bus.emit("bought", u.id);
    bus.emit("sfx", "buy", 1);
    return true;
  },
  buyCheapest(list) {
    let best = null;
    let bestCost = null;
    for (const u of list) {
      const lv = state.levelOf(u);
      if (!state.unlocked(u) || balance.isMaxed(u, lv)) continue;
      const c = balance.cost(u, lv);
      if (!bestCost || c.lt(bestCost)) [best, bestCost] = [u, c];
    }
    return !!best && state.mass.gte(bestCost) && state.buy(best, 1);
  },

  // --- tiers
  local: (t) => state.tier_local[t] ?? {},
  evolve() {
    const old = state.tier;
    delete state.tier_local[old];
    state.tier = Math.min(old + 1, MAX_TIER);
    state._announced = state.mass.gte(balance.threshold(state.tier));
    state.stats.evolutions++;
    bus.emit("tierChanged", old, state.tier);
  },
  // Returns true when the failure dropped a tier.
  fail(t) {
    state.stats.failures++;
    delete state.tier_local[t];
    if (balance.cmod("no_tier_drop", 0) > 0 || t <= 1) {
      state.setMass(state.mass.times(0.5));
      return false;
    }
    const old = state.tier;
    state.setMass(state.mass.times(0.1));
    if (t === 4) state.stardust++;
    else state.resilience++;
    state.tier = t - 1;
    delete state.tier_local[state.tier];
    state._announced = state.mass.gte(balance.threshold(state.tier));
    bus.emit("tierChanged", old, state.tier);
    return true;
  },
  // For testing only.
  jumpTo(t) {
    state.tier_local = {};
    state.tier = clamp(t, 1, MAX_TIER);
    const start = balance.startLog10(state.tier);
    if (state.mass.isZero() || state.mass.log10() < start) state.setMass(Big.fromLog10(start));
    state._announced = false;
  },

  // --- prestige
  projectedSp: () => balance.spAward(state.peak_mass, state.galaxies_merged),
  // Phase 1: award points and reset the run. The player then shops before phase 2.
  beginBigBang() {
    const gained = state.projectedSp();
    state.sp += gained;
    state.universes++;
    if (state.peak_mass.gt(state.stats.best_peak)) state.stats.best_peak = state.peak_mass;
    state.stats.galaxies_merged_total += state.galaxies_merged;
    const echo = state.perm("echo_of_self");
    const kept = {};
    if (echo > 0) for (const [k, v] of Object.entries(state.upgrade_levels)) kept[k] = Math.min(v, echo);
    Object.assign(state, freshRun(), { upgrade_levels: kept, active_constants: [], income: ZERO });
    state._cache.clear();
    return gained;
  },
  startUniverse(chosen) {
    state.active_constants = [...chosen];
    const qs = state.perm("quick_start");
    state.mass = qs > 0 ? Big.fromLog10(2 * qs) : ZERO;
    state.peak_mass = state.mass;
    state._announced = false;
    state.income = ZERO;
    state._cache.clear();
    bus.emit("prestige");
  },
  unlockConstant(id) {
    const c = constants.get(id);
    if (!c || state.unlocked_constants.includes(id) || state.sp < c.unlock_cost) return false;
    state.sp -= c.unlock_cost;
    state.unlocked_constants.push(id);
    return true;
  },

  // --- saving
  reset() {
    Object.assign(state, freshRun(), freshMeta(), { income: ZERO, _announced: false });
    state._cache.clear();
  },
  applySettings() {
    Big.scientific = !!state.settings.always_scientific;
    bus.emit("settings");
  },
};

function checkThreshold() {
  if (!state._announced && state.mass.gte(balance.threshold(state.tier))) {
    state._announced = true;
    bus.emit("threshold", state.tier);
  }
}

// --- save files -----------------------------------------------------------------------------
// The format is the same as the Godot version's, so its saves and export strings still work.
const KEY = "gravity-well.save";
const BACKUP = "gravity-well.save.bak";
const SAVED = [
  "mass", "peak_mass", "tier", "upgrade_levels", "tier_local", "resilience", "stardust", "galaxies_merged",
  "sp", "universes", "perm_levels", "unlocked_constants", "active_constants", "toggles", "settings", "stats",
];
const now = () => Date.now() / 1000;
const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
const int = (x) => Math.max(0, Math.trunc(Number(x) || 0));
const ints = (x) => Object.fromEntries(Object.entries(obj(x)).map(([k, v]) => [k, int(v)]));
const known = (x) => (Array.isArray(x) ? x.filter((id) => constants.has(id)) : []);

export const saves = {
  enabled: true,
  store: globalThis.localStorage, // tests replace this
  pendingOffline: 0,

  build() {
    if (state.tierNode) state.tier_local[state.tier] = state.tierNode.snapshot();
    const d = Object.fromEntries(SAVED.map((k) => [k, state[k]]));
    return JSON.stringify({ ...d, version: 1, last_saved_unix: now() });
  },
  save() {
    if (!saves.enabled) return false;
    try {
      const old = saves.store.getItem(KEY);
      if (parse(old)) saves.store.setItem(BACKUP, old);
      saves.store.setItem(KEY, saves.build());
      return true;
    } catch {
      return false; // storage is full or blocked
    }
  },
  load() {
    let d = null;
    try {
      d = parse(saves.store.getItem(KEY)) ?? parse(saves.store.getItem(BACKUP));
    } catch {}
    if (d) saves.apply(d);
    else state.applySettings();
    return !!d;
  },
  apply(d) {
    state.reset();
    state.mass = Big.from(d.mass);
    state.peak_mass = Big.max(Big.from(d.peak_mass), state.mass);
    state.tier = clamp(int(d.tier), 1, MAX_TIER);
    state.upgrade_levels = ints(d.upgrade_levels);
    state.tier_local = obj(d.tier_local);
    for (const k of ["resilience", "stardust", "galaxies_merged", "sp", "universes"]) state[k] = int(d[k]);
    state.perm_levels = ints(d.perm_levels);
    state.unlocked_constants = known(d.unlocked_constants);
    state.active_constants = known(d.active_constants);
    Object.assign(state.toggles, obj(d.toggles));
    Object.assign(state.settings, obj(d.settings));
    if (!Array.isArray(state.settings.seen_transitions)) state.settings.seen_transitions = [];
    state.stats = { ...freshStats(), ...obj(d.stats) };
    state.stats.total_mass = Big.from(state.stats.total_mass);
    state.stats.best_peak = Big.from(state.stats.best_peak);
    state._announced = state.mass.gte(balance.threshold(state.tier));
    saves.pendingOffline = clamp(now() - (Number(d.last_saved_unix) || now()), 0, balance.offlineCapSeconds());
    state.applySettings();
  },
  exportString: () => btoa(String.fromCharCode(...new TextEncoder().encode(saves.build()))),
  importString(s) {
    let d = null;
    try {
      d = parse(new TextDecoder().decode(Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0))));
    } catch {}
    if (!d) return false;
    state.tierNode = null;
    saves.apply(d);
    saves.pendingOffline = 0;
    saves.save();
    bus.emit("reload");
    return true;
  },
  hardReset() {
    state.tierNode = null;
    state.reset();
    state.stats = freshStats();
    saves.pendingOffline = 0;
    saves.save();
    bus.emit("reload");
  },
  // Progress from the Godot version that used to be on this site, kept in IndexedDB.
  async importGodotSave() {
    const db = await new Promise((resolve) => {
      const rq = indexedDB.open("/userfs");
      rq.onupgradeneeded = () => rq.transaction.abort(); // it never existed: don't create it
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => resolve(null);
    }).catch(() => null);
    if (!db) return false;
    try {
      const all = db.transaction("FILE_DATA").objectStore("FILE_DATA");
      for (const name of ["save.json", "save.bak.json"]) {
        const file = await new Promise((resolve) => {
          const rq = all.get(`/userfs/godot/app_userdata/Gravity Well/${name}`);
          rq.onsuccess = () => resolve(rq.result);
          rq.onerror = () => resolve(null);
        });
        const d = file?.contents && parse(new TextDecoder().decode(file.contents));
        if (d) {
          saves.apply(d);
          return true;
        }
      }
    } catch {
    } finally {
      db.close();
    }
    return false;
  },
};

function parse(text) {
  try {
    const d = JSON.parse(text);
    return d && typeof d === "object" && "version" in d && "mass" in d ? d : null;
  } catch {
    return null;
  }
}

// The rules. No drawing and no clock in here: every action turns one state of the land into the next.
import { LAND, BED, ROCK, TREE, RUIN } from './land.js';
export { LAND, BED, ROCK, TREE, RUIN };

export const BARREN = 0, SOIL = 1, GRASS = 2, MEADOW = 3, MARSH = 4, ASH = 5, WOOD = 6;
export const COVER = ['Poisoned ground', 'Clean soil', 'Grassland', 'Wildflowers', 'Marsh', 'Ash', 'Woodland'];

/** Everything you can put down. `page` is the stage that unlocks it. */
export const TOOLS = {
  mast: { name: 'Windmast', page: 1, cost: 80, reach: 7, on: 'an outcrop', line: 'Catches the wind and powers machines nearby.' },
  purifier: { name: 'Purifier', page: 1, cost: 40, reach: 3.8, on: 'dry land with power', line: 'Draws the poison out of the ground around it.' },
  pump: { name: 'Pump', page: 1, cost: 50, reach: 0, on: 'a dry river bed with power', line: 'Fills the river bed. Water runs level or down, never up.' },
  sprinkler: { name: 'Sprinkler', page: 1, cost: 40, reach: 4.2, on: 'clean soil near water', line: 'Turns clean soil green. Its water runs level or down, never up.' },
  mole: { name: 'Mole', page: 1, cost: 50, reach: 7, on: 'land beside water', line: 'Digs a channel away from the water, straight ahead.' },
  stone: { name: 'Standing stone', page: 1, cost: 60, reach: 0, on: 'any open land', line: 'Raises an outcrop where there was none.' },
  reeds: { name: 'Reed raft', page: 2, cost: 120, reach: 4.6, on: 'grass by the water', line: 'Turns low grass near water into marsh.' },
  hive: { name: 'Beehive', page: 2, cost: 110, reach: 4.6, on: 'a tree', line: 'Bees carry wildflowers across the grass.' },
  ember: { name: 'Ember', page: 2, cost: 50, reach: 5, on: 'grass', line: 'A careful fire. It climbs level or up, never down, and leaves rich ash. Damp air keeps it small.' },
  nursery: { name: 'Nursery', page: 2, cost: 140, reach: 4.8, on: 'ash', line: 'Raises woodland out of ash.' },
  hut: { name: 'Porter hut', page: 3, cost: 25, reach: 15, on: 'living ground or stone', line: 'Porters walk out, fold up every machine they can reach and send it home.' },
};
export const MACHINES = Object.keys(TOOLS);
const code = Object.fromEntries(MACHINES.map((k, i) => [k, i + 1]));
export const REACH_WATER = 6.5;

/** Who comes back, and what they want to find. Counts are tiles within `reach`. */
export const ANIMALS = {
  hare: { name: 'Hare', reach: 3.4, wants: { meadow: 14 }, line: 'Open flowers to vanish into.' },
  deer: { name: 'Red deer', reach: 5, wants: { open: 16, wood: 12 }, line: 'Grazing beside cover.' },
  otter: { name: 'Otter', reach: 4, wants: { water: 9, marsh: 7 }, line: 'Clear water with soft edges.' },
  heron: { name: 'Heron', reach: 4, wants: { marsh: 14, water: 3 }, quiet: 3, line: 'Still marsh, and nobody humming.' },
  fox: { name: 'Fox', reach: 4, wants: { wood: 9, ruin: 1 }, line: 'A dry den in an old wall, with trees about.' },
  bear: { name: 'Brown bear', reach: 6, wants: { wood: 34, water: 5 }, quiet: 4, line: 'Deep woods, a river, and peace.' },
};
export const WANTS = { meadow: 'wildflowers', open: 'open grass', wood: 'woodland', water: 'water', marsh: 'marsh', ruin: 'ruin' };
export const MIN_ANIMALS = 4;
export const GOALS = { green: .66, marsh: .075, meadow: .17, wood: .24 };
export const DAMP = { mist: 30, rain: 62, wet: 78 };
const PAY = { green: 3, biome: 2, animal: 40, back: 12, page: 260 };

export function begin(map) {
  const A = map.N * map.N, land = map.kind.reduce((n, k) => n + (k === LAND), 0);
  return {
    N: map.N, h: map.h.slice(), kind: map.kind.slice(), prop: map.prop.slice(), cover: new Uint8Array(A), wet: new Uint8Array(A), made: new Uint8Array(A), paid: new Uint8Array(A),
    seeds: map.region.seeds, land, page: 1, mist: 0, rain: 0, homes: [], parcels: 0, placed: 0, away: 0, left: 0,
    need: { green: Math.ceil(land * GOALS.green), marsh: Math.ceil(land * GOALS.marsh), meadow: Math.ceil(land * GOALS.meadow), wood: Math.ceil(land * GOALS.wood) },
  };
}
const FIELDS = ['h', 'kind', 'prop', 'cover', 'wet', 'made', 'paid'];
export function copy(s) { const c = { ...s, homes: s.homes.map((q) => ({ ...q })) }; for (const f of FIELDS) c[f] = s[f].slice(); return c; }
/** Every field is one character a tile, which keeps saved games small. */
export const freeze = (s) => ({ ...s, ...Object.fromEntries(FIELDS.map((f) => [f, Array.from(s[f], (v) => v.toString(36)).join('')])) });
export function thaw(d) { const s = { ...d, homes: d.homes.map((q) => ({ ...q })) }; for (const f of FIELDS) s[f] = (f === 'h' ? Int8Array : Uint8Array).from(d[f], (v) => parseInt(v, 36)); return s; }

// ---------- looking around ----------
const DISCS = new Map();
/** Offsets within a circle, nearest first. */
export function disc(reach) {
  if (!DISCS.has(reach)) { const o = [], n = Math.ceil(reach); for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const d = Math.hypot(x, y); if (d <= reach + .15) o.push([x, y, d]); } DISCS.set(reach, o.sort((a, b) => a[2] - b[2])); }
  return DISCS.get(reach);
}
export function around(s, i, reach) {
  const N = s.N, x = i % N, y = (i / N) | 0, out = [];
  for (const [a, b] of disc(reach)) if (x + a >= 0 && y + b >= 0 && x + a < N && y + b < N) out.push(i + a + b * N);
  return out;
}
export function beside(s, i) { const N = s.N, x = i % N, o = []; if (x) o.push(i - 1); if (x < N - 1) o.push(i + 1); if (i >= N) o.push(i - N); if (i < N * N - N) o.push(i + N); return o; }
export const machineAt = (s, i) => MACHINES[s.made[i] - 1] ?? null;
export function machines(s, name) { const c = name && code[name], o = []; for (let i = 0; i < s.made.length; i++) if (s.made[i] && (!c || s.made[i] === c)) o.push(i); return o; }
const nearest = (s, i, reach, ok) => around(s, i, reach).some(ok);
export const powered = (s, i) => nearest(s, i, TOOLS.mast.reach, (j) => s.made[j] === code.mast);
export const watered = (s, i, reach = REACH_WATER) => nearest(s, i, reach, (j) => s.wet[j]);
export const alive = (c) => c === GRASS || c === MEADOW || c === MARSH || c === WOOD;

export function census(s) {
  const n = { barren: 0, soil: 0, grass: 0, meadow: 0, marsh: 0, ash: 0, wood: 0, water: 0, bed: 0, rock: 0, green: 0, machines: 0 };
  const K = ['barren', 'soil', 'grass', 'meadow', 'marsh', 'ash', 'wood'];
  for (let i = 0; i < s.cover.length; i++) {
    if (s.made[i]) n.machines++;
    if (s.kind[i] === BED) { n.bed++; n.water += s.wet[i]; } else if (s.kind[i] === ROCK) n.rock++; else n[K[s.cover[i]]]++;
  }
  n.green = n.grass + n.meadow + n.marsh + n.wood + n.ash;
  n.damp = Math.min(100, Math.round(30 * n.water / Math.max(1, n.bed) + 38 * Math.min(1.3, n.marsh / s.need.marsh) + 26 * Math.min(1.2, n.wood / s.need.wood) + 8 * n.green / s.land));
  return n;
}

// ---------- placing ----------
/** Why a tool cannot go here, or null when it can. */
export function refuse(s, tool, i, dir = 0) {
  const T = TOOLS[tool], k = s.kind[i], c = s.cover[i];
  if (s.page < T.page) return 'Not yet';
  if (s.made[i]) return 'Something already stands here';
  if (s.homes.some((q) => q.at === i)) return 'Someone lives here';
  if (tool === 'mast') { if (k !== ROCK) return 'Needs an outcrop to stand on'; }
  else if (tool === 'pump') { if (k !== BED) return 'Needs a river bed'; if (s.wet[i]) return 'There is already water here'; if (!powered(s, i)) return 'No power here'; }
  else {
    if (k === BED) return s.wet[i] ? 'That is water' : 'That is the river bed';
    if (k === ROCK && tool !== 'hut') return 'Solid stone';
    if (s.prop[i] === RUIN) return 'A ruin is in the way';
    if (tool !== 'hive' && s.prop[i] === TREE) return 'A tree is in the way';
  }
  if (tool === 'purifier') { if (c > SOIL) return 'This ground is already clean'; if (!powered(s, i)) return 'No power here'; }
  if (tool === 'sprinkler') { if (c === BARREN) return 'The ground is still poisoned'; if (c !== SOIL) return 'Already growing'; if (!watered(s, i)) return 'Too far from water'; }
  if (tool === 'mole') { if (!beside(s, i).some((j) => s.wet[j])) return 'Start beside water'; if (!channel(s, i, dir).length) return 'No way through in this direction'; }
  if (tool === 'reeds') { if (c !== GRASS && c !== MEADOW) return 'Needs grass'; if (!watered(s, i, 2)) return 'Needs to be by the water'; }
  if (tool === 'hive') { if (s.prop[i] !== TREE && c !== WOOD) return 'Needs a tree'; }
  if (tool === 'ember') { if (c !== GRASS && c !== MEADOW) return 'Needs dry grass'; }
  if (tool === 'nursery' && c !== ASH) return 'Needs ash';
  if (tool === 'hut' && k === LAND && !alive(c) && c !== ASH) return 'Needs living ground';
  if (s.seeds < T.cost) return 'Not enough seeds';
  return null;
}
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** Where a mole would dig: straight on over level or falling ground. */
export function channel(s, i, dir) {
  const N = s.N, [a, b] = DIRS[dir], out = []; let x = i % N, y = (i / N) | 0, level = Math.max(...beside(s, i).filter((j) => s.wet[j]).map((j) => s.h[j]), -1);
  if (level < s.h[i]) return out; // water cannot climb out of the river
  for (let k = 0; k < TOOLS.mole.reach; k++, x += a, y += b) {
    if (x < 0 || y < 0 || x >= N || y >= N) break;
    const j = y * N + x; if (s.kind[j] !== LAND || s.h[j] > level || s.prop[j] || s.made[j]) break;
    level = s.h[j]; out.push(j);
  }
  return out;
}

/** Does it, and reports what changed as [{ i, what, from, to, wait }]. The state is changed in place. */
export function place(s, tool, i, dir = 0) {
  const log = []; s.seeds -= TOOLS[tool].cost; s.placed++;
  if (tool === 'mole') { for (const j of channel(s, i, dir)) { log.push({ i: j, what: 'dig', wait: log.length * 2 }); s.kind[j] = BED; s.cover[j] = 0; } }
  else if (tool === 'stone') { s.kind[i] = ROCK; s.cover[i] = 0; log.push({ i, what: 'rise', wait: 0 }); }
  else if (tool === 'ember') burn(s, i, log);
  else { s.made[i] = code[tool]; if (tool === 'hive') s.prop[i] = s.prop[i] || TREE; }
  settle(s, log, i); return log;
}
/** How far a fire runs: wide in dry air, hardly at all in damp. */
export const fire = (s) => census(s).damp >= DAMP.wet ? 2 : TOOLS.ember.reach;
function burn(s, i, log) {
  const steps = new Map([[i, 0]]), q = [i], reach = fire(s);
  for (let k = 0; k < q.length; k++) {
    const j = q[k], d = steps.get(j); log.push({ i: j, what: 'burn', from: s.cover[j], to: ASH, wait: d * 2 }); 
    if (d < reach) for (const n of beside(s, j)) if (!steps.has(n) && s.kind[n] === LAND && (s.cover[n] === GRASS || s.cover[n] === MEADOW) && s.h[n] >= s.h[j]) { steps.set(n, d + 1); q.push(n); }
  }
  for (const j of q) s.cover[j] = ASH;
}
/** Water finds its level and every machine does its work. Order of placing never matters. */
export function settle(s, log = [], from = -1) {
  const N = s.N, far = (i, j) => Math.hypot(i % N - j % N, ((i / N) | 0) - ((j / N) | 0));
  const turn = (i, to, wait) => {
    const was = s.cover[i]; if (was === to) return; s.cover[i] = to; log.push({ i, what: 'cover', from: was, to, wait });
    if (alive(to) && !(s.paid[i] & 1)) { s.paid[i] |= 1; s.seeds += PAY.green; }
    if ((to === MEADOW || to === MARSH || to === WOOD) && !(s.paid[i] & 2)) { s.paid[i] |= 2; s.seeds += PAY.biome; }
  };
  // water: out from every pump, and from water already here into any new channel
  const q = [], step = new Map();
  for (let i = 0; i < s.wet.length; i++) if (s.wet[i]) { q.push(i); step.set(i, 0); }
  for (const i of machines(s, 'pump')) if (!s.wet[i]) { q.push(i); step.set(i, 0); s.wet[i] = 1; log.push({ i, what: 'fill', wait: 0 }); }
  for (let k = 0; k < q.length; k++) for (const j of beside(s, q[k])) if (s.kind[j] === BED && !s.wet[j] && s.h[j] <= s.h[q[k]]) { s.wet[j] = 1; step.set(j, step.get(q[k]) + 1); q.push(j); log.push({ i: j, what: 'fill', wait: step.get(j) }); }
  const work = (name, reach, ok, to) => { for (const m of machines(s, name)) for (const j of around(s, m, reach)) if (s.kind[j] === LAND && ok(j, m)) turn(j, to(j), far(m, j) * 2 + (m === from ? 2 : 0)); };
  work('purifier', TOOLS.purifier.reach, (j, m) => s.cover[j] === BARREN && powered(s, m), () => SOIL);
  work('sprinkler', TOOLS.sprinkler.reach, (j, m) => s.cover[j] === SOIL && s.h[j] <= s.h[m], () => GRASS);
  const shore = (j) => watered(s, j, 4);
  work('reeds', TOOLS.reeds.reach, (j, m) => (s.cover[j] === GRASS || s.cover[j] === MEADOW) && s.h[j] <= s.h[m] && shore(j), () => MARSH);
  work('hive', TOOLS.hive.reach, (j) => s.cover[j] === GRASS, () => MEADOW);
  work('nursery', TOOLS.nursery.reach, (j) => s.cover[j] === ASH, () => WOOD);
  // the weather wakes up as the land does
  const n = census(s);
  if (!s.mist && n.damp >= DAMP.mist) { s.mist = 1; log.push({ i: from, what: 'mist', wait: 0 }); }
  if (s.mist) { // sleeping seed: grass creeps one tile into clean soil
    const creep = []; for (let i = 0; i < s.cover.length; i++) if (s.kind[i] === LAND && s.cover[i] === SOIL && beside(s, i).some((j) => alive(s.cover[j]) && s.kind[j] === LAND)) creep.push(i);
    for (const i of creep) turn(i, GRASS, 12 + (i * 7 % 11));
  }
  if (!s.rain && s.page > 1 && n.damp >= DAMP.rain) {
    s.rain = 1; log.push({ i: from, what: 'rain', wait: 0 });
    for (let i = 0; i < s.cover.length; i++) if (s.kind[i] === LAND && (s.cover[i] === BARREN || s.cover[i] === SOIL)) turn(i, GRASS, 30 + (i * 13 % 47));
    for (let i = 0; i < s.wet.length; i++) if (s.kind[i] === BED && !s.wet[i]) { s.wet[i] = 1; log.push({ i, what: 'fill', wait: 34 + (i * 7 % 31) }); }
  }
  // a finished page turns by itself
  const c = census(s);
  if (s.page === 1 && c.green >= s.need.green) { s.page = 2; s.seeds += PAY.page; log.push({ i: from, what: 'page', to: 2, wait: 0 }); }
  if (s.page === 2 && c.marsh >= s.need.marsh && c.meadow >= s.need.meadow && c.wood >= s.need.wood) { s.page = 3; s.seeds += PAY.page; log.push({ i: from, what: 'page', to: 3, wait: 0 }); }
  return log;
}

/** What a placement would do, worked out on a copy, so that what you are shown is exactly what you get. */
export function preview(s, tool, i, dir = 0) {
  const why = refuse(s, tool, i, dir), t = TOOLS[tool], out = { ok: !why, why, cost: t.cost, tiles: [], gain: 0, dig: [] };
  if (why) return out;
  const c = copy(s); out.log = place(c, tool, i, dir); out.gain = c.seeds - s.seeds + t.cost - PAY.page * (c.page - s.page);
  const big = new Set(['mist', 'rain', 'page']); out.big = out.log.filter((q) => big.has(q.what)).map((q) => q.what);
  out.tiles = [...new Set(out.log.filter((q) => !big.has(q.what)).map((q) => q.i))]; out.after = c; return out;
}

// ---------- animals ----------
export function home(s, who, i) {
  const a = ANIMALS[who], n = { meadow: 0, open: 0, wood: 0, water: 0, marsh: 0, ruin: 0 };
  let why = null; const land = s.kind[i] === LAND && alive(s.cover[i]) && s.prop[i] !== RUIN && !s.made[i];
  for (const j of around(s, i, a.reach)) {
    if (s.kind[j] === BED) n.water += s.wet[j];
    else if (s.kind[j] === LAND) { const c = s.cover[j]; if (c === MEADOW) { n.meadow++; n.open++; } else if (c === GRASS) n.open++; else if (c === WOOD) n.wood++; else if (c === MARSH) n.marsh++; if (s.prop[j] === RUIN) n.ruin++; }
  }
  const noisy = a.quiet ? around(s, i, a.quiet).filter((j) => s.made[j]).length : 0;
  const wants = Object.entries(a.wants).map(([k, need]) => ({ k, need, have: n[k], ok: n[k] >= need }));
  if (s.page < 3) why = 'Not yet'; else if (s.homes.some((q) => q.who === who)) why = 'Already home'; else if (!land) why = 'Needs living ground'; else if (s.homes.some((q) => q.at === i)) why = 'Someone lives here';
  else if (wants.some((w) => !w.ok)) why = 'Not quite home'; else if (noisy) why = 'Too close to machines';
  return { ok: !why, why, wants, noisy, tiles: around(s, i, a.reach) };
}
export function settleIn(s, who, i) { s.homes.push({ who, at: i }); s.seeds += PAY.animal; }

// ---------- leaving ----------
/** Every tile porters can walk to from a hut. They do not swim, and each cliff costs them a climb. */
export function walk(s, i, reach = TOOLS.hut.reach) {
  const d = new Map([[i, 0]]), from = new Map(), rows = [[i]];
  for (let e = 0; e <= reach; e++) for (const j of rows[e] ?? []) if (d.get(j) === e) for (const n of beside(s, j)) {
    if (s.kind[n] === BED || s.prop[n] === RUIN) continue;
    const c = e + 1 + 2 * Math.abs(s.h[n] - s.h[j]); if (c <= reach && c < (d.get(n) ?? 99)) { d.set(n, c); from.set(n, j); (rows[c] ??= []).push(n); }
  }
  return { d, from };
}
/** Machines a hut here would clear, each with the tile a porter stands on to reach it. */
export function collects(s, i) {
  const { d, from } = walk(s, i), out = [];
  for (const m of machines(s)) {
    if (s.made[m] === code.hut || m === i) continue;
    // walk up to it, or failing that throw a line across the water
    const near = [m, ...beside(s, m)].filter((j) => d.has(j)).sort((a, b) => d.get(a) - d.get(b))[0], at = near ?? around(s, m, 4.6).find((j) => d.has(j));
    if (at !== undefined) out.push({ m, at, steps: d.get(at), line: near === undefined });
  }
  return { list: out.sort((a, b) => a.steps - b.steps), d, from };
}
export function fold(s, m) { s.made[m] = 0; s.seeds += PAY.back; s.away++; }
/** What still keeps us here. */
export function remaining(s) {
  const n = machines(s).filter((i) => s.made[i] !== code.hut).length;
  return { machines: n, animals: Math.max(0, MIN_ANIMALS - s.homes.length), ready: s.page === 3 && !n && s.homes.length >= MIN_ANIMALS };
}
/** When seeds run out, another parcel drifts down. Nobody gets stuck. */
export function parcel(s) { s.seeds += 150; s.parcels++; }
export function broke(s) {
  if (s.page === 3) return s.seeds < TOOLS.hut.cost;
  return s.seeds < (s.page === 1 ? 80 : 120);
}

// The village layout and everything that runs by the clock: day and night, rain, the fair and the
// neighbours. All of it is a function of the time, so every player sees the same thing without
// the server having to send it.
import { hash, clamp, smooth, lerp, TAU } from './math.js';
import { CROPS, NPCS, TILES } from './data.js';

// ---------- layout ----------

export const PLOTS = 12, PLOT_R = 22, STEP = 1.7, RING = 13.5, WATER = -.55;
/** Which plots belong to neighbours; players get the rest. */
export const NPC_PLOTS = [1, 4, 7, 10];
export const PLAYER_PLOTS = [0, 6, 3, 9, 2, 8, 5, 11];
export const SHOP = { a: -Math.PI / 2, r: 8.6 }, FAIR = { a: Math.PI / 2, r: 8.6 };
export const LOGS = [0, 1, 2, 3].map((i) => ({ a: i * TAU / 4, r: 3.6 }));
export const LAMPS = [0, 1, 2, 3, 4, 5].map((i) => polar((i + .25) * TAU / 6, 16.2));

export function polar(a, r) { return [Math.sin(a) * r, Math.cos(a) * r]; }
export const plotAngle = (i) => i / PLOTS * TAU;
/** Plot-local to world: x along the front, z away from the village green. */
export function plotPoint(i, x, z) {
  const a = plotAngle(i), [cx, cz] = polar(a, PLOT_R), c = Math.cos(a), s = Math.sin(a);
  return [cx + x * c + z * s, cz - x * s + z * c];
}
export const tilePoint = (i, tile) => plotPoint(i, (tile % 4 - 1.5) * STEP, ((tile / 4 | 0) - 1) * STEP);
export const gate = (i) => plotPoint(i, 0, -4.4);

export function shore(a) { return 42 + 2 * Math.sin(a * 3) + 1.4 * Math.sin(a * 5 + 1); }
export function height(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(x, z);
  const hills = smooth(31, 36, r) * (.9 + .8 * Math.sin(x * .21 + 1) * Math.cos(z * .19));
  return hills * (1 - smooth(-7, -1, r - shore(a))) - smooth(-4, 3, r - shore(a)) * 2.4;
}

// ---------- the clock ----------

export const DAY = 720, FAIR_MS = 600000, RAIN = 240;
export const dayPhase = (ms) => (ms / 1000 / DAY) % 1;
export const isNight = (ms) => { const p = dayPhase(ms); return p > .7 && p < .96; };
export function rain(ms) {
  const s = ms / 1000, block = Math.floor(s / RAIN), at = s - block * RAIN;
  return hash(block, 77) < .2 ? smooth(0, 12, at) * (1 - smooth(75, 90, at)) : 0;
}
export const fairRound = (ms) => Math.floor(ms / FAIR_MS);
export const fairLeft = (ms) => FAIR_MS - ms % FAIR_MS;
/** What each neighbour brought to the fair this round, once they have turned up. */
export function npcEntries(ms) {
  const round = fairRound(ms), into = ms % FAIR_MS / 1000;
  return NPCS.map((n, i) => {
    const c = Math.floor(hash(round, i, 1) * 6);
    const size = .8 + hash(round, i, 2) * .9 + (hash(round, i, 3) < .12 ? .8 : 0);
    return { npc: i, name: n.name, at: 20 + i * 45, item: { c, k: Math.round(CROPS[c].kg * size * 100) / 100, v: 0 } };
  }).filter((e) => into > e.at);
}

// ---------- neighbours ----------

const SLOT = 45, SPEED = 2.4;
const SPOTS = [
  ...[.5, 1.5, 2.5, 3.5].map((q) => ({ a: q * TAU / 4, r: 4.4, act: 'fire' })),
  { a: SHOP.a - .12, r: 11.4, act: 'look' }, { a: FAIR.a + .12, r: 11.4, act: 'look' },
];
function spot(i, slot) {
  const h = hash(i, slot, 5);
  // each neighbour has their own fireside place, so nobody stands inside somebody else
  if (h < .45) return { a: plotAngle(NPC_PLOTS[i]), r: PLOT_R - 4.3, act: 'farm' };
  if (h < .75) return SPOTS[i];
  if (h < .85) return { ...SPOTS[4], a: SPOTS[4].a - i * .1 };
  if (h < .93) return { ...SPOTS[5], a: SPOTS[5].a + i * .1 };
  return { a: plotAngle(NPC_PLOTS[(i + 1 + Math.floor(hash(i, slot, 6) * 3)) % 4]) + .1, r: PLOT_R - 5, act: 'visit' };
}
/** Out to the ring path, round it, and in again. */
function route(from, to, dist) {
  const out = Math.abs(from.r - RING), turn = ((to.a - from.a) % TAU + TAU + Math.PI) % TAU - Math.PI, arc = Math.abs(turn) * RING;
  const total = arc ? out + arc + Math.abs(to.r - RING) : 0;
  const d = Math.min(dist, total);
  let a = from.a, r = lerp(from.r, RING, out ? clamp(d / out) : 1), yaw = from.a + (from.r > RING ? Math.PI : 0);
  if (d > out) { a = from.a + clamp((d - out) / arc) * turn; r = RING; yaw = a + Math.sign(turn) * Math.PI / 2; }
  if (d > out + arc) { r = RING + (d - out - arc) * Math.sign(to.r - RING); yaw = to.a + (to.r < RING ? Math.PI : 0); }
  const [x, z] = polar(a, r);
  return { x, z, yaw, done: dist >= total };
}
/** Where neighbour i is, which way they face and what they are doing. */
export function npcAt(i, ms) {
  const s = ms / 1000 + i * 11, slot = Math.floor(s / SLOT), to = spot(i, slot);
  const p = route(spot(i, slot - 1), to, (s - slot * SLOT) * SPEED);
  if (!p.done) return { ...p, act: 'walk', speed: SPEED };
  const yaw = to.act === 'fire' || to.act === 'look' ? to.a + Math.PI : to.a;
  return { ...p, yaw, act: to.act, speed: 0 };
}

const CYCLE = 300;
export const npcCycle = (i, ms) => Math.floor((ms / 1000 + i * 71) / CYCLE);
/** A neighbour's plot. It pauses, thirsty, for part of each cycle so players can help. */
export function npcTiles(i, ms, isHelped) {
  const f = (ms / 1000 + i * 71) / CYCLE % 1, cycle = npcCycle(i, ms);
  return Array.from({ length: TILES }, (_, t) => {
    if (t >= 8) return null;
    const k = f - .04 - t * .008;
    if (k < 0 || f > .97) return { c: -1 };
    const c = Math.floor(hash(cycle, i, t >> 2) * 6), dry = k > .3 && k < .52 && !isHelped?.(t);
    const g = k < .3 ? k / .6 : k < .52 ? .5 : Math.min(1, .5 + (k - .52) / .6);
    return { c, g, lim: dry ? g : 1, q: 0 };
  });
}

// The world keeps its place between visits, packed small enough for browser storage.
import { World, W, H } from './world.js'; import { Life } from './life.js'; import { Colony } from './colony.js';
const KEY = 'underfoot.world', GRIDS = ['mat', 'moist', 'tone', 'plan', 'held'];
const pump = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export function fresh(seed) { const w = new World(seed); w.generate(); const life = new Life(w); life.begin(); const col = new Colony(w, life); col.found(true); return { w, life, col }; }
// Worlds from before nests had shafts: keep the old rooms as they are, and dig on downward from the queen.
function modernise(col) {
  for (const r of col.rooms) if (r.rx) Object.assign(r, { x0: r.x - r.rx - 2, x1: r.x + r.rx + 2, y0: r.y - r.ry - 2, y1: r.y + r.ry + 2, sx: r.x - r.rx - 8, side: 1, floor: r.y + 3, level: 1, len: r.rx * 2, max: r.rx * 2, full: true });
  const q = col.rooms.find((r) => r.type === 0); col.sites = []; col.shafts = q ? [{ x: q.x, y: q.y, side: 1, level: 2, born: 0 }] : [];
}
// Worlds from before ant hills: the highest tunnel is the way in, and the hill starts from the ground as it is now.
function findDoor(col) {
  const { plan, ground } = col.w, i = plan.findIndex((p) => p === 1); col.doors = []; col.land = [...ground]; if (i < 0) return;
  const y = (i / W) | 0; let x = i % W, n = 0; while (plan[y * W + x + n] === 1) n++; col.addDoor(x + (n >> 1), y + 2);
}
// Worlds from when the ground was shallower: old rooms stay as they are, and shafts that had reached the bottom can go on down.
const SHALLOW = 360;
function settleIn(col) { for (const r of col.rooms) if (!r.gap) r.full = true; for (const s of col.shafts) { s.done = false; s.bends ||= [{ x: s.x, y: s.y, level: s.level }]; } }
let busy = false;
export async function save({ w, life, col }) {
  if (busy || typeof CompressionStream === 'undefined') return; busy = true;
  try {
    const n = W * H, all = new Uint8Array(n * 5); GRIDS.forEach((g, k) => all.set(w[g], n * k)); for (let i = n; i < n * 3; i++) all[i] &= 0xf0; // shades need not be exact
    const { ants, rooms, queen, nextId, hunger, shafts, sites, spent, tamped, most, doors, land, moved, noQueen, settled } = col, brood = col.brood.map((b) => ({ ...b, held: false }));
    const head = { v: 4, seed: w.seed, time: w.time, sky: w.sky, plants: life.plants, col: { rooms, queen, nextId, hunger, shafts, sites, spent, tamped, most, doors, land, moved, noQueen, settled, brood, ants: ants.map((a) => ({ ...a, held: null, job: a.load ? a.job : 'idle' })) } };
    const z = await pump(all, new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
    localStorage.setItem(KEY, JSON.stringify({ head, grid: btoa(s) }));
  } catch { /* storage full or blocked: the world just isn't kept */ } finally { busy = false; }
}
export async function load() {
  try {
    const { head, grid } = JSON.parse(localStorage.getItem(KEY)); if (!(head.v >= 2 && head.v <= 4)) return null;
    const all = await pump(Uint8Array.from(atob(grid), (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw')), n = head.v < 4 ? W * SHALLOW : W * H; if (all.length !== n * (head.v === 2 ? 4 : 5)) return null;
    const w = new World(head.seed), keep = head.v < 4 ? n - 20 * W : n; if (head.v < 4) w.generate(SHALLOW - 20); // a shallow world is laid on top of deeper ground, in place of its bedrock
    w.time = head.time; w.sky = head.sky; GRIDS.forEach((g, k) => { if (all.length > n * k) w[g].set(all.subarray(n * k, n * k + keep)); else w[g].fill(1); }); w.findGround();
    const life = new Life(w); life.plants = head.plants; life.stamp();
    const col = new Colony(w, life); Object.assign(col, head.col); if (head.v === 2) modernise(col); if (!head.col.doors) findDoor(col); if (head.v < 4) settleIn(col); for (const k in col.f) col.sense(k); col.manage(); return { w, life, col };
  } catch { return null; }
}

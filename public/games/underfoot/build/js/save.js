// The world keeps its place between visits, packed small enough for browser storage.
import { World, W, H, DIG, rnd } from './world.js'; import { Life } from './life.js'; import { Colony } from './colony.js';
const KEY = 'underfoot.world', GRIDS = ['mat', 'moist', 'tone', 'plan', 'held'];
const pump = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export function fresh(seed) { const w = new World(seed); w.generate(); const life = new Life(w); life.begin(); const col = new Colony(w, life); col.found(true); return { w, life, col }; }
// Worlds from before nests had shafts: keep the old rooms as they are.
function modernise(col) { for (const r of col.rooms) if (r.rx) Object.assign(r, { x0: r.x - r.rx - 2, x1: r.x + r.rx + 2, y0: r.y - r.ry - 2, y1: r.y + r.ry + 2, sx: r.x - r.rx - 8, side: 1, floor: r.y + 3, level: 1, len: r.rx * 2, max: r.rx * 2 }); }
// Worlds from before ant hills: the highest tunnel is the way in, and the hill starts from the ground as it is now.
function findDoor(col) {
  const { plan, ground } = col.w, i = plan.findIndex((p) => p === 1); col.doors = []; col.land = [...ground]; if (i < 0) return;
  const y = (i / W) | 0; let x = i % W, n = 0; while (plan[y * W + x + n] === 1) n++; col.addDoor(x + (n >> 1), y + 2);
}
const SHALLOW = 360;
// Worlds from when ants dug to a shared plan. What they have dug stays as it is; what was only planned is dropped, and tunnels go on from where they ended.
function setFree(col, shafts) {
  const { plan, mat } = col.w; for (let i = 0; i < plan.length; i++) if (plan[i] && DIG[mat[i]]) plan[i] = 0;
  for (const r of col.rooms) Object.assign(r, { full: true, stop: true, fixed: true, series: 0, luck: 1, grow: false, size: undefined });
  col.heads = []; col.spots = []; col.corners = [];
  for (const r of [...col.rooms]) if (r.type && col.size(r) < 8) col.drop(r); // never dug
  for (const s of shafts.length ? shafts : [col.queen || col.rooms[0] || col.doors[0]]) {
    let at = -1, best = 90; for (let i = 0; i < plan.length; i++) if (plan[i] === 1 && !mat[i]) { const d = Math.hypot(i % W - s.x, ((i / W) | 0) - s.y); if (d < best) { best = d; at = i; } } if (at < 0) continue;
    const x = at % W, y = (at / W) | 0, series = Math.min(3, col.heads.length); col.heads.push({ x, y, a: Math.PI * (s.side > 0 ? .25 : .75), left: 14, series, main: !series, axis: x, on: true });
    for (const b of s.bends || []) if (plan[b.y * W + b.x] === 1) { col.corners.push({ x: b.x, y: b.y, series }); for (const side of [1, -1]) col.spots.push({ x: b.x, y: b.y, side, series }); }
  }
  col.series = Math.max(1, Math.min(4, col.heads.length)); for (const a of col.ants) a.zeal = rnd() ** 5 * 6;
}
let busy = false;
export async function save({ w, life, col }) {
  if (busy || typeof CompressionStream === 'undefined') return; busy = true;
  try {
    const n = W * H, all = new Uint8Array(n * 5); GRIDS.forEach((g, k) => all.set(w[g], n * k)); for (let i = n; i < n * 3; i++) all[i] &= 0xf0; // shades need not be exact
    const { ants, rooms, queen, nextId, hunger, heads, spots, corners, series, tamped, pockets, most, doors, land, moved, noQueen, settled } = col, brood = col.brood.map((b) => ({ ...b, held: false }));
    const head = { v: 5, seed: w.seed, time: w.time, sky: w.sky, plants: life.plants, col: { rooms, queen, nextId, hunger, heads, spots, corners, series, tamped, pockets, most, doors, land, moved, noQueen, settled, brood, ants: ants.map((a) => ({ ...a, held: null, job: a.load ? a.job : 'idle' })) } };
    const z = await pump(all, new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
    localStorage.setItem(KEY, JSON.stringify({ head, grid: btoa(s) }));
  } catch { /* storage full or blocked: the world just isn't kept */ } finally { busy = false; }
}
export async function load() {
  try {
    const { head, grid } = JSON.parse(localStorage.getItem(KEY)); if (!(head.v >= 2 && head.v <= 5)) return null;
    const all = await pump(Uint8Array.from(atob(grid), (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw')), n = head.v < 4 ? W * SHALLOW : W * H; if (all.length !== n * (head.v === 2 ? 4 : 5)) return null;
    const w = new World(head.seed), keep = head.v < 4 ? n - 20 * W : n; if (head.v < 4) w.generate(SHALLOW - 20); // a shallow world is laid on top of deeper ground, in place of its bedrock
    w.time = head.time; w.sky = head.sky; GRIDS.forEach((g, k) => { if (all.length > n * k) w[g].set(all.subarray(n * k, n * k + keep)); else w[g].fill(1); }); w.findGround();
    const life = new Life(w); life.plants = head.plants; life.stamp();
    const col = new Colony(w, life); const { shafts, sites, spent, ...kept } = head.col; Object.assign(col, kept); if (head.v === 2) modernise(col); if (!kept.doors) findDoor(col); if (head.v < 5) setFree(col, shafts || []); for (const k in col.f) col.sense(k); col.manage(); return { w, life, col };
  } catch { return null; }
}

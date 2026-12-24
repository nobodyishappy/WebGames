// The world keeps its place between visits, packed small enough for browser storage.
import { World, W, H } from './world.js'; import { Life } from './life.js'; import { Colony } from './colony.js';
const KEY = 'underfoot.world', GRIDS = ['mat', 'moist', 'tone', 'plan'];
const pump = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export function fresh(seed) { const w = new World(seed); w.generate(); const life = new Life(w); life.begin(); const col = new Colony(w, life); col.found(true); return { w, life, col }; }
let busy = false;
export async function save({ w, life, col }) {
  if (busy || typeof CompressionStream === 'undefined') return; busy = true;
  try {
    const n = W * H, all = new Uint8Array(n * 4); GRIDS.forEach((g, k) => all.set(w[g], n * k)); for (let i = n; i < n * 3; i++) all[i] &= 0xf0; // shades need not be exact
    const { ants, rooms, queen, nextId, hunger, back, moved, noQueen, settled } = col, brood = col.brood.map((b) => ({ ...b, held: false }));
    const head = { v: 2, seed: w.seed, time: w.time, sky: w.sky, plants: life.plants, col: { rooms, queen, nextId, hunger, back, moved, noQueen, settled, brood, ants: ants.map((a) => ({ ...a, held: null, job: a.load ? a.job : 'idle' })) } };
    const z = await pump(all, new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
    localStorage.setItem(KEY, JSON.stringify({ head, grid: btoa(s) }));
  } catch { /* storage full or blocked: the world just isn't kept */ } finally { busy = false; }
}
export async function load() {
  try {
    const { head, grid } = JSON.parse(localStorage.getItem(KEY)); if (head.v !== 2) return null;
    const all = await pump(Uint8Array.from(atob(grid), (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw')), n = W * H; if (all.length !== n * 4) return null;
    const w = new World(head.seed); w.time = head.time; w.sky = head.sky; GRIDS.forEach((g, k) => w[g].set(all.subarray(n * k, n * (k + 1)))); w.findGround();
    const life = new Life(w); life.plants = head.plants; life.stamp();
    const col = new Colony(w, life); Object.assign(col, head.col); for (const k in col.f) col.sense(k); col.manage(); return { w, life, col };
  } catch { return null; }
}

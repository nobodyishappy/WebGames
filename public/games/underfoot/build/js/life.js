// Plants: they root, seed, wither and rot, and feed the colony.
import { W, H, M, SOLID, rnd } from './world.js';
export const KINDS = {
  grass: { tall: [22, 48], grow: .55, seeds: 34 }, clover: { tall: [9, 17], grow: .35, seeds: 30 }, dandelion: { tall: [20, 34], grow: .5, seeds: 26 },
  fern: { tall: [16, 30], grow: .3, seeds: 60 }, mushroom: { tall: [7, 16], grow: 1.1, seeds: 1e9 },
};
export const lean = (p, h) => p.bend * (h / p.full) ** 2; // sideways offset at height h
const MAXP = 64;

export class Life {
  constructor(world) {
    this.w = world; this.plants = [];
  }
  begin() {
    for (let k = 0; k < 400 && this.plants.length < 38; k++) { const p = this.sprout((4 + rnd() * (W - 8)) | 0); if (p) p.h = p.full * (.3 + rnd() * .7); }
    this.stamp();
  }
  sprout(x, kind) {
    const w = this.w, y = w.ground[x], i = y * W + x, m = w.mat[i];
    if (this.plants.length >= MAXP || (m !== M.SOIL && m !== M.LOOSE && m !== M.SAND) || w.plan[i] || w.plan[i - W] || w.moist[i] < 40 || w.mat[i - W] === M.WATER) return null;
    if (this.plants.some((p) => Math.abs(p.x - x) < 5)) return null;
    const r = rnd(); kind ||= r < .5 ? 'grass' : r < .7 ? 'clover' : r < .88 ? 'dandelion' : 'fern';
    const [a, b] = KINDS[kind].tall, full = a + rnd() * (b - a);
    const p = { x, y, kind, h: 1, full, bend: (rnd() - .5) * full * .55, age: 0, hp: 1, seedT: 10 + rnd() * 30, s: (rnd() * 1e6) | 0 };
    this.plants.push(p); return p;
  }
  stamp() {
    const v = this.w.veg; v.fill(0);
    this.plants.forEach((p, n) => { for (let h = 0; h < p.h; h++) { const x = Math.round(p.x + lean(p, h)), y = Math.round(p.y - 1 - h); if (x > 0 && x < W - 1 && y > 1) v[y * W + x] = n + 1; } });
  }
  step() {
    if (this.w.tick % 30 === 0) this.growAll();
  }
  growAll() {
    const w = this.w, winter = w.season === 3, warm = [1.25, 1, .5, 0][w.season];
    for (const p of this.plants) {
      p.age++;
      let y = p.y; // stay rooted as the surface builds up or washes away
      if (SOLID[w.mat[(y - 1) * W + p.x]]) y--; else if (!SOLID[w.mat[y * W + p.x]]) y++;
      const below = w.mat[y * W + p.x], buried = SOLID[w.mat[(y - 3) * W + p.x]] || w.plan[(y - 1) * W + p.x]; // under the soil, or trampled in the nest's entrance
      p.y = y;
      const top = Math.min(H - 6, y + 2) * W + p.x, deep = Math.min(H - 6, y + 2 + Math.min(12, (p.h * .4) | 0)) * W + p.x; // the taller the plant, the deeper it can drink
      const i = w.moist[deep] > w.moist[top] ? deep : top, wet = w.moist[i], drowned = w.mat[(y - 4) * W + p.x] === M.WATER;
      const happy = wet > 35 && !buried && !drowned && SOLID[below];
      p.hp += happy ? .03 : buried || !SOLID[below] ? -.12 : -.012;
      if (p.kind === 'mushroom') p.hp -= p.age > 70 || winter ? .1 : 0; else if (p.age > 420 + p.s % 500) p.hp -= .06;
      if (p.hp > 1) p.hp = 1;
      if (happy && p.h < p.full) { p.h = Math.min(p.full, p.h + KINDS[p.kind].grow * (p.kind === 'mushroom' ? 1 : warm * (.4 + w.sun))); if (wet > 3 && rnd() < .5) w.moist[i] -= 3; }
      if (p.h > p.full * .8 && !winter && (p.seedT -= w.season === 2 ? 1.7 : 1) < 0) {
        p.seedT = 1.7 * KINDS[p.kind].seeds * (.6 + rnd() * .8);
        const x = Math.round(p.x + lean(p, p.h) + (rnd() - .5) * 8), j = Math.round(p.y - p.h) * W + x; if (x > 1 && x < W - 2 && j > W && w.mat[j] === M.AIR) w.set(j, M.SEED);
      }
    }
    this.plants = this.plants.filter((p) => p.hp > 0);
    if (!winter) {
      const thin = this.plants.length < 42; if (rnd() < (thin ? .5 : .16)) for (let k = thin ? 5 : 1; k > 0 && !this.sprout((4 + rnd() * (W - 8)) | 0); k--); // bare ground fills in quickly
      const x = (4 + rnd() * (W - 8)) | 0; if ((w.rain > .2 || w.season === 2) && w.moist[w.ground[x] * W + x] > 150 && rnd() < .3) this.sprout(x, 'mushroom');
    }
    this.stamp();
  }
}

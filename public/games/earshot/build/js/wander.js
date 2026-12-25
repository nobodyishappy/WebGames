// Endless islands. Each is made from its number, then played through once in private, so it can always be finished.
import * as L from './logic.js';
import { moves } from './solver.js';
import { random, hash, clamp } from './math.js';

const FIRST = ['Quiet', 'Lost', 'Hollow', 'Patient', 'Crooked', 'Long', 'Sleepy', 'Salt', 'Half', 'Borrowed', 'Windy', 'Slow', 'Far', 'Lopsided', 'Humming', 'Stubborn'];
const LAST = ['Verse', 'Ledge', 'Refrain', 'Meadow', 'Landing', 'Echo', 'Shelf', 'Interval', 'Bluff', 'Measure', 'Basin', 'Coda', 'Step', 'Chorus', 'Ridge', 'Rest'];

function draft(r, n) {
  const w = 7 + Math.floor(r() * 3), h = 6 + Math.floor(r() * 3), seed = r() * 100, g = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot((x + .5 - w / 2) / (w / 2), (y + .5 - h / 2) / (h / 2)) + (hash(x, y, seed) - .5) * .28;
    g.push(d < 1.04 ? 1 : -1);
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x), pick = () => { for (;;) { const i = Math.floor(r() * g.length); if (g[i] > 0) return i; } };
  for (let k = 1 + Math.floor(r() * 2.4); k > 0; k--) { // hills
    const c = pick(), big = 1.1 + r() * 1.1;
    for (let i = 0; i < g.length; i++) { const d = Math.hypot((i % w) - (c % w), ((i / w) | 0) - ((c / w) | 0)); if (g[i] > 0 && d <= big) g[i] = Math.min(3, Math.max(g[i], d < .8 && r() < .5 ? 3 : 2)); }
  }
  for (let k = 1 + Math.floor(r() * 1.6); k > 0; k--) { // hollows: a wandering dry stream bed
    let i = pick();
    for (let s = 2 + Math.floor(r() * 5); s > 0; s--) { g[i] = 0; const [dx, dy] = L.DIRS[Math.floor(r() * 4)], j = at((i % w) + dx, ((i / w) | 0) + dy); if (j >= 0 && g[j] >= 0) i = j; }
  }
  const chars = g.map((v) => (v < 0 ? '.' : String(v)));
  for (let k = Math.floor(r() * 3); k > 0; k--) chars[pick()] = '#';
  if (n > 2) for (let k = Math.floor(r() * 2.2); k > 0; k--) { const i = pick(); if (chars[i] === '1') chars[i] = 'b'; }
  const bag = { bell: 3 + Math.floor(r() * 2), drum: Math.floor(r() * 3), tuba: Math.floor(r() * 2), horn: 1 + Math.floor(r() * 1.3), harp: 1 + Math.floor(r() * 1.7) };
  for (const t of L.TOOL_IDS) if (!bag[t]) delete bag[t];
  return { map: Array.from({ length: h }, (_, y) => chars.slice(y * w, (y + 1) * w).join('')), bag };
}
const liking = (s) => {
  let v = L.alive(s) / s.soil * 2.5;
  for (const life of [L.FLOWER, L.REED, L.WOOD, L.WATER]) v += Math.sqrt(Math.max(0, ...L.patches(s, life).map((g) => g.length)));
  return v;
};
export function wander(n) {
  for (let t = 0; ; t++) {
    const r = random(n * 7919 + t * 131 + 17), level = draft(r, n);
    let best = null, top = -1;
    for (let k = 0; k < 5; k++) {
      const s = L.parse(level);
      if (s.soil < 26) break;
      for (;;) {
        const all = moves(s);
        if (!all.length) break;
        let pick = null, v0 = -1;
        for (let q = 0; q < 22; q++) { const m = all[Math.floor(r() * all.length)], c = L.clone(s); if (!L.play(c, ...m).length) continue; const v = liking(c) + r() * .4; if (v > v0) { v0 = v; pick = m; } }
        if (!pick) break;
        L.play(s, ...pick);
      }
      const v = liking(s);
      if (v > top) { top = v; best = s; }
    }
    if (!best) continue;
    const fits = Object.keys(L.ANIMALS).map((who) => { const b = L.home(best, { who, n: 1 }); return { who, n: b.near ? b.group.length : 0 }; }).filter((g) => g.n >= 3)
      .map((g) => ({ who: g.who, n: Math.max(3, Math.floor(g.n * .85)), v: r() + (g.who === 'hare' ? -.35 : 0) })).sort((a, b) => b.v - a.v);
    // the owl and the fox, or the heron and the otter, would want the same patch
    const goals = [];
    for (const g of fits) if (goals.length < 3 && !goals.some((o) => L.ANIMALS[o.who].life === L.ANIMALS[g.who].life)) goals.push({ who: g.who, n: g.n });
    if (goals.length < 2 || !L.solved(best, goals)) continue;
    const a = Math.floor(r() * FIRST.length), b = Math.floor(r() * LAST.length);
    return { id: `wander-${n}`, wander: n, name: `${FIRST[a]} ${LAST[b]}`, key: [0, 2, 4, 5, 7, 9][n % 6], ...level, goals, full: clamp(L.share(best) - 2, 40, 95), note: '' };
  }
}

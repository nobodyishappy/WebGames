// The sphere: 92 joints, 270 beams, 180 panels of 25 sails. Its shape, the order it is built in, and what is up there now.
import { norm } from './math.js'; import { SPHERE } from './data.js';
const t = (1 + Math.sqrt(5)) / 2, V12 = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm), F20 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
export const SHAPE = (() => {
  const joints = [], key = new Map(), panels = [], beams = [], bk = new Map(), K = 3; const J = (p) => { p = norm(p); const k = p.map((v) => Math.round(v * 1000)).join(); if (!key.has(k)) { key.set(k, joints.length); joints.push(p); } return key.get(k); };
  for (const [a, b, c] of F20) { const at = (i, j) => J([0, 1, 2].map((q) => V12[a][q] * (K - i - j) + V12[b][q] * i + V12[c][q] * j)); for (let i = 0; i < K; i++) for (let j = 0; j < K - i; j++) { panels.push([at(i, j), at(i + 1, j), at(i, j + 1)]); if (i + j < K - 1) panels.push([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]); } }
  const beam = (a, b) => { const k = Math.min(a, b) * 1000 + Math.max(a, b); if (!bk.has(k)) { bk.set(k, beams.length); beams.push([a, b]); } return bk.get(k); }, edges = panels.map(([a, b, c]) => [beam(a, b), beam(b, c), beam(c, a)]);
  // built outwards from the top, one panel after the next
  const order = [], seen = new Set(), mid = panels.map((p) => norm([0, 1, 2].map((q) => p.reduce((s, j) => s + joints[j][q], 0)))), way = panels.map((_, i) => i).sort((a, b) => (mid[b][1] + mid[b][0] * .25) - (mid[a][1] + mid[a][0] * .25)), need = []; // need[panel] = rockets until its frame is whole
  for (const p of way) { for (const j of panels[p]) if (!seen.has('j' + j)) { seen.add('j' + j); for (let q = 0; q < SPHERE.jointCost; q++) order.push({ joint: j, last: q === SPHERE.jointCost - 1 }); } for (const b of edges[p]) if (!seen.has('b' + b)) { seen.add('b' + b); order.push({ beam: b }); } need[p] = order.length; }
  return { joints, beams, panels, edges, order, way, need };
})();
export const ROCKETS = SHAPE.order.length, SAILS = SHAPE.panels.length * SPHERE.panel;
export class Sphere {
  constructor(d) { this.rockets = d?.rockets ?? 0; this.fill = d?.fill ?? new Array(180).fill(0); this.swarm = d?.swarm ?? []; this.acc = 0; this.ver = 0; this.fired = d?.fired ?? 0; this.recount(); }
  recount() { this.set = this.fill.reduce((a, b) => a + b, 0); this.loose = this.swarm.reduce((a, s) => a + s.n, 0); }
  get framed() { return this.rockets >= ROCKETS; } get done() { return this.framed && this.set >= SAILS; }
  get part() { return (this.rockets / ROCKETS + this.set / SAILS) / 2; }
  addSail(now, life = 1) { const end = now + SPHERE.life * life, l = this.swarm.at(-1); if (l && end - l.end < 20) l.n++; else this.swarm.push({ n: 1, end }); this.loose++; this.fired++; }
  addRocket() { if (this.rockets < ROCKETS) { this.rockets++; this.ver++; } }
  /** Panels whose frame is whole but that still have gaps. */
  hole() { for (const p of SHAPE.way) { if (SHAPE.need[p] > this.rockets) return -1; if (this.fill[p] < SPHERE.panel) return p; } return -1; }
  step(now, dt) { while (this.swarm.length && this.swarm[0].end <= now) this.loose -= this.swarm.shift().n; if (!this.loose) return; this.acc += dt * 3; while (this.acc >= 1) { this.acc--; const p = this.loose ? this.hole() : -1; if (p < 0) { this.acc = 0; break; } this.take(1); this.fill[p]++; this.set++; this.ver++; } }
  take(n) { while (n > 0 && this.swarm.length) { const s = this.swarm[0], k = Math.min(n, s.n); s.n -= k; n -= k; this.loose -= k; if (!s.n) this.swarm.shift(); } }
  /** Megawatts it gives. */
  mw(more = 1) { return ((this.loose + this.set) * SPHERE.sail + this.rockets * SPHERE.part) * more; }
  dump() { return { rockets: this.rockets, fill: this.fill.slice(), swarm: structuredClone(this.swarm), fired: this.fired }; }
}

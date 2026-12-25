// Looks for ways to finish a level. The hint button uses it, and so do the tests.
import * as L from './logic.js';

export function moves(s) {
  const out = [];
  for (const tool of L.TOOL_IDS) if (s.bag[tool]) for (let i = 0; i < s.high.length; i++) {
    if (L.refuse(s, tool, i)) continue;
    for (let d = 0; d < (L.TOOLS[tool].turns ? 4 : 1); d++) out.push([tool, i, d]);
  }
  return out;
}
export function worth(s, goals, w = 1) {
  let v = 0;
  for (const g of goals) {
    const b = L.home(s, g);
    v += b.ok ? 1.3 : Math.min(1, b.group.length / g.n) * (b.near ? 1 : .7);
  }
  return v + (L.alive(s) / s.soil) * w;
}
/** A 53-bit fingerprint of a position. */
export function key(s) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (let i = 0; i < s.high.length; i++) {
    const c = s.high[i] | (s.life[i] << 2) | (s.tower[i] << 5) | (s.tool[i] ? 128 : 0);
    a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + i), 0x5bd1e995); b ^= b >>> 13;
  }
  for (const t of L.TOOL_IDS) { const c = s.bag[t] ?? 0; a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + 77), 0x5bd1e995); b ^= b >>> 13; }
  return (a >>> 0) * 2097152 + ((b >>> 0) & 0x1fffff);
}
/** Widest-first search. Returns the quickest win and the liveliest win. */
export function solve(level, width = 250, w = .8, { from = L.parse(level), first = false } = {}) {
  let beam = [{ s: from, path: [], v: 0 }], quick = null, best = null;
  const total = Object.values(from.bag).reduce((a, b) => a + b, 0);
  for (let depth = 1; depth <= total; depth++) {
    const seen = new Set(), next = [];
    let bar = -Infinity; // anything below this has already lost its place
    for (const node of beam) for (const m of moves(node.s)) {
      const s = L.clone(node.s);
      if (!L.play(s, ...m).length) continue;
      const k = key(s);
      if (seen.has(k)) continue;
      seen.add(k);
      if (L.solved(s, level.goals)) {
        const path = [...node.path, m], share = L.share(s);
        quick ??= { path, share };
        if (first) return { quick, best: quick };
        if (!best || share > best.share) best = { path, share };
      }
      const v = worth(s, level.goals, w) + Math.random() * .05;
      if (v <= bar) continue;
      next.push({ s, node, m, v });
      if (next.length >= width * 4) { next.sort((a, b) => b.v - a.v); next.length = width; bar = next[width - 1].v; }
    }
    beam = next.sort((a, b) => b.v - a.v).slice(0, width).map(({ s, node, m, v }) => ({ s, path: [...node.path, m], v }));
  }
  return { quick, best };
}

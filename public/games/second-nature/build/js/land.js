// Draws up the land: terraces, a river that only ever runs downhill, outcrops, dead trees and ruins.
export const LAND = 0, BED = 1, ROCK = 2;
export const TREE = 1, RUIN = 2;

export function random(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
function noise(r) {
  const S = 64, g = Float32Array.from({ length: S * S }, r), at = (x, y) => g[((y % S + S) % S) * S + ((x % S + S) % S)];
  const one = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); };
  return (x, y) => (one(x, y) * 4 + one(x * 2 + 17, y * 2 + 9) * 2 + one(x * 4 + 5, y * 4 + 31)) / 7;
}

/** Regions differ in the lie of the land, so the same tools ask for different thinking. */
export const REGIONS = [
  { id: 'valley', name: 'Hollow River', line: 'A long valley with a river that forgot how to run.', size: 36, levels: 4, slope: 1.5, rough: 3.0, rivers: 1, width: 1.75, lakes: 1, rocks: 6.6, trees: 17, ruins: 7, woods: 'autumn', seeds: 520 },
  { id: 'fen', name: 'Lantern Fen', line: 'Low, wide and once full of water. Very little stone to stand on.', size: 36, levels: 3, slope: .5, rough: 2.0, rivers: 2, width: 2.1, lakes: 3, rocks: 8.4, trees: 15, ruins: 6, woods: 'summer', seeds: 600 },
  { id: 'heights', name: 'Kettle Heights', line: 'Steep steps and one thin stream. Water has a long way to fall.', size: 36, levels: 6, slope: 3.2, rough: 3.4, rivers: 1, width: 1.2, lakes: 2, rocks: 6.2, trees: 19, ruins: 6, woods: 'highland', seeds: 640 },
];

export function drawLand(region, seed) {
  for (let k = 0; k < 40; k++) { const m = attempt(region, seed * 101 + k * 7919 + region.id.length * 13); if (m) return { ...m, seed }; }
  throw new Error(`no land for ${region.id} ${seed}`);
}

function attempt(R, seed) {
  const r = random(seed), f = noise(r), g = noise(r), N = R.size, A = N * N;
  const id = (x, y) => y * N + x, inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  const near = (i, fn) => { const x = i % N, y = (i / N) | 0; if (x) fn(i - 1); if (x < N - 1) fn(i + 1); if (y) fn(i - N); if (y < N - 1) fn(i + N); };
  // the land falls towards the viewer, so cliffs show their faces and waterfalls can be seen
  const turn = (r() - .5) * .9, dx = Math.SQRT1_2 * (1 + turn), dy = Math.SQRT1_2 * (1 - turn);
  let h = new Int8Array(A);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fall = 1 - ((x / N - .5) * dx + (y / N - .5) * dy + .5);
    const v = fall * R.slope + (f(x / 6.4, y / 6.4) - .5) * R.rough * 1.7 + (R.levels - R.slope) * .42;
    h[id(x, y)] = Math.max(0, Math.min(R.levels - 1, Math.floor(v)));
  }
  // rub out specks and slivers
  for (let pass = 0; pass < 3; pass++) {
    const q = h.slice();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = {}; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (inside(x + i, y + j)) { const v = h[id(x + i, y + j)]; c[v] = (c[v] ?? 0) + (i || j ? 1 : 1.5); }
      q[id(x, y)] = +Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
    }
    h = q;
  }
  const kind = new Uint8Array(A), prop = new Uint8Array(A);
  // rivers: the cheapest way from a high edge to a low one, wandering with the noise
  const carve = (from, to, width) => {
    const cost = new Float64Array(A).fill(1e9), back = new Int32Array(A).fill(-1), open = [[0, from]]; cost[from] = 0;
    while (open.length) {
      let b = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[b][0]) b = k;
      const [c, i] = open.splice(b, 1)[0]; if (c > cost[i]) continue; if (i === to) break;
      near(i, (j) => { const e = c + .3 + g((j % N) / 3.4, ((j / N) | 0) / 3.4) ** 3 * 34 + Math.max(0, h[j] - h[i]) * 1.6 + (kind[j] === BED ? -.1 : 0); if (e < cost[j]) { cost[j] = e; back[j] = i; open.push([e, j]); } });
    }
    const path = []; for (let i = to; i >= 0; i = back[i]) path.push(i); path.reverse();
    let level = h[path[0]];
    path.forEach((i, k) => {
      level = Math.min(level, h[i]); if (kind[i] === BED) level = Math.min(level, h[i]);
      const w = width * (.75 + .5 * f(k / 6, 3)), x = i % N, y = (i / N) | 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (inside(x + a, y + b) && Math.hypot(a, b) <= w - .55) { const j = id(x + a, y + b); if (kind[j] !== BED || h[j] > level) { kind[j] = BED; h[j] = level; } }
    });
  };
  const edge = (side, t) => { const k = Math.round(2 + t * (N - 5)); return side === 0 ? id(k, 0) : side === 1 ? id(0, k) : side === 2 ? id(k, N - 1) : id(N - 1, k); };
  for (let k = 0; k < R.rivers; k++) {
    const a = k ? edge(k % 2, .15 + r() * .3) : edge(r() < .5 ? 0 : 1, .25 + r() * .5), b = k ? edge(2 + (k % 2), .15 + r() * .5) : edge(r() < .5 ? 2 : 3, .3 + r() * .5);
    const m = id(Math.round(N * (.38 + r() * .24)), Math.round(N * (.38 + r() * .24)));
    if (k) carve(a, b, R.width); else { carve(a, m, R.width); carve(m, b, R.width); }
  }
  const lake = (x, y, s) => {
    let low = 9;
    const spots = []; for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) if (inside(x + a, y + b) && Math.hypot(a, b * 1.15) < s * (.7 + .7 * f((x + a) / 3, (y + b) / 3))) { spots.push(id(x + a, y + b)); low = Math.min(low, h[id(x + a, y + b)]); }
    for (const i of spots) { kind[i] = BED; h[i] = low; }
  };
  for (let k = 0; k < R.lakes; k++) lake(5 + Math.floor(r() * (N - 10)), 5 + Math.floor(r() * (N - 10)), 1.7 + r() * 1.5);
  // a pond wherever the walk to water would be too long
  for (let k = 0; k < 6; k++) {
    let far = null, most = 9; for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) { let d = 99; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (kind[id(i, j)] === BED) d = Math.min(d, Math.hypot(i - x, j - y)); if (d > most) { most = d; far = [x, y]; } }
    if (!far) break; lake(far[0], far[1], 1.5 + r() * .7);
  }
  // water must sit in the ground: banks are never lower than the water beside them
  for (let pass = 0; pass < 6; pass++) for (let i = 0; i < A; i++) if (kind[i] === BED) near(i, (j) => { if (kind[j] !== BED && h[j] < h[i]) h[j] = h[i]; });
  // outcrops, spread so that nowhere is hopelessly far from a place for a mast
  const spread = (gap, tries, ok, put) => { const got = []; for (let k = 0; k < tries; k++) { const x = 1 + Math.floor(r() * (N - 2)), y = 1 + Math.floor(r() * (N - 2)), i = id(x, y); if (ok(i, x, y) && got.every(([a, b]) => Math.hypot(a - x, b - y) >= gap)) { got.push([x, y]); put(i, x, y); } } return got; };
  const dry = (i) => { let ok = kind[i] === LAND; near(i, (j) => { if (kind[j] !== LAND) ok = false; }); return ok; };
  const flat = (i) => { let ok = true; near(i, (j) => { if (h[j] !== h[i]) ok = false; }); return ok; };
  const outcrops = spread(R.rocks, 700, (i) => dry(i) && flat(i), (i, x, y) => { kind[i] = ROCK; const n = 1 + Math.floor(r() * 3); let at = i; for (let k = 0; k < n; k++) { const o = []; near(at, (j) => { if (kind[j] === LAND && h[j] === h[i]) o.push(j); }); if (!o.length) break; at = o[Math.floor(r() * o.length)]; kind[at] = ROCK; } });
  spread(2.6, 500, (i) => kind[i] === LAND && !prop[i], (i) => { if (count(prop, TREE) < R.trees) prop[i] = TREE; });
  spread(5.5, 300, (i) => kind[i] === LAND && !prop[i] && dry(i) && flat(i), (i) => { if (count(prop, RUIN) < R.ruins) prop[i] = RUIN; });
  const beds = count(kind, BED), land = count(kind, LAND);
  if (outcrops.length < 5 || beds < N * 1.2 || beds > A * .32 || land < A * .6 || count(prop, TREE) < 9 || count(prop, RUIN) < 4) return null;
  // no pocket of land may be cut into tiny islands
  const seen = new Uint8Array(A); let small = 0;
  for (let i = 0; i < A; i++) if (kind[i] !== BED && !seen[i]) { const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) near(q[k], (j) => { if (kind[j] !== BED && !seen[j]) { seen[j] = 1; q.push(j); } }); if (q.length < 25) small += q.length; }
  if (small > 18) return null;
  return { region: R, N, h, kind, prop, variety: Uint8Array.from({ length: A }, () => Math.floor(r() * 256)) };
}
const count = (a, v) => { let n = 0; for (const q of a) if (q === v) n++; return n; };

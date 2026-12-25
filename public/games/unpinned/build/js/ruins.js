// Pieces of the dead city. Each builder returns a Geo standing on y = 0, ready to stamp into place.
import { Geo } from './geo.js';
import { hash, hex, frame, trs, sub, len } from './math.js';

export const part = (f) => { const g = new Geo(); f(g); return g; };
export const beam = (g, color, a, b, w = .2, h = w) => { const l = len(sub(b, a)); return g.stamp(part((k) => k.box(color, [0, 0, l / 2], [w, h, l])), frame(a, sub(b, a), [0, 1, 0])); };
const tone = (c, k) => (typeof c === 'string' ? hex(c) : c).map((v) => v * k);
const RUST = '#8a4a34', DARK = '#2b2a33';
/** Bare reinforcing rods, bent about. */
export function rebar(g, at, n, spread, size, seed) {
  for (let i = 0; i < n; i++) {
    const h = (k) => hash(seed, i, k) - .5, a = [at[0] + h(1) * spread, at[1] - .3, at[2] + h(2) * spread], b = [a[0] + h(3) * size * .5, a[1] + size * (.6 + h(4) * .5), a[2] + h(5) * size * .5];
    beam(g, RUST, a, b, .1); beam(g, RUST, b, [b[0] + h(6) * size, b[1] + size * h(7) * .6, b[2] + h(8) * size], .09);
  }
}
export function rubble(g, color, n, rx, rz, size, seed) {
  for (let i = 0; i < n; i++) {
    const h = (k) => hash(seed, i, k), s = size * (.4 + h(1));
    g.box(tone(color, .75 + h(2) * .4), [(h(3) - .5) * 2 * rx, s * .15, (h(4) - .5) * 2 * rz], [s * (1 + h(5)), s * .5, s], [h(6) - .5, h(7) * 6, h(8) - .5]);
  }
}
/** A building with its top torn off. `lamps` collects windows that come alight. */
export function tower({ w, d, h, color, seed, bay = 6, floor = 5.5, low = .5, lamps, sunk = 6 }) {
  return part((g) => {
    const nx = Math.max(2, Math.round(w / bay)), nz = Math.max(2, Math.round(d / bay)), bx = w / nx, bz = d / nz, tilt = hash(seed, 1) * 6.28;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const edge = !i || !j || i === nx - 1 || j === nz - 1; if (!edge) continue;
      const x = (i + .5) * bx - w / 2, z = (j + .5) * bz - d / 2;
      // the break runs down one side, with each bay snapped off at its own height
      const cut = .5 + .5 * Math.sin(Math.atan2(x / w, z / d) + tilt), top = Math.max(floor * .7, h * (low + (1 - low) * cut) * (.86 + hash(seed, i, j) * .14)), n = Math.floor(top / floor);
      const side = tone(color, .9 + hash(seed, i, j, 2) * .2);
      g.box(DARK, [x, (top - sunk) / 2 - .4, z], [bx * .86, top + sunk - .8, bz * .86]);
      for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) g.box(side, [x + a * bx * .43, (top - sunk) / 2 + hash(seed, i, j, a + 3, b + 5) * .9, z + b * bz * .43], [bx * .14, top + sunk, bz * .14]);
      for (let k = 0; k <= n; k++) {
        const y = k * floor;
        if (y < top) g.box(side, [x, y + .1, z], [bx, floor * .24, bz], k === n ? [hash(seed, i, j, 7) * .16 - .08, 0, hash(seed, i, j, 8) * .16 - .08] : undefined);
        if (k < n && hash(seed, i, j, k, 11) > .72) g.box(tone(color, .78), [x, y + floor * .52, z], [bx * .93, floor * .8, bz * .93]);
        else if (lamps && k < n && hash(seed, i, j, k, 12) > .72) lamps.box(hash(seed, k, i) > .3 ? '#ffc861' : '#ff9d4d', [x, y + floor * .55, z], [bx * .885, floor * .3, bz * .885]);
      }
      if (hash(seed, i, j, 9) > .5) rebar(g, [x, top, z], 2, bx * .6, floor * .5, seed + i * 7 + j);
    }
  });
}
export const car = (color, seed) => part((g) => {
  g.box(color, [0, .52, 0], [1.9, .72, 4.3]); g.box(tone(color, .8), [0, 1.13, -.25], [1.6, .6, 2.1]); g.box(DARK, [0, 1.13, -.25], [1.68, .36, 1.85]); g.box(DARK, [0, 1.13, -.25], [1.3, .36, 2.16]);
  for (const x of [-.85, .85]) for (const z of [-1.35, 1.35]) if (hash(seed, x > 0, z > 0) > .3) g.box(DARK, [x * 1.06, .26, z], [.24, .52, .78]);
  g.box(RUST, [0, .87, 1.55], [1.5, .06, 1], [hash(seed, 3) * -.5, 0, 0]);
});
export const bus = (color) => part((g) => {
  g.box(color, [0, 1.5, 0], [2.6, 2.6, 9]).box(DARK, [0, 1.95, 0], [2.7, .85, 8]).box(DARK, [0, 1.95, 0], [2.2, .95, 9.1]);
  for (let i = -3; i <= 3; i++) g.box(color, [0, 1.95, i * 1.2], [2.74, .9, .18]);
  g.box(RUST, [0, .55, 0], [2.68, .35, 8.9]); for (const x of [-1.15, 1.15]) for (const z of [-2.9, 2.9]) g.box(DARK, [x, .35, z], [.45, .8, 1]);
});
export const container = (color) => part((g) => {
  g.box(tone(color, .85), [0, 1.3, 0], [2.4, 2.6, 6]); for (let i = 0; i < 9; i++) g.box(color, [0, 1.3, -2.7 + i * .675], [2.52, 2.4, .3]);
  for (const y of [.08, 2.52]) g.box(tone(color, .65), [0, y, 0], [2.56, .16, 6.1]);
});
export const lamp = (seed) => part((g) => {
  const lean = (hash(seed, 1) - .5) * 2.4, broken = hash(seed, 2) > .6, h = broken ? 3.5 : 7, top = [lean, h, (hash(seed, 3) - .5)];
  beam(g, '#4b4a50', [0, -.5, 0], top, .2); if (!broken) { beam(g, '#4b4a50', top, [top[0] + 1.8, h + .3, top[2]], .14); g.box(DARK, [top[0] + 1.9, h + .2, top[2]], [.8, .18, .35]); }
});
/** A length of raised motorway: piers, a deck, and a torn end. */
export const flyover = (color, spans, h, seed) => part((g) => {
  for (let i = 0; i < spans; i++) {
    const z = i * 16, sag = hash(seed, i) > .7;
    g.lathe(color, [[-12, 2], [h - 2, 1.7], [h - .6, 3.4], [h, 3.4], [h, 0]], { at: [0, 0, z], sides: 8, seed: i });
    if (sag) { g.box(tone(color, .9), [0, h * .55, z + 8], [11, 1.2, 17], [.75, 0, 0]); continue; }
    g.box(tone(color, .95), [0, h + .6, z + 8], [11, 1.2, 15.6]); for (const x of [-5.3, 5.3]) g.box(color, [x, h + 1.7, z + 8], [.4, 1.2, 15.6]);
    if (hash(seed, i, 2) > .6) rebar(g, [0, h + .6, z + 16], 6, 9, 3, seed + i);
  }
});
export const wheel = (color, r) => part((g) => { // a fairground wheel, half its cars gone
  const n = 16, p = (i, q, x) => [x, r + 5 + Math.cos(i / n * 6.2832) * q, Math.sin(i / n * 6.2832) * q];
  for (const x of [-2, 2]) { for (let i = 0; i < n; i++) { if (i !== 3 && i !== 4) beam(g, color, p(i, r, x), p(i + 1, r, x), .8); if (i % 2 === 0) beam(g, color, [x, r + 5, 0], p(i, r, x), .45); } for (const s of [-1, 1]) beam(g, color, [x * 2, -8, s * r * .55], [x, r + 5, 0], 1.3); }
  for (let i = 0; i < n; i++) if (hash(i, 5) > .4 && i !== 4) { const q = p(i, r + .4, 0); g.box(i % 2 ? '#b5493a' : '#c98a3c', [0, q[1] - 2, q[2]], [3, 3, 3]); }
});
export const crane = (color, h) => part((g) => { // a dockside gantry
  for (const x of [-7, 7]) for (const z of [-6, 6]) beam(g, color, [x, -12, z], [x * .8, h, z], 1.4);
  for (const y of [h * .3, h * .65, h]) { for (const z of [-6, 6]) beam(g, color, [-6.5, y, z], [6.5, y, z], .9); for (const x of [-6, 6]) beam(g, color, [x, y, -6], [x, y, 6], .9); }
  beam(g, color, [0, h + 1, -18], [0, h + 1, 16], 2.4); beam(g, color, [0, h + 1, 16], [0, h - 13, 40], 2); beam(g, color, [0, h, 0], [0, h + 13, 0], 1.2); beam(g, color, [0, h + 13, 0], [0, h + 1, -18], .5); beam(g, color, [0, h + 13, 0], [0, h + 1, 16], .5);
});
export const ship = (color, l) => part((g) => {
  const w = l * .13, h = l * .15, ring = (z, k, y) => [[-w * k, y, z], [w * k, y, z]], cols = [tone(color, .7), hex(color)], st = [[-l / 2, .7], [-l / 4, 1], [l / 5, 1], [l / 2, .04]];
  for (let i = 0; i < 3; i++) for (const s of [0, 1]) for (const [y0, k0, y1, k1, c] of [[-6, .45, h * .45, .85, 0], [h * .45, .85, h, 1, 1]]) {
    const a = ring(st[i][0], st[i][1] * k0, y0)[s], b = ring(st[i + 1][0], st[i + 1][1] * k0, y0)[s], d = ring(st[i][0], st[i][1] * k1, y1)[s], e = ring(st[i + 1][0], st[i + 1][1] * k1, y1)[s], m = [0, 0, a[2]];
    if (i === 1 && c && s) continue; // a hole rusted through one side
    g.tri(a, b, e, cols[c], m); g.tri(a, e, d, cols[c], m);
  }
  g.box(tone(color, .5), [0, h * .42, -l * .14], [w * 1.8, 1, l * .7]); g.box(cols[0], [0, h * .5 - 3, -l / 2], [w * 1.5, h + 6, .8]);
  g.box('#b9ab97', [0, h * 1.35, -l * .36], [w * 1.5, h * .9, l * .13]).box(DARK, [0, h * 1.6, -l * .36], [w * 1.55, h * .16, l * .135]).box('#a4513d', [0, h * 2, -l * .4], [w * .5, h * .7, l * .05], [-.12, 0, 0]);
});
/** Two towers of a suspension bridge and whatever still hangs between them. */
export const bridge = (color, h) => part((g) => {
  for (const x of [-60, 60]) { for (const z of [-7, 7]) g.box(color, [x, h / 2 - 10, z], [5, h + 20, 4]); for (const y of [h * .4, h * .7, h - 2]) g.box(color, [x, y, 0], [4, 3.5, 14]); }
  const cable = (x) => h * .42 + (h * .56) * (x / 60) ** 2;
  for (const z of [-7, 7]) for (let x = -60; x < 60; x += 10) { if (z > 0 && x >= -10 && x < 30) continue; beam(g, '#4a4148', [x, cable(x), z], [x + 10, cable(x + 10), z], .9); beam(g, '#4a4148', [x, cable(x), z], [x, h * .36, z], .35); }
  for (const [x, l, rz, y] of [[-105, 86, 0, 0], [-41, 38, -.06, -1], [44, 32, .22, -4], [103, 84, 0, 0]]) g.box(color, [x, h * .36 + y, 0], [l, 2.4, 15], [0, 0, rz]);
});
/** Broken storeys of a building, laid over a round body like armour. Windows a person could lean out of. */
export function plates(g, { ra, rb, len: l, bare }, colors, seed) {
  for (const [t0, t1, a0, a1] of bare) {
    const r0 = ra + (rb - ra) * (t0 + t1) / 2, nz = Math.max(1, Math.round((t1 - t0) * l / 1.9)), na = Math.max(1, Math.round((a1 - a0) * r0 / 1.7)), w = (a1 - a0) * r0 / na, d = (t1 - t0) * l / nz;
    for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) {
      const h = (k) => hash(seed, i, j, k, Math.round(a0 * 9)), t = t0 + (i + .5) / nz * (t1 - t0), a = a0 + (j + .5) / na * (a1 - a0), r = ra + (rb - ra) * t, up = -.25 + h(1) * .22;
      if (h(2) > .93) continue;
      const c = tone(colors[(h(3) * colors.length) | 0], .85 + h(4) * .25), slab = part((q) => {
        q.box(c, [0, -.2, 0], [w * .97, 1.3, d * .97]);
        if (h(5) > .45) { q.box(DARK, [0, .02, 0], [w * .46, .9, d * .6]); q.box(tone(colors[0], .7), [0, .08, 0], [.08, .86, d * .6]); }
        else if (h(6) > .5) q.box(DARK, [w * (h(7) - .5) * .5, .02, 0], [.09, .9, d * .9], [0, h(8) - .5, 0]); // a crack
        if (h(9) > .86) rebar(q, [w * .4, .4, d * .3], 3, .6, 1.1, seed + i * 9 + j);
      });
      g.stamp(slab, trs(Math.sin(a) * (r + up), Math.cos(a) * (r + up), t * l, (h(10) - .5) * .08, 0, -a + (h(11) - .5) * .08));
    }
  }
}
/** A jutting piece of floor, somewhere to stand and breathe. */
export const ledge = (l, seed) => part((g) => {
  g.box('#a39a8c', [0, .45, l / 2], [2.3, .95, l + 1.5]); g.box('#8f8578', [0, -.3, l / 2], [1.5, .8, l + .6]);
  for (const z of [-.9, l + .9]) g.stamp(part((q) => rebar(q, [0, 0, 0], 4, .9, 1.2, seed + z)), trs(0, .3, z, z < 0 ? -1.4 : 1.4));
  for (let i = 0; i < 70; i++) { const h = (k) => hash(seed, i, k), s = h(1) > .5 ? 1 : -1; g.tuft([s * (1.18 - h(2) * .3), .93, -.7 + h(3) * (l + 1.4)], [0, 1, 0], [s * .7, -.5, h(4) - .5], .4 + h(5) * .4, .1, [.5, .34, .12], [.88, .66, .25]); }
});
/** What Barrow comes out of: the mouth of a road tunnel under a slumped hill. Opens towards +z. */
export const tunnel = (color, w, h, l) => part((g) => {
  const x = w / 2 + 3;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) g.box(tone(color, .8 + hash(i, j, s + 2) * .25), [s * (x + (hash(i, j, s + 5) - .5) * .5), -4 + i * (h + 8) / 9 + 2, -j * l / 9 - l / 18], [6, (h + 8) / 9 * .97, l / 9 * .97]);
    g.box(tone(color, 1.05), [s * (x + 1), h / 2 - 3, 1], [9, h + 8, 3]);
  }
  for (let j = 0; j < 9; j++) if (j !== 1) g.box(tone(color, .7 + hash(j, 4) * .2), [0, h + 3, -j * l / 9 - l / 18], [w + 14, 6, l / 9 * .97]);
  g.box(tone(color, 1.05), [-w * .28, h + 4, 1.5], [w * .5, 9, 4], [0, 0, -.05]); g.box(tone(color, .95), [w * .36, h + 2.5, 1.5], [w * .3, 8, 4], [0, 0, .16]); // the lintel, snapped where a back came through
  g.box('#17151b', [0, h / 2 - 4, -l * .32], [w + 2, h + 10, 2]); rebar(g, [w * .1, h + 1, 1], 9, 7, 5, 5); rubble(g, color, 26, w * .75, 9, 4, 8);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.lathe('#8d7a6b', [[-16, 30], [h * .45, 21], [h * .85, 12], [h * 1.12, 5], [h * 1.16, 0]], { at: [s * (w / 2 + 24 + k * 13), 0, -10 - k * 9], sides: 9, rough: .3, seed: k + s * 5 });
  g.lathe('#8d7a6b', [[0, 46], [9, 32], [16, 12], [18, 0]], { at: [0, h + 5, -l * .6], size: [1, 1, .75], sides: 11, rough: .25, seed: 3 });
});

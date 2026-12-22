// Turns the village layout into meshes, and draws plots and the unmoving things.
import { Geo } from './geo.js';
import { trs, mul, hex, mix3, hash, smooth, TAU } from './math.js';
import * as V from './village.js';
import { CROPS, TILES } from './data.js';
import { isDry, isRipe, isPlant } from './farm.js';
import { RGB, drawCrop } from './models.js';

const GRASS = [hex('#7fd6a4'), hex('#72cb9f'), hex('#8fdfa6')], SAND = hex('#f6dfb0'), PATH = hex('#efc9a0'), HILL = hex('#5fbfa0'), LAWN = hex('#6cc39a');

function ground() {
  const m = new Geo(), N = 78, S = 1.3, half = N * S / 2;
  const at = (i, j) => {
    const x = i * S - half + (hash(i, j, 1) - .5) * .7, z = j * S - half + (hash(i, j, 2) - .5) * .7;
    return [x, V.height(x, z), z];
  };
  const color = (x, z, y) => {
    const r = Math.hypot(x, z), a = Math.atan2(x, z), n = hash(x * 90, z * 90);
    if (y < -.12) return mix3(SAND, hex('#c9b08e'), smooth(-.3, -1.6, y) || n * .12);
    const near = Math.round(a / TAU * V.PLOTS) / V.PLOTS * TAU, side = Math.abs(Math.sin(a - near) * r);
    if (Math.abs(r - V.RING) < 1.25 || r < 5.6 || (r < V.PLOT_R - 3.4 && r > V.RING && side < .9)) return mix3(PATH, SAND, n * .5);
    if (r > V.PLOT_R - 3.6 && r < V.PLOT_R + 3.6 && side < 4.1) return mix3(LAWN, GRASS[0], n * .4);
    return mix3(GRASS[Math.floor(n * 3)], HILL, smooth(.2, 1.6, y) * .7);
  };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
    for (const [a, b, c] of [[0, 1, 2], [1, 3, 2]]) {
      const t = [q[a], q[b], q[c]], x = (t[0][0] + t[1][0] + t[2][0]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3;
      if (y > -2.2) m.tri(...t, color(x, z, y));
    }
  }
  return m;
}
function water() {
  const m = new Geo(), N = 60, S = 4.6, half = N * S / 2, near = hex('#7fe0d8'), far = hex('#3f9fd0');
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const p = (a, b) => [a * S - half, 0, b * S - half], x = (i + .5) * S - half, z = (j + .5) * S - half, r = Math.hypot(x, z);
    if (r < 34 || r > 136) continue;
    const c = mix3(near, far, smooth(42, 62, r));
    m.tri(p(i, j), p(i + 1, j), p(i, j + 1), c).tri(p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), c);
  }
  return m;
}

export function buildScene(renderer, M) {
  const list = [], solids = [], walls = [];
  const add = (mesh, x, z, { yaw = 0, size = 1, tint, sway = 0, solid, y = V.height(x, z), glow = 0 } = {}) => {
    list.push([mesh, trs(x, y, z, 0, yaw, 0, size), tint, glow, 1, sway]);
    if (solid) solids.push([x, z, solid]);
  };
  const groundMesh = renderer.mesh(ground()), waterMesh = renderer.mesh(water());
  groundMesh.shadow = waterMesh.shadow = false;

  add(M.fire, 0, 0, { solid: 1.2 });
  for (const l of V.LOGS) { const [x, z] = V.polar(l.a, l.r); add(M.log, x, z, { yaw: l.a, solid: .55 }); }
  for (const [x, z] of V.LAMPS) add(M.lamp, x, z, { solid: .25 });
  const [sx, sz] = V.polar(V.SHOP.a, V.SHOP.r), [fx, fz] = V.polar(V.FAIR.a, V.FAIR.r);
  add(M.stall, sx, sz, { yaw: V.SHOP.a }); add(M.fair, fx, fz, { yaw: V.FAIR.a });
  for (const [s, x, z, w] of [[V.SHOP.a, sx, sz, 1.1], [V.FAIR.a, fx, fz, 1.35]])
    for (const k of [-1, 0, 1]) solids.push([x + Math.cos(s) * k * w, z - Math.sin(s) * k * w, 1]);

  for (let i = 0; i < V.PLOTS; i++) {
    const a = V.plotAngle(i), W = 4, D = 3.4;
    const rail = (x0, z0, x1, z1) => {
      const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.35);
      for (let k = 0; k <= n; k++) {
        const [px, pz] = V.plotPoint(i, x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n);
        add(M.post, px, pz, { yaw: a });
        if (k < n) {
          const [mx, mz] = V.plotPoint(i, x0 + (x1 - x0) * (k + .5) / n, z0 + (z1 - z0) * (k + .5) / n);
          list.push([M.rail, trs(mx, 0, mz, 0, a + (x0 === x1 ? Math.PI / 2 : 0), 0, Math.hypot(x1 - x0, z1 - z0) / n, 1, 1)]);
        }
      }
      walls.push([...V.plotPoint(i, x0, z0), ...V.plotPoint(i, x1, z1)]);
    };
    rail(-W, -D, -W, D); rail(-W, D, W, D); rail(W, D, W, -D); rail(-W, -D, -1.4, -D); rail(1.4, -D, W, -D);
    const [x, z] = V.plotPoint(i, -2.3, -D - .5);
    add(M.sign, x, z, { yaw: a + Math.PI, solid: .3 });
    solids.push([...V.plotPoint(i, 0, 6.6), 1.9]);
  }

  // scattered greenery: outside the plots, off the paths
  for (let k = 0; k < 900; k++) {
    const a = hash(k, 1) * TAU, r = Math.sqrt(hash(k, 2)) * 41, [x, z] = V.polar(a, r), y = V.height(x, z), kind = hash(k, 3), size = .8 + hash(k, 4) * .6, yaw = hash(k, 5) * TAU;
    if (y < -.05 || r < 7 || Math.abs(r - V.RING) < 2.2) continue;
    const near = Math.round(a / TAU * V.PLOTS) / V.PLOTS * TAU, side = Math.abs(Math.sin(a - near) * r);
    const inPlot = r > 17 && r < 26 && side < 4.6, onPath = r > V.RING && r < 19 && side < 1.6;
    const byStall = r < 12 && Math.abs(Math.cos(a)) < .5;
    if (inPlot || onPath || byStall) continue;
    if (r > 32.5 && kind < .22) add(M.trees[k % 3], x, z, { yaw, size, sway: .012, solid: .5 });
    else if (r > 31 && kind < .27) add(M.rock, x, z, { yaw, size, solid: .6 * size });
    else if (kind < .75) add(M.tuft, x, z, { yaw, size, tint: GRASS[2], sway: .12 });
    else add(M.flower, x, z, { yaw, size, tint: RGB[3 + k % 5], sway: .1 });
  }

  const waterAt = trs(0, V.WATER, 0), id = trs(0, 0, 0);
  function draw(time, night) {
    renderer.draw(groundMesh, id);
    renderer.draw(waterMesh, waterAt, undefined, 0, 1, 0, 1);
    for (const o of list) renderer.draw(...o);
    for (const [x, z] of V.LAMPS) renderer.draw(M.bulb, trs(x, 0, z), undefined, .15 + night * .85);
    [[0, 0, 1.25, [1, .5, .2]], [.22, .1, .85, [1, .72, .25]], [-.2, .06, .8, [1, .72, .25]], [.02, -.2, .6, [1, .92, .55]]].forEach(([x, z, s, c], i) =>
      renderer.draw(M.flame, trs(x, .12, z, Math.sin(time * 5 + i) * .1, time * (1 + i * .3), Math.sin(time * 6.3 + i * 2) * .12, s, s * (1 + Math.sin(time * 11 + i * 2.1) * .14), s), c, 1));
  }
  return { draw, solids, walls };
}

const SOIL = hex('#9a6450'), WET = hex('#6d4350'), GRASSY = hex('#63b98f'), WHITE = [1, 1, 1];
const cropItem = CROPS.map((_, c) => ({ c, v: 0 }));
/** A plot's hut and tiles. open: how many tiles the owner has bought. */
export function drawPlot(r, M, i, tiles, open, color, time, near) {
  const a = V.plotAngle(i), [hx, hz] = V.plotPoint(i, 0, 6.6);
  r.draw(M.hut, trs(hx, V.height(hx, hz) - .1, hz, 0, a), color);
  for (let t = 0; t < TILES; t++) {
    const tile = tiles[t], [x, z] = V.tilePoint(i, t);
    if (!tile) {
      if (t < open) r.draw(M.turf, trs(x, 0, z, 0, a), GRASSY);
      continue;
    }
    r.draw(M.soil, trs(x, 0, z, 0, a), isPlant(tile) && !isDry(tile) ? WET : SOIL);
    if (!isPlant(tile)) continue;
    const g = tile.g, crop = M.crops[tile.c], yaw = a + hash(i, t, tile.c) * 1.2 - .6 + Math.PI;
    if (g < .22) { r.draw(M.sprout, trs(x, .16, z, 0, yaw, 0, .6 + g * 4), WHITE, 0, 1, .1); continue; }
    const ripe = isRipe(tile), bob = ripe ? Math.sin(time * 3 + t) * .05 : 0, s = .5 + g * .75;
    const m = trs(x, .16, z, 0, yaw, 0, s * (1 - bob), s * (1 + bob * 1.6), s * (1 - bob));
    r.draw(crop.plant, m, WHITE, 0, 1, .06);
    const f = (g - .5) * 2;
    if (f > .05) drawCrop(r, M, cropItem[tile.c], mul(m, trs(...crop.at, 0, 0, 0, crop.size * f)), time);
  }
  if (near !== undefined && near >= 0) {
    const [x, z] = V.tilePoint(i, near);
    r.draw(M.frame, trs(x, .02 + Math.sin(time * 5) * .02, z, 0, a), [1, 1, 1], .8);
  }
}

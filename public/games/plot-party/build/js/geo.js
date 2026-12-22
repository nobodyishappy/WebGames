// Low-poly model building. Every shape is a list of triangles around its own centre, so faces can
// be turned outwards automatically.
import { trs, point, cross, norm, hash, hex, TAU } from './math.js';

function sphere(detail) {
  const p = (1 + Math.sqrt(5)) / 2;
  const v = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]].map(norm);
  let tris = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((t) => t.map((i) => v[i]));
  const mid = (a, b) => norm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
  for (let i = 0; i < detail; i++) tris = tris.flatMap(([a, b, c]) => {
    const x = mid(a, b), y = mid(b, c), z = mid(c, a);
    return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]];
  });
  return tris;
}
/** A round prism, 1 tall and centred: `top` is the upper radius when the lower one is 1. */
function prism(n, top) {
  const tris = [], at = (i, r, y) => [Math.sin(i / n * TAU) * r, y, Math.cos(i / n * TAU) * r];
  for (let i = 0; i < n; i++) {
    const a = at(i, 1, -.5), b = at(i + 1, 1, -.5), c = at(i, top, .5), d = at(i + 1, top, .5);
    tris.push([a, b, [0, -.5, 0]], [a, b, d]);
    if (top > 0) tris.push([a, d, c], [c, d, [0, .5, 0]]);
  }
  return tris;
}
function box() {
  const q = (f) => [[f(-1, -1), f(1, -1), f(1, 1)], [f(-1, -1), f(1, 1), f(-1, 1)]];
  return [1, -1].flatMap((s) => [...q((a, b) => [a / 2, b / 2, s / 2]), ...q((a, b) => [a / 2, s / 2, b / 2]), ...q((a, b) => [s / 2, a / 2, b / 2])]);
}
const cache = new Map();
const shapes = { ball: sphere, prism, box };
function shape(name, ...args) {
  const key = name + args;
  if (!cache.has(key)) cache.set(key, shapes[name](...args));
  return cache.get(key);
}

/** Floats per vertex: position 3, normal 3, colour 3, takes-the-owner's-colour 1. */
export const STRIDE = 10;

export class Geo {
  data = [];
  tri(a, b, c, color, tint = 0, centre) {
    let n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const m = centre ?? [a[0], a[1] - 1, a[2]];
    if (n[0] * (a[0] + b[0] + c[0] - 3 * m[0]) + n[1] * (a[1] + b[1] + c[1] - 3 * m[1]) + n[2] * (a[2] + b[2] + c[2] - 3 * m[2]) < 0) n = n.map((v) => -v);
    for (const p of [a, b, c]) this.data.push(...p, ...n, ...color, tint);
    return this;
  }
  /** o: at, rot, size (number or [x,y,z]), tint, rough (random bumps), bend(p) to reshape. */
  part(tris, color, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, tint = 0, rough = 0, bend } = {}) {
    const s = typeof size === 'number' ? [size, size, size] : size;
    const m = trs(...at, ...rot, ...s), c = typeof color === 'string' ? hex(color) : color;
    const move = (p) => {
      let q = p;
      if (rough) {
        const k = 1 + (hash(p[0] * 999, p[1] * 999, p[2] * 999) - .5) * rough;
        q = [p[0] * k, p[1] * k, p[2] * k];
      }
      return point(m, ...(bend ? bend(q) : q));
    };
    for (const t of tris) this.tri(move(t[0]), move(t[1]), move(t[2]), c, tint, at);
    return this;
  }
  ball(color, o = {}) { return this.part(shape('ball', o.detail ?? 1), color, o); }
  cone(color, o = {}) { return this.part(shape('prism', o.sides ?? 6, 0), color, o); }
  tube(color, o = {}) { return this.part(shape('prism', o.sides ?? 6, o.top ?? 1), color, o); }
  box(color, o = {}) { return this.part(shape('box'), color, o); }
}

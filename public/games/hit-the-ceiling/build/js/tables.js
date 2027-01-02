// The three flats. Each field is plain data: walls, and the three kinds of part (pads, gates, launchers).
// The walls you see are built from the same numbers that stop the ball.
import { seg, disc, bow } from './physics.js';
export const TOP = 30, BOSS = { x: 0, y: 32.5, r: 6.5 }, LANE = { x: 11.5, y: 1.25, top: 22.3 }, FLIP = { x: 4.5, y: 4.2 };
const PI = Math.PI;

/** What every field has: the bottom end, the launch lane and the ceiling. */
function shell() {
  const W = [], both = (f) => { f(-1); f(1); };
  const wall = (ax, ay, bx, by, o) => W.push(seg(ax, ay, bx, by, { look: 'wall', ...o }));
  wall(-10.3, 25, -10.3, 2.4); wall(10.3, LANE.top, 10.3, -1.6); wall(12.7, 25, 12.7, -1.6); wall(-5, TOP + .3, 7.4, TOP + .3, { look: 'none' });
  W.push(bow(-5, 25, 5, PI / 2, PI, { look: 'bow' }), bow(7.4, 25, 5, 0, PI / 2, { look: 'bow' }), seg(10.3, LANE.top, 12.72, 25.1, { r: .1, oneWay: true, e: .2, look: 'flap' }));
  both((s) => {
    wall(s * 10.3, 2.4, s * 3.2, -1.2, { look: 'apron' }); // what slips down the side rolls home along here
    wall(s * 8.1, 10.2, s * 8.1, 6.58, { r: .2, look: 'rail' }); wall(s * 8.1, 6.58, s * 4.77, 4.756, { r: .2, e: .1, look: 'rail' });
    wall(s * 6, 11, s * 6, 7.75, { r: .25, look: 'rubber' }); wall(s * 6, 7.75, s * 3.95, 6.63, { r: .25, look: 'rubber' });
  });
  return W;
}
const sling = (s) => ({ type: 'pad', sling: true, ax: s * 6, ay: 11, bx: s * 3.95, by: 6.63, r: .25, x: s * 4.9, y: 8.9, side: s });
const pad = (x, y, r = 1.15) => ({ type: 'pad', x, y, r }), gate = (ax, ay, bx, by) => ({ type: 'gate', ax, ay, bx, by, x: (ax + bx) / 2, y: (ay + by) / 2 });
const cannon = (x, y) => ({ type: 'launcher', kind: 'cannon', x, y, r: 1 }), pipe = (x, y, path) => ({ type: 'launcher', kind: 'pipe', x, y, r: 1, path });
const rail = (ax, ay, bx, by, o) => seg(ax, ay, bx, by, { r: .22, e: .35, look: 'rail', ...o }), post = (x, y, r = .32) => disc(x, y, r, { look: 'post', e: .7 });

export const TABLES = [
  { // Decibelle: a nest of pads in the middle
    walls: [rail(-7.45, 14.9, -7.45, 20.6), rail(7.45, 14.9, 7.45, 20.6), post(-2.5, 24.3, .28), post(2.5, 24.3, .28)],
    parts: [pad(-3.5, 20.4), pad(3.5, 20.4), pad(0, 16.6), pad(-9.1, 13, .62), pad(9.1, 13, .62), gate(-9.95, 18, -7.6, 18), gate(7.6, 18, 9.95, 18), cannon(-5.3, 15.4), cannon(5.3, 15.4)],
  },
  { // Bathsheba: her plumbing does the work
    walls: [rail(-7.3, 15.2, -7.3, 22), rail(7.3, 17.2, 7.3, 21.4), rail(-1.9, 13.6, -1.9, 15.8), rail(1.9, 13.6, 1.9, 15.8), post(0, 12.75)],
    parts: [pad(-3.9, 20.2, 1.05), pad(3.9, 20.2, 1.05), pad(0, 22.9, 1.2), pad(9.1, 13.2, .62), gate(-1.68, 14.7, 1.68, 14.7), gate(7.5, 19, 9.95, 19), gate(-9.95, 17.6, -7.5, 17.6), cannon(6.2, 14.6),
      pipe(-8.72, 21.2, [[-8.72, 21.2, .6], [-8.9, 22.6, 2.6], [-8.3, 21.5, 4.2], [-6.6, 17.2, 4.4], [-5.4, 15.6, 2.6], [-5.1, 16.6, .9]]), pad(-9.1, 13.2, .62)],
  },
  { // The Magnate: gates everywhere, and he owns all of them
    walls: [rail(-7.3, 16.4, -7.3, 21.6), rail(7.3, 16.4, 7.3, 21.6), post(-2.15, 21.6), post(2.15, 21.6), post(-5.2, 21.6), post(5.2, 21.6)],
    parts: [pad(-4.6, 17.2, 1.1), pad(4.6, 17.2, 1.1), pad(-9.1, 12.8, .62), pad(9.1, 12.8, .62), gate(-9.95, 19.4, -7.5, 19.4), gate(7.5, 19.4, 9.95, 19.4), gate(-4.9, 21.6, -2.45, 21.6), gate(2.45, 21.6, 4.9, 21.6), cannon(0, 15.2)],
  },
];
export function table(i) {
  const t = TABLES[i], parts = [sling(-1), sling(1), ...t.parts].map((p, id) => ({ ...p, id, lit: 0, cool: 0, seized: 0, hitT: -9 }));
  return { walls: [...shell(), ...t.walls], parts, pads: parts.filter((p) => p.type === 'pad'), gates: parts.filter((p) => p.type === 'gate'), launchers: parts.filter((p) => p.type === 'launcher') };
}

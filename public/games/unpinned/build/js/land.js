// The three districts: ground height, things in the way, scenery and light.
import { Geo } from './geo.js';
import { part, rebar, rubble, tower, car, bus, container, lamp, flyover, wheel, crane, ship, bridge, tunnel } from './ruins.js';
import { hash, smooth, hex, lerp, mix3, trs, mul, TAU } from './math.js';

const vary = (x, z) => Math.sin(x * .045 + 1.3) * Math.cos(z * .038) + .5 * Math.sin(x * .09 - z * .07);
let amp = .5, seed = 1;
/** Solid things: round (x, z, r, top) or square (x, z, hx, hz, yaw, top). */
export const rocks = [];
/** Buildings still standing, each its own model, until a giant walks into them. */
export const ruins = [];
/** Height of the ground. The basin is ringed by a rise too steep to leave by. */
export function ground(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(x, z);
  return vary(x, z) * amp + smooth(118, 200, r) * (30 + 16 * Math.sin(a * 5 + seed) + 9 * Math.sin(a * 11 + seed * 2)) ;
}
const inBox = (k, dx, dz) => [dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw), dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw)];
export function inside(k, x, z, pad = 0) {
  const dx = x - k.x, dz = z - k.z; if (k.r) return Math.hypot(dx, dz) < k.r + pad;
  const [u, v] = inBox(k, dx, dz); return Math.abs(u) < k.hx + pad && Math.abs(v) < k.hz + pad;
}
/** Height underfoot, counting the tops of things that y is already above. */
export function floor(x, z, y) {
  let h = ground(x, z);
  for (const k of rocks) if (k.top > h && y > k.top - .7 && inside(k, x, z)) h = k.top;
  return h;
}
/** Move p out of the sides of anything solid. */
export function shove(p, feet) {
  for (const k of rocks) {
    if (feet >= k.top - .7 || !inside(k, p[0], p[2], .5)) continue;
    const dx = p[0] - k.x, dz = p[2] - k.z;
    if (k.r) { const d = Math.hypot(dx, dz) || 1, r = k.r + .5; p[0] = k.x + dx / d * r; p[2] = k.z + dz / d * r; continue; }
    let [u, v] = inBox(k, dx, dz); const a = k.hx + .5 - Math.abs(u), b = k.hz + .5 - Math.abs(v), c = Math.cos(k.yaw), s = Math.sin(k.yaw);
    if (a < b) u += Math.sign(u || 1) * a; else v += Math.sign(v || 1) * b;
    p[0] = k.x + u * c + v * s; p[2] = k.z - u * s + v * c;
  }
}

const sky = (top, fog, sun, skyc, gr, dir, range, stars = 0) => ({ top: hex(top), fog: hex(fog), sun: hex(sun), sky: hex(skyc), ground: hex(gr), sunDir: dir, fogRange: range, stars });
export const LANDS = [
  // downtown, buried in dust
  { amp: .7, sand: ['#b3a089', '#a8957f', '#bdab93'], road: '#5d5a5e', hill: '#8d7a6b', rock: '#8f8984', plant: '#6b5d42', growth: ['#3f7a3f', '#8ccf5a'], weather: 'rain', rocks: 9, tall: [2.5, 4], walls: ['#a39a90', '#8f8078', '#b08a70', '#7f8487'],
    before: sky('#8f8d84', '#dcb98a', '#eeb06a', '#6f747c', '#6e5c50', [.5, .4, .55], [30, 330]), after: sky('#46606a', '#9db4ac', '#939a90', '#7394a0', '#5c6f62', [.4, .7, .4], [45, 330]) },
  // the harbour, drained
  { amp: 1.5, sand: ['#968d7c', '#8a8273', '#a29884'], hill: '#6c6a62', rock: '#6d7370', plant: '#5b5a42', growth: ['#b8483a', '#ff8d6a'], weather: 'petals', rocks: 6, tall: [2, 3.5], walls: ['#7d8784', '#6d7577', '#8f8a7c'],
    before: sky('#5f7a74', '#bccbb0', '#cfc08a', '#64807e', '#57554b', [-.6, .5, .35], [50, 400]), after: sky('#3b86b8', '#f6dcb8', '#d9ac78', '#7fa0b4', '#6f7a5a', [-.5, .4, .5], [90, 520]) },
  // the interchange, at a sunset that will not end
  { amp: 1, sand: ['#8d5a58', '#81504f', '#9a6660'], road: '#4b414d', hill: '#5c3f50', rock: '#8a7474', plant: '#4c3b46', growth: ['#2f7f8f', '#7fe6dc'], weather: 'stars', rocks: 9, tall: [5, 6.4], walls: ['#6d5560', '#7d5c5c', '#594a5c'],
    before: sky('#5a3b52', '#e8825a', '#ff8d55', '#6d5670', '#53343f', [.7, .25, -.4], [60, 410]), after: sky('#10163d', '#38396f', '#7f93d6', '#4c5a9c', '#33305c', [-.3, .6, -.5], [60, 420], 1) },
];
export function mixSky(a, b, t) {
  const o = {};
  for (const k of ['top', 'fog', 'sun', 'sky', 'ground', 'sunDir']) o[k] = mix3(a[k], b[k], t);
  o.fogRange = a.fogRange.map((v, i) => lerp(v, b.fogRange[i], t)); o.stars = lerp(a.stars, b.stars, t);
  return o;
}

/** Is this on a road? One avenue and one cross street, their edges eaten away. */
const onRoad = (L, x, z) => L.road && (Math.abs(x) < 7 || Math.abs(z + 18) < 5.5);
const place = (x, z, yaw = 0, y = ground(x, z), rx = 0, rz = 0) => mul(trs(x, y, z, 0, yaw), trs(0, 0, 0, rx, 0, rz));
const solid = (x, z, yaw, hx, hz, top) => { const k = { x, z, yaw, hx, hz, top: ground(x, z) + top }; rocks.push(k); return k; };

/** Builds the district. Returns the fixed land, the plants that come back, and the windows that light up. */
export function build(i) {
  const L = LANDS[i], g = new Geo(), growth = new Geo(), lamps = new Geo(), cols = L.sand.map(hex), hill = hex(L.hill), road = L.road && hex(L.road), R = 62, cell = (k) => Math.sign(k) * (Math.abs(k) * 2.2 + Math.max(0, Math.abs(k) - 48) ** 2 * 1.1);
  amp = L.amp; seed = i * 2 + 1; rocks.length = ruins.length = 0;
  const h = (...n) => hash(i, ...n), pick = (a, k) => a[(k * a.length) | 0], cars = ['#a4583f', '#6f8286', '#b79a5e', '#8a4a34', '#8f8c86'];
  const at = (a, b) => { const x = cell(a) + (hash(a, b, 1) - .5) * 1.1, z = cell(b) + (hash(a, b, 2) - .5) * 1.1; return [x, ground(x, z), z]; };
  for (let a = -R; a < R; a++) for (let b = -R; b < R; b++) {
    const p = at(a, b), q = at(a + 1, b), r = at(a, b + 1), s = at(a + 1, b + 1);
    [[p, r, q], [q, r, s]].forEach((t, k) => {
      const y = (t[0][1] + t[1][1] + t[2][1]) / 3, n = hash(a, b, k, i), paved = onRoad(L, (t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][2] + t[1][2] + t[2][2]) / 3) && n > .05;
      g.tri(...t, mix3(paved ? road.map((v) => v * (.9 + n * .2)) : cols[(n * 3) | 0], hill, smooth(3, 22, y)), [t[0][0], -999, t[0][2]]);
    });
  }
  if (L.road) for (let k = -18; k <= 18; k++) if (h(k, 60) > .3) { // what is left of the painted lines
    if (Math.abs(k * 6 + 18) > 7) g.box('#c9bd9d', [0, ground(0, k * 6) + .06, k * 6], [.3, .06, 2.6]); if (Math.abs(k) > 1) g.box('#c9bd9d', [k * 6, ground(k * 6, -18) + .06, -18], [2.6, .06, .3]);
  }
  // broken stumps to stand on or hide behind
  for (let k = 0; k < L.rocks; k++) {
    const a = k / L.rocks * TAU + h(k, 1) * .4, d = 26 + h(k, 2) * 34, x = Math.sin(a) * d, z = Math.cos(a) * d, r = 2.8 + h(k, 3) * 1.6, y = ground(x, z), t = lerp(...L.tall, h(k, 4)), m = trs(x, y, z, 0, h(k, 5) * 6);
    if (i === 1) { // stacked containers
      const yaw = h(k, 6) * 6; g.stamp(container(pick(['#b0533c', '#4f7f8a', '#c08b3e', '#7c8f6a'], h(k, 7))), place(x, z, yaw)); solid(x, z, yaw, 1.28, 3.05, 2.6);
      const x2 = x + Math.cos(yaw) * 2.7, z2 = z - Math.sin(yaw) * 2.7; g.stamp(container(pick(['#b0533c', '#4f7f8a', '#c08b3e', '#7c8f6a'], h(k, 8))), place(x2, z2, yaw + .12)); solid(x2, z2, yaw + .12, 1.28, 3.05, 2.6);
      if (k % 2) { g.stamp(container('#8a5a44'), place(x, z, yaw - .15, y + 2.6)); solid(x, z, yaw - .15, 1.28, 3.05, 5.2); }
      continue;
    }
    if (i === 0 && k % 3 === 1) { const yaw = h(k, 6) * 6; g.stamp(bus(pick(['#b98b3c', '#7d8b87'], h(k, 7))), place(x, z, yaw)); solid(x, z, yaw, 1.32, 4.5, 2.8); continue; }
    rocks.push({ x, z, r, top: y + t });
    g.lathe(L.rock, [[-2, r * 1.04], [t * .55, r], [t * .56, r * 1.05], [t * .72, r * 1.05], [t * .73, r], [t, r * .98], [t, 0]], { at: [x, y, z], sides: 10, rough: .03, seed: k + 9, shade: .1 });
    g.stamp(part((q) => { rebar(q, [r * .75, t, 0], 5, 1.4, 1.8, k); rebar(q, [-r * .6, t, r * .5], 4, 1, 1.4, k + 20); }), m);
    g.stamp(part((q) => rubble(q, L.rock, 9, r * 1.6, r * 1.6, .8, k)), m);
    if (i === 2) for (let s = 0; s < 3; s++) { // a step up
      const sx = x + Math.sin(a + 2.6 + s * .75) * (r + .9), sz = z + Math.cos(a + 2.6 + s * .75) * (r + .9), u = 1.5 + s * 1.55, sy = ground(sx, sz);
      rocks.push({ x: sx, z: sz, r: 1.35, top: sy + u }); g.lathe(L.rock, [[-1, 1.5], [u, 1.35], [u, 0]], { at: [sx, sy, sz], sides: 6, seed: s, rough: .1 });
    }
  }
  // cars where they stopped, and street lamps
  if (L.road) for (let k = 0; k < 15; k++) {
    const along = k % 3 !== 2, s = (h(k, 40) - .5) * 190, off = (k % 2 ? 1 : -1) * (2.4 + h(k, 41) * 1.6), x = along ? off : s, z = along ? s : off - 18, yaw = (along ? 0 : Math.PI / 2) + (h(k, 42) - .5) * 1.3;
    if (Math.hypot(x, z - 52) < 9 || (!i && Math.hypot(x, z) < 19)) continue;
    g.stamp(car(pick(cars, h(k, 43)), k), place(x, z, yaw)); solid(x, z, yaw, .95, 2.15, .85); solid(x - Math.sin(yaw) * .25, z - Math.cos(yaw) * .25, yaw, .82, 1.08, 1.42);
    const lz = -100 + k * 14; g.stamp(lamp(k + i * 20), place(k % 2 ? 8.4 : -8.4, lz, k % 2 ? Math.PI : 0));
  }
  // buildings still up; the giants bring them down
  for (let k = 0; k < (i ? 13 : 26); k++) {
    // downtown they line the avenue, so the giant fills the street from wall to wall
    const a = (k + .5) / 13 * TAU + (h(k, 50) - .5) * .2, d = 52 + h(k, 51) * 48, x = i ? Math.sin(a) * d : (k % 2 ? 1 : -1) * (35 + h(k, 51) * 4), z = i ? Math.cos(a) * d : -92 + (k >> 1) * 14.5;
    if (L.road && ((i && Math.abs(x) < 15) || Math.abs(z + 18) < 11)) continue;
    if (!i && rocks.some((q) => Math.hypot(q.x - x, q.z - z) < 11)) continue;
    const w = 9 + h(k, 52) * 4, dp = (i ? 8 : 10) + h(k, 53) * 3, t = 10 + h(k, 54) * (i ? 10 : 7), yaw = L.road ? (h(k, 55) - .5) * .16 : h(k, 55) * 6, color = pick(L.walls, h(k, 56));
    ruins.push({ x, z, y: ground(x, z), h: t, w, yaw, fall: -1, lean: (h(k, 57) - .5), geo: tower({ w, d: dp, h: t, color, seed: k + i * 40, bay: 4.4, floor: 3.6, low: .4, sunk: 2 }), box: solid(x, z, yaw, w / 2, dp / 2, t * .4) });
    g.stamp(part((q) => rubble(q, color, 16, w * .75, dp * .8, 1.3, k)), place(x, z, yaw));
  }
  // the city beyond
  const far = (a, d) => [Math.sin(a) * d, Math.cos(a) * d];
  for (let k = 0; k < (i === 1 ? 15 : 30); k++) {
    const [x, z] = far(k / (i === 1 ? 15 : 30) * TAU + h(k, 20) * .15, (i ? 152 : 205) + (k % 3) * 38 + h(k, 21) * 22), t = (26 + h(k, 22) ** 2 * 62) * [.7, .55, 1][i], w = 15 + h(k, 23) * 11;
    if ((i === 1 && z < -90) || (i === 0 && z < -90 && Math.abs(x) < 70)) continue;
    const own = new Geo(), m = place(x, z, h(k, 26) * .5, ground(x, z), 0, h(k, 27) > .75 ? (h(k, 28) - .5) * .5 : 0);
    g.stamp(tower({ w, d: 13 + h(k, 24) * 9, h: t, color: pick(L.walls, h(k, 25)), seed: k + i * 100, sunk: 20, lamps: own }), m); if (i === 2) lamps.stamp(own, m);
  }
  const put = (m, x, z, yaw, rx = 0, rz = 0, y = 0) => g.stamp(m, place(x, z, yaw, ground(x, z) + y, rx, rz));
  if (i === 0) { put(flyover('#8f8780', 7, 17, 4), -142, -40, .18); g.stamp(tunnel('#9a9187', 48, 45, 75), place(0, -114, 0, 0)); for (const s of [-1, 1]) solid(s * 27, -126, 0, 4, 14, 50); }
  if (i === 1) { put(bridge('#94503f', 82), 0, -205, 0, 0, 0, -12); put(ship('#a4513d', 92), 150, 30, .5, 0, .16); put(ship('#566f78', 74), -146, 52, 2.7, 0, -.2); put(crane('#c08b3e', 44), 122, -98, 2.2); put(crane('#a4583f', 40), -140, -50, 1.2, 0, .12); }
  if (i === 2) { put(wheel('#7d5260', 34), 118, -118, .7); put(flyover('#7d696c', 9, 22, 7), -150, -80, .1); put(flyover('#7d696c', 6, 15, 3), 40, 158, 1.45); }
  // dead scrub now, and what grows once the weather is back
  const col = hex(L.plant), [base, tip] = L.growth.map(hex), n = [0, 1, 0];
  for (let k = 0; k < 4600; k++) {
    const alive = k >= 500, c = (k / 9) | 0, a = h(c, 30) * TAU, d = 12 + h(c, 31) * 108, x = Math.sin(a) * d + (h(k, 32) - .5) * 5, z = Math.cos(a) * d + (h(k, 33) - .5) * 5, b = h(k, 34) * TAU;
    (alive ? growth : g).tuft([x, ground(x, z) - .1, z], n, [Math.sin(b) * .5, .5, Math.cos(b) * .5], .7 + h(k, 35) * .9, alive ? .16 : .08, alive ? base : col.map((v) => v * .7), alive ? tip : col);
  }
  return { land: g, growth, lamps };
}

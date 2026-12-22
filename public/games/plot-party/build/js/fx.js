// Small flying bits: soil, water, sparkles, hearts, rain and fireflies.
import { trs, hex, hash } from './math.js';

const list = [];
const C = { soil: hex('#8a5648'), water: hex('#8fdcf5'), spark: hex('#ffe27a'), heart: hex('#ff7fa8'), leaf: hex('#6fd08a'), note: hex('#ffc94d'), ghost: hex('#cfd6ff') };

export function burst(kind, x, y, z, n = 8, { up = 3, out = 1.6, size = .08, life = .7, fall = 9 } = {}) {
  const glow = kind === 'spark' || kind === 'heart' || kind === 'note' ? .9 : .1;
  for (let i = 0; i < n && list.length < 500; i++) {
    const a = Math.random() * 7, o = out * Math.random();
    list.push({ x, y, z, vx: Math.sin(a) * o, vy: up * (.5 + Math.random() * .6), vz: Math.cos(a) * o, t: 0, life: life * (.6 + Math.random() * .6), size: size * (.6 + Math.random() * .7), c: C[kind], glow, fall });
  }
}
/** One drop flying from a watering can towards the ground. */
export function drip(x, y, z, yaw) {
  const s = 1.2 + Math.random() * .7, a = yaw + (Math.random() - .5) * .5;
  list.push({ x, y, z, vx: Math.sin(a) * s, vy: .6, vz: Math.cos(a) * s, t: 0, life: .5, size: .05, c: C.water, glow: .15, fall: 9 });
}
export function draw(r, M, dt, time, eye, wet, night) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    if ((p.t += dt) > p.life) { list[i] = list[list.length - 1]; list.pop(); continue; }
    p.vy -= p.fall * dt;
    p.x += p.vx * dt; p.y = Math.max(.05, p.y + p.vy * dt); p.z += p.vz * dt;
    r.draw(M.drop, trs(p.x, p.y, p.z, p.t * 6, p.t * 5, 0, p.size * Math.min(1, (p.life - p.t) * 5)), p.c, p.glow);
  }
  const wrap = (v, c, s) => c + ((v - c) % s + s * 1.5) % s - s / 2;
  if (wet > .02) for (let i = 0; i < 380 * wet; i++) {
    const x = wrap(hash(i, 1) * 34, eye[0], 34), z = wrap(hash(i, 2) * 34, eye[2], 34);
    r.draw(M.streak, trs(x, 13 - (hash(i, 3) * 13 + time * 17) % 13, z), undefined, .35, .5);
  }
  if (night > .5 && wet < .3) for (let i = 0; i < 45; i++) {
    const a = hash(i, 8) * 6.3 + time * .02, d = 8 + hash(i, 9) * 26, on = Math.sin(time * 1.4 + i * 2.1);
    if (on > 0) r.draw(M.drop, trs(Math.sin(a) * d + Math.sin(time * .5 + i) * 1.5, .9 + Math.sin(time * .7 + i * 3) * .5, Math.cos(a) * d + Math.cos(time * .4 + i) * 1.5, 0, 0, 0, .05 * on), C.spark, 1);
  }
}

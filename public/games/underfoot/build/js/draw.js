// Everything drawn over the earth: plants, ants, brood, rain. Units are grains; the canvas is already scaled.
import { W, SOLID, rnd } from './world.js';
import { lean } from './life.js';
const TAU = Math.PI * 2, r01 = (s, k) => { const v = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (c, l) => `rgb(${c.map((v) => Math.round(v * l)).join()})`;
export const sway = (p, h, t, wind) => Math.sin(t * 1.3 + p.x * .05) * wind * (h / 30) ** 2 * 1.6;

export function plants(c, life, t, light, season, wind, view) {
  const greens = [[96, 158, 62], [82, 142, 54], [172, 128, 52], [128, 124, 92]][season];
  for (const p of life.plants) {
    if (p.x < view.x - 40 || p.x > view.x + view.w + 40) continue;
    const g = rgb(greens.map((v, k) => v * (.85 + r01(p.s, k) * .3) * mix(.6, 1, Math.max(0, p.hp))), light), at = (h) => [p.x + .5 + lean(p, h) + sway(p, h, t, wind), p.y - h];
    c.lineCap = 'round'; c.strokeStyle = 'rgba(226,205,166,.38)'; c.lineWidth = .4; // roots
    if (p.kind !== 'mushroom') for (let k = 0; k < 4; k++) { const d = (k - 1.5) * 2.4 + r01(p.s, k) * 2, l = p.h * (.25 + r01(p.s, k + 9) * .3); c.beginPath(); c.moveTo(p.x + .5, p.y); c.quadraticCurveTo(p.x + d, p.y + l * .4, p.x + d * 1.4 + Math.sin(k + p.s) * 2, p.y + l); c.stroke(); }
    const stem = (h, w0, col, bend = 0) => { const n = 7; c.fillStyle = col; c.beginPath(); const pts = []; for (let k = 0; k <= n; k++) { const q = at(h * k / n); q[0] += bend * (k / n) ** 2; pts.push(q); } pts.forEach(([x, y], k) => c[k ? 'lineTo' : 'moveTo'](x - w0 * (1 - k / n * .75), y + (k ? 0 : 1))); pts.reverse().forEach(([x, y], k) => c.lineTo(x + w0 * (1 - (n - k) / n * .75), y + (k === n ? 1 : 0))); c.fill(); return pts[0]; };
    const oval = (x, y, a, b, r) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fill(); };
    if (p.kind === 'grass') {
      stem(p.h * .62, .75, rgb([74, 122, 50], light * .9), p.full * -.3); stem(p.h * .45, .7, g, p.full * .32); const [x, y] = stem(p.h, .8, g);
      if (p.h > p.full * .75) { c.fillStyle = rgb([206, 172, 92], light); for (let k = 0; k < 7; k++) { const [a, b] = at(p.h - k * 1.5); oval(a + (k % 2 ? 1 : -1) * .8, b, .55, 1.15, k % 2 ? .5 : -.5); } }
    } else if (p.kind === 'clover') {
      for (const [k, b] of [[1, 0], [.72, -4], [.6, 4.5]]) { const [x, y] = stem(p.h * k, .4, g, b), s = Math.min(1, p.h / 9) * 2.1; c.fillStyle = g; for (let q = -1; q <= 1; q++) oval(x + q * s * .95, y - (q ? .1 : s * .75), s * .8, s * .72, q * .5); c.fillStyle = `rgba(235,245,215,${.35 * light})`; for (let q = -1; q <= 1; q++) oval(x + q * s * .7, y - (q ? .2 : s * .6), s * .32, s * .2, q * .6); }
      if (p.h > p.full * .85 && season < 2) { const [x, y] = stem(p.h * 1.12, .35, g, 1.8); for (let k = 0; k < 12; k++) { const a = k * 2.4, d = Math.sqrt(k / 12) * 1.9; c.fillStyle = rgb(k % 3 ? [236, 190, 206] : [250, 232, 236], light); oval(x + Math.cos(a) * d, y - 1 + Math.sin(a) * d, .75, .5, a); } }
    } else if (p.kind === 'dandelion') {
      c.fillStyle = g; for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const l = p.h * (.34 + k * .12); c.beginPath(); c.moveTo(p.x + .5, p.y + .5); for (let q = 1; q <= 5; q++) { c.lineTo(p.x + s * l * q / 5, p.y - l * .55 * Math.sin(q / 5 * 2.2) - 1.7 + k); c.lineTo(p.x + s * l * (q - .25) / 5, p.y - l * .55 * Math.sin(q / 5 * 2.2) + k * .5); } c.lineTo(p.x + .5, p.y + 1); c.fill(); }
      const [x, y] = stem(p.h, .55, rgb([152, 150, 92], light)), full = p.h > p.full * .8;
      if (full && p.age % 160 > 70) { c.strokeStyle = `rgba(245,248,250,${.75 * mix(.6, 1, light)})`; c.lineWidth = .18; for (let k = 0; k < 22; k++) { const a = k / 22 * TAU, l = 4 + r01(p.s, k); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); c.fillStyle = `rgba(250,252,255,${.6 * mix(.6, 1, light)})`; oval(x + Math.cos(a) * l, y + Math.sin(a) * l, .55, .55, 0); } }
      else for (let k = 0; k < (full ? 16 : 5); k++) { const a = k / (full ? 16 : 5) * TAU; c.fillStyle = rgb(k % 2 ? [246, 196, 44] : [232, 164, 28], light); oval(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.1, 1.5, .55, a); }
    } else if (p.kind === 'fern') {
      for (const b of [0, -p.full * .5, p.full * .5]) { const h = p.h * (b ? .75 : 1); stem(h, .4, g, b); c.fillStyle = g; for (let k = 1; k < 12; k++) { const u = k / 12, [x, y] = at(h * u), l = Math.sin(u * 2.9 + .25) * p.h * .2, X = x + b * u * u; oval(X - l * .5, y - l * .1, l * .55, .6, .35); oval(X + l * .5, y - l * .1, l * .55, .6, -.35); } }
    } else {
      const [x, y] = stem(p.h, 1.3, rgb([238, 226, 202], light)), s = Math.min(1, p.h / p.full + .2) * p.full * .42; c.fillStyle = rgb(p.s % 2 ? [196, 74, 48] : [178, 124, 78], light); c.beginPath(); c.moveTo(x - s, y + 1); c.bezierCurveTo(x - s, y - s * 1.1, x + s, y - s * 1.1, x + s, y + 1); c.quadraticCurveTo(x, y + 2, x - s, y + 1); c.fill();
      c.fillStyle = `rgba(255,244,226,${.8 * light})`; for (let k = 0; k < 4; k++) oval(x + (k - 1.5) * s * .42, y - s * (.3 + r01(p.s, k) * .2), .6, .45, 0);
    }
  }
}

const LOAD = ['', '#8a5836', '#8a5836', '#e2c07a', '#a5604a', '#888', '#8f9696', '#5fb4c0', '#fff', '#f0a92e', '#fff'];
// Ease the drawn body toward its grain, and find which way is "up" from the surface under its feet.
export function settle(a, w, dt, life, t, wind, big = false) {
  const k = 1 - Math.exp(-dt * 13); let gx = 0, gy = 0;
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (SOLID[w.mat[(a.y + y) * W + a.x + x]]) { gx -= x; gy -= y; }
  const l = Math.hypot(gx, gy), i = a.y * W + a.x, v = w.veg[i], p = v && l < 1 ? life.plants[v - 1] : null;
  const ux = l > 1 ? gx / l : 0, uy = l > 1 ? gy / l : 0; a.ux += (ux - a.ux) * k * .6; a.uy += (uy - a.uy) * k * .6;
  const lift = big ? .6 : -.15, tx = a.x + .5 + a.ux * lift + (p ? sway(p, p.y - a.y, t, wind) : 0), ty = a.y + .5 + a.uy * lift, dx = tx - a.rx, dy = ty - a.ry; a.rx += dx * k; a.ry += dy * k;
  const d = Math.hypot(dx, dy); a.step += Math.min(d, 1.5) * k * 1.5;
  let to = d > .35 ? Math.atan2(dy, dx) : null;
  if (l > 1 && (to === null || big)) { const h = to ?? a.a, s = Math.cos(h) * -uy + Math.sin(h) * ux < 0 ? -1 : 1; to = Math.atan2(ux * s, -uy * s); } // at rest, lie along the surface
  if (to !== null) { let e = to - a.a; e = Math.atan2(Math.sin(e), Math.cos(e)); a.a += e * k * .55; }
}
export function ant(c, a, t, light, queen) {
  const s = (a.size || 1) * (queen ? 1.08 : .52), up = Math.hypot(a.ux, a.uy), fx = Math.cos(a.a), fy = Math.sin(a.a), side = Math.sign(fx * a.uy - fy * a.ux) || 1, flat = 1 - Math.min(1, up * 1.4);
  c.save(); c.translate(a.rx, a.ry); c.rotate(a.a); c.scale(s, s * (flat < .5 ? side : 1)); // +y is away from the ground in side view
  const dark = rgb(queen ? [96, 34, 20] : [58, 24, 17], mix(.7, 1, light)), mid = rgb(queen ? [150, 62, 34] : [112, 46, 28], mix(.7, 1, light));
  c.lineCap = c.lineJoin = 'round'; c.strokeStyle = dark; c.lineWidth = .3;
  const work = a.work > 0 ? Math.sin(t * 30) * .35 : 0; if (a.work > 0) a.work -= .4;
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const row = k % 3, near = k < 3 ? 1 : -1, ph = Math.sin(a.step * 2.2 + (row + (k < 3 ? 0 : 1)) * Math.PI) * .6, x0 = .55 - row * .5, x1 = x0 + (1 - row) * .95, sy = flat > .5 ? near : -1;
    c.moveTo(x0, 0); c.lineTo(x1 + ph * .5, flat > .5 ? near * .95 : .35 + near * .12); c.lineTo(x1 + (1 - row) * .5 + ph, sy * (flat > .5 ? 1.75 : 1.05));
  }
  const nod = Math.sin(t * 5 + a.step) * .16; c.moveTo(1.75, .1); c.lineTo(2.5, .75 + nod); c.lineTo(3.3, .45 + nod * 2); c.moveTo(1.75, flat > .5 ? -.1 : .2); c.lineTo(2.45, flat > .5 ? -.75 - nod : 1 - nod); c.lineTo(3.2, flat > .5 ? -.45 - nod : .95 - nod * 2); c.stroke();
  const oval = (x, y, p, q, r = 0) => { c.beginPath(); c.ellipse(x, y, p, q, r, 0, TAU); c.fill(); };
  c.fillStyle = dark; const g = queen ? 2.1 : 1.25; oval(-.9 - g, .12, g, queen ? 1.05 : .85, -.08); oval(-.72, 0, .28, .28); oval(.12, .05, .85, .42); oval(1.45 + work, .1, .66, .56);
  c.fillStyle = mid; oval(-.7 - g, .42, g * .55, .24, -.08); oval(.2, .22, .45, .13); oval(1.5 + work, .32, .3, .15);
  c.strokeStyle = dark; c.lineWidth = .24; c.beginPath(); c.moveTo(1.95 + work, .15); c.lineTo(2.45 + work, -.05); c.stroke();
  if (a.load) { c.fillStyle = LOAD[a.load]; oval(2.85, 0, a.extra ? 1.3 : 1, .9); c.fillStyle = 'rgba(255,255,255,.3)'; oval(2.7, .35, .35, .25); }
  if (a.held) grub(c, 2.8, 0, a.held.age);
  c.restore();
}
function grub(c, x, y, age, size = 1) {
  const o = (a, b, r) => { c.beginPath(); c.ellipse(x, y, a * size, b * size, r, 0, TAU); c.fill(); };
  if (age < 18) { c.fillStyle = '#fffaf0'; o(.7, .45, .4); } else if (age < 50) { const s = .7 + (age - 18) / 50; c.fillStyle = '#d8c3a0'; o(1.25 * s, .72 * s, -.2); c.fillStyle = '#fff3dc'; o(1.1 * s, .56 * s, -.2); } else { c.fillStyle = '#c99e66'; o(1.6, .82, .1); c.fillStyle = '#eccd97'; o(1.35, .56, .1); }
}
export function brood(c, colony) { for (const b of colony.brood) if (!b.held) { b.ry = b.ry === undefined ? b.y : b.ry + (b.y - b.ry) * .3; grub(c, b.x + .5, b.ry + .6, b.age, .66); } }

export function scents(c, w, view) {
  for (let y = Math.max(0, view.y | 0); y < view.y + view.h; y++) for (let x = Math.max(0, view.x | 0); x < Math.min(W, view.x + view.w); x++) { const s = w.scent[y * W + x]; if (s > .04) { c.fillStyle = `rgba(255,120,190,${Math.min(.75, s)})`; c.fillRect(x + .2, y + .2, .6, .6); } }
}
const drops = Array.from({ length: 260 }, () => ({ x: rnd(), y: rnd(), v: .7 + rnd() * .6 }));
export function rain(c, w, view, dt, wind) {
  if (!w.rain) return; const snow = w.cold, n = Math.min(drops.length, 190 * w.rain) | 0; c.lineCap = 'round'; c.strokeStyle = snow ? 'rgba(255,255,255,.85)' : 'rgba(214,234,240,.5)'; c.lineWidth = snow ? .9 : .28; c.beginPath();
  for (let k = 0; k < n; k++) { const d = drops[k]; d.y += d.v * dt * (snow ? 22 : 190) / view.h; d.x += (wind * (snow ? 5 : 8) + (snow ? Math.sin(d.y * 9 + k) * 5 : 0)) * dt / view.w; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } d.x -= Math.floor(d.x); const x = view.x + d.x * view.w, y = view.y + d.y * view.h, X = x | 0; if (y > w.ground[Math.max(0, Math.min(W - 1, X))]) continue; c.moveTo(x, y); c.lineTo(x - (snow ? 0 : wind * .3), y - (snow ? 0 : 5 * d.v)); }
  c.stroke();
}

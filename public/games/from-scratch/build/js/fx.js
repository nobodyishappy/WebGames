// Crumbs, coins, confetti and light.
import * as GL from './gl.js';
const { BIT } = GL, all = [], dust = [], R = Math.random, MAX = 900, DUST = 420; export const shake = { v: 0 };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const push = p => { if (all.length < MAX) all.push(p); return p; };
/** Foil that has been rubbed off: it flies a little, then lies on the table until the ticket goes. */
export function crumbs(x, y, vx, vy, n, colors) { for (let i = 0; i < n; i++) { const [r, g, b] = hex(colors[R() * colors.length | 0]), a = R() * 7, q = 20 + R() * 90; push({ k: 'crumb', b: 1 + (R() * 3 | 0), x: x + (R() - .5) * 14, y: y + (R() - .5) * 14, vx: vx * (.15 + R() * .5) + Math.cos(a) * q, vy: vy * (.15 + R() * .5) + Math.sin(a) * q, z: 2, vz: 50 + R() * 110, rot: R() * 7, vr: (R() - .5) * 16, s: 3.5 + R() ** 2 * 8, r: r * .85, g: g * .85, bl: b * .85, t: 0, life: 9e9 }); } }
/** Sweeps the crumbs away. */
export function sweep(dx = 0, dy = 1, force = 1) { for (const p of dust.splice(0)) { p.k = 'crumb'; p.gone = true; p.vx = (dx + (R() - .5) * .8) * 500 * force; p.vy = (dy + (R() - .5) * .8) * 500 * force; p.vz = 60 + R() * 120; p.z = 1; p.t = 0; p.life = .5 + R() * .4; push(p); } }
export function coins(x, y, to, n, land) { for (let i = 0; i < n; i++) { const a = R() * 6.28, q = 60 + R() * 200; push({ k: 'coin', x0: x + (R() - .5) * 90, y0: y + (R() - .5) * 50, mx: x + Math.cos(a) * q, my: y + Math.sin(a) * q - 60, to, t: -i * .022 - R() * .05, life: .65 + R() * .3, f: R() * 10, s: .3 + R() * .16, land }); } }
export function confetti(x, y, n, spread = 1) { const c = ['#ffd42e', '#ff5d73', '#29b3ab', '#7a63d2', '#fff6dc', '#6fc044']; for (let i = 0; i < n; i++) { const [r, g, b] = hex(c[R() * c.length | 0]), a = -1.57 + (R() - .5) * 2.6 * spread, q = 260 + R() * 560; push({ k: 'conf', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, rot: R() * 7, vr: (R() - .5) * 14, w: R() * 7, s: 11 + R() * 9, r, g, bl: b, t: 0, life: 1.6 + R() * 1.5 }); } }
export function sparks(x, y, n, color = '#fff2b0', q = 150) { const [r, g, b] = hex(color); for (let i = 0; i < n; i++) { const a = R() * 6.28, v = q * (.3 + R()); push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: R() * 3, s: 8 + R() * 18, r, g, bl: b, t: 0, life: .35 + R() * .45 }); } }
export const glow = (x, y, s, color, life = .6, a = .6) => { const [r, g, b] = hex(color); push({ k: 'glow', x, y, s, r, g, bl: b, t: 0, life, a }); };
export const pop = (x, y, s, color = '#fff2b0') => { const [r, g, b] = hex(color); push({ k: 'ring', x, y, s, r, g, bl: b, t: 0, life: .4 }); };
export function smoke(x, y, n, color, v = 40) { const [r, g, b] = hex(color); for (let i = 0; i < n; i++) push({ k: 'smoke', x: x + (R() - .5) * 60, y: y + (R() - .5) * 40, vx: (R() - .5) * v, vy: -v * (.4 + R()), s: 30 + R() * 50, r, g, bl: b, t: 0, life: .7 + R() * .8 }); }
/** A crumpled losing ticket on its way to the bin. */
export const toss = (x, y, bin, tint, done) => push({ k: 'ball', x0: x, y0: y, bin, tint, t: 0, life: .62, f: R() * 3 | 0, vr: 9 + R() * 6, land: done });
const ease = t => t * t * (3 - 2 * t);
export function tick(dt) {
  shake.v = Math.max(0, shake.v - dt * 2.4);
  for (let i = all.length - 1; i >= 0; i--) {
    const p = all[i]; p.t += dt; let end = p.t >= p.life;
    if (p.k === 'crumb') { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 620 * dt; p.rot += p.vr * dt; if (p.z <= 0) { p.z = 0; if (p.gone) { p.vz = 40; } else { p.vx = p.vy = 0; dust.push(p); if (dust.length > DUST) dust.shift(); all[i] = all.at(-1); all.pop(); continue; } } const d = Math.exp(-dt * 3); p.vx *= d; p.vy *= d; }
    else if (p.k === 'conf') { p.vy += 620 * dt; const d = Math.exp(-dt * 1.9); p.vx *= d; p.vy *= d; p.x += (p.vx + Math.sin(p.t * 7 + p.w) * 40) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
    else if (p.k === 'spark' || p.k === 'smoke') { p.x += p.vx * dt; p.y += p.vy * dt; const d = Math.exp(-dt * 2.5); p.vx *= d; p.vy *= d; }
    if (end) { p.land?.(); all[i] = all.at(-1); all.pop(); }
  }
}
export function drawDust(tex) { for (const p of dust) { GL.bit(tex, p.b, p.x + 1.2, p.y + 2, p.s, p.s, p.rot, .05, .02, .03, .4); GL.bit(tex, p.b, p.x, p.y, p.s, p.s, p.rot, p.r, p.g, p.bl, 1); } }
export function draw(bits, things) {
  for (const p of all) {
    const u = Math.max(0, p.t / p.life);
    if (p.k === 'crumb') { const a = p.gone ? 1 - u : 1; GL.bit(bits, p.b, p.x + p.z * .3, p.y + 2 + p.z * .2, p.s, p.s, p.rot, .05, .02, .03, .3 * a); GL.bit(bits, p.b, p.x, p.y - p.z, p.s, p.s, p.rot, p.r, p.g, p.bl, a); }
    else if (p.k === 'conf') { const f = Math.cos(p.t * 9 + p.w); GL.bit(bits, BIT.paper, p.x, p.y, p.s, p.s * f, p.rot, p.r * (.75 + .25 * f), p.g * (.75 + .25 * f), p.bl * (.75 + .25 * f), Math.min(1, (1 - u) * 4)); }
    else if (p.k === 'spark') GL.bit(bits, BIT.spark, p.x, p.y, p.s * (1 - u), p.s * (1 - u), p.rot, p.r, p.g, p.bl, -1);
    else if (p.k === 'glow') GL.bit(bits, BIT.soft, p.x, p.y, p.s * (.7 + u * .5), p.s * (.7 + u * .5), 0, p.r, p.g, p.bl, -p.a * (1 - u) ** 1.5);
    else if (p.k === 'ring') GL.bit(bits, BIT.ring, p.x, p.y, p.s * (.6 + u * .8), p.s * (.6 + u * .8), 0, p.r, p.g, p.bl, -(1 - u));
    else if (p.k === 'smoke') GL.bit(bits, BIT.soft, p.x, p.y, p.s * (1 + u), p.s * (1 + u), 0, p.r, p.g, p.bl, .4 * (1 - u));
    else if (p.k === 'coin' && p.t > 0) { const to = p.to(), e = ease(u), a = (1 - e) ** 2, b = 2 * (1 - e) * e, c = e * e, x = p.x0 * a + p.mx * b + to[0] * c, y = p.y0 * a + p.my * b + to[1] * c; GL.thing(things, 'spin', x, y, { f: p.f + p.t * 22 | 0, s: p.s * (1 - .35 * e) }); }
    else if (p.k === 'ball') { const e = u, x = p.x0 + (p.bin[0] - p.x0) * e, y = p.y0 + (p.bin[1] - p.y0) * e - Math.sin(e * Math.PI) * 190, s = 1.15 - .72 * e; GL.shadow(bits, x + 14, p.y0 + (p.bin[1] - p.y0) * e + 30, 60 * s, 34 * s, 0, .3 * (1 - e * .6)); GL.thing(things, 'ball', x, y + 38 * s, { f: p.f, s, tint: p.tint }); }
  }
}

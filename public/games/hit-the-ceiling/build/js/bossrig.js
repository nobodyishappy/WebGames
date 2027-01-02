// Poses the neighbours: breathing, looking at the ball, winding up, singing, slamming, being dizzy and being knocked out.
import { mul, trs, damp, clamp, lerp, smooth } from './math.js';
export const SIZE = 5.7, AT = [0, 1.0, -30.3];

export async function loadSkins(R, url) {
  const b = await (await fetch(url)).arrayBuffer(), h = new Uint32Array(b, 0, 3), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 12, h[0]))), v0 = 12 + h[0], i0 = v0 + h[1] * 20, out = {};
  for (const k in head) { const m = head[k]; out[k] = { ...R.skin(new Uint8Array(b, v0 + m.v[0] * 20, m.v[1] * 20), new Uint16Array(b.slice(i0 + m.i[0] * 2, i0 + (m.i[0] + m.i[1]) * 2)), m.s), bones: m.bones, parent: m.parent, at: m.at }; } return out;
}
/** Turns a pose into the numbers the shader wants. pose: bone name -> [rx, ry, rz, sx, sy, sz, x, y, z] */
export class Rig {
  constructor(model) { this.model = model; this.n = model.bones.length; this.index = Object.fromEntries(model.bones.map((b, i) => [b, i])); this.pose = model.bones.map(() => [0, 0, 0, 1, 1, 1, 0, 0, 0]); this.out = new Float32Array(78 * 4); this.world = []; }
  set(name, v) { const i = this.index[name]; if (i !== undefined) Object.assign(this.pose[i], v); return this; }
  bake(root) {
    const { at, parent } = this.model; for (let i = 0; i < this.n; i++) { const p = parent[i], q = this.pose[i], a = at[i], o = p < 0 ? [0, 0, 0] : at[p], l = trs(a[0] - o[0] + q[6], a[1] - o[1] + q[7], a[2] - o[2] + q[8], q[0], q[1], q[2], q[3], q[4], q[5]); this.world[i] = mul(p < 0 ? root : this.world[p], l); const m = mul(this.world[i], trs(-a[0], -a[1], -a[2])); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.out[i * 12 + r * 4 + c] = m[c * 4 + r]; }
    return this.out;
  }
  spot(name, x = 0, y = 0, z = 0) { const m = this.world[this.index[name]]; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
}

export class BossView {
  constructor(skins, i) { this.i = i; this.rig = new Rig(skins[['decibelle', 'bathsheba', 'magnate'][i]]); this.t = 0; this.v = { open: 0, lean: 0, yaw: 0, tilt: 0, hop: 0, squash: 0, lid: 0, armL: 0, armR: 0, brow: 0, lx: 0, ly: 0, puff: 0 }; this.jolt = 0; this.jx = 0; this.blink = 2; this.flash = 0; this.drop = 1; }
  hit(x, k) { this.jolt = Math.min(1.4, this.jolt + .35 + k); this.jx = clamp(-x / 6, -1, 1); this.flash = Math.min(1, .55 + k); }
  frame(dt, g, beat) {
    const B = g.boss, v = this.v, t = this.t += dt, m = B.mode, wind = m === 'windup', act = m === 'act', stun = m === 'stun', dead = m === 'dead', A = B.attack, angry = (B.phase - 1) / 2, D = (k, to, r = 9) => { v[k] = damp(v[k], to, r, dt); };
    // what it is doing
    const w = wind ? clamp(B.t / (B.def.attacks[A]?.wind ?? 1.5)) : 0; let open = .05 + .05 * beat, lean = 0, aL = 0, aR = 0, yaw = Math.sin(t * .7) * .10, tilt = Math.sin(t * .9) * .05, lid = .0, brow = .1 + angry * .5, puff = 0;
    if (wind) { open = .35 + .65 * w; lean = -.28 * w; yaw += Math.sin(t * 34) * .02 * w; brow = 1; lid = -.55; puff = w; if (A === 'slam') { const s = B.aim?.side ?? 1; s > 0 ? aL = 1.5 * w : aR = 1.5 * w; tilt = -s * .16 * w; } else if (A === 'flood' || A === 'magnets' || A === 'seize' || A === 'worms') { aL = aR = 1.1 * w; } else if (A === 'tilt') { aL = 1.2 * w; aR = 1.2 * w; yaw += Math.sin(t * 7) * .15; } }
    if (act) { const q = B.t; lean = .26 * Math.exp(-q * 3); open = A === 'bass' ? .75 + .25 * Math.sin(q * 15) : .55 * Math.exp(-q * 2); aL = aR = A === 'slam' ? -.5 * Math.exp(-q * 4) : A === 'bass' ? .5 + .2 * Math.sin(q * 15) : .8 * Math.exp(-q * 2.5); lid = -.4; puff = A === 'bass' ? .6 + .4 * Math.sin(q * 15) : 0; }
    if (stun) { yaw = Math.sin(t * 5) * .28; tilt = Math.cos(t * 5) * .22; open = .5; lid = .45; brow = -.6; lean = .05; }
    if (dead) { open = 1; lid = -.6; aL = aR = 2.2 + Math.sin(t * 22) * .3; brow = -.8; }
    D('open', open, 14); D('lean', lean, 8); D('yaw', yaw, 7); D('tilt', tilt, 7); D('armL', aL, 12); D('armR', aR, 12); D('brow', brow, 8); D('puff', puff, 12);
    this.blink -= dt; if (this.blink < 0) this.blink = 1.8 + Math.random() * 3.5; const shut = this.blink < .12 ? 1 : 0; D('lid', shut ? 1 : lid + .12, shut ? 40 : 18);
    const ball = g.balls.find((b) => !b.held) ?? g.balls[0], tx = ball ? clamp(ball.x / 11, -1, 1) : 0, ty = ball ? clamp((ball.y - 27) / 26, -1, 0) : -.3; D('lx', stun ? Math.sin(t * 9) : tx, 10); D('ly', stun ? Math.cos(t * 9) : ty, 10);
    this.jolt = Math.max(0, this.jolt - dt * 3.2); this.flash = Math.max(0, this.flash - dt * 6); const j = this.jolt * Math.exp(-(1 - Math.min(1, this.jolt))) * Math.sin(Math.min(1, this.jolt) * Math.PI), bob = beat * .035 + Math.sin(t * 2) * .012, sq = 1 + bob - j * .10;
    const r = this.rig, two = (n, f) => { r.set(n + 'L', f(1)); r.set(n + 'R', f(-1)); }, S = [1 + (1 - sq) * .6, sq, 1 + (1 - sq) * .6];
    r.set('body', { 0: v.lean * .4 - j * .1, 2: v.tilt * .4, 3: S[0], 4: S[1], 5: S[2] }); r.set('head', { 0: v.lean - j * .16 + Math.max(0, v.ly + 1) * -.03, 1: v.yaw + v.lx * .20 + this.jx * j * .3, 2: v.tilt + this.jx * j * .16 }); two('eye', () => ({ 0: -v.ly * .42 + .02, 1: v.lx * .5 })); two('lid', (s) => ({ 0: clamp(v.lid, -.8, 1) * 1.15, 2: -s * angry * .16 }));
    two('arm', (s) => { const a = s > 0 ? v.armL : v.armR; return { 0: -a * .55, 2: s * a * .85 + s * beat * .02, 7: a * .08 }; });
    if (this.i === 0) { r.set('jaw', { 0: v.open * .66 }); r.set('sac', { 3: 1 + v.puff * .5, 4: 1 + v.puff * .5, 5: 1 + v.puff * .35 }); two('braid', (s) => ({ 0: -v.lean * .8 + Math.sin(t * 2.2 + s) * .05 + j * .3, 2: s * (.04 + beat * .06 + j * .5) + Math.sin(t * 1.7) * .05 })); r.set('helm', { 7: j * .10 + (wind ? Math.abs(Math.sin(t * 22)) * .02 : 0), 2: j * this.jx * .3 }); }
    if (this.i === 1) { const o = 1 + v.open * 1.5; r.set('jaw', { 3: o, 4: o * (1 + v.open * .25), 5: 1 + v.open * .3 }); r.set('cap', { 4: 1 + bob + j * .12, 2: Math.sin(t * 1.6) * .03 + this.jx * j * .2 }); two('fore', (s) => ({ 2: s * Math.sin(t * 2.1 + s) * .16 - s * .1, 0: Math.sin(t * 2.6 + s) * .12 })); }
    if (this.i === 2) { r.set('jaw', { 0: v.open * .42, 7: -v.open * .05 }); r.set('tache', { 2: Math.sin(t * 2.3) * .03 + this.jx * j * .3, 7: v.open * .05 + j * .05, 3: 1 + v.puff * .12 }); r.set('hat', { 7: j * .18 + (wind ? .03 * Math.abs(Math.sin(t * 20)) : 0), 2: this.jx * j * .3 }); two('brow', (s) => ({ 2: -s * v.brow * .38, 7: -v.brow * .035 })); }
    // drops in at the start, leaves through the roof at the end
    let y = AT[1], z = AT[2], spin = 0, rx = -.52, size = SIZE; if (m === 'intro') { const q = clamp((g.modeT - .5) / .55); this.drop = q; y += 26 * (1 - q * q); if (q >= 1) { const k = g.modeT - 1.05; y += Math.abs(Math.sin(k * 9)) * Math.exp(-k * 6) * 1.3; } } if (dead) { const q = Math.max(0, g.modeT - .75); const sh = g.modeT < .75 ? Math.sin(t * 70) * .18 : 0; y += q * q * 34; spin = q * q * 4.2; this.sx = sh; } else this.sx = 0;
    this.root = trs(AT[0] + this.sx, y, z, rx, spin, 0, size); this.y = y; return { model: r.model, bones: r.bake(this.root), flash: this.flash, rim: wind ? .9 * w + .5 * Math.sin(t * 25) * w : stun ? .2 : 0, goo: wind ? .012 * w : 0, gooT: t * 30 };
  }
}
/** A tentacle lying across the field. k: 0 raised high, 1 down. */
export function armBones(rig, a, k, t, wiggle) {
  const s = a.side, n = rig.n, lift = (1 - k) * 9, P = [[s * 13.4, -3, -a.ay - 1.2], [s * 12.1, 2.9 + lift * .3, -a.ay - .6], [s * 9.8, 1.7 + lift * .7, -a.ay], [(a.ax + a.bx) / 2, .82 + lift, -(a.ay + a.by) / 2], [a.bx, .55 + lift * 1.3, -a.by], [a.bx - s * .9, 1.0 + lift * 1.6, -a.by + .9]]; const at = (u) => { const q = clamp(u) * (P.length - 1), i = Math.min(P.length - 2, q | 0), f = q - i, g = (c) => { const A = (P[i - 1] ?? P[i])[c], B = P[i][c], C = P[i + 1][c], D = (P[i + 2] ?? P[i + 1])[c]; return .5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f * f * f); }; return [g(0), g(1), g(2)]; };
  const pts = Array.from({ length: n - 1 }, (_, i) => { const u = i / (n - 2), p = at(u); p[2] += Math.sin(t * 2.4 + u * 7) * wiggle * u; p[0] += Math.cos(t * 2 + u * 5) * wiggle * .5 * u; return p; }), out = rig.out, size = 9.6;
  for (let i = 0; i < n; i++) { const j = Math.max(0, i - 1), p = pts[j], a0 = pts[Math.max(0, j - 1)], b0 = pts[Math.min(n - 2, j + 1)], T = [b0[0] - a0[0], b0[1] - a0[1], b0[2] - a0[2]], l = Math.hypot(...T) || 1, span = Math.max(1, Math.min(n - 2, j + 1) - Math.max(0, j - 1)) / (n - 2); T.forEach((q, c) => { T[c] = q / l; }); let Z = [T[1] * 0 - T[2] * 1, 0, T[0]]; const zl = Math.hypot(Z[0], Z[2]) || 1; Z = [Z[0] / zl, 0, Z[2] / zl]; const U = [Z[1] * T[2] - Z[2] * T[1], Z[2] * T[0] - Z[0] * T[2], Z[0] * T[1] - Z[1] * T[0]], sx = l / span, ax = rig.model.at[i][0]; for (let c = 0; c < 3; c++) { const o = i * 12 + c * 4; out[o] = T[c] * sx; out[o + 1] = U[c] * size; out[o + 2] = Z[c] * size; out[o + 3] = p[c] - T[c] * sx * ax; } } return out;
}
export { lerp, smooth };

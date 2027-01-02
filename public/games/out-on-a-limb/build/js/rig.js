// Puts a robot together from its parts and poses it. The same code draws your squad, the mini bosses and the robot on the bench.
import { BODIES, HEADS, ARMS, LEGS, TRIM, ARM_UPPER as UPPER, buildShape } from './partmodels.js';
import { MAKERS, CORES } from './data.js';
import { mul, trs, lerp, clamp, TAU } from './math.js';

const PI = Math.PI;
export class Parts {
  constructor(R) {
    this.R = R; const M = (fn) => R.mesh(buildShape(fn).done()), both = (fn) => { const s = buildShape(fn); return [R.mesh(s.done()), R.mesh(s.mirrored().done())]; };
    this.body = {}; for (const [k, b] of Object.entries(BODIES)) { this.body[k] = { ...b, mesh: {} }; for (const mk of Object.keys(MAKERS)) this.body[k].mesh[mk] = k === 'hound' ? (this.body[k].mesh.gutter ?? M(b.build)) : M((s) => { b.build(s); if (k === 'frame' || k === 'courier' || k === 'bastion') TRIM.body[mk](s); }); }
    this.head = {}; for (const [k, f] of Object.entries(HEADS)) this.head[k] = M(f);
    this.upper = {}; this.arm = {}; for (const [k, a] of Object.entries(ARMS)) this.arm[k] = { ...a, low: both(a.low), spin: a.spin ? both(a.spin) : null, head: a.head ? both(a.head) : null };
    this.legs = {}; for (const [k, l] of Object.entries(LEGS)) this.legs[k] = l.solid ? { ...l, mesh: M(l.base), link: l.link ? M(l.link) : null } : { ...l, thigh: both(l.thigh), shin: both(l.shin), foot: both(l.foot) };
    this.up = both; this.uppers = {};
  }
  upperArm(kind) { if (!this.uppers[kind]) this.uppers[kind] = this.up(UPPER[kind]); return this.uppers[kind]; }
  /** Colours: who made the part, and which core lights it. */
  palette(maker, core, tone = 0) {
    const key = `part.${maker}.${core}.${tone}`, have = this.R.palKey.get(key); if (have !== undefined) return have; const m = MAKERS[maker] ?? MAKERS.gutter, glow = CORES[core]?.color ?? core ?? '#ff4a3a', rust = tone === 1; // tone 1: rogue machines
    return this.R.palette(key, robotColours({ a: rust ? shade(m.paint[0], .55) : m.paint[0], b: rust ? shade(m.paint[1], .6) : m.paint[1], dark: m.paint[2], glow, rough: m.rough + (rust ? .15 : 0), metal: m.metal, chips: rust ? 1 : m.chips }));
  }
}
export const shade = (h, k) => '#' + [1, 3, 5].map((i) => Math.round(clamp(parseInt(h.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, '0')).join('');
export const robotColours = ({ a, b, dark, glow, rough = .5, metal = .2, chips = .5 }) => [
  { c: a, r: rough, m: metal, p: 4, k: chips }, { c: b, r: rough, m: metal, p: 4, k: chips * .8 }, { c: dark, r: .55, m: .5, p: 4, k: .2 }, { c: '#9aa4a8', r: .34, m: .85, p: 4, k: .1 }, { c: '#17181b', r: .85, m: 0 }, { c: glow, e: 2.2, r: .4 }, { c: '#70777d', r: .3, m: .9, p: 4, k: .25 }, { c: '#f2b21a', r: .6, p: 2, k: .5 }, { c: '#ff5a14', e: 2, r: .5 }, { c: '#b56a3a', r: .32, m: .9, p: 4, k: .2 }, { c: '#e8ece8', r: .6 }, { c: '#0a1216', r: .06, m: .4 }, { c: glow, e: 2.4, r: .4, p: 12 }, { c: glow, e: 2.6, p: 13 }, { c: '#ffffff', p: 6 }, { c: '#ffffff', p: 5 }];

/** Fresh pose numbers. The battle and the base change them; draw() reads them. */
export const pose = () => ({ x: 0, y: 0, z: 0, yaw: 0, aim: null, walk: 0, stride: 0, lean: 0, bob: 0, recoilL: 0, recoilR: 0, swingL: 0, swingR: 0, aimL: 0, aimR: 0, spinL: 0, spinR: 0, hop: 0, flinch: 0, down: 0, flash: 0, gone: 0, scale: 1, time: 0, look: 0, nod: 0, hover: 0, show: null });

/** robot: { core: { fam }, parts: { body: { fam, maker }, head, armL, armR, legs } }. p: pose. Returns where the muzzles and the chest are. */
export function drawRobot(P, B, robot, p, tone = 0) {
  const out = {}, parts = robot.parts, body = P.body[parts.body?.fam ?? 'frame'], legs = parts.legs && P.legs[parts.legs.fam], glow = robot.core?.fam ?? 'none', pal = (q) => P.palette(q.maker, robot.glow ?? glow, tone), rim = -1, f = p.flash, g = p.gone, t = p.time;
  const put = (mesh, m, q) => B.add(mesh, m, pal(q), f, g, rim), S = p.scale;
  if (body.hound) return drawHound(P, B, robot, p, put, out);
  const hip = (legs ? legs.hip ?? (legs.a + legs.b + legs.ankle) * (legs.back ? .93 : .97) : .12), drop = p.down * (hip - .2), base = trs(p.x, p.y, p.z, 0, p.yaw, 0, S), hover = legs?.hover ? .03 + Math.sin(t * 2.2 + p.x) * .025 : 0;
  const run = clamp(p.stride), ph = p.walk, bounce = legs?.solid ? Math.sin(t * 17) * .004 * run : Math.abs(Math.cos(ph)) * .045 * run, turn = p.aim === null ? 0 : clamp(wrap(p.aim - p.yaw), -1.25, 1.25);
  const root = mul(base, trs(0, hip - drop + bounce - run * .02 + p.hop + hover + Math.sin(t * 2.1) * .006, 0, p.down * .55 + run * (legs?.solid ? .03 : .10) + p.lean - p.flinch * .16, 0, legs?.solid ? 0 : Math.sin(ph) * .035 * run + p.down * .12));
  // legs
  if (legs) {
    const q = parts.legs; if (legs.solid) { const lm = mul(base, trs(0, p.hop + hover - drop * .6, 0, run * .03, 0, 0)); put(legs.mesh, lm, q); if (legs.link) for (const x of [.28, -.28]) for (let i = 0; i < 20; i++) { const [z, y, r] = track(((i + ph * 1.1) / 20 % 1 + 1) % 1); put(legs.link, mul(lm, trs(x, y, z, r, 0, 0)), q); } }
    else for (const s of [1, -1]) {
      const a = ph + (s > 0 ? 0 : PI), reach = .25 * run * (legs.back ? 1.25 : 1), fz = Math.sin(a) * reach + (1 - run) * (s > 0 ? .02 : -.02), lift = Math.max(0, Math.cos(a)) * .15 * run + p.hop * .35, fy = legs.ankle + lift, hx = s * legs.gap, hy = hip - drop + bounce + p.hop - run * .02, dy = hy - fy, dz = fz - .0, L = clamp(Math.hypot(dy, dz), .08, (legs.a + legs.b) * .999), dir = Math.atan2(dz, dy), ka = Math.acos(clamp((legs.a ** 2 + L * L - legs.b ** 2) / (2 * legs.a * L), -1, 1)), kb = Math.acos(clamp((legs.a ** 2 + legs.b ** 2 - L * L) / (2 * legs.a * legs.b), -1, 1)), k = legs.back ? -1 : 1, i = s > 0 ? 0 : 1;
      const th = mul(base, trs(hx, hy, 0, -dir - ka * k, 0, 0)); put(legs.thigh[i], th, q); const sh = mul(th, trs(0, -legs.a, 0, (PI - kb) * k, 0, 0)); put(legs.shin[i], sh, q); const at = [sh[12] - sh[4] * legs.b, sh[13] - sh[5] * legs.b, sh[14] - sh[6] * legs.b], pitch = Math.max(0, -Math.sin(a + .6)) * .5 * run * (lift > 0 ? 1 : .35), fm = trs(at[0], at[1] - legs.ankle * S, at[2], pitch, p.yaw, 0, S); put(legs.foot[i], fm, q);
    }
  }
  const torso = mul(root, trs(0, 0, 0, 0, turn * .55 + (p.swingR - p.swingL) * .5 + (legs?.solid ? 0 : Math.sin(ph) * .07 * run), 0)); if (parts.body) put(body.mesh[parts.body.maker] ?? body.mesh.gutter, torso, parts.body); out.chest = [torso[12], torso[13] + .3 * S, torso[14]]; if (body.top) { const [a, b, c] = body.top; out.tipTop = [torso[0] * a + torso[4] * b + torso[8] * c + torso[12], torso[1] * a + torso[5] * b + torso[9] * c + torso[13], torso[2] * a + torso[6] * b + torso[10] * c + torso[14]]; }
  if (parts.head) { const n = body.neck; put(P.head[parts.head.fam], mul(torso, trs(n[0], n[1], n[2], p.nod + Math.sin(t * 1.3 + p.x * 3) * .02 + p.down * .5, turn * .45 + p.look, p.down * .25)), parts.head); }
  for (const side of ['L', 'R']) {
    const q = parts['arm' + side]; if (!q) continue; const A = P.arm[q.fam], i = side === 'L' ? 0 : 1, s = side === 'L' ? 1 : -1, [sx, sy, sz] = body.sh, aim = p['aim' + side], sw = p['swing' + side], rc = p['recoil' + side], free = 1 - aim, wave = legs?.solid ? 0 : Math.sin(ph + (s > 0 ? PI : 0)) * .55 * run;
    const shoulder = mul(torso, trs(s * sx, sy, sz, lerp(.12 + wave * .6, -.35, aim) - sw * 1.1 + rc * .25, s * lerp(0, -.08, aim), s * (.14 - aim * .05)));
    const up = P.upperArm(A.up)[i]; put(up, shoulder, q); const elbow = mul(shoulder, trs(0, -.27, 0, lerp(.95 - Math.max(0, wave) * .5, .33 + (p.pitch ?? 0), aim) + sw * .55 - rc * .12, s * sw * -.5, 0)); const low = mul(elbow, trs(0, 0, -rc * .11 + (A.head ? 0 : Math.max(0, sw) * .08), 0, 0, 0)); put(A.low[i], low, q);
    if (A.spin) put(A.spin[i], mul(low, trs(0, 0, 0, 0, 0, p['spin' + side] * s)), q); if (A.head) put(A.head[i], mul(low, trs(0, 0, Math.max(0, sw) * .26, 0, 0, 0)), q); const [tx, ty, tz] = A.tip; out['tip' + side] = [low[0] * tx + low[4] * ty + low[8] * tz + low[12], low[1] * tx + low[5] * ty + low[9] * tz + low[13], low[2] * tx + low[6] * ty + low[10] * tz + low[14]];
  }
  return out;
}
function drawHound(P, B, robot, p, put, out) {
  const parts = robot.parts, body = P.body.hound, legs = parts.legs && P.legs[parts.legs.fam], S = p.scale, run = clamp(p.stride), ph = p.walk * 1.15, t = p.time, tall = legs ? (legs.solid ? .46 : Math.min(.58, (legs.a + legs.b + legs.ankle) * .86)) : .2, hover = legs?.hover ? Math.sin(t * 2.2) * .02 : 0, drop = p.down * (tall - .2), base = trs(p.x, p.y, p.z, 0, p.yaw, 0, S), bite = Math.max(p.swingL, 0);
  const root = mul(base, trs(0, tall - drop + p.hop + hover + Math.abs(Math.sin(ph)) * .05 * run, bite * .18, Math.sin(ph * 2) * .05 * run + p.lean - p.flinch * .1, 0, p.down * .3)); put(body.mesh[parts.body.maker] ?? body.mesh.gutter, root, parts.body); out.chest = [root[12], root[13] + .1, root[14]];
  if (legs?.solid) { const q = parts.legs; for (const [z, k] of [[.3, .62], [-.32, .62]]) { const m = mul(base, trs(0, p.hop + hover - drop * .5, z, 0, 0, 0, k)); put(legs.mesh, m, q); } }
  else if (legs) for (const [s, front] of [[1, 1], [-1, 1], [1, 0], [-1, 0]]) {
    const [hx, hy0, hz] = front ? body.sh : body.rear, a = ph + (front ? 0 : 2.2) + (s > 0 ? 0 : .6), K = .86, A = legs.a * K, C = legs.b * K, an = legs.ankle * K, fz = Math.sin(a) * .26 * run, fy = an + Math.max(0, Math.cos(a)) * .16 * run + p.hop * .4, hy = tall - drop + hy0 + p.hop + Math.abs(Math.sin(ph)) * .05 * run, dy = hy - fy, L = clamp(Math.hypot(dy, fz), .06, (A + C) * .999), dir = Math.atan2(fz, dy), ka = Math.acos(clamp((A * A + L * L - C * C) / (2 * A * L), -1, 1)), kb = Math.acos(clamp((A * A + C * C - L * L) / (2 * A * C), -1, 1)), k = front ? -1 : 1, i = s > 0 ? 0 : 1, q = parts.legs;
    const th = mul(base, trs(s * (hx + .03), hy, hz + bite * .1, -dir - ka * k, 0, 0, K)); put(legs.thigh[i], th, q); const sh = mul(th, trs(0, -legs.a, 0, (PI - kb) * k, 0, 0)); put(legs.shin[i], sh, q); put(legs.foot[i], trs(sh[12] - sh[4] * legs.b, sh[13] - sh[5] * legs.b - an * S, sh[14] - sh[6] * legs.b, Math.max(0, -Math.sin(a + .6)) * .4 * run, p.yaw, 0, S * K), q);
  }
  const turn = p.aim === null ? 0 : clamp(wrap(p.aim - p.yaw), -2.6, 2.6); if (parts.head) { const n = body.neck; put(P.head[parts.head.fam], mul(root, trs(n[0], n[1] - .04 + bite * .04, n[2] + bite * .1, p.nod + p.down * .6 - bite * .3, clamp(turn, -.7, .7) + p.look, 0, .95)), parts.head); }
  const q = parts.armL ?? parts.armR; if (q) { const A = P.arm[q.fam], rc = Math.max(p.recoilL, p.recoilR), m = mul(root, trs(0, body.back[1] + .1, body.back[2], -.02, turn, 0, .92)), low = mul(m, trs(0, 0, -.1 - rc * .12 + Math.max(0, p.swingR) * .25, 0, 0, 0)); put(A.low[0], low, q); if (A.spin) put(A.spin[0], mul(low, trs(0, 0, 0, 0, 0, p.spinL + p.spinR)), q); if (A.head) put(A.head[0], low, q); const [tx, ty, tz] = A.tip, e = [low[0] * tx + low[4] * ty + low[8] * tz + low[12], low[1] * tx + low[5] * ty + low[9] * tz + low[13], low[2] * tx + low[6] * ty + low[10] * tz + low[14]]; out.tipL = e; out.tipR = e; }
  return out;
}
const wrap = (d) => { d %= TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; };
const TRACK = [[-.3, .005], [.3, .005], [.405, .11], [.385, .2], [.26, .285], [-.26, .285], [-.385, .2], [-.405, .11]], LENS = TRACK.map((a, i) => Math.hypot(TRACK[(i + 1) % 8][0] - a[0], TRACK[(i + 1) % 8][1] - a[1])), LONG = LENS.reduce((a, b) => a + b, 0);
function track(u) { let d = (1 - u) * LONG; for (let i = 0; i < 8; i++) { if (d <= LENS[i]) { const a = TRACK[i], b = TRACK[(i + 1) % 8], k = d / LENS[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, -Math.atan2(b[1] - a[1], b[0] - a[0])]; } d -= LENS[i]; } return [TRACK[0][0], TRACK[0][1], 0]; }
/** Lets the small movements settle. Call once a frame. */
export function settle(p, dt) { for (const k of ['recoilL', 'recoilR', 'flinch']) p[k] *= Math.exp(-9 * dt); p.flash *= Math.exp(-11 * dt); p.time += dt; }

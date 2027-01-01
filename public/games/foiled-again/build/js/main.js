// The desk: what is on it, what the hand does, and the main loop.
import * as GL from './gl.js';
import * as FX from './fx.js';
import * as UI from './ui.js';
import * as G from './game.js';
import { S } from './game.js';
import { SET, byKey, nameOf, ERRORS, errorOf } from './cards.js';
import { start, printed, wrapOf, labelOf, things, tidy, WRAPS } from './print.js';
import { PRICE, FEES, BORDER, PACK, TRICK, COUPONS, WAIT, raw, worth, money, centring, notes, level } from './rules.js';
import { sfx, wake, setSound, tearing, sliding, tension, quiet } from './audio.js';
const { $ } = UI, R = Math.random, PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, k, dt) => mix(b, a, Math.exp(-k * dt)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, calm = FX.calm;
const canvas = $('view'), V = { w: 1, h: 1, dpr: 1, a: 1, tan: .268, tall: false, sharp: 1 };
const KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's'];
/** Something with a place that moves to where it should be like a thing with weight. p: now, g: goal, k: how firmly. */
class Thing { constructor(p) { this.p = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, ...p }; this.g = { ...this.p }; this.v = Object.fromEntries(KEYS.map(k => [k, 0])); this.k = 150; this.c = .92; } to(g, k) { Object.assign(this.g, g); if (k) this.k = k; return this; } jump(p) { Object.assign(this.p, p); Object.assign(this.g, p); return this; }
  tick(dt) { const n = Math.ceil(dt / .009), h = dt / n, c = 2 * Math.sqrt(this.k) * this.c; for (let i = 0; i < n; i++) for (const q of KEYS) { this.v[q] += ((this.g[q] - this.p[q]) * this.k - this.v[q] * c) * h; this.p[q] += this.v[q] * h; } } }
let A = [], leaving = [], litter = [], now = 0, mode = null, modeName = '', deskTex, warm = [], tagsOn = true, shake = 0, lens = null, frames = 0;
const air = { blur: 0, dim: 0, mood: 1, rays: 0, hue: .5, flash: 0, at: [0, 0, 0] }, want = { blur: 0, dim: 0, mood: 1, rays: 0 };
const ptr = { u: .5, v: .4, x: 0, y: 0, down: false, sx: 0, sy: 0, vx: 0, vy: 0, moved: false, touch: false, seen: false, wait: 0 };
/** How high to hold something so that it fills this share of the screen. */
const held = (w, h, fw, fh) => GL.EYE - Math.max(h / (2 * V.tan * fh), w / (2 * V.tan * V.a * fw));
const at = z => GL.unproject(ptr.u, ptr.v, z), px = (x, y, z) => { const [u, v] = GL.project(x, y, z); return [u * innerWidth, v * innerHeight]; };
const seen = z => [2 * (GL.EYE - z) * V.tan * V.a, 2 * (GL.EYE - z) * V.tan];

// ---------- things on the desk ----------
const SIZE = { card: [1, 1.4], coupon: [1, 1.4], film: [1.06, 1.5], pack: [1.14, 1.86], slab: [1.3, 2], sleeve: [1.42, 2.1], strip: [.5, .16], cloth: [.8, .7] };
const cardOf = (c, p, more) => ({ type: 'card', c, T: new Thing(p), bend: [0, 0, 0], flash: 0, ...more });
const whole = () => whole.t ??= (() => { const t = GL.row(256); GL.setRow(t, new Float32Array(256).fill(.74)); return t; })();
const packOf = (w, p) => ({ type: 'pack', w, T: new Thing(p), front: -9, dir: 1, open: 0, fill: 1, loose: 0, grab: [0, 0, 0], tense: 0, seed: 3 + w * 7.3, torn: false, inside: null, lift: 0, row: null });
function wrapped(a, m, part, more = {}) { GL.pack(m, wrapOf(a.w), a.row ?? whole(), { part, front: a.front, dir: a.dir, open: a.open, fill: a.fill, ty: .74, loose: a.loose, grab: a.grab, tense: a.tense, seed: a.seed, ...more }); }
function drawCard(a, m) { const c = a.c, t = printed(c.k, a.half, c.z?.n), o = { look: t.look, depth: t.depth, bend: a.bend, flash: a.flash, seed: c.id % 89 + .37, lit: a.lit ?? 1 }; c.v && !a.bare ? GL.kept(m, t, c, c.v, o) : GL.card(m, t, c, o); }
const LAYER = .008;   // from one card in the pile to the next
function draw(a) {
  const m = GL.pose(a.T.p);
  if (a.type === 'card') { if (a.ready !== false) drawCard(a, m); }
  else if (a.type === 'pack') { wrapped(a, m, 0); if (!a.torn) wrapped(a, m, 1); if (a.inside) { const n = a.inside.length; a.inside.forEach((c, i) => drawCard(c, GL.mul(m, GL.pose({ x: c.jx ?? 0, y: -.02 + a.lift + (c.jy ?? 0), z: (i - n / 2) * LAYER, ry: PI })))); GL.paper(GL.mul(m, GL.pose({ y: -.02 + a.lift, z: n / 2 * LAYER + .002 })), 'card', things.coupon(), { size: [1, 1.4], thick: .006, gloss: .3 }); } }
  else if (a.type === 'coupon') GL.paper(m, 'card', things.coupon(), { size: [1, 1.4], thick: .006, gloss: .3, bend: a.bend });
  else if (a.type === 'film') GL.film(m, a.which, a.front, { seed: a.seed });
  else if (a.type === 'strip') wrapped(a, GL.shiftBy(m, -a.front * .9, -.85, -.2), 1, { roll: a.roll });
  else if (a.type === 'slab') { const t = printed(a.c.k, false, a.c.z?.n); GL.slab(m, t, a.c, labelOf(a.c), { look: t.look, depth: t.depth, flash: a.flash, seed: a.c.id % 89 + .37 }); }
  else if (a.type === 'sleeve') { GL.paper(m, 'sleeve', things.sleeve(), { size: [1.42, 2.1], thick: .17, gloss: .7 }); if (a.stamp > 0) GL.paper(GL.shiftBy(GL.mul(m, GL.pose({ x: .33, y: -.62, z: 0, s: a.stamp * .62 })), 0, 0, .1 / Math.max(.3, a.stamp * .62)), 'cloth', things.stamp(), { size: [.9, .9], thick: .001, gloss: 0 }); }
  else if (a.type === 'cloth') GL.paper(m, 'cloth', things.cloth(), { size: [.9, .8], thick: .03, bend: [.35 + a.b * .3, .25, .3 * a.b], weave: 1, gloss: .1 });
}
function shadow(a) { if (a.ready === false || a.type === 'cloth' || a.type === 'film') return; const p = a.T.p, [w, h] = SIZE[a.type], z = Math.max(0, p.z), s = p.s * (1 + z * .15), cw = Math.max(.12, Math.abs(Math.cos(p.ry))), ch = Math.max(.2, Math.abs(Math.cos(p.rx))); GL.shadow(GL.pose({ x: p.x + .012 + z * .15, y: p.y - .02 - z * .2, z: .004, rz: p.rz }), w * s * cw, h * s * ch, .025 + z * .11, (.62 / (1 + z * .5)) * (a.fade ?? 1)); }
function scene(isLens) {
  GL.desk(deskTex, { blur: isLens ? 3 : air.blur, dim: air.dim, pool: [air.at[0], air.at[1]], time: now }); mode?.under?.();
  if (modeName !== 'binder' && modeName !== 'slabs') for (const a of litter) { shadow(a); draw(a); } const all = [...leaving.map(l => l.a), ...A].sort((a, b) => a.T.p.z - b.T.p.z); for (const a of all) shadow(a);
  if (air.rays > .01) GL.rays(GL.pose({ x: air.at[0], y: air.at[1], z: air.at[2] - .6 }), 3.4, calm ? 0 : now, air.rays, air.hue);
  for (const a of all) { a.pre?.(); draw(a); } if (!isLens) GL.bits(FX.shown());
}
const bye = (a, goal, life = .8, k = 60) => { if (goal) a.T.to(goal, k); leaving.push({ a, life }); };
/** A strip or an empty wrapper falls on the desk and stays there for a while. */
function fall(a, v) { a.f = { vx: 0, vy: 0, vz: 1.4, wx: 0, wy: 0, wz: 0, ...v }; litter.push(a); while (litter.length > 5) { const o = litter.shift(); if (o.row && !litter.some(l => l.row === o.row)) GL.free(o.row); } }
function falling(dt) { for (const a of litter) { const f = a.f, p = a.T.p; if (!f) continue; if (f.to) { p.x = ease(p.x, f.to[0], 7, dt); p.y = ease(p.y, f.to[1], 7, dt); if (Math.abs(p.x - f.to[0]) < .01) f.to = null; } f.vz -= 9 * dt; p.x += f.vx * dt; p.y += f.vy * dt; p.z += f.vz * dt; p.rx += f.wx * dt; p.ry += f.wy * dt; p.rz += f.wz * dt; const k = Math.exp(-1.4 * dt); f.vx *= k; f.vy *= k; const low = a.type === 'strip' ? .1 : .06; if (p.z < low) { p.z = low; p.rx = ease(p.rx, 0, 14, dt); p.ry = ease(p.ry, 0, 14, dt); f.vx *= .85; f.vy *= .85; f.wz *= .85; f.wx = f.wy = 0; if (!f.hit) { f.hit = 1; a.type === 'strip' ? sfx.touch() : sfx.drop(); } a.fill = ease(a.fill ?? 1, .12, 4, dt); } } }

/** Push the litter out to the sides of the desk. */
function tidyUp() { const [w, h] = seen(0); for (const a of litter) { const p = a.T.p, s = p.x < 0 ? -1 : 1; if (V.tall) { bye(a, { x: s * w, y: p.y }, .6, 40); } else if (Math.abs(p.x) < w * .40) a.f.to = [s * w * (.42 + R() * .07), (R() - .5) * h * .8]; } if (V.tall) litter.length = 0; else if (litter.length) sfx.wipe(); }

// ---------- changing what we are doing ----------
function go(name, arg) { mode?.leave?.(); quiet(); UI.hint(''); UI.caption(null); UI.noSlip(); UI.acts(); UI.clearTags(); UI.nav(null); $('logo').hidden = true; $('ruler').replaceChildren(); lens = null; Object.assign(want, { blur: 0, dim: 0, mood: 1, rays: 0 }); canvas.style.cursor = ''; tidy(); mode = M[name]; modeName = name; mode.enter(arg ?? {}); UI.cash(); }
const nav = id => { if (id === 'wait') return UI.post(); if (id === 'post') return go('unsleeve', { p: G.arrived()[0] }); go(id); };
const tilt = (T, most = .16) => { T.g.ry = (ptr.u - .5) * 2 * most; T.g.rx = (ptr.v - .5) * 2 * most; };
const over = (a, w, h) => { const [x, y] = at(a.T.p.z), p = a.T.p, dx = x - p.x, dy = y - p.y, c = Math.cos(-p.rz), s = Math.sin(-p.rz); return Math.abs(dx * c - dy * s) < w * p.s / 2 && Math.abs(dx * s + dy * c) < h * p.s / 2; };
/** Light, noise and paper for a good card. k: how good, 0 to 4. */
function cheer(a, k, quietly = false) { const p = a.T.p; a.flash = calm ? .1 : .22 + k * .26; air.flash = calm || !k ? 0 : .03 + k * .05; air.at = [p.x, a.T.g.y, p.z]; FX.burst(p.x, a.T.g.y, p.z, quietly ? Math.min(k, 1) : k); sfx.hit(k); if (!calm) shake = .4 + k * .35; want.rays = k ? .5 + k * .22 : .18; air.hue = k === 4 ? 0 : k ? 1 : .2; }
/** A card is seen for the first time. */
function greet(a, { big = false } = {}) { const c = a.c, k = level(c); UI.caption(c, { fresh: G.isNew(c), big: big || k > 0 }); G.meet(c); if (c.z) { UI.hint(errorOf(c).says); after(k > 1 ? .5 : .05, () => sfx.oops()); } return k; }
const buzz = n => { if (navigator.vibrate && ptr.touch && on.buzz) navigator.vibrate(n); };
const later = []; const after = (t, f) => later.push({ t, f, m: mode });
const M = {};

// ---------- choosing a pack ----------
M.home = {
  enter() {
    if (S.open) { // a pack was left open when the page closed: carry on from there
      const cards = G.opened().filter(c => !c.g && !S.post.some(p => p.id === c.id)); if (S.open.seen || cards.length < 2) return go('spread', { all: cards.map(c => cardOf(c, { y: -5, z: 1 })) }); return go('rip', { cards, w: S.open.wrap }); } if (G.redeem()) { UI.toast(`${COUPONS} coupons. The next pack is free.`); sfx.coin(); } const gift = G.coat(); if (gift) { UI.toast(`You find ${money(gift)} in an old coat. Tuppence says hello.`); sfx.coin(); }
    this.over = -1; const old = A.filter(a => a.type !== 'pack'); old.forEach(a => bye(a, { y: a.T.p.y - 5 }, .5)); A = [0, 1, 2].map(i => packOf(i, { x: (i - 1) * 1.6, y: -5 - i * .4, z: .6, rz: (R() - .5) * .8 })); A.forEach(a => { a.T.k = 70; }); $('logo').hidden = false; UI.nav('home', nav); if (S.packs < 3) UI.hint(S.free && !S.packs ? 'Pick a pack. The first one is free.' : 'Pick a pack.');
    A.forEach((a, i) => UI.tag(UI.sticker(S.free ? 'Free' : PRICE), () => { const p = a.T.p, s = p.s; return px(p.x + .40 * s, p.y - .86 * s, p.z); }).firstElementChild.classList.add('price')); if (!S.packs) for (const w of [0, 1, 2]) warm.push(() => wrapOf(w));
  },
  spots() { const [w, h] = seen(0); if (V.tall) { const s = Math.min(1.1, w / 2.75, h / 7), top = h * .122; return [[-.62, top, .05], [0, top - 2.0 * s, -.02], [.62, top, -.045]].map(([x, y, rz]) => ({ x: x * s, y, z: .12, rz, rx: 0, ry: 0, s })); }
    // as big as fits between the logo and the hint or the buttons, price tags included
    const H = innerHeight, u = h / H, top = 20 + $('logo').offsetHeight * .94, low = H < 460, end = H - ($('hint').hidden ? (low ? 72 : 86) : low ? 122 : 140), s = clamp(((end - top) * u - .26) / 1.79, .5, 1.2), y0 = h / 2 - (top + end) / 2 * u - .035 * s + .13;
    return [0, 1, 2].map(i => ({ x: (i - 1) * 1.72 * s / 1.2, y: y0 - Math.abs(i - 1) * .06, z: .12, rz: (1 - i) * .055, rx: 0, ry: 0, s })); },
  tick() { const sp = this.spots(); let o = -1; if (ptr.seen && (!ptr.touch || ptr.down)) A.forEach((a, i) => { if (over(a, 1.14, 1.86)) o = i; }); if (o !== this.over) { this.over = o; if (o >= 0) sfx.touch(); canvas.style.cursor = o >= 0 ? 'pointer' : ''; } A.forEach((a, i) => { a.T.to(sp[i]); if (i === o) { const p = a.T.p, [x, y] = at(p.z); a.T.to({ z: .85, rz: sp[i].rz * .3, ry: (x - p.x) * .45, rx: -(y - p.y) * .28 }); } }); },
  tap() { if (this.over >= 0 || ptr.touch) { const i = A.findIndex(a => over(a, 1.14, 1.86)); if (i >= 0) this.take(i); } },
  take(i) { if (!A[i]) return; if (!G.canBuy()) { UI.refuse(); UI.toast('Not enough for a pack. Sell a card or two from the binder.'); return; } const cards = G.buy(i); UI.cash(); sfx.pick(); A.forEach((a, j) => { if (j !== i) bye(a, { y: -5, rz: (j - i) * .8 }, .7); }); A = [A[i]]; go('rip', { cards, w: i, pack: A[0] }); }, next() { this.take(1); },
};

// ---------- tearing it open ----------
M.rip = {
  enter({ cards, w, pack }) {
    this.P = pack ?? packOf(w, { y: 4, z: 3 }); A.filter(a => a !== this.P).forEach(a => bye(a, { y: -5 }, .5)); A = [this.P]; const P = this.P; P.row = GL.row(256); P.cut = new Float32Array(256).fill(.74); GL.setRow(P.row, P.cut); P.inside = cards.map(c => cardOf(c, {}, { jx: (R() - .5) * .006, jy: (R() - .5) * .01 })); P.T.k = 110;
    cards.forEach(c => warm.push(() => printed(c.k))); Object.assign(this, { q: -.57, on: false, auto: 0, spin: 0, spun: 0, hold: 0, run: .05, ticks: 0, done: false, y: .74 }); Object.assign(want, { blur: 1, dim: .28 }); if (S.packs <= 3) UI.hint('Drag across the top to tear it open.');
  },
  local() { const p = this.P.T.p, [x, y] = at(p.z); return [(x - p.x) / p.s, (y - p.y) / p.s]; },
  down() { if (this.done) return; const [x, y] = this.local(); if (Math.abs(x) < .95 && y > .42 && y < 1.25 && Math.cos(this.P.T.p.ry) > .5) { this.on = true; this.x0 = x; sfx.grab(); } else { this.on = false; this.turning = true; this.ry0 = this.P.T.g.ry; sfx.touch(); } },
  up() { if (this.turning) { this.turning = false; this.spun = Math.round(this.P.T.p.ry / PI) * PI; } this.on = false; },
  tap() { if (!this.done && this.P.dir && this.q <= -.569) { const [, y] = this.local(); if (y > .42) UI.hint('Hold, and drag sideways along the top.'); } }, next() { if (!this.done) this.auto ||= 1; },
  tick(dt) {
    const P = this.P, T = P.T, z = held(1.14, 1.86, .74, .80); T.g.x = 0; T.g.y = V.tall ? .02 : .1 * (1 - z / 9); T.g.z = z; T.g.s = 1; T.g.rz = 0; const [lx, ly] = this.local();
    if (this.turning) { T.g.ry = this.ry0 + (ptr.x - ptr.sx) / innerWidth * 5; T.g.rx = clamp((ptr.y - ptr.sy) / innerHeight * 2, -.7, .7); } else if (this.on || this.auto) { T.g.ry = this.spun = 0; T.g.rx = -.05; } else { T.g.ry = this.spun + (ptr.u - .5) * .55; T.g.rx = (ptr.v - .5) * .42; }
    let speed = 0, target = null; if (this.auto && !this.done) { this.auto += dt; if (this.q <= -.57) { P.dir = 1; } target = -.62 + (this.auto - 1) * 2.7; this.wy = .73 + Math.sin(this.auto * 9) * .02; }
    else if (this.on) { if (this.q <= -.569 && Math.abs(lx - this.x0) > .035) P.dir = Math.sign(lx - this.x0); if (Math.abs(lx - this.x0) > .035 || this.q > -.569) target = lx * P.dir; this.wy = clamp(ly, .60, .80); }
    if (target !== null) { // foil gives way in little runs, with snags between them
      const pull = target - this.q; P.tense = ease(P.tense, clamp(pull * 3.2 + .15), 18, dt); if (this.q <= -.569 && pull > .02) { sfx.nick(); this.q = -.56; UI.hint(''); }
      if (pull > .012) { if (this.hold > 0) this.hold -= dt * (1 + pull * 26); else { speed = Math.min(pull * 13 + .15, 4.6); const step = Math.min(speed * dt, pull); this.advance(step); this.run -= step; if (this.run <= 0) { this.run = .018 + R() * .10; this.hold = .012 + R() * .035; } } }
    } else P.tense = ease(P.tense, 0, 6, dt);
    tearing(this.done ? 0 : speed / 3.4, (this.q + .57) / 1.14); P.front = this.q <= -.569 ? -9 * P.dir : this.q * P.dir; const g = this.on ? 1 : this.turning ? .5 : 0; P.grab = [this.on ? clamp(P.front < -2 || P.front > 2 ? this.x0 : P.front + P.dir * .06, -.5, .5) : clamp(lx, -.5, .5), this.on ? .70 : clamp(ly, -.8, .8), ease(P.grab[2], g, 14, dt)]; if (this.on) { T.g.rz = -P.tense * P.dir * .035; T.g.x = P.tense * P.dir * .035; }
    if (this.q > .49 && !this.done) this.finish();
  },
  advance(step) { const P = this.P, a = this.q, b = Math.min(.6, a + step), i = q => clamp(Math.round((q * P.dir / 1.14 + .5) * 255), 0, 255); this.y = mix(this.y, this.wy, clamp(step * 5)); const i0 = i(a), i1 = i(b); for (let k = i0; P.dir > 0 ? k <= i1 : k >= i1; k += P.dir) P.cut[k] = this.y + (R() - .5) * .011 + Math.sin(k * .9 + P.seed) * .004 + (R() < .06 ? (R() - .5) * .035 : 0); for (let k = i1 + P.dir; k >= 0 && k < 256; k += P.dir) P.cut[k] = this.y; GL.setRow(P.row, P.cut); this.q = b; this.ticks += step; if (this.ticks > .035) { this.ticks = 0; sfx.tick((b + .57) / 1.14); if (navigator.vibrate && ptr.touch && on.buzz) navigator.vibrate(6); const w = GL.apply(GL.pose(P.T.p), b * P.dir, this.y, .05); FX.scraps(...w, 2, this.tint(), P.dir); } },
  tint() { return [[1, .25, .5], [.45, .25, 1], [1, .55, .1]][this.P.w]; },
  finish() { this.done = true; const P = this.P, T = P.T; this.advance(.2); P.torn = true; sfx.rip(); const w = GL.apply(GL.pose(T.p), .3 * P.dir, .85, .1); FX.scraps(...w, 22, this.tint(), P.dir); const strip = { type: 'strip', w: P.w, T: new Thing({ ...T.p, x: w[0], y: w[1], z: w[2] }), front: .58 * P.dir, dir: P.dir, open: 0, fill: .5, loose: 0, grab: [0, 0, 0], tense: 0, seed: P.seed, row: P.row, roll: .30 }; fall(strip, { vx: P.dir * (2.2 + R()), vy: .6 - R() * 1.6, vz: 1.6, wz: -P.dir * (3 + R() * 4), wx: 4 * (R() - .5), wy: 3 * R() }); P.front = 9 * P.dir; if (!calm) shake = .5; T.v.rz -= P.dir * 1.2; const auto = !!this.auto; go('pull', { P }); if (auto) after(.12, () => mode.next?.()); },
};
const on = { buzz: true };

// ---------- pulling the cards out ----------
M.pull = {
  enter({ P }) { this.P = P; this.L = 0; this.go = false; this.on = false; Object.assign(want, { blur: 1.2, dim: .34 }); if (S.packs <= 3) UI.hint('Pull the cards up and out.'); },
  down() { this.on = true; this.l0 = this.L; sfx.touch(); }, up() { this.on = false; if (this.L > .5) this.next(); }, tap() { this.next(); }, next() { if (!this.go) { this.go = true; sfx.out(); } },
  tick(dt) {
    const P = this.P, T = P.T, z = held(1.14, 1.86, .74, .80); P.open = ease(P.open, 1, 7, dt); P.tense = ease(P.tense, 0, 8, dt); P.grab[2] = ease(P.grab[2], this.on ? .6 : 0, 10, dt); P.grab[0] = 0; P.grab[1] = -.3; T.g.z = z; T.g.x = 0; T.g.y = -.12 - this.L * .28; T.g.rz = 0; T.g.rx = -.20 + (ptr.v - .5) * .2; T.g.ry = (ptr.u - .5) * .4; const was = this.L;
    if (this.go) this.L += dt * (1.2 + this.L * 4); else if (this.on) { const [, y] = at(T.p.z), [, y0] = GL.unproject(.5, ptr.sy / innerHeight, T.p.z); this.L = ease(this.L, clamp(this.l0 + (y - y0) * .95, 0, 1.2), 14, dt); if (this.L > .95) this.next(); } else this.L = ease(this.L, .06, 6, dt);
    const v = (this.L - was) / dt; sliding(Math.abs(v) * .35, 1700); P.lift = this.L; P.fill = 1 - .55 * smooth(.2, 1.4, this.L); P.loose = smooth(.3, 1.5, this.L) * .8;
    if (this.L > 1.5) { const m = GL.pose(T.p), cards = P.inside; P.inside = null; const n = cards.length, place = (jx, jy, z) => { const [x, y, zz] = GL.apply(m, jx, this.L - .02 + jy, z); return { x, y, z: zz, rx: T.p.rx, rz: T.p.rz, s: T.p.s }; }, deck = cards.map((c, i) => { c.T.jump({ ...place(c.jx, c.jy, (i - n / 2) * LAYER), ry: T.p.ry + PI }); return c; }), coupon = { type: 'coupon', T: new Thing({ ...place(0, 0, n / 2 * LAYER + .002), ry: T.p.ry }), bend: [0, 0, 0] }; P.T.v.y = 0; A = deck; P.type = 'pack'; P.open = .5; P.loose = 1; fall(P, { vx: V.tall ? -.8 : -3.9, vy: V.tall ? -7 : -2.2, vz: .4, wz: .9, wx: -.7 }); go('trick', { deck, coupon }); }
  },
};

// ---------- the card trick ----------
// The pile is held with its backs to you. Four cards go from the back to the front, so that the good one comes last.
const STEPS = [.05, .19, .33, .47, .98, 1.14, 1.30, 1.46, 1.62];
M.trick = {
  enter({ deck, coupon }) {
    Object.assign(this, { D: deck, n: 0, t: 0, phase: 'hold', drag: false, dx: 0, dy: 0, auto: false, turn: 0, tilt: [0, 0] }); A = [...deck, coupon]; deck.forEach(a => { a.T.k = 240; a.bend = [0, 0, 0]; }); Object.assign(want, { blur: 1.4, dim: .4 });
    after(.22, () => { sfx.flick(); A = A.filter(a => a !== coupon); coupon.bend = [.12, .05, 0]; fall(coupon, { vx: V.tall ? 1.2 : 4.4, vy: V.tall ? 7 : 1.1, vz: .8, wz: -3.2, wx: 1.5, wy: 2.2 }); const sign = UI.tag(`<span class="slot coupon">Coupon ${S.coupons} of ${COUPONS}</span>`, () => { const p = coupon.T.p, [x, y] = px(p.x, p.y, p.z); return [clamp(x, 90, innerWidth - 90), clamp(y, V.tall ? 118 : 90, innerHeight - 40)]; }); after(1.7, () => sign.remove()); });
    if (S.open?.n !== PACK || deck.length !== PACK) { this.phase = 'wait'; after(.5, () => this.over()); return; } // a pack from before the trick
    this.badge = UI.tag('<b class="count"></b>', () => { if (!this.n || this.phase !== 'hold') return null; const p = this.D.at(-1).T.p; return px(p.x + .62, p.y + .2, p.z); }); UI.acts([{ t: 'Skip the trick', f: () => this.over() }]); if (S.packs <= 3) UI.hint(`The card trick: slide ${['none', 'one', 'two', 'three', 'four'][TRICK]} off the back and let go.`);
  },
  z() { return held(1, 1.4, .62, .60); }, cy() { return V.tall ? .22 : .24; },
  down() { if (this.phase !== 'hold' || this.auto) return; this.drag = true; sfx.lift(); }, up() { if (!this.drag) return; this.drag = false; this.release(); }, tap() { this.next(); }, next() { if (this.phase === 'hold' && !this.auto) { this.auto = true; this.t = 0; UI.hint(''); } },
  release() { if (!this.n) { this.dx = this.dy = 0; return; } const n = this.n; this.phase = 'go'; this.t = 0; const d = Math.hypot(this.dx, this.dy); this.dir = [this.dx / d, this.dy / d]; this.from = d; UI.hint(''); UI.acts(); sfx.flick(); if (n !== TRICK) UI.toast(n > TRICK ? `That was ${n}. Now the good one is on top.` : `That was ${n}. The good one is not last any more.`); },
  over() { if (this.phase === 'turn') return; this.phase = 'turn'; this.turn = 0; UI.hint(''); UI.acts(); sfx.card(); },
  tick(dt) {
    this.t += dt; const Z = this.z(), y0 = this.cy(), N = this.D.length; this.tilt = [ease(this.tilt[0], (ptr.u - .5) * .30, 9, dt), ease(this.tilt[1], (ptr.v - .5) * .24, 9, dt)];
    if (this.auto && this.phase === 'hold') { this.dx = 0; this.dy = -Math.min(.72, this.t * 1.7); if (this.t > .52) { this.release(); this.auto = false; } } else if (this.drag) { const [x, y] = at(Z), [x1, y1] = GL.unproject(ptr.sx / innerWidth, ptr.sy / innerHeight, Z); this.dx = x - x1; this.dy = y - y1; }
    if (this.phase === 'hold') { const d = Math.hypot(this.dx, this.dy), n = STEPS.filter(q => d > q).length; if (n !== this.n) { if (n > this.n) n === TRICK ? sfx.count() : sfx.riffle(n); else sfx.lift(); buzz(n === TRICK ? 14 : 6); this.n = n; const b = this.badge?.firstElementChild; if (b) { b.textContent = n; b.className = 'count' + (n === TRICK ? ' yes' : ''); } } }
    const e = this.phase === 'turn' ? smooth(0, 1, this.turn = Math.min(1, this.turn + dt * 2.5)) : 0, ry = PI * (1 - e) + this.tilt[0], g = this.phase === 'go' ? Math.min(1, this.t / .5) : 0;
    this.D.forEach((a, i) => { const T = a.T, off = ((N - 1) / 2 - i) * LAYER * 1.15, j = N - 1 - i, mine = j < this.n && this.phase !== 'turn', p = { x: off * Math.sin(ry) + (a.jx ?? 0) * 1.5, y: y0 + (a.jy ?? 0), z: Z + off * Math.cos(ry) + (this.phase === 'turn' ? Math.sin(e * PI) * .35 : 0), rx: this.tilt[1], ry, rz: (a.jx ?? 0) * 3, s: 1 };
      if (mine && this.phase === 'hold') { const k = 1 - j * .055; p.x += this.dx * k; p.y += this.dy * k; p.z += .05 + (this.n - j) * .012; p.rz += -this.dx * .16 - j * .012; T.k = 620; }
      else if (mine) { const r = g < .42 ? mix(this.from, 1.56, smooth(0, .42, g)) : 1.56 * (1 - smooth(.42, 1, g)); p.x += this.dir[0] * r; p.y += this.dir[1] * r; p.z += mix(.08, -.30, smooth(.34, .52, g)) + (g > .5 ? .30 * smooth(.8, 1, g) * 0 : 0); p.rz += -this.dir[0] * .16 * (1 - g); T.k = 900; } else T.k = 260;
      if (this.phase === 'turn') T.jump(p); else T.to(p); });
    sliding(this.phase === 'go' ? .35 * Math.sin(g * PI) : 0, 1500); if (this.phase === 'go' && g >= 1) { const n = this.n; this.D = [...this.D.slice(N - n), ...this.D.slice(0, N - n)]; this.n = 0; this.phase = 'wait'; sfx.square(); this.D.forEach(a => { a.T.v.y -= .5; }); after(.24, () => this.over()); }
    if (this.phase === 'turn' && this.turn >= 1) go('swipe', { deck: this.D });
  },
};

// ---------- one card at a time ----------
M.swipe = {
  enter({ deck }) { this.D = deck; this.pile = []; this.drag = false; Object.assign(want, { blur: 1.4, dim: .38 }); A = [...deck]; if (S.open?.god) { UI.toast('A God Pack. All ten of them.'); sfx.god(); } if (deck.length <= 2) return go('peel', { deck, pile: [] }); $('hint').classList.toggle('up', true); if (S.packs <= 3) UI.hint('Slide each card away.'); this.meet(); },
  z() { return held(1, 1.4, .70, .66); },
  meet() { this.t = 0; const a = this.D[0], k = greet(a), left = this.D.length; this.wait = k ? .55 : .12; want.rays = 0; if (k) { want.dim = .72; want.mood = .75; cheer(a, k, true); } else { want.dim = left <= 4 ? .56 : .38; want.mood = left <= 4 ? .8 : 1; if (a.c.f) { sfx.sheen(); FX.sparkle(0, this.cy(), this.z(), 1, 1.4, 16); } } },
  cy() { return V.tall ? .12 : .16; },
  tick(dt) { this.t += dt; const Z = this.z(), y = this.cy(); this.D.forEach((a, i) => { const T = a.T; T.k = 150; T.g.z = Z - i * .013; T.g.s = 1; a.lit = ease(a.lit ?? 1, i ? .72 : 1, 10, dt); a.flash = ease(a.flash, 0, 3.4, dt); if (!i && this.drag) { const [x, yy] = at(Z), [x0, y0] = GL.unproject(ptr.sx / innerWidth, ptr.sy / innerHeight, Z), dx = x - x0, dy = yy - y0; T.k = 620; T.g.x = dx; T.g.y = y + dy; T.g.z = Z + .06 + Math.min(.25, Math.hypot(dx, dy) * .3); T.g.rz = -dx * .20; T.g.ry = clamp(ptr.vx * .00022, -.5, .5) + dx * .12; T.g.rx = clamp(ptr.vy * .0002, -.4, .4); a.bend = [ease(a.bend[0], clamp(Math.abs(ptr.vx) * .00022, 0, .3), 12, dt), 0, 0]; sliding(Math.hypot(ptr.vx, ptr.vy) / 2600, 1500); } else { T.g.x = (a.jx ?? 0) * 1.5; T.g.y = y + (a.jy ?? 0); T.g.rz = i ? (a.jx ?? 0) * 3 : 0; T.g.ry = (ptr.u - .5) * .34; T.g.rx = (ptr.v - .5) * .30; a.bend[0] = ease(a.bend[0], 0, 9, dt); } }); if (!this.drag) sliding(0); rest(this.pile); },
  down() { if (this.t > this.wait) { this.drag = true; sfx.lift(); } }, up() { if (!this.drag) return; this.drag = false; const T = this.D[0].T, dx = T.g.x, dy = T.g.y - this.cy(); if (Math.hypot(dx, dy) > .26 || Math.hypot(ptr.vx, ptr.vy) > 700) this.throw(dx || ptr.vx); else sfx.card(); }, tap() { this.drag = false; this.next(); }, next() { if (this.t > this.wait) this.throw(1); },
  throw(dx) { if (this.D.length < 2) return; toss(this.D.shift(), this.pile, dx); A = [...this.pile, ...this.D]; UI.hint(''); if (this.D.length <= 2) go('peel', { deck: this.D, pile: this.pile }); else { this.meet(); sfx.card(); } },
};
const rest = pile => pile.forEach((a, i) => { a.T.g.z = .02 + i * .016; a.flash = 0; a.lit = 1; });
/** Onto the pile at the side. */
function toss(a, pile, dx) { const right = dx >= 0 ? 1 : -1, [w, h] = seen(0); sfx.flick(); setTimeout(() => sfx.land(), 260); a.bend = [0, 0, 0]; pile.push(a); a.T.to(V.tall ? { x: right * w * .2 + (R() - .5) * .3, y: -h * .30 + (R() - .5) * .2, rz: (R() - .5) * .7, ry: 0, rx: 0, s: .8 } : { x: right * Math.min(3.1, w * .36) + (R() - .5) * .3, y: -.1 + (R() - .5) * .5, rz: (R() - .5) * .6, ry: 0, rx: 0, s: 1 }, 75); }

// ---------- the last card ----------
// It waits under the one before it. Slide that one off as slowly as you can stand: the edge shows first, and the colour of the edge says a lot.
M.peel = {
  enter({ deck, pile }) { Object.assign(this, { a: deck.at(-1), cover: deck.length > 1 ? deck[0] : null, pile, drag: false, auto: false, s: 0, dir: [1, .1], open: 0, beat: .5, sent: 0, done: false, t: 0, told: false }); A = [...pile, ...deck]; this.k = level(this.a.c); Object.assign(want, { blur: 2.2, dim: .82, mood: .5 }); canvas.style.cursor = 'grab'; $('hint').classList.toggle('up', true); if (!this.cover) return after(.25, () => this.reveal()); const k = greet(this.cover); this.wait = k ? .7 : .25; if (k) cheer(this.cover, k, true); else if (this.cover.c.f) sfx.sheen(); after(k ? .6 : .1, () => sfx.hush()); if (S.packs <= 3) UI.hint('One left. Slide this one off slowly.'); },
  z() { return held(1, 1.4, .74, this.done ? .74 : .68); }, cy() { return V.tall ? .15 : .19; },
  tick(dt) {
    this.t += dt; const a = this.a, T = a.T, Z = this.z(), y = this.cy(); rest(this.pile); a.lit = ease(a.lit ?? .7, this.done ? 1 : .42 + .5 * smooth(.12, .7, this.open), 9, dt);
    if (this.done) { T.g.x = 0; T.g.y = y; T.g.z = Z; T.g.rz = 0; T.g.ry = (ptr.u - .5) * .62 + (calm ? 0 : Math.sin(now * .9) * .10); T.g.rx = (ptr.v - .5) * .48 + (calm ? 0 : Math.cos(now * .7) * .05); a.flash = ease(a.flash, 0, 3.4, dt); return; }
    const tx = (ptr.u - .5) * .16, ty = (ptr.v - .5) * .14; T.k = 150; Object.assign(T.g, { x: 0, y, z: Z - .03, rz: 0, ry: tx, rx: ty, s: 1 }); if (!this.cover) return; const c = this.cover, C = c.T, was = this.s; c.flash = ease(c.flash, 0, 3.4, dt); c.lit = 1;
    if (this.auto) { this.s += dt * (.16 + this.s * .75); if (this.open > .60) return this.off(); }
    else if (this.drag) { const [x, yy] = at(Z), [x0, y0] = GL.unproject(ptr.sx / innerWidth, ptr.sy / innerHeight, Z), dx = x - x0, dy = yy - y0, d = Math.hypot(dx, dy); if (d > .03) { const k = 1 - Math.exp(-dt * (this.s < .05 ? 60 : 7)); this.dir = [mix(this.dir[0], dx / d, k), mix(this.dir[1], dy / d, k)]; const n = Math.hypot(...this.dir) || 1; this.dir = this.dir.map(v => v / n); } const fast = Math.hypot(ptr.vx, ptr.vy) > 1700 ? 9 : 1.7, goal = Math.max(0, d - .03) * (V.tall ? 1.08 : .66); this.s += clamp(goal - this.s, -fast * dt, fast * dt); if (this.open > .66 || (this.open > .40 && Math.abs(ptr.u - .5) > .46)) return this.off(); }
    else this.s = ease(this.s, 0, 6, dt);
    const v = (this.s - was) / Math.max(dt, .001), [ox, oy] = this.dir.map(q => q * this.s); this.open = 1 - Math.max(0, 1 - Math.abs(ox)) * Math.max(0, 1 - Math.abs(oy) / 1.4); C.k = 700; Object.assign(C.g, { x: ox, y: y + oy, z: Z + .012 + Math.min(.10, this.s * .2), rz: -ox * .10, ry: tx - ox * .10, rx: ty + oy * .08, s: 1 }); c.bend = [ease(c.bend[0], clamp(this.s * .16, 0, .09), 8, dt), 0, 0];
    sliding(Math.abs(v) * .30, 1250); const go_ = this.open; tension(.30 + .70 * smooth(.0, .5, go_), go_); if (go_ > .05 && !this.told) { this.told = true; UI.hint(''); UI.caption(null); } want.dim = .82 + .12 * smooth(0, .4, go_); this.beat -= dt; if (this.beat < 0) { this.beat = mix(.95, .36, smooth(0, .6, go_)); if (this.t > .8) sfx.beat(); }
    if (go_ > .16 && this.k > 0) { want.rays = (.18 + this.k * .10) * smooth(.16, .6, go_); air.hue = this.k === 4 ? 0 : 1; air.at = [0, y, Z]; this.sent -= dt; if (this.sent < 0 && !calm) { this.sent = .16 - this.k * .02; const side = Math.abs(ox) > Math.abs(oy) / 1.4 ? [ox - Math.sign(ox) * .5, y + (R() - .5) * 1.3] : [(R() - .5) * .9, y + oy - Math.sign(oy) * .7]; FX.sparkle(side[0], side[1], Z + .1, .08, .08, 1, this.k === 4); } } else want.rays = 0;
  },
  down() { if (!this.done && this.cover && this.t > this.wait) { this.drag = true; sfx.lift(); canvas.style.cursor = 'grabbing'; } }, up() { if (!this.drag) return; this.drag = false; canvas.style.cursor = 'grab'; if (this.open > .40 || (this.open > .05 && Math.hypot(ptr.vx, ptr.vy) > 1500)) this.off(); else if (this.open > .03) sfx.card(); },
  tap() { this.next(); }, next() { if (this.done) { if (this.t > .5) G.worthSleeving(this.a.c) && !this.a.c.v ? this.sleeve() : this.lay(); } else if (this.cover && this.t > this.wait) this.auto = true; },
  /** The cover goes, and there it is. */
  off() { const c = this.cover; if (!c) return; this.cover = null; this.drag = false; quiet(); c.bend = [0, 0, 0]; toss(c, this.pile, this.dir[0]); after(.05, () => this.reveal()); },
  reveal() { this.done = true; this.t = 0; quiet(); const a = this.a, T = a.T, k = this.k, c = a.c, dull = !k && byKey[c.k].tier < 2; a.bend = [0, 0, 0]; canvas.style.cursor = ''; UI.hint(''); T.k = 90; if (!dull) { T.c = .55; T.v.z += 3 + k; setTimeout(() => { T.c = .92; }, 700); cheer(a, k); } else sfx.card(); want.mood = k ? .72 : .9; want.dim = k ? .8 : .5; const fresh = G.isNew(c); greet(a, { big: k > 0 }); G.save(); after(.7, () => { UI.caption(c, { fresh, big: k > 0 }); $('caption').style.animation = 'none'; const s = G.worthSleeving(c) && !c.v; UI.acts([...(s ? [{ t: 'Sleeve it', main: true, f: () => this.sleeve() }] : []), { t: 'Lay them all out', main: !s, f: () => this.lay() }]); }); },
  sleeve() { $('caption').style.animation = ''; go('tuck', { a: this.a, others: this.pile, then: () => go('spread', { all: [...this.pile, this.a] }) }); }, lay() { $('caption').style.animation = ''; go('spread', { all: [...this.pile, this.a] }); }, leave() { this.a.T.c = .92; this.a.flash = 0; this.a.lit = 1; $('caption').style.animation = ''; $('hint').classList.toggle('up', false); },
};

// ---------- into a sleeve ----------
const films = (which, seed) => [false, true].map(front => ({ type: 'film', which, front, seed, T: new Thing({ y: -6, z: 3 }) }));
/** Moves both sides of a sleeve to where they belong round a card, `down` below it. */
function dress(pair, T, down, which) { const m = GL.pose(T.p), y = GL.SIT.soft + (which === 'soft' ? 0 : GL.SIT.hard) - down, z = which === 'soft' ? .012 : .030; for (const f of pair) { const [x, yy, zz] = GL.apply(m, 0, y, f.front ? z : -z); f.T.jump({ ...T.p, x, y: yy, z: zz }); } }
M.tuck = {
  enter({ a, others = [], then }) { Object.assign(this, { a, then, L: 1, H: 1, on: false, auto: false, stage: 1, t: 0 }); a.bare = true; a.T.k = 130; a.bend = [0, 0, 0]; this.hard = level(a.c) > 0 || raw(a.c) >= 5; this.soft = films('soft', a.c.id % 9); this.case = films('hard', 1); this.others = others; A = [a, ...this.soft, ...others]; Object.assign(want, { blur: 2.2, dim: .7, mood: .9 }); sfx.plastic(); if (!S.told.sleeve) UI.hint('Slide the card down into the sleeve.'); },
  tick(dt) {
    this.t += dt; const T = this.a.T, e = this.L, zIn = held(1.2, 1.66, .74, .70), zOut = held(1.2, 2.75, .8, .86), was = this.L; rest(this.others); const Z = mix(zIn, zOut, smooth(0, .9, e)); T.g.z = Z; T.g.x = 0; T.g.y = mix(.02, .66, e); T.g.rz = 0; T.g.ry = (ptr.u - .5) * .2; T.g.rx = (ptr.v - .5) * .16 - .04;
    if (this.stage === 1 && this.t > .3) { if (this.auto) this.L = Math.max(0, this.L - dt * (1.5 + (1 - this.L) * 1.5)); else if (this.on) { const [, y] = at(T.p.z), [, y0] = GL.unproject(.5, ptr.sy / innerHeight, T.p.z); this.L = clamp(Math.min(this.L + .4 * dt, ease(this.L, clamp(this.l0 + (y - y0) / 1.15, 0, 1), 16, dt)), 0, 1); }
      const v = Math.abs(this.L - was) / dt; sliding(v * .30, 2900 - this.L * 900); if (this.L < .985 && was >= .985) sfx.plastic(); if (this.L < .035) { this.L = 0; this.stage = 2; this.t = 0; quiet(); sfx.tucked(); buzz(10); UI.hint(''); S.told.sleeve = 1; G.sleeve(this.a.c, this.hard ? 2 : 1); T.v.y -= 1.2; T.v.z += .8; if (this.hard) A = [this.a, ...this.soft, ...this.case, ...this.others]; } }
    dress(this.soft, T, this.L * 1.42 + (this.stage === 1 ? 2.2 * (1 - smooth(0, .3, this.t)) : 0), 'soft');
    if (this.stage === 2) { if (this.hard) { const u = clamp((this.t - .18) / .42); this.H = 1 - u * u * (3 - 2 * u); sliding(u > 0 && u < 1 ? .25 : 0, 2300); if (u >= 1) { this.stage = 3; this.t = 0; quiet(); sfx.cased(); buzz(16); T.v.y += .9; T.v.z += 1; const w = GL.apply(GL.pose(T.p), .45, .72, .08); FX.glint(...w, .5); } } else if (this.t > .4) this.finish(); dress(this.case, T, this.H * 3, 'hard'); } else if (this.stage === 3) { dress(this.case, T, 0, 'hard'); if (this.t > .55) this.finish(); }
  },
  down() { this.on = true; this.l0 = this.L; sfx.touch(); }, up() { this.on = false; if (this.L < .55) this.auto = true; }, tap() { this.auto = true; }, next() { this.auto = true; }, finish() { if (this.stage === 4) return; this.stage = 4; this.a.bare = false; A = [this.a, ...this.others]; this.then(); }, leave() { quiet(); this.a.bare = false; A = A.filter(q => q.type !== 'film'); },
};

// ---------- the whole pack, laid out ----------
M.spread = {
  enter({ all, back }) {
    if (all) this.all = all; if (S.open && !S.open.seen) { S.open.seen = true; G.save(); } this.all = this.all.filter(a => S.cards.includes(a.c) && !a.c.g && !S.post.some(p => p.id === a.c.id)); A = [...this.all]; if (!this.all.length) return this.away(); this.over = null; this.all.forEach((a, i) => { a.T.k = 80 + i * 4; a.bend = [0, 0, 0]; }); if (!back) this.all.forEach((_, i) => setTimeout(() => sfx.land(), 260 + i * 55));
    this.all.forEach(a => UI.tag(`${a.c.z ? `<span class="new odd">${errorOf(a.c).name}</span>` : G.isNew(a.c) ? '<span class="new">New</span>' : ''}${UI.sticker(raw(a.c))}`, () => { const p = a.T.p; return px(p.x, p.y - .72 * p.s, p.z); })); tidyUp(); const spare = this.spare(), v = spare.reduce((s, a) => s + raw(a.c), 0), bare = this.all.filter(a => G.worthSleeving(a.c) && !a.c.v);
    UI.acts([...(bare.length ? [{ t: `Sleeve ${bare.length}`, f: () => this.sleeve(bare) }] : []), { t: 'Put them away', main: true, f: () => this.away() }, ...(spare.length ? [{ t: `Sell ${spare.length} ${spare.length > 1 ? 'doubles' : 'double'}`, sub: money(v), f: () => this.sellSpare() }] : [])]); if (S.graded < 2 && S.post.length === 0) UI.hint(`${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} a card to look closer, or to have it graded.`); $('hint').style.bottom = 'calc(84px + env(safe-area-inset-bottom))';
  },
  sleeve(list) { list.forEach((a, i) => setTimeout(() => { if (a.c.v) return; G.sleeve(a.c, level(a.c) > 0 || raw(a.c) >= 5 ? 2 : 1); a.c.v > 1 ? sfx.cased() : sfx.tucked(); a.T.v.z += 3; a.T.v.y += .8; }, i * 170)); after(.17 * list.length + .15, () => go('spread', { back: 1 })); UI.acts(); },
  spare() { return this.all.filter(a => raw(a.c) < 2 && !a.c.z && !a.c.v && G.home().concat(G.opened()).filter(c => c.k === a.c.k).length > 1); },
  spots() { const n = this.all.length, [w, h] = seen(.02), per = V.tall ? 4 : 5, used = Math.max(1, Math.ceil(n / per)), s = Math.min(V.tall ? .92 : 1.04, (w - .3) / (Math.ceil(n / used) * 1.2), (h - (V.tall ? 1.9 : 1.0)) / (Math.max(2, used) * 1.62)), out = []; let i = 0; for (let r = 0; r < used; r++) { const m = Math.ceil((n - i) / (used - r)); for (let c = 0; c < m; c++, i++) out.push({ x: (c - (m - 1) / 2) * 1.2 * s, y: (V.tall ? .14 : .27) + ((used - 1) / 2 - r) * 1.62 * s, z: .02, rz: Math.sin(i * 7.7) * .025, rx: 0, ry: 0, s }); } return out; },
  tick() { const sp = this.spots(); let o = null; if (ptr.seen && (!ptr.touch || ptr.down)) for (const a of this.all) if (over(a, 1, 1.4)) o = a; if (o !== this.over) { this.over = o; if (o) sfx.lift(); canvas.style.cursor = o ? 'pointer' : ''; } this.all.forEach((a, i) => { a.T.to(sp[i]); if (a === o) { const p = a.T.p, [x, y] = at(p.z); a.T.to({ z: .7, rz: 0, ry: (x - p.x) * .7, rx: -(y - p.y) * .5 }); } }); },
  tap() { const a = this.all.find(q => over(q, 1, 1.4)); if (a) { sfx.card(); go('look', { a, from: 'spread', rest: this.all.filter(q => q !== a) }); } }, next() { this.away(); },
  sellSpare() { const s = this.spare(); const keep = this.all.filter(a => !s.includes(a)); s.forEach(a => bye(a, { x: a.T.p.x, y: 4.4, z: 1.5, rz: R() - .5 }, .7)); G.sell(s.map(a => a.c)); sfx.coin(); this.all = keep; go('spread', { back: 1 }); },
  away() { const hurt = G.putAway(); if (hurt.length) { sfx.nicked(); UI.toast(`${nameOf(hurt[0])} caught the edge of the binder. A sleeve would have stopped that.`); } sfx.page(); this.all.forEach((a, i) => bye(a, { x: V.tall ? 0 : -1, y: -5.2, z: .6 + i * .05, rz: .4 }, .6, 40)); A = []; go('home'); if (G.arrived().length) { UI.toast('The post is here.'); sfx.arrive(); } }, leave() { $('hint').style.bottom = ''; },
};

// ---------- a card in the hand ----------
M.look = {
  enter({ a, c, from, rest = [], list, i = 0 }) {
    if (!a) a = c.g ? { type: 'slab', c, T: new Thing({ y: -4, z: 3 }), flash: 0, bend: [0, 0, 0] } : cardOf(c, { y: -4, z: 3 }); a.half = false; Object.assign(this, { a, c: a.c, from, list, i, face: 0, tool: null, turn: false, zoom: 1, spin: 0, shot: null, rub: 0, marked: false }); a.lit = 1; a.bare = false; A.filter(q => q !== a && !rest.includes(q)).forEach(q => bye(q, { y: q.T.p.y - 5 }, .5)); this.rest = rest; rest.forEach(q => q.T.to({ y: q.T.p.y - 5.5 }, 40)); A = [a, ...rest]; a.T.k = 110; Object.assign(want, { blur: 2, dim: .55, mood: 1 }); this.paper(); if (!a.c.g && S.told.look !== 1) UI.hint('');
  },
  paper() { const n = this.list?.length ?? 1; UI.slip(this.c, { tool: t => this.use(t), flip: () => this.flip(), send: (k, g) => this.send(k, g), sell: () => this.sell(), back: () => this.back(), step: d => this.step(d), show: i => this.show(i), copies: [this.i + 1, n], backText: 'Back' }); },
  use(t) { if (t === 'sleeve') { sfx.click(); if (this.c.v) { G.sleeve(this.c, 0); sfx.bare(); this.a.T.v.z += 1.5; UI.press(this.tool, 0); return; } const { a, from, list, i, rest } = this; return go('tuck', { a, others: rest, then: () => go('look', { a, from, list, i, rest }) }); }
    if (t === 'cloth' && this.tool !== t && this.c.v) { G.sleeve(this.c, 0); sfx.bare(); UI.toast('Out of the sleeve, for wiping.'); }
    this.tool = this.tool === t ? null : t; UI.press(this.tool, this.c.v); $('ruler').replaceChildren(); if (this.tool === 'ruler' && this.c.z?.t === 'miscut') UI.toast('The ruler gives up on this one.'); this.ruled = false; if (this.tool === 'cloth') { this.cl = { type: 'cloth', T: new Thing({ x: 0, y: -3, z: 5 }), b: 0 }; A.push(this.cl); } else if (this.cl) { A = A.filter(q => q !== this.cl); bye(this.cl, { y: -5 }, .5); this.cl = null; } if (this.tool === 'ruler') { this.r = 0; sfx.click(); } if (this.tool === 'loupe') this.zoom = 1; },
  flip() { sfx.card(); this.face += PI; this.r = 0; }, home() { const s = $('slip').getBoundingClientRect(); const tall = V.tall || s.left < 60, v = this.a.c.v, w = this.a.type === 'slab' ? [1.3, 2] : v > 1 ? [1.24, 1.72] : v ? [1.07, 1.52] : [1, 1.4]; const fw = tall ? 1 : (s.left) / innerWidth, fh = tall ? (s.top - 50) / innerHeight : 1; const z = Math.min(6.9, GL.EYE - (GL.EYE - held(...w, fw * .84, fh * (tall ? .90 : .84))) / this.zoom), [x, y] = GL.unproject(fw / 2, tall ? (50 + (s.top - 50) / 2) / innerHeight : .52, z); return { x, y: this.a.type !== 'slab' && v ? y - (v > 1 ? .062 : .026) : y, z }; },
  tick(dt) {
    const T = this.a.T, h = this.home(); T.g.x = h.x; T.g.y = h.y; T.g.z = h.z; T.g.s = 1; T.g.rz = 0; const tiny = this.tool === 'loupe' || this.shot ? .05 : this.tool ? .03 : .20;
    if (this.turn) { T.k = 300; T.g.ry = this.face + (ptr.x - ptr.sx) / innerWidth * 5.5; T.g.rx = clamp((ptr.y - ptr.sy) / innerHeight * 3.6, -1.1, 1.1); } else { T.k = 95; const inside = !ptr.touch || ptr.down; T.g.ry = this.face + (inside ? (ptr.u - h.x * 0 - .4) * 2 * tiny : 0) + (calm || this.tool ? 0 : Math.sin(now * .8) * .03); T.g.rx = inside ? (ptr.v - .5) * 2 * tiny : 0; }
    const facing = Math.cos(T.p.ry) > 0; lens = null;
    if (this.shot) { this.shot.t -= dt; const m = GL.pose(T.p), [wx, wy, wz] = GL.apply(m, this.shot.x, this.shot.y, 0), [u, v] = GL.project(wx, wy, wz); this.shot.u = ease(this.shot.u, u, 7, dt); this.shot.v = ease(this.shot.v, v, 7, dt); lens = { u: this.shot.u, v: this.shot.v, r: V.tall ? .11 : .17, zoom: 4.2 }; if (this.shot.t < 0) this.shot = null; }
    else if (this.tool === 'loupe' && ptr.seen && !this.offCanvas()) lens = { u: ptr.u, v: ptr.v - (ptr.touch ? .13 : 0), r: V.tall ? .11 : .18, zoom: 5 };
    if (this.tool === 'ruler') this.measure(dt, facing); if (this.cl) this.wipe(dt, facing); canvas.style.cursor = this.tool === 'loupe' || this.cl ? 'none' : this.turn ? 'grabbing' : 'grab';
  },
  offCanvas() { return ptr.off; },
  down() { this.shot = null; if (this.cl || this.tool === 'loupe') return; this.turn = true; this.touch(); }, up() { if (this.turn) { this.turn = false; const n = Math.round(this.a.T.g.ry / PI) * PI; if (Math.abs(n - this.face) > 1) sfx.card(); this.face = n; } },
  /** Bare hands now and then leave a print on a good card. */
  touch() { const c = this.c; if (this.marked || c.g || c.v || !G.worthSleeving(c) || c.m.length > 1) return; this.marked = true; if (R() > .22) return; const p = this.a.T.p, [x, y] = at(p.z), lx = (x - p.x) / p.s, ly = (y - p.y) / p.s; if (Math.abs(lx) > .44 || Math.abs(ly) > .62 || Math.cos(p.ry) < .7) return; c.m.push([+(lx + .5).toFixed(3), +((.7 - ly) / 1.4).toFixed(3), .13, .85]); G.save(); if (!S.told.print) { S.told.print = 1; UI.toast('A fingerprint. The cloth takes it off, and a sleeve keeps it off.'); } },
  // the ruler: how wide is the border on each side?
  measure(dt, facing) { this.r = Math.min(1, this.r + dt * 2.4); const e = 1 - (1 - this.r) ** 3, card_ = this.c, svg = $('ruler'); if (card_.z?.t === 'miscut' || (!facing && card_.z?.t === 'blank')) return svg.replaceChildren(); const c = facing ? card_ : { x: card_.bx, y: card_.by }, m = GL.pose(this.a.T.p), P = (x, y) => px(...GL.apply(m, x, y, facing ? .008 : -.008)), B = BORDER, L = -.5 + B + c.x, Rr = .5 - B + c.x, Tt = .7 - B - c.y, Bb = -.7 + B - c.y, poly = q => q.map(p => P(...p).map(v => v.toFixed(1)).join()).join(' '), side = (a, wide, q, x, y, n) => { const [tx, ty] = P(x, y); return `<g class="${wide ? 'wide' : ''}"><polygon points="${poly(q)}"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${Math.round(mix(50, n, e))}</text></g>`; }; const lr = 50 + c.x / B * 50, tb = 50 + c.y / B * 50, H = .62 * e, W = .44 * e; svg.innerHTML = side(0, lr > 50.5, [[-.5, H], [L, H], [L, -H], [-.5, -H]], L + .1, 0, lr) + side(1, lr < 49.5, [[Rr, H], [.5, H], [.5, -H], [Rr, -H]], Rr - .1, 0, 100 - lr) + side(2, tb > 50.5, [[-W, .7], [W, .7], [W, Tt], [-W, Tt]], 0, Tt - .1, tb) + side(3, tb < 49.5, [[-W, Bb], [W, Bb], [W, -.7], [-W, -.7]], 0, Bb + .1, 100 - tb); },
  wipe(dt, facing) { const T = this.cl.T, z = this.a.T.p.z + .16, [x, y] = at(z); T.k = 500; T.g.x = x; T.g.y = y; T.g.z = z + (ptr.down ? -.05 : .12); T.g.s = .62; T.g.rz = clamp(ptr.vx * .0002, -.4, .4); this.cl.b = ease(this.cl.b, ptr.down ? 1 : .2, 10, dt); const v = Math.hypot(ptr.vx, ptr.vy); if (!ptr.down) return sliding(0); sliding(v / 3200, 620); const p = this.a.T.p, [cx, cy] = at(p.z), lx = (cx - p.x) / p.s, ly = (cy - p.y) / p.s; this.rub += v * dt; if (this.rub > 160) { this.rub = 0; if (R() < .4) sfx.wipe(); } if (!facing) return; for (const m of this.c.m) { if (m[3] <= 0) continue; const d = Math.hypot(lx - (m[0] - .5), ly - (.7 - m[1] * 1.4)); if (d < .30) { m[3] = Math.max(0, m[3] - dt * Math.min(1, v / 900) * 1.5); if (m[3] < .08) { m[3] = 0; sfx.clean(); const w = GL.apply(GL.pose(p), m[0] - .5, .7 - m[1] * 1.4, .05); FX.sparkle(...w, .3, .3, 9); FX.glint(...w, .4); if (this.c.m.every(q => q[3] <= 0)) { this.c.m = []; UI.toast('Spotless.'); G.save(); break; } } } } },
  show(i) { const n = notes(this.c)[i]; if (!n?.where) return; const [u, v] = [ptr.u, ptr.v]; this.face = n.back ? PI : 0; sfx.lift(); this.shot = { x: n.where[0] - .5, y: .7 - n.where[1] * 1.4 - (this.a.type === 'slab' ? .155 : 0), t: 3.4, u, v }; },
  step(d) { const n = this.list.length; this.i = (this.i + d + n) % n; bye(this.a, { x: this.a.T.p.x - d * 5 }, .5); const c = this.list[this.i]; sfx.card(); go('look', { c, from: this.from, list: this.list, i: this.i }); this.a.T.jump({ x: d * 4, y: 0, z: 4 }); },
  sell() { const v = G.sell([this.c]); if (!v) return; sfx.coin(); UI.toast(`Sold for ${money(v)}.`); bye(this.a, { y: 5, z: 6, rz: .6 }, .6); A = A.filter(q => q !== this.a); this.back(true); },
  send(kind, guess) { if (S.money < FEES[kind]) { UI.refuse(); return; } const p = G.send(this.c, kind, guess); if (!p) return; go('send', { a: this.a, p, from: this.from, rest: this.rest }); },
  back() { if (this.from === 'spread') return go('spread', { back: 1 }); go(this.from, { page: M[this.from].page }); }, wheel(d) { if (this.tool !== 'loupe') this.zoom = clamp(this.zoom * (d > 0 ? .9 : 1.11), 1, 2.4); }, next() { this.back(); }, key(k) { if (this.c.g) return; if (k === 'l') this.use('loupe'); if (k === 'c') this.use('ruler'); if (k === 'w') this.use('cloth'); if (k === 's') this.use('sleeve'); if (k === 'f') this.flip(); },
  leave() { if (this.cl) { A = A.filter(q => q !== this.cl); this.cl = null; } this.a.half = false; },
};

// ---------- off to the graders ----------
M.send = {
  enter({ a, p, from, rest: others }) { Object.assign(this, { a, p, from, rest: others, t: 0, n: 0, had: a.c.v }); this.s = { type: 'sleeve', T: new Thing({ y: -5, z: 3.4 }), stamp: 0 }; this.s.T.k = 90; a.bare = true; a.lit = 1; this.soft = films('soft', a.c.id % 9); this.saver = films('saver', 1); A = [a, ...this.soft, ...this.saver, this.s, ...others]; Object.assign(want, { blur: 2, dim: .5 }); sfx.lift(); if (this.had) dress(this.soft, a.T, 0, 'soft'); else sfx.plastic(); },
  // a soft sleeve, then a stiff holder, then the envelope, as the graders ask
  tick(dt) { this.t += dt; const t = this.t, z = held(1.42, 2.1, .7, .62), T = this.a.T, Q = this.s.T, inn = v => { const u = clamp(v); return 1 - u * u * (3 - 2 * u); }, step = (n, at_, f) => { if (this.n === n && t > at_) { this.n++; f(); } }; const E = t - .95; if (this.n < 5) { Q.g.y = E > -.1 ? (V.tall ? 0 : -.1) : -5; Q.g.z = z; T.g.z = z; T.g.x = 0; T.g.rx = T.g.ry = T.g.rz = 0; T.k = 110; T.g.y = E < 0 ? .05 : E < .55 ? 1.95 : (V.tall ? 0 : -.1) - .1; if (E > .55) T.k = 60; sliding(E > .5 && E < 1 ? .5 : 0, 800); }
    if (this.n < 4) { dress(this.soft, T, this.had ? 0 : inn(t / .38) * 2.6, 'soft'); dress(this.saver, T, inn((t - .42) / .42) * 3.2 + .02, 'saver'); }
    step(0, .38, () => { if (!this.had) sfx.tucked(); }); step(1, .84, () => sfx.cased()); step(2, 1.5, () => sfx.lift()); step(3, 2.0, () => { sfx.card(); quiet(); }); step(4, 2.3, () => { this.s.stamp = 1.7; sfx.stamp(); if (!calm) shake = .5; A = A.filter(q => q !== this.a && q.type !== 'film'); Q.v.z -= 2; }); if (this.s.stamp) this.s.stamp = ease(this.s.stamp, 1, 26, dt); step(5, 2.9, () => { sfx.send(); Q.to({ y: 6, z: z + 1, rz: -.25 }, 26); }); step(6, 3.45, () => this.end()); },
  end() { bye(this.s, null, .4); A = [...this.rest]; if (this.p.due <= 0) return go('unsleeve', { p: this.p, from: this.from }); UI.toast(`Sent. It will be back after ${WAIT} more packs.`); go(this.from === 'spread' ? 'spread' : this.from, { back: 1, page: M[this.from].page }); }, next() { if (this.t < 2.9) { this.t = Math.max(this.t, 2.31); this.n = Math.max(this.n, 4); } }, leave() { quiet(); this.a.bare = false; },
};

// ---------- the sleeve comes off ----------
M.unsleeve = {
  enter({ p, from }) { const c = G.card(p.id); if (!c) { S.post = S.post.filter(q => q !== p); return go('home'); } Object.assign(this, { p, c, from: from ?? 'home', L: 0, on: false, auto: false, beat: 0, t: 0, done: false }); this.v = { ...c, g: p.g, cert: p.cert }; warm.push(() => printed(c.k), () => labelOf(this.v)); this.a = { type: 'slab', c: this.v, T: new Thing({ y: 6, z: 4 }), flash: 0 }; this.s = { type: 'sleeve', T: new Thing({ y: 6, z: 4 }), stamp: 0 }; A.filter(q => q.type !== 'slab').forEach(q => bye(q, { y: q.T.p.y - 5 }, .5)); A = [this.a, this.s]; this.a.T.k = 80; Object.assign(want, { blur: 2, dim: .72, mood: .75 }); if (S.graded < 3) UI.hint('Slide the sleeve up. Slowly, if you can stand it.'); after(.35, () => sfx.arrive()); },
  tick(dt) {
    this.t += dt; const near = smooth(1.45, 1.75, this.L), z = held(1.42, 2.1, .8, .80) + near * (V.tall ? .3 : .9), T = this.a.T; T.g.z = z; T.g.x = 0; T.g.y = (V.tall ? 0 : -.05) - near * .52; T.g.ry = (ptr.u - .5) * .22; T.g.rx = (ptr.v - .5) * .16; const was = this.L;
    if (this.t > .5) { const cap = this.L > 1.6 ? .36 : 2.9; if (this.auto) this.L += dt * (this.L > 1.62 ? .30 : 1.9); else if (this.on) { const [, y] = at(T.p.z), [, y0] = GL.unproject(.5, ptr.sy / innerHeight, T.p.z); const d = this.l0 + (y - y0) * 1.25 - this.L; this.L = clamp(this.L + clamp(d * 14, -cap, cap) * dt, 0, 3); if (this.L > .1) UI.hint(''); } }
    const v = Math.abs(this.L - was) / dt; sliding(v * .42, 760 + this.L * 160); if (this.L > 1.62) { this.beat -= dt; if (this.beat < 0) { this.beat = .78; sfx.beat(); } want.dim = .9; want.mood = .6; }
    const m = GL.pose(T.p), [x, y, zz] = GL.apply(m, 0, this.L, 0); this.s.T.jump({ ...T.p, x, y, z: zz }); if (this.L > 2.0) this.reveal();
  },
  down() { this.on = true; this.l0 = this.L; sfx.touch(); }, up() { this.on = false; }, tap() { this.auto = true; UI.hint(''); }, next() { this.auto = true; UI.hint(''); },
  reveal() { quiet(); const T = this.a.T, g = this.p.g, right = G.receive(this.p); this.s.T.v.y = 6; bye(this.s, { y: 7, rz: .3 }, .6, 40); A = [this.a]; this.a.c = this.c; sfx.grade(g); const k = g.pure ? 4 : g.total >= 10 ? 3 : g.total >= 9 ? 1 : 0, [x, y, z] = GL.apply(GL.pose(T.p), .4, .78, .1); if (g.total >= 9) FX.burst(x, y, z, k); if (g.total >= 9.5) { air.flash = calm ? 0 : .12; this.a.flash = calm ? 0 : .5; } if (!calm) shake = .3 + k * .25; go('graded', { a: this.a, right, fee: this.p.fee, from: this.from, k }); },
};
M.graded = {
  enter({ a, right, fee, from, k }) { Object.assign(this, { a, from, t: 0 }); M.look.a = a; Object.assign(want, { blur: 2, dim: k ? .72 : .55, mood: .95, rays: k > 1 ? .5 + k * .12 : 0 }); air.hue = k === 4 ? 0 : .8; const more = G.arrived().length; this.off = UI.results(a.c, right, fee, { keepText: more ? 'Next envelope' : 'Keep it', keep: () => this.back(), sell: () => { const v = G.sell([a.c]); if (!v) return; sfx.coin(); UI.toast(`Sold for ${money(v)}.`); bye(a, { y: 5, z: 6, rz: .5 }, .6); A = []; this.back(); }, show: i => M.look.show.call(this, i), done: () => UI.cash() }); this.c = a.c; this.shot = null; this.face = 0; },
  tick(dt) { this.t += dt; const T = this.a.T, h = M.look.home.call({ a: this.a, zoom: 1 }); T.k = 60; T.g.x = h.x; T.g.y = h.y; T.g.z = h.z; const q = this.shot ? .04 : .2; T.g.ry = (this.shot ? this.face : 0) + (ptr.u - .4) * 2 * q; T.g.rx = (ptr.v - .5) * 2 * q; this.a.flash = ease(this.a.flash, 0, 3, dt); air.at = [T.p.x, T.p.y, T.p.z]; lens = null; if (this.shot) { this.shot.t -= dt; const [wx, wy, wz] = GL.apply(GL.pose(T.p), this.shot.x, this.shot.y, 0), [u, v] = GL.project(wx, wy, wz); this.shot.u = ease(this.shot.u, u, 7, dt); this.shot.v = ease(this.shot.v, v, 7, dt); lens = { u: this.shot.u, v: this.shot.v, r: V.tall ? .11 : .17, zoom: 4.2 }; if (this.shot.t < 0) this.shot = null; } },
  back() { const next = G.arrived()[0]; if (next) return go('unsleeve', { p: next, from: this.from }); if (S.open && this.from === 'spread') { return go('spread', { back: 1 }); } go(this.from === 'binder' || this.from === 'slabs' ? this.from : 'home'); }, next() { if (this.t > 2.2) this.back(); }, leave() { this.off?.(); },
};

// ---------- the collection ----------
function grid(n, w, h) { const [sw, sh] = seen(.05);
  if (!V.tall) { // between the money and the buttons, which share one row when the window is very short
    const H = innerHeight, top = 64, end = H - (H < 460 ? 72 : 148); return { cols: n[0], rows: n[1], y: (.5 - (top + end) / 2 / H) * sh, s: Math.min((sw - .35) / (n[0] * w * 1.12), (end - top) / H * sh / (n[1] * h * 1.1)) }; }
  return { y: .30, cols: n[0], rows: n[1], s: Math.min((sw - .35) / (n[0] * w * 1.12), (sh - (V.tall ? 2.1 : 1.35)) / (n[1] * h * 1.1)) }; }
const shelf = {
  tick() { let o = null; if (ptr.seen && (!ptr.touch || ptr.down)) for (const a of A) if (a.i !== undefined && over(a, ...SIZE[a.type])) o = a; if (o !== this.over) { this.over = o; if (o) sfx.lift(); canvas.style.cursor = o ? 'pointer' : ''; } let budget = 1; for (const a of A) { if (a.i === undefined) continue; if (a.ready === false && budget-- > 0) { printed(a.c.k, a.type === 'card', a.c.z?.n); a.ready = true; a.T.p.s = this.g.s * .7; } a.T.to(this.spot(a.i)); if (a === o) { const p = a.T.p, [x, y] = at(p.z); a.T.to({ z: .55, ry: (x - p.x) * .8, rx: -(y - p.y) * .6 }); } } },
  turn(d) { const n = this.pages(); this.page = (this.page + d + n) % n; sfx.page(); go(modeName, { page: this.page }); },
  arrows() { const n = this.pages(); return n > 1 ? [{ t: 'Page back', f: () => this.turn(-1) }, { t: 'Page on', f: () => this.turn(1) }] : []; }, key(k) { if (k === 'arrowright') this.turn(1); if (k === 'arrowleft') this.turn(-1); }, back() { go('home'); }, next() {},
};
const PAGES = Math.ceil(SET.length / 16), WRONG = Object.keys(ERRORS);
M.binder = { ...shelf, page: 0, pages: () => PAGES + 1, shape() { return this.page === PAGES ? (V.tall ? [3, 3] : [4, 2]) : V.tall ? [4, 4] : [8, 2]; },
  enter({ page = this.page ?? 0 }) { this.page = page; this.over = null; A.forEach(a => bye(a, { y: a.T.p.y - 5 }, .45)); A = []; const odd = page === PAGES, list = odd ? WRONG.map(t => ({ t })) : SET.slice(page * 16, page * 16 + 16); list.forEach((e, i) => { const own = odd ? G.mistakes(e.t) : G.copies(e.key); this.g = grid(this.shape(), 1, 1.4); const p = this.spot(i); if (own.length) { const c = odd ? own[0] : own.find(q => !q.g) ?? own[0]; A.push({ ...cardOf(c, p, { half: true, ready: false, i }) }); const a = A.at(-1); if (own.length > 1) UI.tag(`<span class="many">×${own.length}</span>`, () => a.ready && px(a.T.p.x + .36 * a.T.p.s, a.T.p.y - .64 * a.T.p.s, a.T.p.z)); if (odd) UI.tag(`<span class="new odd">${ERRORS[e.t].name}</span>`, () => a.ready && px(a.T.p.x, a.T.p.y - .70 * a.T.p.s, a.T.p.z)); } else UI.tag(odd ? `<span class="slot word">${ERRORS[e.t].name}</span>` : `<span class="slot">${String(e.no).padStart(3, '0')}</span>`, () => px(p.x, p.y, .01), 'slot'); });
    this.list = list; Object.assign(want, { blur: .8, dim: .22 }); UI.nav('binder', nav); const d = G.doubles(), v = d.reduce((s, c) => s + raw(c), 0); UI.acts([...this.arrows(), ...(d.length ? [{ t: `Sell ${d.length} doubles`, sub: money(v), f: () => { G.sell(d); sfx.coin(); go('binder', { page }); } }] : [])]); $('acts').style.bottom = 'calc(88px + env(safe-area-inset-bottom))'; if (!A.length && !page) UI.hint('Nothing yet. Open a pack.'); else if (odd && !A.length) UI.hint('Printer’s mistakes. They turn up in packs now and then.'); },
  spot(i) { const g = this.g; return { x: (i % g.cols - (g.cols - 1) / 2) * 1.12 * g.s, y: g.y + ((g.rows - 1) / 2 - Math.floor(i / g.cols)) * 1.54 * g.s, z: .05, rx: 0, ry: 0, rz: 0, s: g.s }; },
  under() { this.g = grid(this.shape(), 1, 1.4); const g = this.g; GL.shadow(GL.pose({ y: g.y, z: .006 }), g.cols * 1.12 * g.s + .22, g.rows * 1.54 * g.s + .2, .03, .82, .1); this.list?.forEach((e, i) => { const p = this.spot(i); GL.shadow(GL.pose({ x: p.x, y: p.y, z: .008 }), g.s * 1.02, g.s * 1.42, .012, .6, .05); }); },
  tap() { const a = A.find(q => q.i !== undefined && over(q, 1, 1.4)); if (!a) return; sfx.card(); const list = this.page === PAGES ? G.mistakes(a.c.z.t) : G.copies(a.c.k), i = list.indexOf(a.c); go('look', { c: a.c, from: 'binder', list, i }); }, leave() { $('acts').style.bottom = ''; } };
M.slabs = { ...shelf, page: 0, per: () => V.tall ? 9 : 12, all: () => G.home().filter(c => c.g).sort((a, b) => worth(b) - worth(a)), pages() { return Math.max(1, Math.ceil(this.all().length / this.per())); },
  enter({ page = this.page ?? 0 }) { this.page = Math.min(page, this.pages() - 1); this.over = null; A.forEach(a => bye(a, { y: a.T.p.y - 5 }, .45)); const n = this.per(), list = this.all().slice(this.page * n, this.page * n + n); if (!list.length) { A = []; return go('home'); } this.g = grid(V.tall ? [3, 3] : [6, 2], 1.3, 2); A = list.map((c, i) => ({ type: 'slab', c, i, ready: false, flash: 0, T: new Thing(this.spot(i)) })); A.forEach(a => UI.tag(UI.sticker(worth(a.c)), () => a.ready && px(a.T.p.x, a.T.p.y - 1.02 * a.T.p.s, a.T.p.z))); Object.assign(want, { blur: .8, dim: .3 }); UI.nav('slabs', nav); UI.acts(this.arrows()); $('acts').style.bottom = 'calc(88px + env(safe-area-inset-bottom))'; },
  spot(i) { const g = this.g; return { x: (i % g.cols - (g.cols - 1) / 2) * 1.45 * g.s, y: g.y + ((g.rows - 1) / 2 - Math.floor(i / g.cols)) * 2.2 * g.s, z: .06, rx: 0, ry: 0, rz: 0, s: g.s }; }, tap() { const a = A.find(q => over(q, 1.3, 2)); if (a) { sfx.clack(); const list = this.all(); go('look', { a: Object.assign(a, { i: undefined }), from: 'slabs', list, i: list.indexOf(a.c) }); } }, leave() { $('acts').style.bottom = ''; } };

// ---------- hands ----------
const move = e => { const x = e.clientX, y = e.clientY, t = performance.now(), d = Math.max(4, t - (ptr.t ?? t)); if (ptr.t) { const k = Math.min(1, d / 40); ptr.vx = mix(ptr.vx, (x - ptr.x) / d * 1000, k); ptr.vy = mix(ptr.vy, (y - ptr.y) / d * 1000, k); } Object.assign(ptr, { x, y, u: x / innerWidth, v: y / innerHeight, t, touch: e.pointerType === 'touch', seen: true, off: e.target !== canvas && !ptr.down }); if (ptr.down && Math.hypot(x - ptr.sx, y - ptr.sy) > 7) ptr.moved = true; };
addEventListener('pointermove', move);
canvas.addEventListener('pointerdown', e => { if (e.button || ptr.down) return; wake(); ptr.t = 0; move(e); try { canvas.setPointerCapture(e.pointerId); } catch {} Object.assign(ptr, { down: true, sx: e.clientX, sy: e.clientY, vx: 0, vy: 0, moved: false, id: e.pointerId }); mode?.down?.(); });
const up = e => { if (!ptr.down || e.pointerId !== ptr.id) return; const tap = !ptr.moved && e.type === 'pointerup'; if (performance.now() - ptr.t > 90) ptr.vx = ptr.vy = 0; const m = mode; ptr.down = false; if (tap && m?.tap) { if (m !== M.home && m !== M.spread && m !== M.binder && m !== M.slabs) { if (m === M.look) m.up(); else if (m === M.rip) { m.up(); m.tap(); } else { if (m.drag !== undefined) m.drag = false; if (m.on !== undefined) m.on = false; m.tap(); } } else m.tap(); } else m?.up?.(); if (ptr.touch) ptr.seen = false; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); addEventListener('blur', () => { if (ptr.down) { ptr.down = false; mode?.up?.(); } });
canvas.addEventListener('wheel', e => { e.preventDefault(); mode?.wheel?.(e.deltaY); }, { passive: false }); document.addEventListener('pointerdown', wake, true); document.addEventListener('contextmenu', e => e.preventDefault()); document.documentElement.addEventListener('pointerleave', () => { ptr.seen = ptr.down; });
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('dlg').open || !mode) return; wake(); const k = e.key.toLowerCase(); if (k === ' ' || k === 'enter') { if (e.target.closest?.('button')) return; e.preventDefault(); if (!e.repeat) mode.next?.(); } else if (k === 'escape') mode.back?.(); else if (modeName === 'home' && '123'.includes(k)) mode.take(+k - 1); else if (k === 'b' && modeName === 'home') go('binder'); else mode.key?.(k); });
$('snd').onclick = () => { S.snd = !S.snd; setSound(S.snd); $('snd').setAttribute('aria-pressed', S.snd); sfx.click(); G.save(); }; $('more').onclick = () => { sfx.click(); UI.options(); };

// ---------- the loop ----------
let last = 0, slow = 0, size = '';
function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; V.a = w / h; V.tall = V.a < .95; V.tan = Math.min(.44, Math.max(.268, 3.15 / (2 * GL.EYE) / V.a), 6.35 / GL.EYE / V.a); V.dpr = Math.min(2, devicePixelRatio || 1) * V.sharp; const W = Math.round(w * V.dpr), H = Math.round(h * V.dpr), key = W + 'x' + H; if (key !== size) { size = key; canvas.width = W; canvas.height = H; GL.resize(W, H); } GL.camera(W, H, V.tan);
  let exit = false; try { exit = parent !== self && !!parent.document.querySelector('#leave:not([hidden])'); } catch {} document.body.classList.toggle('exit', exit); } // on phones without real full screen, the games site puts its own button in the top left corner
addEventListener('resize', resize);
function step(dt) {
  now += dt; for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; if ((l.t -= dt) <= 0) { later.splice(i, 1); if (l.m === mode) l.f(); } } if (warm.length) warm.shift()();
  ptr.vx *= Math.exp(-dt * 5); ptr.vy *= Math.exp(-dt * 5); mode?.tick?.(dt); for (const a of A) a.T.tick(dt); for (let i = leaving.length - 1; i >= 0; i--) { const l = leaving[i]; l.a.T.tick(dt); if ((l.life -= dt) < 0) leaving.splice(i, 1); } falling(dt); FX.tick(dt);
  for (const k of ['blur', 'dim', 'mood', 'rays']) air[k] = ease(air[k], want[k], 4.5, dt); air.flash = ease(air.flash, 0, 7, dt); shake = ease(shake, 0, 7, dt); GL.light.mood = air.mood;
  // the lamp follows the hand; with no hand about, it wanders
  const idle = ptr.seen ? 0 : 1, u = mix(ptr.u, .5 + Math.sin(now * .7) * .3, idle), v = mix(ptr.v, .4 + Math.cos(now * .53) * .25, idle), L = GL.light.lamp; L[0] = ease(L[0], (u - .5) * 2.3, 9, dt); L[1] = ease(L[1], (.5 - v) * 2.0 + .15, 9, dt); L[2] = .95;
}
function paint() { if (shake > .01) { const s = shake * .012, m = V.tan; GL.camera(canvas.width, canvas.height, m * (1 - shake * .012 * Math.sin(now * 60))); canvas.style.transform = `translate(${(Math.sin(now * 83) * s * 260).toFixed(1)}px,${(Math.cos(now * 97) * s * 260).toFixed(1)}px)`; } else if (canvas.style.transform) { canvas.style.transform = ''; GL.camera(canvas.width, canvas.height, V.tan); } GL.frame(scene, { time: now, bloom: .62, vig: .35 + air.dim * .7, flash: air.flash, lens }); UI.placeTags(); }
function loop(t) { requestAnimationFrame(loop); if (GL.lost.now) return; const gap = t - last; last = t; if (gap > 1000) return; step(Math.min(.034, gap / 1000)); paint(); frames++; // if the machine struggles, draw fewer pixels
  slow = mix(slow, gap > 24 ? 1 : 0, .02); if (slow > .75 && V.sharp > .55) { V.sharp -= .15; slow = 0; resize(); } }

(async () => {
  try { GL.init(canvas); resize(); UI.logo && 0; deskTex = await start(p => { document.querySelector('#loading u').style.transform = `scaleX(${p})`; }); UI.logo(); try { sessionStorage.removeItem('foiled-again.tries'); } catch {} }
  catch (e) { console.error(e); if (e.message === 'webgl' || !canvas.getContext('webgl2')) document.body.innerHTML = '<p class="broken">Foiled Again needs WebGL 2, which this browser has turned off or does not have.</p>'; else window.loadFailed(); return; }
  setSound(S.snd); $('snd').setAttribute('aria-pressed', S.snd); go('home'); $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 600); requestAnimationFrame(t => { last = t; loop(t); }); addEventListener('pagehide', G.save); document.addEventListener('visibilitychange', () => { if (document.hidden) G.save(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload()); if (['localhost', '127.0.0.1'].includes(location.hostname)) window.dev = { G, S, M, V, GL, FX, ptr, air, want, go, get mode() { return modeName; }, get A() { return A; }, get frames() { return frames; }, set lens(v) { lens = v; }, get slow() { return slow; } };
})();

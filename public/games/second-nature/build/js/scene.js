// Turns the rules' state into something alive: what grows where, what moves, and in what order it all happens.
import { LEVEL, BED_DROP, WATER_DROP, SIN, COS, Q, warp, picture, SPRITE_FLOATS, SHADE_FLOATS, DUST_FLOATS } from './view.js';
import { LAND, BED, ROCK, TREE, RUIN, BARREN, SOIL, GRASS, MEADOW, MARSH, ASH, WOOD, MACHINES, TOOLS, ANIMALS, alive, around, beside, collects, disc, machineAt, machines } from './rules.js';

const PALETTES = {
  autumn: { woods: [['maple0', 3], ['maple1', 3], ['maple2', 2], ['oak3', 2], ['maple3', 1], ['birch1', 1.5], ['pine0', 1.5]], tall: ['pine0', 'pine1', 'poplar1'], bush: ['bush1', 'bush4', 'bush0'], tree: ['cherry0', 'maple1', 'oak1'], tint: [1.04, .99, .92], blooms: ['bloom0', 'bloom2', 'bloom3', 'bloom1'] },
  summer: { woods: [['oak0', 2.6], ['oak2', 2.2], ['willow1', 1.4], ['birch0', 2], ['oak1', 2], ['pine1', 1.2], ['willow0', 1], ['cherry1', .9]], tall: ['poplar0', 'birch0', 'pine1', 'pine0'], bush: ['bush0', 'bush3', 'bush5'], tree: ['cherry1', 'cherry0', 'oak1'], tint: [.98, .99, .90], blooms: ['bloom3', 'bloom4', 'bloom2', 'bloom1'] },
  highland: { woods: [['pine0', 3], ['pine2', 3], ['pine1', 2], ['pine3', 1.6], ['birch1', 1], ['maple3', 1]], tall: ['pine0', 'pine2', 'pine3'], bush: ['bush2', 'bush5', 'bush1'], tree: ['cherry1', 'birch1', 'maple3'], tint: [.96, .97, .96], blooms: ['bloom1', 'bloom4', 'bloom3', 'bloom0'] },
};
const LOOP = { mast: 9, purifier: 14, pump: 9, sprinkler: 9, hut: 5 };
const TOP = { mast: 1.45, purifier: .66, pump: .8 };
const HERDS = { hare: [6, 1.2, 1.35], deer: [5, 1.05, 1.4], otter: [4, .85, 1.25], heron: [4, .5, 1.35], fox: [3, 1.15, 1.35], bear: [3, .65, 1.25] };
const hash = (i, k) => { let h = Math.imul(i + 1, 374761393) + Math.imul(k + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const NEVER = 1e9, STEP = .055;

export class Scene {
  constructor(view) { this.view = view; this.time = 0; this.dust = []; this.movers = []; this.queue = []; this.stand = []; this.sound = () => {}; this.onFold = () => {}; this.speed = 1; this.calm = false; this.quality = 1; }

  start(map, state) {
    this.map = map; this.N = map.N; this.pal = PALETTES[map.region.woods]; this.view.tint = this.pal.tint; this.dust = []; this.movers = []; this.queue = []; this.crew = []; this.ship = null; this.herds = []; this.taken = new Set(); this.marks = []; this.stamp = 0; this.done = new Float64Array(this.N * this.N);
    const A = this.N * this.N; this.S = { N: this.N, h: state.h.slice(), kind: state.kind.slice(), prop: state.prop.slice(), cover: state.cover.slice(), wet: state.wet.slice(), made: state.made.slice(), homes: [] };
    this.was = state.cover.slice(); this.since = new Float32Array(A).fill(-99); this.level = Float32Array.from(state.wet, (w) => w); this.busy = new Set(); this.lit = new Float32Array(A); this.ring = new Float32Array(A); this.wantLit = new Uint8Array(A); this.wantRing = new Uint8Array(A);
    this.bytes = new Uint8Array(A * 4); this.infoBytes = new Uint8Array(A * 4); this.tilesOf = Array.from({ length: A }, () => []); this.fresh = true; this.shapeDirty = true; this.dirty = new Set(Array(A).keys()); this.rebuild(); this.fresh = false;
    for (const q of state.homes) this.welcome(q.who, q.at, true);
    for (const i of machines(state, 'hut')) this.openHut(state, i);
    this.next = {}; this.paintTiles(true);
  }

  // ---------- where things are ----------
  groundZ(i) { const S = this.S; return S.h[i] * LEVEL - (S.kind[i] === BED ? (S.wet[i] ? WATER_DROP : BED_DROP) : 0); }
  at(x, y) { return clamp(Math.floor(y), 0, this.N - 1) * this.N + clamp(Math.floor(x), 0, this.N - 1); }
  foot(i, dx = .5, dy = .5) { return warp(i % this.N + dx, ((i / this.N) | 0) + dy); }
  machineZ(i) { const S = this.S, m = machineAt(S, i); return this.groundZ(i) + (S.kind[i] === ROCK ? .40 : m === 'pump' ? -.02 : 0); }
  shadeAt(x, y, z) { let s = 0; for (let k = 1; k < 9; k++) { const d = k * .2, i = this.at(x - .8917 * d, y + .4526 * d); s = Math.max(s, clamp((this.S.h[i] * LEVEL - z - d * 1.0355) / .13, 0, 1)); } return 1 - .36 * s; }
  /** Bare stone shows whatever ground lies around it. */
  skin(i) { const S = this.S; if (S.kind[i] !== ROCK) return S.cover[i]; const c = {}; for (const j of beside(S, i)) if (S.kind[j] === LAND) c[S.cover[j]] = (c[S.cover[j]] ?? 0) + 1; const b = Object.entries(c).sort((a, q) => q[1] - a[1])[0]; return b ? (+b[0] === WOOD || +b[0] === MARSH ? GRASS : +b[0]) : BARREN; }

  // ---------- what stands on a tile ----------
  dress(i) {
    const S = this.S, N = this.N, x = i % N, y = (i / N) | 0, r = (k) => hash(i + (this.map.seed ?? 0) * 7919, k), out = [], c = S.cover[i], P = this.pal, m = machineAt(S, i), edge = x < 1 || y < 1 || x > N - 2 || y > N - 2;
    const put = (name, dx, dy, scale = 1, o = {}) => out.push({ name, i, dx, dy, scale, ...o });
    const patch = (f, k) => { const a = Math.sin(x * f + k) + Math.sin(y * f * 1.1 + k * 2.3) + Math.sin((x + y) * f * .7 + k * 1.7); return a / 6 + .5; };
    const some = (l, v) => l[Math.floor(v * l.length) % l.length];
    if (S.kind[i] === BED) {
      if (!S.wet[i]) { if (r(1) < .28) put(r(2) < .5 ? 'pebble0' : 'pebble1', .2 + .6 * r(3), .2 + .6 * r(4), .7 + .5 * r(5)); }
      else if (!m && beside(S, i).some((j) => S.kind[j] === LAND && S.cover[j] === MARSH)) { if (r(6) < .5) put(r(7) < .5 ? 'lily0' : 'lily1', .3 + .4 * r(3), .3 + .4 * r(4), .9 + .3 * r(5)); }
    } else if (S.kind[i] === ROCK) {
      const live = around(S, i, 1.5).filter((j) => S.kind[j] === LAND && alive(S.cover[j])).length >= 3, raised = this.map.kind[i] !== ROCK;
      if (raised && !m) put('menhir', .5, .5, 1.05); else put((live ? 'moss' : 'rock') + (m || raised ? [0, 1, 3][i % 3] : Math.floor(r(1) * 4)), .5, .5, m ? 1 : .92 + .2 * r(2), { still: 1 });
    } else {
      const open = !m && !S.prop[i], hidden = [[1, 0], [0, 1], [1, 1]].some(([a, b]) => x >= a && y >= b && S.made[i - a - b * N]);
      if (S.prop[i] === RUIN) { const k = Math.floor(r(1) * 4); put((alive(c) ? 'ivy' : 'ruin') + k, .5, .5, .98, { still: 1 }); }
      if (S.prop[i] === TREE) { if (alive(c)) { const back = m ? .22 : .5; put(some(P.tree, r(2)), back, back, m ? .8 : .92, { sway: .010 }); } else put('dead' + Math.floor(r(1) * 3), m ? .25 : .5, m ? .25 : .5, .95 + .15 * r(2), { still: 1 }); }
      if (c === BARREN) { if (open && r(3) < .13) put(r(4) < .5 ? 'dry0' : 'dry1', .2 + .6 * r(5), .2 + .6 * r(6), .8 + .5 * r(7), { sway: .012 }); if (open && r(8) < .12) put(r(9) < .5 ? 'pebble0' : 'pebble1', .2 + .6 * r(10), .2 + .6 * r(11), .7 + .5 * r(12)); }
      else if (c === SOIL) { if (open && r(8) < .06) put('pebble1', .2 + .6 * r(10), .2 + .6 * r(11), .6); }
      else if (c === ASH) { if (open && r(3) < .55) put('burnt0', .2 + .6 * r(5), .2 + .6 * r(6), .8 + .6 * r(7)); }
      else if (c === GRASS) { if (open) { if (r(3) < .34) put(r(4) < .6 ? 'tuft0' : 'tuft1', .15 + .7 * r(5), .15 + .7 * r(6), .75 + .5 * r(7), { sway: .02 }); if (r(8) < .07) put(some(P.blooms, r(9)), .2 + .6 * r(10), .2 + .6 * r(11), .75, { sway: .015 }); if (r(12) < .022 && !hidden) put(some(P.bush, r(13)), .5, .5, .8 + .3 * r(14), { sway: .006 }); } }
      else if (c === MEADOW) { const kind = P.blooms[Math.floor(patch(.42, 2) * 3.99)], kind2 = P.blooms[Math.floor(patch(.6, 9) * 3.99)]; const n = m ? 1 : 3; for (let k = 0; k < n; k++) if (r(20 + k) < .74) put(k === 1 ? kind2 : kind, .12 + .76 * r(24 + k), .12 + .76 * r(28 + k), .8 + .45 * r(32 + k), { sway: .018 }); if (open && r(40) < .3) put('tuft1', r(41), r(42), .9, { sway: .02 }); }
      else if (c === MARSH) { if (open) { if (r(3) < .62) put('reed' + Math.floor(r(4) * 3), .2 + .6 * r(5), .2 + .6 * r(6), .8 + .4 * r(7), { sway: .022 }); if (r(8) < .45) put(r(9) < .6 ? 'lily0' : 'lily1', .2 + .6 * r(10), .2 + .6 * r(11), .9); if (r(12) < .3) put('tuft0', r(13), r(14), 1, { sway: .02 }); if (r(15) < .05 && !hidden) put(this.map.region.woods === 'highland' ? 'birch0' : 'willow1', .5, .5, .8, { sway: .012 }); } }
      else if (c === WOOD) {
        if (open) {
          const total = P.woods.reduce((s, w) => s + w[1], 0); let v = (patch(.33, 4) * .62 + r(3) * .38) * total, k = 0; while (k < P.woods.length - 1 && v > P.woods[k][1]) v -= P.woods[k++][1]; const s = (hidden ? .56 : .78 + .30 * r(4)) * (edge ? .9 : 1);
          const tone = .80 + .26 * (patch(.7, 6) * .5 + r(21) * .5); put(P.woods[k][0], .30 + .4 * r(5), .30 + .4 * r(6), s, { sway: .009, tone });
          if (r(7) < .42 && !hidden) put(r(8) < .55 ? some(P.tall, r(9)) : some(P.bush, r(9)), .05 + .9 * r(10), .05 + .9 * r(11), .66 + .3 * r(12), { sway: .009 }); else if (r(7) < .8) put(some(P.bush, r(9)), .1 + .8 * r(10), .1 + .8 * r(11), .7 + .4 * r(12), { sway: .006 });
        } else if (S.prop[i] !== TREE && r(3) < .7) put('fern0', .15, .85, .9);
        if (r(15) < .35) put(r(16) < .5 ? 'fern0' : 'fern1', .1 + .8 * r(17), .1 + .8 * r(18), .9, { sway: .01 }); if (r(19) < .07) put(r(20) < .5 ? 'mush0' : 'mush1', .8, .8, 1);
      }
    }
    if (m && !this.busy.has(i)) put(m, m === 'hive' ? .62 : .5, m === 'hive' ? .62 : .5, 1, { still: 1, instant: 1, z: this.machineZ(i), fps: LOOP[m] ?? 0, late: .02 });
    // grass spilling over the edges of cliffs and banks
    if (S.kind[i] !== BED && alive(this.skin(i))) for (const side of [0, 1]) { const j = side ? (y < N - 1 ? i + N : i) : (x < N - 1 ? i + 1 : i), drop = this.groundZ(i) - (S.h[j] * LEVEL - (S.kind[j] === BED ? BED_DROP : 0)); if (j !== i && drop > .1) put((c === MARSH || c === WOOD ? 'fm' : 'fg') + side + (i % 2), side ? .5 : 1, side ? 1 : .5, 1, { still: 1, late: .01 }); }
    return out;
  }

  rebuild() {
    const S = this.S, t = this.time; if (this.shapeDirty) { this.view.shape(S); this.flow(); this.shapeDirty = false; }
    for (const i of this.dirty) {
      const old = this.tilesOf[i], list = [], left = new Set(old.filter((q) => q.die === NEVER)); let n = 0;
      for (const o of this.dress(i)) {
        const key = `${o.name}|${o.dx.toFixed(2)}|${o.dy.toFixed(2)}`, had = old.find((q) => q.key === key && q.die === NEVER), [x, y] = this.foot(i, o.dx, o.dy), z = o.z ?? this.groundZ(i) + (o.name.startsWith('lily') ? .01 : 0);
        if (had && Math.abs(had.z - z) < .001 && had.scale === o.scale) { left.delete(had); list.push(had); had.shade = this.shadeAt(x, y, z); continue; }
        list.push({ ...o, key, x, y, z, die: NEVER, birth: this.fresh || o.instant || had ? -99 : t + .06 * n++ + .12 * Math.random(), shade: this.shadeAt(x, y, z), order: x + y + (o.late ?? 0) + (o.dx === 1 || o.dy === 1 ? .02 : 0) });
      }
      for (const q of left) if (q.birth < t) { q.die = q.instant || q.birth < 0 && this.fresh ? -99 : t; if (q.die > 0) list.push(q); }
      for (const q of old) if (q.die !== NEVER && q.die + .5 > t && !list.includes(q)) list.push(q);
      this.tilesOf[i] = list;
    }
    this.dirty.clear(); this.stand = this.tilesOf.flat().sort((a, b) => a.order - b.order); this.orders = Float32Array.from(this.stand, (q) => q.order);
    const F = new Float32Array(this.stand.length * SPRITE_FLOATS), G = new Float32Array(this.stand.length * SHADE_FLOATS); let g = 0;
    this.stand.forEach((q, k) => { this.write(F, k, q, q.fps ? picture(q.name).n : 1); const s = this.shadeOf(q); if (s) { this.writeShade(G, g++, q, s); } });
    this.view.fill('sprites', F, this.stand.length); this.view.fill('shades', G, g); this.cables(); this.lastBuild = t;
  }
  shadeOf(q) { return picture(q.name).shade; }
  write(F, k, q, frames = 1, frame = 0) { const b = picture(q.name), o = k * SPRITE_FLOATS; F.set([q.x, q.y, q.z, b.l, b.r, b.u, b.d, b.u0 + frame * b.du, b.v0, b.du, b.dv, frames, q.fps ?? 0, q.phase ?? ((q.i ?? 0) * 3.7) % 14, q.sway ?? 0, q.birth ?? -99, q.die ?? NEVER, q.scale ?? 1, (q.shade ?? 1) * (q.tone ?? 1)], o); }
  writeShade(G, k, q, s) { G.set([q.x, q.y, q.z, s.l, s.r, s.u, s.d, s.u0, s.v0, s.du, s.dv, q.birth ?? -99, q.die ?? NEVER, q.scale ?? 1, 1], k * SHADE_FLOATS); }

  /** Which way the water wants to go. */
  flow() {
    const S = this.S, N = this.N, d = new Float32Array(N * N).fill(-1), q = [], F = new Uint8Array(N * N * 4).fill(128); let low = 9; for (let i = 0; i < d.length; i++) if (S.kind[i] === BED) low = Math.min(low, S.h[i]);
    for (let i = 0; i < d.length; i++) { const x = i % N, y = (i / N) | 0; if (S.kind[i] === BED && (x === N - 1 || y === N - 1 || S.h[i] === low && (!x || !y))) { d[i] = 0; q.push(i); } }
    for (let k = 0; k < q.length; k++) for (const j of beside(S, q[k])) if (S.kind[j] === BED && d[j] < 0 && S.h[j] >= S.h[q[k]]) { d[j] = d[q[k]] + 1; q.push(j); }
    for (let i = 0; i < d.length; i++) if (d[i] >= 0) { let a = 0, b = 0; const x = i % N, y = (i / N) | 0, v = (X, Y) => X < 0 || Y < 0 || X >= N || Y >= N ? d[i] - 1 : S.kind[Y * N + X] === BED && d[Y * N + X] >= 0 ? d[Y * N + X] : d[i]; a = v(x - 1, y) - v(x + 1, y); b = v(x, y - 1) - v(x, y + 1); const l = Math.hypot(a, b) || 1; F[i * 4] = 128 + a / l * 100; F[i * 4 + 1] = 128 + b / l * 100; }
    this.view.tiles('flow', F);
  }
  cables() {
    const S = this.S, V = [], masts = machines(S, 'mast').filter((i) => !this.busy.has(i)), N = this.N, far = (i, j) => Math.hypot(i % N - j % N, ((i / N) | 0) - ((j / N) | 0)), tip = (i) => { const [x, y] = this.foot(i), m = machineAt(S, i); return [x, y, this.machineZ(i) + (m === 'mast' ? 1.02 : m === 'purifier' ? .52 : .60)]; };
    const string = (a, b) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]), n = 14, p = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(Math.PI * t) * (.10 + L * .055)]; for (let k = 0; k < n; k++) { const u = p(k / n), v = p((k + 1) / n); V.push(...u, -1, ...v, -1, ...v, 1, ...u, -1, ...v, 1, ...u, 1); } };
    const joined = new Set(masts.slice(0, 1)); while (joined.size && joined.size < masts.length) { let best = null, d = 1e9; for (const a of joined) for (const b of masts) if (!joined.has(b) && far(a, b) < d) { d = far(a, b); best = [a, b]; } joined.add(best[1]); if (d < 13) string(tip(best[0]), tip(best[1])); }
    for (const m of ['purifier', 'pump']) for (const i of machines(S, m)) if (!this.busy.has(i)) { const a = masts.filter((j) => far(i, j) <= TOOLS.mast.reach + .2).sort((p, q) => far(i, p) - far(i, q))[0]; if (a !== undefined) string(tip(a), tip(i)); }
    this.view.fill('cables', new Float32Array(V), V.length / 4);
  }

  // ---------- making things happen ----------
  later(wait, fn) { this.queue.push({ t: this.time + wait, fn }); }
  touch(i, wide = 1) { for (const j of wide ? around(this.S, i, 1.5) : [i]) this.dirty.add(j); }
  /** Plays out what a placement did. */
  act(state, tool, i, log, dir = 0) {
    const S = this.S, [x, y] = this.foot(i); let delay = 0; const made = MACHINES.includes(tool) && !['mole', 'stone', 'ember'].includes(tool);
    if (made) {
      this.busy.add(i); S.made[i] = state.made[i]; const z = this.machineZ(i); delay = 1.02;
      this.fall(x, y, z, .62, () => { this.sound('land', i); this.puff(x, y, z, 10); }); const name = tool + '_up';
      this.later(.62, () => { this.movers.push({ name, x, y, z, order: x + y + .02, birth: -99, scale: 1, end: this.time + .42, frames: 7, from: this.time, len: .42 }); this.sound('unfold', i); });
      this.later(1.03, () => { this.busy.delete(i); this.touch(i); this.sound(tool, i); if (tool === 'hut') this.openHut(state, i); });
      this.taken.delete(i);
    } else if (tool === 'stone') { delay = .1; this.sound('rumble', i); this.puff(x, y, this.groundZ(i), 16); }
    else if (tool === 'ember') { delay = .75; this.fall(x, y, this.groundZ(i), .7, () => this.sound('fire', i), 'ember'); }
    else if (tool === 'mole') { this.dig(log.filter((q) => q.what === 'dig').map((q) => q.i), dir); delay = .2; }
    this.follow(state, log, delay);
  }
  follow(state, log, delay = 0) {
    const S = this.S;
    for (const q of log) {
      const i = q.i, w = delay + q.wait * STEP, n = ++this.stamp, fresh = () => this.done[i] < n && (this.done[i] = n);
      if (q.what === 'cover') this.later(w, () => { if (!fresh()) return; this.grow(i, q.to); this.spark(i, q.to); this.sound('grow', i, q.to); });
      else if (q.what === 'burn') this.later(w, () => { if (!fresh()) return; this.grow(i, ASH); this.burn(i); this.sound('burn', i); });
      else if (q.what === 'fill') this.later(w, () => { S.wet[i] = 1; this.touch(i, 0); this.sound('water', i); for (let k = 0; k < 3; k++) this.splash(i); });
      else if (q.what === 'dig') this.later(w * 1.6, () => { S.kind[i] = BED; S.cover[i] = 0; this.shapeDirty = true; this.touch(i); const [x, y] = this.foot(i); this.puff(x, y, S.h[i] * LEVEL, 9, [.42, .29, .21]); this.sound('dig', i); });
      else if (q.what === 'rise') this.later(w, () => { S.kind[i] = ROCK; this.touch(i); });
    }
  }
  /** Brings the picture level with the rules, tile by tile. */
  match(state) {
    const S = this.S; for (let i = 0; i < S.cover.length; i++) {
      if (S.kind[i] !== state.kind[i]) { S.kind[i] = state.kind[i]; S.cover[i] = state.cover[i]; this.shapeDirty = true; this.touch(i); }
      if (S.cover[i] !== state.cover[i]) { this.was[i] = S.cover[i]; S.cover[i] = state.cover[i]; this.since[i] = this.time; this.touch(i); }
      if (S.wet[i] !== state.wet[i] || S.made[i] !== state.made[i] || S.prop[i] !== state.prop[i]) { S.wet[i] = state.wet[i]; S.made[i] = state.made[i]; S.prop[i] = state.prop[i]; this.touch(i); }
    }
  }
  /** Undo: drops whatever was still on its way and goes back. */
  rewind(state) {
    this.queue = []; this.busy.clear(); this.movers = this.movers.filter((m) => m.name.startsWith('bird')); this.crew = []; this.taken = new Set(); this.done.fill(this.stamp); this.match(state);
    this.herds = this.herds.filter((a) => state.homes.some((q) => q.who === a.who && q.at === a.home)); for (const q of state.homes) if (!this.herds.some((a) => a.who === q.who)) this.welcome(q.who, q.at, true);
    for (const i of machines(state, 'hut')) this.openHut(state, i);
  }
  grow(i, to) { const S = this.S; if (S.cover[i] === to) return; this.was[i] = S.cover[i]; S.cover[i] = to; this.since[i] = this.time; this.later(.22, () => this.touch(i)); }
  /** A crate drifts down under a dandelion seed. */
  fall(x, y, z, len, done, name = 'parasol') { const t0 = this.time, side = (Math.random() - .5) * 1.2; this.sound('drop'); this.movers.push({ name, x, y, z: z + 3, order: x + y + .03, end: t0 + len, scale: .95, tick: (m) => { const t = clamp((this.time - t0) / len, 0, 1); m.z = z + (1 - t) ** 1.6 * 3.4; m.x = x + side * (1 - t) ** 2 * .7 + Math.sin(t * 9) * .05 * (1 - t); m.y = y - side * (1 - t) ** 2 * .7; }, done }); if (name === 'parasol') this.later(len, () => this.movers.push({ name: 'fluff', x, y, z: z + .5, order: x + y + .05, end: this.time + 1.6, scale: .9, from: this.time, tick: (m) => { const t = this.time - m.from; m.z = z + .5 + t * t * .55 + t * .2; m.x = x + t * .4; m.y = y - t * .4; m.scale = .9 * clamp(2.6 - t * 1.6, 0, 1); } })); }
  dig(cells, dir) { if (!cells.length) return; const len = cells.length * 2 * STEP * 1.6 + .25, t0 = this.time + .1, a = cells[0], b = cells.at(-1); this.movers.push({ name: 'mole' + dir, x: 0, y: 0, z: 0, frames: 3, loop: 16, end: t0 + len + .5, scale: 1, tick: (m) => { const t = clamp((this.time - t0) / len, 0, 1) * (cells.length - 1), k = Math.min(cells.length - 1, Math.floor(t)), n = cells[Math.min(cells.length - 1, k + 1)], f = t - k, [x0, y0] = this.foot(cells[k]), [x1, y1] = this.foot(n); m.x = lerp(x0, x1, f); m.y = lerp(y0, y1, f); m.z = lerp(this.S.h[cells[k]], this.S.h[n], f) * LEVEL - .12; m.order = m.x + m.y + .1; m.scale = clamp((t0 + len + .5 - this.time) * 3, 0, 1); } }); }

  // ---------- animals ----------
  suits(who, i) { const S = this.S, c = S.cover[i]; if (S.made[i] || S.prop[i] === RUIN || S.prop[i] === TREE || S.kind[i] === ROCK) return false; if (S.kind[i] === BED) return who === 'otter' && !!S.wet[i]; return who === 'otter' || who === 'heron' ? c === MARSH : who === 'fox' || who === 'bear' ? alive(c) && c !== MARSH : c === MEADOW || c === GRASS; }
  welcome(who, home, quiet = false) {
    const [n, speed, size] = HERDS[who], ok = around(this.S, home, ANIMALS[who].reach).filter((i) => this.suits(who, i)), spots = ok.length ? ok : [home];
    for (let k = 0; k < n; k++) { const i = spots[Math.floor(Math.random() * Math.min(spots.length, quiet ? spots.length : 9))], [x, y] = this.foot(i, .3 + .4 * Math.random(), .3 + .4 * Math.random()); this.herds.push({ who, home, spots: new Set(spots), i, x, y, z: this.groundZ(i), dir: Math.floor(Math.random() * 8), speed: speed * (.85 + .3 * Math.random()), size: size * (who === 'bear' && k ? .58 : .86 + .18 * Math.random()), wait: Math.random() * 3, rest: 0, born: quiet ? -99 : this.time + k * .35, step: Math.random(), fly: 0 }); if (!quiet) this.later(k * .35, () => { for (let j = 0; j < 7; j++) this.mote(x, y, this.groundZ(i) + .2, [1, .95, .75], 4); }); }
  }
  roam(a, dt) {
    if (a.to) {
      const dx = a.to[0] - a.x, dy = a.to[1] - a.y, d = Math.hypot(dx, dy), v = a.speed * (a.run ?? 1) * dt; a.step += v * (a.who === 'hare' ? 1.5 : a.who === 'bear' ? 2.2 : 2.0) / a.size;
      if (d <= v) { a.x = a.to[0]; a.y = a.to[1]; a.i = a.ti; a.to = null; a.wait = Math.random() < .45 ? 0 : 1.2 + Math.random() * 5; a.rest = Math.random() < .55 ? 1 : 0; } else { a.x += dx / d * v; a.y += dy / d * v; a.dir = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8; }
      const z = this.groundZ(this.at(a.x, a.y)); a.z += (z - a.z) * Math.min(1, dt * 9); return;
    }
    if ((a.wait -= dt) > 0) return;
    const near = around(this.S, a.i, 1.5).filter((j) => j !== a.i && a.spots.has(j) && this.suits(a.who, j)); if (!near.length) { a.wait = 3; return; }
    const N = this.N, h = a.home, pull = (j) => Math.hypot(j % N - h % N, ((j / N) | 0) - ((h / N) | 0)) * .15 + Math.random() + Math.abs(Math.round(Math.atan2(((j / N) | 0) - ((a.i / N) | 0), j % N - a.i % N) / (Math.PI / 4) - a.dir + 16) % 8 - 0 > 4 ? .3 : 0); near.sort((p, q) => pull(p) - pull(q)); a.ti = near[0]; a.to = this.foot(a.ti, .25 + .5 * Math.random(), .25 + .5 * Math.random());
  }
  frameOf(a) {
    const swim = this.S.kind[this.at(a.x, a.y)] === BED && a.who === 'otter'; if (swim) return [`otter${a.dir}_swim`, 0]; if (a.to) return [a.who + a.dir, Math.floor(a.step * 6) % 6]; return [`${a.who}${a.dir}_${a.rest ? 'rest' : 'still'}`, 0];
  }

  // ---------- packing up ----------
  openHut(state, hut) { const c = collects(state, hut); this.crew.push(...[0, 1, 2, 3].map((k) => ({ hut, k, from: c.from, state, x: 0, y: 0, z: 0, step: 0, dir: 1, wait: 1.1 + k * .5, path: null, load: 0, gone: true }))); }
  porter(p, dt) {
    if ((p.wait -= dt) > 0) return; const S = p.state;
    if (!p.path) {
      if (p.load) return;
      const list = collects(S, p.hut).list.filter((q) => !this.taken.has(q.m)); if (!list.length) { p.gone = true; p.wait = 1.5; return; }
      const job = list[0], back = collects(S, p.hut).from, path = [job.at]; while (path[0] !== p.hut && back.has(path[0])) path.unshift(back.get(path[0])); this.taken.add(job.m); p.job = job; p.path = path; p.at = 0; p.leg = 1; p.gone = false; [p.x, p.y] = this.foot(p.hut, .8, .8); p.z = this.groundZ(p.hut); this.sound('step', p.hut);
    }
    const goal = p.path[p.at], [gx, gy] = this.foot(goal, .5 + .22 * Math.sin(p.k * 2.1), .5 + .22 * Math.cos(p.k * 2.1)), dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy), v = 2.5 * dt; p.step += v * 2.1;
    if (d > v) { p.x += dx / d * v; p.y += dy / d * v; p.dir = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8; const z = this.groundZ(this.at(p.x, p.y)) + (this.S.kind[this.at(p.x, p.y)] === ROCK ? .2 : 0); p.z += (z - p.z) * Math.min(1, dt * 10); return; }
    p.at += p.leg;
    if (p.at >= p.path.length) { p.leg = -1; p.at = p.path.length - 1; p.wait = .55; this.pack(p.job.m, p.job.line); p.load = 1; }
    else if (p.at < 0) { p.path = null; p.load = 0; p.wait = .3 + Math.random() * .3; p.gone = true; this.lift(p.hut); }
  }
  /** Folds a machine away: the unfolding, backwards. */
  pack(m) { const S = this.S, name = machineAt(S, m); if (!name) return; const [x, y] = this.foot(m, name === 'hive' ? .62 : .5, name === 'hive' ? .62 : .5), z = this.machineZ(m); S.made[m] = 0; this.touch(m); this.movers.push({ name: name + '_up', x, y, z, order: x + y + .02, end: this.time + .4, frames: 7, from: this.time, len: .4, back: true, scale: 1 }); this.puff(x, y, z, 6); this.sound('fold', m); this.onFold(m); }
  lift(i, big = 1) { const [x, y] = this.foot(i), z = this.groundZ(i) + .6, t0 = this.time; this.sound('lift', i); this.movers.push({ name: 'parasol', x, y, z, order: x + y + .3, end: t0 + 6, scale: big, tick: (m) => { const t = this.time - t0; m.z = z + t * .5 + t * t * .42; m.x = x + Math.sin(t * 1.1) * .25 + t * .28; m.y = y - Math.sin(t * 1.1) * .25 - t * .28; } }); }
  /** The dandelion comes for the last of us. */
  depart(done) {
    const huts = machines(this.S, 'hut'), c = this.centre ?? [this.N / 2, this.N / 2], t0 = this.time; this.ship = { name: 'dandelion', x: c[0], y: c[1], z: 9, scale: 1.25, order: 1e6, end: NEVER, tick: (m) => { const t = this.time - t0; m.z = t < 4 ? 1.6 + (1 - ease(clamp(t / 4, 0, 1))) * 8 : 1.6 + Math.sin((t - 4) * 1.1) * .08 + Math.max(0, t - 9.5) ** 2 * .42; m.x = c[0] + Math.sin(t * .5) * .15 + Math.max(0, t - 9.5) ** 2 * .10; m.y = c[1] - Math.max(0, t - 9.5) ** 2 * .10; if (t > 3 && Math.random() < .25 + (t > 9.5 ? .6 : 0)) this.seed(m.x, m.y, m.z + 2.4); } }; this.movers.push(this.ship); this.sound('ship');
    huts.forEach((h, k) => this.later(4.4 + k * .5, () => { this.pack(h); const [x, y] = this.foot(h), z = this.groundZ(h) + .3, s = this.time; this.movers.push({ name: 'parasol', x, y, z, order: 1e5, end: s + 3.2, scale: 1.1, tick: (m) => { const t = ease(clamp((this.time - s) / 3.2, 0, 1)); m.x = lerp(x, this.ship.x, t); m.y = lerp(y, this.ship.y, t); m.z = lerp(z, this.ship.z + .3, t) + Math.sin(Math.PI * t) * 1.2; m.scale = 1.1 * (1 - .5 * t); } }); }));
    this.later(9.5, () => this.sound('away')); this.later(14.5, () => { this.ship.end = 0; this.ship = null; done(); });
  }

  // ---------- specks ----------
  add(p) { if (this.dust.length < 1700 * this.quality) this.dust.push({ vx: 0, vy: 0, vz: 0, size: .03, c: [1, 1, 1], a: 1, kind: 1, life: 1, age: 0, grav: 0, drag: 0, rot: 0, spin: 0, thin: 1, sway: 0, ...p }); }
  puff(x, y, z, n = 10, c = [.78, .69, .58]) { for (let k = 0; k < n; k++) { const a = k / n * 6.28 + Math.random(), v = .5 + Math.random() * .8; this.add({ x, y, z: z + .05, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: .25 + Math.random() * .3, size: .10 + Math.random() * .12, c, a: .55, kind: 0, life: .7 + Math.random() * .5, drag: 3, swell: 1.2 }); } }
  mote(x, y, z, c, kind = 1, o = {}) { this.add({ x: x + (Math.random() - .5) * .6, y: y + (Math.random() - .5) * .6, z: z + Math.random() * .2, vz: .5 + Math.random() * .7, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3, size: .028 + Math.random() * .025, c, kind, life: .8 + Math.random() * .7, spin: (Math.random() - .5) * 6, drag: 1, ...o }); }
  seed(x, y, z) { this.add({ x: x + (Math.random() - .5) * 1.4, y: y + (Math.random() - .5) * 1.4, z: z + (Math.random() - .5) * 1.2, vx: .3 + Math.random() * .5, vy: -.3 - Math.random() * .4, vz: -.12 - Math.random() * .2, size: .05 + Math.random() * .03, c: [1, .99, .94], kind: 4, life: 5 + Math.random() * 4, sway: .5, a: .95, spin: .6 }); }
  spark(i, to) { const [x, y] = this.foot(i), z = this.groundZ(i), C = { [SOIL]: [.62, .47, .80], [GRASS]: [.66, .86, .38], [MEADOW]: [[.98, .78, .30], [.93, .42, .36], [.70, .55, .88]][i % 3], [MARSH]: [.52, .84, .82], [WOOD]: [.93, .66, .30] }[to]; if (!C) return; for (let k = 0; k < (to === SOIL ? 2 : 3); k++) this.mote(x, y, z + .05, C, to === SOIL ? 0 : to === MEADOW ? 4 : 2, { size: to === SOIL ? .07 : .04, thin: to === SOIL ? 1 : .55 }); }
  splash(i) { const [x, y] = this.foot(i), z = this.S.h[i] * LEVEL - WATER_DROP; this.add({ x: x + Math.random() - .5, y: y + Math.random() - .5, z, vx: (Math.random() - .5) * .5, vy: (Math.random() - .5) * .5, vz: .7 + Math.random() * .8, grav: 3.2, size: .03, c: [.86, .97, .98], life: .6 }); }
  burn(i) { const [x, y] = this.foot(i), z = this.groundZ(i); for (let k = 0; k < 9; k++) this.add({ x: x + Math.random() - .5, y: y + Math.random() - .5, z, vz: .9 + Math.random() * 1.1, vx: .15, vy: -.15, size: .10 + Math.random() * .12, c: [1, .46 + Math.random() * .3, .12], kind: 5, a: .95, life: .45 + Math.random() * .6 }); for (let k = 0; k < 3; k++) this.add({ x, y, z: z + .3, vz: .6 + Math.random() * .4, vx: .28, vy: -.28, size: .20, c: [.36, .33, .35], kind: 0, a: .34, life: 1.8 + Math.random(), swell: 1.4 }); for (let k = 0; k < 4; k++) this.add({ x, y, z: z + .1, vz: 1.4 + Math.random(), vx: Math.random() - .3, vy: -Math.random() + .3, size: .022, c: [1, .75, .3], kind: 5, life: 1.3, sway: .6 }); }
  /** Small life everywhere, only where someone is looking. */
  ambient(dt) {
    const S = this.S, V = this.visible, t = this.time; if (!V?.length || this.calm === 'off') return; const every = (rate) => { const n = Math.max(0, rate * dt * this.quality); return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); }, pick = () => V[Math.floor(Math.random() * V.length)];
    for (let n = every(V.length * .16); n--;) {
      const i = pick(), c = S.cover[i], [x, y] = this.foot(i, Math.random(), Math.random()), z = this.groundZ(i);
      if (S.kind[i] === BED) continue;
      if (this.night && alive(c) && Math.random() < .45 * this.night) { this.add({ x, y, z: z + .25, size: .055, c: [.95, 1, .45], kind: 5, a: .95, life: 4, sway: .7, blink: 1 }); continue; }
      if (c === BARREN && Math.random() < .10) this.add({ x, y, z: z + .08, vx: .8, vy: -.55, size: .30 + Math.random() * .3, c: [.80, .70, .58], a: .11, kind: 0, life: 3.4, swell: .5, thin: .45, rot: 0 });
      else if (c === WOOD && Math.random() < .16) this.add({ x, y, z: z + 1.1, vx: .22, vy: -.14, vz: -.26, size: .036, c: [[.89, .52, .20], [.80, .30, .16], [.93, .75, .28], [.55, .70, .30]][i % 4], kind: 2, thin: .55, life: 4.2, sway: .9, spin: 2.4 });
      else if (c === MEADOW && Math.random() < .11) this.add({ x, y, z: z + .3, size: .042, c: [[1, .84, .40], [.98, .97, .92], [.62, .72, .96]][i % 3], kind: 2, flutter: 1, life: 7, sway: 1.5, thin: .8 });
      else if (c === MARSH && Math.random() < .10) this.add({ x, y, z: z + .12, vx: .10, vy: -.08, size: .5, c: [.90, .95, .92], a: .12, kind: 0, life: 5, thin: .4 });
      else if (this.fluffy && Math.random() < .02) this.seed(x, y, z + 1.6);
    }
    for (const i of this.shownMachines) { const m = machineAt(S, i), [x, y] = this.foot(i), z = this.machineZ(i); if (this.busy.has(i)) continue;
      if (m === 'sprinkler') for (let n = every(16); n--;) { const k = Math.floor(Math.random() * 3), a = -((k + ((t * 9 + (i * 3.7) % 14) % 8) / 8) / 3) * 6.283, v = 1.3 + Math.random() * 1.1; this.add({ x: x + Math.cos(a) * .34, y: y + Math.sin(a) * .34, z: z + .60, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: .9 + Math.random() * .7, grav: 3.4, size: .021, c: [.80, .94, .98], a: .85, life: .95 }); }
      else if (m === 'purifier') { for (let n = every(3.2); n--;) { const a = Math.random() * 6.28, r = .6 + Math.random() * 2.4; this.add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: this.groundZ(this.at(x + Math.cos(a) * r, y + Math.sin(a) * r)) + .04, suck: [x, y, z + .62], size: .032 + Math.random() * .02, c: [.66, .47, .82], a: .75, kind: 0, life: 1.8 }); } }
      else if (m === 'pump') { for (let n = every(7); n--;) this.add({ x: x + .28 + Math.random() * .1, y: y + .0 + .28 + Math.random() * .1, z: z + .12, vx: .2, vy: .2, vz: .25, grav: 3, size: .035, c: [.85, .97, .98], life: .4 }); }
      else if (m === 'hive') for (let n = every(3); n--;) this.add({ x: x + .15, y: y + .15, z: z + .42, vx: Math.random() - .5, vy: Math.random() - .5, size: .017, c: [.98, .78, .22], life: 3.5, sway: 2.2, flutter: 2 });
      else if (m === 'nursery') for (let n = every(1.2); n--;) this.mote(x, y, z + .5, [.70, .88, .42], 2, { size: .03, thin: .5 });
      else if (m === 'hut') for (let n = every(1.6); n--;) this.add({ x, y, z: z + .62, vz: .35, vx: .08, vy: -.08, size: .07, c: [.95, .93, .9], a: .35, kind: 0, life: 2, swell: 1.3 }); }
  }
  flock(dt) {
    if ((this.nextFlock = (this.nextFlock ?? 6) - dt) > 0 || !this.birds) return; this.nextFlock = 14 + Math.random() * 16; const N = this.N, dir = Math.floor(Math.random() * 8), a = dir * Math.PI / 4, n = 5 + Math.floor(Math.random() * 7), c = this.look ?? [N / 2, N / 2], cx = c[0] - Math.cos(a) * 16 + (Math.random() - .5) * 8, cy = c[1] - Math.sin(a) * 16 + (Math.random() - .5) * 8, z = 2.6 + Math.random() * 1.6;
    for (let k = 0; k < n; k++) { const w = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .5, b = Math.ceil(k / 2) * .55 + Math.random() * .3, x0 = cx - Math.cos(a) * b - Math.sin(a) * w, y0 = cy - Math.sin(a) * b + Math.cos(a) * w, t0 = this.time; this.movers.push({ name: 'bird' + dir, frames: 4, loop: 8 + Math.random() * 2, phase: Math.random() * 4, scale: 1, z, order: 1e5, end: t0 + 17, tick: (m) => { const t = this.time - t0; m.x = x0 + Math.cos(a) * t * 2; m.y = y0 + Math.sin(a) * t * 2; m.z = z + Math.sin(t * 1.3 + k) * .1; } }); }
  }

  // ---------- each frame ----------
  /** Shows where a placement would reach. */
  show(tiles, ring, glow) { if (!this.wantLit) return; this.wantLit.fill(0); this.wantRing.fill(0); if (tiles) for (const i of tiles) this.wantLit[i] = 1; if (ring) for (const i of ring) this.wantRing[i] = 1; if (glow) this.view.glow = glow; }
  update(dt) {
    dt = Math.min(Math.max(dt, 0), .1) * this.speed; this.time += dt; const t = this.time;
    if (this.queue.length) { const due = this.queue.filter((q) => q.t <= t); if (due.length) { this.queue = this.queue.filter((q) => q.t > t); due.sort((a, b) => a.t - b.t).forEach((q) => q.fn()); } }
    if (this.dirty.size && (t - this.lastBuild > .07 || this.shapeDirty)) this.rebuild();
    this.paintTiles(); this.shownMachines = (this.visible ?? []).filter((i) => this.S.made[i]);
    for (const a of this.herds) this.roam(a, dt); for (const p of this.crew) this.porter(p, dt); this.ambient(dt); this.flock(dt);
    for (const m of this.movers) { m.tick?.(m); if (m.end <= t && !m.over) { m.over = true; m.done?.(); } } this.movers = this.movers.filter((m) => !m.over);
    for (const p of this.dust) { p.age += dt; if (p.suck) { const k = Math.min(1, p.age / p.life), e = dt / Math.max(.05, (p.life - p.age)) * (1 + k); p.x += (p.suck[0] - p.x) * Math.min(1, e); p.y += (p.suck[1] - p.y) * Math.min(1, e); p.z += (p.suck[2] - p.z) * Math.min(1, e * 1.2); continue; } const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; p.vz = p.vz * f - p.grav * dt; const w = p.sway ? Math.sin(t * 3.1 + p.life * 40) * p.sway * .3 : 0, u = p.sway ? Math.cos(t * 2.3 + p.life * 70) * p.sway * .3 : 0; p.x += (p.vx + w) * dt; p.y += (p.vy + u) * dt; p.z += (p.vz + (p.flutter ? Math.sin(t * 5 + p.life * 9) * .25 : 0)) * dt; p.rot += p.spin * dt; } this.dust = this.dust.filter((p) => p.age < p.life);
    this.gather();
  }
  paintTiles(all) {
    const S = this.S, A = this.N * this.N, B = this.bytes, I = this.infoBytes, t = this.time, k = all ? 1 : .22; let over = 0;
    for (let i = 0; i < A; i++) {
      const o = i * 4, bed = S.kind[i] === BED, c = bed ? 7 : S.kind[i] === ROCK ? this.skin(i) : S.cover[i], p = clamp((t - this.since[i]) / .85, 0, 1); B[o] = c; B[o + 1] = bed || p >= 1 || S.kind[i] === ROCK ? c : this.was[i]; B[o + 2] = p * 255; B[o + 3] = bed ? 64 : 0;
      this.level[i] += (S.wet[i] - this.level[i]) * (all ? 1 : .055); this.lit[i] += (this.wantLit[i] - this.lit[i]) * k; this.ring[i] += (this.wantRing[i] - this.ring[i]) * k; over = Math.max(over, this.lit[i], this.ring[i]); I[o] = S.h[i]; I[o + 1] = this.level[i] * 255; I[o + 2] = this.lit[i] * 255; I[o + 3] = this.ring[i] * 255;
    }
    this.view.over = over > .02 ? 1 : 0; this.view.tiles('state', B); this.view.tiles('info', I);
  }
  gather() {
    const t = this.time, L = []; for (const a of this.herds) { if (a.born > t) continue; const [name, f] = this.frameOf(a); L.push({ name, f, x: a.x, y: a.y, z: a.z, scale: a.size * clamp((t - a.born) * 2.5, 0, 1), order: a.x + a.y + .01, shade: this.shadeAt(a.x, a.y, a.z), blob: a.who === 'bear' ? .30 : a.who === 'deer' ? .20 : .13 }); }
    for (const p of this.crew) if (!p.gone && p.path) L.push({ name: `porter${p.load ? 'x' : ''}${p.dir}`, f: Math.floor(p.step * 3) % 6, x: p.x, y: p.y, z: p.z, scale: 1, order: p.x + p.y + .05, blob: .13 });
    for (const m of this.movers) { const n = m.frames ?? 1; L.push({ ...m, shade: 1, f: m.loop ? Math.floor(t * m.loop + (m.phase ?? 0)) % n : m.from !== undefined && m.len ? clamp(Math.floor((m.back ? 1 - (t - m.from) / m.len : (t - m.from) / m.len) * n), 0, n - 1) : 0, birth: -99, die: NEVER }); }
    L.sort((a, b) => a.order - b.order); this.list = L; const F = this.moveData?.length >= L.length * SPRITE_FLOATS ? this.moveData : this.moveData = new Float32Array((L.length + 40) * SPRITE_FLOATS), at = []; const O = this.orders; let lo = 0;
    L.forEach((q, k) => { this.write(F, k, q, 1, q.f); F[k * SPRITE_FLOATS + 14] = 0; let a = lo, b = O.length; while (a < b) { const m = (a + b) >> 1; if (O[m] <= q.order) a = m + 1; else b = m; } at.push(a); lo = a; }); this.view.fill('movers', F, L.length); this.moves = at;
    // soft shadows under everything that moves
    const G = new Float32Array(L.length * SHADE_FLOATS); let g = 0; for (const q of L) { let r = q.blob, z = q.z; if (!r) { if (!['parasol', 'dandelion', 'bird', 'ember'].some((n) => q.name.startsWith(n))) continue; r = q.name === 'dandelion' ? 1.3 : q.name === 'parasol' ? .25 : .10; const i = this.at(q.x, q.y); z = this.groundZ(i); } const c = 1; G.set([q.x, q.y, z, r * 1.5, r * 1.5, r * .85, r * .85, 0, 0, 0, 0, -99, NEVER, q.scale ?? 1, c], g++ * SHADE_FLOATS); } this.view.fill('moving', G, g);
    const D = this.dustData ??= new Float32Array(1800 * DUST_FLOATS); let n = 0; for (const p of this.dust) { if (n >= 1800) break; const u = p.age / p.life, a = p.a * Math.min(1, p.age * 8) * Math.min(1, (1 - u) * 3) * (p.blink ? .5 + .5 * Math.sin(t * 4 + p.life * 30) : 1), s = p.size * (p.swell ? .5 + u * p.swell : 1), fl = p.flutter ? .35 + .65 * Math.abs(Math.sin(t * (p.flutter > 1 ? 30 : 11) + p.life * 9)) : 1; D.set([p.x, p.y, p.z, s, p.c[0], p.c[1], p.c[2], a, p.kind, p.rot, p.thin * fl], n++ * DUST_FLOATS); }
    for (const i of this.marks) { if (n >= 1800) break; const [x, y] = this.foot(i), k = (t * .8 + i * .13) % 1; D.set([x, y, this.machineZ(i) + .05, .34 + .16 * k, 1, .93, .62, .95 * (1 - k), 3, 0, .67], n++ * DUST_FLOATS); } this.view.fill('dust', D, n);
  }
  /** The tile a point on the picture belongs to, highest ground first. */
  pick(sx, sy) { for (let h = 6; h >= 0; h--) for (const drop of [0, 1]) { const z = h * LEVEL - (drop ? BED_DROP * .5 : 0), a = sx / Q, b = (sy + z * COS) / (Q * SIN), x = Math.floor((a + b) / 2), y = Math.floor((b - a) / 2); if (x < 0 || y < 0 || x >= this.N || y >= this.N) continue; const i = y * this.N + x; if (this.S.h[i] === h && (this.S.kind[i] === BED) === !!drop) return i; } return -1; }
  /** Which tiles are on screen. */
  look_(sx0, sy0, sx1, sy1) { const N = this.N, V = []; for (let i = 0; i < N * N; i++) { const x = i % N + .5, y = ((i / N) | 0) + .5, a = (x - y) * Q, b = (x + y) * Q * SIN - this.S.h[i] * LEVEL * COS; if (a > sx0 - 1 && a < sx1 + 1 && b > sy0 - 1 && b < sy1 + 1.5) V.push(i); } this.visible = V; }
}

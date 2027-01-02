// One planet and everything standing on it. Steps of 1/30 second, no drawing. Raids are in raid.js.
import { I, ITEMS, BUILD, RECIPES, WORLD, FUELS, PACKS, BELT_TICKS, MAKES } from './data.js'; import { ball, hills } from './ball.js'; import { rng, norm, TAU } from './math.js'; import * as raid from './raid.js';
export const DT = 1 / 30, LAND = 0, SEA = 1, ROCK = 2, VENT = 255; // VENT is an ore that only heat plants can use
const isBelt = (t) => t === 'belt1' || t === 'belt2' || t === 'belt3' || t === 'tunnel';
export { isBelt };
/** Where you land, on every world. */
export const landing = (B) => B.id(4, B.n >> 1, B.n >> 1);

export function terrain(def, seed) {
  const B = ball(def.n), r = rng(seed * 7919 + def.n * 31 + def.orbit * 1000), sea = hills(seed + 11 + def.n), high = hills(seed + 77 + def.n), blob = hills(seed + 5), kind = new Uint8Array(B.size), ore = new Uint8Array(B.size), home = landing(B);
  const wet = [], top = []; for (let c = 0; c < B.size; c++) { const [x, y, z] = B.p(c); wet.push(sea(x, y, z, 2.1)); top.push(high(x, y, z, 2.8)); } const level = (l, q) => [...l].sort((a, b) => a - b)[Math.floor(l.length * q)], lo = level(wet, def.sea ? .2 : 0), hi = level(top, .9);
  for (let c = 0; c < B.size; c++) { const d = B.far(c, home); if (B.corner[c]) kind[c] = ROCK; else if (d < 13) kind[c] = LAND; else if (def.sea && wet[c] < lo) kind[c] = SEA; else if (top[c] > hi && d > 17) kind[c] = ROCK; }
  if (def.sea === 'water') { const a = r() * TAU, s = B.go(B.go(home, Math.floor(a) % 4, 15)[0], (Math.floor(a) + 1) % 4, 5)[0]; for (const c of B.near(s, 4.6)) { const [x, y, z] = B.p(c); if (B.far(c, s) < 3.6 + blob(x, y, z, 9) * 1.6 && B.far(c, home) > 9) kind[c] = SEA; } } // a pond within reach
  const spots = []; const patch = (item, c, size) => {
    spots.push(c); if (size < 2) { for (const a of B.foot(c, 0, 3)) { kind[a] = LAND; ore[a] = item; } return; }
    for (const a of B.near(c, size * 1.4)) { const [x, y, z] = B.p(a); if (B.corner[a] || ore[a]) continue; if (B.far(a, c) < size * (1 + blob(x, y, z, 7) * .5)) { kind[a] = LAND; ore[a] = item; } }
  };
  const open = (c, gap, size) => !B.corner[c] && B.foot(c, 0, 5).every((a) => !B.corner[a] && (kind[a] === LAND || size >= 2 && kind[a] === ROCK)) && spots.every((s) => B.far(s, c) > gap);
  let turn = r() * TAU; const near = def.ores.length; def.ores.forEach(([key, n, size], k) => {
    const item = key === 'vent' ? VENT : I[key]; for (let q = 0; q < n; q++) for (let tries = 0; tries < 400; tries++) {
      let c; if (q === 0) { const a = turn + k / near * TAU + (r() - .5) * .5, far = (size < 2 ? 15 : 10.5) + tries * .03 + r() * 3; c = B.off(home, 0, Math.round(Math.cos(a) * far), Math.round(Math.sin(a) * far))[0]; } else c = r.int(0, B.size - 1);
      if (B.far(c, home) < 7.5 || !open(c, q === 0 ? 6.5 : 9, size)) continue; patch(item, c, size); break;
    }
  });
  const nests = []; for (let gap = 1.35; nests.length < def.nests && gap > .3; gap -= .05) for (let k = 0; k < 60 && nests.length < def.nests; k++) { const c = r.int(0, B.size - 1); if (B.far(c, home) > B.R * (def.nests > 3 ? .75 : 1.2) * Math.min(1, gap + .3) && open(c, 5, 1) && nests.every((m) => B.far(m, c) > B.R * gap * .8)) nests.push(c); }
  return { kind, ore, nests };
}

export class World {
  constructor(game, id, seed) {
    this.g = game; this.id = id; this.def = WORLD[id]; this.B = ball(this.def.n); this.seed = seed; const t = terrain(this.def, seed); this.kind = t.kind; this.ore = t.ore; this.spots = t.nests;
    this.at = new Int32Array(this.B.size); this.gat = new Int32Array(this.B.size); this.all = new Map(); this.ghosts = new Map(); this.next = 1; this.tick = 0; this.sun = [0, 0, 1]; this.lines = []; this.nets = []; this.wires = []; this.flights = []; this.ev = []; this.watched = false; this.ver = 0;
    this.by = {}; for (const k in BUILD) this.by[k] = []; this.makers = []; this.arms = []; this.diggers = []; this.beltsDirty = this.powerDirty = false; this.made = new Float64Array(ITEMS.length); this.used = new Float64Array(ITEMS.length); this.past = []; raid.setup(this); this.turnSun();
  }
  /** Something worth seeing or hearing. Only kept while someone is looking. */
  tell(k, o) { if (this.watched && this.ev.length < 400) this.ev.push({ k, ...o }); }
  turnSun() { const a = this.tick * DT / this.def.day * TAU - .9, t = .3; this.sun = [Math.cos(t) * Math.sin(a), Math.sin(t), Math.cos(t) * Math.cos(a)]; }
  /** Height of the sun over a cell: 1 overhead, 0 on the horizon. */
  light(c) { const P = this.B.pos; return P[c * 3] * this.sun[0] + P[c * 3 + 1] * this.sun[1] + P[c * 3 + 2] * this.sun[2]; }

  // --- putting things down ---
  /** Can this stand here? Returns { ok, why, foot, over }: over lists buildings it would replace (belts by belts). */
  check(t, c, d, ghosts = true) {
    const S = BUILD[t], B = this.B, foot = B.foot(c, d, S.s), over = []; if (new Set(foot).size < foot.length) return { ok: false, why: 'The ground is too bent here', foot, over };
    let ores = 0, why = ''; for (const a of foot) {
      if (B.corner[a]) why ||= 'Solid rock'; else if (this.kind[a] === SEA) why ||= this.def.sea === 'lava' ? 'That is lava' : 'That is water'; else if (this.kind[a] === ROCK) why ||= 'Solid rock'; const b = this.at[a]; if (b) { const o = this.all.get(b); if (S.s === 1 && swaps(t, o.t)) { if (!over.includes(o)) over.push(o); } else why ||= 'Something is in the way'; } if (ghosts && this.gat[a]) { const o = this.ghosts.get(this.gat[a]); if (!(S.s === 1 && swaps(t, o.t))) why ||= 'Something is planned here'; }
      for (const m of this.nests) if (B.far(m.c, a) < 3) why ||= 'A nest is in the way'; const o = this.ore[a]; if (t === 'well' ? o === I.oil : t === 'vent' ? o === VENT : o && o !== I.oil && o !== VENT) ores++;
    }
    if (!why) { if (t === 'miner' && !ores) why = 'Needs ore underneath'; if (t === 'well' && ores < 5) why = 'Needs an oil seep underneath'; if (t === 'vent' && ores < 5) why = 'Needs a heat vent underneath'; if (t === 'pump' && (this.def.sea !== 'water' || ![0, 1, 2, 3].some((h) => this.kind[B.nb[c * 4 + h]] === SEA))) why = this.def.sea === 'water' ? 'Needs water next to it' : 'There is no water on this world'; }
    return { ok: !why, why, foot, over, ores };
  }
  /** Plans a building. The crew puts it up when it can. */
  plan(t, c, d, o = {}) {
    const k = this.check(t, c, d); if (!k.ok) return null; if (k.over.some((b) => b.t === t && b.d === d && (b.e ?? 0) === (o.e ?? 0))) return null; for (const a of k.foot) if (this.gat[a]) this.unplan(this.gat[a]);
    const g = { id: this.next++, t, c, d, ...o, foot: k.foot }; this.ghosts.set(g.id, g); for (const a of k.foot) this.gat[a] = g.id; this.ver++; return g;
  }
  unplan(id) { const g = this.ghosts.get(id); if (!g) return; for (const a of g.foot) if (this.gat[a] === id) this.gat[a] = 0; this.ghosts.delete(id); this.ver++; }
  /** Turns a plan into a building. Paying is the caller's business. */
  raise(g) {
    this.unplan(g.id); const k = this.check(g.t, g.c, g.d, false); if (!k.ok) return null; let keep = null; for (const o of k.over) { keep = o.s; const back = this.remove(o.id); if (back) this.g.gain(back); } const b = this.add(g.t, g.c, g.d, g, k.foot); if (keep && b.s && isBelt(g.t)) b.s = keep; return b;
  }
  add(t, c, d, o = {}, foot = this.B.foot(c, d, BUILD[t].s)) {
    const S = BUILD[t], b = { id: o.keep ?? this.next++, t, c, d, hp: o.hp ?? S.hp, foot, net: -1, sat: 0, busy: 0 };
    if (isBelt(t)) { b.s = [0, 0]; if (t === 'tunnel') b.e = o.e ?? 0; if (o.f) b.f = o.f; }
    else if (S.reach) { b.ph = 0; b.tt = 0; b.h = 0; b.f = o.f ?? 0; }
    else if (['smelter', 'assembler', 'chem', 'lab'].includes(t)) { b.r = o.r && RECIPES[o.r]?.at === t ? o.r : t === 'lab' && o.r === 'study' ? 'study' : null; b.p = 0; b.run = 0; this.recipe(b, b.r); }
    else if (t === 'miner' || t === 'well' || t === 'pump') { b.p = 0; b.n = 0; this.survey(b); }
    else if (t === 'crate') { b.st = {}; if (o.void) b.void = 1; } else if (t === 'splitter') { b.q = []; b.rr = 0; b.f = o.f ?? 0; }
    else if (t === 'hub' || t === 'port') { b.sl = Array.from({ length: t === 'hub' ? 4 : 5 }, (_, k) => { const s = o.sl?.[k]; return s ? { i: s.i, m: s.m, n: 0, inc: 0 } : { i: 0, m: t === 'hub' ? 'give' : 'send', n: 0, inc: 0 }; }); b.free = t === 'hub' ? 10 : 5; if (o.void) b.void = 1; }
    else if (S.ammo) { b.n = 0; b.shots = 0; b.cd = 0; } else if (t === 'arc') b.cd = 0; else if (t === 'burner') { b.f = 0; b.n = 0; b.mj = 0; } else if (t === 'battery') b.mj = 0; else if (t === 'shield') b.pool = 0; else if (t === 'cannon' || t === 'pad') { b.n = 0; b.p = 0; } else if (t === 'receiver') { b.mode = o.mode ?? 'power'; b.p = 0; b.n = 0; b.mw = 0; }
    for (const a of foot) this.at[a] = b.id; this.all.set(b.id, b); this.by[t].push(b); if (b.r !== undefined) this.makers.push(b); if (S.reach) this.arms.push(b); if (b.p !== undefined && (t === 'miner' || t === 'well' || t === 'pump')) this.diggers.push(b); this.dirty(t); this.tell('up', { b }); return b;
  }
  dirty(t) { this.beltsDirty = true; if (!isBelt(t)) this.powerDirty = true; this.ver++; }
  /** Takes a building away and returns what was in it and what it cost: [[item, n], ...]. */
  remove(id, lost = false) {
    const b = this.all.get(id); if (!b) return null; for (const a of b.foot) if (this.at[a] === id) this.at[a] = 0; this.all.delete(id); for (const l of [this.by[b.t], this.makers, this.arms, this.diggers]) { const k = l.indexOf(b); if (k >= 0) l.splice(k, 1); }
    this.flights = this.flights.filter((f) => { if (f.a !== b && f.b !== b) return true; if (f.b !== b && f.n) { const s = f.b.sl.find((q) => q.i === f.i); if (s) s.inc = Math.max(0, s.inc - f.n); } if (f.home !== b) f.home.free++; return false; }); for (const a of this.arms) if (a.dst?.b === b) a.dst = null; this.dirty(b.t); if (lost) return null; return [...BUILD[b.t].cost, ...this.inside(b)];
  }
  /** What a building holds. */
  inside(b) {
    const l = []; const add = (i, n) => { if (i && n > 0) l.push([i, Math.floor(n)]); }; if (b.line) this.keepItems(b); if (b.s) b.s.forEach((i) => add(i, 1)); if (b.h) add(b.h, 1); if (b.r && b.r !== 'study') { RECIPES[b.r].in.forEach(([i], k) => add(i, b.in[k])); RECIPES[b.r].out.forEach(([i], k) => add(i, b.o[k])); } if (b.r === 'study') PACKS.forEach((i, k) => add(i, b.in[k])); if (b.st) for (const i in b.st) add(+i, b.st[i]); if (b.sl) for (const s of b.sl) add(s.i, s.n); if (b.q) for (const i of b.q) add(i, 1); if (this.diggers.includes(b) || b.t === 'miner') add(b.item, b.n); const S = BUILD[b.t]; if (S.ammo) add(I[S.ammo], b.n); if (b.t === 'burner') add(b.f, b.n); if (b.t === 'cannon') add(I.sail, b.n); if (b.t === 'pad') add(I.rocket, b.n); if (b.t === 'receiver') add(I.photon, b.n); return l;
  }
  recipe(b, id) { b.r = id; b.p = 0; b.run = 0; if (id === 'study') { b.in = [0, 0, 0, 0, 0]; b.o = []; } else { b.in = id ? RECIPES[id].in.map(() => 0) : []; b.o = id ? RECIPES[id].out.map(() => 0) : []; } this.ver++; }
  survey(b) { if (b.t === 'pump') { b.item = I.water; b.rate = 60; return; } const n = {}; for (const a of b.foot) { const o = this.ore[a]; if (o && o !== VENT && (b.t === 'well') === (o === I.oil)) n[o] = (n[o] ?? 0) + 1; } const top = Object.entries(n).sort((p, q) => q[1] - p[1])[0]; b.item = top ? +top[0] : 0; b.rate = top ? (b.t === 'well' ? 40 : 30) * top[1] / 9 : 0; }

  // --- how things connect ---
  /** The building a cell holds, or undefined. */
  on(c) { return this.at[c] ? this.all.get(this.at[c]) : undefined; }
  keepItems(b) { const L = b.line; if (L) { b.s[0] = L.s[b.li]; b.s[1] = L.s[b.li + 1]; } }
  /** Where a belt leads: { b, h } with h the heading on arrival. */
  ahead(b) {
    if (b.t === 'tunnel' && !b.e) { let c = b.c, h = b.d, deep = 0; for (let k = 0; k < 6; k++) { [c, h] = this.B.go(c, h); const o = this.on(c); if (o?.t === 'tunnel' && o.d === h) { if (!o.e) deep++; else if (deep) deep--; else return { b: o, h, under: k + 1 }; } } return null; } // tunnels may lie inside longer ones
    const [c, h] = this.B.go(b.c, b.d), o = this.on(c); return o ? { b: o, h } : null;
  }
  relink() {
    this.beltsDirty = false; const belts = [...this.by.belt1, ...this.by.belt2, ...this.by.belt3, ...this.by.tunnel]; for (const b of belts) { this.keepItems(b); b.line = null; b.inn = [null, null, null]; b.to = null; b.bend = 0; }
    for (const s of this.by.splitter) s.outs = [];
    for (const b of belts) { const a = this.ahead(b); if (!a) continue; const T = a.b; if (!isBelt(T.t)) { b.to = T; continue; } const rel = (T.d - a.h + 4) % 4; if (rel === 2 || T.t === 'tunnel' && (T.e ? !a.under : rel)) continue; b.to = T; T.inn[rel === 0 ? 0 : rel === 1 ? 1 : 2] = b; }
    for (const b of belts) { const [x, l, r] = b.inn; b.main = x ?? (l && !r ? l : r && !l ? r : null); b.bend = x ? 0 : b.main === l && l ? 1 : b.main ? 2 : 0; }
    const tier = (b) => { if (b.t !== 'tunnel') return BUILD[b.t].tier; let a = b, k = 0; while (a && a.t === 'tunnel' && k++ < 40) a = a.main; return a && a.t !== 'tunnel' ? BUILD[a.t].tier : 3; }; for (const b of belts) b.tier = tier(b);
    const lines = []; const lay = (b) => { const L = { cells: [], tier: b.tier, s: null, k: -1, to: null, slot: 0, sink: null }; let a = b; while (a && !a.line) { a.line = L; a.li = L.cells.length * 2; L.cells.push(a); const n = a.to; if (!n || !isBelt(n.t) || n.main !== a || n.tier !== L.tier) break; a = n; } L.s = new Uint8Array(L.cells.length * 2); L.cells.forEach((c, i) => { L.s[i * 2] = c.s[0]; L.s[i * 2 + 1] = c.s[1]; }); lines.push(L); };
    for (const b of belts) if (!b.line && (!b.main || b.main.tier !== b.tier)) lay(b); for (const b of belts) if (!b.line) lay(b);
    for (const L of lines) { const e = L.cells.at(-1), n = e.to; if (n && isBelt(n.t)) { L.to = n.line; L.slot = n.li + (n.main === e ? 0 : 1); } else L.sink = n ?? null; const f = L.cells[0]; L.src = null; if (!f.main && !(f.t === 'tunnel' && f.e)) for (const t of f.t === 'tunnel' ? [2] : [2, 1, 3]) { const [c] = this.B.go(f.c, (f.d + t) % 4), o = this.on(c); if (o && (o.t === 'crate' || o.sl) && (t === 2 || !this.diggers.some((m) => this.B.off(m.c, m.d, m.t === 'pump' ? 1 : 2, 0)[0] === f.c))) { L.src = o; break; } } }
    const done = new Set(), order = []; for (const L of lines) { const way = []; let a = L; while (a && !done.has(a)) { done.add(a); way.push(a); a = a.to; } order.push(...way.reverse().map((w) => w)); } this.lines = sortDown(lines); void order;
    for (const s of this.by.splitter) for (let d = 0; d < 4; d++) { const h = (s.d + d) % 4, [c, k] = this.B.go(s.c, h), o = this.on(c); if (!o) continue; if (isBelt(o.t)) { if (o.t === 'tunnel' && (o.e || o.d !== k) || o.d !== k && (o.main || (o.d - k + 4) % 4 === 2)) continue; s.outs.push({ line: o.line, i: o.li + (o.main ? 1 : 0), front: d === 0 }); } else if (d === 0 && !BUILD[o.t].reach && o.t !== 'splitter') s.outs.push({ b: o, front: true }); else if (o.t === 'splitter' && d === 0) s.outs.push({ b: o, front: true }); }
    for (const a of this.arms) { const S = BUILD[a.t], [c, h] = this.B.go(a.c, a.d, S.reach), [e, k] = this.B.go(a.c, (a.d + 2) % 4, S.reach); a.dst = this.end(c, h); a.src = this.end(e, k); if (a.src?.b && BUILD[a.src.b.t].reach) a.src = null; if (a.dst?.b && BUILD[a.dst.b.t].reach) a.dst = null; }
    for (const m of this.diggers) { const [c, h] = this.B.go(m.c, m.d, m.t === 'pump' ? 1 : 2); m.out = this.end(c, h); if (m.out?.line) { const o = this.on(c); if ((o.d - h + 4) % 4 === 2) m.out = null; else m.out.i = o.li + (o.main && (o.d - h + 4) % 4 ? 1 : 0); } }
  }
  end(c) { const o = this.on(c); if (!o) return null; return isBelt(o.t) ? { line: o.line, i: o.li, b: null } : { line: null, b: o }; }
  rewire() {
    this.powerDirty = false; const poles = [...this.by.pole, ...this.by.mast], n = poles.length, up = poles.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, B = this.B; this.wires = [];
    for (let i = 0; i < n; i++) { const near = []; for (let j = 0; j < i; j++) { const l = Math.min(Math.max(BUILD[poles[i].t].link, BUILD[poles[j].t].link), poles[i].t === poles[j].t ? 99 : 12), d = B.far(poles[i].c, poles[j].c); if (d <= l) near.push([d, j]); } near.sort((a, b) => a[0] - b[0]); let k = 0; for (const [, j] of near) { const a = root(i), b = root(j), fresh = a !== b; if (fresh) up[a] = b; if (fresh || k < 2) { this.wires.push([poles[i], poles[j]]); k++; } } }
    const nets = new Map(); this.nets = []; poles.forEach((p, i) => { const r = root(i); let N = nets.get(r); if (!N) { nets.set(r, N = { gens: [], bats: [], uses: [], sat: 1, need: 0, have: 0, i: this.nets.length }); this.nets.push(N); } p.net = N.i; p.N = N; });
    // poles sorted into coarse boxes, so that big factories stay quick
    const box = new Map(), key = (x, y, z) => x * 4096 + y * 64 + z, size = 7, P = (c) => [0, 1, 2].map((k) => Math.floor((B.pos[c * 3 + k] * B.R + 60) / size)); for (const p of poles) { const k = key(...P(p.c)); box.has(k) ? box.get(k).push(p) : box.set(k, [p]); }
    for (const b of this.all.values()) { const S = BUILD[b.t]; if (b.t === 'pole' || b.t === 'mast') continue; if (!S.mw && !S.gen && !S.store) { b.net = -1; continue; } let best = null, bd = 99; const [x, y, z] = P(b.c); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const p of box.get(key(x + i, y + j, z + k)) ?? []) { const d = B.far(b.c, p.c) - (S.s - 1) / 2; if (d <= BUILD[p.t].sup && d < bd) { bd = d; best = p; } } b.net = best ? best.net : -1; b.N = best ? best.N : null; if (!best) { b.sat = 0; continue; } (S.gen ? best.N.gens : S.store ? best.N.bats : best.N.uses).push(b); }
  }

  // --- giving and taking ---
  /** Would this building take one of item i? */
  takes(b, i) {
    const t = b.t; if (b.r !== undefined) { if (!b.r) return false; if (b.r === 'study') { const k = PACKS.indexOf(i); return k >= 0 && b.in[k] < 4; } const R = RECIPES[b.r].in; for (let k = 0; k < R.length; k++) if (R[k][0] === i) return b.in[k] < R[k][1] * 2 + 1; return false; }
    if (t === 'crate') { if (b.void) return true; let n = 0; for (const k in b.st) n += b.st[k]; return n < 600; } if (b.sl) { for (const s of b.sl) if (s.i === i) return !!b.void || s.n + s.inc < this.cap(b); return false; } const S = BUILD[t]; if (S.ammo) return I[S.ammo] === i && b.n < 12;
    if (t === 'burner') return !!FUELS[i] && (!b.f || b.f === i || !b.n) && b.n < 8; if (t === 'splitter') return b.q.length < 3; if (t === 'cannon') return i === I.sail && b.n < 20; if (t === 'pad') return i === I.rocket && b.n < 4; return false;
  }
  cap(b) { return b.t === 'hub' ? 300 : 1000; }
  put(b, i, n = 1) {
    if (b.r !== undefined) { if (b.r === 'study') b.in[PACKS.indexOf(i)] += n; else { const R = RECIPES[b.r].in; for (let k = 0; k < R.length; k++) if (R[k][0] === i) b.in[k] += n; } } else if (b.st) { if (b.void) { let m = 0; for (const k in b.st) m += b.st[k]; if (m >= 600) return; } b.st[i] = (b.st[i] ?? 0) + n; } else if (b.sl) { for (const s of b.sl) if (s.i === i) { s.n = b.void ? Math.min(Math.max(s.n, this.cap(b)), s.n + n) : s.n + n; break; } } else if (b.q) b.q.push(i); else if (b.t === 'burner') { if (b.f !== i) { b.f = i; b.n = 0; } b.n += n; } else b.n += n;
  }
  /** Takes one item out that the test likes. Returns its number, or 0. */
  pull(b, ok, study = false) {
    if (b.r !== undefined) { if (b.r === 'study') { if (study) for (let k = 0; k < 5; k++) if (b.in[k] >= 2 && ok(PACKS[k])) { b.in[k]--; return PACKS[k]; } return 0; } if (!b.r) return 0; const R = RECIPES[b.r].out; for (let k = 0; k < R.length; k++) if (b.o[k] > 0 && ok(R[k][0])) { b.o[k]--; return R[k][0]; } return 0; }
    if (b.st) { for (const i in b.st) if (b.st[i] > 0 && ok(+i)) { if (!--b.st[i]) delete b.st[i]; return +i; } return 0; } if (b.sl) { const k0 = b.rr = ((b.rr ?? 0) + 1) % b.sl.length; for (let q = 0; q < b.sl.length; q++) { const s = b.sl[(k0 + q) % b.sl.length]; if (s.i && s.n > 0 && ok(s.i)) { s.n--; return s.i; } } return 0; }
    if (b.item && b.n >= 1 && ok(b.item)) { b.n--; return b.item; } if (b.t === 'receiver' && b.n >= 1 && ok(I.photon)) { b.n--; return I.photon; } return 0;
  }
  /** Belts leaving a hub or port take what was brought there; from a crate, anything. Set a filter on the first belt to choose. */
  draw(L) { const o = L.src, f = L.cells[0].f; if (f) return this.pull(o, (i) => i === f); return this.pull(o, o.sl ? (i) => o.sl.some((s) => s.i === i && (s.m === 'want' || s.m === 'get')) : () => true); }

  // --- one step ---
  step() {
    const g = this.g; this.tick++; if (this.tick % 15 === 0) this.turnSun(); if (this.beltsDirty) this.relink(); if (this.powerDirty) this.rewire(); if (this.tick % 6 === 0) this.power();
    for (const s of this.by.splitter) if (s.q.length && s.outs.length) this.split(s);
    for (const L of this.lines) if (this.tick % BELT_TICKS[L.tier] === 0) this.roll(L);
    for (const m of this.diggers) { m.busy = 0; if (m.n < 10 && m.rate) { m.busy = 1; m.p += m.rate / 60 * DT * m.sat * g.up.mine; if (m.p >= 1) { m.p--; m.n++; this.made[m.item]++; } } if (m.n >= 1 && m.out) { const o = m.out; if (o.line) { if (!o.line.s[o.i]) { o.line.s[o.i] = m.item; m.n--; } } else if (this.takes(o.b, m.item)) { this.put(o.b, m.item); m.n--; } } }
    for (const b of this.makers) this.make(b); for (const a of this.arms) this.swing(a);
    if (this.tick % 30 === 0) this.drones(); for (let k = this.flights.length - 1; k >= 0; k--) { const f = this.flights[k]; f.t += DT; if (f.n && f.t >= f.T) { const s = f.b.sl.find((q) => q.i === f.i); if (s) { s.n += f.n; s.inc = Math.max(0, s.inc - f.n); } f.n = 0; } if (f.t >= f.T * 2) { f.home.free++; this.flights.splice(k, 1); } }
    for (const b of this.by.cannon) this.cannon(b); for (const b of this.by.pad) this.pad(b); for (const b of this.by.receiver) if (b.mode === 'photon') { if (b.n < 20 && b.mw > 0) { b.p += b.mw / BUILD.receiver.gen / 10 * DT; if (b.p >= 1) { b.p--; b.n++; this.made[I.photon]++; } } }
    raid.step(this); if (this.tick % 300 === 0) { this.past.push([this.made.slice(), this.used.slice()]); if (this.past.length > 7) this.past.shift(); }
  }
  /** Made and used a minute, over the last minute. */
  rates() { const a = this.past[0], b = this.past.at(-1); if (!a || a === b) return null; const m = (this.past.length - 1) * 10 / 60; return { made: b[0].map((v, i) => (v - a[0][i]) / m), used: b[1].map((v, i) => (v - a[1][i]) / m) }; }
  roll(L) {
    const s = L.s, e = s.length - 1, i = s[e]; if (i) { if (L.to) { if (!L.to.s[L.slot]) { L.to.s[L.slot] = i; s[e] = 0; } } else if (L.sink && this.takes(L.sink, i)) { this.put(L.sink, i); s[e] = 0; } }
    let k = e; while (k >= 0 && s[k]) k--; L.k = k; if (k > 0) s.copyWithin(1, 0, k); if (k >= 0) s[0] = 0; if (L.src && !s[0]) s[0] = this.draw(L);
  }
  split(s) {
    for (let n = 0; n < 2 && s.q.length; n++) { const i = s.q[0]; let sent = false; for (let k = 0; k < s.outs.length && !sent; k++) { const o = s.outs[(s.rr + k) % s.outs.length]; if (s.f && (i === s.f) !== o.front && !(i === s.f && !s.outs.some((q) => q.front))) continue; if (o.line) { if (o.line.s[o.i]) continue; o.line.s[o.i] = i; } else { if (!this.takes(o.b, i)) continue; this.put(o.b, i); } s.rr = (s.rr + k + 1) % s.outs.length; sent = true; } if (!sent) return; s.q.shift(); }
  }
  make(b) {
    b.busy = 0; if (!b.r) return; const g = this.g; if (b.r === 'study') return this.study(b); const R = RECIPES[b.r];
    if (!b.run) { for (let k = 0; k < R.in.length; k++) if (b.in[k] < R.in[k][1]) return; for (let k = 0; k < R.out.length; k++) if (b.o[k] > R.out[k][1] * 2 + 2) return; for (let k = 0; k < R.in.length; k++) { b.in[k] -= R.in[k][1]; this.used[R.in[k][0]] += R.in[k][1]; } b.run = 1; }
    b.busy = 1; b.p += DT * b.sat * g.up.speed; if (b.p >= R.sec) { b.p -= R.sec; b.run = 0; for (let k = 0; k < R.out.length; k++) { b.o[k] += R.out[k][1]; this.made[R.out[k][0]] += R.out[k][1]; } this.g.count(R, b); }
  }
  study(b) { const T = this.g.topic; if (!b.run) { if (!T) return; for (const i of T.packs) if (b.in[PACKS.indexOf(i)] < 1) return; for (const i of T.packs) { b.in[PACKS.indexOf(i)]--; this.used[i]++; } b.run = 1; } b.busy = 1; b.p += DT * b.sat * this.g.up.speed; if (b.p >= 12) { b.p -= 12; b.run = 0; this.g.learn(1); } }
  swing(a) {
    if (a.ph === 0) { a.busy = 0; if ((this.tick + a.id) % 3 || a.sat <= 0) return; const S = a.src, D = a.dst; if (!S || !D) return; const f = a.f, ok = D.line ? (i) => !f || i === f : (i) => (!f || i === f) && this.takes(D.b, i); let i = 0; if (S.line) { const s = S.line.s; for (let k = 1; k >= 0 && !i; k--) { const q = s[S.i + k]; if (q && ok(q)) { i = q; s[S.i + k] = 0; } } } else i = this.pull(S.b, ok, D.b?.r === 'study'); if (!i) return; a.h = i; a.ph = 1; a.tt = 0; if (D.b?.sl) { const s = D.b.sl.find((q) => q.i === i); if (s) s.inc++; } }
    else if (a.ph === 1) { a.busy = 1; a.tt += DT * a.sat / BUILD[a.t].cyc * 2; if (a.tt >= 1) { a.tt = 1; a.ph = 2; } } if (a.ph === 2) { a.busy = 0; const D = a.dst; if (!D) return; if (D.line) { const s = D.line.s, k = s[D.i + 1] ? s[D.i] ? -1 : 0 : 1; if (k < 0) return; s[D.i + k] = a.h; } else { if (D.b.sl) { const s = D.b.sl.find((q) => q.i === a.h); if (s) s.inc = Math.max(0, s.inc - 1); } if (!this.takes(D.b, a.h)) return; this.put(D.b, a.h); } a.h = 0; a.ph = 3; a.tt = 1; }
    else if (a.ph === 3) { a.busy = 1; a.tt -= DT * a.sat / BUILD[a.t].cyc * 2; if (a.tt <= 0) { a.tt = 0; a.ph = 0; } }
  }
  power() {
    const g = this.g, dt = DT * 6; let light = 0, drawn = 0; for (const N of this.nets) {
      let need = 0; for (const b of N.uses) { const S = BUILD[b.t]; let w = S.mw * (b.busy ? 1 : .08); if (b.sl) w = S.mw * (.3 + .07 * (10 - b.free)); if (b.t === 'lamp' || b.t === 'repair') w = S.mw; if (b.t === 'shield') w = b.pool < S.pool ? S.mw * 3 : S.mw; b.draws = w; need += w; }
      let have = 0, burn = 0; for (const b of N.gens) { const S = BUILD[b.t]; b.busy = 0; if (b.t === 'wind') { b.mw = S.gen * this.def.wind; b.busy = this.def.wind; } else if (b.t === 'solar') { b.mw = S.gen * this.def.sun * Math.max(0, Math.min(1, this.light(b.c) * 2.2)); b.busy = b.mw > 0 ? 1 : 0; } else if (b.t === 'vent') { b.mw = S.gen; b.busy = 1; } else if (b.t === 'receiver') { b.seen = this.light(b.c) > -.1; b.busy = b.mw > 0 ? 1 : 0; if (b.mode === 'photon') continue; } else { b.can = b.mj > 0 || b.n > 0 ? S.gen : 0; burn += b.can; continue; } have += b.mw; }
      const free = have; let run = burn ? Math.min(1, Math.max(0, need - have) / burn) : 0; let can = 0, room = 0; for (const b of N.bats) { can += Math.min(2, b.mj / dt); room += Math.min(2, (BUILD.battery.store - b.mj) / dt); } if (burn && room > 0 && run < 1) run = Math.min(1, run + room / burn); have += burn * run;
      for (const b of N.gens) if (b.t === 'burner') { b.mw = b.can * run; b.busy = run > .02 && b.can ? 1 : 0; b.mj -= b.mw * dt; while (b.mj <= 0 && b.n > 0) { b.n--; b.mj += FUELS[b.f]; this.used[b.f]++; } if (b.mj < 0) b.mj = 0; }
      const gap = need - have; if (gap > 0 && can > 0) { const u = Math.min(1, gap / can); for (const b of N.bats) { const w = Math.min(2, b.mj / dt) * u; b.mj -= w * dt; have += w; } } else if (gap < 0 && room > 0) { const u = Math.min(1, -gap / room); for (const b of N.bats) b.mj = Math.min(BUILD.battery.store, b.mj + Math.min(2, (BUILD.battery.store - b.mj) / dt) * u * dt); }
      N.need = need; N.have = have; N.free = free; N.burn = burn; N.sat = need > 0 ? Math.min(1, have / need) : 1; N.stored = N.bats.reduce((a, b) => a + b.mj, 0); N.room = N.bats.length * BUILD.battery.store; for (const b of N.uses) b.sat = N.sat; drawn += Math.min(need, have); light += need;
    }
    this.drawn = drawn; for (const b of this.by.lamp) b.busy = b.sat > .3 ? 1 : 0; void light; void g;
  }
  drones() {
    const load = 50 * this.g.up.load, hubs = [...this.by.hub, ...this.by.port]; if (hubs.length < 2) return; const gives = []; for (const b of hubs) if (b.sat > .2) for (const s of b.sl) if (s.i && s.n > 0 && (s.m === 'give' || s.m === 'get')) gives.push([b, s]);
    const wants = []; for (const b of hubs) if (b.sat > .2) for (const w of b.sl) if (w.i && (w.m === 'want' || w.m === 'send')) { const room = this.cap(b) - w.n - w.inc; if (room >= Math.min(load, 50)) wants.push([(w.n + w.inc) / this.cap(b), b, w]); } wants.sort((p, q) => p[0] - q[0]); // the emptiest is served first
    for (let round = 0; round < 3; round++) for (const [, b, w] of wants) { const need = this.cap(b) - w.n - w.inc; if (need < Math.min(load, 50)) continue; let best = null, bd = 1e9; for (const [o, s] of gives) { if (s.i !== w.i || o === b || s.n < (w.n + w.inc < 1 ? 1 : w.n + w.inc < 10 ? 5 : Math.min(20, load)) || !(o.free > 0 || b.free > 0)) continue; const d = this.B.walk(o.c, b.c) + (s.n < load ? 30 : 0); if (d < bd) { bd = d; best = [o, s]; } } if (!best) continue; const [o, s] = best, n = Math.min(load, need, s.n), home = o.free > 0 ? o : b; home.free--; s.n -= n; w.inc += n; this.flights.push({ a: o, b, i: w.i, n, t: 0, T: 1 + this.B.walk(o.c, b.c) / 14, home }); }
  }
  cannon(b) { b.busy = 0; if (!b.n || this.light(b.c) < -.05) { b.wait = b.n ? 'sun' : ''; return; } b.wait = ''; b.busy = 1; b.p += DT * b.sat / 2; if (b.p >= 1) { b.p = 0; b.n--; this.used[I.sail]++; this.g.sphere.addSail(this.g.time, this.g.up.life); this.tell('sail', { b }); } }
  pad(b) { b.busy = 0; if (!b.n) return; if (this.g.sphere.framed) { b.wait = 'done'; return; } b.wait = ''; b.busy = 1; b.p += DT * b.sat / 12; if (b.p >= 1) { b.p = 0; b.n--; this.used[I.rocket]++; this.g.sphere.addRocket(); this.tell('launch', { b }); } }

  // --- remembering ---
  dump() {
    for (const L of this.lines) for (const b of L.cells) this.keepItems(b); const keep = ['hp', 's', 'e', 'f', 'ph', 'tt', 'h', 'r', 'p', 'run', 'in', 'o', 'n', 'st', 'q', 'shots', 'mj', 'pool', 'mode', 'busy', 'sat', 'mw', 'rr', 'void']; const fl = {}; for (const f of this.flights) { if (f.n) { const k = f.b.id + ':' + f.i; fl[k] = (fl[k] ?? 0) + f.n; } }
    const b = [...this.all.values()].map((b) => { const o = { id: b.id, t: b.t, c: b.c, d: b.d }; for (const k of keep) { const v = b[k]; if (v === undefined || v === 0 || v === null || Array.isArray(v) && !v.some(Boolean)) continue; o[k] = typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : structuredClone(v); } if (b.sl) o.sl = b.sl.map((s) => ({ i: s.i, m: s.m, n: s.n + (fl[b.id + ':' + s.i] ?? 0) })); return o; });
    return { id: this.id, next: this.next, tick: this.tick, b, g: [...this.ghosts.values()].map(({ foot, ...o }) => o), raid: raid.dump(this) };
  }
  restore(d) { this.next = d.next; this.tick = d.tick; for (const o of d.b) { const b = this.add(o.t, o.c, o.d, { ...o, keep: o.id }); for (const k in o) if (!['id', 't', 'c', 'd', 'sl', 'r'].includes(k)) b[k] = structuredClone(o[k]); if (o.sl) b.sl = o.sl.map((s) => ({ ...s, inc: 0 })); if (b.t === 'pump' || b.t === 'miner' || b.t === 'well') this.survey(b); } for (const g of d.g) { const foot = this.B.foot(g.c, g.d, BUILD[g.t].s); this.ghosts.set(g.id, { ...g, foot }); for (const a of foot) this.gat[a] = g.id; } raid.restore(this, d.raid); this.ev.length = 0; this.turnSun(); }
}
/** Can t be laid straight over an old o? */
const swaps = (t, o) => { const k = (x) => isBelt(x) || x === 'splitter' ? 1 : BUILD[x].reach ? 2 : 0; return k(t) > 0 && k(t) === k(o); };
/** Lines nearest the end of the way first, so a full belt moves all at once. */
function sortDown(lines) { const seen = new Set(), out = []; for (const L of lines) { const way = []; let a = L; while (a && !seen.has(a)) { seen.add(a); way.push(a); a = a.to; } while (way.length) out.push(way.pop()); } return out; }
export { MAKES, norm };

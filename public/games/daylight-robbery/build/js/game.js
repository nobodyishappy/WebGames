// The whole game: all worlds, your robot and its pack, research, ships, the sphere. Steps of 1/30 second, no drawing.
import { I, ITEMS, BUILD, RECIPES, MAKES, TECHS, TECH, START, KIT, WORLDS, WORLD, PACKS, SCOOP, LEVELS } from './data.js'; import { World, DT, landing } from './world.js'; import { Sphere } from './sphere.js'; import { clamp } from './math.js';
const HAND = .25; // hand work takes a quarter of a machine's time, but there is only one of you
export class Game {
  constructor({ seed = 1, level = 'normal' } = {}, d = null) {
    this.v = 1; this.seed = d?.seed ?? seed; this.level = d?.level ?? level; this.time = d?.time ?? 0; this.known = new Set(START); this.done = {}; this.up = { mine: 1, speed: 1, gun: 1, crew: 1, load: 1, life: 1, sun: 1, fly: 0, photon: 0 }; this.pack = new Float64Array(ITEMS.length); this.me = { w: 'home', p: [0, 0, 1], hp: 100, trip: null }; this.topic = null; this.got = 0; this.queue = [];
    this.hand = []; this.total = new Float64Array(ITEMS.length); this.news = []; this.short = null; this.budget = 0; this.ships = []; this.giant = { scoops: 0, sl: [{ i: I.hydrogen, m: 'send', n: 0, inc: 0 }, { i: I.deuterium, m: 'send', n: 0, inc: 0 }] }; this.sphere = new Sphere(d?.sphere); this.thieves = null; this.nextThieves = 900; this.bits = 0; this.won = d?.won ?? 0; this.seen = {}; this.tally = { raids: 0, kills: 0, lost: 0, built: 0 };
    if (d) for (const id of d.techs) this.open(TECH[id]); this.worlds = {}; for (const W of WORLDS) if (!W.gas) this.worlds[W.id] = new World(this, W.id, this.seed * 13 + W.n); const h = this.worlds.home; this.me.p = h.B.p(landing(h.B)); for (const [i, n] of KIT) this.pack[i] = n; if (d) this.restore(d);
  }
  get w() { return this.worlds[this.me.w]; }
  note(k, w, b, more) { if (k === 'raid') this.tally.raids++; if (k === 'lost') this.tally.lost++; this.news.push({ k, w: w?.id, b: b?.t, at: this.time, ...more }); if (this.news.length > 60) this.news.shift(); this.onnews?.(this.news.at(-1)); }
  gain(l) { for (const [i, n] of l) this.pack[i] += n; }
  spoils(n) { this.tally.kills++; this.bits += n; const k = Math.floor(this.bits); if (k) { this.bits -= k; this.pack[I.dust] += k; } }
  ouch(d) { const m = this.me; if (m.hp <= 0) return; m.hp -= d * .25; m.hurt = this.time; if (m.hp <= 0) { m.hp = 0; m.back = 6; this.note('down', this.w); } }
  count(R) { for (const [i, n] of R.out) this.total[i] += n; }

  // --- research ---
  open(T) { const n = this.done[T.id] = (this.done[T.id] ?? 0) + 1; for (const k of T.gives) this.known.add(k); for (const k in T.up) { if (k === 'crew' || k === 'load' || k === 'life') this.up[k] *= 2; else this.up[k] += T.up[k]; } return n; }
  can(T) { return (!this.done[T.id] || T.again) && T.req.every((r) => this.done[r]); }
  cost(T) { return Math.round(T.n * (1 + .5 * (T.again ? this.done[T.id] ?? 0 : 0))); }
  /** Chooses what the labs work on. Anything it needs first goes in front of it. */
  choose(id) { const way = []; const add = (k) => { const T = TECH[k]; if (this.done[k] && !T.again || way.includes(k)) return; for (const r of T.req) add(r); way.push(k); }; add(id); this.queue = [...way, ...this.queue.filter((k) => !way.includes(k))]; this.pick(); }
  pick() { while (this.queue.length && !this.can(TECH[this.queue[0]])) this.queue.shift(); const T = this.queue.length ? TECH[this.queue[0]] : null; if (T !== this.topic) { this.topic = T; this.got = this.half?.[T?.id] ?? 0; } }
  learn(n) { const T = this.topic; if (!T) return; this.got += n; (this.half ??= {})[T.id] = this.got; if (this.got < this.cost(T)) return; delete this.half[T.id]; this.open(T); this.topic = null; this.queue.shift(); this.note('tech', null, null, { id: T.id }); this.pick(); }

  // --- your pack and your hands ---
  /** How much of an item you can build with on this world: pack, crates, hubs and ports. */
  stock(i, w = this.w) { let n = this.pack[i]; for (const c of w.by.crate) n += c.st[i] ?? 0; for (const t of ['hub', 'port']) for (const h of w.by[t]) for (const s of h.sl) if (s.i === i) n += s.n; return n; }
  spend(i, n, w = this.w) { const a = Math.min(n, this.pack[i]); this.pack[i] -= a; n -= a; for (const c of w.by.crate) { if (!n) return; const k = Math.min(n, c.st[i] ?? 0); if (k) { c.st[i] -= k; n -= k; if (!c.st[i]) delete c.st[i]; } } for (const t of ['hub', 'port']) for (const h of w.by[t]) for (const s of h.sl) if (s.i === i && n) { const k = Math.min(n, Math.floor(s.n)); s.n -= k; n -= k; } }
  /** Works out how to make n of something by hand. Returns { use, sec } or null with .lack filled in. */
  work(i, n, w = this.w, have = null) {
    const use = {}, spare = {}, lack = {}; let sec = 0; const left = (k) => (have?.[k] ?? this.stock(k, w)) - (use[k] ?? 0);
    const need = (k, m, top) => { const s = Math.min(m, spare[k] ?? 0); if (s) { spare[k] -= s; m -= s; } if (!top) { const t = Math.min(m, Math.max(0, left(k))); if (t) { use[k] = (use[k] ?? 0) + t; m -= t; } } if (m <= 0) return; const R = MAKES[k]; if (!R || R.at === 'chem' || R.at === 'lab' || !this.known.has(R.id) || R.out.length > 1) { lack[k] = (lack[k] ?? 0) + m; return; } const runs = Math.ceil(m / R.out[0][1]); sec += runs * R.sec * HAND; for (const [q, c] of R.in) need(q, c * runs); const over = runs * R.out[0][1] - m; if (over) spare[k] = (spare[k] ?? 0) + over; };
    need(i, n, true); return { ok: !Object.keys(lack).length, use, spare, sec, lack };
  }
  craft(i, n, auto = false) { const p = this.work(i, n); if (!p.ok) return p; for (const k in p.use) this.spend(+k, p.use[k]); this.hand.push({ i, n, t: 0, T: Math.max(.2, p.sec), spare: p.spare, use: p.use, auto }); return p; }
  uncraft(k) { const h = this.hand.splice(k, 1)[0]; if (h) for (const i in h.use) this.pack[i] += h.use[i]; }
  /** One lump of ore, dug by hand. */
  dig(c) { const w = this.w, o = w.ore[c]; if (!o || o === 255 || o === I.oil) return 0; this.pack[o]++; this.total[o]++; return o; }
  /** The crew: puts up what is planned near you. */
  crew(dt) {
    const w = this.w, m = this.me; if (m.trip || m.hp <= 0) return; this.budget = Math.min(3, this.budget + dt * 5 * this.up.crew); this.short = null; if (!w.ghosts.size) return; if (this.budget < 1) return; const reach = this.reach, P = w.B.pos, R = w.B.R, cant = {}, lack = {};
    for (const g of w.ghosts.values()) {
      if (this.budget < 1) break; const x = P[g.c * 3] - m.p[0], y = P[g.c * 3 + 1] - m.p[1], z = P[g.c * 3 + 2] - m.p[2]; if (Math.sqrt(x * x + y * y + z * z) * R > reach) continue; if (!g.free && cant[g.t]) continue;
      if (g.free) { if (w.moths.some((q) => q.raid)) continue; this.budget -= 4; w.raise(g); return; }
      const cost = BUILD[g.t].cost; let ok = true; for (const [i, n] of cost) { const h = this.stock(i, w); if (h < n) { ok = false; lack[i] = Math.max(lack[i] ?? 0, n - h); } } if (!ok) { cant[g.t] = 1; continue; }
      const b = w.raise(g); if (b) { for (const [i, n] of cost) this.spend(i, n, w); this.tally.built++; this.seen[b.t] = (this.seen[b.t] ?? 0) + 1; w.tell('crew', { b }); } this.budget -= 1;
    }
    if (Object.keys(lack).length) { this.short = lack; if (!this.hand.length) for (const i in lack) { if (this.craft(+i, Math.max(lack[i], 1), true).ok) break; } }
  }
  get reach() { return 26 + 7 * Math.log2(this.up.crew); }

  // --- going places ---
  travel(id) { const m = this.me; if (!this.up.fly || m.trip || id === m.w || WORLD[id].gas || m.hp <= 0) return false; m.trip = { from: m.w, to: id, t: 0, T: 7 + 4 * Math.abs(WORLD[id].orbit - WORLD[m.w].orbit) }; return true; }
  scoop() { if (!this.known.has('scoop')) return false; if (SCOOP.some(([i, n]) => this.stock(i) < n)) return false; for (const [i, n] of SCOOP) this.spend(i, n); this.giant.scoops++; this.note('scoop'); return true; }
  freight() {
    const ends = [{ b: this.giant, w: 'giant' }]; for (const id in this.worlds) for (const b of this.worlds[id].by.port) if (b.sat > .2) ends.push({ b, w: id }); if (ends.length < 2) return; const load = 200 * this.up.load;
    for (const E of ends) { if (E.w === 'giant') continue; for (const s of E.b.sl) { if (!s.i || s.m !== 'get' || E.b.free < 1) continue; const need = 1000 - s.n - s.inc; if (need < Math.min(200, load)) continue; let best = null, bn = s.n + s.inc < 1 ? 20 : Math.min(60, load); for (const F of ends) if (F.w !== E.w) for (const q of F.b.sl) if (q.i === s.i && q.m === 'send' && q.n >= bn) { bn = q.n + 1; best = [F, q]; } if (!best) continue; const [F, q] = best, n = Math.min(load, need, Math.floor(q.n)); q.n -= n; s.inc += n; E.b.free--; this.ships.push({ from: F.w, to: E.w, a: F.b.id ?? 0, b: E.b.id, i: s.i, n, t: 0, T: 14 + 9 * Math.abs(WORLD[F.w].orbit - WORLD[E.w].orbit) }); } }
  }
  step() {
    this.time += DT; const tick = this.tick = Math.round(this.time / DT); const all = Object.values(this.worlds), m = this.me; for (const w of all) if (w.all.size || w.moths.length || w.id === m.w) w.step(); else if (tick % 30 === 0) { w.tick += 30; w.turnSun(); }
    this.crew(DT); const h = this.hand[0]; if (h && (h.t += DT) >= h.T) { this.hand.shift(); this.pack[h.i] += h.n; for (const k in h.spare) this.pack[k] += h.spare[k]; this.total[h.i] += h.n; }
    if (m.trip && (m.trip.t += DT) >= m.trip.T) { m.w = m.trip.to; m.trip = null; m.p = this.w.B.p(this.beacon(this.w)); this.note('land', this.w); this.seen['at_' + m.w] = 1; } if (m.hp <= 0) { if ((m.back -= DT) <= 0) { m.hp = 100; m.p = this.w.B.p(this.beacon(this.w)); this.note('back', this.w); } } else if (m.hp < 100 && this.time - (m.hurt ?? 0) > 5) m.hp = Math.min(100, m.hp + 8 * DT);
    for (let k = this.ships.length - 1; k >= 0; k--) { const s = this.ships[k]; s.t += DT; const b = this.worlds[s.to].all.get(s.b); if (s.n && s.t >= s.T) { const q = b?.sl?.find((x) => x.i === s.i); if (q) { q.n += s.n; q.inc = Math.max(0, q.inc - s.n); this.seen.freight = (this.seen.freight ?? 0) + s.n; } s.n = 0; } if (s.t >= s.T * 2) { if (b?.sl) b.free++; this.ships.splice(k, 1); } }
    if (tick % 30 === 0) { this.freight(); const k = this.giant.scoops; if (k) { const [a, b] = this.giant.sl; a.n = Math.min(4000, a.n + k * .5); b.n = Math.min(4000, b.n + k * .25); } this.beam(); this.orbit(); } this.sphere.step(this.time, DT); if (!this.won && this.sphere.done) { this.won = this.time; this.note('won'); }
  }
  /** Shares the sphere's power among the receivers that can see it. */
  beam() { const l = []; for (const id in this.worlds) for (const b of this.worlds[id].by.receiver) { if (this.worlds[id].light(b.c) > -.1) l.push(b); else b.mw = 0; } this.mw = this.sphere.mw(this.up.sun); const each = l.length ? Math.min(BUILD.receiver.gen, this.mw / l.length) : 0; for (const b of l) b.mw = each; this.beamed = each * l.length; }
  /** Thieves: orbital moths that carry off loose sails. Missile racks anywhere shoot at them. */
  orbit() {
    const L = LEVELS[this.level]; if (!L.raid) return; const S = this.sphere; if (!this.thieves) { if (S.loose > 250) { if ((this.nextThieves -= 1) <= 0) { this.thieves = { n: Math.round((6 + S.part * 50 + S.loose / 120) * L.raid), t: 0, took: 0 }; this.thieves.max = this.thieves.n; this.note('thieves'); } } return; }
    const T = this.thieves; T.t++; if (T.t > 20) { const k = Math.min(S.loose, Math.ceil(T.n * .12)); S.take(k); T.took += k; } if (T.t % 2 === 0) for (const id in this.worlds) { const w = this.worlds[id]; for (const b of w.by.rack) if (b.sat > .3 && (b.shots || b.n) && T.n > 0) { if (!b.shots) { b.n--; b.shots = 1; w.used[I.missile]++; } b.shots--; T.n--; b.busy = 1; this.spoils(1); w.tell('lob', { b, t: 'up' }); } } if (T.n <= 0 || T.t > 130 || S.loose < 20) { this.note(T.n <= 0 ? 'chased' : 'robbed', null, null, { n: T.took }); this.thieves = null; this.nextThieves = 1000; }
  }
  /** Where you land or wake up: by your base if there is one. */
  beacon(w) { const c = landing(w.B); if (!w.all.size) return c; for (const r of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) for (let d = 0; d < 4; d++) { const a = w.B.go(c, d, r)[0]; if (!w.at[a] && w.kind[a] === 0) return a; } return c; }

  // --- remembering ---
  dump() { const m = { ...this.me, p: [...this.me.p] }; return { v: 1, seed: this.seed, level: this.level, time: this.time, techs: Object.entries(this.done).flatMap(([k, n]) => Array(n).fill(k)), got: this.got, half: { ...this.half }, queue: [...this.queue], pack: [...this.pack], total: [...this.total], me: m, hand: structuredClone(this.hand), giant: structuredClone(this.giant), ships: this.ships.filter((s) => s.n).map((s) => ({ ...s })), sphere: this.sphere.dump(), worlds: Object.values(this.worlds).filter((w) => w.all.size || w.ghosts.size || w.raids || w.id === 'home').map((w) => w.dump()), won: this.won, seen: { ...this.seen }, tally: { ...this.tally }, nextThieves: this.nextThieves, goal: this.goal ?? 0, clock: Math.round(this.time) }; }
  restore(d) { for (let i = 0; i < d.pack.length; i++) { this.pack[i] = d.pack[i]; this.total[i] = d.total[i]; } Object.assign(this.me, d.me); this.half = { ...d.half }; this.queue = [...d.queue]; this.topic = null; this.pick(); this.got = d.got; this.hand = structuredClone(d.hand); this.giant = structuredClone(d.giant); this.seen = { ...d.seen }; this.tally = { ...d.tally }; this.nextThieves = d.nextThieves; this.goal = d.goal; for (const w of d.worlds) this.worlds[w.id].restore(w); for (const s of d.ships) { const q = this.worlds[s.to].all.get(s.b)?.sl?.find((x) => x.i === s.i); if (q) { q.n += s.n; } } void clamp; void RECIPES; void TECHS; void PACKS; }
}

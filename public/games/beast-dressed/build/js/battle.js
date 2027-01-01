// The battle itself: no drawing, no sound, no randomness that isn't seeded. Everything worth showing is pushed to `events`.
import { WHO, FORMS, FOES, TRUE, readWave, nightWave } from './data.js';
import { GEAR } from './gear.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const RANK_COST = [0, 15, 30, 50], MAX_RANK = 4, BULBS = 10;

/** What a monster amounts to with its level, rank in this battle, and clothes. gear: {hat, hand, body}; bag: item -> times found. */
export function stats(who, level = 1, gear = {}, bag = {}, rank = 1) {
  const w = WHO[who], body = gear.body && GEAR[gear.body], form = body?.relic ? FORMS[gear.body] : null, as = form && TRUE[who] === gear.body, lv = 1 + .08 * (level - 1);
  const s = { who, hp: w.hp * lv * (1 + .3 * (rank - 1)), atk: w.atk * lv * (1 + .35 * (rank - 1)), every: w.every, reach: w.reach, armour: w.armour * lv, block: w.block, kind: w.kind, missile: w.missile, targets: 1, slow: w.slow ?? 0, burn: w.burn ?? 0, purse: w.purse ?? 0, thorns: w.thorns ?? 0, mend: (w.mend ?? 0) * lv * (1 + .3 * (rank - 1)), anti: w.anti ?? 1, crit: 0, stun: 0, splash: 0, chain: 0, pierce: 1, regen: 0, aura: 0, charge: 1, ward: 0, shove: 0, cost: w.cost, form: form ? gear.body : null, as, need: form?.need ?? 0 };
  if (form) { s.hp *= form.hp; s.atk *= form.atk; s.every *= form.every; s.reach += form.reach; s.armour += (form.armour ?? 0) * (1 + level * .12); s.block += form.block ?? 0; s.kind = form.kind; s.missile = form.missile; s.targets = form.targets ?? 1; s.slow = Math.max(s.slow, form.slow ?? 0); s.burn = Math.max(s.burn, form.burn ?? 0); s.splash = form.splash ?? 0; s.tall = form.tall; s.reap = form.reap ?? 0; if (form.ghost) s.block = 0; if (s.kind === 'melee' || s.kind === 'slam') s.reach = Math.max(1.25 + form.reach, Math.min(s.reach, 2.2)); if (as) { s.hp *= 1.25; s.atk *= 1.25; } }
  let hp = 0, atk = 0, speed = 0; for (const slot of ['hat', 'hand', 'body']) { const g = gear[slot] && GEAR[gear[slot]]; if (!g) continue; const k = 1 + .25 * (Math.min(5, bag[gear[slot]] ?? 1) - 1), up = (v) => (v > 0 ? v * k : v ?? 0); hp += up(g.hp); atk += up(g.atk); speed += up(g.speed); s.armour += up(g.armour) * (1 + level * .1); s.reach += g.range ? g.range * (1 + (k - 1) * .4) : 0; s.block += g.block && !form?.ghost ? g.block : 0; s.crit += up(g.crit) / 100; s.charge += up(g.charge) / 100; s.regen += up(g.regen); s.aura += up(g.aura); s.purse += g.purse ?? 0; s.ward = Math.max(s.ward, g.ward ?? 0); s.shove = Math.max(s.shove, up(g.shove) / 100);
    if (g.kind) { const base = g.reach + (form ? form.reach * .6 : 0) + (['shot', 'bolt'].includes(g.kind) ? Math.max(0, w.reach - 2) * .5 : 0); s.kind = g.kind; s.missile = g.missile; s.reach = s.reach - (form ? Math.max(1.25 + form.reach, w.reach + form.reach) : w.reach) * 1 + base; if (s.reach < base) s.reach = base; s.targets = Math.max(g.targets ?? 1, s.targets); s.stun = g.stun ?? 0; s.slow = Math.max(s.slow, g.slow ?? 0); s.splash = Math.max(s.splash, g.splash ?? 0); s.chain = g.chain ?? 0; s.pierce = g.pierce ?? 1; } }
  s.hp = Math.round(s.hp * (1 + hp / 100)); s.atk *= 1 + atk / 100; s.every = Math.max(.18, s.every / Math.max(.3, 1 + speed / 100)); s.reach = Math.round(s.reach * 100) / 100; return s;
}
/** Turns a stage's map into tiles and roads. */
export function readMap(stage) {
  const rows = stage.map, w = rows[0].length, h = rows.length, at = (x, z) => rows[z]?.[x] ?? ' ', road = (x, z) => '#SZL'.includes(at(x, z)), gates = [], tiles = []; let lamp;
  for (let z = 0; z < h; z++) { if (rows[z].length !== w) throw new Error(stage.id + ' row ' + z); for (let x = 0; x < w; x++) { const c = at(x, z); if (c === 'S') gates[0] = [x, z]; if (c === 'Z') gates[1] = [x, z]; if (c === 'L') lamp = [x, z]; tiles.push({ x, z, c, road: road(x, z), free: c === '#' || c === '.' }); } }
  const paths = gates.map((g) => { const from = new Map([[g.join(), null]]), q = [g]; while (q.length) { const [x, z] = q.shift(); if (x === lamp[0] && z === lamp[1]) break; for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const k = [x + a, z + b]; if (road(...k) && !from.has(k.join()) && !'SZ'.includes(at(...k))) { from.set(k.join(), [x, z]); q.push(k); } } } const p = []; for (let c = lamp; c; c = from.get(c.join())) p.unshift(c); if (p.length < 5) throw new Error(stage.id + ': no way to the lamp'); return p; });
  return { w, h, tiles, tile: (x, z) => (x >= 0 && z >= 0 && x < w && z < h ? tiles[z * w + x] : null), gates, lamp, paths };
}
export class Battle {
  /** team: [{who, level, gear}], bag: item -> times found */
  constructor({ stage, team, bag = {}, extra = 0, night = false, seed = 1 }) {
    Object.assign(this, { stage, bag: { ...bag }, night, map: readMap(stage), sparks: stage.start + extra, bulbs: BULBS, wave: 0, time: 0, rest: null, foes: [], shots: [], events: [], spawns: [], over: null, found: [], kills: 0, id: 0, q: seed * 7919 + 11, fires: [] });
    this.waves = night ? Infinity : stage.waves.length; this.units = team.map((t) => ({ who: t.who, level: t.level, gear: { ...t.gear }, rank: 1, on: false, x: 0, z: 0, hp: 0, down: 0, charge: 0, cd: 0, swing: null, shocked: {}, buff: {}, face: 0, lives: WHO[t.who].again ?? 0, fights: 0 })); for (const u of this.units) this.refresh(u);
  }
  rnd() { return (this.q = this.q * 16807 % 2147483647) / 2147483647; }
  say(k, o = {}) { this.events.push({ k, ...o }); }
  get running() { return this.rest === null && this.wave > 0; }
  refresh(u) { const before = u.s?.hp, f = before ? u.hp / before : 1; u.s = stats(u.who, u.level, u.gear, this.bag, u.rank); if (u.on) u.hp = Math.max(1, u.s.hp * f); }
  // ---------- what the player does ----------
  cost(u) { return u.s.cost; }
  canPlace(u, x, z) { const t = this.map.tile(x, z); return !!t?.free && !this.units.some((o) => o.on && o !== u && o.x === x && o.z === z); }
  place(u, x, z) { if (u.on || u.down > 0 || this.sparks < this.cost(u) || !this.canPlace(u, x, z)) return false; this.sparks -= this.cost(u); Object.assign(u, { on: true, x, z, hp: u.s.hp, cd: .3, swing: null, buff: {}, lives: WHO[u.who].again ?? 0, stun: 0 }); u.road = this.map.paths.map((p) => p.findIndex(([a, b]) => a === x && b === z)); const t = this.nearestRoad(x, z); u.face = Math.atan2(t[0] - x, t[1] - z); this.say('place', { u }); return true; }
  nearestRoad(x, z) { let b = null, m = 9e9; for (const p of this.map.paths) p.forEach(([a, c], i) => { const on = a === x && c === z, n = on ? p[Math.max(0, i - 1)] : [a, c], d = on ? -1 : Math.hypot(a - x, c - z) - i * .001; if (d < m) { m = d; b = n; } }); return b; }
  recall(u) { if (!u.on) return false; u.on = false; u.down = 6; this.sparks += Math.round(this.cost(u) * (u.hp / u.s.hp > .5 ? 1 : .5)); this.free(u); this.say('recall', { u }); return true; }
  rankCost(u) { return u.rank >= MAX_RANK ? Infinity : RANK_COST[u.rank]; }
  grow(u) { const c = this.rankCost(u); if (!u.on || this.sparks < c) return false; this.sparks -= c; u.rank++; this.refresh(u); u.hp = Math.min(u.s.hp, u.hp + u.s.hp * .3); this.say('grow', { u }); return true; }
  owner(item) { return this.units.find((u) => Object.values(u.gear).includes(item)); }
  /** Dress a monster. Taking something off another monster is fine. Returns 'form' if its shape changed. */
  wear(u, slot, item) {
    const was = u.s.form; if (item) { const o = this.owner(item); if (o && o !== u) { const had = o.s.form; o.gear[slot] = null; this.refresh(o); this.say(had !== o.s.form ? 'reform' : 'dress', { u: o, form: o.s.form, was: had, quiet: true }); } } u.gear[slot] = item; this.refresh(u); if (u.s.form !== was) { u.charge = 0; u.swing = null; if (u.on && u.s.form && !u.shocked[u.s.form]) { u.shocked[u.s.form] = 1; u.hp = u.s.hp; for (const f of this.foes) if (dist(f, u) < 2) { this.hurt(f, 30 * this.stage.power, u); f.stun = Math.max(f.stun, 1.6); } } if (u.on && u.s.block === 0) this.free(u); this.say('reform', { u, form: u.s.form, was }); return 'form'; } this.say('dress', { u, item }); return 'dress';
  }
  ready(u) { return u.on && u.s.form && u.charge >= u.s.need && !u.stun; }
  skill(u) {
    if (!this.ready(u)) return false; u.charge = 0; const f = u.s.form, near = (r) => this.foes.filter((o) => o.hp > 0 && dist(o, u) <= r); this.say('skill', { u, form: f });
    if (f === 'plate') { u.buff.safe = 6; for (const o of near(2)) { this.hurt(o, u.s.atk * 1.5, u); this.push(o, .9); o.stun = Math.max(o.stun, 1.2); } }
    if (f === 'thimble') for (const o of near(u.s.reach + .8)) { this.hurt(o, u.s.atk * 2, u); o.stun = Math.max(o.stun, o.def.boss ? 2 : 4); o.web = 4; }
    if (f === 'collar') u.leap = { n: 10, t: 0 };
    if (f === 'belt') for (const o of near(2.6)) { if (o.def.fly) continue; this.hurt(o, u.s.atk * 3, u); o.stun = Math.max(o.stun, o.def.boss ? 1.2 : 2.2); }
    if (f === 'shroud') for (const o of near(u.s.reach + .9)) { this.hurt(o, o.hp < o.max * .4 && !o.def.boss ? o.hp + 99 : u.s.atk * 4, u, { true: 1 }); }
    if (f === 'wishbone') { const p = this.map.paths; this.fires.push({ t: 4, atk: u.s.atk * .9, u, tick: 0 }); this.say('sweep', { u, paths: p }); }
    return true;
  }
  /** Start the next wave. Calling it early pays a little. */
  next() { if (this.running || this.over || this.wave >= this.waves) return false; if (this.rest > 0 && this.wave) { const b = Math.ceil(this.rest * .6); this.sparks += b; this.say('early', { n: b }); } this.wave++; this.rest = null; const two = this.map.gates.length > 1, s = this.night ? nightWave(this.wave) : this.stage.waves[this.wave - 1]; for (const g of readWave(s)) for (let i = 0; i < g.n; i++) this.spawns.push({ t: this.time + g.at + i * g.gap, kind: g.kind, gate: two ? (this.night && g.gate === 0 && i % 2 && this.wave > 6 ? 1 : g.gate) : 0 }); this.spawns.sort((a, b) => a.t - b.t); this.say('wave', { n: this.wave, boss: s.includes('boss.') }); return true; }
  // ---------- the clock ----------
  get hard() { return this.night ? this.stage.power * 1.13 ** (this.wave - 1) : this.stage.power * (1 + .05 * (this.wave - 1)); }
  spawn(kind, gate, d = 0, k = 1) { const def = FOES[kind], hp = def.hp * this.hard * k, f = { id: ++this.id, kind, def, gate, path: this.map.paths[gate], d, hp, max: hp, atk: def.atk * this.stage.bite * (this.night ? 1.07 ** (this.wave - 1) : 1 + .03 * (this.wave - 1)), lane: (this.rnd() - .5) * (def.boss ? 0 : .42), stun: 0, slow: 0, slowT: 0, burn: 0, burnT: 0, cd: def.every * .5, act: def.each ?? 0, swing: null, hold: null, x: 0, z: 0, yaw: 0, fast: 0 }; this.seat(f); this.foes.push(f); this.say('spawn', { f }); return f; }
  seat(f) { const p = f.path, i = clamp(Math.floor(f.d), 0, p.length - 2), t = f.d - i, a = p[i], b = p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], e = p[i + 2] ?? [b[0] + dx, b[1] + dz], c = p[i - 1] ?? [a[0] - dx, a[1] - dz]; // cut corners a little so that crowds flow round them
    const q = (u) => { const s = clamp(u, 0, 1); return [a[0] + dx * s, a[1] + dz * s]; }; let [x, z] = q(t), yx = dx, yz = dz; if (t > .7) { const k = (t - .7) / .6, nx = e[0] - b[0], nz = e[1] - b[1]; yx = dx * (1 - k) + nx * k; yz = dz * (1 - k) + nz * k; } else if (t < .3) { const k = (.3 - t) / .6, nx = a[0] - c[0], nz = a[1] - c[1]; yx = dx * (1 - k) + nx * k; yz = dz * (1 - k) + nz * k; } const l = Math.hypot(yx, yz) || 1; f.x = x + yz / l * f.lane; f.z = z - yx / l * f.lane; f.yaw = Math.atan2(yx, yz); }
  free(u) { for (const f of this.foes) if (f.hold === u) f.hold = null; }
  push(f, by) { if (f.def.boss) by *= .25; f.d = Math.max(0, f.d - by); f.hold = null; this.seat(f); }
  hurt(f, n, by, { true: pure, dot } = {}) {
    if (f.hp <= 0) return; if (!pure) n = Math.max(n * .2, n - (f.def.armour ?? 0) * this.hard ** .7); if (f.faded) n *= .35; const crit = !dot && by?.s && this.rnd() < by.s.crit; if (crit) n *= 2; if (by?.s && f.def.fly) n *= by.s.anti; f.hp -= n; if (by?.s && !dot) by.fights += n; this.say('hit', { f, n, crit, dot, by });
    if (f.hp > 0 && by?.s?.reap && f.hp < f.max * by.s.reap && !f.def.boss) { f.hp = 0; this.say('reap', { f }); } if (f.hp <= 0) this.die(f, by);
  }
  die(f, by) { f.hp = 0; f.gone = true; this.kills++; let pay = f.def.pay; if (by?.s && this.rnd() < by.s.purse) { pay++; this.say('purse', { u: by, f }); } if (by?.s?.purse >= 1) pay++; this.sparks += pay; if (f.def.split) for (let i = 0; i < f.def.split; i++) { const c = this.spawn('scuttle', f.gate, Math.max(0, f.d - .15 * i), .8); c.stun = .35; } this.say('die', { f, by, pay }); if (f.def.boss) { this.say('boss', { f }); } }
  wound(u, n, f) { if (!u.on || u.hp <= 0) return; if (u.buff.safe > 0) { this.say('safe', { u }); return; } n = Math.max(n * .15, n - u.s.armour); u.hp -= n; this.say('ouch', { u, n }); if (u.s.thorns && f && !f.def.spit) this.hurt(f, n * u.s.thorns + u.s.atk * .3, u, { dot: 1 }); if (u.s.shove && f && f.hp > 0 && this.rnd() < u.s.shove) this.push(f, .8); if (u.hp <= 0) { if (u.lives > 0) { u.lives--; u.hp = u.s.hp * .5; this.say('again', { u }); return; } u.hp = 0; u.on = false; u.down = 12; u.charge = 0; this.free(u); this.say('fall', { u }); } }
  hit(u, f, k = 1) { const s = u.s; if (f.hp <= 0) return; this.hurt(f, s.atk * k * (1 + this.cheer(u)), u); if (f.hp <= 0) return; if (s.slow) { f.slow = Math.max(f.slowT > 0 ? f.slow : 0, s.slow * (f.def.boss ? .5 : 1)); f.slowT = 1.8; } if (s.burn) { f.burn = Math.max(f.burnT > 0 ? f.burn : 0, s.atk * s.burn); f.burnT = 3; f.burner = u; } if (s.stun && this.rnd() < s.stun) { f.stun = Math.max(f.stun, f.def.boss ? .4 : 1.1); this.say('dazed', { f }); } }
  cheer(u) { let a = 0; for (const o of this.units) if (o.on && o !== u && o.s.aura && dist(o, u) <= 2.3) a = Math.max(a, o.s.aura / 100); return a; }
  sees(u, f) { return f.hp > 0 && f.d > .15 && (!f.def.fly || u.s.tall || !['melee', 'slam'].includes(u.s.kind)) && dist(u, f) <= u.s.reach + (f.def.boss ? .25 : 0); }
  strike(u) { // the blow lands
    const s = u.s, T = u.swing.at, t = T && T.hp > 0 ? T : this.aim(u)[0]; if (!t) return; if (s.kind === 'melee') { for (const f of this.aim(u).slice(0, s.targets)) { this.hit(u, f); if (s.splash) for (const o of this.foes) if (o !== f && o.hp > 0 && dist(o, f) < s.splash * .7) this.hit(u, o, .5); } }
    else if (s.kind === 'slam') { this.say('slam', { u, x: t.x, z: t.z, r: s.splash }); for (const o of [...this.foes]) if (o.hp > 0 && (!o.def.fly || s.tall) && dist(o, t) <= s.splash) this.hit(u, o); }
    else if (s.kind === 'breath') { const a = Math.atan2(t.x - u.x, t.z - u.z), L = s.reach + .5; this.say('breath', { u, a, L }); for (const o of [...this.foes]) { if (o.hp <= 0) continue; const dx = o.x - u.x, dz = o.z - u.z, al = dx * Math.sin(a) + dz * Math.cos(a), ac = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); if (al > -.2 && al < L && ac < .28 + al * .14) this.hit(u, o); } }
    else if (s.kind === 'bolt') { let from = u, list = [t], cur = t; for (let i = 0; i < s.chain; i++) { const n = this.foes.filter((f) => f.hp > 0 && !list.includes(f) && dist(f, cur) < 1.7).sort((a, b) => dist(a, cur) - dist(b, cur))[0]; if (!n) break; list.push(n); cur = n; } this.say('bolt', { u, to: list.map((f) => ({ x: f.x, z: f.z, f })), beam: !s.chain }); list.forEach((f, i) => this.hit(u, f, i ? .7 : 1)); from = null; }
    else { const o = { u, s, t, kind: s.missile ?? 'ember', x: u.x, z: u.z, tx: t.x, tz: t.z, left: s.pierce, hit: new Set(), life: 1.6 }; this.shots.push(o); this.say('shoot', { u, o }); }
  }
  aim(u) { const l = this.foes.filter((f) => this.sees(u, f)); return l.sort((a, b) => (b.hold === u) - (a.hold === u) || (b.path.length - a.path.length ? (a.path.length - a.d) - (b.path.length - b.d) : b.d - a.d)); }
  step(dt) {
    if (this.over) return; this.time += dt; const { foes, units } = this;
    if (this.rest !== null && this.wave) { this.rest -= dt; if (this.rest <= 0) this.next(); } if (this.running) this.sparks += dt * .55;
    while (this.spawns.length && this.spawns[0].t <= this.time) { const s = this.spawns.shift(); this.spawn(s.kind, s.gate); }
    for (const u of units) {
      if (!u.on) { if (u.down > 0) { u.down = Math.max(0, u.down - dt); if (!u.down) this.say('back', { u }); } continue; }
      const s = u.s; if (u.stun > 0) { u.stun -= dt; continue; } u.stun = 0; if (u.buff.safe > 0) u.buff.safe -= dt; if (s.regen && u.hp < s.hp) u.hp = Math.min(s.hp, u.hp + s.hp * s.regen / 100 * dt); if (!this.running && u.hp < s.hp) u.hp = Math.min(s.hp, u.hp + s.hp * .12 * dt); if (s.mend) for (const o of units) if (o.on && dist(o, u) <= 2.05 && o.hp < o.s.hp) o.hp = Math.min(o.s.hp, o.hp + s.mend * (o === u ? .5 : 1) * dt); if (s.form && this.running && foes.length) { const was = u.charge; u.charge = Math.min(s.need, u.charge + dt * s.charge); if (was < s.need && u.charge >= s.need) this.say('ready', { u }); }
      if (u.leap) { u.leap.t -= dt; if (u.leap.t <= 0) { u.leap.t = .13; const t = foes.filter((f) => f.hp > 0 && dist(f, u) < 4.5).sort((a, b) => b.d - a.d)[u.leap.n % 3] ?? foes.filter((f) => f.hp > 0 && dist(f, u) < 4.5)[0]; if (t) { this.say('leap', { u, x: t.x, z: t.z }); this.hit(u, t, 1.8); } if (--u.leap.n <= 0) { u.leap = null; this.say('landed', { u }); } } continue; }
      u.cd -= dt; if (u.swing) { const w = u.swing; w.t += dt; if (!w.done && w.t >= w.dur * .5) { w.done = true; this.strike(u); } if (w.t >= w.dur) u.swing = null; }
      if (u.cd <= 0 && !u.swing) { const t = this.aim(u)[0]; if (t) { u.cd = s.every; u.swing = { t: 0, dur: Math.min(.5, s.every * .9), at: t }; u.face = Math.atan2(t.x - u.x, t.z - u.z); } }
    }
    for (const f of foes) {
      if (f.hp <= 0) continue; const D = f.def; if (f.slowT > 0) f.slowT -= dt; if (f.web > 0) f.web -= dt; if (f.fast > 0) f.fast -= dt; if (f.burnT > 0) { f.burnT -= dt; f.tick = (f.tick ?? 0) + dt; if (f.tick > .5) { f.tick = 0; this.hurt(f, f.burn * .5, f.burner, { true: 1, dot: 1 }); if (f.hp <= 0) continue; } } if (f.stun > 0) { f.stun -= dt; f.swing = null; continue; }
      if (f.hold && (!f.hold.on || f.hold.s.block === 0)) f.hold = null;
      if (D.act) { f.act -= dt; if (f.act <= 0 && f.d > 1) { f.act = D.each; this.trick(f); } } if (f.faded > 0) { f.faded -= dt; if (f.faded <= 0) f.faded = 0; }
      if (D.heal) { f.mendT = (f.mendT ?? 1.2) - dt; if (f.mendT <= 0) { f.mendT = 2.2; const l = foes.filter((o) => o !== f && o.hp > 0 && o.hp < o.max && dist(o, f) < 2.2); if (l.length) { for (const o of l) o.hp = Math.min(o.max, o.hp + o.max * D.heal * (o.def.boss ? .2 : 1)); this.say('mend', { f, l }); } } }
      f.cd -= dt; if (f.swing) { const w = f.swing; w.t += dt; if (!w.done && w.t >= w.dur * .5) { w.done = true; const u = w.at; if (u.on) { if (D.spit) { this.say('spit', { f, u }); this.shots.push({ foe: f, t: u, kind: 'spit', x: f.x, z: f.z, tx: u.x, tz: u.z, life: 2, atk: f.atk }); } else this.wound(u, f.atk, f); } } if (w.t >= w.dur) f.swing = null; }
      if (f.cd <= 0 && !f.swing && f.atk) { const u = f.hold ?? (D.spit ? units.filter((o) => o.on && dist(o, f) < D.spit).sort((a, b) => dist(a, f) - dist(b, f))[0] : null); if (u) { f.cd = D.every; f.swing = { t: 0, dur: Math.min(.6, D.every * .8), at: u }; } }
      if (!f.hold) {
        const v = D.speed * (f.slowT > 0 ? 1 - f.slow : 1) * (f.fast > 0 ? 1.45 : 1) * (D.spit && f.swing ? .2 : 1), nd = f.d + v * dt;
        if (!D.fly && !D.slip && !f.faded) for (const u of units) { if (!u.on || !u.s.block) continue; const at = u.road[f.gate]; if (at < 0) continue; const gap = D.boss ? .75 : .5; if (f.d <= at - gap + .25 && nd >= at - gap) { let held = 0; for (const o of foes) if (o.hold === u && o.hp > 0) held += o.def.weight; if (held < u.s.block) { f.hold = u; f.d = Math.max(f.d, at - gap - .1 * held); break; } } }
        if (!f.hold) f.d = nd; this.seat(f);
        if (f.d >= f.path.length - 1.05) { f.hp = 0; f.gone = true; const n = Math.min(this.bulbs, D.bite); this.bulbs -= n; this.say('leak', { f, n }); if (this.bulbs <= 0) { this.over = 'lost'; this.say('lost'); return; } }
      } else f.yaw = Math.atan2(f.hold.x - f.x, f.hold.z - f.z);
    }
    for (const o of this.shots) { o.life -= dt; const t = o.t, alive = o.foe ? t.on : t.hp > 0; if (alive && !o.flown) { o.tx = t.x; o.tz = t.z; } const dx = o.tx - o.x, dz = o.tz - o.z, l = Math.hypot(dx, dz), v = (o.foe ? 4.2 : o.kind === 'moon' ? 11 : 7.5) * dt; if (o.flown) { o.x += o.vx * v; o.z += o.vz * v; for (const f of foes) if (f.hp > 0 && !o.hit.has(f) && dist(f, o) < .35) { o.hit.add(f); this.hit(o.u, f, .8); if (--o.left <= 0) { o.life = 0; break; } } continue; }
      if (l > v) { o.x += dx / l * v; o.z += dz / l * v; continue; } o.x = o.tx; o.z = o.tz; if (o.foe) { if (alive) { if (t.s.ward && this.rnd() * 100 < t.s.ward) this.say('ward', { u: t }); else this.wound(t, o.atk, o.foe); } o.life = 0; } else { if (alive) { const all = o.s.splash ? foes.filter((f) => f.hp > 0 && dist(f, t) < o.s.splash * .8) : [t]; for (const f of all) this.hit(o.u, f, f === t ? 1 : .6); o.hit.add(t); } if (o.left > 1 && l > 0) { o.left--; o.flown = true; o.vx = dx / l; o.vz = dz / l; o.life = .22; } else o.life = 0; } this.say('land', { o }); }
    this.shots = this.shots.filter((o) => o.life > 0);
    for (const r of this.fires) { r.t -= dt; r.tick -= dt; if (r.tick <= 0) { r.tick = .5; for (const f of foes) if (f.hp > 0) this.hurt(f, r.atk, r.u, { dot: 1 }); } } this.fires = this.fires.filter((r) => r.t > 0);
    this.foes = foes.filter((f) => !f.gone); this.foes.push(...foes.filter((f) => !f.gone && !this.foes.includes(f)));
    if (this.running && !this.spawns.length && !this.foes.length) this.cleared();
  }
  trick(f) { const near = this.units.filter((u) => u.on && dist(u, f) < 2.4).sort((a, b) => dist(a, f) - dist(b, f)), a = f.def.act; this.say('trick', { f, act: a, near }); if (a === 'stun' && near[0]) { this.wound(near[0], f.atk * .8, f); if (near[0].on) near[0].stun = 1.8; } if (a === 'web') { for (const u of near.slice(0, 2)) u.stun = 2.4; for (let i = 0; i < 3; i++) this.spawn('scuttle', f.gate, Math.max(0, f.d - .3 - i * .2)); } if (a === 'howl') for (const o of this.foes) o.fast = 4; if (a === 'quake') for (const u of near) { this.wound(u, f.atk * .9, f); if (u.on) u.stun = 1; } if (a === 'fade') { f.faded = 3.2; f.hold = null; } if (a === 'fire') for (const u of near.slice(0, 3)) this.wound(u, f.atk * 1.1, f); }
  cleared() {
    const loot = this.night ? null : this.stage.loot[this.wave - 1], pay = 10 + this.wave * 2; this.sparks += pay; if (loot) { this.bag[loot] = (this.bag[loot] ?? 0) + 1; this.found.push(loot); for (const u of this.units) this.refresh(u); } this.say('cleared', { n: this.wave, pay, loot, last: this.wave >= this.waves }); for (const u of this.units) u.stun = 0;
    if (this.wave >= this.waves) { this.over = 'won'; this.say('won'); } else this.rest = loot && GEAR[loot].relic ? 30 : 16;
  }
}

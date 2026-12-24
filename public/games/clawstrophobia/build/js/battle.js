// The rules of one fight. Everything visible is reported through on(type, data); no timing or drawing here.
import { FOES } from './foes.js';
import { ITEMS, stats } from './items.js';
import { Machine } from './machine.js';

export const GRABS = 2;
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Battle {
  constructor(run, foeIds, { rnd = Math.random, on = () => {} } = {}) {
    Object.assign(this, { run, rnd, on, block: 0, power: 0, spikes: 0, grabs: 0, turn: 0, again: false, magnet: 0, flood: 0, grease: 0, metal: 0, used: [], stolen: [] });
    this.has = (p) => run.parts.includes(p);
    if (this.has('tooth')) this.power = 1;
    if (this.has('kettle')) this.block = 9;
    this.bumps = 1 + (this.has('boot') ? 2 : 0);
    this.foes = foeIds.map((id, i) => {
      const crowd = foeIds.length > 1 ? .75 : 1, hp = Math.round(FOES[id].hp * crowd);
      return { id, ...FOES[id], hp, max: hp, block: 0, power: 0, weak: 0, poison: 0, at: i, next: null };
    });
    this.target = this.foes[0];
    this.machine = new Machine(run.parts, rnd);
    const all = [];
    for (const it of run.bag) for (let i = 0; i < (ITEMS[it.id].count ?? 1); i++) all.push(it);
    this.lint(Math.max(2, 9 - (this.has('filter') ? 4 : 0)), all);
    this.machine.pour(shuffle(all, rnd));
    for (const f of this.foes) this.plan(f);
  }
  get alive() { return this.foes.filter((f) => f.hp > 0); }
  get won() { return !this.alive.length; }
  get lost() { return this.run.hp <= 0; }
  lint(n, into) { for (let i = 0; i < n; i++) into.push({ id: 'lint' }); return into; }
  plan(f) { f.next = f.moves[f.at++ % f.moves.length]; }
  /** What an attack will really take off, for the plan shown above an enemy. */
  hitFor(f, m = f.next) { return Math.max(0, Math.floor((m.atk + f.power) * (f.weak ? .7 : 1))); }

  startTurn() {
    this.turn++; this.metal = 0; this.spikes = 0; this.again = false;
    if (this.turn > 1) this.block = 0;
    this.grabs = GRABS + (this.turn === 1 && this.has('slot') ? 1 : 0);
    if (this.turn > 1) { if (this.flood && !--this.flood) this.setFlood(false); if (this.grease && !--this.grease) this.machine.world.slick = 1; }
    if (this.flood && this.has('snorkel')) this.gain(5);
    const left = this.machine.inside().filter((i) => !ITEMS[i.id].junk);
    if (this.used.length && (left.length < 6 || !left.some((i) => stats(i).dmg))) {
      this.machine.pour(shuffle(this.lint(3, this.used), this.rnd)); this.used = []; this.on('refill');
    }
    this.machine.magnetic = this.magnet > 0;
    this.on('turn');
  }
  grab() { if (this.grabs < 1 || !this.machine.drop()) return false; this.grabs--; return true; }
  bump() { if (!this.bumps || !this.machine.bump()) return false; this.bumps--; return true; }
  /** Call when the claw is done: the things that came down, in order. */
  collect() {
    const got = this.machine.out.splice(0);
    if (this.magnet) this.magnet--;
    this.machine.magnetic = this.magnet > 0;
    if (got.length >= 4 && this.has('bell')) { this.on('bell'); for (const f of this.alive) this.hit(f, 7, true); }
    return got;
  }
  setFlood(on) { this.machine.flooded = on; this.on('flood', on); }
  gain(n) { this.block += n; this.on('block', n); }
  heal(n) { const r = this.run, v = Math.min(n, r.max - r.hp); r.hp += v; if (v) this.on('heal', v); }
  hurt(n) { this.run.hp = Math.max(0, this.run.hp - n); this.on('hurt', n); }
  hit(f, n, flat) {
    if (f.hp <= 0) return;
    n += flat ? 0 : this.power;
    const stop = Math.min(f.block, n); f.block -= stop; f.hp = Math.max(0, f.hp - (n - stop));
    this.on('hit', { f, n: n - stop, stop });
    if (!f.hp) this.fell(f);
  }
  fell(f) {
    this.on('fell', f);
    if (f.id !== 'gone' && f.stole?.length) { this.machine.pour(f.stole); this.on('returned', f); f.stole = []; }
    if (this.target === f) this.target = this.alive[0] ?? f;
  }
  use(it) {
    const d = ITEMS[it.id], twice = this.again && !d.junk;
    if (twice) this.again = false;
    this.effect(it); if (twice && !this.won) { this.on('twice', it); this.effect(it); }
    if (d.metal) this.metal++;
    if (!d.junk && !d.once) this.used.push(it);
  }
  effect(it) {
    const f = stats(it), foes = f.all ? this.alive : [this.target], wet = this.flood > 0, one = this.target;
    if (it.id === 'lint') { if (this.has('cling')) this.hit(one, 2, true); return; }
    if (f.strip && one.block) { one.block = 0; this.on('strip', one); }
    if (f.dmg) for (const t of foes) this.hit(t, f.dmg + (wet && f.floodDmg || 0) + (f.perMetal || 0) * this.metal);
    if (f.block) this.gain(f.block);
    if (f.floodBlock && wet) { this.gain(f.floodBlock); this.flood = 0; this.setFlood(false); }
    if (f.poison && one.hp > 0) { one.poison += f.poison; this.on('status', { f: one, text: `Poison ${f.poison}` }); }
    if (f.weak && one.hp > 0) { one.weak += f.weak; this.on('status', { f: one, text: 'Slippery' }); }
    if (f.heal) this.heal(f.heal);
    if (f.spikes) { this.spikes += f.spikes; this.on('self', `Spikes ${f.spikes}`); }
    if (f.power) { this.power += f.power; this.on('self', `Power +${f.power}`); }
    if (f.again) { this.again = true; this.on('self', 'Next one twice'); }
    if (f.grabs) { this.grabs += f.grabs; this.on('self', '+1 grab'); }
    if (f.magnet) { this.magnet += f.magnet; this.machine.magnetic = true; this.on('self', 'Magnetic'); }
    if (f.pearls) { this.run.pearls += f.pearls; this.on('pearls', f.pearls); }
    if (f.pay) { const n = Math.min(f.pay, this.run.pearls); this.run.pearls -= n; this.on('pearls', -n); }
    if (f.hurt) this.hurt(f.hurt);
    if (f.hook) {
      const left = this.machine.world.bodies.filter((b) => !b.item.id.match(/^(lint|barnacle|bill|hook)$/)), b = left[(this.rnd() * left.length) | 0];
      if (b) { this.machine.remove(b); this.on('hooked', b); this.use(b.item); }
    }
  }
  /** One enemy's turn. */
  act(f) {
    if (f.hp <= 0 || this.lost) return;
    f.block = 0;
    if (f.poison) { const n = f.poison--; f.hp = Math.max(0, f.hp - n); this.on('hit', { f, n, stop: 0, poison: true }); if (!f.hp) { this.fell(f); return; } }
    const m = f.next, M = this.machine;
    if (m.block) { f.block += m.block; this.on('status', { f, text: `Block ${m.block}` }); }
    if (m.atk) for (let i = 0; i < (m.times ?? 1) && f.hp > 0 && !this.lost; i++) {
      const n = this.hitFor(f, m), stop = Math.min(this.block, n);
      this.block -= stop; this.run.hp = Math.max(0, this.run.hp - n + stop);
      this.on('attack', { f, n: n - stop, stop, i });
      if (this.spikes) this.hit(f, this.spikes, true);
    }
    if (f.hp > 0) {
      if (m.power) { f.power += m.power; this.on('status', { f, text: `Power +${m.power}` }); }
      if (m.heal) { f.hp = Math.min(f.max, f.hp + m.heal); this.on('status', { f, text: `Heals ${m.heal}` }); }
      for (const id of ['lint', 'barnacle', 'bill']) if (m[id]) { M.pour(Array.from({ length: m[id] }, () => ({ id }))); this.on('junk', { f, id }); }
      if (m.flood) { this.flood = m.flood + 1; this.setFlood(true); }
      if (m.grease) { this.grease = m.grease + 1; M.world.slick = .3; this.on('grease', f); }
      if (m.steal) {
        const good = shuffle(M.world.bodies.filter((b) => !ITEMS[b.item.id].junk && b.x < 362), this.rnd).slice(0, m.steal);
        for (const b of good) { M.remove(b); (f.stole ??= []).push(b.item); }
        if (good.length) this.on('stole', { f, items: good });
      }
    }
    if (f.weak) f.weak--;
    this.plan(f);
  }
}

// The neighbours. Each one's attacks change the field: waves and worms, a flood, magnets.
// Every attack has a wind-up. Hitting the boss during it does double damage and stops the attack.
const R = Math.random, pick = (l) => l[R() * l.length | 0], clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const DECIBELLE = {
  id: 'decibelle', name: 'Decibelle', flat: 'Flat 1', hp: 5500, line: 'Sings. Loudly. At night.', part: 'pad', tip: 'Her song pushes the ball away, but it also winds the gates.',
  attacks: {
    bass: { name: 'Bass drop', wind: 1.6, act: 2.1, from: 1, start(g, b) { b.n = 0; }, tick(g, b) { const many = b.phase > 2 ? 5 : 3, gap = b.phase > 2 ? .34 : .46; while (b.n < many && b.t > b.n * gap) { b.n++; g.field.waves.push({ x: 0, y: 28.5, r: 2, v: 25, k: 13 + b.phase * 1.5, n: b.n, seen: new Set() }); g.wind(1); g.say('wave', { x: 0, y: 27, n: b.n }); } } },
    worms: { name: 'Earworms', wind: 1.3, act: .9, from: 1, can: (g) => g.field.worms.length < 2, start(g, b) { const n = b.phase > 2 ? 3 : 2; for (let i = 0; i < n; i++) g.field.worms.push({ x: (i - (n - 1) / 2) * 7 + R() * 2 - 1, y: 25.5 + i * .8, x0: 0, t: R() * 6, r: .85, trail: [] }); for (const w of g.field.worms) w.x0 ||= w.x; g.say('worms', { x: 0, y: 26 }); } },
  },
};
const BATHSHEBA = {
  id: 'bathsheba', name: 'Bathsheba', flat: 'Flat 2', hp: 7500, line: 'Has left the taps on since March.', part: 'launcher', tip: 'Firing a launcher pulls the plug. Burning balls boil the water off.',
  attacks: {
    flood: { name: 'Overflow', wind: 1.7, act: 2.2, from: 1, can: (g) => g.field.water.level < .5, start(g, b) { g.field.water.want = b.phase > 2 ? 19 : b.phase > 1 ? 15.5 : 12.5; g.field.water.t = 15; g.say('flood', { x: 0, y: 4 }); } },
    slam: { name: 'Long arm', wind: 1.3, act: .9, from: 1, can: (g, b) => g.field.arms.length < (b.phase > 2 ? 2 : 1), plan(g, b) { const taken = g.field.arms[0]?.side, s = taken ? -taken : pick([-1, 1]), y = 19 + R() * 3; b.aim = { side: s, ax: s * 10.4, ay: y + 3.2, bx: s * (1.2 + R() * 1.6), by: y - 4.2 }; }, start(g, b) { const a = b.aim; g.field.arms.push({ ...a, r: .78, hp: 2, t: 0, life: 11, gone: 0 }); g.slam(a); g.say('slam', { x: (a.ax + a.bx) / 2, y: (a.ay + a.by) / 2, arm: a }); } },
    bubbles: { name: 'Bubble bath', wind: 1.2, act: 1.8, from: 2, can: (g) => g.field.bubbles.length < 2, start(g, b) { b.n = 0; }, tick(g, b) { while (b.n < 4 && b.t > b.n * .4) { b.n++; g.field.bubbles.push({ x: (R() * 2 - 1) * 8, y: -1, r: 1.25 + R() * .25, t: R() * 6, ball: null, v: 5.5 + R() * 2.5 }); g.say('bubble', { x: 0, y: 2 }); } } },
  },
};
const MAGNATE = {
  id: 'magnate', name: 'The Magnate', flat: 'The penthouse', hp: 10000, line: 'Owns the building. Wants your ball.', part: 'gate', tip: 'Gates flip his magnets from pull to push. Burning balls ignore them.',
  attacks: {
    magnets: { name: 'Attraction', wind: 1.5, act: 1, from: 1, can: (g) => !g.field.magnets.length, start(g, b) { const at = b.phase > 2 ? [[-6.3, 20.5], [6.3, 20.5], [0, 10.5]] : [[-6.3, 20.5], [6.3, 20.5]]; g.field.magnets = at.map(([x, y]) => ({ x, y, pole: 1, k: 0 })); g.field.magT = 9; g.say('magnets', { x: 0, y: 18 }); } },
    seize: { name: 'Eviction notice', wind: 1.3, act: .8, from: 1, can: (g, b) => g.table.parts.filter((p) => p.seized).length < (b.phase > 2 ? 3 : 2), plan(g, b) { b.aim = pick(g.table.parts.filter((p) => !p.seized && !p.sling && !p.held)); }, start(g, b) { const p = b.aim; if (!p) return; p.seized = 2; p.hitT = g.time; g.say('seize', { x: p.x, y: p.y, part: p }); } },
    tilt: { name: 'Renovation', wind: 1.7, act: 1, from: 2, can: (g) => !g.field.tiltT, start(g) { g.field.tiltWant = pick([-1, 1]); g.field.tiltT = 7; g.say('tilt', { x: 0, y: 15, side: g.field.tiltWant }); } },
  },
};
export const BOSSES = [DECIBELLE, BATHSHEBA, MAGNATE];
const REST = [0, 7, 5.6, 4.4];

export class Boss {
  constructor(i) { this.def = BOSSES[i]; this.max = this.hp = this.def.hp; this.phase = 1; this.mode = 'intro'; this.t = 0; this.rest = 5; this.attack = null; this.last = null; this.hurt = -9; this.n = 0; }
  get weak() { return this.mode === 'windup'; }
  set(mode) { this.mode = mode; this.t = 0; }
  update(g, dt) {
    this.t += dt; if (this.mode === 'dead' || this.mode === 'intro') return; const A = this.def.attacks;
    if (this.mode === 'idle') { if (this.t < this.rest || !g.live()) return; const can = Object.keys(A).filter((k) => A[k].from <= this.phase && (!A[k].can || A[k].can(g, this))); if (!can.length) { this.t = this.rest - 1.5; return; } const fresh = can.filter((k) => k !== this.last); this.attack = pick(fresh.length ? fresh : can); this.last = this.attack; A[this.attack].plan?.(g, this); this.set('windup'); g.say('windup', { name: A[this.attack].name, id: this.attack, x: 0, y: 26 }); }
    else if (this.mode === 'windup') { const a = A[this.attack]; if (this.t >= a.wind) { this.set('act'); g.say('attack', { name: a.name, id: this.attack, x: 0, y: 26 }); a.start(g, this); } }
    else if (this.mode === 'act') { const a = A[this.attack]; a.tick?.(g, this, dt); if (this.t >= a.act) this.calm(); }
    else if (this.mode === 'stun' && this.t > 2.2) this.calm();
  }
  calm() { this.set('idle'); this.attack = null; this.rest = REST[this.phase] + R() * 1.5; }
  /** Returns what happened: nothing special, 'stopped' (an attack was broken off), 'phase' or 'dead'. */
  take(n, g, spark = false) {
    const weak = this.weak && !spark; this.hp = Math.max(0, this.hp - n); this.hurt = g.time; if (this.hp <= 0) { this.set('dead'); return 'dead'; }
    const p = clamp(3 - Math.floor(this.hp / this.max * 3 - 1e-6), 1, 3); if (p > this.phase) { this.phase = p; if (!weak && this.mode === 'idle') this.rest = Math.min(this.rest, this.t + 2.5); if (weak) this.set('stun'); return 'phase'; }
    if (weak) { this.set('stun'); return 'stopped'; } return '';
  }
}

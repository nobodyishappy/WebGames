// The rules. No drawing and no sound in here: whatever is worth seeing or hearing goes into `ev`.
//
// A ball carries power and a multiplier, and hits the boss for power x multiplier. Then it starts again from nothing.
// The three kinds of part feed each other in a ring:
//   pads add power and wind the gates; gates add multiplier and load the launchers; launchers fire spare balls and set the pads on fire.
import { STEP, BALL, MAXV, seg, touch, bounce, pair, cap, Flipper } from './physics.js';
import { table, TOP, BOSS, LANE, FLIP } from './tables.js';
import { Boss, BOSSES } from './bosses.js';
export const TUNE = { g: 45, power: 10, pad: 5, padHot: 10, spark: 3, multMax: 10, windPer: 5, windMax: 10, loadMax: 2, hot: 4, hotPer: 1.5, balls: 3, most: 5, save: 13, aimFor: 2.6 };
export const FLOORS = BOSSES.length;
const R = Math.random, hyp = (x, y) => Math.sqrt(x * x + y * y), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let ids = 0;

export class Game {
  constructor(floor = 0) { this.ev = []; this.score = 0; this.lives = TUNE.balls; this.time = 0; this.stats = { best: 0, houses: 0, stops: 0, pads: 0, gates: 0, launches: 0, hits: 0, started: floor }; this.enter(floor); }
  say(k, o = {}) { this.ev.push({ k, ...o }); }
  enter(floor) {
    this.floor = floor; this.table = table(floor); this.boss = new Boss(floor); this.balls = []; this.flip = [new Flipper(-1, -FLIP.x, FLIP.y), new Flipper(1, FLIP.x, FLIP.y)]; this.ring = { wind: 0, load: 0, hot: 0 }; this.springs = [1, 1];
    this.field = { waves: [], worms: [], water: { level: 0, want: 0, t: 0 }, bubbles: [], arms: [], magnets: [], magT: 0, tilt: 0, tiltWant: 0, tiltT: 0 }; this.mode = 'intro'; this.modeT = 0; this.saveT = 0; this.pull = 0; this.acc = 0; this.was = [false, false]; this.slow = 1; this.floorTime = 0; this.say('floor', { floor });
  }
  /** What a gate is worth right now: 1, 2 or 3. */
  get gateWorth() { return 1 + Math.floor(this.ring.wind / TUNE.windPer); }
  get hot() { return this.ring.hot > 0; }
  live() { return this.balls.some((b) => !b.held && !(b.x > 10.4)); }
  wind(n) { const w = this.gateWorth; this.ring.wind = Math.min(TUNE.windMax, this.ring.wind + n); if (this.gateWorth > w) this.say('wound', { worth: this.gateWorth }); }
  add(x, y, vx = 0, vy = 0, from = null) { const b = { id: ++ids, x, y, vx, vy, r: BALL, z: 0, power: from?.power ?? TUNE.power, mult: from?.mult ?? 1, did: { ...(from?.did ?? { pad: 0, gate: 0, launch: 0 }) }, house: from?.house ?? false, held: null, bubble: null, cool: {}, still: 0, bossT: -9, age: 0 }; this.balls.push(b); return b; }
  serve() { this.add(LANE.x, LANE.y + .6); this.springs = [1, 1]; this.saveT = 0; this.say('serve', { lives: this.lives }); }
  get waiting() { return this.balls.find((b) => b.x > 10.6 && b.y < LANE.y + .25 && Math.abs(b.vy) < 2 && !b.held); }

  /** input: left, right (held down), pull (holding the plunger). dt in seconds, real time. */
  update(dt, input) {
    dt = Math.min(dt, .05); this.time += dt; this.modeT += dt; const press = [input.left && !this.was[0], input.right && !this.was[1]]; const fire = input.pull && !this.wasPull; this.wasPull = !!input.pull; this.was = [!!input.left, !!input.right];
    if (this.mode === 'intro' && this.modeT > 2.3) { this.mode = 'play'; this.boss.set('idle'); this.boss.rest = 6; this.serve(); }
    if (this.mode === 'over' || this.mode === 'won') { this.flip.forEach((f, i) => { f.on = this.was[i]; }); this.run(dt); return; }
    if (this.mode === 'play') this.floorTime += dt;
    this.flip.forEach((f, i) => { const on = this.was[i]; if (press[i]) this.say('flip', { side: f.side, weak: f.weak > 0 }); else if (f.on && !on) this.say('unflip', { side: f.side }); f.on = on; f.weak = Math.max(0, f.weak - dt); });
    // the plunger
    const w = this.waiting; if (w && input.pull) this.pull = Math.min(1, this.pull + dt / 1.05); else if (this.pull > 0) { if (w) { w.vy = 47 + 47 * this.pull; w.y += .1; this.saveT = TUNE.save; this.say('plunge', { pull: this.pull }); } this.pull = 0; }
    if (w?.auto && (w.wait = (w.wait ?? 0) + dt) > .7) { w.vy = 78; w.auto = false; this.saveT = Math.max(this.saveT, 4); this.say('plunge', { pull: .7 }); }
    if (this.live()) this.saveT = Math.max(0, this.saveT - dt);
    if (this.ring.hot > 0) { this.ring.hot = Math.max(0, this.ring.hot - dt); if (!this.ring.hot) this.say('cold'); }
    for (const p of this.table.parts) { p.cool = Math.max(0, p.cool - dt); if (p.type === 'launcher') this.launcher(p, dt, press[0] || press[1] || fire); }
    this.boss.update(this, dt); this.fields(dt); this.run(dt);
    for (const b of this.balls) b.age += dt;
    if (this.mode === 'play' && !this.balls.length) this.lost();
    if (this.mode === 'ko' && this.modeT > 4.2) { if (this.floor + 1 < FLOORS) { this.lives++; this.mode = 'next'; this.say('next', { floor: this.floor + 1 }); } else { this.mode = 'won'; this.modeT = 0; this.say('won'); } }
  }
  run(dt) { this.acc += dt * this.slow; while (this.acc >= STEP) { this.acc -= STEP; this.tick(STEP); } }
  lost() {
    if (this.saveT > 0) { const b = this.add(LANE.x, LANE.y + .6); b.auto = true; this.say('saved'); return; }
    this.lives--; this.say('lost', { lives: this.lives }); if (this.lives > 0) this.serve(); else { this.mode = 'over'; this.modeT = 0; this.say('over'); }
  }

  // ---- one small step
  tick(dt) {
    const F = this.field, W = F.water, gx = F.tilt * 15, ko = this.mode === 'ko'; for (const f of this.flip) f.step(dt);
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i]; if (b.held || b.bubble) continue; let ax = gx, ay = -TUNE.g;
      if (ko) { ay = 70; ax = (0 - b.x) * 9; b.vx *= 1 - 2.5 * dt; } // the winner goes up through the hole
      else {
        if (b.y < W.level && b.x < 10.3) { const deep = clamp((W.level - b.y) / 1.2, 0, 1); ay *= 1 - .64 * deep; ax += Math.sin(this.time * .9 + b.y * .35) * 9 * deep; const drag = 1 - 1.15 * deep * dt; b.vx *= drag; b.vy *= drag; }
        if (!this.hot) for (const m of F.magnets) { const dx = m.x - b.x, dy = m.y - b.y, l = hyp(dx, dy); if (l < 7.5 && l > .05) { const k = m.pole * m.k * 92 * (1 - l / 7.5) * Math.min(1, l / 1.1) / l; ax += dx * k; ay += dy * k; } }
      }
      b.vx += ax * dt; b.vy += ay * dt; cap(b, MAXV); b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; this.collide(b, ko);
      if (b.y < -1.9 && !(b.x > 10.6)) { this.balls.splice(i, 1); this.say('drain', { x: b.x, y: b.y, last: !this.balls.length, big: b.power * b.mult }); continue; }
      if (ko && b.y > TOP + 1) { this.balls.splice(i, 1); this.say('up', { x: b.x, y: b.y }); }
    }
    for (let i = 0; i < this.balls.length; i++) for (let j = i + 1; j < this.balls.length; j++) { const a = this.balls[i], b = this.balls[j]; if (a.held || b.held || a.bubble || b.bubble) continue; const v = pair(a, b); if (v > 8) this.say('clink', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v }); }
  }
  collide(b, ko) {
    if (b.x > 10.6 && b.y < LANE.y) { b.y = LANE.y; if (b.vy < 0) { if (b.vy < -9) this.say('wall', { x: b.x, y: b.y, v: -b.vy }); b.vy = b.vy < -5 ? -b.vy * .22 : 0; } b.vx *= .98; }
    for (const s of this.table.walls) {
      if (ko && s.look === 'none') continue; const c = touch(s, b.x, b.y, b.r); if (!c) continue; if (s.oneWay && b.vx * c.nx + b.vy * c.ny >= 0) continue;
      const v = bounce(b, c, s.look === 'rubber' ? .6 : s.e); if (v > 7) this.say('wall', { x: b.x - c.nx * b.r, y: b.y - c.ny * b.r, v, look: s.look });
    }
    for (const f of this.flip) { const v = f.hit(b); if (v > 4) this.say('tap', { x: b.x, y: b.y - b.r, v }); }
    for (const p of this.table.parts) this.part(b, p, ko);
    if (ko) return;
    for (const i of [0, 1]) { const s = i * 2 - 1; if (this.springs[i] && Math.abs(b.x - s * 9.15) < .95 && b.y < 3.9 && b.y > 2 && b.vy < 0) { this.springs[i] = 0; b.x = s * 9.15; b.vx = 0; b.vy = 66; this.say('spring', { x: b.x, y: b.y }); } }
    const c = touch({ t: 'disc', ...BOSS }, b.x, b.y, b.r); if (c) this.hitBoss(b, c);
    for (const a of this.field.arms) if (!a.gone && a.t > 0) { const q = touch(a.shape ??= seg(a.ax, a.ay, a.bx, a.by, { r: a.r }), b.x, b.y, b.r); if (q) { a.hp--; a.hitT = this.time; if (a.hp <= 0) { a.gone = .001; this.say('armOff', { x: b.x, y: b.y }); } this.hitBoss(b, q, a); } }
    for (const w of this.field.worms) if (!w.dead && hyp(w.x - b.x, w.y - b.y) < w.r + b.r) { w.dead = true; b.power += 10; this.wind(2); b.vx *= .85; b.vy *= .85; this.points(300); this.say('squash', { x: w.x, y: w.y }); }
  }
  points(n) { this.score += Math.round(n); }
  part(b, p, ko) {
    if (p.type === 'pad') {
      const c = touch(p.sling ? p.shape ??= seg(p.ax, p.ay, p.bx, p.by, { r: p.r }) : p.shape ??= { t: 'disc', x: p.x, y: p.y, r: p.r }, b.x, b.y, b.r); if (!c) return; if (p.seized) return this.knock(b, p, c);
      if (p.sling && (c.u <= 0 || c.u >= 1 || c.nx * p.side > 0)) { bounce(b, c, .5); return; } const vn = -(b.vx * c.nx + b.vy * c.ny), soft = p.sling && vn < 7; bounce(b, c, .7, soft || ko ? 0 : p.sling ? 31 : p.r < .9 ? 30 : 36); if (soft || vn <= 0 || p.cool > 0 || ko) return;
      p.cool = .07; p.hitT = this.time; const add = this.hot ? TUNE.padHot : TUNE.pad; b.power += add; b.did.pad++; this.stats.pads++; this.wind(1); this.points(10 * b.mult); this.say('pad', { x: p.x, y: p.y, part: p, hot: this.hot, ball: b, add, nx: c.nx, ny: c.ny }); if (this.hot) this.spark(p, b); this.house(b);
      // kicks are never quite the same twice, and the third in a row off one pad goes back into the field: no endless loops
      b.rep = b.padId === p.id ? (b.rep ?? 0) + 1 : 0; b.padId = p.id; if (b.rep > 2 && !p.sling) { b.rep = 0; b.vx = (p.x ? -Math.sign(p.x) : R() < .5 ? -1 : 1) * (20 + R() * 9); b.vy = 5 + R() * 9; } else { const a = (R() - .5) * .26, k = Math.cos(a), s = Math.sin(a), vx = b.vx; b.vx = vx * k - b.vy * s; b.vy = vx * s + b.vy * k; }
    } else if (p.type === 'gate') {
      if (p.seized) { const c = touch(p.shape ??= seg(p.ax, p.ay, p.bx, p.by, { r: .3 }), b.x, b.y, b.r); if (c) this.knock(b, p, c); return; } const lx = p.bx - p.ax, ly = p.by - p.ay, side = (x, y) => lx * (y - p.ay) - ly * (x - p.ax), s0 = side(b.px, b.py), s1 = side(b.x, b.y); if (s0 * s1 > 0 || s0 === s1) return; const u = ((b.x - p.ax) * lx + (b.y - p.ay) * ly) / (lx * lx + ly * ly); if (u < 0 || u > 1 || (b.cool[p.id] ?? -9) > this.time - .3 || ko) return;
      b.cool[p.id] = this.time; p.hitT = this.time; p.spin = Math.sign(s1) * Math.min(1, hyp(b.vx, b.vy) / 40); const worth = this.gateWorth; b.mult = Math.min(TUNE.multMax, b.mult + worth); b.did.gate++; this.stats.gates++; this.ring.wind = 0; const had = this.ring.load; this.ring.load = Math.min(TUNE.loadMax, had + (worth > 1 ? 1 : 0)); this.points(50 * b.mult); this.say('gate', { x: p.x, y: p.y, part: p, worth, ball: b, loaded: this.ring.load > had });
      if (this.field.magnets.length) { for (const m of this.field.magnets) m.pole *= -1; this.say('flipPoles', { x: p.x, y: p.y, pole: this.field.magnets[0].pole }); } this.house(b);
    } else if (!ko) {
      const d = hyp(b.x - p.x, b.y - p.y); if (p.seized) { const c = touch(p.shape ??= { t: 'disc', x: p.x, y: p.y, r: 1 }, b.x, b.y, b.r); if (c) this.knock(b, p, c); return; } if (p.held || p.cool > 0 || p.queue || d > .8) return;
      p.held = b; p.t = 0; p.hitT = this.time; b.held = p; b.vx = b.vy = 0; b.x = p.x; b.y = p.y; this.points(100); this.say('catch', { x: p.x, y: p.y, part: p, ball: b });
    }
  }
  /** A part the landlord has boarded up. Two hits get it back. */
  knock(b, p, c) { const v = bounce(b, c, .6, 16); if (v < 3 || p.cool > 0) return; p.cool = .2; p.seized--; p.hitT = this.time; if (!p.seized) { b.power += 20; this.points(500); this.say('freed', { x: p.x, y: p.y, part: p }); } else this.say('knock', { x: b.x, y: b.y, part: p }); }
  /** A burning pad throws a spark at the boss. */
  spark(p, b) { const n = TUNE.spark * b.mult; this.say('spark', { x: p.x, y: p.y, n }); this.hurt(n, b, { x: p.x * .35, y: 27, spark: true }); }
  house(b) { if (b.house || b.did.pad < 3 || !b.did.gate || !b.did.launch) return; b.house = true; this.springs = [1, 1]; this.stats.houses++; this.points(2500); this.say('house', { x: b.x, y: b.y, ball: b }); }

  hitBoss(b, c, arm = null) {
    const vn = -(b.vx * c.nx + b.vy * c.ny); bounce(b, c, .7, 37); if (!arm) { const s = Math.sign(b.vx) || (R() < .5 ? -1 : 1); if (Math.abs(b.vx) < 13) b.vx = s * (13 + R() * 9); } // never straight back down the middle
    if (this.time - b.bossT < .12 || this.mode !== 'play') return; b.bossT = this.time; const weak = this.boss.weak, house = b.house, n = Math.round(b.power * b.mult * (house ? 2 : 1) * (weak ? 2 : 1)), mult = b.mult; this.stats.hits++;
    this.hurt(n, b, { x: b.x - c.nx * b.r, y: b.y - c.ny * b.r, weak, house, arm: !!arm, hard: vn, mult, power: b.power }); b.power = TUNE.power; b.mult = 1; b.did = { pad: 0, gate: 0, launch: 0 }; b.house = false;
  }
  hurt(n, b, o) {
    const B = this.boss; if (B.mode === 'dead' || B.mode === 'intro') return; if (n > this.stats.best) this.stats.best = n; this.points(n * 10); const what = B.take(n, this, o.spark); this.say('boss', { n, ...o, what, share: n / B.max });
    if (what === 'stopped' || (what === 'phase' && B.mode === 'stun')) { this.stats.stops++; this.points(1500); this.say('stopped', { x: 0, y: 26 }); } if (what === 'phase') this.say('phase', { phase: B.phase });
    if (what === 'dead') { this.mode = 'ko'; this.modeT = 0; this.ring.hot = 0; const F = this.field; F.water.want = 0; F.magT = 0; F.tiltT = 0; F.waves.length = 0; for (const w of F.worms) w.dead = true; for (const a of F.arms) a.gone ||= .001; for (const q of F.bubbles) { if (q.ball) q.ball.bubble = null; } F.bubbles.length = 0; for (const p of this.table.parts) { p.seized = 0; if (p.held) { p.held.held = null; p.held = null; } p.queue = 0; } this.points(10000 * (this.floor + 1)); this.say('ko', { floor: this.floor }); }
  }

  // ---- launchers
  spot(p) { const q = p.path?.at(-1); return q ? { x: q[0], y: q[1] } : { x: p.x, y: p.y }; }
  aim(p) { const s = this.spot(p); return Math.atan2(27.5 - s.y, 0 - s.x) + Math.sin(p.t * 4 + 1) * .36; }
  launcher(p, dt, press) {
    if (p.queue) { p.qT -= dt; if (p.qT <= 0) { p.queue--; p.qT = .13; if (this.balls.length < TUNE.most) { const s = this.spot(p), a = p.qA + (p.queue % 2 ? -1 : 1) * (.1 + .09 * p.queue), b = this.add(s.x + Math.cos(a), s.y + Math.sin(a), Math.cos(a) * 72, Math.sin(a) * 72, p.load); b.spare = true; this.say('spare', { x: s.x, y: s.y, a }); } if (!p.queue) p.cool = 1.1; } return; }
    const b = p.held; if (!b) return; p.t += dt; const go = p.path ? .95 : .22; if (p.path) this.along(p, b, clamp((p.t - .15) / .7, 0, 1)); p.ready = p.t > go; if (!p.ready || (!press && p.t < go + TUNE.aimFor)) return;
    const s = this.spot(p), a = this.aim(p); p.held = null; p.ready = false; b.held = null; b.z = 0; b.x = s.x + Math.cos(a) * .9; b.y = s.y + Math.sin(a) * .9; b.px = b.x; b.py = b.y; b.vx = Math.cos(a) * 78; b.vy = Math.sin(a) * 78; b.did.launch++; this.stats.launches++; const load = this.ring.load; this.ring.load = 0; p.cool = 1.1; p.hitT = this.time; this.house(b); if (load) { p.queue = load; p.qT = .11; p.qA = a; p.load = { power: b.power, mult: b.mult, did: { ...b.did }, house: b.house }; }
    this.ring.hot = TUNE.hot + load * TUNE.hotPer; this.points(250); this.say('launch', { x: s.x, y: s.y, a, load, part: p, ball: b }); if (this.field.water.want > 0) { this.field.water.want = 0; this.say('plug', { x: 0, y: 2 }); }
  }
  along(p, b, t) { const P = p.path, q = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(q)), f = q - i, g = (k) => { const a = (P[i - 1] ?? P[i])[k], c = P[i][k], d = P[i + 1][k], e = (P[i + 2] ?? P[i + 1])[k]; return .5 * (2 * c + (d - a) * f + (2 * a - 5 * c + 4 * d - e) * f * f + (3 * c - a - 3 * d + e) * f * f * f); }; b.x = g(0); b.y = g(1); b.z = g(2); }

  // ---- what the neighbours do to the field
  slam(a) { for (const b of this.balls) { if (b.held || b.bubble) continue; const c = touch(seg(a.ax, a.ay, a.bx, a.by, { r: 1.28 }), b.x, b.y, b.r); if (c) { b.x += c.nx * c.d; b.y += c.ny * c.d; b.vx = c.nx * 24; b.vy = Math.min(-16, c.ny * 24); } } }
  fields(dt) {
    const F = this.field, W = F.water;
    for (const w of F.waves) { const r0 = w.r; w.r += w.v * dt; for (const b of this.balls) { if (b.held || b.bubble || w.seen.has(b) || b.x > 10.4) continue; const dx = b.x - w.x, dy = b.y - w.y, l = hyp(dx, dy); if (l >= r0 - .6 && l < w.r) { w.seen.add(b); const k = w.k * (1 - l / 60); b.vx += dx / l * k; b.vy += dy / l * k; this.say('shoved', { x: b.x, y: b.y }); } } for (const p of this.table.pads) { const l = hyp(p.x - w.x, p.y - w.y); if (l >= r0 && l < w.r) p.shook = this.time; } } F.waves = F.waves.filter((w) => w.r < 34);
    for (const w of F.worms) { if (w.dead) continue; w.t += dt; w.y -= (2.1 + Math.max(0, Math.sin(w.t * 5)) * 1.3) * dt; w.x = clamp(w.x0 + Math.sin(w.t * 1.3) * 2.2, -6.8, 6.8); if (w.y < 5.6) { const f = this.flip[w.x < 0 ? 0 : 1]; f.weak = 6; w.dead = true; this.say('stuck', { side: f.side, x: f.x, y: f.y }); } } F.worms = F.worms.filter((w) => !w.dead);
    if (W.want > 0) { W.t -= dt; if (W.t <= 0) W.want = 0; if (this.hot && this.balls.some((b) => !b.held && b.y < W.level)) { W.want = Math.max(0, W.want - 2.6 * dt); this.steamT = this.time; } } W.level += clamp(W.want - W.level, -(W.want ? 3 : 8) * dt, 4.2 * dt);
    for (const q of F.bubbles) { q.t += dt; q.y += q.v * dt * Math.min(1, q.t); q.x = clamp(q.x + Math.sin(q.t * 1.7) * dt * 1.6, -8.4, 8.4); if (!q.ball) { const b = this.balls.find((n) => !n.held && !n.bubble && n.x < 10.4 && hyp(n.x - q.x, n.y - q.y) < q.r + .1); if (b) { q.ball = b; b.bubble = q; b.vx = b.vy = 0; q.v = 7; q.since = 0; this.say('bubbled', { x: q.x, y: q.y }); } } else { q.since += dt; const b = q.ball; b.x += (q.x - b.x) * Math.min(1, dt * 12); b.y += (q.y - b.y) * Math.min(1, dt * 12); } const padHit = this.table.pads.some((p) => !p.sling && hyp(p.x - q.x, p.y - q.y) < p.r + q.r * .8); if (q.y > 23 || q.since > 2.6 || padHit) { q.pop = true; if (q.ball) { q.ball.bubble = null; q.ball.vx = (R() * 2 - 1) * 8; q.ball.vy = 12; } this.say('pop', { x: q.x, y: q.y }); } } F.bubbles = F.bubbles.filter((q) => !q.pop);
    for (const a of F.arms) { a.t += dt; if (!a.gone && a.t > a.life) a.gone = .001; if (a.gone) a.gone += dt; } F.arms = F.arms.filter((a) => a.gone < .7);
    if (F.magnets.length) { F.magT -= dt; for (const m of F.magnets) m.k = clamp(m.k + (F.magT > 0 ? 2.2 : -2.2) * dt, 0, 1); if (F.magT <= 0 && F.magnets[0].k <= 0) { F.magnets = []; this.say('magnetsOff'); } }
    if (F.tiltT > 0) { F.tiltT = Math.max(0, F.tiltT - dt); if (!F.tiltT) F.tiltWant = 0; } F.tilt += clamp(F.tiltWant - F.tilt, -1.4 * dt, 1.4 * dt);
    // a ball that has come to rest somewhere it should not
    for (const b of this.balls) { if (b.held || b.bubble || b.x > 10.4 || this.mode !== 'play') { b.still = 0; continue; } const cradled = b.y < 8.5 && this.flip.some((f) => f.on); if (hyp(b.x - (b.sx ?? 99), b.y - (b.sy ?? 99)) > 1.3) { b.sx = b.x; b.sy = b.y; b.still = 0; } else if (!cradled) b.still += dt; if (b.still > 3.2) { b.still = 0; b.vx += (R() * 2 - 1) * 26; b.vy += 20 + R() * 18; this.say('nudge', { x: b.x, y: b.y }); } }
  }
}

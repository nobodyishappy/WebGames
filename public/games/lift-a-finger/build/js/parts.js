// Every part of a machine: its size on the grid, its bodies, and what makes it go.
// Local coordinates have the origin at the middle of the part's bottom edge, x towards the side it faces, y down.
import { circle, poly, box } from './physics.js';
export const CELL = 20, COLS = 60, ROWS = 30;
const TILT = [.96639, .25708, .26]; // a seesaw at rest leans this much

const ball = (name, r, o, blurb) => ({
  name, w: 2, h: 2, loose: true, blurb,
  build(m, p) { p.b = m.body(p, 0, -r, [circle(r)], { mu: .6, ...o }); },
});
const quads = (pts, t) => pts.slice(1).map((b, i) => { const a = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy), nx = -dy / l * t, ny = dx / l * t; return poly(a, b, [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]); });
// a quarter circle, worked out once here with exact fractions of a turn
const ARC = [[1, 0], [.98079, .19509], [.92388, .38268], [.83147, .55557], [.70711, .70711], [.55557, .83147], [.38268, .92388], [.19509, .98079], [0, 1]];

export const PARTS = {
  // ---------- things that move ----------
  marble: ball('Marble', 14, { mass: 1, roll: 18, e: .2 }, 'Rolls well. Heavy enough to press buttons.'),
  bowling: ball('Bowling ball', 20, { mass: 6, roll: 14, e: .04 }, 'Very heavy. Barges through nearly anything.'),
  tennis: ball('Tennis ball', 16, { mass: .35, roll: 22, e: .72, sail: 1.5 }, 'Bouncy and light. A fan can blow it along.'),
  balloon: {
    name: 'Balloon', w: 2, h: 5, blurb: 'Tied down until the string goes. Leans in the wind, and pops loudly enough to wake a cat.',
    build(m, p) { p.b = m.body(p, 0, -78, [circle(20)], { mass: .06, inertia: 20, lift: -.13, air: 1.4, sail: 1.3, e: .3, mu: .2 }); m.tie(p, p.ox, p.oy - 4, 0, 20, 54); },
    snap: (m, p, e, how) => m.untie(p, e, how),
    pop(m, p, by) { if (p.done) return; p.done = true; p.b.off = p.rope.cut = true; p.b.last = m.say(p, 'pop', [by, p.b.moving && p.b.last]); m.fx('pop', p.b.x, p.b.y); m.noise(p); m.win(p, 'pop', p.b.last); },
  },
  books: {
    name: 'Books', w: 6, h: 3, loose: true, blurb: 'Knock one and they all go over. Good for crossing a gap.',
    build(m, p) { p.set = [0, 1, 2, 3, 4].map(i => m.body(p, -48 + i * 24, -24, [box(-5, -24, 5, 24)], { mass: .5, mu: .8, e: .02, n: i })); },
    touch(m, p, me, other, c) { // books are top-heavy: a bump down low still tips them forward
      if (me.a > -.12 && me.a < .12 && c.hit > 34 && (c.nx > .7 || c.nx < -.7) && m.awake(other)) { const d = (me === c.b ? c.nx : -c.nx) > 0 ? 1 : -1; if (me.w * d < 2.6) me.w = d * Math.min(6, Math.max(2.6, c.hit * .03)); me.vx = me.w * 24; }
    },
  },
  teeth: {
    name: 'Chattering teeth', w: 2, h: 2, loose: true, flips: true, blurb: 'One knock and off they go, chattering in a straight line.',
    build(m, p) { p.b = m.body(p, 0, -13, [poly([-17, 13], [-17, -9], [-13, -13], [13, -13], [17, -9], [17, 13])], { mass: .9, mu: .25, e: .1 }); },
    wake(m, p) { if (!p.on) { p.on = m.t; m.fx('chatter', p.b.x, p.b.y, 1, p); } },
    step(m, p) {
      if (!p.on || p.b.off) return; p.running = m.t - p.on < 9;
      if (!p.running) return; const b = p.b;
      if (m.stands(b) && b.a > -.6 && b.a < .6) { const want = 105 * p.dir - b.vx; b.vx += Math.max(-5, Math.min(5, want)); }
    },
  },
  toast: { name: 'Toast', w: 2, h: 2, loose: true, build(m, p) { p.b = m.body(p, 0, -15, [box(-15, -15, 15, 15)], { mass: .3, sail: .9, e: .15 }); } },

  // ---------- things to roll on ----------
  shelf: {
    name: 'Shelf', w: 8, h: 1, passive: true, blurb: 'It is a shelf. Things stay on it.',
    size: p => [p.w ?? 8, 1],
    build(m, p) { const w = (p.w ?? 8) * 10; m.fixed(p, 0, 0, [box(-w, -20, w, -8)]); },
  },
  crate: { name: 'Cupboard', w: 4, h: 5, blurb: 'A cupboard. It isn’t going anywhere.', passive: true, size: p => [p.w ?? 4, p.h ?? 5], build(m, p) { const w = (p.w ?? 4) * 10; m.fixed(p, 0, 0, [box(-w, (p.h ?? 5) * -20, w, 0)]); } },
  ramp: {
    name: 'Ramp', w: 8, h: 3, passive: true, flips: true, blurb: 'Gets things rolling, whichever way you point it.',
    size: p => [p.w ?? 8, (p.drop ?? 2) + 1],
    cells(p) { const w = p.w ?? 8, d = p.drop ?? 2, out = []; for (let i = 0; i < w; i++) for (let y = Math.floor(d * i / w); y <= Math.floor(d * (i + 1) / w + .5); y++) out.push([p.flip ? w - 1 - i : i, y]); return out; },
    // The slope starts a touch early, so that something dropped exactly on the edge rolls off instead of balancing there.
    build(m, p) { const w = (p.w ?? 8) * 10, d = (p.drop ?? 2) * 20; m.fixed(p, 0, 0, [m.face(p, poly([-w - 1, -d - 20], [w, -20], [w, -8], [-w - 1, -d - 8]))]); },
  },
  gutter: {
    name: 'Drainpipe', w: 5, h: 6, passive: true, flips: true, blurb: 'Turns a fall into a fast roll.',
    cells() { const out = []; for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) if (y > 3 || x < 3 || y > 2 && x < 4) out.push([x, y]); return out; },
    build(m, p) { m.fixed(p, 0, 0, quads(ARC.map(([c, s]) => [50 - 96 * c, -116 + 96 * s]), 6).map(q => m.face(p, q)), { mu: .3, e: 0 }); },
  },
  drum: {
    name: 'Drum', w: 4, h: 2, passive: true, blurb: 'Very bouncy and very loud. Wakes cats.',
    build(m, p) { m.fixed(p, 0, 0, [box(-38, -40, 38, 0)], { e: .1 }); },
    touch(m, p, me, other, c) {
      const up = me === c.b ? c.ny : -c.ny; if (up < .7 || c.hit < 70) return; // only the skin on top is springy
      other.vy = -Math.min(760, c.hit * .88); m.touched(other, p); if (m.t - (p.beat ?? -9) > .1) { p.beat = m.t; m.fx('boom', p.ox, p.oy - 40, c.hit / 500, p); m.noise(p); }
    },
  },
  seesaw: {
    name: 'Seesaw', w: 10, h: 3, flips: true, blurb: 'Drop something heavy on the high end to throw whatever sits on the low end.',
    cells() { const out = []; for (let x = 0; x < 10; x++) { if (x < 4) out.push([x, 0]); if (x < 7) out.push([x, 1]); out.push([x, 2]); } return out; },
    build(m, p) {
      p.b = m.body(p, 0, -32, [box(-96, -5, 96, 5), box(-97, -15, -92, 5), box(92, -15, 97, 5)], { mass: 1, inertia: 2600, mu: .8, e: .02, angle: p.flip ? [TILT[0], -TILT[1], -TILT[2]] : TILT });
      p.b.ix = p.b.iy = 0; m.world.hinges.push({ b: p.b, lo: -TILT[2], hi: TILT[2] }); m.fixed(p, 0, 0, [poly([-13, 0], [0, -26], [13, 0])], { mate: p });
    },
  },
  hoist: {
    name: 'Hoist', w: 8, h: 9, flips: true, blurb: 'Weigh down the bucket and the gate goes up.',
    cells() { const out = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 8; x++) if (x < 3 || x > 5 && x < 7 || !y) out.push([x, y]); return out; },
    build(m, p) {
      const o = { slideX: false, spin: false, mu: .5, e: 0, mate: p };
      p.bucket = m.body(p, -50, -112, [box(-28, 16, 28, 22), box(-28, -20, -24, 22), box(24, -20, 28, 22)], { ...o, mass: .8 });
      p.gate = m.body(p, 50, -30, [box(-5, -30, 5, 30)], { ...o, mass: 1.45, mu: .1 });
      p.bucket.pair = p.gate; p.gate.pair = p.bucket; m.world.pulleys.push({ a: p.bucket, b: p.gate, sum: p.bucket.y + p.gate.y, top: p.bucket.y, low: p.bucket.y + 86 });
    },
  },

  // ---------- things that set other things off ----------
  boot: {
    name: 'Boot', w: 4, h: 3, flips: true, blurb: 'Land something on its lid and it kicks what is in front.',
    build(m, p) { m.fixed(p, 0, 0, [m.face(p, box(-40, -44, 0, 0))], { mate: p }); p.b = m.kin(p, 0, 0, [m.face(p, poly([2, -34], [18, -34], [23, -20], [23, -4], [2, -4]))], { mate: p }); },
    touch(m, p, me, other, c) { if (me.role === 'kin' || p.go || !m.awake(other)) return; const up = me === c.b ? c.ny : -c.ny; if (up > .6) { p.go = p.b.last = m.say(p, 'boot', [other.last], other.part); p.at = m.t; m.fx('boing', p.ox, p.oy - 40); } },
    step(m, p) { if (!p.go) return; const t = m.t - p.at - .12, b = p.b; b.vx = t < 0 ? 0 : t < .095 ? 640 * p.dir : t < .3 ? 0 : (b.x - p.ox) * p.dir > 1 ? -90 * p.dir : 0; b.pushing = t > 0 && t < .11; },
  },
  button: {
    name: 'Button', w: 3, h: 1, blurb: 'Switches on everything electric. Needs a bit of weight.',
    build(m, p) { m.fixed(p, 0, 0, [poly([-26, 0], [-15, -13], [15, -13], [26, 0])]); },
    touch(m, p, me, other, c) { if (p.on || !m.awake(other) || !(other.mass >= .5 || c.hit > 160 || other.kin)) return; p.on = true; const e = m.say(p, 'press', [other.last], other.part); m.fx('click', p.ox, p.oy - 10); m.power(e); },
  },
  fan: {
    name: 'Fan', w: 3, h: 4, flips: true, plug: true, blurb: 'Plugged in. Blows light things away.',
    build(m, p) { m.fixed(p, 0, 0, [box(-20, -8, 20, 0), box(-5, -30, 5, -8), m.face(p, box(-14, -78, 8, -26))]); },
    power(m, p, e) { p.on = m.say(p, 'power', [e]); m.fx('whirr', p.ox, p.oy - 50, 1, p); },
    step(m, p) {
      if (!p.on) return; p.spin = Math.min(1, (p.spin ?? 0) + .004);
      const y0 = p.oy - 88, y1 = p.oy - 4;
      for (const b of m.moving) if (b.sail && !b.off && b.y > y0 && b.y < y1) {
        const d = (b.x - p.ox) * p.dir; if (d < 0 || d > 420 || !m.clear(p.ox + 14 * p.dir, b.y, b.x, b.y)) continue;
        b.wind = (520 - d * .7) * p.dir * p.spin; m.nudge(b, p.b ?? p, p.on, 40);
      }
      for (const k of m.parts) if (k.type === 'cake' && !k.out) { const d = (k.ox - p.ox) * p.dir; if (d > 0 && d < 400 && k.oy - 50 > y0 && k.oy - 50 < y1 && m.clear(p.ox + 14 * p.dir, k.oy - 50, k.ox - 36 * p.dir, k.oy - 50)) { k.out = true; m.win(k, 'blow', p.on); } }
    },
  },
  toaster: {
    name: 'Toaster', w: 3, h: 3, plug: true, flips: true, blurb: 'Plugged in. A moment later it lobs toast, and anything on top, over to one side.',
    build(m, p) { m.fixed(p, 0, 0, [box(-28, -40, 28, 0)]); p.slice = m.extra('toast', p); p.toast = p.slice.b = m.body(p.slice, 0, -34, [box(-15, -15, 15, 15)], { mass: .3, sail: .9, e: .15 }); p.toast.shy = p; m.hold(p.toast); },
    power(m, p, e) { p.on = m.say(p, 'power', [e]); p.at = m.t + .9; m.fx('tick', p.ox, p.oy - 30, 1, p); },
    step(m, p) {
      if (!p.on || p.fired) { if (p.fired && p.toast.shy && p.toast.y < p.oy - 58) p.toast.shy = null; return; } if (m.t < p.at) return;
      p.fired = true; const e = m.say(p, 'ding', [p.on], true); m.fx('ding', p.ox, p.oy - 44);
      for (const b of m.moving) if (b !== p.toast && !b.off && m.on(b, p)) { b.vy = -640; b.vx = 90 * p.dir; m.shove(b, p, e); }
      m.free(p.toast); p.toast.vy = -640; p.toast.vx = 90 * p.dir; m.shove(p.toast, p, e);
    },
  },
  radio: {
    name: 'Radio', w: 3, h: 2, plug: true, blurb: 'Plugged in. Plays one song, badly. Wakes cats.',
    build(m, p) { m.fixed(p, 0, 0, [box(-28, -34, 28, 0)]); },
    power(m, p, e) { p.on = m.say(p, 'power', [e]); m.fx('radio', p.ox, p.oy - 20, 1, p); m.noise(p); },
  },
  match: {
    name: 'Match', w: 4, h: 4, flips: true, blurb: 'Knock the plate and it lights. Burns string, pops balloons, launches rockets.',
    build(m, p) { m.fixed(p, 0, 0, [box(-38, -12, 38, 0), m.face(p, box(-38, -26, -2, -12)), m.face(p, box(25, -56, 35, -12))]); },
    touch(m, p, me, other, c) { if (p.on || !m.awake(other)) return; const up = me === c.b ? c.ny : -c.ny; if (up > .6 && c.x * p.dir < p.ox * p.dir + 4) { p.on = m.say(p, 'strike', [other.last], other.part); p.at = m.t; m.fx('strike', p.ox + 30 * p.dir, p.oy - 50, 1, p); } },
    step(m, p) { if (p.on && m.t - p.at > .25) m.burn(p.ox + 30 * p.dir, p.oy - 66, 30, p.on); },
  },
  cactus: {
    name: 'Cactus', w: 2, h: 3, blurb: 'Pops balloons.',
    build(m, p) { m.fixed(p, 0, 0, [box(-13, -20, 13, 0), box(-9, -56, 9, -20)]); },
    touch(m, p, me, other) { if (other.part.type === 'balloon' && !other.off) PARTS.balloon.pop(m, other.part, m.say(p, 'prick', [other.last], other.part)); },
  },
  rocket: {
    name: 'Rocket', w: 2, h: 4, blurb: 'Light it from below. Goes straight up, then goes bang.',
    build(m, p) { p.b = m.body(p, 0, -40, [box(-10, -18, 10, 24), poly([-10, -18], [0, -36], [10, -18])], { mass: 1.6, spin: false, slideX: false, lift: 0, mu: .1, e: 0 }); m.hold(p.b); },
    light(m, p, e) { if (p.lit) return; p.lit = m.say(p, 'fuse', [e]); p.at = m.t; m.fx('fuse', p.ox, p.oy - 10, 1, p); },
    step(m, p) {
      if (!p.lit || p.done) return; const t = m.t - p.at - .8; if (t < 0) return;
      if (!p.up) { p.up = true; m.free(p.b); m.shove(p.b, p, p.lit); m.fx('whoosh', p.b.x, p.b.y, 1, p); }
      p.b.vy = Math.max(-560, p.b.vy - 1500 / 240);
      if (t > 1.25) { p.done = true; p.b.off = true; m.fx('bang', p.b.x, p.b.y); m.noise(p); }
    },
  },
  anvil: {
    name: 'Anvil on a string', w: 3, h: 8, blurb: 'Hangs about until something burns or snips the string.',
    size: p => [3, p.h ?? 8],
    cells(p) { const h = p.h ?? 8, out = [[0, h - 2], [2, h - 2], [0, h - 1], [2, h - 1]]; for (let y = 0; y < h; y++) out.push([1, y]); return out; },
    build(m, p) {
      const top = p.oy - (p.h ?? 8) * 20 + 6; p.b = m.body(p, 0, -20, [poly([-28, -14], [28, -14], [18, 2], [-18, 2]), box(-20, 2, 20, 18)], { mass: 8, mu: .6, e: .03 });
      m.tie(p, p.ox, top, 0, -16, p.oy - 36 - top);
    },
    snap: (m, p, e, how) => m.untie(p, e, how),
  },
  scissors: {
    name: 'Scissors', w: 3, h: 2, flips: true, blurb: 'Land something on the handle to snip the string in front.',
    build(m, p) { m.fixed(p, 0, 0, [m.face(p, box(-30, -36, 14, -14))]); },
    touch(m, p, me, other, c) { if (p.on || !m.awake(other)) return; const up = me === c.b ? c.ny : -c.ny; if (up > .6) { p.on = m.say(p, 'snip', [other.last], other.part); p.at = m.t; m.fx('snip', p.ox + 30 * p.dir, p.oy - 20); m.cut(p.ox + 40 * p.dir, p.oy - 22, 18, p.on); } },
  },
  cat: {
    name: 'Cat', w: 4, h: 3, flips: true, blurb: 'Sleeps until there is a noise. Then pushes whatever is in front of it off the shelf.',
    build(m, p) { m.fixed(p, 0, 0, [m.face(p, box(-38, -34, 16, 0))], { mate: p }); p.b = m.kin(p, 0, 0, [m.face(p, box(2, -26, 20, -5))], { mate: p }); },
    hear(m, p, e) { if (p.on) return; p.on = p.b.last = m.say(p, 'wake', [e]); p.at = m.t; m.fx('meow', p.ox + 20 * p.dir, p.oy - 50, 1, p); },
    step(m, p) { if (!p.on) return; const t = m.t - p.at - .8, b = p.b; b.vx = t < 0 ? 0 : t < .5 ? 125 * p.dir : t < .9 ? 0 : (b.x - p.ox) * p.dir > 1 ? -100 * p.dir : 0; b.pushing = t > 0 && t < .5; },
  },

  // ---------- chores ----------
  bell: {
    name: 'Bell', w: 2, h: 2, blurb: 'Rings when touched. Wakes cats.',
    build(m, p) { m.fixed(p, 0, 0, [circle(15, 0, -11), box(-17, -5, 17, 0)], { e: .3 }); },
    touch(m, p, me, other, c) { if (!m.awake(other) || c.hit < 24 || m.t - (p.rang ?? -9) < .12) return; const first = p.rang === undefined; p.rang = m.t; m.fx('ring', p.ox, p.oy - 16, 1, p); if (!first) return; const e = m.say(p, 'ring', [other.last], other.part); m.noise(p); if (p.goal) m.win(p, 'ring', e); },
  },
  clock: {
    name: 'Alarm clock', w: 3, h: 3, blurb: 'Hit it with something.',
    build(m, p) { m.fixed(p, 0, 0, [circle(24, 0, -28), box(-20, -8, 20, 0)]); },
    touch(m, p, me, other, c) { if (!p.hit && m.awake(other) && c.hit > 12) { p.hit = true; m.fx('smash', p.ox, p.oy - 30); m.win(p, 'hush', other.last, other.part); } },
  },
  egg: {
    name: 'Egg', w: 2, h: 2, blurb: 'Needs a good knock, not a nudge.',
    build(m, p) { m.fixed(p, 0, 0, [circle(13, 0, -22), box(-10, -9, 10, 0)]); },
    touch(m, p, me, other, c) { if (!p.hit && m.awake(other) && c.hit * other.mass > 240) { p.hit = true; m.fx('crack', p.ox, p.oy - 24); m.win(p, 'crack', other.last, other.part); } },
  },
  pig: {
    name: 'Piggy bank', w: 3, h: 3, blurb: 'Only something very heavy will break it.',
    build(m, p) { p.b = m.fixed(p, 0, 0, [box(-24, -42, 24, 0)]); },
    touch(m, p, me, other, c) { if (!p.hit && m.awake(other) && c.hit * other.mass > 1300) { p.hit = true; p.b.off = true; m.fx('smash', p.ox, p.oy - 24); m.win(p, 'smash', other.last, other.part); } },
  },
  fly: {
    name: 'Fly', w: 2, h: 2, blurb: 'Anything that touches it will do.',
    build(m, p) { p.b = m.fixed(p, 0, 0, [circle(13, 0, -20)]); },
    touch(m, p, me, other) { if (!p.hit && m.awake(other)) { p.hit = true; p.b.off = true; m.fx('splat', p.ox, p.oy - 20); m.win(p, 'swat', other.last, other.part); } },
  },
  cake: { name: 'Birthday cake', w: 4, h: 3, blurb: 'Four candles. A fan would do it.', build(m, p) { m.fixed(p, 0, 0, [box(-32, -36, 32, 0)]); } },
  lamp: { name: 'Lamp', w: 3, h: 5, plug: true, blurb: 'Plugged in, like everything else with a cable.', build(m, p) { m.fixed(p, 0, 0, [box(-16, -6, 16, 0), box(-3, -60, 3, -6)]); }, power(m, p, e) { p.on = true; m.win(p, 'dark', e); } },
  telly: { name: 'Television', w: 5, h: 4, plug: true, blurb: 'Plugged in. Press the button.', build(m, p) { m.fixed(p, 0, 0, [box(-46, -66, 46, 0)]); }, power(m, p, e) { p.on = true; m.win(p, 'telly', e); } },
  kettle: { name: 'Kettle', w: 3, h: 3, plug: true, blurb: 'Plugged in. Press the button.', build(m, p) { m.fixed(p, 0, 0, [box(-24, -44, 24, 0)]); }, power(m, p, e) { p.on = m.t; m.win(p, 'boil', e); } },
  plate: {
    name: 'Plate', w: 4, h: 1, blurb: 'For toast.',
    build(m, p) { m.fixed(p, 0, 0, [poly([-38, -13], [-34, -14], [-22, 0], [-26, 0]), poly([38, -13], [34, -14], [22, 0], [26, 0]), box(-26, -5, 26, 0)], { mu: 1.4, e: 0 }); },
    step(m, p) {
      const b = m.moving.find(b => b.part.type === 'toast' && !b.off && !b.held && b.x > p.ox - 34 && b.x < p.ox + 34 && b.y > p.oy - 40 && b.y < p.oy);
      p.since = b ? p.since ?? m.t : undefined; if (b && !p.hit && m.t - p.since > .35) { p.hit = true; m.fx('clink', p.ox, p.oy - 8); m.win(p, 'serve', b.last, b.part); }
    },
  },
  bowl: {
    name: 'Goldfish bowl', w: 4, h: 3, blurb: 'Get something in there.',
    build(m, p) { m.fixed(p, 0, 0, [poly([-36, -52], [-30, -52], [-20, 0], [-28, 0]), poly([36, -52], [30, -52], [20, 0], [28, 0]), box(-28, -8, 28, 0)], { e: 0 }); },
    step(m, p) { const b = !p.hit && m.moving.find(b => !b.off && b.last && b.x > p.ox - 26 && b.x < p.ox + 26 && b.y > p.oy - 40 && b.y < p.oy); if (b) { p.hit = true; m.fx('splash', p.ox, p.oy - 40); m.win(p, 'plop', b.last, b.part); } },
  },
  can: {
    name: 'Watering can', w: 6, h: 5, flips: true, blurb: 'Push it from behind and it tips.', // hung from a bracket, with the plant below its spout
    cells() { const out = []; for (let x = 0; x < 6; x++) { out.push([x, 0], [x, 1], [x, 2]); if (x > 3) out.push([x, 3], [x, 4]); } return out; },
    build(m, p) { p.b = m.body(p, -12, -62, [m.face(p, box(-38, -38, 4, 0)), m.face(p, poly([4, -14], [32, -36], [37, -31], [4, 2]))], { mass: 1, inertia: 1500, mu: .6 }); p.b.ix = p.b.iy = 0; m.world.hinges.push({ b: p.b, lo: p.dir > 0 ? -.12 : -.9, hi: p.dir > 0 ? .9 : .12 }); p.b.calm = 2; },
    step(m, p) { if (p.b.a * p.dir > .42 && !p.hit) { p.hit = true; m.fx('pour', p.ox + 40 * p.dir, p.oy - 50, 1, p); m.win(p, 'pour', p.b.last); } if (!p.hit) p.b.w *= 1 - p.b.calm / 240; },
  },

  // ---------- Mort's own hand, which holds whatever starts the machine ----------
  hand: {
    name: 'Hand', w: 2, h: 5, blurb: 'One of Mort’s. It lets go when you press Go.',
    build(m, p) { p.load = m.extra(p.holds ?? 'marble', p); PARTS[p.load.type].build(m, p.load); p.b = p.load.b; m.hold(p.b); },
    step(m, p) { if (p.open || m.t < .5) return; p.open = true; m.free(p.b); m.shove(p.b, p, m.say(p, 'lift', [])); m.fx('flick', p.ox, p.oy - 30); },
  },
};
for (const [id, k] of Object.entries(PARTS)) k.id = id;
export const TOYS = ['shelf', 'ramp', 'gutter', 'drum', 'seesaw', 'books', 'marble', 'tennis', 'bowling', 'teeth', 'boot', 'button', 'fan', 'toaster', 'radio', 'cat', 'balloon', 'cactus', 'match', 'rocket', 'anvil', 'scissors', 'hoist'];
export const CHORES = ['bell', 'egg', 'clock', 'pig', 'cake', 'bowl', 'telly', 'can'];

export const sizeOf = p => PARTS[p.type].size ? PARTS[p.type].size(p) : [PARTS[p.type].w, PARTS[p.type].h];
export function cellsOf(p) {
  const k = PARTS[p.type], [w, h] = sizeOf(p); let list = k.cells?.(p);
  if (list && p.flip && p.type !== 'ramp') list = list.map(([x, y]) => [w - 1 - x, y]);
  if (!list) { list = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) list.push([x, y]); }
  return list.map(([x, y]) => [p.x + x, p.y + y]);
}
const CHAIR = [8, 9]; // Mort's corner, in cells
export const chairCells = side => side === 'right' ? [COLS - CHAIR[0], ROWS - CHAIR[1], ...CHAIR] : [0, ROWS - CHAIR[1], ...CHAIR];
const FLAT = new Set(['shelf', 'crate', 'boot', 'toaster', 'radio', 'cat', 'drum', 'fan', 'seesaw', 'telly']);
/** Why this part can't go here among those, or null if it can. */
export function trouble(p, others, side) {
  const [cx, cy, cw, ch] = chairCells(side), taken = new Map(), mine = cellsOf(p), key = (x, y) => y * 100 + x;
  for (const o of others) if (o !== p) for (const [x, y] of cellsOf(o)) taken.set(key(x, y), o);
  if (mine.some(([x, y]) => x < 0 || y < 0 || x >= COLS || y >= ROWS)) return 'out';
  if (mine.some(([x, y]) => x >= cx && x < cx + cw && y >= cy && y < cy + ch)) return 'chair';
  if (mine.some(([x, y]) => taken.has(key(x, y)))) return 'taken';
  if (PARTS[p.type].loose) { const [w, h] = sizeOf(p), y = p.y + h; for (let x = p.x; x < p.x + w; x++) if (y < ROWS && !FLAT.has(taken.get(key(x, y))?.type)) return 'falls'; }
  return null;
}
export const fits = (p, others, side) => !trouble(p, others, side);
/** The same part lowered onto whatever is under it, or null if nothing there would hold it. */
export function lower(p, others, side) {
  for (let q = { ...p }; ; q = { ...q, y: q.y + 1 }) { const t = trouble(q, others, side); if (!t) return q; if (t !== 'falls') return null; }
}

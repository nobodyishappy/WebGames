'use strict';
// One FIRE entry per weapon. A shot is a plain object; optional hooks:
//   upd(s, dt) runs each step, onHit(s, e) per enemy struck, onEnd(s) when life runs out.

function shot(o) {
  const s = { t: 0, ang: 0, spin: 0, vx: 0, vy: 0, r: 6, pierce: 999, rehit: 0, kb: 0, life: 1, frame: 0, hits: new Map(), ...o };
  G.shots.push(s);
  return s;
}
const shotsOf = (src) => G.shots.filter((s) => s.src === src && !s.dead);

/** True when this shot may damage enemy e now; records the hit. */
function tryHit(s, e) {
  const last = s.hits.get(e.id);
  if (last !== undefined && (!s.rehit || G.time - last < s.rehit)) return false;
  s.hits.set(e.id, G.time);
  return true;
}

function explode(x, y, r, dmg, src, kb, color = '#ffb347') {
  Grid.query(x, y, r, (e) => hurt(e, dmg, src, kb, e.x - x, e.y - y));
  G.fx.push({ k: 'boom', x, y, r, life: 0.32, max: 0.32 });
  fxBurst(x, y, color, 14, r * 2.6);
  Sound.play('boom');
}

function zone(o) {
  if (G.zones.length > 70) G.zones.shift();
  G.zones.push({ tickT: 0, t: 0, ...o, max: o.life });
}

/** Throw a glob of soup to (tx, ty); it leaves a damaging puddle. */
function lob(src, x, y, tx, ty, s, kind, r) {
  const T = 0.55;
  shot({
    k: 'glob', src, x, y, sx: x, sy: y, noHit: true, life: T, z: 0,
    upd(o) {
      const q = clamp(o.t / T, 0, 1);
      o.x = lerp(o.sx, tx, q);
      o.y = lerp(o.sy, ty, q);
      o.z = Math.sin(q * Math.PI) * 46;
    },
    onEnd() {
      zone({ k: kind, src, x: tx, y: ty, r: r * s.area, life: s.dur, tick: 0.35, dmg: src === 'hotpot' ? s.dmg * 0.22 : s.dmg });
      fxBurst(tx, ty, '#f4714a', 5, 70);
      Sound.play('splash');
    },
  });
}

/** Melee sweep around the chef, `half` radians either side of `mid`. */
function swing(w, s, mid, half, dir, R, k, time) {
  shot({
    k, src: w.id, x: G.p.x, y: G.p.y, noHit: true, life: time, mid, half, dir, R, lastQ: 0,
    upd(o) {
      const q = clamp(o.t / time, 0, 1);
      o.q = q;
      o.x = G.p.x;
      o.y = G.p.y;
      o.ang = mid + dir * lerp(-half, half, q);
      Grid.query(o.x, o.y, R, (e) => {
        const rel = angDiff(Math.atan2(e.y - o.y, e.x - o.x), mid) * dir;
        if (half < Math.PI && Math.abs(rel) > half + 0.15) return;
        if ((rel + half) / (2 * half) > q + 0.12) return;
        if (tryHit(o, e)) {
          hurt(e, s.dmg, w.id, s.kb, e.x - o.x, e.y - o.y);
          if (w.id === 'flambe') ignite(e, s.dmg * 0.4, 2.5, w.id);
          Sound.play('clang');
        }
      });
      if (w.id === 'flambe' && q - o.lastQ > 0.16) {
        o.lastQ = q;
        zone({ k: 'fire', src: w.id, x: o.x + Math.cos(o.ang) * R * 0.75, y: o.y + Math.sin(o.ang) * R * 0.75, r: 20, life: s.dur, tick: 0.35, dmg: s.dmg * 0.25 });
      }
    },
  });
  Sound.play('swing');
}

function ignite(e, dps, t, src) {
  e.burn = Math.max(e.burnT > 0 ? e.burn : 0, dps);
  e.burnT = Math.max(e.burnT, t);
  e.burnSrc = src;
}

/** Steer a shot toward its target, picking a new one when needed. */
function homing(s, dt, speed, turn) {
  if (!s.target || s.target.dead || s.hits.has(s.target.id)) s.target = nearestEnemy(s.x, s.y, 320, s.hits);
  if (s.target) {
    const want = Math.atan2(s.target.y - s.y, s.target.x - s.x);
    s.dir += clamp(angDiff(want, s.dir), -turn * dt, turn * dt);
  }
  s.vx = Math.cos(s.dir) * speed;
  s.vy = Math.sin(s.dir) * speed;
}

const FIRE = {
  knife(w, s) {
    for (let i = 0; i < s.amount; i++)
      later(i * 0.07, () => {
        const p = G.p;
        const a = Math.atan2(p.ay, p.ax);
        const off = s.amount > 1 ? rand(-9, 9) : 0;
        shot({ k: 'knife', src: w.id, x: p.x - Math.sin(a) * off, y: p.y + Math.cos(a) * off, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, ang: a, r: 6 * s.area, size: s.area, dmg: s.dmg, kb: s.kb, pierce: s.pierce, life: 1.5 });
        Sound.play('throw');
      });
  },
  pan(w, s) {
    for (let i = 0; i < s.amount; i++)
      later(i * 0.13, () => {
        const right = G.p.face > 0 === (i % 2 === 0);
        swing(w, s, right ? 0 : Math.PI, 1.45, right ? 1 : -1, 52 * s.area * (i > 1 ? 1.25 : 1), 'pan', 0.2);
      });
  },
  pin(w, s) {
    const p = G.p;
    const t = nearestEnemy(p.x, p.y, 400);
    const base = t ? Math.atan2(t.y - p.y, t.x - p.x) : Math.atan2(p.ay, p.ax);
    for (let i = 0; i < s.amount; i++) {
      const a = base + (i - (s.amount - 1) / 2) * 0.5;
      shot({ k: 'pin', src: w.id, x: p.x, y: p.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, ang: a, r: 15 * s.area, size: s.area, dmg: s.dmg, kb: s.kb, life: s.dur });
    }
    Sound.play('swing');
  },
  cutter(w, s) {
    const n = s.amount;
    for (let i = 0; i < n; i++)
      shot({
        k: 'cutter', src: w.id, x: G.p.x, y: G.p.y, r: 10 * Math.sqrt(s.area), size: Math.sqrt(s.area), dmg: s.dmg, kb: s.kb, rehit: 0.45, life: s.dur, a0: (i / n) * TAU, spin: 14,
        upd(o) {
          const grow = clamp(Math.min(o.t / 0.25, o.life / 0.2), 0, 1);
          const a = o.a0 + o.t * s.speed;
          o.x = G.p.x + Math.cos(a) * 50 * s.area * grow;
          o.y = G.p.y + Math.sin(a) * 50 * s.area * grow;
        },
      });
    w.t += s.dur;
    Sound.play('throw');
  },
  torch(w, s) {
    const t = nearestEnemy(G.p.x, G.p.y, 200);
    const base = t ? Math.atan2(t.y - G.p.y, t.x - G.p.x) : Math.atan2(G.p.ay, G.p.ax);
    const R = 66 * s.area;
    for (let i = 0; i < s.amount; i++) {
      const offset = (i / s.amount) * TAU;
      shot({
        k: 'flame', src: w.id, x: G.p.x, y: G.p.y, noHit: true, life: s.dur, ang: base + offset, R, tickT: 0, puff: 0, rehit: 0.15,
        upd(o, dt) {
          o.x = G.p.x;
          o.y = G.p.y;
          const e = i === 0 && nearestEnemy(o.x, o.y, 200);
          if (e) o.ang += clamp(angDiff(Math.atan2(e.y - o.y, e.x - o.x), o.ang), -3.4 * dt, 3.4 * dt);
          o.puff += dt;
          while (o.puff > 0.016) {
            o.puff -= 0.016;
            if (G.fx.length > 400) continue;
            const a = o.ang + rand(-0.3, 0.3);
            const v = (R / 0.34) * rand(0.75, 1.1);
            G.fx.push({ k: 'fl', x: o.x + Math.cos(a) * 10, y: o.y + Math.sin(a) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.34, max: 0.34 });
          }
          o.tickT -= dt;
          if (o.tickT > 0) return;
          o.tickT = 0.15;
          Sound.play('flame');
          Grid.query(o.x, o.y, R, (en) => {
            const da = angDiff(Math.atan2(en.y - o.y, en.x - o.x), o.ang);
            if (Math.abs(da) > 0.45 && dist2(en.x, en.y, o.x, o.y) > 22 * 22) return;
            hurt(en, s.dmg, w.id, s.kb, en.x - o.x, en.y - o.y);
            ignite(en, s.dmg * 1.3, 2.2, w.id);
          });
        },
      });
    }
    w.t += s.dur;
  },
  ladle(w, s) {
    const ts = randomVisible(s.amount);
    for (let i = 0; i < s.amount; i++)
      later(i * 0.12, () => {
        const p = G.p;
        const e = ts[i];
        const a = rand(TAU);
        const tx = e ? clamp(e.x, p.x - 170, p.x + 170) : p.x + Math.cos(a) * 80;
        const ty = e ? clamp(e.y, p.y - 130, p.y + 130) : p.y + Math.sin(a) * 80;
        lob(w.id, p.x, p.y - 8, tx, ty, s, 'soup', 26);
      });
    Sound.play('pop');
  },
  whisk(w, s) {
    const used = new Set();
    for (let i = 0; i < s.amount; i++) {
      const p = G.p;
      const t = nearestEnemy(p.x, p.y, 220, used);
      if (t) used.add(t.id);
      const a = t ? Math.atan2(t.y - p.y, t.x - p.x) : rand(TAU);
      const reach = t ? clamp(Math.hypot(t.x - p.x, t.y - p.y), 60, 130) : 90;
      const pull = 58 * s.area;
      shot({
        k: 'whisk', src: w.id, x: p.x, y: p.y, r: 17 * s.area, size: s.area, dmg: s.dmg, rehit: 0.28, life: 8, spin: 20, phase: 'out', gone: 0, pull,
        upd(o, dt) {
          if (o.phase === 'out') {
            o.x += Math.cos(a) * s.speed * dt;
            o.y += Math.sin(a) * s.speed * dt;
            if ((o.gone += s.speed * dt) >= reach) {
              o.phase = 'stay';
              o.until = o.t + s.dur;
            }
          } else if (o.phase === 'stay') {
            pullIn(o.x, o.y, pull, 2.6 * dt);
            if (o.t > o.until) o.phase = 'back';
          } else {
            const dx = G.p.x - o.x;
            const dy = G.p.y - o.y;
            const d = Math.hypot(dx, dy);
            if (d < 14) o.dead = true;
            o.x += (dx / d) * s.speed * 1.2 * dt;
            o.y += (dy / d) * s.speed * 1.2 * dt;
          }
        },
      });
    }
    Sound.play('throw');
  },
  toaster(w, s) {
    for (let i = 0; i < s.amount; i++)
      later(i * 0.09, () => {
        shot({
          k: 'toast', src: w.id, x: G.p.x, y: G.p.y - 10, r: 7 * s.area, size: s.area, dmg: s.dmg, kb: s.kb, pierce: s.pierce, life: s.dur, spin: 9, dir: -Math.PI / 2 + rand(-0.9, 0.9),
          upd(o, dt) {
            if (o.t < 0.16) {
              o.vx = Math.cos(o.dir) * 150;
              o.vy = Math.sin(o.dir) * 150;
            } else homing(o, dt, s.speed, 11);
          },
        });
        Sound.play('pop');
      });
  },
  cleaver(w, s) {
    for (let i = 0; i < s.amount; i++)
      later(i * 0.14, () => {
        const p = G.p;
        shot({
          k: 'cleaver', src: w.id, x: p.x, y: p.y - 8, vx: p.face * 34 + rand(-62, 62), vy: -s.speed * rand(0.92, 1.05), r: 12 * s.area, size: s.area, dmg: s.dmg, kb: s.kb, pierce: s.pierce, life: 2.2, spin: 13 * p.face,
          upd(o, dt) { o.vy += 520 * dt; },
        });
        Sound.play('swing');
      });
  },
  pepper(w, s) {
    const p = G.p;
    Grid.query(p.x, p.y, 42 * s.area, (e) => {
      hurt(e, s.dmg, w.id, s.kb, e.x - p.x, e.y - p.y);
      e.slowT = 0.7;
    });
  },
  cooker(w, s) {
    for (let i = 0; i < s.amount; i++) {
      const a = rand(TAU);
      const d = i ? rand(35, 70) : 0;
      shot({
        k: 'cooker', src: w.id, x: G.p.x + Math.cos(a) * d, y: G.p.y + 6 + Math.sin(a) * d, noHit: true, life: 1 + i * 0.15,
        onEnd: (o) => { explode(o.x, o.y, 60 * s.area, s.dmg, w.id, s.kb); shake(3); },
      });
    }
    Sound.play('whistle');
  },
  forks(w, s) {
    const ts = randomVisible(s.amount);
    ts.forEach((e, i) =>
      later(i * 0.06, () => {
        const T = 0.24;
        shot({
          k: 'fork', src: w.id, x: e.x, y: e.y, noHit: true, life: T, size: s.area, z: 200,
          upd(o) {
            if (!e.dead) { o.x = e.x; o.y = e.y; }
            o.z = (1 - clamp(o.t / T, 0, 1)) * 220;
          },
          onEnd(o) {
            Grid.query(o.x, o.y, 17 * s.area, (en) => hurt(en, s.dmg, w.id, s.kb, en.x - o.x, en.y - o.y));
            G.fx.push({ k: 'forkstuck', x: o.x, y: o.y, life: 0.35, max: 0.35, size: s.area });
            fxRing(o.x, o.y, 18 * s.area, '#c5d0de', 0.2);
          },
        });
      })
    );
    if (ts.length) Sound.play('throw');
  },

  // ---------------------------------------------------------------- fusions
  omakase(w, s) {
    const arms = s.amount + 1;
    w.a += 0.31;
    for (let i = 0; i < arms; i++) {
      const a = w.a + (i / arms) * TAU;
      shot({ k: 'knife', src: w.id, x: G.p.x + Math.cos(a) * 10, y: G.p.y + Math.sin(a) * 10, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, ang: a, r: 7 * s.area, size: 1.15 * s.area, gold: true, dmg: s.dmg, kb: s.kb, pierce: s.pierce, life: 1.1 });
    }
    Sound.play('throw');
  },
  flambe(w, s) {
    for (let i = 0; i < s.amount; i++) later(i * 0.25, () => swing(w, s, w.a, Math.PI, i % 2 ? -1 : 1, 70 * s.area, 'flambe', 0.42));
    w.a += 1.3;
    Sound.play('flame');
  },
  pizzaiolo(w, s) {
    while (shotsOf(w.id).length < s.amount) {
      const a = rand(TAU);
      shot({
        k: 'pizza', src: w.id, x: G.p.x, y: G.p.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, rehit: 0.35, life: 1e9, spin: 7,
        upd(o) {
          const st = w.s; // permanent, so always read current stats
          o.r = 27 * st.area;
          o.size = st.area;
          o.dmg = st.dmg;
          o.kb = st.kb;
          // stay close enough to the chef to protect them, whatever the screen size
          const hw = Math.min(G.view.w / 2 - o.r * 0.6, 190);
          const hh = Math.min(G.view.h / 2 - o.r * 0.6, 135);
          const rx = o.x - G.p.x;
          const ry = o.y - G.p.y;
          const v = st.speed / (Math.hypot(o.vx, o.vy) || 1);
          o.vx *= v;
          o.vy *= v;
          if (Math.abs(rx) > hw) { o.vx = -Math.sign(rx) * Math.abs(o.vx); o.x = G.p.x + Math.sign(rx) * hw; }
          if (Math.abs(ry) > hh) { o.vy = -Math.sign(ry) * Math.abs(o.vy); o.y = G.p.y + Math.sign(ry) * hh; }
        },
      });
    }
  },
  hotpot(w, s) {
    shot({
      k: 'hotpot', src: w.id, x: G.p.x, y: G.p.y + 6, noHit: true, life: 0.8,
      onEnd(o) {
        explode(o.x, o.y, 66 * s.area, s.dmg, w.id, s.kb, '#ff5a2a');
        shake(4);
        for (let i = 0; i < s.amount; i++)
          later(i * 0.05, () => {
            const a = (i / s.amount) * TAU * 2 + rand(0.5);
            const d = rand(50, 165);
            lob(w.id, o.x, o.y - 10, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.8, s, 'lava', 25);
          });
      },
    });
    Sound.play('whistle');
  },
  cyclone(w, s) {
    while (shotsOf(w.id).length < s.amount) {
      const i = shotsOf(w.id).length;
      shot({
        k: 'cyclone', src: w.id, x: G.p.x, y: G.p.y, rehit: 0.25, life: 1e9, i,
        upd(o, dt) {
          const st = w.s;
          o.r = 30 * st.area;
          o.size = st.area;
          o.dmg = st.dmg;
          const a = o.t * 0.9 + (i / st.amount) * TAU;
          const d = 78 + Math.sin(o.t * 0.7 + i) * 34;
          o.x = lerp(o.x, G.p.x + Math.cos(a) * d * 1.25, 1 - Math.exp(-4 * dt));
          o.y = lerp(o.y, G.p.y + Math.sin(a) * d * 0.9, 1 - Math.exp(-4 * dt));
          pullIn(o.x, o.y, 88 * st.area, 2.2 * dt);
        },
      });
    }
  },
  croque(w, s) {
    for (let i = 0; i < s.amount; i++)
      later(i * 0.08, () => {
        shot({
          k: 'croque', src: w.id, x: G.p.x, y: G.p.y - 10, r: 10, size: 1, dmg: 0, pierce: 1, life: s.dur, spin: 5, dir: -Math.PI / 2 + rand(-1.4, 1.4),
          upd(o, dt) {
            if (o.t < 0.2) {
              o.vx = Math.cos(o.dir) * 170;
              o.vy = Math.sin(o.dir) * 170;
            } else homing(o, dt, s.speed, 9);
          },
          onHit: (o) => explode(o.x, o.y, 40 * s.area, s.dmg, w.id, s.kb),
        });
        Sound.play('pop');
      });
  },
};

function pullIn(x, y, r, k) {
  Grid.query(x, y, r, (e) => {
    if (e.prop) return;
    const f = k * (1 - e.kbr * 0.9);
    e.x += (x - e.x) * f;
    e.y += (y - e.y) * f;
  });
}

function updateWeapons(dt) {
  // copy: a fusion can swap the list while we iterate
  for (const w of G.p.weapons.slice()) {
    w.t -= dt;
    let guard = 4;
    while (w.t <= 0 && guard--) {
      w.t += w.s.cd;
      FIRE[w.id](w, w.s);
    }
  }
}

function updateShots(dt) {
  for (let i = 0; i < G.shots.length; i++) {
    const s = G.shots[i];
    if (s.dead) continue;
    s.t += dt;
    s.life -= dt;
    if (s.upd) s.upd(s, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.spin) s.ang += s.spin * dt;
    if (!s.noHit)
      Grid.query(s.x, s.y, s.r, (e) => {
        if (s.dead || !tryHit(s, e)) return;
        if (s.onHit) s.onHit(s, e);
        else {
          const moving = s.vx || s.vy;
          hurt(e, s.dmg, s.src, s.kb, moving ? s.vx : e.x - G.p.x, moving ? s.vy : e.y - G.p.y);
        }
        if (!e.prop && --s.pierce <= 0) s.dead = true;
      });
    if (s.life <= 0 && !s.dead) {
      s.dead = true;
      if (s.onEnd) s.onEnd(s);
    }
    if (s.hits.size > 500) s.hits.clear();
  }
  compact(G.shots);

  for (const z of G.zones) {
    z.t += dt;
    z.life -= dt;
    z.tickT -= dt;
    if (z.life <= 0) { z.dead = true; continue; }
    if (z.tickT > 0) continue;
    z.tickT = z.tick;
    Grid.query(z.x, z.y, z.r, (e) => {
      hurt(e, z.dmg, z.src);
      e.slowT = Math.max(e.slowT, 0.3);
      if (z.k === 'fire') ignite(e, z.dmg, 1.5, z.src);
    });
  }
  compact(G.zones);
}

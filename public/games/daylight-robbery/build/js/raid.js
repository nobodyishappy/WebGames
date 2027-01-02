// Moths: nests, the light that wakes them, raids, and everything that shoots back. Works on a World.
import { BUILD, MOTHS, LEVELS, I } from './data.js'; import { clamp, norm, TAU, rng } from './math.js';
const DT = 1 / 30, WARN = 90, PRICE = { crawler: 1, spitter: 2, bomber: 3, brute: 9, queen: 50 };

export function setup(w) {
  const on = LEVELS[w.g.level].raid > 0; w.r = rng(w.seed + 99); w.nests = on ? w.spots.map((c, k) => nest(c, w.id === 'hollow' ? 2 + k % 3 : 1)) : []; w.moths = []; w.bombs = []; w.meter = 0; w.warn = null; w.raids = 0; w.quiet = 0; w.calm = 0; w.lost = 0; w.mid = 1;
}
const nest = (c, lv) => ({ c, lv, hp: 900 * lv, max: 900 * lv, t: 0, wake: 0 });
export const dump = (w) => ({ nests: w.nests, moths: w.moths.map(({ tb, ...m }) => m), meter: w.meter, warn: w.warn, raids: w.raids, quiet: w.quiet, lost: w.lost, fight: w.fight });
export function restore(w, d) { Object.assign(w, structuredClone(d)); w.bombs = []; w.mid = 1 + Math.max(0, ...w.moths.map((m) => m.id)); }

/** How bright a building is, as a moth sees it. */
export const glow = (b) => { const S = BUILD[b.t]; if (b.t === 'lamp') return b.busy ? S.lt : 3; return S.lt + (b.busy ? (b.draws ?? 0) * 8 : 0); };
const P3 = (w, c) => { const P = w.B.pos; return [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]]; };
const gap = (w, p, q) => { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2]; return Math.sqrt(x * x + y * y + z * z) * w.B.R; };
const gapTo = (w, p, c) => { const P = w.B.pos, x = p[0] - P[c * 3], y = p[1] - P[c * 3 + 1], z = p[2] - P[c * 3 + 2]; return Math.sqrt(x * x + y * y + z * z) * w.B.R; };
/** The brightest thing from where this point is. */
export function brightest(w, p) { let best = null, bs = 0; for (const b of w.all.values()) { const g = glow(b); if (g < 1) continue; const s = g / (14 + gapTo(w, p, b.c)); if (s > bs) { bs = s; best = b; } } return best; }

/** What a raid is made of, from its strength. */
export function muster(w, r = w.r) {
  const g = w.g, L = LEVELS[g.level], n = w.raids, out = {}; let pts = (4 + 1.2 * Math.min(n, 20) * Math.min(1, .3 + (w.drawn ?? 0) / 25) + 1.5 * Math.pow(w.drawn ?? 0, .75)) * L.raid * (1 + .08 * (w.nests[0]?.lv ?? 1)); pts = Math.min(pts, 260); const kinds = [['crawler', 5]]; if (n >= 2) kinds.push(['spitter', 2]); if (n >= 4) kinds.push(['bomber', 1.6]); if (n >= 6) kinds.push(['brute', .5]);
  if (n >= 14 && n % 4 === 2) { out.queen = 1; pts -= PRICE.queen * .6; } while (pts > 0) { const k = r.weigh(kinds); if (PRICE[k] > pts && k !== 'crawler') { pts -= 1; out.crawler = (out.crawler ?? 0) + 1; continue; } pts -= PRICE[k]; out[k] = (out[k] ?? 0) + 1; } return out;
}
export function hatch(w, kind, p, lead = {}) { const M = MOTHS[kind], r = w.r, hp = M.hp * (1 + .05 * Math.min(w.raids, 20)) * (w.g.level === 'hard' ? 1.25 : 1); const m = { id: w.mid++, k: kind, p: norm(p), hp, max: hp, cd: r() * M.cd, tgt: 0, slow: 0, ph: r() * TAU, h: 0, v: [0, 0, 1], ...lead }; w.moths.push(m); return m; }
const around = (w, c, rad) => { const p = P3(w, c), a = w.r() * TAU, d = Math.sqrt(w.r()) * rad / w.B.R, u = w.B.dir(c, 0), v = w.B.dir(c, 1); return norm(p.map((x, k) => x + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * d)); };

export function hurt(w, b, dmg, by) {
  for (const s of w.by.shield) if (s.pool > 0 && w.B.far(s.c, b.c) <= BUILD.shield.range) { const t = Math.min(s.pool, dmg); s.pool -= t; dmg -= t; w.tell('block', { b: s, p: by }); if (dmg <= 0) return; }
  b.hp -= dmg; b.hit = w.tick; w.tell('bite', { b }); if (b.hp > 0) return; const keep = { free: 1, r: b.r ?? undefined, f: b.f || undefined, e: b.e, mode: b.mode, void: b.void, sl: b.sl?.map((s) => ({ i: s.i, m: s.m })) }; if (b.t === 'burner') delete keep.f; w.lost++; w.tell('lost', { b }); w.remove(b.id, true); w.plan(b.t, b.c, b.d, keep); w.g.note('lost', w, b);
}
function wound(w, m, dmg) { m.hp -= dmg; m.hit = w.tick; if (m.hp > 0 || m.dead) return; m.dead = true; w.g.spoils(MOTHS[m.k].dust, w); w.tell('die', { m }); }
function wreck(w, n) { w.nests.splice(w.nests.indexOf(n), 1); w.g.spoils(25 * n.lv, w); w.tell('nest', { c: n.c }); w.g.note('nest', w); if (!w.nests.length) { w.quiet = 1800; w.meter = 0; w.warn = null; } }
function splash(w, p, rad, dmg, air = true) { for (const m of w.moths) if (!m.dead && (air || !MOTHS[m.k].air)) { const d = gap(w, m.p, p); if (d < rad + MOTHS[m.k].size * .4) wound(w, m, dmg * (1 - .5 * d / (rad + 1))); } for (const n of [...w.nests]) if (gapTo(w, p, n.c) < rad + 1.5) hitNest(w, n, dmg); }
function hitNest(w, n, dmg) { n.hp -= dmg; n.wake = 12; if (n.hp <= 0 && w.nests.includes(n)) wreck(w, n); }

export function step(w) {
  const g = w.g, L = LEVELS[g.level], me = g.me.w === w.id && !g.me.trip && g.me.hp > 0 ? g.me : null; if (!L.raid) { posts(w, me); return; }
  if (w.tick % 30 === 0) clock(w, g, L, me);
  if (w.warn && (w.warn.t -= DT) <= 0) { const n = w.nests.find((n) => n.c === w.warn.from) ?? w.nests[0]; if (n) { const r = w.r; for (const k in w.warn.list) for (let i = 0; i < w.warn.list[k]; i++) hatch(w, k, around(w, n.c, 5), { raid: w.raids + 1, lane: (r() - .5) * 2 }); w.raids++; w.fight = true; g.note('raid', w); w.tell('raid', { c: n.c }); } w.warn = null; w.meter = 0; w.calm = 0; }
  let looks = 6; for (const m of w.moths) { if (m.dead) continue; move(w, m, me, () => looks-- > 0); } if (w.moths.some((m) => m.dead)) { w.moths = w.moths.filter((m) => !m.dead); if (w.fight && !w.moths.some((m) => m.raid)) { w.fight = false; g.note('held', w); } }
  guns(w, me); for (const b of w.bombs) { b.t += DT; if (b.home) { const m = w.moths.find((q) => q.id === b.home); if (m) b.to = m.p; } if (b.t >= b.T) { b.done = true; splash(w, b.to, b.blast, b.dmg, b.air); w.tell('boom', { p: b.to, r: b.blast, h: b.h ?? 0 }); } } if (w.bombs.some((b) => b.done)) w.bombs = w.bombs.filter((b) => !b.done); posts(w, me);
}
function clock(w, g, L, me) {
  if (!w.nests.length) { if (w.quiet > 0 && (w.quiet -= 1) <= 0) land(w); return; }
  for (const n of w.nests) { n.hp = Math.min(n.max, n.hp + n.max * .001); if ((n.t += 1) > 1500 && n.lv < 8) { n.t = 0; n.lv++; n.max = 900 * n.lv; n.hp += 900; } if (n.wake > 0) n.wake--; const close = me && gapTo(w, me.p, n.c) < 15, guards = w.moths.filter((m) => m.nest === n.c).length; if ((n.wake > 0 || close) && guards < 3 + 2 * n.lv && w.tick % 90 === 0) for (let k = 0; k < 2; k++) hatch(w, w.r() < .25 && n.lv > 1 ? 'spitter' : 'crawler', around(w, n.c, 2.5), { nest: n.c }); }
  const ready = g.time > L.first * 60 && g.known.has('gun') || w.raids > 0; if (!w.all.size || w.warn || w.moths.some((m) => m.raid)) return; w.meter = Math.min(ready ? 100 : 85, w.meter + (.045 + .022 * Math.sqrt(w.drawn ?? 0)) * (L.raid > 1 ? 1.5 : 1));
  if (w.meter >= 100) { let best = null, bd = 1e9; for (const n of w.nests) { const b = brightest(w, P3(w, n.c)); if (!b) continue; const d = w.B.walk(n.c, b.c); if (d < bd) { bd = d; best = [n, b]; } } if (!best) { w.meter = 60; return; } w.warn = { t: WARN, from: best[0].c, to: best[1].c, list: muster(w) }; g.note('warn', w); }
}
/** A new nest falls out of the sky, far from anything you have built. */
function land(w) { for (let k = 0; k < 200; k++) { const c = w.r.int(0, w.B.size - 1); if (w.B.corner[c] || w.kind[c] !== 0 || w.B.foot(c, 0, 5).some((a) => w.at[a] || w.kind[a]) || [...w.all.values()].some((b) => w.B.far(b.c, c) < 18)) continue; w.nests.push(nest(c, 1 + Math.floor(w.raids / 6))); w.tell('pod', { c }); w.g.note('pod', w); return; } w.quiet = 60; }

function move(w, m, me, may) {
  const M = MOTHS[m.k], R = w.B.R; m.cd -= DT; if (m.fed && m.raid && (m.fed += DT) > (w.g.level === 'hard' ? 150 : 80)) { m.dead = true; w.tell('leave', { m }); return; } if (m.slow > 0) m.slow -= DT; let to, b = null, prey = null, reach = M.r;
  if (me && gap(w, me.p, m.p) < (m.nest ? 16 : 6) && !M.air) prey = me; if (prey) to = prey.p; else if (m.nest) { to = P3(w, m.nest); if (gap(w, m.p, to) < 4) to = null; } else { b = m.tb; if (!b || b.hp <= 0 || !w.all.has(b.id)) { b = m.tb = null; if (may()) { b = m.tb = brightest(w, m.p); m.tgt = b?.id ?? 0; } } if (b) { to = P3(w, b.c); reach += (BUILD[b.t].s - 1) / 2; } }
  const up = M.fly + (M.fly ? Math.sin(w.tick * .05 + m.ph) * .4 : 0); m.h += (up - m.h) * .05; if (!to) return; const d = gap(w, m.p, to);
  if (d <= reach) { if (m.cd <= 0) { m.cd = M.cd; m.fed ||= .01; if (prey) g_hit(w, M.dmg); else if (b) { if (M.blast) { w.tell('boom', { p: m.p, r: M.blast, h: 0, foe: 1 }); for (const o of near(w, m.p, M.blast)) hurt(w, o, M.dmg * (o === b ? 1 : .5), m.p); } else { if (M.r > 3) w.tell('spit', { a: m.p, h: m.h, b: to }); hurt(w, b, M.dmg, m.p); } } } if (!M.air) return; }
  const p = m.p, k = p[0] * to[0] + p[1] * to[1] + p[2] * to[2]; let t = [to[0] - p[0] * k, to[1] - p[1] * k, to[2] - p[2] * k]; const l = Math.hypot(...t) || 1; t = [t[0] / l, t[1] / l, t[2] / l]; const s = [p[1] * t[2] - p[2] * t[1], p[2] * t[0] - p[0] * t[2], p[0] * t[1] - p[1] * t[0]], sway = (m.lane ?? 0) * clamp((d - 6) / 30, 0, .7) + Math.sin(w.tick * .04 + m.ph) * (M.air && d < 6 ? 1.1 : .25); t = norm([t[0] + s[0] * sway, t[1] + s[1] * sway, t[2] + s[2] * sway]); const sp = M.sp * (m.slow > 0 ? .5 : 1) * DT / R, q = norm([p[0] + t[0] * sp, p[1] + t[1] * sp, p[2] + t[2] * sp]);
  if (!M.fly) { const o = w.on(w.B.cell(...q)); if (o && o !== b && !o.t.startsWith('belt') && o.t !== 'tunnel') { m.v = t; if (m.cd <= 0) { m.cd = M.cd; m.fed ||= .01; hurt(w, o, M.dmg, p); } return; } } m.p = q; m.v = t;
}
const g_hit = (w, d) => w.g.ouch(d);
const near = (w, p, r) => { const out = new Set(), c = w.B.cell(...p); for (const a of w.B.near(c, r)) { const o = w.on(a); if (o) out.add(o); } return out; };

function aim(w, p, S, air, min = 0) { let best = null, bd = S.range; for (const m of w.moths) { if (m.dead) continue; const A = MOTHS[m.k]; if (S.ground && A.air) continue; let d = gap(w, m.p, p) - A.size * .4; if (d < min || d > S.range) continue; if (air && !A.air && !A.fly) d += 4; if (d < bd) { bd = d; best = m; } } return best; }
function guns(w, me) {
  const up = w.g.up.gun, busy = w.moths.length > 0; for (const t of ['gun', 'mortar', 'rack', 'arc']) { const S = BUILD[t]; for (const b of w.by[t]) {
    if (b.cd > 0) b.cd -= DT; b.busy = 0; if (!busy && !(t !== 'arc' && w.nests.length) || b.cd > 0) continue; if (S.mw && b.sat < .3) continue; if (S.ammo && !b.shots) { if (!b.n) continue; } const p = P3(w, b.c); let m = busy ? aim(w, p, S, t === 'arc', S.min) : null, n = null; if (!m && t !== 'arc') n = w.nests.find((n) => w.B.far(n.c, b.c) < S.range + 1); if (!m && !n) { b.cd = .2; continue; }
    b.busy = 1; b.cd = S.cd; if (S.ammo) { if (!b.shots) { b.n--; b.shots = S.shots; w.used[I[S.ammo]]++; } b.shots--; } const to = m ? m.p : P3(w, n.c), h = m ? m.h + MOTHS[m.k].size * .3 : 1; b.aim = to;
    if (t === 'gun') { w.tell('shot', { b, to, h }); m ? wound(w, m, S.dmg * up) : hitNest(w, n, S.dmg * up); }
    else if (t === 'arc') { let hit = [m], last = m; for (let k = 0; k < 2; k++) { let nx = null, nd = 4.5; for (const q of w.moths) if (!q.dead && !hit.includes(q)) { const d = gap(w, q.p, last.p); if (d < nd) { nd = d; nx = q; } } if (!nx) break; hit.push(last = nx); } w.tell('zap', { b, way: hit.map((q) => [q.p, q.h]) }); hit.forEach((q, k) => { q.slow = 1.5; wound(w, q, S.dmg * up * (MOTHS[q.k].fly ? 1.5 : 1) * (1 - k * .25)); }); }
    else { const d = gap(w, p, to), T = t === 'mortar' ? .5 + d * .045 : .4 + d * .035; let q = to; if (m && t === 'mortar') { const M = MOTHS[m.k]; q = norm(to.map((v, k) => v + m.v[k] * M.sp * T * .8 / w.B.R)); } w.bombs.push({ from: p, to: q, t: 0, T, dmg: S.dmg * up, blast: S.blast, air: t === 'rack', home: t === 'rack' && m ? m.id : 0, kind: t, h: m ? m.h : 0 }); w.tell('lob', { b, t }); }
  } }
  if (me) { me.cd = Math.max(0, (me.cd ?? 0) - DT); if (!me.cd) { const m = busy ? aim(w, me.p, { range: 10 }, false) : null, n = m ? null : w.nests.find((n) => gapTo(w, me.p, n.c) < 9); if (m || n) { me.cd = .3; w.tell('mine', { to: m ? m.p : P3(w, n.c), h: m ? m.h + .5 : 1 }); m ? wound(w, m, 11 * up) : hitNest(w, n, 11 * up); } } }
}
function posts(w, me) {
  for (const s of w.by.shield) { const S = BUILD.shield; if (s.sat > .2 && s.pool < S.pool) s.pool = Math.min(S.pool, s.pool + S.pool / 50 * DT * s.sat); } if (w.tick % 30) return; const free = [...w.ghosts.values()].filter((g) => g.free), safe = (c) => !w.moths.some((m) => gapTo(w, m.p, c) < 9);
  for (const b of w.by.repair) { b.busy = 0; if (b.sat < .2) continue; const S = BUILD.repair; for (const o of w.all.values()) if (o.hp < BUILD[o.t].hp && w.B.far(o.c, b.c) <= S.range) { o.hp = Math.min(BUILD[o.t].hp, o.hp + 25 + BUILD[o.t].hp * .03); b.busy = 1; if (w.watched) w.tell('mend', { a: b, b: o }); } for (let k = 0; k < 2; k++) { const i = free.findIndex((g) => w.B.far(g.c, b.c) <= S.range && safe(g.c)); if (i < 0) break; w.tell('mend', { a: b, b: free[i] }); w.raise(free[i]); free.splice(i, 1); b.busy = 1; } }
  if (me) for (const o of w.all.values()) if (o.hp < BUILD[o.t].hp && gapTo(w, me.p, o.c) < 9 && w.tick - (o.hit ?? -999) > 90) o.hp = Math.min(BUILD[o.t].hp, o.hp + 20);
}

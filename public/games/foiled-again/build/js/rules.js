// What is in a pack, what is wrong with each card, how that is graded, and what it is worth. No drawing in here.
import { SET, byKey } from './cards.js';

export const PACK = 7, PRICE = 10, START = 40;
export const FEES = { slow: 10, fast: 20 }, WAIT = 2;            // the slow service takes this many packs
const rnd = Math.random, pick = (a, r) => a[Math.floor(r() * a.length)], round = (v, k = 1000) => Math.round(v * k) / k;
const normal = r => Math.sqrt(-2 * Math.log(1 - r() * .9999)) * Math.cos(r() * Math.PI * 2);
const tier = t => SET.filter(e => e.tier === t).map(e => e.key);
const T = [0, 1, 2, 3, 4, 5, 6].map(tier);

/** Chances for the last card in a pack, by tier. */
export const HIT = { 2: .69, 3: .155, 5: .095, 4: .04, 6: .02 }, MERCY = 9;
/** A pack is a list of cards, in the order they come out. The last one is the good one. `dry`: packs since the last hit better than a rare. */
export function pack(dry = 0, r = rnd) {
  const out = [], take = list => { let k; do k = pick(list, r); while (out.some(c => c.k === k && !c.f)); return k; };
  for (let i = 0; i < 3; i++) out.push(card(take(T[0]), 0, r));
  for (let i = 0; i < 2; i++) out.push(card(take(T[1]), 0, r));
  const s = r(); out.push(card(pick(T[s < .62 ? 0 : s < .93 ? 1 : 2], r), 1, r));
  let x = r(), t = 2; for (const [k, p] of Object.entries(HIT)) { x -= p; if (x < 0) { t = +k; break; } }
  if (t === 2 && dry >= MERCY - 1) t = r() < .6 ? 3 : 5;
  out.push(card(pick(T[t], r), 0, r)); return out;
}

/** One printed card. Everything a grader can object to is decided here, when it leaves the press:
 *  x, y: how far the print is off centre, in card widths. k, e: wear on the corners (top left, top right, bottom right, bottom left) and edges (top, right, bottom, left), 0 to 1.
 *  s: scratches [x, y, x, y, depth]. l: a print line at this x, or 0. d: a dent [x, y, size] or 0. m: smudges [x, y, size, strength]. Only smudges can be cleaned. */
export function card(k, f = 0, r = rnd) {
  const care = r(), loose = .45 + care * 1.15, c = { k, f, x: round(normal(r) * .0052 * loose, 1e4), y: round(normal(r) * .0056 * loose, 1e4), k4: [0, 0, 0, 0], e: [0, 0, 0, 0], s: [], l: 0, d: 0, m: [] };
  c.x = Math.max(-.031, Math.min(.031, c.x)); c.y = Math.max(-.033, Math.min(.033, c.y));
  for (let i = 0; i < 4; i++) { if (r() < .125) c.k4[i] = round(.06 + .94 * r() ** 2.6); if (r() < .1) c.e[i] = round(.06 + .94 * r() ** 2.4); }
  const n = r() < .25 ? 1 + (r() < .3) + (r() < .1) : 0; for (let i = 0; i < n; i++) { const x = .14 + r() * .72, y = .12 + r() * .76, a = r() * Math.PI, L = .1 + r() * .3; c.s.push([round(x - Math.cos(a) * L / 2), round(y - Math.sin(a) * L / 2), round(x + Math.cos(a) * L / 2), round(y + Math.sin(a) * L / 2), round(.25 + .75 * r() ** 1.5)]); }
  if (r() < .07) c.l = round(.15 + r() * .7); if (r() < .045) c.d = [round(.2 + r() * .6), round(.2 + r() * .6), round(.03 + r() * .035)];
  const q = r() < .4 ? 1 + (r() < .4) : 0; for (let i = 0; i < q; i++) c.m.push([round(.24 + r() * .52), round(.2 + r() * .6), round(.12 + r() * .06), 1]);
  return c;
}

export const BORDER = .056;            // width of the printed border, in card widths
/** Centring as graders write it: the wider side's share, left to right and top to bottom. */
export const centring = c => { const f = v => 50 + Math.abs(v) / BORDER * 50; return { lr: f(c.x), tb: f(c.y), worst: Math.max(f(c.x), f(c.y)) }; };
const half = v => Math.round(v * 2) / 2;
const STEPS = [[52.2, 10], [55.5, 9.5], [60, 9], [63, 8.5], [66, 8], [70, 7], [75, 6], [80, 5], [101, 4]];
/** The four marks and the grade. */
export function grade(c) {
  const cen = centring(c), centre = STEPS.find(s => cen.worst <= s[0])[1];
  const wear = list => { const s = [...list].sort((a, b) => b - a), w = s[0] + s[1] * .45 + s[2] * .25 + s[3] * .15; return w <= 0 ? 10 : Math.max(3, half(9.75 - w * 4.6)); };
  const corners = wear(c.k4), edges = wear(c.e);
  let p = 0; for (const s of c.s) p += .4 + s[4] * 1.3; if (c.l) p += .9; if (c.d) p += 1.2 + c.d[2] * 22; for (const m of c.m) if (m[3] > .12) p += .5 + m[3] * .6;
  const surface = Math.max(3, half(10 - p)), marks = { centre, corners, edges, surface }, all = Object.values(marks), low = Math.min(...all), mean = all.reduce((a, b) => a + b) / 4;
  const pure = low === 10; let total = pure ? 10 : low >= 9.5 ? (mean > 9.8 ? 10 : 9.5) : Math.min(low + .5, half(mean - .12)); if (!pure && low < 9.5) total = Math.min(total, 9);
  return { ...marks, total, pure };
}
export const WORDS = { 10: 'Flawless', 9.5: 'Nearly Flawless', 9: 'Mint', 8.5: 'Mint, Barely', 8: 'Very Nice', 7.5: 'Quite Nice', 7: 'Nice Enough', 6.5: 'Fine', 6: 'Fine, If You Squint', 5.5: 'Handled', 5: 'Well Handled', 4.5: 'Pocketed', 4: 'Lived In', 3.5: 'Chewed', 3: 'Used as a Coaster' };
export const wordFor = g => g.pure ? 'Pure' : WORDS[g.total] ?? WORDS[3];

/** What the graders write, worst mark first. `where` is the place on the card to look, or null. */
const CORNER = ['top left', 'top right', 'bottom right', 'bottom left'], EDGE = ['top', 'right', 'bottom', 'left'], CP = [[.03, .02], [.97, .02], [.97, .98], [.03, .98]], EP = [[.5, .008], [.99, .5], [.5, .992], [.01, .5]];
const split = v => `${Math.round(v)}/${100 - Math.round(v)}`;
export function notes(c) {
  const g = grade(c), cen = centring(c), out = [], big = a => a.indexOf(Math.max(...a)), lr = cen.lr >= cen.tb;
  if (g.centre < 10) out.push({ mark: 'centre', text: lr ? `Leans ${c.x > 0 ? 'right' : 'left'}, ${split(cen.lr)}. We measured twice.` : `Sits ${c.y > 0 ? 'low' : 'high'}, ${split(cen.tb)}. We measured twice.`, where: lr ? [c.x > 0 ? .03 : .97, .5] : [.5, c.y > 0 ? .02 : .98] });
  if (g.corners < 10) { const i = big(c.k4), n = c.k4.filter(Boolean).length; out.push({ mark: 'corners', text: `${n > 1 ? `White on ${n} corners, worst at the` : 'White on the'} ${CORNER[i]}.`, where: CP[i] }); }
  if (g.edges < 10) { const i = big(c.e); out.push({ mark: 'edges', text: `Chipping along the ${EDGE[i]} edge.`, where: EP[i] }); }
  if (g.surface < 10) {
    if (c.d) out.push({ mark: 'surface', text: 'A dent. We felt it before we saw it.', where: [c.d[0], c.d[1]] });
    if (c.s.length) { const s = [...c.s].sort((a, b) => b[4] - a[4])[0]; out.push({ mark: 'surface', text: c.s.length > 1 ? `${c.s.length} scratches. Tilt it and see.` : 'A scratch. Tilt it and see.', where: [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2] }); }
    if (c.l) out.push({ mark: 'surface', text: 'A print line, top to bottom.', where: [c.l, .5] });
    { const m = c.m.find(m => m[3] > .12); if (m) out.push({ mark: 'surface', text: 'A thumbprint. You could have wiped that.', where: [m[0], m[1]] }); }
  }
  return out.sort((a, b) => g[a.mark] - g[b.mark]);
}

// ---------- money ----------
const BASE = { plain0: .1, plain1: .3, 2: 2.2, 3: 6.5, 4: 18, 5: 11, 6: 38 };
const FAN = { loaf: 2, margherita: 1.25, encore: 1.1, hush: 1.35, popsy: 1.1, snooze: 1.3, nobody: 1, tepid: 1.1, allgo: .85, tuppence: .95, 'hush-full': 1.3, 'nobody-gold': 1.4 };
export const raw = c => { const e = byKey[c.k], b = BASE[e.tier] ?? BASE['plain' + e.tier]; return round(b * (FAN[c.k] ?? FAN[e.god] ?? 1) * (c.f ? e.tier < 2 ? 3 : 1.7 : 1), 100); };
const TIMES = [[10, 3.6], [9.5, 2.3], [9, 1.5], [8.5, 1.1], [8, .9], [7, .7], [0, .5]];
/** A graded card. Cheap cards gain a little extra from the case itself. */
export const slabbed = (c, g = grade(c)) => { const b = raw(c), k = g.pure ? 9 : TIMES.find(t => g.total >= t[0])[1]; return round(b * k + (g.pure ? 10 : g.total >= 10 ? 4 : g.total >= 9 ? 2 : .5), 100); };
export const worth = c => c.g ? slabbed(c, c.g) : raw(c);
export const money = v => v < 1 && v > 0 ? `${Math.round(v * 100)}¢` : `$${v >= 100 ? Math.round(v).toLocaleString('en') : v.toFixed(2).replace('.00', '')}`;

// What is in a pack, what is wrong with each card, how that is graded, and what it is worth. No drawing in here.
import { SET, byKey, ERRORS } from './cards.js';

export const PACK = 10, PRICE = 10, START = 40, TRICK = 4, COUPONS = 10;   // TRICK: how many cards go from the back to the front
export const FEES = { slow: 10, fast: 20 }, WAIT = 3;                      // the slow service takes this many packs
const rnd = Math.random, pick = (a, r) => a[Math.floor(r() * a.length)], round = (v, k = 1000) => Math.round(v * k) / k;
const normal = r => Math.sqrt(-2 * Math.log(1 - r() * .9999)) * Math.cos(r() * Math.PI * 2);
const tier = t => SET.filter(e => e.tier === t).map(e => e.key);
const T = [0, 1, 2, 3, 4, 5, 6].map(tier);

/** Chances for the good card in a pack, by tier. */
export const HIT = { 2: .70, 3: .155, 5: .09, 4: .037, 6: .018 }, MERCY = 9;
/** The second foil card is now and then something better: a gold frame, a full picture or solid gold. */
export const EXTRA = { gold: .055, 5: .035, 6: .004 };
/** One pack in this many has nothing but good cards. */
export const GODPACK = 1 / 250;
/** Any card can go wrong at the printer. */
export const OOPS = .005;
/** A pack, front to back, the way the machine stacks it: 3 uncommon, 2 with foil frames, the good one, 4 common.
 *  Bring the four at the back round to the front and the good one is last. That is the card trick. `dry`: packs since the last hit better than a rare. */
export function pack(dry = 0, r = rnd) {
  const used = new Set(), take = list => { let k; do k = pick(list, r); while (used.has(k)); used.add(k); return k; }, out = [];
  if (r() < GODPACK) { const good = [...T[3], ...T[4], ...T[5], ...T[6]]; for (let i = 0; i < PACK; i++) out.push(card(take(good), 0, r)); out.god = true; return out; }
  for (let i = 0; i < 3; i++) out.push(card(take(T[1]), 0, r));
  const foil = f => { const s = r(); return card(pick(T[s < .62 ? 0 : s < .93 ? 1 : 2], r), f, r); }; out.push(foil(1));
  const x = r(); out.push(x < EXTRA[6] ? card(pick(T[6], r), 0, r) : x < EXTRA[6] + EXTRA[5] ? card(pick(T[5], r), 0, r) : foil(x < EXTRA[6] + EXTRA[5] + EXTRA.gold ? 2 : 1));
  let y = r(), t = 2; for (const [k, p] of Object.entries(HIT)) { y -= p; if (y < 0) { t = +k; break; } }
  if (t === 2 && dry >= MERCY - 1) t = r() < .6 ? 3 : 5;
  out.push(card(pick(T[t], r), 0, r)); for (let i = 0; i < 4; i++) out.push(card(take(T[0]), 0, r)); return out;
}
/** Where the good card is, front to back. */
export const GOOD = 5;
/** How big a moment this card is: 0 none, then 1 ultra, 2 full picture or gold frame, 3 mythic, 4 solid gold. */
export const level = c => Math.max([0, 0, 0, 1, 3, 2, 4][byKey[c.k].tier], c.f === 2 ? 2 : 0, c.z ? 1 : 0);

/** One printed card. Everything a grader can object to is decided here, when it leaves the press. Most cards look clean: what is wrong with them takes a loupe, a ruler or a look at the back.
 *  x, y: how far the front is off centre, in card widths. bx, by: the same for the back.
 *  k4, e: wear that goes right through, on the corners (top left, top right, bottom right, bottom left) and edges (top, right, bottom, left), 0 to 1. b4, be: whitening on the back only.
 *  s: scratches [x, y, x, y, depth]. l: a print line at this x, or 0. o: a speck of missing ink [x, y, size] or 0. d: a dent [x, y, size] or 0. m: fingerprints [x, y, size, strength], from bare hands; only these can be cleaned.
 *  z: what went wrong at the printer { t, ... }, or 0. v: 0 bare, 1 in a sleeve, 2 in a hard case as well. */
export function card(k, f = 0, r = rnd) {
  const off = .55 + r() * .95, foil = f || byKey[k].tier > 1, c = { k, f, x: round(normal(r) * .0050 * off, 1e4), y: round(normal(r) * .0052 * off, 1e4), bx: round(normal(r) * .0085, 1e4), by: round(normal(r) * .0085, 1e4), k4: [0, 0, 0, 0], e: [0, 0, 0, 0], b4: [0, 0, 0, 0], be: [0, 0, 0, 0], s: [], l: 0, o: 0, d: 0, m: [], z: 0, v: 0 };
  c.x = Math.max(-.034, Math.min(.034, c.x)); c.y = Math.max(-.034, Math.min(.034, c.y));
  for (let i = 0; i < 4; i++) { if (r() < .075) c.b4[i] = round(.04 + .5 * r() ** 2.6); if (r() < .06) c.be[i] = round(.04 + .5 * r() ** 2.6); if (r() < .006) c.k4[i] = round(.06 + .9 * r() ** 2.2); if (r() < .005) c.e[i] = round(.06 + .9 * r() ** 2.2); }
  if (r() < .05) { const x = .14 + r() * .72, y = .12 + r() * .76, a = r() * Math.PI, L = .1 + r() * .25; c.s.push([round(x - Math.cos(a) * L / 2), round(y - Math.sin(a) * L / 2), round(x + Math.cos(a) * L / 2), round(y + Math.sin(a) * L / 2), round(.15 + .8 * r() ** 2.2)]); }
  if (r() < (foil ? .085 : .02)) c.l = round(.15 + r() * .7); if (r() < .10) c.o = [round(.12 + r() * .76), round(.1 + r() * .8), round(.005 + .011 * r() ** 2, 1e4)]; if (r() < .008) c.d = [round(.2 + r() * .6), round(.2 + r() * .6), round(.03 + r() * .035)];
  if (r() < OOPS) c.z = oops(c, r); return c;
}
/** Something goes wrong at the printer. */
export function oops(c, r = rnd, only = null) {
  const e = byKey[c.k], shiny = c.f || e.tier > 1, can = Object.entries(ERRORS).filter(([t]) => only ? t === only : (t !== 'nofoil' || shiny && e.look !== 'gold') && (!['bleed', 'ink', 'double'].includes(t) || e.look !== 'gold'));
  let n = r() * can.reduce((a, q) => a + q[1].odds, 0), t = can[0][0]; for (const [k, q] of can) { n -= q.odds; if (n < 0) { t = k; break; } } const z = { t }, sign = () => r() < .5 ? -1 : 1;
  if (t === 'miscut') { const how = r(); z.x = how < .75 ? round(sign() * (.10 + .34 * r() ** 1.4)) : round(normal(r) * .01); z.y = how > .5 ? round(sign() * (.12 + .4 * r() ** 1.4)) : round(normal(r) * .01); z.n = pick(SET.filter(q => q.key !== c.k && q.look === e.look), r)?.key ?? 'nub'; }
  if (t === 'crimp') { z.top = r() < .7; z.at = round(.02 + r() * .11); z.turn = round((r() - .5) * .10); } if (t === 'ink') z.i = 1 + Math.floor(r() * 3);
  if (t === 'double') { z.x = round(sign() * (.018 + r() * .03)); z.y = round(sign() * (.012 + r() * .035)); } if (t === 'bleed') z.a = round(r() * 6.28); return z;
}
/** Cards printed before some of this existed. */
export const mend = c => { c.b4 ??= [0, 0, 0, 0]; c.be ??= [0, 0, 0, 0]; c.bx ??= round(c.x * .4, 1e4); c.by ??= round(c.y * .4, 1e4); c.o ??= 0; c.z ??= 0; c.v ??= 0; return c; };

export const BORDER = .056;            // width of the printed border, in card widths
/** Centring as graders write it: the wider side's share, left to right and top to bottom. */
const share = v => 50 + Math.min(50, Math.abs(v) / BORDER * 50);
export const centring = c => { const lr = share(c.x), tb = share(c.y); return { lr, tb, worst: Math.max(lr, tb), blr: share(c.bx), btb: share(c.by), back: Math.max(share(c.bx), share(c.by)) }; };
const half = v => Math.round(v * 2) / 2;
// the hobby's own limits: a 10 may be 55/45 on the front and 75/25 on the back, a 9 may be 60/40 and 90/10
const FRONT = [[51.5, 10], [55.5, 9.5], [60.5, 9], [65.5, 8], [70.5, 7], [80.5, 6], [85.5, 5], [90.5, 4], [101, 3]], BACK = [[75.5, 10], [90.5, 9], [101, 7]];
/** The four marks and the grade. The weakest mark decides, as it does at every grading company.
 *  q: OC or PD when a card is let down by one thing only, its centring or its printing. Then the number is for the rest of the card and the letters say what is wrong. */
export function grade(c) {
  const cen = centring(c), centre = c.z?.t === 'miscut' ? 10 : Math.min(FRONT.find(s => cen.worst <= s[0])[1], BACK.find(s => cen.back <= s[0])[1]);
  const wear = (front, back) => { const s = front.map((v, i) => Math.max(v * 1.15, back[i] * .8)).sort((a, b) => b - a), w = s[0] + s[1] * .4 + s[2] * .25 + s[3] * .15; return w <= 0 ? 10 : Math.max(2, half(9.72 - w * 5.2)); };
  const corners = wear(c.k4, c.b4), edges = wear(c.e, c.be); let press = 0, hurt = 0;
  if (c.l) press += .9; if (c.o) press += .15 + c.o[2] * 48; for (const s of c.s) hurt += .35 + s[4] * 1.9; if (c.d) hurt += 1.3 + c.d[2] * 22; for (const m of c.m) if (m[3] > .12) hurt += .5 + m[3] * .7;
  const surface = Math.max(2, half(10 - press - hurt)), marks = { centre, corners, edges, surface }, sum = list => { const low = Math.min(...list); if (low >= 9.5) return 10; if (low >= 9) return list.filter(v => v < 9.5).length > 2 ? 8 : 9; const base = Math.floor(low), rest = list.filter(v => v !== low); return rest.length >= list.length - 1 && Math.min(...rest) >= 9.5 ? base + .5 : base; };
  const pure = Object.values(marks).every(v => v === 10); let total = sum(Object.values(marks)), q = ''; const others = sum([corners, edges, surface]);
  if (centre <= 7 && others >= centre + 2) { q = 'OC'; total = Math.floor(others); } else if (!hurt && surface <= 7 && sum([centre, corners, edges]) >= surface + 2) { q = 'PD'; total = Math.floor(sum([centre, corners, edges])); }
  return { ...marks, total, pure, ...(q && { q }), ...(c.z && { err: c.z.t }) };
}
export const WORDS = { 10: 'Gem Mint', 9.5: 'Gem Mint', 9: 'Mint', 8.5: 'Near Mint-Mint +', 8: 'Near Mint-Mint', 7.5: 'Near Mint +', 7: 'Near Mint', 6.5: 'Excellent-Mint +', 6: 'Excellent-Mint', 5.5: 'Excellent +', 5: 'Excellent', 4.5: 'Very Good-Excellent +', 4: 'Very Good-Excellent', 3.5: 'Very Good +', 3: 'Very Good', 2.5: 'Good +', 2: 'Good' };
export const SHORT = { 10: 'GEM MT', 9.5: 'GEM MT', 9: 'MINT', 8.5: 'NM-MT+', 8: 'NM-MT', 7.5: 'NM+', 7: 'NM', 6.5: 'EX-MT+', 6: 'EX-MT', 5.5: 'EX+', 5: 'EX', 4.5: 'VG-EX+', 4: 'VG-EX', 3.5: 'VG+', 3: 'VG', 2.5: 'GOOD+', 2: 'GOOD' };
export const LETTERS = { OC: 'Off centre', PD: 'Print defect' };
export const wordFor = g => g.pure ? 'Pristine' : (WORDS[g.total] ?? WORDS[2]) + (g.q ? ', ' + LETTERS[g.q].toLowerCase() : '');
/** What the player can call before sending a card in, and whether they were right. */
export const CALLS = [[10, '10'], [9, '9'], [8, '8'], [7, '7'], [6, 'Less']];
export const called = (guess, g) => guess === 6 ? g.total < 7 : Math.floor(g.total) === guess;

/** What the graders write, worst mark first. `where` is the place on the card to look, or null; back: it is on the back. */
const CORNER = ['top left', 'top right', 'bottom right', 'bottom left'], EDGE = ['top', 'right', 'bottom', 'left'], CP = [[.03, .02], [.97, .02], [.97, .98], [.03, .98]], EP = [[.5, .008], [.99, .5], [.5, .992], [.01, .5]];
const split = v => `${Math.round(v)}/${100 - Math.round(v)}`;
export function notes(c) {
  const g = grade(c), cen = centring(c), out = [], big = a => a.indexOf(Math.max(...a)), lr = cen.lr >= cen.tb, from = Math.max;
  if (g.centre < 10) { if (FRONT.find(s => cen.worst <= s[0])[1] <= g.centre) out.push({ mark: 'centre', text: lr ? `Leans ${c.x > 0 ? 'right' : 'left'}, ${split(cen.lr)}.${g.centre >= 9.5 ? ' Close enough.' : ''}` : `Sits ${c.y > 0 ? 'low' : 'high'}, ${split(cen.tb)}.${g.centre >= 9.5 ? ' Close enough.' : ''}`, where: lr ? [c.x > 0 ? .03 : .97, .5] : [.5, c.y > 0 ? .02 : .98] }); else out.push({ mark: 'centre', back: true, text: `The back is ${split(cen.back)}. We always turn them over.`, where: cen.blr >= cen.btb ? [c.bx > 0 ? .03 : .97, .5] : [.5, c.by > 0 ? .02 : .98] }); }
  const worn = (a, b, mark, names, places, one, many) => { if (g[mark] === 10) return; const all = a.map((v, i) => from(v * 1.15, b[i] * .8)), i = big(all), n = all.filter(Boolean).length, back = a[i] * 1.15 < b[i] * .8; out.push({ mark, back, text: `${n > 1 ? many(n) : one}${names[i]}${mark === 'edges' ? ' edge' : ''}${back ? ', on the back' : ''}.`, where: places[i] }); };
  worn(c.k4, c.b4, 'corners', CORNER, CP, 'White on the ', n => `White on ${n} corners, worst at the `); worn(c.e, c.be, 'edges', EDGE, EP, 'Whitening on the ', n => `Whitening on ${n} edges, worst at the `);
  if (g.surface < 10) {
    if (c.d) out.push({ mark: 'surface', text: 'A dent. We felt it before we saw it.', where: [c.d[0], c.d[1]] });
    if (c.s.length) { const s = [...c.s].sort((a, b) => b[4] - a[4])[0]; out.push({ mark: 'surface', text: c.s.length > 1 ? `${c.s.length} scratches. Tilt it and see.` : `A ${s[4] < .35 ? 'faint ' : ''}scratch. Tilt it and see.`, where: [(s[0] + s[2]) / 2, (s[1] + s[3]) / 2] }); }
    if (c.l) out.push({ mark: 'surface', text: 'A print line, top to bottom.', where: [c.l, .5] }); if (c.o) out.push({ mark: 'surface', text: c.o[2] > .010 ? 'A speck with no ink on it.' : 'A tiny speck with no ink on it.', where: [c.o[0], c.o[1]] });
    { const m = c.m.find(m => m[3] > .12); if (m) out.push({ mark: 'surface', text: 'A fingerprint. You could have wiped that.', where: [m[0], m[1]] }); }
  }
  return out.sort((a, b) => g[a.mark] - g[b.mark]);
}

// ---------- money ----------
const BASE = { 0: .07, 1: .18, 2: 1.4, 3: 4.6, 4: 14, 5: 8.5, 6: 30 };
const FAN = { loaf: 2, margherita: 1.25, encore: 1.1, hush: 1.35, popsy: 1.1, snooze: 1.3, nobody: 1, tepid: 1.1, allgo: .85, tuppence: .95, 'hush-full': 1.3, 'nobody-gold': 1.4 };
export const raw = c => { const e = byKey[c.k], x = c.z ? ERRORS[c.z.t] : null, major = c.z?.t === 'miscut' && Math.max(Math.abs(c.z.x), Math.abs(c.z.y)) > .3 ? 1.5 : 1; let v = BASE[e.tier] * (FAN[c.k] ?? FAN[e.god] ?? 1); v = c.f === 2 ? v * 3 + 5 : c.f ? v * (e.tier < 2 ? 2.5 : 1.6) : v; return round(x ? (v + x.add) * x.times * major : v, 100); };
const TIMES = [[10, 2.6], [9, 1.35], [8.5, 1.1], [8, .95], [7, .75], [0, .5]];
/** A graded card. Cheap cards gain a little extra from the case itself. A card with letters after the number sells as if it were two grades lower. */
export const slabbed = (c, g = grade(c)) => { const b = raw(c), n = g.total - (g.q ? 2 : 0), k = g.pure ? 7 : TIMES.find(t => n >= t[0])[1] * (g.err && n >= 7 ? 1.25 : 1); return round(b * k + (g.pure ? 9 : n >= 10 ? 3 : n >= 9 ? 1.5 : .5), 100); };
export const worth = c => c.g ? slabbed(c, c.g) : raw(c);
export const money = v => v < 1 && v > 0 ? `${Math.round(v * 100)}¢` : `$${v >= 100 ? Math.round(v).toLocaleString('en') : v.toFixed(2).replace('.00', '')}`;

/** How many of these the graders have seen at this grade, and how many did better. It is a small world and this is made up, but it is the same every time you ask. */
export function population(c, g = c.g, mine = 0) {
  const name = c.k + c.f + (c.z ? c.z.t : ''), h = n => { let q = 2166136261 ^ n; for (const s of name) q = Math.imul(q ^ s.charCodeAt(0), 16777619); q ^= q >>> 13; q = Math.imul(q, 1540483477); return ((q ^ q >>> 15) >>> 0) / 4294967296; };
  const many = [760, 540, 420, 210, 64, 120, 26][byKey[c.k].tier] * (c.f === 2 ? .06 : c.f ? .5 : 1) * (c.z ? .012 : 1), at = [['p', .035], [10, .33], [9, .38], [8.5, .05], [8, .11], [7.5, .02], [7, .05], [0, .03]], n = at.map(([, p], i) => Math.round(many * p * (.6 + .8 * h(i)))), i = g.pure ? 0 : at.findIndex(q => q[0] !== 'p' && Math.floor(g.total * 2) / 2 >= q[0]);
  return { here: Math.max(1, n[i] + mine), above: n.slice(0, i).reduce((a, b) => a + b, 0) };
}

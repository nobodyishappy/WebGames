// The tickets: what can be under the foil, what it pays, and when to stop. No drawing and no browser in here.
// Prizes (x) are multiples of the ticket's price. w: how common a symbol is. g: how much luck helps it.
const sym = (id, name, w, x, g = 0) => ({ id, name, w, x, g });
export const BOOKS = ['Corner Shop', 'Late Night', 'High Rollers'];
export const TICKETS = [
  { id: 'peas', tag: 'Match two to win', name: 'Two Peas', book: 0, cost: 5, hard: 1, rule: 'Match two to win. All three the same pays double.',
    syms: [sym('goldpea', 'Golden pea', .035, 25, 1.8), sym('pea', 'Pea', .2, 4, .9), sym('carrot', 'Carrot', .3, 2, .4), sym('turnip', 'Turnip', .36, 1), sym('slug', 'Slug', .1, 0, -1)] },
  { id: 'fry', tag: 'Match three to win', name: 'Full English', book: 0, cost: 40, hard: 1.3, rule: 'Match three to win.',
    syms: [sym('goldegg', 'Golden egg', .05, 50, 1.2), sym('egg', 'Egg', .13, 11, .7), sym('bacon', 'Bacon', .17, 5, .4), sym('toast', 'Toast', .2, 2.6, .2), sym('beans', 'Beans', .22, 1.6), sym('mushroom', 'Mushroom', .23, 1)] },
  { id: 'honey', tag: 'Mind the wasps', name: 'Honey Trap', book: 0, cost: 200, hard: 1.8, risky: true, rule: 'Honey adds up. A wasp takes everything so far, so stop when you like.',
    syms: [sym('queen', 'Queen bee', .02, 6, 1.6), sym('jar', 'Honey jar', .15, .6, .8), sym('honey', 'Honey', .395, .25, .2), sym('comb', 'Empty comb', .235, 0, -.5), sym('wasp', 'Wasp', .2, -1, -1)] },
  { id: 'socks', tag: 'Every pair pays', name: 'Odd Socks', book: 0, cost: 800, hard: 2.4, rule: 'Every pair pays.',
    syms: [sym('goldsock', 'Lucky sock', .03, 20, 1.2), sym('cosy', 'Bed sock', .1, 1.8, .7), sym('argyle', 'Argyle', .15, .8, .4), sym('spotty', 'Spotty', .2, .4, .2), sym('stripy', 'Stripy', .25, .25), sym('glove', 'A glove', .265, 0, -1)] },
  { id: 'bus', tag: 'Match your numbers', name: 'Night Bus', book: 1, cost: 4e3, hard: 3.2, rule: 'Find your numbers in the winning three. Each match pays the fare below it.', match: .07,
    syms: [sym('moon', 'Moon: wins by itself', .02, 0, 1)], fares: [[100, .003, 1.6], [20, .02, 1.2], [5, .1, .8], [2, .2, .4], [1, .3, 0], [.5, .377, 0]] },
  { id: 'hot', tag: 'Chillies multiply', name: 'Hot Stuff', book: 1, cost: 2.5e4, hard: 4.3, risky: true, rule: 'Every chilli multiplies your prize. A ghost pepper burns the lot, and there are two, so stop in time.', base: .65,
    syms: [sym('reaper', 'Dragon chilli', .06, 5, 1), sym('red', 'Red chilli', .27, 2, .5), sym('orange', 'Orange chilli', .33, 1.6, .1), sym('green', 'Green chilli', .34, 1.3, -.3), sym('ghost', 'Ghost pepper', 0, 0)] },
  { id: 'fish', tag: 'Search the pond', name: 'Catch of the Day', book: 1, cost: 2.5e5, hard: 5.8, rule: 'Six things are hiding in the pond. Keep every fish you find.',
    syms: [sym('goldfish', 'Goldfish', .002, 25, 1.8), sym('lobster', 'Lobster', .035, 2, 1.1), sym('trout', 'Trout', .15, .5, .6), sym('sprat', 'Sprat', .4, .15, .2), sym('boot', 'Old boot', .413, 0, -1)] },
  { id: 'goose', tag: 'Climb the rows', name: 'Wild Goose', book: 1, cost: 2.5e6, hard: 7.8, risky: true, rule: 'Scratch one egg in each row, from the bottom up. A goose ends it, so stop when you like.',
    ladder: [2, 2.9, 4.6, 12, 50], geese: [1, 1, 1, 2, 2], syms: [sym('egg1', 'Safe', 0, 0), sym('goose', 'Goose', 0, 0)] },
  { id: 'house', tag: 'Best hand pays', name: 'Full House', book: 2, cost: 3e7, hard: 10.5, rule: 'Seven cards. Your best five make the hand.',
    hands: [['Straight flush', 200], ['Four of a kind', 25], ['Full house', 7], ['Flush', 5], ['Straight', 4], ['Three of a kind', 2], ['Two pair', .8], ['Pair', .35]], syms: [] },
  { id: 'cat', tag: 'Let the dogs sleep', name: 'Cat Burglar', book: 2, cost: 5e8, hard: 14, risky: true, rule: 'Four dogs are asleep in there. Wake three and you leave with nothing.', dogs: 4,
    syms: [sym('ruby', 'The big ruby', .015, 10, 1.7), sym('vase', 'Ming vase', .11, 1, .9), sym('watch', 'Gold watch', .27, .35, .5), sym('spoons', 'Silver spoons', .335, .15), sym('empty', 'Empty room', .27, 0, -.8), sym('dog', 'Guard dog', 0, 0)] },
  { id: 'stars', tag: 'Any line pays', name: 'Star-Crossed', book: 2, cost: 5e9, hard: 19, rule: 'Any line of three pays, all eight ways. Stars are wild.',
    syms: [sym('wild', 'Star (wild)', .08, 50, .9), sym('sun', 'Sun', .13, 5, .7), sym('comet', 'Comet', .195, 2, .4), sym('saturn', 'Saturn', .26, .9, .1), sym('crescent', 'Moon', .335, .45)] },
  { id: 'dragon', tag: 'Mind the numbers', name: 'Sleeping Dragons', book: 2, cost: 5e10, hard: 25, risky: true, rule: 'Numbers count the dragons touching that tile. Wake one and your gold is gone.', dragons: 5,
    each: .1, near: .1, clear: 1.5, syms: [sym('gold', 'Gold', 0, 0), sym('dragon', 'Dragon', 0, 0)] },
];
export const GOLD = { id: 'golden', name: 'Golden Ticket', cost: 5e11, hard: 9, rule: 'Trade your whole table for Lucky Stars, and start again from scratch.' };
export const byId = Object.fromEntries(TICKETS.map(t => [t.id, t]));
export const LUCK = .06, CELLS = { peas: 3, fry: 6, honey: 7, socks: 8, bus: 11, hot: 8, fish: 6, goose: 15, house: 7, cat: 12, stars: 9, dragon: 20 };
export const levelNeeds = l => 3 + 2 * l, levelPays = l => 1 + .1 * l;

const shift = (list, luck) => { const w = list.map(s => (s.w ?? s[1]) * (1 + LUCK * luck) ** (s.g ?? s[2])), sum = w.reduce((a, b) => a + b, 0); return w.map(v => v / sum); };
/** The real chance of each symbol at this much luck. */
export const chances = (def, luck) => shift(def.syms, luck), fareChances = luck => shift(byId.bus.fares, luck);
const pick = (p, r) => { let v = r(); for (let i = 0; i < p.length; i++) if ((v -= p[i]) < 0) return i; return p.length - 1; };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const matchChance = luck => Math.min(.3, byId.bus.match * (1 + .055 * luck)), jokerChance = luck => Math.min(.09, .01 + .0028 * luck), calm = luck => Math.min(.35, .02 * luck), fewerDogs = luck => Math.min(.8, .04 * luck), fewerGhosts = luck => Math.min(.5, .02 * luck);
export const W = 5, H = 4, around = i => { const x = i % W, y = i / W | 0, out = []; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < W && y + dy >= 0 && y + dy < H) out.push((y + dy) * W + x + dx); return out; };
const count = t => t.cells.forEach((c, i) => { c.n = around(i).filter(j => t.cells[j].s === 'dragon').length; });

/** Prints one ticket. `unit` is the money that a prize of 1 is worth. */
export function deal(id, luck = 0, unit = 1, r = Math.random) {
  const def = byId[id], p = chances(def, luck), draw = () => ({ s: def.syms[pick(p, r)].id }), n = CELLS[id]; let cells, more = {};
  if (id === 'bus') {
    const all = shuffle(Array.from({ length: 98 }, (_, i) => i + 2), r), fp = shift(def.fares, luck), m = matchChance(luck);
    cells = all.slice(0, 3).map(v => ({ s: 'win', v }));
    for (let i = 0; i < 8; i++) { const moon = r() < p[0] * def.syms[0].w * (1 + LUCK * luck), hit = r() < m; cells.push({ s: moon ? 'moon' : 'num', v: moon ? 0 : hit ? all[r() * 3 | 0] : all[3 + i], x: def.fares[pick(fp, r)][0] }); }
  } else if (id === 'hot') { const g = r() < fewerGhosts(luck) ? 1 : 2; cells = shuffle([...Array(g).fill(0).map(() => ({ s: 'ghost' })), ...Array(n - g).fill(0).map(draw)], r); more.ghosts = g; }
  else if (id === 'goose') { cells = []; def.geese.forEach((g, row) => { if (r() < calm(luck)) g--; cells.push(...shuffle([0, 1, 2].map(k => ({ s: k < g ? 'goose' : 'egg1', row })), r)); }); }
  else if (id === 'house') { const deck = shuffle(Array.from({ length: 52 }, (_, i) => i), r), j = jokerChance(luck); cells = deck.slice(0, 7).map(c => r() < j ? { s: 'joker' } : { s: 'card', rank: c % 13 + 2, suit: c / 13 | 0 }); }
  else if (id === 'cat') cells = shuffle([...Array(def.dogs).fill(0).map(() => ({ s: 'dog' })), ...Array(n - def.dogs).fill(0).map(draw)], r);
  else if (id === 'dragon') { const d = def.dragons - (r() < fewerDogs(luck) ? 1 : 0); more.dragons = d; cells = shuffle(Array.from({ length: n }, (_, i) => ({ s: i < d ? 'dragon' : 'gold' })), r); }
  else cells = Array.from({ length: n }, draw);
  const t = { id, unit, cells, order: [], ...more }; if (id === 'dragon') count(t); return t;
}
/** The first tile of Sleeping Dragons is always safe: a dragon found there moves. Returns true if the ticket changed. */
export function firstTouch(t, i, r = Math.random) {
  if (t.id !== 'dragon' || t.order.length || t.cells[i].s !== 'dragon') return false;
  const free = t.cells.map((c, j) => j).filter(j => j !== i && t.cells[j].s === 'gold'), j = free[r() * free.length | 0]; t.cells[j].s = 'dragon'; t.cells[i].s = 'gold'; count(t); return true;
}
/** Which cell may be scratched now? Wild Goose goes row by row; ended tickets are closed. */
export function open(t, i) { if (t.cells[i].seen) return false; if (t.id === 'goose') { const at = t.order.length; return !read(t).bust && t.cells[i].row === at; } return !(byId[t.id].risky && read(t).bust); }
export function see(t, i) { if (!t.cells[i].seen) { t.cells[i].seen = true; t.order.push(i); } }

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** Best poker hand in these cards: the index into Full House's table, or -1. */
export function hand(cards) {
  const wild = cards.filter(c => c.s === 'joker').length, real = cards.filter(c => c.s === 'card'), ranks = {}, suits = [0, 0, 0, 0]; for (const c of real) { ranks[c.rank] = (ranks[c.rank] || 0) + 1; suits[c.suit]++; }
  const run = set => { for (let lo = 1; lo <= 10; lo++) { let k = wild; for (let v = lo; v < lo + 5; v++) if (set.has(v === 1 ? 14 : v)) k++; if (k >= 5) return true; } return false; };
  if (cards.length >= 5) for (let s = 0; s < 4; s++) if (suits[s] + wild >= 5 && run(new Set(real.filter(c => c.suit === s).map(c => c.rank)))) return 0;
  const [a = 0, b = 0] = Object.values(ranks).sort((x, y) => y - x), need = (x, y) => Math.max(0, x - a) + Math.max(0, y - b) <= wild;
  if (a + wild >= 4) return 1; if (need(3, 2) && cards.length >= 5) return 2; if (Math.max(...suits) + wild >= 5) return 3; if (run(new Set(real.map(c => c.rank)))) return 4; if (a + wild >= 3) return 5; if (need(2, 2) && cards.length >= 4) return 6; return a + wild >= 2 ? 7 : -1;
}

/** What the scratched part of a ticket is worth: { pay, done, bust, top, hits }. hits are the cells that earn. */
export function read(t) {
  const def = byId[t.id], seen = t.order.map(i => t.cells[i]), x = id => def.syms.find(s => s.id === id)?.x ?? 0, all = t.order.length === t.cells.length; let pay = 0, done = all, bust = false, top = false, hits = [], note = '';
  const where = s => t.order.filter(i => t.cells[i].s === s);
  switch (t.id) {
    case 'peas': case 'fry': { const need = t.id === 'peas' ? 2 : 3; for (const s of def.syms) { const w = where(s.id); if (s.x && w.length >= need) { pay += s.x * (t.id === 'peas' ? w.length === 3 ? 2 : 1 : w.length === 6 ? 2 : 1); hits.push(...w); } } top = hits.some(i => t.cells[i].s === def.syms[0].id); break; }
    case 'honey': for (const i of t.order) { const s = t.cells[i].s; if (s === 'wasp') { pay = 0; hits = []; } else if (x(s)) { pay += x(s); hits.push(i); } } top = hits.some(i => t.cells[i].s === 'queen'); break;
    case 'socks': for (const s of def.syms) { const w = where(s.id), k = w.length >> 1; if (s.x && k) { pay += s.x * k; hits.push(...w.slice(0, k * 2)); if (s.id === 'goldsock') top = true; } } break;
    case 'bus': { const wins = new Set(where('win').map(i => t.cells[i].v)); for (const i of t.order) { const c = t.cells[i]; if (c.s === 'moon' || c.s === 'num' && wins.has(c.v)) { pay += c.x; hits.push(i); if (c.x >= 100) top = true; } } break; }
    case 'hot': if (seen.length) { pay = def.base; for (const c of seen) if (c.s === 'ghost') { pay = 0; bust = true; } else pay *= x(c.s); hits = bust ? [] : t.order.slice(); done = bust || seen.length === t.cells.length - t.ghosts; top = !bust && done; } break;
    case 'fish': for (const i of t.order) if (x(t.cells[i].s)) { pay += x(t.cells[i].s); hits.push(i); } top = where('goldfish').length > 0; break;
    case 'goose': bust = seen.some(c => c.s === 'goose'); pay = bust || !seen.length ? 0 : def.ladder[seen.length - 1]; done = bust || seen.length === 5; top = !bust && done; hits = bust ? [] : t.order.slice(); break;
    case 'house': { const h = hand(seen); if (h >= 0) { pay = def.hands[h][1]; note = def.hands[h][0]; hits = best(t, h); top = h < 2; } break; }
    case 'cat': { const dogs = where('dog').length; bust = dogs >= 3; if (!bust) for (const i of t.order) if (x(t.cells[i].s)) { pay += x(t.cells[i].s); hits.push(i); } done = bust || t.cells.every(c => c.seen || c.s === 'dog'); top = !bust && where('ruby').length > 0; note = dogs + ' of 3'; break; }
    case 'stars': for (const l of LINES) { const c = l.map(i => t.cells[i]); if (!c.every(q => q.seen)) continue; const kinds = [...new Set(c.map(q => q.s).filter(s => s !== 'wild'))]; if (kinds.length < 2) { pay += x(kinds[0] ?? 'wild'); hits.push(...l); if (!kinds.length) top = true; } } hits = [...new Set(hits)]; break;
    case 'dragon': bust = seen.some(c => c.s === 'dragon'); if (!bust) { for (const c of seen) pay += def.each + def.near * c.n; hits = t.order.slice(); done = seen.length === t.cells.length - t.dragons; if (done) { pay *= def.clear; top = true; } } else done = true; break;
  }
  return { pay: pay * t.unit, done, bust, top, hits, note };
}
/** The cards that make the hand. */
function best(t, h) {
  const all = t.order.map(i => [i, t.cells[i]]), wild = all.filter(([, c]) => c.s === 'joker').map(([i]) => i), g = {}; for (const [i, c] of all) if (c.s === 'card') (g[c.rank] ??= []).push(i); const groups = Object.values(g).sort((a, b) => b.length - a.length);
  if (h === 0 || h === 3) { const s = [0, 1, 2, 3].map(k => all.filter(([, c]) => c.suit === k).map(([i]) => i)).sort((a, b) => b.length - a.length)[0]; return [...s, ...wild].slice(0, 5); }
  if (h === 4) { for (let lo = 10; lo > 0; lo--) { const out = []; for (let v = lo; v < lo + 5; v++) { const q = g[v === 1 ? 14 : v]; if (q) out.push(q[0]); } if (out.length + wild.length >= 5) return [...out, ...wild].slice(0, 5); } return []; }
  if (h === 2 || h === 6) return [...(groups[0] ?? []), ...(groups[1] ?? []), ...wild].slice(0, h === 2 ? 5 : 4); return [...(groups[0] ?? []), ...wild].slice(0, h === 1 ? 4 : h === 5 ? 3 : 2);
}

/** Where a careful player scratches next, or -1 to stop and take the money. */
export function wise(t, luck = 0, r = Math.random) {
  const def = byId[t.id], { pay, done, bust } = read(t); if (done || bust) return -1; const left = t.cells.map((c, i) => i).filter(i => open(t, i)); if (!left.length) return -1; const any = left[r() * left.length | 0], pot = pay / t.unit;
  if (!def.risky || !t.order.length) return any; const p = chances(def, luck), avg = def.syms.reduce((a, s, i) => a + p[i] * Math.max(0, s.x), 0), at = id => p[def.syms.findIndex(s => s.id === id)];
  if (t.id === 'honey') return pot * at('wasp') > avg * 1.6 && left.length < 6 ? -1 : any;
  if (t.id === 'hot') { const bad = (2 - fewerGhosts(luck)) / left.length; return (1 - bad) * avg > 1 ? any : -1; }
  if (t.id === 'goose') { const k = t.order.length, safe = 1 - (def.geese[k] - calm(luck)) / 3; return def.ladder[k] * safe > def.ladder[k - 1] ? any : -1; }
  if (t.id === 'cat') { const dogs = t.order.filter(i => t.cells[i].s === 'dog').length, bad = (def.dogs - dogs) / left.length; return dogs < 2 || (1 - bad) * avg > bad * pot ? any : -1; }
  const risk = dragonRisk(t); let to = left[0]; for (const i of left) if (risk[i] < risk[to] - 1e-9) to = i; const gain = def.each + def.near * 1.4; return risk[to] * pot > (1 - risk[to]) * gain * 1.25 ? -1 : to;
}
/** Chance of a dragon under each hidden tile, from every arrangement that fits the numbers in view. */
export function dragonRisk(t) {
  const hidden = t.cells.map((c, i) => i).filter(i => !t.cells[i].seen), hit = Array(t.cells.length).fill(0); let all = 0; const d = byId.dragon.dragons, need = new Map(t.order.map(i => [i, t.cells[i].n])), near = hidden.map(i => around(i).filter(j => need.has(j)));
  const walk = (k, left) => { if (!left) { for (const v of need.values()) if (v) return 0; all++; return 1; } let sum = 0; for (let q = k; q <= hidden.length - left; q++) { if (near[q].some(j => need.get(j) === 0)) continue; for (const j of near[q]) need.set(j, need.get(j) - 1); const n = walk(q + 1, left - 1); hit[hidden[q]] += n; sum += n; for (const j of near[q]) need.set(j, need.get(j) + 1); } return sum; };
  for (const n of [d, d - 1]) walk(0, n); return hit.map(v => all ? v / all : 1);
}
/** How many cells the hen scratches on risky tickets before she has been taught to stop in time. */
export const HEN_STOPS = { honey: 7, hot: 3, goose: 2, cat: 5, dragon: 5 };

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No'];
export function money(v) {
  const s = v < 0 ? '-$' : '$'; v = Math.abs(v); if (v < 1000) return s + (v < 100 && Math.abs(v - Math.round(v)) > .004 ? v.toFixed(2) : Math.round(v)); let k = Math.min(UNITS.length - 1, Math.floor(Math.log10(v) / 3 + 1e-9)), q = v / 1000 ** k; if (q >= 999.5 && k < UNITS.length - 1) { q /= 1000; k++; }
  return s + (q >= 100 ? Math.round(q) : q >= 10 ? q.toFixed(1).replace(/\.0$/, '') : q.toFixed(2).replace(/\.?0+$/, '')) + UNITS[k];
}

// Money: upgrades, gadgets, lucky stars and what everything costs. No drawing in here either.
import { TICKETS, GOLD, byId, levelNeeds, levelPays } from './rules.js';
export const TOOLS = [
  { id: 'button', name: 'Lost button', power: 1, cost: 0 }, { id: 'pick', name: 'Guitar pick', power: 1.9, cost: 120 }, { id: 'penny', name: 'Lucky penny', power: 3.4, cost: 4e3 }, { id: 'key', name: 'Spare key', power: 6.2, cost: 1.5e5 },
  { id: 'dollar', name: 'Silver dollar', power: 11, cost: 1e7 }, { id: 'scraper', name: 'Paint scraper', power: 20, cost: 1e9 }, { id: 'diamond', name: 'Diamond ring', power: 40, cost: 8e10 },
];
export const SIZES = 8, reach = n => 17 + n * 5.5;
const up = (base, k, max) => n => n >= max ? Infinity : Math.round(base * k ** n);
export const COST = { luck: up(45, 6, 40), size: up(30, 9, SIZES), tool: n => TOOLS[n + 1]?.cost ?? Infinity, hen: up(1200, 8, 14), dryer: up(2e4, 9, 6), roll: up(1e5, 30, 4), shred: up(6e5, 9, 6) };
export const GADGETS = [
  { id: 'hen', name: 'Clockwork Hen', from: 700, max: 14 }, { id: 'dryer', name: 'Hair Dryer', from: 1.2e4, max: 6 }, { id: 'roll', name: 'Ticket Roll', from: 6e4, max: 4 }, { id: 'shred', name: 'Shredder', from: 4e5, max: 6 },
];
/** Seconds the hen takes for one ticket, scratches that fill the dryer, seconds between automatic buys, share of the price a losing ticket gives back. */
export const henTime = n => 11 * .83 ** (n - 1), dryerNeeds = n => Math.round(14 * .8 ** (n - 1)), rollTime = n => [0, 6, 3, 1.5, .7][n], shredPays = n => n ? .05 + .05 * n : 0;
export const SHOP = 2e15;
const steps = (...a) => n => a[n] ?? Infinity;
export const PERKS = [
  { id: 'aunt', name: 'Generous Aunt', max: 4, cost: steps(1, 3, 6, 10), says: n => `Start each run with ${['$500', '$50K', '$5M', '$500M'][n] ?? 'plenty'}.` },
  { id: 'win', name: 'House Money', max: 30, cost: n => Math.round(2 * 1.45 ** n), says: () => 'All prizes +50%.' },
  { id: 'luck', name: 'Born Lucky', max: 8, cost: n => 2 + n * 2, says: () => 'Start every run with 2 more luck.' },
  { id: 'early', name: 'Early Bird', max: 1, cost: steps(2), says: () => 'The hen is yours from the start, at level 3.' },
  { id: 'smart', name: 'Clever Girl', max: 1, cost: steps(4), says: () => 'The hen learns when to stop on risky tickets.' },
  { id: 'flock', name: 'Another Hen', max: 2, cost: steps(6, 15), says: () => 'One more hen at the table.' },
  { id: 'card', name: 'Loyalty Card', max: 5, cost: n => 2 + n * 2, says: () => 'Tickets cost 5% less.' },
  { id: 'wrist', name: 'Strong Wrists', max: 4, cost: n => 1 + n * 2, says: () => 'Scratch 50% harder.' },
  { id: 'keep', name: 'Old Favourites', max: 1, cost: steps(5), says: () => 'Tickets keep half their levels in a new run.' },
];
export const START = [0, 500, 5e4, 5e6, 5e8];
export const fresh = () => ({ v: 1, money: 0, run: 0, ever: 0, stars: 0, starsEver: 0, runs: 0, luck: 0, size: 0, tool: 0, hen: 0, dryer: 0, roll: 0, shred: 0, charge: 0, auto: '', t: {}, perks: {}, desk: [], best: 0, scratched: 0, coins: 0, tops: 0, won: false, seenGold: false, time: 0, told: {} });
export const perk = (s, id) => s.perks[id] || 0;
export const luckOf = s => s.luck + 2 * perk(s, 'luck'), winOf = s => 1 + .5 * perk(s, 'win'), powerOf = s => TOOLS[s.tool].power * 1.5 ** perk(s, 'wrist'), hensOf = s => s.hen ? 1 + perk(s, 'flock') : 0;
export const priceOf = (s, id) => byId[id].cost * (1 - .05 * perk(s, 'card')), levelOf = (s, id) => s.t[id]?.lvl ?? 0, unitOf = (s, id) => byId[id].cost * levelPays(levelOf(s, id)) * winOf(s);
/** Tickets go on sale once you have earned a little more than they cost. */
export const unlockAt = i => i ? TICKETS[i].cost * 1.1 : 4;
export const unlocked = s => TICKETS.filter((t, i) => s.run >= unlockAt(i)).length;
export const starsFor = s => Math.floor(6 * (Math.max(s.run, GOLD.cost) / GOLD.cost) ** .25);
export function practise(s, id) { const q = s.t[id] ??= { lvl: 0, xp: 0, n: 0 }; q.n++; if (++q.xp >= levelNeeds(q.lvl)) { q.xp = 0; q.lvl++; return true; } return false; }
export const earn = (s, v) => { s.money += v; s.run += v; s.ever += v; };
/** A new run: everything goes except stars, perks and memories. */
export function restart(s) {
  const n = fresh(), stars = starsFor(s); for (const k of ['ever', 'perks', 'best', 'scratched', 'coins', 'tops', 'won', 'time', 'told', 'starsEver']) n[k] = s[k]; n.stars = s.stars + stars; n.starsEver += stars; n.runs = s.runs + 1; n.seenGold = true;
  if (perk(s, 'keep')) for (const [id, q] of Object.entries(s.t)) n.t[id] = { lvl: q.lvl >> 1, xp: 0, n: 0 }; begin(n); return n;
}
/** Things a run starts with. Also used when a perk is bought, before the first ticket of a run. */
export function begin(s) { const gift = START[perk(s, 'aunt')]; if (s.run < gift) { s.money += gift - s.run; s.run = gift; } if (perk(s, 'early') && s.hen < 3) s.hen = 3; }

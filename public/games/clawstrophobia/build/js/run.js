// A whole trip down the drain: rooms, rewards, prices and the saved game.
import { ITEMS, PARTS, START } from './items.js';
import { ZONES } from './foes.js';
export const ROOMS = 6, KEY = 'clawstrophobia.v1';
const pick = (a, rnd) => a[(rnd() * a.length) | 0];

export const newRun = () => ({ v: 1, hp: 70, max: 70, pearls: 12, zone: 0, room: 0, bag: START.map((id) => ({ id })), parts: [], seen: [], doors: null, at: null, fights: 0, last: '' });

export const DOORS = {
  fight: { name: 'Something moving', text: 'A fight. Pays pearls and a new thing.' },
  tough: { name: 'Something big', text: 'A hard fight. Wins a part for your machine.' },
  shop: { name: 'A light', text: 'A shop. Buy things, or throw some out.' },
  rest: { name: 'A dry spot', text: 'Rest to heal, or improve one of your things.' },
  odd: { name: 'A strange noise', text: 'Could be anything.' },
  boss: { name: 'The way down', text: 'Whatever runs this place is in front of it.' },
};
export function makeDoors(run, rnd = Math.random) {
  if (run.room === 0) return ['fight'];
  if (run.room === ROOMS - 1) return ['boss'];
  if (run.room === ROOMS - 2) return ['rest', 'shop', rnd() < .6 ? 'tough' : 'fight'];
  const pool = ['fight', 'fight', 'fight', 'odd', 'odd', 'shop', 'rest', ...(run.room > 1 ? ['tough', 'tough'] : [])].filter((k) => k !== run.last || k === 'fight');
  const out = ['fight'];
  while (out.length < 3) { const k = pick(pool, rnd); if (!out.includes(k)) out.push(k); }
  return out.sort(() => rnd() - .5);
}
export function foesFor(run, kind, rnd = Math.random) {
  const z = ZONES[run.zone];
  if (kind === 'boss') return z.boss; if (kind === 'tough') return z.tough;
  if (run.zone === 0 && run.room === 0) return ['mite'];
  const fresh = z.fights.filter((f) => !run.seen.includes(run.zone + f.join()));
  const f = pick(fresh.length ? fresh : z.fights, rnd); run.seen.push(run.zone + f.join());
  return f;
}
export function offer(run, n = 3, luck = 0, rnd = Math.random) {
  const out = [], ids = Object.keys(ITEMS).filter((id) => ITEMS[id].rank >= 0);
  while (out.length < n) {
    const r = rnd() + luck + run.zone * .06, rank = r > .87 ? 2 : r > .42 ? 1 : 0;
    const id = pick(ids.filter((i) => ITEMS[i].rank === rank && !out.some((o) => o.id === i)), rnd);
    if (id) out.push(rnd() < run.zone * .15 ? { id, up: true } : { id });
  }
  return out;
}
export function offerParts(run, n = 3, rnd = Math.random) {
  return Object.keys(PARTS).filter((p) => !run.parts.includes(p)).map((p) => [rnd(), p]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
}
export function addPart(run, p) { run.parts.push(p); if (p === 'heart') { run.max += 15; run.hp += 15; } }
export const price = (it) => [14, 22, 34][ITEMS[it.id].rank] + (it.up ? 10 : 0);
export const payout = (run, kind, rnd = Math.random) => ({ fight: 9, tough: 18, boss: 28 })[kind] + run.zone * 2 + ((rnd() * 4) | 0) + (run.parts.includes('purse') ? 8 : 0);
export const healed = (run) => Math.min(run.max - run.hp, Math.ceil(run.max * .35));
/** Move on to the next room. Returns 'won' at the very end. */
export function advance(run) {
  run.last = run.at?.kind ?? ''; run.at = null; run.doors = null;
  if (++run.room < ROOMS) return '';
  run.room = 0; run.zone++;
  if (run.zone >= ZONES.length) return 'won';
  run.hp = Math.min(run.max, run.hp + Math.ceil(run.max * .4));
  return 'zone';
}
export function save(run) { try { run ? localStorage.setItem(KEY, JSON.stringify(run)) : localStorage.removeItem(KEY); } catch { /* storage blocked */ } }
export function load() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    return r?.v === 1 && r.hp > 0 && ZONES[r.zone] && r.bag.every((i) => ITEMS[i.id]) && r.parts.every((p) => PARTS[p]) ? r : null;
  } catch { return null; }
}

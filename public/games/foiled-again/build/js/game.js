// What the player has, and what they can do with it. No drawing in here.
import { SET, byKey } from './cards.js';
import { pack, grade, raw, worth, called, mend, PRICE, START, FEES, WAIT, COUPONS } from './rules.js';
const KEY = 'foiled-again.save';
const fresh = () => ({ v: 1, money: START, free: true, cards: [], nextId: 1, cert: 10482201, packs: 0, dry: 0, found: {}, open: null, post: [], told: {}, snd: true, right: 0, graded: 0, coupons: 0 });
export let S = fresh(); let wiped = false;
try { const q = JSON.parse(localStorage.getItem(KEY)); if (q?.v === 1) { S = { ...fresh(), ...q }; S.cards.forEach(mend); } } catch {}
const cents = v => Math.round(v * 100) / 100;
export function save() { if (wiped) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
export function wipe() { wiped = true; try { localStorage.removeItem(KEY); } catch {} location.reload(); }
export const card = id => S.cards.find(c => c.id === id);
const away = c => S.post.some(p => p.id === c.id);
/** Cards at home: not in the post, not still inside a pack. */
export const home = () => S.cards.filter(c => !away(c) && !S.open?.ids.includes(c.id));
export const copies = k => home().filter(c => c.k === k).sort((a, b) => worth(b) - worth(a));
export const found = () => SET.filter(e => S.found[e.key]).length;
export const canBuy = () => S.free || S.money >= PRICE;
/** Pays for a pack and prints its cards. They are kept in S.open until the pack has been opened, so nothing is lost if the page closes. */
export function buy(wrap) {
  if (!canBuy() || S.open) return null; if (S.free) S.free = false; else S.money = cents(S.money - PRICE); const p = pack(S.dry), cards = p.map(c => ({ id: S.nextId++, ...c }));
  S.dry = cards.some(c => byKey[c.k].tier > 2) ? 0 : S.dry + 1; S.cards.push(...cards); S.open = { wrap, ids: cards.map(c => c.id), was: { ...S.found }, n: cards.length, god: !!p.god }; S.packs++; S.coupons++; for (const q of S.post) q.due--; save(); return cards;
}
/** Enough coupons make the next pack free. */
export function redeem() { if (S.free || S.coupons < COUPONS) return false; S.coupons -= COUPONS; S.free = true; save(); return true; }
export const opened = () => S.open?.ids.map(card).filter(Boolean) ?? [];
export const isNew = c => S.open && !S.open.was[c.k];
export function meet(c) { S.found[c.k] = 1; }
/** Into the binder. A good card that goes in without a sleeve can catch on something: returns the ones that did. */
export function putAway(r = Math.random) { const hurt = []; for (const c of opened()) { meet(c); if (!c.v && !c.g && worthSleeving(c) && r() < .09) { const i = Math.floor(r() * 4), v = Math.round((.06 + .2 * r()) * 1000) / 1000, list = r() < .6 ? c.b4 : c.be; list[i] = Math.max(list[i], v); hurt.push(c); } } S.open = null; save(); return hurt; }
export const worthSleeving = c => !c.g && raw(c) >= 2;
/** v: 0 bare, 1 in a sleeve, 2 in a hard case as well. */
export function sleeve(c, v) { c.v = v; save(); }
export function sell(list) { let v = 0; for (const c of [...list]) { const i = S.cards.indexOf(c); if (i < 0 || away(c)) continue; v += worth(c); S.cards.splice(i, 1); if (S.open) S.open.ids = S.open.ids.filter(id => id !== c.id); } S.money = cents(S.money + v); save(); return v; }
/** Cheap spare copies: every ungraded one past the first. */
export function doubles() { const out = [], seen = new Set(); for (const c of home().sort((a, b) => worth(b) - worth(a))) { if (seen.has(c.k)) { if (!c.g && !c.z && !c.v && raw(c) < 2) out.push(c); } else seen.add(c.k); } return out; }
/** The best card with each kind of printer's mistake. */
export const mistakes = t => home().filter(c => c.z?.t === t).sort((a, b) => worth(b) - worth(a));
export function send(c, kind, guess) { if (S.money < FEES[kind] || c.g || away(c)) return null; S.money = cents(S.money - FEES[kind]); const p = { id: c.id, due: kind === 'fast' ? 0 : WAIT, fee: FEES[kind], guess, g: grade(c), cert: S.cert += 1 + Math.floor(Math.random() * 40) }; S.post.push(p); save(); return p; }
export const arrived = () => S.post.filter(p => p.due <= 0);
/** The sleeve is off: the grade becomes part of the card. Returns whether the guess was right. */
export function receive(p) { const c = card(p.id); S.post = S.post.filter(q => q !== p); if (!c) return false; c.g = p.g; c.cert = p.cert; c.v = 0; S.graded++; const right = p.guess != null && called(p.guess, p.g); if (right) { S.right++; S.money = cents(S.money + p.fee); } save(); return right; }
/** Nobody gets stuck: if everything they own would not buy a pack, there is money in an old coat. */
export function coat() { if (S.free || S.open || S.money + home().reduce((a, c) => a + worth(c), 0) >= PRICE) return 0; const v = PRICE - Math.floor(S.money); S.money = cents(S.money + v); save(); return v; }

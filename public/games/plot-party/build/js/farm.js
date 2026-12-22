// Farming rules, with no drawing or page code so they can be tested.
// A plot is a list of tiles: null is grass, { c: -1 } is bare soil, otherwise a plant:
// c crop, g growth 0..1, lim how far its water will carry it, q pouring bonus, r rolled harvest.
import { CROPS, VARIANTS, TILES } from './data.js';
import { clamp } from './math.js';

export const POUR = { lo: .76, hi: .92, max: 1.12, seconds: 1.5 };
const DRINK = .5; // a full can carries a plant halfway

export const till = () => ({ c: -1 });
export const plant = (c) => ({ c, g: 0, lim: 0, q: 0 });
export const isPlant = (t) => !!t && t.c >= 0;
export const isRipe = (t) => isPlant(t) && t.g >= 1;
export const isDry = (t) => isPlant(t) && t.g < 1 && t.g >= t.lim;

export function grow(t, seconds) {
  if (isPlant(t)) t.g = Math.max(t.g, Math.min(1, t.lim, t.g + seconds / CROPS[t.c].time));
}
/** Water a tile with `amount` of a can, 0..POUR.max. Returns what kind of pour it was. */
export function pour(t, amount) {
  const kind = amount < POUR.lo ? 'short' : amount <= POUR.hi ? 'perfect' : 'soggy';
  t.lim = Math.min(1, t.lim + DRINK * clamp(amount / POUR.lo));
  if (t.lim > .995) t.lim = 1;
  t.q = clamp(t.q + (kind === 'perfect' ? 1 : kind === 'soggy' ? -1 : 0), -2, 3);
  return kind;
}
export function rainOn(t) {
  if (isDry(t)) t.lim = Math.min(1, t.lim + DRINK);
}
export function helped(t) {
  if (!isDry(t)) return false;
  pour(t, POUR.lo);
  return true;
}

/** Decide what comes out of the ground: { c crop, k kilograms, v variant }. */
export function roll(c, q, random = Math.random) {
  const luck = 1 + Math.max(0, q) * .4;
  let v = 0, r = random();
  for (let i = VARIANTS.length - 1; i > 0; i--) {
    if (r < VARIANTS[i].chance * luck) { v = i; break; }
    r -= VARIANTS[i].chance * luck;
  }
  const bell = (random() + random() + random()) / 1.5 - 1;
  let size = Math.exp(bell * .55 + q * .09);
  if (random() < .05 * luck) size *= 2.2;
  return { c, k: Math.max(.01, Math.round(CROPS[c].kg * size * 100) / 100), v };
}
export const sizeOf = (item) => item.k / CROPS[item.c].kg;
export const value = (item) => Math.max(1, Math.round(CROPS[item.c].value * sizeOf(item) ** .8 * VARIANTS[item.v].mult));
/** How impressed the fair's judges are, comparable between different crops. */
export const score = (item) => Math.round(sizeOf(item) * 100 * VARIANTS[item.v].mult ** .5 * (1 + item.c * .06));
export const pulls = (item) => (sizeOf(item) > 2 ? 11 : sizeOf(item) > 1.35 ? 6 : 2);
export const label = (item) => `${VARIANTS[item.v].name} ${CROPS[item.c].name}`.trim();
export const weight = (k) => (k < 1 ? `${Math.round(k * 1000)} g` : `${k.toFixed(k < 10 ? 2 : 1)} kg`);

// What other players need to draw a plot: [crop, growth, water limit] per tile.
const r3 = (n) => Math.round(n * 1000) / 1000;
export const pack = (tiles) => tiles.map((t) => (!t ? 0 : t.c < 0 ? 1 : [t.c, r3(t.g), r3(t.lim)]));
export const unpack = (f) => Array.from({ length: TILES }, (_, i) => {
  const t = f?.[i];
  return !t ? null : t === 1 ? till() : { c: t[0], g: t[1], lim: t[2], q: 0 };
});

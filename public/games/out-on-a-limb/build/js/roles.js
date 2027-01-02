// What each robot is there to do. You pick the role; its parts decide how good it is at it. No drawing here.
import { clamp } from './math.js';

export const ROLES = {
  tank: { name: 'Tank', color: '#5cb6ff', line: 'Goes in first and keeps the machines busy.', does: 'Enemies go for it before anyone else. It takes 15% less damage, and less than half of a heavy blow.', wants: 'Strong body, bulkhead, close-up weapons, Warden Helm.' },
  healer: { name: 'Healer', color: '#5fe08f', line: 'Stays behind the others and repairs them.', does: 'Keeps out of reach and looks after whoever is worst off. Its repairs are 40% stronger, half of each reaches the others too, and sour gas clears much faster near it.', wants: 'Mender arm, Medic Dome, a Tide or Halo core.' },
  damage: { name: 'Damage', color: '#ff9a4a', line: 'Attacks whatever the tank is holding.', does: 'Does 12% more damage, and breaks the shields that bosses put up much faster than the others.', wants: 'Two weapons, light legs, Hunter Visor or Bossbreaker.' },
};
export const ROLE_LIST = Object.keys(ROLES);
/** What a role changes in a fight. take: damage taken, heavy: share of a heavy blow, deal: damage done, ward: damage to shields, anger: how much enemies mind, heal: repairs. */
/** A set of parts that suits each role. A new robot can have these made on the spot. */
export const KITS = {
  tank: { maker: 'mudlark', parts: { body: 'bastion', head: 'warden', armL: 'shield', armR: 'fist', legs: 'hauler' } },
  healer: { maker: 'halcyon', parts: { body: 'courier', head: 'medic', armL: 'mender', armR: 'repeater', legs: 'walker' } },
  damage: { maker: 'kestrel', parts: { body: 'frame', head: 'hunter', armL: 'cleaver', armR: 'scatter', legs: 'walker' } },
};
export const STANCE = {
  tank: { take: .85, heavy: .4, deal: .88, ward: .6, anger: 4, heal: .8 },
  healer: { take: 1, heavy: 1, deal: .7, ward: .6, anger: .5, heal: 1.4 },
  damage: { take: 1, heavy: 1, deal: 1.12, ward: 1.6, anger: 1, heal: .8 },
  none: { take: 1, heavy: .7, deal: 1, ward: 1, anger: 1, heal: 1 }, // a robot on its own does a bit of everything
};
/** A healer without a Mender has a small kit of its own, worth this share of its damage. */
export const KIT = .12;
/** Sour gas wears off this much faster with a healer near. */
export const CLEAR = 2.5;

/** How much beating a robot takes before it falls. */
export const tough = (st, block = 0) => st.hp / (1 - st.armor) / (1 - st.dodge) / (1 - st.brace * .5) / (1 - st.block * block) * (1 + st.regen * 12 + st.steal * 4);
/** Health it gives back each second, roughly, with a squad of its own size around it. */
export function mending(st) { const arms = st.arms.reduce((a, w) => a + (w.heal ? w.heal / w.every * st.dmg * (st.aim === 'guard' ? 1.3 : 1) : 0) + (w.haven ? w.haven * w.dmg * .35 : 0), 0), pulse = { tide: .26 / 16, halo: .2 / 17 }[st.core] ?? 0; return (arms || st.dps * KIT) + st.hp * 2.5 * (st.mend + pulse * (1 + .2 * st.rank) / (1 - st.haste)); }
/** One number for how strong a robot is. With a role, what the role needs counts for more. */
export function rating(st, role = null) {
  if (!st.ready) return 0; const k = (1 + (st.speed - 2.7) * .1) * (1 + (st.reach ?? 0) * .4), dps = st.dps * (1 + st.boss * .3), t = tough(st);
  const shout = 1 + (role ? (st.rally ?? 0) * .8 : 0); if (role === 'tank') return shout * 2.2 * (dps ** .32 * tough(st, .6) ** .68) / 7.2 * (st.taunt ? 1.14 : 1) * (st.steady ? 1.04 : 1); if (role === 'damage') return shout * dps ** .66 * t ** .34 * 1.24 * k; if (role === 'healer') return shout * mending(st) ** .68 * dps ** .06 * t ** .26 * 1.9 * k;
  return dps ** .55 * t ** .45 * k;
}
/** 0 to 1: how well the parts suit the role, whatever their level. */
export function suit(st, role) {
  if (!st.ready) return 0; const lean = Math.log2(tough(st, .6) / Math.max(.01, st.dps)); // high: hard to break. low: hits hard
  if (role === 'tank') return clamp((lean - 2.3) / 2.5 + (st.taunt ? .18 : 0)); if (role === 'damage') return clamp(1.02 - (lean - 1.9) / 2.5 + st.boss * .2); return clamp(mending(st) * 1.4 / tough(st) / .15);
}
export const suitWord = (v) => (v < .22 ? 'The wrong parts for it' : v < .45 ? 'Gets by' : v < .72 ? 'Suits it' : 'Made for it');
/** The best way to share the roles out: list of stats in, list of roles out. */
export function share(list) {
  const n = list.length; if (n < 2) return list.map(() => 'damage'); const need = n === 2 ? ['tank', 'damage'] : ['tank', 'healer', ...Array(n - 2).fill('damage')]; let best = null, hi = -1;
  const walk = (left, got, sum) => { if (!left.length) { if (sum > hi) { hi = sum; best = got; } return; } const seen = new Set(); left.forEach((r, k) => { if (seen.has(r)) return; seen.add(r); walk(left.filter((_, q) => q !== k), [...got, r], sum + suit(list[got.length], r)); }); }; walk(need, [], 0); return best;
}

// Parts as things you own: how strong one is, how two are spliced, what it costs. No drawing here.
import { BODIES, HEADS, ARMS, LEGS, CORES, MAKERS, RARITY, TRAITS, SPECIALS, CHIPS, RECIPES, FIND, SLOTS, KIND, kindOf, famInfo } from './data.js';
import { clamp, lerp } from './math.js';

export const GROW = 1.07; // how much stronger a part gets with each level
export const grow = (lv) => GROW ** (lv - 1);
/** Prices and finds grow more slowly than strength. */
export const worth = (lv) => 1.045 ** (lv - 1);
const at = (list) => (level) => Object.keys(list).filter((k) => (list[k].from ?? 0) <= level); /** Makers and chips that turn up this deep. */
export const makersAt = at(MAKERS), chipsAt = at(CHIPS); let nextId = 1; export const setNextId = (n) => { nextId = Math.max(nextId, n); }; export const newId = () => nextId++;

export const traitList = (kind) => Object.keys(TRAITS).filter((t) => TRAITS[t].on.includes(kind));
export const specialList = (kind) => Object.keys(SPECIALS).filter((t) => SPECIALS[t].on.includes(kind));
export const families = (kind, level) => Object.entries(FIND[kind]).filter(([, from]) => from <= level).map(([f]) => f);
export function rollTraits(r, kind, n, have = []) { const pool = r.shuffle(traitList(kind).filter((t) => !have.some((h) => h[0] === t))); return [...have, ...pool.slice(0, Math.max(0, n - have.length)).map((t) => [t, Math.round(r() * 100) / 100])]; }
/** A new part. Anything left out is rolled. */
export function makePart(r, { kind, fam, maker, rarity = 0, level = 1 } = {}) {
  kind ??= fam ? kindOf(fam) : r.weigh([['arm', 42], ['legs', 20], ['head', 19], ['body', 19]]); fam ??= r.pick(families(kind, level)); maker ??= level < 4 ? r.pick(['gutter', 'mudlark', 'gutter', 'kestrel']) : r.pick(makersAt(level));
  return { id: newId(), fam, maker, r: rarity, lv: Math.max(1, Math.round(level)), tr: rollTraits(r, kind, RARITY[rarity].traits), sp: rarity === 4 ? r.pick(specialList(kind)) : null, cut: 0, plus: 0 };
}
/** luck 0 is ordinary; each 1 doubles the good weights. */
export function rollRarity(r, level, luck = 0) { const k = 2 ** luck, d = clamp(level / 100), e = clamp((level - 100) / 100); return r.weigh([[0, lerp(lerp(62, 18, Math.sqrt(d)), 5, e)], [1, lerp(30, 20, e)], [2, lerp(lerp(8, 26, d), 34, e) * k], [3, lerp(lerp(1.2, 10, d), 20, e) * k * k], [4, level < 8 ? 0 : lerp(lerp(.15, 2.6, d), 7, e) * k * k]]); }
export const partName = (p) => famInfo(p.fam).name;
export const strength = (p) => grow(p.lv) * RARITY[p.r].mul * (1 + .08 * p.plus);
/** One number for comparing parts of the same kind. */
export function score(p) { const t = p.tr.reduce((a, [, q]) => a + .05 + .05 * q, 0) + (p.sp ? .15 : 0); return strength(p) * (1 + t) * (famInfo(p.fam).hybrid ? 1.25 : 1); }
export const traitValue = ([k, q]) => lerp(...TRAITS[k].v, q);
export const percent = (v) => { const n = v * 100; return (n < 1.95 && n % 1 ? n.toFixed(1) : Math.round(n)) + '%'; };
export const traitText = (t) => TRAITS[t[0]].text.replace('#', percent(traitValue(t)));

export const CORE_MAX = 120, CORE_DEEP = 240; // the second one counts once the core lab has been rebuilt with what the foundry left behind
export const coreNeed = (lv) => Math.round(26 * 1.085 ** (lv - 1) * (1 + lv * .06));
export const coreGrow = (lv) => 1 + .025 * (lv - 1);
export const corePower = (lv) => 12 + Math.min(10, Math.floor(lv / 5));
export const chipSlots = (lv) => (lv >= 35 ? 3 : lv >= 15 ? 2 : lv >= 5 ? 1 : 0);
export const makeCore = (fam, lv = 1) => ({ id: newId(), fam, lv, xp: 0, rank: 0, chips: [] });

const PLUS = ['dmg', 'rate', 'crit', 'critDmg', 'hp', 'armor', 'speed', 'dodge', 'steal', 'regen', 'burn', 'shock', 'reach', 'cargo', 'scrap', 'haste', 'boss', 'luck', 'cool'];
/** Adds a robot up. robot: { core, parts: { body, head, armL, armR, legs } }. extra: bonuses from research. */
export function stats(robot, extra = {}) {
  const { core, parts } = robot, sum = Object.fromEntries(PLUS.map((k) => [k, extra[k] ?? 0])), flags = new Set(), makers = {}; let hp = 0, power = (core ? corePower(core.lv) : 0) + (extra.power ?? 0), draw = 0, load = 0, hold = 0, armor = 0, dodge = 0, cargo = 0;
  const body = parts.body && BODIES[parts.body.fam], head = parts.head && HEADS[parts.head.fam], legs = parts.legs && LEGS[parts.legs.fam], lone = body?.hound;
  for (const slot of SLOTS) { const p = parts[slot]; if (!p || (lone && slot === 'armR')) continue; const info = famInfo(p.fam), mk = MAKERS[p.maker]; makers[p.maker] = (makers[p.maker] ?? 0) + (lone && slot === 'armL' ? 2 : 1); draw += info.draw; load += info.load; hp += (info.hp ?? 0) * strength(p) * mk.hp; armor += info.armor ?? 0; for (const t of p.tr) sum[t[0]] += traitValue(t); if (p.sp) flags.add(p.sp); }
  if (body) { power += body.power ?? 0; cargo += body.cargo; dodge += body.dodge ?? 0; } if (legs) { hold = legs.hold; dodge += legs.dodge; }
  for (const c of core?.chips ?? []) { const d = CHIPS[c]; if (d.stat) for (const [k, v] of Object.entries(d.stat)) k === 'power' ? power += v : sum[k] += v; if (d.flag) flags.add(d.flag); }
  const set = Object.entries(makers).sort((a, b) => b[1] - a[1])[0], three = {}, five = {}; for (const [m, n] of Object.entries(makers)) { if (n >= 3) three[m] = true; if (n >= 5) five[m] = true; }
  if (three.gutter) sum.scrap += .25; if (five.gutter) flags.add('again'); if (three.mudlark) sum.hp += .15; if (five.mudlark) flags.add('tough'); if (three.halcyon) sum.regen += .01; if (five.halcyon) sum.haste += .3; if (three.kestrel) sum.dmg += .12; if (five.kestrel) sum.critDmg += .6; if (three.nightjar) sum.dodge += .1; if (five.nightjar) flags.add('riposte'); if (three.ingot) sum.burn += .2; if (five.ingot) flags.add('stoked'); if (legs?.cool) sum.cool += legs.cool; if (legs?.trail) flags.add('trail'); if (body?.scald) flags.add('scald');
  const g = core ? coreGrow(core.lv) : 1, slow = load > hold ? clamp(hold / Math.max(1, load), .35, 1) : 1, brown = draw > power ? clamp(power / Math.max(1, draw), .3, 1) ** 1.5 : 1;
  const arms = []; for (const s of lone ? ['armL'] : ['armL', 'armR']) { const p = parts[s]; if (!p) continue; const a = ARMS[p.fam]; arms.push({ ...a, fam: p.fam, slot: s, dmg: a.dmg * strength(p) * MAKERS[p.maker].dmg * g * (lone ? 1.35 : 1), heal: a.heal ? a.heal * strength(p) * g : 0, every: a.every, range: a.range * (1 + (a.range > 2 ? sum.reach + (head?.reach ?? 0) : 0)), has: new Set([p.sp].filter(Boolean)) }); }
  if (lone) arms.push({ name: 'Bite', fam: 'bite', mode: 'swing', slot: 'bite', dmg: 11 * strength(parts.body) * g, every: .75, range: 1.3, arc: 1, knock: .3, has: new Set() });
  if (body?.chimney) arms.push({ name: 'Chimney', fam: 'chimney', mode: 'lob', slot: 'top', dmg: 15 * strength(parts.body) * MAKERS[parts.body.maker].dmg * g, every: 2.4, range: 6.5, splash: 1.4, burn: .4, has: new Set() });
  /** Arms that only work up close brace the robot for what it gets there. */
  const near = arms.filter((a) => a.range < 2.8 && a.mode !== 'mend').length, brace = Math.min(near, 2) * BRACE.each;
  const block = Math.max(0, ...arms.map((a) => a.block ?? 0));
  const o = { hp: hp * (1 + sum.hp) * g, armor: clamp((armor / 100) + sum.armor, 0, .7), brace, dodge: load > hold ? 0 : clamp(dodge + sum.dodge, 0, .6), speed: (legs?.speed ?? .8) * (1 + sum.speed + (body?.speed ?? 0)) * slow, sight: head?.sight ?? 4, cargo: Math.round(cargo * (1 + sum.cargo)), crit: clamp((head?.crit ?? .02) + sum.crit, 0, 1), critDmg: 1.6 + sum.critDmg, dmg: 1 + sum.dmg, rate: (1 + sum.rate) * brown, steal: sum.steal, regen: sum.regen, burn: sum.burn, shock: sum.shock, scrap: sum.scrap + arms.reduce((a, b) => a + (b.scrap ?? 0), 0), haste: clamp(sum.haste, 0, .7), boss: sum.boss + (head?.bossDmg ?? 0), luck: sum.luck + (head?.luck ?? 0), power, draw, load, hold, slow, brown, arms, flags, block, aim: head?.aim ?? 'near', greedy: !!head?.greedy, traps: !!head?.traps, taunt: !!head?.taunt, mend: head?.mend ?? 0, rally: head?.rally ?? 0, cool: clamp(sum.cool, 0, 1), aura: body?.aura ? body.aura * strength(parts.body) * g : 0, hover: !!legs?.hover, steady: !!legs?.steady, leap: !!legs?.leap, hound: !!lone, three, five, makers, set, core: core?.fam, rank: core?.rank ?? 0, ready: !!(core && body && legs && arms.length) };
  o.dps = arms.reduce((a, w) => a + dpsOf(w), 0) * o.dmg * o.rate * (1 + o.crit * (o.critDmg - 1)); return o;
}
export const BRACE = { each: .25 };
export const dpsOf = (w) => w.dmg * (w.pellets ?? 1) * (w.fan ?? 1) / w.every * ({ swing: 1, grind: 1, cone: 1.25, chain: 1.3, lob: 1.15, rail: 1.1, mend: .5, beam: 1, pull: 1, shot: w.pellets ? .8 : .95 }[w.mode] ?? 1) * (w.rivet ? 1.12 : 1) * (w.ric ? 1.25 : 1);

// --- the splicer ---
export const recipeFor = (a, b) => RECIPES.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
/** What comes out when b is spliced into a. keep: the trait of b to carry over. Null when it cannot be done. */
export function splice(a, b, keep = null, more = 0) {
  if (!a || !b || a === b || kindOf(a.fam) !== kindOf(b.fam) || a.cut >= RARITY[a.r].splices + more) return null; const made = recipeFor(a.fam, b.fam), kind = kindOf(a.fam), same = a.fam === b.fam && a.r === b.r && a.r < 4 && !made, r = made ? Math.max(a.r, b.r) : same ? a.r + 1 : a.r;
  const out = { ...a, fam: made ? made.to : a.fam, r, lv: Math.max(a.lv, b.lv), plus: a.plus + 1, cut: a.cut + 1, tr: a.tr.map((t) => [...t]), sp: a.sp ?? (made ? b.sp : null) };
  const gift = keep && b.tr.find((t) => t[0] === keep); if (gift) { const have = out.tr.find((t) => t[0] === keep); if (have) have[1] = Math.min(1, Math.round((Math.max(have[1], gift[1]) + .15) * 100) / 100); else if (out.tr.length < RARITY[r].traits + 1) out.tr.push([...gift]); else out.tr[out.tr.length - 1] = [...gift]; }
  return { part: out, made, same, kind };
}
export const spliceCost = (a, b) => Math.round(45 * worth(Math.max(a.lv, b.lv)) * (1 + a.plus * .5) * (1 + a.r * .35));
export const scrapOf = (p) => Math.round(9 * worth(p.lv) * RARITY[p.r].worth * (1 + .2 * p.plus));
export const alloyOf = (p) => (p.r >= 2 ? [0, 0, 1, 3, 8][p.r] : 0);
export const sellPrice = (p) => Math.round(4 * worth(p.lv) * RARITY[p.r].worth);
export const retuneCost = (p, to) => { let c = 0; for (let l = p.lv; l < to; l++) c += 16 * worth(l + 1) * (1 + p.r * .45); return Math.round(c); };
// three ways to build a part: rarities with weights, and what each costs
export const GRADES = [{ name: 'Quick job', scrap: 80, alloy: 0, odds: [[0, 52], [1, 38], [2, 10]] }, { name: 'Proper job', scrap: 190, alloy: 6, odds: [[1, 25], [2, 58], [3, 16], [4, 1]], need: 1 }, { name: 'Labour of love', scrap: 460, alloy: 24, odds: [[2, 20], [3, 65], [4, 15]], need: 2 }, { name: 'Masterpiece', scrap: 1300, alloy: 45, odds: [[3, 50], [4, 50]], need: 5 }];
export const buildCost = (g, lv) => ({ scrap: Math.round(GRADES[g].scrap * worth(lv)), alloy: Math.round(GRADES[g].alloy * (1 + lv / 40)) });
/** Something a robot may not wear: two-armed things on a hound and so on. */
export const fits = (slot, p) => KIND[slot] === kindOf(p.fam);

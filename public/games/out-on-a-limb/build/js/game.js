// Everything between the fights: what you own, what it costs, where the squad goes and what it brings home. No drawing here.
import { rng, clamp, dist } from './math.js';
import { SLOTS, KIND, kindOf, famInfo, BODIES, CORES, CHIPS, RARITY, TRAITS, RECIPES, MAKERS, FAMILY } from './data.js';
import { makePart, makeCore, stats, score, splice, spliceCost, scrapOf, alloyOf, sellPrice, retuneCost, GRADES, buildCost, rollRarity, rollTraits, worth, coreNeed, CORE_MAX, CORE_DEEP, chipSlots, setNextId, newId, families, recipeFor, partName, chipsAt } from './parts.js';
import { Battle, STEP } from './battle.js';
import { ROLES, KITS, rating, share } from './roles.js'; import { themeOf } from './level.js';

export const TEAM_MAX = 5;
/** What a new robot costs before its core and its parts: wiring, joints, and a stand of its own. First entry: the second robot. */
export const NEWBOT = [{ scrap: 90, cred: 20 }, { scrap: 1000, cred: 180, alloy: 15 }, { scrap: 3000, cred: 500, alloy: 40 }, { scrap: 12000, cred: 2200, alloy: 90 }];

/** From level 101 on, stations with `deep` can go one step past their best. */
export const DEEP = 100;
export const STATION = {
  assembly: { name: 'Assembly', max: 5, text: 'Swap the parts of your robots.', up: ['', 'Repairs cost 15% less', 'Repairs cost 30% less', 'Repairs cost 45% less', 'Repairs cost 60% less'] },
  fabricator: { name: 'Fabricator', max: 5, text: 'Build new parts and bring old ones up to date.', up: ['', 'Opens “Proper job”', 'Opens “Labour of love”', 'You choose the maker', 'Everything costs 20% less', 'Opens “Masterpiece”'], deep: { scrap: 42000, cred: 70000, alloy: 80 } },
  splicer: { name: 'Splicer', max: 4, from: 5, text: 'Turn two parts into one better part.', up: ['', 'Can make Tuned parts', 'Can make Custom parts', 'Can make Prototypes', 'Every part can be spliced once more'], deep: { scrap: 34000, cred: 55000, alloy: 60 } },
  feed: { name: 'Feed wall', max: 4, text: 'Watch the run and help out.', up: ['', '+25 uplink energy', '+50 uplink energy', '+75 uplink energy, and 3× speed'] },
  lift: { name: 'Launch lift', max: 4, text: 'Decide where the squad goes.', up: ['', 'Stops every 5 levels, ready 25% sooner', 'Stops at every level, ready 45% sooner', 'Ready 65% sooner'] },
  recycler: { name: 'Recycler', max: 4, text: 'Turn spare parts into scrap.', up: ['', '+15% scrap, and it can sort on its own', '+30% scrap', '+45% scrap'] },
  corelab: { name: 'Core lab', max: 4, from: 3, text: 'Look after the cores and their chips.', up: ['', 'Cores learn 15% faster', 'Cores learn 30% faster', 'Cores learn 45% faster', 'Cores can grow past level 120'], deep: { scrap: 26000, cred: 45000, alloy: 40 } },
  research: { name: 'Research', max: 3, from: 4, text: 'Spend data on lasting improvements.', up: ['', 'Opens the second shelf', 'Opens the third shelf', 'Opens the fourth shelf'], deep: { scrap: 16000, cred: 30000 } },
  market: { name: 'Market', max: 3, from: 7, text: 'Buy and sell, no questions.', up: ['', '6 things on the table', '8 things on the table, and better ones'] },
};
export const UPCOST = [null, { scrap: 260 }, { scrap: 1300, cred: 160 }, { scrap: 6500, cred: 900 }, { scrap: 26000, cred: 4200 }];
export const RESEARCH = [
  { id: 'uplink', name: 'Louder uplink', text: '+20% strength for your zap and patch', max: 5, cost: 4, tier: 1 }, { id: 'gain', name: 'Shorter cable', text: 'Uplink energy returns 20% faster', max: 4, cost: 4, tier: 1 }, { id: 'hull', name: 'Thicker paint', text: '+4% health for every robot', max: 10, cost: 5, tier: 1 }, { id: 'drive', name: 'Better screws', text: '+4% damage for every robot', max: 10, cost: 5, tier: 1 }, { id: 'pockets', name: 'More pockets', text: '+15% cargo', max: 5, cost: 4, tier: 1 },
  { id: 'salvage', name: 'Sharper eyes', text: '+8% scrap', max: 6, cost: 6, tier: 2 }, { id: 'training', name: 'Bedtime manuals', text: 'Cores learn 10% faster', max: 5, cost: 7, tier: 2 }, { id: 'wide', name: 'Forked zap', text: 'Your zap hits everything around the target', max: 1, cost: 18, tier: 2 }, { id: 'night', name: 'Night shift', text: '+10% earnings while you are away', max: 4, cost: 9, tier: 2 }, { id: 'power', name: 'Tidy wiring', text: '+1 power for every robot', max: 3, cost: 16, tier: 2 },
  { id: 'luck', name: 'Knowing a guy', text: '+10% loot quality', max: 5, cost: 16, tier: 3 }, { id: 'quick', name: 'Loose bearings', text: '+3% attack speed', max: 5, cost: 18, tier: 3 }, { id: 'plating', name: 'Double lining', text: '+1.5% armour', max: 5, cost: 18, tier: 3 }, { id: 'focus', name: 'Steady hands', text: '+6% damage to bosses', max: 5, cost: 20, tier: 3 },
  { id: 'forged', name: 'Hotter fire', text: '+8% damage for every robot', max: 10, cost: 16, tier: 4 }, { id: 'cast', name: 'Cast, not bent', text: '+8% health for every robot', max: 10, cost: 16, tier: 4 }, { id: 'apron', name: 'Leather aprons', text: '10% less damage from fire', max: 5, cost: 14, tier: 4 }, { id: 'fuse', name: 'Shorter fuses', text: 'Core abilities are ready 5% sooner', max: 5, cost: 20, tier: 4 }, { id: 'sift', name: 'A finer sieve', text: '+12% loot quality', max: 5, cost: 22, tier: 4 },
];
export const researchCost = (q, have) => Math.round(q.cost * (1 + have * .65 + have * have * .12));
// what the job board asks for, in order
export const JOBS = [
  { id: 'launch', name: 'Send it down', text: 'Go to the launch lift and send your robot into the metro.', at: 'lift', give: { scrap: 30 }, done: (g) => g.S.n.runs > 0 || g.trip },
  { id: 'watch', name: 'Keep an eye on it', text: 'Watch the run on the feed wall. Click an enemy to zap it, click your robot to patch it.', at: 'feed', give: { scrap: 40 }, done: (g) => g.S.n.zaps > 0 || g.S.n.patches > 0 },
  { id: 'l1', name: 'First stop', text: 'Clear level 1.', at: 'feed', give: { scrap: 60 }, done: (g) => g.S.best >= 1 },
  { id: 'fit', name: 'New limbs', text: 'Fit a part that came back from the metro at the assembly bay.', at: 'assembly', give: { scrap: 60 }, done: (g) => g.S.n.fits > 0 },
  { id: 'build', name: 'Make something', text: 'Build a part in the fabricator.', at: 'fabricator', give: { scrap: 60, alloy: 2 }, done: (g) => g.S.n.built > 0 },
  { id: 'l3', name: 'Three stops', text: 'Clear level 3. The core lab opens.', at: 'lift', give: { scrap: 120, chip: 'stubborn' }, done: (g) => g.S.best >= 3 },
  { id: 'chip', name: 'A bit of personality', text: 'Put a chip into your core once it is level 5.', at: 'corelab', give: { data: 3 }, done: (g) => g.S.cores.some((c) => c.chips.length) },
  { id: 'l5', name: 'Five stops', text: 'Clear level 5. What it pays goes a long way towards a second robot.', at: 'lift', give: { scrap: 200 }, done: (g) => g.S.best >= 5 },
  { id: 'two', name: 'Two by two', text: 'Build a second robot at the assembly bay.', at: 'assembly', give: { scrap: 150, alloy: 3 }, done: (g) => g.S.robots.length > 1 },
  { id: 'roles', name: 'Know your place', text: 'Press a role for each robot at the assembly bay. The tank goes in first, and damage robots hit what it holds.', at: 'assembly', give: { scrap: 200, alloy: 3 }, done: (g) => g.S.told > 0 && g.S.robots.length > 1 },
  { id: 'research', name: 'Read the manual', text: 'Finish one piece of research.', at: 'research', give: { data: 4 }, done: (g) => Object.keys(g.S.research).length > 0 },
  { id: 'splice', name: 'One and one is one', text: 'Splice two parts. Two of the same kind and rarity make a rarer one.', at: 'splicer', give: { alloy: 4 }, done: (g) => g.S.n.splices > 0 },
  { id: 'up', name: 'Home improvement', text: 'Upgrade any station.', at: 'lift', give: { cred: 60 }, done: (g) => Object.values(g.S.st).some((v) => v > 1) },
  { id: 'l10', name: 'Let me through', text: 'Level 10: beat Turnstyle, the first main boss.', at: 'lift', give: { cred: 150, alloy: 6 }, done: (g) => g.S.best >= 10 },
  { id: 'make3', name: 'Three is a crew', text: 'Build a third robot at the assembly bay.', at: 'assembly', give: { cred: 150, alloy: 5 }, done: (g) => g.S.robots.length > 2 },
  { id: 'l20', name: 'Apologies for the delay', text: 'Level 20: beat Signal Failure.', at: 'lift', give: { cred: 300, data: 10 }, done: (g) => g.S.best >= 20 },
  { id: 'three', name: 'Is there a doctor', text: 'Clear a level with a tank, a healer and a damage robot. The machines below level 30 expect it.', at: 'assembly', give: { cred: 300, alloy: 8 }, done: (g) => g.S.n.trio > 0 },
  { id: 'hybrid', name: 'Unnatural selection', text: 'Discover a secret splice. Terminals in the metro drop hints.', at: 'splicer', give: { alloy: 12, data: 10 }, done: (g) => Object.keys(g.S.made).length > 0 },
  { id: 'l30', name: 'Something in the water', text: 'Level 30: beat Undertow.', at: 'lift', give: { cred: 700, alloy: 15 }, done: (g) => g.S.best >= 30 },
  { id: 'make4', name: 'Table for four', text: 'Build a fourth robot at the assembly bay.', at: 'assembly', give: { cred: 700, alloy: 12 }, done: (g) => g.S.robots.length > 3 },
  { id: 'l50', name: 'Halfway down', text: 'Clear level 50.', at: 'lift', give: { cred: 2000, data: 25 }, done: (g) => g.S.best >= 50 },
  { id: 'make5', name: 'Full house', text: 'Build a fifth robot at the assembly bay. There is no room for a sixth.', at: 'assembly', give: { cred: 2500, alloy: 25 }, done: (g) => g.S.robots.length > 4 },
  { id: 'l70', name: 'Third time through', text: 'Level 70: Turnstyle has learned new tricks.', at: 'lift', give: { cred: 5000, alloy: 30 }, done: (g) => g.S.best >= 70 },
  { id: 'l90', name: 'High water', text: 'Clear level 90.', at: 'lift', give: { cred: 12000, data: 50 }, done: (g) => g.S.best >= 90 },
  { id: 'l100', name: 'The Last Train', text: 'Level 100. End of the line.', at: 'lift', give: { cred: 40000 }, done: (g) => g.S.best >= 100 },
  { id: 'l101', name: 'Mind the heat', text: 'Behind the buffers there is a warm door. Clear level 101.', at: 'lift', give: { cred: 15000, alloy: 30 }, done: (g) => g.S.best >= 101 },
  { id: 'deep', name: 'Better tools', text: 'Take the research bench, the core lab, the splicer or the fabricator one step further than before.', at: 'research', give: { data: 40 }, done: (g) => Object.keys(STATION).some((k) => g.st(k) > STATION[k].max) },
  { id: 'l110', name: 'Punch the clock', text: 'Level 110: beat Stamping Ground.', at: 'lift', give: { cred: 30000, alloy: 40 }, done: (g) => g.S.best >= 110 },
  { id: 'ingot', name: 'Family business', text: 'Have one robot wear three parts by Ingot & Daughters.', at: 'assembly', give: { cred: 30000, chip: 'tempered' }, done: (g) => g.S.robots.some((_, i) => (g.stats(i).makers.ingot ?? 0) >= 3) },
  { id: 'l120', name: 'Do not drink it', text: 'Level 120: beat Pour Judgement.', at: 'lift', give: { cred: 45000, data: 40 }, done: (g) => g.S.best >= 120 },
  { id: 'hotsplice', name: 'Trade secrets', text: 'Discover a secret splice that takes a part from the foundry. Its terminals drop hints.', at: 'splicer', give: { alloy: 60, data: 40 }, done: (g) => RECIPES.some((q) => q.from && g.S.made[q.to]) },
  { id: 'l130', name: 'An attractive offer', text: 'Level 130: beat Personal Magnetism.', at: 'lift', give: { cred: 70000, alloy: 60 }, done: (g) => g.S.best >= 130 },
  { id: 'l150', name: 'Half a shift', text: 'Clear level 150.', at: 'lift', give: { cred: 170000, data: 80 }, done: (g) => g.S.best >= 150 },
  { id: 'l170', name: 'Rolled flat', text: 'Clear level 170.', at: 'lift', give: { cred: 400000, alloy: 120 }, done: (g) => g.S.best >= 170 },
  { id: 'l190', name: 'White heat', text: 'Clear level 190.', at: 'lift', give: { cred: 1000000, data: 150 }, done: (g) => g.S.best >= 190 },
  { id: 'l200', name: 'The Works', text: 'Level 200. Somebody has to switch it off.', at: 'lift', give: { cred: 3000000 }, done: (g) => g.S.best >= 200 },
];
const NAMES = ['Stubby', 'Biscuit', 'Gasket', 'Pockets', 'Tin Lizzie', 'Mudguard', 'Hopper', 'Doorstop', 'Kettle', 'Sprocket'];
const empty = () => ({ scrap: 0, cred: 0, data: 0, alloy: 0, parts: [], cores: [], chips: [] });
export const AWAY_MAX = 8 * 3600, AWAY_RATE = .5;

export class Game {
  constructor(save = null, seed = Date.now()) { this.r = rng(seed ^ 0x5bd1e995); this.out = []; this.events = []; this.acc = 0; this.trip = null; this.S = save ?? this.fresh(); this.fix(); if (this.S.trip) this.resume(); }
  say(t, o = {}) { if (this.out.length < 200) this.out.push({ t, ...o }); }
  fresh() {
    const r = this.r, P = (fam) => makePart(r, { fam, maker: 'gutter', level: 1, rarity: 0 }), items = ['frame', 'optic', 'fist', 'slug', 'walker'].map(P), core = makeCore('spark'); return { v: 1, era: 3, lead: -1, told: 0, scrap: 60, cred: 0, data: 0, alloy: 0, best: 0, items, cores: [core], robots: [{ name: NAMES[0], role: 'damage', stay: false, core: core.id, parts: { body: items[0].id, head: items[1].id, armL: items[2].id, armR: items[3].id, legs: items[4].id } }], chips: {}, known: { frame: 1, optic: 1, fist: 1, slug: 1, walker: 1 }, made: {}, hints: {}, st: { assembly: 1, fabricator: 1, feed: 1, lift: 1, recycler: 1 }, research: {}, market: null, orders: { from: 1, auto: true, to: 0, full: 'send', low: .3, explore: 'all', repeat: true }, jobs: 0, n: { runs: 0, kills: 0, bosses: 0, zaps: 0, patches: 0, fits: 0, built: 0, splices: 0, recycled: 0, lost: 0, levels: 0, parts: 0, time: 0, roles: 0, trio: 0 }, rate: null, wall: null, owed: 0, sort: -1, home: 0, trip: null, at: 0, megas: 0, set: { sound: .8, music: .5, numbers: true, shake: true, quality: 1.5, speed: 1 } };
  }
  /** Repairs anything odd in a loaded save. */
  fix() {
    const S = this.S, F = this.fresh(), old = !(S.era >= 2 || S.v === 2), gifts = !(S.era >= 3); S.v = 1; S.era = 3; for (const k of Object.keys(F)) if (S[k] === undefined || (typeof F[k] === 'number' && !Number.isFinite(S[k]))) S[k] = F[k]; for (const k of Object.keys(F.n)) S.n[k] ??= 0; for (const k of Object.keys(F.set)) S.set[k] ??= F.set[k]; for (const k of Object.keys(F.orders)) S.orders[k] ??= F.orders[k]; if (typeof S.orders.full !== 'string') S.orders.full = 'send'; for (const k of Object.keys(F.st)) S.st[k] ??= 1;
    const okFam = (f) => Object.values(FAMILY).some((l) => f in l); S.items = S.items.filter((p) => p && okFam(p.fam) && RARITY[p.r] && Number.isFinite(p.lv)); for (const p of S.items) { p.maker = MAKERS[p.maker] ? p.maker : 'gutter'; p.tr = (p.tr ?? []).filter((t) => TRAITS[t[0]] && Number.isFinite(t[1])); p.cut ??= 0; p.plus ??= 0; } S.cores = S.cores.filter((c) => CORES[c?.fam]); for (const c of S.cores) { c.chips = (c.chips ?? []).filter((q) => CHIPS[q]); c.rank ??= 0; c.xp ??= 0; }
    setNextId(1 + Math.max(0, ...S.items.map((p) => p.id || 0), ...S.cores.map((c) => c.id || 0))); const seen = new Set(); for (const p of [...S.items, ...S.cores]) { if (!p.id || seen.has(p.id)) p.id = newId(); seen.add(p.id); } if (!S.cores.length) S.cores.push(makeCore('spark')); if (!S.robots.length) S.robots = [{ name: NAMES[0], core: S.cores[0].id, parts: {} }];
    if (old) { S.wall = null; S.jobs += S.jobs > 14 ? 2 : S.jobs > 9 ? 1 : 0; this.changed = S.robots.length > 1; } // saves from before roles
    if (gifts) { const j = S.jobs; S.jobs += j > 19 ? 3 : j > 18 ? 2 : j > 14 ? 1 : 0; if (S.pick) S.owed = 1; } delete S.pick; S.robots.length = Math.min(S.robots.length, TEAM_MAX); // saves from when robots were a present
    for (const b of S.robots) { if (!S.cores.some((c) => c.id === b.core)) b.core = S.cores.find((c) => !S.robots.some((q) => q.core === c.id))?.id ?? S.cores[0].id; for (const s of SLOTS) if (b.parts[s] && !S.items.some((p) => p.id === b.parts[s] && kindOf(p.fam) === KIND[s])) b.parts[s] = null; }
    if (S.robots.some((b) => !ROLES[b.role])) { const l = share(S.robots.map((_, i) => this.stats(i))); S.robots.forEach((b, i) => { b.role = l[i]; }); if (S.robots.length > 1) S.told = 0; } for (const b of S.robots) b.stay = !!b.stay; if (S.robots.every((b) => b.stay)) S.robots[0].stay = false; if (!S.robots[S.lead]) S.lead = -1;
  }
  // --- looking things up ---
  item(id) { return this.S.items.find((p) => p.id === id); }
  core(id) { return this.S.cores.find((c) => c.id === id); }
  st(k) { return this.S.st[k] ?? 0; }
  has(k) { return this.S.research[k] ?? 0; }
  open(k) { return (STATION[k].from ?? 0) <= this.S.best; }
  robot(i) { const b = this.S.robots[i]; return b && { name: b.name, core: this.core(b.core), parts: Object.fromEntries(SLOTS.map((s) => [s, b.parts[s] ? this.item(b.parts[s]) : null])) }; }
  extra() { return { hp: this.has('hull') * .04, dmg: this.has('drive') * .04, cargo: this.has('pockets') * .15, scrap: this.has('salvage') * .08, power: this.has('power'), luck: this.has('luck') * .1, rate: this.has('quick') * .03, armor: this.has('plating') * .015, boss: this.has('focus') * .06, ...(this.st('research') > 3 ? { dmg: this.has('drive') * .04 + this.has('forged') * .08, hp: this.has('hull') * .04 + this.has('cast') * .08, luck: this.has('luck') * .1 + this.has('sift') * .12, haste: this.has('fuse') * .05, cool: this.has('apron') * .1 } : {}) }; }
  stats(i, swap = null) { const b = this.robot(i); if (swap) { b.parts = { ...b.parts, ...swap }; } return stats(b, this.extra()); }
  ready(i) { return !!this.S.robots[i] && this.stats(i).ready; }
  /** Who goes down: robots that are ready and not told to stay. */
  get team() { return this.S.robots.map((_, i) => i).filter((i) => !this.S.robots[i].stay && this.ready(i)); }
  /** How strong one robot is at what it has been told to do. On its own, a robot has no role. */
  rate(i, st = this.stats(i)) { return rating(st, this.S.robots.length > 1 ? this.S.robots[i].role : null); }
  /** Strength of everyone who goes. */
  get power() { const t = this.team; return Math.round(t.reduce((a, i) => a + (t.length > 1 ? this.rate(i) : rating(this.stats(i))), 0)); }
  /** Who goes and as what. A level that beat one team is worth another try with a different one. */
  get plan() { return this.team.map((i) => i + this.S.robots[i].role).join(); }
  get wall() { const w = this.S.wall; return w && (w.plan ?? this.plan) === this.plan ? w : null; }
  setRole(i, role) { const b = this.S.robots[i]; if (!b || !ROLES[role]) return false; if (b.role !== role) { b.role = role; this.S.n.roles++; this.say('role', { i, role }); } this.S.told = 1; return true; }
  /** Leaves a robot at home, or takes it along again. Someone always goes. */
  setStay(i, stay) { const b = this.S.robots[i]; if (!b || (stay && this.S.robots.every((q, k) => k === i || q.stay || !this.ready(k)))) return false; b.stay = stay; if (stay && this.S.lead === i) this.S.lead = -1; this.say('team', { i, stay }); return true; }
  setLead(i) { if (!this.S.robots[i] || this.S.robots[i].stay) return false; this.S.lead = this.S.lead === i ? -1 : i; this.say('team', { i }); return true; }
  /** Who walks in front: the one you picked, or else the tank. */
  get front() { const t = this.team; return t.includes(this.S.lead) ? this.S.lead : t.find((i) => this.S.robots[i].role === 'tank') ?? t[0] ?? -1; }
  worn(id) { const i = this.S.robots.findIndex((b) => SLOTS.some((s) => b.parts[s] === id)); return i; }
  get spare() { return this.S.items.filter((p) => this.worn(p.id) < 0); }
  get room() { return 80; }
  get next() { return this.S.best + 1; }
  buildLevel() { return Math.max(1, Math.min(this.S.best + 1, 400)); }
  can(c) { const S = this.S; return ['scrap', 'cred', 'data', 'alloy'].every((k) => !c[k] || S[k] >= c[k]); }
  pay(c) { if (!this.can(c)) return false; for (const k of ['scrap', 'cred', 'data', 'alloy']) if (c[k]) this.S[k] -= c[k]; return true; }
  give(c) { for (const k of ['scrap', 'cred', 'data', 'alloy']) if (c[k]) this.S[k] += c[k]; if (c.chip) this.S.chips[c.chip] = (this.S.chips[c.chip] ?? 0) + 1; }

  // --- the bench ---
  fit(i, slot, id) { const b = this.S.robots[i], p = id ? this.item(id) : null; if (!b || (p && kindOf(p.fam) !== KIND[slot])) return false; const other = p ? this.worn(id) : -1; if (other >= 0) { const q = this.S.robots[other], from = SLOTS.find((s) => q.parts[s] === id); q.parts[from] = other === i && KIND[from] === KIND[slot] ? b.parts[slot] : null; if (other !== i && b.parts[slot]) q.parts[from] = b.parts[slot]; } b.parts[slot] = id; if (p) { delete p.new; if (p.lv + p.r > 1 || p.maker !== 'gutter') this.S.n.fits++; } this.say('fit', { i, slot, p }); return true; }
  /** Finds the strongest set for a robot among spare parts. Weight and power count, so parts are tried together. */
  best(i, pool = null) { return this.search(this.robot(i), pool ?? this.spare, (st) => this.rate(i, st)); }
  search(mine, free, rate) { const ex = this.extra(), by = Object.fromEntries(SLOTS.map((s) => [s, [...new Set([mine.parts[s], ...free.filter((p) => kindOf(p.fam) === KIND[s]).sort((a, b) => score(b) - score(a)).slice(0, 14)])].filter(Boolean)])), val = (parts) => { const st = stats({ core: mine.core, parts }, ex); return st.ready ? rate(st) : .001 * SLOTS.filter((s) => parts[s]).length; }; let cur = { ...mine.parts }, hi = val(cur); for (let pass = 0; pass < 4; pass++) { let moved = false; for (const s of SLOTS) for (const p of by[s]) { if (SLOTS.some((q) => q !== s && cur[q] === p)) continue; const t = { ...cur, [s]: p }, v = val(t); if (v > hi * 1.0001) { hi = v; cur = t; moved = true; } } for (const s of SLOTS) for (const q of SLOTS) if (s < q) for (const p of by[s].slice(0, 7)) for (const w of by[q].slice(0, 7)) { if (p === w || SLOTS.some((z) => z !== s && z !== q && (cur[z] === p || cur[z] === w))) continue; const t = { ...cur, [s]: p, [q]: w }, v = val(t); if (v > hi * 1.0001) { hi = v; cur = t; moved = true; } } if (!moved) break; } return { parts: cur, value: hi }; }
  fitBest(i) { const { parts } = this.best(i); let n = 0; for (const s of SLOTS) { const id = parts[s]?.id ?? null; if (this.S.robots[i].parts[s] !== id) { n++; this.S.robots[i].parts[s] = null; } } for (const s of SLOTS) if (parts[s]) { this.S.robots[i].parts[s] = parts[s].id; delete parts[s].new; } if (n) { this.S.n.fits++; this.say('fit', { i }); } return n; }
  rename(i, name) { const n = name.trim().slice(0, 14); if (n) this.S.robots[i].name = n; }
  setCore(i, id) { const b = this.S.robots[i], o = this.S.robots.findIndex((q) => q.core === id); if (o >= 0) this.S.robots[o].core = b.core; b.core = id; this.say('core', { i }); }
  addPart(p, quiet = false) { const S = this.S; p = { ...p, id: p.id ?? newId(), new: 1 }; const first = !S.known[p.fam] && !famInfo(p.fam).hybrid && !famInfo(p.fam).gift; if (!famInfo(p.fam).hybrid) S.known[p.fam] = 1; if (first) this.say('known', { fam: p.fam }); if (S.sort >= 0 && this.st('recycler') > 1 && p.r <= S.sort && !first) { this.give({ scrap: this.scrapFor(p), alloy: alloyOf(p) }); S.n.recycled++; return null; } S.items.push(p); S.n.parts++; while (this.spare.length > this.room) { const w = this.spare.filter((q) => !q.lock).sort((a, b) => score(a) - score(b))[0]; if (!w) break; this.recycle([w.id]); if (!quiet) this.say('toast', { text: 'The shelves are full. The weakest spare part was recycled.' }); } return p; }

  // --- crafting ---
  scrapFor(p) { return Math.round(scrapOf(p) * (1 + .15 * (this.st('recycler') - 1))); }
  recycle(ids) { let scrap = 0, alloy = 0, n = 0; for (const id of ids) { const p = this.item(id); if (!p || p.lock || this.worn(id) >= 0) continue; scrap += this.scrapFor(p); alloy += alloyOf(p); n++; this.S.items.splice(this.S.items.indexOf(p), 1); } if (n) { this.give({ scrap, alloy }); this.S.n.recycled += n; this.say('recycle', { scrap, alloy, n }); } return { scrap, alloy, n }; }
  sell(ids) { let cred = 0, n = 0; for (const id of ids) { const p = this.item(id); if (!p || p.lock || this.worn(id) >= 0) continue; cred += sellPrice(p); n++; this.S.items.splice(this.S.items.indexOf(p), 1); } if (n) { this.give({ cred }); this.say('sell', { cred, n }); } return cred; }
  buildPrice(g) { const c = buildCost(g, this.buildLevel()), k = this.st('fabricator') >= 5 ? .8 : 1; return { scrap: Math.round(c.scrap * k), alloy: Math.round(c.alloy * k) }; }
  build(kind, fam, g, maker = null) { if (!this.S.known[fam] || famInfo(fam).hybrid || famInfo(fam).gift || (GRADES[g].need ?? 0) >= this.st('fabricator') || !this.pay(this.buildPrice(g))) return null; const p = this.addMade(makePart(this.r, { kind, fam, maker: maker && this.st('fabricator') >= 4 ? maker : undefined, rarity: this.r.weigh(GRADES[g].odds), level: this.buildLevel() })); this.S.n.built++; this.say('built', { p }); return p; }
  addMade(p) { p.new = 1; this.S.items.push(p); return p; }
  retunePrice(p, to = this.buildLevel()) { return { scrap: Math.round(retuneCost(p, to) * (this.st('fabricator') >= 5 ? .8 : 1)) }; }
  /** Past the depth they have reached, tuning gets expensive quickly. This is where spare scrap goes when a boss will not budge. */
  get tuneCap() { return this.buildLevel() + 2 * this.st('fabricator'); }
  pushPrice(p) { return { scrap: Math.round(retuneCost(p, p.lv + 1) * 3 * 1.45 ** Math.max(0, p.lv + 1 - this.buildLevel())) }; }
  push(id) { const p = this.item(id); if (!p || p.lv < this.buildLevel() || p.lv >= this.tuneCap || !this.pay(this.pushPrice(p))) return false; p.lv++; this.say('retuned', { p }); return true; }
  retune(id) { const p = this.item(id), to = this.buildLevel(); if (!p || p.lv >= to || !this.pay(this.retunePrice(p, to))) return false; p.lv = to; this.say('retuned', { p }); return true; }
  spliceLook(a, b, keep) { const o = splice(this.item(a), this.item(b), keep, this.st('splicer') > 4 ? 1 : 0); if (!o) return null; const cap = this.st('splicer'), price = { scrap: spliceCost(this.item(a), this.item(b)), alloy: o.made ? 6 : o.part.r >= 3 ? o.part.r * 2 : 0 }; return { ...o, price, blocked: o.same && o.part.r > cap ? o.part.r : 0 }; }
  splice(a, b, keep) { const o = this.spliceLook(a, b, keep); if (!o || o.blocked || this.item(b).lock || this.worn(b) >= 0 || !this.pay(o.price)) return null; const S = this.S, A = this.item(a), sp = o.part.r === 4 && !o.part.sp ? makePart(this.r, { fam: o.part.fam, rarity: 4, level: 1 }).sp : o.part.sp; S.items.splice(S.items.findIndex((p) => p.id === b), 1); Object.assign(A, o.part, { id: a, sp, tr: o.same ? rollTraits(this.r, o.kind, RARITY[o.part.r].traits, o.part.tr) : o.part.tr }); S.n.splices++; if (o.made && !S.made[o.made.to]) { S.made[o.made.to] = 1; this.say('hybrid', { p: A }); } this.say('spliced', { p: A, made: o.made }); return A; }
  // --- cores ---
  slotChip(id, chip) { const c = this.core(id); if (!c || !(this.S.chips[chip] > 0) || c.chips.length >= chipSlots(c.lv) || c.chips.includes(chip)) return false; this.S.chips[chip]--; c.chips.push(chip); this.say('chip', { c, chip }); return true; }
  pullChip(id, chip) { const c = this.core(id), i = c?.chips.indexOf(chip) ?? -1; if (i < 0) return false; c.chips.splice(i, 1); this.S.chips[chip] = (this.S.chips[chip] ?? 0) + 1; this.say('chip', { c }); return true; }
  rankUp(id) { const c = this.core(id), o = this.S.cores.find((q) => q.id !== id && q.fam === c.fam && !this.S.robots.some((b) => b.core === q.id)); if (!c || !o || c.rank >= 5) return false; for (const q of o.chips) this.S.chips[q] = (this.S.chips[q] ?? 0) + 1; this.S.cores.splice(this.S.cores.indexOf(o), 1); c.rank++; if (o.lv > c.lv) { c.lv = o.lv; c.xp = o.xp; } this.say('rank', { c }); return true; }
  get coreCap() { return this.st('corelab') > STATION.corelab.max ? CORE_DEEP : CORE_MAX; }
  learn(c, xp) { c.xp += xp * (1 + .1 * this.has('training') + .15 * Math.max(0, this.st('corelab') - 1)); let up = 0; while (c.lv < this.coreCap && c.xp >= coreNeed(c.lv)) { c.xp -= coreNeed(c.lv); c.lv++; up++; } if (up) this.say('corelevel', { c, up }); }
  // --- stations, research, market, jobs ---
  /** How far a station can be taken right now. */
  top(k) { const d = STATION[k]; return d.max + (d.deep && this.S.best >= DEEP ? 1 : 0); }
  upPrice(k) { const l = this.st(k); if (!l || l >= this.top(k)) return null; if (l >= STATION[k].max) return STATION[k].deep; const c = UPCOST[l], f = { research: .8, market: .9, feed: .7, lift: .75, recycler: .8 }[k] ?? 1; return Object.fromEntries(Object.entries(c).map(([a, v]) => [a, Math.round(v * f / 10) * 10])); }
  upgrade(k) { const c = this.upPrice(k); if (!c || !this.open(k) || !this.pay(c)) return false; this.S.st[k]++; if (k === 'market') this.stock(true); this.say('upgraded', { k, lv: this.S.st[k] }); return true; }
  study(id) { const q = RESEARCH.find((x) => x.id === id), have = this.has(id); if (!q || have >= q.max || q.tier > this.st('research') || !this.pay({ data: researchCost(q, have) })) return false; this.S.research[id] = have + 1; this.say('studied', { q }); return true; }
  stock(force = false) { const S = this.S, t = Date.now(), lv = this.st('market'); if (!force && S.market && S.market.until > t) return S.market; const r = this.r, n = [0, 4, 6, 8][lv], L = this.buildLevel(), list = []; for (let i = 0; i < n; i++) { const star = i === 0; if (i === n - 1) { const chip = r.pick(chipsAt(L)); list.push({ kind: 'chip', chip, cred: Math.round(95 * worth(L)) }); continue; } if (i === n - 2) { const k = 3 + Math.floor(L / 10); list.push({ kind: 'alloy', n: k, cred: Math.round(7 * k * worth(L)) }); continue; } const p = makePart(r, { level: L, rarity: star ? r.weigh([[2, 30], [3, 60], [4, lv >= 3 ? 30 : 8]]) : rollRarity(r, L, lv * .4) }); list.push({ kind: 'part', p, star, cred: Math.round(sellPrice(p) * (star ? 7 : 6)) }); } S.market = { until: t + [0, 20, 14, 9][lv] * 60e3, list }; return S.market; }
  buy(i) { const it = this.S.market?.list[i]; if (!it || it.sold || !this.pay({ cred: it.cred })) return false; it.sold = 1; if (it.kind === 'part') this.addMade({ ...it.p, id: newId() }), this.S.known[it.p.fam] = 1; else if (it.kind === 'chip') this.give({ chip: it.chip }); else this.give({ alloy: it.n }); this.say('bought', { it }); return true; }
  newStock() { const c = { cred: Math.round(40 * worth(this.buildLevel())) }; if (!this.pay(c)) return false; this.stock(true); return true; }
  get job() { return JOBS[this.S.jobs]; }
  claim() { const j = this.job; if (!j || !j.done(this)) return false; this.give(j.give); this.S.jobs++; this.say('job', { j }); return true; }

  // --- building another robot ---
  /** The role nobody has yet. */
  get missing() { const have = this.S.robots.length > 1 ? this.S.robots.map((b) => b.role) : ['damage']; return ['tank', 'healer', 'damage'].find((r) => !have.includes(r)) ?? 'damage'; }
  /** Parts that can be made on the spot for a new robot of this role. */
  kit(role) { const K = KITS[role], n = this.S.robots.length; return Object.fromEntries(SLOTS.map((s, i) => [s, { id: -100 - i, fam: K.parts[s], maker: K.maker, r: [0, 0, 1, 1, 2][n] ?? 2, lv: Math.max(1, this.buildLevel() - 1), tr: [], sp: null, cut: 0, plus: 0 }])); }
  /** The best core of a kind that nobody is wearing. */
  spareCore(fam) { return this.S.cores.filter((c) => c.fam === fam && !this.S.robots.some((b) => b.core === c.id)).sort((a, b) => b.rank - a.rank || b.lv - a.lv)[0]; }
  /** A new core copies some of what the others know. */
  get coreStart() { return Math.max(1, Math.floor(Math.max(...this.S.robots.map((b) => this.core(b.core)?.lv ?? 1)) * .6)); }
  /** An idea for the next robot. parts: what comes off the shelf, by id. Everything left out is made new. cheap: use the shelf wherever possible. */
  draft({ role = this.missing, core = null, cheap = false } = {}) {
    const S = this.S, have = S.robots.map((b) => this.core(b.core)?.fam), fams = Object.keys(CORES), order = { tank: ['echo', 'halo', 'spark'], healer: ['tide', 'halo', 'echo'], damage: ['ember', 'forge', 'spark'] }[role]; core ??= order.find((f) => !have.includes(f)) ?? order.find((f) => this.spareCore(f)) ?? fams.find((f) => this.spareCore(f) && !have.includes(f)) ?? order[0];
    const d = { role, core, parts: {} }, made = this.kit(role), m = this.mock(d), { parts } = this.search({ core: m.core, parts: cheap ? {} : made }, this.spare, (st) => rating(st, role)); for (const s of SLOTS) if (parts[s]?.id > 0) d.parts[s] = parts[s].id; return d;
  }
  /** The robot a draft would become. */
  mock(d) { const c = this.spareCore(d.core), lv = this.coreStart, made = this.kit(d.role); return { name: d.name ?? this.nextName, core: c ? { ...c, lv: Math.max(c.lv, lv) } : { id: 0, fam: d.core, lv, xp: 0, rank: 0, chips: [] }, parts: Object.fromEntries(SLOTS.map((s) => [s, this.item(d.parts[s]) ?? made[s]])) }; }
  /** What a part costs to make for a new robot, what its core costs, and everything together. */
  get kitPrice() { const n = this.S.robots.length; return { scrap: Math.round([30, 30, 60, 90, 140][n] * worth(this.buildLevel()) * (this.st('fabricator') >= 5 ? .8 : 1)) }; }
  corePrice(fam) { return this.spareCore(fam) ? {} : { cred: Math.round(18 * worth(this.buildLevel())) }; }
  get framePrice() { return this.S.owed ? {} : NEWBOT[this.S.robots.length - 1] ?? {}; }
  /** The least another robot can cost right now: whatever the shelf has, used. */
  get leastPrice() { const have = { body: 0, head: 0, arm: 0, legs: 0 }; for (const p of this.spare) have[kindOf(p.fam)]++; const f = this.framePrice, n = !have.body + !have.head + !have.legs + Math.max(0, 2 - have.arm), cred = Object.keys(CORES).some((k) => this.spareCore(k)) ? 0 : this.corePrice('').cred; return { scrap: (f.scrap ?? 0) + n * this.kitPrice.scrap, cred: (f.cred ?? 0) + cred, alloy: f.alloy ?? 0 }; }
  makePrice(d) { const f = this.framePrice, n = SLOTS.filter((s) => !d.parts[s]).length; return { scrap: (f.scrap ?? 0) + n * this.kitPrice.scrap, cred: (f.cred ?? 0) + (this.corePrice(d.core).cred ?? 0), alloy: f.alloy ?? 0 }; }
  get nextName() { return NAMES.find((n) => !this.S.robots.some((b) => b.name === n)) ?? 'Robot ' + (this.S.robots.length + 1); }
  /** Puts a new robot together from a draft. */
  make(d) {
    const S = this.S, i = S.robots.length, ids = SLOTS.map((s) => d.parts[s]).filter(Boolean); if (i >= TEAM_MAX || !ROLES[d.role] || !CORES[d.core] || new Set(ids).size < ids.length || SLOTS.some((s) => d.parts[s] && (!this.item(d.parts[s]) || this.worn(d.parts[s]) >= 0 || kindOf(this.item(d.parts[s]).fam) !== KIND[s])) || !stats(this.mock(d), this.extra()).ready || !this.pay(this.makePrice(d))) return false;
    const made = this.kit(d.role), lv = this.coreStart; let c = this.spareCore(d.core); if (!c) S.cores.push(c = makeCore(d.core)); if (c.lv < lv) { c.lv = lv; c.xp = 0; }
    const parts = {}; for (const s of SLOTS) { if (d.parts[s]) { parts[s] = d.parts[s]; delete this.item(d.parts[s]).new; continue; } const q = made[s], p = this.addMade(makePart(this.r, { fam: q.fam, maker: q.maker, level: q.lv, rarity: q.r })); delete p.new; S.known[q.fam] = 1; parts[s] = p.id; }
    S.robots.push({ name: (d.name ?? '').trim().slice(0, 14) || this.nextName, role: d.role, stay: false, core: c.id, parts }); S.owed = 0; this.say('newrobot', { i }); return true;
  }

  // --- runs ---
  /** Where the lift can stop. */
  stops() { const b = this.S.best, every = [0, 10, 5, 1, 1][this.st('lift')], l = []; for (let i = 1; i <= b + 1; i += every) l.push(i); return l; }
  stopFor(level) { const s = this.stops(); let o = 1; for (const q of s) if (q <= level) o = q; return o; }
  get turnaround() { return 12 * [1, 1, .75, .55, .35][this.st('lift')]; }
  /** Where a run starts when the lift decides: the deepest stop they have a fair chance at. */
  deepest() { const S = this.S, w = this.wall, top = w && w.level > 1 && this.power < w.power * 1.05 ? w.level - 1 : S.best + 1; return this.stopFor(top); }
  launch(from = this.S.orders.auto ? this.deepest() : this.S.orders.from, again = false) { if (this.trip) return false; const list = this.team; if (!list.length) return false; const S = this.S; S.orders.from = this.stopFor(from); S.home = 0; this.trip = { level: S.orders.from, who: list, hp: list.map(() => 1), loot: empty(), all: empty(), cargo: 0, max: 0, time: 0, done: 0, state: 'play', t: 0, xp: 0, start: S.orders.from, kills: 0, from0: this.snapshot() }; S.n.runs++; this.begin(); this.say('launch', { again }); return true; }
  snapshot() { return { lv: this.S.robots.map((b) => this.core(b.core).lv) }; }
  begin() { const T = this.trip, was = T.who, hp = T.hp; T.who = this.team; T.hp = T.who.map((i) => { const k = was.indexOf(i); if (k >= 0) return hp[k] ?? 1; const b = this.S.robots[i]; T.from0.lv[i] ??= this.core(b.core).lv; this.say('joined', { i, name: b.name }); return 1; }); for (const i of was) if (!T.who.includes(i) && this.S.robots[i]?.stay) this.say('stayed', { i, name: this.S.robots[i].name }); if (!T.who.length) { T.who = [0]; T.hp = [1]; T.why = 'recall'; this.land(); return; } const seed = Math.floor(this.r() * 1e9), squad = T.who.map((i, k) => { const robot = this.robot(i), st = stats(robot, this.extra()); return { robot, st, hp: clamp(T.hp[k], .3, 1), i, role: this.S.robots[i].role }; }); T.max = squad.reduce((a, s) => a + s.st.cargo, 0); T.luck = Math.max(0, ...squad.map((s) => s.st.luck)) * 1.2; T.scrapMul = 1 + squad.reduce((a, s) => a + s.st.scrap, 0) / squad.length; T.battle = new Battle({ level: T.level, seed, squad, lead: T.who.indexOf(this.front), help: this.help(), luck: T.luck, explore: this.S.orders.explore }); T.battle.energy = Math.min(T.battle.help.max, T.energy ?? 1e9); T.state = 'play'; T.t = 0; this.fresh_ = true; this.say('level', { level: T.level }); this.keep(); }
  help() { return { zap: 1 + .2 * this.has('uplink'), patch: .18 * (1 + .2 * this.has('uplink')), max: 100 + 25 * (this.st('feed') - 1), gain: 5 * (1 + .2 * this.has('gain')), wide: this.has('wide') > 0 }; }
  /** Remembers the run, so closing the page only costs the current level. */
  keep() { const T = this.trip; this.S.trip = T && T.state !== 'home' ? { level: T.level, who: T.who, hp: T.hp, loot: T.loot, all: { ...T.all, parts: [] }, cargo: T.cargo, done: T.done, start: T.start, time: T.time } : null; }
  resume() { const q = this.S.trip; this.S.trip = null; const who = (q.who ?? []).filter((i) => this.ready(i)); if (!who.length || !this.team.length || !(q.level > 0) || !q.loot?.parts) return; this.trip = { level: q.level, who, hp: who.map((_, k) => q.hp?.[k] ?? 1), loot: q.loot, all: q.all?.parts ? q.all : empty(), cargo: q.cargo ?? 0, max: 0, time: q.time ?? 0, done: q.done ?? 0, state: 'play', t: 0, xp: 0, start: q.start ?? q.level, kills: 0, from0: this.snapshot() }; this.begin(); }
  /** Calls everyone back right now. They keep what they carry. */
  recall() { const T = this.trip; if (!T || T.state !== 'play') return false; T.state = 'reel'; T.t = 0; this.say('reel'); return true; }
  advance(dt) { // dt: seconds of play
    const S = this.S; S.n.time += dt; if (!this.trip) { if (S.home > 0) { S.home = Math.max(0, S.home - dt); if (S.home === 0 && S.orders.repeat) this.launch(undefined, true); } return; }
    this.acc = Math.min(this.acc + dt, 400); while (this.acc >= STEP && this.trip) { this.acc -= STEP; this.tick(); }
  }
  tick() {
    const T = this.trip, b = T.battle; T.time += STEP; if (T.state === 'play') { b.step(STEP); for (const e of b.events) { this.heard(e); if (this.events.length < 900) this.events.push(e); } b.events.length = 0; if (b.over) { T.state = b.over; T.t = 0; T.energy = b.energy; this.finish(b.over); } return; }
    T.t += STEP; if (T.state === 'won' && T.t > 1.1) { const go = this.goOn(); if (go === true && (T.cargo >= T.max - 1 || T.level % 10 === 0)) this.deliver(); if (go === true) { T.level++; this.begin(); } else { T.why = go; this.land(); } } else if (T.state === 'lost' && T.t > 2.4) { T.why = 'lost'; this.land(); } else if (T.state === 'reel' && T.t > 1.6) { const q = T.battle; T.battle.squad.forEach((u, k) => { this.learn(this.core(u.robot.core.id) ?? {}, u.xp); u.xp = 0; }); T.kills += q.kills; T.why = 'recall'; this.land(); }
  }
  heard(e) { if (e.t === 'take') this.carry(e.l, e); else if (e.t === 'terminal' && this.r.chance(.6)) { const q = this.r.shuffle(RECIPES.filter((q2) => (q2.from ?? 0) <= this.S.best + 1 && !this.S.hints[q2.to] && !this.S.made[q2.to]))[0]; if (q) { this.S.hints[q.to] = 1; this.say('hint', { q }); } } }
  /** Something picked up. When the cargo is full, the worst part is stripped to make room. */
  carry(l, e) {
    const T = this.trip, L = T.loot, S = this.S; if (l.kind === 'scrap') { const n = l.n * T.scrapMul; L.scrap += n; return; } if (l.kind === 'cred' || l.kind === 'data') { L[l.kind] += l.n; return; } const size = l.kind === 'part' ? 2 : 1; if (l.kind === 'part' && T.cargo + size > T.max) { const val = (p) => p.r * 1e4 + score(p) * 10, all = [...L.parts, l.item].sort((a, c) => val(a) - val(c)), out = all[0]; L.scrap += scrapOf(out) * .6; if (e) e.full = true; if (out === l.item) return; L.parts.splice(L.parts.indexOf(out), 1); L.parts.push(l.item); return; }
    T.cargo += T.cargo + size <= T.max ? size : 0; if (l.kind === 'part') L.parts.push(l.item); else if (l.kind === 'alloy') L.alloy += l.n; else if (l.kind === 'chip') L.chips.push(l.item); else if (l.kind === 'core') L.cores.push(l.item);
  }
  finish(how) {
    const T = this.trip, b = T.battle, S = this.S; T.kills += b.kills; S.n.kills += b.kills; b.squad.forEach((u, k) => { T.hp[k] = clamp(u.hp / u.max + .2, .3, 1); const c = this.core(u.robot.core.id); if (c) { this.learn(c, u.xp); T.xp += u.xp; } }); if (how === 'won') { for (const l of b.loot) if (!l.left) this.carry(l); T.done++; S.n.levels++; S.n.bosses++; if (new Set(b.squad.map((u) => u.role)).size > 2) S.n.trio++; const first = b.level > S.best; if (first) { S.best = b.level; const bonus = { scrap: Math.round(45 * worth(b.level)), cred: Math.round((b.level % 10 ? 8 : 60) * worth(b.level)) }; this.give(bonus); this.say('first', { level: b.level, bonus }); if (S.wall && S.wall.level <= b.level) S.wall = null; if (b.level % 100 === 0) { S.megas++; const fam = themeOf(b.level) ? 'works' : 'hound', p = this.addMade(makePart(this.r, { fam, rarity: 4, level: b.level })); S.known[fam] = 1; this.say('mega', { p, level: b.level }); } for (const [k, d] of Object.entries(STATION)) if (d.from === b.level) { S.st[k] ??= 1; this.say('station', { k }); } } this.say('won', { level: b.level, first }); } else { S.n.lost++; S.wall = { level: b.level, power: this.power, plan: this.plan }; T.tip = b.advice(); S.wall.tip = T.tip?.text; this.say('lost', { level: b.level, tip: T.tip }); }
  }
  /** After a cleared level: on, or back home? Returns true or the reason. */
  goOn() { const T = this.trip, O = this.S.orders, L = T.level + 1, hp = T.hp.reduce((a, b) => a + b, 0) / T.hp.length; if (O.to && T.level >= O.to) return 'done'; if (O.full === 'home' && T.cargo >= T.max - 1) return 'full'; if (hp < O.low + .2) return 'hurt'; const w = this.wall; if (w && L >= w.level && this.power < w.power * 1.05 && T.done > 0) return 'wall'; return true; }
  /** Puts what they carry on the shelves. */
  deliver(last = false) { const T = this.trip, S = this.S, L = T.loot; for (const k of ['scrap', 'cred', 'data', 'alloy']) { L[k] = Math.round(L[k]); T.all[k] += L[k]; } this.give(L); const got = L.parts.map((p) => this.addPart(p, true)).filter(Boolean); for (const c of L.chips) this.give({ chip: c }); for (const c of L.cores) S.cores.push(makeCore(c, 1)); T.all.parts.push(...got); T.all.chips.push(...L.chips); T.all.cores.push(...L.cores); if (!last) this.say('crate', { loot: L, parts: got }); T.loot = empty(); T.cargo = 0; return got; }
  land() {
    const T = this.trip, S = this.S, L = T.loot, lost = T.why === 'lost', bill = lost ? Math.min(Math.floor(S.scrap), Math.round(14 * T.who.length * worth(T.level) * (1 - .15 * (this.st('assembly') - 1)))) : 0, gone = [];
    if (lost) { for (const k of ['scrap', 'cred', 'data', 'alloy']) L[k] *= .5; this.r.shuffle(L.parts); gone.push(...L.parts.splice(0, Math.floor(L.parts.length / 2))); L.chips.length = Math.ceil(L.chips.length / 2); } this.deliver(true); S.scrap = Math.max(0, S.scrap - bill); const A = T.all;
    if (!lost && T.time > 20) { const k = .35, o = S.rate, n = { scrap: A.scrap / T.time, cred: A.cred / T.time, data: A.data / T.time, alloy: A.alloy / T.time, parts: A.parts.length / T.time, xp: T.xp / T.who.length / T.time, level: (T.start + T.level) / 2 }; S.rate = o ? Object.fromEntries(Object.keys(n).map((q) => [q, (o[q] ?? n[q]) * (1 - k) + n[q] * k])) : n; }
    this.trip = null; S.trip = null; S.home = this.turnaround * (lost ? 1.8 : 1); this.say('home', { why: T.why, tip: lost ? T.tip : null, level: T.level, start: T.start, done: T.done, loot: A, parts: A.parts, gone, bill, time: T.time, kills: T.kills, lv: S.robots.map((b, i) => [T.from0.lv[i] ?? this.core(b.core).lv, this.core(b.core).lv]) });
  }
  /** What the squad earned while the page was closed. */
  away(seconds) {
    const S = this.S, R = S.rate, t = Math.min(seconds, AWAY_MAX); if (!R || t < 120) return null; const k = t * (AWAY_RATE + .1 * this.has('night')), g = { scrap: Math.round(R.scrap * k), cred: Math.round(R.cred * k), data: Math.floor(R.data * k), alloy: Math.floor(R.alloy * k) }, parts = [], lv = Math.max(1, Math.round(Math.min(R.level, S.best))); this.give(g); const n = Math.min(30, Math.round(R.parts * k)); for (let i = 0; i < n; i++) { const p = this.addPart(makePart(this.r, { level: lv + this.r.int(0, 1), rarity: rollRarity(this.r, lv, this.has('luck') * .1) }), true); if (p) parts.push(p); } const was = S.robots.map((b) => this.core(b.core).lv); for (const b of S.robots) this.learn(this.core(b.core), R.xp * k); return { time: t, ...g, parts: parts.filter((p) => S.items.includes(p)), lv: S.robots.map((b, i) => [was[i], this.core(b.core).lv]) };
  }
  zap(x, z) { const q = this.trip?.battle?.zap(x, z); if (q === 'ok') this.S.n.zaps++; return q; }
  patch(u) { const q = this.trip?.battle?.patch(u); if (q === 'ok') this.S.n.patches++; return q; }
}

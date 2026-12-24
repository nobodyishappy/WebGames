// Everything that can sit in the machine. shape: circles [x, y, r] in the same coordinates as its drawing in art.js.
// fx is what it does when it comes down the chute; up holds the numbers that change on the improved version.
const row = (x1, x2, r, n, y = 0) => Array.from({ length: n }, (_, i) => [x1 + (x2 - x1) * i / (n - 1), y, r]);
const METAL = { dens: 1.5, mu: .5, float: .3, metal: true }, SOFT = { dens: .7, mu: .8, float: 1.7 }, HARD = { dens: 1, mu: .5, float: .7 };

export const ITEMS = {
  fork: { name: 'Fork', rank: 0, ...METAL, shape: [...row(-33, 8, 4.5, 6), [20, 0, 8], [31, -7, 4], [31, 7, 4], [32, 0, 4]], fx: { dmg: 6 }, up: { dmg: 9 } },
  cap: { name: 'Bottle cap', rank: 0, ...METAL, shape: [[0, 0, 14]], fx: { block: 5 }, up: { block: 8 } },
  marble: { name: 'Marbles', rank: 0, ...HARD, dens: 1.4, mu: .25, count: 3, shape: [[0, 0, 9]], fx: { dmg: 3 }, up: { dmg: 5 } },
  lid: { name: 'Pan lid', rank: 0, ...METAL, dens: 1.1, shape: [[-28, 6, 5], [-17, 1, 8], [-6, -2, 9], [6, -2, 9], [17, 1, 8], [28, 6, 5], [0, -14, 6]], fx: { block: 10 }, up: { block: 15 } },
  cork: { name: 'Cork', rank: 0, ...SOFT, dens: .5, float: 2.4, shape: [[-6, 0, 10], [6, 0, 9]], fx: { dmg: 4, floodDmg: 6 }, up: { dmg: 6, floodDmg: 8 } },
  soap: { name: 'Soap', rank: 0, ...SOFT, mu: .08, float: 1.1, shape: [[-11, 0, 11], [0, 0, 11], [11, 0, 11]], fx: { weak: 2 }, up: { weak: 3, block: 4 } },
  plaster: { name: 'Plaster', rank: 0, ...SOFT, once: true, shape: row(-18, 18, 7, 5), fx: { heal: 5 }, up: { heal: 8 } },
  plunger: { name: 'Plunger', rank: 0, ...SOFT, dens: 1, float: 1.3, shape: [...row(-34, 8, 4, 6), [18, -8, 8], [18, 8, 8], [22, 0, 10]], fx: { strip: 1, dmg: 7 }, up: { dmg: 11 } },
  wrench: { name: 'Wrench', rank: 1, ...METAL, dens: 1.9, shape: [...row(-22, 18, 6, 5), [-30, 0, 8], [30, -8, 6], [30, 8, 6], [24, 0, 8]], fx: { dmg: 13 }, up: { dmg: 18 } },
  shard: { name: 'Broken glass', rank: 1, ...HARD, mu: .3, shape: [[-10, 8, 7], [2, 6, 8], [12, 9, 5], [0, -5, 7], [4, -16, 4]], fx: { dmg: 14, hurt: 2 }, up: { dmg: 20 } },
  urchin: { name: 'Sea urchin', rank: 1, ...HARD, mu: 1.1, float: 1, shape: [[0, 0, 17]], fx: { dmg: 5, all: 1 }, up: { dmg: 8 } },
  jelly: { name: 'Jellyfish', rank: 1, ...SOFT, mu: .3, float: 1.25, shape: [[-9, -5, 9], [9, -5, 9], [0, -7, 10], [-7, 9, 5], [7, 9, 5], [0, 11, 5]], fx: { poison: 4 }, up: { poison: 6 } },
  battery: { name: 'Battery', rank: 1, ...METAL, shape: row(-14, 14, 8.5, 4), fx: { dmg: 3, perMetal: 3 }, up: { dmg: 4, perMetal: 5 } },
  sponge: { name: 'Sponge', rank: 1, ...SOFT, dens: .45, mu: 1, float: 1.9, shape: [[-15, -5, 8], [-15, 5, 8], [0, -5, 8], [0, 5, 8], [15, -5, 8], [15, 5, 8]], fx: { block: 7, floodBlock: 9 }, up: { block: 10, floodBlock: 12 } },
  duck: { name: 'Rubber duck', rank: 1, ...SOFT, dens: .5, float: 2.2, shape: [[-8, 6, 11], [5, 7, 10], [7, -9, 9], [17, -7, 4]], fx: { again: 1 }, up: { block: 5 } },
  brush: { name: 'Bottle brush', rank: 1, ...SOFT, mu: 1, shape: [...row(-32, -8, 4, 3), ...row(4, 28, 10, 3)], fx: { spikes: 5, block: 3 }, up: { spikes: 8, block: 5 } },
  dentures: { name: 'Wind-up teeth', rank: 1, ...HARD, jumpy: true, shape: [[-9, -6, 8], [9, -6, 8], [-9, 6, 8], [9, 6, 8], [0, 0, 8]], fx: { dmg: 6, heal: 2 }, up: { dmg: 9, heal: 3 } },
  oyster: { name: 'Oyster', rank: 1, ...HARD, once: true, shape: [[-9, 2, 10], [5, 1, 12], [15, 3, 7]], fx: { pearls: 5, block: 3 }, up: { pearls: 8, block: 6 } },
  hook: { name: 'Fish hook', rank: 1, ...METAL, mu: .8, shape: [[0, -26, 5], [0, -16, 3.5], [0, -7, 3.5], [0, 2, 3.5], [-2, 11, 4], [-10, 16, 4], [-18, 12, 4], [-20, 4, 4]], fx: { dmg: 5, hook: 1 }, up: { dmg: 9 } },
  anchor: { name: 'Anchor', rank: 2, ...METAL, dens: 2.6, shape: [[0, -26, 7], [-10, -15, 4], [10, -15, 4], [0, -13, 5], [0, -3, 5], [0, 8, 5], [0, 19, 7], [-12, 17, 6], [12, 17, 6], [-22, 9, 5], [22, 9, 5]], fx: { dmg: 22 }, up: { dmg: 30 } },
  cracker: { name: 'Firecracker', rank: 2, ...SOFT, once: true, shape: row(-20, 20, 8, 5), fx: { dmg: 16, all: 1 }, up: { dmg: 23 } },
  token: { name: 'Arcade token', rank: 2, ...METAL, shape: [[0, 0, 15]], fx: { grabs: 1 }, up: { block: 5 } },
  magnet: { name: 'Magnet', rank: 2, ...METAL, metal: false, shape: [[-13, -14, 6], [-13, -4, 6], [-9, 6, 7], [0, 11, 7], [9, 6, 7], [13, -4, 6], [13, -14, 6]], fx: { dmg: 5, magnet: 2 }, up: { dmg: 8, magnet: 3 } },
  spring: { name: 'Spring', rank: 2, ...METAL, once: true, shape: row(-18, 18, 9, 5), fx: { power: 2 }, up: { power: 3 } },
  sardines: { name: 'Sardines', rank: 2, ...METAL, once: true, shape: [[-17, 0, 10], [-6, 0, 10], [6, 0, 10], [17, 0, 10]], fx: { heal: 10 }, up: { heal: 15 } },
  // junk: never offered, only thrown in
  lint: { name: 'Lint', rank: -1, junk: true, dens: .35, mu: 1, float: 1.6, shape: [[-6, 2, 10], [6, 1, 10], [0, -6, 9]], fx: {} },
  barnacle: { name: 'Barnacle', rank: -1, junk: true, dens: 1.4, mu: 1.1, float: .5, shape: [[0, 3, 12], [0, -6, 8]], fx: { hurt: 2 } },
  bill: { name: 'Rent bill', rank: -1, junk: true, dens: .5, mu: .7, float: 1.3, shape: [[-13, -6, 8], [0, -6, 8], [13, -6, 8], [-13, 6, 8], [0, 6, 8], [13, 6, 8]], fx: { pay: 4 } },
};
export const START = ['fork', 'fork', 'fork', 'fork', 'cap', 'cap', 'cap', 'marble', 'lid', 'cork', 'soap', 'plaster'];
export const stats = (it) => it.up ? { ...ITEMS[it.id].fx, ...ITEMS[it.id].up } : ITEMS[it.id].fx;
export const nameOf = (it) => ITEMS[it.id].name + (it.up ? ' +' : '');

export function describe(it) {
  const d = ITEMS[it.id], f = stats(it), s = [];
  if (it.id === 'lint') return 'Does nothing. In the way.';
  if (f.strip) s.push('Pops the enemy\'s block');
  if (f.dmg) s.push(`${f.dmg} damage${f.all ? ' to every enemy' : ''}`);
  if (f.floodDmg) s.push(`+${f.floodDmg} while the machine is flooded`);
  if (f.perMetal) s.push(`+${f.perMetal} for each other metal thing used this turn`);
  if (f.block) s.push(`${f.block} block`);
  if (f.spikes) s.push(`attackers take ${f.spikes} this turn`);
  if (f.poison) s.push(`${f.poison} poison`);
  if (f.weak) s.push(`enemy hits 30% softer for ${f.weak} turns`);
  if (f.heal) s.push(`heal ${f.heal}`);
  if (f.power) s.push(`your attacks deal +${f.power} this fight`);
  if (f.again) s.push('the next thing works twice');
  if (f.grabs) s.push('+1 grab this turn');
  if (f.magnet) s.push(`your next ${f.magnet} grabs pull in metal`);
  if (f.hook) s.push('drags another thing out with it');
  if (f.pearls) s.push(`${f.pearls} pearls`);
  if (f.hurt) s.push(`you lose ${f.hurt} health`);
  if (f.pay) s.push(`you lose ${f.pay} pearls`);
  let t = s.join(', ') + '.';
  if (f.floodBlock) t += ` If the machine is flooded, drains it for ${f.floodBlock} more.`;
  if (d.count) t += ` You get ${d.count}.`;
  if (d.once) t += ' Once per fight.';
  return t[0].toUpperCase() + t.slice(1);
}

export const PARTS = {
  rubber: { name: 'Rubber tips', text: 'The claw grips things much harder to its tips.' },
  long: { name: 'Long fingers', text: 'A bigger claw. It holds more.' },
  motor: { name: 'Strong motor', text: 'The claw squeezes twice as hard, so heavy things stay in.' },
  filter: { name: 'Lint filter', text: 'Four fewer balls of lint in every fight.' },
  boot: { name: 'Steel boot', text: 'Two more bumps per fight.' },
  kettle: { name: 'Dented kettle', text: 'Start every fight with 9 block.' },
  tooth: { name: 'Shark tooth', text: 'All your attacks deal +1 damage.' },
  slot: { name: 'Second coin slot', text: 'One extra grab on the first turn of a fight.' },
  bell: { name: 'Jackpot bell', text: 'Drop 4 or more things in one grab to hit every enemy for 7.' },
  cling: { name: 'Static cling', text: 'Lint deals 2 damage.' },
  snorkel: { name: 'Snorkel', text: 'Gain 5 block at the start of each flooded turn.' },
  thermos: { name: 'Thermos', text: 'Heal 4 after every fight.' },
  heart: { name: 'Spare heart', text: '15 more maximum health.' },
  purse: { name: 'Coin purse', text: 'Find 8 more pearls after every fight.' },
};

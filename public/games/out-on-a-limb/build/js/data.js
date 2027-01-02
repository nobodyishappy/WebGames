// Everything a robot can be built from, and the numbers that go with it. Growth with level happens in parts.js.
export const SLOTS = ['body', 'head', 'armL', 'armR', 'legs'];
export const KIND = { body: 'body', head: 'head', armL: 'arm', armR: 'arm', legs: 'legs' };
export const SLOT_NAME = { core: 'Core', body: 'Body', head: 'Head', armL: 'Left arm', armR: 'Right arm', legs: 'Legs', arm: 'Arm', chip: 'Chip' };

// draw: power used. load: weight. Both stay the same at every level, so what fits together is a real choice.
export const BODIES = {
  frame: { name: 'Plain Frame', hp: 116, armor: 8, cargo: 12, draw: 1, load: 4, text: 'Does everything, complains about nothing.' },
  courier: { name: 'Courier Rig', hp: 102, armor: 4, cargo: 30, draw: 1, load: 3, text: 'Thin plating, enormous rucksack.' },
  bastion: { name: 'Bastion Hull', hp: 162, armor: 15, cargo: 10, draw: 3, load: 8, text: 'A bank vault with somewhere to be.' },
  reactor: { name: 'Reactor Chest', hp: 110, armor: 6, cargo: 10, draw: 0, load: 5, power: 5, text: 'Adds 5 power for everything else to use.' },
  ghost: { name: 'Ghost Shell', hp: 92, armor: 3, cargo: 9, draw: 2, load: 1, dodge: .18, text: 'Hard to hit. Falls over when it is.' },
  furnace: { name: 'Furnace Gut', hp: 135, armor: 10, cargo: 9, draw: 3, load: 6, aura: 5, text: 'Burns anything that stands too close.' },
  crucible: { name: 'Crucible Chest', hp: 146, armor: 12, cargo: 12, draw: 3, load: 6, scald: .6, text: 'Still warm from the mould. Whoever hits it up close catches fire.' },
  hound: { name: 'Hound Chassis', hp: 120, armor: 6, cargo: 16, draw: 2, load: 3, dodge: .08, speed: .25, hound: true, text: 'Four legs, one weapon on its back, and a bite.', gift: true },
  works: { name: 'Little Works', hp: 172, armor: 14, cargo: 14, draw: 1, load: 6, power: 2, chimney: true, gift: true, text: 'A foundry the size of a wardrobe. Lobs hot coal from its own chimney while the arms do the rest.' },
};
export const HEADS = {
  optic: { name: 'Plain Optic', hp: 10, sight: 7, crit: .05, draw: 1, load: 1, aim: 'near', does: 'Attacks the nearest enemy.' },
  hunter: { name: 'Hunter Visor', hp: 8, sight: 7, crit: .12, draw: 2, load: 1, aim: 'weak', does: 'Attacks the weakest enemy, to finish it off.' },
  ranger: { name: 'Long Mast', hp: 6, sight: 10, crit: .06, draw: 2, load: 1, aim: 'far', reach: .15, does: 'Attacks shooters first and keeps its distance. Weapons reach 15% further.' },
  magpie: { name: 'Magpie Eyes', hp: 8, sight: 7.5, crit: .05, draw: 2, load: 1, aim: 'near', greedy: true, luck: .25, does: 'Grabs loot during fights, and finds better loot.' },
  survey: { name: 'Surveyor', hp: 8, sight: 9, crit: .05, draw: 2, load: 1, aim: 'near', traps: true, does: 'Warns the squad about traps and finds hidden rooms.' },
  warden: { name: 'Warden Helm', hp: 30, sight: 7, crit: .04, draw: 2, load: 3, aim: 'guard', taunt: true, does: 'Attacks whoever is hurting a friend, and makes enemies angry at it.' },
  medic: { name: 'Medic Dome', hp: 12, sight: 7, crit: .03, draw: 2, load: 1, aim: 'guard', mend: .008, does: 'Slowly repairs the whole squad. Repairs are 30% stronger.' },
  breaker: { name: 'Bossbreaker', hp: 16, sight: 7, crit: .06, draw: 3, load: 2, aim: 'big', bossDmg: .25, does: 'Attacks the biggest enemy. 25% more damage to bosses.' },
  deadeye: { name: 'Deadeye', hp: 10, sight: 10, crit: .2, draw: 3, load: 1, aim: 'weak', reach: .2, hybrid: true, does: 'Finishes off the weakest enemy from very far away.' },
  prospect: { name: 'Prospector', hp: 10, sight: 9.5, crit: .06, draw: 3, load: 1, aim: 'near', greedy: true, traps: true, luck: .5, hybrid: true, does: 'Grabs loot in fights, sees traps and hidden rooms, and finds much better loot.' },
  foreman: { name: 'Foreman', hp: 16, sight: 8, crit: .06, draw: 3, load: 1, aim: 'near', rally: .08, does: 'Attacks the nearest enemy, and shouts: every other robot works 8% faster. Only the loudest shout counts.' },
  gaffer: { name: 'The Gaffer', hp: 36, sight: 8, crit: .05, draw: 3, load: 3, aim: 'guard', taunt: true, rally: .1, hybrid: true, does: 'Makes enemies angry at it, and every other robot works 10% faster. Only the loudest shout counts.' },
};
// mode: how the attack works in battle.js. every: seconds between attacks.
export const ARMS = {
  fist: { name: 'Piston Fist', mode: 'swing', dmg: 15.5, hp: 22, every: .8, range: 1.35, arc: 1.1, knock: .9, draw: 1, load: 2, does: 'Punches one or two enemies and pushes them back.' },
  cleaver: { name: 'Cleaver', mode: 'swing', dmg: 17, hp: 22, every: 1, range: 1.6, arc: 2.2, knock: .3, many: 5, draw: 2, load: 3, does: 'Sweeps through everything in front.' },
  drill: { name: 'Core Drill', mode: 'grind', dmg: 5.5, hp: 26, every: .25, range: 1.35, pierce: .6, vault: 2, draw: 3, load: 4, does: 'Grinds one enemy and ignores most armour. Opens vaults twice as fast.' },
  slug: { name: 'Slug Cannon', mode: 'shot', dmg: 15, every: 1.15, range: 6.5, speed: 13, draw: 3, load: 3, does: 'One heavy shot at a time.' },
  scatter: { name: 'Scattergun', mode: 'shot', dmg: 4.7, every: 1.3, range: 4, speed: 12, pellets: 6, spread: .55, knock: .35, draw: 3, load: 3, does: 'Six pellets in a wide spray. Best up close.' },
  repeater: { name: 'Repeater', mode: 'shot', dmg: 3.4, every: .26, range: 5.5, speed: 15, spread: .09, draw: 3, load: 2, does: 'Many small shots.' },
  rail: { name: 'Long Rail', mode: 'rail', dmg: 31, every: 2.6, range: 9.5, pierce: .5, draw: 5, load: 5, does: 'A slow shot that goes through every enemy in a line.' },
  arc: { name: 'Arc Coil', mode: 'chain', dmg: 9.6, every: 1, range: 4.9, jumps: 3, shock: .15, draw: 4, load: 2, does: 'Lightning that jumps to 3 more enemies. Double damage to anything standing in water.' },
  torch: { name: 'Blowtorch', mode: 'cone', dmg: 2.6, hp: 16, every: .2, range: 2.7, arc: .8, burn: .5, draw: 3, load: 3, does: 'Sprays fire, and leaves enemies burning.' },
  lobber: { name: 'Can Lobber', mode: 'lob', dmg: 17, every: 1.75, range: 7, splash: 1.5, draw: 3, load: 4, does: 'Throws cans that explode over walls and crowds.' },
  shield: { name: 'Bulkhead', mode: 'swing', dmg: 13, every: 1.5, range: 1.35, arc: 1.3, knock: 1.1, hp: 62, block: .5, draw: 2, load: 5, does: 'Blocks 50% of damage from the front and bashes.' },
  mender: { name: 'Mender', mode: 'mend', dmg: 7, every: .25, range: 4.5, heal: 1.9, draw: 3, load: 2, does: 'Repairs the most damaged robot. Burns an enemy when nobody needs it.' },
  cutter: { name: 'Vault Cutter', mode: 'beam', dmg: 7.6, hp: 14, every: .5, range: 2.3, pierce: .3, vault: 4, draw: 2, load: 2, does: 'A short hot beam. Opens vaults four times as fast.' },
  claw: { name: 'Salvage Claw', mode: 'pull', dmg: 14, hp: 10, every: 1.3, range: 3.6, scrap: .2, draw: 2, load: 3, does: 'Drags an enemy close. Finds 20% more scrap.' },
  gunblade: { name: 'Gunblade', mode: 'swing', dmg: 18, hp: 24, every: 1, range: 1.7, arc: 2.2, many: 5, knock: .3, wave: true, draw: 4, load: 5, hybrid: true, does: 'Every swing also fires a slug across the room.' },
  stormfan: { name: 'Stormfan', mode: 'chain', dmg: 7, every: 1.2, range: 4.2, jumps: 2, fan: 3, shock: .2, draw: 5, load: 3, hybrid: true, does: 'Three bolts of lightning at once.' },
  napalm: { name: 'Spill Lobber', mode: 'lob', dmg: 15, every: 1.9, range: 7, splash: 1.6, pool: 4, burn: .6, draw: 4, load: 5, hybrid: true, does: 'Its cans leave the ground burning for 4 seconds.' },
  tesla: { name: 'Live Bulkhead', mode: 'swing', dmg: 14, every: 1.4, range: 1.4, arc: 1.4, knock: .8, hp: 66, block: .55, zap: .6, draw: 4, load: 5, hybrid: true, does: 'Blocks 55% from the front and shocks whoever hits it.' },
  twin: { name: 'Twin Chain', mode: 'shot', dmg: 3.2, every: .13, range: 5.5, speed: 16, spread: .14, draw: 5, load: 5, hybrid: true, does: 'A storm of small shots.' },
  piercer: { name: 'Rail Driver', mode: 'rail', dmg: 33, every: 2.4, range: 9.5, pierce: .9, stun: .8, draw: 5, load: 6, hybrid: true, does: 'Ignores armour and stuns everything in the line.' },
  singular: { name: 'Singularity Claw', mode: 'pull', dmg: 13, every: 2.2, range: 5, splash: 2.6, scrap: .3, draw: 5, load: 3, hybrid: true, does: 'Drags a whole crowd into one spot.' },
  sanctum: { name: 'Sanctuary', mode: 'swing', dmg: 12, every: 1.5, range: 1.35, arc: 1.3, knock: 1, hp: 64, block: .5, haven: 1.4, draw: 4, load: 5, hybrid: true, does: 'Blocks 50% from the front and repairs everyone near it.' },
  hammer: { name: 'Drop Hammer', mode: 'swing', dmg: 34, hp: 30, every: 1.8, range: 1.6, arc: 2.6, many: 9, knock: .7, stun: .5, draw: 3, load: 6, does: 'Slow. Flattens and stuns everything in front.' },
  rivet: { name: 'Rivet Gun', mode: 'shot', dmg: 3.9, every: .3, range: 5, speed: 16, spread: .05, rivet: .02, draw: 3, load: 3, does: 'Every rivet makes its target take 2% more damage from everyone, up to 20%.' },
  saw: { name: 'Saw Flinger', mode: 'shot', dmg: 12.5, every: 1.15, range: 7.5, speed: 9, through: true, ric: 2, look: 'saw', draw: 4, load: 3, does: 'Throws a hot disc that cuts through enemies and bounces off two walls.' },
  smelter: { name: 'Smelting Hammer', mode: 'swing', dmg: 32, hp: 32, every: 1.7, range: 1.7, arc: 2.6, many: 9, knock: .7, stun: .4, puddle: 3, burn: .5, draw: 5, load: 6, hybrid: true, does: 'Flattens a crowd and leaves the floor burning under it.' },
  nailstorm: { name: 'Nailstorm', mode: 'shot', dmg: 3.5, every: 1.05, range: 4.6, speed: 13, pellets: 7, spread: .5, knock: .2, rivet: .02, draw: 5, load: 4, hybrid: true, does: 'Seven rivets at a time. Each makes its target take 2% more damage, up to 20%.' },
  ripsaw: { name: 'Ripsaw', mode: 'shot', dmg: 8.2, every: 1.05, range: 8, speed: 9, pellets: 2, spread: .35, through: true, ric: 4, look: 'saw', draw: 5, load: 4, hybrid: true, does: 'Two hot discs at once. Each bounces off four walls.' },
};
export const LEGS = {
  walker: { name: 'Walkers', hp: 20, speed: 2.7, hold: 18, dodge: .06, draw: 1, load: 0, does: 'Ordinary legs.' },
  sprint: { name: 'Sprinters', hp: 10, speed: 3.7, hold: 13, dodge: .13, draw: 2, load: 0, does: 'Very quick, and dodges well. Cannot carry much.' },
  hauler: { name: 'Haulers', hp: 45, speed: 2.1, hold: 30, dodge: .02, steady: true, draw: 2, load: 0, does: 'Carries a lot and cannot be pushed.' },
  tread: { name: 'Treads', hp: 55, speed: 2.3, hold: 36, dodge: 0, steady: true, armor: 5, draw: 3, load: 0, does: 'Carries the most and cannot be pushed. Never dodges.' },
  skim: { name: 'Skimmers', hp: 10, speed: 3.1, hold: 14, dodge: .09, hover: true, draw: 3, load: 0, does: 'Floats over live water, tracks and traps.' },
  spring: { name: 'Springheels', hp: 15, speed: 2.9, hold: 15, dodge: .09, leap: true, draw: 2, load: 0, does: 'Leaps into fights and lands hard.' },
  hovertank: { name: 'Hovertank', hp: 55, speed: 2.9, hold: 34, dodge: .03, hover: true, steady: true, armor: 5, draw: 4, load: 0, hybrid: true, does: 'Carries a lot, floats, and cannot be pushed.' },
  blink: { name: 'Blinkers', hp: 12, speed: 3.6, hold: 15, dodge: .22, leap: true, draw: 4, load: 0, hybrid: true, does: 'Leaps into fights, and is gone when the blow lands.' },
  firewalk: { name: 'Firewalkers', hp: 32, speed: 2.7, hold: 25, dodge: .05, cool: 1, draw: 2, load: 0, does: 'Walks through fire and molten metal without a mark.' },
  comet: { name: 'Comets', hp: 34, speed: 3.1, hold: 26, dodge: .09, cool: 1, leap: true, trail: true, draw: 4, load: 0, hybrid: true, does: 'Leaps into fights and leaves fire where it runs. Fire does nothing to it.' },
};
// The core is who the robot is. It sits in the chest, gains experience and survives anything.
export const CORES = {
  spark: { name: 'Spark', color: '#35e0ff', wait: 14, ability: 'Overload', does: 'Shocks everything nearby and stuns it.' },
  ember: { name: 'Ember', color: '#ff7a2e', wait: 18, ability: 'Overdrive', does: 'Attacks twice as fast for 5 seconds.' },
  tide: { name: 'Tide', color: '#4dff9a', wait: 16, ability: 'Repair pulse', does: 'Repairs the whole squad at once.' },
  echo: { name: 'Echo', color: '#b57bff', wait: 17, ability: 'Decoy', does: 'Sends out a light copy that enemies attack instead.' },
  forge: { name: 'Forge', color: '#ffd23e', wait: 20, ability: 'Turret', does: 'Drops a small gun that fights for 9 seconds.' },
  halo: { name: 'Halo', color: '#ff6fa8', wait: 17, ability: 'Bubble', does: 'Covers the squad in a shield for 5 seconds.' },
};
export const MAKERS = {
  gutter: { name: 'Guttersnipe', line: 'Scrap, wire and optimism.', three: '25% more scrap', five: '12% chance to attack twice', paint: ['#b4572a', '#6f7a72', '#3a3532'], rough: .7, metal: .35, chips: .9, hp: 1, dmg: 1 },
  mudlark: { name: 'Mudlark', line: 'Cast iron. Lifetime guarantee, yours or its own.', three: '15% more health', five: 'Survives one deadly blow per level', paint: ['#8a8648', '#4d5436', '#35372c'], rough: .62, metal: .2, chips: .55, hp: 1.1, dmg: .95 },
  halcyon: { name: 'Halcyon', line: 'Medical grade. Please remove your shoes.', three: 'Repairs itself 1% a second', five: 'Abilities are ready 30% sooner', paint: ['#b4c0bb', '#3f9a8c', '#4c585c'], rough: .32, metal: .05, chips: .15, hp: 1.03, dmg: .97 },
  kestrel: { name: 'Kestrel', line: 'Built by people who lost an argument.', three: '12% more damage', five: 'Critical hits deal 60% more', paint: ['#c42a33', '#26262b', '#2a2a30'], rough: .38, metal: .25, chips: .35, hp: .95, dmg: 1.07 },
  nightjar: { name: 'Nightjar', line: 'You did not buy this here.', three: '10% more dodging', five: 'The first hit after a dodge deals triple', paint: ['#2c2b3d', '#4b3f78', '#1b1a24'], rough: .28, metal: .5, chips: .12, hp: .98, dmg: 1.03 },
  ingot: { from: 101, name: 'Ingot & Daughters', line: 'Poured on a Monday. Mind the edges.', three: '20% chance to set enemies on fire', five: '25% more damage to burning enemies', paint: ['#c8862c', '#3b4854', '#2b2420'], rough: .4, metal: .6, chips: .3, hp: 1.04, dmg: 1.04 },
};
export const RARITY = [
  { name: 'Salvage', color: '#9fb0b3', mul: 1, traits: 0, splices: 1, worth: 1 },
  { name: 'Street', color: '#5fd07c', mul: 1.14, traits: 1, splices: 2, worth: 1.8 },
  { name: 'Tuned', color: '#4fb0ff', mul: 1.32, traits: 2, splices: 3, worth: 3.4 },
  { name: 'Custom', color: '#c98bff', mul: 1.55, traits: 3, splices: 4, worth: 7 },
  { name: 'Prototype', color: '#ffb73a', mul: 1.85, traits: 3, splices: 5, worth: 15 },
];
// Extra properties. v: [least, most]. on: which parts can have it.
export const TRAITS = {
  dmg: { name: 'Overbored', text: '+# damage', v: [.06, .16], on: ['arm', 'head'] },
  rate: { name: 'Greased', text: '+# attack speed', v: [.05, .14], on: ['arm', 'body'] },
  crit: { name: 'Keen', text: '+# critical chance', v: [.03, .09], on: ['arm', 'head'] },
  critDmg: { name: 'Vicious', text: '+# critical damage', v: [.12, .4], on: ['arm', 'head'] },
  hp: { name: 'Thick', text: '+# health', v: [.06, .16], on: ['body', 'legs', 'head'] },
  armor: { name: 'Plated', text: '+# armour', v: [.03, .08], on: ['body', 'legs'] },
  speed: { name: 'Light-footed', text: '+# walking speed', v: [.05, .14], on: ['legs'] },
  dodge: { name: 'Slippery', text: '+# dodging', v: [.03, .08], on: ['legs', 'body'] },
  steal: { name: 'Thirsty', text: 'repairs # of the damage it deals', v: [.015, .05], on: ['arm'] },
  regen: { name: 'Self-mending', text: 'repairs # a second', v: [.003, .009], on: ['body', 'head'] },
  burn: { name: 'Hot-wired', text: '# chance to set fire', v: [.08, .25], on: ['arm'] },
  shock: { name: 'Static', text: '# chance to stun', v: [.04, .11], on: ['arm'] },
  reach: { name: 'Long-reaching', text: '+# range', v: [.06, .16], on: ['arm'] },
  cargo: { name: 'Deep-pocketed', text: '+# cargo', v: [.1, .35], on: ['body', 'legs'] },
  scrap: { name: 'Thrifty', text: '+# scrap', v: [.06, .18], on: ['head', 'legs', 'body'] },
  haste: { name: 'Quick-thinking', text: 'ability ready # sooner', v: [.06, .16], on: ['head', 'body'] },
  boss: { name: 'Grudging', text: '+# damage to bosses', v: [.08, .22], on: ['arm', 'head'] },
  luck: { name: 'Lucky', text: '+# loot quality', v: [.06, .2], on: ['head', 'legs'] },
};
// One of these comes with every Prototype.
export const SPECIALS = {
  double: { name: 'Second Opinion', text: 'One attack in five happens twice', on: ['arm'] },
  burst: { name: 'Last Word', text: 'Enemies it finishes off explode', on: ['arm'] },
  bounce: { name: 'Ricochet', text: 'Hits jump to one more enemy', on: ['arm'] },
  revive: { name: 'Understudy', text: 'Gets back up once per level', on: ['body'] },
  thorns: { name: 'Mind the Edges', text: 'Attackers take a third of their damage back', on: ['body'] },
  opener: { name: 'First Impression', text: 'Triple damage to unhurt enemies', on: ['head', 'arm'] },
  storm: { name: 'Short Fuse', text: 'Using an ability also deals damage all around', on: ['head', 'body'] },
  trail: { name: 'Hot Heels', text: 'Leaves fire where it runs', on: ['legs'] },
  rush: { name: 'Late Again', text: '40% faster and harder hitting below half health', on: ['legs', 'head'] },
};
// Small boards that fit into a core.
export const CHIPS = {
  skittish: { name: 'Skittish', text: '+8% dodging', stat: { dodge: .08 } }, grudge: { name: 'Grudge', text: '+30% damage while a friend is down', flag: 'grudge' }, hoarder: { name: 'Hoarder', text: '+40% cargo, +10% scrap', stat: { cargo: .4, scrap: .1 } }, leech: { name: 'Leech', text: 'Repairs 3% of the damage it deals', stat: { steal: .03 } },
  coldstart: { name: 'Cold Start', text: '+50% attack speed for the first 6 seconds of a fight', flag: 'coldstart' }, glass: { name: 'Glass Jaw', text: '+30% damage, −15% health', stat: { dmg: .3, hp: -.15 } }, stubborn: { name: 'Stubborn', text: '+18% health, +5% armour', stat: { hp: .18, armor: .05 } }, metronome: { name: 'Metronome', text: 'Every 4th attack is critical', flag: 'metronome' },
  fidget: { name: 'Fidget', text: 'Ability ready 22% sooner', stat: { haste: .22 } }, pointy: { name: 'Pointy', text: '+12% critical chance', stat: { crit: .12 } }, union: { name: 'Union Card', text: '+6% damage and health for every other robot in the squad', flag: 'union' }, headroom: { name: 'Headroom', text: '+3 power', stat: { power: 3 } },
  gloves: { from: 101, name: 'Oven Gloves', text: '60% less damage from fire', stat: { cool: .6 } }, overtime: { from: 101, name: 'Overtime', text: '+25% damage once a fight has lasted 12 seconds', flag: 'overtime' }, tempered: { from: 101, name: 'Tempered', text: '+10% damage and health', stat: { dmg: .1, hp: .1 } },
};
// Two parts that become something else. Found by trying, or hinted at by terminals in the dungeon.
export const RECIPES = [
  { a: 'slug', b: 'cleaver', to: 'gunblade', hint: 'A cannon and a cleaver walk into a splicer. Only one walks out, and it does both.' },
  { a: 'arc', b: 'scatter', to: 'stormfan', hint: 'Somebody crossed a coil with a scattergun. The lights went out on four platforms.' },
  { a: 'torch', b: 'lobber', to: 'napalm', hint: 'Maintenance note: never store the blowtorches next to the can lobbers again.' },
  { a: 'shield', b: 'arc', to: 'tesla', hint: 'The bulkhead by the coil room bites. Do not lean on it.' },
  { a: 'repeater', b: 'repeater', to: 'twin', hint: 'If one repeater is good, the night shift reasoned, then two.' },
  { a: 'rail', b: 'drill', to: 'piercer', hint: 'They wound a drill around a rail to see what it would go through. They are still looking for it.' },
  { a: 'claw', b: 'arc', to: 'singular', hint: 'The claw with a coil in its palm picked up a whole lost property office.' },
  { a: 'mender', b: 'shield', to: 'sanctum', hint: 'First aid, fourth edition: put the mender behind the bulkhead. Fifth edition: inside it.' },
  { a: 'hunter', b: 'ranger', to: 'deadeye', hint: 'The hunter saw well and the mast saw far. Their child sees you.' },
  { a: 'magpie', b: 'survey', to: 'prospect', hint: 'A thief’s eyes and a surveyor’s patience. Nothing in the station stayed hidden.' },
  { a: 'skim', b: 'tread', to: 'hovertank', hint: 'Someone taught a tank to float. Nobody has asked it to stop.' },
  { a: 'sprint', b: 'spring', to: 'blink', hint: 'Fast legs, high legs. Put together they arrive before they leave.' },
  { a: 'hammer', b: 'torch', to: 'smelter', from: 101, hint: 'Shift report: somebody lit the drop hammer. Output doubled. Floor no longer available.' },
  { a: 'rivet', b: 'scatter', to: 'nailstorm', from: 101, hint: 'Seven barrels, one rivet gun. The apprentice calls it a time saver.' },
  { a: 'saw', b: 'cleaver', to: 'ripsaw', from: 101, hint: 'The saw and the cleaver were left in one drawer overnight. Nobody has opened the drawer since.' },
  { a: 'foreman', b: 'warden', to: 'gaffer', from: 101, hint: 'Put a warden’s helm on the foreman and the whole yard listens. So do the machines.' },
  { a: 'firewalk', b: 'spring', to: 'comet', from: 101, hint: 'Fireproof boots, springs in the heels. We stopped finding footprints and started finding scorch marks.' },
];
export const FAMILY = { body: BODIES, head: HEADS, arm: ARMS, legs: LEGS };
export const kindOf = (fam) => (fam in BODIES ? 'body' : fam in HEADS ? 'head' : fam in ARMS ? 'arm' : 'legs');
export const famInfo = (fam) => BODIES[fam] ?? HEADS[fam] ?? ARMS[fam] ?? LEGS[fam];
/** What turns up in the dungeon, and from which level on. */
export const FIND = { body: { frame: 1, courier: 1, bastion: 4, ghost: 9, reactor: 14, furnace: 22, crucible: 104 }, head: { optic: 1, hunter: 2, magpie: 4, warden: 6, ranger: 9, survey: 12, medic: 15, breaker: 19, foreman: 109 }, arm: { fist: 1, slug: 1, cleaver: 2, scatter: 3, shield: 4, repeater: 6, claw: 8, torch: 10, cutter: 7, mender: 11, arc: 13, drill: 16, lobber: 18, rail: 23, rivet: 102, hammer: 113, saw: 121 }, legs: { walker: 1, sprint: 3, hauler: 5, spring: 11, tread: 15, skim: 20, firewalk: 106 } };
/** From this level on a main boss guards every tenth level and a mega boss the hundredth. */
export const THEME_LEVELS = 100;

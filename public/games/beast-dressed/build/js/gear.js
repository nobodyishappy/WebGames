// The wardrobe: what each thing does, and its colours (slots as in looks.js, or 0 to 3 for a thing's own colours).
import { palette } from './looks.js';
const own = (a = '#cccccc', b = '#ffffff', c = '#8a5a3a', d = '#444444', more = {}) => palette({ skin: a, skin2: b, belly: c, acc: d, metal: '#c9d2ea', trim: '#ffc845', ...more });
// rank: 0 found in the street, 1 good, 2 splendid, 3 relic
// stats: hp, atk, speed, range (tiles), armour, block (how many it holds), charge (skill speed). Percentages unless noted.
export const GEAR = {
  // hats
  cone: { slot: 'hat', rank: 0, name: 'Traffic Cone', text: 'Nobody argues with it.', hp: 30, block: 1 },
  pot: { slot: 'hat', rank: 0, name: 'Saucepan', text: 'Still a bit of soup in it.', armour: 4, hp: 10 },
  specs: { slot: 'hat', at: 'face', rank: 0, name: 'Reading Glasses', text: 'Sees further. Looks clever.', range: .6 },
  horns: { slot: 'hat', rank: 1, name: 'Borrowed Horns', text: 'The bull wants them back.', atk: 35 },
  fox: { slot: 'hat', at: 'face', rank: 1, name: 'Festival Mask', text: 'One hit in four counts double.', crit: 25 },
  wizhat: { slot: 'hat', rank: 1, name: 'Hat of Some Power', text: 'Skills charge much faster.', charge: 60, atk: 10 },
  halo: { slot: 'hat', rank: 2, name: 'Second-hand Halo', text: 'Slowly heals whoever is under it.', regen: 2.2, hp: 20 },
  crown: { slot: 'hat', rank: 2, name: 'Crown of a Small Country', text: 'Everyone nearby hits harder.', aura: 20, hp: 20, atk: 20 },
  // weapons set how a monster attacks
  fork: { slot: 'hand', rank: 0, name: 'Garden Fork', text: 'Pokes two at once.', kind: 'melee', targets: 2, reach: 1.35, atk: 15 },
  slingshot: { slot: 'hand', rank: 0, name: 'Slingshot', text: 'Now it can hit things from over there.', kind: 'shot', reach: 2.6, atk: 10, missile: 'stone' },
  stopsign: { slot: 'hand', rank: 0, name: 'Stop Sign', text: 'One in five obey.', kind: 'melee', reach: 1.25, targets: 3, stun: .2, atk: 25, speed: -15 },
  umbrella: { slot: 'hand', rank: 1, name: 'Good Umbrella', text: 'Keeps off rain, spit and worse.', kind: 'melee', reach: 1.2, armour: 5, block: 1, ward: 60 },
  stapler: { slot: 'hand', rank: 1, name: 'Staple Gun', text: 'Three staples, no waiting.', kind: 'shot', reach: 2.4, speed: 110, atk: -25, missile: 'staple' },
  lolly: { slot: 'hand', rank: 1, name: 'Ice Lolly', text: 'Gives them brain freeze. Slows everyone it hits.', kind: 'melee', reach: 1.3, targets: 3, slow: .5, atk: 30 },
  rod: { slot: 'hand', rank: 1, name: 'Lightning Rod', text: 'The lightning jumps to three more.', kind: 'bolt', reach: 2.5, chain: 3, atk: 10, speed: -10 },
  bell: { slot: 'hand', rank: 2, name: 'Church Bell', text: 'Slow, loud and hard to ignore.', kind: 'slam', reach: 1.3, splash: 1.0, stun: .45, atk: 110, speed: -40 },
  bow: { slot: 'hand', rank: 2, name: 'Moonbow', text: 'Reaches across the street and through the first thing it hits.', kind: 'shot', reach: 3.9, atk: 75, pierce: 2, speed: -10, missile: 'moon' },
  bigsword: { slot: 'hand', rank: 2, name: 'Too Much Sword', text: 'Hits everything in front of it.', kind: 'melee', reach: 1.5, targets: 6, atk: 80, speed: -15 },
  // garments
  box: { slot: 'body', rank: 0, name: 'Cardboard Box', text: 'This way up.', hp: 40, armour: 1 },
  towel: { slot: 'body', rank: 0, name: 'Bath Towel', text: 'Every hero has one.', speed: 25 },
  satchel: { slot: 'body', rank: 1, name: 'School Satchel', text: 'Brings back an extra spark from every kill.', purse: 1, hp: 15 },
  duck: { slot: 'body', rank: 1, name: 'Duck Ring', text: 'Shoves attackers back and keeps its owner afloat.', hp: 45, shove: 30, armour: 2 },
  paperwings: { slot: 'body', rank: 1, name: 'Paper Wings', text: 'They don’t fly, but the view is better.', range: .7, speed: 15 },
  // relics
  plate: { slot: 'body', rank: 3, relic: 1, name: 'The Baron’s Plate', text: 'Reshapes its wearer into a knight.', icon: 'i.plate' },
  thimble: { slot: 'body', rank: 3, relic: 1, name: 'Auntie’s Thimble', text: 'Reshapes its wearer into a weaver.', icon: 'i.thimble' },
  collar: { slot: 'body', rank: 3, relic: 1, name: 'Old Howl’s Collar', text: 'Reshapes its wearer into a hunter.', icon: 'i.collar' },
  belt: { slot: 'body', rank: 3, relic: 1, name: 'The Foreman’s Belt', text: 'Reshapes its wearer into a giant.', icon: 'i.belt' },
  shroud: { slot: 'body', rank: 3, relic: 1, name: 'The Understudy’s Shroud', text: 'Reshapes its wearer into a reaper.', icon: 'i.shroud' },
  wishbone: { slot: 'body', rank: 3, relic: 1, name: 'The Wyrm’s Wishbone', text: 'Reshapes its wearer into a dragon.', icon: 'i.wishbone' },
};
export const SLOTS = ['hat', 'hand', 'body'], RANKS = ['Found', 'Fine', 'Splendid', 'Relic'];
export const LOOK = {
  cone: own('#ff7a1f', '#fff6ec'), pot: own('#e8862e', '#ffffff', '#3a3346', '#444', { metal: '#a9b6d6', trim: '#8693b8' }), specs: own('#3b2a4a', '#bfeaff*.25'), horns: own('#fff0d2', '#c9a877', '#a33b4a'), wizhat: own('#5a3fd0', '#ffb83d', '#ef5d8a', '#444', { glow: '#ffe66b*.9' }), crown: own('#c9304f', '#57d5ff*.5', '#8a5a3a', '#444', { glow: '#ff5d8a*.6', trim: '#ffcd3f' }), halo: own('#8f97ad', '#fff3c4', '#8a5a3a', '#444', { glow: '#ffe98a*1' }), fox: own('#fffaf2', '#ee4038', '#e23a4c'),
  fork: own('#ccc', '#fff', '#c07a3c', '#444', { metal: '#8fd06a' }), stopsign: own('#e5303c'), umbrella: own('#ff5a6e', '#fff1e2', '#55607f', '#a8642f'), slingshot: own('#b97340', '#e84a5f', '#ffcf7a', '#444', { metal: '#8791ad' }), stapler: own('#ff4f5e', '#5b6488', '#ccc', '#444', { ink: '#2b2440' }), lolly: own('#ff6f9c', '#ffd35c', '#e9c48d'), rod: own('#5ee0d0', '#fff', '#5b4a78', '#444', { glow: '#aef6ff*1', trim: '#e39a4a' }), bell: own('#ccc', '#fff', '#8a5535', '#444', { trim: '#f0b53a', leather: '#b3372f' }), bow: own('#6a7ff0', '#f6e6c2', '#ccc', '#444', { glow: '#d3e8ff*1' }), bigsword: own('#ccc', '#fff', '#555', '#444', { metal: '#dfe7f8', glow: '#6ef0ff*1', trim: '#e8b23c', leather: '#6a2f52' }), blade: own('#ccc', '#fff', '#555', '#444', { metal: '#cdd6ee' }), scythe: own('#ccc', '#fff', '#6a4a70', '#444', { metal: '#dfe3f6' }),
  box: own('#d79f62', '#f0dcb0', '#a8703e'), towel: own('#55c6e8', '#ffffff'), satchel: own('#e0483f', '#b52f35', '#5a2c33', '#7bc86a'), duck: own('#ffd93b', '#ff8a2a', '#ffe98a'), paperwings: own('#fffdf4', '#d9a86a', '#8fa3d8'),
  plate: own('#ccc', '#fff', '#555', '#444', { metal: '#4a5590', glow: '#7af5ff*1' }), belt: own('#ccc', '#fff', '#555', '#444', { leather: '#8a4625', glow: '#ffb02e*1' }), wishbone: own('#ccc', '#fff', '#555', '#444', { ivory: '#fff2d6', glow: '#ff8a3d*1', glow2: '#ffd06a*.9' }), shroud: own('#ccc', '#fff', '#555', '#444', { cloth: '#56469e', glow: '#c0ff6a*1' }), collar: own('#ccc', '#fff', '#555', '#444', { leather: '#c2313b', glow: '#ffd63d*.8', metal: '#e6ecfa' }), thimble: own('#ccc', '#fff', '#555', '#444', { metal: '#c9d3ee', glow: '#ff6fb0*.9' }),
};
for (const r of ['plate', 'belt', 'wishbone', 'shroud', 'collar', 'thimble']) LOOK['i.' + r] = LOOK[r];

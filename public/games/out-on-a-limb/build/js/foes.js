// The machines that never clocked off. Health and damage are for level 1; battle.js scales them.
import { themeOf } from './level.js';
// mode: how it fights. cost: how much of a room's budget one takes.
export const FOES = {
  clipper: { name: 'Clipper', hp: 17, dmg: 5, speed: 2.9, r: .27, mode: 'rush', range: .95, every: 1, from: 1, cost: 1, pack: [2, 4], note: 'Punches tickets. Also everything else.' },
  sweeper: { name: 'Sweeper', hp: 40, dmg: 10, speed: 2.2, r: .42, mode: 'charge', range: 5, every: 3.2, from: 1, cost: 2, note: 'Takes a run at anything on its clean floor.' },
  signal: { name: 'Signal', hp: 28, dmg: 15, speed: 0, r: .3, mode: 'laser', range: 8.5, every: 3, from: 3, cost: 2, far: true, note: 'Goes red, waits, then means it.' },
  rat: { name: 'Rail Rat', hp: 10, dmg: 3.5, speed: 4, r: .2, mode: 'rush', range: .8, every: .8, from: 6, cost: .7, pack: [4, 7], note: 'Where there is one, there is a timetable of them.' },
  vendor: { name: 'Vendor', hp: 62, dmg: 13, speed: 1.1, r: .48, mode: 'lob', range: 7, every: 2.6, from: 8, cost: 3, far: true, note: 'Exact change only. Returns cans at speed.' },
  guard: { name: 'Platform Guard', hp: 50, dmg: 9, speed: 2.3, r: .36, mode: 'rush', range: 1.15, every: 1.2, block: .55, from: 13, cost: 2.5, note: 'Blocks most of what comes from the front.' },
  busker: { name: 'Busker', hp: 36, dmg: 8, speed: 1.9, r: .36, mode: 'pulse', range: 3.4, every: 3.4, from: 18, cost: 2.5, far: true, note: 'Knows one song. It makes the others faster.' },
  welder: { name: 'Welder', hp: 24, dmg: 4, speed: 2.8, r: .28, mode: 'weld', range: 4, every: .5, from: 24, cost: 2.5, fly: true, far: true, note: 'Repairs its friends. Get rid of it first.' },
  boiler: { name: 'Boiler', hp: 44, dmg: 30, speed: 2.5, r: .4, mode: 'bomb', range: 1.3, every: 9, from: 30, cost: 2, note: 'Under pressure. Stand back.' },
  porter: { name: 'Porter', hp: 140, dmg: 20, speed: 1.5, r: .62, mode: 'slam', range: 1.9, every: 2.8, steady: true, from: 36, cost: 5, splits: ['clipper', 3], note: 'Carries the luggage. The luggage is alive.' },
  eel: { name: 'Live Wire', hp: 38, dmg: 9, speed: 3, r: .28, mode: 'zap', range: 3.2, every: 1.5, wet: true, from: 42, cost: 2.5, note: 'Loves water. Repairs itself in it.' },
  // the foundry, from level 101
  tongs: { theme: 1, name: 'Tongs', hp: 20, dmg: 5.5, speed: 3, r: .29, mode: 'rush', grip: 1.3, range: 1, every: 1.1, from: 101, cost: 1.2, pack: [2, 3], note: 'Has a firm grip on things. Mainly you.' },
  cinder: { theme: 1, name: 'Cinder', hp: 9, dmg: 2.8, speed: 3.9, r: .19, mode: 'rush', burn: .25, ember: true, range: .8, every: .85, from: 101, cost: .7, pack: [4, 6], wet: true, note: 'Left over from something bigger, and cross about it.' },
  barrow: { theme: 1, name: 'Barrow', hp: 44, dmg: 10, speed: 2.3, r: .44, mode: 'charge', spill: true, range: 5, every: 3.4, from: 101, cost: 2.2, note: 'Full of hot coal. No brakes.' },
  bellows: { theme: 1, name: 'Bellows', hp: 34, dmg: 7, speed: 1.9, r: .38, mode: 'blow', range: 3.4, every: 3.2, from: 103, cost: 2, note: 'All lungs, no conversation.' },
  stoker: { theme: 1, name: 'Stoker', hp: 58, dmg: 9, speed: 1.2, r: .46, mode: 'stoke', range: 7, every: 3.6, from: 107, cost: 3, far: true, note: 'Shovels first, looks later.' },
  hook: { theme: 1, name: 'Hook', hp: 40, dmg: 10, speed: .9, r: .4, mode: 'hook', range: 7, every: 3.8, steady: true, from: 112, cost: 2.5, far: true, note: 'Gone fishing. You are the fish.' },
  grinder: { theme: 1, name: 'Grinder', hp: 50, dmg: 12, speed: 1.6, r: .42, mode: 'roll', range: 6.5, every: 4, from: 118, cost: 2.8, note: 'Rolls, bounces off walls, apologises to nobody.' },
  tinsmith: { theme: 1, name: 'Tinsmith', hp: 26, dmg: 4, speed: 2.7, r: .28, mode: 'plate', range: 5, every: 3.2, from: 125, cost: 2.5, fly: true, far: true, first: true, note: 'Plates its friends faster than you can dent them.' },
  anvil: { theme: 1, name: 'Anvil', hp: 74, dmg: 18, speed: 1.5, r: .52, mode: 'anvil', range: 1.9, every: 3.4, hard: .8, steady: true, from: 133, cost: 4, note: 'Hard as anything, until it tips over.' },
  salamander: { theme: 1, name: 'Salamander', hp: 50, dmg: 9, speed: 2.7, r: .36, mode: 'spit', range: 3.3, every: 2.6, from: 141, cost: 2.8, wet: true, note: 'Born in the channel. Heals in it, too.' },
  caster: { theme: 1, name: 'Caster', hp: 66, dmg: 8, speed: .9, r: .5, mode: 'cast', range: 8, every: 6, from: 149, cost: 4, far: true, first: true, note: 'Makes more of them. Start with this one.' },
  slab: { theme: 1, name: 'Slab', hp: 140, dmg: 19, speed: 1.5, r: .56, mode: 'leap', range: 5.5, every: 3.8, steady: true, from: 157, cost: 5, splits: ['cinder', 4], note: 'Still soft in the middle. Jumps anyway.' },
};
export const CHAMPS = { plated: { name: 'Plated', color: '#ffc53d', text: 'Heavy armour' }, charged: { name: 'Charged', color: '#3fe0ff', text: 'Shocks everything when it breaks' }, frantic: { name: 'Frantic', color: '#ff4060', text: 'Much faster' }, leaking: { name: 'Leaking', color: '#ff8a2a', text: 'Leaves burning fuel' } };
const FIRST = ['Gus', 'Mabel', 'Otto', 'Dot', 'Ferris', 'Pearl', 'Clive', 'Nell', 'Bruno', 'Edith', 'Hank', 'Winnie', 'Cyril', 'Maude', 'Stan', 'Ida', 'Lionel', 'Greta', 'Norm', 'Agnes', 'Basil', 'Olive', 'Rex', 'Hilda'];
const TITLE = ['Twice Retired', 'Out of Order', 'No Refunds', 'the Understudy', 'Wet Paint', 'Keep Left', 'Do Not Lean', 'of Platform Nine', 'Unattended', 'Exact Change', 'Not in Service', 'Last Carriage', 'Mind the Doors', 'Lost Property', 'Night Shift', 'Staff Only', 'Delayed Again', 'This Side Up', 'Permit Expired', 'Peak Hours'];
const TITLE2 = ['Still Warm', 'Handle with Tongs', 'the Second Shift', 'of Furnace Three', 'Slightly Singed', 'Hot to the Touch', 'Time and a Half', 'the Loud One', 'No Open Toes', 'Union Rep', 'Recast Twice', 'of the Slag Heap', 'Do Not Quench', 'Solid Throughout', 'the Gaffer', 'Not Yet Set', 'Overfilled', 'Hands Off', 'Red by Noon', 'Scrap Value Only'];
export const miniName = (r, hot = false) => `${r.pick(FIRST)}, ${r.pick(hot ? TITLE2 : TITLE)}`;
/** What a mini boss can do besides swinging its arms. */
export const MOVES = {
  slam: { name: 'Slam', text: 'Hits the ground around it' }, dash: { name: 'Charge', text: 'Runs straight through you' }, barrage: { name: 'Barrage', text: 'Shells several spots at once' }, call: { name: 'Overtime', text: 'Calls in help' }, shell: { name: 'Shutters', text: 'Shrugs off most damage for a while' }, fan: { name: 'Spray', text: 'Fires in every direction' }, quake: { name: 'Three Strikes', text: 'Three blows in a row, each wider' },
  pour: { theme: 1, name: 'Pour', text: 'Spills a line of molten metal' }, pull: { theme: 1, name: 'Magnet', text: 'Drags everyone in, then slams' }, star: { theme: 1, name: 'Sparks fly', text: 'Cuts in eight directions' },
};
export const BOSSES = {
  turnstyle: { name: 'Turnstyle', title: 'Has never let anyone through', hp: 900, r: 1.05 },
  signalfail: { name: 'Signal Failure', title: 'Apologises for the delay', hp: 1000, r: 1.1 },
  undertow: { name: 'Undertow', title: 'The pump that started drinking', hp: 940, r: 1.1 },
  lasttrain: { name: 'The Last Train', title: 'Terminates here', hp: 3600, r: 1.5 },
  stamping: { name: 'Stamping Ground', title: 'Has strong feelings about floors', hp: 960, r: 1.1 },
  ladle: { name: 'Pour Judgement', title: 'Filled to the brim and walking anyway', hp: 940, r: 1.15 },
  magnet: { name: 'Personal Magnetism', title: 'Everyone comes round eventually', hp: 850, r: 1.1 },
  works: { name: 'The Works', title: 'Got up one night and never sat down', hp: 3600, r: 1.75 },
};
export const mainBoss = (level) => (themeOf(level) ? ['stamping', 'ladle', 'magnet'][Math.floor((level - 1) % 100 / 10) % 3] : ['turnstyle', 'signalfail', 'undertow'][(Math.floor((level - 1) / 10)) % 3]);
/** The one at the end of each hundred levels. */
export const megaBoss = (level) => (themeOf(level) ? 'works' : 'lasttrain');

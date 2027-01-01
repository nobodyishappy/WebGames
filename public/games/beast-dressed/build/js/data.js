// Who is in the game, what walks out of the gates, and where.
export const WHO = {
  dollop: { name: 'Dollop', bill: 'The Devouring Tide', truth: 'A custard. It wobbled over and said sorry.', trait: 'Sticky', traitText: 'Whatever it hits walks slower.', hp: 150, atk: 10, every: 1.1, reach: 1.25, armour: 1, block: 2, kind: 'melee', slow: .3, cost: 12, color: '#ffd35c' },
  nib: { name: 'Nib', bill: 'Warlord of a Thousand Knives', truth: 'A goblin. The knives are at his other job.', trait: 'Light fingers', traitText: 'Takes an extra spark from half its kills.', hp: 95, atk: 12, every: .75, reach: 1.25, armour: 0, block: 1, kind: 'melee', purse: .5, cost: 10, color: '#8ed45c' },
  pilot: { name: 'Pilot', bill: 'The Flame That Ate the Sun', truth: 'A pilot light. Please don’t sneeze.', trait: 'Warm', traitText: 'Sets things on fire. They burn for three seconds.', hp: 65, atk: 9, every: 1, reach: 2.3, armour: 0, block: 1, kind: 'shot', missile: 'ember', burn: .5, cost: 14, color: '#3fa4ff' },
  rex: { name: 'Rex', bill: 'Tyrant of the Old World', truth: 'A chicken. Was a chicken.', trait: 'Used to it', traitText: 'The first time it falls, it gets back up.', hp: 110, atk: 17, every: 1, reach: 1.3, armour: 1, block: 1, kind: 'melee', again: 1, cost: 12, color: '#f0e6cb' },
  boulder: { name: 'Boulder', bill: 'The Mountain That Walks', truth: 'A pebble. He would rather not walk.', trait: 'Hard to hug', traitText: 'Anything that hits it gets hurt back.', hp: 270, atk: 12, every: 1.5, reach: 1.2, armour: 4, block: 3, kind: 'melee', thorns: .5, cost: 18, color: '#a2abc6' },
  morel: { name: 'Morel', bill: 'Mother of Plagues', truth: 'A mushroom with a cold.', trait: 'Morel support', traitText: 'Friends within two tiles slowly heal.', hp: 90, atk: 8, every: 1.1, reach: 2.4, armour: 0, block: 1, kind: 'shot', missile: 'spore', mend: 3, cost: 16, color: '#f0557f' },
  gawk: { name: 'Gawk', bill: 'The Eye That Sees All', truth: 'It saw you. That is about it.', trait: 'Good eye', traitText: 'Sees far, and hits flyers twice as hard.', hp: 75, atk: 20, every: 1.4, reach: 3.1, armour: 0, block: 1, kind: 'bolt', anti: 2, cost: 18, color: '#9068f2' },
};
export const ORDER = Object.keys(WHO);

// What a relic turns its wearer into. Every monster has one relic that makes it what it was billed as.
export const FORMS = {
  plate: { kind: 'melee', targets: 3, reach: .2, hp: 2.3, atk: 1.6, armour: 6, block: 2, every: 1, job: 'Knight', does: 'Holds more of them, takes less damage.', skill: 'Hold the Line', skillText: 'Knocks everyone back, then can’t be hurt for six seconds.', need: 20 },
  thimble: { kind: 'shot', missile: 'thread', reach: .6, hp: 1.6, atk: 1.6, every: .9, slow: .4, tall: 1, job: 'Weaver', does: 'Every hit slows.', skill: 'Tie Them Up', skillText: 'Webs everything in reach for four seconds.', need: 18 },
  collar: { kind: 'melee', targets: 2, reach: .55, hp: 1.7, atk: 1.35, every: .55, job: 'Hunter', does: 'Hits almost twice as often.', skill: 'Off the Lead', skillText: 'Leaps at ten enemies, one after another.', need: 16 },
  belt: { kind: 'slam', reach: .35, splash: .85, hp: 2.7, atk: 2.1, every: 1.25, armour: 2, block: 2, tall: 1, job: 'Giant', does: 'Every blow lands on a whole crowd.', skill: 'Mind Your Feet', skillText: 'Shakes the street. Hurts and stuns everything close.', need: 20 },
  shroud: { kind: 'melee', targets: 4, reach: .7, hp: 1.5, atk: 2, every: 1, ghost: 1, reap: .18, tall: 1, job: 'Reaper', does: 'Enemies walk right through it. The weak ones don’t come out.', skill: 'Last Orders', skillText: 'One great swing at everyone in reach. Ends the weak.', need: 18 },
  wishbone: { kind: 'breath', reach: 1.1, hp: 1.9, atk: 1.7, every: 1.1, burn: .6, tall: 1, job: 'Dragon', does: 'Breathes fire through a whole line.', skill: 'Cleared for Take-off', skillText: 'Flies the length of the road and sets it alight.', need: 24 },
};
export const RELICS = Object.keys(FORMS);
export const TRUE = { dollop: 'belt', nib: 'plate', rex: 'wishbone', pilot: 'wishbone', boulder: 'belt', morel: 'shroud', gawk: 'thimble' };
export const NAMES = {
  dollop: { plate: 'Sir Custard the Firm', thimble: 'Caramel Spinner', collar: 'Sticky Toffee Paws', shroud: 'Just Desserts', wishbone: 'Crème Brûlée' },
  nib: { thimble: 'All Thumbs', collar: 'Bad Dog', belt: 'Big Nib', shroud: 'Pickpocket of Souls', wishbone: 'Goblin Mode' },
  rex: { plate: 'The Free-Range Knight', thimble: 'Eight Drumsticks', collar: 'Good Boy, Bad Bones', belt: 'Heavy Poultry', shroud: 'Coop de Grâce' },
  pilot: { plate: 'Knight Light', thimble: 'Fire Hazard', collar: 'Hot Dog', belt: 'Central Heating', shroud: 'Burnout' },
  boulder: { plate: 'Stonewall', thimble: 'Rock Crawler', collar: 'Pet Rock', shroud: 'Rest in Pieces', wishbone: 'Rockfall' },
  morel: { plate: 'The Morel High Ground', thimble: 'Webcap', collar: 'Truffle Hound', belt: 'Not Mushroom in Here', wishbone: 'Spore Loser' },
  gawk: { plate: 'Sir Veillance', collar: 'Watchdog', belt: 'Big Brother', shroud: 'Last Look', wishbone: 'Eye in the Sky' },
};
for (const w of ORDER) NAMES[w][TRUE[w]] = WHO[w].bill;
export const formName = (who, body) => NAMES[who][body] ?? WHO[who].name;

// size is for drawing; weight is how much of a monster's hold it takes up; bite is how many bulbs it costs
export const FOES = {
  scuttle: { name: 'Scuttle', hp: 30, atk: 5, every: 1, speed: .95, pay: 1, bite: 1, size: .62, weight: 1 },
  slouch: { name: 'Slouch', hp: 85, atk: 10, every: 1.2, speed: .62, pay: 2, bite: 1, size: .88, weight: 1 },
  nipper: { name: 'Nipper', hp: 52, atk: 8, every: .7, speed: 1.55, pay: 2, bite: 1, size: .82, weight: 1 },
  shellback: { name: 'Shellback', hp: 150, armour: 8, atk: 13, every: 1.6, speed: .44, pay: 4, bite: 1, size: .82, weight: 2 },
  flit: { name: 'Flit', hp: 48, atk: 0, every: 1, speed: .78, pay: 2, bite: 1, size: .85, weight: 1, fly: 1 },
  gob: { name: 'Gob', hp: 95, atk: 15, every: 2.2, speed: .5, pay: 3, bite: 1, size: .78, weight: 1, spit: 2.3 },
  hexer: { name: 'Hexer', hp: 140, atk: 8, every: 1.6, speed: .48, pay: 5, bite: 1, size: .92, weight: 1, heal: .09 },
  slip: { name: 'Slip', hp: 78, atk: 0, every: 1, speed: .7, pay: 3, bite: 1, size: .85, weight: 1, slip: 1 },
  clot: { name: 'Clot', hp: 210, atk: 14, every: 1.5, speed: .46, pay: 3, bite: 2, size: .95, weight: 2, split: 3 },
  lug: { name: 'Lug', hp: 560, atk: 34, every: 2, speed: .36, pay: 9, bite: 2, size: 1.02, weight: 2 },
  'boss.plate': { boss: 'plate', name: 'The Tin Baron', hp: 640, armour: 4, atk: 24, every: 1.7, speed: .32, pay: 25, bite: 6, size: 1.02, weight: 1, act: 'stun', each: 8 },
  'boss.thimble': { boss: 'thimble', name: 'Auntie Eight', hp: 600, atk: 20, every: 1.2, speed: .36, pay: 30, bite: 6, size: 1.05, weight: 1, act: 'web', each: 7 },
  'boss.collar': { boss: 'collar', name: 'Old Howl', hp: 830, atk: 20, every: .8, speed: .52, pay: 35, bite: 6, size: 1.1, weight: 1, act: 'howl', each: 8 },
  'boss.belt': { boss: 'belt', name: 'The Foreman', hp: 1300, armour: 3, atk: 44, every: 2.1, speed: .26, pay: 40, bite: 6, size: 1.12, weight: 1, act: 'quake', each: 8 },
  'boss.shroud': { boss: 'shroud', name: 'The Understudy', hp: 1060, atk: 32, every: 1.4, speed: .36, pay: 45, bite: 6, size: 1.05, weight: 1, act: 'fade', each: 9 },
  'boss.wishbone': { boss: 'wishbone', name: 'The Wyrm', hp: 1750, armour: 4, atk: 38, every: 1.7, speed: .25, pay: 60, bite: 6, size: 1.15, weight: 1, act: 'fire', each: 7 },
};
// maps: # road, S and Z gates, L the lamp, . free ground, letters are things in the way (see js/places.js)
// waves: 'kind*how many@seconds apart+start' , '/' before a group sends it from the second gate. loot is what each wave leaves behind.
export const STAGES = [
  { id: 'street', name: 'Corner Shop Street', note: 'Open all hours. Lately that includes the gate.', power: 1.3, bite: 1, start: 34, hot: '#ff3d6b', joins: ['rex'],
    map: ['t.....v..m..t', 'S####........', '....#...####.', '.p..#...#..#.', '....#...#..#.', '..b.#####..#.', '.......c...#L', 't...m...t....'],
    waves: ['scuttle*6@1.5', 'scuttle*9@1.0', 'scuttle*5@.9 slouch*3@2.2+4', 'scuttle*4@1.2 boss.plate*1@1+5', 'scuttle*12@.5 slouch*5@1.8+3', 'scuttle*16@.45 slouch*7@1.5+4 shellback*2@4+9'], loot: ['cone', 'fork', 'box', 'plate', 'towel', 'slingshot'] },
  { id: 'subway', name: 'Platform Nine-ish', note: 'The next train is not a train.', power: 2.4, bite: 1.3, start: 40, hot: '#ff8a2b', joins: ['boulder'],
    map: ['x....v...m..x', '..##########S', '..#..........', '..#..p....p..', '..#########..', '..........#..', 'L##########..', '...m.....b...'],
    waves: ['scuttle*10@.8', 'slouch*6@1.5 flit*3@2+5', 'nipper*8@1.0', 'shellback*3@3 scuttle*10@.6+3', 'scuttle*6@1 boss.thimble*1@1+5', 'flit*8@1.0 nipper*8@.9+4', 'slouch*12@.9 shellback*4@2.5+4 scuttle*16@.4+8'], loot: ['pot', 'stopsign', 'specs', 'stapler', 'thimble', 'satchel', 'horns'] },
  { id: 'park', name: 'The Dog Park', note: 'Leads at all times. Both gates are open.', power: 3.7, bite: 1.65, start: 46, hot: '#b04dff', joins: ['morel'],
    map: ['t..t.....t..t', 'S####....f...', '....#.....t..', '.t..######...', '....#....#...', '..b.#.p..#.t.', 'Z####....###L', '...t...t.....'],
    waves: ['nipper*7@1.1 /scuttle*8@.9+2', 'gob*4@2.4 slouch*6@1.4+2', 'flit*7@1.2 /flit*6@1.3+3', 'clot*3@3.5 /nipper*8@.9+3', 'nipper*6@1 boss.collar*1@1+5', 'slouch*9@1 /gob*5@2+2 shellback*4@2.4+5', 'nipper*16@.55 /clot*4@3+2 flit*6@1.2+6'], loot: ['umbrella', 'duck', 'lolly', 'fox', 'collar', 'paperwings', 'rod'] },
  { id: 'site', name: 'Site Office', note: 'Hard hats must be worn. He insists.', power: 5.9, bite: 2.05, start: 50, hot: '#ffb02e', joins: ['gawk'],
    map: ['......S......', '.g....#....g.', '..#####......', '..#..........', '..#..######..', '..#..#....#..', '..####.r..#..', '..........L..'],
    waves: ['slouch*12@.8', 'lug*2@6 scuttle*14@.5+2', 'hexer*2@5 slouch*9@1+1 gob*4@2+4', 'slip*8@1.3 nipper*8@.9+5', 'lug*2@5 flit*8@1+3', 'slouch*6@1.2 boss.belt*1@1+5', 'clot*5@2.2 hexer*3@3+3 shellback*5@2+5', 'lug*5@3 scuttle*28@.3+4 gob*5@1.8+8'], loot: ['horns', 'wizhat', 'stopsign', 'bell', 'satchel', 'belt', 'halo', 'rod'] },
  { id: 'yard', name: 'The Old Theatre Yard', note: 'The understudy has been waiting a very long time.', power: 10.2, bite: 2.6, start: 54, hot: '#39e0a0', joins: [],
    map: ['x..x.....x...', '.........###Z', 'S######..#...', '......####...', '.x....#...x..', '..#####......', '..#...x......', '..########L..'],
    waves: ['slip*8@1.2 /slouch*10@.9+1', 'hexer*3@3 /nipper*12@.7+2 gob*5@1.6+4', 'flit*10@.8 /flit*10@.8+2', 'lug*3@4 /clot*5@2+2', 'slip*10@.8 /slip*8@1+2 hexer*3@3+4', 'slouch*8@1 boss.shroud*1@1+5', 'shellback*8@1.5 /gob*8@1.2+2 nipper*12@.6+8', 'lug*5@2.5 /slip*14@.7+2 hexer*4@3+5 scuttle*24@.3+10'], loot: ['fox', 'bow', 'duck', 'halo', 'bell', 'shroud', 'lolly', 'bigsword'] },
  { id: 'roof', name: 'Broadcast Roof', note: 'Every gate in the city points up here.', power: 12.8, bite: 3.2, start: 60, hot: '#ff2d55', joins: [],
    map: ['S####...####Z', '....#...#....', '.####...####.', '.#.........#.', '.#...a.a...#.', '.###########.', '......#......', '......L......'],
    waves: ['nipper*10@.8 /nipper*10@.8+2', 'lug*3@4 /hexer*3@3+2 gob*8@1.2+4', 'flit*14@.6 /slip*12@.8+2', 'clot*6@1.8 /clot*6@1.8+1', 'shellback*8@1.4 /lug*4@3+2 hexer*4@2.5+4', 'slip*14@.6 /flit*14@.6+2 gob*8@1.2+6', 'nipper*10@.8 boss.wishbone*1@1+5', 'lug*6@2.2 /slouch*24@.45+1 hexer*4@3+4', 'lug*6@2 /lug*6@2+1 slip*16@.5+6 scuttle*40@.2+10 flit*12@.7+12'], loot: ['umbrella', 'crown', 'bow', 'stapler', 'paperwings', 'wizhat', 'wishbone', 'bigsword', 'crown'] },
];
export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
/** The night shift never ends; it only gets worse. */
export function nightWave(n) {
  const r = ((n * 9301 + 49297) % 233280) / 233280, two = n > 3, pick = ['scuttle', 'slouch', 'nipper', 'flit', 'gob', 'shellback', 'slip', 'clot', 'hexer', 'lug'], open = Math.min(pick.length, 2 + Math.floor(n * .7)), g = [], bosses = ['boss.plate', 'boss.thimble', 'boss.collar', 'boss.belt', 'boss.shroud', 'boss.wishbone'], cost = { scuttle: 1, slouch: 2, nipper: 2, flit: 2, gob: 3, shellback: 4, slip: 3, clot: 4, hexer: 5, lug: 9 }; let left = 8 + n * 2.6;
  for (let i = 0; i < 3 && left > 2; i++) { const k = pick[Math.floor((r * 997 * (i + 1) + n * 3 + i * 5) % open)], c = Math.max(1, Math.min(26, Math.round(left * (i === 2 ? 1 : .5) / cost[k]))); left -= c * cost[k]; g.push(`${two && i % 2 ? '/' : ''}${k}*${c}@${(Math.max(.25, 1.2 * cost[k] ** .5 - n * .02)).toFixed(2)}+${i * 3}`); }
  if (n % 5 === 0) g.push(`${bosses[(n / 5 - 1) % 6]}*1@1+5`); return g.join(' ');
}
export const readWave = (s) => s.split(' ').map((g) => { const m = g.match(/^(\/?)([\w.]+)\*(\d+)@([\d.]+)(?:\+([\d.]+))?$/); if (!m) throw new Error('bad wave ' + g); return { gate: m[1] ? 1 : 0, kind: m[2], n: +m[3], gap: +m[4], at: +(m[5] ?? 0) }; });

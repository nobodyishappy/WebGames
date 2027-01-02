// Every item, recipe, building, technology, world and raider, with their numbers. No logic.
// Items travel as small numbers: I.ironPlate is its number, ITEMS[number] the rest.
const list = [
  // key, name, colour, second colour, picture
  ['ironOre', 'Iron ore', '#7f93a8', '#56677c', 'ore'], ['copperOre', 'Copper ore', '#d9834a', '#a3552a', 'ore'], ['stone', 'Stone', '#b9ab94', '#8d806b', 'ore'], ['coal', 'Coal', '#3d4250', '#232733', 'ore'],
  ['siliconOre', 'Silicon ore', '#8f84b8', '#665b91', 'ore'], ['titaniumOre', 'Titanium ore', '#5fa79b', '#3b7a70', 'ore'], ['methaneIce', 'Methane ice', '#b9ecf7', '#7cc7e0', 'crystal'], ['prism', 'Prism crystal', '#f59be0', '#9a7bff', 'crystal'],
  ['oil', 'Oil', '#4a3a52', '#2a2032', 'drop'], ['water', 'Water', '#4aa8e8', '#2c7cc4', 'drop'], ['hydrogen', 'Hydrogen', '#f0f3ff', '#8fb4ff', 'can'], ['deuterium', 'Deuterium', '#d6c6ff', '#8f6bff', 'can'],
  ['ironPlate', 'Iron plate', '#b4c4d4', '#8797a9', 'plate'], ['copperPlate', 'Copper plate', '#f0a060', '#c9713a', 'plate'], ['glass', 'Glass', '#c9f2ec', '#8fd6d2', 'pane'], ['graphite', 'Graphite', '#565d70', '#363c4c', 'plate'],
  ['steel', 'Steel', '#dfe8f2', '#9fb0c6', 'bar'], ['silicon', 'Silicon', '#b3a6ec', '#7f70c9', 'wafer'], ['titanium', 'Titanium', '#8fd6c6', '#57a795', 'plate'], ['alloy', 'Alloy', '#c4f0e0', '#57b59c', 'bar'],
  ['gear', 'Gear', '#c3ccd8', '#8d99aa', 'gear'], ['coil', 'Coil', '#f0a060', '#5c6678', 'coil'], ['circuit', 'Circuit', '#58c27d', '#2d7f4d', 'board'], ['motor', 'Motor', '#ffcf5a', '#6b7688', 'motor'],
  ['processor', 'Processor', '#6f8cff', '#33438f', 'board'], ['lens', 'Lens', '#aef0ff', '#4fb6e0', 'lens'], ['fuel', 'Fuel', '#ffb02e', '#c0661a', 'can'], ['plastic', 'Plastic', '#fff1dc', '#e0c39a', 'bar'],
  ['graphene', 'Graphene', '#7fe0c0', '#2f6f66', 'mesh'], ['nanotube', 'Nanotube', '#8fa6c9', '#3a4a66', 'tube'],
  ['sail', 'Solar sail', '#ffd76a', '#ff9d2e', 'sail'], ['lattice', 'Lattice', '#dfe8ff', '#7f9bd9', 'mesh'], ['spherePart', 'Sphere part', '#ffe9a8', '#c9963a', 'part'], ['chip', 'Quantum chip', '#e59bff', '#7a3fc4', 'board'], ['fuelRod', 'Fuel rod', '#b08fff', '#5a3fc0', 'tube'], ['rocket', 'Rocket', '#ffffff', '#ff7a4a', 'rocket'],
  ['slug', 'Slugs', '#ffcc66', '#a87a2e', 'slug'], ['shell', 'Shells', '#ff8a5a', '#7a3a2a', 'slug'], ['missile', 'Missiles', '#ff5a6e', '#e8ecf6', 'rocket'],
  ['blue', 'Blue pack', '#4aa3ff', '#1f5fd0', 'pack'], ['red', 'Red pack', '#ff5d5d', '#c02a3a', 'pack'], ['yellow', 'Yellow pack', '#ffd23e', '#d08a10', 'pack'], ['purple', 'Purple pack', '#b673ff', '#6f2fd0', 'pack'], ['white', 'White pack', '#ffffff', '#b9c9ff', 'pack'],
  ['photon', 'Photon', '#fff6b0', '#ffb84a', 'photon'], ['dust', 'Wing dust', '#8ff0ff', '#c48fff', 'dust'],
];
export const ITEMS = [null], I = {};
for (const [key, name, col, col2, pic] of list) { I[key] = ITEMS.length; ITEMS.push({ key, name, col, col2, pic, i: ITEMS.length }); }
export const PACKS = ['blue', 'red', 'yellow', 'purple', 'white'].map((k) => I[k]);
export const FUELS = { [I.coal]: 8, [I.fuel]: 12, [I.hydrogen]: 8, [I.graphite]: 10 }; // megajoules

// Recipes: what comes out, seconds, where, what goes in
const rec = [
  ['ironPlate', { ironPlate: 1 }, 4, 'smelter', { ironOre: 1 }], ['copperPlate', { copperPlate: 1 }, 4, 'smelter', { copperOre: 1 }], ['glass', { glass: 1 }, 8, 'smelter', { stone: 2 }], ['graphite', { graphite: 1 }, 8, 'smelter', { coal: 2 }],
  ['steel', { steel: 1 }, 12, 'smelter', { ironPlate: 3 }], ['silicon', { silicon: 1 }, 8, 'smelter', { siliconOre: 2 }], ['titanium', { titanium: 1 }, 8, 'smelter', { titaniumOre: 2 }], ['alloy', { alloy: 1 }, 16, 'smelter', { titanium: 2, steel: 1 }],
  ['gear', { gear: 1 }, 4, 'assembler', { ironPlate: 1 }], ['coil', { coil: 2 }, 4, 'assembler', { ironPlate: 1, copperPlate: 2 }], ['circuit', { circuit: 2 }, 4, 'assembler', { ironPlate: 2, copperPlate: 1 }], ['motor', { motor: 1 }, 8, 'assembler', { ironPlate: 2, gear: 1, coil: 1 }],
  ['processor', { processor: 1 }, 12, 'assembler', { circuit: 2, silicon: 2 }], ['lens', { lens: 1 }, 12, 'assembler', { glass: 2, circuit: 1 }],
  ['fuel', { fuel: 2, hydrogen: 1 }, 16, 'chem', { oil: 2 }], ['plastic', { plastic: 1 }, 12, 'chem', { fuel: 2, graphite: 1 }], ['graphene', { graphene: 2 }, 12, 'chem', { graphite: 3, water: 1 }], ['iceGraphene', { graphene: 2, hydrogen: 1 }, 8, 'chem', { methaneIce: 2 }], ['nanotube', { nanotube: 2 }, 16, 'chem', { graphene: 3, titanium: 1 }],
  ['sail', { sail: 2 }, 16, 'assembler', { graphene: 1, lens: 1 }], ['lattice', { lattice: 1 }, 24, 'assembler', { nanotube: 4, alloy: 1, silicon: 1 }], ['spherePart', { spherePart: 1 }, 32, 'assembler', { lattice: 3, sail: 3, processor: 3 }], ['chip', { chip: 1 }, 24, 'assembler', { processor: 2, prism: 2 }],
  ['fuelRod', { fuelRod: 2 }, 24, 'assembler', { alloy: 1, deuterium: 10 }], ['rocket', { rocket: 1 }, 24, 'assembler', { spherePart: 2, chip: 1, fuelRod: 2 }],
  ['slug', { slug: 4 }, 4, 'assembler', { ironPlate: 1, copperPlate: 1 }], ['shell', { shell: 2 }, 8, 'assembler', { steel: 1, coal: 2 }], ['missile', { missile: 1 }, 12, 'assembler', { motor: 1, circuit: 1, fuel: 2 }],
  ['blue', { blue: 1 }, 12, 'lab', { coil: 1, circuit: 1 }], ['red', { red: 1 }, 24, 'lab', { graphite: 2, hydrogen: 2 }], ['yellow', { yellow: 1 }, 32, 'lab', { alloy: 1, plastic: 2 }], ['purple', { purple: 1 }, 40, 'lab', { processor: 2, nanotube: 1 }], ['white', { white: 1 }, 48, 'lab', { blue: 1, red: 1, yellow: 1, purple: 1, photon: 1 }],
];
const pairs = (o) => Object.entries(o).map(([k, n]) => [I[k], n]);
export const RECIPES = {};
for (const [id, out, sec, at, inn] of rec) RECIPES[id] = { id, out: pairs(out), sec, at, in: pairs(inn), name: ITEMS[I[id]]?.name ?? 'Graphene from ice' };
/** The usual recipe for an item (ice graphene is the other way to make graphene). */
export const MAKES = {}; for (const r of Object.values(RECIPES)) for (const [i] of r.out) MAKES[i] ??= r;
MAKES[I.hydrogen] = null;

// Buildings. s: size in cells. mw: power used when working. gen: power made. hp. lt: how bright it looks to a moth.
const B = (name, tab, s, cost, o = {}) => ({ name, tab, s, cost: pairs(cost), hp: 100 * s * s ** .5, mw: 0, lt: 0, ...o });
export const BUILD = {
  miner: B('Miner', 'make', 3, { ironPlate: 6, gear: 3, circuit: 2 }, { mw: .15, lt: 4, text: 'Digs up the ore it stands on. Output leaves at the front.' }),
  smelter: B('Smelter', 'make', 3, { ironPlate: 6, stone: 4, circuit: 2 }, { mw: .25, lt: 10, text: 'Melts ore into plates, glass, graphite and alloys.' }),
  assembler: B('Assembler', 'make', 3, { ironPlate: 6, gear: 4, circuit: 3 }, { mw: .2, lt: 6, text: 'Puts parts together.' }),
  lab: B('Lab', 'make', 3, { ironPlate: 6, glass: 4, coil: 4, circuit: 4 }, { mw: .25, lt: 8, text: 'Makes research packs, or uses them up to research.' }),
  well: B('Oil well', 'make', 3, { steel: 6, gear: 6, circuit: 4 }, { mw: .3, lt: 5, text: 'Stands on an oil seep. Output leaves at the front.' }),
  pump: B('Water pump', 'make', 1, { ironPlate: 4, gear: 2, circuit: 1 }, { mw: .1, lt: 2, text: 'Stands on the shore, next to water. Output leaves at the front.' }),
  chem: B('Chemical plant', 'make', 3, { steel: 4, stone: 4, glass: 4, circuit: 4 }, { mw: .3, lt: 9, text: 'Oil, plastic, graphene and nanotubes.' }),
  belt1: B('Belt', 'move', 1, { ironPlate: 1 }, { hp: 40, tier: 1, text: '6 items a second. Drag to lay a line.' }),
  arm: B('Arm', 'move', 1, { ironPlate: 1, gear: 1, circuit: 1 }, { hp: 50, mw: .01, reach: 1, cyc: 1, text: 'Lifts items from the cell behind it to the cell in front.' }),
  longArm: B('Long arm', 'move', 1, { ironPlate: 2, gear: 1, circuit: 1 }, { hp: 50, mw: .01, reach: 2, cyc: 1, text: 'Reaches two cells each way, over a belt or a machine edge.' }),
  quickArm: B('Quick arm', 'move', 1, { ironPlate: 1, motor: 1, circuit: 1 }, { hp: 50, mw: .02, reach: 1, cyc: .36, text: 'Like an arm, nearly three times as fast.' }),
  splitter: B('Splitter', 'move', 1, { ironPlate: 4, gear: 2, circuit: 1 }, { hp: 60, text: 'Shares items between the belts that leave it. Set a filter to sort one item out to the front.' }),
  tunnel: B('Tunnel', 'move', 1, { ironPlate: 4 }, { hp: 60, text: 'Takes a belt underneath others, up to 6 cells. Drag from the way in to the way out.' }),
  crate: B('Crate', 'move', 1, { ironPlate: 6 }, { text: 'Holds 600 items. Your robot builds with what is in it, so end a line in one. A belt that starts at a crate empties it.' }),
  belt2: B('Fast belt', 'move', 1, { ironPlate: 1, gear: 1 }, { hp: 50, tier: 2, text: '10 items a second.' }),
  belt3: B('Express belt', 'move', 1, { steel: 1, gear: 1 }, { hp: 60, tier: 3, text: '15 items a second.' }),
  pole: B('Power pole', 'power', 1, { ironPlate: 1, copperPlate: 2 }, { hp: 50, lt: 1, sup: 5, link: 10, text: 'Gives power to everything within 5 cells. Links to poles within 10.' }),
  wind: B('Wind turbine', 'power', 3, { ironPlate: 6, gear: 2, coil: 3 }, { gen: .4, lt: 1, text: 'Power from the wind, if the world has any.' }),
  burner: B('Burner', 'power', 3, { ironPlate: 8, stone: 6, coil: 4 }, { gen: 2, lt: 16, text: 'Burns coal, graphite, fuel or hydrogen. Only burns what is needed.' }),
  solar: B('Solar panel', 'power', 3, { copperPlate: 6, glass: 6, circuit: 4 }, { gen: .6, lt: 1, text: 'Power while the sun is up.' }),
  battery: B('Battery', 'power', 1, { ironPlate: 6, copperPlate: 8, graphite: 4 }, { lt: 3, store: 60, text: 'Saves spare power for later.' }),
  mast: B('Mast', 'power', 1, { steel: 4, copperPlate: 6, coil: 2 }, { hp: 120, lt: 2, sup: 4, link: 26, text: 'Carries power a long way.' }),
  vent: B('Heat plant', 'power', 3, { steel: 10, motor: 6, copperPlate: 10 }, { gen: 5, lt: 12, text: 'Free power, but only on a heat vent.' }),
  receiver: B('Receiver', 'power', 3, { alloy: 8, processor: 8, lens: 10, steel: 10 }, { gen: 6, lt: 18, text: 'Takes power from the sphere while the sun is up. Can make photons instead.' }),
  hub: B('Drone hub', 'freight', 3, { steel: 10, motor: 6, circuit: 20 }, { mw: .4, lt: 10, text: 'Ten drones carry four kinds of item between hubs on this world.' }),
  port: B('Freight port', 'freight', 5, { alloy: 20, processor: 20, motor: 10, steel: 20 }, { mw: .8, lt: 25, text: 'Ships carry five kinds of item between worlds, and trade with the hubs here.' }),
  gun: B('Gun', 'guard', 1, { ironPlate: 6, gear: 4, circuit: 2 }, { hp: 250, lt: 2, range: 11, ammo: 'slug', shots: 12, dmg: 10, cd: .2, text: 'Quick and cheap. Needs slugs.' }),
  wall: B('Wall', 'guard', 1, { ironPlate: 2, stone: 2 }, { hp: 700, text: 'Holds up anything that walks.' }),
  lamp: B('Decoy lamp', 'guard', 1, { ironPlate: 4, glass: 4, coil: 4 }, { hp: 350, mw: .1, lt: 90, text: 'So bright that moths go for it first. Put it where the guns are.' }),
  mortar: B('Mortar', 'guard', 3, { steel: 8, gear: 8, motor: 2 }, { lt: 3, range: 21, min: 4, ammo: 'shell', shots: 2, dmg: 70, cd: 2, blast: 3.2, ground: 1, text: 'Lobs shells into crowds on the ground. Needs shells.' }),
  repair: B('Repair post', 'guard', 3, { steel: 6, motor: 4, circuit: 10 }, { mw: .15, lt: 4, range: 16, text: 'Mends and rebuilds everything within 16 cells.' }),
  arc: B('Arc tower', 'guard', 1, { steel: 8, coil: 12, processor: 4 }, { hp: 300, mw: 1, lt: 8, range: 10, dmg: 26, cd: .5, text: 'Lightning. No ammunition, and the best thing against flyers.' }),
  rack: B('Missile rack', 'guard', 3, { steel: 12, motor: 6, processor: 6 }, { mw: .3, lt: 5, range: 42, ammo: 'missile', shots: 1, dmg: 300, cd: 2.5, blast: 2.5, text: 'Very long range. Also shoots at thieves in orbit.' }),
  shield: B('Shield dome', 'guard', 3, { alloy: 10, processor: 12, coil: 20 }, { mw: 1.5, lt: 20, range: 11, pool: 1500, text: 'Soaks up damage to everything within 11 cells.' }),
  cannon: B('Sail cannon', 'sphere', 3, { steel: 12, motor: 8, processor: 6, alloy: 6 }, { mw: .5, lt: 20, text: 'Fires solar sails into orbit around the sun, by day.' }),
  pad: B('Rocket pad', 'sphere', 5, { alloy: 30, processor: 20, steel: 40, stone: 40 }, { mw: 1, lt: 30, text: 'Launches rockets that build the frame of the sphere.' }),
};
for (const [k, b] of Object.entries(BUILD)) b.id = k;
export const TABS = [['make', 'Make'], ['move', 'Move'], ['power', 'Power'], ['freight', 'Freight'], ['guard', 'Guard'], ['sphere', 'Sphere']];
export const SCOOP = pairs({ alloy: 15, processor: 10, motor: 10, glass: 10 });
export const BELT_TICKS = [0, 5, 3, 2]; // steps of 1/30 s for an item to move half a cell

// Research. cost: packs of each colour named, all the same number. gives: buildings and recipes opened. up: numbers changed.
const T = (id, name, n, packs, req, o) => ({ id, name, n, packs: [...packs].map((c) => ({ b: I.blue, r: I.red, y: I.yellow, p: I.purple, w: I.white })[c]), req, tier: packs.length, gives: [], up: {}, ...o });
export const TECHS = [
  T('coalPower', 'Coal power', 10, 'b', [], { gives: ['burner'], text: 'A burner makes five times what a turbine does.' }),
  T('sorting', 'Splitters and tunnels', 10, 'b', [], { gives: ['splitter', 'tunnel', 'longArm'], text: 'Share, sort and cross your belts.' }),
  T('guns', 'Guns', 15, 'b', [], { gives: ['gun', 'wall', 'slug'], text: 'They will come. Be ready.' }),
  T('steel', 'Steel', 15, 'b', [], { gives: ['steel'], text: 'Three iron plates, melted once more.' }),
  T('oil', 'Oil', 25, 'b', ['steel'], { gives: ['well', 'chem', 'pump', 'fuel'], text: 'Fuel and hydrogen. Hydrogen goes into red packs.' }),
  T('crew1', 'Bigger crew', 20, 'b', ['sorting'], { up: { crew: 2 }, text: 'Your drones build twice as fast, and reach further.' }),
  T('lamp', 'Decoy lamps', 25, 'b', ['guns'], { gives: ['lamp'], text: 'Choose where the fight happens.' }),
  T('belt2', 'Fast belts', 30, 'b', ['sorting'], { gives: ['belt2', 'quickArm'], text: 'Faster belts and arms.' }),
  T('solar', 'Solar panels', 30, 'b', ['coalPower'], { gives: ['solar', 'battery'], text: 'Quiet power by day, batteries by night.' }),
  T('flight', 'Space flight', 40, 'br', ['oil'], { up: { fly: 1 }, text: 'Your robot can leave the planet. Titanium and silicon are out there.' }),
  T('hub', 'Drone hubs', 40, 'br', ['oil', 'sorting'], { gives: ['hub'], text: 'Drones carry goods, so belts do not have to.' }),
  T('plastics', 'Plastics', 30, 'br', ['oil'], { gives: ['plastic', 'graphene'], text: 'Plastic and graphene, out of oil and coal.' }),
  T('titanium', 'Titanium', 30, 'br', ['flight'], { gives: ['titanium', 'alloy'], text: 'Alloy, and with it yellow packs.' }),
  T('processors', 'Processors', 40, 'br', ['flight'], { gives: ['silicon', 'processor'], text: 'Silicon becomes brains.' }),
  T('mortar', 'Mortars', 40, 'br', ['guns', 'steel'], { gives: ['mortar', 'shell'], text: 'For crowds.' }),
  T('repair', 'Repair posts', 30, 'br', ['guns'], { gives: ['repair'], text: 'Puts things right while you are away.' }),
  T('mining1', 'Better drills', 40, 'br', ['oil'], { up: { mine: .25 }, text: 'Miners and wells are 25% faster.' }),
  T('speed1', 'Faster machines', 60, 'br', ['oil'], { up: { speed: .25 }, text: 'Everything that makes things is 25% faster.' }),
  T('mast', 'Masts', 25, 'br', ['coalPower'], { gives: ['mast'], text: 'Power across the whole world.' }),
  T('vent', 'Heat plants', 40, 'br', ['flight', 'coalPower'], { gives: ['vent'], text: 'Lava worlds have power to spare.' }),
  T('guns2', 'Harder slugs', 50, 'br', ['guns', 'steel'], { up: { gun: .3 }, text: 'Guns, mortars and missiles hit 30% harder.' }),
  T('port', 'Freight ports', 50, 'bry', ['titanium', 'processors', 'hub'], { gives: ['port'], text: 'Ships between worlds. No more carrying it yourself.' }),
  T('ice', 'Ice cracking', 40, 'bry', ['plastics', 'titanium'], { gives: ['iceGraphene'], text: 'Graphene straight from methane ice.' }),
  T('sail', 'Solar sails', 60, 'bry', ['plastics', 'processors', 'titanium'], { gives: ['lens', 'sail', 'cannon'], text: 'The first piece of the sphere.' }),
  T('receiver', 'Receivers', 60, 'bry', ['sail'], { gives: ['receiver'], text: 'Bring the sun\'s power down to the ground.' }),
  T('nano', 'Nanotubes', 50, 'bry', ['plastics', 'titanium'], { gives: ['nanotube'], text: 'Thread for the frame, and for purple packs.' }),
  T('scoop', 'Gas scoops', 60, 'bry', ['port'], { gives: ['scoop'], text: 'Hydrogen and deuterium from the Giant\'s clouds.' }),
  T('arc', 'Arc towers', 50, 'bry', ['guns2', 'processors'], { gives: ['arc'], text: 'Lightning on demand.' }),
  T('belt3', 'Express belts', 60, 'bry', ['belt2', 'steel'], { gives: ['belt3'], text: 'The fastest belts there are.' }),
  T('missile', 'Missiles', 70, 'bry', ['guns2', 'processors'], { gives: ['rack', 'missile'], text: 'Reaches half the sky, and orbit.' }),
  T('speed2', 'Even faster machines', 90, 'bry', ['speed1'], { up: { speed: .25 }, text: 'Another 25%.' }),
  T('mining2', 'Diamond drills', 70, 'bry', ['mining1'], { up: { mine: .25 }, text: 'Another 25%.' }),
  T('load', 'Bigger holds', 70, 'bry', ['port'], { up: { load: 1 }, text: 'Drones and ships carry twice as much.' }),
  T('crew2', 'Huge crew', 50, 'bry', ['crew1'], { up: { crew: 2 }, text: 'Your drones build twice as fast again.' }),
  T('frame', 'Sphere frame', 80, 'bryp', ['sail', 'nano'], { gives: ['lattice', 'spherePart'], text: 'A skeleton for the sphere.' }),
  T('chip', 'Quantum chips', 80, 'bryp', ['processors', 'port'], { gives: ['chip'], text: 'Needs prism crystals from the Hollow.' }),
  T('rocket', 'Rockets', 100, 'bryp', ['frame', 'chip', 'scoop'], { gives: ['fuelRod', 'rocket', 'pad'], text: 'Each one carries a piece of the frame to the sun.' }),
  T('shield', 'Shield domes', 80, 'bryp', ['arc'], { gives: ['shield'], text: 'A roof over what matters.' }),
  T('photon', 'Photons', 90, 'bryp', ['receiver'], { up: { photon: 1 }, gives: ['white'], text: 'Receivers can catch light whole. Opens white packs.' }),
  T('life', 'Tougher sails', 80, 'bryp', ['sail'], { up: { life: 1 }, text: 'Loose sails last twice as long.' }),
  T('guns3', 'Bright tracers', 90, 'bryp', ['guns2', 'arc'], { up: { gun: .4 }, text: 'Everything that shoots hits 40% harder.' }),
  T('speed3', 'Fastest machines', 120, 'bryp', ['speed2'], { up: { speed: .5 }, text: 'Another 50%.' }),
  T('moreSpeed', 'Overdrive', 60, 'bryw', ['photon', 'speed3'], { up: { speed: .1 }, again: 1, text: 'Machines 10% faster, every time.' }),
  T('moreGuns', 'Glare', 60, 'bryw', ['photon', 'guns3'], { up: { gun: .15 }, again: 1, text: 'Guns hit 15% harder, every time.' }),
  T('moreSun', 'Cleaner panels', 60, 'bryw', ['photon'], { up: { sun: .1 }, again: 1, text: 'The sphere gives 10% more, every time.' }),
];
for (const t of TECHS) if (t.again) { t.packs = [I.white]; t.tier = 5; }
export const TECH = Object.fromEntries(TECHS.map((t) => [t.id, t]));
/** Open from the start. */
export const START = ['miner', 'smelter', 'assembler', 'lab', 'belt1', 'arm', 'crate', 'pole', 'wind', 'ironPlate', 'copperPlate', 'glass', 'graphite', 'gear', 'coil', 'circuit', 'motor', 'blue', 'red', 'yellow', 'purple'];
export const KIT = pairs({ ironPlate: 120, copperPlate: 50, gear: 36, circuit: 30, coil: 16, stone: 30, glass: 12 });

// Worlds. n: cells along one side of a cube face (4n cells round). ores: [item, patches, size]
export const WORLDS = [
  { id: 'home', name: 'Home', n: 80, orbit: 1, day: 600, wind: 1, sun: 1, sea: 'water', ores: [['ironOre', 11, 4.6], ['copperOre', 8, 4.3], ['stone', 6, 3.8], ['coal', 11, 4.5], ['oil', 9, 1.6]], nests: 1, text: 'Green, mild and generous. No titanium, no silicon.' },
  { id: 'furnace', name: 'Furnace', n: 60, orbit: .6, day: 420, wind: .2, sun: 1.3, sea: 'lava', ores: [['titaniumOre', 9, 4.2], ['ironOre', 6, 4.2], ['vent', 6, 1.6]], nests: 2, text: 'Lava and titanium. Free power on the heat vents, no water, no coal.' },
  { id: 'dust', name: 'Dust', n: 72, orbit: 1.5, day: 480, wind: .5, sun: 1.6, sea: null, ores: [['siliconOre', 9, 4.4], ['stone', 7, 4], ['copperOre', 5, 4]], nests: 3, text: 'Wide open desert full of silicon. Strong sun, and raids from every side.' },
  { id: 'frost', name: 'Frost', n: 52, orbit: 2.1, day: 520, wind: 1.5, sun: .5, sea: 'water', ores: [['methaneIce', 8, 4], ['titaniumOre', 3, 3.4], ['stone', 3, 3.2]], nests: 2, text: 'An ice moon. Methane ice is a shortcut to graphene, and the wind never stops.' },
  { id: 'giant', name: 'Giant', n: 0, orbit: 2.6, day: 300, wind: 0, sun: .4, gas: 1, ores: [], nests: 0, text: 'Nothing to stand on. Scoops in its clouds gather hydrogen and deuterium.' },
  { id: 'hollow', name: 'Hollow', n: 60, orbit: 3.4, day: 700, wind: .15, sun: .25, sea: 'murk', ores: [['prism', 7, 3.4], ['coal', 4, 3.6], ['stone', 3, 3.4]], nests: 6, text: 'Where the moths come from. Prism crystals grow here and nowhere else.' },
];
export const WORLD = Object.fromEntries(WORLDS.map((w) => [w.id, w]));

// Moths. hp, sp: cells a second, dmg, cd: seconds between bites, r: reach, fly: height, dust: dropped
export const MOTHS = {
  crawler: { name: 'Crawler', hp: 45, sp: 3, dmg: 9, cd: 1, r: 1.3, fly: 0, size: .8, dust: .25 },
  spitter: { name: 'Spitter', hp: 80, sp: 2.5, dmg: 16, cd: 2, r: 12.5, fly: 1.2, size: 1, dust: .5 },
  bomber: { name: 'Bomber', hp: 130, sp: 4.6, dmg: 70, cd: 3, r: 1.5, fly: 5, size: 1.5, air: 1, blast: 2.2, dust: 1 },
  brute: { name: 'Brute', hp: 800, sp: 1.7, dmg: 70, cd: 1.6, r: 2, fly: 0, size: 2.4, dust: 4 },
  queen: { name: 'Queen', hp: 3600, sp: 1.2, dmg: 90, cd: 2, r: 7, fly: 2, size: 4, air: 1, blast: 2.5, dust: 25 },
};
export const LEVELS = { peaceful: { name: 'Peaceful', text: 'No raids. Just build.', raid: 0 }, normal: { name: 'Normal', text: 'Raids come, and grow with your factory. The first is at least 45 minutes away.', raid: 1, first: 45 }, hard: { name: 'Hard', text: 'Bigger raids, more often, and sooner.', raid: 1.8, first: 25 } };
export const SPHERE = { sail: .03, part: .15, jointCost: 2, beamCost: 1, panel: 25, life: 2400 };

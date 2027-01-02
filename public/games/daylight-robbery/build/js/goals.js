// One thing to do at a time. Each goal says what, how, and how far along you are (0 to 1).
import { I, TECHS, WORLDS } from './data.js'; import { SAILS, ROCKETS } from './sphere.js';
const made = (g, k) => Object.values(g.worlds).reduce((a, w) => a + w.made[I[k]], 0), up = (g, t) => Object.values(g.worlds).reduce((a, w) => a + w.by[t].length, 0), held = (g, k) => g.worlds.home.by.crate.reduce((a, c) => a + (c.st[I[k]] ?? 0), 0), fed = (g, t, i) => g.worlds.home.by[t].some((b) => b.sat > .3 && (!i || b.item === I[i])), techs = (g) => Object.keys(g.done).length;
const G = (name, how, at, o) => ({ name, how, at, ...o });
export const GOALS = [
  G('Dig some iron ore by hand', 'Walk with W A S D to the grey-blue rocks. Hold the left mouse button on them.', (g) => g.total[I.ironOre] / 6),
  G('Put up a wind turbine', 'Power tab, then click on free ground. Your little drones build what you lay out, if you stand near.', (g) => up(g, 'wind')),
  G('Get a miner running on iron ore', 'Place a miner on the ore, and a power pole close to both it and the turbine.', (g) => (fed(g, 'miner', 'ironOre') ? 1 : up(g, 'miner') * .5)),
  G('Melt ore into iron plates', 'Lay a belt from the front of the miner. Beside it an arm, and behind the arm a smelter. Click the smelter and choose iron plate. Arms need power too.', (g) => made(g, 'ironPlate') / 5),
  G('End the line in a crate', 'Another arm takes plates out of the smelter. Lead them into a crate: your drones build with whatever is in it.', (g) => held(g, 'ironPlate') / 25),
  G('Do the same with copper', 'Copper ore is the orange kind. Ctrl+C and Ctrl+V copy a whole area once you have one line that works.', (g) => made(g, 'copperPlate') / 15),
  G('Make your first blue packs', 'Build a lab and choose blue pack. It needs coils and circuits: put some in by hand from the lab\'s panel. E shows what you carry and can craft.', (g) => made(g, 'blue') / 3),
  G('Finish one piece of research', 'Build a second lab and set it to research. Press T to choose what to learn.', (g) => techs(g)),
  G('Let machines make circuits and coils', 'Assemblers do it. They need iron and copper plates, by belt and arm.', (g) => Math.min(made(g, 'circuit') / 30, 1) / 2 + Math.min(made(g, 'coil') / 30, 1) / 2),
  G('Make 30 blue packs', 'Feed a row of labs by belt. Arms also pass packs from one research lab to the next.', (g) => made(g, 'blue') / 30),
  G('Get ready for moths', 'Research guns. Place four of them on the side of the nest and put slugs in. The moth sign at the top shows how close the next raid is.', (g) => (g.level === 'peaceful' ? 1 : g.worlds.home.by.gun.filter((b) => b.n || b.shots).length / 4)),
  G('Pump oil', 'Research steel, then oil. A well on a seep, and a chemical plant that turns oil into fuel and hydrogen.', (g) => made(g, 'hydrogen') / 10),
  G('Make 20 red packs', 'Graphite and hydrogen, in labs.', (g) => made(g, 'red') / 20),
  G('Learn to leave the planet', 'Research space flight.', (g) => (g.done.flight ? 1 : 0)),
  G('Land on another world', 'Press M for the star map. Furnace has titanium, Dust has silicon. Take parts for a small mine with you: miners, poles, a burner and coal.', (g) => (Object.keys(g.seen).some((k) => k.startsWith('at_') && k !== 'at_home') ? 1 : 0)),
  G('Make alloy and processors', 'Carry titanium and silicon ore home. Research both first.', (g) => Math.min(1, made(g, 'alloy') / 20) / 2 + Math.min(1, made(g, 'processor') / 20) / 2),
  G('Let drones do the carrying', 'Research drone hubs. One hub gives an item, another wants it.', (g) => up(g, 'hub') / 2),
  G('Make 20 yellow packs', 'Alloy and plastic.', (g) => made(g, 'yellow') / 20),
  G('Connect two worlds', 'A freight port on each. Set one to send, the other to get.', (g) => (g.seen.freight ?? 0) / 200),
  G('Fire 50 solar sails at the sun', 'Graphene and lenses make sails. A sail cannon fires them by day.', (g) => g.sphere.fired / 50),
  G('Use the sun\'s power', 'A receiver turns what your sails catch into power.', (g) => (g.beamed > 1 ? 1 : 0)),
  G('Scoop up the Giant', 'Research gas scoops and place one from the star map. You need its deuterium.', (g) => g.giant.scoops),
  G('Bring back prism crystals', 'They grow on Hollow, where the moths come from. Bring guns.', (g) => made(g, 'prism') / 50),
  G('Launch a rocket', 'Sphere parts, quantum chips and fuel rods, then a rocket pad.', (g) => g.sphere.rockets),
  G('Finish the first panel', 'Once its frame is up, loose sails settle into it and stay for good.', (g) => g.sphere.set / 25),
  G('Close a quarter of the sphere', 'More pads, more cannons, more of everything.', (g) => g.sphere.part * 4),
  G('Close half of the sphere', 'The thieves in orbit take loose sails. Missile racks shoot back.', (g) => g.sphere.part * 2),
  G('Close the sphere', 'All of it.', (g) => (g.sphere.rockets / ROCKETS + g.sphere.set / SAILS) / 2),
];
/** Moves on when a goal is done, past any you have clearly outgrown. Returns the last one that was finished just now, if any. */
export function check(g) { g.goal ??= 0; let last = null; while (GOALS[g.goal]) { if (GOALS[g.goal].at(g) >= 1) { last = GOALS[g.goal++]; continue; } let later = 0; for (let k = g.goal + 1; k < GOALS.length; k++) if (GOALS[k].at(g) >= 1) later++; if (later < (g.goal < 9 ? 2 : 4)) break; g.goal++; } return last; } void TECHS; void WORLDS;

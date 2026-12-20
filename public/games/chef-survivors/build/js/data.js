'use strict';
// Game balance lives here. Tweak numbers in this file; behaviour is in weapons.js / game.js.

const MAX_WEAPON_LV = 6;
const MAX_PASSIVE_LV = 5;
const WEAPON_SLOTS = 6;
const PASSIVE_SLOTS = 6;
const RUN_MINUTES = 15;

/**
 * Weapons. `base` holds level 1 stats, each entry of `ups` is added on level up.
 *   dmg damage   cd cooldown (s)   amount projectiles   area size multiplier
 *   speed px/s   dur seconds       pierce enemies hit   kb knockback
 * `fuse` names the partner; two partners at max level can be combined into `into`.
 */
const WEAPONS = {
  knife: {
    name: "Chef's Knife", fuse: 'forks', into: 'omakase',
    desc: 'Flies straight in the direction you are facing.',
    base: { dmg: 10, cd: 0.85, amount: 1, area: 1, speed: 300, dur: 1, pierce: 2, kb: 60 },
    ups: [
      { d: 'Throws 1 more knife.', amount: 1 },
      { d: 'Throws 1 more knife. Damage up by 4.', amount: 1, dmg: 4 },
      { d: 'Passes through 1 more enemy.', pierce: 1 },
      { d: 'Throws 1 more knife. Cooldown down by 0.15 s.', amount: 1, cd: -0.15 },
      { d: 'Passes through 1 more enemy. Damage up by 6.', pierce: 1, dmg: 6 },
    ],
  },
  pan: {
    name: 'Cast-Iron Pan', fuse: 'torch', into: 'flambe',
    desc: 'Swings wide at close range and sends enemies flying.',
    base: { dmg: 13, cd: 1.3, amount: 1, area: 1, speed: 1, dur: 1, pierce: 999, kb: 230 },
    ups: [
      { d: 'Also swings behind you.', amount: 1 },
      { d: 'Damage up by 7.', dmg: 7 },
      { d: 'Swing size up by 20%. Damage up by 4.', area: 0.2, dmg: 4 },
      { d: 'Cooldown down by 0.25 s.', cd: -0.25 },
      { d: 'Swing size up by 20%. Damage up by 8.', area: 0.2, dmg: 8 },
    ],
  },
  pin: {
    name: 'Rolling Pin', fuse: 'cutter', into: 'pizzaiolo',
    desc: 'Rolls at the nearest enemy and flattens everything in its path.',
    base: { dmg: 17, cd: 1.55, amount: 1, area: 1, speed: 180, dur: 1.5, pierce: 999, kb: 150 },
    ups: [
      { d: 'Damage up by 7.', dmg: 7 },
      { d: 'Rolls 1 more pin.', amount: 1 },
      { d: 'Size up by 25%. Damage up by 5.', area: 0.25, dmg: 5 },
      { d: 'Cooldown down by 0.4 s.', cd: -0.4 },
      { d: 'Rolls 1 more pin. Damage up by 7.', amount: 1, dmg: 7 },
    ],
  },
  cutter: {
    name: 'Pizza Cutter', fuse: 'pin', into: 'pizzaiolo',
    desc: 'Blades circle around you, slicing whatever gets close.',
    base: { dmg: 9, cd: 2.4, amount: 1, area: 1, speed: 3.4, dur: 3, pierce: 999, kb: 90 },
    ups: [
      { d: 'Adds 1 more blade.', amount: 1 },
      { d: 'Orbit size up by 20%. Faster spin.', area: 0.2, speed: 0.5 },
      { d: 'Adds 1 more blade. Lasts 0.5 s longer.', amount: 1, dur: 0.5 },
      { d: 'Damage up by 7.', dmg: 7 },
      { d: 'Adds 1 more blade. Lasts 0.5 s longer.', amount: 1, dur: 0.5 },
    ],
  },
  torch: {
    name: 'Blowtorch', fuse: 'pan', into: 'flambe',
    desc: 'A short cone of flame that leaves enemies burning.',
    base: { dmg: 4, cd: 1.7, amount: 1, area: 1, speed: 1, dur: 1, pierce: 999, kb: 12 },
    ups: [
      { d: 'Flame reach up by 20%.', area: 0.2 },
      { d: 'Damage up by 2. Burns 0.3 s longer.', dmg: 2, dur: 0.3 },
      { d: 'Adds 1 more flame.', amount: 1 },
      { d: 'Flame reach up by 20%. Damage up by 2.', area: 0.2, dmg: 2 },
      { d: 'Cooldown down by 0.5 s. Damage up by 2.', cd: -0.5, dmg: 2 },
    ],
  },
  ladle: {
    name: 'Soup Ladle', fuse: 'cooker', into: 'hotpot',
    desc: 'Lobs boiling soup that leaves scalding puddles.',
    base: { dmg: 6, cd: 2.6, amount: 1, area: 1, speed: 1, dur: 2.4, pierce: 999, kb: 0 },
    ups: [
      { d: 'Lobs 1 more scoop.', amount: 1 },
      { d: 'Puddles last 0.6 s longer. Damage up by 3.', dur: 0.6, dmg: 3 },
      { d: 'Puddle size up by 25%.', area: 0.25 },
      { d: 'Lobs 1 more scoop. Damage up by 3.', amount: 1, dmg: 3 },
      { d: 'Cooldown down by 0.5 s. Puddle size up by 20%.', cd: -0.5, area: 0.2 },
    ],
  },
  whisk: {
    name: 'Balloon Whisk', fuse: 'pepper', into: 'cyclone',
    desc: 'Spins in place, drags enemies in, then returns to you.',
    base: { dmg: 5, cd: 3, amount: 1, area: 1, speed: 260, dur: 1.5, pierce: 999, kb: 0 },
    ups: [
      { d: 'Damage up by 3.', dmg: 3 },
      { d: 'Pull range up by 25%.', area: 0.25 },
      { d: 'Throws 1 more whisk.', amount: 1 },
      { d: 'Spins 0.6 s longer. Damage up by 3.', dur: 0.6, dmg: 3 },
      { d: 'Cooldown down by 0.6 s. Damage up by 3.', cd: -0.6, dmg: 3 },
    ],
  },
  toaster: {
    name: 'Pop-Up Toaster', fuse: 'cleaver', into: 'croque',
    desc: 'Launches toast that homes in on the nearest enemy.',
    base: { dmg: 10, cd: 1.15, amount: 1, area: 1, speed: 250, dur: 2.2, pierce: 1, kb: 50 },
    ups: [
      { d: 'Launches 1 more slice.', amount: 1 },
      { d: 'Cooldown down by 0.2 s.', cd: -0.2 },
      { d: 'Launches 1 more slice. Damage up by 4.', amount: 1, dmg: 4 },
      { d: 'Damage up by 7.', dmg: 7 },
      { d: 'Each slice hits 1 more enemy. Launches 1 more.', pierce: 1, amount: 1 },
    ],
  },
  cleaver: {
    name: 'Meat Cleaver', fuse: 'toaster', into: 'croque',
    desc: 'Heavy throw that arcs up high and crashes down. High damage.',
    base: { dmg: 24, cd: 2, amount: 1, area: 1, speed: 290, dur: 1, pierce: 3, kb: 110 },
    ups: [
      { d: 'Throws 1 more cleaver.', amount: 1 },
      { d: 'Damage up by 14.', dmg: 14 },
      { d: 'Passes through 2 more enemies.', pierce: 2 },
      { d: 'Throws 1 more cleaver. Size up by 15%.', amount: 1, area: 0.15 },
      { d: 'Damage up by 20.', dmg: 20 },
    ],
  },
  pepper: {
    name: 'Pepper Mill', fuse: 'whisk', into: 'cyclone',
    desc: 'A peppery cloud surrounds you, hurting and slowing enemies.',
    base: { dmg: 4, cd: 0.5, amount: 0, area: 1, speed: 1, dur: 1, pierce: 999, kb: 18 },
    ups: [
      { d: 'Cloud size up by 20%.', area: 0.2 },
      { d: 'Damage up by 2.', dmg: 2 },
      { d: 'Cloud size up by 20%. Damage up by 1.', area: 0.2, dmg: 1 },
      { d: 'Grinds faster. Damage up by 1.', cd: -0.1, dmg: 1 },
      { d: 'Cloud size up by 20%. Damage up by 3.', area: 0.2, dmg: 3 },
    ],
  },
  cooker: {
    name: 'Pressure Cooker', fuse: 'ladle', into: 'hotpot',
    desc: 'Dropped at your feet. Whistles, then explodes.',
    base: { dmg: 32, cd: 3.6, amount: 1, area: 1, speed: 1, dur: 1, pierce: 999, kb: 260 },
    ups: [
      { d: 'Damage up by 14.', dmg: 14 },
      { d: 'Blast size up by 20%.', area: 0.2 },
      { d: 'Drops 1 more cooker.', amount: 1 },
      { d: 'Cooldown down by 0.7 s. Damage up by 12.', cd: -0.7, dmg: 12 },
      { d: 'Blast size up by 25%. Damage up by 20.', area: 0.25, dmg: 20 },
    ],
  },
  forks: {
    name: 'Silverware Drawer', fuse: 'knife', into: 'omakase',
    desc: 'Giant forks drop from above onto random enemies.',
    base: { dmg: 16, cd: 2.2, amount: 2, area: 1, speed: 1, dur: 1, pierce: 999, kb: 40 },
    ups: [
      { d: 'Drops 1 more fork.', amount: 1 },
      { d: 'Damage up by 8.', dmg: 8 },
      { d: 'Drops 1 more fork. Impact size up by 25%.', amount: 1, area: 0.25 },
      { d: 'Cooldown down by 0.5 s.', cd: -0.5 },
      { d: 'Drops 2 more forks. Damage up by 8.', amount: 2, dmg: 8 },
    ],
  },

  // ------------------------------------------------ fusions (two max-level weapons)
  omakase: {
    name: 'Omakase Storm', fused: true, from: ['knife', 'forks'],
    desc: 'An endless spiral of blades in every direction. Trust the chef.',
    base: { dmg: 15, cd: 0.16, amount: 2, area: 1, speed: 330, dur: 1, pierce: 2, kb: 50 }, ups: [],
  },
  flambe: {
    name: 'Flambe Skillet', fused: true, from: ['pan', 'torch'],
    desc: 'Full-circle flaming swings that set the floor on fire.',
    base: { dmg: 46, cd: 1.15, amount: 1, area: 1.3, speed: 1, dur: 2.2, pierce: 999, kb: 260 }, ups: [],
  },
  pizzaiolo: {
    name: "Pizzaiolo's Wrath", fused: true, from: ['pin', 'cutter'],
    desc: 'Giant pizzas bounce around you forever.',
    base: { dmg: 33, cd: 1, amount: 3, area: 1, speed: 240, dur: 1, pierce: 999, kb: 130 }, ups: [],
  },
  hotpot: {
    name: 'Volcano Hotpot', fused: true, from: ['ladle', 'cooker'],
    desc: 'Erupts, then rains lava soup over the whole area.',
    base: { dmg: 70, cd: 3, amount: 10, area: 1.3, speed: 1, dur: 3, pierce: 999, kb: 240 }, ups: [],
  },
  cyclone: {
    name: 'Spice Cyclone', fused: true, from: ['whisk', 'pepper'],
    desc: 'Two roaming tornadoes of spice swallow everything nearby.',
    base: { dmg: 40, cd: 0.25, amount: 2, area: 1, speed: 1, dur: 1, pierce: 999, kb: 0 }, ups: [],
  },
  croque: {
    name: 'Croque Monstre', fused: true, from: ['toaster', 'cleaver'],
    desc: 'Homing sandwiches that explode on contact. They bite back.',
    base: { dmg: 44, cd: 1.1, amount: 5, area: 1, speed: 270, dur: 2.6, pierce: 1, kb: 130 }, ups: [],
  },
};

/** Passives. `mod` is added to the matching player modifier once per level. */
const PASSIVES = {
  hotsauce: { name: 'Hot Sauce', desc: 'Damage up by 10%.', mod: { might: 0.1 } },
  espresso: { name: 'Double Espresso', desc: 'Weapon cooldowns down by 7%.', mod: { cooldown: -0.07 } },
  tray: { name: 'Serving Cloche', desc: 'Attack size up by 10%.', mod: { area: 0.1 } },
  timer: { name: 'Egg Timer', desc: 'Weapon effects last 12% longer.', mod: { duration: 0.12 } },
  oil: { name: 'Extra Virgin Oil', desc: 'Projectiles fly 12% faster.', mod: { speed: 0.12 } },
  seconds: { name: 'Second Helping', desc: 'All weapons fire 1 more projectile.', mod: { amount: 1 }, max: 2 },
  apron: { name: 'Thick Apron', desc: 'Damage taken down by 1.', mod: { armor: 1 } },
  broth: { name: 'Bone Broth', desc: 'Max health up by 15%. Heals 0.2 HP per second.', mod: { maxhp: 0.15, regen: 0.2 } },
  clogs: { name: 'Non-Slip Clogs', desc: 'Move 9% faster.', mod: { move: 0.09 } },
  mitt: { name: 'Oven Mitt', desc: 'Pick up items from 35% further away.', mod: { magnet: 0.35 } },
  cookbook: { name: "Grandma's Cookbook", desc: 'Gain 8% more experience.', mod: { growth: 0.08 } },
  cookie: { name: 'Fortune Cookie', desc: 'Luck and critical hits up by 10%.', mod: { luck: 0.1 } },
};

const CHEFS = {
  auguste: { name: 'Auguste', title: 'Head Chef', weapon: 'pan', bonus: 'Damage +10%', mod: { might: 0.1 }, hp: 100 },
  nonna: { name: 'Nonna Pina', title: 'Queen of Dough', weapon: 'pin', bonus: 'Armor +1, HP +20', mod: { armor: 1 }, hp: 120 },
  jo: { name: "Smokin' Jo", title: 'Pitmaster', weapon: 'torch', bonus: 'Attack size +15%', mod: { area: 0.15 }, hp: 100 },
  ren: { name: 'Ren', title: 'Knife Artist', weapon: 'knife', bonus: 'Move speed +15%', mod: { move: 0.15 }, hp: 90 },
};

/** Permanent upgrades bought with coins between runs. */
const SHOP = {
  might: { name: 'Sharper Edges', icon: 'i_hotsauce', desc: 'Damage +5% per rank.', max: 5, cost: 60, mod: { might: 0.05 } },
  maxhp: { name: 'Hearty Breakfast', icon: 'i_broth', desc: 'Max health +10% per rank.', max: 3, cost: 60, mod: { maxhp: 0.1 } },
  armor: { name: 'Reinforced Apron', icon: 'i_apron', desc: 'Damage taken -1 per rank.', max: 3, cost: 120, mod: { armor: 1 } },
  cooldown: { name: 'Bottomless Coffee', icon: 'i_espresso', desc: 'Cooldowns -3% per rank.', max: 3, cost: 150, mod: { cooldown: -0.03 } },
  area: { name: 'Bigger Portions', icon: 'i_tray', desc: 'Attack size +5% per rank.', max: 3, cost: 90, mod: { area: 0.05 } },
  move: { name: 'Running Shoes', icon: 'i_clogs', desc: 'Move speed +4% per rank.', max: 3, cost: 70, mod: { move: 0.04 } },
  magnet: { name: 'Long Arms', icon: 'i_mitt', desc: 'Pickup range +20% per rank.', max: 3, cost: 50, mod: { magnet: 0.2 } },
  growth: { name: 'Culinary School', icon: 'i_cookbook', desc: 'Experience +4% per rank.', max: 4, cost: 100, mod: { growth: 0.04 } },
  greed: { name: 'Tip Jar', icon: 'coin', desc: 'Coins +15% per rank.', max: 4, cost: 50, mod: { greed: 0.15 } },
  revive: { name: 'Smelling Salts', icon: 'i_cookie', desc: 'Get back up once per run.', max: 1, cost: 500, mod: { revive: 1 } },
};

/** Enemies. r hit radius, kbr knockback resistance 0..1, xp gem value, juice splat colour. */
const ENEMIES = {
  tomato: { hp: 8, spd: 34, dmg: 5, r: 9, xp: 1, kbr: 0, juice: '#d63b2f' },
  bat: { hp: 5, spd: 60, dmg: 4, r: 7, xp: 1, kbr: 0, fly: true, juice: '#d63b2f' },
  mushroom: { hp: 20, spd: 31, dmg: 8, r: 9, xp: 2, kbr: 0.2, juice: '#d7a0e0' },
  carrot: { hp: 20, spd: 52, dmg: 8, r: 9, xp: 2, kbr: 0, juice: '#ee8420' },
  onion: { hp: 30, spd: 42, dmg: 9, r: 10, xp: 2, kbr: 0.1, split: 'onionling', juice: '#f0d0de' },
  onionling: { hp: 9, spd: 60, dmg: 6, r: 6, xp: 1, kbr: 0, juice: '#f0d0de' },
  mustard: { hp: 36, spd: 40, dmg: 8, r: 9, xp: 3, kbr: 0.1, ai: 'shooter', shot: 'p_mustard', juice: '#ecc022' },
  fish: { hp: 42, spd: 50, dmg: 11, r: 10, xp: 3, kbr: 0.1, ai: 'dasher', fly: true, juice: '#d3d5e3' },
  eggplant: { hp: 95, spd: 36, dmg: 13, r: 11, xp: 5, kbr: 0.5, juice: '#7a3a94' },
  broccoli: { hp: 150, spd: 31, dmg: 15, r: 14, xp: 7, kbr: 0.6, juice: '#4fa03a' },
  steak: { hp: 200, spd: 46, dmg: 17, r: 14, xp: 10, kbr: 0.5, fly: true, juice: '#a8443a' },
  crate: { hp: 1, spd: 0, dmg: 0, r: 10, xp: 0, kbr: 1, prop: true, juice: '#9d5c2e' },

  pumpkin: { name: 'Pumpkin King', hp: 850, spd: 38, dmg: 14, r: 24, xp: 40, kbr: 0.95, boss: true, juice: '#ee8420' },
  lobster: { name: 'Lord Lobster', hp: 3200, spd: 44, dmg: 16, r: 24, xp: 60, kbr: 0.97, boss: true, juice: '#d63b2f' },
  garlic: { name: 'Count Garlic', hp: 8500, spd: 50, dmg: 22, r: 20, xp: 90, kbr: 0.97, boss: true, fly: true, juice: '#f3dfb8' },
  wellington: { name: 'The Duke of Beef Wellington', hp: 19000, spd: 46, dmg: 20, r: 28, xp: 120, kbr: 0.98, boss: true, juice: '#cc8436' },
  inspector: { name: 'The Health Inspector', hp: 42000, spd: 56, dmg: 24, r: 22, xp: 200, kbr: 1, boss: true, fly: true, juice: '#2b2b44' },
};

/** One entry per minute: keep at least `min` alive, spawning every `int` seconds. */
const WAVES = [
  { min: 10, int: 1, types: ['tomato'] },
  { min: 20, int: 0.75, types: ['tomato', 'tomato', 'bat'] },
  { min: 34, int: 0.55, types: ['tomato', 'mushroom'] },
  { min: 38, int: 0.5, types: ['mushroom', 'carrot', 'tomato'], boss: 'pumpkin' },
  { min: 55, int: 0.42, types: ['carrot', 'carrot', 'onion'] },
  { min: 65, int: 0.38, types: ['onion', 'bat', 'bat', 'mustard'] },
  { min: 70, int: 0.36, types: ['fish', 'carrot', 'onion'], boss: 'lobster' },
  { min: 95, int: 0.3, types: ['fish', 'onion', 'mustard', 'carrot'] },
  { min: 105, int: 0.28, types: ['eggplant', 'mushroom', 'mushroom', 'bat'] },
  { min: 110, int: 0.26, types: ['eggplant', 'fish', 'bat'], boss: 'garlic' },
  { min: 135, int: 0.22, types: ['broccoli', 'carrot', 'carrot', 'onion'] },
  { min: 150, int: 0.2, types: ['broccoli', 'mustard', 'onion', 'eggplant'] },
  { min: 150, int: 0.2, types: ['steak', 'eggplant', 'bat'], boss: 'wellington' },
  { min: 185, int: 0.16, types: ['steak', 'fish', 'broccoli'] },
  { min: 210, int: 0.14, types: ['steak', 'bat', 'eggplant', 'broccoli'] },
  { min: 90, int: 0.3, types: ['steak', 'bat'], boss: 'inspector' },
];

/** Timed set pieces: elites drop chests, swarms rush across, rings close in. */
const EVENTS = [
  { t: 55, type: 'elite', id: 'tomato' },
  { t: 85, type: 'swarm', id: 'bat', n: 12 },
  { t: 130, type: 'elite', id: 'mushroom' },
  { t: 160, type: 'ring', id: 'tomato', n: 26 },
  { t: 215, type: 'swarm', id: 'bat', n: 22 },
  { t: 265, type: 'elite', id: 'carrot' },
  { t: 315, type: 'elite', id: 'onion' },
  { t: 335, type: 'ring', id: 'mushroom', n: 34 },
  { t: 400, type: 'swarm', id: 'fish', n: 16 },
  { t: 435, type: 'elite', id: 'fish' },
  { t: 495, type: 'elite', id: 'eggplant' },
  { t: 520, type: 'swarm', id: 'bat', n: 40 },
  { t: 590, type: 'ring', id: 'onion', n: 40 },
  { t: 625, type: 'elite', id: 'broccoli' },
  { t: 680, type: 'elite', id: 'eggplant' },
  { t: 700, type: 'swarm', id: 'fish', n: 30 },
  { t: 770, type: 'elite', id: 'steak' },
  { t: 800, type: 'ring', id: 'eggplant', n: 40 },
  { t: 845, type: 'elite', id: 'broccoli' },
  { t: 870, type: 'swarm', id: 'bat', n: 60 },
];

/**
 * Maps. `floor` picks a painter from FLOORS in render.js, `props` are solid scenery
 * (sprite, footprint radii), `crate` is the sprite of the breakable item box.
 */
const MAPS = {
  counter: {
    name: 'The Countertop', desc: 'Endless stone worktop. Plenty of room to run.', floor: 'counter', crate: 'takeout',
    props: [
      { s: 'mug', rx: 16, ry: 8 }, { s: 'shaker', rx: 11, ry: 7 }, { s: 'jar', rx: 14, ry: 8 }, { s: 'plates', rx: 25, ry: 10 },
      { s: 'crock', rx: 15, ry: 8 }, { s: 'sponge', rx: 18, ry: 9 }, { s: 'milk', rx: 14, ry: 8 }, { s: 'stockpot', rx: 24, ry: 11 },
    ],
  },
  // G-shaped kitchen around an island. Rectangles are [x, y, width, height].
  wraparound: {
    name: 'The Wraparound', desc: 'Wooden counters, walls and long drops.', floor: 'wood', crate: 'takeout',
    bounds: [-950, -700, 1900, 1400], start: { x: 0, y: -450 },
    walk: [
      [-950, -692, 1900, 322], // back run, under the window
      [-950, -692, 330, 1392], // left run, with the hob
      [620, -692, 330, 1392], // right run, with the fridge
      [-950, 370, 1280, 330], // peninsula, open to the room
      [560, 370, 390, 330], // peninsula beyond the doorway
      [-290, -150, 580, 300], // island
      [-55, -384, 110, 248], [-55, 136, 110, 248], [-634, -50, 358, 100], [276, -50, 358, 100], // cutting-board bridges
      [316, 480, 258, 110], // board across the doorway
    ],
    solid: [[-140, -692, 280, 142], [780, -692, 170, 172]], // sink, fridge
    props: [
      { s: 'mug', rx: 16, ry: 8 }, { s: 'shaker', rx: 11, ry: 7 }, { s: 'jar', rx: 14, ry: 8 }, { s: 'crock', rx: 15, ry: 8 },
      { s: 'milk', rx: 14, ry: 8 }, { s: 'plates', rx: 25, ry: 10 }, { s: 'stockpot', rx: 24, ry: 11 },
    ],
  },
};
const FIRST_MAP = 'counter';

const enemyHpScale = (minutes) => 1 + minutes * 0.09 + Math.max(0, minutes - RUN_MINUTES) * 0.6;

const xpNeed = (lv) => (lv < 20 ? 5 + (lv - 1) * 7 : lv < 40 ? 140 + (lv - 20) * 18 : 500 + (lv - 40) * 40);

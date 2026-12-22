// Everything with a name, a price or a line of dialogue. The server also reads the list lengths.
export const PROTOCOL = 1;

// time: seconds of watered growth. cost: per seed. unlock: one-off price. value: average sale price.
export const CROPS = [
  { name: 'Turnip', time: 24, cost: 0, unlock: 0, value: 4, kg: .4, note: 'Round, purple, dependable.' },
  { name: 'Carrot', time: 50, cost: 2, unlock: 25, value: 11, kg: .2, note: 'Screams a little when pulled. Ignore it.' },
  { name: 'Toadstool', time: 90, cost: 5, unlock: 80, value: 24, kg: .5, note: 'No toads were seated on it. Yet.' },
  { name: 'Eyeberry', time: 150, cost: 9, unlock: 200, value: 45, kg: .3, note: 'It likes to watch you work.' },
  { name: 'Grumpkin', time: 240, cost: 16, unlock: 450, value: 82, kg: 6, note: 'A pumpkin in a bad mood.' },
  { name: 'Fire Chili', time: 360, cost: 26, unlock: 900, value: 140, kg: .1, note: 'Popular with imps. Keep away from hay.' },
  { name: 'Crystal Corn', time: 540, cost: 45, unlock: 1800, value: 240, kg: .8, note: 'Chews like gravel. Delicious gravel.' },
  { name: 'Moonmelon', time: 780, cost: 80, unlock: 3500, value: 410, kg: 9, note: 'Glows softly. Hums if you listen.' },
];
export const VARIANTS = [
  { name: '', mult: 1 },
  { name: 'Golden', mult: 5, chance: .035 },
  { name: 'Ghostly', mult: 8, chance: .015 },
  { name: 'Googly', mult: 14, chance: .007 },
];

export const SPECIES = ['Slime', 'Goblin', 'Sporeling', 'Ghost', 'Imp', 'Yeti'];
export const COLORS = ['#8fdc6b', '#5cc8c2', '#6fa3ff', '#b48bff', '#ff8fc0', '#ff7d66', '#ffc04d', '#e9e4f5'];
// cost: shop price. friend: given by that neighbour at three hearts.
export const HATS = [
  { name: 'No hat', cost: 0 },
  { name: 'Straw hat', cost: 60 },
  { name: 'Flowerpot', cost: 120 },
  { name: 'Party cone', cost: 200 },
  { name: 'Bucket', cost: 350 },
  { name: 'Witch hat', cost: 700 },
  { name: 'Turnip crown', cost: 2000 },
  { name: 'Lily pad', friend: 0 },
  { name: 'Candle', friend: 1 },
  { name: 'Bird nest', friend: 2 },
  { name: 'Ice cube', friend: 3 },
];
export const NAMES = [
  ['Squishy', 'Grumbly', 'Tiny', 'Sleepy', 'Mossy', 'Wobbly', 'Muddy', 'Spooky', 'Fuzzy', 'Soggy', 'Jolly', 'Crunchy',
    'Dizzy', 'Lumpy', 'Sneaky', 'Bouncy', 'Toasty', 'Gentle', 'Rowdy', 'Sparkly', 'Hungry', 'Bashful', 'Zippy', 'Noble'],
  ['Turnip', 'Pickle', 'Button', 'Pebble', 'Biscuit', 'Noodle', 'Acorn', 'Puddle', 'Radish', 'Muffin', 'Beetle', 'Twig',
    'Dumpling', 'Clover', 'Boot', 'Crouton', 'Sprout', 'Goblet', 'Pudding', 'Fang', 'Gourd', 'Moth', 'Teapot', 'Bramble'],
];
// Players can only send these, by number, so a public room needs no moderator.
export const PHRASES = ['Hello!', 'Nice crop!', 'Need water?', 'Thank you!', 'Come look!', 'Follow me', 'Happy harvest!', 'Yes', 'No', 'Oops', 'Be right back', 'Bye!'];
export const EMOTES = ['Wave', 'Dance', 'Hop', 'Sit'];
export const NOTES = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

export const TILES = 12;
export const PLOT_SIZES = [{ tiles: 4 }, { tiles: 8, cost: 40 }, { tiles: 12, cost: 300 }];
export const CAN_COST = 250;

export const NPCS = [
  { name: 'Glorp', look: { s: 0, c: 1, h: 7 }, voice: 330,
    lines: ['I ate a rock today. It was a slow rock.', 'Water in the green zone. Trust me, I am mostly water.', 'If I stand still long enough, moss grows on me. Free salad!', 'The rain waters everybody. I find that very polite of it.'],
    thanks: 'Ooh! Straight into the belly. I mean, thank you!' },
  { name: 'Nettle', look: { s: 1, c: 0, h: 8 }, voice: 240,
    lines: ['Coins are nice. Turnips that become coins are nicer.', 'Water a neighbour\'s dry patch and you get paid. Kindness AND profit!', 'I once sold a googly carrot. I still think about it.', 'You look like someone who needs a bigger plot.'],
    thanks: 'Pleasure doing business! Here is your cut.' },
  { name: 'Mortimer', look: { s: 3, c: 3, h: 9 }, voice: 180,
    lines: ['I have been farming here for four hundred years. My back feels great, since I have none.', 'Ghostly crops are not mine. Legally, I must say that.', 'The bonfire is lovely at night. I pretend to feel it.', 'Boo. Sorry. Habit.'],
    thanks: 'You are too kind. I shall haunt you only gently.' },
  { name: 'Brrenda', look: { s: 5, c: 7, h: 10 }, voice: 140,
    lines: ['Is it warm here, or is it just the fur?', 'Two perfect pours and a crop can get seriously big. I have seen it.', 'Bring your best to the fair table. I am very hard to beat.', 'I moved down from the mountain for the soil. And the gossip.'],
    thanks: 'Big hug! Mind the fur.' },
];

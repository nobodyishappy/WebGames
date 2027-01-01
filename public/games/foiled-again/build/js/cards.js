// The set: Minor Miracles, tiny gods of unimportant things. No drawing in here.

export const SUITS = {
  home: { name: 'Home', edge: '#e8503f', panel: '#ffe9dc', ink: '#5a1710' },
  kitchen: { name: 'Kitchen', edge: '#f2a413', panel: '#fff3d3', ink: '#573405' },
  outside: { name: 'Outside', edge: '#1f8fd0', panel: '#e2f3ff', ink: '#0c3350' },
  night: { name: 'Night', edge: '#5b45b8', panel: '#ece6ff', ink: '#261a5c' },
  luck: { name: 'Luck', edge: '#0f8f6e', panel: '#dcf7ea', ink: '#063f30' },
};

// rank: 0 common, 1 uncommon, 2 rare, 3 ultra, 4 mythic
const g = (id, name, of, suit, rank, miracle, says, title = 'God') => ({ id, name, of, suit, rank, miracle, says, title });
export const GODS = [
  g('nub', 'Nub', 'the Last Bit of Pencil', 'home', 0, 'Writes one more shopping list.', 'Still sharp. Mostly.'),
  g('lint', 'Lint', 'Pocket Fluff', 'home', 0, 'Appears in jeans washed yesterday.', 'Nobody put it there.'),
  g('odd', 'Odd', 'the Other Sock', 'home', 0, 'Turns up the day you bin its twin.', 'It is not lost. You are.'),
  g('plink', 'Plink', 'the Dripping Tap', 'night', 0, 'Falls silent when the plumber comes.', 'Plink.'),
  g('butters', 'Butters', 'Toast Landing Face Down', 'kitchen', 0, 'Defies gravity, but only downwards.', 'The floor was clean anyway.'),
  g('snib', 'Snib', 'Doors That Say Pull', 'outside', 0, 'Makes you push. Every time.', 'It watched you do it.'),
  g('tupp', 'Tupp', 'Missing Lids', 'kitchen', 0, 'Nine tubs. Four lids. None fit.', 'Try the orange one again.'),
  g('wick', 'Wick', 'Birthday Wishes', 'kitchen', 0, 'Grants any wish you say out loud.', 'So, none so far.'),
  g('pip', 'Pip', 'Fruit Stickers', 'kitchen', 0, 'You will eat one. You will be fine.', 'Grown in at least one country.'),
  g('dangle', 'Dangle', 'the Button About to Go', 'home', 0, 'Holds on until the interview.', 'By a thread. Always by a thread.'),
  g('tepid', 'Tepid', 'Tea You Forgot About', 'kitchen', 1, 'Is never the right temperature again.', 'You made it an hour ago.'),
  g('glim', 'Glim', 'the Hallway at 3 AM', 'night', 1, 'Moves the corner to your little toe.', 'That was just a coat. Probably.'),
  g('brolly', 'Brolly', 'Rain the Moment You Leave', 'outside', 1, 'Stops when you reach the door.', 'The forecast said ten percent.'),
  g('snooze', 'Snooze', 'Five More Minutes', 'night', 1, 'Turns five minutes into forty.', 'Time is a suggestion.'),
  g('dawdle', 'Dawdle', 'the Slower Queue', 'outside', 1, 'You may switch. It will follow.', 'Someone is paying in coins.'),
  g('zizz', 'Zizz', 'Small Electric Shocks', 'home', 1, 'Lives in one specific door handle.', 'It only wanted a high five.'),
  g('loaf', 'Loaf', 'Cats on Keyboards', 'home', 1, 'Sends the email before you finish.', 'jjjjjjjjjjjjjjjj;;'),
  g('hush', 'Hush', 'the Cold Side of the Pillow', 'night', 2, 'Both sides are the cold side.', 'Turn over. She is waiting.', 'Goddess'),
  g('tuppence', 'Tuppence', 'Coins Found in Old Coats', 'luck', 2, 'You are richer than you were in May.', 'Past you says hello.', 'Goddess'),
  g('allgo', 'Allgo', 'Every Light Turning Green', 'outside', 2, 'The whole road, all the way home.', 'Do not mention it aloud.'),
  g('popsy', 'Popsy', 'Unpopped Bubble Wrap', 'home', 2, 'There is always one more.', 'Pop. Pop pop. Pop.', 'Goddess'),
  g('encore', 'Encore', 'Your Song Coming On', 'luck', 3, 'Whoever you are, you can dance now.', 'Turn it up. No, up.'),
  g('margherita', 'Margherita', 'the Last Slice', 'kitchen', 3, 'Nobody else wants it. Truly.', 'Go on, then.', 'Goddess'),
  g('nobody', 'Nobody', 'Whoever Ate the Last One', 'night', 4, 'Was not there. Did not see anything.', 'Who did this? Nobody.'),
];
export const godById = Object.fromEntries(GODS.map((q, i) => [q.id, { ...q, no: i + 1 }]));
export const RANKS = ['Common', 'Uncommon', 'Rare', 'Ultra Rare', 'Mythic'];

// Everything that can be printed. look: plain, holo, beams, full (picture over the whole card), gold.
export const SET = GODS.map((q, i) => ({ key: q.id, god: q.id, no: i + 1, look: ['plain', 'plain', 'holo', 'beams', 'beams'][q.rank], tier: q.rank, label: RANKS[q.rank] }));
['hush', 'tuppence', 'allgo', 'popsy', 'encore', 'margherita'].forEach((id, i) => SET.push({ key: id + '-full', god: id, no: 25 + i, look: 'full', tier: 5, label: 'Full Picture' }));
['loaf', 'nobody'].forEach((id, i) => SET.push({ key: id + '-gold', god: id, no: 31 + i, look: 'gold', tier: 6, label: 'Solid Gold' }));
export const byKey = Object.fromEntries(SET.map(e => [e.key, e]));
export const OF = GODS.length;
export const SHEEN = ['', 'Sheen', 'Golden Sheen'];          // any of the first 21 can also come with a foil frame, and now and then a gold one
export const nameOf = c => godById[byKey[c.k].god].name;
export const kindOf = c => c.f ? `${SHEEN[c.f]} ${byKey[c.k].label}` : byKey[c.k].label;

// What can go wrong at the printer. odds: how often, next to each other. add, times: what it does to the price.
export const ERRORS = {
  crimp: { name: 'Crimped', odds: 24, add: 4, times: 1.3, says: 'The machine that seals the packs bit it.' },
  miscut: { name: 'Miscut', odds: 22, add: 7, times: 1.7, says: 'Cut in the wrong place. That is the neighbour.' },
  bleed: { name: 'Foil Bleed', odds: 16, add: 4, times: 1.4, says: 'Too little ink, so the foil shows through.' },
  nofoil: { name: 'No Foil', odds: 14, add: 7, times: 1.5, says: 'It should shine. Somebody forgot.' },
  ink: { name: 'Missing Ink', odds: 10, add: 10, times: 1.8, says: 'One of the four inks ran out.' },
  double: { name: 'Double Print', odds: 7, add: 12, times: 1.9, says: 'It went through the press twice.' },
  square: { name: 'Square Cut', odds: 5, add: 14, times: 2, says: 'The corners were never rounded.' },
  blank: { name: 'Blank Back', odds: 4, add: 18, times: 2, says: 'Nothing on the back at all.' },
};
export const errorOf = c => c.z ? ERRORS[c.z.t] : null;

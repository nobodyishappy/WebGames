// Enemies and what they plan. A move can hold: atk, times, block, power, heal, lint, barnacle, bill, flood, grease, steal.
export const FOES = {
  mite: { name: 'Lint Mite', hp: 22, size: .8, moves: [{ atk: 5 }, { lint: 3 }, { atk: 7 }] },
  nipper: { name: 'Rust Nipper', hp: 28, size: .95, moves: [{ atk: 7 }, { atk: 4, block: 6 }, { atk: 8 }] },
  slug: { name: 'Soap Slug', hp: 32, size: 1, moves: [{ grease: 1, block: 4 }, { atk: 9 }, { atk: 5 }] },
  plunger: { name: 'Old Plunger', hp: 50, size: 1.2, moves: [{ atk: 8 }, { power: 2 }, { atk: 3, times: 2 }, { atk: 9 }] },
  hairball: { name: 'The Hairball', hp: 88, size: 1.55, boss: true, moves: [{ atk: 8 }, { lint: 5, block: 8 }, { atk: 4, times: 2 }, { power: 2, lint: 2 }, { atk: 11 }] },

  eel: { name: 'Pipe Eel', hp: 50, size: 1.05, moves: [{ flood: 2 }, { atk: 12 }, { atk: 6, times: 2 }] },
  puffer: { name: 'Bilge Puffer', hp: 56, size: 1.05, moves: [{ block: 10, power: 2 }, { atk: 10 }, { atk: 13 }] },
  bob: { name: 'Barnacle Bob', hp: 54, size: 1.05, moves: [{ barnacle: 2 }, { atk: 12 }, { block: 8, atk: 7 }] },
  valve: { name: 'The Valve', hp: 96, size: 1.25, moves: [{ flood: 2, atk: 8 }, { atk: 16 }, { block: 14, power: 2 }, { atk: 6, times: 3 }] },
  drip: { name: 'Big Drip', hp: 165, size: 1.6, boss: true, moves: [{ flood: 3, atk: 8 }, { atk: 16 }, { heal: 10, power: 2 }, { atk: 7, times: 3 }, { grease: 1, atk: 12 }] },

  rat: { name: 'Repo Rat', hp: 68, size: 1, moves: [{ steal: 2 }, { atk: 15 }, { atk: 8, times: 2 }] },
  notice: { name: 'Eviction Notice', hp: 62, size: 1, moves: [{ bill: 2, atk: 6 }, { atk: 16 }, { power: 3 }] },
  bailiff: { name: 'Bailiff', hp: 82, size: 1.15, moves: [{ block: 12, atk: 9 }, { atk: 18 }, { grease: 1, power: 2 }] },
  deposit: { name: 'The Deposit', hp: 140, size: 1.3, moves: [{ block: 18, power: 2 }, { atk: 20 }, { steal: 2, atk: 9 }, { atk: 9, times: 2 }] },
  landlord: { name: 'The Landlord', hp: 240, size: 1.42, boss: true, moves: [{ bill: 3, atk: 10 }, { atk: 20 }, { steal: 2, block: 16 }, { atk: 8, times: 3 }, { power: 3, flood: 2 }, { atk: 24 }] },
};
export const ZONES = [
  { name: 'The Grates', fights: [['mite'], ['nipper'], ['slug'], ['mite', 'mite'], ['mite', 'nipper']], tough: ['plunger'], boss: ['hairball'] },
  { name: 'The Flooded Main', fights: [['eel'], ['puffer'], ['bob'], ['nipper', 'slug'], ['eel', 'mite']], tough: ['valve'], boss: ['drip'] },
  { name: "The Landlord's Cellar", fights: [['rat'], ['notice'], ['bailiff'], ['bob', 'nipper'], ['rat', 'mite']], tough: ['deposit'], boss: ['landlord'] },
];

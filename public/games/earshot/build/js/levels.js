// The tour. Maps: digits are ground height, '.' a gap, '#' stone, a-d a static tower on ground of height 0-3.
// `full` is the share of living ground that earns a standing ovation; test/solve.js proves it can be reached.
export const LEVELS = [
  {
    id: 'small-hello', name: 'A Small Hello', key: 0,
    map: ['.111.', '11111', '11111', '11211', '.111.'],
    bag: { bell: 2 }, goals: [{ who: 'hare', n: 14 }], full: 90,
    note: 'Pick up a bell and set it down. Everything within earshot wakes up.',
  },
  {
    id: 'hill-in-the-way', name: 'Hill in the Way', key: 2,
    map: ['.11211.', '1112111', '1123211', '1112111', '.11211.'],
    bag: { bell: 2 }, goals: [{ who: 'hare', n: 17 }], full: 67,
    note: 'Sound runs downhill and along the level. It never climbs higher than where it started.',
  },
  {
    id: 'thirsty-hollow', name: 'Thirsty Hollow', key: 4,
    map: ['.1111..', '1100111', '1102211', '1100011', '.111011', '..11111'],
    bag: { bell: 3 }, goals: [{ who: 'heron', n: 7 }, { who: 'hare', n: 18 }], full: 80,
    note: 'Let a hollow hear one bell and the whole hollow fills.',
  },
  {
    id: 'one-long-breath', name: 'One Long Breath', key: 5,
    map: ['..11111.', '11111111', '1#112111', '11111111', '.11111..'],
    bag: { bell: 3, horn: 1 }, goals: [{ who: 'bees', n: 6 }, { who: 'hare', n: 12 }], full: 80,
    note: 'Grass flowers when a horn blows over it. Press R to turn the horn.',
  },
  {
    id: 'roots', name: 'Two Kinds of Roots', key: 7,
    map: ['.222111.', '22221111', '22211001', '22111001', '.1111011', '..11111.'],
    bag: { bell: 3, harp: 2 }, goals: [{ who: 'frog', n: 3 }, { who: 'owl', n: 6 }], full: 75,
    note: 'A harp grows reeds on low grass beside water, and woods on grass two steps up.',
  },
  {
    id: 'ditch-diggers', name: 'Ditch Diggers', key: 0,
    map: ['..1111..', '11111111', '10111111', '11112111', '11111111', '..1111..'],
    bag: { bell: 2, drum: 2, harp: 1 }, goals: [{ who: 'heron', n: 7 }, { who: 'frog', n: 4 }], full: 65,
    note: 'Three tiles sink in front of a drum. Dig from a hollow and the water follows.',
  },
  {
    id: 'high-hopes', name: 'High Hopes', key: 9,
    map: ['.11111.', '1111111', '1112111', '1111111', '.11111.'],
    bag: { bell: 2, tuba: 2, harp: 1 }, goals: [{ who: 'owl', n: 5 }, { who: 'hare', n: 14 }], full: 70,
    note: 'A tuba lifts the ground under it. A bell up there carries further, and woods can grow.',
  },
  {
    id: 'two-islets', name: 'Across the Gap', key: 2,
    map: ['111..222', '1111.222', '1101..22', '1001.122', '.111.111'],
    bag: { bell: 3, horn: 1, harp: 1 }, goals: [{ who: 'bees', n: 4 }, { who: 'heron', n: 3 }, { who: 'owl', n: 6 }], full: 85,
    note: 'Sound carries over open air.',
  },
  {
    id: 'static', name: 'Static', key: 4,
    map: ['..11111.', '11111111', '101b1111', '10111121', '11111122', '.11111..'],
    bag: { bell: 3, drum: 1, horn: 1 }, goals: [{ who: 'heron', n: 5 }, { who: 'bees', n: 5 }], full: 80,
    note: 'Nothing can be heard next to a static tower. Bring water to its foot and it shorts out for good.',
  },
  {
    id: 'foxglove', name: 'Fox at the Edge', key: 7,
    map: ['.11111.', '1111111', '1211111', '11#1121', '1111111', '.11111.'],
    bag: { bell: 3, tuba: 1, horn: 1, harp: 1 }, goals: [{ who: 'fox', n: 5 }, { who: 'bees', n: 4 }], full: 80,
    note: 'Foxes like the edge of things: woods with flowers right beside them.',
  },
  {
    id: 'otter-water', name: 'Water Under Trees', key: 5,
    map: ['.22111..', '22211111', '22111011', '21111001', '11111111', '.11#111.'],
    bag: { bell: 3, drum: 2, harp: 1 }, goals: [{ who: 'otter', n: 8 }, { who: 'owl', n: 6 }, { who: 'hare', n: 18 }], full: 85,
    note: '',
  },
  {
    id: 'two-towers', name: 'Bad Reception', key: 9,
    map: ['.1111111.', '111b11111', '101111111', '101112111', '111111b11', '.1111111.'],
    bag: { bell: 3, drum: 3, horn: 1, harp: 1 }, goals: [{ who: 'heron', n: 10 }, { who: 'frog', n: 3 }, { who: 'bees', n: 3 }], full: 65,
    note: '',
  },
  {
    id: 'canyon', name: 'Canyon Choir', key: 0,
    map: ['222233.', '2210022', '.210122', '1110111', '2210122', '2221022', '.332222'],
    bag: { bell: 3, horn: 1, harp: 2 }, goals: [{ who: 'otter', n: 5 }, { who: 'frog', n: 3 }, { who: 'bees', n: 4 }], full: 65,
    note: '',
  },
  {
    id: 'last-stop', name: 'The Last Stop', key: 2,
    map: ['..11122..', '.1111222.', '110111232', '100b11122', '11111#111', '211111011', '.22111c1.', '..22111..'],
    bag: { bell: 4, drum: 2, tuba: 1, horn: 1, harp: 2 }, goals: [{ who: 'fox', n: 5 }, { who: 'otter', n: 7 }, { who: 'frog', n: 3 }, { who: 'hare', n: 18 }], full: 68,
    note: '',
  },
];

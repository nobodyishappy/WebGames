// Every model in the game, built from simple shapes.
import { Geo } from './geo.js';
import { trs, mul, hex, TAU, hash } from './math.js';
import { COLORS } from './data.js';

const INK = '#2b1b38', CREAM = '#fff1d8', WOOD = '#a5694a', DARKWOOD = '#7a4a3c', LEAF = '#4fae7a', DEEPLEAF = '#2f8a72', W = '#ffffff';
const g = () => new Geo();
const flat = (y) => (p) => [p[0], Math.max(p[1], y), p[2]];
export const RGB = COLORS.map(hex);

function monsters() {
  const eye = g().ball(INK, { size: [.075, .11, .05] }).ball(W, { at: [.025, .045, .04], size: .028, detail: 0 });
  const foot = g().ball(W, { at: [0, .07, .04], size: [.13, .1, .18], bend: flat(-.6), tint: 1 });
  const arm = g().ball(W, { at: [0, -.13, 0], size: [.085, .18, .085], tint: 1 });
  const smile = (y, z, w = .09) => [[-w, y + .025, z], [0, y, z + .015], [w, y + .025, z]];
  const mouth = (m, y, z, w) => { for (const at of smile(y, z, w)) m.box(INK, { at, size: [w * .85, .03, .04], rot: [0, 0, at[0] * 3] }); return m; };
  const cheeks = (m, y, z, x) => m.ball('#ff8d9c', { at: [x, y, z], size: [.07, .04, .03], detail: 0 }).ball('#ff8d9c', { at: [-x, y, z], size: [.07, .04, .03], detail: 0 });

  const slime = g().ball(W, { at: [0, .42, 0], size: [.6, .52, .56], bend: flat(-.8), tint: 1, detail: 2 })
    .cone(W, { at: [.05, 1, 0], size: [.17, .28, .17], rot: [0, 0, -.25], tint: 1 })
    .ball([1.25, 1.25, 1.25], { at: [-.28, .72, .27], size: [.12, .08, .06], rot: [-.6, -.5, .4], tint: 1, detail: 0 });
  mouth(cheeks(slime, .36, .5, .31), .36, .55);

  const goblin = g().tube('#6d4a86', { at: [0, .36, 0], size: [.3, .42, .25], top: .75, sides: 8 }).tube('#ffce5c', { at: [0, .3, 0], size: [.29, .07, .25], sides: 8 })
    .ball(W, { at: [0, .84, 0], size: [.4, .35, .35], tint: 1, detail: 2 })
    .cone([.93, .93, .93], { at: [.56, .92, -.03], size: [.13, .5, .08], rot: [0, 0, -1.25], tint: 1 }).cone([.93, .93, .93], { at: [-.56, .92, -.03], size: [.13, .5, .08], rot: [0, 0, 1.25], tint: 1 })
    .cone([.88, .88, .88], { at: [0, .8, .4], size: [.07, .2, .07], rot: [1.5, 0, 0], tint: 1 })
    .cone(CREAM, { at: [.11, .7, .33], size: [.03, .09, .03] }).cone(CREAM, { at: [-.11, .7, .33], size: [.03, .09, .03] });
  mouth(goblin, .66, .31, .1);

  const spore = g().tube(CREAM, { at: [0, .42, 0], size: [.33, .7, .3], top: .8, sides: 9 })
    .ball(W, { at: [0, .78, 0], size: [.68, .5, .66], bend: flat(-.12), tint: 1, detail: 2 }).tube('#f2d9c0', { at: [0, .71, 0], size: [.58, .04, .56], top: 1, sides: 10 });
  for (const [a, h, s] of [[.4, .5, .12], [1.7, .7, .1], [2.9, .35, .13], [4, .75, .09], [5.2, .45, .12]])
    spore.ball(CREAM, { at: [Math.sin(a) * .66 * Math.cos(h), .78 + .49 * Math.sin(h), Math.cos(a) * .64 * Math.cos(h)], size: s, detail: 0 });
  mouth(cheeks(spore, .4, .3, .19), .39, .31, .07);

  const ghost = g().ball(W, { at: [0, .82, 0], size: [.44, .46, .42], tint: 1, detail: 2 }).tube(W, { at: [0, .58, 0], size: [.5, .5, .47], top: .87, sides: 10, tint: 1 });
  for (let i = 0; i < 6; i++) ghost.cone(W, { at: [Math.sin(i / 6 * TAU) * .33, .25, Math.cos(i / 6 * TAU) * .31], size: [.17, .26, .17], rot: [Math.PI, 0, 0], tint: 1 });
  ghost.ball(INK, { at: [0, .68, .42], size: [.05, .07, .04] });
  cheeks(ghost, .74, .42, .24);

  const imp = g().ball(W, { at: [0, .6, 0], size: [.44, .45, .4], tint: 1, detail: 2 }).ball(CREAM, { at: [0, .43, .16], size: [.28, .24, .24], tint: 0 })
    .cone('#ffe2a8', { at: [.24, 1.08, 0], size: [.09, .3, .09], rot: [0, 0, -.35] }).cone('#ffe2a8', { at: [-.24, 1.08, 0], size: [.09, .3, .09], rot: [0, 0, .35] })
    .tube(W, { at: [0, .45, -.5], size: [.035, .45, .035], rot: [-1, 0, 0], tint: 1 }).cone([.8, .8, .8], { at: [0, .62, -.74], size: [.13, .2, .05], rot: [-.5, 0, 0], tint: 1 });
  for (const s of [1, -1]) imp.cone([.8, .8, .8], { at: [s * .48, .78, -.24], size: [.2, .42, .04], rot: [0, s * .5, -s * 1.1], sides: 3, tint: 1 });
  mouth(imp, .58, .39, .1).cone(W, { at: [.08, .555, .41], size: [.025, .06, .025], rot: [Math.PI, 0, 0] });

  const yeti = g().ball(W, { at: [0, .5, 0], size: [.5, .5, .42], tint: 1, rough: .25, detail: 2 }).ball(W, { at: [0, .98, 0], size: [.4, .37, .36], tint: 1, rough: .2, detail: 2 })
    .ball('#7f8fc9', { at: [0, .95, .2], size: [.27, .22, .2] });
  for (let i = 0; i < 5; i++) yeti.cone(W, { at: [(i - 2) * .12, 1.3 - Math.abs(i - 2) * .05, .06], size: [.08, .22, .08], rot: [.3, 0, -(i - 2) * .3], tint: 1 });
  mouth(yeti, .86, .38, .07);

  return {
    eye, foot, arm, blob: g().tube(INK, { size: [1, .02, 1], sides: 12 }),
    bodies: [slime, goblin, spore, ghost, imp, yeti],
  };
}
// Where the loose parts attach on each kind of monster.
const FIT = [
  { eye: [.2, .52, .5], hat: [0, .92, 0, .95] },
  { eye: [.16, .88, .31], hat: [0, 1.14, 0, .85], arm: [.3, .52, 0], foot: .15 },
  { eye: [.13, .52, .29], hat: [0, 1.24, 0, 1], arm: [.33, .5, 0], foot: .15, armTint: hex(CREAM) },
  { eye: [.16, .88, .39], hat: [0, 1.24, 0, .85], arm: [.47, .7, .05], float: 1, alpha: .86 },
  { eye: [.17, .72, .36], hat: [0, 1.02, 0, .85], arm: [.42, .6, .05], foot: .17 },
  { eye: [.12, 1, .37], hat: [0, 1.3, 0, .85], arm: [.47, .72, .05], foot: .2 },
];

function hats() {
  const petals = (m, n, r, y, color, size) => { for (let i = 0; i < n; i++) m.ball(color, { at: [Math.sin(i / n * TAU) * r, y, Math.cos(i / n * TAU) * r], size, detail: 0 }); return m; };
  const crown = g().tube('#ffc94d', { at: [0, .06, 0], size: [.27, .14, .27], top: 1.1, sides: 8 });
  for (let i = 0; i < 6; i++) crown.cone('#ffc94d', { at: [Math.sin(i / 6 * TAU) * .27, .2, Math.cos(i / 6 * TAU) * .27], size: [.07, .16, .07], sides: 4 });
  crown.ball('#c78be0', { at: [0, .24, 0], size: [.17, .16, .17] }).cone(LEAF, { at: [.03, .45, 0], size: [.05, .2, .05], rot: [0, 0, -.3] }).cone(LEAF, { at: [-.05, .43, 0], size: [.05, .18, .05], rot: [0, 0, .5] });
  const nest = petals(g(), 9, .26, .07, WOOD, [.13, .08, .13]);
  petals(nest, 7, .24, .13, '#c98d5e', [.11, .06, .12]);
  nest.ball('#bfe8f2', { at: [.07, .17, .03], size: [.08, .11, .08] }).ball('#ffe3b0', { at: [-.08, .16, .05], size: [.08, .11, .08] }).ball('#f4c0d9', { at: [0, .16, -.09], size: [.08, .11, .08] });
  return [
    g(),
    g().tube('#f2cf73', { at: [0, .03, 0], size: [.58, .05, .58], top: .95, sides: 10 }).tube('#f2cf73', { at: [0, .16, 0], size: [.3, .24, .3], top: .8, sides: 10 }).tube('#e5634f', { at: [0, .09, 0], size: [.31, .08, .31], sides: 10 }),
    petals(g().tube('#d9714e', { at: [0, .14, 0], size: [.22, .28, .22], top: 1.3, sides: 8 }).tube('#e88a62', { at: [0, .29, 0], size: [.32, .08, .32], sides: 8 })
      .tube(LEAF, { at: [0, .45, 0], size: [.03, .3, .03] }).ball('#ffd34d', { at: [0, .64, 0], size: .08 }), 6, .13, .64, '#ff8fc0', [.09, .05, .09]),
    g().cone('#5cc8f2', { at: [0, .28, 0], size: [.25, .58, .25], sides: 8 }).tube('#ffd34d', { at: [0, .14, 0], size: [.235, .07, .235], top: .9, sides: 8 }).tube('#ff6fa3', { at: [0, .29, 0], size: [.175, .07, .175], top: .85, sides: 8 }).ball(W, { at: [0, .58, 0], size: .09, detail: 0 }),
    g().tube('#9fb0c4', { at: [0, .17, 0], size: [.33, .34, .33], top: .75, sides: 9 }).tube('#7f8fa8', { at: [0, .03, 0], size: [.36, .06, .36], sides: 9 }).box('#7f8fa8', { at: [0, .02, .37], size: [.5, .03, .03] }),
    g().tube('#4b3580', { at: [0, .03, 0], size: [.58, .05, .58], top: .9, sides: 9 }).cone('#4b3580', { at: [0, .3, 0], size: [.3, .54, .3], sides: 8 }).cone('#4b3580', { at: [.09, .58, 0], size: [.1, .3, .1], rot: [0, 0, -1] }).tube('#ff9d4d', { at: [0, .1, 0], size: [.29, .09, .29], top: .85, sides: 8 }),
    crown,
    petals(g().tube(DEEPLEAF, { at: [0, .03, 0], size: [.5, .05, .46], sides: 9 }).ball('#ffe08a', { at: [.1, .15, 0], size: .07, detail: 0 }), 7, .1, .1, '#ffb3d6', [.08, .1, .08]),
    g().tube(CREAM, { at: [0, .17, 0], size: [.13, .34, .13], top: .9, sides: 7 }).tube('#f0dcb8', { at: [0, .03, 0], size: [.21, .06, .21], sides: 7 }).ball('#ffd34d', { at: [0, .45, 0], size: [.06, .12, .06] }).ball('#ff8a3d', { at: [0, .42, 0], size: [.045, .07, .07] }),
    nest,
    g().box('#bfeaff', { at: [0, .2, 0], size: [.42, .38, .42], rot: [0, .5, .06] }).box(W, { at: [.1, .4, .06], size: [.14, .02, .1], rot: [0, .5, .06] }),
  ];
}

/** Each crop has leaves that grow and a prize that is pulled, sold and shown off. */
function crops() {
  const tuft = (n, h, color, lean = .4, w = .06) => {
    const m = g();
    for (let i = 0; i < n; i++) { const a = i / n * TAU; m.cone(color, { at: [Math.sin(a) * lean * h * .45, h * .45, Math.cos(a) * lean * h * .45], size: [w, h, w], rot: [Math.cos(a) * lean, 0, -Math.sin(a) * lean], sides: 4 }); }
    return m;
  };
  const eyes = (m, y, z, x, s) => { for (const e of [x, -x]) m.ball(W, { at: [e, y, z], size: s }).ball(INK, { at: [e * 1.05, y - s * .15, z + s * .75], size: s * .5, detail: 0 }); return m; };
  const leaves = (m, y, c = LEAF) => { for (const [x, r] of [[0, 0], [.09, -.5], [-.09, .5]]) m.cone(c, { at: [x, y, 0], size: [.05, .26, .05], rot: [0, 0, r], sides: 4 }); return m; };

  const turnip = leaves(g().ball('#f6ecf7', { at: [0, .24, 0], size: [.24, .23, .24] }).ball('#b45fc9', { at: [0, .31, 0], size: [.235, .19, .235] }).cone('#f6ecf7', { at: [0, .02, 0], size: [.07, .16, .07], rot: [Math.PI, 0, 0] }), .56);
  const carrot = leaves(g().cone('#ff8b3d', { at: [0, .27, 0], size: [.15, .54, .15], rot: [Math.PI, 0, 0], sides: 7 }).ball('#ff9d57', { at: [0, .53, 0], size: [.15, .06, .15] }), .66);
  const toad = g().tube(CREAM, { at: [0, .16, 0], size: [.12, .32, .12], top: .8 }).ball('#e8485c', { at: [0, .32, 0], size: [.31, .25, .31], bend: flat(-.1) });
  for (const [a, h] of [[.3, .5], [2, .8], [3.6, .4], [5, .7]]) toad.ball(CREAM, { at: [Math.sin(a) * .29 * Math.cos(h), .32 + .24 * Math.sin(h), Math.cos(a) * .29 * Math.cos(h)], size: .055, detail: 0 });
  const berry = g();
  for (const [x, y, z, s] of [[0, .22, .06, .17], [.2, .33, 0, .13], [-.19, .36, .02, .14]]) berry.ball(W, { at: [x, y, z], size: s }).ball('#59c3e0', { at: [x, y, z + s * .72], size: [s * .55, s * .55, s * .4] }).ball(INK, { at: [x, y, z + s * 1.02], size: s * .27, detail: 0 });
  berry.tube(DEEPLEAF, { at: [0, .5, 0], size: [.02, .2, .02] }).cone(LEAF, { at: [.08, .55, 0], size: [.07, .2, .03], rot: [0, 0, -1.2], sides: 4 });
  const pumpkin = g();
  for (let i = 0; i < 6; i++) pumpkin.ball(i % 2 ? '#ff9440' : '#f58230', { at: [Math.sin(i / 6 * TAU) * .16, .25, Math.cos(i / 6 * TAU) * .16], size: [.2, .25, .2] });
  pumpkin.tube(DEEPLEAF, { at: [.02, .54, 0], size: [.04, .16, .04], rot: [0, 0, -.2], top: .7 });
  for (const s of [1, -1]) pumpkin.ball(INK, { at: [s * .11, .28, .345], size: [.035, .05, .03], detail: 0 }).box(INK, { at: [s * .12, .37, .34], size: [.13, .03, .04], rot: [0, 0, s * .45] });
  pumpkin.box(INK, { at: [0, .16, .345], size: [.13, .025, .04] });
  const chili = g().cone('#ff4b3a', { at: [0, .24, 0], size: [.1, .46, .1], rot: [Math.PI, 0, .15] }).cone('#ffae3d', { at: [.045, .03, 0], size: [.045, .14, .045], rot: [Math.PI, 0, .5] }).ball(LEAF, { at: [-.03, .47, 0], size: [.1, .05, .1] }).tube(LEAF, { at: [-.03, .55, 0], size: [.02, .13, .02] });
  const corn = g();
  for (let i = 0; i < 5; i++) corn.cone(['#7fe3f2', '#b7a2ff', '#8ff0d8'][i % 3], { at: [Math.sin(i * 2.5) * .08, .3 + (i % 3) * .06, Math.cos(i * 2.5) * .08], size: [.08, .46, .08], sides: 5, rot: [Math.cos(i * 2.5) * .15, 0, -Math.sin(i * 2.5) * .15] });
  corn.cone(LEAF, { at: [.15, .17, 0], size: [.09, .36, .05], rot: [0, 0, -.35], sides: 4 }).cone(LEAF, { at: [-.15, .17, 0], size: [.09, .36, .05], rot: [0, 0, .35], sides: 4 });
  const melon = g().ball('#6f7be8', { at: [0, .27, 0], size: [.32, .27, .28], detail: 2 });
  for (const [a, h, s] of [[.2, .3, .09], [1.2, .7, .06], [-.6, .6, .07], [2.6, .4, .1], [4, .5, .08]]) melon.ball('#fff3b8', { at: [Math.sin(a) * .3 * Math.cos(h), .27 + .25 * Math.sin(h), Math.cos(a) * .265 * Math.cos(h)], size: [s, s, s * .6], detail: 0 });
  melon.tube(DEEPLEAF, { at: [0, .57, 0], size: [.025, .12, .025] });

  const bush = (c) => g().ball(c, { at: [0, .24, 0], size: [.32, .26, .32], rough: .3 }).ball(c, { at: [.16, .4, .04], size: .18, rough: .3 });
  const vine = tuft(5, .3, DEEPLEAF, 1.1, .12);
  const stalk = tuft(5, .55, LEAF, .7, .07).tube(DEEPLEAF, { at: [0, .45, 0], size: [.04, .9, .04], top: .6 });
  // [leaves, prize, where the prize sits, its size on the plant, glow at night]
  return [
    [tuft(5, .46, LEAF, .5), turnip, [0, -.05, 0], .95], [tuft(7, .42, '#6cc46a', .45, .04), carrot, [0, -.36, 0], 1], [g().ball('#5d4a66', { size: [.24, .06, .24] }), toad, [0, 0, 0], 1.35],
    [bush(DEEPLEAF), berry, [0, .22, .16], 1], [vine, pumpkin, [0, 0, 0], 1.35], [bush('#5a9e4a'), chili, [.05, .22, .26], .85], [stalk, corn, [.06, .5, .06], 1], [vine, melon, [0, 0, 0], 1.4, .55],
  ].map(([plant, fruit, at, size, glow = 0]) => ({ plant, fruit, at, size, glow })).concat({ eyes: eyes(g(), 0, 0, .1, .085) });
}

function props() {
  const tree = (c1, c2) => g().tube(DARKWOOD, { at: [0, .8, 0], size: [.24, 1.7, .24], top: .7, rough: .1 }).ball(c1, { at: [0, 2.4, 0], size: [1.25, 1.1, 1.25], rough: .35 }).ball(c2, { at: [.65, 1.95, .35], size: .7, rough: .35 }).ball(c2, { at: [-.55, 2.95, -.2], size: .68, rough: .35 });
  const pine = g().tube(DARKWOOD, { at: [0, .4, 0], size: [.2, .9, .2] });
  [['#2f8a86', 1.2, 1.3], ['#37a095', .95, 2.2], ['#46b8a4', .65, 3]].forEach(([c, r, y]) => pine.cone(c, { at: [0, y, 0], size: [r, 1.5, r], sides: 7, rough: .1 }));
  const fire = g();
  for (let i = 0; i < 9; i++) fire.ball('#8a86a3', { at: [Math.sin(i / 9 * TAU) * .95, .1, Math.cos(i / 9 * TAU) * .95], size: [.22, .18, .2], rough: .3 });
  for (let i = 0; i < 5; i++) fire.tube(WOOD, { at: [Math.sin(i / 5 * TAU) * .25, .32, Math.cos(i / 5 * TAU) * .25], size: [.09, .95, .09], rot: [-Math.cos(i / 5 * TAU) * .75, 0, Math.sin(i / 5 * TAU) * .75] });
  const flame = g().cone(W, { at: [0, .5, 0], size: [.3, 1, .3], sides: 5, tint: 1 });
  const stall = g();
  for (const x of [-1.6, 1.6]) for (const z of [-.75, .75]) stall.box(DARKWOOD, { at: [x, 1.2, z], size: [.14, 2.4, .14] });
  stall.box(WOOD, { at: [0, .5, .75], size: [3.3, 1, .3] }).box('#c98d5e', { at: [0, 1.03, .8], size: [3.6, .1, .6] }).box(WOOD, { at: [0, .8, -.75], size: [3.2, 1.6, .1] });
  for (let i = 0; i < 7; i++) stall.box(i % 2 ? CREAM : '#ff7d66', { at: [(i - 3) * .54, 2.55, .15], size: [.54, .08, 2.5], rot: [.22, 0, 0] }).cone(i % 2 ? CREAM : '#ff7d66', { at: [(i - 3) * .54, 2.13, 1.35], size: [.27, .3, .05], rot: [Math.PI, 0, 0], sides: 4 });
  stall.box('#8a5a45', { at: [-1, 1.2, .8], size: [.7, .25, .45] }).box('#8a5a45', { at: [1, 1.2, .8], size: [.7, .25, .45] });
  for (let i = 0; i < 3; i++) stall.ball('#b45fc9', { at: [-1.2 + i * .2, 1.36, .8], size: .13, detail: 0 }).ball('#ff9440', { at: [.8 + i * .2, 1.36, .8], size: .13, detail: 0 });
  const fair = g().tube('#8f7bd6', { at: [0, .35, 0], size: [.75, .7, .75], sides: 8 }).tube('#a895e8', { at: [-1.35, .22, 0], size: [.65, .44, .65], sides: 8 }).tube('#a895e8', { at: [1.35, .15, 0], size: [.65, .3, .65], sides: 8 })
    .tube('#ffd34d', { at: [0, .71, 0], size: [.78, .06, .78], sides: 8 }).tube(DARKWOOD, { at: [-2.3, 1.4, -.5], size: [.07, 2.8, .07] }).tube(DARKWOOD, { at: [2.3, 1.4, -.5], size: [.07, 2.8, .07] });
  for (let i = 0; i < 11; i++) fair.cone(['#ff7d66', '#ffd34d', '#5cc8c2', '#ff8fc0'][i % 4], { at: [(i - 5) * .42, 2.5 - Math.cos((i - 5) / 5 * 1.4) * .35, -.5], size: [.17, .3, .03], rot: [Math.PI, 0, 0], sides: 4 });
  const hut = g().ball(CREAM, { at: [0, .7, 0], size: [1.5, 1.5, 1.4], bend: flat(-.5) }).ball(W, { at: [0, 1.6, 0], size: [2.2, 1.55, 2.1], bend: flat(-.08), tint: 1, detail: 2, rough: .08 })
    .tube(DARKWOOD, { at: [0, .6, -1.36], size: [.5, 1.3, .1], top: .8, sides: 8 }).ball('#ffd34d', { at: [.28, .6, -1.5], size: .06, detail: 0 }).tube('#8a6a80', { at: [1, 3, .3], size: [.2, .9, .2] });
  for (const s of [1, -1]) hut.box('#ffe9a3', { at: [s * .92, .95, -1.12], size: [.4, .4, .1], rot: [0, s * .7, 0] });
  for (const [a, h, s] of [[2.6, .5, .28], [3.8, .7, .24], [1.3, .6, .26], [5, .5, .3], [.2, .7, .22]]) hut.ball(CREAM, { at: [Math.sin(a) * 2.13 * Math.cos(h), 1.6 + 1.5 * Math.sin(h), Math.cos(a) * 2.03 * Math.cos(h)], size: s, detail: 0 });
  const tuft = g();
  for (const [x, z, r] of [[0, 0, 0], [.09, .04, -.35], [-.09, .02, .35]]) tuft.cone(W, { at: [x, .17, z], size: [.045, .36, .045], rot: [0, 0, r], sides: 3, tint: 1 });
  const flower = g().tube(LEAF, { at: [0, .15, 0], size: [.018, .3, .018], sides: 4 }).ball('#ffe08a', { at: [0, .33, 0], size: .05, detail: 0 });
  for (let i = 0; i < 5; i++) flower.ball(W, { at: [Math.sin(i / 5 * TAU) * .08, .32, Math.cos(i / 5 * TAU) * .08], size: [.06, .03, .06], detail: 0, tint: 1 });
  return {
    trees: [tree('#c764a8', '#dd82bb'), tree('#ff9a5c', '#ffb878'), pine], fire, flame, stall, fair, hut, tuft, flower,
    rock: g().ball('#9d99b8', { at: [0, .2, 0], size: [.6, .45, .5], rough: .4 }),
    log: g().tube(WOOD, { at: [0, .26, 0], size: [.26, 1.9, .26], rot: [0, 0, Math.PI / 2], sides: 7 }).tube('#dfae7c', { at: [0, .26, 0], size: [.2, 1.93, .2], rot: [0, 0, Math.PI / 2], sides: 7 }),
    post: g().box(CREAM, { at: [0, .35, 0], size: [.14, .8, .14] }).cone(CREAM, { at: [0, .82, 0], size: [.1, .14, .1], sides: 4 }),
    rail: g().box('#f3dcc0', { at: [0, .3, 0], size: [1, .09, .06] }).box('#f3dcc0', { at: [0, .56, 0], size: [1, .09, .06] }),
    sign: g().box(DARKWOOD, { at: [0, .45, 0], size: [.1, .9, .1] }).box('#dfae7c', { at: [0, .85, .06], size: [.9, .45, .07] }),
    lamp: g().tube(DARKWOOD, { at: [0, 1.05, 0], size: [.07, 2.1, .07] }).cone('#5a4a80', { at: [0, 2.65, 0], size: [.3, .3, .3], sides: 6 }),
    bulb: g().ball('#ffe6a0', { at: [0, 2.3, 0], size: [.18, .22, .18] }),
    soil: g().box(W, { at: [0, .05, 0], size: [1.5, .14, 1.5], tint: 1 }).box([.88, .88, .88], { at: [0, .14, -.45], size: [1.36, .08, .24], tint: 1 }).box([.88, .88, .88], { at: [0, .14, 0], size: [1.36, .08, .24], tint: 1 }).box([.88, .88, .88], { at: [0, .14, .45], size: [1.36, .08, .24], tint: 1 }),
    turf: g().box(W, { at: [0, 0, 0], size: [1.5, .08, 1.5], tint: 1 }),
    frame: (() => { const m = g(); for (const s of [1, -1]) m.box(W, { at: [s * .76, .2, 0], size: [.07, .07, 1.59] }).box(W, { at: [0, .2, s * .76], size: [1.59, .07, .07] }); return m; })(),
    sprout: g().tube('#8be07f', { at: [0, .1, 0], size: [.025, .2, .025] }).ball('#8be07f', { at: [.09, .21, 0], size: [.1, .025, .06], rot: [0, 0, .4], detail: 0 }).ball('#8be07f', { at: [-.09, .21, 0], size: [.1, .025, .06], rot: [0, 0, -.4], detail: 0 }),
    can: g().tube('#5cc8c2', { at: [0, 0, 0], size: [.17, .28, .17], sides: 8 }).tube('#5cc8c2', { at: [0, .03, .27], size: [.035, .32, .035], rot: [.9, 0, 0] }).tube('#ffd34d', { at: [0, .13, .4], size: [.05, .07, .05], rot: [.9, 0, 0], top: 1.7 }).box('#3fa5a0', { at: [0, .2, -.05], size: [.04, .04, .3] }),
    horn: g().cone('#ffc94d', { at: [0, 0, .3], size: [.17, .4, .17], rot: [-Math.PI / 2, 0, 0], sides: 8 }).tube('#ffc94d', { at: [0, 0, .08], size: [.03, .4, .03], rot: [Math.PI / 2, 0, 0] }),
    drop: g().ball(W, { detail: 0, tint: 1 }),
    streak: g().box('#cfe9ff', { size: [.02, .7, .02] }),
    ribbon: g().ball('#ffd34d', { size: [.2, .2, .06] }),
  };
}

export function buildModels(renderer) {
  const load = (v) => (v instanceof Geo ? renderer.mesh(v) : Array.isArray(v) ? v.map(load) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, load(x)])) : v);
  return load({ ...monsters(), hats: hats(), crops: crops(), ...props() });
}

/**
 * Draw one monster. p: x y z yaw, speed, act ('sit' 'pour' 'pull' 'horn' or ''), emote and
 * emoteT (seconds since it began), hop (0..1 landing squash), item (held crop), wet, id.
 */
export function drawMonster(r, M, look, p, time) {
  const fit = FIT[look.s], tint = RGB[look.c], moving = p.speed > .4, t = time + (p.id ?? 0) * 1.7;
  const stride = time * (moving ? 5 + p.speed * 1.1 : 0), step = Math.sin(stride), slimy = look.s === 0;
  let y = p.y, squash = Math.sin(t * 2.2) * .02, lean = moving ? .1 : 0, roll = moving && !slimy ? step * .05 : 0, yaw = p.yaw, armL = -.3, armR = -.3, armF = moving ? step * .7 : 0;
  if (moving) { const b = Math.abs(slimy ? Math.sin(stride * .5) : step); y += b * (slimy ? .22 : .06); squash += (b - .5) * (slimy ? .28 : .05); }
  if (fit.float) y += .16 + Math.sin(t * 1.9) * .05;
  if (p.act === 'sit') { y -= fit.foot ? .1 : 0; squash -= .06; }
  if (p.act === 'pour') lean = .16;
  if (p.act === 'pull') { lean = -.12; roll = Math.sin(time * 40) * .03; squash -= .08; }
  const e = p.emoteT;
  if (p.emote === 0 && e < 2) armR = -2.5 + Math.sin(e * 14) * .35;
  if (p.emote === 1 && e < 5) { yaw += Math.sin(e * 5) * .9; squash += Math.sin(e * 10) * .12; y += Math.abs(Math.sin(e * 5)) * .16; armL = armR = -1.4 + Math.sin(e * 10) * 1; }
  if (p.emote === 2 && e < 1.5) { const j = Math.abs(Math.sin(e * TAU)); y += j * .45; squash += j * .15 - .06; armL = armR = -2.2; }
  squash -= (p.hop ?? 0) * .3;
  if (p.item || p.act === 'pour' || p.act === 'horn') armF = -1.3;
  const wide = 1 - squash * .6, alpha = fit.alpha ?? 1;
  const base = mul(trs(p.x, y, p.z, 0, yaw), trs(0, 0, 0, lean, 0, roll, wide, 1 + squash, wide));
  const put = (mesh, m, col = tint, a = 1, glow = 0) => r.draw(mesh, mul(base, m), col, glow, a);
  put(M.bodies[look.s], trs(0, 0, 0), tint, alpha);
  const blink = (t * .31 + hash(p.id ?? 0)) % 1 < .035 ? .12 : 1, [ex, ey, ez] = fit.eye;
  put(M.eye, trs(ex, ey, ez, 0, .25, 0, 1, blink, 1));
  put(M.eye, trs(-ex, ey, ez, 0, -.25, 0, 1, blink, 1));
  if (fit.arm) {
    const [ax, ay, az] = fit.arm, col = fit.armTint ?? tint;
    put(M.arm, trs(ax, ay, az, armF, 0, -armR), col, alpha);
    put(M.arm, trs(-ax, ay, az, p.item || p.act === 'horn' ? armF : -armF * (p.act === 'pour' ? 0 : 1), 0, armL), col, alpha);
  }
  if (fit.foot) for (const s of [1, -1]) {
    const f = moving ? Math.sin(stride + (s > 0 ? 0 : Math.PI)) : 0, sit = p.act === 'sit';
    r.draw(M.foot, mul(trs(p.x, p.y + Math.max(0, f) * .1 + (y - p.y > .15 ? y - p.y : 0), p.z, 0, yaw), trs(s * fit.foot, sit ? .06 : 0, (sit ? .3 : 0) + f * .16, sit ? -1 : 0)), tint);
  }
  if (look.h) { const [hx, hy, hz, hs] = fit.hat; put(M.hats[look.h], trs(hx, hy - .03, hz, -.06, 0, 0, hs)); }
  const hy = (fit.arm?.[1] ?? .45) - .02;
  if (p.act === 'pour') put(M.can, trs(.2, hy + .12, .5, .55));
  if (p.act === 'horn') put(M.horn, trs(0, fit.eye[1] - .2, fit.eye[2] + .1));
  if (p.item) drawCrop(r, M, p.item, mul(base, trs(0, hy - .3, .62, 0, 0, 0, Math.min(1.3, .68 * (p.item.k / p.item.base) ** .33))), time);
  return y;
}

const GOLD = [1, .78, .25];
/** Draw a harvested crop with whatever is odd about it. */
export function drawCrop(r, M, item, m, time) {
  const mesh = M.crops[item.c].fruit;
  // golden and ghostly ones wear a slightly larger shell of light
  if (item.v === 2) { r.draw(mesh, m, [1, 1, 1], .75, .5); return; }
  r.draw(mesh, m, [1, 1, 1], M.crops[item.c].glow);
  if (item.v === 1) r.draw(mesh, mul(m, trs(0, -.02, 0, 0, 0, 0, 1.06)), GOLD, 1, .55 + Math.sin(time * 4) * .1);
  if (item.v === 3) r.draw(M.crops[8].eyes, mul(m, trs(0, .36, .26, Math.sin(time * 9) * .1, 0, Math.sin(time * 7) * .2, 1.25)));
}

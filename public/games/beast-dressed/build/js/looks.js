// Colours. Every model is painted in sixteen slots; a monster brings its own colours and relics bring theirs.
import { hex } from './math.js';
export const SLOTS = ['skin', 'skin2', 'belly', 'acc', 'ink', 'white', 'glow', 'metal', 'trim', 'cloth', 'leather', 'ivory', 'red', 'pupil', 'cloth2', 'glow2'];
const BASE = { skin: '#cccccc', skin2: '#999999', belly: '#eeeeee', acc: '#e8486b', ink: '#1a1426', white: '#ffffff', glow: '#fff2a8*1', metal: '#9aa4c4', trim: '#f2bd4a', cloth: '#7a5b48', leather: '#6e4128', ivory: '#fdf1d6', red: '#7d1830', pupil: '#1c1530', cloth2: '#57b85a', glow2: '#6fe0ff*.8' };
/** '#rrggbb' or '#rrggbb*glow' for each slot, as numbers for the shader. */
export const palette = (...sets) => { const o = Object.assign({}, BASE, ...sets), p = new Float32Array(64); SLOTS.forEach((s, i) => { const [c, e] = o[s].split('*'); p.set([...hex(c), +(e ?? 0)], i * 4); }); return p; };

export const SKINS = {
  dollop: { skin: '#ffd35c', skin2: '#a8481c', belly: '#fff1bd', acc: '#ff7f50', glow: '#fff7c9*1', gloss: 1, relic: { acc: '#c8401f', belly: '#ffeaa3' } },
  nib: { skin: '#8ed45c', skin2: '#549a45', belly: '#d8f0a6', acc: '#ef4f73', glow: '#ffe63d*1', cloth: '#a06b42', relic: { acc: '#e23a5c' } },
  rex: { skin: '#f0e6cb', skin2: '#c0ae8b', belly: '#fff8e4', acc: '#ee3b41', cloth2: '#ffab3d', ivory: '#f7eed8', glow: '#2ff5d2*1', relic: { skin: '#d9ccb0', skin2: '#a5946f', belly: '#f6ecd2' } },
  pilot: { skin: '#3fa4ff*.22', skin2: '#2b6df2*.2', belly: '#bfeaff*.18', acc: '#ff8b2e', metal: '#d59a4a', trim: '#ffd684', glow: '#ffffff*1', relic: { skin: '#3b93f5*.12', skin2: '#2458d8*.1', belly: '#a8e4ff*.25', acc: '#ff7a1f' } },
  boulder: { skin: '#a2abc6', skin2: '#737c9c', belly: '#c9cfe2', acc: '#72c658', glow: '#ffb229*1', glow2: '#b98aff*.45', cloth2: '#58b04c', ivory: '#e9e4f2' },
  morel: { skin: '#f0557f', skin2: '#d9a48d', belly: '#fdebd3', acc: '#ff9587', glow: '#b9ff57*1', glow2: '#83dcff*.5', relic: { body: { skin: '#f3dcc0', skin2: '#d7b394', belly: '#fff6e6', acc: '#e8456f' } } },
  gawk: { skin: '#9068f2', skin2: '#6040c2', belly: '#ddcdff', acc: '#ff7cc2', glow: '#ffd62e*1', glow2: '#2fd8c4', relic: { acc: '#ff62b4' } },
};
// what each relic brings to whoever wears it
export const CUTS = {
  plate: { metal: '#3f4875', trim: '#ffc94a', cloth: '#2c2547', leather: '#39304f' },
  belt: { leather: '#7c4022', trim: '#ffc23d', cloth: '#4b3a63' },
  wishbone: { ivory: '#fff0cf' },
  shroud: { cloth: '#3d3478', cloth2: '#5a4ca6', trim: '#ffcf6a', ivory: '#f5e8d6' },
  collar: { leather: '#a3282f', metal: '#dfe6f7', trim: '#ffc94a', ivory: '#fff3dc' },
  thimble: { metal: '#c3cde8', trim: '#ffce63', leather: '#5a3550' },
};
export const wearing = (who, relic) => { const s = SKINS[who], r = s.relic ?? {}; return { head: palette(s, { ...r, body: undefined }.acc && r.skin ? { glow: s.glow } : {}), body: palette(s, r, r.body ?? {}, CUTS[relic] ?? {}) }; };
// the gate's own creatures are ink with something hot inside
export const gloom = (hot, body = '#3a2c66', light = '#57459a', more = {}) => palette({ skin: body, skin2: light, belly: '#6f5cb8', acc: hot, ink: '#120c20', white: '#f2e9ff', glow: hot + '*1', glow2: hot + '*.9', metal: '#4d4a78', trim: '#8d84c9', cloth: '#2a2148', cloth2: '#3a2f66', leather: '#2f2550', ivory: '#d9cff2', red: '#1a0a1c', pupil: '#140c22' }, more);

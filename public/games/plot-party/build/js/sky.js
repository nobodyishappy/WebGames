// Colours and light for a moment of the day.
import { lerp, mix3, hex, smooth } from './math.js';
import { dayPhase, LAMPS } from './village.js';

const look = (top, fog, sun, sky, ground, night) => ({ top: hex(top), fog: hex(fog), sun: hex(sun), sky: hex(sky), ground: hex(ground), night });
const DAY = look('#58b7e8', '#d6f0ea', '#8c7c5c', '#a3a8bd', '#6b6680', 0);
const DUSK = look('#6a58b8', '#ffab8a', '#a0603c', '#9a85a8', '#61507a', .55);
const NIGHT = look('#1b1a4b', '#48478f', '#3a477a', '#5f63a0', '#37345f', 1);
const DAWN = look('#7f8fe0', '#ffd0b8', '#8c6650', '#9c93b4', '#665a80', .35);
const KEYS = [[0, DAY], [.58, DAY], [.67, DUSK], [.74, NIGHT], [.92, NIGHT], [.97, DAWN], [1, DAY]];

export function skyAt(ms, wet) {
  const p = dayPhase(ms), i = KEYS.findIndex(([k]) => k > p), [ka, a] = KEYS[i - 1], [kb, b] = KEYS[i];
  const t = (p - ka) / (kb - ka), night = lerp(a.night, b.night, t);
  const dim = 1 - wet * .3, grey = [.55, .62, .7].map((v) => v * (1 - night * .6));
  const c = (k) => mix3(a[k], b[k], t);
  // the sun crosses by day; a moon takes over while the light is at its weakest
  const moon = p > .72 && p < .95, s = moon ? (p - .72) / .23 : (p < .72 ? (p + .05) / .77 : (p - .95) / .77);
  const arc = lerp(-.95, .95, s);
  const fade = Math.min(1, Math.abs(p - .72) * 60, Math.abs(p - .95) * 60);
  const flicker = 1 + Math.sin(ms / 90) * .06 + Math.sin(ms / 53) * .05;
  return {
    top: mix3(c('top'), grey, wet * .75), fog: mix3(c('fog'), grey, wet * .6),
    sun: c('sun').map((v) => v * fade * (1 - wet * .65)), sky: c('sky').map((v) => v * dim), ground: c('ground').map((v) => v * dim),
    sunDir: [arc, 1.05 - Math.abs(arc) * .45, .55], stars: smooth(.5, 1, night) * (1 - wet), night,
    fogRange: [55, 150], lampCol: [1, .62, .3],
    lamps: new Float32Array([0, 1.1, 0, (.3 + night * .9) * flicker, ...LAMPS.flatMap(([x, z]) => [x, 2.3, z, night * .75]), 0, 0, 0, 0]),
  };
}
export const STUDIO = {
  top: [1, 1, 1], fog: [1, 1, 1], sun: [.55, .5, .42], sky: [.72, .72, .78], ground: [.5, .45, .55], sunDir: [.5, 1, .8], stars: 0, night: 0,
  fogRange: [900, 1000], lampCol: [0, 0, 0], lamps: new Float32Array(32),
};

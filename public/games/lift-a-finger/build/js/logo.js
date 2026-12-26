// The title, in bones.
import { C, bone } from './ink.js';
const LETTERS = { L: [3.9, '0,0 0,10|0,10 3.900,10'], I: [0, '0,0 0,10'], F: [3.9, '0,0 0,10|0,0 3.900,0|0,4.700 3,4.700'], T: [4.8, '0,0 4.800,0|2.400,0 2.400,10'], A: [5, '2.500,0 0,10|2.500,0 5,10|1.100,6.400 3.900,6.400'], N: [4.6, '0,0 0,10|0,0 4.600,10|4.600,0 4.600,10'], G: [5.6, '5.400,.900 1.300,.900|.300,2.200 .300,8|1.300,9.400 5.200,9.400|5.500,8.200 5.500,5.600'], E: [3.8, '0,0 0,10|0,0 3.800,0|0,4.900 3,4.900|0,10 3.800,10'], R: [4.8, '0,0 0,10|1.100,.200 4,.900|4.400,2 3.900,4.400|3.100,5.200 .900,5.400|2.300,6.300 4.800,10'] };
/** Draws the title h tall at (x, y) and returns its width. Without a canvas it only measures. */
export function logo(c, x, y, h) {
  const u = h / 10, w = u * 1.3, gap = u * 2.9; let at = x; const all = []; for (const ch of 'LIFT A FINGER') { if (ch === ' ') { at += u * 2.6; continue; } const [wide, s] = LETTERS[ch], tip = Math.sin(at * .7) * u * .22; for (const b of s.split('|')) { const [p, q] = b.split(' ').map(n => n.split(',').map(Number)); all.push([at + p[0] * u, y + p[1] * u + tip, at + q[0] * u, y + q[1] * u + tip]); } at += wide * u + gap; }
  if (c) { for (const b of all) { c.save(); c.translate(w * .22, w * .3); bone(c, ...b, w, C.ink, w * .5); c.restore(); } for (const b of all) bone(c, ...b, w, C.bone, Math.max(1.6, w * .17)); } return at - gap - x;
}

// Mort, who is not getting up. One of his hands is across the room, holding the marble.
import { C, circ, rr, ink, line, fill, bone } from './ink.js';
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

/** mood: doze, watch, wow, sad or yay. look is the point he is watching, in room coordinates. */
export function drawMort(c, side, { mood = 'watch', look = [600, 300], t = 0, since = 9 } = {}) {
  c.save(); let [lx, ly] = look; if (side === 'right') { c.translate(1200, 0); c.scale(-1, 1); lx = 1200 - lx; }
  const yay = mood === 'yay', wow = mood === 'wow', sad = mood === 'sad', doze = mood === 'doze', hop = yay ? Math.abs(Math.sin(t * 9)) * 7 : 0;
  // the chair's back and wing
  ink(c, 'M6,592V452Q4,414 40,412Q80,410 84,446L96,592z', C.purple, { shade: 'M54,400h60v200h-40z', tone: '#2c1a4a80' }); line(c, 'M20,470q26,10 54,0M18,505q28,10 60,0', 1.8, '#5b3f80'); for (const [x, y] of [[30, 448], [56, 448], [44, 488]]) fill(c, circ(x, y, 2.8), '#5b3f80');
  c.save(); c.translate(0, -hop);
  // dressing gown
  const g = Math.sin(t * 1.7) * 1.2; ink(c, new Path2D(`M40,572Q34,${512 - g} 54,${500 - g}h28Q106,${506 - g} 108,572z`), C.red, { extra: c => { for (let x = 30; x < 120; x += 13) line(c, `M${x},495L${x - 6},575`, 3, C.cream); } }); ink(c, 'M60,500l10,24l11,-24z', C.bone, { w: 2.2 }); line(c, 'M64,507h12M67,513h7', 1.8);
  // skull
  const tilt = cl((lx - 70) / 1100, 0, 1) * .12 - .02 + cl((460 - ly) / 460, -.3, 1) * -.16 + (doze ? .22 + Math.sin(t * 1.3) * .03 : 0) + (sad ? .16 : 0);
  c.save(); c.translate(70, 470 - g); c.rotate(tilt); const jaw = wow ? 11 : yay ? 6 + Math.sin(t * 18) * 3 : doze ? 2 + Math.sin(t * 1.3) * 2 : 0;
  ink(c, new Path2D(`M-13,${12 + jaw}h27l-2,${10}q-1,5 -7,5h-10q-6,0 -7,-5z`), C.bone, { w: 2.4 }); if (jaw > 1) fill(c, new Path2D(`M-11,10h23v${jaw + 4}h-23z`), C.ink);
  ink(c, 'M-27,-8C-29,-42 29,-42 28,-8C28,3 20,5 18,11L16,17H-14L-17,11C-20,5 -27,3 -27,-8z', C.bone, { shade: 'M10,-40h22v58h-22z', tone: '#b0703c60' });
  line(c, new Path2D(`M-10,17v-6M-4,17v-6M2,17v-6M8,17v-6M14,16v-5M-8,${jaw + 13}v5M-2,${jaw + 13}v5M4,${jaw + 13}v5M10,${jaw + 13}v5`), 1.5); fill(c, 'M1,0l-4,6q3,2 4,0q2,2 5,0z', C.ink);
  const dx = lx - 70, dy = ly - 460, d = Math.hypot(dx, dy) || 1, open = wow ? 1.22 : 1;
  for (const x of [-11, 13]) {
    fill(c, circ(x, -8, 8.4 * open, 9.4 * open), C.ink); if (yay) { line(c, `M${x - 5},-6q5,-7 10,0`, 2.8, C.yellow); continue; } if (doze) { fill(c, rr(x - 10, -19, 20, 13, 2), C.bone); line(c, `M${x - 7},-6q7,4 14,0`, 2); continue; }
    fill(c, circ(x + dx / d * 4, -8 + dy / d * 4.6, wow ? 3.6 : 3), C.yellow); if (!wow) { const k = sad ? 5 : 3; c.save(); c.translate(x, -14); c.rotate(sad ? (x < 0 ? -.3 : .3) : 0); fill(c, rr(-10, -7, 20, k + 4, 1), C.bone); line(c, `M-8,${k - 3}h16`, 2.4); c.restore(); }
  }
  // nightcap
  const sway = Math.sin(t * 1.9) * 2 + hop; ink(c, new Path2D(`M-27,-20Q-24,-50 4,-50Q-36,-62 ${-44},${-24 + sway}Q-36,-40 -27,-20z`), C.blue, { shade: 'M-50,-40h30v30h-30z', tone: '#17466f90' }); ink(c, 'M-27,-20Q-22,-50 6,-48Q26,-44 28,-20z', C.blue, { shade: 'M8,-50h24v32h-24z', tone: '#17466f90' }); ink(c, 'M-30,-23Q0,-34 31,-23q3,7 -2,8Q0,-25 -28,-15q-5,-2 -2,-8z', C.cream, { w: 2.4 }); ink(c, circ(-44, -18 + sway, 6.5), C.cream, { w: 2.2 });
  c.restore(); c.restore();
  // legs on nothing in particular, slippers
  bone(c, 92, 560, 132, 545, 9); bone(c, 134, 547, 140, 584, 9); ink(c, 'M128,592q-1,-12 9,-12q9,0 12,5q10,0 9,7z', C.teal, { w: 2.4 }); fill(c, circ(150, 583, 3), C.yellow);
  // the arm of the chair, and his arm, which ends early
  ink(c, 'M52,592V544Q52,528 70,528H104Q120,528 120,544V592z', C.purple, { shade: 'M92,526h30v70h-30z', tone: '#2c1a4a80' }); line(c, 'M60,592v5M112,592v5', 6);
  const lift = yay ? .95 + Math.sin(t * 14) * .2 : wow ? .4 : sad ? .08 : 0; c.save(); c.translate(62 + lift * 30, 526 - hop - lift * 8); c.rotate(-lift); bone(c, 32, 0, 58, 0, 7); ink(c, 'M-10,-10Q14,-15 40,-9V9Q14,12 -10,8z', C.red, { extra: c => { for (let x = -6; x < 40; x += 13) line(c, `M${x},-14v26`, 3, C.cream); } }); ink(c, rr(36, -10, 8, 20, 2), C.cream, { w: 2.2 }); c.restore();
  if (doze) for (let i = 0; i < 3; i++) { const k = (t * .35 + i / 3) % 1; c.globalAlpha = Math.sin(k * Math.PI); c.save(); c.translate(104 + k * 26, 440 - k * 52); c.scale(.6 + k * .7, .6 + k * .7); line(c, 'M0,0h10L0,12h10', 5); line(c, 'M0,0h10L0,12h10', 2.2, C.bone); c.restore(); } c.globalAlpha = 1;
  c.restore();
}

/** A speech bubble from Mort. */
export function say(c, side, text, age) {
  const k = ease(age * 8) * (1 - ease((age - 2.6) * 5)); if (!text || k <= 0) return;
  c.save(); c.translate(side === 'right' ? 1075 : 125, 432); c.scale(k, k); c.font = '700 21px Finger'; const w = c.measureText(text).width + 34, x = side === 'right' ? -w + 14 : -14;
  ink(c, new Path2D(`M${x + 20},-58h${w - 40}q20,0 20,20t-20,20H${side === 'right' ? 4 : 14}L0,-2L${side === 'right' ? -14 : -4},-18H${x + 20}q-20,0 -20,-20t20,-20z`), C.bone, { w: 2.6 }); c.fillStyle = C.ink; c.textBaseline = 'middle'; c.fillText(text, x + 17, -37); c.restore();
}

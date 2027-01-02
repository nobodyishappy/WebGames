// Paints the three fields, and the sheet of letters. Everything is drawn in table units: x to the right, y up the table.
import { table, BOSS, TOP } from './tables.js';
const K = 60, TAU = Math.PI * 2;
/** Letters for numbers on the field and in the air: 16 across, 8 down. Red is the letter, the rest of its ink is an outline. */
export const CHARS = '0123456789×+!?.,:%-/ABCDEFGHIJKLMNOPQRSTUVWXYZ♪$&\'→↑←↓●★', GLYPH = {};
export function atlas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.font = '900 96px Inter, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  [...CHARS].forEach((ch, i) => { const u = i % 16, v = i >> 4, X = u * 128 + 64, Y = v * 128 + 98; x.save(); x.beginPath(); x.rect(u * 128, v * 128, 128, 128); x.clip(); x.lineWidth = 18; x.strokeStyle = '#000'; x.strokeText(ch, X, Y); x.fillStyle = '#f00'; x.fillText(ch, X, Y); x.restore(); GLYPH[ch] = { u: u / 16, v: v / 8, w: x.measureText(ch).width / 128 }; }); GLYPH[' '] = { u: 0, v: 0, w: .22, blank: true }; return c;
}
const pen = () => { const c = document.createElement('canvas'); c.width = 30 * K; c.height = 44 * K; const x = c.getContext('2d'); x.setTransform(K, 0, 0, -K, 14 * K, 38 * K); x.lineCap = 'round'; x.lineJoin = 'round'; return [c, x]; };
const write = (x, text, px, py, size, color, { turn = 0, font = '900', space = 0, align = 'center' } = {}) => { x.save(); x.translate(px, py); x.scale(1, -1); x.rotate(-turn); x.font = `${font} ${size}px Inter, sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; if ('letterSpacing' in x) x.letterSpacing = space + 'px'; x.fillText(text, 0, 0); x.restore(); };
const disc = (x, px, py, r, fill) => { x.beginPath(); x.arc(px, py, r, 0, TAU); x.fillStyle = fill; x.fill(); }, hoop = (x, px, py, r, w, color) => { x.beginPath(); x.arc(px, py, r, 0, TAU); x.lineWidth = w; x.strokeStyle = color; x.stroke(); };
const line = (x, pts, w, color) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.lineWidth = w; x.strokeStyle = color; x.stroke(); }, poly = (x, pts, fill) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = fill; x.fill(); };
const rnd = (s) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };

const PAINT = [
  (x) => { // a dance floor, a spinning record, and a song coming down the stairs
    const g = x.createLinearGradient(0, 36, 0, -4); g.addColorStop(0, '#7a1d78'); g.addColorStop(.45, '#3d1470'); g.addColorStop(1, '#1c0c40'); x.fillStyle = g; x.fillRect(-14, -6, 30, 44);
    for (let i = -6; i < 7; i++) for (let j = -2; j < 18; j++) if ((i + j) % 2 === 0) { const v = ((i * 7 + j * 13) % 5 + 5) % 5; x.fillStyle = ['#ff3da022', '#ffffff10', '#ffb02e1a', '#8a5bff26', '#00000028'][v]; x.fillRect(i * 2 + .04, j * 2 + .04, 1.92, 1.92); } for (let i = -6; i < 7; i++) line(x, [[i * 2, -4], [i * 2, 36]], .035, '#0e0526aa'); for (let j = -2; j < 18; j++) line(x, [[-10.4, j * 2], [12.8, j * 2]], .035, '#0e0526aa');
    for (let i = 0; i < 9; i++) { const r = 8.2 + i * 2.5; x.beginPath(); x.arc(0, 32.5, r, Math.PI * 1.13, Math.PI * 1.87); x.lineWidth = .95 - i * .09; x.strokeStyle = i % 2 ? `rgba(255,70,160,${.50 - i * .045})` : `rgba(255,178,46,${.46 - i * .04})`; x.stroke(); }
    disc(x, 0, 9.3, 3.55, '#08040f'); for (let i = 0; i < 11; i++) hoop(x, 0, 9.3, 3.4 - i * .17, .03, i % 3 ? '#3a2a4c' : '#5a4470'); hoop(x, 0, 9.3, 3.62, .14, '#ffb52e');
    for (const k of [-1, 1]) for (let n = 0; n < 5; n++) { x.beginPath(); for (let t = 0; t <= 40; t++) { const y = 24 - t * .36, px = k * (5.0 + Math.sin(t * .17) * 1.9 + n * .34 - .7); t ? x.lineTo(px, y) : x.moveTo(px, y); } x.lineWidth = .05; x.strokeStyle = '#ffe2b066'; x.stroke(); }
    for (const [px, py, s, q] of [[-6.4, 21.8, 1.5, .2], [6.1, 23.2, 1.3, -.2], [-3.9, 12.2, 1.6, -.15], [4.3, 12.3, 1.5, .25], [-1.9, 14.1, 1, .3], [2.2, 23.3, 1.1, .1]]) write(x, '♪', px, py, s, '#ffd98acc', { turn: q, font: '700' });
  },
  (x) => { // bathroom tiles, with a great plughole
    x.fillStyle = '#06323e'; x.fillRect(-14, -6, 30, 44); const r = rnd(7); for (let j = -5; j < 40; j++) for (let i = -12; i < 15; i++) { const d = Math.hypot(i + .5, j + .5 - 9.3), v = r(), w = Math.sin(i * .55 + Math.sin(j * .33) * 1.7) + Math.cos(j * .42); let c = v < .1 ? '#1b9aa2' : v < .55 ? '#0f6d7c' : '#0c5f70'; if (w > 1.05) c = v < .5 ? '#21b0ad' : '#179c9f'; if (w < -1.1) c = v < .5 ? '#0a4c5f' : '#0b5467'; if (Math.abs(d - 5.2) < .55) c = v < .5 ? '#ff8c69' : '#f27556'; x.fillStyle = c; x.beginPath(); x.roundRect(i + .05, j + .05, .9, .9, .1); x.fill(); x.fillStyle = '#ffffff14'; x.fillRect(i + .1, j + .78, .8, .1); }
    for (let i = 0; i < 9; i++) { const y = 24.6 - i * 1.05; for (let k = -6; k <= 6; k++) { const px = k * 1.7 + (i % 2) * .85; if (Math.abs(px) > 9.6 || i > 2 + (k * k % 5)) continue; x.beginPath(); x.arc(px, y, .84, Math.PI, TAU); x.lineWidth = .11; x.strokeStyle = '#bff6ee5a'; x.stroke(); } }
    disc(x, 0, 9.3, 3.5, '#d4e0e2'); disc(x, 0, 9.3, 3.15, '#93a7ad'); disc(x, 0, 9.3, 2.95, '#04181f'); for (let k = 0; k < 3; k++) { x.beginPath(); for (let t = 0; t < 60; t++) { const a = t * .13 + k * TAU / 3, q = 2.85 - t * .046; t ? x.lineTo(Math.cos(a) * q, 9.3 + Math.sin(a) * q) : x.moveTo(Math.cos(a) * q, 9.3 + Math.sin(a) * q); } x.lineWidth = .17; x.strokeStyle = '#1e7f8c88'; x.stroke(); }
    for (const [px, py, s] of [[-5.5, 22.6, .5], [-6.3, 23.4, .28], [5.9, 23.4, .45], [-3.4, 13, .3], [3.6, 12.6, .42], [4.4, 13.3, .22], [-4.5, 12.2, .5], [8.7, 15.2, .35], [2.9, 16.9, .3]]) { hoop(x, px, py, s, .07, '#e8fffcb0'); disc(x, px - s * .35, py + s * .35, s * .15, '#e8fffcb0'); }
  },
  (x) => { // green marble and a great deal of gold
    x.fillStyle = '#0b2a22'; x.fillRect(-14, -6, 30, 44); const r = rnd(23); for (let i = 0; i < 240; i++) { let px = r() * 30 - 14, py = r() * 44 - 6, a = r() * 6.3; x.beginPath(); x.moveTo(px, py); const n = 10 + r() * 24; for (let k = 0; k < n; k++) { a += (r() - .5) * .9; px += Math.cos(a) * .32; py += Math.sin(a) * .32; x.lineTo(px, py); } x.lineWidth = .02 + r() * r() * .20; x.strokeStyle = r() < .6 ? `rgba(70,170,130,${.05 + r() * .16})` : `rgba(210,240,215,${.03 + r() * .13})`; x.stroke(); }
    for (let i = 0; i < 23; i++) { const a = Math.PI * (1.06 + i / 22 * .88), a2 = a + .034, r0 = 7.6, r1 = i % 2 ? 23 : 16.5; poly(x, [[Math.cos(a) * r0, 32.5 + Math.sin(a) * r0], [Math.cos(a2) * r0, 32.5 + Math.sin(a2) * r0], [Math.cos(a + .05) * r1, 32.5 + Math.sin(a + .05) * r1], [Math.cos(a - .016) * r1, 32.5 + Math.sin(a - .016) * r1]], i % 2 ? '#d99a3a5c' : '#d99a3a88'); } for (const q of [7.4, 7.75]) { x.beginPath(); x.arc(0, 32.5, q, Math.PI, TAU); x.lineWidth = .14; x.strokeStyle = '#eab04a'; x.stroke(); }
    for (const k of [-1, 1]) { line(x, [[k * 9.55, 2], [k * 9.55, 24.4]], .09, '#eab04a'); line(x, [[k * 9.25, 2], [k * 9.25, 24.4]], .04, '#eab04a'); for (let i = 0; i < 4; i++) { const s = 1.2 + i * .55; line(x, [[k * (6.8 - s), 13.6], [k * 6.8, 13.6 + s], [k * (6.8 + s * .9), 13.6], [k * 6.8, 13.6 - s], [k * (6.8 - s), 13.6]], .06, '#eab04a66'); } }
    disc(x, 0, 9.3, 3.6, '#071a15'); hoop(x, 0, 9.3, 3.6, .2, '#eab04a'); hoop(x, 0, 9.3, 3.25, .06, '#eab04a'); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; line(x, [[Math.cos(a) * 3.3, 9.3 + Math.sin(a) * 3.3], [Math.cos(a) * 3.52, 9.3 + Math.sin(a) * 3.52]], .05, '#eab04a'); }
    for (const [px, py, s] of [[-2.1, 23.6, 1.3], [2.1, 23.6, 1.3], [0, 18.6, 1.8]]) write(x, '$', px, py, s, '#eab04a99');
  },
];
export function field(i) {
  const [c, x] = pen(), T = table(i); PAINT[i](x); const ink = ['#ffe2ef', '#e9fffb', '#ffe9b8'][i];
  // names of the parts, where the ball passes them
  const label = (text, px, py, s = .44, turn = 0) => write(x, text, px, py, s, ink, { space: .07, font: '800', turn });
  // soft shadow where things meet the table
  x.save(); x.shadowColor = '#000'; x.shadowBlur = .55 * K; for (const w of T.walls) { if (w.look === 'none' || w.look === 'flap') continue; x.beginPath(); if (w.t === 'seg') { x.moveTo(w.ax, w.ay); x.lineTo(w.bx, w.by); } else if (w.t === 'bow') x.arc(w.x, w.y, w.r + .2, w.a0, w.a1); else x.arc(w.x, w.y, .05, 0, TAU); x.lineWidth = (w.t === 'seg' ? w.r : .3) * 2; x.strokeStyle = '#000c'; x.stroke(); } for (const p of T.parts) { if (p.sling) poly(x, [[p.side * 6, 11], [p.side * 6, 7.75], [p.side * 3.95, 6.63]], '#000c'); else if (p.type !== 'gate') disc(x, p.x, p.y, p.r, '#000c'); } disc(x, BOSS.x, BOSS.y, BOSS.r, '#000'); x.restore();
  for (const p of T.parts) { if (p.sling) continue; if (p.type === 'pad' && p.r > .9) { hoop(x, p.x, p.y, p.r + .42, .07, ink + '88'); } if (p.type === 'launcher') { hoop(x, p.x, p.y, 1.42, .08, ink + 'aa'); if (p.kind === 'cannon' && (p.y > 15.3 || Math.abs(p.x) > 3)) label('LAUNCHER', p.x, p.y - 2.75, .38); } }
  for (const k of [-1, 1]) label('SPRING', k * 9.15, 1.9 + .55, .30); write(x, 'PULL', 11.5, 6.6, .5, ink, { space: .1 }); write(x, '↓', 11.5, 5.8, .8, ink); x.fillStyle = '#0004'; x.fillRect(10.4, -3, 2.4, 25);
  const v = x.createLinearGradient(0, 4, 0, -3); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000a'); x.fillStyle = v; x.fillRect(-14, -6, 30, 10); return c;
}

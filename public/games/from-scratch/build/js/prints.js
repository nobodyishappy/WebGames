// Prints tickets on canvases. Each one has three layers: the paper (with what's under the foil), the scratch-off
// foil, and a map of which parts shine: red = rainbow foil, green = gloss, blue = raised.
import { pics } from './symbols.js';
import { money, byId } from './rules.js';
import { DESIGNS } from './designs.js';
export { DESIGNS };
const TAU = Math.PI * 2;
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** The outline of a scratch spot: c circle, e ellipse (an egg), x hexagon, r rounded box, p free path. */
export function spot(ctx, c, grow = 0) {
  ctx.beginPath();
  if (c.k === 'c') ctx.arc(c.x, c.y, c.r + grow, 0, TAU);
  else if (c.k === 'e') { const a = c.a + grow, b = c.b + grow; ctx.moveTo(c.x, c.y - b); ctx.bezierCurveTo(c.x + a * .8, c.y - b, c.x + a, c.y - b * .1, c.x + a, c.y + b * .28); ctx.bezierCurveTo(c.x + a, c.y + b * .75, c.x + a * .6, c.y + b, c.x, c.y + b); ctx.bezierCurveTo(c.x - a * .6, c.y + b, c.x - a, c.y + b * .75, c.x - a, c.y + b * .28); ctx.bezierCurveTo(c.x - a, c.y - b * .1, c.x - a * .8, c.y - b, c.x, c.y - b); }
  else if (c.k === 'x') { for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + TAU / 12; ctx.lineTo(c.x + Math.cos(a) * (c.r + grow * 1.15), c.y + Math.sin(a) * (c.r + grow * 1.15)); } ctx.closePath(); }
  else if (c.k === 'r') ctx.roundRect(c.x - c.w / 2 - grow, c.y - c.h / 2 - grow, c.w + grow * 2, c.h + grow * 2, Math.max(0, (c.q ?? 6) + grow));
  else c.path(ctx, grow);
}
export const span = c => c.r ? c.r * 2 : c.a ? c.a * 2 : Math.min(c.w, c.h);
/** The cut edge of the ticket. */
function edge(ctx, w, h, kind) {
  ctx.beginPath(); const bite = (x0, y0, x1, y1, r, gap) => { const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / gap), dx = (x1 - x0) / len, dy = (y1 - y0) / len, a = Math.atan2(dy, dx); for (let i = 0; i < n; i++) { const m = (i + .5) * len / n; ctx.lineTo(x0 + dx * (m - r), y0 + dy * (m - r)); ctx.arc(x0 + dx * m, y0 + dy * m, r, a + Math.PI, a, true); } ctx.lineTo(x1, y1); };
  const wave = (x0, y0, x1, y1, gap) => { const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / gap), a = Math.atan2(y1 - y0, x1 - x0), r = len / n / 2; for (let i = 0; i < n; i++) { const m = (i + .5) / n; ctx.arc(x0 + (x1 - x0) * m, y0 + (y1 - y0) * m, r, a + Math.PI, a, false); } };
  if (kind === 'round') return ctx.roundRect(1, 1, w - 2, h - 2, 15); if (kind === 'card') return ctx.roundRect(1, 1, w - 2, h - 2, 9);
  if (kind === 'wave') { const g = 8; ctx.moveTo(g, g); wave(g, g, w - g, g, 15); wave(w - g, g, w - g, h - g, 15); wave(w - g, h - g, g, h - g, 15); wave(g, h - g, g, g, 15); return ctx.closePath(); }
  ctx.moveTo(1, 1); if (kind === 'stamp') { bite(1, 1, w - 1, 1, 3.1, 10); bite(w - 1, 1, w - 1, h - 1, 3.1, 10); bite(w - 1, h - 1, 1, h - 1, 3.1, 10); bite(1, h - 1, 1, 1, 3.1, 10); } else { bite(1, 1, w - 1, 1, 2.1, 7); ctx.lineTo(w - 1, h - 1); bite(w - 1, h - 1, 1, h - 1, 2.1, 7); } ctx.closePath();
}
/** Fine wavy security lines, like the ones on banknotes. */
export function guilloche(ctx, x, y, w, h, c, gap = 4.2) { ctx.strokeStyle = c; ctx.lineWidth = .55; for (let i = -2; i < h / gap + 2; i++) { ctx.beginPath(); for (let k = 0; k <= w; k += 4) ctx.lineTo(x + k, y + i * gap + Math.sin(k * .16 + i * .5) * 2.2); ctx.stroke(); } }
export const text = (ctx, s, x, y, size, color, { align = 'center', font = 'Till', weight = 700, max } = {}) => { ctx.font = `${weight} ${size}px ${font}, "Segoe UI", system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(s, x, y, max); };
const pic = (ctx, id, x, y, s) => pics[id] && ctx.drawImage(pics[id], x - s / 2, y - s / 2, s, s);
const SUITS = ['♠', '♥', '♣', '♦'], RANK = r => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[r] ?? r;

/** What one scratched spot shows. */
function inside(ctx, t, i, c) {
  const q = t.cells[i], s = span(c); let put = q.s;
  if (t.id === 'bus') { if (q.s === 'win') return text(ctx, String(q.v), c.x, c.y + s * .2, s * .56, '#b3192e'); if (q.s === 'moon') pic(ctx, 'moon', c.x, c.y - 9, 42); else text(ctx, String(q.v), c.x, c.y + 4, 34, '#1a2350'); return text(ctx, money(q.x * t.unit), c.x, c.y + 23, 15, '#b3192e', { max: c.w - 10 }); }
  if (t.id === 'house' && q.s === 'card') { const red = q.suit % 2, col = red ? '#c4142f' : '#1c1a2b'; text(ctx, String(RANK(q.rank)), c.x, c.y + 3, 38, col); return text(ctx, SUITS[q.suit], c.x, c.y + 32, 30, col, { font: 'system-ui' }); }
  if (t.id === 'dragon' && q.s === 'gold') { pic(ctx, 'gold', c.x, c.y - 4, 50); if (q.n) { ctx.fillStyle = ['', '#1d7a46', '#1d5fae', '#c0572a', '#b3192e', '#7a1fa0', '#000', '#000', '#000'][q.n]; ctx.beginPath(); ctx.arc(c.x + 20, c.y + 18, 11.5, 0, TAU); ctx.fill(); text(ctx, String(q.n), c.x + 20, c.y + 24.5, 17, '#fff'); } return; }
  const price = { peas: 1, fry: 1, socks: 1, stars: 1 }[t.id], def = byId[t.id]?.syms.find(d => d.id === q.s);
  pic(ctx, put, c.x, c.y - (t.id === 'goose' ? -2 : 5), s * (t.id === 'goose' ? .86 : .66));
  let note = ''; if (def?.x > 0) note = t.id === 'hot' ? '×' + def.x : money(def.x * t.unit); if (q.s === 'wasp') note = 'OUCH'; if (q.s === 'ghost') note = 'GONE'; if (q.s === 'dog') note = 'WOOF';
  if (note) text(ctx, note, c.x, c.y + s * (c.k === 'x' ? .37 : .42), s * (t.id === 'fish' ? .24 : .175), '#5a2036', { max: s * .8 });
}
/** Colour of the pale paper under each spot. */
const PAPER = ['#fffdf4', '#f1e7d3'];
const blank = {};
function empty(id, k, t) {
  const d = DESIGNS[id], cv = canvas(d.w * k, d.h * k), ctx = cv.getContext('2d'); ctx.scale(k, k); ctx.save(); edge(ctx, d.w, d.h, d.edge); ctx.clip(); d.paper(ctx, t);
  if (!d.open) for (const c of d.cells) {
    ctx.save(); const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, span(c) * .7); g.addColorStop(0, d.well?.[0] ?? PAPER[0]); g.addColorStop(1, d.well?.[1] ?? PAPER[1]); spot(ctx, c, 1); ctx.fillStyle = g; ctx.fill(); ctx.clip(); const s = span(c) + 14; guilloche(ctx, c.x - s, c.y - s, s * 2, s * 2, d.lines ?? 'rgba(160,110,60,.28)');
    spot(ctx, c, 1); ctx.strokeStyle = 'rgba(60,20,30,.28)'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); spot(ctx, c, 1.5); ctx.strokeStyle = d.rim ?? 'rgba(40,15,25,.75)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore(); return cv;
}
/** The paper layer. t is a dealt ticket, or null for the empty design. */
export function paper(id, t, k) {
  const d = DESIGNS[id]; if (d.each) return empty(id, k, t); const base = blank[id + k] ??= empty(id, k, null), cv = canvas(base.width, base.height), ctx = cv.getContext('2d'); ctx.drawImage(base, 0, 0); ctx.scale(k, k); d.live?.(ctx, t);
  if (t?.cells) for (const [i, c] of (t.spots ?? d.cells).entries()) { ctx.save(); if (!d.open) { spot(ctx, c, 1); ctx.clip(); } inside(ctx, t, i, c); ctx.restore(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); return cv;
}
/** The scratch-off layer: a metallic print, only where there is something to scratch. */
export function foil(id, k) {
  const d = DESIGNS[id], cv = canvas(d.w * k, d.h * k), ctx = cv.getContext('2d'); ctx.scale(k, k);
  for (const c of d.foilArea ?? d.cells) { ctx.save(); spot(ctx, c, d.open ? 0 : -.5); ctx.clip(); const s = c.box ?? [c.x - span(c), c.y - span(c), span(c) * 2, span(c) * 2], g = ctx.createLinearGradient(s[0], s[1], s[0] + s[2], s[1] + s[3]); d.foil.forEach((v, i) => g.addColorStop(i / (d.foil.length - 1), v)); ctx.fillStyle = g; ctx.fillRect(...s); d.cover?.(ctx, c); ctx.restore(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); return cv;
}
/** Where the ticket shines. */
export function gloss(id, k) {
  const d = DESIGNS[id], cv = canvas(d.w * k, d.h * k), ctx = cv.getContext('2d'); ctx.scale(k, k); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, d.w, d.h); ctx.globalCompositeOperation = 'lighter'; d.gloss?.(ctx); return cv;
}
/** A small picture of the unscratched ticket, for the table and the shelves. */
export function mini(id, width) {
  const d = DESIGNS[id], k = width / d.w, cv = paper(id, null, k), ctx = cv.getContext('2d'); ctx.drawImage(foil(id, k), 0, 0); return cv;
}
/** Rings the winning spots in red pen. */
export function ring(ctx, k, spots, list, color = '#d5122e') {
  ctx.save(); ctx.scale(k, k); ctx.strokeStyle = color; ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = .9;
  for (const i of list) { const c = spots[i], a = (c.r ?? c.a ?? c.w / 2) * 1.06 + 2, b = (c.r ?? c.b ?? c.h / 2) * 1.06 + 2, r0 = Math.random() * TAU, tilt = (Math.random() - .5) * .3; ctx.beginPath(); for (let j = 0; j <= 44; j++) { const q = r0 + j / 40 * TAU, w = 1 + Math.sin(q * 2 + r0) * .035 + j / 44 * .07; const x = Math.cos(q) * a * w, y = Math.sin(q) * b * w; ctx.lineTo(c.x + x * Math.cos(tilt) - y * Math.sin(tilt), c.y + x * Math.sin(tilt) + y * Math.cos(tilt)); } ctx.lineWidth = 3.4; ctx.stroke(); }
  ctx.restore();
}
/** Which spot each point of the ticket belongs to: 0 nothing, 1.. spots, 255 foil with nothing under it. One value per game unit. */
export function plan(id, spots) {
  const d = DESIGNS[id], cv = canvas(d.w, d.h), ctx = cv.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(d.w * d.h), fill = (c, v) => { ctx.clearRect(0, 0, d.w, d.h); spot(ctx, c, 0); ctx.fillStyle = '#fff'; ctx.fill(); const px = ctx.getImageData(0, 0, d.w, d.h).data; for (let i = 0; i < out.length; i++) if (px[i * 4 + 3] > 127) out[i] = v; };
  for (const c of d.foilArea ?? []) fill(c, 255); spots.forEach((c, i) => fill(c, i + 1)); return out;
}

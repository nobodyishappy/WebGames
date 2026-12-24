// All drawings. A drawing is a list of layers: [svg path, fill, stroke width (default 3), stroke colour].
import { ITEMS } from './items.js';
import { SIZE } from './machine.js';
export const INK = '#1b1a2e', C = { coral: '#f4694c', deep: '#c8432f', butter: '#ffcf56', foam: '#f3efdc', teal: '#2f9c95', sea: '#1d5c6b', moss: '#8cb85c', plum: '#7a4a78', steel: '#a9b8c0', shade: '#7c8d98', pink: '#f7a6a0', rust: '#b5643c', sky: '#8fd3d6' };
const cache = new Map();
const path = (d) => { let p = cache.get(d); if (!p) cache.set(d, p = new Path2D(d)); return p; };
export function layers(c, list) {
  c.lineJoin = c.lineCap = 'round';
  for (const [d, fill, w = 3, stroke = INK] of list) {
    const p = path(d);
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (w) { c.lineWidth = w; c.strokeStyle = stroke; c.stroke(p); }
  }
}
const O = (x, y, r, q = r) => `M${x - r} ${y}a${r} ${q} 0 1 0 ${r * 2} 0a${r} ${q} 0 1 0 ${-r * 2} 0z`;
const W = '#ffffffb0';
const spikes = (n, r, R) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, q = i % 2 ? r : R; return `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`; }).join('') + 'z';

const THINGS = {
  fork: [['M-37 -4H7Q11 -11 19 -12H37V-7H25V-3H37V3H25V7H37V12H19Q11 11 7 4H-37A4 4 0 0 1 -37 -4z', C.steel], ['M-34 -1H4', 0, 2, W]],
  cap: [[spikes(12, 13, 16), C.coral], [O(0, 0, 10), C.deep, 0], ['M-5 -5A7 7 0 0 1 5 -5', 0, 2.5, W], ['M-4 3H4', 0, 3, C.foam]],
  marble: [[O(0, 0, 9), C.sky, 2.5], ['M-6 3Q0 -7 6 -2Q1 6 -6 3z', C.teal, 0], [O(-3, -4, 2), '#fff', 0]],
  lid: [['M-34 11Q-30 -10 0 -10T34 11z', C.steel], ['M-7 -10V-16Q0 -24 7 -16V-10z', C.coral], ['M-25 4Q-19 -4 -8 -5', 0, 2.5, W], ['M-34 11H34', 0, 4]],
  cork: [['M-16 -10H12Q16 0 12 10H-16Q-12 0 -16 -10z', '#d9a066'], [O(-6, -3, 1.5), C.rust, 0], [O(3, 4, 2), C.rust, 0], [O(6, -4, 1.4), C.rust, 0], [O(-4, 5, 1.2), C.rust, 0]],
  soap: [['M-13 -11H13A9 9 0 0 1 22 -2V3A9 9 0 0 1 13 12H-13A9 9 0 0 1 -22 3V-2A9 9 0 0 1 -13 -11z', C.pink], ['M-10 -5H10A5 5 0 0 1 10 5H-10A5 5 0 0 1 -10 -5z', 0, 2, '#d3706f'], ['M-15 -7H-4', 0, 2.5, W]],
  plaster: [['M-18 -8H18A8 8 0 0 1 18 8H-18A8 8 0 0 1 -18 -8z', '#eab988'], ['M-8 -8H8V8H-8z', C.foam, 2], ['M-3 -3v0M3 -3v0M-3 3v0M3 3v0', 0, 2.5, '#c78b5a'], ['M-19 -2v0M-14 3v0M14 -2v0M19 3v0', 0, 2.5, '#c78b5a']],
  plunger: [['M-38 -4H12V4H-38A4 4 0 0 1 -38 -4z', '#d9a066'], ['M12 -7Q14 -16 27 -16Q23 0 27 16Q14 16 12 7z', C.deep], ['M27 -16Q32 0 27 16', 0, 4], ['M17 -9Q20 -11 22 -11', 0, 2.5, W]],
  wrench: [['M-24 -6H16Q20 -15 34 -14L36 -8L26 -5V5L36 8L34 14Q20 15 16 6H-24A9 9 0 1 1 -24 -6z', C.shade], [O(-30, 0, 4), INK, 0], ['M-18 -2H12', 0, 2.5, W]],
  shard: [['M-17 10L-13 1L-4 -3L3 -21L8 -13L10 1L18 11L6 14L-6 13z', '#bfe8dc'], ['M3 -16L1 -2L-8 9M10 2L2 12', 0, 2, '#fff']],
  urchin: [[spikes(13, 11, 21), C.plum, 2.5], [O(0, 0, 11), '#5a3560', 0], [O(-4, -1, 2.6), '#fff', 0], [O(4, -1, 2.6), '#fff', 0], [O(-3.4, -.5, 1.3), INK, 0], [O(3.4, -.5, 1.3), INK, 0]],
  jelly: [['M-7 2Q-12 8 -7 15M0 2Q5 10 0 17M7 2Q12 8 7 15', 0, 6], ['M-7 2Q-12 8 -7 15M0 2Q5 10 0 17M7 2Q12 8 7 15', 0, 2.5, C.pink], ['M-19 1Q-18 -18 0 -18T19 1Q14 6 9 1Q5 6 0 1Q-5 6 -9 1Q-14 6 -19 1z', '#c38bd0'], ['M-11 -7Q-8 -13 -2 -13', 0, 2.5, W], [O(-5, -4, 1.7), INK, 0], [O(5, -4, 1.7), INK, 0]],
  battery: [['M22 -4H26V4H22z', C.steel], ['M-22 -9H22V9H-22z', INK], ['M-22 -9H-4V9H-22z', C.butter, 0], ['M-15 0H-9M-12 -3V3M8 0H15', 0, 2.5, C.foam], ['M-19 -6H-8', 0, 2, W]],
  sponge: [['M-23 -9Q-20 -14 -13 -12Q0 -15 13 -12Q22 -14 23 -7Q21 0 23 8Q20 14 12 12Q0 15 -12 12Q-22 14 -23 7Q-21 0 -23 -9z', C.butter], [O(-12, -4, 3), '#dfa63a', 0], [O(2, 4, 4), '#dfa63a', 0], [O(13, -4, 3), '#dfa63a', 0], [O(-8, 6, 2), '#dfa63a', 0], [O(3, -7, 1.8), '#dfa63a', 0], [O(15, 6, 2), '#dfa63a', 0]],
  duck: [['M-20 1Q-15 3 -9 0Q-2 -3 0 -6Q-4 -18 7 -19Q17 -18 16 -8Q15 -3 12 -1Q18 4 15 11Q12 18 -5 17Q-20 17 -20 1z', C.butter], ['M15 -10L23 -7L15 -4z', C.coral, 2.5], [O(9, -11, 2), INK, 0], ['M-11 7Q-5 13 3 7', 0, 2.5, '#d99a2b'], ['M2 -13Q4 -16 7 -16', 0, 2.5, W]],
  brush: [['M-36 0H36', 0, 7], ['M-36 0H36', 0, 3, C.steel], ['M-4 -8L0 -11L4 -8L8 -12L12 -9L16 -12L20 -9L24 -12L28 -9L32 -11L36 -7V7L32 11L28 9L24 12L20 9L16 12L12 9L8 12L4 8L0 11L-4 8z', C.teal], ['M3 -5V5M11 -6V6M19 -6V6M27 -6V6', 0, 2, C.sky]],
  dentures: [['M-18 -3Q-18 -15 0 -15T18 -3z', C.pink], ['M-18 3Q-18 15 0 15T18 3z', C.pink], ['M-14 -4V1H-7V-4M-7 1H0V-4M0 1H7V-4M7 1H14V-4', C.foam, 2], ['M-14 4V-1M-14 4H14V-1', 0, 0], ['M-13 3H13V7H-13zM-6 3V7M1 3V7M7 3V7', C.foam, 2], ['M18 0H25M25 -5V5', 0, 3]],
  oyster: [['M-20 4Q-18 -11 -2 -13Q17 -14 22 2Q12 9 -2 10Q-16 11 -20 4z', C.shade], ['M-19 4Q-4 -4 22 2Q14 15 0 15Q-16 14 -19 4z', C.steel], [O(3, 1, 5), '#fff', 2.5], ['M-10 -7Q-4 -10 2 -10M-13 9Q-4 12 6 11', 0, 2, W]],
  hook: [['M0 -21V6Q-1 17 -10 16Q-19 15 -20 4L-15 9', 0, 9], [O(0, -26, 5), C.steel], [O(0, -26, 1.6), INK, 0], ['M0 -21V6Q-1 17 -10 16Q-19 15 -20 4L-15 9', 0, 4.5, C.steel]],
  anchor: [['M-4 -20H4V-17H13V-11H4V13Q14 12 18 7L14 3L27 1V15L23 11Q14 24 0 24T-23 11L-27 15V1L-14 3L-18 7Q-14 12 -4 13V-11H-13V-17H-4z', C.sea], [O(0, -26, 6), C.sea], [O(0, -26, 2.2), INK, 0], ['M0 -9V14', 0, 2.5, '#5fa3ab']],
  cracker: [['M22 0Q29 -1 28 -8Q29 -14 34 -13', 0, 3], [spikes(5, 3, 6).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${+x + 35} ${+y - 13}`), C.butter, 2], ['M-26 -9H18Q23 0 18 9H-26Q-30 0 -26 -9z', C.coral], ['M-16 -9H-8V9H-16zM6 -9H12V9H6z', C.foam, 0], ['M-22 -5H12', 0, 2.5, W]],
  token: [[O(0, 0, 15.5), C.butter], [O(0, 0, 11), 0, 2, '#c98a22'], ['M-5 5V-1Q-6 -7 0 -7T5 -1V5M-5 1H5', 0, 3, '#a86a1c'], ['M-10 -8Q-7 -12 -2 -13', 0, 2, W]],
  magnet: [['M-19 -20H-7V2Q-6 6 0 6T7 2V-20H19V2Q17 18 0 18T-19 2z', C.coral], ['M-19 -20H-7V-11H-19zM7 -20H19V-11H7z', C.foam], ['M-14 -6V2Q-12 10 -6 12', 0, 2.5, W]],
  spring: [['M-24 8L-20 -9L-13 9L-7 -9L0 9L6 -9L13 9L19 -9L24 8', 0, 8], ['M-24 8L-20 -9L-13 9L-7 -9L0 9L6 -9L13 9L19 -9L24 8', 0, 4, C.moss]],
  sardines: [['M-19 -10H19A9 9 0 0 1 27 0A9 9 0 0 1 19 10H-19A9 9 0 0 1 -27 0A9 9 0 0 1 -19 -10z', C.steel], ['M-18 -5H18A5 5 0 0 1 18 5H-18A5 5 0 0 1 -18 -5z', C.sea, 2], ['M-16 -1H8L13 -4V3L8 0M-13 3H4', 0, 2.5, C.sky], [O(-13, -2, 1), INK, 0]],
  lint: [['M-14 4Q-21 -3 -13 -9Q-10 -18 0 -14Q11 -18 13 -8Q21 -3 15 5Q13 13 3 11Q-9 15 -14 4z', '#9a94a8'], ['M-9 0Q-6 -9 1 -5T9 -3M-4 6Q3 1 8 5M-1 -11Q4 -9 6 -10', 0, 1.8, '#6f6a80']],
  barnacle: [['M-14 13L-8 -9Q0 -15 8 -9L14 13Q0 17 -14 13z', '#cfc6b4'], [O(0, -9, 6, 3.4), INK, 0], ['M-8 9L-4 -3M0 11V-2M8 9L4 -3', 0, 2, '#91877a']],
  bill: [['M-20 -13H21L19 -7L21 -1L19 5L21 13H-20z', C.foam], ['M-14 -7H2M-14 -1H12M-14 5H6', 0, 2, C.shade], [O(12, 6, 5), 0, 2.5, C.deep], ['M9 9L15 3', 0, 2, C.deep]],
};
/** Draw a thing centred on its own coordinates. */
export const thing = (c, id) => layers(c, THINGS[id]);
export function body(c, b, glow) {
  c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.scale(SIZE, SIZE); c.translate(-b.ox / SIZE, -b.oy / SIZE);
  if (glow || b.item.up) { c.save(); c.shadowColor = glow ? '#fff' : C.butter; c.shadowBlur = glow ? 16 : 11; thing(c, b.item.id); c.restore(); }
  thing(c, b.item.id); c.restore();
}
/** A canvas picture of a thing, for buttons and cards. */
export function picture(it, size = 76) {
  const el = document.createElement('canvas'), r = Math.min(2, devicePixelRatio || 1); el.width = el.height = size * r; el.style.width = el.style.height = size + 'px'; el.setAttribute('aria-hidden', 'true');
  const c = el.getContext('2d'), n = ITEMS[it.id].count ? 3 : 1; c.scale(r, r); c.translate(size / 2, size / 2);
  const k = size / (n > 1 ? 58 : 84); c.scale(k, k);
  if (n > 1) for (const [x, y] of [[-11, 7], [11, 8], [0, -10]]) { c.save(); c.translate(x, y); thing(c, it.id); c.restore(); }
  else { if (!['cap', 'token', 'bill'].includes(it.id)) c.rotate(-.45); thing(c, it.id); }
  return el;
}

const PARTART = {
  rubber: [['M-24 -20Q-26 8 -4 20L-1 13Q-15 4 -13 -20z', C.steel], ['M-15 9Q-10 17 -4 20L-1 13Q-6 10 -9 5z', C.coral], ['M24 -20Q26 8 4 20L1 13Q15 4 13 -20z', C.steel], ['M15 9Q10 17 4 20L1 13Q6 10 9 5z', C.coral]],
  long: [['M-8 -26Q-34 -2 -4 27L0 20Q-20 -2 0 -22z', C.butter], ['M8 -26Q34 -2 4 27L0 20Q20 -2 0 -22z', C.butter]],
  motor: [['M-24 -14H12V16H-24z', C.teal], ['M12 -6H26V6H12z', C.steel], ['M-16 -14V16M-8 -14V16M0 -14V16', 0, 3], ['M-20 16H8V22H-20z', C.shade]],
  filter: [['M-24 -20H24L8 4V24L-8 18V4z', C.steel], ['M-14 -13H14M-8 -6H8', 0, 2.5]],
  boot: [['M-14 -26H8V4Q26 6 26 20H-14z', C.rust], ['M-14 14H26V22H-14z', INK], ['M8 4Q26 6 26 14H8z', C.steel]],
  kettle: [['M-16 -8Q0 -34 16 -8', 0, 5], ['M-20 -8H18L30 -16L22 4Q22 22 0 22T-22 4z', C.moss], ['M-10 0L-4 8L-9 13', 0, 3], [O(0, -10, 4), C.butter]],
  tooth: [['M-18 -18Q0 -26 18 -18Q14 6 -4 26Q-6 4 -18 -18z', C.foam], ['M-18 -18Q0 -26 18 -18L14 -9Q0 -14 -13 -9z', C.pink]],
  slot: [['M-20 -24H20V24H-20z', C.coral], ['M-3 -14H3V4H-3z', INK], [O(0, 14, 6), C.butter]],
  bell: [['M-22 14Q-14 8 -14 -6Q-13 -22 0 -22T14 -6Q14 8 22 14z', C.butter], [O(0, 18, 6), C.rust], ['M-7 -8Q-6 -15 0 -15', 0, 3, W]],
  cling: [['M-20 6Q-28 -8 -14 -14Q-6 -26 8 -18Q24 -16 20 0Q24 14 8 16Q-10 22 -20 6z', '#9a94a8'], ['M4 -14L-8 4H2L-4 18L12 -2H2z', C.butter, 2.5]],
  snorkel: [['M16 -26V8Q14 22 0 20', 0, 10], ['M16 -26V8Q14 22 0 20', 0, 5, C.coral], ['M-26 -12H6V6H-6L-10 1L-14 6H-26z', C.sky]],
  thermos: [['M-12 -14H12V24H-12z', C.teal], ['M-9 -26H9V-14H-9z', C.foam], ['M-12 0H12V8H-12z', C.coral]],
  heart: [['M0 22Q-28 2 -24 -12Q-18 -26 0 -10Q18 -26 24 -12Q28 2 0 22z', C.coral], ['M-16 -10Q-12 -16 -7 -13', 0, 3.5, W]],
  purse: [['M-20 -6Q-32 22 0 22T20 -6z', C.plum], ['M-20 -6Q0 -14 20 -6', 0, 5], [O(-5, -14, 4), C.butter], [O(5, -14, 4), C.butter]],
};
export function partPicture(id, size = 76) {
  const el = document.createElement('canvas'), r = Math.min(2, devicePixelRatio || 1); el.width = el.height = size * r; el.style.width = el.style.height = size + 'px'; el.setAttribute('aria-hidden', 'true');
  const c = el.getContext('2d'); c.scale(r, r); c.translate(size / 2, size / 2); c.scale(size / 74, size / 74); layers(c, PARTART[id]); return el;
}

// ---------- creatures. Feet at (0, 0), enemies look left. ----------
const eye = (c, x, y, r, look = -1, shut, angry) => {
  if (shut) { layers(c, [[`M${x - r} ${y}Q${x} ${y + r * .6} ${x + r} ${y}`, 0, 3]]); return; }
  layers(c, [[O(x, y, r), '#fff', 2.5], [O(x + look * r * .35, y + r * .1, r * .48), INK, 0]]);
  if (angry) layers(c, [[`M${x - r * 1.2} ${y - r * (angry > 0 ? .7 : 1.4)}L${x + r * 1.2} ${y - r * (angry > 0 ? 1.4 : .7)}`, 0, 4.5]]);
};
const legs = (c, xs, t, col, len = 16) => xs.forEach((x, i) => { const s = Math.sin(t * 5 + i * 2) * 2; layers(c, [[`M${x} ${-len}Q${x - 8} ${-len + 2} ${x - 9 + s} 0`, 0, 8], [`M${x} ${-len}Q${x - 8} ${-len + 2} ${x - 9 + s} 0`, 0, 3.5, col]]); });
const fluff = (R, n, wob, t) => { let d = ''; for (let i = 0; i <= n; i++) { const a = i / n * 6.283, r = R + Math.sin(i * 7.3 + t * 2) * wob, x = Math.cos(a) * r, y = Math.sin(a) * r; d += i ? `Q${(Math.cos(a - 3.1416 / n) * R * 1.32).toFixed(1)} ${(Math.sin(a - 3.1416 / n) * R * 1.32).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`; } return d + 'z'; };
const fresh = (c, list) => { c.lineJoin = c.lineCap = 'round'; for (const [d, f, w = 3, s = INK] of list) { const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p); } if (w) { c.lineWidth = w; c.strokeStyle = s; c.stroke(p); } } };
const crabClaw = (c, x, y, s, a, col = C.coral) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); layers(c, [['M0 0Q-22 -6 -26 -24Q-28 -44 -8 -48L-10 -26L6 -46Q22 -34 14 -12Q10 0 0 0z', col, 3.5], ['M-19 -26Q-19 -36 -13 -40', 0, 3, W]]); c.restore(); };

const FOEART = {
  mite(c, t, b) { legs(c, [-14, 0, 16], t, '#6f6a80'); c.save(); c.translate(0, -40); fresh(c, [[fluff(27, 9, 1.5, t), '#9a94a8']]); layers(c, [['M-14 14Q-4 20 8 13', 0, 3], ['M-10 16V21M0 17V22', 0, 3, '#fff'], ['M4 -32Q6 -46 16 -46', 0, 3]]); eye(c, -13, -6, 8, -1, b, 1); eye(c, 7, -7, 10, -1, b, -1); c.restore(); },
  nipper(c, t, b) { legs(c, [-22, -4, 14, 30], t, C.rust); const n = Math.sin(t * 6) * 3; layers(c, [['M-34 -18Q-30 -62 6 -62T42 -18Q4 -6 -34 -18z', C.rust], ['M4 -62V-14M-20 -48L-8 -40M22 -30L30 -36', 0, 3], [O(18, -46, 5), '#8c4526', 0], [O(-10, -26, 4), '#8c4526', 0]]); fresh(c, [[`M-32 -30Q-54 ${-44 - n} -62 -28L-46 -28z`, C.shade], [`M-32 -20Q-52 ${-8 + n} -62 -22L-46 -23z`, C.shade]]); eye(c, -22, -40, 7, -1, b, -1); },
  slug(c, t, b) { const s = Math.sin(t * 3) * 4; fresh(c, [[`M-56 0Q-54 -22 -38 -24Q-34 -${64 + s} -8 -62Q26 -60 34 -26Q44 -10 66 0z`, C.pink], [`M-34 -56L-44 -${82 + s}M-14 -60L-14 -${90 + s}`, 0, 5]]); layers(c, [['M-16 -44H14A6 6 0 0 1 14 -28H-16A6 6 0 0 1 -16 -44z', 0, 3, '#d3706f'], ['M-44 -10Q-36 -4 -28 -10', 0, 3]]); eye(c, -44, -84 - s, 9, -1, b); eye(c, -14, -92 - s, 9, -1, b); for (const [x, y, r] of [[40, -40, 7], [54, -26, 5], [28, -66, 5]]) layers(c, [[O(x, y, r), '#ffffff70', 2, '#fff']]); },
  plunger(c, t, b) { const w = Math.sin(t * 2.5) * 5; c.save(); c.rotate(w * .012); layers(c, [['M-7 -56L-4 -150H6L9 -56z', '#d9a066'], ['M-46 0Q-44 -58 0 -60T46 0Q24 9 0 9T-46 0z', C.deep], ['M-46 0Q0 14 46 0', 0, 6], ['M-32 -20Q-30 -42 -12 -48', 0, 4, W]]); layers(c, [['M-24 -10Q-6 -24 16 -10L10 -4L4 -10L-2 -4L-8 -10L-14 -4z', C.foam, 2.5]]); eye(c, -18, -33, 9, -1, b, -1); eye(c, 8, -34, 9, -1, b, 1); c.restore(); },
  hairball(c, t, b) { c.save(); c.translate(0, -48); fresh(c, [[fluff(44, 13, 2.5, t), '#4c3d54'], [`M-40 20Q-20 -${40} 4 -8T40 -20M-34 -14Q0 -44 30 10M-20 34Q10 6 36 24M-6 -44Q-20 -10 10 30`, 0, 3, '#7b6884'], [`M20 -40Q40 -${62 + Math.sin(t * 2) * 5} 52 -44M-28 -36Q-46 -56 -56 -40M44 20Q62 18 58 34`, 0, 5, '#4c3d54']]); layers(c, [['M-32 12Q-10 34 20 14Q12 40 -8 40T-32 12z', INK], ['M-24 18L-19 26L-14 21M-2 23L3 30L8 21', C.foam, 2], ['M16 -22L30 -34M24 -36L32 -26', 0, 5, C.butter]]); eye(c, -24, -10, 11, -1, b, -1); eye(c, 6, -12, 14, -1, b, 1); eye(c, 28, 4, 6, -1, b); c.restore(); },
  eel(c, t, b) { const s = Math.sin(t * 2.5) * 7; layers(c, [['M4 4V-28H58V4z', C.shade], ['M-2 -36H64V-22H-2z', C.steel]]); fresh(c, [[`M31 -30Q34 -104 ${-4 + s} -98Q${-24 + s} -96 ${-30 + s} -84`, 0, 33], [`M31 -30Q34 -104 ${-4 + s} -98Q${-24 + s} -96 ${-30 + s} -84`, 0, 27, C.moss], [`M44 -42Q46 -114 ${2 + s} -112`, 0, 5, C.sea]]); layers(c, [['M-2 -36H64V-22H-2z', C.steel]]); c.save(); c.translate(s - 26, -84); layers(c, [['M-22 6Q-10 16 8 10', 0, 3.5], ['M-18 8V14M-9 11V17M0 11V17', 0, 3, '#fff']]); eye(c, -4, -9, 8, -1, b, -1); c.restore(); },
  puffer(c, t, b) { const k = 1 + Math.sin(t * 2) * .05; c.save(); c.translate(0, -54); c.scale(k, k); layers(c, [['M34 -8L60 -26V22L34 8z', C.coral], [spikes(15, 38, 50), C.butter], [O(-2, 10, 28, 22), C.foam, 0], ['M-28 14Q-20 8 -12 14Q-20 20 -28 14z', C.deep], ['M12 -2Q26 4 14 16z', C.coral]]); eye(c, -23, -9, 9, -1, b, -1); eye(c, 1, -11, 10, -1, b, 1); c.restore(); },
  bob(c, t, b) { layers(c, [['M-44 0L-26 -72Q0 -88 26 -72L44 0Q0 10 -44 0z', '#cfc6b4'], ['M-30 -6L-18 -56M0 0V-54M30 -6L18 -56', 0, 3, '#91877a'], [O(0, -76, 26, 11), INK]]); const s = Math.sin(t * 4) * 5; fresh(c, [[`M-14 -78Q-22 -${100 + s} -36 -${104 - s}M-4 -80Q-6 -${110 - s} -14 -${120 + s}M8 -80Q12 -${106 + s} 8 -${122 - s}M18 -78Q28 -${98 - s} 30 -${110 + s}`, 0, 8], [`M-14 -78Q-22 -${100 + s} -36 -${104 - s}M-4 -80Q-6 -${110 - s} -14 -${120 + s}M8 -80Q12 -${106 + s} 8 -${122 - s}M18 -78Q28 -${98 - s} 30 -${110 + s}`, 0, 3.5, C.coral]]); eye(c, -18, -40, 9, -1, b, -1); eye(c, 6, -40, 9, -1, b, 1); layers(c, [['M-20 -20Q-6 -28 8 -20', 0, 4]]); },
  valve(c, t, b) { layers(c, [['M-26 6V-40H26V6z', C.shade], ['M-36 -2H36V8H-36z', C.steel]]); c.save(); c.translate(0, -84); c.save(); c.rotate(Math.sin(t) * .5); layers(c, [[spikes(8, 46, 56), C.deep], [O(0, 0, 40), C.coral], ['M-28 -28L28 28M28 -28L-28 28', 0, 11], ['M-28 -28L28 28M28 -28L-28 28', 0, 5, C.butter]]); c.restore(); layers(c, [[O(0, 0, 25), C.butter], ['M-12 10Q-2 2 10 10', 0, 4]]); eye(c, -10, -4, 7, -1, b, -1); eye(c, 7, -4, 7, -1, b, 1); c.restore(); },
  drip(c, t, b) { const s = Math.sin(t * 2) * 4; fresh(c, [[`M${-6 + s} -128Q8 -96 34 -66Q62 -30 38 -4Q0 12 -40 -4Q-62 -32 -34 -64Q-10 -92 ${-6 + s} -128z`, C.teal]]); layers(c, [['M-36 -34Q-34 -52 -20 -62', 0, 6, W], ['M-24 -16Q-4 -30 20 -16Q8 -2 -4 -2T-24 -16z', INK], ['M-14 -12Q-4 -18 8 -12Q-2 -6 -14 -12z', C.pink, 0]]); eye(c, -18, -42, 11, -1, b, -1); eye(c, 10, -44, 13, -1, b, 1); fresh(c, [[O(46 + s, -72 + s * 2, 7), C.teal], [O(-50, -78 - s * 2, 5), C.teal]]); },
  rat(c, t, b) { const s = Math.sin(t * 4) * 3; layers(c, [['M34 -10Q72 -8 66 -40', 0, 8], ['M34 -10Q72 -8 66 -40', 0, 4, C.pink]]); legs(c, [-10, 22], t, '#6d6470', 14); fresh(c, [[`M-26 -50Q-14 -${86 + s} 18 -72Q48 -58 44 -8Q10 2 -18 -8Q-24 -20 -26 -30z`, '#8b7d85']]); layers(c, [['M4 -30H54V6H4z', C.butter], ['M4 -30L29 -14L54 -30', 0, 3], ['M-26 -34Q-50 -38 -58 -48Q-40 -76 -16 -72Q4 -68 0 -46Q-10 -34 -26 -34z', '#8b7d85'], [O(0, -76, 12), C.pink], [O(-58, -49, 5), C.pink], ['M-34 -76H-2L-6 -90H-26z', INK], ['M-42 -74H4', 0, 6], ['M-44 -40V-33H-38V-39', '#fff', 2]]); eye(c, -28, -58, 6, -1, b, -1); },
  notice(c, t, b) { const s = Math.sin(t * 2.4) * 6; c.save(); c.translate(0, -10 + s); c.rotate(-.06); fresh(c, [[`M-38 -104H38V${-6 - s}L26 ${4}L13 -8L0 ${4 + s}L-13 -8L-26 4L-38 ${-6 + s}z`, C.foam]]); layers(c, [['M-26 -92H26V-78H-26z', C.deep, 0], ['M-26 -26H18M-26 -18H26', 0, 3, C.shade], ['M-20 -36Q-4 -46 14 -36', 0, 4]]); eye(c, -14, -58, 9, -1, b, -1); eye(c, 12, -58, 9, -1, b, 1); layers(c, [[O(26, -24, 11), 0, 4, C.deep]]); c.restore(); },
  bailiff(c, t, b) { legs(c, [-26, -8, 16, 36], t, C.sea, 18); layers(c, [['M-44 -26Q-44 -74 0 -74T44 -26Q0 -4 -44 -26z', C.sea], ['M-20 -72L-24 -92H24L20 -72z', INK], ['M-32 -72H32', 0, 7], [O(0, -83, 4), C.butter, 0], ['M-22 -32Q-6 -40 12 -32', 0, 4]]); const n = Math.sin(t * 3) * .1; crabClaw(c, -44, -30, .95, -.5 + n, C.sea); crabClaw(c, 46, -30, .7, .6 - n, C.sea); eye(c, -16, -52, 8, -1, b, -1); eye(c, 8, -52, 8, -1, b, 1); },
  deposit(c, t, b) { layers(c, [['M-44 -6V6H-26V-6zM26 -6V6H44V-6z', INK], ['M-52 -106H52V-6H-52z', C.shade], ['M-42 -96H42V-16H-42z', C.steel], ['M52 -88H58V-68H52zM52 -44H58V-24H52z', INK]]); c.save(); c.translate(18, -56); c.rotate(Math.sin(t * .9) * 2); layers(c, [[O(0, 0, 15), C.butter], ['M0 -21V21M-21 0H21', 0, 5], [O(0, 0, 6), C.rust]]); c.restore(); eye(c, -28, -70, 8, -1, b, -1); eye(c, -8, -70, 8, -1, b, 1); layers(c, [['M-36 -42H-6V-32H-36zM-29 -42V-32M-21 -42V-32M-13 -42V-32', C.foam, 2.5]]); },
  landlord(c, t, b) { const n = Math.sin(t * 1.8) * .08; legs(c, [-34, -14, 20, 42], t * .6, C.plum, 22);
    layers(c, [['M-6 -44Q-8 -122 50 -112Q84 -102 74 -56Q66 -22 20 -22z', C.butter], ['M8 -50Q12 -100 46 -94Q64 -86 58 -60Q48 -42 34 -52Q30 -72 44 -72', 0, 4, C.rust], ['M20 -112L28 -132L40 -114L50 -132L60 -108', C.butter], ['M-48 -30Q-52 -76 -14 -80T34 -34Q-6 -8 -48 -30z', C.plum], ['M-38 -78L-36 -112H-4L-2 -80z', INK], ['M-52 -78Q-20 -88 14 -80', 0, 8], ['M-37 -88H-3', 0, 6, C.deep], ['M-38 -34Q-20 -46 4 -36L-2 -28L-8 -35L-14 -27L-20 -36L-26 -28z', C.foam, 2.5]]);
    crabClaw(c, -46, -28, 1.15, -.55 + n, C.plum); crabClaw(c, 26, -24, .8, .5 - n, C.plum); eye(c, -30, -60, 9, -1, b, -1); eye(c, -6, -62, 9, -1, b, 1); layers(c, [[O(-6, -62, 12), 0, 3, C.butter]]); },
};
export const foe = (c, id, t) => FOEART[id](c, t, (t + id.length) % 3.4 < .12);

/** The hero: a hermit crab with a claw machine for a shell, looking right. mood: 0 fine, 1 hurt. */
export function hero(c, t, { mood = 0, raise = 0 } = {}) {
  const blink = t % 3.1 < .12 || mood;
  c.save(); c.translate(-26, -4); c.rotate(-.1 + Math.sin(t * 2) * .012);
  layers(c, [['M-44 -128H36V-18H-44z', C.deep, 4], ['M-52 -154H44V-126H-52z', C.butter, 4], ['M-34 -120H26V-52H-34z', '#9fdcd6', 3.5], ['M-34 -46H26V-26H-34z', INK, 0]]);
  for (let i = 0; i < 6; i++) layers(c, [[O(-42 + i * 15.6, -140, 3.4), (Math.floor(t * 3) + i) % 2 ? '#fff' : C.coral, 0]]);
  c.save(); c.translate(-4 + Math.sin(t * .8) * 14, -120); layers(c, [['M0 0V14M0 14Q-12 18 -8 32M0 14Q12 18 8 32', 0, 4]]); c.restore();
  layers(c, [['M-34 -52V-62Q-24 -74 -14 -64Q-4 -78 8 -66Q20 -72 26 -60V-52z', C.moss, 3], [O(-20, -60, 6), C.coral, 2], [O(12, -59, 6), C.butter, 2], ['M-26 -114L-12 -114L-28 -84z', '#ffffff80', 0]]);
  c.restore();
  legs(c, [2, 18, 36], -t, C.coral, 20);
  layers(c, [['M-14 -8Q-18 -46 18 -50Q54 -48 54 -20Q50 -4 18 -4z', C.coral, 4], ['M2 -36Q10 -43 20 -43', 0, 3.5, W], ['M22 -48Q20 -62 26 -72M40 -45Q42 -60 48 -68', 0, 9], ['M22 -48Q20 -62 26 -72M40 -45Q42 -60 48 -68', 0, 4, C.coral], [mood ? 'M34 -17Q41 -24 48 -17' : 'M32 -21Q41 -13 48 -22', 0, 3.5]]);
  eye(c, 26, -76, 9, 1, blink); eye(c, 48, -72, 8, 1, blink);
  crabClaw(c, 58, -20, .62 + raise * .25, .75 + raise * .5 + Math.sin(t * 2.3) * .06); crabClaw(c, 0, -14, .4, .2);
}

// ---------- lettering ----------
const GL = { C: [[[1, .2], [.8, 0], [.2, 0], [0, .2], [0, .8], [.2, 1], [.8, 1], [1, .8]]], L: [[[0, 0], [0, 1], [1, 1]]], A: [[[0, 1], [0, .25], [.3, 0], [.7, 0], [1, .25], [1, 1]], [[0, .6], [1, .6]]], W: [[[0, 0], [0, .8], [.2, 1], [.5, .8], [.8, 1], [1, .8], [1, 0]], [[.5, .8], [.5, .35]]], S: [[[1, .15], [.8, 0], [.2, 0], [0, .15], [0, .35], [.2, .5], [.8, .5], [1, .65], [1, .85], [.8, 1], [.2, 1], [0, .85]]], T: [[[0, 0], [1, 0]], [[.5, 0], [.5, 1]]], R: [[[0, 1], [0, 0], [.75, 0], [1, .15], [1, .4], [.75, .55], [0, .55]], [[.45, .55], [1, 1]]], O: [[[.2, 0], [.8, 0], [1, .2], [1, .8], [.8, 1], [.2, 1], [0, .8], [0, .2], [.2, 0]]], P: [[[0, 1], [0, 0], [.75, 0], [1, .15], [1, .4], [.75, .55], [0, .55]]], H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]], B: [[[0, 0], [.7, 0], [.95, .12], [.95, .36], [.7, .48], [0, .48]], [[.7, .48], [1, .62], [1, .85], [.75, 1], [0, 1], [0, 0]]], I: [[[.5, 0], [.5, 1]]] };
/** The title, squeezed towards the middle by two claws. Fits the given width; returns its height. */
export function title(c, width, t = 0, fill = C.foam) {
  const word = [...'CLAWSTROPHOBIA'], mid = 6.5, squeeze = .06 * Math.sin(t * 1.6);
  const ws = word.map((l, i) => (l === 'I' ? .35 : 1) * (.42 + squeeze + (1 - squeeze) * .75 * Math.pow(Math.abs(i - mid) / mid, 1.2)));
  const H = width * .17, lw = width * .0165, gap = lw * 1.62, room = width - gap * 15, unit = room / ws.reduce((a, b) => a + b);
  c.save(); c.lineJoin = c.lineCap = 'round';
  for (const [w, col, dy] of [[lw * 2.05, INK, lw * .45], [lw * 1.7, INK, 0], [lw, fill, 0]]) {
    let x = gap; c.lineWidth = w; c.strokeStyle = col;
    word.forEach((l, i) => {
      const k = Math.abs(i - mid) / mid, h = H * (1.08 - k * .16), y = (H * 1.08 - h) / 2 + gap + dy; c.beginPath();
      for (const s of GL[l]) s.forEach(([u, v], n) => c[n ? 'lineTo' : 'moveTo'](x + u * ws[i] * unit, y + v * h));
      c.stroke(); x += ws[i] * unit + gap;
    });
  }
  c.restore(); return H * 1.08 + gap * 2;
}

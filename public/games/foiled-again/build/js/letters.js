// The lettering on cards, packs and the logo, kept as pen strokes. art/font.mjs writes the same strokes with a broad nib to make the font.
// x,y on a grid ten high; strokes split by |; o rounds that corner as far as it will go; z closes the stroke
export const GLYPHS = {
  A: '0,0 2.5,10 5,0|.95,3.3 4.05,3.3', B: '0,0 0,10 4.1,10o 4.1,5.3o 0,5.3|2,5.3 4.5,5.3o 4.5,0o 0,0', C: '4.5,6.9 4.5,10o 0,10o 0,0o 4.5,0o 4.5,3.1', D: '0,0 0,10 4.6,10o 4.6,0o 0,0z', E: '4,10 0,10 0,0 4,0|0,5.2 3.3,5.2', F: '4,10 0,10 0,0|0,5 3.3,5',
  G: '4.5,7 4.5,10o 0,10o 0,0o 4.5,0o 4.5,4.7 2.5,4.7', H: '0,0 0,10|4.5,0 4.5,10|0,5.1 4.5,5.1', I: '0,0 0,10', J: '3.6,10 3.6,0o 0,0o 0,2.8', K: '0,0 0,10|4.4,10 .2,4.3|1.5,6 4.7,0', L: '0,10 0,0 3.8,0', M: '0,0 0,10 3,3.4 6,10 6,0', N: '0,0 0,10 4.6,0 4.6,10',
  O: '0,5 0,10o 4.6,10o 4.6,0o 0,0oz', P: '0,0 0,10 4.4,10o 4.4,4.5o 0,4.5', Q: '0,5 0,10o 4.6,10o 4.6,0o 0,0oz|2.8,2.4 5.1,-.8', R: '0,0 0,10 4.3,10o 4.3,4.7o 0,4.7|2.4,4.7 4.7,0', S: '4.3,7.3 4.3,10o 0,10o 0,5.2o 4.4,5.2o 4.4,0o 0,0o 0,2.7', T: '0,10 4.8,10|2.4,10 2.4,0',
  U: '0,10 0,0o 4.5,0o 4.5,10', V: '0,10 2.5,0 5,10', W: '0,10 1.8,0 3.7,7.4 5.6,0 7.4,10', X: '0,10 4.7,0|4.7,10 0,0', Y: '0,10 2.4,4.8 4.8,10|2.4,4.8 2.4,0', Z: '0,10 4.3,10 0,0 4.4,0',
  0: '0,5 0,10o 4.4,10o 4.4,0o 0,0oz', 1: '0,7.9 1.9,10 1.9,0', 2: '0,7.2 0,10o 4.3,10o 4.3,5.6o 0,0 4.4,0', 3: '0,7.5 0,10o 4.2,10o 4.2,5.3o 1.5,5.3|1.5,5.3 4.4,5.3o 4.4,0o 0,0o 0,2.5', 4: '3.5,0 3.5,10 0,3.1 5,3.1', 5: '4.1,10 .3,10 .1,5.9 4.4,5.9o 4.4,0o 0,0o 0,2.4',
  6: '4.2,7.6 4.2,10o 0,10o 0,0o 4.4,0o 4.4,5.8o 0,5.8', 7: '0,10 4.3,10 1.3,0', 8: '2.2,10 4.1,10o 4.1,5.4o .3,5.4o .3,10oz|2.2,5.4 4.5,5.4o 4.5,0o -.1,0o -.1,5.4oz', 9: '.2,2.4 .2,0o 4.4,0o 4.4,10o 0,10o 0,4.2o 4.4,4.2',
  $: '4.3,7.2 4.3,9.4o 0,9.4o 0,5.1o 4.4,5.1o 4.4,.6o 0,.6o 0,2.8|2.2,11.2 2.2,-1.2', '%': '4.9,10 .9,0|0,8.2 0,10o 2,10o 2,6.4o 0,6.4oz|3.8,1.8 3.8,3.6o 5.8,3.6o 5.8,0o 3.8,0oz', '&': '4.9,0 .9,6.6 .9,10o 3.6,10o 3.6,6.4o 0,4.2o 0,0o 4.2,0o 4.7,4', '×': '0,6.6 3.4,2.2|3.4,6.6 0,2.2', '+': '1.8,6.8 1.8,2.2|0,4.5 3.6,4.5', '-': '0,4.6 2.8,4.6', '–': '0,4.6 3.6,4.6',
  '.': '0,0 .05,0', ',': '.3,.2 -.2,-1.7', '!': '0,10 0,3.4|0,0 .05,0', '?': '0,7.3 0,10o 4,10o 4,5.6o 2,4.9o 2,3.2|2,0 2.05,0', "'": '.2,10 0,7.6', ':': '0,1.2 .05,1.2|0,6.2 .05,6.2', '/': '0,-.8 3.6,10.6', '(': '1.6,11 0,8.6o 0,.8o 1.6,-1.6', ')': '0,11 1.6,8.6o 1.6,.8o 0,-1.6', '#': '1,0 1.8,10|3.4,0 4.2,10|0,3.2 5,3.2|.3,6.8 5.3,6.8', '★': '',
};
GLYPHS['’'] = GLYPHS["'"];
const parsed = {};
/** Strokes of one letter: lists of points and whether they close. Rounded corners come out as short segments. */
export function strokes(ch) {
  return parsed[ch] ??= (GLYPHS[ch] ?? GLYPHS[ch.toUpperCase?.()] ?? '').split('|').filter(Boolean).map(s => {
    const closed = s.endsWith('z'); let p = s.replace('z', '').split(' ').map(q => ({ o: q.endsWith('o'), x: parseFloat(q.split(',')[0]), y: parseFloat(q.split(',')[1]) })); if (closed && p[0].x === p.at(-1).x && p[0].y === p.at(-1).y) p.pop();
    const n = p.length, out = [], len = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    p.forEach((q, i) => {
      const a = p[(i + n - 1) % n], b = p[(i + 1) % n]; if (!q.o || !closed && (!i || i === n - 1)) return out.push([q.x, q.y]);
      const d = Math.min(len(q, a) * (a.o ? .5 : 1), len(q, b) * (b.o ? .5 : 1), 2.6), A = [q.x + (a.x - q.x) / len(q, a) * d, q.y + (a.y - q.y) / len(q, a) * d], B = [q.x + (b.x - q.x) / len(q, b) * d, q.y + (b.y - q.y) / len(q, b) * d], k = .4477;
      for (let t = 0; t <= 8; t++) { const u = t / 8, v = 1 - u, c = [A, [q.x + (A[0] - q.x) * k, q.y + (A[1] - q.y) * k], [q.x + (B[0] - q.x) * k, q.y + (B[1] - q.y) * k], B]; out.push([0, 1].map(m => v ** 3 * c[0][m] + 3 * v * v * u * c[1][m] + 3 * v * u * u * c[2][m] + u ** 3 * c[3][m])); }
    });
    return { p: out, closed };
  });
}
export const wide = ch => ch === ' ' ? 2.4 : Math.max(0, ...strokes(ch).flatMap(s => s.p.map(q => q[0])));
/** Width of a word at this cap height. */
export const measure = (text, size, { weight = 1.8, track = .9, sx = 1 } = {}) => [...text].reduce((w, ch) => w + (wide(ch) * sx + weight + track) * size / 10, 0) - track * size / 10;
/** Calls draw(ctx, i, ch) for each letter, with the context moved so that the letter's grid is the unit. `bend` arches the line, `hop` makes it dance. */
export function set(ctx, text, x, y, size, opt, draw) {
  const { weight = 1.8, track = .9, sx = 1, align = .5, bend = 0, hop = 0, slant = 0, turn = 0, seed = 1 } = opt, u = size / 10; let at = x - measure(text, size, opt) * align; const mid = x, half = Math.max(1, measure(text, size, opt) / 2);
  [...text].forEach((ch, i) => {
    const w = (wide(ch) * sx + weight) * u, cx = at + w / 2, t = (cx - mid) / half, k = Math.sin(i * 12.9 * seed + seed) * 43758.5, j = k - Math.floor(k) - .5; ctx.save(); ctx.translate(cx, y - bend * (1 - t * t) + j * hop * u * 2); ctx.rotate(Math.atan(2 * bend * t / half) + j * turn);
    ctx.transform(u * sx, 0, -slant * u, -u, 0, 0); ctx.translate(-wide(ch) / 2, 0); draw(ctx, i, ch); ctx.restore(); at += w + track * u;
  });
}
export function trace(ctx, ch) { ctx.beginPath(); for (const s of strokes(ch)) { s.p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); if (s.closed) ctx.closePath(); } }
/** A line of lettering: layers are drawn back to front, each { w: extra width, c: colour, dx, dy (in grid units), n: repeats along dx, dy }. */
export function ink(ctx, text, x, y, size, opt, layers) {
  for (const l of layers) set(ctx, text, x, y, size, opt, (c, i, ch) => {
    c.lineJoin = l.join ?? opt.join ?? 'round'; c.lineCap = l.cap ?? opt.cap ?? 'round'; c.miterLimit = 3; c.lineWidth = Math.max(.05, (opt.weight ?? 1.8) + (l.w ?? 0)); const n = l.n ?? 1, col = typeof l.c === 'function' ? l.c(c, i, ch) : l.c; c.strokeStyle = col; if (l.dash) c.setLineDash(l.dash);
    for (let k = n; k > 0; k--) { c.save(); c.translate((l.dx ?? 0) * k / n, -(l.dy ?? 0) * k / n); trace(c, ch); c.stroke(); c.restore(); }
  });
}
/** Top-to-bottom shading for a letter. */
export const shade = (...stops) => c => { const g = c.createLinearGradient(0, 10.9, 0, -.9); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };

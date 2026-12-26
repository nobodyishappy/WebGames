// The look of old printed comics: a black line, flat colour printed slightly out of register, and dots for shade.
export const C = {
  ink: '#1f1a24', paper: '#f7edd4', bone: '#fdf7e6', red: '#e4472f', yellow: '#fac033', blue: '#3f93c9', teal: '#46a797', pink: '#f49aa2', purple: '#7d5ca3',
  green: '#83aa3f', brown: '#b5743e', tan: '#e6ba7e', steel: '#a9b9c0', dark: '#4d4a5e', orange: '#f08a35', cream: '#fbe9bd', black: '#322c3a',
};
const paths = new Map(), dots = new Map();
export const P = d => { if (d instanceof Path2D) return d; let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };
export const circ = (x, y, r, s = r) => `M${x - r},${y}a${r},${s} 0 1 0 ${2 * r},0a${r},${s} 0 1 0 ${-2 * r},0z`;
export const rr = (x, y, w, h, r = 3) => `M${x + r},${y}h${w - 2 * r}q${r},0 ${r},${r}v${h - 2 * r}q0,${r} ${-r},${r}h${-(w - 2 * r)}q${-r},0 ${-r},${-r}v${-(h - 2 * r)}q0,${-r} ${r},${-r}z`;
/** A fill of small round dots, like cheap colour printing. */
export function dotted(c, colour, gap = 5, r = 1.35) {
  const key = colour + gap + r; let p = dots.get(key);
  if (!p) {
    const k = 4, t = document.createElement('canvas'); t.width = t.height = gap * k; const x = t.getContext('2d'); x.scale(k, k); x.fillStyle = colour;
    for (const [a, b] of [[0, 0], [gap, 0], [0, gap], [gap, gap], [gap / 2, gap / 2]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    p = c.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / k)); dots.set(key, p);
  }
  return p;
}
/** Colour, optional dotted shade (clipped to the shape), then the line. */
export function ink(c, d, fill, { w = 2.6, shade, tone = '#1f1a2459', line = C.ink, off = 1.3, extra } = {}) {
  const p = P(d);
  if (fill) {
    c.save(); c.translate(off, off * .8); c.fillStyle = fill; c.fill(p);
    if (shade || extra) { c.clip(p); if (extra) extra(c); if (shade) { c.fillStyle = dotted(c, tone); c.fill(P(shade)); } }
    c.restore();
  }
  if (w) { c.lineWidth = w; c.strokeStyle = line; c.lineJoin = c.lineCap = 'round'; c.stroke(p); }
}
export function line(c, d, w = 2.6, col = C.ink) { c.lineWidth = w; c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.stroke(P(d)); }
export function fill(c, d, col) { c.fillStyle = col; c.fill(P(d)); }
/** A bone from one point to another. */
export function bone(c, x0, y0, x1, y1, w = 7, col = C.bone, lw = 2.4) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, k = w * .56; c.save(); c.translate(x0, y0); c.rotate(Math.atan2(dy, dx));
  c.beginPath(); c.moveTo(k, -w / 2 * .7); c.lineTo(l - k, -w / 2 * .7); c.arc(l, -k * .85, k, Math.PI * .8, Math.PI * 2.3); c.arc(l, k * .85, k, -Math.PI * .3, Math.PI * 1.2);
  c.lineTo(k, w / 2 * .7); c.arc(0, k * .85, k, -Math.PI * .2, Math.PI * 1.3); c.arc(0, -k * .85, k, Math.PI * .7, Math.PI * 2.2); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = lw; c.strokeStyle = C.ink; c.lineJoin = 'round'; c.stroke(); c.restore();
}

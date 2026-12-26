// How every part is drawn. Each drawing is given the live part, so the editor and the running machine look the same.
import { C, P, circ, rr, ink, line, fill, bone, dotted } from './ink.js';
import { sizeOf, cellsOf } from './parts.js';

const here = (c, p, fn) => { c.save(); c.translate(p.ox, p.oy); c.scale(p.dir, 1); fn(); c.restore(); };
const on = (c, b, fn) => { if (!b || b.off) return; c.save(); c.translate(b.x, b.y); c.rotate(b.a); fn(); c.restore(); };
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
/** A small shelf bracket, for things that hang on the wall with nothing under them. */
const bracket = (c, w = 44) => { line(c, `M${-w / 2 + 8},6q0,7 6,8M${w / 2 - 8},6q0,7 -6,8`, 2.2); ink(c, rr(-w / 2, 0, w, 6, 2), C.tan, { w: 2.2 }); };
const spark = (c, x, y, r, n = 8, a = 0) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * .45 : r, t = a + i / n * Math.PI; c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); } c.closePath(); };
const flame = (c, x, y, k, t) => {
  const s = Math.sin(t * 17) * 2.2, h = (20 + Math.sin(t * 23) * 2.5) * k;
  c.save(); c.translate(x, y); c.globalAlpha = .28; c.fillStyle = C.yellow; c.beginPath(); c.arc(0, -h * .4, 25 * k + s, 0, 7); c.fill(); c.globalAlpha = 1;
  ink(c, new Path2D(`M0,3C${-10 * k},0 ${-8 * k},${-h * .5} ${s},${-h}C${8 * k},${-h * .5} ${10 * k},0 0,3z`), C.orange, { w: 2 }); fill(c, new Path2D(`M0,2C${-5 * k},0 ${-4 * k},${-h * .3} ${s * .5},${-h * .55}C${4 * k},${-h * .3} ${5 * k},0 0,2z`), C.yellow); c.restore();
};
const plug = (c, x = -20) => { ink(c, rr(x - 4, -7, 8, 7, 1.5), C.black, { w: 1.5, off: 0 }); };
const plank = (c, x0, w, y = -20, h = 12, col = C.tan) => {
  ink(c, rr(x0, y, w, h, 2), col, { shade: `M${x0},${y + h - 5}h${w}v6h${-w}z`, tone: '#8a532a80' });
  c.globalAlpha = .45; for (let x = x0 + 14; x < x0 + w - 24; x += 46) line(c, `M${x},${y + 4}q8,-2 18,0`, 1.2, '#8a532a'); c.globalAlpha = 1;
};
/** String between two points, sagging when it is slack. */
export function string(c, x0, y0, x1, y1, len = 0) {
  const d = Math.hypot(x1 - x0, y1 - y0), sag = Math.max(0, len - d) * .6; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
  c.lineCap = 'round'; c.lineWidth = 4.6; c.strokeStyle = C.ink; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = C.cream; c.stroke();
}
const rope = (c, p) => {
  const r = p.rope, b = p.b, x = b.x + r.lx * b.c - r.ly * b.s, y = b.y + r.lx * b.s + r.ly * b.c;
  if (!r.cut) return string(c, r.x, r.y, x, y, r.len);
  string(c, r.x, r.y, r.x + 2, r.y + (y > r.y ? 1 : -1) * r.len * (p.type === 'balloon' ? .2 : .45)); if (!b.off) string(c, x, y, x + 4, y + (p.type === 'balloon' ? 30 : -14));
};

const BOOKS = [[C.red, C.yellow], [C.teal, C.cream], [C.yellow, C.red], [C.purple, C.yellow], [C.blue, C.cream]];
export const ART = {
  marble(c, p) {
    on(c, p.b, () => { ink(c, circ(0, 0, 13), C.blue, { shade: circ(4, 6, 12), tone: '#17466f90', extra: c => { line(c, 'M-12,3C-4,-9 3,9 12,-4', 4.5, C.cream); line(c, 'M-11,8C-3,-3 4,13 12,2', 2.4, C.red); } }); });
    if (!p.b.off) { c.save(); c.translate(p.b.x, p.b.y); line(c, 'M-7,-5q2,-3.5 5,-4', 2.8, '#ffffffd0'); c.restore(); }
  },
  bowling(c, p) {
    on(c, p.b, () => { ink(c, circ(0, 0, 19), C.dark, { shade: circ(6, 8, 18), tone: '#120d1cc0' }); for (const [x, y] of [[-4, -9], [4, -9], [0, -2]]) fill(c, circ(x, y, 2.6), C.ink); });
    if (!p.b.off) { c.save(); c.translate(p.b.x, p.b.y); line(c, 'M-12,-6q3,-6 8,-8', 3, '#ffffff90'); c.restore(); }
  },
  tennis(c, p) { on(c, p.b, () => ink(c, circ(0, 0, 15), '#cfe04a', { shade: circ(5, 6, 14), tone: '#7f9a1a90', extra: c => { line(c, 'M-15,-9Q-2,-3 -5,15M15,9Q2,3 5,-15', 2.8, C.bone); } })); },
  balloon(c, p, t) {
    here(c, p, () => { ink(c, 'M-11,0l3,-7h16l3,7z', C.steel, { w: 2.2 }); });
    if (p.rope) rope(c, p); if (p.b.off) return;
    c.save(); c.translate(p.b.x, p.b.y); c.rotate(p.rope.cut ? Math.sin(t * 2) * .06 : Math.atan2(p.b.x - p.rope.x, p.rope.y - p.b.y));
    ink(c, 'M0,21l-4,6h8z', C.red, { w: 2.2 }); ink(c, 'M0,22C-15,17 -21,5 -20,-4C-19,-28 19,-28 20,-4C21,5 15,17 0,22z', C.red, { shade: circ(9, 9, 19), tone: '#8d1a1a80' }); line(c, 'M-12,-8q1,-8 8,-10', 3.4, '#ffffffc0'); c.restore();
  },
  books(c, p) {
    p.set.forEach((b, i) => on(c, b, () => { const [col, band] = BOOKS[i]; ink(c, rr(-5.5, -24, 11, 48, 2), col, { w: 2.3, off: .8, extra: c => { c.fillStyle = band; c.fillRect(-6, -17, 12, 5); c.fillRect(-6, 10, 12, 3); }, shade: 'M1,-24h6v48h-6z' }); }));
  },
  teeth(c, p, t) {
    on(c, p.b, () => {
      c.scale(p.dir, 1); const open = p.running ? Math.abs(Math.sin(t * 22)) * 7 : 2, step = p.running ? Math.sin(t * 22) * 4 : 0;
      ink(c, `M-9,9q${step},0 ${step - 1},4h-7`, null); ink(c, rr(-13 + step, 9, 11, 5, 2), C.yellow, { w: 2 }); ink(c, rr(2 - step, 9, 11, 5, 2), C.yellow, { w: 2 });
      c.save(); c.translate(-17, -1); c.scale(1, p.running ? Math.cos(t * 16) : 1); ink(c, 'M0,0h-5M-5,0q-7,-9 -9,-3q-1,3 2,3q-3,0 -2,3q2,6 9,-3', C.steel, { w: 2 }); c.restore();
      ink(c, 'M-17,3h32q3,0 2,4q-2,4 -8,4h-20q-6,0 -7,-5z', C.pink, { w: 2.3 }); ink(c, 'M-14,3v-5h5v5h5v-5h5v5h5v-5h5v5h4v-5h-4', C.bone, { w: 1.7, off: 0 });
      c.save(); c.translate(-15, 0); c.rotate(-open * .035); ink(c, 'M-1,-3q-1,-10 8,-10h18q8,0 7,10z', C.pink, { w: 2.3, shade: 'M10,-14h25v12h-25z', tone: '#b2475e80' }); ink(c, 'M1,-3h29v4q-2.5,2 -5,0q-2.5,2 -5,0q-2.5,2 -5,0q-2.5,2 -5,0q-2.5,2 -4.5,0q-2.5,2 -4.5,0z', C.bone, { w: 1.7, off: 0 }); c.restore();
    });
  },
  toast(c, p) { on(c, p.b, () => toast(c)); },
  shelf(c, p) {
    const w = sizeOf(p)[0] * 10; here(c, p, () => { const n = Math.max(2, Math.round(w / 60)); for (let i = 0; i < n; i++) { const x = -w + 18 + (2 * w - 36) * i / (n - 1); line(c, `M${x},-9v9M${x},-1q1,-6 6,-7M${x},-1q-1,-6 -6,-7`, 2.4); } plank(c, -w, 2 * w); });
  },
  crate(c, p) {
    const [cw, ch] = sizeOf(p), w = cw * 20, h = ch * 20; here(c, p, () => {
      if (h < 30) { ink(c, rr(-w / 2, -h, w, h - 4, 3), C.pink, { shade: `M${-w / 2},${-8}h${w}v8h${-w}z` }); return; }
      ink(c, rr(-w / 2 + 2, -h + 4, w - 4, h - 10, 3), '#d8995a', { shade: `M${w / 2 - 16},${-h}h20v${h}h-20z`, tone: '#7d441f70' }); ink(c, rr(-w / 2, -h, w, 11, 3), C.tan);
      const n = Math.max(1, Math.round(w / 80)), dw = (w - 14) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + 7 + i * dw; ink(c, rr(x + 4, -h + 20, dw - 8, h - 36, 4), '#e6ad6c', { w: 2 }); line(c, rr(x + 11, -h + 27, dw - 22, h - 50, 3), 1.4, '#8a532a'); ink(c, circ(i % 2 ? x + 14 : x + dw - 14, -h / 2, 3.4), C.yellow, { w: 1.8 }); }
      line(c, `M${-w / 2 + 8},-5v4M${w / 2 - 8},-5v4`, 5);
    });
  },
  ramp(c, p) {
    const [cw, ch] = sizeOf(p), w = cw * 10, d = (ch - 1) * 20; here(c, p, () => {
      const y = x => -20 - d * (w - x) / (2 * w); for (const x of [-w + 20, w - 20]) if (w > 40) line(c, `M${x},${y(x) + 9}V${y(x) + 22}M${x - 8},${y(x) + 14}q7,1 8,8q1,-7 8,-6`, 2.4);
      ink(c, `M${-w - 1},${-d - 20}L${w},-20v12L${-w - 1},${-d - 8}z`, C.teal, { shade: `M${-w},${-d - 13}L${w},-13v8L${-w},${-d - 5}z`, tone: '#1c5b5290' });
      c.globalAlpha = .75; for (let x = -w + 34; x < w - 16; x += 34) line(c, `M${x - 3},${y(x - 3) + 3}l6,4.6l-7,1.6`, 1.8, C.cream); c.globalAlpha = 1;
    });
  },
  gutter(c, p) {
    here(c, p, () => {
      const arc = 'M-49,-116A99,99 0 0 0 50,-17'; line(c, 'M-20,-44l-10,16M-20,-44l12,4', 2.4); line(c, arc, 13.5); line(c, arc, 8.5, C.steel); c.setLineDash([2, 26]); c.lineCap = 'butt'; c.lineWidth = 13.5; c.strokeStyle = C.ink; c.stroke(P(arc)); c.setLineDash([]);
      line(c, 'M-47,-108A96,96 0 0 0 42,-20', 1.8, '#ffffff90'); ink(c, rr(-55, -122, 12, 9, 2), C.steel, { w: 2.2 });
    });
  },
  drum(c, p, t) {
    here(c, p, () => {
      const q = p.beat ? Math.max(0, 1 - (t - p.beat) * 6) : 0, dip = Math.sin(q * 9) * q * 5; ink(c, 'M-35,-34h70l-3,31q0,3 -4,3h-56q-4,0 -4,-3z', C.red, { shade: 'M10,-36h30v40h-30z', tone: '#8d1a1a90' });
      line(c, 'M-33,-28l11,23l11,-23l11,23l11,-23l11,23l10,-23', 2, C.cream); ink(c, rr(-37, -7, 74, 7, 3), C.yellow, { w: 2.2 }); ink(c, `M-38,-39Q0,${-42 + dip * 2} 38,-39v7h-76z`, C.bone); ink(c, rr(-39, -36, 78, 6, 3), C.yellow, { w: 2.2 });
    });
  },
  seesaw(c, p) {
    here(c, p, () => ink(c, 'M-17,0L0,-31L17,0z', C.red, { shade: 'M2,-30L18,1h-14z' }));
    on(c, p.b, () => { ink(c, 'M-97,-15h5v10h184v-10h5v18q0,3 -3,3h-188q-3,0 -3,-3z', C.yellow, { shade: 'M-97,1h200v8h-200z', tone: '#a0640c90' }); for (let x = -80; x < 81; x += 20) if (x) line(c, `M${x},-2v4`, 1.6, '#a0640c'); ink(c, circ(0, 0, 4.5), C.steel, { w: 2 }); });
  },
  hoist(c, p) {
    const k = p.bucket, g = p.gate; here(c, p, () => {
      const turn = (k.y - p.oy + 112) / 10; line(c, 'M50,-172V0M44,0h12', 7); line(c, 'M50,-172V-2', 3, C.steel); ink(c, rr(-72, -181, 146, 9, 3), C.brown, { shade: 'M-72,-176h146v6h-146z' }); for (const x of [-50, 50]) { ink(c, circ(x, -165, 10), C.yellow); c.save(); c.translate(x, -165); c.rotate(turn); line(c, 'M-6,0h12M0,-6v12', 2); c.restore(); }
    });
    string(c, k.x - 23, k.y - 18, p.ox - 50 * p.dir, p.oy - 156); string(c, k.x + 23, k.y - 18, p.ox - 50 * p.dir, p.oy - 156); string(c, p.ox - 50 * p.dir, p.oy - 175, p.ox + 50 * p.dir, p.oy - 175); string(c, g.x, g.y - 28, p.ox + 50 * p.dir, p.oy - 156);
    on(c, k, () => { ink(c, 'M-26,-20h52l-3,42h-46z', C.steel, { shade: 'M5,-20h26v44h-26z', tone: '#3d4f5a90' }); line(c, 'M-25,-10h50M-23.500,12h47', 2); });
    on(c, g, () => { ink(c, rr(-7, -30, 14, 60, 3), C.red, { extra: c => { for (let y = -40; y < 40; y += 16) fill(c, `M-8,${y}l16,-8v8l-16,8z`, C.cream); } }); });
  },
  boot(c, p) {
    const out = (p.b.x - p.ox) * p.dir, down = p.go ? 6 : 0; here(c, p, () => {
      c.beginPath(); const x0 = -4, x1 = out + 4; for (let i = 0; i <= 6; i++) c.lineTo(x0 + (x1 - x0) * i / 6, -19 + (i % 2 ? 8 : -8)); c.lineWidth = 5.5; c.strokeStyle = C.ink; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = C.steel; c.stroke();
      ink(c, rr(-34, -46 + down, 28, 10, 2), C.red, { w: 2.2 }); line(c, `M-32,${-49 + down}h24`, 5); line(c, `M-32,${-49 + down}h24`, 1.8, C.red);
      ink(c, rr(-40, -37, 38, 37, 3), C.purple, { shade: 'M-14,-40h20v44h-20z', tone: '#2c1a4a90' }); line(c, 'M-33,-29h.1M-9,-29h.1M-33,-7h.1M-9,-7h.1', 4, C.yellow);
      c.save(); c.translate(out, 0); ink(c, 'M3,-37h13q2,0 1,4l-1,9q0,5 6,6l3,1q5,2 5,8v5h-27z', C.brown, { shade: 'M3,-14h30v12h-30z' }); ink(c, rr(1, -5, 30, 5, 1.5), C.black, { w: 2, off: 0 }); ink(c, rr(1, -40, 17, 6, 2), C.tan, { w: 2 }); line(c, 'M10,-28l6,1M11,-23l6,1', 1.8, C.cream); c.restore();
    });
  },
  button(c, p) { here(c, p, () => { const d = p.on ? 6 : 0; ink(c, `M-17,-3V${-11 + d}q1,-6 17,-6t17,6V-3z`, p.on ? C.yellow : C.red, { shade: `M4,-20h16v20h-16z` }); if (!p.on) line(c, 'M-10,-12q4,-2 8,-2', 2.4, '#ffffffb0'); ink(c, 'M-28,0l5,-6h46l5,6z', C.steel); }); },
  fan(c, p, t) {
    here(c, p, () => {
      const a = p.on ? p.turn = (p.turn ?? 0) + (p.spin ?? 0) * .55 : 0; ink(c, 'M-20,0q0,-9 10,-9h20q10,0 10,9z', C.teal, { shade: 'M2,-10h20v12h-20z', tone: '#1c5b5290' }); line(c, 'M-2,-10L-5,-34', 8); line(c, 'M-2,-10L-5,-34', 3.4, C.steel); plug(c, -12);
      ink(c, rr(-20, -60, 16, 18, 6), C.teal); ink(c, circ(3, -51, 12, 29), '#dbe8e4', { w: 2.6 }); c.save(); P(circ(3, -51, 11, 28)); c.clip(P(circ(3, -51, 11, 28)));
      if (p.on && p.spin > .4) { c.fillStyle = dotted(c, C.red, 5, 1.7); c.fillRect(-10, -80, 26, 60); } else for (let i = 0; i < 3; i++) { const s = Math.sin(a + i * 2.09), k = Math.cos(a + i * 2.09); c.save(); c.translate(3, -51); c.scale(.42, 1); c.rotate(a + i * 2.09); fill(c, 'M0,0Q-9,-14 -2,-26Q12,-26 8,-10z', C.red); c.restore(); }
      c.restore(); line(c, 'M3,-80v58M-7,-66q10,4 20,0M-8.500,-51h23M-7,-36q10,-4 20,0', 1.4); line(c, circ(3, -51, 12, 29), 2.6); ink(c, circ(3, -51, 3.6), C.yellow, { w: 1.8 });
      if (p.on) for (let i = 0; i < 6; i++) { const k = (t * 1.6 + i / 6) % 1, x = 28 + k * 330, y = -51 + Math.sin(i * 2.4) * 26; c.globalAlpha = Math.sin(k * Math.PI) * .55 * p.spin; line(c, `M${x},${y}q16,-5 32,0t32,0`, 2.6, C.bone); } c.globalAlpha = 1;
    });
  },
  toaster(c, p, t) {
    const inside = p.toast && (p.toast.held || p.toast.shy); if (inside) on(c, p.toast, () => { const s = p.on && !p.fired ? Math.sin(t * 60) * .8 : 0; c.translate(s, 0); toast(c); });
    here(c, p, () => {
      const hot = p.on && !p.fired; ink(c, 'M-28,-4V-30q0,-10 10,-10h36q10,0 10,10V-4z', C.steel, { shade: 'M8,-42h22v40h-22z', tone: '#3d4f5a90' }); line(c, 'M-19,-40.500h38', 5); line(c, 'M-20,-31v18', 3, '#ffffffc0'); line(c, 'M-6,-14l6,-10l6,10', 2.4, hot ? C.red : C.ink);
      ink(c, rr(-30, -6, 60, 6, 2), C.black, { w: 2, off: 0 }); ink(c, rr(27, hot ? -18 : -32, 9, 6, 2), C.red, { w: 2 }); if (hot) { c.globalAlpha = .5; fill(c, rr(-18, -42, 36, 4, 2), C.orange); c.globalAlpha = 1; } plug(c, -24);
    });
  },
  radio(c, p, t) {
    here(c, p, () => {
      if (p.on) { const s = 1 + Math.sin(t * 24) * .025; c.scale(1 / s, s); } line(c, 'M16,-34l12,-18', 2.4); ink(c, circ(28, -53, 2.4), C.red, { w: 1.6 }); ink(c, 'M-28,-3V-24q0,-11 11,-11h34q11,0 11,11V-3z', C.brown, { shade: 'M12,-36h20v36h-20z' });
      ink(c, circ(-11, -18, 11), C.cream, { w: 2, shade: circ(-11, -18, 11), tone: '#8a532a90' }); ink(c, rr(5, -29, 17, 9, 2), p.on ? C.yellow : C.cream, { w: 1.8 }); line(c, `M${p.on ? 15 + Math.sin(t * 3) * 5 : 9},-28v7`, 1.8, C.red); ink(c, circ(9, -11, 3.4), C.bone, { w: 1.6 }); ink(c, circ(19, -11, 3.4), C.bone, { w: 1.6 }); line(c, 'M-22,-2h.1M22,-2h.1', 5); plug(c, 0);
    });
  },
  match(c, p, t) {
    here(c, p, () => {
      const lit = p.on && t - p.at > .22, tip = p.on ? .1 : 0; ink(c, rr(-38, -13, 76, 13, 2), C.blue, { shade: 'M10,-14h30v16h-30z', tone: '#17466f90' }); fill(c, rr(-8, -10, 26, 7, 1), C.black); line(c, 'M-32,-6.500h14', 2, C.cream);
      line(c, 'M-28,-14l5,5M-12,-14l-5,5', 2.4); c.save(); c.translate(-20, p.on ? -14 : -21); c.rotate(-tip); ink(c, rr(-18, -5, 36, 7, 2), C.red); c.restore(); ink(c, rr(25, -52, 9, 42, 1.5), C.tan, { w: 2.2, shade: 'M30,-52h6v44h-6z' }); if (lit) fill(c, rr(25.5, -52, 9, 9, 1), C.black);
      if (lit) flame(c, 30, -51, 1.25, t); else ink(c, circ(30, -54, 6.5, 7.5), C.red, { w: 2.2 });
    });
  },
  cactus(c, p) {
    here(c, p, () => {
      ink(c, 'M-8,-18V-46q0,-11 8,-11t8,11V-18z', C.green, { shade: 'M1,-58h10v42h-10z', tone: '#33511590' }); ink(c, 'M-8,-28h-4q-7,0 -7,-7v-5q0,-4 3.500,-4t3.500,4v4q0,2 4,2z', C.green, { w: 2.4 }); ink(c, 'M8,-34h4q7,0 7,-7v-4q0,-4 -3.500,-4t-3.500,4v3q0,2 -4,2z', C.green, { w: 2.4 });
      line(c, 'M-3,-50l-3,-2M3,-50l3,-2M-3,-42l-3,-1M3,-42l3,-1M-3,-34l-3,1M3,-26l3,1M-3,-26l-3,1M-17,-40l-4,-2M17,-45l4,-2M-14,-30l-3,3M14,-36l3,3', 1.6); ink(c, circ(0, -58, 4), C.pink, { w: 1.8 }); ink(c, 'M-15,-19h30v6h-3l-3,13h-18l-3,-13h-3z', C.orange, { shade: 'M3,-20h14v22h-14z', tone: '#8d3a1a90' });
    });
  },
  rocket(c, p, t) {
    if (!p.up) here(c, p, () => { ink(c, rr(-14, -8, 28, 8, 2), C.brown, { w: 2.2 }); line(c, 'M0,-8V-22', 3); });
    if (p.lit && !p.up) { const k = Math.min(1, (t - p.at) / .8); c.save(); c.translate(p.ox, p.oy); c.fillStyle = C.yellow; spark(c, 9 - k * 8, 2 - k * 12, 7 + Math.sin(t * 50) * 2, 6, t * 9); c.fill(); c.lineWidth = 1.6; c.strokeStyle = C.ink; c.stroke(); c.restore(); }
    on(c, p.b, () => {
      if (p.up) flame2(c, t); if (!p.up) line(c, 'M0,24q9,6 9,17', 1.8); line(c, 'M7,8V40', 5.5); line(c, 'M7,8V39', 2, C.tan); ink(c, 'M-10,10l-8,14h10zM10,10l8,14h-10z', C.yellow, { w: 2.2 });
      ink(c, rr(-10, -20, 20, 44, 2), C.bone, { extra: c => { for (let y = -30; y < 40; y += 18) fill(c, `M-12,${y + 10}l24,-10v9l-24,10z`, C.red); }, shade: 'M3,-20h9v46h-9z' }); ink(c, 'M-13,-18L0,-38L13,-18z', C.blue, { shade: 'M2,-36L14,-17h-12z' });
    });
  },
  anvil(c, p) {
    c.save(); c.translate(p.rope.x, p.rope.y); ink(c, rr(-12, -7, 24, 6, 2), C.brown, { w: 2.2 }); line(c, 'M0,-1v4', 4); c.restore(); rope(c, p);
    on(c, p.b, () => { ink(c, 'M-4,-14q0,-6 4,-6t4,6', null, { w: 3 }); ink(c, 'M-33,-14h61v6q-9,1 -13,8l-1,5l6,6v7h-40v-7l6,-6l-1,-5q-13,-3 -18,-14z', C.dark, { shade: 'M0,-14h30v34h-30z', tone: '#120d1cb0' }); line(c, 'M-24,-10h38', 2, '#ffffff70'); fill(c, rr(-9, 5, 18, 5, 1), '#ffffff30'); });
  },
  scissors(c, p, t) {
    here(c, p, () => {
      const k = p.on ? ease((t - p.at) * 9) : 0, a = .32 * (1 - k); ink(c, rr(-24, -8, 34, 8, 2), C.brown, { w: 2.2 }); line(c, 'M-6,-9v-8', 5); line(c, 'M-6,-9v-8', 2, C.steel);
      for (const s of [1, -1]) { c.save(); c.translate(8, -22); c.rotate(a * s); ink(c, s > 0 ? 'M-6,-3L30,-2Q34,0 30,1L-6,4z' : 'M-6,-4L30,-1Q34,0 30,2L-6,3z', C.steel, { w: 2 }); c.restore(); }
      c.save(); c.translate(8, -22); c.rotate(-a); ink(c, circ(-17, 6, 8, 6), null, { w: 6 }); line(c, circ(-17, 6, 8, 6), 2.2, C.red); c.restore(); c.save(); c.translate(0, k * 8); line(c, 'M4,-23L-6,-33', 6); ink(c, rr(-30, -37, 44, 7, 3), C.red); c.restore(); ink(c, circ(8, -22, 3), C.yellow, { w: 1.8 });
    });
  },
  cat(c, p, t) {
    here(c, p, () => {
      const up = p.on ? ease((t - p.at) * 4) : 0, reach = (p.b.x - p.ox) * p.dir, calm = p.on && t - p.at > 1.9, br = Math.sin(t * 2.2) * (1 - up);
      ink(c, 'M-40,-1q-3,-9 6,-9h50q9,0 6,9z', C.pink, { shade: 'M-6,-10h30v12h-30z', tone: '#b2475e80' });
      c.beginPath(); c.moveTo(-30, -14); const w = Math.sin(t * (up ? 7 : 1.5)) * (up ? 7 : 2); c.bezierCurveTo(-50, -12, -48, -30 - up * 14, -40 + w, -30 - up * 18); c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = C.ink; c.stroke();
      ink(c, new Path2D(`M-34,-8q-5,-26 16,${-27 - br - up * 5}q20,-3 28,12q6,8 4,15z`), C.black, { shade: 'M-34,-14h50v10h-50z', tone: '#00000070' });
      if (up) { c.beginPath(); c.moveTo(4, -17); c.lineTo(Math.max(12, reach + 13), -15); c.lineWidth = 12; c.strokeStyle = C.ink; c.stroke(); ink(c, circ(Math.max(13, reach + 14), -14, 6.500, 6), C.bone, { w: 2.2 }); }
      c.save(); c.translate(4, -25 - up * 13 + br * .6); ink(c, 'M-13,-6l-1,-13l9,6q5,-2 10,0l9,-6l-1,13q3,13 -13,13t-13,-13z', C.black, { w: 2.4 }); fill(c, 'M-11,-9l0,-5l4,3zM11,-9l0,-5l-4,3z', C.pink);
      if (up > .5) { for (const x of [-5.5, 5.5]) { ink(c, circ(x, -4, 4.2), C.yellow, { w: 1.4, off: 0 }); fill(c, calm ? rr(x - 3.4, -5, 7, 2, 1) : circ(x + 1.2, -3.6, 1.5, 3), C.ink); if (calm) fill(c, rr(x - 4.6, -9, 9, 4, 1), C.black); } } else line(c, 'M-9,-4q3,3 6,0M3,-4q3,3 6,0', 1.8, C.bone);
      fill(c, 'M-2,1h4l-2,2.500z', C.pink); line(c, calm ? 'M-4,5q2,2 4,0q3,3 6,-1' : 'M-3,5q1.500,1.500 3,0q1.500,1.500 3,0', 1.5, C.bone); line(c, 'M-10,2l-9,-1M-10,4l-9,2M10,2l9,-1M10,4l9,2', 1.2, C.bone); c.restore();
    });
  },
  bell(c, p, t) { here(c, p, () => { const k = p.rang === undefined ? 0 : Math.max(0, 1 - (t - p.rang) * 1.4), s = Math.sin(t * 70) * k; ink(c, circ(0, -29, 3.4), C.red, { w: 2 }); c.save(); c.rotate(s * .06); ink(c, 'M-17,-7q0,-19 17,-19t17,19z', C.yellow, { shade: 'M3,-28h16v22h-16z', tone: '#a0640c90' }); line(c, 'M-10,-13q2,-6 7,-8', 2.4, '#ffffffc0'); c.restore(); ink(c, rr(-20, -8, 40, 8, 3), C.black, { w: 2.2, off: 0 }); }); },
  clock(c, p, t) {
    here(c, p, () => {
      if (p.skin === 'cuckoo') {
        const out = p.hit ? 0 : ease(Math.sin(t * 5) * 1.6); ink(c, 'M-20,0V-34h40V0z', C.brown, { shade: 'M4,-36h20v40h-20z' }); ink(c, 'M-28,-32L0,-58L28,-32l-4,5L0,-49L-24,-27z', C.red); ink(c, circ(0, -14, 10.5), C.cream, { w: 2 }); line(c, 'M0,-14v-7M0,-14l5,3', 2); ink(c, rr(-8, -42, 16, 14, 2), C.black, { w: 2, off: 0 });
        if (out > .05) { c.save(); c.translate(0, -34); c.scale(.5 + out * .7, .5 + out * .7); ink(c, 'M-9,4q-2,-14 9,-14q8,0 9,7l8,2l-8,3q-2,7 -10,7q-6,0 -8,-5z', C.yellow, { w: 2 }); fill(c, circ(4, -5, 1.7), C.ink); c.restore(); }
        return;
      }
      const j = p.hit ? 0 : Math.sin(t * 60) * 1.6; c.translate(j, 0); c.rotate(p.hit ? .12 : j * .02); line(c, 'M-13,-8l-6,7M13,-8l6,7', 5); for (const s of [-1, 1]) { c.save(); c.translate(14 * s, -48); c.rotate(.55 * s); ink(c, 'M-9,4q0,-11 9,-11t9,11z', C.yellow, { w: 2.2 }); c.restore(); } line(c, `M0,-52l${p.hit ? 6 : j * 3},-7`, 4);
      ink(c, circ(0, -28, 23), C.red, { shade: circ(7, -20, 21), tone: '#8d1a1a90' }); ink(c, circ(0, -28, 17), C.bone, { w: 2 }); line(c, p.hit ? 'M-9,-34l6,5m0,-5l-6,5M3,-34l6,5m0,-5l-6,5M-5,-19q5,-4 10,0' : 'M0,-28v-11M0,-28l7,5', 2.6);
      if (!p.hit) for (const s of [-1, 1]) line(c, `M${s * 29},-52l${s * 9},-6M${s * 32},-42l${s * 10},-1`, 2.4, C.red);
    });
  },
  egg(c, p) {
    here(c, p, () => {
      if (p.skin === 'nut') { ink(c, 'M-12,0l3,-9h18l3,9z', C.steel); if (p.hit) { ink(c, 'M-17,-9q-6,-14 6,-17q-3,8 2,16z', C.brown); ink(c, 'M17,-9q6,-14 -6,-17q3,8 -2,16z', C.brown); ink(c, circ(0, -14, 7, 6), C.tan, { w: 2 }); } else { ink(c, 'M0,-36q14,3 13,15q-1,11 -13,12q-12,-1 -13,-12q-1,-12 13,-15z', C.brown, { shade: circ(6, -16, 11) }); line(c, 'M0,-35q-3,13 0,25M-8,-28q4,3 3,8M8,-28q-4,4 -2,9M-7,-16q3,-1 4,2', 1.8); } return; }
      if (p.hit) { ink(c, 'M-22,-2q-4,-7 7,-8q12,-6 20,0q18,0 16,8z', C.bone); ink(c, circ(3, -8, 7, 5), C.yellow, { w: 2 }); ink(c, 'M-13,-14l4,5l5,-5l4,5l5,-5l4,5l4,-5q0,14 -13,14t-13,-14z', C.bone, { w: 2.2 }); } else { ink(c, 'M0,-37q12,2 12,16q0,12 -12,12t-12,-12q0,-14 12,-16z', C.cream, { shade: circ(6, -16, 11), tone: '#b0703c70' }); line(c, 'M-6,-27q1,-3 3,-4', 2.2, '#fff'); }
      ink(c, 'M-12,-14q1,10 9,10h-5l-4,4h24l-4,-4h-5q8,0 9,-10z', C.blue, { w: 2.4, shade: 'M2,-15h12v16h-12z', tone: '#17466f90' });
    });
  },
  pig(c, p) {
    here(c, p, () => {
      if (p.hit) { ink(c, 'M-26,-1l5,-14l6,6l6,-9l4,17z', C.pink); ink(c, 'M26,-1l-6,-16l-7,7l-5,-5l-3,14z', C.pink); for (const [x, y] of [[-12, -4], [2, -5], [14, -4], [-2, -12], [8, -11]]) ink(c, circ(x, y, 6, 5), C.yellow, { w: 2 }); return; }
      line(c, 'M-15,-4v3M-5,-4v3M7,-4v3M15,-4v3', 8); line(c, 'M-15,-4v2M-5,-4v2M7,-4v2M15,-4v2', 3.4, C.pink); line(c, 'M-25,-24q-7,-3 -4,-8q4,-2 2,4', 2.4); ink(c, 'M-25,-22q0,-20 24,-20q24,0 25,19q0,19 -25,19t-24,-18z', C.pink, { shade: 'M-26,-15q26,12 50,0v18h-50z', tone: '#b2475e80' }); ink(c, 'M6,-39l4,-8l7,9z', C.pink, { w: 2.2 }); ink(c, circ(23, -21, 6, 7.5), '#f7b5ba', { w: 2.2 }); line(c, 'M22,-24v1M25,-24v1', 2.6); fill(c, circ(12, -27, 2.2), C.ink); line(c, 'M-9,-40h11', 3.4); line(c, 'M11,-13q4,2 7,-1', 1.8);
    });
  },
  fly(c, p, t) {
    if (p.hit) { c.save(); c.translate(p.ox, p.oy - 20); c.fillStyle = C.yellow; spark(c, 0, 0, 20, 9, .2); c.fill(); c.lineWidth = 2.4; c.strokeStyle = C.ink; c.stroke(); line(c, 'M-6,-6l12,12M6,-6l-12,12', 4); c.restore(); return; }
    here(c, p, () => {
      c.translate(Math.sin(t * 3.1) * 4, -20 + Math.sin(t * 4.7) * 3.5); const f = Math.abs(Math.sin(t * 45)), moth = p.skin === 'moth', mos = p.skin === 'mosquito';
      if (moth) { for (const s of [-1, 1]) { c.save(); c.scale(s * (.5 + Math.abs(Math.sin(t * 12)) * .5), 1); ink(c, 'M0,-2Q8,-18 19,-13Q20,-2 8,1Q17,6 11,13Q4,12 0,4z', C.tan, { w: 2.2 }); ink(c, circ(12, -7, 3), C.purple, { w: 1.5 }); c.restore(); } ink(c, rr(-3, -8, 6, 18, 3), C.brown, { w: 2 }); line(c, 'M-1,-8q-3,-6 -7,-6M1,-8q3,-6 7,-6', 1.6); }
      else { for (const s of [-1, 1]) { c.save(); c.rotate(s * (.5 + f * .5)); ink(c, circ(0, -13, mos ? 3.500 : 5, 10), '#e6f1f2', { w: 1.8 }); c.restore(); } if (mos) line(c, 'M12,2l11,6M-3,5l-6,9M0,6l-1,10M3,5l5,9', 1.7); ink(c, mos ? 'M12,0q-3,-7 -10,-4L-16,7q8,3 18,1q9,0 10,-8z' : circ(0, 0, 11, 9), mos ? C.dark : C.black, { w: 2, off: .5 }); for (const x of [2, 9]) { ink(c, circ(x, -4, 4.4), C.bone, { w: 1.5, off: 0 }); fill(c, circ(x + 1, -3.500, 1.7), C.ink); } if (!mos) line(c, 'M-6,8l-3,5M0,9v5M6,8l3,5', 1.8); }
    });
  },
  cake(c, p, t) {
    here(c, p, () => {
      ink(c, 'M-36,0q0,-5 6,-5h60q6,0 6,5z', C.steel, { w: 2.2 }); ink(c, rr(-30, -35, 60, 31, 4), C.pink, { shade: 'M8,-36h30v34h-30z', tone: '#b2475e80' }); ink(c, 'M-31,-31q0,-7 7,-7h48q7,0 7,7v5q-4,8 -8,1q-4,11 -9,1q-4,7 -8,0q-4,12 -9,0q-4,7 -8,0q-4,10 -9,-1q-5,7 -11,-1z', C.bone, { w: 2.4 }); line(c, 'M-24,-12h.1M-12,-10h.1M0,-12h.1M12,-10h.1M24,-12h.1', 4.5, C.red);
      for (const x of [-20, -7, 7, 20]) { ink(c, rr(x - 2.5, -53, 5, 16, 1), x % 2 ? C.blue : C.yellow, { w: 1.8, off: .5 }); if (!p.out) flame(c, x, -54, .52, t + x); else { const k = t * .8 % 1; c.globalAlpha = 1 - k; line(c, `M${x},${-56 - k * 14}q4,-5 0,-9t0,-9`, 2, C.bone); c.globalAlpha = 1; } }
    });
  },
  lamp(c, p) { here(c, p, () => { ink(c, 'M-17,0q0,-8 9,-8h16q9,0 9,8z', C.brown, { w: 2.4 }); line(c, 'M0,-8V-62', 7); line(c, 'M0,-8V-62', 2.6, C.yellow); if (!p.on) { c.globalAlpha = .22; fill(c, 'M-24,-58L-70,20H70L24,-58z', C.yellow); c.globalAlpha = 1; } ink(c, 'M-14,-98h28l12,38h-52z', p.on ? '#8d8092' : C.yellow, { shade: 'M4,-100h26v42h-20z', tone: '#a0640c70' }); line(c, 'M-24,-64h48', 2, C.red); line(c, 'M12,-60v14', 1.8); fill(c, circ(12, -44, 2.6), C.ink); plug(c, -6); }); },
  telly(c, p, t) {
    here(c, p, () => {
      line(c, 'M-4,-66l-16,-13M4,-66l14,-14', 2.6); ink(c, rr(-46, -67, 92, 62, 8), C.brown, { shade: 'M26,-68h22v64h-22z' }); line(c, 'M-34,-4l-4,4M34,-4l4,4', 5); ink(c, rr(-39, -60, 62, 47, 9), p.on ? '#cfeae6' : '#5c6a72', { w: 2.4, off: 0, extra: c => { if (!p.on) { line(c, 'M-32,-48q4,-8 14,-8', 3, '#ffffff50'); return; } const s = Math.sin(t * 9); c.save(); c.translate(-8, -34); fill(c, 'M-40,14h80v20h-80z', C.red); ink(c, circ(0, -9 + Math.abs(s) * -3, 7), C.bone, { w: 1.8, off: 0 }); fill(c, `${circ(-2.5, -10 - Math.abs(s) * 3, 1.6)}${circ(2.5, -10 - Math.abs(s) * 3, 1.6)}`, C.ink); line(c, `M0,-2v10M-9,${1 - s * 6}L0,0L9,${1 + s * 6}M0,8l${-6 - s * 2},9M0,8l${6 - s * 2},9`, 2.4, C.ink); c.restore(); } });
      for (const y of [-50, -36]) ink(c, circ(34, y, 5), C.cream, { w: 2 }); line(c, 'M29,-24h10M29,-19h10', 2); plug(c, -30);
    });
  },
  kettle(c, p, t) {
    here(c, p, () => {
      const hot = p.on !== undefined; if (hot) for (let i = 0; i < 4; i++) { const k = (t * 1.1 + i / 4) % 1; c.globalAlpha = (1 - k) * .85; ink(c, circ(33 + k * 26, -34 - k * 34, 4 + k * 9), C.bone, { w: 1.6 }); } c.globalAlpha = 1; ink(c, rr(-26, -7, 52, 7, 2), hot ? C.red : C.black, { w: 2.2, off: 0 });
      c.save(); if (hot) c.translate(Math.sin(t * 50), 0); ink(c, 'M16,-20L33,-36l3,4L20,-9z', C.teal); ink(c, 'M-22,-8q-4,-27 22,-27t22,27z', C.teal, { shade: 'M2,-36h24v30h-24z', tone: '#1c5b5290' }); line(c, 'M-16,-29q0,-20 16,-20t16,20', 6); line(c, 'M-16,-29q0,-20 16,-20t16,20', 2.2, C.brown); ink(c, circ(0, -36, 3.6), C.yellow, { w: 2 }); line(c, 'M-15,-16q0,-8 7,-11', 2.4, '#ffffffb0'); c.restore(); plug(c, -20);
    });
  },
  plate(c, p) { here(c, p, () => { ink(c, 'M-39,-14q18,8 39,8t39,-8q-7,14 -21,14h-36q-14,0 -21,-14z', C.bone, { shade: 'M0,-14h40v16h-40z', tone: '#3f93c970' }); line(c, 'M-24,-5q24,5 48,0', 1.8, C.blue); }); },
  bowl(c, p, t) {
    here(c, p, () => {
      if (p.skin === 'jar') { ink(c, 'M-34,-52h68l-9,49q0,3 -4,3h-42q-4,0 -4,-3z', '#d6ebeecc'); for (const [x, y, col] of [[-16, -8, C.red], [-1, -8, C.green], [15, -8, C.yellow], [-9, -20, C.purple], [8, -20, C.red]]) ink(c, circ(x, y, 7.5), col, { w: 2 }); ink(c, rr(-39, -58, 78, 8, 3), C.red, { w: 2.2 }); fill(c, rr(-30, -58, 60, 9, 1), '#d6ebee'); line(c, 'M-24,-42l4,24', 3, '#ffffffc0'); return; }
      const lid = 'M-34,-54h68q-3,22 -9,50q-1,4 -5,4h-40q-4,0 -5,-4q-6,-28 -9,-50z'; ink(c, lid, '#dff1f3', { extra: c => { const w = Math.sin(t * 3) * 2; fill(c, new Path2D(`M-40,${-40 + w}q20,${-w * 3} 40,0t40,${-w}V4h-80z`), '#8ed0dd'); fill(c, 'M-40,-6h80v10h-80z', C.tan); line(c, 'M17,-6q-5,-10 0,-18t-1,-13', 3, C.green); } });
      const x = Math.sin(t * .9) * 11, f = Math.cos(t * .9) > 0 ? 1 : -1; c.save(); c.translate(x, -20 + Math.sin(t * 2) * 3); c.scale(f, 1); ink(c, 'M-8,0l-9,-7q3,7 0,14z', C.orange, { w: 2 }); ink(c, circ(0, 0, 10, 7), C.orange, { w: 2.2 }); ink(c, circ(5, -2, 2.6), C.bone, { w: 1.2, off: 0 }); fill(c, circ(5.6, -2, 1.2), C.ink); c.restore(); line(c, 'M-27,-48q1,14 4,26', 3, '#ffffffd0');
    });
  },
  can(c, p, t) {
    here(c, p, () => {
      const k = p.hit ? ease((t - (p.wet ??= t)) * .7) : 0; line(c, 'M-60,-100h56M-34,-100V-62', 6); line(c, 'M-60,-100h56M-34,-100V-62', 2.2, C.brown);
      c.save(); c.translate(38, 0); const g = k > .5 ? C.green : '#b39b4a'; for (const [a, l] of [[-1.25, 28], [1.25, 28], [-.75, 38], [.75, 38], [-.25, 44], [.3, 43]]) { const droop = a * (1 + (1 - k) * .75), h = l * (.6 + k * .5), x = Math.sin(droop) * h, y = -30 - Math.cos(droop) * h + (1 - k) * 12; ink(c, new Path2D(`M0,-24Q${x * .3},${y - 8} ${x},${y}Q${x * .6},${y + 13} 0,-24z`), g, { w: 2, off: .6 }); } if (k > .8) for (const [x, y] of [[-14, -58], [12, -64], [2, -74]]) ink(c, circ(x, y, 5), C.pink, { w: 1.8 }); ink(c, 'M-18,-27h36v7h-3l-4,20h-22l-4,-20h-3z', C.orange, { shade: 'M4,-28h16v30h-16z', tone: '#8d3a1a90' }); c.restore();
      if (p.hit && t - p.wet < 1.8) for (let i = 0; i < 9; i++) { const q = (t * 2.2 + i / 9) % 1; line(c, `M${34 + (i % 3) * 5},${-60 + q * 34}v7`, 3, C.blue); }
    });
    on(c, p.b, () => { c.scale(p.dir, 1); line(c, 'M-34,-30q-17,2 -14,17q3,10 14,10', 6); line(c, 'M-34,-30q-17,2 -14,17q3,10 14,10', 2.2, C.blue); ink(c, 'M2,-14L30,-34l5,5L4,1z', C.blue); ink(c, 'M26,-40l14,13l-4,4L22,-36z', C.yellow, { w: 2.2 }); ink(c, 'M-38,-34q18,-8 42,0V-2q0,3 -4,3h-34q-4,0 -4,-3z', C.blue, { shade: 'M-14,-40h20v44h-20z', tone: '#17466f90' }); line(c, 'M-37,-26h40', 2); });
  },
  hand(c, p, t) {
    const k = p.open ? ease((t - .5) * 7) : 0, r = p.load.type === 'bowling' ? 20 : p.load.type === 'tennis' ? 16 : 14; c.save(); c.translate(p.ox, p.oy - r); const up = p.open ? ease((t - .9) * 1.2) * 14 : 0; c.translate(0, -up);
    string(c, 0, -r - 160 - p.oy, 0, -r - 50); bow(c, -r - 50); bone(c, -5, -r - 47, -6, -r - 30, 6); bone(c, 6, -r - 47, 6, -r - 30, 6);
    ink(c, new Path2D(`M-15,${-r - 26}q15,-9 30,0l3,14q-18,9 -36,0z`), C.bone, { shade: `M2,${-r - 32}h18v26h-18z`, tone: '#b0703c60' }); line(c, `M-7,${-r - 21}v10M0,${-r - 22}v11M7,${-r - 21}v10`, 1.6);
    const curl = (s, open) => { c.save(); c.translate(s * 14, -r - 13); c.rotate(-s * open); bone(c, 0, 0, s * (r - 4), 12, 6.5); bone(c, s * (r - 4), 12, s * (r - 9 + 1), 26 + r * .3, 6); c.restore(); }; curl(-1, k * .7); curl(1, k * .7);
    c.save(); c.translate(3, -r - 12); c.rotate(-k * 1.9); bone(c, 0, 0, 1, 13, 6.5); if (k > .2) bone(c, 1, 13, 2, 27, 6); c.restore(); c.restore();
  },
};
const bow = (c, y) => { ink(c, new Path2D(`M0,${y}q-13,-11 -15,-2q-1,9 15,2q13,-11 15,-2q1,9 -15,2z`), C.red, { w: 2 }); line(c, new Path2D(`M0,${y}l-6,11M0,${y}l6,11`), 2.4, C.red); };
const toast = c => { ink(c, 'M-13,15V-2q-6,-13 6,-13h14q12,0 6,13V15z', C.brown, { w: 2.4 }); fill(c, 'M-9.500,12V-3q-4,-9 4,-9h11q8,0 4,9V12z', C.tan); c.fillStyle = dotted(c, '#b5743e90'); c.fill(P('M-9.500,12V-3q-4,-9 4,-9h11q8,0 4,9V12z')); };
const flame2 = (c, t) => { const h = 34 + Math.sin(t * 60) * 7; ink(c, new Path2D(`M-9,24Q-12,40 0,${24 + h}Q12,40 9,24z`), C.orange, { w: 2 }); fill(c, new Path2D(`M-5,24Q-6,34 0,${24 + h * .6}Q6,34 5,24z`), C.yellow); };
export { bracket, spark, flame };

const WITH_PLUG = new Set(['fan', 'toaster', 'radio', 'lamp', 'telly', 'kettle']);
/** Flex from every button to everything with a plug, drawn behind the parts. */
export function wires(c, m, t) {
  const from = m.parts.filter(p => p.type === 'button'); if (!from.length) return;
  for (const q of m.parts) if (WITH_PLUG.has(q.type)) for (const b of from) {
    const x0 = b.ox, y0 = b.oy - 3, x1 = q.ox - 12 * q.dir, y1 = q.oy - 3, low = Math.min(594, Math.max(y0, y1) + 26 + Math.abs(x1 - x0) * .08), d = new Path2D(`M${x0},${y0}C${x0},${low} ${x1},${low} ${x1},${y1}`);
    line(c, d, 4.4, C.ink); line(c, d, 1.9, b.on ? C.yellow : '#8d7f92'); if (b.on) { c.setLineDash([7, 16]); c.lineDashOffset = -t * 160; line(c, d, 3.4, '#fff6c0'); c.setLineDash([]); }
  }
}
const HUNG = { drum: 66, match: 62, seesaw: 44, cactus: 30, boot: 74, button: 54, fan: 46, toaster: 58, radio: 52, rocket: 30, scissors: 40, cat: 70, balloon: 28, bell: 42, clock: 40, egg: 30, pig: 46, cake: 72, telly: 84, kettle: 54, plate: 40, bowl: 52, lamp: 38 };
/** Parts on the wall with nothing beneath them, which get a little bracket. */
function hung(m) {
  const taken = new Set(), key = (x, y) => y * 100 + x, all = m.parts.filter(p => p.src && !p.sub); for (const p of all) for (const [x, y] of cellsOf(p.src)) taken.add(key(x, y));
  return all.filter(p => { if (!HUNG[p.type]) return false; const s = p.src, [w, h] = sizeOf(s), y = s.y + h; if (y >= 30) return false; for (let x = s.x; x < s.x + w; x++) if (taken.has(key(x, y))) return false; return true; });
}
const ORDER = ['shelf', 'ramp', 'gutter', 'crate', 'hand'];
export function drawParts(c, m, t, skip) {
  wires(c, m, t); const late = []; for (const p of m.hung ??= hung(m)) if (!skip?.(p) || p.goal) { c.save(); c.translate(p.ox, p.oy); bracket(c, HUNG[p.type]); c.restore(); }
  for (const p of m.parts) if (ORDER.includes(p.type) && p.type !== 'hand' && !skip?.(p)) ART[p.type](c, p, t);
  for (const p of m.parts) if (!ORDER.includes(p.type) && !skip?.(p)) { if (p.type === 'toast' && (p.b.held || p.b.shy) || ['marble', 'tennis', 'bowling', 'toast'].includes(p.type)) { if (!(p.type === 'toast' && (p.b.held || p.b.shy))) late.push(p); } else ART[p.type](c, p, t); }
  for (const p of late) ART[p.type](c, p, t); for (const p of m.parts) if (p.type === 'hand' && !skip?.(p)) ART.hand(c, p, t);
}

// A dot-matrix display, 128 by 32 orange dots, like the one on a real machine. Also the light-bulb letters of the title.
const F = {}; [[' ', '0000000000'], ['!', '00005F0000'], ["'", '0008070300'], ['(', '001C224100'], [')', '0041221C00'], ['+', '08083E0808'], [',', '0080703000'], ['-', '0808080808'], ['.', '0000606000'], ['/', '2010080402'], ['0', '3E5149453E'], ['1', '00427F4000'], ['2', '7249494946'], ['3', '2141494D33'], ['4', '1814127F10'], ['5', '2745454539'], ['6', '3C4A494931'], ['7', '4121110907'], ['8', '3649494936'], ['9', '464949291E'], [':', '0000140000'], ['?', '0201590906'], ['A', '7C1211127C'], ['B', '7F49494936'], ['C', '3E41414122'], ['D', '7F4141413E'], ['E', '7F49494941'], ['F', '7F09090901'], ['G', '3E41415173'], ['H', '7F0808087F'], ['I', '00417F4100'], ['J', '2040413F01'], ['K', '7F08142241'], ['L', '7F40404040'], ['M', '7F021C027F'], ['N', '7F0408107F'], ['O', '3E4141413E'], ['P', '7F09090906'], ['Q', '3E4151215E'], ['R', '7F09192946'], ['S', '2649494932'], ['T', '03017F0103'], ['U', '3F4040403F'], ['V', '1F2040201F'], ['W', '3F4038403F'], ['X', '6314081463'], ['Y', '0304780403'], ['Z', '6159494D43'], ['×', '2214081422']].forEach(([c, h]) => { const l = h.match(/../g).map((b) => parseInt(b, 16)); while (l.length > 1 && !l[0] && c !== ' ') l.shift(); while (l.length > 1 && !l.at(-1) && c !== ' ') l.pop(); F[c] = c === ' ' ? [0, 0, 0] : l; });
export const width = (s, k = 1) => [...s].reduce((a, c) => a + ((F[c] ?? F['?']).length + 1) * k, -k);
/** Calls dot(x, y) for every lit dot of a line of text. */
export function dots(s, k, dot) { let x = 0; for (const c of s) { const g = F[c] ?? F['?']; g.forEach((b, i) => { for (let j = 0; j < 8; j++) if (b >> j & 1) for (let a = 0; a < k; a++) for (let q = 0; q < k; q++) dot(x + i * k + a, j * k + q); }); x += (g.length + 1) * k; } }
const W = 128, H = 32;
export class Dmd {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.b = new Uint8Array(W * H); this.old = new Uint8Array(W * H).fill(9); this.queue = []; this.score = 0; this.shown = 0; this.line = ''; this.t = 0; }
  text(s, x, y, k = 1, v = 3) { dots(s, k, (i, j) => { const a = x + i | 0, b = y + j | 0; if (a >= 0 && a < W && b >= 0 && b < H) this.b[b * W + a] = v; }); }
  mid(s, y, k = 1, v = 3, dx = 0) { this.text(s, Math.round((W - width(s, k)) / 2 + dx), y, k, v); }
  /** Interrupts the score. rank: a more important message replaces a less important one. */
  say(top, big = '', { t = 1.3, rank = 1, flash = false } = {}) { if (this.msg && this.msg.rank > rank && this.msg.t < this.msg.life) return; this.msg = { top, big, t: 0, life: t, rank, flash }; }
  frame(dt) {
    this.t += dt; if (this.t - (this.last ?? -1) < .033) return; const d = this.t - (this.last ?? 0); this.last = this.t; this.b.fill(0); this.shown += (this.score - this.shown) * Math.min(1, d * 9); if (this.score - this.shown < 12) this.shown = this.score; const m = this.msg;
    if (m && (m.t += d) < m.life) { const q = m.t / m.life, slide = m.t < .12 ? (1 - m.t / .12) * 90 | 0 : q > .92 ? -(q - .92) / .08 * 90 | 0 : 0, on = !m.flash || Math.floor(m.t * 9) % 2 === 0; if (m.big) { const k = width(m.big, 2) <= W - 4 ? 2 : 1; this.mid(m.top, 2, 1, 2, -slide); this.mid(m.big, k === 2 ? 14 : 17, k, on ? 3 : 1, slide); } else { const k = width(m.top, 2) <= W - 4 ? 2 : 1; this.mid(m.top, k === 2 ? 9 : 12, k, on ? 3 : 1, slide); } if (m.flash) for (let i = 0; i < W; i += 1) { const a = (i + (this.t * 40 | 0)) % 6 < 3 ? 2 : 0; this.b[i] = a; this.b[(H - 1) * W + i] = a; } }
    else { const s = Math.round(this.shown).toLocaleString('en-US'), k = width(s, 2) <= W - 2 ? 2 : 1; this.text(s, W - width(s, k) - 1, k === 2 ? 3 : 7, k, 3); this.text(this.line, 1, 23, 1, 1); if (this.side) this.text(this.side, W - width(this.side) - 1, 23, 1, 1); }
    this.draw();
  }
  draw() {
    const c = this.c, d = Math.min(2, window.devicePixelRatio || 1), s = Math.max(2, Math.round(c.clientWidth * d / W)); if (c.width !== W * s || !this.spr) { c.width = W * s; c.height = H * s; this.old.fill(9); this.spr = [.09, .38, .68, 1].map((v) => { const q = document.createElement('canvas'); q.width = q.height = s; const x = q.getContext('2d'); x.fillStyle = '#0d0503'; x.fillRect(0, 0, s, s); x.fillStyle = `rgb(${255 * v},${(100 + 60 * v) * v},${24 * v})`; x.beginPath(); x.arc(s / 2, s / 2, s * .41, 0, 7); x.fill(); return q; }); }
    for (let i = 0; i < W * H; i++) if (this.b[i] !== this.old[i]) this.x.drawImage(this.spr[this.b[i]], i % W * s, (i / W | 0) * s); this.old.set(this.b);
  }
}
/** The name of the game in light bulbs. */
export function bulbs(canvas, rows, t, colors) {
  const w = Math.max(...rows.map((r) => width(r))) + 2, h = rows.length * 9 + 1, d = Math.min(2, window.devicePixelRatio || 1), s = Math.max(3, Math.floor(canvas.clientWidth * d / w)), x = canvas.getContext('2d'); if (canvas.width !== w * s) { canvas.width = w * s; canvas.height = h * s; } x.clearRect(0, 0, w * s, h * s); x.globalCompositeOperation = 'lighter';
  rows.forEach((r, n) => { const off = (w - width(r)) / 2; dots(r, 1, (i, j) => { const q = .78 + .22 * Math.sin(t * 5 - i * .35 - n * 2), px = (off + i + .5) * s, py = (n * 9 + 1 + j + .5) * s, c = colors[n % colors.length], g = x.createRadialGradient(px, py, 0, px, py, s * 1.15); g.addColorStop(0, `rgba(255,250,235,${q})`); g.addColorStop(.28, `rgba(${c},${q * .95})`); g.addColorStop(.42, `rgba(${c},${q * .55})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - s * 1.2, py - s * 1.2, s * 2.4, s * 2.4); }); }); x.globalCompositeOperation = 'source-over';
}

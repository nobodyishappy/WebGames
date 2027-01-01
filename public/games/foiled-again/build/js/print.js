// The printing press: every face, wrapper and label is drawn on a canvas once, then kept as a texture.
import { GODS, SUITS, SET, byKey, godById, OF, RANKS, ERRORS, SHEEN } from './cards.js';
import { ink, shade, measure } from './letters.js';
import { texture, free } from './gl.js';
import { wordFor, SHORT, LETTERS, PACK, COUPONS } from './rules.js';
export const W = 750, H = 1050; const TAU = Math.PI * 2, HALO = 'Halo', TEXT = 'Inter, system-ui, sans-serif';
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
export async function fonts() { await Promise.all([document.fonts.load(`700 40px ${HALO}`), document.fonts.load('600 30px Inter'), document.fonts.load('italic 400 30px Inter')]); }

/** The maker's mark: a halo over a small, patient face. */
export function mark(x, cx, cy, r, c) {
  x.save(); x.translate(cx, cy); x.strokeStyle = x.fillStyle = c; x.lineCap = 'round'; x.lineWidth = r * .15; x.beginPath(); x.ellipse(0, -r * .62, r * .62, r * .2, 0, 0, TAU); x.stroke();
  for (const q of [-1, 1]) { x.beginPath(); x.ellipse(q * r * .34, r * .1, r * .12, r * .17, 0, 0, TAU); x.fill(); } x.lineWidth = r * .12; x.beginPath(); x.arc(0, r * .3, r * .3, .35, Math.PI - .35); x.stroke(); x.restore();
}
function suitSign(x, s, cx, cy, r) {
  x.save(); x.translate(cx, cy); x.scale(r, r); x.lineJoin = x.lineCap = 'round'; x.beginPath();
  if (s === 'home') { x.moveTo(-.62, -.02); x.lineTo(0, -.6); x.lineTo(.62, -.02); x.lineTo(.42, -.02); x.lineTo(.42, .52); x.lineTo(-.42, .52); x.lineTo(-.42, -.02); x.closePath(); x.fill(); x.globalCompositeOperation = 'destination-out'; x.fillRect(-.12, .14, .24, .4); }
  else if (s === 'kitchen') { x.roundRect(-.52, -.3, .78, .78, [.06, .06, .24, .24]); x.fill(); x.lineWidth = .13; x.beginPath(); x.arc(.28, .04, .22, -1.4, 1.4); x.stroke(); x.lineWidth = .1; for (const q of [-.3, .04]) { x.beginPath(); x.moveTo(q, -.42); x.quadraticCurveTo(q + .1, -.52, q, -.62); x.stroke(); } }
  else if (s === 'outside') { x.arc(-.26, .12, .3, 0, TAU); x.arc(.1, -.1, .4, 0, TAU); x.arc(.42, .16, .26, 0, TAU); x.rect(-.26, .1, .68, .32); x.fill(); }
  else if (s === 'night') { x.arc(-.04, 0, .58, .55, 5.3); x.arc(.28, -.12, .46, 4.75, 1.05, true); x.fill(); }
  else { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .785; x.moveTo(0, 0); x.arc(Math.cos(a) * .32, Math.sin(a) * .32, .29, 0, TAU); } x.fill(); x.lineWidth = .1; x.beginPath(); x.moveTo(0, .1); x.quadraticCurveTo(.08, .5, .26, .66); x.stroke(); }
  x.restore();
}
function star(x, cx, cy, r, q = .45, n = 5) { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, k = i % 2 ? r * q : r; x.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k); } x.closePath(); x.fill(); }
/** Rarity, printed small next to the number. */
export function rarity(x, tier, cx, cy, r) {
  if (tier === 0) { x.beginPath(); x.arc(cx, cy, r * .62, 0, TAU); x.fill(); } else if (tier === 1) { x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r * .8, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r * .8, cy); x.fill(); }
  else if (tier === 4) { x.beginPath(); for (const [a, b] of [[-1, .7], [-1.1, -.5], [-.5, .05], [0, -.9], [.5, .05], [1.1, -.5], [1, .7]]) x.lineTo(cx + a * r, cy + b * r); x.fill(); }
  else { const n = { 2: 1, 3: 2, 5: 2, 6: 3 }[tier]; for (let i = 0; i < n; i++) star(x, cx + (i - (n - 1) / 2) * r * 2, cy, r * 1.08); }
}
function fit(x, text, font, size, most) { do { x.font = font.replace('$', size); size--; } while (x.measureText(text).width > most && size > 8); }
const arch = (x, g = 0) => { x.beginPath(); const l = 74 - g, r = 676 + g, t = 74 - g, b = 664 + g; x.moveTo(l, b); x.lineTo(l, 268); x.bezierCurveTo(l, 150, 214, t, 375, t); x.bezierCurveTo(536, t, r, 150, r, 268); x.lineTo(r, b); x.closePath(); };
const wrap = (x, text, most) => { const out = []; let l = ''; for (const w of text.split(' ')) { if (l && x.measureText(l + ' ' + w).width > most) { out.push(l); l = w; } else l = l ? l + ' ' + w : w; } return [...out, l]; };

/** Draws a card's face. mode 'ink' is what you see; 'map' tells the light what it is made of: red foil, green varnish, blue solid ink. */
function face(e, mode) {
  const [cv, x] = sheet(W, H), g = godById[e.god], s = SUITS[g.suit], map = mode === 'map', full = e.look === 'full', gold = e.look === 'gold', C = (inkCol, mapCol) => map ? mapCol : inkCol; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const FOIL = 'rgb(255,90,0)', FLAT = 'rgb(0,40,255)', of = `${g.title} of ${g.of}`;
  if (full || gold) {
    if (!map) { // a border, and a shade at the foot so that words can be read
      x.fillStyle = gold ? '#e2a93a' : '#d9dee6'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-out'; rr(x, 42, 42, W - 84, H - 84, 24); x.fill(); x.globalCompositeOperation = 'source-over'; x.save(); rr(x, 42, 42, W - 84, H - 84, 24); x.clip(); const q = x.createLinearGradient(0, 640, 0, 1010); q.addColorStop(0, 'rgba(20,8,34,0)'); q.addColorStop(.45, 'rgba(20,8,34,.45)'); q.addColorStop(1, 'rgba(20,8,34,.78)'); x.fillStyle = q; x.fillRect(0, 640, W, 400); x.restore(); x.lineWidth = 4; x.strokeStyle = gold ? '#7a4a08' : '#ffffff'; rr(x, 42, 42, W - 84, H - 84, 24); x.stroke();
    } else { x.fillStyle = 'rgb(255,60,0)'; x.fillRect(0, 0, W, H); }
    const line = map ? [{ c: 'rgb(40,255,255)' }] : gold ? [{ w: 1.5, c: '#3a1c02' }, { c: shade('#fff3b0', '#ffd257', '#c47f12') }] : [{ w: 1.7, c: '#1c0b2c', dx: .3, dy: -.7, n: 4 }, { w: 1.6, c: '#1c0b2c' }, { c: shade('#ffffff', '#fff3d8', '#ffd98a') }];
    const sz = Math.min(108, 108 * 560 / measure(g.name, 108, { weight: 2.3, track: .7 })); ink(x, g.name, W / 2, 826, sz, { weight: 2.3, track: .7, cap: 'butt' }, line); x.fillStyle = C('#ffffff', FLAT); fit(x, of, `600 $px ${TEXT}`, 31, 590); x.fillText(of, W / 2, 878); x.fillStyle = C('rgba(255,255,255,.92)', FLAT); fit(x, g.miracle, `500 $px ${TEXT}`, 26, 600); x.fillText(g.miracle, W / 2, 922); foot(x, e, C('#ffffff', FLAT), 975); suit(x, g.suit, 100, 100, C(gold ? '#7a4a08' : s.edge, FLAT), C('#ffffff', 'rgb(255,255,60)'));
    return cv;
  }
  const hot = e.look === 'beams';
  x.fillStyle = C(s.edge, FOIL); x.fillRect(0, 0, W, H); const q = x.createLinearGradient(0, 0, W, H); if (!map) { q.addColorStop(0, 'rgba(255,255,255,.16)'); q.addColorStop(.5, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.14)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
  x.fillStyle = C(hot ? s.ink : s.panel, FOIL); rr(x, 42, 42, W - 84, H - 84, 20); x.fill();
  x.save(); rr(x, 42, 42, W - 84, H - 84, 20); x.clip(); // the panel: rows of tiny halos
  x.lineWidth = 2.4; x.strokeStyle = map ? 'rgb(255,200,0)' : hot ? 'rgba(255,255,255,.09)' : s.edge + '22'; for (let j = 0; j < 27; j++) for (let i = 0; i < 17; i++) { x.beginPath(); x.ellipse(40 + i * 44 + j % 2 * 22, 44 + j * 38, 13, 5, 0, 0, TAU); x.stroke(); } x.restore();
  x.lineWidth = 3.5; x.strokeStyle = C(hot ? '#ffd257' : '#ffffff', FLAT); rr(x, 42, 42, W - 84, H - 84, 20); x.stroke();
  arch(x, 9); x.fillStyle = C(hot ? '#ffd257' : s.edge, 'rgb(255,255,0)'); x.fill(); arch(x, 3); x.fillStyle = C('#ffffff', 'rgb(255,120,0)'); x.fill(); x.globalCompositeOperation = 'destination-out'; arch(x); x.fill(); x.globalCompositeOperation = 'source-over'; if (map) { x.fillStyle = 'rgb(0,60,0)'; arch(x); x.fill(); }
  suit(x, g.suit, 100, 100, C(s.edge, FLAT), C('#ffffff', FLAT)); x.fillStyle = C(hot ? '#ffd257' : s.edge, FLAT); if (g.rank > 1) rarity(x, e.tier, 648, 98, g.rank > 2 ? 14 : 20); else { x.globalAlpha = 1; rarity(x, e.tier, 652, 96, 15); }
  // the name on a ribbon over the foot of the arch
  const nm = { weight: 2.25, track: .7, cap: 'butt' }, sz = Math.min(92, 92 * 520 / measure(g.name, 92, nm)), nw = measure(g.name, sz, nm) + 90, top = 636; x.beginPath(); const a = 375 - nw / 2, b = 375 + nw / 2; x.moveTo(a - 34, top + 14); x.lineTo(a + 6, top + 14); x.lineTo(a + 6, top + 128); x.lineTo(a - 34, top + 128); x.lineTo(a - 14, top + 71); x.closePath(); x.moveTo(b + 34, top + 14); x.lineTo(b - 6, top + 14); x.lineTo(b - 6, top + 128); x.lineTo(b + 34, top + 128); x.lineTo(b + 14, top + 71); x.closePath(); x.fillStyle = C(s.ink, 'rgb(120,120,255)'); x.fill();
  rr(x, a, top, nw, 120, 10); x.fillStyle = C(hot ? '#ffd257' : s.edge, 'rgb(200,140,80)'); x.fill(); x.lineWidth = 3; x.strokeStyle = C(hot ? '#fff3b0' : 'rgba(255,255,255,.75)', FLAT); rr(x, a + 7, top + 7, nw - 14, 106, 6); x.stroke();
  ink(x, g.name, 375, top + 60 + sz * .5, sz, nm, map ? [{ c: 'rgb(0,255,255)' }] : [{ c: 'rgba(0,0,0,.25)', dx: .2, dy: -.55 }, { c: hot ? s.ink : '#ffffff' }]);
  const T1 = hot ? '#ffffff' : s.ink; x.fillStyle = C(T1, FLAT); fit(x, of, `600 $px ${TEXT}`, 32, 610); x.fillText(of, 375, 808);
  x.strokeStyle = C(hot ? '#ffd257' : s.edge, FLAT); x.lineWidth = 2.5; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(375 + k * 34, 838); x.lineTo(375 + k * 250, 838); x.stroke(); } x.beginPath(); x.ellipse(375, 838, 18, 6, 0, 0, TAU); x.stroke();
  x.fillStyle = C(T1, FLAT); fit(x, g.miracle, `600 $px ${TEXT}`, 29, 610); x.fillText(g.miracle, 375, 884); fit(x, g.says, `italic 400 $px ${TEXT}`, 26, 610); x.globalAlpha = .82; x.fillText(g.says, 375, 926); x.globalAlpha = 1; foot(x, e, C(T1, FLAT), 982); return cv;
}
function suit(x, s, cx, cy, back, front) { x.fillStyle = back; x.beginPath(); x.arc(cx, cy, 33, 0, TAU); x.fill(); const [t, y] = sheet(66, 66); y.fillStyle = y.strokeStyle = front; suitSign(y, s, 33, 33, 25); x.drawImage(t, cx - 33, cy - 33); }
function foot(x, e, c, y) { x.fillStyle = c; x.save(); x.font = `600 20px ${TEXT}`; x.textAlign = 'left'; const n = `${String(e.no).padStart(3, '0')}/${String(OF).padStart(3, '0')}`; x.fillText(n, 74, y); rarity(x, e.tier, 74 + x.measureText(n).width + (e.tier >= 5 || e.tier === 3 ? 36 : 22), y - 7, 8.5); x.textAlign = 'right'; x.globalAlpha = .75; x.font = `500 16px ${TEXT}`; x.fillText('Minor Miracles, first printing', 676, y); x.restore(); }

function back() {
  const [c, x] = sheet(W, H); x.fillStyle = '#23356f'; x.fillRect(0, 0, W, H); rr(x, 42, 42, W - 84, H - 84, 26); x.fillStyle = '#16224f'; x.fill(); x.save(); x.clip(); const g = x.createRadialGradient(375, 525, 30, 375, 525, 640); g.addColorStop(0, '#3f66d6'); g.addColorStop(.55, '#22388f'); g.addColorStop(1, '#141d49'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; x.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(120,170,255,.07)'; x.beginPath(); x.moveTo(375, 525); x.arc(375, 525, 800, a, a + TAU / 72); x.fill(); } x.lineWidth = 3; for (let i = 1; i < 15; i++) { x.strokeStyle = `rgba(255,214,110,${.30 - i * .014})`; for (const q of [-1, 1]) { x.beginPath(); x.ellipse(375, 525 + q * (150 + i * 27), 130 + i * 24, 30 + i * 6, 0, 0, TAU); x.stroke(); } } x.restore();
  x.lineWidth = 5; x.strokeStyle = '#ffd66e'; rr(x, 42, 42, W - 84, H - 84, 26); x.stroke(); x.lineWidth = 2; rr(x, 54, 54, W - 108, H - 108, 18); x.stroke();
  const half = () => { x.save(); x.beginPath(); x.rect(0, 0, W, 525); x.clip(); ink(x, 'MINOR', 375, 300, 92, { weight: 2.4, track: .8, bend: 20, cap: 'butt' }, [{ w: 1.6, c: '#0c1435', dx: .2, dy: -.8, n: 4 }, { w: 1.6, c: '#0c1435' }, { c: shade('#fff6cf', '#ffd66e', '#e99a2b') }]); x.restore(); }; half(); x.save(); x.translate(W, H); x.rotate(Math.PI); half(); x.restore();
  x.beginPath(); x.arc(375, 525, 128, 0, TAU); x.fillStyle = '#ffd66e'; x.fill(); x.beginPath(); x.arc(375, 525, 117, 0, TAU); x.fillStyle = '#16224f'; x.fill(); mark(x, 375, 540, 74, '#ffd66e'); return c;
}

// ---------- wrappers ----------
export const WRAPS = [{ god: 'margherita', a: '#ff2f7d', b: '#ff8a1f', c: '#ffd23d', ink: '#5a0630' }, { god: 'nobody', a: '#5a2bff', b: '#c02bff', c: '#4fd8ff', ink: '#1c0650' }, { god: 'loaf', a: '#ff9d00', b: '#ff4a2a', c: '#fff07a', ink: '#5a1a00' }];
function wrapper(w, fg, map) {
  const [c, x] = sheet(912, 1488), s = WRAPS[w], M = v => `rgb(${v},${v},${v})`; const g = x.createLinearGradient(0, 0, 500, 1488); g.addColorStop(0, s.a); g.addColorStop(1, s.b); x.fillStyle = map ? M(255) : g; x.fillRect(0, 0, 912, 1488);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; x.fillStyle = map ? M(i % 2 ? 255 : 170) : i % 2 ? s.c + '66' : 'rgba(255,255,255,.05)'; x.beginPath(); x.moveTo(456, 800); x.arc(456, 800, 1500, a, a + TAU / 40); x.fill(); }
  for (let i = 0; i < 4; i++) { x.lineWidth = 9 - i * 2; x.strokeStyle = map ? M(255) : `rgba(255,255,255,${.5 - i * .1})`; x.beginPath(); x.ellipse(456, 600, 300 + i * 46, 84 + i * 16, 0, 0, TAU); x.stroke(); }
  if (map) { const [t, y] = sheet(912, 1488); y.drawImage(fg, -110, 300, 1130, 1582); y.globalCompositeOperation = 'source-in'; y.fillStyle = M(26); y.fillRect(0, 0, 912, 1488); x.drawImage(t, 0, 0); } else { x.save(); x.shadowColor = s.ink + 'aa'; x.shadowBlur = 40; x.shadowOffsetY = 14; x.drawImage(fg, -110, 300, 1130, 1582); x.restore(); }
  const o = { weight: 2.5, track: .7, cap: 'butt' }, L = map ? [{ w: 2, c: M(60) }, { c: M(40) }] : [{ w: 2.2, c: s.ink, dx: .25, dy: -1, n: 6 }, { w: 2.2, c: s.ink }, { w: .5, c: '#ffffff' }, { c: shade('#ffffff', '#fff6cf', s.c) }]; ink(x, 'MINOR', 456, 262, 112, { ...o, bend: 26 }, L); ink(x, 'MIRACLES', 456, 446, 142, { ...o, bend: 34, sx: .96 }, L);
  x.fillStyle = map ? M(40) : s.ink; x.beginPath(); x.moveTo(0, 1190); x.quadraticCurveTo(456, 1120, 912, 1190); x.lineTo(912, 1345); x.lineTo(0, 1345); x.fill(); x.textAlign = 'center'; x.fillStyle = map ? M(30) : '#ffffff'; x.font = `700 47px ${HALO}`; x.fillText('Tiny gods of unimportant things', 456, 1237); x.font = `600 31px ${TEXT}`; x.fillText(`${PACK} cards.  1 rare or better.  0 refunds.`, 456, 1292);
  for (const y0 of [0, 1400]) { x.fillStyle = map ? M(255) : s.ink; x.globalAlpha = map ? 1 : .5; x.fillRect(0, y0, 912, 88); x.globalAlpha = 1; } return c;
}

// ---------- the graders ----------
export const NIT = { hot: '#ff5a1f', ink: '#17130f', paper: '#fffaf0' };
function nitpick(x, cx, y, size, c, dot = NIT.hot) { ink(x, 'NITPICK', cx, y, size, { weight: 2.2, track: .8, cap: 'butt' }, [{ c }]); const w = measure('NITPICK', size, { weight: 2.2, track: .8 }); return w; }
export function label(c, cert) {
  const [cv, x] = sheet(1100, 280), e = byKey[c.k], g = godById[e.god], p = c.g.pure, gold = '#ffd66e', fg = p ? gold : NIT.ink, err = c.z ? ERRORS[c.z.t] : null; x.fillStyle = p ? '#14100c' : NIT.paper; x.fillRect(0, 0, 1100, 280); x.fillStyle = p ? gold : NIT.hot; x.fillRect(0, 0, 1100, 14); x.fillRect(0, 266, 1100, 14);
  x.textAlign = 'left'; x.fillStyle = fg; x.font = `600 27px ${TEXT}`; x.fillText('MINOR MIRACLES', 36, 56); fit(x, g.name.toUpperCase(), `700 $px ${HALO}`, 80, 500); x.fillText(g.name.toUpperCase(), 34, 128); const kind = `${c.f ? SHEEN[c.f] + ' ' : ''}${e.label}`.toUpperCase(); fit(x, kind, `600 $px ${TEXT}`, 27, 330); x.fillText(kind, 36, 166);
  if (err) { x.font = `700 25px ${TEXT}`; const t = err.name.toUpperCase(), w = x.measureText(t).width + 26; x.fillStyle = p ? gold : NIT.hot; rr(x, 380, 141, w, 34, 5); x.fill(); x.fillStyle = p ? '#14100c' : '#fff'; x.fillText(t, 393, 167); x.fillStyle = fg; }
  let r = cert * 7919 % 9973; for (let i = 0, a = 36; a < 330; i++) { r = (r * 131 + 17) % 9973; const w = 3 + r % 3 * 3; if (i % 2 === 0) x.fillRect(a, 190, w, 54); a += w; }
  x.save(); x.translate(352, 243); ink(x, 'NITPICK', 0, 0, 40, { weight: 2.2, track: .8, align: 0, cap: 'butt' }, [{ c: p ? gold : NIT.hot }]); x.restore();
  // the word sits on top, so that the sleeve does not give the grade away early
  x.textAlign = 'right'; x.font = `600 27px ${TEXT}`; x.fillText(`#${String(e.no).padStart(3, '0')}`, 1064, 56); const w = p ? 'PRISTINE' : SHORT[c.g.total] ?? 'GOOD', n = String(c.g.total); fit(x, w, `700 $px ${TEXT}`, 44, 330); x.fillText(w, 1064, 102);
  fit(x, n, `700 $px ${HALO}`, 142, 260); x.fillText(n, 1066, 222); if (c.g.q) { const nw = x.measureText(n).width; x.font = `700 46px ${TEXT}`; x.fillText(c.g.q, 1066 - nw - 18, 212); } x.font = `600 22px ${TEXT}`; x.fillText(String(cert), 1064, 252); return cv;
}
/** The slip in every pack. */
function coupon() {
  const [c, x] = sheet(W, H); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, W, H); x.strokeStyle = '#ff2f7d'; x.lineWidth = 7; x.setLineDash([26, 18]); rr(x, 40, 40, W - 80, H - 80, 26); x.stroke(); x.setLineDash([]); mark(x, 375, 230, 92, '#ff2f7d'); x.textAlign = 'center'; x.fillStyle = '#5a0630'; ink(x, 'COUPON', 375, 480, 108, { weight: 2.4, track: .8, cap: 'butt' }, [{ c: '#ff2f7d' }]); x.font = `700 58px ${HALO}`; x.fillText(`${COUPONS} of these, one free pack`, 375, 580, 610); x.font = `500 32px ${TEXT}`; ['Not a card. Not a miracle.', 'Cannot be graded. People have tried.'].forEach((t, i) => x.fillText(t, 375, 654 + i * 46));
  let r = 4321; for (let i = 0, a = 130; a < 620; i++) { r = (r * 131 + 17) % 9973; const w = 4 + r % 3 * 4; if (i % 2 === 0) x.fillRect(a, 790, w, 130); a += w; } return c;
}
function sleeve() {
  const [c, x] = sheet(1136, 1680); x.fillStyle = NIT.hot; x.fillRect(0, 0, 1136, 1680); x.save(); x.rotate(-.12); x.fillStyle = 'rgba(120,20,0,.13)'; x.font = `700 58px ${HALO}`; for (let j = 0; j < 34; j++) for (let i = 0; i < 7; i++) x.fillText(['Hmm.', 'Tsk.', 'Ahem.', 'Hmm?'][(i + j * 3) % 4], -260 + i * 250 + j % 2 * 120, 60 + j * 62); x.restore();
  rr(x, 90, 560, 956, 470, 30); x.fillStyle = NIT.paper; x.fill(); nitpick(x, 568, 780, 150, NIT.ink); x.textAlign = 'center'; x.fillStyle = NIT.ink; x.font = `600 46px ${TEXT}`; x.fillText('Graders of small rectangles', 568, 876); x.fillStyle = NIT.hot; x.font = `700 54px ${HALO}`; x.fillText('Do not bend. We will know.', 568, 966);
  x.fillStyle = 'rgba(90,16,0,.35)'; x.fillRect(0, 0, 1136, 14); x.fillRect(0, 1666, 1136, 14); return c;
}
function stamp() { const [c, x] = sheet(400, 400); x.translate(200, 200); x.rotate(-.2); x.strokeStyle = x.fillStyle = '#1d2f8f'; x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 170, 0, TAU); x.stroke(); x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 146, 0, TAU); x.stroke(); x.textAlign = 'center'; x.font = `700 74px ${HALO}`; x.fillText('Suspicious', 0, 22, 270); x.font = `600 30px ${TEXT}`; x.fillText('until graded', 0, 68); return c; }
function cloth() { const [c, x] = sheet(256, 256); x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#e8a91c'; x.lineWidth = 5; x.setLineDash([10, 7]); rr(x, 12, 12, 232, 232, 24); x.stroke(); return c; }

// ---------- keeping them ----------
const kept = new Map(), pics = {}; let clock = 0;
const keep = (key, make) => { let k = kept.get(key); if (!k) kept.set(key, k = { t: make() }); k.at = ++clock; return k.t; };
/** Lets go of what has not been drawn for a while. */
export function tidy(most = 110) { if (kept.size <= most) return; const old = [...kept].filter(([k]) => !k.startsWith('!')).sort((a, b) => a[1].at - b[1].at); for (const [k, v] of old.slice(0, kept.size - most)) { free(v.t); kept.delete(k); } }
const small = (src, k) => { const [c, x] = sheet(Math.round((src.width) * k), Math.round((src.height) * k)); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; };
export async function start(say) {
  const names = GODS.map(g => g.id); let n = 0; const tick = v => { say?.(++n / (names.length * 2 + 1)); return v; }; const table = load('img/table.webp').then(tick);
  await Promise.all([fonts(), ...names.flatMap(id => [load(`img/${id}.webp`).then(i => { pics[id] = i; tick(); }), load(`img/${id}-fg.webp`).then(i => { pics[id + '-fg'] = i; tick(); })])]); return texture(await table);
}
export const LOOK = { plain: 0, holo: 1, beams: 2, full: 3, gold: 4 };
/** The whole front, flat: what you see of the next card on the sheet when one is cut in the wrong place. */
function flat(key) { const [c, x] = sheet(W, H), e = byKey[key]; x.drawImage(pics[e.god], 0, 0, W, H); x.drawImage(pics[e.god + '-fg'], 0, 0, W, H); x.drawImage(face(e, 'ink'), 0, 0); return c; }
/** Everything needed to draw a card. half: smaller pictures, for when many are on screen. */
export function printed(key, half = false, next = null) {
  const e = byKey[key], k = half ? .5 : 1, z = half ? ':s' : ''; return { look: LOOK[e.look], depth: [.25, 1, 1, 1, .5][LOOK[e.look]],
    bg: keep(e.god + z, () => texture(half ? small(pics[e.god], k) : pics[e.god])), fg: keep(e.god + '-fg' + z, () => texture(half ? small(pics[e.god + '-fg'], k) : pics[e.god + '-fg'])),
    face: keep('f:' + key + z, () => { const c = face(e, 'ink'); return texture(half ? small(c, k) : c); }), map: keep('m:' + key + z, () => texture(small(face(e, 'map'), half ? .4 : .7))), back: keep('!back', () => texture(back())), ...(next && { next: keep('n:' + next, () => texture(flat(next))) }) };
}
export const wrapOf = i => ({ art: keep('!w' + i, () => texture(wrapper(i, pics[WRAPS[i].god + '-fg'], false))), map: keep('!wm' + i, () => texture(small(wrapper(i, pics[WRAPS[i].god + '-fg'], true), .5))) });
export const labelOf = c => keep('l:' + c.id, () => texture(label(c, c.cert)));
export const things = { sleeve: () => keep('!sleeve', () => texture(sleeve())), stamp: () => keep('!stamp', () => texture(stamp())), cloth: () => keep('!cloth', () => texture(cloth())), coupon: () => keep('!coupon', () => texture(coupon())) };
/** For the test page. */
export const proofs = { coupon, flat, face: key => face(byKey[key], 'ink'), map: key => face(byKey[key], 'map'), back, wrapper: (i, m) => wrapper(i, pics[WRAPS[i].god + '-fg'], m), sleeve, pics };
export { SET };

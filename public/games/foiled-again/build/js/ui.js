// Everything on the page that is not the desk: captions, buttons, the inspection slip, dialogs.
import { SET, byKey, godById, kindOf, nameOf, OF, RANKS } from './cards.js';
import { money, worth, raw, notes, wordFor, FEES, WAIT, PACK, HIT, MERCY } from './rules.js';
import { ink, shade } from './letters.js';
import * as G from './game.js';
import { sfx } from './audio.js';
export const $ = id => document.getElementById(id);
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };
export const sticker = v => `<span class="sticker">${typeof v === 'string' ? v : money(v)}</span>`;
let shownCash = null;
export function cash() { const v = G.S.money; if (v === shownCash) return; const b = $('cash').firstElementChild; b.textContent = money(v); if (shownCash !== null && v > shownCash) { $('cash').className = ''; void b.offsetWidth; $('cash').className = 'up'; } shownCash = v; }
export function refuse() { sfx.no(); $('cash').className = ''; void $('cash').offsetWidth; $('cash').className = 'no'; }
export function hint(t) { const h = $('hint'); h.hidden = !t; if (t && h.textContent !== t) h.textContent = t; }
export function toast(t) { const p = el('p'); p.textContent = t; $('toasts').append(p); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => p.remove(), 3600); }
export function caption(c, { fresh = false, big = false } = {}) { const q = $('caption'); q.hidden = !c; if (!c) return; q.className = ''; void q.offsetWidth; q.className = 'pop' + (big ? ' big' : ''); q.innerHTML = `<div><b>${nameOf(c)}</b><span>${kindOf(c)}</span></div>${fresh ? '<em>New</em>' : ''}${sticker(raw(c))}`; }
/** list: { t: text, sub, main, f } */
export function acts(list = []) { const a = $('acts'); a.replaceChildren(...list.map(b => { const e = el('button', 'btn' + (b.main ? ' main' : ''), b.t + (b.sub ? `<small>${b.sub}</small>` : '')); e.disabled = !!b.off; e.onclick = () => { sfx.click(); b.f(); }; return e; })); }
export function nav(here, go) { const n = $('nav'); n.hidden = !here; if (!here) return; const due = G.arrived().length, slabs = G.home().filter(c => c.g).length, wait = G.S.post.length - due; const items = [['home', 'Packs', ''], ['binder', 'Binder', `${G.found()}/${SET.length}`]]; if (slabs) items.push(['slabs', 'Slabs', slabs]); if (due) items.push(['post', 'Open the post', due]); else if (wait) items.push(['wait', 'Post', wait]);
  n.replaceChildren(...items.map(([id, t, s]) => { const b = el('button', id === 'post' ? 'due' : '', t + (s !== '' ? `<small>${s}</small>` : '')); if (id === here) b.setAttribute('aria-current', 'page'); b.onclick = () => { sfx.click(); go(id); }; return b; })); }

// little signs that stay with things on the desk
let tags = []; export function clearTags() { tags.forEach(t => t.e.remove()); tags = []; }
/** at: () => [x, y] on the page, or null to hide it. */
export function tag(html, at, cls = 'tag') { const e = el('div', cls, html); $('tags').append(e); const t = { e, at }; tags.push(t); return e; }
export function placeTags() { for (const t of tags) { const p = t.at(); t.e.style.visibility = p ? '' : 'hidden'; if (p) t.e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`; } }

const ICON = { loupe: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>', ruler: '<path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4"/>', cloth: '<path d="M4 6c4-3 6 2 9 0s5 0 7-1v13c-3 2-5-1-8 1s-5-1-8 0z"/><path d="M8 11c2-1 3 1 5 0"/>', flip: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>' };
for (const k in ICON) ICON[k] = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k].replace(/\.500/g, '.5')}</svg>`;
const head = c => { const e = byKey[c.k], g = godById[e.god]; return `<h2>${g.name}</h2><div class="of">${g.title} of ${g.of}</div><div class="row"><span class="of">${kindOf(c)}, ${String(e.no).padStart(3, '0')}/${String(OF).padStart(3, '0')}</span>${sticker(worth(c))}</div>`; };
const wire = (root, map) => { for (const [q, f] of Object.entries(map)) root.querySelectorAll(q).forEach(b => { b.onclick = () => f(b); }); };
const GUESS = [[10, '10'], [9.5, '9.5'], [9, '9'], [8.5, '8.5'], [8, '8'], [7.5, 'Less']];
/** The slip for a card in the hand. h: { tool, flip, send, sell, back, step, copies: [n, of] } */
export function slip(c, h) {
  const s = $('slip'); s.hidden = false; const many = h.copies?.[1] > 1 ? `<div class="row step"><button class="btn prev">Previous</button><span class="of">${h.copies[0]} of ${h.copies[1]}</span><button class="btn next">Next</button></div>` : ''; let guess = null;
  if (c.g) { s.innerHTML = head(c) + verdict(c) + marks(c) + remarks(c) + many + `<div class="pair"><button class="btn sell">Sell, ${money(worth(c))}</button><button class="btn main back">${h.backText ?? 'Back'}</button></div>`; wire(s, { '.sell': () => h.sell(), '.back': () => h.back(), '.prev': () => h.step(-1), '.next': () => h.step(1), '.notes button': b => h.show(+b.dataset.i) }); return; }
  s.innerHTML = head(c) + `<div class="tools"><button data-t="loupe" aria-pressed="false">${ICON.loupe}Loupe</button><button data-t="ruler" aria-pressed="false">${ICON.ruler}Ruler</button><button data-t="cloth" aria-pressed="false">${ICON.cloth}Cloth</button><button class="flip">${ICON.flip}Turn</button></div>${many}<hr><span class="q">Guess the grade right and it is free.</span><div class="guess">${GUESS.map(([v, t]) => `<button data-g="${v}" aria-pressed="false">${t}</button>`).join('')}</div><p>One bad corner, edge, scratch or border drags the whole grade down.</p><div class="fees"><button class="btn main slow">Grade it, ${money(FEES.slow)}<small>back in ${WAIT} packs</small></button><button class="btn fast">Grade it now, ${money(FEES.fast)}</button></div><div class="pair"><button class="btn sell">Sell, ${money(worth(c))}</button><button class="btn back">${h.backText ?? 'Back'}</button></div>`;
  wire(s, { '[data-t]': b => { sfx.click(); h.tool(b.dataset.t); }, '.flip': () => h.flip(), '[data-g]': b => { sfx.click(); guess = guess === +b.dataset.g ? null : +b.dataset.g; s.querySelectorAll('[data-g]').forEach(q => q.setAttribute('aria-pressed', guess === +q.dataset.g)); }, '.slow': () => h.send('slow', guess), '.fast': () => h.send('fast', guess), '.sell': () => h.sell(), '.back': () => h.back(), '.prev': () => h.step(-1), '.next': () => h.step(1) });
}
export const press = t => document.querySelectorAll('#slip [data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t));
export const noSlip = () => { $('slip').hidden = true; };
const NAMES = { centre: 'Centring', corners: 'Corners', edges: 'Edges', surface: 'Surface' };
const verdict = c => `<div class="verdict"><b>${c.g.total}</b><span>${wordFor(c.g)}<small>${c.g.pure ? 'Four perfect marks' : `Certificate ${c.cert}`}</small></span></div>`;
const marks = (c, wait = '') => `<div class="marks">${Object.entries(NAMES).map(([k, t]) => `<div class="${c.g[k] === 10 ? 'ten' : ''} ${wait}" data-m="${k}"><span>${t}</span><i><u style="transform:scaleX(${wait ? 0 : c.g[k] / 10})"></u></i><b>${wait ? '' : c.g[k]}</b></div>`).join('')}</div>`;
const remarks = (c, extra = '') => { const n = notes(c); return `<ul class="notes">${extra}${n.map((q, i) => `<li><button data-i="${i}">${q.text}</button></li>`).join('') || '<li><span class="won">We looked for an hour. Nothing. It was a long hour.</span></li>'}</ul>`; };
/** The slip that comes back with a graded card; the marks arrive one at a time. */
export function results(c, right, fee, h) {
  const s = $('slip'); s.hidden = false; s.innerHTML = `<h2>${nameOf(c)}</h2><div class="of">${kindOf(c)}</div>` + verdict(c) + marks(c, 'wait') + `<div class="late" hidden>${remarks(c, right ? `<li><span class="won">You called it. The ${money(fee)} fee is back in your pocket.</span></li>` : '')}<div class="row"><span class="of">Worth ${money(raw(c))} before</span>${sticker(worth(c))}</div><div class="pair"><button class="btn sell">Sell, ${money(worth(c))}</button><button class="btn main keep">${h.keepText}</button></div></div>`;
  const rows = [...s.querySelectorAll('[data-m]')]; const timers = rows.map((r, i) => setTimeout(() => { r.classList.remove('wait'); r.querySelector('u').style.transform = `scaleX(${c.g[r.dataset.m] / 10})`; r.querySelector('b').textContent = c.g[r.dataset.m]; sfx.mark(c.g[r.dataset.m]); }, 450 + i * 330)); timers.push(setTimeout(() => { s.querySelector('.late').hidden = false; if (right) sfx.right(); h.done?.(); }, 1950));
  wire(s, { '.keep': () => h.keep(), '.sell': () => h.sell(), '.notes button': b => h.show(+b.dataset.i) }); return () => timers.forEach(clearTimeout);
}
export function ask(title, html, buttons) { const d = $('dlg'); d.innerHTML = `<h2>${title}</h2>${html}`; for (const b of buttons) { const e = el('button', 'btn' + (b.main ? ' main' : ''), b.t); e.onclick = () => { sfx.click(); d.close(); b.f?.(); }; d.append(e); } if (!d.open) d.showModal(); }
export function options() {
  const odd = p => `1 in ${Math.round(1 / p)}`, T = [[3, 'Ultra Rare'], [5, 'Full Picture'], [4, 'Mythic'], [6, 'Solid Gold']];
  ask('Options', `<p><b>What is in a pack.</b> ${PACK} cards: 3 Common, 2 Uncommon, 1 with a Sheen frame, and 1 Rare or better.</p><p>The last card is better than Rare about 1 pack in 3, and always by the ${MERCY}th pack:<br>${T.map(([t, n]) => `${n}: ${odd(HIT[t])}`).join('<br>')}</p><p><b>Keys.</b> Space goes on. L loupe, C ruler, W cloth, F turn over, Esc back.</p><p>Play money only. The game saves in this browser.</p>`, [{ t: 'Back to the desk', main: true }, { t: G.S.snd ? 'Sound off' : 'Sound on', f: () => $('snd').click() }, { t: 'Start over', f: () => ask('Start over?', `<p>This throws away your ${G.S.cards.length} cards and ${money(G.S.money)}. It cannot be undone.</p>`, [{ t: 'Keep my cards', main: true }, { t: 'Throw it all away', f: G.wipe }]) }]);
}
export function logo() { const c = $('logo').firstElementChild, x = c.getContext('2d'); const o = { weight: 2.45, track: .75, cap: 'butt' }, L = [{ w: 2.4, c: '#2b0a3d', dx: .3, dy: -1.1, n: 7 }, { w: 2.4, c: '#2b0a3d' }, { w: .55, c: '#ffffff' }]; const f = (...s) => [...L, { c: shade(...s) }, { w: -2.0, c: 'rgba(255,255,255,.75)', dx: -.55, dy: .5 }]; ink(x, 'FOILED', 360, 206, 158, { ...o, bend: 12, turn: .03, seed: 3 }, f('#fff27a', '#ff9d3c', '#ff3f8f', '#b04dff')); ink(x, 'AGAIN', 360, 384, 150, { ...o, bend: 10, turn: .03, seed: 8 }, f('#c9fff0', '#4fd8ff', '#6a7dff', '#e04dff')); }

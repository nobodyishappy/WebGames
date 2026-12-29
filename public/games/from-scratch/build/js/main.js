// The game: what is on the table, what the pointer does to it, and what the hens get up to.
import * as GL from './gl.js';
import * as FX from './fx.js';
import * as UI from './ui.js';
import * as E from './economy.js';
import * as A from './audio.js';
import { byId, TICKETS, GOLD, deal, read, see, open, firstTouch, wise, HEN_STOPS, CELLS, money } from './rules.js';
import { loadSymbols } from './symbols.js';
import { DESIGNS, mini, span } from './prints.js';
import { ATLAS } from './atlas.js';
import { Live, useSheet, warm } from './live.js';
const $ = id => document.getElementById(id), { sfx } = A, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const KEY = 'from-scratch.save', ROOM = 14, SOFA = 3, WORTH = { one: 1, three: 3, five: 5 }, OPT = { snd: true, mus: true, hover: false, next: true, risk: false, many: 1 };
let S = E.fresh(), started = false, dead = false, now = 0, tex, cv = $('table'), K = 2;
try { const q = JSON.parse(localStorage.getItem(KEY)); if (q?.v === 1) { S = { ...S, ...q }; started = true; } } catch {}
S.opt = { ...OPT, ...S.opt };

// Delays run on game time, so that nothing happens while the page is asleep.
const soon = [], after = (f, ms = 0) => { soon.push({ f, at: now + ms / 1000 }); };

// ---- the table: where things go
const view = { w: 1, h: 1, s: 1, ox: 0, oy: 0, dpr: 1 }, area = { x: 0, y: 0, w: 1, h: 1, s: 1 }, spotOn = { x: 0, y: 0 }; let HW = 1, HH = 1, tall = false, title = true, fromView = null, moveT = 1;
const cards = [], leaving = [], hens = []; let held = null, blast = null, rollT = 0, henGo = 0;
function layout(jump = true) {
  const w = innerWidth, h = innerHeight, dpr = Math.min(2, devicePixelRatio || 1); tall = h > w * 1.05 && w < 800; UI.tall(tall); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  if (title) Object.assign(area, { x: 0, y: 0, w, h, s: Math.min(w / 600, h / 560, 1.7) });
  else if (tall) { const top = 58, low = h * .61; Object.assign(area, { x: 0, y: top, w, h: low - top, s: Math.min(w / 506, (low - top) / 590) }); }
  else { const l = $('shop').offsetWidth, r = $('side').offsetWidth, a = w - l - r; Object.assign(area, { x: l, y: 0, w: a, h, s: Math.min(a / 770, h / 700) }); }
  HW = area.w / area.s / 2; HH = area.h / area.s / 2; const to = { w: cv.width, h: cv.height, s: area.s * dpr, ox: (area.x + area.w / 2) * dpr, oy: (area.y + area.h / 2) * dpr, dpr };
  if (jump) { Object.assign(view, to); moveT = 1; } else { fromView = { ...view }; view.to = to; moveT = 0; }
  spotOn.x = title ? 0 : tall ? 0 : -70; spotOn.y = title ? 0 : tall ? -24 : -Math.min(64, HH * .16); const k = clamp(Math.round(area.s * dpr * 5) / 5, 1, 2.4); if (Math.abs(k - K) > K * .22 || !held) K = k;
  cards.forEach(settle); hens.forEach((q, i) => perch(q, i)); if (held) { held.x = spotOn.x; held.y = spotOn.y; } place();
}
const px = (x, y) => [(view.ox + x * view.s) / view.dpr, (view.oy + y * view.s) / view.dpr], unit = (cx, cy) => [(cx * view.dpr - view.ox) / view.s, (cy * view.dpr - view.oy) / view.s];
const till = () => { const b = $('cash').getBoundingClientRect(); return unit(b.left + b.width * .6, b.top + b.height / 2); }, bin = () => tall ? [HW - 34, HH + 6] : [HW - 58, HH - 34], rollAt = () => tall ? [-HW + 40, HH + 4] : [-HW + 62, HH - 22];
/** A loose pile along the top of the table. */
function settle(c) { const n = 7, i = c.slot % n, row = c.slot / n | 0, q = Math.sin(c.slot * 12.9898 + 4) * 43758.5453, j = q - Math.floor(q), span = HW * 2 - (tall ? 90 : 130); c.tx = -HW + (tall ? 45 : 65) + span * (i + (row ? .5 : 0)) / (n - .5) + (j - .5) * 16; c.ty = -HH + (tall ? 38 : 52) + row * (tall ? 44 : 62) + (j * 7 % 1 - .5) * 14; c.tr = (j - .5) * .5; }
const free = () => { const used = new Set(cards.map(c => c.slot)); for (let i = 0; i < ROOM; i++) if (!used.has(i)) return i; return -1; };
function lay(id, x, y) { const slot = free(); if (slot < 0) return null; const c = { id, slot, x, y, rot: R() * 2 - 1, vx: 0, born: now }; settle(c); cards.push(c); return c; }
const pile = {}, small = id => pile[id] ??= GL.texture(mini(id, Math.round(96 * Math.max(1.4, view.s))), { mip: true }), WIDE = 94;

// ---- saving
let wiped = false, savedAt = 0;
function save() { if (title || wiped) return; savedAt = now; S.desk = [...cards.map(c => c.id), ...hens.filter(h => h.L).map(h => h.t.id)]; S.hand = held && !held.out ? held.t : null; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); ptr.down = false; } });

// ---- money
let shown = 0, holdCash = 0;
function pay(v, x, y, n) { E.earn(S, v); holdCash = now + .5; const t = till; FX.coins(x, y, t, n, () => { sfx.coin(); UI.bump(); }); }
const spend = v => { S.money = Math.max(0, S.money - v); shown = Math.min(shown, S.money); };
let wasOpen = 0, wasBest = '';
function news() {
  const n = E.unlocked(S); if (n > wasOpen) { if (n > 1 || S.runs === 0) for (let i = Math.max(wasOpen, n - 2); i < n; i++) { const d = TICKETS[i]; if (S.run > 0 || i) { UI.toast(`New on the shelf: ${d.name}`, d.rule); after(() => UI.flash(d.id), 60); after(() => warm(d.id, K), 500 + 250 * (i % 3)); sfx.fresh(); } } wasOpen = n; }
  const g = E.GADGETS.filter(d => S.run >= d.from || S[d.id]).map(d => d.id).join(); if (g !== wasBest) { if (wasBest !== null && g.length > wasBest.length && started) { UI.mark('gadgets'); const d = E.GADGETS.find(d => d.id === g.split(',').at(-1)); UI.toast(`New gadget: ${d.name}`); } wasBest = g; }
  if (S.run >= GOLD.cost && !S.seenGold) { S.seenGold = true; UI.toast('Something golden, behind the counter', 'Scroll down the ticket shelf.'); sfx.gold(); after(() => UI.flash('golden'), 100); }
}

// ---- picking up and handing in
const risky = id => !!byId[id]?.risky;
function hold(t, x, y, s = .24, rot = 0) {
  const L = new Live(t, K); if (t.id === 'cover' || t.id === 'golden') L.need = .42; held = { t, id: t.id, L, x: spotOn.x, y: spotOn.y, x0: x, y0: y, s0: s, r0: rot, u: 0, big: t.id === 'coin' ? 1.05 : t.id === 'cover' ? 1.06 : tall ? Math.min(1.1, 480 / L.w, 440 / L.h) : Math.min(1.16, 480 / L.w, 456 / L.h), lock: null, commit: null, spent: false, done: 0, topped: false, step: 0 }; if (t.order.length && byId[t.id] && read(t).done) held.done = now;
  sfx.lift(); if (byId[t.id] || t.id === 'coin' || t.id === 'golden') { UI.odds(S, t.id, t.unit); $('odds').hidden = tall; if (byId[t.id]) UI.found(t, read(t)); } place(); offer(); save();
}
function pick(c) { cards.splice(cards.indexOf(c), 1); const faces = R(), t = c.id === 'coin' ? { id: 'coin', face: faces < .8 ? 'one' : faces < .94 ? 'three' : 'five', order: [] } : c.id === 'golden' ? { id: 'golden', stars: E.starsFor(S), order: [] } : c.t ?? deal(c.id, E.luckOf(S), E.unitOf(S, c.id)); hold(t, c.x, c.y, WIDE / DESIGNS[c.id].w, c.rot); }
const untouched = h => h && !h.t.order.length && h.commit == null && !h.rubbed;
function putBack() { const h = held; if (!h) return; const c = lay(h.id, h.L.x, h.L.y); if (!c) return false; if (h.id !== 'coin') c.t = h.t; h.L.free(); held = null; return true; }
function nextUp() { if (held || title || UI.talking()) return; const c = cards.find(c => c.id !== 'golden'); if (c && (S.opt.next || c.id === 'coin')) pick(c); else { $('odds').hidden = true; offer(); } }
/** The yellow button: what the ticket is worth right now. */
function offer() {
  const b = $('take'), h = held, d = h && byId[h.id]; if (!d || h.out || !(h.done || h.t.order.length && (d.risky || h.id === 'fish'))) { b.hidden = true; return; }
  const res = read(h.t), v = res.pay; b.hidden = false; b.className = h.done ? v ? 'final' : 'zero' : v ? '' : 'zero'; const word = v ? 'Take ' + money(v) : 'Bin it', sub = h.done ? res.note && h.id === 'house' ? res.note : res.top && v ? 'Jackpot!' : '' : 'or keep scratching'; b.innerHTML = word + (sub ? `<small>${sub}</small>` : ''); place();
}
function place() {
  const b = $('take'), o = $('odds'), n = $('note'), h = held, k = area.s; if (h) { const [x, y] = px(h.x, h.y + h.L.h * h.big / 2 + 12); b.style.left = x + 'px'; b.style.top = Math.min(y, area.y + area.h - 62) + 'px'; }
  $('how').hidden = !(tall && h && byId[h.id]) || title; if (tall) { $('how').style.left = '8px'; $('how').style.top = area.y + area.h - 44 + 'px'; const f = Math.min(1.25, innerWidth / 260); o.style.transform = `translate(${(innerWidth - 200 * f) / 2}px,${area.y + 20}px) scale(${f})`; }
  else if (h) { const f = clamp(k * .98, .62, 1.5), [x] = px(h.x + h.L.w * h.big / 2 + 16, 0), right = area.x + area.w - 200 * f - 8, [, y] = px(0, h.y - h.L.h * h.big / 2 + 18); o.style.transform = `translate(${Math.min(x, right)}px,${Math.max(10, y)}px) scale(${f}) rotate(1.4deg)`; }
  const [nx, ny] = title ? [area.w / 2, area.h - Math.max(66, area.h * .1)] : [px(h ? h.x : 0, 0)[0], h && !h.done && h.id !== 'coin' ? area.y + area.h - 92 : h ? px(0, h.y + h.L.h / 2 + (h.done ? 92 : 24))[1] : area.y + area.h * .46]; const y0 = b.hidden || title ? 0 : b.offsetTop + b.offsetHeight + 6; n.style.left = nx + 'px'; n.style.top = (y0 > area.y + area.h - 66 ? area.y + 10 : Math.max(y0, Math.min(ny, area.y + area.h - 72))) + 'px';
  const t = $('toasts'); t.style.left = area.x + 'px'; t.style.width = area.w + 'px'; if (tall) t.style.top = '66px'; else t.style.top = '';
}
function take() {
  const h = held; if (!h || h.out || !byId[h.id]) return; if (!h.done && h.commit != null) { const i = h.commit; h.L.wiped.add(i); h.L.melt(i, 8); reveal(i); return; } const d = byId[h.id]; if (!h.done && !(h.t.order.length && (d.risky || h.id === 'fish'))) return;
  const res = read(h.t); held = null; h.L.meltAll(3); if (S.dryer) S.charge = Math.min(E.dryerNeeds(S.dryer), S.charge + 1); settleUp(h.t, res, h.L, 1); if (risky(h.id)) S.told.risky = 1; S.told.took = 1; $('take').hidden = true; FX.sweep(R() - .5, 1); after(nextUp, 190); save();
}
/** Pays a finished ticket, whoever scratched it, and sends the paper away. */
function settleUp(t, res, L, loud) {
  const price = E.priceOf(S, t.id); S.scratched++; if (E.practise(S, t.id)) { const l = E.levelOf(S, t.id); if (loud || l % 5 === 0) UI.toast(`${byId[t.id].name} is now level ${l}`, `It pays ${Math.round(l * 10)}% more.`); if (loud) sfx.level(); }
  if (res.pay > 0) { const x = res.pay / price, [cx, cy] = px(L.x, L.y); S.best = Math.max(S.best, res.pay); if (res.top) S.tops++; pay(res.pay, L.x, L.y, loud ? clamp(4 + Math.log2(1 + x) * 5 | 0, 4, 42) : clamp(1 + x | 0, 1, 7)); UI.float(cx, cy - (loud ? 30 : 10), '+' + money(res.pay), 'good'); if (loud) { sfx.win(Math.log2(1 + x)); if (x >= 8 && !res.top) UI.big('Big win', money(res.pay), ...px(L.x, L.y - 60)); } else if (res.top) { FX.confetti(L.x, L.y, 40, .7); sfx.win(2); } leaving.push({ L, t: 0, win: true, x: L.x, y: L.y, s: L.s, rot: L.rot }); }
  else {
    const back = E.shredPays(S.shred) * price, tint = [1, .97, .9]; if (loud) sfx.lose(); leaving.push({ L, t: 0, win: false, x: L.x, y: L.y, s: L.s, rot: L.rot }); const [bx, by] = bin(), sx = L.x, sy = L.y; after(() => FX.toss(sx, sy, S.shred ? [bx, by - 60] : [bx, by - 60], tint, () => { S.shred ? sfx.wind() : loud && sfx.bin(); if (back) pay(back, bx, by - 70, 2); }), loud ? 130 : 90);
  }
}

// ---- what happens when a spot is opened
function jackpot(h, res) { h.topped = true; h.L.flash = 1.3; FX.shake.v = .9; sfx.jackpot(); FX.confetti(h.x - 160, h.y + 160, 70); FX.confetti(h.x + 160, h.y + 160, 70); FX.glow(h.x, h.y, 900, '#ffcf5a', 1.1, .7); UI.big('Jackpot!', money(res.pay), ...px(h.x, h.y - 30)); }
function bust(h, i) { const [x, y] = h.L.world(h.L.spots[i].x, h.L.spots[i].y); h.L.meltAll(3.4); FX.shake.v = .8; h.hurt = 1; FX.glow(h.x, h.y, 800, '#ff3b2a', .7, .5); if (h.id === 'hot') { sfx.ghost(); FX.smoke(x, y, 26, '#efe6ff', 120); } else if (h.id === 'goose') sfx.goose(); else if (h.id === 'cat') sfx.bark(4); else { sfx.roar(); FX.smoke(x, y, 22, '#ff8a2a', 160); FX.sparks(x, y, 50, '#ffb030', 380); } }
function reveal(i) {
  const h = held; if (!h || h.out) return; const L = h.L, t = h.t; h.lock = h.commit = null;
  if (h.id === 'cover') { L.meltAll(9); sfx.jackpot(); FX.confetti(0, 160, 90); h.out = true; after(begin, 620); return; }
  if (h.id === 'coin') { L.meltAll(8); h.out = true; sfx.hit(); const v = WORTH[t.face]; S.coins++; S.told.coin = 1; FX.sparks(h.x, h.y, 22, '#ffe9a0', 260); UI.float(...px(h.x, h.y - 60), '+$' + v, 'good'); after(() => { if (held !== h) return; held = null; pay(v, h.x, h.y, 2 + v); leaving.push({ L, t: 0, win: true, x: L.x, y: L.y, s: L.s, rot: L.rot }); FX.sweep(0, 1); $('odds').hidden = true; after(nextUp, 220); save(); }, 430); return; }
  if (h.id === 'golden') { L.meltAll(9); h.out = true; sfx.gold(); L.flash = .55; FX.confetti(h.x, h.y + 120, 160); FX.glow(h.x, h.y, 900, '#ffb84a', 1.2, .35); after(cashStars, 1900); save(); return; }
  if (h.done || !open(t, i)) return; const was = read(t).pay; see(t, i); if (risky(h.id)) h.spent = true; L.melt(i, 6); const res = read(t), c = L.spots[i], [x, y] = L.world(c.x, c.y), got = res.pay - was, k = t.cells[i].s, scr = px(x, y - span(c) * .5); UI.found(t, res); S.told.scratch = 1;
  if (h.id === 'goose') t.cells.forEach((q, j) => { if (q.row === t.cells[i].row && j !== i) L.melt(j, 4); });
  if (res.bust) { bust(h, i); UI.float(...scr, k === 'ghost' ? 'Ghost pepper!' : k === 'dog' ? 'Third dog' : k === 'goose' ? 'Honk!' : 'Awake!', 'bad'); }
  else if (k === 'wasp') { sfx.wasp(); FX.shake.v = .5; h.hurt = 1; if (was) UI.float(...scr, 'Lost ' + money(was), 'bad'); }
  else if (k === 'dog') { sfx.bark(1 + (res.note[0] | 0)); FX.shake.v = .35; h.hurt = .6; UI.float(...scr, res.note + ' awake', 'bad'); }
  else { const best = got >= t.unit * 4; sfx.open(got > 0 ? best ? 2 : 1 : 0, h.step); if (got > 0) { h.step++; UI.float(...scr, h.id === 'hot' ? '×' + byId.hot.syms.find(q => q.id === k).x : '+' + money(got), best ? 'good' : ''); FX.pop(x, y, span(c) * 1.7); FX.sparks(x, y, best ? 26 : 9, '#ffe9a0', best ? 260 : 130); } if (k === 'boot') sfx.boot(); else if (h.id === 'fish') sfx.splash(); }
  if (!risky(h.id) && res.hits.length && h.id !== 'fish') { if (h.id !== 'house' || res.done) { if (res.hits.some(j => !L.ringed.has(j))) after(() => { if (!L.dead) { L.ring(res.hits); sfx.flip(); } }, 170); } }
  if (res.top && !h.topped && res.pay) jackpot(h, res); if (res.done) { h.done = now; if (h.id !== 'fish') L.meltAll(2.4); else L.meltAll(1.4); } offer(); save();
}
function cashStars() {
  const h = held; if (!h || h.id !== 'golden') return; const n = h.t.stars; UI.dialog(`<h2>${n} Lucky Star${n === 1 ? '' : 's'}</h2><p>That’s your winnings, your tickets and your kit, swapped for ${n} star${n === 1 ? '' : 's'}. You earned ${money(S.run)} this time round.</p><div class="acts"><button type="button" class="go">Start from scratch</button></div>`, d => { d.querySelector('.go').onclick = () => { d.close(); restart(n); }; }, true);
}
function restart(n) {
  const o = S.opt; S = E.restart(S); S.opt = o; held?.L.free(); held = null; for (const q of hens) { q.L?.free(); q.L = null; } hens.length = 0; cards.length = 0; FX.sweep(0, 1, 2); shown = S.money; blast = null; wasOpen = E.unlocked(S); wasBest = ''; $('odds').hidden = true; offer(); UI.refresh(S, true); save(); UI.show('tickets'); perks(true);
}
const perks = start => UI.perks(S, id => { const p = E.PERKS.find(p => p.id === id), c = p.cost(E.perk(S, id)); if (S.stars < c || E.perk(S, id) >= p.max) return sfx.no(); S.stars -= c; S.perks[id] = E.perk(S, id) + 1; E.begin(S); wasOpen = E.unlocked(S); wasBest = null; sfx.gold(); flock(); save(); }, () => { UI.refresh(S, true); nextUp(); }, start);

// ---- the shop's side of things
const G = {
  click: sfx.click, canSofa: () => cards.filter(c => c.id === 'coin').length + (held?.id === 'coin' ? 1 : 0) < SOFA,
  sofa() { if (!G.canSofa() || !lay('coin', -HW - 40, HH * (R() - .3))) return sfx.no(); S.told.sofa = 1; sfx.buy(); if (untouched(held) && held.id !== 'coin' && !S.money) putBack(); if (!held) nextUp(); save(); },
  buy(id, quiet) {
    if (title) return; const gold = id === 'golden', cost = gold ? GOLD.cost : E.priceOf(S, id); let n = 0; for (let i = 0; i < (gold || quiet ? 1 : S.opt.many); i++) { if (S.money < cost || gold && (cards.some(c => c.id === 'golden') || held?.id === 'golden')) break; const [x, y] = quiet ? rollAt() : [-HW - 50, (R() - .5) * HH]; if (!lay(id, x, y)) { if (!quiet) UI.toast('The table is full', 'Scratch some first.'); break; } spend(cost); n++; }
    if (!n) { if (!quiet) sfx.no(); return 0; } S.told.buy = 1; sfx.buy(); if (!held) after(nextUp, quiet ? 260 : 60); if (gold) UI.toast('A Golden Ticket', 'Tap it on the table when you’re ready to start again.'); save(); return n;
  },
  auto(id) { S.auto = S.auto === id ? '' : id; sfx.click(); UI.refresh(S); save(); },
  upgrade(k) { const c = E.COST[k](S[k]); if (!(S.money >= c)) return sfx.no(); spend(c); S[k]++; S.told.up = 1; if (k === 'roll' && S.roll === 1) S.auto = TICKETS[E.unlocked(S) - 1].id; sfx.upgrade(); if (k === 'hen') { sfx.cluck(); flock(); } if (k === 'tool') { UI.toast(E.TOOLS[S.tool].name, 'Scratches harder. Tougher foil is no trouble now.'); FX.sparks(ptr.x, ptr.y, 20); } if (held && byId[held.id]) { UI.odds(S, held.id, held.t.unit); UI.found(held.t, read(held.t)); } UI.refresh(S); save(); },
  shop() { if (S.money < E.SHOP) return sfx.no(); spend(E.SHOP); S.won = true; sfx.jackpot(); sfx.gold(); for (let i = 0; i < 6; i++) after(() => FX.confetti((R() - .5) * HW * 1.6, HH * .7, 90), i * 260); save(); after(() => UI.dialog(`<h2>The shop is yours</h2><p>You walked in with nothing but lint and a sofa. Now you own the shelves, the till, the kettle and every ticket on the wall. The hen has asked for a raise.</p>${UI.facts(S)}<div class="acts"><button type="button" class="go" data-close>Keep scratching</button></div>`), 1500); },
};
function dry() {
  const h = held; if (!S.dryer || S.charge < E.dryerNeeds(S.dryer)) return S.dryer && sfx.no(); if (!h || !byId[h.id] || h.done || h.out || blast) return sfx.no(); if (risky(h.id)) { sfx.no(); return UI.toast('Not on this one', 'Risky tickets have to be scratched by hand.'); }
  S.charge = 0; blast = { t: 0, h, list: h.L.spots.map((_, i) => i).filter(i => !h.t.cells[i].seen).sort((a, b) => h.L.spots[a].x - h.L.spots[b].x) }; blast.n = blast.list.length; sfx.dryer();
}

// ---- the pointer
const ptr = { x: 0, y: 0, down: false, inside: false, touch: false, path: [], tilt: 0 };
function at(e) { const q = unit(e.clientX, e.clientY); ptr.x = q[0]; ptr.y = q[1]; ptr.touch = e.pointerType === 'touch'; ptr.inside = true; return q; }
const over = (L, x, y, pad = 0) => { const [a, b] = L.local(x, y); return a > -pad && b > -pad && a < L.w + pad && b < L.h + pad; }, hit = (x, y) => { for (let i = cards.length - 1; i >= 0; i--) { const c = cards[i]; if (Math.abs(x - c.x) < WIDE / 2 + 4 && Math.abs(y - c.y) < WIDE * .4) return c; } };
cv.addEventListener('pointerdown', e => {
  A.wake(); if (e.button) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = at(e), h = held; if (!$('odds').hidden && tall) { $('odds').hidden = true; } if (h && over(h.L, x, y, 14)) { if (h.done && now - h.done > .3 && !h.out && byId[h.id]) return take(); ptr.down = true; ptr.path = []; ptr.last = [x, y]; h.spent = false; h.lock = h.commit; return; }
  const c = hit(x, y); if (c && !title) { if (!h) pick(c); else if (h.done && !h.out) { take(); cards.splice(cards.indexOf(c), 1); cards.unshift(c); } else if (untouched(h) && !h.out) { cards.splice(cards.indexOf(c), 1); if (putBack() !== false) { cards.push(c); pick(c); } } else { sfx.no(); if (!h.out) h.nudge = 1; } return; } ptr.down = true; ptr.path = []; ptr.last = [x, y]; if (h) { h.spent = false; h.lock = h.commit; }
});
cv.addEventListener('pointermove', e => { const list = e.getCoalescedEvents?.() ?? []; for (const q of list.length ? list : [e]) ptr.path.push(unit(q.clientX, q.clientY)); at(e); });
const up = () => { ptr.down = false; if (held) held.lock = held.commit; }; cv.addEventListener('pointerup', e => { up(); if (e.pointerType === 'touch') ptr.inside = false; }); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { ptr.inside = false; }); cv.addEventListener('contextmenu', e => e.preventDefault());
/** Which spot of a risky ticket this stroke belongs to. A spot that has been started has to be finished. */
function lock(h, p) { if (h.lock != null) return h.lock; if (h.spent || h.done) return null; const [x, y] = h.L.local(...p), id = h.L.spotAt(x, y); if (!id || id > 200 || !open(h.t, id - 1)) return null; if (firstTouch(h.t, id - 1)) h.L.repaint(); return h.lock = id - 1; }
let dustDue = 0, speed = 0, bite = 0;
function scratch(dt) {
  const h = held, path = ptr.path; ptr.path = []; let dist = 0, off = 0; const on = (ptr.down || S.opt.hover && !ptr.touch && ptr.inside) && !UI.talking(); if (!path.length || !on || !h) { if (path.length) ptr.last = path.at(-1); speed *= Math.exp(-dt * 20); bite *= Math.exp(-dt * 20); if (!path.length && S.opt.hover && h?.spent && !ptr.down && (h.rest = (h.rest || 0) + dt) > .25) { h.spent = false; h.lock = h.commit; } return A.scratching(speed, bite); }
  h.rest = 0; const L = h.L, easy = !byId[h.id], r = E.reach(S.size) * (easy ? h.id === 'coin' ? 1.5 : 1.3 : 1), force = easy ? 1.5 : E.powerOf(S) / byId[h.id].hard; let last = ptr.last ?? path[0], sx = 0, sy = 0;
  if (h.u > .55 && !h.out && !(h.done && h.id !== 'fish')) for (const p of path) {
    let only = 0; if (L.risky) { const i = lock(h, p); if (i == null) { last = p; continue; } only = i + 1; } const [ax, ay] = L.local(...last), [bx, by] = L.local(...p); sx = p[0] - last[0]; sy = p[1] - last[1]; dist += Math.hypot(sx, sy); off += L.rub(ax, ay, bx, by, r / L.s, force, only); last = p; if (only && h.commit == null && L.gone[only] > L.size[only] * .06) h.commit = only - 1;
  }
  ptr.last = path.at(-1); if (off) h.rubbed = true; speed = mix(speed, dist / Math.max(dt, .004), .5); bite = mix(bite, clamp(off / (dist * r * 1.1 + 1), 0, 1), .5); A.scratching(speed, bite, .8 + .4 * Math.min(1, 1 / force));
  dustDue += off / 190; const n = Math.min(9, dustDue | 0); dustDue -= n; if (n) FX.crumbs(ptr.x, ptr.y, sx / Math.max(dt, .004) * .3, sy / Math.max(dt, .004) * .3, n, h.id === 'coin' ? ['#5b4a38', '#3d3025', '#75614a'] : L.d.foil); if (off) for (const i of L.opened()) if (held === h) reveal(i);
}

// ---- gadgets
function perch(q, i) { const n = E.hensOf(S); q.x = tall ? -HW + 118 + i * 116 : (n === 1 ? -40 : n === 2 ? -140 + i * 190 : -205 + i * 175); q.y = HH - (tall ? 46 : clamp(HH * .18, 58, 76)); }
function flock() { const n = E.hensOf(S); while (hens.length < n) { const q = { L: null, wait: .6 + hens.length * .4, bx: 0, by: 0, hop: 0, seed: R() * 9 }; hens.push(q); perch(q, hens.length - 1); q.bx = q.x; q.by = q.y; } hens.length = n; hens.forEach(perch); }
const TIP = ATLAS.hen.tip, HS = .52, beak = [(TIP[0] - ATLAS.hen.ax) / ATLAS.hen.k * HS, (TIP[1] - ATLAS.hen.ay) / ATLAS.hen.k * HS];
function feed(q) { const smart = E.perk(S, 'smart'); for (let i = cards.length - 1; i >= 0; i--) { const c = cards[i]; if (!byId[c.id] || c.t || now - c.born < .5 || risky(c.id) && !S.opt.risk && !smart) continue; if (cards.length === 1 && !held && S.opt.next) return; return c; } }
function henTick(q, dt) {
  const T = E.henTime(S.hen); if (!q.L) {
    q.hop = Math.max(0, q.hop - dt * 3); q.bx = mix(q.bx, q.x + 26, Math.min(1, dt * 8)); q.by = mix(q.by, q.y + 6, Math.min(1, dt * 8)); if ((q.wait -= dt) > 0) return; const c = feed(q); if (!c) { q.wait = .15; return; } cards.splice(cards.indexOf(c), 1);
    q.t = deal(c.id, E.luckOf(S), E.unitOf(S, c.id)); q.L = new Live(q.t, clamp(view.s * .36, .5, 1)); q.L.s = Math.min(.36, (tall ? 104 : clamp(HH * .36, 105, 150)) / q.L.h); q.from = [c.x, c.y, WIDE / q.L.w, c.rot]; q.u = 0; q.cell = null; return;
  }
  const L = q.L; if (q.u < 1) { q.u = Math.min(1, q.u + dt / Math.min(.28, T * .12)); const e = ease(q.u); L.x = mix(q.from[0], q.x, e); L.y = mix(q.from[1], q.y, e); L.rot = q.from[3] * (1 - e); q.size ??= L.s; return; }
  if (!q.cell) { const t = q.t, d = byId[t.id], smart = E.perk(S, 'smart'); let i = -1; if (!read(t).done) { if (smart || !d.risky) i = wise(t, E.luckOf(S)); else if (t.order.length < HEN_STOPS[t.id]) { const f = t.cells.map((_, i) => i).filter(i => open(t, i)); i = f.length ? f[R() * f.length | 0] : -1; } } if (i < 0) { const res = read(t); q.L = null; q.wait = Math.min(.3, T * .1); q.hop = res.pay ? 1 : 0; q.size = null; settleUp(t, res, L, 0); return; } if (firstTouch(t, i)) L.repaint(); q.cell = { i, u: 0 }; }
  const c = q.cell, g = L.spots[c.i], w = span(g), t0 = c.u; c.u = Math.min(1, c.u + dt / (T * .85 / CELLS[q.t.id])); const pos = u => [g.x + Math.sin(u * 17 + q.seed) * w * .36, g.y + (u - .5) * w * .8], a = pos(t0), b = pos(c.u), p = L.world(...b); L.rub(...a, ...b, w * .24, 4, c.i + 1); q.bx = mix(q.bx, p[0] - beak[0], Math.min(1, dt * 18)); q.by = mix(q.by, p[1] - beak[1], Math.min(1, dt * 18)); sfx.peck(); if (R() < dt * 26) FX.crumbs(p[0], p[1], 0, 0, 1, L.d.foil);
  if (c.u >= 1) { L.wipe(c.i); see(q.t, c.i); q.cell = null; const res = read(q.t); if (!L.risky && res.hits.length) L.ring(res.hits); if (res.bust) { L.meltAll(12); sfx.boot(); } }
}
function gadgets(dt) {
  for (const q of hens) henTick(q, dt); if (S.roll && S.auto) { rollT += dt; if (rollT >= E.rollTime(S.roll)) { rollT = 0; if (cards.length < ROOM - 2 && S.money >= 5 * E.priceOf(S, S.auto)) G.buy(S.auto, true); } }
  if (blast) { const b = blast; b.t += dt; const due = Math.min(b.n, Math.floor((b.t - .25) / .85 * b.n) + 1); if (held !== b.h) blast = null; else { while (b.t > .25 && b.n - b.list.length < due && b.list.length) { const i = b.list.shift(), c = b.h.L.spots[i], [x, y] = b.h.L.world(c.x, c.y); b.h.L.wiped.add(i); b.h.L.melt(i, 14); FX.crumbs(x, y, 420, -60, 12, b.h.L.d.foil); reveal(i); } if (b.t > 1.4) blast = null; } }
}

// ---- hints, once each
function hint() {
  const h = held, o = S.told; let s = ''; if (title) s = matchMedia('(pointer:coarse)').matches ? 'Rub the silver panel with your finger' : 'Hold the mouse button and rub the silver panel';
  else if (UI.talking()) s = ''; else if (!h && !cards.length && !S.scratched && S.money < 5) s = S.coins ? 'Keep digging. A ticket costs $5.' : 'Broke? There’s always change down the sofa. It’s on the shelf.'; else if (h?.id === 'coin' && !o.coin) s = 'Rub the muck off'; else if (!o.buy && S.money >= 5 && !h) s = 'You can afford a ticket. Buy Two Peas!'; else if (h && !o.scratch && byId[h.id]) s = 'Scratch the silver circles'; else if (S.scratched > 2 && !o.up && S.money >= 30 && !(h && risky(h.id))) s = tall ? 'You can afford an upgrade: look under Kit' : 'You can afford an upgrade, over on the right'; else if (h?.done && !o.took) s = 'Take it with the button, a tap on the ticket, or Space';
  else if (h && risky(h.id) && !o.risky && !h.done) s = h.t.order.length ? read(h.t).pay ? 'Take the money now, or push your luck?' : '' : 'Risky ticket: you can stop and take the money at any time'; else if (h?.id === 'fish' && !o.fish) { s = 'They’re hiding. Scratch anywhere in the pond.'; if (h.t.order.length > 1) o.fish = 1; }
  const n = $('note'); if (n.textContent !== s) { n.textContent = s; place(); } n.hidden = !s;
}

// ---- drawing
let lean = [0, 0];
function draw(dt) {
  if (moveT < 1) { moveT = Math.min(1, moveT + dt / .7); const e = ease(moveT); for (const k of ['s', 'ox', 'oy']) view[k] = mix(fromView[k], view.to[k], e); if (moveT === 1) place(); } const sh = FX.shake.v ** 2 * 14, cam = { ...view, ox: view.ox + Math.sin(now * 71) * sh * view.s, oy: view.oy + Math.cos(now * 83) * sh * view.s }; GL.camera(cam); GL.drawTable(tex.table, now, .9 + .1 * Math.sin(now * 1.7) * Math.sin(now * .61), .78);
  const { bits, things } = tex, k = Math.min(1, dt * 9); if (!title) { const [rx, ry] = rollAt(); if (S.roll) GL.thing(things, 'roll', rx, ry, { s: tall ? .3 : .44 }); }
  for (const c of cards) { c.x = mix(c.x, c.tx, k); c.y = mix(c.y, c.ty, k); c.rot = mix(c.rot, c.tr, k); const lift = Math.min(1, Math.hypot(c.tx - c.x, c.ty - c.y) / 60), hot = !title && ptr.inside && !ptr.down && hit(ptr.x, ptr.y) === c, up = Math.max(lift, hot ? .5 : 0); if (c.id === 'coin') { GL.shadow(bits, c.x + 3, c.y + 5 + up * 8, 44, 44, 0, .5); GL.thing(things, 'filth', c.x, c.y - up * 4, { s: .21, rot: c.rot }); continue; } const d = DESIGNS[c.id], h = WIDE * d.h / d.w, z = 1 + up * .1; GL.shadow(bits, c.x + 3 + up * 5, c.y + 5 + up * 9, WIDE, h, c.rot, .5 - up * .15); GL.quad(small(c.id), c.x, c.y - up * 5, WIDE * z, h * z, c.rot, 0, 0, 1, 1); }
  FX.drawDust(bits); const lookAt = (x, y) => ({ x: clamp((ptr.x - x) / 420, -1, 1), y: clamp((ptr.y - y) / 420, -1, 1) });
  for (const q of hens) if (q.L) { GL.shadow(bits, q.L.x + 4, q.L.y + 6, q.L.w * q.L.s, q.L.h * q.L.s, q.L.rot, .5); q.L.tick(dt); q.L.draw({ time: now, look: { x: .2, y: -.2 }, curl: .2 }); }
  hens.forEach((q, i) => { const busy = q.L && q.u >= 1, bob = Math.abs(Math.sin(q.hop * 9)) * q.hop * 20; GL.thing(things, 'hen', q.bx, q.by - bob, { f: busy ? now * 15 + i * 3 | 0 : 0, s: HS * (tall ? .8 : 1) }); }); if (!title) { const [bx, by] = bin(); GL.thing(things, S.shred ? 'shredder' : 'bin', bx, by, { s: tall ? .3 : .5 }); }
  if (held) {
    const h = held, L = h.L; h.u = Math.min(1, h.u + dt / .3); const e = h.u < 1 ? back(h.u) : 1; h.hurt = Math.max(0, (h.hurt || 0) - dt * 1.6); h.nudge = Math.max(0, (h.nudge || 0) - dt * 3); const wob = Math.sin(now * 46) * (h.hurt * 7 + h.nudge * 6); L.x = mix(h.x0, h.x, e) + wob; L.y = mix(h.y0, h.y, e); L.s = mix(h.s0, h.big, e); L.rot = mix(h.r0, 0, e) + wob * .003; const l = lookAt(h.x, h.y), f = ptr.down ? .35 : 1; lean = [mix(lean[0], l.x * .1 * f, k), mix(lean[1], -l.y * .1 * f, k)]; L.tick(dt);
    if (h.id === 'coin') GL.bit(bits, GL.BIT.soft, L.x + 10, L.y + 16, 270 * L.s, 270 * L.s, 0, .05, .01, .03, .75); else { GL.shadow(bits, L.x + 5, L.y + 8, L.w * L.s, L.h * L.s, L.rot, .55); GL.shadow(bits, L.x + 14, L.y + 24, L.w * L.s * 1.02, L.h * L.s * 1.02, L.rot, .32); }
    L.draw({ time: now, look: { x: l.x + Math.sin(now * .4) * .12, y: l.y + Math.cos(now * .33) * .12 }, tilt: { x: lean[0], y: lean[1] }, curl: h.id === 'coin' ? 0 : .32, ...(h.id === 'coin' ? { metal: 1, grime: 1 } : {}) });
  }
  for (let i = leaving.length - 1; i >= 0; i--) { const q = leaving[i], L = q.L, T = q.win ? .42 : .15; q.t += dt; const u = Math.min(1, q.t / T); L.tick(dt); if (q.win) { const to = till(); L.x = mix(q.x, to[0], u * u); L.y = mix(q.y, to[1], u * u) - Math.sin(u * 3) * 40; L.s = q.s * (1 - .75 * u); L.rot = q.rot - u * .8; } else { L.s = q.s * (1 - .72 * u); L.rot = q.rot + u * 1.4; } L.draw({ time: now, fade: q.win ? 1 - u ** 4 : 1, curl: q.win ? .3 : 2.6 * u, squash: 1 - (q.win ? 0 : .3 * u) }); if (u >= 1) { L.free(); leaving.splice(i, 1); } }
  if (blast) { const b = blast, h = b.h, u = clamp(b.t / 1.35, 0, 1), x = mix(h.x - 330, h.x + 120, ease(u)), y = h.y + 40 + Math.sin(b.t * 9) * 16; GL.shadow(bits, x - 60, y + 90, 180, 60, 0, .35); GL.thing(things, 'dryer', x, y, { s: .85, rot: .1 + Math.sin(b.t * 9) * .08 }); if (R() < .5) FX.smoke(x + 70, y - 10, 1, '#fff1d8', 60); }
  FX.draw(bits, things); if (ptr.inside && (!ptr.touch || ptr.down) && !dead) tool(things, bits); GL.flush();
}
function tool(things, bits) { const busy = ptr.down || S.opt.hover, s = (.52 + E.reach(S.size) / 85) * (tall ? .8 : 1); ptr.tilt = mix(ptr.tilt, clamp(speed / 5000, 0, .3) * (busy ? 1 : 0), .2); const z = busy ? 0 : 7; GL.bit(bits, GL.BIT.soft, ptr.x + 26 * s + z, ptr.y - 12 * s + z * 2, 92 * s, 70 * s, -.7, .05, .01, .03, .5); GL.thing(things, 'tool_' + E.TOOLS[S.tool].id, ptr.x, ptr.y - z, { s, rot: ptr.tilt }); }

// ---- the loop
let last = 0, tock = 0; const frame = t => { if (!dead) { requestAnimationFrame(frame); run(t); } };
function run(t) {
  const dt = clamp((t - last) / 1000, 0, .05); last = t; now += dt; if (GL.lost.now) { dead = true; save(); return void setTimeout(() => location.reload(), 400); }
  for (let i = 0; i < soon.length; i++) if (soon[i].at <= now) { const [q] = soon.splice(i--, 1); q.f(); }
  scratch(dt); if (!title && !UI.talking()) { S.time += dt; gadgets(dt); } if (!title || UI.talking()) news(); FX.tick(dt); A.play(); if (now > holdCash || shown > S.money) shown = Math.abs(S.money - shown) < Math.max(.005, S.money * 1e-4) ? S.money : mix(shown, S.money, Math.min(1, dt * 9)); UI.cash(shown < 1000 && shown !== S.money ? Math.round(shown) : shown); if ((tock += dt) > .12) { tock = 0; if (!title) UI.refresh(S); hint(); } if (now - savedAt > 5 && !title) save(); draw(dt);
}
function begin() { if (!title) return; title = false; started = true; S.told.start = 1; document.body.classList.remove('title'); layout(false); leaving.push({ L: held.L, t: 0, win: false, x: held.L.x, y: held.L.y, s: held.L.s, rot: 0 }); held = null; FX.sweep(0, 1); wasOpen = E.unlocked(S); wasBest = E.GADGETS.filter(d => S.run >= d.from || S[d.id]).map(d => d.id).join(); flock(); for (const id of S.desk ?? []) lay(id, -HW - 60, (R() - .5) * HH); UI.refresh(S, true); const t = S.hand; S.hand = null; after(() => { if (t && (byId[t.id] || t.id === 'coin' || t.id === 'golden')) hold(t, -HW, 0); else nextUp(); }, 520); }
function keys(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || UI.talking()) return; A.wake(); const k = e.key; if (title) { if ((k === 'Enter' || k === ' ') && held && !held.out) { e.preventDefault(); reveal(0); } return; }
  if (k === ' ') { if (e.target.closest?.('button') && e.target.id !== 'take') e.target.blur(); e.preventDefault(); if (!e.repeat) held ? take() : nextUp(); } else if (k === 'f' || k === 'F') dry(); else if (k >= '1' && k <= '9' && !e.repeat) { const n = E.unlocked(S), d = TICKETS[Math.max(0, n - 9) + (+k - 1)]; if (d && TICKETS.indexOf(d) < n) G.buy(d.id); }
}
async function start() {
  const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; }), [table, things] = await Promise.all([img('img/table.webp'), img('img/things.webp'), document.fonts.load('700 20px Till'), loadSymbols()]);
  try { tex = GL.init(cv, { table, things }); } catch (e) { if (e.message !== 'webgl') throw e; $('loading').textContent = 'This game needs WebGL 2, which this browser doesn’t have switched on.'; return; }
  useSheet(things); UI.init(G, things); shown = S.money; A.setSound(S.opt.snd); A.setMusic(S.opt.mus); layout(); hold({ id: 'cover', word: started ? 'CONTINUE' : 'PLAY', order: [] }, 0, HH + 260, .8, .3); $('odds').hidden = true;
  const press = (id, k, f) => { const b = $(id); b.setAttribute('aria-pressed', S.opt[k]); b.onclick = () => { S.opt[k] = !S.opt[k]; b.setAttribute('aria-pressed', S.opt[k]); f(S.opt[k]); A.wake(); sfx.click(); save(); }; }; press('snd', 'snd', A.setSound); press('mus', 'mus', A.setMusic);
  $('take').onclick = take; $('blow').onclick = dry; $('stars').onclick = () => perks(false); $('how').onclick = () => { $('odds').hidden = !$('odds').hidden; }; $('odds').onclick = () => { if (tall) $('odds').hidden = true; }; $('more').onclick = () => UI.options(S, k => { if (k === 'wipe') { wiped = true; try { localStorage.removeItem(KEY); } catch {} location.reload(); } else { sfx.click(); save(); } });
  addEventListener('keydown', keys); addEventListener('pointerdown', A.wake, true); addEventListener('resize', () => layout()); $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 450); try { sessionStorage.removeItem('from-scratch.tries'); } catch {} requestAnimationFrame(frame);
  if (['localhost', '127.0.0.1'].includes(location.hostname)) window.dev = { get S() { return S; }, get held() { return held; }, cards, hens, G, take, reveal, ptr, px, unit, view, area, FX, UI, E, layout, begin, nextUp, dry, flock, save, step: (dt = 1 / 60, n = 1) => { while (n--) run(last + dt * 1000); }, GL };
}
start().catch(e => { console.error(e); loadFailed(); });

// Everything made of page elements: the shop, the kit, the odds slip, notes and dialogs.
import { TICKETS, BOOKS, GOLD, byId, chances, fareChances, matchChance, jokerChance, calm, fewerDogs, fewerGhosts, levelNeeds, levelPays, money } from './rules.js';
import * as E from './economy.js';
import { url } from './symbols.js';
import { ATLAS } from './atlas.js';
import { mini } from './prints.js';
const $ = id => document.getElementById(id), pct = p => (p < .0095 ? (p * 100).toFixed(1) : p < .0995 ? +(p * 100).toFixed(1) : Math.round(p * 100)) + '%', plus = v => '+' + Math.round(v * 100) + '%';
let G, sheet, tab = 'tickets', built = '', rows = [];
/** A picture from the sheet as a page element. */
export function sprite(name, height, f = 0) { const e = ATLAS[name], [x, y] = e.at[f], k = height * 2 / e.h, c = document.createElement('canvas'); c.width = e.w * k; c.height = e.h * k; c.style.width = e.w * k / 2 + 'px'; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(sheet, x, y, e.w, e.h, 0, 0, c.width, c.height); return c; }
const minis = {}, goods = id => { if (id === 'golden' || byId[id]) { const src = minis[id] ??= mini(id, 190), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.style.width = 'auto'; return c; } return sprite(id, 58); };

/** One shelf. `live` says what is true now: { can, price, head, body, xp, tick }. */
function shelf(into, { pic, name, act, live, tick, locked, id }) {
  const row = document.createElement('div'); row.className = 'row'; if (id) row.dataset.id = id;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'shelf' + (locked ? ' locked' : ''); b.innerHTML = (locked ? '' : '<span class="info"><b></b><i></i></span>') + '<span class="edge"><span></span><em></em></span>'; if (locked) b.disabled = true; else { const g = goods(pic); g.classList.add('goods'); b.prepend(g); b.onclick = act; }
  b.querySelector('.edge span').textContent = name; row.append(b); const q = { b, live, name, head: b.querySelector('.info b'), body: b.querySelector('.info i'), price: b.querySelector('em') };
  if (tick) { q.tick = document.createElement('button'); q.tick.type = 'button'; q.tick.className = 'tick'; q.tick.textContent = 'Auto'; q.tick.title = 'The ticket roll buys this one'; q.tick.onclick = tick; row.append(q.tick); row.classList.add('auto'); }
  if (live().xp !== undefined) { q.xp = document.createElement('span'); q.xp.className = 'xp'; q.xp.innerHTML = '<i></i>'; b.append(q.xp); } into.append(row); rows.push(q); return q;
}
const set = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };
function build(S) {
  rows = []; const t = $('tickets'), g = $('gadgets'), k = $('kitrows'), n = E.unlocked(S), top = [t.scrollTop, g.scrollTop]; t.replaceChildren(); g.replaceChildren(); k.replaceChildren();
  const sofa = () => shelf(t, { id: 'sofa', pic: 'face_one', name: 'Sofa Change', act: () => G.sofa(), live: () => ({ can: G.canSofa(), price: 'Free', head: 'Always there', body: 'Clean it, keep it' }) });
  if (n < 5) { sofa(); t.lastChild.querySelector('.goods').style.cssText += 'left:20px;height:54px;width:auto'; }
  if (S.scratched > 14) { const m = document.createElement('div'); m.className = 'many'; m.innerHTML = '<span>Buy</span>'; for (const v of [1, 5, 10]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = v; b.setAttribute('aria-pressed', S.opt.many === v); b.onclick = () => { S.opt.many = v; built = ''; G.click(); }; m.append(b); } t.append(m); }
  let book = -1; TICKETS.forEach((d, i) => {
    if (i > n) return; if (d.book !== book && i < n) { book = d.book; const h = document.createElement('h2'); h.textContent = BOOKS[book]; t.append(h); }
    if (i === n) return shelf(t, { locked: true, name: d.name, live: () => ({ price: money(d.cost) }) });
    shelf(t, { id: d.id, pic: d.id, name: d.name, act: () => G.buy(d.id), tick: S.roll ? () => G.auto(d.id) : null, live: () => { const l = E.levelOf(S, d.id), q = S.t[d.id]; return { can: S.money >= E.priceOf(S, d.id), price: money(E.priceOf(S, d.id)), head: l ? `Level ${l}, ${plus(levelPays(l) - 1)}` : d.risky ? 'Risky' : '', body: d.tag, xp: q ? q.xp / levelNeeds(q.lvl) : 0, tick: S.auto === d.id }; } });
  });
  if (S.seenGold || S.run >= GOLD.cost * .1) { const h = document.createElement('h2'); h.textContent = 'Behind the counter'; t.append(h); shelf(t, { id: 'golden', pic: 'golden', name: 'Golden Ticket', act: () => G.buy('golden'), live: () => ({ can: S.money >= GOLD.cost, price: money(GOLD.cost), head: `Worth ${E.starsFor(S)} Lucky Stars`, body: 'Trade everything for stars, and start again.' }) }); if ((S.run >= E.SHOP * .001 || S.won) && !S.won) shelf(t, { id: 'shop', pic: 'bin', name: 'The Corner Shop', act: () => G.shop(), live: () => ({ can: S.money >= E.SHOP, price: money(E.SHOP), head: 'All of it', body: 'The shelves, the till, the kettle. Yours.' }) }); }
  if (n >= 5) { const h = document.createElement('h2'); h.textContent = 'Down the back'; t.append(h); sofa(); t.lastChild.querySelector('.goods').style.cssText += 'left:20px;height:54px;width:auto'; }
  const about = {
    hen: l => l ? `A ticket every ${E.henTime(l).toFixed(1)}s` : 'Pecks tickets open for you', dryer: l => l ? `Full after ${E.dryerNeeds(l)} tickets` : 'Blasts a whole ticket clear', roll: l => l ? `Buys one every ${E.rollTime(l)}s` : 'Buys tickets by itself', shred: l => l ? `Pays back ${Math.round(E.shredPays(l) * 100)}% of duds` : 'Money back on losing tickets',
  }, then = { hen: l => `Next: ${E.henTime(l + 1).toFixed(1)}s`, dryer: l => l ? `Next: ${E.dryerNeeds(l + 1)} tickets` : 'Charges up as you scratch. Not for risky tickets.', roll: l => l ? `Next: every ${E.rollTime(l + 1)}s` : 'Tick Auto on a ticket. It always keeps some change back.', shred: l => `Next: ${Math.round(E.shredPays(l + 1) * 100)}%` }, art = { hen: 'hen', dryer: 'dryer', roll: 'roll', shred: 'shredder' };
  let shown = 0; for (const d of E.GADGETS) { if (S.run < d.from && !S[d.id]) { if (!shown++) shelf(g, { locked: true, name: d.name, live: () => ({ price: money(d.from) + ' earned' }) }); continue; } shelf(g, { id: d.id, pic: art[d.id], name: d.name, act: () => G.upgrade(d.id), live: () => { const l = S[d.id], c = E.COST[d.id](l), max = l >= d.max; return { can: S.money >= c, max, price: max ? 'Full' : money(c), head: about[d.id](l), body: max ? 'As good as it gets.' : then[d.id](l) }; } }); }
  if (!g.children.length) g.innerHTML = '<h2>Nothing yet</h2>';
  const up = document.createElement('h2'); up.textContent = 'Upgrades'; k.append(up); shelf(k, { id: 'tool', pic: 'tool_' + E.TOOLS[Math.min(S.tool + 1, E.TOOLS.length - 1)].id, name: E.TOOLS[Math.min(S.tool + 1, E.TOOLS.length - 1)].name, act: () => G.upgrade('tool'), live: () => { const nx = E.TOOLS[S.tool + 1], c = E.COST.tool(S.tool); return { can: S.money >= c, max: !nx, price: nx ? money(c) : 'Yours', head: nx ? `${(nx.power / E.TOOLS[S.tool].power).toFixed(1)}× stronger` : 'The best there is', body: '' }; } });
  shelf(k, { id: 'size', pic: 'grease', name: 'Elbow Grease', act: () => G.upgrade('size'), live: () => { const c = E.COST.size(S.size); return { can: S.money >= c, max: S.size >= E.SIZES, price: S.size >= E.SIZES ? 'Full' : money(c), head: 'Wider scratches', body: `Level ${S.size} of ${E.SIZES}` }; } });
  shelf(k, { id: 'luck', pic: 'clover', name: 'Four-Leaf Clover', act: () => G.upgrade('luck'), live: () => { const c = E.COST.luck(S.luck); return { can: S.money >= c, price: money(c), head: `Luck ${E.luckOf(S)}`, body: 'Better odds' }; } });
  t.scrollTop = top[0]; g.scrollTop = top[1];
}
/** Brings the shop up to date. Cheap enough to call a few times a second. */
export function refresh(S, force) {
  const key = [E.unlocked(S), S.scratched > 14, S.roll > 0, S.tool, E.GADGETS.map(d => S.run >= d.from || S[d.id] ? 1 : 0).join(''), S.run >= GOLD.cost * .1, S.run >= E.SHOP * .001, S.won, S.runs, S.opt.many].join(); if (force || key !== built) { built = key; build(S); }
  for (const q of rows) { const v = q.live(); set(q.price, v.price); if (!q.head) continue; q.b.classList.toggle('can', !!v.can && !v.max); q.b.classList.toggle('done', !!v.max); q.b.setAttribute('aria-disabled', !v.can || !!v.max); set(q.head, v.head); q.head.classList.toggle('risk', v.head === 'Risky'); set(q.body, v.body); if (q.xp) q.xp.firstChild.style.transform = `scaleX(${v.xp})`; if (q.tick) q.tick.setAttribute('aria-pressed', !!v.tick); }
  const n = E.unlocked(S), goal = $('goal'); let from = 0, to = 0, word = ''; if (n < TICKETS.length) { from = n ? E.unlockAt(n - 1) : 0; to = E.unlockAt(n); word = TICKETS[n].name + ' at ' + money(to); } else if (S.run < GOLD.cost) { from = E.unlockAt(n - 1); to = GOLD.cost; word = 'Golden Ticket at ' + money(to); } else if (!S.won) { to = E.SHOP; word = 'The Corner Shop at ' + money(to); } else word = 'Shopkeeper';
  const v = n < TICKETS.length ? S.run : S.money; goal.firstChild.style.transform = `scaleX(${to ? Math.max(0, Math.min(1, (v - from) / (to - from))) : 1})`; set(goal.lastChild, word);
  $('stars').hidden = !S.starsEver; if (S.starsEver) set($('stars'), `${S.stars} Lucky Star${S.stars === 1 ? '' : 's'}`);
  const blow = $('blow'); blow.hidden = !S.dryer; if (S.dryer) { const f = Math.min(1, S.charge / E.dryerNeeds(S.dryer)); blow.firstChild.style.transform = `scaleX(${f})`; blow.classList.toggle('full', f >= 1); }
}
export const cash = v => set($('cash'), money(v));
export const bump = () => { const c = $('cash'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); };
export const flash = id => { const r = document.querySelector(`.row[data-id="${id}"] .shelf`); if (r) { r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 4300); r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
export function show(name) { tab = name; for (const b of document.querySelectorAll('nav button')) { b.setAttribute('aria-selected', b.dataset.tab === name); if (b.dataset.tab === name) b.classList.remove('new'); } $('tickets').hidden = name !== 'tickets'; $('gadgets').hidden = name !== 'gadgets'; const tall = document.body.classList.contains('tall'); $('kit').hidden = tall && name !== 'kit'; }
export const mark = name => { if (tab !== name) document.querySelector(`nav [data-tab=${name}]`).classList.add('new'); };
/** Moves the kit under the till on upright phones. */
export function tall(on) { if (document.body.classList.contains('tall') === on && $('kit').dataset.set) return; document.body.classList.toggle('tall', on); $('kit').dataset.set = 1; if (on) { $('shop').append($('kit')); $('kit').append($('extra'), $('menu')); document.body.append($('blow')); } else { $('side').append($('kit'), $('extra'), $('menu')); $('extra').prepend($('blow')); if (tab === 'kit') tab = 'tickets'; } show(tab); }

// ---- the odds slip
const line = (id, a, b, key = id) => `<tr data-s="${key}"><td>${id ? `<img src="${url(id)}" alt="">` : ''}</td><td>${a}</td><td>${b}</td></tr>`, wideRow = (a, b, key = '') => `<tr data-s="${key}"><td colspan="2">${a}</td><td>${b}</td></tr>`;
export function odds(S, id, unit) {
  const box = $('odds'); if (id === 'coin') { box.innerHTML = `<h3>Sofa Change</h3><p>Rub the muck off and keep what’s under it.</p><table>${wideRow('One dollar', '$1')}${wideRow('Three dollars', '$3')}${wideRow('Five dollars', '$5')}</table>`; return; }
  if (id === 'golden') { box.innerHTML = `<h3>Golden Ticket</h3><p>Scratch it and you swap your money, tickets and kit for <b>${E.starsFor(S)} Lucky Stars</b>. Stars buy things that last for good.</p>`; return; }
  const d = byId[id], luck = E.luckOf(S), p = chances(d, luck), $$ = x => money(x * unit); let t = '', foot = '';
  if (id === 'bus') { const f = fareChances(luck); t = d.fares.map((q, i) => wideRow(pct(f[i]), $$(q[0]))).join('') + line('moon', 'Wins alone', ''); foot = `Each number has a ${pct(matchChance(luck))} chance to match.`; }
  else if (id === 'hot') { t = d.syms.slice(0, 4).map((s, i) => line(s.id, pct(p[i]), '×' + s.x)).join('') + line('ghost', '2 hidden', 'lose all'); foot = `Your first chilli multiplies ${$$(d.base)}.` + (luck ? ` Luck removes a ghost ${pct(fewerGhosts(luck))} of the time.` : ''); }
  else if (id === 'goose') { t = d.ladder.map((v, i) => wideRow(`Row ${i + 1}: ${3 - d.geese[i]}/3 safe`, $$(v), 'r' + i)).reverse().join(''); foot = luck ? `Luck sends a goose home from a row ${pct(calm(luck))} of the time.` : ''; }
  else if (id === 'house') { t = d.hands.map(h => wideRow(h[0], $$(h[1]), h[0])).join(''); foot = `Jokers are wild: ${pct(jokerChance(luck))} of cards.`; }
  else if (id === 'cat') t = d.syms.slice(0, 5).map((s, i) => line(s.id, pct(p[i] * 8 / 12), s.x ? $$(s.x) : '-')).join('') + line('dog', '4 hidden', '3 wake');
  else if (id === 'dragon') { t = line('gold', 'Each tile', $$(d.each)) + wideRow('Per dragon beside it', '+' + $$(d.near)) + wideRow('Every safe tile', '×' + d.clear) + line('dragon', `${d.dragons} asleep`, 'lose all'); foot = 'Your first tile is always safe.' + (luck ? ` Luck keeps one dragon away ${pct(fewerDogs(luck))} of the time.` : ''); }
  else t = d.syms.map((s, i) => line(s.id, pct(p[i]), s.id === 'wasp' ? 'lose all' : s.x ? $$(s.x) : '-')).join('');
  const power = E.powerOf(S), hard = d.hard; box.innerHTML = `<h3>${d.name}</h3><p>${d.rule}</p><table>${t}</table><p class="foot">${foot ? foot + '<br>' : ''}Foil ${hard}, your ${E.TOOLS[S.tool].name.toLowerCase()} ${power.toFixed(1)}${power < hard * .75 ? '. Tough going!' : ''}</p>`;
}
/** Marks what has turned up so far. */
export function found(t, res) { const have = new Set(t.order.map(i => t.cells[i].s)); if (t.id === 'goose' && !res.bust) have.add('r' + (t.order.length - 1)); if (res.note) have.add(res.note); for (const r of $('odds').querySelectorAll('tr')) r.classList.toggle('on', !!r.dataset.s && have.has(r.dataset.s)); }

// ---- notes, numbers and banners
export function toast(html, sub = '') { const d = document.createElement('div'); d.innerHTML = html + (sub ? `<small>${sub}</small>` : ''); const box = $('toasts'); while (box.children.length > 2) box.firstChild.remove(); box.append(d); setTimeout(() => d.remove(), 3200); }
export function float(x, y, s, cls = '') { const d = document.createElement('div'); d.textContent = s; d.className = cls; d.style.left = x + 'px'; d.style.top = y + 'px'; $('float').append(d); setTimeout(() => d.remove(), 1000); }
export function big(word, sub, x, y) { const b = $('big'); b.hidden = false; b.innerHTML = word + (sub ? `<small>${sub}</small>` : ''); b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; clearTimeout(big.t); big.t = setTimeout(() => { b.hidden = true; }, 2100); }

// ---- dialogs
const dlg = () => $('dlg'); export const talking = () => dlg().open;
export function dialog(html, wire, lock) { const d = dlg(); d.innerHTML = html; d.oncancel = e => { if (lock) e.preventDefault(); }; d.onclick = e => { if (e.target === d && !lock) d.close(); const c = e.target.closest('[data-close]'); if (c) d.close(); }; wire?.(d); if (!d.open) d.showModal(); }
const clock = s => { const h = s / 3600 | 0, m = s / 60 % 60 | 0; return h ? `${h} h ${m} min` : `${m} min`; };
export const facts = S => `<div class="facts">${[['Tickets scratched', S.scratched.toLocaleString('en')], ['Jackpots', S.tops.toLocaleString('en')], ['Best single win', money(S.best)], ['Earned in all', money(S.ever)], ['Sofa coins cleaned', S.coins.toLocaleString('en')], ['Fresh starts', S.runs], ['Time at the table', clock(S.time)]].map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('')}</div>`;
const FACE = { aunt: 'gold', win: 'jar', luck: '@clover', early: '@hen', smart: 'watch', flock: '@hen', card: 'joker', wrist: '@tool_diamond', keep: 'cosy' };
export function perks(S, buy, done, start) {
  const draw = () => dialog(`<h2>${S.stars} Lucky Star${S.stars === 1 ? '' : 's'}</h2><p>${start ? 'The table is clear. Spend your stars on things that last, then start again from scratch.' : 'These last for good, whatever happens to the table.'}</p><div class="perks">${E.PERKS.map(p => { const n = E.perk(S, p.id), c = p.cost(n), max = n >= p.max; return `<button type="button" class="perk ${!max && S.stars >= c ? 'can' : ''}" data-p="${p.id}" ${max || S.stars < c ? 'disabled' : ''}><i></i><b>${p.name}${p.max > 1 && n ? ' ' + n : ''}</b><span>${max && p.max === 1 || max ? 'Yours. ' : ''}${p.says(max ? Math.max(0, n - 1) : n)}</span><em>${max ? 'Owned' : `${c} star${c === 1 ? '' : 's'}`}</em></button>`; }).join('')}</div><div class="acts"><button type="button" class="go" data-close>${start ? 'Back to the table' : 'Done'}</button></div>`,
    d => { d.querySelectorAll('.perk').forEach(b => { const f = FACE[b.dataset.p], i = b.querySelector('i'); if (f[0] === '@') i.append(sprite(f.slice(1), 40)); else { const im = new Image(44, 44); im.alt = ''; im.src = url(f); i.append(im); } b.onclick = () => { buy(b.dataset.p); draw(); }; }); d.onclose = () => { d.onclose = null; done?.(); }; }, false); draw();
}
export function options(S, act) {
  const sw = (k, name, sub) => `<div class="opt"><div>${name}<small>${sub}</small></div><button type="button" class="sw" data-k="${k}" aria-pressed="${!!S.opt[k]}">${S.opt[k] ? 'On' : 'Off'}</button></div>`;
  dialog(`<h2>Options</h2>${sw('hover', 'Scratch without holding', 'Just move the pointer over the foil.')}${sw('next', 'Pick up the next ticket', 'As soon as you’ve dealt with the last one.')}${S.hen ? sw('risk', 'Let the hen open risky tickets', E.perk(S, 'smart') ? 'She knows when to stop.' : 'She doesn’t know when to stop.') : ''}${facts(S)}<p><b>Space</b> takes the money, <b>1</b> to <b>9</b> buy tickets${S.dryer ? ', <b>F</b> fires the hair dryer' : ''}.</p><div class="acts"><button type="button" class="go" data-close>Back to the table</button><button type="button" class="plain" data-wipe>Erase everything</button></div>`,
    d => { d.querySelectorAll('.sw').forEach(b => { b.onclick = () => { S.opt[b.dataset.k] = !S.opt[b.dataset.k]; b.setAttribute('aria-pressed', S.opt[b.dataset.k]); b.textContent = S.opt[b.dataset.k] ? 'On' : 'Off'; act(b.dataset.k); }; }); const w = d.querySelector('[data-wipe]'); w.onclick = () => { if (w.dataset.sure) act('wipe'); else { w.dataset.sure = 1; w.textContent = 'Really erase it all?'; } }; });
}
export function init(game, things) {
  G = game; sheet = things; const k = document.createElement('div'); k.id = 'kitrows'; $('kit').append(k); document.querySelectorAll('nav button').forEach(b => { b.onclick = () => { show(b.dataset.tab); G.click(); }; }); show('tickets');
}

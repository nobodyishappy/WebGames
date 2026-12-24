import { Battle } from './battle.js';
import { ITEMS, PARTS, describe, nameOf, stats } from './items.js';
import { ZONES } from './foes.js';
import * as R from './run.js';
import { fit, drawMachine, drawRoom, cab, toBox, room } from './view.js';
import { C, INK, thing, picture, partPicture, title, layers } from './art.js';
import { sfx, wake, setVolume, hush, music } from './audio.js';
import { BOX, SIZE } from './machine.js';

const $ = (id) => document.getElementById(id), game = $('game'), screen = $('screen');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; };
const PREF = 'clawstrophobia.volume', CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const state = { run: null, battle: null };
const stage = { zone: 0, battle: null, hero: {}, foes: new Map(), pops: [], shake: 0, heroAt: .5, noHero: false };
let t = 0, flights = [], over = null, pointer = null, keys = {}, paused = false, busy = false, fightId = 0, waiter = null;
let volume = .7; try { volume = +(localStorage.getItem(PREF) ?? .7); } catch { /* storage blocked */ } setVolume(volume);

// ---------- small helpers ----------
const timers = [];
/** Wait in game time, so pausing really pauses. */
const wait = (s) => new Promise((done) => timers.push({ s, done }));
const pop = (at, s, col = C.foam, big) => stage.pops.push({ x: at[0] + (Math.random() - .5) * 30, y: at[1] - 30 * room.s, s, col, big, t: 0 });
const foeAt = (f) => { const p = room.foes.find((q) => q.f === f); return p ? [p.x, p.y] : [innerWidth * .4, innerHeight * .4]; };
const anim = (f) => { if (!stage.foes.has(f)) stage.foes.set(f, {}); return stage.foes.get(f); };
let bannerT = 0;
function banner(s, sec = 1.3) { const b = $('banner'); b.hidden = true; b.textContent = s; void b.offsetWidth; b.hidden = false; bannerT = sec; }
function info(html) { if (info.last !== html) { info.last = html; $('info').innerHTML = html; } }
function fly(it, from, to, sec = .34) { return new Promise((done) => flights.push({ id: it.id, from, to, t: 0, sec, done })); }

// ---------- screens ----------
function show(kind, ...kids) { screen.className = kind; screen.replaceChildren(...kids.filter(Boolean)); screen.hidden = false; screen.scrollTop = 0; screen.querySelector('button.main, .card:not(:disabled), button')?.focus({ preventScroll: true }); }
function hide() { screen.hidden = true; screen.replaceChildren(); }
const button = (text, onclick, cls = '') => el('button', { type: 'button', className: cls, onclick: () => { sfx.click(); onclick(); } }, text);
const card = (it, onclick, tag, off) => el('button', { type: 'button', className: `card rank${Math.max(0, ITEMS[it.id].rank)}`, disabled: !!off, onclick: () => { sfx.click(); onclick?.(); } }, picture(it), el('b', {}, nameOf(it)), el('span', {}, describe(it)), tag && el('span', { className: 'tag' }, tag));
const partCard = (p, onclick, tag) => el('button', { type: 'button', className: 'card rank2', onclick: () => { sfx.click(); onclick?.(); } }, partPicture(p), el('b', {}, PARTS[p].name), el('span', {}, PARTS[p].text), tag && el('span', { className: 'tag' }, tag));
const row = (kids, cls = '') => el('div', { className: 'row ' + cls }, ...kids);
const h2 = (s) => el('h2', {}, s), p = (s) => el('p', {}, s);
function calm(on) { game.classList.toggle('calm', on); }
function topbar() {
  const r = state.run; $('top').hidden = !r; if (!r) return;
  $('place').textContent = `${ZONES[r.zone].name} ${r.room + 1}/${R.ROOMS}`; $('pearls').textContent = r.pearls; $('pearls').setAttribute('aria-label', `${r.pearls} pearls`);
}

function titleScreen() {
  fightId++; Object.assign(state, { run: null, battle: null }); Object.assign(stage, { battle: null, zone: 0, heroAt: innerWidth > innerHeight ? .3 : .5, noHero: false }); calm(true); topbar(); paused = false; stage.pops = [];
  const cv = el('canvas', { id: 'logo', role: 'img' }); cv.setAttribute('aria-label', 'Clawstrophobia'); const old = R.load();
  show('title', cv, el('div', { className: 'stack' }, p('You outgrew your shell. The only thing that fit was a claw machine.'),
    old && button(`Continue (${ZONES[old.zone].name} ${old.room + 1}/${R.ROOMS})`, () => begin(old), 'big main'),
    button('New run', () => old ? show('dim', h2('Start over?'), p('Your current run will be lost.'), row([button('Start a new run', () => begin(R.newRun()), 'big main'), button('Go back', titleScreen, 'big')])) : begin(R.newRun()), old ? 'big' : 'big main'), button('How to play', () => help(titleScreen), 'big')));
}
function help(back) {
  show('dim', h2('How to play'), el('ul', { className: 'help' }, ...[
    'Move the claw with the mouse, a finger or the arrow keys. Click, press Space or tap Drop to send it down.',
    'You get two grabs a turn. Whatever lands in the chute gets used, in the order it falls.',
    'The bubble over an enemy shows what it does when your grabs run out. Block soaks up damage until your next turn.',
    'Point at anything in the machine to see what it does. Click an enemy to aim at it.',
    'Used things pour back in when the machine runs low. Lint only gets in the way.',
    'Stuck? Bump the machine (B). You get one bump per fight.'].map((s) => el('li', {}, s))), button('Got it', back, 'big main'));
}
function begin(run) { wake(); state.run = run; R.save(run); hide(); run.at ? enter(run.at.kind) : doors(); }

function doorArt(kind) {
  const cv = el('canvas', { width: 412, height: 300 }), c = cv.getContext('2d'); c.scale(2, 2); c.fillStyle = ['#2c6f69', '#23577f', '#6d3650'][state.run.zone]; c.fillRect(0, 0, 206, 150);
  c.beginPath(); c.arc(103, 88, 66, 0, 7); c.fillStyle = C.steel; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(103, 88, 52, 0, 7); c.fillStyle = INK; c.fill(); c.translate(103, 90);
  const eyes = (r, d, col) => { for (const s of [-1, 1]) { c.beginPath(); c.arc(s * d, 0, r, 0, 7); c.fillStyle = col; c.fill(); c.beginPath(); c.arc(s * d - 1, 1, r * .42, 0, 7); c.fillStyle = INK; c.fill(); } };
  if (kind === 'fight') eyes(9, 14, '#fff'); if (kind === 'tough') { eyes(15, 20, C.butter); layers(c, [['M-38 -20L-8 -10M38 -20L8 -10', 0, 7, INK], ['M-20 26L-13 34L-6 26L0 34L6 26L13 34L20 26', 0, 4, C.butter]]); }
  if (kind === 'boss') { eyes(18, 22, C.coral); layers(c, [['M-22 -26L-24 -44L-10 -34L0 -48L10 -34L24 -44L22 -26z', C.butter]]); }
  if (kind === 'shop') { const g = c.createRadialGradient(0, 0, 4, 0, 0, 50); g.addColorStop(0, '#ffcf56'); g.addColorStop(1, '#ffcf5600'); c.fillStyle = g; c.fillRect(-52, -52, 104, 104); layers(c, [['M0 -46V-24', 0, 5], ['M-16 14Q-20 -22 0 -24T16 14z', C.butter], ['M-10 14H10V20H-10z', C.rust]]); }
  if (kind === 'rest') layers(c, [['M-34 24Q0 14 34 24L30 32H-30z', C.moss], ['M0 20Q-20 6 -6 -12Q-4 -2 2 -26Q22 -4 12 8Q10 16 0 20z', C.coral], ['M1 18Q-8 10 2 -4Q10 8 1 18z', C.butter, 0]]);
  if (kind === 'odd') { c.font = '74px "Franklin Gothic Medium", "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = C.sky; c.fillText('?', 0, 4); }
  return cv;
}
function doors() {
  const r = state.run; stage.battle = null; state.battle = null; stage.zone = r.zone; stage.heroAt = .14; stage.crowded = false; calm(true); topbar(); r.doors ??= R.makeDoors(r); R.save(r);
  show('', h2(r.room === 0 ? ZONES[r.zone].name : r.doors.length > 1 ? 'Pick a pipe' : 'Only one way on'), row(r.doors.map((k) => el('button', { type: 'button', className: 'card door', onclick: () => { sfx.click(); r.at = { kind: k }; if (['fight', 'tough', 'boss'].includes(k)) r.at.foes = R.foesFor(r, k); R.save(r); enter(k); } }, doorArt(k), el('b', {}, R.DOORS[k].name), el('span', {}, R.DOORS[k].text))), 'doors'), p(`Health ${r.hp}/${r.max}`));
}
function enter(kind) { hide(); Object.assign(stage, { zone: state.run.zone, heroAt: .14, battle: null, crowded: kind === 'shop' }); state.battle = null; if (kind === 'rest') return rest(); if (kind === 'shop') return shop(); if (kind === 'odd') return odd(); if (kind === 'part') return partReward(); if (kind === 'prize') return prize(); fight(kind); }
function next() {
  const r = state.run, how = R.advance(r);
  if (how === 'won') { R.save(null); state.run = state.battle = null; topbar(); sfx.win(); stage.battle = null; calm(true); return show('dim', h2('It fits.'), p(`The Landlord's shell is yours, and nobody can charge you rent for it. You won ${r.fights} fights and carried ${r.bag.length} things all the way down.`), row([button('Main menu', titleScreen, 'big main')])); }
  topbar(); R.save(r); if (how === 'zone') { stage.zone = r.zone; sfx.win(); } doors();
}
function partReward() { const r = state.run, a = r.at; calm(true); topbar(); a.parts ??= R.offerParts(r); R.save(r); if (!a.parts.length) { a.kind = 'prize'; return prize(); } show('', h2('Bolt on a part'), p('Parts stay on your machine for the whole run.'), row(a.parts.map((q) => partCard(q, () => { R.addPart(r, q); sfx.good(); a.kind = 'prize'; R.save(r); prize(); })))); }
function prize() { const r = state.run, a = r.at; calm(true); topbar(); a.offer ??= R.offer(r); R.save(r); show('', h2('Take one'), p(`You found ${a.found ?? 0} pearls. The thing you pick goes in the machine.`), row(a.offer.map((it) => card(it, () => { r.bag.push(it); sfx.good(); next(); }))), button('Take nothing', next)); }
function rest() {
  const r = state.run, can = r.bag.filter((i) => !i.up); calm(true); topbar();
  show('', h2('A dry spot'), p(`Health ${r.hp}/${r.max}`), row([button(`Rest: heal ${R.healed(r)}`, () => { r.hp += R.healed(r); sfx.heal(); next(); }, 'big main'),
    can.length && button('Improve a thing', () => choose('Improve which one?', can, (it) => ({ ...it, up: true }), (it) => { it.up = true; sfx.good(); next(); }, rest), 'big')].filter(Boolean)));
}
/** Pick one of your things. view changes how each is shown. */
function choose(text, list, view, done, back) { const seen = new Set(); show('dim', h2(text), row(list.filter((it) => { const k = it.id + !!it.up; return !seen.has(k) && seen.add(k); }).map((it) => card(view(it), () => done(it))), 'small'), button('Go back', back)); }
function shop() {
  const r = state.run, a = r.at; calm(true); topbar(); a.stock ??= [...R.offer(r, 4, .1).map((it) => ({ it, cost: R.price(it) })), ...R.offerParts(r, 1).map((part) => ({ part, cost: 58 }))]; a.toss ??= 15; R.save(r);
  const buy = (s, fn) => { if (r.pearls < s.cost) { sfx.none(); return; } r.pearls -= s.cost; a.stock = a.stock.filter((x) => x !== s); fn(); sfx.pearl(); shop(); };
  show('', h2('The night shop'), row(a.stock.map((s) => { const e = s.it ? card(s.it, () => buy(s, () => r.bag.push(s.it)), `${s.cost} pearls`) : partCard(s.part, () => buy(s, () => R.addPart(r, s.part)), `${s.cost} pearls`); e.disabled = r.pearls < s.cost; return e; })),
    row([Object.assign(button(`Throw a thing out: ${a.toss} pearls`, () => choose('Throw out which one?', r.bag, (i) => i, (it) => { r.pearls -= a.toss; a.toss += 10; r.bag.splice(r.bag.indexOf(it), 1); shop(); }, shop)), { disabled: r.pearls < a.toss || r.bag.length <= 6 }), button('Leave', next, 'main')]));
}
const ODD = [
  { t: 'A pipe full of teeth', s: 'Something down there is holding a thing you want. It will not let go for free.', go: (r) => [['Reach in: lose 8 health, get a rare thing', () => { r.hp -= 8; const it = { id: ['anchor', 'cracker', 'token', 'magnet', 'spring', 'sardines'][(Math.random() * 6) | 0] }; r.bag.push(it); sfx.hurt(); return [it, 'It was worth it.']; }, r.hp <= 8]] },
  { t: 'The wishing drain', s: 'Coins glitter at the bottom. A sign says no refunds.', go: (r) => [['Toss 12 pearls: heal 25', () => { r.pearls -= 12; r.hp = Math.min(r.max, r.hp + 25); sfx.heal(); return [null, 'You feel warmer.']; }, r.pearls < 12], ['Scoop some out: 16 pearls, and a barnacle moves in', () => { r.pearls += 16; r.bag.push({ id: 'barnacle' }); sfx.pearl(); return [{ id: 'barnacle' }, 'It lives in your machine now.']; }]] },
  { t: 'A swap bucket', s: 'Leave a thing, take two. You do not get to look first.', go: (r) => [['Swap', () => new Promise((ok) => choose('Leave which one?', r.bag, (i) => i, (it) => { r.bag.splice(r.bag.indexOf(it), 1); const got = R.offer(r, 2, .15); r.bag.push(...got); sfx.good(); ok([got, 'Two new things rattle into the machine.']); }, odd))]] },
  { t: 'Somebody\'s old shell', s: 'Too small to live in. Sturdy enough to bolt on.', go: (r) => [['Bolt it on: 8 more maximum health', () => { r.max += 8; r.hp += 8; sfx.good(); return [null, 'A little more of you is covered.']; }], ['Check the pockets: 20 pearls', () => { r.pearls += 20; sfx.pearl(); return [null, 'Finders keepers.']; }]] },
];
function odd() {
  const r = state.run, a = r.at; calm(true); topbar(); a.odd ??= (Math.random() * ODD.length) | 0; R.save(r); const o = ODD[a.odd];
  show('', h2(o.t), p(o.s), el('div', { className: 'stack' }, ...o.go(r).map(([s, fn, off]) => Object.assign(button(s, async () => { const [it, msg] = await fn(); topbar(); show('', h2(o.t), p(msg), it && row([it].flat().map((i) => card(i, null))), button('Move on', next, 'big main')); const after = structuredClone(r); R.advance(after); R.save(after); /* so reloading can't repeat it */ }, 'big'), { disabled: !!off })), button('Walk past', next, 'big')));
}
function bagScreen(back) { const r = state.run, n = new Map(); for (const it of r.bag) { const k = it.id + !!it.up; n.set(k, { it, n: (n.get(k)?.n ?? 0) + 1 }); } show('dim', h2('Your things'), row([...n.values()].map(({ it, n }) => card(it, null, n > 1 ? `x${n}` : '')), 'small'), r.parts.length && h2('Parts'), r.parts.length && row(r.parts.map((q) => partCard(q)), 'small'), button('Close', back, 'big main')); }
/** Put a menu on top of whatever is showing, and restore it after. */
function overlay(open) { if (screen.dataset.over) return; const old = [...screen.childNodes], cls = screen.className, was = screen.hidden; screen.dataset.over = 1; paused = true; open(() => { delete screen.dataset.over; paused = false; screen.className = cls; screen.replaceChildren(...old); screen.hidden = was; if (was) $('machine').focus(); }); }
function pauseMenu(close) {
  const range = el('input', { type: 'range', min: 0, max: 1, step: .05, value: volume, id: 'volume', oninput: () => { volume = +range.value; setVolume(volume); try { localStorage.setItem(PREF, volume); } catch { /* storage blocked */ } } });
  show('dim', h2('Paused'), el('div', { className: 'stack' }, button('Resume', close, 'big main'), button('How to play', () => help(() => pauseMenu(close)), 'big'), button('Save and quit', () => { delete screen.dataset.over; titleScreen(); }, 'big')), el('label', {}, 'Sound', range), state.battle && p('Quitting restarts this fight from the beginning.'));
}

// ---------- a fight ----------
async function fight(kind) {
  const r = state.run, id = ++fightId, ids = r.at.foes ?? R.foesFor(r, kind), start = structuredClone(r); // quitting restarts the fight, so save as it was
  R.save(start); stage.foes = new Map(); stage.pops = []; Object.assign(stage, { zone: r.zone, hero: {}, noHero: false }); flights = []; info.last = null;
  const b = state.battle = stage.battle = new Battle(r, ids, { on }), m = b.machine, gone = () => id !== fightId;
  m.onEvent = (e, d) => { if (sfx[e]) sfx[e](); if (e === 'done') waiter?.(); };
  calm(false); topbar(); $('machine').focus(); banner(kind === 'boss' ? `${b.foes[0].name} blocks the way` : b.foes.map((f) => f.name).join(' and '), 1.8);
  while (true) {
    b.startTurn();
    while (b.grabs > 0 && !b.won && !b.lost) {
      busy = false; await new Promise((ok) => waiter = ok); waiter = null; busy = true; if (gone()) return;
      const got = b.collect(); if (!got.length) { sfx.none(); banner('Nothing!', .9); }
      for (const it of got) {
        if (b.won || b.lost) break;
        const f = stats(it), dud = it.id === 'lint' && !b.has('cling'), c = $('machine').getBoundingClientRect(), from = [c.left + cab.x + BOX.chute * cab.k, c.top + cab.y + (BOX.h + 10) * cab.k];
        await fly(it, from, f.dmg || f.poison || f.weak || f.strip ? foeAt(b.target) : room.hero, dud ? .12 : .34); if (gone()) return;
        stage.hero.raise = 1; b.use(it); topbar(); await wait(dud ? .02 : .2); if (gone()) return;
      }
      await wait(.25); if (gone()) return;
    }
    busy = true; if (b.won || b.lost) break;
    await wait(.35); if (gone()) return;
    for (const f of b.foes) { if (f.hp <= 0) continue; b.act(f); topbar(); await wait(.75); if (gone()) return; if (b.lost) break; }
    if (b.won || b.lost) break;
  }
  await wait(.9); if (gone()) return;
  if (b.lost) { R.save(null); sfx.lose(); return show('dim', h2('Cracked open'), p(`${b.alive[0]?.name ?? 'Your own stuff'} got you in ${ZONES[r.zone].name}, room ${r.room + 1}. You won ${r.fights} ${r.fights === 1 ? 'fight' : 'fights'}.`), row([button('Try again', () => begin(R.newRun()), 'big main'), button('Main menu', titleScreen, 'big')])); }
  const found = R.payout(r, kind); r.pearls += found; r.fights++; if (r.parts.includes('thermos')) r.hp = Math.min(r.max, r.hp + 4); sfx.win();
  r.at = { kind: kind === 'fight' ? 'prize' : 'part', found }; if (kind === 'boss' && r.zone === ZONES.length - 1) return next(); R.save(r); enter(r.at.kind);
}
function on(type, d) {
  const h = room.hero;
  if (type === 'hit') { anim(d.f).hurt = 1; if (d.stop) pop(foeAt(d.f), `Blocked ${d.stop}`, C.sky); if (d.n) { pop(foeAt(d.f), d.n, d.poison ? C.moss : C.butter, true); sfx.hit(); } else sfx.block(); }
  else if (type === 'attack') { anim(d.f).dx = -70; if (d.stop) { pop(h, `Blocked ${d.stop}`, C.sky); sfx.block(); } if (d.n) { stage.hero.hurt = 1; stage.shake = CALM ? 0 : 1; pop(h, `-${d.n}`, C.coral, true); sfx.hurt(); } }
  else if (type === 'hurt') { stage.hero.hurt = 1; pop(h, `-${d}`, C.coral, true); sfx.hurt(); } else if (type === 'heal') { pop(h, `+${d}`, C.moss, true); sfx.heal(); } else if (type === 'block') { pop(h, `Block ${d}`, C.sky); sfx.block(); }
  else if (type === 'pearls') { pop(h, `${d > 0 ? '+' : '-'}${Math.abs(d)} pearls`, '#fff'); sfx.pearl(); } else if (type === 'self') { pop(h, d, C.butter); sfx.good(); } else if (type === 'status') { pop(foeAt(d.f), d.text, C.foam); sfx.block(); } else if (type === 'strip') pop(foeAt(d), 'Block popped', C.foam);
  else if (type === 'fell') { anim(d).gone = .01; sfx.fell(); } else if (type === 'flood') { sfx.water(); if (d) banner('The machine floods'); } else if (type === 'grease') { banner('Everything is slippery'); sfx.bad(); } else if (type === 'junk') { banner({ lint: 'More lint', barnacle: 'Barnacles in the machine', bill: 'Rent is due' }[d.id]); sfx.bad(); }
  else if (type === 'stole') { banner(`Stole your ${d.items.map((i) => ITEMS[i.item.id].name.toLowerCase()).join(' and ')}`, 1.8); sfx.bad(); } else if (type === 'returned') banner('You got your things back'); else if (type === 'refill') banner('Used things pour back in'); else if (type === 'bell') { banner('Jackpot!'); sfx.good(); } else if (type === 'hooked') banner(`Hooked: ${nameOf(d.item)}`); else if (type === 'twice') banner('Twice!', .8);
}

// ---------- input ----------
const canGrab = () => state.battle && !busy && !paused && state.battle.grabs > 0 && state.battle.machine.ready;
export function drop() { if (canGrab()) state.battle.grab(); }
function bump() { if (canGrab()) state.battle.bump(); }
const mc = $('machine');
const aim = (e) => { const q = mc.getBoundingClientRect(); pointer = toBox(e.clientX - q.left, e.clientY - q.top); if (state.battle) state.battle.machine.aim = pointer[0]; };
mc.addEventListener('pointermove', aim); mc.addEventListener('pointerleave', () => pointer = null);
mc.addEventListener('pointerdown', (e) => { wake(); aim(e); mc.setPointerCapture?.(e.pointerId); if (e.pointerType === 'mouse' && e.button === 0) drop(); });
$('drop').onclick = () => { wake(); drop(); }; $('bump').onclick = bump;
$('room').addEventListener('pointerdown', (e) => { const q = $('room').getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top; for (const s of room.foes) if (state.battle && s.f.hp > 0 && Math.hypot(s.x - x, s.y - y) < s.r) state.battle.target = s.f; });
$('bag').onclick = () => { if (!screen.dataset.over) overlay(bagScreen); }; $('pause').onclick = () => overlay(pauseMenu);
addEventListener('pointerdown', wake);
addEventListener('keydown', (e) => {
  wake(); const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') { if (screen.dataset.over) screen.querySelector('button.main')?.click(); else if (state.run) overlay(pauseMenu); return; }
  if (!screen.hidden || !state.battle) return;
  if (['arrowleft', 'arrowright', 'a', 'd', ' ', 'arrowdown'].includes(k)) e.preventDefault();
  keys[k] = true; if (e.repeat) return;
  if (k === ' ' || k === 'arrowdown' || k === 's') { if (e.target.tagName !== 'BUTTON' || e.target.id === 'drop') drop(); } if (k === 'b') bump();
  if (k === 'arrowup' || k === 'w') { const a = state.battle.alive; state.battle.target = a[(a.indexOf(state.battle.target) + 1) % a.length] ?? state.battle.target; }
});
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; if (e.key === ' ' && e.target.id === 'drop') e.preventDefault(); /* keydown already dropped it */ }); addEventListener('blur', () => keys = {});
document.addEventListener('visibilitychange', () => hush(document.hidden));

// ---------- loop ----------
function step(dt) {
  const b = state.battle, m = b?.machine; t += dt;
  for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].s -= dt) <= 0) timers.splice(i, 1)[0].done();
  for (const p of stage.pops) p.t += dt; stage.pops = stage.pops.filter((p) => p.t < 1.1); stage.shake = Math.max(0, stage.shake - dt * 3);
  const h = stage.hero; h.hurt = Math.max(0, (h.hurt || 0) - dt * 2.5); h.raise = Math.max(0, (h.raise || 0) - dt * 4);
  for (const a of stage.foes.values()) { a.hurt = Math.max(0, (a.hurt || 0) - dt * 4); a.dx = (a.dx || 0) * Math.exp(-dt * 7); if (a.gone) a.gone = Math.min(1, a.gone + dt * 2); }
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').hidden = true;
  for (let i = flights.length - 1; i >= 0; i--) { const f = flights[i]; if ((f.t += dt / f.sec) >= 1) { flights.splice(i, 1); f.done(); } }
  if (m) { const d = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0); if (d) { m.aim = Math.min(m.maxX, Math.max(m.minX, m.aim)) + d * 300 * dt; pointer = null; } m.update(dt); }
}
function draw() {
  const b = state.battle, m = b?.machine; { const [c, w, h] = fit($('room')); stage.noHero = !b && !$('logo') && (stage.crowded || w < 900); drawRoom(c, w, h, stage, t); }
  if (b && !game.classList.contains('calm')) {
    over = null; const at = pointer ?? (canGrab() ? [m.head.x, 0] : null);
    if (at) { let best = pointer ? 34 : 45; for (const o of m.world.bodies) { const d = pointer ? Math.min(...o.c.map((q) => Math.hypot(q.x - at[0], q.y - at[1]) - q.r)) : Math.abs(o.x - at[0]) < 34 ? o.y / 12 : 99; if (d < best) { best = d; over = o; } } }
    const [c, w, h] = fit(mc); drawMachine(c, w, h, m, { t, over, canGrab: canGrab(), magnetic: b.magnet > 0 });
    const n = b.grabs, turn = busy && !n ? 'Enemy turn' : `${n} ${n === 1 ? 'grab' : 'grabs'} left`; info(over ? `<b>${nameOf(over.item)}</b> ${describe(over.item)}` : `<b>${turn}</b>`);
    $('drop').textContent = `Drop (${n})`; $('drop').disabled = !canGrab(); $('bump').textContent = `Bump (${b.bumps})`; $('bump').disabled = !canGrab() || !b.bumps;
  }
  const [c, w, h] = fit($('fly'));
  for (const f of flights) { const q = f.t, k = Math.min(1.2, h / 520); c.save(); c.translate(f.from[0] + (f.to[0] - f.from[0]) * q, f.from[1] + (f.to[1] - f.from[1]) * q - Math.sin(q * 3.14) * h * .22); c.rotate(q * -7); c.scale(SIZE * k, SIZE * k); thing(c, f.id); c.restore(); }
  const logo = $('logo'); if (logo) { const w = logo.clientWidth, r = Math.min(2, devicePixelRatio || 1); logo.style.height = w * .245 + 'px'; const [c] = fit(logo); title(c, w, CALM ? 0 : t); }
}
/** Run game time ahead without waiting for the screen; for test/bot.js. */
export async function advance(sec) { for (let i = 0; i < sec * 60; i++) { if (!paused) step(1 / 60); await null; } draw(); }
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
  if (!paused) step(dt);
  draw(); if (state.run) music(state.run.zone, !!state.battle && !paused);
}
try { sessionStorage.removeItem('clawstrophobia.tries'); } catch { /* storage blocked */ }
titleScreen(); requestAnimationFrame(frame);

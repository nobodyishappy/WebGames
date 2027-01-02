// The page: menus, keys, touch, the clock, and what the panels say.
import { Game, FLOORS, TUNE } from './game.js';
import { BOSSES } from './bosses.js';
import { Renderer } from './gl.js';
import { View } from './view.js';
import { THEMES } from './themes.js';
import { Dmd, bulbs } from './dmd.js';
import { Bot } from './bot.js';
import { LANE } from './tables.js';
import * as snd from './audio.js';
const $ = (id) => document.getElementById(id), KEY = 'hit-the-ceiling', store = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && typeof s === 'object' ? s : {}; } catch { return {}; } })(), save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private window */ } };
Object.assign(store, { best: Number(store.best) || 0, beaten: Number(store.beaten) || 0, sound: store.sound !== false, music: store.music !== false, calm: store.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches, seen: store.seen && typeof store.seen === 'object' ? store.seen : {} });
const fmt = (n) => Math.round(n).toLocaleString('en-US'), test = new URLSearchParams(location.search).has('test');
let R, V, g, dmd, demo = true, paused = false, start = 0, stop = 0, slow = 1, slowT = 0, tall = false, hintFor = null, ended = false; const keys = { left: false, right: false, pull: false }, held = new Map(), bot = new Bot(.85);

// ---- where things go
function layout() {
  const W = innerWidth, H = innerHeight, side = (W - (H - 52) * .74) / 2; tall = side < 196; document.body.classList.toggle('tall', tall); const st = document.documentElement.style;
  if (tall) { const dw = Math.min(W - 16, 380), top = 8 + dw / 4 + 8; st.setProperty('--bar', top + 'px'); V.rect = demo ? { l: 0, r: W, t: 8, b: H * .56 } : { l: 4, r: W - 4, t: top + 40, b: H - 70 }; } else { const p = Math.min(side, 420); st.setProperty('--left', p + 'px'); st.setProperty('--right', p + 'px'); st.setProperty('--barw', Math.min(460, W - 2 * side - 8) + 'px'); V.rect = demo ? { l: W * .5, r: W - 12, t: 8, b: H - 4 } : { l: side, r: W - side, t: 48, b: H - 4 }; }
  V.shot = demo ? {} : null; R.size();
}
function colours(i) { const t = THEMES[i], s = document.documentElement.style; s.setProperty('--a', t.a); s.setProperty('--b', t.b); $('bname').textContent = BOSSES[i].name; $('bflat').textContent = BOSSES[i].flat; $('tip').textContent = BOSSES[i].tip; snd.music.set(i); }
function call(text, sub = '', cls = '') { const d = document.createElement('div'); d.className = cls; d.textContent = text; if (sub) { const s = document.createElement('small'); s.textContent = sub; d.append(s); } $('call').replaceChildren(d); }
const pop = (sel) => { const e = document.querySelector('.node.' + sel); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };

// ---- the panels
const last = {}; const put = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };
function panels(dt) {
  const B = g.boss, r = g.ring, hp = B.hp / B.max; put('hp', hp, (v) => { $('bhp').style.transform = `scaleX(${v})`; }); last.gh = last.gh === undefined || last.gh < hp ? hp : last.gh + (hp - last.gh) * Math.min(1, dt * 3.2); $('bghost').style.transform = `scaleX(${last.gh})`; put('weak', B.weak, (v) => $('bar').classList.toggle('hot', v));
  put('wind', r.wind, (v) => { [...$('pwind').children].forEach((e, i) => { e.className = i < v ? (i >= TUNE.windPer ? 'on top' : 'on') : ''; }); }); put('worth', g.gateWorth, (v) => { $('ngates').innerHTML = `+${v}<em> mult</em>`; const n = document.querySelector('.node.gates').classList; n.toggle('w2', v === 2); n.toggle('w3', v === 3); });
  put('load', r.load, (v) => { [...$('pload').children].forEach((e, i) => { e.className = i < v ? 'on' : ''; }); $('nlaunch').innerHTML = v ? `${v}<em> spare${v > 1 ? 's' : ''}</em>` : tall ? '0' : 'empty'; document.querySelector('.node.launch').classList.toggle('on', v > 0); }); put('hot', g.hot ? Math.ceil(r.hot) : 0, (v) => { $('npads').innerHTML = v ? `+${TUNE.padHot}<em> power, ${v}s</em>` : `+${TUNE.pad}<em> power</em>`; document.querySelector('.node.pads').classList.toggle('hot', v > 0); });
  put('lives', g.lives, (v) => { $('balls').replaceChildren(...Array.from({ length: Math.max(TUNE.balls, v) }, (_, i) => { const e = document.createElement('i'); if (i >= v) e.className = 'gone'; return e; })); $('balls').setAttribute('aria-label', v + ' balls left'); });
  dmd.score = g.score; dmd.line = `BALLS ${Math.max(0, g.lives)}`; dmd.side = g.score > store.best && store.best ? 'NEW BEST' : `FLAT ${g.floor + 1}`; dmd.frame(dt); hints();
}
// A pointer at the thing that matters, the first few times.
function hints() {
  const h = $('hint'); let want = null; if (!demo && !paused && g.mode === 'play') { const w = g.waiting, p = g.table.launchers.find((q) => q.held && q.ready); if (w && !w.auto && (store.seen.plunge ?? 0) < 3) want = { k: 'plunge', text: touch ? 'Hold anywhere, then let go' : 'Hold Space, then let go', at: tall ? [LANE.x - .9, 1, -3.5] : [13.9, 1, -3.5], side: !tall }; else if (p && (store.seen.fire ?? 0) < 3) { const s = g.spot(p); want = { k: 'fire', text: touch ? 'Tap to fire' : 'Press a flipper to fire', at: [s.x, 0, -s.y + 1.4], up: true }; } }
  put('hint', want?.k ?? null, () => { h.hidden = !want; if (want) { h.textContent = want.text; h.className = want.up ? 'up' : want.side ? 'side' : ''; } }); if (want) { const [x, y] = R.project(...want.at); h.style.left = Math.max(want.up ? 90 : want.side ? 0 : 230, Math.min(innerWidth - 90, x)) + 'px'; h.style.top = y + 'px'; }
}

// ---- what happens
const hold = (ms, k = 1) => { stop = Math.max(stop, ms / 1000); void k; }, ease = (v, t) => { slow = v; slowT = t; }, once = (k, fn) => { if (!store.seen[k]) { store.seen[k] = 1; save(); fn(); } };
function happen(e) {
  V.event(e, g); if (demo) return; snd.sfx(e.k, e, g); const say = (...a) => dmd.say(...a);
  switch (e.k) {
    case 'floor': break; case 'plunge': store.seen.plunge = (store.seen.plunge ?? 0) + (e.pull > .3 ? 1 : 0); save(); break;
    case 'pad': if (!e.part.sling) pop('pads'); if (e.hot) say('PADS ON FIRE', '+' + e.add, { t: .5, rank: 0 }); break;
    case 'wound': say('GATES WOUND UP', '+' + e.worth, { t: .9, rank: 1 }); pop('gates'); break; case 'gate': pop('gates'); say(e.loaded ? 'SPARE BALL LOADED' : 'MULTIPLIER', '×' + e.ball.mult, { t: .9, rank: 1 }); if (e.loaded) pop('launch'); break;
    case 'catch': say('LAUNCHER', 'FLIP TO FIRE', { t: 2, rank: 1 }); break; case 'launch': store.seen.fire = (store.seen.fire ?? 0) + 1; save(); if (e.load) { say('SPARE BALLS', '+' + e.load, { rank: 2 }); call(e.load > 1 ? 'Two spare balls!' : 'Spare ball!', '', 'y'); } else say('FIRE!', '', { t: .7, rank: 1 }); pop('pads'); hold(40); break;
    case 'house': say('PAD GATE LAUNCHER', 'FULL HOUSE', { t: 1.6, rank: 3, flash: true }); call('Full house!', 'Next hit on the boss does double', 'p'); hold(70); ease(.35, .35); break;
    case 'boss': { if (e.spark) break; const k = Math.min(1, e.share * 6); hold(18 + k * 85); if (k > .35) ease(.3, .12 + k * .25); say(e.house ? 'FULL HOUSE HIT' : e.weak ? 'DOUBLE DAMAGE' : 'HIT', fmt(e.n), { t: .7 + k * .6, rank: e.n > 200 ? 2 : 1, flash: k > .35 }); break; }
    case 'stopped': say('ATTACK BROKEN OFF', 'DOUBLE', { t: 1.4, rank: 3, flash: true }); call('Keep it down!', 'Attack stopped, double damage', 'y'); hold(90); break;
    case 'windup': say('NOW! HIT THE BOSS', e.name.toUpperCase(), { t: 1.3, rank: 2, flash: true }); call(e.name, 'Hit the boss now to stop it', 'r'); break; case 'phase': say(BOSSES[g.floor].name.toUpperCase(), e.phase > 2 ? 'FURIOUS' : 'ANGRY', { rank: 3, flash: true }); hold(110); ease(.35, .4); break;
    case 'stuck': call('Earworm!', 'That flipper is weak for a while', 'r'); break; case 'bubbled': say('BUBBLE', '', { t: .8 }); break; case 'plug': say('PLUG PULLED', '', { rank: 2 }); break; case 'flipPoles': say('MAGNETS', e.pole > 0 ? 'PULL' : 'PUSH', { rank: 2 }); break; case 'freed': say('PART FREED', '+20', { rank: 2 }); break;
    case 'saved': say('BALL SAVED', '', { t: 1.5, rank: 3, flash: true }); call('Ball saved', '', 'y'); break; case 'spring': say('SPRING!', '', { rank: 2 }); break; case 'lost': if (e.lives > 0) say('BALL LOST', `${e.lives} LEFT`, { t: 1.8, rank: 4 }); break; case 'drain': if (e.last && g.saveT <= 0) ease(.25, .5); break;
    case 'ko': hold(260); ease(.22, 1.1); say(BOSSES[g.floor].name.toUpperCase(), 'KNOCKED OUT', { t: 4, rank: 9, flash: true }); call('Knocked out!', '', 'y'); if (g.floor + 1 > store.beaten) store.beaten = g.floor + 1; save(); snd.music.level.energy = 0; break;
    case 'next': say('EXTRA BALL', 'GOING UP', { t: 2, rank: 9 }); setTimeout(() => { if (!demo && g.mode === 'next') go(g.floor + 1); }, 750); break; case 'over': setTimeout(() => finish(false), 1100); break; case 'won': setTimeout(() => finish(true), 1500); break;
  }
}
function go(floor) { g.enter(floor); colours(floor); V.floor(floor, g.table); dmd.say(BOSSES[floor].flat.toUpperCase(), BOSSES[floor].name.toUpperCase(), { t: 2.2, rank: 5 }); call(BOSSES[floor].name, BOSSES[floor].line); setTimeout(() => { if (g.mode === 'intro') { V.bump(.9, 0, -1); snd.sfx('land', {}, g); } }, 1050); }
function begin(floor) { demo = false; layout(); ended = false; paused = false; $('sheet').hidden = true; document.body.classList.remove('on-title'); snd.wake(); g = new Game(floor); g.ev.length = 0; if (test) window.G.g = g; dmd.shown = 0; dmd.msg = null; for (const k in last) delete last[k]; release(); go(floor); snd.muffle(false); $('view').focus?.(); }
function title() { demo = true; layout(); ended = false; paused = false; $('sheet').hidden = true; document.body.classList.add('on-title'); g = new Game(start); g.ev.length = 0; if (test) window.G.g = g; g.modeT = 1.5; colours(start); V.floor(start, g.table); snd.muffle(false); $('best').textContent = store.best ? `Best score ${fmt(store.best)}` : ''; floors(); }
function floors() { $('floors').replaceChildren(...BOSSES.map((b, i) => { const e = document.createElement('button'); e.type = 'button'; e.setAttribute('aria-pressed', i === start); e.innerHTML = `${b.name}<span>${b.flat}${store.beaten > i ? ', beaten' : ''}</span>`; e.onclick = () => { if (start !== i) { start = i; snd.wake(); snd.sfx('click'); title(); $('floors').children[i].focus({ preventScroll: true }); } }; return e; })); }
function sheet(html, acts) { const p = $('sheet').firstElementChild; p.innerHTML = html; $('sheet').hidden = false; for (const [k, fn] of Object.entries(acts)) { const b = p.querySelector(`[data-do=${k}]`); if (b) b.onclick = () => { snd.wake(); snd.sfx('click'); fn(b); }; } p.querySelector('.big')?.focus({ preventScroll: true }); }
function pause(on = !paused) {
  if (demo || ended) return; paused = on; release(); snd.muffle(on); if (!on) { $('sheet').hidden = true; return; } const t = (k, name) => `<button type="button" class="plain" data-do="${k}" aria-pressed="${store[k]}">${name} ${store[k] ? 'on' : 'off'}</button>`, flip = (k, name, fn) => (b) => { store[k] = !store[k]; save(); b.textContent = `${name} ${store[k] ? 'on' : 'off'}`; b.setAttribute('aria-pressed', store[k]); fn(store[k]); };
  sheet(`<h2 id="stitle">Paused</h2><p>Pads add power and wind the gates. Gates multiply it and load the launchers. Launchers fire spare balls and set the pads on fire. Then hit the boss.</p><div class="row">${t('sound', 'Sound')}${t('music', 'Music')}<button type="button" class="plain" data-do="shake" aria-pressed="${!store.calm}">Shake ${store.calm ? 'off' : 'on'}</button></div><div class="row"><button type="button" class="big" data-do="back">Keep playing</button><button type="button" class="plain" data-do="again">Start over</button><button type="button" class="plain" data-do="quit">Title</button></div>`, { back: () => pause(false), again: () => begin(g.stats.started), quit: title, sound: flip('sound', 'Sound', snd.setSound), music: flip('music', 'Music', snd.setMusic), shake: (b) => { V.calm = store.calm = !store.calm; save(); b.textContent = `Shake ${store.calm ? 'off' : 'on'}`; b.setAttribute('aria-pressed', !store.calm); } });
}
function finish(won) {
  if (demo || ended) return; ended = true; release(); const s = g.stats, best = g.score > store.best; if (best) { store.best = Math.round(g.score); save(); } snd.muffle(!won); const B = BOSSES[g.floor], left = Math.ceil(g.boss.hp / g.boss.max * 100);
  sheet(`<h2 id="stitle">${won ? 'Peace and quiet' : 'Out of balls'}</h2><p>${won ? 'All three neighbours are out through the roof. The building is yours.' : `${B.name} had ${left}% left.`}</p><dl><div class="total"><dt>Score</dt><dd>${fmt(g.score)}</dd></div><div><dt>${best ? 'New best score' : 'Best score'}</dt><dd>${fmt(store.best)}</dd></div><div><dt>Biggest hit</dt><dd>${fmt(s.best)}</dd></div><div><dt>Full houses</dt><dd>${s.houses}</dd></div><div><dt>Attacks stopped</dt><dd>${s.stops}</dd></div></dl><div class="row"><button type="button" class="big" data-do="again">${won ? 'Play again' : 'Try again'}</button>${!won && g.floor !== g.stats.started ? '' : ''}<button type="button" class="plain" data-do="quit">Title</button></div>`, { again: () => begin(won ? 0 : g.floor), quit: () => { start = won ? 0 : g.floor; title(); } });
}

// ---- hands
let touch = matchMedia('(pointer: coarse)').matches; const MAP = { ArrowLeft: 'left', KeyA: 'left', KeyZ: 'left', ShiftLeft: 'left', ArrowRight: 'right', KeyD: 'right', Slash: 'right', ShiftRight: 'right', Space: 'pull', ArrowDown: 'pull', KeyS: 'pull', Enter: 'pull' };
const release = () => { keys.left = keys.right = keys.pull = false; held.clear(); };
addEventListener('keydown', (e) => { snd.wake(); if (e.code === 'Escape' || e.code === 'KeyP') { if (!demo && !ended) pause(); e.preventDefault(); return; } const k = MAP[e.code]; if (!k || demo || paused || ended || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (!e.repeat) { keys[k] = true; touch = false; } }); addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) { keys[k] = false; if (!demo && !paused && !ended) e.preventDefault(); } });
addEventListener('blur', () => { release(); if (!demo && !paused && !ended && !test) pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !demo && !ended && !test) pause(true); }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('resize', () => { if (V) layout(); });
const view = $('view'); view.addEventListener('pointerdown', (e) => { snd.wake(); if (demo || paused || ended) return; e.preventDefault(); touch = e.pointerType !== 'mouse' || touch; const w = g.waiting, lane = w && !w.auto && !g.live(); held.set(e.pointerId, lane ? 'pull' : e.button === 2 ? 'right' : e.pointerType === 'mouse' && e.button === 0 && !touch ? (e.clientX < innerWidth / 2 ? 'left' : 'right') : e.clientX < innerWidth / 2 ? 'left' : 'right'); try { view.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(k, (e) => held.delete(e.pointerId));
function input() { const I = { ...keys }; for (const k of held.values()) I[k] = true; for (const p of navigator.getGamepads?.() ?? []) { if (!p?.connected) continue; const b = (i) => p.buttons[i]?.pressed, on = b(0) || b(13) || (p.axes[1] ?? 0) > .6; if (b(4) || b(6) || b(14)) I.left = true; if (b(5) || b(7) || b(15) || b(1)) I.right = true; if (on) I.pull = true; if (b(9) && !input.was) pause(); input.was = b(9); } return I; }

// ---- the clock
// A computer that cannot keep up gets a less detailed picture, step by step.
let slowN = 0, seenN = 0; function pace(dt) { seenN++; if (dt > 1 / 48) slowN++; if (seenN < 90) return; if (slowN > 45 && R.scale > .55) { R.scale = Math.max(.5, R.scale * .78); R.size(); } seenN = slowN = 0; }
let before = 0, lt = 0; function frame(now) {
  requestAnimationFrame(frame); const rdt = Math.min(.05, (now - before) / 1000 || .016); before = now; if (paused) return; pace(rdt); let dt = rdt; if (stop > 0) { stop -= rdt; dt = rdt * .04; } else if (slowT > 0) { slowT -= rdt; dt = rdt * slow; } tick(dt, rdt);
}
function tick(dt, rdt = dt) {
  g.update(dt, demo ? bot.input(g, dt) : ended ? {} : input()); const ev = g.ev; g.ev = []; for (const e of ev) happen(e); if (demo) { if (['over', 'won', 'next'].includes(g.mode)) title(); lt += rdt; bulbs($('logo'), ['HIT THE', 'CEILING'], lt, ['255,60,150', '255,170,40']); } else panels(rdt);
  const L = snd.music.level; L.on = !ended || g.mode === 'won'; L.energy = demo ? 0 : g.mode === 'play' ? g.boss.phase : g.mode === 'intro' ? 1 : 0; L.hot = !demo && g.hot; V.frame(dt, rdt, g, snd.beat(V.time));
}
async function boot() {
  for (const [id, n] of [['pwind', TUNE.windMax], ['pload', TUNE.loadMax]]) $(id).replaceChildren(...Array.from({ length: n }, () => document.createElement('i'))); R = new Renderer(view); V = new View(R); V.calm = store.calm; snd.setSound(store.sound); snd.setMusic(store.music); dmd = new Dmd($('dmd')); await document.fonts.load('900 40px Inter'); await document.fonts.ready; await V.load(); layout(); if (test) window.G = { g, V, R, begin, title, keys, tick, snd, store, dmd, get paused() { return paused; }, freeze(v) { paused = v; } }; title(); $('start').onclick = () => { snd.wake(); snd.sfx('click'); begin(start); }; $('pauseb').onclick = () => pause(true); requestAnimationFrame((t) => { before = t; frame(t); $('loading').classList.add('gone'); $('start').focus({ preventScroll: true }); window.ready = true; }); try { sessionStorage.removeItem('hit-the-ceiling.tries'); } catch { /* private window */ }
}
boot().catch((e) => { console.error(e); $('loading').innerHTML = `<p>${/WebGL/.test(e.message) ? 'This game needs WebGL2, which this browser does not offer.' : 'Hit the Ceiling could not start. Reload the page to try again.'}</p>`; if (test) throw e; });

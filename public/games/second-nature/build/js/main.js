// The game around the rules: camera, tools, goals, the notebook and saving.
import { View, project, unproject, picture, LEVEL, SPRITE_FLOATS } from './view.js';
import { Scene } from './scene.js';
import { Sound } from './audio.js';
import { REGIONS, drawLand } from './land.js';
import { SHOWN } from './gallery.js';
import * as R from './rules.js';

const $ = (id) => document.getElementById(id), canvas = $('land'), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const use = (id) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
const LANDS = 60; // every land up to this number has been played to the end by the test bot
const KEY = 'second-nature', store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })();
store.music ??= .7; store.effects ??= .8; store.runs ??= {}; store.won ??= {}; store.known ??= {};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private window: play on without saving */ } };

const PAGES = [null, { name: 'Wake the land', line: 'Power, clean, water, green.' }, { name: 'More than grass', line: 'Marsh, wildflowers and woodland.' }, { name: 'Leave no trace', line: 'Bring animals home. Send every machine away.' }];
const DOES = { mast: 'Powers', purifier: 'Cleans', pump: 'Fills', sprinkler: 'Greens', mole: 'Digs', stone: 'Raises', reeds: 'Floods', hive: 'Flowers', ember: 'Burns', nursery: 'Plants', hut: 'Collects' };
const GLOW = { mast: [.98, .80, .36], purifier: [.80, .62, .92], pump: [.38, .76, .84], sprinkler: [.66, .90, .40], mole: [.86, .62, .40], stone: [.80, .80, .78], reeds: [.40, .82, .74], hive: [.98, .72, .38], ember: [.98, .46, .22], nursery: [.42, .74, .32], hut: [.98, .86, .52] };
const PICTURE = { stone: 'menhir', mole: 'mole1' }, face = (t) => PICTURE[t] ?? t, animal = (w) => `${w}0_still`;
const WASH = { mast: '#f1dfae', purifier: '#ddd0e4', pump: '#c4dfe0', sprinkler: '#d5e3b0', mole: '#e6cfb2', stone: '#d9d6cd', reeds: '#c6e0cf', hive: '#f5ddab', ember: '#f3c9a6', nursery: '#cddfad', hut: '#f1dfae' };

let view, scene, sound = new Sound(), game = null, mode = 'loading', aim = { tool: null, who: null, i: -1, dir: 1, shown: '' }, tab = 0, touch = false, last = 0, purse = 0, life = 0, rainFor = 0, dusk = .3, want = null, drift = 0, preview = null, checked = true;
const pointers = new Map(), held = new Set(), mouse = { x: innerWidth / 2, y: innerHeight / 2, on: false }, size = { w: 1, h: 1 };

// ---------- camera ----------
const minZoom = () => Math.max(17, Math.min(size.w / 52, size.h / 34)), maxZoom = 150;
const toLand = (x, y) => [view.cam.x + (x - size.w / 2) / view.cam.zoom, view.cam.y + (y - size.h / 2) / view.cam.zoom];
const toScreen = (i, up = 0) => { const [x, y] = scene.foot(i), [a, b] = project(x, y, scene.groundZ(i) + up); return [(a - view.cam.x) * view.cam.zoom + size.w / 2, (b - view.cam.y) * view.cam.zoom + size.h / 2]; };
function bound() { const c = view.cam, N = scene.N, W = N * Math.SQRT1_2; c.zoom = clamp(c.zoom, minZoom(), maxZoom); c.x = clamp(c.x, -W * .86, W * .86); c.y = clamp(c.y, 1, W * 1.34 - 1); }
function zoomAt(x, y, k) { const [a, b] = toLand(x, y); view.cam.zoom = clamp(view.cam.zoom * k, minZoom(), maxZoom); view.cam.x = a - (x - size.w / 2) / view.cam.zoom; view.cam.y = b - (y - size.h / 2) / view.cam.zoom; bound(); want = null; }
function goTo(i, zoom = view.cam.zoom) { const [x, y] = scene.foot(i), [a, b] = project(x, y, scene.groundZ(i)); want = { x: a, y: b, zoom }; }

// ---------- pictures for buttons ----------
function paint(c, name, fill = .94) { const p = picture(name), [x, y, w, h] = p.px, g = c.getContext('2d'), k = Math.min(c.width / w, c.height / h) * fill; g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(view.atlasImage, x, y, w, h, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k); return c; }
const icon = (name, s = 136, fill) => paint(el('canvas', { width: s, height: s }), name, fill);

// ---------- one region ----------
function open(id, fresh = false, seed = null) {
  const region = REGIONS.find((q) => q.id === id), run = !fresh && store.runs[id], n = run ? run.seed : seed ?? (store.won[id] || store.runs[id] ? 1 + Math.floor(Math.random() * LANDS) : FIRST[id]);
  const map = drawLand(region, n); game = { id, region, seed: n, map, state: run ? R.thaw(run.state) : R.begin(map), undo: [], idle: 0 }; purse = game.state.seeds;
  scene.speed = 1; scene.start(map, game.state); life = alivePart(); sound.life = life; scene.birds = game.state.page > 1; mode = 'play'; rainFor = 0; checked = true; tab = Math.min(2, game.state.page - 1); choose(null); $('title').classList.add('gone'); $('hud').hidden = false; $('stay').hidden = true; $('b-leave').hidden = true; document.body.className = touch ? 'touch' : '';
  const rocks = [...game.state.kind.keys()].filter((i) => game.state.kind[i] === R.ROCK), N = map.N, mid = (i) => Math.hypot(i % N - N / 2, ((i / N) | 0) - N / 2), at = rocks.sort((a, b) => mid(a) - mid(b))[0]; goTo(at); Object.assign(view.cam, { x: want.x, y: want.y - 2, zoom: minZoom() }); want.zoom = clamp(Math.min(size.w / 19, size.h / 11), 40, 74);
  save(); refresh(); if (!run) banner(PAGES[1], 'Page one', region.name); advise();
}
const FIRST = { valley: 3, fen: 2, heights: 1 };
const alivePart = () => { const c = R.census(game.state); return clamp(c.green / game.state.land * 1.05, 0, 1); };
function save() { if (!game || game.over) return; store.runs[game.id] = { seed: game.seed, state: R.freeze(game.state) }; keep(); }

// ---------- choosing and placing ----------
function choose(tool, who = null) { if (aim.tool === tool && aim.who === who) tool = who = null; aim.tool = tool; aim.who = who; aim.shown = ''; if (touch) aim.i = -1; preview = null; scene?.show(null, null); if (scene) scene.marks = []; canvas.classList.toggle('aim', !!(tool || who) && !touch); spots(); tray(); tip(); if (tool || who) sound.play('tick'); }
/** Rings on the few places a tool could stand, when they are easy to miss. */
function spots() {
  if (!scene || !game) return; const s = game.state, all = [...s.kind.keys()]; let l = [];
  if (aim.who) l = all.filter((i) => R.home(s, aim.who, i).ok); else if (aim.tool === 'mast' || aim.tool === 'hive' || aim.tool === 'nursery') l = all.filter((i) => { const w = R.refuse(s, aim.tool, i); return !w || w === 'Not enough seeds'; });
  if (aim.tool === 'hive') l = l.filter((i) => s.prop[i] === R.TREE); aim.places = l.length; const most = aim.who ? 26 : 90; if (l.length > most) { const step = l.length / most; l = Array.from({ length: most }, (_, k) => l[Math.floor(k * step)]); } scene.marks = l;
}
const zone = (s, t, i) => t === 'purifier' || t === 'pump' ? [...s.kind.keys()].filter((j) => R.powered(s, j)) : t === 'sprinkler' ? [...s.kind.keys()].filter((j) => R.watered(s, j)) : t === 'hut' ? (i < 0 || R.refuse(s, 'hut', i) ? [] : [...R.walk(s, i).d.keys()]) : i >= 0 && R.TOOLS[t].reach && t !== 'mole' && t !== 'ember' ? R.around(s, i, R.TOOLS[t].reach) : [];
/** Works out exactly what would happen on the tile under the pointer. */
function look() {
  if (mode !== 'play') return; const s = game.state, i = aim.i, key = `${aim.tool}|${aim.who}|${i}|${aim.dir}|${s.placed}|${s.homes.length}|${s.away}|${s.seeds}`; if (key === aim.shown) return; aim.shown = key; const tag = $('tag'), say = tag.firstElementChild; preview = null; say.replaceChildren(); tag.className = '';
  if (aim.tool) {
    const t = aim.tool; if (i < 0) { scene.show(null, zone(s, t, i), GLOW[t]); return; } preview = R.preview(s, t, i, aim.dir); let lit = preview.tiles, n = lit.length;
    if (t === 'mole' && !preview.ok && R.refuse(s, 'mole', i, aim.dir) === 'No way through in this direction') for (let d = 0; d < 4; d++) if (!R.refuse(s, 'mole', i, d)) { aim.dir = d; aim.shown = ''; return look(); }
    if (t === 'mast') { lit = R.around(s, i, R.TOOLS.mast.reach).filter((j) => !R.powered(s, j)); n = lit.length; } else if (t === 'hut' && preview.ok) { lit = R.collects(s, i).list.map((q) => q.m); n = lit.length; } else if (t === 'mole') { lit = R.channel(s, i, aim.dir); n = lit.length; }
    scene.show(preview.ok || t === 'mast' && preview.why === 'Not enough seeds' ? lit : null, zone(s, t, i), GLOW[t]);
    if (preview.ok) { const rain = preview.big.includes('rain'); say.append(el('span', { className: 'good', textContent: t === 'stone' ? 'Raises an outcrop' : `${DOES[t]} ${n} ${t === 'hut' ? (n === 1 ? 'machine' : 'machines') : n === 1 ? 'tile' : 'tiles'}` })); if (preview.gain > 0) say.append(el('span', { textContent: `  +${preview.gain} seeds` })); for (const b of preview.big) if (b !== 'page' || !rain) say.append(el('div', { className: 'good', textContent: { mist: 'Brings back the mist', rain: 'Brings back the rain', page: 'Turns the page' }[b] })); tag.className = 'ok' + (t === 'mole' ? ' turns' : ''); }
    else { say.append(el('span', { className: 'bad', textContent: preview.why })); if (t === 'mole') tag.className = 'turns'; }
  } else if (aim.who) {
    if (i < 0) { scene.show(null, null); return; } const h = R.home(s, aim.who, i), a = R.ANIMALS[aim.who], K = { meadow: (j) => s.cover[j] === R.MEADOW, open: (j) => s.cover[j] === R.MEADOW || s.cover[j] === R.GRASS, wood: (j) => s.cover[j] === R.WOOD, marsh: (j) => s.cover[j] === R.MARSH, ruin: (j) => s.prop[j] === R.RUIN };
    scene.show(h.tiles.filter((j) => h.wants.some((w) => w.k === 'water' ? s.kind[j] === R.BED && s.wet[j] : s.kind[j] === R.LAND && K[w.k](j))), h.tiles, h.ok ? [.62, .90, .40] : [.98, .80, .40]); preview = h;
    if (h.ok) say.append(el('div', { className: 'good', textContent: 'A good home' })); else if (h.why !== 'Not quite home') say.append(el('div', { className: 'bad', textContent: h.why }));
    for (const w of h.wants) { const d = el('div', { className: 'li ' + (w.ok ? 'good' : 'bad') }); d.append(use(w.ok ? 'i-check' : 'i-cross'), `${R.WANTS[w.k][0].toUpperCase()}${R.WANTS[w.k].slice(1)} ${Math.min(w.have, 99)} of ${w.need}`); say.append(d); }
    if (a.quiet) { const d = el('div', { className: 'li ' + (h.noisy ? 'bad' : 'good') }); d.append(use(h.noisy ? 'i-cross' : 'i-check'), h.noisy ? `Quiet: ${h.noisy} ${h.noisy === 1 ? 'machine' : 'machines'} too close` : 'Quiet'); say.append(d); } tag.className = h.ok ? 'ok' : '';
  } else { const m = i >= 0 && R.machineAt(s, i); scene.show(null, m ? m === 'hut' ? zone(s, m, i) : R.around(s, i, R.TOOLS[m].reach) : null); if (m) say.append(el('span', { textContent: R.TOOLS[m].name })); }
}
function put() {
  if (mode !== 'play' || aim.i < 0 || !(aim.tool || aim.who)) return; look(); const s = game.state, i = aim.i; if (!preview?.ok) { sound.play('no'); nudge(); return; }
  game.undo.push(R.copy(s)); if (game.undo.length > 60) game.undo.shift();
  if (aim.who) { const who = aim.who; R.settleIn(s, who, i); scene.welcome(who, i); sound.play('home'); seeds(i, 40, .3); note(`The ${R.ANIMALS[who].name.toLowerCase()} is home. ${R.ANIMALS[who].line}`, animal(who)); choose(null); }
  else {
    const tool = aim.tool, before = s.seeds, log = R.place(s, tool, i, aim.dir); scene.act(s, tool, i, log, aim.dir); const gain = s.seeds - before + R.TOOLS[tool].cost; if (gain > 0) seeds(i, gain, 1.5, log); happen(log); store.known[tool] = 1;
    if (s.seeds < R.TOOLS[tool].cost || tool === 'mole') choose(null); else spots(); if (touch) aim.i = -1;
  }
  aim.shown = ''; aim.just = i; checked = false; save(); refresh(); advise();
}
function happen(log) {
  for (const q of log) {
    if (q.what === 'mist') setTimeout(() => { sound.play('mist'); banner({ name: 'Mist in the morning', line: 'The air is damp again. Grass now creeps into clean soil by itself.' }, 'The weather is waking'); }, 1600);
    if (q.what === 'rain') { rainFor = 13; sound.play('rain'); setTimeout(() => banner({ name: 'Rain', line: 'It falls on everything you had not reached yet.' }, 'After all this time'), 700); }
    if (q.what === 'page') setTimeout(() => { if (!game || mode !== 'play') return; sound.play('chapter'); banner(PAGES[q.to], q.to === 2 ? 'Page two' : 'Page three', null); scene.birds = true; tab = q.to - 1; choose(null); refresh(); advise(); }, log.some((k) => k.what === 'rain' || k.what === 'mist') ? 8200 : 2600);
  }
}
function undo() { if (mode !== 'play' || !game.undo.length) return; game.state = game.undo.pop(); scene.rewind(game.state); sound.play('back'); aim.shown = ''; checked = true; tab = Math.min(tab, game.state.page - 1); save(); spots(); refresh(); advise(); }
function turn() { aim.dir = (aim.dir + 1) % 4; aim.shown = ''; sound.play('tick'); }
function nudge() { const t = $('tag').firstElementChild; t.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 180); }
/** Seeds fly up from the land to the counter. */
function seeds(i, n, wait, log) {
  const from = log?.filter((q) => q.what === 'cover').map((q) => q.i) ?? [], count = Math.min(9, Math.ceil(n / 14)), to = $('purse').getBoundingClientRect();
  for (let k = 0; k < count; k++) setTimeout(() => { if (mode !== 'play') return; const [x, y] = toScreen(from.length ? from[Math.floor(Math.random() * from.length)] : i, .4), f = el('div', { className: 'fly' }); f.append(use('i-seed')); document.body.append(f); const X = to.left + 18, Y = to.top + 18; f.animate([{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0 }, { transform: `translate(${x + 20}px,${y - 46}px) scale(1.25)`, opacity: 1, offset: .25 }, { transform: `translate(${(x + X) / 2}px,${(y + Y) / 2 - 70}px) scale(1.1)`, opacity: 1, offset: .65 }, { transform: `translate(${X}px,${Y}px) scale(.6)`, opacity: .4 }], { duration: 1150, easing: 'ease-in-out' }).onfinish = () => f.remove(); }, wait * 1000 + k * 90);
}

// ---------- the interface ----------
function refresh() { goals(); tray(); tip(); }
function goals() {
  const s = game.state, c = R.census(s), P = PAGES[s.page], woods = { autumn: 'maple0', summer: 'oak0', highland: 'pine0' }[game.region.woods], bar = (pic, name, have, need, color, unit = '%') => { const f = clamp(have / need, 0, 1), d = el('div', { className: 'goal' + (f >= 1 ? ' done' : '') }), i = el('i'); i.style.width = f * 100 + '%'; i.style.setProperty('--c', color); d.append(icon(pic, 68), el('div', {}, el('span', {}, name, el('b', { textContent: unit === '%' ? `${Math.floor(f * 100)}%` : have > need ? `${have} home` : `${have} of ${need}` })), el('div', { className: 'bar' }, i))); return d; };
  const box = $('goals'); box.replaceChildren(el('small', { textContent: `${game.region.name} · page ${['', 'one', 'two', 'three'][s.page]}` }), el('h1', { textContent: P.name }));
  if (s.page === 1) box.append(bar('bush0', 'Green land', c.green, s.need.green, '#79a84c')); else if (s.page === 2) box.append(bar('reed0', 'Marsh', c.marsh, s.need.marsh, '#4c9f9a'), bar('bloom0', 'Wildflowers', c.meadow, s.need.meadow, '#d98f2b'), bar(woods, 'Woodland', c.wood, s.need.wood, '#6d8c36'));
  else { const left = R.remaining(s), all = left.machines + s.away; box.append(bar('deer0_still', 'Animals home', s.homes.length, R.MIN_ANIMALS, '#b9713a', 'n'), bar('crate', 'Packed up', s.away, Math.max(1, all), '#d98f2b', 'n')); }
  $('damp').style.width = c.damp + '%'; $('dampn').textContent = c.damp + '%'; $('gauge').title = `The air is ${c.damp}% damp. Mist at ${R.DAMP.mist}%, rain at ${R.DAMP.rain}%.`; for (const [id, at, met] of [['m-mist', R.DAMP.mist, s.mist], ['m-rain', R.DAMP.rain, s.rain]]) { $(id).style.left = at + '%'; $(id).className = met ? 'met' : ''; }
  $('b-leave').hidden = !(R.remaining(s).ready && mode === 'play');
}
function tray() {
  if (!game) return; const s = game.state, names = ['Machines', 'Growing', 'Going home']; const tabs = $('tabs'); tabs.hidden = s.page === 1;
  tabs.replaceChildren(...names.slice(0, s.page).map((n, k) => { const b = el('button', { textContent: n, role: 'tab', onclick: () => { tab = k; choose(null); sound.play('page'); refresh(); } }); b.setAttribute('aria-selected', k === tab); if (k !== tab && k + 1 === s.page && !Object.keys(R.TOOLS).some((t) => R.TOOLS[t].page === s.page && store.known[t])) b.className = 'fresh'; return b; }));
  const box = $('tray'), at = box.scrollLeft, list = Object.keys(R.TOOLS).filter((t) => R.TOOLS[t].page === tab + 1), cards = list.map((t, k) => { const T = R.TOOLS[t], b = el('button', { className: 'card' + (s.seeds < T.cost ? ' poor' : ''), onclick: () => choose(t) }); b.setAttribute('aria-label', `${T.name}, ${T.cost} seeds`); b.setAttribute('aria-pressed', aim.tool === t); b.style.setProperty('--wash', WASH[t]); b.append(icon(face(t)), el('em', { textContent: k + 1 }), el('b', {}, use('i-seed'), String(T.cost))); b.onpointerenter = () => tip(t); b.onpointerleave = () => tip(); return b; });
  if (tab === 2) for (const [who, a] of Object.entries(R.ANIMALS)) { const home = s.homes.some((q) => q.who === who), b = el('button', { className: 'card' + (home ? ' home' : ''), disabled: home, onclick: () => choose(null, who) }); b.setAttribute('aria-label', `${a.name}${home ? ', home' : ''}`); b.setAttribute('aria-pressed', aim.who === who); b.append(icon(animal(who), 136, .8), el('em', { textContent: cards.length + 1 }), el('b', { textContent: home ? 'Home' : a.name.split(' ').pop().replace(/^./, (l) => l.toUpperCase()) })); b.onpointerenter = () => tip(null, who); b.onpointerleave = () => tip(); cards.push(b); }
  const back = el('button', { className: 'tool', title: 'Undo (Z)', disabled: !game.undo.length, onclick: undo }); back.setAttribute('aria-label', 'Undo'); back.append(use('i-undo')); box.replaceChildren(...cards, back); box.scrollLeft = at;
}
function tip(tool = aim.tool, who = aim.who) {
  const box = $('tip'); if (!game || !(tool || who)) { box.hidden = true; return; } box.hidden = false;
  if (tool) { const T = R.TOOLS[tool]; box.replaceChildren(el('h3', { textContent: T.name }), el('p', { textContent: T.line }), el('small', { textContent: `Goes on ${T.on}.${tool === 'mole' ? (touch ? '' : ' Press R or right-click to turn it.') : ''}${tool === 'ember' && R.fire(game.state) < R.TOOLS.ember.reach ? ' The air is damp now, so fires stay small.' : ''}` })); }
  else { const a = R.ANIMALS[who], w = Object.entries(a.wants).map(([k, n]) => `${n} ${R.WANTS[k]}`).join(', '); box.replaceChildren(el('h3', { textContent: a.name }), el('p', { textContent: a.line }), el('small', { textContent: `Within ${Math.round(a.reach)} tiles: ${w}${a.quiet ? ', and no machines close by' : ''}.${who === aim.who ? aim.places ? ` ${aim.places} good ${aim.places === 1 ? 'place' : 'places'} ringed on the land.` : ' Nowhere suits them yet.' : ''}` })); }
}
let bannerOff = 0; function banner(P, small, extra) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.children[0].textContent = extra ?? small; b.children[1].textContent = P.name; b.children[2].textContent = P.line; b.hidden = false; clearTimeout(bannerOff); bannerOff = setTimeout(() => (b.hidden = true), 6400); }
function note(text, pic = 'porter1') { const n = $('note'); if (n.dataset.text === text) return; n.dataset.text = text; n.children[1].textContent = text; paint(n.children[0], pic); n.hidden = !text; n.classList.remove('new'); void n.offsetWidth; n.classList.add('new'); }
/** One quiet suggestion at a time, for whoever has not done a thing before. */
function advise() {
  const s = game.state, has = (t) => R.machines(s, t).length > 0, c = R.census(s), K = store.known; let t = '';
  if (s.page === 1) t = !has('mast') ? 'Nothing grows here. Let us start with some wind: put a Windmast on one of the ringed outcrops.' : !has('purifier') ? 'Now there is power inside the dashed line. Set a Purifier there. The bright tiles are exactly what it will clean.' : !has('pump') ? 'That dry hollow was a river. A Pump on its bed, inside the dashed line, will fill it. Water runs level or down, never up.' : !has('sprinkler') ? 'A Sprinkler turns clean soil green, as long as water is near. Every green tile gives seeds back.' : c.green < s.need.green * .3 ? 'That is the whole trick: power, clean, water, green. Try high ground for sprinklers, because their water runs downhill.' : !K.mole && c.green < s.need.green * .75 ? 'Too far from water? A Mole digs the river closer. And a Standing stone makes an outcrop where you need wind.' : '';
  else if (s.page === 2) t = !has('reeds') && c.marsh < s.need.marsh ? 'Grass is a start, but not a home. A Reed raft by the water turns low ground into marsh.' : !has('hive') && c.meadow < s.need.meadow ? 'The old trees are alive again. Hang a Beehive in one and the grass around it will flower.' : !K.ember && c.wood < s.need.wood ? 'Woods want rich ash. Light an Ember on open grass. Fire climbs, but it will not cross water or come downhill.' : c.ash && !has('nursery') ? 'Good ash. A Nursery on it raises woodland all around.' : '';
  else { const left = R.remaining(s); t = !s.homes.length ? 'Look who is waiting at the edge of the map. Pick an animal, then find it somewhere with everything it needs. Shy ones wait until the machines nearby are gone.' : left.machines && !has('hut') ? 'Our work is done, so we should tidy up. Porters from a Hut walk out and carry every machine home. They cannot swim.' : left.ready ? 'Nothing here needs us any more. Call the dandelion when you have looked your fill.' : left.animals && !left.machines ? `Room for ${left.animals} more. The old machines still work if a home needs a little more marsh or wood.` : ''; }
  if (!t || store.quiet) $('note').hidden = true, $('note').dataset.text = ''; else note(t);
}

// ---------- the field guide ----------
const GROUND = { barren: ['Poisoned ground', 'dead0', 'Cracked and sour. A Purifier with power draws the poison out.'], soil: ['Clean soil', 'pebble1', 'Ready to grow. A Sprinkler near water will green it. Once the mist is back, grass creeps in by itself.'], grass: ['Grassland', 'tuft1', 'Where everything else starts: marsh, wildflowers, and woodland by way of fire.'], marsh: ['Marsh', 'reed0', 'Made by a Reed raft from low grass near water. It wets the air more than anything else.'], meadow: ['Wildflowers', 'bloom0', 'Bees carry them over grass from any tree with a Beehive.'], ash: ['Ash', 'burnt0', 'What an Ember leaves behind. Rich, and good for one thing: a Nursery.'], wood: ['Woodland', 'maple0', 'Grown by a Nursery on ash. Woods hold the damp in the air.'], ruin: ['Ruins', 'ivy0', 'Someone lived here once. Leave them be. Foxes like them.'] };
const SKY = { damp: ['Damp air', 'lily0', `Water, marsh and woodland all wet the air. At ${R.DAMP.mist}% mist comes back. At ${R.DAMP.rain}%, once you have turned the first page, it rains.`], mist: ['Mist', 'fern0', 'From now on, grass creeps one tile into clean soil every time you place something.'], rain: ['Rain', 'willow1', 'It cleans and greens whatever you never reached and fills every river bed.'], fire: ['Fire and damp', 'ember', `Above ${R.DAMP.wet}% damp, fires go out after two tiles. Plan your woodland before the marsh, or light several small ones.`] };
function guide(k = 'mast') {
  const book = $('book'), index = el('div', { className: 'index' }), right = el('div', { className: 'paper leafs' }), add = (title, list) => { index.append(el('h3', { textContent: title })); for (const [id, pic, name] of list) { const b = el('button', { onclick: () => { sound.play('page'); show(id); } }, icon(pic, 132, .86), name); b.dataset.id = id; index.append(b); } };
  const show = (id) => {
    for (const b of index.querySelectorAll('button')) b.setAttribute('aria-current', b.dataset.id === id); const T = R.TOOLS[id], A = R.ANIMALS[id], G = GROUND[id] ?? SKY[id], pic = T ? face(id) : A ? animal(id) : G[1], plate = icon(pic, 420, .86), dl = el('dl'), row = (a, b) => dl.append(el('dt', { textContent: a }), el('dd', { textContent: b }));
    if (T) { row('Costs', `${T.cost} seeds`); row('Goes on', T.on); if (T.reach) row('Reaches', id === 'hut' ? 'about 15 steps on foot, cliffs count triple' : `${Math.round(T.reach)} tiles`); if (['sprinkler', 'purifier', 'reeds', 'hive', 'nursery'].includes(id)) row('Leaves', 'its work behind when it is packed up'); } if (A) { for (const [w, n] of Object.entries(A.wants)) row(R.WANTS[w][0].toUpperCase() + R.WANTS[w].slice(1), `${n} ${n === 1 ? 'tile' : 'tiles'} or more`); row('Within', `${Math.round(A.reach)} tiles`); if (A.quiet) row('Quiet', `no machines within ${A.quiet} tiles`); }
    right.replaceChildren(el('div', { className: 'plate' }, plate), el('h2', { textContent: T?.name ?? A?.name ?? G[0] }), el('p', { textContent: T?.line ?? A?.line ?? G[2] }), dl); right.scrollTop = 0;
  };
  add('Machines', Object.entries(R.TOOLS).map(([id, t]) => [id, face(id), t.name])); add('Ground', Object.entries(GROUND).map(([id, g]) => [id, g[1], g[0]])); add('Weather', Object.entries(SKY).map(([id, g]) => [id, g[1], g[0]])); add('Animals', Object.entries(R.ANIMALS).map(([id, a]) => [id, animal(id), a.name]));
  const shut = el('button', { className: 'round shut', onclick: () => book.close() }, use('i-cross')); shut.setAttribute('aria-label', 'Close'); book.replaceChildren(el('div', { className: 'bookish' }, el('div', { className: 'paper leafs' }, el('h2', { textContent: 'Field guide' }), index), right, shut)); show(k); if (!book.open) book.showModal(); sound.play('page');
}
function menu() {
  const m = $('menu'), playing = mode === 'play' || mode === 'stay', slide = (name, k) => { const r = el('input', { type: 'range', min: 0, max: 100, value: store[k] * 100 }); r.oninput = () => { store[k] = r.value / 100; sound.start(); sound.set(store.music, store.effects); keep(); }; r.onchange = () => sound.play('tick'); return el('label', { className: 'row' }, name, r); }, hints = el('input', { type: 'checkbox', checked: !store.quiet }); hints.onchange = () => { store.quiet = !hints.checked; keep(); if (mode === 'play') advise(); };
  const go = (text, quiet, fn) => el('button', { className: 'go' + (quiet ? ' quiet' : ''), textContent: text, onclick: () => { m.close(); fn?.(); } }), box = el('div', { className: 'paper sheet' }, el('h2', { textContent: playing ? game.region.name : 'Sound and options' }), slide('Music', 'music'), slide('Sounds', 'effects'), el('label', { className: 'row' }, 'Show suggestions', hints));
  if (!touch) box.append(el('p', { className: 'row', textContent: 'Drag to look around, scroll to zoom. Number keys pick a tool, R turns it, Z undoes, H opens the guide.' }));
  box.append(go(playing ? 'Carry on' : 'Done')); if (mode === 'play') box.append(go('Start this land again', true, () => { const n = game.seed; delete store.runs[game.id]; open(game.id, true, n); }), go('Try a different land', true, () => { const id = game.id; store.won[id] ??= 0; open(id, true, 1 + (game.seed * 7 + 3) % LANDS); })); if (playing) box.append(go('Save and go to the title', true, home)); m.replaceChildren(box); m.showModal(); sound.play('page');
}

// ---------- leaving ----------
function leave() {
  if (mode !== 'play' || !R.remaining(game.state).ready) return; mode = 'leaving'; choose(null); $('hud').hidden = true; $('tag').hidden = true; $('banner').hidden = true; $('note').hidden = true; const N = scene.N, i = N * (N >> 1) + (N >> 1); scene.centre = scene.foot(i); goTo(i, clamp(Math.min(size.w / 26, size.h / 13), 26, 60)); game.state.left = 1; const st = game.state; for (let j = 0; j < st.cover.length; j++) if (st.cover[j] === R.ASH) st.cover[j] = R.GRASS; scene.match(st); delete store.runs[game.id]; store.won[game.id] = (store.won[game.id] ?? 0) + 1; keep();
  scene.depart(() => { mode = 'after'; report(); });
}
/** A picture of the land with a paper border, taken while the frame is still there. */
function postcard(w = 1280, h = 720, caption = true) {
  const old = { ...view.cam }, was = { ...size }, c = el('canvas', { width: w, height: h + (caption ? 74 : 0) }), g = c.getContext('2d'), k = Math.min(1, w / size.w); view.cam.zoom = old.zoom * Math.max(.6, h / size.h * .9) / Math.max(k, .01) * k; view.resize(w, h, 1); view.draw(scene.time, scene.moves); g.fillStyle = '#f4ead4'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, caption ? 18 : 0, caption ? 18 : 0, w - (caption ? 36 : 0), h - (caption ? 36 : 0) + (caption ? 18 : 0));
  if (caption) { g.fillStyle = '#3f3327'; g.font = 'italic 30px Palatino, "Palatino Linotype", Georgia, serif'; g.fillText(`${game.region.name}, as we left it`, 26, h + 46); g.textAlign = 'right'; g.font = '20px Palatino, "Palatino Linotype", Georgia, serif'; g.fillStyle = '#7d6a54'; g.fillText('Second Nature', w - 26, h + 46); }
  Object.assign(view.cam, old); view.resize(was.w, was.h, dpr()); view.draw(scene.time, scene.moves); return c;
}
function report() {
  const s = game.state, c = R.census(s), box = $('report'), pic = postcard(1280, 560, false); pic.className = 'shot'; const who = el('div', { className: 'who' }, ...Object.keys(R.ANIMALS).map((w) => { const k = icon(animal(w), 148, .86); if (!s.homes.some((q) => q.who === w)) k.className = 'none'; k.title = R.ANIMALS[w].name; return k; })), stat = (n, t) => el('span', {}, el('b', { textContent: n }), ' ' + t);
  const missing = 6 - s.homes.length; box.replaceChildren(el('div', { className: 'paper sheet' }, pic, el('h2', { textContent: `${game.region.name} can look after itself` }), el('div', { className: 'stats' }, stat(`${Math.round(c.green / s.land * 100)}%`, 'of the land is green'), stat(s.placed, 'things placed'), stat(s.away, 'machines sent home'), s.parcels ? stat(s.parcels, s.parcels === 1 ? 'parcel of seeds' : 'parcels of seeds') : null, stat(`${s.homes.length} of 6`, 'animals home')), who, el('p', { textContent: missing ? '' : 'Every one of them came home.' }), el('div', { className: 'two' }, el('button', { className: 'go', textContent: 'Stay a while', onclick: () => { box.close(); stay(); } }), el('button', { className: 'go quiet', textContent: 'Another land', onclick: () => { box.close(); home(); } })))); box.oncancel = (e) => e.preventDefault(); box.showModal(); sound.play('chapter');
}
function stay() { mode = 'stay'; $('hud').hidden = true; $('stay').hidden = false; $('note').hidden = true; dusk = $('s-time').value / 100; scene.fluffy = true; drift = 0; want = { x: view.cam.x, y: view.cam.y, zoom: clamp(Math.min(size.w / 15, size.h / 9), 46, 92) }; }

// ---------- the title ----------
function home() {
  mode = 'title'; game = null; choose(null); $('hud').hidden = true; $('stay').hidden = true; $('tag').hidden = true; $('banner').hidden = true; $('title').classList.remove('gone'); want = null; rainFor = 0; const d = SHOWN[0], map = drawLand(REGIONS.find((q) => q.id === d.id), d.seed), s = R.thaw(d.state); scene.start(map, s); scene.birds = true; scene.fluffy = true; life = 1; dusk = .62; const p = project(d.at[0], d.at[1], .6); Object.assign(view.cam, { x: p[0], y: p[1], zoom: clamp(Math.min(size.w / 17, size.h / 9.5), 40, 92) }); cards();
}
function cards() {
  $('cards').replaceChildren(...REGIONS.map((q) => { const run = store.runs[q.id], won = store.won[q.id], pic = (k) => { const i = el('img', { src: `img/${q.id}${k}.webp`, alt: '', loading: 'lazy' }); return i; }, b = el('button', { className: 'paper region' + (won ? ' won' : ''), onclick: () => { sound.start(); sound.set(store.music, store.effects); sound.play('page'); open(q.id); } }, el('div', { className: 'shot' }, pic(0), pic(1)), el('h2', { textContent: q.name }), el('p', { textContent: q.line }), el('strong', { textContent: run ? `Carry on, page ${['', 'one', 'two', 'three'][run.state.page]}` : won ? `Restored${won > 1 ? ` ${won} times` : ''}. Visit another` : 'Begin' })); return b; }));
}

// ---------- hands ----------
const busy = () => $('book').open || $('menu').open || $('report').open;
/** The tile under a point. Tools with only a few places to stand jump to the nearest ring. */
const tileAt = (x, y) => {
  const i = scene.pick(...toLand(x, y)); if (aim.tool !== 'mast' && aim.tool !== 'hive' || scene.marks.includes(i)) return i;
  let best = i, d = view.cam.zoom * .95; for (const m of scene.marks) { const [a, b] = toScreen(m, .3), e = Math.hypot(a - x, (b - y) * 1.2); if (e < d) { d = e; best = m; } } return best;
};
let pinch = 0, moved = 0, downAt = 0;
canvas.addEventListener('pointerdown', (e) => {
  sound.start(); sound.set(store.music, store.effects); canvas.focus({ preventScroll: true }); setTouch(e.pointerType !== 'mouse'); canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = pointers.size > 1 ? 99 : 0; downAt = performance.now(); if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } Object.assign(mouse, { x: e.clientX, y: e.clientY, on: true, key: false });
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId); Object.assign(mouse, { x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse' || mouse.on, key: false }); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.hypot(dx, dy);
  if (pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch); pinch = d; view.cam.x -= dx / 2 / view.cam.zoom; view.cam.y -= dy / 2 / view.cam.zoom; bound(); }
  else if (moved > (touch ? 9 : 5) && (mode === 'play' || mode === 'stay')) { view.cam.x -= dx / view.cam.zoom; view.cam.y -= dy / view.cam.zoom; want = null; bound(); canvas.classList.add('drag'); }
});
const lift = (e) => {
  if (!pointers.delete(e.pointerId)) return; if (!pointers.size) canvas.classList.remove('drag'); if (e.type === 'pointercancel' || moved > (touch ? 9 : 5) || mode !== 'play') return;
  if (e.button === 2) { if (aim.tool === 'mole') turn(); else choose(null); return; } if (e.button) return; const i = tileAt(e.clientX, e.clientY);
  if (touch && (aim.tool || aim.who)) { if (i === aim.i) put(); else { aim.i = i; sound.play('tick'); } } else { aim.i = i; if (aim.tool || aim.who) put(); }
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('pointerleave', () => { if (!pointers.size) mouse.on = false; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (mode === 'play' || mode === 'stay') zoomAt(e.clientX, e.clientY, Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0016)); }, { passive: false });
const setTouch = (on) => { if (touch === on) return; touch = on; document.body.classList.toggle('touch', on); canvas.classList.toggle('aim', !on && !!(aim.tool || aim.who)); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key.toLowerCase() === 'z' && !busy()) { e.preventDefault(); undo(); } return; } if (busy()) return; const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', '+', '=', '-'].includes(k) && e.target.tagName !== 'INPUT') { held.add(k); if (k.startsWith('arrow')) e.preventDefault(); if (mode === 'play') mouse.key = mouse.key || !mouse.on; }
  if (mode !== 'play') { if (k === 'escape' && mode === 'stay') home(); return; }
  if (/^[1-9]$/.test(k)) $('tray').querySelectorAll('.card')[k - 1]?.click(); else if (k === 'r') turn(); else if (k === 'z') undo(); else if (k === 'h') guide(); else if (k === 'tab' && e.target === canvas) return; else if (k === 'escape') { if (aim.tool || aim.who) choose(null); else menu(); } else if ((k === 'enter' || k === ' ') && (e.target === canvas || e.target === document.body)) { e.preventDefault(); put(); }
});
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear()); document.addEventListener('visibilitychange', () => { if (!sound.ac) return; if (document.hidden) sound.ac.suspend(); else sound.ac.resume(); });
$('b-guide').onclick = () => guide(); $('b-menu').onclick = menu; $('t-guide').onclick = () => guide(); $('t-options').onclick = menu; $('b-leave').onclick = leave; $('note').children[2].onclick = () => { $('note').hidden = true; }; $('b-place').onclick = put; $('b-turn').onclick = turn; $('s-back').onclick = home; $('s-time').oninput = () => { dusk = $('s-time').value / 100; }; $('s-card').onclick = () => postcard().toBlob((b) => { const a = el('a', { href: URL.createObjectURL(b), download: `second-nature-${game.id}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); });
for (const d of [$('book'), $('menu')]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

// ---------- light and weather ----------
const DAY = [[1.04, .90, .84], [1.05, 1.01, .95], [1.02, 1.02, 1], [1.10, .95, .78], [.96, .70, .70], [.40, .47, .76]];
function weather(dt) {
  const goal = mode === 'title' || mode === 'stay' || mode === 'after' || mode === 'leaving' ? 1 : alivePart(); life += (goal - life) * Math.min(1, dt * .5); rainFor = Math.max(0, rainFor - dt); const wet = clamp(rainFor / 3, 0, 1) * clamp((13 - rainFor) / 1.6, 0, 1), s = game?.state;
  view.rain += (wet - view.rain) * Math.min(1, dt * 2); view.sat = lerp(.82, 1.0, life) - .12 * view.rain; let L = mode === 'title' || mode === 'stay' ? (() => { const k = clamp(dusk, 0, 1) * 4.999, i = Math.floor(k); return DAY[i].map((v, n) => lerp(v, DAY[i + 1][n], k - i)); })() : [lerp(1.03, 1.04, life), lerp(.95, 1.02, life), lerp(.86, .97, life)]; L = L.map((v, n) => v * lerp(1, [.76, .83, .93][n], view.rain)); view.light = view.light.map((v, n) => v + (L[n] - v) * Math.min(1, dt * 1.6));
  const M = life < .45 ? [.80, .68, .52, .26 * (1 - life / .45)] : [.93, .95, .92, (s?.mist || mode === 'title' ? .11 : 0) + .16 * view.rain]; view.mist = view.mist.map((v, n) => v + (M[n] - v) * Math.min(1, dt * .8)); sound.life = life; sound.rain = view.rain; sound.dusk = scene.night = clamp((.80 - view.light[1]) * 5 - .1, 0, 1);
  if (scene.visible?.length) { let w = 0; for (const i of scene.visible) w += scene.S.kind[i] === R.BED && scene.S.wet[i] ? 1 : 0; sound.water = clamp(w / scene.visible.length * 5, 0, 1); }
}
const dpr = () => Math.min(size.w > 1100 ? 1.75 : 2, devicePixelRatio || 1) * scale; let scale = 1, slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = (now - last) / 1000; last = now; step(clamp(dt || .016, .001, .1)); // the first timestamp can be earlier than the clock, so never step backwards
}
function step(dt) {
  size.w = innerWidth; size.h = innerHeight; const c = view.cam;
  if (dt > .034 && dt < .09) slow++; else slow = Math.max(0, slow - 2); if (slow > 90 && scale > .55) { scale *= .8; slow = 0; scene.quality = .6; } // keep it smooth on slower machines
  view.resize(size.w, size.h, dpr());
  if (mode === 'play' || mode === 'stay') { const v = 620 / c.zoom * dt, h = (a, b) => held.has(a) || held.has(b), dx = h('arrowright', 'd') - h('arrowleft', 'a'), dy = h('arrowdown', 's') - h('arrowup', 'w'); if (dx || dy) { want = null; c.x += dx * v; c.y += dy * v; bound(); } if (h('+', '=')) zoomAt(size.w / 2, size.h / 2, 1 + dt * 1.6); if (held.has('-')) zoomAt(size.w / 2, size.h / 2, 1 - dt * 1.6); }
  if (want) { const k = 1 - Math.exp(-dt * 2.4); c.x += (want.x - c.x) * k; c.y += (want.y - c.y) * k; c.zoom *= (want.zoom / c.zoom) ** k; if (Math.abs(want.zoom / c.zoom - 1) < .003 && Math.hypot(want.x - c.x, want.y - c.y) < .02) want = null; }
  if (mode === 'title' || mode === 'stay' && !want && !held.size && !pointers.size) { drift += dt; const W = scene.N * Math.SQRT1_2 * .5; c.x += Math.cos(drift * .045) * .16 * dt * (mode === 'title' ? 1 : 1.4); c.y += Math.sin(drift * .07) * .10 * dt; if (Math.abs(c.x) > W) c.x -= Math.sign(c.x) * dt; }
  const hw = size.w / 2 / c.zoom, hh = size.h / 2 / c.zoom; scene.look_(c.x - hw, c.y - hh, c.x + hw, c.y + hh); scene.look = unproject(c.x, c.y, .8);
  let ghost = null; if (mode === 'play') {
    if (!touch && !busy()) { const over = mouse.on && !mouse.key; aim.i = pointers.size && moved > 5 ? -1 : over ? tileAt(mouse.x, mouse.y) : mouse.key ? tileAt(size.w / 2, size.h / 2) : -1; } if (aim.i !== aim.just) aim.just = -1; look(); ghost = shadowOf(); $('tip').classList.toggle('away', !touch && mouse.on && !mouse.key && !!store.known[aim.tool]); label();
    const target = game.state.seeds; if (Math.abs(target - purse) > .5) { purse += (target - purse) * Math.min(1, dt * 5); $('purse').className = 'paper ' + (target > purse ? 'up' : ''); } else { purse = target; $('purse').className = 'paper ' + (R.broke(game.state) ? 'low' : ''); } const n = String(Math.round(purse)); if ($('seeds').textContent !== n) $('seeds').textContent = n;
    if (!checked && !scene.queue.length) { checked = true; scene.match(game.state); if (R.broke(game.state) && !R.remaining(game.state).ready) help(); }
  } else $('tag').hidden = true;
  weather(dt); scene.update(dt); sound.update(); view.draw(scene.time, scene.moves, ghost);
}
/** Seeds never run out for good. */
function help() { R.parcel(game.state); const i = aim.i >= 0 ? aim.i : tileAt(size.w / 2, size.h / 2); if (i >= 0) { const [x, y] = scene.foot(i), z = scene.groundZ(i); scene.fall(x, y, z, 1.5, () => { sound.play('land'); scene.puff(x, y, z, 12); seeds(i, 150, 0); }); } note('We were short of seeds, so I asked for another parcel. There are always more. Take your time.'); save(); refresh(); }
const ghostData = new Float32Array(SPRITE_FLOATS);
function shadowOf() {
  if (aim.i < 0 || aim.i === aim.just || !(aim.tool || aim.who)) return null; const i = aim.i, t = aim.tool, name = t ? t === 'mole' ? `mole${aim.dir}` : face(t) : animal(aim.who), hive = t === 'hive', [x, y] = scene.foot(i, hive ? .62 : .5, hive ? .62 : .5), ok = preview?.ok; let z = scene.groundZ(i); if (t && scene.S.kind[i] === R.ROCK) z += .4; if (t === 'pump') z -= .02;
  scene.write(ghostData, 0, { name, x, y, z: z + .05 + .03 * Math.sin(scene.time * 4), scale: 1, shade: 1.05 }); return { data: ghostData, count: 1, alpha: ok ? .92 : .6, wash: ok ? [1, 1, .85, .08] : [.75, .25, .16, .5] };
}
function label() { const tag = $('tag'), on = aim.i >= 0 && (aim.i !== aim.just || !(aim.tool || aim.who)) && tag.firstElementChild.childNodes.length && !busy() && (touch || mouse.on || mouse.key) && !(pointers.size && moved > 5); tag.hidden = !on; if (!on) return; const [x, y] = toScreen(aim.i, aim.tool === 'mast' ? 1.5 : .95), w = tag.offsetWidth, h = tag.offsetHeight; tag.style.transform = `translate(${Math.round(clamp(x - w / 2, 6, size.w - w - 6))}px,${Math.round(clamp(y - h - 6, 6, size.h - h - 120))}px)`; }

// ---------- begin ----------
async function begin() {
  size.w = innerWidth; size.h = innerHeight; view = new View(canvas); scene = new Scene(view); await view.load('img/'); view.resize(size.w, size.h, dpr());
  scene.sound = (w, i, k) => { if (i === undefined || !scene.near || scene.near(i)) sound.play(w, i, k); }; scene.onFold = (m) => { if (!game || !game.state.made[m]) return; R.fold(game.state, m); aim.shown = ''; if (mode === 'play') { save(); goals(); tray(); if (R.remaining(game.state).ready) advise(); } };
  home(); document.body.classList.remove('loading'); last = performance.now(); requestAnimationFrame(frame);
}
begin().catch((e) => { console.error(e); $('wait').replaceChildren(el('p', { textContent: String(e.message).includes('WebGL') ? 'This game needs WebGL 2. Please try a newer browser.' : 'Something went wrong while loading. Please refresh the page.' })); });
if (location.hostname === 'localhost') window.dev = { get game() { return game; }, get scene() { return scene; }, get view() { return view; }, aim, R, open, choose, put, step, leave, undo, home, store, toScreen, sound, goTo, postcard, get mode() { return mode; }, set touchy(v) { setTouch(v); }, set at(v) { mouse.x = v[0]; mouse.y = v[1]; mouse.on = true; mouse.key = false; } };

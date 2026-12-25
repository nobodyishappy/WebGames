import * as L from './logic.js';
import { LEVELS } from './levels.js';
import { wander } from './wander.js';
import { Renderer } from './gl.js';
import { Island, Animal, HUES, STEP, SEA } from './island.js';
import { Band } from './audio.js';
import { orthoView, clamp, lerp, smooth, norm, pop } from './math.js';

const $ = (q) => document.querySelector(q), canvas = $('#view');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'earshot.save';
const save = { done: {}, wander: 1, volume: .8 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

let gl;
try { gl = new Renderer(canvas); } catch (e) { console.error(e); document.body.innerHTML = '<p class="broken">Earshot needs WebGL 2, which this browser has turned off or doesn\'t have.</p>'; throw e; }
canvas.addEventListener('webglcontextlost', () => location.reload());
const band = new Band();
band.volume = save.volume;

const COLORS = { bell: '#4d86d8', drum: '#d8473c', tuba: '#f0b83a', horn: '#ea6f7d', harp: '#1f9a8f' };
const LIFE_NAMES = ['Dust', 'Grass', 'Flowers', 'Reeds', 'Woods', 'Water'];
const LIFE_MARK = [[1, 1, 1], [.66, .95, .32], [1, .5, .62], [.86, .9, .3], [.12, .62, .42], [.2, .72, 1]];
// hush and song: the sky over dead land, and the one that comes back
const SKIES = [
  { a: [[.62, .57, .66], [.79, .70, .70]], b: [[.42, .72, .84], [.98, .90, .76]], sun: [1.55, 1.32, 1.02] }, // morning
  { a: [[.60, .60, .66], [.78, .73, .70]], b: [[.36, .74, .76], [.86, .95, .82]], sun: [1.5, 1.42, 1.18] }, // noon
  { a: [[.55, .51, .63], [.80, .66, .66]], b: [[.53, .54, .82], [1, .78, .66]], sun: [1.7, 1.18, .88] }, // evening
];

let mode = 'title', level = null, state = null, isle = null, past = [], tool = null, dir = 0, cursor = -1, touch = false;
let quiet = -1; // the tile just played on: say nothing about it until the pointer has moved off
let hint = null, thinking = 0, clock = 0, last = performance.now(), life = 0, notes = [], ending = null, message = '', told = 0, looks = SKIES[0], calmDown = 0;
const cam = { low: .09, yaw: Math.PI / 4, to: Math.PI / 4, zoom: 1, zoomTo: 1, x: 0, z: 0, tx: 0, tz: 0, fit: 6 };
const pictures = {};

// ---------------------------------------------------------------- setting the stage

const TITLE = { id: 'title', name: '', key: 5, bag: {}, goals: [], map: ['..121111221..', '.11111111111.', '1111111111111', '1100111111001', '.10011110001.'] };
function titleIsland() {
  const s = L.parse(TITLE), at = (x, y) => y * s.w + x;
  for (let i = 0; i < s.life.length; i++) if (s.kind[i]) s.life[i] = s.high[i] === 0 ? L.WATER : s.high[i] === 2 ? L.WOOD : L.GRASS;
  for (const [x, y, l] of [[1, 1, L.FLOWER], [2, 1, L.FLOWER], [10, 1, L.FLOWER], [11, 2, L.FLOWER], [4, 4, L.REED], [7, 4, L.REED], [1, 2, L.REED], [5, 4, L.FLOWER], [2, 0, L.WOOD], [10, 0, L.WOOD], [3, 0, L.WOOD]]) s.life[at(x, y)] = l;
  for (const [x, y, t, d] of [[0, 3, 'drum', 1], [12, 3, 'bell', 0], [5, 0, 'tuba', 0], [7, 0, 'harp', 0], [1, 1, 'horn', 0]]) s.tool[at(x, y)] = { tool: t, dir: d };
  return s;
}
const LETTERS = ['e', 'a', 'r', 's', 'h', 'o', 't'];

function begin(l, s = L.parse(l)) {
  level = l; state = s; past = []; tool = null; hint = null; ending = null; cursor = -1; notes = []; told = clock;
  isle = new Island(state, clock, l.key + 1);
  life = L.alive(state) / state.soil;
  const n = l === TITLE ? 0 : l.wander ?? LEVELS.indexOf(l);
  looks = SKIES[n % SKIES.length];
  Object.assign(cam, { x: 0, z: 0, tx: 0, tz: 0, zoom: 1.25, zoomTo: 1 });
  cam.to = cam.yaw = l === TITLE ? Math.PI / 2 : Math.PI / 4;
  band.tune(l.key, n + 1);
  band.playing = true;
  roster();
}
function roster() {
  band.setParts(Object.entries(state.tool).filter(([, t]) => t).map(([i, t]) => ({ id: Number(i), tool: t.tool, pan: isle.x(Number(i)) / isle.radius })));
  band.towers = state.tower.filter((t) => t === 1).length;
  band.water = state.life.filter((l) => l === L.WATER).length;
}
function show(next) {
  mode = next;
  document.body.dataset.mode = next;
  $('#title').hidden = next !== 'title';
  $('#tour').hidden = next !== 'tour';
  $('#hud').hidden = next !== 'play';
  $('#done').hidden = next !== 'done';
  $('#back-from-listening').hidden = next !== 'listen';
}
function toTitle() {
  begin(TITLE, titleIsland());
  for (const who of ['hare', 'heron', 'frog', 'owl', 'bees', 'otter', 'fox']) { const h = L.home(state, { who, n: 1 }); if (h.group.length) isle.animals.set(who, new Animal(who, h.group, clock + .8 + Math.random(), isle)); }
  show('title');
}
function openStop(n) { begin(LEVELS[n]); show('play'); hud(true); say(level.note); canvas.focus(); }
function openWander(n) { save.wander = n; store(); begin(wander(n)); show('play'); hud(true); say(`<b>Island ${n}.</b> There is no end to these.`); canvas.focus(); }
const reached = () => { let n = 0; while (n < LEVELS.length && save.done[LEVELS[n].id]) n++; return n; };
function toTour() {
  const open = reached();
  $('#stops').innerHTML = LEVELS.map((l, n) => { const d = save.done[l.id]; return `<li><button type="button" data-stop="${n}" ${n > open + 1 && !d ? 'disabled' : ''}><span class="no">${n + 1}</span><span class="nm">${l.name}</span><i class="stamp ${d ? 'on' : ''}" title="${d ? 'Everyone home' : ''}"></i><i class="stamp star ${d >= l.full ? 'on' : ''}" title="${d >= l.full ? 'Standing ovation' : ''}"></i></button></li>`; }).join('');
  show('tour');
  $(`#stops [data-stop="${Math.min(open, LEVELS.length - 1)}"]`).focus();
}

// ---------------------------------------------------------------- the heads-up display

function say(html, hold = 0) { message = html ?? ''; told = clock + hold; $('#say').innerHTML = message; }
let after = null; // what the land would be if the chosen tool played under the cursor
function hud(all = false) {
  if (all) {
    $('#where h2').textContent = level.name;
    $('#wants').innerHTML = level.goals.map((g) => `<li><img alt="" src="${pictures[g.who]}"><p class="n"></p><p class="w">${L.ANIMALS[g.who].wants(g.n)}</p></li>`).join('');
    $('#bag').innerHTML = L.TOOL_IDS.filter((t) => level.bag[t]).map((t, k) => `<button type="button" data-tool="${t}" style="--hue:${COLORS[t]}" title="${L.TOOLS[t].name} (${k + 1})"><img alt="" src="${pictures[t]}">${L.TOOLS[t].name}<span class="ct"></span></button>`).join('');
  }
  level.goals.forEach((g, k) => {
    const li = $('#wants').children[k], h = L.home(state, g), n = after && L.home(after, g), a = L.ANIMALS[g.who];
    li.classList.toggle('ok', h.ok); li.classList.toggle('soon', !!n?.ok);
    const lacks = a.by && h.group.length && !h.near && !(n?.near);
    li.children[1].innerHTML = `<b>${a.name}</b> ${Math.min(h.group.length, 99)}${n && n.group.length !== h.group.length ? ` <em class="${n.group.length < h.group.length ? 'less' : ''}">→ ${n.group.length}</em>` : ''} / ${g.n}${lacks ? ` <span title="Not touching ${LIFE_NAMES[a.by].toLowerCase()} yet">· no ${LIFE_NAMES[a.by].toLowerCase()} yet</span>` : ''}`;
  });
  for (const b of $('#bag').children) { const t = b.dataset.tool; b.querySelector('.ct').textContent = state.bag[t]; b.disabled = !state.bag[t]; b.setAttribute('aria-pressed', t === tool); }
  const sh = L.share(after ?? state);
  $('#life i').style.width = `${sh}%`; $('#life b').style.left = `${level.full}%`; $('#life .num').textContent = `${sh}% alive`;
  $('#life').title = `A standing ovation needs ${level.full}%`;
  const won = L.solved(state, level.goals);
  $('#finish').hidden = !won || !!tool; $('#confirm').hidden = !(touch && tool && cursor >= 0 && after);
  $('#confirm [data-act=turn]').hidden = !tool || !L.TOOLS[tool].turns;
  $('[data-act=undo]').disabled = !past.length;
  if (tool) $('#say').innerHTML = `<b>${L.TOOLS[tool].name}.</b> ${cursor >= 0 && L.refuse(state, tool, cursor) ? L.refuse(state, tool, cursor) + '.' : L.TOOLS[tool].text}`;
  else if (clock > told + 9 || !message) {
    const i = cursor;
    $('#say').innerHTML = won ? `Everyone is home. ${sh >= level.full ? 'And what a sound.' : `Reach ${level.full}% alive for a standing ovation.`}` : !Object.values(state.bag).some(Boolean) ? 'The band is all out, and somebody still has no home. Undo a step or two.' : i >= 0 && state.kind[i] ? about(i) : level.note ? message : '';
  }
}
function about(i) {
  if (state.kind[i] === L.STONE) return 'Stone. Sound stops here.';
  if (state.tower[i] === 1) return 'A static tower. Bring water to its foot.';
  const up = ['in a hollow', 'one step up', 'two steps up', 'three steps up'][state.high[i]];
  return `${LIFE_NAMES[state.life[i]]}${state.life[i] === L.WATER ? '' : `, ${up}`}${L.jammed(state, i) ? '. Static drowns out everything here' : ''}`;
}

// ---------------------------------------------------------------- playing

function choose(t) {
  if (mode !== 'play' || ending) return;
  if (t && !state.bag[t]) return;
  if (t && t === tool && L.TOOLS[t].turns) return turn();
  tool = t === tool ? null : t; hint = null;
  if (tool) band.ui('pick');
  preview();
}
function turn(by = 1) { if (tool && L.TOOLS[tool].turns) { dir = (dir + by + 4) % 4; band.ui('turn'); preview(); } }
let marks = new Map();
function preview() {
  marks = new Map(); after = null;
  const p = hint ?? (tool && cursor >= 0 ? { tool, i: cursor, dir } : null);
  if (mode === 'play' && p && !L.refuse(state, p.tool, p.i)) {
    const s = L.clone(state), heard = p.tool === 'horn' ? L.line(state, p.i, p.dir) : p.tool === 'bell' || p.tool === 'harp' ? L.earshot(state, p.i) : [];
    L.play(s, p.tool, p.i, p.dir);
    for (const [i] of heard) if (state.kind[i]) marks.set(i, [1, 1, 1, 1]);
    for (let i = 0; i < s.high.length; i++) {
      const moved = s.high[i] - state.high[i];
      if (moved) marks.set(i, [...(s.life[i] !== state.life[i] ? LIFE_MARK[s.life[i]] : [1, .82, .4]), moved > 0 ? 2 : 3]);
      else if (s.life[i] !== state.life[i] || s.tower[i] !== state.tower[i]) marks.set(i, [...LIFE_MARK[s.life[i]], 4]);
    }
    after = s;
  } else if (tool && cursor >= 0 && state.kind[cursor] === L.SOIL) marks.set(cursor, [1, .3, .25, 4]);
  else if (cursor >= 0 && mode === 'play' && state.kind[cursor] === L.SOIL && !ending) marks.set(cursor, [1, 1, 1, 1]);
  if (mode === 'play') hud();
}
function place() {
  if (!tool || cursor < 0 || ending) return;
  if (L.refuse(state, tool, cursor)) { band.ui('no'); return preview(); }
  const before = L.clone(state), t = tool, i = cursor, d = dir;
  past.push(before);
  state = L.clone(state);
  const log = L.play(state, t, i, d);
  isle.flourish(before, t, i, d, log, clock);
  isle.sync(state, clock, log);
  band.place(t);
  if (state.tower.some((v, k) => v === 2 && before.tower[k] === 1)) setTimeout(() => band.ui('zap'), 400);
  hint = null; message = ''; told = -99; quiet = i; cursor = -1;
  if (!state.bag[t] || touch) tool = null;
  roster(); guests(); preview();
  if (L.solved(state, level.goals) && !L.solved(before, level.goals)) say('Everyone is home.', 2);
}
/** Animals move in when their home is ready and leave when it is not. */
function guests() {
  for (const g of level.goals) {
    const h = L.home(state, g), a = isle.animals.get(g.who);
    if (h.ok && (!a || a.left < Infinity)) { isle.animals.set(g.who, new Animal(g.who, h.group, clock + .9, isle)); setTimeout(() => band.ui('home'), 700); }
    else if (h.ok) a.settle(h.group, clock, isle);
    else if (a && a.left === Infinity) a.left = clock;
  }
}
function undo() {
  if (!past.length || ending) return;
  state = past.pop(); isle.sync(state, clock); hint = null; band.ui('undo'); roster(); guests(); preview();
}
function again() {
  if (mode === 'done' || ending) return begin(level), show('play'), hud(true), say(level.note);
  if (!state.tool.some(Boolean)) return;
  past.push(L.clone(state)); state = L.parse(level); tool = null; hint = null;
  isle.sync(state, clock); band.ui('undo'); roster(); guests(); preview(); say(level.note);
}
let worker = null;
function ask() {
  if (thinking || ending) return;
  if (L.solved(state, level.goals)) return say('Everyone is home already.');
  worker ??= new Worker(new URL('./hint.js', import.meta.url), { type: 'module' });
  const id = ++thinking, asked = state;
  say('Listening for an idea…'); tool = null; preview();
  worker.onerror = () => { thinking = 0; say('No idea came this time.'); };
  worker.onmessage = ({ data }) => {
    thinking = 0;
    if (data.id !== id || asked !== state || mode !== 'play') return;
    if (!data.move) return say('I can\'t hear a way to finish from here. Try undoing a step or two.');
    const [t, i, d] = data.move;
    hint = { tool: t, i, dir: d }; dir = d;
    say(`Try the <b>${L.TOOLS[t].name.toLowerCase()}</b> here.`); preview();
  };
  worker.postMessage({ id, level: { goals: level.goals, map: level.map, bag: level.bag }, state });
}

// ---------------------------------------------------------------- the last song: the band bows out and the animals take over

function finish() {
  if (ending || !L.solved(state, level.goals)) return;
  tool = null; hint = null; marks = new Map(); after = null; cursor = -1;
  const order = [...isle.tools.keys()].sort((a, b) => isle.x(a) - isle.x(b));
  const gap = Math.min(.7, 5 / order.length);
  ending = { start: clock, order, gap, next: 0, end: clock + 1.2 + order.length * gap + 1.8 };
  $('#hud').hidden = true; mode = 'finale';
  cam.to += Math.PI / 2; Object.assign(cam, { tx: 0, tz: 0, zoomTo: 1.08 });
}
function finale() {
  const e = ending;
  while (e.next < e.order.length && clock > e.start + .8 + e.next * e.gap) {
    const i = e.order[e.next++], t = isle.tools.get(i);
    t.gone = clock; band.wild.add(i); band.ui('bow');
    isle.wave(i, HUES[t.tool], 7, clock, 1, 6);
    for (let k = 0; k < 14; k++) { const a = Math.random() * 6.3; isle.bit({ x: isle.x(i), y: isle.top(i) + 1.6, z: isle.z(i), vx: Math.cos(a) * .9, vz: Math.sin(a) * .9, vy: 1 + Math.random(), g: 1.6, size: .045, born: clock + .7, life: 1.1, tint: HUES[t.tool], glow: .7, spin: 4 }); }
  }
  for (const [i, t] of isle.tools) if (t.gone && clock > t.gone + .9) { isle.tools.delete(i); isle.was[i] = isle.now[i]; isle.since[i] = clock; }
  if (clock > e.end && mode === 'finale') {
    const sh = L.share(state), full = sh >= level.full;
    if (level.wander) { if (save.wander === level.wander) save.wander++; } else save.done[level.id] = Math.max(sh, save.done[level.id] ?? 0);
    store(); band.ui('end');
    $('#done h2').textContent = full ? 'Standing ovation!' : 'The land is singing';
    $('#done .line').textContent = level.wander ? `Island ${level.wander}, ${level.name}` : level.name;
    $('#done ul').innerHTML = `<li><i class="stamp on"></i> Everyone has a home</li><li><i class="stamp star ${full ? 'on' : ''}"></i> ${sh}% alive${full ? '' : ` (${level.full}% for a standing ovation)`}</li>`;
    const lastStop = !level.wander && LEVELS.indexOf(level) === LEVELS.length - 1;
    $('[data-act=next]').textContent = level.wander ? 'Next island' : lastStop ? 'Wander on' : 'Next stop';
    show('done'); $('[data-act=next]').focus({ preventScroll: true });
  }
}
function next() {
  if (level.wander) return openWander(save.wander);
  const n = LEVELS.indexOf(level) + 1;
  if (n < LEVELS.length) openStop(n); else openWander(save.wander);
}

// ---------------------------------------------------------------- the camera

let view = null;
const PITCH = .62;
function look(dt) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const k = 1 - Math.exp(-dt * 7);
  cam.yaw = lerp(cam.yaw, cam.to, calm ? 1 : 1 - Math.exp(-dt * 4.5)); cam.zoom = lerp(cam.zoom, cam.zoomTo, k); cam.x = lerp(cam.x, cam.tx, k); cam.z = lerp(cam.z, cam.tz, k);
  const yaw = cam.yaw + (level === TITLE && !calm ? Math.sin(clock * .22) * .16 : 0), aspect = w / h;
  const out = [Math.cos(yaw), Math.sin(yaw)], cp = Math.cos(PITCH), sp = Math.sin(PITCH);
  // fit the whole island between the panels
  const wide = Math.abs(out[1]) * isle.w / 2 + Math.abs(out[0]) * isle.h / 2 + .5, tall = (Math.abs(out[0]) * isle.w / 2 + Math.abs(out[1]) * isle.h / 2) * sp + .75;
  const playing = mode === 'play', side = playing && w > 760 ? 250 / w : .02, under = level === TITLE || mode === 'done' ? .32 : h < 520 ? .24 : .2;
  const half = Math.max(wide / aspect / (1 - side), tall / (1 - under)) * cam.zoom;
  const shake = calm ? 0 : Math.exp(-(clock - isle.shake) * 9) * (clock - isle.shake < 1 ? .06 : 0) * Math.sin(clock * 70);
  cam.low = lerp(cam.low, mode === 'done' ? .32 : level === TITLE ? .2 : .09, k); // make room for the ticket
  const at = [cam.x, .35 - half * cam.low + shake, cam.z];
  view = orthoView(at, [-out[0] * cp, -sp, -out[1] * cp], half * aspect, half, 60);
  gl.side = out;
  const a = yaw + 1.15, el = .86; // the sun stays over the same shoulder
  return norm([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]);
}
/** The tile under a point on the screen. */
function pick(px, py) {
  const r = canvas.getBoundingClientRect(), nx = ((px - r.left) / r.width) * 2 - 1, ny = 1 - ((py - r.top) / r.height) * 2, m = view.m;
  // view.m is orthographic: undo its scale along the camera's own axes
  const { x, y, z } = view, lx = Math.hypot(m[0], m[4], m[8]), ly = Math.hypot(m[1], m[5], m[9]);
  const a = (nx - m[12]) / lx, b = (ny - m[13]) / ly, p = [0, 1, 2].map((k) => x[k] * a + y[k] * b + z[k] * 30);
  for (let s = 0; s < 1400; s++) {
    const q = p.map((v, k) => v - z[k] * s * .04);
    if (q[1] > 3.2 * STEP) continue;
    if (q[1] < -.6) break;
    const tx = Math.floor(q[0] + isle.w / 2), ty = Math.floor(q[2] + isle.h / 2), top = isle.at(tx, ty);
    if (top >= 0 && q[1] <= Math.max(top * STEP, state.life[ty * isle.w + tx] === L.WATER ? SEA : 0)) return ty * isle.w + tx;
  }
  return -1;
}

// ---------------------------------------------------------------- every frame

const mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));
const lamps = (sunDir) => ({
  uSunDir: sunDir, uSunCol: mix3([1.02, .93, .92], looks.sun, life).map((v) => v * 1.42), uAmbUp: mix3([.60, .57, .66], [.56, .68, .84], life), uAmbDown: mix3([.36, .30, .36], [.40, .36, .40], life),
  uSkyA: mix3(looks.a[0], looks.b[0], life), uSkyB: mix3(looks.a[1], looks.b[1], life), time: clock % 3600, life });
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ms - last) / 1000);
  last = ms;
  step(Math.max(0, dt));
}
function step(dt) {
  clock += dt;
  life = lerp(life, smooth(clamp((L.alive(state) / state.soil) * 1.15)), 1 - Math.exp(-dt * 1.4));
  band.life = life;
  band.update();
  // notes are booked a moment ahead; show them when they sound
  notes = notes.filter((n) => {
    if (clock < n.at) return true;
    const t = isle.tools.get(n.id);
    if (t && !t.gone) { t.hit = clock; if (n.tool !== 'harp' || Math.random() < .2) isle.wave(n.id, HUES[n.tool], 1.7, clock, .2, 2.6); }
    else if (isle.animals.size) { const all = [...isle.animals.values()]; all[(Math.random() * all.length) | 0].sing = clock; }
    return false;
  });
  if (ending) finale();
  const sun = look(dt);
  isle.update(gl, clock, marks);
  const ghost = mode === 'play' && (hint ?? (tool && cursor >= 0 && after ? { tool, i: cursor, dir } : null));
  isle.draw(gl, clock, { hide: ghost ? ghost.i : -1 });
  for (const a of isle.animals.values()) a.draw(gl, isle, clock, dt);
  if (ghost) isle.drawTool(gl, ghost.tool, ghost.dir, isle.x(ghost.i), after.high[ghost.i] * STEP + .05 + Math.sin(clock * 4) * .03, isle.z(ghost.i), clock, {}, { alpha: .8, glow: .18 });
  if (level === TITLE) LETTERS.forEach((c, k) => { const b = smooth((clock - k * .07) / .5), hop = Math.max(0, Math.sin(clock * 1.7 - k * .55) - .93) * 1.6; gl.draw('letter_' + c, { x: (k - 3) * 1.02 - .26, y: STEP + (1 - b) * 2 + hop, z: .1, size: Math.max(.01, 1.2 * b) }); });
  gl.render(view, lamps(sun), { size: isle.radius + 1.5 });
  if (mode === 'play' && !tool && clock > told + 9 && clock - calmDown > .4) { calmDown = clock; hud(); }
}
band.onNote = (p, t) => { if (notes.length < 60) notes.push({ id: p.id, tool: p.tool, at: clock + Math.max(0, t - band.now) }); };

function portraits() {
  const sun = norm([.35, .85, .75]), env = { uSunDir: sun, uSunCol: [1.95, 1.75, 1.5], uAmbUp: [.72, .76, .88], uAmbDown: [.5, .44, .46], uSkyA: [1, 1, 1], uSkyB: [1, 1, 1], time: 0, life: 0 };
  gl.grid = [1, 1];
  const shot = (name, queue, at, half, yaw = 1.15) => { pictures[name] = gl.portrait(queue, orthoView(at, [-Math.cos(yaw) * .87, -.5, -Math.sin(yaw) * .87], half, half, 20), env); };
  const probe = new Island(L.parse({ map: ['1'], bag: {} }), 0);
  for (const t of L.TOOL_IDS) shot(t, () => probe.drawTool(gl, t, 0, 0, 0, 0, 99, { hit: -9, view: { bell: .8, tuba: -.3, harp: .1 }[t] ?? 0 }), [0, { drum: .45, horn: .45 }[t] ?? .56, 0], .68);
  const poses = { hare: [.27, .36], frog: [.12, .24], owl: [.24, .32], fox: [.24, .44], otter: [.05, .42], heron: [.43, .53] };
  for (const [who, [y, half]] of Object.entries(poses)) shot(who, () => gl.draw(who, { x: 0, y: 0, z: 0, yaw: .45 }), [who === 'fox' ? -.05 : 0, y, 0], half);
  shot('bees', () => { for (const [x, y, z, a] of [[0, .16, 0, .3], [-.2, .02, .05, .8], [.16, -.06, .1, -.2]]) gl.draw('bee', { x, y, z, yaw: a }); }, [0, .04, 0], .3);
}

// ---------------------------------------------------------------- hands on

const pointers = new Map();
let dragged = 0, pinch = 0;
const setCursor = (i) => { if (i === quiet && !touch) i = -1; else quiet = -1; if (i !== cursor) { cursor = i; if (hint && i >= 0 && !touch) hint = null; preview(); } };
canvas.addEventListener('pointerdown', (e) => { band.start(); canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); if (pointers.size === 1) dragged = 0; pinch = 0; touch = e.pointerType === 'touch'; });
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (p) {
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    dragged += Math.hypot(dx, dy);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; dragged = 99; }
    else if (dragged > 9 && mode !== 'title') pan(dx, dy);
  }
  if (e.pointerType !== 'touch' && mode === 'play') { touch = false; if (dragged <= 9 || !p) setCursor(pick(e.clientX, e.clientY)); }
});
const up = (e) => {
  if (!pointers.delete(e.pointerId) || e.type === 'pointercancel' || dragged > 9 || mode !== 'play') return;
  if (e.button === 2) return tool && L.TOOLS[tool].turns ? turn() : choose(null);
  const i = pick(e.clientX, e.clientY), same = i === cursor;
  if (hint && i === hint.i) { tool = hint.tool; dir = hint.dir; hint = null; cursor = i; return place(); }
  setCursor(i);
  if (!touch || (same && tool)) place();
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', () => { if (!touch) setCursor(-1); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (mode !== 'title') zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016)); }, { passive: false });
const zoom = (k) => { cam.zoomTo = clamp(cam.zoomTo * k, .4, 1.5); };
function pan(dx, dy) {
  const k = 2 / canvas.clientHeight / Math.hypot(view.m[1], view.m[5], view.m[9]), [ox, oz] = gl.side, lim = isle.radius;
  cam.tx = clamp(cam.tx - (view.x[0] * dx + (ox * dy) / Math.sin(PITCH)) * k, -lim, lim);
  cam.tz = clamp(cam.tz - (view.x[2] * dx + (oz * dy) / Math.sin(PITCH)) * k, -lim, lim);
}
const spin = (by) => { cam.to += (by * Math.PI) / 2; };

const ACTS = {
  undo, again, hint: ask, place, finish, next, turn: () => turn(), spin: () => spin(1), drop: () => choose(null),
  menu: () => { choose(null); $('#menu').showModal(); }, resume: () => $('#menu').close(),
  tour: () => { $('#menu').close(); toTitle(); toTour(); }, title: () => { $('#menu').close(); toTitle(); },
  listen: () => show('listen'), done: () => show('done'),
};
document.addEventListener('click', (e) => {
  const want = e.target.closest('#wants li'); // small screens leave the details out until they are asked for
  if (want) { const g = level.goals[[...want.parentNode.children].indexOf(want)], a = L.ANIMALS[g.who]; choose(null); return say(`<b>${a.name}</b> ${a.name.endsWith('s') ? 'want' : 'wants'} ${a.wants(g.n)}.`); }
  const b = e.target.closest('button');
  if (!b) return;
  band.start();
  if (b.dataset.act) ACTS[b.dataset.act]();
  else if (b.dataset.tool) choose(b.dataset.tool);
  else if (b.dataset.stop) openStop(Number(b.dataset.stop));
  else if (b.id === 'go') openStop(Math.min(reached(), LEVELS.length - 1));
  else if (b.id === 'to-tour') toTour();
  else if (b.id === 'to-wander') openWander(save.wander);
});
$('#volume').value = save.volume;
$('#volume').addEventListener('input', (e) => { save.volume = Number(e.target.value); band.setVolume(save.volume); store(); });
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) { if (e.key.toLowerCase() === 'z' && mode === 'play') { e.preventDefault(); undo(); } return; }
  band.start();
  const k = e.key.toLowerCase();
  if (mode === 'tour' && k === 'escape') return toTitle();
  if (mode !== 'play' || $('#menu').open) return;
  const onButton = document.activeElement?.tagName === 'BUTTON';
  const cards = [...$('#bag').children];
  if (k >= '1' && k <= '5') { const c = cards[Number(k) - 1]; if (c && !c.disabled) choose(c.dataset.tool); }
  else if (k === 'r') turn(e.shiftKey ? -1 : 1);
  else if (k === 'z') undo();
  else if (k === 'q') spin(-1);
  else if (k === 'e') spin(1);
  else if (k === 'h') ask();
  else if (k === 'backspace') again();
  else if (k === 'escape') tool || hint ? (hint = null, choose(null), preview()) : ACTS.menu();
  else if ((k === 'enter' || k === ' ') && !onButton) { e.preventDefault(); if (hint) { ({ tool, dir } = hint); cursor = hint.i; hint = null; place(); } else if (tool && cursor >= 0) place(); else if (!$('#finish').hidden) finish(); }
  else if (k.startsWith('arrow')) {
    e.preventDefault(); touch = false;
    if (onButton) canvas.focus();
    if (cursor < 0 && quiet >= 0) { cursor = quiet; quiet = -1; }
    if (cursor < 0) return setCursor(((isle.h >> 1) * isle.w) + (isle.w >> 1));
    // move towards whichever neighbour lies most in that direction on screen
    const want = { arrowup: [0, 1], arrowdown: [0, -1], arrowleft: [-1, 0], arrowright: [1, 0] }[k];
    const turnBy = Math.round((cam.to - Math.PI / 4) / (Math.PI / 2)), base = { arrowup: 3, arrowright: 0, arrowdown: 1, arrowleft: 2 }[k], [dx, dy] = L.DIRS[(((base + turnBy) % 4) + 4) % 4];
    const x = (cursor % isle.w) + dx, y = ((cursor / isle.w) | 0) + dy;
    if (want && x >= 0 && y >= 0 && x < isle.w && y < isle.h) setCursor(y * isle.w + x);
  } else return;
  e.stopPropagation();
});
document.addEventListener('visibilitychange', () => { if (band.ac) document.hidden ? band.ac.suspend() : band.ac.resume(); });

portraits();
toTitle();
try { sessionStorage.removeItem('earshot.tries'); } catch {}
requestAnimationFrame(frame);
// for the tests and for taking pictures
window.earshot = { step, begin, openStop, openWander, place, finish, preview, LEVELS, L, band, cam, save, get state() { return state; }, get level() { return level; }, get mode() { return mode; }, get isle() { return isle; }, aim(t, i, d = 0) { tool = t; cursor = i; dir = d; preview(); }, pick };

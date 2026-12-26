import { Machine } from './machine.js';
import { PARTS, TOYS, CHORES, CELL, COLS, ROWS, sizeOf, cellsOf, trouble, lower } from './parts.js';
import { LEVELS, ROOMS, bones } from './levels.js';
import { drawParts, ART, spark } from './art.js';
import { paintRoom, LOOK } from './room.js';
import { drawMort, say } from './mort.js';
import { tell, nameOf } from './story.js';
import { C, P, circ, ink, line, fill, bone } from './ink.js';
import { logo } from './logo.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id), { sfx } = audio, W = 1200, H = 640, KEY = 'lift-a-finger';
const save = (() => { try { return { best: {}, plans: {}, shed: [], ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { best: {}, plans: {}, shed: [] }; } })();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const room = $('room'), ctx = room.getContext('2d');
let view = { s: 1, x: 0, y: 0, d: 1 }, back = null, backKey = '';
let mode = 'title', level = null, placed = [], past = [], sel = null, drag = null, held = null, hints = [], still = null, live = null, time = 0, startedAt = 0, fast = false, acc = 0;
let fx = [], lit = new Set(), trails = new Map(), speech = null, tale = null, over = 0, demo = 0, shedRoom = 1;

// ---------- layout ----------
function resize() {
  const r = $('view').getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1); if (!r.width || !r.height) return; room.width = Math.round(r.width * d); room.height = Math.round(r.height * d);
  const s = Math.min((r.width - 6) / W, (r.height - 6) / H); view = { s, d, x: (r.width - W * s) / 2, y: (r.height - H * s) / 2 }; backKey = ''; placeTools(); if (frame.last) draw(0); // straight away, or the room blinks
}
new ResizeObserver(resize).observe($('view'));
function backdrop(kind) {
  const k = view.s * view.d, key = kind + k; if (key === backKey) return back; back = document.createElement('canvas'); back.width = Math.ceil(W * k); back.height = Math.ceil(H * k);
  const c = back.getContext('2d'); c.scale(k, k); paintRoom(c, kind); backKey = key; return back;
}
const kind = () => level?.shed ? ROOMS[shedRoom].room : ROOMS[level?.room ?? 0].room;

// ---------- drawing ----------
const WORDS = { pop: ['POP!', C.red], boom: ['BOOM!', C.red], boing: ['BOOT!', C.yellow], click: ['CLICK', C.bone], ding: ['DING!', C.yellow], strike: ['FFFT!', C.orange], snip: ['SNIP!', C.bone], ring: ['DING!', C.yellow], meow: ['MROW?', C.bone], bang: ['BANG!', C.red], whoosh: ['FWOOSH!', C.orange], smash: ['SMASH!', C.red], crack: ['CRACK!', C.yellow], splat: ['SWAT!', C.red], splash: ['PLOP!', C.blue], clink: ['CLINK!', C.bone], whirr: ['WHIRR', C.bone], chatter: ['CLACK CLACK', C.bone], snap: ['TWANG!', C.bone], radio: ['LA LA LAA', C.pink] };
function happened(o) {
  if (o.kind === 'hit') { audio.hit(o.a, o.b, o.v); if (o.v > 330 && o.m > .3) for (let i = 0; i < 4; i++) fx.push({ k: 'dust', x: o.x, y: o.y, vx: (i - 1.5) * 34, vy: -18 - i % 2 * 16, t: 0, life: .4, r: 3 + o.m * .5 }); if (o.v > 420 && o.m > 5) word('THUD!', o.x, o.y - 30, C.bone); return; }
  sfx[o.kind]?.(o.v); if (o.kind === 'noise') { for (const s of [0, .12, .24]) fx.push({ k: 'wave', x: o.x, y: o.y, t: -s, life: .6 }); return; }
  if (WORDS[o.kind]) word(...[WORDS[o.kind][0], o.x, o.y - 34, WORDS[o.kind][1]]);
  if (o.kind === 'bang' || o.kind === 'pop' || o.kind === 'smash') for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; fx.push({ k: o.kind === 'bang' ? 'star' : 'bit', x: o.x, y: o.y, vx: Math.cos(a) * (90 + i % 3 * 60), vy: Math.sin(a) * (90 + i % 3 * 60) - 40, t: 0, life: .7, r: 5, col: [C.red, C.yellow, C.bone][i % 3], g: 300 }); }
}
const word = (s, x, y, col) => { fx = fx.filter(f => f.k !== 'word' || f.t > .2 || Math.abs(f.x - x) > 60 || Math.abs(f.y - y) > 26); fx.push({ k: 'word', s, x: Math.max(60, Math.min(W - 60, x)), y: Math.max(26, y), t: 0, life: .95, col, a: (Math.sin(x * 7 + y) * .16) }); };
function drawFx(c, dt) {
  for (const f of fx) {
    f.t += dt; if (f.t < 0) continue; const k = f.t / f.life; if (k >= 1) continue; if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.g) f.vy += f.g * dt; }
    if (f.k === 'word') { const p = Math.min(1, f.t * 9), q = 1 + (1 - p) * .9; c.save(); c.translate(f.x, f.y - k * 12); c.rotate(f.a); c.scale(q, q); c.globalAlpha = k > .75 ? (1 - k) * 4 : 1; c.font = '700 27px Finger'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = C.ink; c.strokeText(f.s, 0, 0); c.fillStyle = f.col; c.fillText(f.s, 0, 0); c.restore(); }
    else if (f.k === 'wave') { c.globalAlpha = 1 - k; line(c, circ(f.x, f.y, 20 + k * 62), 2.6, C.bone); }
    else if (f.k === 'dust') { c.globalAlpha = 1 - k; ink(c, circ(f.x, f.y, f.r * (1 + k)), C.bone, { w: 1.6 }); }
    else if (f.k === 'smoke') { c.globalAlpha = (1 - k) * .9; ink(c, circ(f.x, f.y, f.r * (.6 + k)), C.bone, { w: 1.6 }); }
    else if (f.k === 'star') { c.globalAlpha = 1 - k; c.fillStyle = f.col; spark(c, f.x, f.y, f.r * 2 * (1 - k * .5), 5, f.t * 6); c.fill(); c.lineWidth = 1.8; c.strokeStyle = C.ink; c.stroke(); }
    else if (f.k === 'bit') { c.globalAlpha = k > .7 ? (1 - k) * 3 : 1; c.save(); c.translate(f.x, f.y); c.rotate(f.t * 9 + f.r); ink(c, 'M-5,-3h10v6h-10z', f.col, { w: 1.6, off: 0 }); c.restore(); }
    else if (f.k === 'bone') { c.globalAlpha = k > .8 ? (1 - k) * 5 : 1; const a = f.t * f.spin; bone(c, f.x - Math.cos(a) * 9, f.y - Math.sin(a) * 9, f.x + Math.cos(a) * 9, f.y + Math.sin(a) * 9, 6, f.col, 1.8); }
    c.globalAlpha = 1;
  }
  fx = fx.filter(f => f.t < f.life);
}
function watching() { // what Mort is looking at: the newest thing to have been set going
  const m = live; if (!m || mode === 'edit') return drag ? [drag.x, drag.y] : null; let best = null; for (const b of m.moving) if (b.moving && !b.off && b.last && (!best || b.last.n >= best.last.n)) best = b;
  if (best) return [best.x, best.y]; const e = m.log.at(-1); return e ? [e.p.b?.x ?? e.p.ox, e.p.b?.y ?? e.p.oy - 20] : null;
}
let look = [600, 300];
function draw(dt) {
  const c = ctx, k = view.s * view.d; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, room.width, room.height); c.drawImage(backdrop(kind()), Math.round(view.x * view.d), Math.round(view.y * view.d)); c.setTransform(k, 0, 0, k, view.x * view.d, view.y * view.d);
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); scene(c, dt); c.restore(); line(c, `M0,0H${W}V${H}H0z`, 4 / view.s > 6 ? 6 : 4 / view.s);
}
function scene(c, dt) {
  const m = mode === 'edit' ? still : mode === 'done' && tale ? tale.first : live ?? still, t = mode === 'run' || mode === 'title' ? live?.t ?? 0 : time; if (!m) return; const side = level?.side, goal = p => p.goal;
  if (mode === 'edit' && (drag || held)) { c.globalAlpha = .3; for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) fill(c, circ(x * CELL, y * CELL, 1.5), C.ink); c.globalAlpha = 1; }
  const target = watching() ?? [600, 330]; look = look.map((v, i) => v + (target[i] - v) * Math.min(1, dt * 9));
  if (mode === 'done' && tale) { path(c); drawParts(c, m, .2, goal); drawParts(c, { parts: live.parts.filter(goal) }, live.t + time - over); }
  else drawParts(c, m, mode === 'edit' ? 0.2 + (time % 1000) * 0 : t, p => drag && p.src === drag.from);
  if (mode === 'edit') { drawEditor(c); for (const p of m.parts) if (p.goal) pointer(c, p); }
  const won = live?.won; if (won && level?.id === 'lamp') { c.fillStyle = `rgba(24,20,58,${Math.min(.5, (time - over) * 1.2)})`; c.fillRect(0, 0, W, H); }
  const mood = mode === 'title' ? (live?.won ? 'yay' : live?.t < .5 ? 'doze' : 'watch') : mode === 'edit' ? (time - startedAt < 5 || drag ? 'watch' : 'doze') : won ? 'yay' : live?.stopped ? 'sad' : fx.some(f => f.k === 'word' && f.t < .5) ? 'wow' : 'watch';
  drawMort(c, side, { mood, look, t: time }); drawFx(c, dt); if (speech) say(c, side, speech.text, time - speech.at); if (mode === 'done' && tale) letters(c);
}
/** A bouncing arrow over the chore while planning. */
function pointer(c, p) { if (time - startedAt > 7) return; const [, h] = sizeOf(p), y = Math.max(34, p.oy - h * CELL - 12 + Math.sin(time * 7) * 5); ink(c, new Path2D(`M${p.ox},${y}l-13,-16h7v-14h12v14h7z`), C.yellow, { w: 2.6 }); }

const outline = (c, p, col, dash) => { const [w, h] = sizeOf(p); c.setLineDash(dash ? [8, 7] : []); c.lineDashOffset = -time * 18; c.lineWidth = 3; c.strokeStyle = col; c.strokeRect(p.x * CELL - 4, p.y * CELL - 4, w * CELL + 8, h * CELL + 8); c.setLineDash([]); };
const ghost = (c, p, alpha) => { const g = new Machine({ fixed: [p], side: level.side }, []); c.globalAlpha = alpha; drawParts(c, g, .2); c.globalAlpha = 1; };
function drawEditor(c) {
  for (const p of hints) if (!placed.some(q => same(p, q))) { ghost(c, p, .38); outline(c, p, C.bone, true); }
  if (sel && !drag) outline(c, sel, C.bone, true);
  const d = drag ?? held; if (!d?.p || d.x === undefined) return; const all = rest(d), bad = trouble(d.p, all, level.side), at = bad === 'falls' ? lower(d.p, all, level.side) : bad ? null : d.p;
  if (bad && at) { c.setLineDash([5, 8]); const [w] = sizeOf(d.p); for (const x of [d.p.x + .3, d.p.x + w - .3]) line(c, `M${x * CELL},${(d.p.y + sizeOf(d.p)[1]) * CELL}V${(at.y + sizeOf(at)[1]) * CELL}`, 2, C.ink); c.setLineDash([]); ghost(c, at, .35); }
  ghost(c, d.p, bad && !at ? .5 : .95); outline(c, d.p, bad && !at ? C.red : C.bone, bad); if (bad && !at) { const [w, h] = sizeOf(d.p), x = (d.p.x + w / 2) * CELL, y = (d.p.y + h / 2) * CELL; line(c, `M${x - 14},${y - 14}l28,28M${x + 14},${y - 14}l-28,28`, 9); line(c, `M${x - 14},${y - 14}l28,28M${x + 14},${y - 14}l-28,28`, 5, C.red); }
}

// ---------- planning ----------
const same = (a, b) => a.type === b.type && a.x === b.x && a.y === b.y && !a.flip === !b.flip;
const stock = type => level.shed ? Infinity : (level.tray[type] || 0) - placed.filter(p => p.type === type).length - (held?.p.type === type || drag?.fresh && drag.p.type === type ? 1 : 0);
const rest = d => [...level.fixed, ...placed.filter(p => p !== d?.from)];
const REASON = { out: 'It has to stay in the room.', chair: 'Mort is sitting there.', taken: 'Something is in the way.', falls: 'That needs something flat to stand on.' };
function remember() { past.push(JSON.stringify(placed)); if (past.length > 60) past.shift(); }
function changed() { still = new Machine(level, placed); if (level.shed) save.shed = placed; else save.plans[level.id] = placed; keep(); tray(); placeTools(); }
function note(text, long) { const n = $('note'); clearTimeout(note.id); n.hidden = !text; n.textContent = text ?? ''; if (text) { n.style.animation = 'none'; n.offsetWidth; n.style.animation = ''; if (long !== 'stay') note.id = setTimeout(() => n.hidden = true, long ? 6500 : 2600); } }
function about(p) { const k = p && PARTS[p.type]; $('info').innerHTML = ''; if (!k) { $('info').textContent = level?.shed ? 'Build anything. Every part is here, and so are the chores.' : level?.tip ?? level?.line ?? ''; return; } const b = document.createElement('b'), n = p.skin ? nameOf(p) : k.name; b.textContent = `${n[0].toUpperCase()}${n.slice(1)}. `; $('info').append(b, k.blurb ?? ''); }
/** The closest spot to where it was dropped that will take it. */
function settle(p, others) {
  let best = null, far = 1e9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const d = dx * dx + dy * dy; if (d >= far) continue; const q = lower({ ...p, x: p.x + dx, y: p.y + dy }, others, level.side); if (q) { best = q; far = d; } } return best;
}
const snap = (type, x, y, flip, extra) => { const p = { ...extra, type, x: 0, y: 0 }; if (flip) p.flip = true; const [w, h] = sizeOf(p); p.x = Math.max(0, Math.min(COLS - w, Math.round(x / CELL - w / 2))); p.y = Math.max(0, Math.min(ROWS - h, Math.round(y / CELL - h / 2))); return p; };
function put(p, from) {
  const others = rest({ from }), at = settle(p, others); if (!at) { sfx.no(); note(REASON[trouble(p, others, level.side)]); return false; }
  if (from && same(from, at)) return sel = from, true; remember(); if (level.shed && CHORES.includes(at.type)) at.goal = true; if (from) placed[placed.indexOf(from)] = at; else placed.push(at); sel = at; sfx.put(); note(); return true;
}
function turn() { if (!sel) return; if (!PARTS[sel.type].flips) return sfx.no(), note('It looks the same from both sides.'); const q = { ...sel, flip: !sel.flip }; if (!q.flip) delete q.flip; const at = settle(q, rest({ from: sel })); if (!at) return sfx.no(), note('There’s no room to turn it.'); remember(); placed[placed.indexOf(sel)] = at; sel = at; sfx.turn(); changed(); }
function bin() { if (!sel) return; remember(); placed.splice(placed.indexOf(sel), 1); sel = null; sfx.bin(); changed(); about(); }
function undo() { if (mode !== 'edit' || !past.length) return; placed = JSON.parse(past.pop()); sel = null; sfx.bin(); changed(); }
function nudge(dx, dy) { if (!sel) return; const others = rest({ from: sel }); for (let k = 1; k < 30; k++) { const q = { ...sel, x: sel.x + dx * k, y: sel.y + dy * k }; const t = trouble(q, others, level.side); if (t === 'out') break; if (!t) { remember(); placed[placed.indexOf(sel)] = q; sel = q; sfx.put(); changed(); return; } } sfx.no(); }
function hint() {
  if (mode !== 'edit' || level.shed) return; const todo = level.answer.filter(p => !placed.some(q => same(p, q)) && !hints.some(q => same(p, q))), p = todo[0]; if (!p) return note(hints.length ? 'That’s everything. Now fill in the outlines.' : 'That’s all of it. Press Go.');
  hints.push(p); sfx.turn(); note(`${PARTS[p.type].name}: like this. Move anything that’s in the way.`, true);
}
function placeTools() { const t = $('tools'); t.hidden = mode !== 'edit' || !sel || !!drag || !!held; if (t.hidden) return; $('turn').hidden = !PARTS[sel.type].flips; const [w, h] = sizeOf(sel), y = (sel.y + h) * CELL + 14, low = y > 570; t.style.left = Math.max(90, Math.min($('view').clientWidth - 90, view.x + (sel.x + w / 2) * CELL * view.s)) + 'px'; t.style.top = (low ? view.y + (sel.y * CELL - 14) * view.s - 38 : view.y + y * view.s) + 'px'; }

const icons = new Map();
function icon(type) {
  if (icons.has(type)) return icons.get(type); const c = document.createElement('canvas'); c.width = 210; c.height = 138; const x = c.getContext('2d'), p = { type, x: 0, y: 0, ...(type === 'anvil' ? { h: 6 } : {}) }, [w, h] = sizeOf(p), s = Math.min(190 / (w * CELL + 8), 126 / (h * CELL + 8), 3.2); x.translate(105 - w * CELL * s / 2, 69 - h * CELL * s / 2); x.scale(s, s); p.y = ROWS - h; x.translate(0, -p.y * CELL); // stood on the floor, so it is drawn without a bracket
  if (type === 'hand') { x.beginPath(); x.rect(-40, p.y * CELL + 10, 200, 200); x.clip(); } drawParts(x, new Machine({ fixed: [p] }, []), .2); icons.set(type, c); return c;
}
function tray() {
  const box = $('tray'), types = level.shed ? ['hand', ...CHORES, ...TOYS] : TOYS.filter(t => level.tray[t]), at = box.scrollLeft; box.replaceChildren(...types.map(type => {
    const b = document.createElement('button'), n = stock(type), c = document.createElement('canvas'), pic = icon(type); c.width = pic.width; c.height = pic.height; c.getContext('2d').drawImage(pic, 0, 0); b.type = 'button'; b.append(c, type === 'gutter' ? 'Drainpipe' : PARTS[type].name.replace(' on a string', '').replace('Chattering ', '').replace(/^t/, 'T'));
    if (n < Infinity) { const k = document.createElement('b'); k.textContent = n; b.append(k); b.setAttribute('aria-label', `${PARTS[type].name}, ${n} left`); } b.classList.toggle('none', n < 1); b.classList.toggle('held', held?.p.type === type); b.disabled = mode !== 'edit'; b.dataset.type = type;
    b.onpointerdown = e => { if (mode !== 'edit' || e.button) return; audio.wake(); about({ type }); if (stock(type) < 1 && held?.p.type !== type) return sfx.no(), note('You’ve used them all.'); held = null; sel = null; sfx.pick(); drag = { p: snap(type, 600, 300), fresh: true, sx: e.clientX, sy: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' }; placeTools(); };
    b.onmouseenter = () => { if (mode === 'edit' && !drag) about({ type }); }; b.onmouseleave = () => { if (mode === 'edit' && !drag && !held) about(sel); };
    b.onclick = e => { if (e.detail || mode !== 'edit') return; /* from the keyboard */ audio.wake(); if (stock(type) < 1) return sfx.no(); for (let r = 0; r < 40; r++) { const p = snap(type, 600 + (r * 7 % 11 - 5) * 60, 200 + (r * 5 % 9) * 40), q = settle(p, rest()); if (q) { put(q); changed(); about(sel); room.focus(); return; } } };
    return b;
  })); box.scrollLeft = at; $('undo').disabled = !past.length || mode !== 'edit'; $('clear').disabled = !placed.length || mode !== 'edit'; $('hint').disabled = mode !== 'edit';
}

// ---------- pointer ----------
const world = e => { const r = room.getBoundingClientRect(); return [(e.clientX - r.left - view.x) / view.s, (e.clientY - r.top - view.y) / view.s]; };
function under(x, y, list, reach) { let best = null, far = reach; for (const p of list) for (const [cx, cy] of cellsOf(p)) { const dx = Math.max(0, Math.abs(x - (cx + .5) * CELL) - 10), dy = Math.max(0, Math.abs(y - (cy + .5) * CELL) - 10), d = Math.hypot(dx, dy); if (d < far) { far = d; best = p; } } return best; }
room.addEventListener('pointerdown', e => {
  audio.wake(); if (e.button) return; if (mode === 'title') return start(nextUp()); if (mode === 'run') return; if (mode === 'done') return hurry(); room.focus({ preventScroll: true }); const [x, y] = world(e);
  if (held) { const p = snap(held.p.type, x, y - (e.pointerType === 'touch' ? 0 : 0), held.p.flip); held.x = x; held.y = y; const type = held.p.type; held = null; if (!put(p)) held = { p, x, y }; else if (e.shiftKey && stock(type) > 0) { sel = null; held = { p: snap(type, x, y), x, y }; } changed(); about(sel); return; }
  const near = e.pointerType === 'touch' ? 16 : 5, mine = under(x, y, placed, near), fixed = !mine && under(x, y, level.fixed, near);
  if (mine) { const [w, h] = sizeOf(mine), again = sel === mine; sel = mine; about(mine); drag = { p: { ...mine }, from: null, was: mine, again, sx: e.clientX, sy: e.clientY, gx: (mine.x + w / 2) * CELL - x, gy: (mine.y + h / 2) * CELL - y, id: e.pointerId, x, y, touch: e.pointerType === 'touch', idle: true }; room.setPointerCapture(e.pointerId); placeTools(); }
  else { sel = null; about(fixed || null); if (fixed) { sfx.tap(); if (e.pointerType !== 'mouse' || true) note(fixed.goal ? 'This is the chore.' : 'That was here already. It stays put.'); } placeTools(); }
});
addEventListener('pointermove', e => {
  if (mode !== 'edit' || !level) return; const [x, y] = world(e), d = drag;
  if (d && d.id === e.pointerId) {
    if (d.idle || d.x === undefined) { if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return; if (d.idle) { d.idle = false; d.from = d.was; } } d.x = x; d.y = y; const up = d.touch && d.fresh ? 46 / view.s : 0; d.p = snap(d.p.type, x + (d.gx ?? 0), y + (d.gy ?? 0) - up, d.p.flip); room.classList.add('grabbing'); placeTools(); return;
  }
  if (held && e.pointerType !== 'touch') { held.x = x; held.y = y; held.p = snap(held.p.type, x, y, held.p.flip); return; }
  if (e.target === room) { const p = under(x, y, placed, 5); room.classList.toggle('grab', !!p); }
});
function drop(e) {
  const d = drag; if (!d || d.id !== e.pointerId) return; drag = null; room.classList.remove('grabbing');
  if (d.idle) { if (d.again) turn(); else sfx.tap(); return placeTools(); }
  if (d.x === undefined) { held = { p: d.p }; tray(); note(d.touch ? 'Now tap where it should go.' : 'Click where it should go, or drag it there.'); return; }
  const r = $('panel').getBoundingClientRect(), away = e.clientY > r.top; if (away) { if (d.from) { sel = d.from; bin(); } else { sel = null; sfx.bin(); changed(); } return; } if (!put(d.p, d.from) && d.from) sel = d.from; changed(); about(sel);
}
addEventListener('pointerup', drop); addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) { drag = null; room.classList.remove('grabbing'); if (level) changed(); } });
$('tray').addEventListener('wheel', e => { const b = $('tray'); if (b.scrollWidth > b.clientWidth && !e.deltaX) { b.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
room.addEventListener('contextmenu', e => { e.preventDefault(); if (mode !== 'edit') return; if (held) { held = null; return tray(); } const p = under(...world(e), placed, 5); if (p) { sel = p; bin(); } });
addEventListener('keydown', e => {
  if (e.ctrlKey && e.key.toLowerCase() === 'z' || e.metaKey && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); } if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), typing = e.target.closest?.('button');
  if (!$('list').hidden) { if (k === 'escape') closeList(); return; } if (k === ' ' || k === 'enter') { if (typing) return; e.preventDefault(); audio.wake(); if (mode === 'title') start(nextUp()); else if (mode === 'done') tale?.done ? onward() : hurry(); else go(); return; }
  if (k === 'm') return toggleSound(); if (mode === 'run' && (k === 'escape' || k === 'z')) return stop(); if (mode === 'run' && k === 'f') return $('fast').click(); if (mode !== 'edit') return;
  if (k === 'escape') { if (held || sel) { held = null; sel = null; tray(); placeTools(); about(); } else openList(); } else if (k === 'z') undo(); else if (k === 'h') hint(); else if (k === 'r' || k === 'f') { if (held) { if (PARTS[held.p.type].flips) { held.p = { ...held.p, flip: !held.p.flip }; sfx.turn(); } } else if (drag) { if (PARTS[drag.p.type].flips) { drag.p = { ...drag.p, flip: !drag.p.flip }; sfx.turn(); } } else turn(); } else if (k === 'delete' || k === 'backspace') { e.preventDefault(); bin(); }
  else if (k.startsWith('arrow') && !e.target.closest?.('#tray')) { e.preventDefault(); nudge(...{ arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]); }
});

// ---------- running ----------
const MUTTER = { go: ['There.', 'Exhausting.', 'And rest.', 'One finger. No more.', 'My work is done.'], sad: ['Hm.', 'Not it.', 'I am not getting up.', 'Again, but better.', 'So close. Or not.'], yay: ['Splendid.', 'Worth it.', 'About time.', 'And I never got up.', 'Beautiful.'], dull: ['Is that all?', 'A bit quick.', 'Too easy.'] };
const mutter = k => speech = { text: MUTTER[k][Math.random() * MUTTER[k].length | 0], at: time };
function launch() { live = new Machine(level, placed); acc = 0; fx = []; lit = new Set(); trails = new Map(); over = 0; }
function go() {
  if (mode === 'run') return stop(); if (mode !== 'edit') return; held = null; drag = null; sel = null; if (level.shed && !placed.some(p => p.type === 'hand')) return sfx.no(), note('You need Mort’s hand to start it off.', true);
  launch(); mode = 'run'; audio.duck(true); sfx.go(); note(); $('go').textContent = 'Stop'; $('fast').hidden = false; $('app').classList.add('running'); speech = null; tray(); placeTools(); about(); count(0); $('info').textContent = level.shed ? '' : level.line;
}
function stop() { if (mode !== 'run') return; mode = 'edit'; live = null; fx = []; speech = null; audio.duck(false); sfx.stop(); note(); ready(); }
function ready() { $('go').textContent = 'Go'; $('fast').hidden = true; $('app').classList.remove('running', 'done'); $('strip').hidden = true; $('panel').hidden = false; tale = null; startedAt = time; changed(); about(); count(); }
function count(n) { const best = save.best[level.id], el = $('count'); if (n === undefined) { el.textContent = level.shed ? '' : best ? `Best: ${best} steps` : ''; return; } el.textContent = `${n} step${n === 1 ? '' : 's'}`; if (n) { el.classList.remove('bump'); el.offsetWidth; el.classList.add('bump'); } }
function advance(m, dt, quiet) {
  acc += dt; let n = 0; while (acc >= 1 / 240 && n++ < 60) {
    acc -= 1 / 240; m.step(); if (quiet) { for (const o of m.out) if (o.kind !== 'hit' && WORDS[o.kind]) word(WORDS[o.kind][0], o.x, o.y - 34, WORDS[o.kind][1]); } else m.out.forEach(happened); m.out.length = 0;
    if (m.steps % 8 === 0 && !m.won) for (const b of m.moving) if (b.last && !b.off && !b.held) { let r = trails.get(b); if (!r) trails.set(b, r = []); const q = r.at(-1); if (!q || Math.hypot(q[0] - b.x, q[1] - b.y) > 7) r.push([b.x, b.y]); }
    if (!quiet) for (; m.heard < m.log.length; m.heard++) { const e = m.log[m.heard]; if (e.kind === 'lift' || e.from.some(f => lit.has(f))) { const had = lit.parts ??= new Set(); lit.add(e); if (!had.has(e.p)) { had.add(e.p); if (had.size > 2) audio.step(had.size - 3); count(had.size); } } }
    for (const p of m.parts) if (p.up && !p.done && m.steps % 12 === 0) fx.push({ k: 'smoke', x: p.b.x + Math.sin(m.steps) * 4, y: p.b.y + 40, vx: Math.sin(m.steps * 3) * 14, vy: 26, t: 0, life: .8, r: 9 });
  }
}
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - (frame.last ?? now)) / 1000); frame.last = now; time += dt; audio.play();
  if (mode === 'title') { if (!live || live.won && time - over > 2.6 || live.stopped) { const l = LEVELS[[2, 13, 3, 17, 7, 10, 14, 12][demo++ % 8]]; level = l; placed = l.answer; launch(); live.heard = 0; page(); } advance(live, dt, true); if (live.won && !over) over = time; }
  else if (mode === 'run') {
    live.heard ??= 0; const slow = live.won && time - over < .9 ? .3 : 1; advance(live, dt * slow * (fast && !live.won ? 2.5 : 1));
    if (live.won && !over) { over = time; sfx.win(); mutter(live.count <= 3 ? 'dull' : 'yay'); const g = live.won.p; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.28; fx.push({ k: 'bone', x: g.ox, y: g.oy - 30, vx: Math.cos(a) * (120 + i % 5 * 60), vy: Math.sin(a) * (120 + i % 4 * 60) - 170, t: 0, life: 1.7, g: 420, spin: 5 - i % 11, col: [C.bone, C.yellow, C.pink, C.bone][i % 4] }); } }
    if (over && time - over > 2.1) finish();
    if (!live.won && live.stopped && !live.told) { live.told = true; mutter('sad'); sfx.sad(); note(live.cheat ? 'That doesn’t count. It has to start with the finger.' : 'It has stopped. Change something and try again.', 'stay'); }
  } else if (mode === 'done') reveal();
  draw(dt);
}

// ---------- the cartoon at the end ----------
function finish() {
  const n = live.count, b = bones(level, n), was = save.best[level.id] ?? 0; if (!level.shed) { save.best[level.id] = Math.max(was, n); keep(); } mode = 'done'; note(); audio.duck(false); fx = fx.filter(f => f.k === 'bone');
  const goal = live.won.p, words = tell(live, level.end ?? 'And he never got up.'); tale = { ...words, first: new Machine(level, placed), n, b, at: time, shown: 0, score: 0 };
  // letters sit on the drawing of the machine before it started, so match each part to its copy there
  tale.spots = [...words.letters].map(([p, l]) => { const q = tale.first.parts[live.parts.indexOf(p)] ?? p, [w, h] = p.sub ? [2, 2] : sizeOf(p), body = q.b ?? null, x = p.sub ? body.x : q.ox, y = p.sub ? body.y - 24 : q.oy - h * CELL; return { p, l, x, y, w, ty: Math.max(20, y - 10) }; });
  for (let k = 0; k < 6; k++) tale.spots.forEach((a, i) => tale.spots.forEach((o, j) => { if (i >= j) return; const dx = o.x - a.x, dy = o.ty - a.ty, d = Math.hypot(dx, dy); if (d < 31) { const q = (31 - d) / 2, ux = d ? dx / d : 1, uy = d ? dy / d : 0; a.x -= ux * q; a.ty -= uy * q; o.x += ux * q; o.ty += uy * q; } }));
  for (const s of tale.spots) { s.x = Math.max(18, Math.min(W - 18, s.x)); s.ty = Math.max(18, Math.min(610, s.ty)); }
  tale.paths = [...trails].filter(([b2, r]) => words.letters.has(b2.part) && r.length > 3 && (b2.part.type !== 'books' || b2.n === 4) && !['seesaw', 'hoist', 'can'].includes(b2.part.type)).map(([, r]) => r);
  const s = $('story'); s.replaceChildren(...words.pieces.map((q, i) => { const e = document.createElement('span'); if (q.letter) { const [a, z] = q.text.split(/ (?=\([A-Z0-9]+\)$)/), k = document.createElement('b'); k.textContent = z; e.append(a + ' ', k); } else e.textContent = q.text; if (i === words.pieces.length - 1) { const t = q.text.slice(2); e.textContent = '. '; const k = document.createElement('b'); k.textContent = t; e.append(k); } return e; }));
  $('app').classList.add('done'); $('panel').hidden = true; $('strip').hidden = false; $('after').style.visibility = 'hidden'; $('next').textContent = level.shed ? 'Keep building' : LEVELS[LEVELS.indexOf(level) + 1] ? 'Next chore' : 'All chores'; $('again').hidden = !!level.shed; count(n);
}
function reveal() {
  const q = tale; if (q.done) return; const el = $('story').children, due = Math.min(el.length, Math.floor((time - q.at - .35) / (.85 / Math.max(3, Math.min(6, q.n / 2.4))))); while (q.shown < due) { const p = q.pieces[q.shown]; el[q.shown++].classList.add('on'); if (p.letter) { q.up ??= new Map(); if (!q.up.has(p.part)) { q.up.set(p.part, time); audio.step(q.up.size - 1); } } else sfx.type(); }
  if (q.shown >= el.length) { q.end ??= time; if (time - q.end > .25) { q.done = true; score(); } }
}
function hurry() { if (tale && !tale.done) { tale.at = -1e3; } }
const boneRow = (c, n, pop = 3) => { c.width = 264; c.height = 80; const x = c.getContext('2d'); x.scale(2, 2); for (let i = 0; i < 3; i++) { x.save(); x.translate(22 + i * 42, 20); x.rotate(-.5); x.globalAlpha = i < n ? 1 : .22; bone(x, -10, 0, 10, 0, 10, i < n && i < pop ? C.yellow : i < n ? C.bone : '#bbb', 2.4); x.restore(); } };
function score() {
  const q = tale, box = $('score'); $('after').style.visibility = ''; if (level.shed) { box.textContent = `${q.n} steps.`; $('next').focus({ preventScroll: true }); return; } const c = document.createElement('canvas'), s = document.createElement('span'), more = level.par[q.b === 1 ? 0 : 1]; boneRow(c, 0); box.replaceChildren(c, s); for (let i = 1; i <= q.b; i++) setTimeout(() => { if (tale !== q) return; boneRow(c, i); sfx.bone(i); }, i * 260);
  s.textContent = q.b === 3 ? `${q.n} steps to do one chore. Perfect.` : `${q.n} steps. ${q.b === 1 ? 'Two' : 'Three'} bones for ${more}.`; $(q.b === 1 ? 'again' : 'next').focus({ preventScroll: true });
}
function path(c) { c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; for (const r of tale.paths) { const p = new Path2D(); r.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); c.setLineDash([3, 10]); c.lineWidth = 6.5; c.strokeStyle = C.bone; c.stroke(p); c.lineWidth = 3; c.strokeStyle = C.ink; c.stroke(p); c.setLineDash([]); const [x, y] = r.at(-1), [u, v] = r[Math.max(0, r.length - 4)], a = Math.atan2(y - v, x - u); c.save(); c.translate(x, y); c.rotate(a); line(c, 'M-10,-7L0,0L-10,7', 6.5, C.bone); line(c, 'M-10,-7L0,0L-10,7', 3); c.restore(); } c.restore(); }
function letters(c, all) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; for (const s of tale.spots) { const at = all ? 0 : tale.up?.get(s.p); if (at === undefined) continue; const k = all ? 1 : Math.min(1, (time - at) * 7), q = k < 1 ? k * 1.35 : 1; c.save(); c.translate(s.x, s.ty); c.scale(q, q); ink(c, circ(0, 0, 14.5), C.bone, { w: 2.6 }); c.fillStyle = C.ink; c.font = '700 20px Finger'; c.fillText(s.l, 0, 1.5); c.restore(); }
}
/** The finished cartoon as a picture, caption and all. */
function picture() {
  const k = 1.6, c = document.createElement('canvas'), x = c.getContext('2d'), pad = 36; x.font = '400 23px Finger'; const words = tale.pieces.map(p => p.text).join('').split(' '), rows = ['']; for (const w of words) { const t = rows.at(-1) + (rows.at(-1) ? ' ' : '') + w; if (x.measureText(t).width > W) rows.push(w); else rows[rows.length - 1] = t; }
  const top = 104, h = top + H + 34 + rows.length * 31 + 26; c.width = (W + pad * 2) * k; c.height = h * k; x.scale(k, k); x.fillStyle = C.paper; x.fillRect(0, 0, 2000, 2000); x.translate(pad, 0); logo(x, 0, 24, 58); x.textBaseline = 'alphabetic'; x.fillStyle = C.ink; x.font = '700 32px Finger'; x.textAlign = 'right'; x.fillText(level.shed ? 'From the workshop' : level.name, W, 74); x.textAlign = 'left';
  x.save(); x.translate(0, top); const old = [backKey, back, view]; view = { s: 1, d: k, x: 0, y: 0 }; backKey = ''; x.drawImage(backdrop(kind()), 0, 0, W, H); [backKey, back, view] = old; x.beginPath(); x.rect(0, 0, W, H); x.save(); x.clip(); path(x); drawParts(x, tale.first, .2, p => p.goal); drawParts(x, { parts: live.parts.filter(p => p.goal) }, live.t); drawMort(x, level.side, { mood: 'yay', t: .2 }); letters(x, true); x.restore(); line(x, `M0,0H${W}V${H}H0z`, 5); x.restore();
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = C.ink; x.font = '400 23px Finger'; rows.forEach((r, i) => x.fillText(r, 0, top + H + 44 + i * 31)); return c;
}
$('save').onclick = () => picture().toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `lift-a-finger-${level.id ?? 'workshop'}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); sfx.put(); });

// ---------- the title, in bones ----------
function masthead() { const el = $('logo'), r = el.getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1); if (!r.width) return; el.width = r.width * d; el.height = r.height * d; const c = el.getContext('2d'); c.scale(d, d); let h = r.height * .6; const w = logo(null, 0, 0, h); h *= Math.min(1, r.width * .92 / w); logo(c, (r.width - logo(null, 0, 0, h)) / 2, (r.height - h) / 2, h); }
new ResizeObserver(masthead).observe($('logo'));

// ---------- getting about ----------
const solved = () => LEVELS.filter(l => save.best[l.id]).length, open = l => save.best[l.id] || LEVELS.indexOf(l) <= solved() + 2, nextUp = () => LEVELS.find(l => !save.best[l.id]) ?? LEVELS[0];
const page = () => document.documentElement.style.setProperty('--page', LOOK[kind()].page);
function start(l) {
  audio.wake(); level = l; mode = 'edit'; live = null; tale = null; fx = []; past = []; sel = held = drag = null; hints = []; speech = null; startedAt = time; $('app').classList.remove('title'); $('app').classList.toggle('shed', !!l.shed); $('list').hidden = true; $('name').textContent = l.shed ? 'Workshop' : l.name; $('hint').hidden = !!l.shed; $('wall').hidden = !l.shed; page();
  placed = (l.shed ? save.shed : save.plans[l.id] ?? []).filter(p => PARTS[p.type]).map(p => ({ ...p })); if (!l.shed) { const left = { ...l.tray }; placed = placed.filter(p => left[p.type]-- > 0); } placed = placed.filter((p, i) => !trouble(p, [...l.fixed, ...placed.slice(0, i), ...placed.slice(i + 1)], l.side)); audio.duck(false); ready(); if (!l.shed) note(l.line, true); resize(); room.focus({ preventScroll: true });
}
const SHED = { id: 'workshop', name: 'Workshop', shed: true, fixed: [], tray: {}, answer: [], par: [99, 99] };
function home() { mode = 'title'; live = null; tale = null; fx = []; speech = null; note(); $('tools').hidden = true; $('app').classList.add('title'); $('app').classList.remove('running', 'done'); const n = nextUp(); $('play').textContent = solved() ? solved() === LEVELS.length ? 'Play again' : `Next: ${n.name}` : 'Play'; audio.duck(false); }
function onward() { if (level.shed) { mode = 'edit'; live = null; return ready(); } const n = LEVELS[LEVELS.indexOf(level) + 1]; n ? start(n) : openList(); }
function openList() {
  if (mode === 'run') stop(); sfx.tap(); const box = document.createElement('div'), head = document.createElement('header'), h = document.createElement('h2'), b = document.createElement('button'), t = document.createElement('button'), days = document.createElement('div'); box.className = 'paper'; h.textContent = 'Things to do today'; b.type = t.type = 'button'; b.textContent = 'Close'; t.textContent = 'Front page'; b.onclick = closeList; t.onclick = () => { closeList(); home(); }; head.append(h); if (mode !== 'title') head.append(t); head.append(b); days.className = 'days';
  ROOMS.forEach((r, i) => { const d = document.createElement('div'), n = document.createElement('h3'), ol = document.createElement('ol'); n.textContent = r.name; n.style.background = LOOK[r.room].wall; for (const l of LEVELS.filter(l => l.room === i)) { const li = document.createElement('li'), k = document.createElement('button'), s = document.createElement('span'), best = save.best[l.id]; k.type = 'button'; s.textContent = l.name; k.append(s); k.disabled = !open(l); k.classList.toggle('done', !!best); if (best) { const c = document.createElement('canvas'); boneRow(c, bones(l, best)); k.append(c); } else { const m = document.createElement('small'); m.textContent = open(l) ? 'Not done' : 'Later'; k.append(m); } k.onclick = () => start(l); li.append(k); ol.append(li); } d.append(n, ol); days.append(d); });
  box.append(head, days); $('list').replaceChildren(box); $('list').hidden = false; (days.querySelector('button:not(.done):not(:disabled)') ?? b).focus({ preventScroll: true });
}
function closeList() { $('list').hidden = true; if (mode === 'done' && !tale) home(); room.focus({ preventScroll: true }); }
$('list').addEventListener('pointerdown', e => { if (e.target === $('list')) closeList(); });
function toggleSound() { save.mute = !save.mute; keep(); buttons(); sfx.tap(); }
function buttons() { audio.setSound(!save.mute); audio.setMusic(!save.mute && !save.noTune); for (const b of document.querySelectorAll('.snd')) b.setAttribute('aria-pressed', !save.mute); $('mus').setAttribute('aria-pressed', !save.noTune); }
addEventListener('pointerdown', audio.wake, { capture: true });
$('play').onclick = () => start(nextUp()); $('all').onclick = $('back').onclick = openList; $('shed').onclick = () => start(SHED); $('go').onclick = () => { audio.wake(); go(); }; $('undo').onclick = undo; $('hint').onclick = hint; $('turn').onclick = turn; $('bin').onclick = bin; $('next').onclick = onward; $('again').onclick = () => { mode = 'edit'; live = null; ready(); };
$('clear').onclick = () => { if (!placed.length) return; remember(); placed = []; sel = null; sfx.bin(); changed(); }; $('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', fast); }; $('mus').onclick = () => { save.noTune = !save.noTune; keep(); buttons(); }; for (const b of document.querySelectorAll('.snd')) b.onclick = toggleSound; $('wall').onclick = () => { shedRoom = (shedRoom + 1) % 4; page(); };

buttons(); await Promise.all([document.fonts.load('400 20px Finger'), document.fonts.load('700 20px Finger')]).catch(() => {}); home(); masthead(); requestAnimationFrame(frame);
try { sessionStorage.removeItem('lift-a-finger.tries'); } catch {}
if (location.hostname === 'localhost') window.game = { get s() { return { mode, level, placed, live, tale, sel, drag, held }; }, start, go, LEVELS, picture, save, set(p) { placed = p.map(q => ({ ...q })); changed(); }, skip(t) { for (let i = 0; i < t * 240; i++) advance(live, 1 / 240, true); } };

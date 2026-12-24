import { W, H, SEEN, TPS, M, SEASONS, noise } from './world.js';
import { View } from './view.js'; import * as D from './draw.js'; import * as S from './audio.js'; import { fresh, save, load } from './save.js';
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const icon = (s) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
const SKIES = [
  [null, 'Natural', icon('<path d="M4 12a8 8 0 0 1 13.500-5.800L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.500 5.800L4 15M4 20v-5h5"/>'), 'The seasons decide the weather'],
  ['sun', 'Sun', icon('<circle cx="12" cy="12" r="4" fill="#f6c23c"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>'), 'Dry and clear'],
  ['rain', 'Rain', icon('<path d="M7 14a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1A3.500 3.500 0 0 1 17.500 14z"/><path d="M8 18v2M12 18v3M16 18v2"/>'), 'Steady rain'],
  ['storm', 'Storm', icon('<path d="M7 13a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1A3.500 3.500 0 0 1 17.500 13z"/><path d="m13 12-3 5h4l-3 5M6 17l-1 3M19 17l-1 3"/>'), 'A downpour that can flood tunnels'],
  ['snow', 'Snow', icon('<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10M9.500 3.500 12 6l2.500-2.500M9.500 20.500 12 18l2.500 2.500"/>'), 'Cold, which sends the ants inside'],
];
const TOOLS = [
  ['look', 'Look', icon('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'), 'Drag to move around, click an ant to follow it'],
  ['seed', 'Seeds', icon('<ellipse cx="8" cy="14" rx="3" ry="5" transform="rotate(30 8 14)" fill="#f0a92e"/><ellipse cx="16" cy="10" rx="3" ry="5" transform="rotate(-20 16 10)" fill="#f0a92e"/>'), 'Drop seeds'],
  ['sugar', 'Sugar', icon('<path d="m12 3 8 4v9l-8 5-8-5V7z" fill="#a88f9b"/><path d="m4 7 8 5 8-5M12 12v9"/>'), 'Drop sugar'],
];
const FOOD = { seed: [M.SEED, .5], sugar: [M.SUGAR, .9] }, DROP = 5;
const pref = { tool: 'look', volume: .6, scent: false };
try { Object.assign(pref, JSON.parse(localStorage.getItem('underfoot.prefs'))); } catch { /* first visit */ }
const keep = () => { try { localStorage.setItem('underfoot.prefs', JSON.stringify(pref)); } catch { /* storage blocked */ } };

let view, world, life, col, speed = 1, debt = 0, last = 0, t = 0, wet = 0, chosen = null, newsT = 0, shown = '';
const earth = $('earth'), over = $('over'), c = over.getContext('2d'), cam = { x: 150, y: 40, z: 5 }, goal = { ...cam }, size = { w: 0, h: 0, dpr: 1 };
const keys = new Set(), hands = new Map(); let hover = null, pinch = null;

// ---------- camera ----------
let detail = 1, slow = 0, cost = 0; // the earth is drawn coarser if this machine can't keep up
const least = () => Math.max(size.w / W, size.h / (SEEN - 4));
function bound(o) { o.z = clamp(o.z, least(), 18); o.x = clamp(o.x, 0, W - size.w / o.z); o.y = clamp(o.y, 0, SEEN - size.h / o.z); }
function resize() {
  size.w = innerWidth; size.h = innerHeight; size.dpr = Math.min(devicePixelRatio || 1, 2);
  for (const [k, s] of [[earth, size.dpr * detail], [over, size.dpr]]) { k.width = Math.round(size.w * s); k.height = Math.round(size.h * s); } bound(goal); bound(cam);
}
function zoom(k, sx, sy) { const wx = goal.x + sx / goal.z, wy = goal.y + sy / goal.z; goal.z *= k; goal.z = clamp(goal.z, least(), 18); goal.x = wx - sx / goal.z; goal.y = wy - sy / goal.z; bound(goal); }
function lookAt(x, y, z = goal.z) { goal.z = z; goal.x = x - size.w / z / 2; goal.y = y - size.h / z / 2; bound(goal); }
const at = (sx, sy) => ({ x: cam.x + sx / cam.z, y: cam.y + sy / cam.z });

// ---------- dropping food ----------
function feed(h, dt) { // it falls from wherever the pointer is, but always from above the ground
  const p = at(h.sx, h.sy), [m, rate] = FOOD[pref.tool], x = clamp(Math.round(p.x), DROP, W - 1 - DROP), y = Math.max(4, Math.min(p.y, world.ground[x] - DROP - 2));
  if (world.paint(x, y, DROP, m, Math.min(1, rate * dt))) S.work(pref.tool);
}
function pickAnt(sx, sy) {
  const p = at(sx, sy); let best = null, bd = Math.max(5, 22 / cam.z);
  for (const a of [...col.ants, ...(col.queen ? [col.queen] : [])]) { const d = Math.hypot(a.rx - p.x, a.ry - p.y); if (d < bd) { bd = d; best = a; } } return best;
}
over.addEventListener('pointerdown', (e) => {
  if (!world) return; S.wake(); over.focus({ preventScroll: true }); over.setPointerCapture(e.pointerId); $('menu').hidden = true; $('more').setAttribute('aria-expanded', false);
  const h = { sx: e.clientX, sy: e.clientY, x0: e.clientX, y0: e.clientY, pan: pref.tool === 'look' || e.button > 0 || keys.has(' '), far: 0, t: performance.now() }; hands.set(e.pointerId, h); if (!h.pan && hands.size === 1 && FOOD[pref.tool]) feed(h, .3);
  if (hands.size === 2) { for (const q of hands.values()) q.pan = true; pinch = null; }
});
over.addEventListener('pointermove', (e) => {
  hover = e.pointerType === 'touch' ? null : { x: e.clientX, y: e.clientY }; const h = hands.get(e.pointerId); if (!h) return;
  const dx = e.clientX - h.sx, dy = e.clientY - h.sy; h.sx = e.clientX; h.sy = e.clientY; h.far = Math.max(h.far, Math.hypot(h.sx - h.x0, h.sy - h.y0));
  if (hands.size === 2) {
    const [a, b] = [...hands.values()], d = Math.hypot(a.sx - b.sx, a.sy - b.sy), mx = (a.sx + b.sx) / 2, my = (a.sy + b.sy) / 2;
    if (pinch) { zoom(d / pinch.d, mx, my); goal.x -= (mx - pinch.mx) / goal.z; goal.y -= (my - pinch.my) / goal.z; bound(goal); Object.assign(cam, goal); } pinch = { d, mx, my }; chosen = null;
  } else if (h.pan && h.far > 5) { chosen = null; goal.x -= dx / goal.z; goal.y -= dy / goal.z; bound(goal); Object.assign(cam, goal); }
});
function lift(e) {
  const h = hands.get(e.pointerId); if (!h) return; hands.delete(e.pointerId); pinch = null; if (e.pointerType === 'touch') hover = null;
  if (e.type === 'pointerup' && h.far < 6 && performance.now() - h.t < 400 && pref.tool === 'look') chosen = pickAnt(h.sx, h.sy);
}
over.addEventListener('pointerup', lift); over.addEventListener('pointercancel', lift); over.addEventListener('pointerleave', () => { hover = null; });
over.addEventListener('contextmenu', (e) => e.preventDefault());
over.addEventListener('wheel', (e) => { e.preventDefault(); if (world) zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .0022), e.clientX, e.clientY); }, { passive: false });

// ---------- controls ----------
function setTool(id) { pref.tool = id; keep(); for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.id === id); }
function setSky(id) { world.sky = id; showSky(); }
function showSky() { [...$('skies').children].forEach((b, k) => b.setAttribute('aria-pressed', SKIES[k][0] === world.sky)); }
function dockButton(box, [id, name, svg, title], key, go) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.innerHTML = svg + `<span>${name}</span>`; b.title = `${title} (${key})`; b.onclick = () => { S.wake(); go(id); over.focus(); }; $(box).append(b); }
function setSpeed(v) { speed = v; for (const b of $('speed').children) b.setAttribute('aria-pressed', +b.dataset.v === v); }
SKIES.forEach((d, k) => dockButton('skies', d, k + 1, setSky)); TOOLS.forEach((d, k) => dockButton('tools', d, k + 6, setTool));
for (const [v, label, name] of [[0, 'II', 'Pause'], [1, '1×', 'Normal speed'], [3, '3×', 'Fast'], [8, '8×', 'Very fast']]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = label; b.title = name; b.setAttribute('aria-label', name); b.onclick = () => { S.wake(); setSpeed(v); over.focus(); }; $('speed').append(b); }
$('volume').value = pref.volume; $('volume').oninput = (e) => { pref.volume = +e.target.value; S.wake(); S.setVolume(pref.volume); keep(); }; S.setVolume(pref.volume);
$('scent').checked = pref.scent; $('scent').onchange = (e) => { pref.scent = e.target.checked; keep(); };
$('more').onclick = () => { const m = $('menu'); m.hidden = !m.hidden; $('more').setAttribute('aria-expanded', !m.hidden); };
$('queen').onclick = () => { if (!col.queen) return tell('There is no queen right now. A new one will come.'); chosen = col.queen; goal.z = Math.max(goal.z, 8); $('menu').hidden = true; };
let sure = 0; $('anew').onclick = () => { if (performance.now() - sure > 4000) { sure = performance.now(); $('anew').textContent = 'Replace this world?'; setTimeout(() => { $('anew').textContent = 'Make a new world'; }, 4000); return; } sure = 0; $('anew').textContent = 'Make a new world'; $('menu').hidden = true; enter(fresh((Math.random() * 1e9) | 0)); save(state()); tell('A queen has landed on new ground.'); };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), typing = e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON';
  if (k === 'escape') { chosen = null; $('menu').hidden = true; } if (typing && (k === ' ' || k === 'enter' || k.startsWith('arrow'))) return;
  if (k >= '1' && k <= '5') setSky(SKIES[k - 1][0]); else if (k >= '6' && k <= '8') setTool(TOOLS[k - 6][0]); else if (k === 'p') setSpeed(speed ? 0 : 1);
  else if (k === '+' || k === '=') zoom(1.2, size.w / 2, size.h / 2); else if (k === '-') zoom(1 / 1.2, size.w / 2, size.h / 2);
  if (k.startsWith('arrow') || k === ' ') e.preventDefault(); keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); hands.clear(); });
addEventListener('resize', resize); addEventListener('pagehide', () => world && save(state()));
document.addEventListener('visibilitychange', () => { S.hush(document.hidden); if (document.hidden && world) save(state()); });
function tell(text) { $('news').textContent = text; $('news').classList.add('on'); newsT = 6; }

// ---------- the world turning ----------
const state = () => ({ w: world, life, col });
function enter(s) { world = s.w; life = s.life; col = s.col; chosen = null; showSky(); const q = col.queen || col.rooms[0]; lookAt(q.x, world.ground[q.x] + 24, clamp(size.w / 235, 3.6, 8)); Object.assign(cam, goal); }
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000); last = now; t += dt;
  for (const h of hands.values()) if (!h.pan && hands.size === 1 && FOOD[pref.tool]) feed(h, dt);
  debt = Math.min(debt + dt * TPS * speed, 12); const start = performance.now();
  while (debt >= 1) { debt--; world.step(); life.step(); col.step(); if (performance.now() - start > 22) { debt = 0; break; } }
  if (!document.hidden && speed < 8 && dt < .1) { slow += (dt * 1000 - slow) * .03; if (slow > 45 && detail > .5) { detail -= .25; slow = 10; resize(); } }
  const pan = 260 * dt / Math.sqrt(goal.z / 4), kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  if (kx || ky) { chosen = null; goal.x += kx * pan; goal.y += ky * pan; bound(goal); }
  if (chosen && (chosen.dead || (chosen !== col.queen && !col.ants.includes(chosen)))) { tell(chosen.age > chosen.life ? 'That ant lived a full life.' : 'That ant didn’t make it.'); chosen = null; }
  if (chosen) lookAt(chosen.rx, chosen.ry);
  const e = 1 - Math.exp(-dt * (chosen ? 5 : 14)); for (const k of ['x', 'y', 'z']) cam[k] += (goal[k] - cam[k]) * e;
  paint(dt); hud(dt); S.air(world); cost += (performance.now() - now - cost) * .05;
}
function paint(dt) {
  wet += (world.rain - wet) * Math.min(1, dt * 2); const { dpr } = size, wind = (noise(t * .23, 5) - .35) * (1 + world.rain * 2), light = .42 + .58 * world.sun, z = cam.z * dpr;
  view.draw(world, cam, z * detail, t, wet); const v = { x: cam.x, y: cam.y, w: size.w / cam.z, h: size.h / cam.z };
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, over.width, over.height); c.setTransform(z, 0, 0, z, -cam.x * z, -cam.y * z);
  D.plants(c, life, t, light, world.season, wind, v); if (pref.scent) D.scents(c, world, v); D.brood(c, col);
  const seen = (a) => a.rx > v.x - 6 && a.rx < v.x + v.w + 6 && a.ry > v.y - 6 && a.ry < v.y + v.h + 6, bright = (a) => (a.y < world.ground[a.x] ? light : 1);
  if (col.queen) { D.settle(col.queen, world, dt, life, t, wind, true); D.ant(c, col.queen, t, 1, true); }
  for (const a of col.ants) { D.settle(a, world, dt * Math.max(1, speed), life, t, wind); if (seen(a)) D.ant(c, a, t, bright(a), false); }
  D.rain(c, world, v, dt, wind);
  if (chosen) { c.strokeStyle = '#fbf1df'; c.lineWidth = 1.6 / cam.z; c.beginPath(); c.arc(chosen.rx, chosen.ry, chosen === col.queen ? 9 : 5.5, 0, 7); c.stroke(); }
  const h = [...hands.values()][0], p = h ? { x: h.sx, y: h.sy } : hover;
  if (p && FOOD[pref.tool] && !h?.pan) { // where it will fall
    const q = at(p.x, p.y), g = world.ground[clamp(q.x | 0, 0, W - 1)], y = Math.min(q.y, g - DROP - 2);
    c.strokeStyle = 'rgba(251,241,223,.9)'; c.lineWidth = 1.5 / cam.z; c.beginPath(); c.arc(q.x, y, DROP, 0, 7); c.stroke();
    c.setLineDash([1.2, 1.6]); c.beginPath(); c.moveTo(q.x, y + DROP); c.lineTo(q.x, g); c.stroke(); c.setLineDash([]);
  }
}
let hudT = 0, saveT = 25;
function hud(dt) {
  if (newsT > 0 && (newsT -= dt) <= 0) $('news').classList.remove('on');
  if (col.news.length && newsT <= 0) { tell(col.news.shift()); S.note(); } if (col.news.length > 3) col.news.splice(0, col.news.length - 3);
  if ((saveT -= dt) < 0) { saveT = 25; save(state()); }
  const tag = $('tag'); tag.hidden = !chosen;
  if (chosen) { const q = chosen === col.queen, html = q ? '<b>The queen</b><small>' + (col.roomType(q ? chosen.y * W + chosen.x : 0) === 0 ? 'In her chamber' : 'Looking for her chamber') + '</small>' : `<b>Ant ${chosen.id}</b><small>${col.describe(chosen)}</small>`; if (html !== shown) tag.innerHTML = shown = html; tag.style.left = clamp((chosen.rx - cam.x) * cam.z, 100, size.w - 100) + 'px'; tag.style.top = Math.max(100, (chosen.ry - cam.y - (q ? 10 : 6.5)) * cam.z) + 'px'; }
  if ((hudT -= dt) > 0) return; hudT = .4;
  const sky = world.rain > .15 ? (world.cold ? ', snow' : world.rain > 1 ? ', storm' : ', rain') : world.sun < .15 ? ', night' : ''; $('when').textContent = `${SEASONS[world.season]}, year ${world.year}${sky}`;
  $('count').textContent = `${col.ants.length} ants, ${col.brood.length} young, ${col.store} food`;
}

try {
  view = new View(earth); resize(); setTool(TOOLS.some((x) => x[0] === pref.tool) ? pref.tool : 'look'); setSpeed(1);
  const kept = await load(); enter(kept || fresh((Math.random() * 1e9) | 0)); if (!kept) tell('A queen has landed. You control the weather and the food. The ants do the rest.');
  if (/^(localhost|127\.)/.test(location.hostname)) window.underfoot = { get cost() { return { cost, detail }; }, get world() { return world; }, get col() { return col; }, get life() { return life; }, get cam() { return cam; }, lookAt, enter, fresh, save, load, state, setSpeed };
  try { sessionStorage.removeItem('underfoot.tries'); } catch { /* storage blocked */ }
  over.focus(); requestAnimationFrame((n) => { last = n; frame(n); });
} catch (e) {
  console.error(e); document.body.innerHTML = `<p class="broken">${e.message === 'webgl2' ? 'Underfoot needs WebGL 2, which this browser has turned off or doesn’t support.' : 'Something went wrong while starting Underfoot.'}</p>`;
}

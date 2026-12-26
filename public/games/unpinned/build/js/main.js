import { Renderer } from './gl.js';
import { Geo } from './geo.js';
import { KINDS, pinGeo } from './giants.js';
import { LANDS, build, ground, mixSky, rocks, ruins, inside } from './land.js';
import { Player, HEARTS } from './player.js';
import { makeClimber } from './climber.js';
import { Input } from './input.js';
import { sfx, wake, music, setVolume, hush } from './audio.js';
import { clamp, damp, damp3, smooth, add, sub, len, norm, mul, trs, frame, cross, angleTo, point, TAU } from './math.js';

const $ = (s) => document.querySelector(s), KEY = 'unpinned.save', still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const save = { best: [], volume: .7 };
try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d?.best)) save.best = d.best.slice(0, 3).map((v) => (v > 0 ? +v : 0)); if (d?.volume >= 0 && d.volume <= 1) save.volume = d.volume; } catch { /* start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* play on without saving */ } };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const r = new Renderer($('#view')), input = new Input($('#view')), climber = makeClimber(r);
const lone = (f) => { const g = new Geo(); f(g); return r.mesh(g); };
const M = {
  pin: r.mesh(pinGeo()), eye: lone((g) => g.ball('#ffffff', [0, 0, 0], 1, { rings: 4, sides: 7, shade: 0 })), puff: lone((g) => g.ball('#ffffff', [0, 0, 0], 1, { rings: 3, sides: 5, shade: .04 })),
  chip: lone((g) => g.box('#ffffff', [0, 0, 0], [1, 1, 1])), beam: lone((g) => g.lathe('#ffffff', [[0, .22], [26, .05]], { sides: 5, shade: 0 })),
  ring: lone((g) => { for (let i = 0; i < 48; i++) { const p = (k, q, y) => [Math.sin(k / 48 * TAU) * q, y, Math.cos(k / 48 * TAU) * q]; g.tri(p(i, 1, 0), p(i + 1, 1, 0), p(i, .97, 1), [1, 1, 1], [0, 0, 0]); g.tri(p(i + 1, 1, 0), p(i, .97, 1), p(i + 1, .97, 1), [1, 1, 1], [0, 0, 0]); } }),
};
for (const k of ['beam', 'ring', 'puff', 'chip']) M[k].shadow = false;

let level = 0, giant, player, landMesh, growth, lamps, phase = 'menu', time = 0, run = 0, slow = 0, quake = 0, bits = [], weather = 0, wake0 = 0, seen = new Set(), hintT = 0, fallen = 0, told = 0;
const cam = { yaw: Math.PI, pitch: .2, dist: 10, eye: [0, 20, 60], to: [0, 10, 0], focus: [0, 0, 0], fov: 1.05, idle: 0 };

function drop(mesh) { if (!mesh) return; r.gl.deleteVertexArray(mesh.vao); r.gl.deleteBuffer(mesh.inst); r.meshes.splice(r.meshes.indexOf(mesh), 1); }
function load(i, start) {
  level = i; [landMesh, growth, lamps, ...ruins.map((k) => k.mesh)].forEach(drop); if (giant) for (const p of [...giant.parts, ...giant.props]) drop(p.mesh);
  const made = build(i); landMesh = r.mesh(made.land); growth = r.mesh(made.growth); growth.shadow = false; lamps = made.lamps.data.length ? r.mesh(made.lamps) : null; if (lamps) lamps.shadow = false;
  for (const k of ruins) { k.mesh = r.mesh(k.geo); k.geo = null; }
  giant = new KINDS[i](); if (start && !i) giant.pos = [0, 0, -96]; // under the hill, on its way out
  for (const p of [...giant.parts, ...giant.props]) p.mesh = r.mesh(p.geo());
  player = new Player(event); player.reset([0, 0, start && !i ? -8 : 52]); bits = []; weather = 0; run = 0; slow = 0; fallen = 0; cam.yaw = Math.PI; cam.pitch = .02;
  giant.update(1 / 60, { p: player.p, on: false });
}
function begin(i) {
  wake(); load(i, true); phase = 'intro'; wake0 = 0; $('#menu').hidden = true; $('#hud').hidden = true; seen = new Set(); input.clear(); input.lock();
  card(giant.name, giant.line); sfx.groan(giant.pitch); $('#touch').hidden = !input.touch; document.body.classList.toggle('fingers', input.touch);
}
function card(a, b) { const c = $('#card'); c.hidden = true; void c.offsetWidth; $('#card h2').textContent = a; $('#card p').textContent = b; c.hidden = false; }
function hint(text, secs = 5, warn = false) { const h = $('#hint'); h.textContent = text; h.className = 'show' + (warn ? ' warn' : ''); hintT = secs; }
const once = (id, text, secs) => { if (seen.has(id)) return false; seen.add(id); hint(text, secs); return true; };

function menu(paused = false) {
  phase = paused ? 'paused' : 'menu'; input.unlock(); $('#menu').hidden = false; $('#card').hidden = true; $('#touch').hidden = true; $('#hud').hidden = true; hush(paused);
  const box = $('#choices'); box.textContent = '';
  const button = (a, b, f, main, off) => { const e = document.createElement('button'), s = document.createElement('small'); e.type = 'button'; e.append(a, s); s.textContent = b; e.onclick = () => { hush(false); wake(); sfx.click(); f(); }; e.className = main ? 'main' : ''; e.disabled = !!off; box.append(e); if (main) e.focus({ preventScroll: true }); };
  if (paused) { $('#blurb').textContent = giant.hint; button('Keep climbing', '', resume, true); button('Start this one again', '', () => begin(level)); button('Leave', '', () => { load(level); menu(); }); return; }
  const done = save.best.filter(Boolean).length, next = Math.min(done, 2);
  KINDS.forEach((K, i) => { const open = !i || save.best[i - 1]; button(open ? K.title : 'Still asleep', save.best[i] ? `freed in ${clock(save.best[i])}` : open ? 'pinned' : '', () => begin(i), i === next, !open); });
  $('#blurb').textContent = done === 3 ? 'Rain, wind and night are back. There are lights on in the city. Thank you.' : 'The city nailed the walking hills to the earth so the weather would hold still. It did. Nothing has grown since. Climb up. Pull the pins.';
}
function resume() { phase = 'play'; $('#menu').hidden = true; $('#touch').hidden = !input.touch; input.clear(); input.lock(); }

function puff(p, n, color, o = {}) { for (let i = 0; i < n && bits.length < 700; i++) { const a = Math.random() * TAU, s = (o.speed ?? 6) * (.4 + Math.random()); bits.push({ p: add(p, [Math.sin(a) * (o.r ?? 1), Math.random() * .6, Math.cos(a) * (o.r ?? 1)]), v: [Math.sin(a) * s, (o.up ?? 3) * Math.random(), Math.cos(a) * s], t: 0, life: (o.life ?? 1.2) * (.6 + Math.random() * .7), size: (o.size ?? .8) * (.5 + Math.random()), g: o.g ?? -1, color, mesh: o.mesh ?? M.puff, a: o.a ?? .6, glow: o.glow ?? .2 }); } }
const near = (p) => clamp(1.25 - len(sub(p, player.p)) / 75, .12, 1);
function event(type, e = {}) {
  if (type === 'step') { sfx.step(); if (!player.on) puff(add(player.p, [0, -.8, 0]), 1, dust(), { size: .2, speed: 1, up: 1, r: .1, life: .5 }); }
  else if (type === 'hurt') { sfx.hurt(); quake = Math.max(quake, .7); }
  else if (type === 'thrown') { sfx.hop(); hint(`Shaken off! Hold ${input.name('jump')} to open your parasol`, 3, true); }
  else if (type === 'slip') hint('Your grip gave out. Stand somewhere flat to rest.', 3, true);
  else if (type === 'land') sfx.land(e.v);
  else if (type === 'creak') { sfx.creak(e.k); const q = giant.pinAt(e.pin ?? player.pulling ?? player.nearPin); if (q) puff(q.p, 2, [1, .55, .7], { size: .13, speed: 3, up: 4, r: .2, g: 8, life: .5, mesh: M.chip, a: 1, glow: 1 }); }
  else if (type === 'pin') {
    const q = giant.pinAt(e.pin); sfx.pin(); slow = .5; quake = .5; puff(q.p, 46, [1, .42, .6], { size: .3, speed: 9, up: 13, r: .3, g: 10, life: 1.5, mesh: M.chip, a: 1, glow: .9 });
    bits.push({ p: q.p, v: add(q.n.map((v) => v * 17), [0, 9, 0]), t: 0, life: 3, size: 1, g: 22, color: [1, 1, 1], mesh: M.pin, a: 1, glow: 0, spin: 7 });
    const left = giant.pins.filter((p) => !p.out).length;
    if (left) hint(left === 1 ? 'One pin left.' : `${left} pins left.`, 3); else win();
    giant.shakeT = -1; giant.nextShake = 6;
  } else sfx[type]?.();
}
const dust = () => { const s = LANDS[level].before.fog; return s.map((v, i) => v * .55 + LANDS[level].before.ground[i] * .45); };
function win() {
  phase = 'won'; giant.free = true; giant.ring = null; slow = 1; wake0 = 0; sfx.free(); player.safe = 99;
  if (!save.best[level] || run < save.best[level]) save.best[level] = run; store();
  $('#hint').className = ''; $('#hud').hidden = true;
  card(['The rain comes home', 'The wind gets up', 'Night falls, at last'][level], `${giant.name} is free. ${clock(run)}`);
}
function call() { sfx.call(); if (!giant.free && !player.on) { giant.cool = Math.min(giant.cool, .6); for (let i = 0; i < 3; i++) puff(add(player.p, [0, 1.6, 0]), 3, [1, .9, .5], { size: .15, up: 5, speed: 2, mesh: M.chip, a: 1, glow: 1 }); } }

/** A building comes down: it stops being solid, leans, and sinks into its own dust. */
function topple(k) {
  k.fall = 0; rocks.splice(rocks.indexOf(k.box), 1); const n = near([k.x, k.y, k.z]);
  sfx.crash(n); quake = Math.max(quake, n * .5);
}
function crumble(dt) {
  for (const k of ruins) {
    if (k.fall < 0) { const y = k.y + Math.min(k.h * .5, 6); if (giant.near([k.x, y, k.z]).d < k.w * .75) topple(k); }
    else if (k.fall < 2.4) { k.fall += dt; if (Math.random() < dt * 26) puff([k.x, k.y + 1, k.z], 3, dust(), { size: 2, speed: 9, up: 9, r: k.w * .6, life: 2, a: .5 }); if (Math.random() < dt * 14) puff([k.x, k.y + k.h * .4 * (1 - k.fall / 2.4), k.z], 2, LANDS[level].before.ground, { size: .7, speed: 7, up: 8, r: k.w * .4, g: 16, life: 1.2, mesh: M.chip, a: 1, glow: 0 }); }
  }
}
function step(dt) {
  time += dt;
  const k = phase === 'play' ? input.read() : { x: 0, y: 0, grip: phase === 'won' && player.on, jump: false, hold: phase === 'won', pull: false };
  if (phase === 'play') { run += dt; if (input.take('call')) call(); }
  const look = norm([Math.sin(cam.yaw), 0, Math.cos(cam.yaw)]);
  const foe = phase === 'play' || phase === 'won' ? { p: player.p, v: player.v, on: player.on } : phase === 'intro' && !level ? { p: player.p, on: false } : { p: [Math.sin(time * .1) * 45, 0, Math.cos(time * .1) * 45], on: false };
  if (phase !== 'play') giant.cool = Math.max(giant.cool, 2.5);
  giant.update(dt, foe);
  if (phase !== 'menu') { if (phase === 'won') player.grip = 100; player.update(dt, k, look, giant); }
  crumble(dt);
  // what the giant did to the ground, and to you
  for (const e of giant.events.splice(0)) {
    if (e.type === 'groan') { sfx.groan(e.p); continue; }
    const n = near(e.p), at = [e.p[0], ground(e.p[0], e.p[2]), e.p[2]]; sfx.thud(e.n * n); quake = Math.max(quake, e.n * n * (player.on ? .35 : .8));
    puff(at, e.n > .9 ? 34 : 12, dust(), { size: 1.05 * e.n, speed: 11 * e.n, up: 5, r: 2.5, life: 1.6, a: .5 });
    for (const k of ruins) if (k.fall < 0 && Math.hypot(k.x - at[0], k.z - at[2]) < e.r + k.w * .5) topple(k);
    const d = sub(player.p, at), l = Math.hypot(d[0], d[2]);
    if (phase === 'play' && !player.on && l < e.r && d[1] < 4) player.hurt([d[0] / (l || 1), 0, d[2] / (l || 1)]);
  }
  if (phase === 'play' && !player.on) {
    if (giant.ring) { const d = sub(player.p, giant.ring.p), l = Math.hypot(d[0], d[2]), up = player.p[1] - ground(player.p[0], player.p[2]) - .9; if (Math.abs(l - giant.ring.r) < 1 && up < .7) player.hurt([d[0] / l, 0, d[2] / l]); }
    if (level === 2 && giant.speed > 15 && giant.lift < 3) { const h = giant.near(player.p); if ((h.part === giant.head || giant.segs.indexOf(h.part) < 2) && giant.segs.indexOf(h.part) < 2 && h.d < 1.3) player.hurt(norm([h.n[0] + .01, 0, h.n[2]])); }
  }
  if (phase === 'play') {
    if (player.hearts <= 0) { // carried to the edge; pulled pins stay pulled
      fallen++; const a = Math.atan2(player.p[0], player.p[2]); player.reset([Math.sin(a) * (level ? 62 : 80), 0, Math.cos(a) * (level ? 62 : 80)]); player.safe = 3; giant.cool = 5; giant.ring = null;
      hint('You come to at the edge of the ruins. The pins you pulled are still out.', 5);
    }
    teach();
  }
  if (phase === 'won') { weather = damp(weather, 1, .45, dt); if (giant.freeT > 3 && player.on && giant.freeT < 3.1) hint('', 0); }
  if (level === 2 && !still && giant.lift < 8) for (let i = 0; i < 20; i += 3) { const s = giant.segs[i].m; if (Math.random() < .25) puff([s[12], ground(s[12], s[14]), s[14]], 1, dust(), { size: 1.2, speed: 3, up: 4, r: 3, life: .9, a: .4 }); }
  sky(dt);
  for (const b of bits) { b.t += dt; b.v[1] -= b.g * dt; b.p = add(b.p, b.v, dt); if (b.mesh === M.puff) b.v = b.v.map((v) => v * (1 - 1.6 * dt)); }
  bits = bits.filter((b) => b.t < b.life);
  quake = damp(quake, 0, 4.5, dt); hintT -= dt; if (hintT < 0) $('#hint').className = '';
}
function sky(dt) { // the weather each giant was holding back
  const kind = LANDS[level].weather, n = weather * (kind === 'rain' ? 420 : kind === 'petals' ? 40 : 14) * dt, c = cam.eye;
  for (let i = 0; i < Math.floor(n + Math.random()) && bits.length < 700; i++) {
    const p = add(c, [(Math.random() - .5) * 60, kind === 'rain' ? 16 : Math.random() * 22 - 6, (Math.random() - .5) * 60]);
    bits.push(kind === 'rain' ? { p, v: [3, -42, 0], t: 0, life: .8, size: 1, g: 0, color: [.8, .93, 1], mesh: M.chip, a: .55, glow: .6, shape: [.03, 1.5, .03] }
      : kind === 'petals' ? { p, v: [13 + Math.random() * 5, Math.sin(i) * 2, 5], t: 0, life: 3, size: 1, g: 0, color: i % 2 ? [1, .55, .45] : [1, .95, .85], mesh: M.chip, a: 1, glow: .3, shape: [.22, .03, .16], spin: 5 }
        : { p, v: [Math.random() - .5, .6, Math.random() - .5], t: 0, life: 4, size: .1, g: 0, color: [1, .95, .6], mesh: M.puff, a: 1, glow: 1 });
  }
}
function teach() {
  const g = input.name('grip'), j = input.name('jump'), e = input.name('pull');
  if (giant.warned && player.on) hint(`Hold on! (${g})`, .3, true);
  else if (hintT > 0) return;
  else if (run > 1 && once('goal', giant.hint, 7)) return;
  else if (!level && run > 8 && once('grip', `Golden moss is climbable, concrete is not. Get close and hold ${g} to cling.`, 7)) return;
  else if (player.gripping && once('climb', `Keep holding ${g}. Climb with ${input.name('move')}, leap with ${j}.`, 5)) return;
  else if (player.on && !player.gripping && player.n[1] > .7 && once('rest', `Let go of ${g} on flat ground to get your grip back. Red beams mark the pins.`, 6)) return;
  else if (player.mode === 'air' && player.p[1] - ground(player.p[0], player.p[2]) > 8 && once('glide', `Hold ${j} in the air to glide.`, 4)) return;
  else if (!player.on && run - told > 40 && run > 40) { told = run; hint(`${giant.hint} ${input.name('call')} calls it over.`, 6); }
}

/** How high a film camera must be to see `to` over the ruins in between. */
function over(eye, to) {
  const d = sub(to, eye), l = Math.hypot(d[0], d[2]), u = [d[0] / l, d[2] / l]; let y = eye[1];
  for (const k of ruins) {
    if (k.fall >= 0) continue;
    const x = k.x - eye[0], z = k.z - eye[2], along = x * u[0] + z * u[1], off = Math.abs(x * u[1] - z * u[0]), w = smooth(k.w * 1.5 + 4, k.w * .7 + 1, off) * smooth(-k.w - 8, -k.w * .6, along) * smooth(l, l * .6, along);
    if (w) { const f = clamp(along / l, 0, .6); y = Math.max(y, eye[1] + w * (Math.min(48, to[1] + (k.y + k.h + 2 - to[1]) / (1 - f)) - eye[1])); }
  }
  for (const k of rocks) if (inside(k, eye[0], eye[2], 6) && k.top < 9) y = Math.max(y, k.top + 1.5);
  return y;
}
function camera(dt) {
  const p = player.p; let to, dist, eye;
  if (phase === 'menu' || phase === 'intro' || phase === 'won') {
    wake0 += dt; const c = level === 2 ? point(giant.segs[4].m, 0, 0, 0) : [giant.pos[0], ground(giant.pos[0], giant.pos[2]) + (level ? 17 : 19), giant.pos[2]];
    const a = phase === 'won' ? wake0 * .07 - .75 : phase === 'menu' ? time * .05 + .6 : -.5 + wake0 * .2, far = [78, 58, 54][level] + (phase === 'intro' ? 6 - wake0 * 2 : 0), up = phase === 'intro' ? 5 : phase === 'won' ? (level ? 18 : 28) : 9;
    const yaw = phase === 'menu' ? a : giant.yaw + a; eye = [c[0] + Math.sin(yaw) * far, 0, c[2] + Math.cos(yaw) * far]; eye[1] = Math.max(ground(eye[0], eye[2]) + 4, up + ground(c[0], c[2])); eye[1] = over(eye, c); to = c;
    if (phase === 'intro' && !level) { eye = [5 - wake0 * .5, ground(5, 6) + 1.7, 7 - wake0 * .9]; to = [0, 14 + wake0 * 1.6, giant.pos[2] + 30]; }
    if (phase === 'menu' && r.canvas.clientWidth > 700) { const s = norm(cross(sub(to, eye), [0, 1, 0])); to = add(to, s, level ? -13 : -20); }
    if (wake0 < dt * 1.5) { cam.eye = eye; cam.to = to; }
    cam.eye = damp3(cam.eye, eye, 2.5, dt); for (const k of rocks) if (inside(k, cam.eye[0], cam.eye[2], .6) && k.top < 9) cam.eye[1] = Math.max(cam.eye[1], k.top + .7); cam.to = damp3(cam.to, to, 3, dt); cam.focus = c; return;
  }
  const [dx, dy] = input.look(dt); cam.idle = dx || dy ? 0 : cam.idle + dt;
  cam.yaw -= dx; cam.pitch = clamp(cam.pitch + dy, -1.1, 1.35);
  if (player.on && player.n[1] < .5 && cam.idle > 1.2) { const want = Math.atan2(-player.n[0], -player.n[2]), d = angleTo(cam.yaw, want); if (Math.abs(d) < 1.9) cam.yaw += d * (1 - Math.exp(-1.1 * dt)); }
  cam.dist = damp(cam.dist, player.on ? (level ? 13 : 16) : player.mode === 'air' ? 13 : 10, 2, dt);
  // low behind the climber on foot, and lower still beside something tall
  const pitch = cam.pitch - (cam.loom ?? 0) * .08; cam.rise = damp(cam.rise ?? .7, player.on ? 1.4 : .7, 3, dt);
  const dir = [Math.sin(cam.yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(cam.yaw) * Math.cos(pitch)];
  to = add(p, [0, cam.rise, 0]); if (player.on) to = add(to, player.n, 1); dist = cam.dist;
  // stop short of anything solid
  const clear = (s, room) => giant.near(add(to, dir, -s)).d > room;
  let free = 1; while (free < dist && clear(free, .9)) free += .6; free = Math.min(free, dist);
  // and never from inside a wall
  const wall = (s) => { const q = add(to, dir, -s); return rocks.some((k) => q[1] < k.top + .3 && inside(k, q[0], q[2], .4)); };
  let gap = 1.2; while (gap < dist && !wall(gap)) gap += .5;
  // no room on this side: look from beyond the giant instead, where the climber shows through as an outline
  const far = free < (cam.far ? 5 : 3.4); if (far) { free = 6; while (free < 60 && !clear(free, 2)) free += 1; }
  if (!far && !player.on) free = Math.min(free, gap);
  if (far !== !!cam.far) { cam.far = far; cam.gap = free; }
  cam.gap = free < (cam.gap ?? dist) ? damp(cam.gap ?? dist, free, 14, dt) : damp(cam.gap, free, 2.5, dt);
  cam.to = damp3(cam.to, to, 16, dt); if (len(sub(cam.to, to)) > 6) cam.to = to;
  eye = add(cam.to, dir, -cam.gap); const h = giant.near(eye); if (h.d < 1.1) eye = add(eye, h.n, 1.1 - h.d); eye[1] = Math.max(eye[1], ground(eye[0], eye[2]) + .5);
  cam.eye = eye; cam.focus = [p[0], 0, p[2]];
  // near something tall, tip the view up at it
  const tall = level < 2 && !player.on ? smooth(75, 32, Math.hypot(giant.pos[0] - p[0], giant.pos[2] - p[2])) * smooth(.55, .15, cam.pitch) : 0;
  cam.loom = damp(cam.loom ?? 0, tall, 1.5, dt);
}

function draw(dt) {
  const env = mixSky(LANDS[level].before, LANDS[level].after, weather), pink = [1, .3, .5];
  r.draw(landMesh, trs(0, 0, 0));
  if (weather > .01) { r.draw(growth, trs(0, -1.7 * (1 - weather), 0)); if (lamps) r.draw(lamps, trs(0, 0, 0), undefined, 1, Math.min(.99, smooth(.25, .9, weather))); }
  for (const k of ruins) if (k.fall < 2.4) { const f = Math.max(0, k.fall / 2.4), q = f * f; r.draw(k.mesh, mul(trs(k.x, k.y - q * (k.h + 3), k.z, 0, k.yaw), trs(0, 0, 0, q * k.lean * .7, 0, q * .5 * Math.sign(k.lean)))); }
  for (const p of giant.props) r.draw(p.mesh, p.m, undefined, 0, 1, 0, 1);
  for (const p of giant.parts) r.draw(p.mesh, Math.abs(p.len - p.len0) > .01 ? mul(p.m, trs(0, 0, 0, 0, 0, 0, 1, 1, p.len / p.len0)) : p.m, undefined, 0, 1, giant.shake * .5, 1);
  const calm = giant.free ? smooth(0, 2, giant.freeT) : 0, ec = pink.map((v, i) => v + ([1, .9, .55][i] - v) * calm), blink = Math.sin(giant.t * .7) > .985 ? .1 : 1;
  for (const e of giant.eyes) r.draw(M.eye, mul(giant.head.m, trs(e[0] * 1.13, e[1] * 1.02, e[2] + .1, 0, 0, 0, giant.eyeSize, giant.eyeSize * blink, giant.eyeSize)), ec, 1);
  for (const pin of giant.pins) if (!pin.out) {
    const q = giant.pinAt(pin), f = frame(q.p, q.n, [0, 0, 1]), jig = player.pulling === pin ? Math.sin(time * 60) * .05 : 0;
    r.draw(M.pin, mul(f, trs(jig, 0, pin.k * 1.4 - .1, Math.PI / 2)), undefined, 0);
    if (phase !== 'menu') r.draw(M.beam, trs(q.p[0], q.p[1] + 1.5, q.p[2]), pink, 1, .3 + .12 * Math.sin(time * 3));
  }
  if (giant.ring) { const g = giant.ring, y = ground(g.p[0], g.p[2]), a = 1 - g.r / (giant.ringMax + 1); r.draw(M.ring, trs(g.p[0], y - .3, g.p[2], 0, 0, 0, g.r, 1.6, g.r), [1, .93, .8], .7, .2 + a * .7); }
  if (giant.mark && giant.state === 'windup') r.draw(M.ring, trs(giant.mark[0], giant.mark[1] - .1, giant.mark[2], 0, 0, 0, 4 + (1.6 - giant.st) * 3, .5, 4 + (1.6 - giant.st) * 3), pink, 1, .8);
  if (phase !== 'menu') climber(player, dt);
  for (const b of bits) {
    const k = b.t / b.life, s = b.size * (b.mesh === M.puff && b.glow < 1 ? .5 + k * 1.3 : b.mesh === M.pin ? 1 : 1 - k * .6), sp = (b.spin ?? 0) * b.t;
    r.draw(b.mesh, b.shape ? trs(...b.p, sp, sp * .7, 0, ...b.shape) : trs(...b.p, sp + b.size * 9, sp, 0, s), b.color, b.glow, Math.min(.99, b.a * (b.mesh === M.pin ? 1 : 1 - k * k)));
  }
  const q = still ? 0 : quake * .55 + (player.on ? giant.shake * .16 : 0), c = { ...cam, eye: add(cam.eye, [Math.sin(time * 61) * q, Math.sin(time * 73) * q, Math.sin(time * 47) * q]) };
  if (phase === 'play') { c.to = add(cam.to, [0, cam.loom * 1.9 + (1.4 - cam.rise) * 1.3, 0]); c.fov = cam.fov + cam.loom * .12; }
  r.resize(1.5); r.render({ ...c, see: phase === 'play' && player.p }, env, time);
}
let shown = '';
function hud() {
  if (phase !== 'play') return;
  $('#hud').hidden = false;
  const s = giant.pins.map((p) => +p.out).join('') + player.hearts;
  if (s !== shown) { shown = s; $('#pins').innerHTML = giant.pins.map((p) => `<i class="${p.out ? 'out' : ''}"></i>`).join(''); $('#pins').ariaLabel = `${giant.pins.filter((p) => !p.out).length} pins left`; $('#hearts').innerHTML = Array.from({ length: HEARTS }, (_, i) => `<i class="${i < player.hearts ? '' : 'gone'}"></i>`).join(''); $('#hearts').ariaLabel = `${player.hearts} hearts`; }
  const g = $('#grip'); g.hidden = player.grip > 99 && !player.on; g.className = player.spent ? 'spent low' : player.grip < 30 ? 'low' : ''; g.firstElementChild.style.transform = `scaleX(${player.grip / 100})`;
  const pin = player.nearPin, b = $('#pull'); b.hidden = !pin; if (pin) { b.firstElementChild.style.transform = `scaleX(${pin.k})`; b.lastElementChild.textContent = giant.shake > .15 ? 'Wait for it to settle' : `Hold ${input.name('pull')} to pull`; }
}

let last = 0, bank = 0; const H = 1 / 60;
function advance(dt) {
  if (input.take('pause')) { if (phase === 'play') return menu(true); if (phase === 'paused') resume(); }
  if (phase === 'paused') return;
  slow = Math.max(0, slow - dt); bank = Math.min(bank + dt * (slow > 0 ? .35 : 1), .1);
  while (bank >= H) { step(H); bank -= H; }
  camera(dt);
  if (phase === 'intro' && (wake0 > 5 || (wake0 > .8 && input.take('jump')))) { phase = 'play'; $('#card').hidden = true; cam.to = player.p; cam.gap = 10; cam.yaw = Math.PI; input.clear(); }
  if (phase === 'won' && (wake0 > 14 || (wake0 > 5 && input.take('jump')))) { if (level < 2) begin(level + 1); else { menu(); } }
  hud(); music(phase === 'play' ? (player.on ? .55 + giant.shake * .45 : giant.state === 'windup' || giant.state === 'charge' ? .5 : .3) : 0, clamp(player.p[1] / 45 + (player.glide ? .5 : 0) + giant.shake * .3));
}
function tick(now) { const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!window.unpinned.frozen) advance(dt); draw(dt); requestAnimationFrame(tick); }

const keys = input.touch ? [['Left thumb', 'move and climb'], ['Right thumb', 'look around'], ['Hold', 'cling to golden moss'], ['Jump', 'jump; keep holding to glide'], ['Pull', 'draw out a pin']]
  : [['WASD', 'move and climb'], ['Mouse', 'look around'], ['Shift or click', 'hold on to golden moss'], ['Space', 'jump; keep holding to glide'], ['E', 'pull a pin'], ['Q', 'call the giant'], ['Esc or P', 'pause']];
$('#keys').innerHTML = keys.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
$('#volume').value = save.volume; setVolume(save.volume); $('#volume').oninput = (e) => { save.volume = +e.target.value; setVolume(save.volume); store(); };
input.onunlock = () => { if (phase === 'play') menu(true); };
addEventListener('blur', () => { input.clear(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && phase === 'play') menu(true); });
$('#view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
load(Math.min(save.best.filter(Boolean).length, 2)); menu(); requestAnimationFrame(tick);
// for test/ and the console
window.unpinned = { begin, advance, draw, step, cam, input, get giant() { return giant; }, get player() { return player; }, get phase() { return phase; }, rocks, ruins };

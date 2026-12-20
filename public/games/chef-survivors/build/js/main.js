'use strict';
// Boot, input and the frame loop.

const Input = { keys: new Set(), touch: false, stick: null, digit: 0, pad: {} };
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const W = Math.max(1, Math.round(window.innerWidth * dpr));
  const H = Math.max(1, Math.round(window.innerHeight * dpr));
  // whole-number scale keeps pixels square; aim for roughly 640x360 worth of world
  let s = Math.max(1, Math.round(Math.sqrt((W * H) / (640 * 360))));
  while (s > 1 && (W / s < 330 || H / s < 300)) s--;
  G.view.w = Math.ceil(W / s);
  G.view.h = Math.ceil(H / s);
  G.view.scale = s / dpr;
  canvas.width = G.view.w;
  canvas.height = G.view.h;
  canvas.style.width = G.view.w * G.view.scale + 'px';
  canvas.style.height = G.view.h * G.view.scale + 'px';
  ctx.imageSmoothingEnabled = false;
}

const MOVE_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

function togglePause() {
  if (G.state === 'play' && !G.won) G.state = 'paused';
  else if (G.state === 'paused') G.state = 'play';
  else if (G.state === 'cookbook') G.state = G.back || 'title';
  else if (G.state === 'maps') G.state = 'chefs';
  else if (G.state === 'shop' || G.state === 'chefs') G.state = 'title';
  else return;
  Input.stick = null;
  Sound.play('select');
}

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  Sound.unlock();
  if (MOVE_KEYS[e.code] || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  Input.keys.add(e.code);
  Input.touch = false;
  if (MOVE_KEYS[e.code]) UI.nav = MOVE_KEYS[e.code];
  if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') UI.enter = true;
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (/^(Digit|Numpad)[1-5]$/.test(e.code)) Input.digit = +e.code.slice(-1);
});
window.addEventListener('keyup', (e) => Input.keys.delete(e.code));
window.addEventListener('blur', () => {
  Input.keys.clear();
  Input.stick = null;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'play') G.state = 'paused';
  if (Sound.ctx) document.hidden ? Sound.ctx.suspend() : Sound.ctx.resume();
});

const toView = (e) => ({ x: e.clientX / G.view.scale, y: e.clientY / G.view.scale });
canvas.addEventListener('pointermove', (e) => {
  const v = toView(e);
  UI.mouse.x = v.x;
  UI.mouse.y = v.y;
  UI.mouse.moved = true;
  if (Input.stick && e.pointerId === Input.stick.id) {
    Input.stick.x = v.x;
    Input.stick.y = v.y;
  }
});
canvas.addEventListener('pointerdown', (e) => {
  Sound.unlock();
  const v = toView(e);
  UI.mouse.x = v.x;
  UI.mouse.y = v.y;
  if (G.state === 'play') {
    if (v.x > G.view.w - 30 && v.y > 44 && v.y < 72) return togglePause();
    Input.touch = e.pointerType !== 'mouse';
    Input.stick = { id: e.pointerId, ox: v.x, oy: v.y, x: v.x, y: v.y };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ }
  } else UI.mouse.clicked = true;
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (Input.stick && e.pointerId === Input.stick.id) Input.stick = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function readMove() {
  let x = 0;
  let y = 0;
  for (const k in MOVE_KEYS)
    if (Input.keys.has(k)) {
      x += MOVE_KEYS[k][0];
      y += MOVE_KEYS[k][1];
    }
  x = clamp(x, -1, 1);
  y = clamp(y, -1, 1);
  const s = Input.stick;
  if (s) {
    const dx = s.x - s.ox;
    const dy = s.y - s.oy;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      x = (dx / d) * Math.min(1, d / 22);
      y = (dy / d) * Math.min(1, d / 22);
    }
    if (d > 34) {
      s.ox = s.x - (dx / d) * 34;
      s.oy = s.y - (dy / d) * 34;
    }
  }
  const pad = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean);
  if (pad) {
    const b = (i) => pad.buttons[i] && pad.buttons[i].pressed;
    const ax = Math.abs(pad.axes[0]) > 0.2 ? pad.axes[0] : b(15) - b(14) || 0;
    const ay = Math.abs(pad.axes[1]) > 0.2 ? pad.axes[1] : b(13) - b(12) || 0;
    if (ax || ay) { x = ax; y = ay; }
    const edge = (name, down) => { const was = Input.pad[name]; Input.pad[name] = down; return down && !was; };
    if (edge('a', b(0))) UI.enter = true;
    if (edge('start', b(9))) togglePause();
    for (const [n, on, v] of [['l', ax < -0.5, [-1, 0]], ['r', ax > 0.5, [1, 0]], ['u', ay < -0.5, [0, -1]], ['d', ay > 0.5, [0, 1]]]) if (edge(n, on)) UI.nav = v;
  }
  const l = Math.hypot(x, y);
  return l > 1 ? { x: x / l, y: y / l } : { x, y };
}

function drawTouchUi() {
  const { w } = G.view;
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#0c0812';
  ctx.fillRect(w - 22, 48, 18, 18);
  ctx.fillStyle = '#ffd24a';
  ctx.fillRect(w - 17, 52, 3, 10);
  ctx.fillRect(w - 12, 52, 3, 10);
  const s = Input.stick;
  if (s && Input.touch) {
    ctx.globalAlpha = 0.35;
    pxEllipse(ctx, s.ox, s.oy, 26, 26, '#14101f');
    pxRing(ctx, s.ox, s.oy, 26, 26, '#ffd24a', 2);
    ctx.globalAlpha = 0.7;
    const dx = s.x - s.ox;
    const dy = s.y - s.oy;
    const k = Math.min(1, 24 / (Math.hypot(dx, dy) || 1));
    pxEllipse(ctx, s.ox + dx * k, s.oy + dy * k, 10, 10, '#ffe9a0');
  }
  ctx.globalAlpha = 1;
}

const IN_RUN = new Set(['play', 'levelup', 'chest', 'paused', 'dying', 'results']);

function render(dt) {
  UI.begin(G.state);
  const st = G.state;
  if (IN_RUN.has(st) || (st === 'cookbook' && G.back === 'paused')) {
    drawWorld(ctx);
    if (st !== 'results' && st !== 'cookbook') drawHud(ctx);
  }
  if (st === 'play') drawTouchUi();
  else if (st === 'title') drawTitle(ctx);
  else if (st === 'chefs') drawChefs(ctx);
  else if (st === 'maps') drawMaps(ctx);
  else if (st === 'shop') drawShop(ctx);
  else if (st === 'cookbook') drawCookbook(ctx);
  else if (st === 'levelup') {
    G.menuT += dt;
    drawLevelUp(ctx);
  } else if (st === 'chest') drawChest(ctx, dt);
  else if (st === 'paused') drawPause(ctx);
  else if (st === 'results') drawResults(ctx);
  UI.end();
  Input.digit = 0;
}

let lastT = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0);
  lastT = t;
  G.clock += dt;
  const move = readMove();
  const n = dt > 1 / 40 ? 2 : 1;
  for (let i = 0; i < n; i++) step(dt / n, move);
  render(dt);
  Sound.update();
  requestAnimationFrame(frame);
}

Save.load();
buildSprites();
resize();
window.addEventListener('resize', resize);
requestAnimationFrame(frame);

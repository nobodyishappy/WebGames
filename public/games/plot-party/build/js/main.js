import { Renderer } from './gl.js';
import { buildModels, drawMonster, drawCrop, RGB } from './models.js';
import { buildScene, drawPlot } from './scene.js';
import { skyAt, STUDIO } from './sky.js';
import { Net } from './net.js';
import { SERVER } from './config.js';
import { load, store } from './save.js';
import { createUI, $, nameOf } from './ui.js';
import { CROPS, HATS, NPCS, PHRASES, PLOT_SIZES } from './data.js';
import * as F from './farm.js';
import * as V from './village.js';
import * as fx from './fx.js';
import { sfx, wake, setVolume, babble, horn, ambience } from './audio.js';
import { trs, clamp, lerp, angleTo, hash } from './math.js';

const ACTS = ['', 'sit', 'pour', 'pull', 'horn'], REACH = 1.25, BAG = 40, NO_TILES = F.unpack();

const save = load();
const renderer = new Renderer($('view')), M = buildModels(renderer), scene = buildScene(renderer, M);
const icons = drawIcons();

// ---------- state ----------

let mode = 'title', slot = 0, offset = 0, time = 0, last = performance.now(), dt = 0;
let target = null, pouring = null, pulling = null, hornOn = false, talking = -1, farmDirty = 0, moveSent = 0, lastMove = '', lastSave = 0, wet = 0;
const now = () => Date.now() + offset;
const me = { id: 0, x: 0, y: 0, z: 0, vy: 0, yaw: 0, speed: 0, act: '', hop: 0, emote: -1, emoteAt: 0, sayUntil: 0, say: '', item: null, itemUntil: 0, sat: null };
const cam = { yaw: 0, pitch: .42, dist: 7.5, eye: [0, 5, 10], to: [0, 1, 0], fov: .9 };
const peers = new Map(), helpedNpc = new Set(), fairSeen = new Map();
const npcs = NPCS.map((n, i) => ({ ...V.npcAt(i, now()), y: 0, id: 100 + i, say: '', sayUntil: 0, emote: -1, emoteAt: 0 }));
const myPlot = () => V.PLAYER_PLOTS[slot];
const openTiles = () => PLOT_SIZES[save.size].tiles;
const pickLine = (list) => list[Math.floor(Math.random() * list.length)];

function goHome() {
  const [x, z] = V.gate(myPlot()), a = V.plotAngle(myPlot());
  Object.assign(me, { x, z, y: 0, vy: 0, yaw: a, act: '', sat: null });
  cam.yaw = a + Math.PI;
}
function farmChanged() { farmDirty ||= time + .3; lastSave = 0; }

// ---------- things the interface can ask for ----------

const game = {
  save, BAG, line: '', canJoin: !!SERVER,
  get online() { return net.wanted; },
  peer: (id) => peers.get(id),
  fairLeft: () => V.fairLeft(now()),
  selectSeed(c) { save.seed = c; sfx.click(); ui.refresh(); },
  buy(cost, fn) {
    if (save.coins < cost) return sfx.no();
    save.coins -= cost;
    fn();
    sfx.coin();
    farmChanged();
  },
  sell(items) {
    save.coins += items.reduce((n, i) => n + F.value(i), 0);
    save.bag = save.bag.filter((i) => !items.includes(i));
    sfx.coin();
    if (save.step === 4) { save.step = 5; ui.toast('That\'s the whole job. Seeds, hats and a bigger plot are right here.'); }
    lastSave = 0;
  },
  wear(h) { save.look.h = h; game.looked(); },
  looked() { net.send({ t: 'look', look: save.look, name: save.name }); lastSave = 0; },
  show(item) {
    me.item = held(item); me.itemUntil = time + 7;
    net.send({ t: 'show', item: wire(item) });
  },
  say(i) { me.say = PHRASES[i]; me.sayUntil = time + 4; babble(voice(save.look), 1, 5); net.send({ t: 'say', i }); },
  emote(i) {
    if (i === 3) { me.act = me.act === 'sit' ? '' : 'sit'; me.sat = null; return; }
    if (me.sat) stand();
    me.act = '';
    me.emote = i; me.emoteAt = time;
    net.send({ t: 'emote', i });
  },
  horn(on) { hornOn = on; if (on && me.act === '') me.act = 'horn'; if (!on && me.act === 'horn') me.act = ''; },
  note(i) { horn(i); fx.burst('note', me.x, me.y + 1.5, me.z, 2, { up: 2, out: .8, fall: 0, life: 1.1 }); net.send({ t: 'note', i }); },
  request(i) {
    const n = save.npc[i].n, c = save.crops[Math.floor(hash(i, n, 3) * save.crops.length)], count = 2 + Math.floor(hash(i, n, 4) * 3);
    return { c, n: count, pay: 10 + Math.round(CROPS[c].value * count * 1.6) };
  },
  deliver(i) {
    const q = game.request(i), used = save.bag.filter((it) => it.c === q.c).sort((a, b) => F.value(a) - F.value(b)).slice(0, q.n), s = save.npc[i];
    if (used.length < q.n) return;
    save.bag = save.bag.filter((it) => !used.includes(it));
    save.coins += q.pay;
    s.n++; s.hearts++;
    game.line = NPCS[i].thanks;
    sfx.heart();
    babble(NPCS[i].voice);
    fx.burst('heart', npcs[i].x, 1.6, npcs[i].z, 10, { fall: 1, up: 2, life: 1.2 });
    const h = HATS.findIndex((x) => x.friend === i);
    if (s.hearts >= 3 && !save.hats.includes(h)) { save.hats.push(h); game.line = `We are proper friends now. Take my spare ${HATS[h].name.toLowerCase()}!`; ui.toast(`${HATS[h].name} added to your hats`); }
    lastSave = 0;
  },
  board() {
    const round = V.fairRound(now()), all = V.npcEntries(now()).map((e) => ({ name: e.name, item: e.item }));
    for (const p of peers.values()) if (p.fair?.round === round) all.push({ name: nameOf(p.name), item: p.fair.item });
    if (save.fair?.round === round) all.push({ name: `${nameOf(save.name)} (you)`, item: save.fair.item });
    return all.sort((a, b) => F.score(b.item) - F.score(a.item));
  },
  enter(item) {
    save.bag = save.bag.filter((i) => i !== item);
    save.coins += F.value(item);
    save.fair = { round: V.fairRound(now()), item: wire(item) };
    net.send({ t: 'fair', ...save.fair });
    sfx.perfect();
    lastSave = 0;
  },
  give(id, item) {
    if (!peers.has(id)) return;
    save.bag = save.bag.filter((i) => i !== item);
    net.send({ t: 'gift', to: id, item: wire(item) });
    ui.toast(`You gave away a ${F.label(item)}`);
    sfx.heart();
    lastSave = 0;
  },
  volume(v) { save.volume = v; setVolume(v); lastSave = 0; },
  netText: () => ({ off: 'You are in your own village.', joining: 'Joining a room...', on: `In a public room with ${peers.size} other ${peers.size === 1 ? 'player' : 'players'}.`, lost: 'Can\'t reach the room. Still trying; your farm is safe.', old: 'This page is out of date. Reload it to join a room.' })[net.status],
  joinRoom() { net.join(); }, leaveRoom() { net.leave(); },
  title() { mode = 'title'; me.act = ''; me.sat = null; document.body.classList.add('titled'); $('title').hidden = false; ui.maker(); },
  start(online) {
    wake();
    mode = 'play';
    document.body.classList.remove('titled');
    $('title').hidden = true;
    document.activeElement?.blur();
    if (online) net.join();
    ui.refresh();
    game.looked();
  },
  closed() { talking = -1; keys.clear(); },
};
const wire = (i) => ({ c: i.c, k: i.k, v: i.v });
const held = (i) => ({ ...wire(i), base: CROPS[i.c].kg });
const voice = (look) => [330, 250, 380, 200, 420, 150][look.s];

// ---------- other players ----------

const net = new Net(SERVER, () => ({ look: save.look, name: save.name, farm: F.pack(save.tiles), open: openTiles() }), {
  status(s) {
    if (s !== 'on') peers.clear();
    if (s === 'on') ui.toast('You are in a public room');
    if (s === 'lost') ui.toast('Lost the room. Trying again; your farm carries on.');
    if (s === 'old') ui.toast('This page is out of date. Reload it to join a room.');
    ui.render();
  },
  message(m) {
    if (m.t === 'welcome') {
      offset = m.now - Date.now();
      if (m.slot !== slot) { slot = m.slot; me.act = ''; goHome(); }
      peers.clear();
      m.peers.forEach(addPeer);
      if (save.fair?.round === V.fairRound(now())) net.send({ t: 'fair', ...save.fair });
      lastMove = '';
      return;
    }
    if (m.t === 'join') { addPeer(m.peer); ui.toast(`${nameOf(m.peer.name)} moved in`); return; }
    const p = peers.get(m.id);
    if (!p) return;
    const near = clamp(1.3 - Math.hypot(p.x - me.x, p.z - me.z) / 22);
    switch (m.t) {
      case 'leave': peers.delete(m.id); ui.toast(`${nameOf(p.name)} went home`); break;
      case 'move': p.to = m.p; break;
      case 'farm': p.tiles = F.unpack(m.farm); p.open = m.open; break;
      case 'look': p.look = m.look; p.name = m.name; break;
      case 'fair': seeFair(p, m.fair); break;
      case 'say': p.say = PHRASES[m.i]; p.sayUntil = time + 4; babble(voice(p.look), near, 5); break;
      case 'emote': p.emote = m.i; p.emoteAt = time; break;
      case 'note': horn(m.i, near); fx.burst('note', p.x, p.y + 1.5, p.z, 2, { up: 2, out: .8, fall: 0, life: 1.1 }); break;
      case 'show': p.item = held(m.item); p.itemUntil = time + 7; break;
      case 'help': {
        const t = save.tiles[m.tile];
        if (!F.helped(t)) break;
        save.coins += 2;
        ui.toast(`${nameOf(p.name)} watered your ${CROPS[t.c].name}`);
        const [x, z] = V.tilePoint(myPlot(), m.tile);
        fx.burst('heart', x, .8, z, 6, { fall: 1, up: 1.5, life: 1 });
        sfx.heart(); ui.refresh(); farmChanged();
        break;
      }
      case 'gift':
        if (save.bag.length < BAG) save.bag.push(m.item); else save.coins += F.value(m.item);
        ui.toast(`${nameOf(p.name)} gave you a ${F.label(m.item)}${save.bag.length < BAG ? '' : ' (bag full, so it was sold)'}`);
        fx.burst('heart', me.x, 1.6, me.z, 8, { fall: 1, up: 2, life: 1.2 });
        sfx.heart(); ui.refresh(); ui.render(); lastSave = 0;
    }
  },
});
function addPeer(v) {
  const [x, z] = V.gate(V.PLAYER_PLOTS[v.slot]), to = v.move ?? [x, 0, z, V.plotAngle(V.PLAYER_PLOTS[v.slot]), 0, 0];
  const p = { id: v.id, slot: v.slot, look: v.look, name: v.name, tiles: F.unpack(v.farm), open: v.open, to, x: to[0], y: to[1], z: to[2], yaw: to[3], speed: 0, act: '', emote: -1, emoteAt: 0, say: '', sayUntil: 0 };
  for (const t of p.tiles) F.grow(t, v.age / 1000);
  peers.set(v.id, p);
  if (v.fair) seeFair(p, v.fair);
}
function seeFair(p, fair) {
  p.fair = fair;
  fairSeen.set(p.id, fair); // remembered in case they leave before the judging
}

const ui = createUI(game, icons);

// ---------- what E would do right now ----------

function findTarget() {
  const fxp = me.x + Math.sin(me.yaw) * .85, fz = me.z + Math.cos(me.yaw) * .85, dist = (x, z) => Math.hypot(x - fxp, z - fz);
  if (me.act === 'sit') return { text: 'Stand up', run: stand };
  let best = null, bestD = REACH;
  const look = (plot, tiles, open, make) => {
    const [cx, cz] = V.polar(V.plotAngle(plot), V.PLOT_R);
    if (Math.hypot(cx - me.x, cz - me.z) > 8) return;
    for (let i = 0; i < open; i++) {
      const [x, z] = V.tilePoint(plot, i), d = dist(x, z);
      if (d >= bestD) continue;
      const t = make(tiles[i], i, x, z);
      if (t) { best = { ...t, plot, tile: i, x, z }; bestD = d; }
    }
  };
  look(myPlot(), save.tiles, openTiles(), ownTile);
  for (const p of peers.values()) look(V.PLAYER_PLOTS[p.slot], p.tiles, p.open, (t, i) => F.isDry(t) && { text: `Water ${nameOf(p.name)}'s ${CROPS[t.c].name}`, small: 'Hold, let go in the green', pour: () => { t.lim = 1; net.send({ t: 'help', to: p.id, tile: i }); reward(3); } });
  NPCS.forEach((n, k) => look(V.NPC_PLOTS[k], npcs[k].tiles ?? NO_TILES, 8, (t, i) => F.isDry(t) && { text: `Water ${n.name}'s ${CROPS[t.c].name}`, small: 'Hold, let go in the green', pour: () => { helpedNpc.add(`${k}:${V.npcCycle(k, now())}:${i}`); reward(3); npcs[k].say = pickLine(['Thank you!', 'How kind!', 'My hero!']); npcs[k].sayUntil = time + 4; } }));
  if (best && !best.info) return best;

  const near = (x, z, r) => Math.hypot(x - me.x, z - me.z) < r;
  const face = (o) => Math.abs(angleTo(me.yaw, Math.atan2(o.x - me.x, o.z - me.z))) < 1.3;
  for (let i = 0; i < npcs.length; i++) if (near(npcs[i].x, npcs[i].z, 2.1) && face(npcs[i])) return { text: `Talk to ${NPCS[i].name}`, run() {
    talking = i; game.line = pickLine(NPCS[i].lines); babble(NPCS[i].voice, 1, 9); ui.open('npc', i);
  } };
  for (const p of peers.values()) if (near(p.x, p.z, 1.9) && face(p)) return { text: `Give ${nameOf(p.name)} a crop`, run: () => ui.open('give', p.id) };
  const [sx, sz] = V.polar(V.SHOP.a, V.SHOP.r + 1), [gx, gz] = V.polar(V.FAIR.a, V.FAIR.r + 1);
  if (near(sx, sz, 2.7)) return { text: save.bag.length ? 'Sell and shop' : 'Shop', run() { babble(210, 1, 5); ui.open('shop'); } };
  if (near(gx, gz, 2.7)) return { text: 'See the fair table', run: () => ui.open('fair') };
  for (const l of V.LOGS) {
    const [x, z] = V.polar(l.a, l.r);
    if (near(x, z, 1.5)) return { text: 'Sit by the fire', run() { me.sat = [me.x, me.z]; Object.assign(me, { x, z, yaw: l.a + Math.PI, act: 'sit', y: .42, vy: 0 }); } };
  }
  return best;
}
function ownTile(t, i, x, z) {
  if (!t) return { text: 'Dig this patch', run() { save.tiles[i] = F.till(); sfx.till(); fx.burst('soil', x, .2, z, 12); me.hop = 1; stepDone(0); farmChanged(); } };
  if (!F.isPlant(t)) {
    const c = save.seed, { name, cost } = CROPS[c];
    return { text: `Plant ${name}`, small: cost ? `${cost} coins` : 'Free', run() {
      if (save.coins < cost) { ui.toast(`${name} seeds cost ${cost}. Turnips are always free.`); return sfx.no(); }
      save.coins -= cost;
      save.tiles[i] = F.plant(c);
      sfx.plant(); fx.burst('soil', x, .2, z, 5); me.hop = 1; stepDone(1); ui.refresh(); farmChanged();
    } };
  }
  if (F.isRipe(t)) return { text: `Pull up the ${CROPS[t.c].name}`, small: pulling ? 'Keep tapping!' : '', pull: t };
  if (F.isDry(t)) return { text: 'Water', small: 'Hold, let go in the green', pour(amount) {
    // the wide can does the rest of the row as well
    const row = save.can ? save.tiles.slice(i - i % 4, i - i % 4 + 4) : [t];
    for (const o of row) if (F.isDry(o) || o === t) F.pour(o, amount);
    stepDone(2); farmChanged();
  } };
  const left = (Math.min(1, t.lim) - t.g) * CROPS[t.c].time;
  return { info: true, text: `${CROPS[t.c].name}: ${t.lim >= 1 ? 'ripe' : 'thirsty'} in ${left < 60 ? `${Math.ceil(left)} s` : `${Math.ceil(left / 60)} min`}` };
}
function reward(n) { save.coins += n; sfx.coin(); ui.toast(`+${n} coins for helping a neighbour`); ui.refresh(); lastSave = 0; }
function stepDone(n) { if (save.step === n) { save.step = n + 1; sfx.okay(); } }
function stand() {
  me.act = '';
  if (me.sat) { [me.x, me.z] = me.sat; me.y = 0; me.sat = null; }
}

function press() {
  if (mode !== 'play' || ui.busy || pouring || !target || target.info) return;
  if (target.pour) { pouring = { v: 0, target }; me.act = 'pour'; faceTile(); return; }
  if (target.pull) return tug(target);
  target.run();
  target = null;
}
function release() {
  if (!pouring) return;
  const { v, target: t } = pouring;
  pouring = null;
  me.act = '';
  if (v < .12) return; // a tap: nothing left the can
  const kind = v < F.POUR.lo ? 'short' : v <= F.POUR.hi ? 'perfect' : 'soggy';
  t.pour(v);
  if (kind === 'perfect') { sfx.perfect(); fx.burst('spark', t.x, .5, t.z, 12, { up: 2.5 }); } else if (kind === 'soggy') sfx.soggy(); else sfx.okay();
  ui.toast({ perfect: 'Perfect pour!', soggy: 'A bit soggy, but it will live', short: 'Just a splash. It will be thirsty sooner' }[kind]);
}
const faceTile = () => { me.yaw = Math.atan2(target.x - me.x, target.z - me.z) || me.yaw; };
function tug(t) {
  if (!pulling) {
    if (save.bag.length >= BAG) { ui.toast('Your bag is full. Sell something first.'); return sfx.no(); }
    // rolled once and kept, so walking away doesn't change what is down there
    t.pull.r ??= F.roll(t.pull.c, t.pull.q);
    pulling = { v: 0, need: F.pulls(t.pull.r), ...t };
    if (pulling.need > 2) ui.toast(pulling.need > 6 ? 'It\'s ENORMOUS! Tap fast!' : 'It\'s a big one! Keep pulling!');
  }
  faceTile();
  me.act = 'pull';
  pulling.v += 1 / pulling.need;
  sfx.tug(pulling.v);
  fx.burst('soil', t.x, .2, t.z, 4);
  if (pulling.v < .999) return;
  const item = pulling.pull.r, i = pulling.tile, j = save.journal[item.c], first = !j, record = j && item.k > j.k;
  save.tiles[i] = F.till();
  pulling = null;
  me.act = '';
  save.bag.push(item);
  save.journal[item.c] = { n: (j?.n ?? 0) + 1, k: Math.max(j?.k ?? 0, item.k), vs: [...new Set([...(j?.vs ?? []), ...(item.v ? [item.v] : [])])] };
  stepDone(3);
  farmChanged();
  fx.burst(item.v === 2 ? 'ghost' : item.v ? 'spark' : 'leaf', t.x, .6, t.z, item.v ? 30 : 12, { up: 4 });
  if (item.v) sfx.rare(); else sfx.pop();
  target = null;
  if (first || item.v || F.sizeOf(item) > 2) ui.open('found', { item, first, record });
  else { me.item = held(item); me.itemUntil = time + 1.6; ui.toast(`${F.label(item)}, ${F.weight(item.k)}${record ? '. A new record!' : ''}`); }
}

// ---------- input ----------

const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, drag = { id: null, x: 0, y: 0 };
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => {
  wake();
  if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (ui.busy) return; // the panel handles its own keys, including Escape
  const digit = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
  if (e.code in MOVE || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (digit) { const n = digit[1] - 1; if (hornOn) game.note(n); else if (n < save.crops.length) game.selectSeed(save.crops[n]); }
  switch (e.code) {
    case 'KeyE': case 'Enter': if (document.activeElement?.tagName !== 'BUTTON' || e.code === 'KeyE') press(); break;
    case 'Space': jump(); break;
    case 'KeyQ': game.selectSeed(save.crops[(save.crops.indexOf(save.seed) + 1) % save.crops.length]); break;
    case 'KeyB': ui.open('bag'); break;
    case 'KeyJ': ui.open('journal'); break;
    case 'KeyT': ui.wheel(); break;
    case 'KeyM': ui.horn(); break;
    case 'Escape': if (!$('wheel').hidden) ui.wheel(false); else if (hornOn) ui.horn(false); else ui.open('menu'); e.preventDefault(); break;
  }
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'Enter') release(); });
addEventListener('blur', () => { keys.clear(); release(); });
$('act').addEventListener('pointerdown', (e) => { e.preventDefault(); wake(); press(); });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
  release();
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').hidden = true; }
  if (e.pointerId === drag.id) drag.id = null;
});
$('jump').addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
const canvas = $('view');
canvas.addEventListener('pointerdown', (e) => {
  wake();
  document.activeElement?.blur();
  ui.wheel(false);
  if (e.pointerType === 'touch' && mode === 'play' && e.clientX < innerWidth * .45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    const s = $('stick'); s.hidden = false; s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`; s.firstElementChild.style.transform = '';
  } else if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY });
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === stick.id) {
    const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, k = Math.min(1, 50 / (Math.hypot(dx, dy) || 1));
    stick.x = dx * k / 50; stick.y = -dy * k / 50;
    $('stick').firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  } else if (e.pointerId === drag.id) {
    cam.yaw -= (e.clientX - drag.x) * .006;
    cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * .005, .06, 1.25);
    drag.x = e.clientX; drag.y = e.clientY;
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { cam.dist = clamp(cam.dist * Math.exp(Math.sign(e.deltaY) * .1), 3.5, 16); }, { passive: true });
function jump() {
  if (mode !== 'play' || ui.busy || pouring) return;
  if (me.act === 'sit') return stand();
  if (me.y <= floor(me.x, me.z) + .02) { me.vy = 6; sfx.hop(); }
}

// ---------- each frame ----------

const floor = (x, z) => Math.max(V.height(x, z), V.WATER - .25);
let stepAt = 0;
function movePlayer() {
  let mx = stick.x, my = stick.y;
  if (!ui.busy) for (const k of keys) if (MOVE[k]) { mx += MOVE[k][0]; my += MOVE[k][1]; }
  const len = Math.hypot(mx, my), want = len > .15 && !pouring && !ui.busy ? Math.min(1, len) * (keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(stick.x, stick.y) > .97 ? 7 : 4.6) : 0;
  if (want) {
    if (me.act === 'sit') stand();
    if (pulling) { pulling = null; me.act = ''; }
    if (me.emote >= 0) me.emote = -1;
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), dx = (-s * my + c * mx) / len, dz = (-c * my - s * mx) / len;
    me.yaw += angleTo(me.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-14 * dt));
    me.speed = lerp(me.speed, want, 1 - Math.exp(-12 * dt));
    const wade = me.y < V.WATER + .1 ? .6 : 1;
    me.x += dx * me.speed * wade * dt; me.z += dz * me.speed * wade * dt;
    if ((stepAt -= dt * me.speed) < 0) { stepAt = 1.9; if (me.y <= floor(me.x, me.z) + .05) { if (wade < 1) fx.burst('water', me.x, V.WATER + .1, me.z, 5); sfx.step(); } }
  } else me.speed = me.act === 'sit' ? 0 : lerp(me.speed, 0, 1 - Math.exp(-16 * dt));
  if (me.sat) return;

  const push = (x, z, r) => {
    const dx = me.x - x, dz = me.z - z, d = Math.hypot(dx, dz);
    if (d < r && d > .001) { me.x = x + dx / d * r; me.z = z + dz / d * r; }
  };
  for (const [x, z, r] of scene.solids) push(x, z, r + .35);
  for (const [ax, az, bx, bz] of scene.walls) {
    const t = clamp(((me.x - ax) * (bx - ax) + (me.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
    push(ax + (bx - ax) * t, az + (bz - az) * t, .42);
  }
  const a = Math.atan2(me.x, me.z), r = Math.hypot(me.x, me.z), max = V.shore(a) + 1.5;
  if (r > max) { me.x *= max / r; me.z *= max / r; }

  const f = floor(me.x, me.z), was = me.y;
  me.vy -= 17 * dt;
  me.y += me.vy * dt;
  if (me.y <= f || (me.vy <= 0 && me.y < f + .12)) { if (me.vy < -4 && was > f) { me.hop = 1; sfx.step(); } me.y = f; me.vy = 0; }
}

function updateFarm() {
  const secs = Math.max(0, (Date.now() - save.at) / 1000);
  save.at = Date.now();
  for (const t of save.tiles) {
    F.grow(t, secs);
    if (wet > .5 && F.isDry(t)) { F.rainOn(t); farmChanged(); }
  }
  for (const p of peers.values()) for (const t of p.tiles) F.grow(t, secs);
  if (farmDirty && time > farmDirty) { farmDirty = 0; net.send({ t: 'farm', farm: F.pack(save.tiles), open: openTiles() }); }
  if (time > lastSave) { lastSave = time + 5; store(save); }
  if (save.fair && save.fair.round < V.fairRound(now())) judge();
}
function judge() {
  const { round, item } = save.fair, mine = F.score(item);
  const rivals = [...V.npcEntries((round + 1) * V.FAIR_MS - 1).map((e) => e.item), ...[...fairSeen.values()].filter((f) => f.round === round).map((f) => f.item)];
  const place = 1 + rivals.filter((i) => F.score(i) > mine).length;
  save.fair = null;
  if (place === 1) { save.ribbons++; save.coins += 150; sfx.rare(); fx.burst('spark', me.x, 1.6, me.z, 40, { up: 5, out: 3, life: 1.4 }); ui.toast(`Your ${F.label(item)} won the fair! +150 coins and a ribbon`); } else { save.coins += 20; sfx.coin(); ui.toast(`Your ${F.label(item)} came in at number ${place}. +20 coins`); }
  ui.refresh();
  lastSave = 0;
}

function updateOthers() {
  npcs.forEach((n, i) => {
    const t = V.npcAt(i, now()), cycle = V.npcCycle(i, now());
    n.tiles = V.npcTiles(i, now(), (k) => helpedNpc.has(`${i}:${cycle}:${k}`));
    const d = Math.hypot(t.x - n.x, t.z - n.z);
    if (talking === i) { n.speed = 0; n.act = ''; n.yaw += angleTo(n.yaw, Math.atan2(me.x - n.x, me.z - n.z)) * (1 - Math.exp(-8 * dt)); return; }
    // catch up after a chat, but never slide across the whole village
    const go = d > 12 ? d : Math.min(d, Math.max(t.speed, 1.5 + d * 1.5) * dt);
    if (d > .001) { n.x += (t.x - n.x) / d * go; n.z += (t.z - n.z) / d * go; }
    n.speed = t.speed || (d > .3 ? 2.4 : 0);
    n.act = t.act === 'fire' && d < .3 ? 'sit' : '';
    n.yaw += angleTo(n.yaw, t.yaw) * (1 - Math.exp(-7 * dt));
    if (n.speed === 0 && time > n.sayUntil + 14 && hash(Math.floor(time), i, 9) < .012) {
      if (Math.random() < .4) { n.emote = Math.floor(Math.random() * 3); n.emoteAt = time; } else { n.say = pickLine(['Hello!', 'Nice weather', 'Hmm hm hmm', 'Grow, grow!', 'Good soil today']); n.sayUntil = time + 3.5; }
    }
  });
  for (const p of peers.values()) {
    const [x, y, z, yaw, speed, act] = p.to, k = 1 - Math.exp(-10 * dt), far = Math.hypot(x - p.x, z - p.z) > 8;
    p.x = far ? x : lerp(p.x, x, k); p.y = lerp(p.y, y, k); p.z = far ? z : lerp(p.z, z, k);
    p.yaw += angleTo(p.yaw, yaw) * k;
    p.speed = lerp(p.speed, speed, k); p.act = ACTS[act];
    if (p.act === 'pour' && Math.random() < .5) spray(p);
  }
}
const spray = (p) => fx.drip(p.x + Math.sin(p.yaw) * .85, p.y + .75, p.z + Math.cos(p.yaw) * .85, p.yaw);

function sendMove() {
  if (net.status !== 'on' || time < moveSent) return;
  moveSent = time + .12;
  const r = (n) => Math.round(n * 100) / 100, p = [r(me.x), r(me.y), r(me.z), r(me.yaw % 6.2832), r(me.speed), ACTS.indexOf(me.act)], s = p.join();
  if (s !== lastMove) { lastMove = s; net.send({ t: 'move', p }); }
}

const GOALS = [
  ['Walk to your plot and dig a patch', 'Your plot'], ['Plant a turnip. The seeds are free', 'Your plot'], ['Hold E to water it, and let go in the green', 'Your plot'],
  ['Water it again when it gets thirsty, then pull it up', 'Your plot'], ['Take your turnip to Bogwin\'s stall and sell it', 'Sell here'],
];
function hudFrame(env) {
  const goal = GOALS[save.step];
  $('goal').textContent = goal?.[0] ?? '';
  const p = V.dayPhase(now()), part = p < .2 ? 'Morning' : p < .58 ? 'Afternoon' : p < .72 ? 'Evening' : p < .95 ? 'Night' : 'Dawn';
  $('sky').textContent = `${part}${wet > .1 ? ', raining' : ''} · ${{ on: `Public room, ${peers.size + 1} here`, joining: 'Joining...', lost: 'Reconnecting...' }[net.status] ?? 'Your village'}`;

  const busy = pouring || pulling;
  ui.prompt(ui.busy ? '' : (busy ? (pouring ? pouring.target.text : pulling.text) : target?.text) ?? '', pouring ? 'Let go in the green' : pulling ? 'Keep tapping!' : target?.small, !busy && target?.info);
  ui.meter(pouring ? 'pour' : pulling ? 'pull' : '', pouring?.v ?? pulling?.v ?? 0);

  const over = (key, x, y, z, name, say, cls, far = 26) => {
    const at = renderer.project(x, y, z);
    if (at && (at[2] < far || say)) ui.tagAt(key, at, at[2] < far ? name : '', say, cls);
  };
  if (goal) {
    const sell = save.step === 4, [x, z] = sell ? V.polar(V.SHOP.a, V.SHOP.r + 1) : V.polar(V.plotAngle(myPlot()), V.PLOT_R);
    if (Math.hypot(x - me.x, z - me.z) > 5) over('goal', x, 2.9, z, goal[1], '', 'mark', 99);
  }
  over('me', me.x, me.y + 1.75, me.z, '', time < me.sayUntil ? me.say : '');
  npcs.forEach((n, i) => over(`n${i}`, n.x, 1.8, n.z, NPCS[i].name, time < n.sayUntil && talking !== i ? n.say : ''));
  for (const o of peers.values()) over(`p${o.id}`, o.x, o.y + 1.85, o.z, nameOf(o.name), time < o.sayUntil ? o.say : '');
  const sign = (plot, text) => { const [x, z] = V.plotPoint(plot, -2.3, -3.9); over(`s${plot}`, x, 1.35, z, text, '', 'name', 15); };
  NPCS.forEach((n, i) => sign(V.NPC_PLOTS[i], `${n.name}'s plot`));
  const owner = new Map([[slot, 'Your plot'], ...[...peers.values()].map((o) => [o.slot, `${nameOf(o.name)}'s plot`])]);
  V.PLAYER_PLOTS.forEach((plot, s) => sign(plot, owner.get(s) ?? 'Empty plot'));
  ui.endLabels();
  ambience(env.night, wet);
}

const KEEPER = { s: 1, c: 6, h: 1 };
function drawWorld(env) {
  scene.draw(time, env.night);
  const pose = (o) => { o.emoteT = time - o.emoteAt; if (o.item && time > o.itemUntil) o.item = null; return o; };
  drawMonster(renderer, M, save.look, pose(me), time);
  npcs.forEach((n, i) => drawMonster(renderer, M, NPCS[i].look, pose(n), time));
  for (const p of peers.values()) drawMonster(renderer, M, p.look, pose(p), time);
  const [kx, kz] = V.polar(V.SHOP.a, V.SHOP.r - .1);
  drawMonster(renderer, M, KEEPER, { id: 50, x: kx, y: .28, z: kz, yaw: V.SHOP.a, speed: 0, act: '', emote: -1 }, time);

  drawPlot(renderer, M, myPlot(), save.tiles, openTiles(), RGB[save.look.c], time, target?.plot === myPlot() || !target?.plot ? target?.tile : -1);
  NPCS.forEach((n, i) => drawPlot(renderer, M, V.NPC_PLOTS[i], npcs[i].tiles ?? NO_TILES, 8, RGB[n.look.c], time, target?.plot === V.NPC_PLOTS[i] ? target.tile : -1));
  const taken = new Map([...peers.values()].map((p) => [p.slot, p]));
  V.PLAYER_PLOTS.forEach((plot, s) => {
    if (s === slot) return;
    const p = taken.get(s);
    drawPlot(renderer, M, plot, p?.tiles ?? NO_TILES, p?.open ?? 0, p ? RGB[p.look.c] : [.72, .7, .8], time, target?.plot === plot ? target.tile : -1);
  });
  // the three best crops in the fair, larger than life
  game.board().slice(0, 3).forEach((e, i) => {
    const [x, z] = V.polar(V.FAIR.a, V.FAIR.r), side = [0, 1.35, -1.35][i], y = [.74, .44, .3][i], a = V.FAIR.a;
    // podium steps: the taller side step is on the left as you face it
    drawCrop(renderer, M, e.item, trs(x + Math.cos(a) * -side, y, z - Math.sin(a) * -side, 0, a + Math.sin(time * .6) * .5, 0, 1.5 - i * .25), time);
  });
  fx.draw(renderer, M, dt, time, cam.to, wet, env.night);
}

function moveCamera() {
  let to, dist = cam.dist, yaw = cam.yaw, pitch = cam.pitch;
  if (mode === 'title') {
    // the monster stands to the right of the panel, or above it on a phone
    const wide = innerWidth > 720 || innerHeight < 560;
    yaw = me.yaw + Math.sin(time * .25) * .25 + .35; pitch = .16; dist = wide ? 4.6 : 6;
    const s = wide ? -1.25 : 0;
    to = [me.x + Math.cos(yaw) * s, me.y + (wide ? .85 : -.35), me.z - Math.sin(yaw) * s];
  } else to = [me.x, me.y + 1.15, me.z];
  const k = 1 - Math.exp(-12 * dt), c = Math.cos(pitch) * dist;
  cam.to = cam.to.map((v, i) => (Math.abs(to[i] - v) > 9 ? to[i] : lerp(v, to[i], k)));
  cam.eye = [cam.to[0] + Math.sin(yaw) * c, cam.to[1] + Math.sin(pitch) * dist, cam.to[2] + Math.cos(yaw) * c];
  cam.eye[1] = Math.max(cam.eye[1], V.height(cam.eye[0], cam.eye[2]) + .4, V.WATER + .5);
}

function frame(t) {
  requestAnimationFrame(frame);
  dt = Math.min(.05, (t - last) / 1000);
  last = t;
  time += dt;
  wet = V.rain(now());
  me.hop = Math.max(0, me.hop - dt * 5);
  if (mode === 'play') movePlayer(); else me.speed = 0;
  if (pouring) {
    pouring.v += dt / F.POUR.seconds;
    if (Math.random() < .6) { spray(me); if (Math.random() < .3) sfx.pour(); }
    if (pouring.v >= F.POUR.max) release();
  }
  if (pulling) { pulling.v = Math.max(0, pulling.v - dt * .16); if (pulling.v === 0) { pulling = null; me.act = ''; } }
  if (hornOn && me.act === '' && me.speed < .4) me.act = 'horn';
  updateFarm();
  updateOthers();
  if (!pouring && !pulling) target = mode === 'play' && !ui.busy ? findTarget() : null;
  sendMove();
  moveCamera();
  const env = skyAt(now(), wet);
  drawWorld(env);
  renderer.resize(2);
  renderer.render(cam, env, time);
  if (mode === 'play') hudFrame(env);
}

/** Pictures of crops and hats for the interface, taken with the same renderer. */
function drawIcons() {
  const c = renderer.canvas, size = 160;
  c.width = c.height = size;
  const shot = (y, half, fn) => {
    fn();
    renderer.render({ eye: [half * 2.2, y + half * 2, half * 5.4], to: [0, y, 0], fov: .38 }, STUDIO, 0, false);
    return c.toDataURL();
  };
  const heights = [.33, .38, .3, .32, .3, .3, .33, .3], halves = [.42, .46, .4, .4, .44, .4, .4, .42];
  return {
    crops: CROPS.map((_, i) => shot(heights[i], halves[i], () => renderer.draw(M.crops[i].fruit, trs(0, 0, 0)))),
    hats: HATS.map((_, i) => (i ? shot(.25, .55, () => renderer.draw(M.hats[i], trs(0, 0, 0))) : '')),
  };
}

canvas.addEventListener('webglcontextlost', () => location.reload());
addEventListener('pagehide', () => store(save));
document.addEventListener('visibilitychange', () => { if (document.hidden) { store(save); keys.clear(); release(); } });
setVolume(save.volume);
goHome();
me.yaw += Math.PI; // face the camera on the title screen
cam.to = [me.x, 1, me.z];
game.title();
ui.refresh();
try { sessionStorage.removeItem('plot-party.tries'); } catch { /* storage is blocked */ }
requestAnimationFrame(frame);

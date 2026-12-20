'use strict';
// Simulation: player, enemies, pickups, levelling. Nothing in here draws, so a run can
// be stepped without rendering (see dev/bot.js).

const MAX_ENEMIES = 320;
const MAX_GEMS = 320;
const PLAYER_SPEED = 82;

const G = {
  state: 'title', // title chefs shop cookbook play levelup chest paused dying results
  view: { w: 640, h: 360, scale: 2 },
  cam: { x: 0, y: 0 },
  time: 0, clock: 0,
  enemies: [], shots: [], zones: [], eshots: [], gems: [], picks: [], fx: [], texts: [], decals: [], later: [],
  p: null,
  map: FIRST_MAP,
};

const Save = {
  data: { gold: 0, shop: {}, best: 0, wins: 0, fused: {}, music: true, sfx: true, shake: true, numbers: true },
  load() {
    try {
      Object.assign(this.data, JSON.parse(localStorage.getItem('chef-survivors') || '{}'));
    } catch (e) { /* private mode: play without saving */ }
    Sound.musOn = this.data.music;
    Sound.sfxOn = this.data.sfx;
  },
  write() {
    try {
      localStorage.setItem('chef-survivors', JSON.stringify(this.data));
    } catch (e) { /* ignore */ }
  },
};

// ---------------------------------------------------------------- spatial grid
const Grid = {
  cs: 32, n: 64, maxR: 15, head: new Int32Array(64 * 64), next: new Int32Array(4096), big: [], ox: 0, oy: 0,
  cell(x, y) {
    const cx = clamp(((x - this.ox) / this.cs) | 0, 0, this.n - 1);
    const cy = clamp(((y - this.oy) / this.cs) | 0, 0, this.n - 1);
    return cy * this.n + cx;
  },
  build() {
    this.head.fill(-1);
    this.big.length = 0;
    this.ox = G.p.x - (this.n * this.cs) / 2;
    this.oy = G.p.y - (this.n * this.cs) / 2;
    G.enemies.forEach((e, i) => {
      if (e.r > this.maxR) return this.big.push(e);
      const c = this.cell(e.x, e.y);
      this.next[i] = this.head[c];
      this.head[c] = i;
    });
  },
  /** Call cb for each living enemy touching the circle. */
  query(x, y, r, cb) {
    const { cs, n, maxR } = this;
    const x0 = clamp(((x - r - maxR - this.ox) / cs) | 0, 0, n - 1);
    const x1 = clamp(((x + r + maxR - this.ox) / cs) | 0, 0, n - 1);
    const y0 = clamp(((y - r - maxR - this.oy) / cs) | 0, 0, n - 1);
    const y1 = clamp(((y + r + maxR - this.oy) / cs) | 0, 0, n - 1);
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++)
        for (let i = this.head[cy * n + cx]; i >= 0; i = this.next[i]) {
          const e = G.enemies[i];
          if (e && !e.dead && dist2(x, y, e.x, e.y) < (r + e.r) * (r + e.r)) cb(e);
        }
    for (const e of this.big) if (!e.dead && dist2(x, y, e.x, e.y) < (r + e.r) * (r + e.r)) cb(e);
  },
};

const onScreen = (o, m = 0) => Math.abs(o.x - G.p.x) < G.view.w / 2 + m && Math.abs(o.y - G.p.y) < G.view.h / 2 + m;

function nearestEnemy(x, y, maxR = 1e9, exclude = null) {
  let best = null;
  let bd = maxR * maxR;
  for (const e of G.enemies) {
    if (e.dead || e.prop || (exclude && exclude.has(e.id))) continue;
    const d = dist2(x, y, e.x, e.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}
function randomVisible(n) {
  return shuffle(G.enemies.filter((e) => !e.dead && !e.prop && onScreen(e, -6))).slice(0, n);
}

// ---------------------------------------------------------------- run setup
function newGame(chefId) {
  Object.assign(G, {
    state: 'play', time: 0, enemies: [], shots: [], zones: [], eshots: [], gems: [], picks: [], fx: [], texts: [], decals: [], later: [],
    kills: 0, gold: 0, dmgBy: {}, hurtBy: {}, gotAt: {}, minute: -1, spawnT: 0.5, eventI: 0, crateT: 3, freezeT: 0, shake: 0, whiteT: 0, hurtT: 0,
    pending: 0, rerolls: 3, skips: 3, won: false, endless: false, winT: 0, dyingT: 0, banner: { text: MAPS[G.map].name, t: 2.6, color: '#ffe9a0' }, usedRevive: false, banked: false, chest: null, choices: null,
  });
  const c = CHEFS[chefId];
  G.p = {
    chef: chefId, x: 0, y: 0, ax: 1, ay: 0, face: 1, moving: false, anim: 0, r: 5, hp: c.hp, maxHp: 0, lv: 1, xp: 0,
    weapons: [], passives: {}, inv: 0, hurtT: 0, m: {},
  };
  recalc();
  addWeapon(c.weapon);
  G.p.hp = G.p.maxHp;
  const start = MAPS[G.map].start;
  if (start) Object.assign(G.p, start);
  G.cam.x = G.p.x;
  G.cam.y = G.p.y;
  Nav.t = 0;
  Sound.mode = 'play';
}

function recalc() {
  const p = G.p;
  const m = { might: 1, cooldown: 1, area: 1, duration: 1, speed: 1, amount: 0, armor: 0, maxhp: 1, regen: 0, move: 1, magnet: 1, growth: 1, luck: 0, greed: 1, revive: 0 };
  const add = (mod, n) => { for (const k in mod) m[k] += mod[k] * n; };
  add(CHEFS[p.chef].mod, 1);
  for (const id in Save.data.shop) if (SHOP[id]) add(SHOP[id].mod, Save.data.shop[id]);
  for (const id in p.passives) add(PASSIVES[id].mod, p.passives[id]);
  m.cooldown = Math.max(0.4, m.cooldown);
  p.m = m;
  const old = p.maxHp;
  p.maxHp = Math.round(CHEFS[p.chef].hp * m.maxhp);
  if (old && p.maxHp > old) p.hp += p.maxHp - old;
  for (const w of p.weapons) w.s = weaponStats(w, m);
}

function weaponStats(w, m) {
  const d = WEAPONS[w.id];
  const s = { ...d.base };
  for (let i = 0; i < w.lv - 1; i++) for (const k in d.ups[i]) if (k !== 'd') s[k] += d.ups[i][k];
  s.dmg *= m.might;
  s.cd *= m.cooldown;
  s.area *= m.area;
  s.speed *= m.speed;
  s.dur *= m.duration;
  s.amount += m.amount;
  return s;
}

const getWeapon = (id) => G.p.weapons.find((w) => w.id === id);
function addWeapon(id, at) {
  const w = { id, lv: 1, t: 0.4, a: 0 };
  if (at === undefined) G.p.weapons.push(w);
  else G.p.weapons.splice(at, 0, w);
  G.gotAt[id] = G.time;
  recalc();
  return w;
}

// ---------------------------------------------------------------- level-up choices
const passiveMax = (id) => PASSIVES[id].max || MAX_PASSIVE_LV;

function availableFusions() {
  return Object.keys(WEAPONS).filter((id) => {
    const f = WEAPONS[id].from;
    return f && f.every((x) => { const w = getWeapon(x); return w && w.lv >= MAX_WEAPON_LV; });
  });
}

/** Everything a level up may offer right now, split into upgrades and new items. */
function choicePool() {
  const p = G.p;
  const up = [];
  const fresh = [];
  const spent = new Set(p.weapons.flatMap((w) => WEAPONS[w.id].from || []));
  for (const w of p.weapons) if (!WEAPONS[w.id].fused && w.lv < MAX_WEAPON_LV) up.push({ kind: 'weapon', id: w.id, lv: w.lv + 1 });
  for (const id in p.passives) if (p.passives[id] < passiveMax(id)) up.push({ kind: 'passive', id, lv: p.passives[id] + 1 });
  if (p.weapons.length < WEAPON_SLOTS)
    for (const id in WEAPONS) if (!WEAPONS[id].fused && !getWeapon(id) && !spent.has(id)) fresh.push({ kind: 'weapon', id, lv: 1 });
  if (Object.keys(p.passives).length < PASSIVE_SLOTS)
    for (const id in PASSIVES) if (!p.passives[id]) fresh.push({ kind: 'passive', id, lv: 1 });
  return { up: shuffle(up), fresh: shuffle(fresh) };
}

function buildChoices() {
  const { up, fresh } = choicePool();
  // A partner for a weapon you already carry shows up a little more often.
  const partner = fresh.findIndex((c) => c.kind === 'weapon' && G.p.weapons.some((w) => WEAPONS[w.id].fuse === c.id));
  if (partner > 0 && Math.random() < 0.25) fresh.unshift(fresh.splice(partner, 1)[0]);
  const n = 3 + (Math.random() < 0.08 + G.p.m.luck ? 1 : 0);
  const out = availableFusions().slice(0, 2).map((id) => ({ kind: 'fusion', id }));
  while (out.length < n && (up.length || fresh.length)) {
    const fromUp = up.length && (!fresh.length || Math.random() < 0.55);
    out.push((fromUp ? up : fresh).shift());
  }
  if (!out.length) out.push({ kind: 'gold' }, { kind: 'heal' });
  return out;
}

function applyChoice(c) {
  const p = G.p;
  if (c.kind === 'fusion') {
    const from = WEAPONS[c.id].from;
    const at = Math.min(...from.map((id) => p.weapons.findIndex((w) => w.id === id)));
    p.weapons = p.weapons.filter((w) => !from.includes(w.id));
    addWeapon(c.id, at);
    Save.data.fused[c.id] = true;
    Save.write();
  } else if (c.kind === 'weapon') {
    const w = getWeapon(c.id);
    if (w) w.lv++;
    else addWeapon(c.id);
  } else if (c.kind === 'passive') p.passives[c.id] = (p.passives[c.id] || 0) + 1;
  else if (c.kind === 'gold') G.gold += 25;
  else if (c.kind === 'heal') healPlayer(30);
  recalc();
}

function openLevelUp() {
  G.choices = buildChoices();
  G.state = 'levelup';
  G.menuT = 0;
  Sound.play(G.choices[0].kind === 'fusion' ? 'fuse' : 'level');
}
function takeChoice(c) {
  applyChoice(c);
  Sound.play(c.kind === 'fusion' ? 'fuse' : 'select');
  if (c.kind === 'fusion') celebrateFusion(c.id);
  closeLevelUp();
}
function closeLevelUp() {
  G.pending--;
  G.choices = null;
  G.state = 'play';
  G.p.inv = Math.max(G.p.inv, 0.6);
}
function celebrateFusion(id) {
  G.whiteT = 0.35;
  G.banner = { text: WEAPONS[id].name + '!', t: 2.4, color: '#ffd24a' };
  fxRing(G.p.x, G.p.y, 150, '#ffe45c', 0.6);
  fxBurst(G.p.x, G.p.y, '#ffd24a', 40, 190);
}

/** Chests upgrade what you already own; a ready fusion always comes first. */
function openChest(boss) {
  const r = Math.random() - G.p.m.luck * 0.3;
  const n = r < 0.07 ? 5 : boss || r < 0.25 ? 3 : 1;
  const items = [];
  for (let i = 0; i < n; i++) {
    const f = availableFusions();
    const { up } = choicePool();
    const c = f.length ? { kind: 'fusion', id: f[0] } : up[0] || { kind: 'gold' };
    applyChoice(c);
    items.push(c);
  }
  const gold = Math.round(rand(15, 40) * n * G.p.m.greed);
  G.gold += gold;
  G.chest = { items, gold, t: 0 };
  G.state = 'chest';
  Sound.play(items.some((c) => c.kind === 'fusion') ? 'fuse' : 'chest');
}
function closeChest() {
  const f = G.chest.items.find((c) => c.kind === 'fusion');
  G.chest = null;
  G.state = 'play';
  G.p.inv = Math.max(G.p.inv, 0.6);
  if (f) celebrateFusion(f.id);
}

// ---------------------------------------------------------------- effects
function fxBurst(x, y, c, n, spd, g = 0) {
  if (G.fx.length > 420) n = Math.min(n, 2);
  for (let i = 0; i < n; i++) {
    const a = rand(TAU);
    const v = rand(0.3, 1) * spd;
    G.fx.push({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, life: rand(0.25, 0.55), sz: Math.random() < 0.3 ? 3 : 2, g });
  }
}
const fxRing = (x, y, r, c, life) => G.fx.push({ k: 'ring', x, y, r, c, life, max: life });
function floatText(x, y, str, color, scale = 1) {
  if (G.texts.length > 110) G.texts.shift();
  G.texts.push({ x: x + rand(-5, 5), y, str, color, life: 0.55, scale });
}
const shake = (v) => { if (Save.data.shake) G.shake = Math.max(G.shake, v); };
const later = (t, fn) => (t <= 0 ? fn() : G.later.push({ t, fn }));

// ---------------------------------------------------------------- damage
/** Damage an enemy. (dx, dy) is the knockback direction, any length. */
function hurt(e, dmg, src, kb = 0, dx = 0, dy = 0, quiet = false) {
  if (e.dead || e.inv > 0) return;
  if (e.prop) return killEnemy(e);
  const crit = !quiet && Math.random() < 0.05 + G.p.m.luck;
  dmg *= rand(0.9, 1.1) * (crit ? 2 : 1);
  G.dmgBy[src] = (G.dmgBy[src] || 0) + Math.min(dmg, e.hp);
  e.hp -= dmg;
  e.flash = 0.08;
  if (kb) {
    const l = Math.hypot(dx, dy) || 1;
    const k = kb * (1 - e.kbr);
    e.kx = (dx / l) * k;
    e.ky = (dy / l) * k;
  }
  if (Save.data.numbers && onScreen(e)) floatText(e.x, e.y - e.r - 4, Math.max(1, Math.round(dmg)), crit ? '#ffd24a' : '#ffffff', crit ? 2 : 1);
  if (e.hp <= 0) killEnemy(e);
  else Sound.play('hit');
}

function killEnemy(e) {
  if (e.dead) return;
  e.dead = true;
  const seen = onScreen(e, 20);
  if (seen) {
    fxBurst(e.x, e.y, e.d.juice, e.boss ? 60 : 6, e.boss ? 200 : 90);
    if (!e.prop) {
      G.fx.push({ k: 'die', spr: e.type, x: e.x, y: e.y, flip: e.face < 0, scale: e.scale, life: 0.22, max: 0.22 });
      if (walkable(e.x, e.y + e.r)) G.decals.push({ x: e.x, y: e.y + e.r * 0.8, r: e.r * rand(0.7, 1.1), c: e.d.juice, life: 7 });
      if (G.decals.length > 90) G.decals.shift();
    }
    Sound.play('kill');
  }
  if (e.prop) return dropCrate(e);
  G.kills++;
  dropGem(e.x, e.y, e.d.xp * (e.elite ? 8 : 1));
  if (Math.random() < 0.012 + G.p.m.luck * 0.02) dropPick('coin', e.x, e.y, 1);
  if (e.d.split && G.enemies.length < MAX_ENEMIES + 40) for (const s of [-1, 1]) spawnEnemy(e.d.split, e.x + s * 8, e.y, { kx: s * 160 });
  if (e.elite) dropPick('chest', e.x, e.y);
  if (e.boss) {
    shake(8);
    G.whiteT = 0.3;
    Sound.play('boom');
    for (let i = 0; i < 12; i++) dropPick('coin', e.x + rand(-40, 40), e.y + rand(-40, 40), 3);
    if (e.type === 'inspector' && !G.endless) winRun();
    else dropPick('chest', e.x, e.y, 1);
    if (!G.enemies.some((o) => o.boss && !o.dead)) Sound.mode = 'play';
  }
}

function hitPlayer(dmg, by) {
  const p = G.p;
  if (p.inv > 0 || G.won || G.state !== 'play') return;
  dmg = Math.max(1, dmg - p.m.armor);
  p.hp -= dmg;
  G.hurtBy[by] = (G.hurtBy[by] || 0) + dmg;
  p.inv = 0.14;
  p.hurtT = 0.16;
  G.hurtT = 0.25;
  shake(2.5);
  Sound.play('hurt');
  fxBurst(p.x, p.y, '#e02a2a', 4, 70);
  if (p.hp > 0) return;
  if (p.m.revive > 0 && !G.usedRevive) {
    G.usedRevive = true;
    p.hp = p.maxHp / 2;
    p.inv = 3;
    G.banner = { text: 'Back on your feet!', t: 2, color: '#8fe3ff' };
    fxRing(p.x, p.y, 160, '#8fe3ff', 0.5);
    Grid.query(p.x, p.y, 160, (e) => { if (!e.prop) { const d = Math.hypot(e.x - p.x, e.y - p.y) || 1; e.kx = ((e.x - p.x) / d) * 500 * (1 - e.kbr); e.ky = ((e.y - p.y) / d) * 500 * (1 - e.kbr); } });
    Sound.play('heal');
    return;
  }
  p.hp = 0;
  G.state = 'dying';
  G.dyingT = 1.6;
  Sound.mode = 'title';
  Sound.play('dead');
}
function healPlayer(v) {
  const p = G.p;
  p.hp = Math.min(p.maxHp, p.hp + v);
  floatText(p.x, p.y - 22, '+' + Math.round(v), '#8fd158');
}

function bankGold() {
  if (G.banked) return;
  G.banked = true;
  Save.data.gold += Math.round(G.gold);
  Save.data.best = Math.max(Save.data.best, Math.floor(G.time));
  Save.write();
}
function winRun() {
  G.won = true;
  G.winT = 3.2;
  Save.data.wins++;
  Sound.mode = 'title';
  Sound.play('win');
  G.eshots.length = 0;
  G.banner = { text: 'Inspection passed!', t: 3.2, color: '#ffd24a' };
  for (const e of G.enemies) if (!e.dead && !e.prop) killEnemy(e);
}
function continueEndless() {
  G.won = false;
  G.endless = true;
  G.banked = false;
  G.gold = 0;
  G.minute = Math.floor(G.time / 60);
  G.state = 'play';
  Sound.mode = 'play';
  G.banner = { text: 'Overtime! Good luck.', t: 2.5, color: '#ff6a4a' };
}

// ---------------------------------------------------------------- drops
function dropGem(x, y, v) {
  if (MAPS[G.map].walk) ({ x, y } = snapToFloor(x, y));
  if (G.gems.length >= MAX_GEMS) {
    // Fold overflow into one big crystal instead of losing the experience.
    const g = G.gems.find((o) => o.sum) || G.gems[0];
    g.sum = true;
    g.v += v;
    return;
  }
  G.gems.push({ x: x + rand(-4, 4), y: y + rand(-4, 4), v, vel: 0, pull: false });
}
function dropPick(k, x, y, v = 0) {
  if (MAPS[G.map].walk) ({ x, y } = snapToFloor(x, y));
  G.picks.push({ k, x, y, v, vel: 0, pull: false, t: rand(4) });
}
function dropCrate(e) {
  const r = Math.random();
  const l = G.p.m.luck * 0.3;
  const k = r < 0.16 + l ? 'food' : r < 0.2 + l ? 'magnet' : r < 0.235 + l ? 'soap' : r < 0.27 + l ? 'ice' : 'coin';
  dropPick(k, e.x, e.y, k === 'coin' ? pick([1, 1, 1, 5]) : 0);
}

function takePick(o) {
  o.dead = true;
  switch (o.k) {
    case 'coin': {
      G.gold += o.v * G.p.m.greed;
      floatText(o.x, o.y - 8, '+' + o.v, '#ffd24a');
      Sound.play('coin');
      break;
    }
    case 'food': healPlayer(30); Sound.play('heal'); break;
    case 'magnet': for (const g of G.gems) g.pull = true; Sound.play('heal'); break;
    case 'soap':
      G.whiteT = 0.4;
      shake(6);
      Sound.play('boom');
      for (const e of G.enemies) if (!e.dead && !e.prop && onScreen(e, 10)) { if (e.boss) hurt(e, e.maxHp * 0.08, 'soap'); else if (e.elite) hurt(e, e.maxHp * 0.5, 'soap'); else killEnemy(e); }
      break;
    case 'ice': G.freezeT = 6; G.banner = { text: 'Flash frozen!', t: 1.4, color: '#8fe3ff' }; Sound.play('heal'); break;
    case 'chest': openChest(o.v); break;
  }
}

function gainXp(v) {
  const p = G.p;
  p.xp += v * p.m.growth;
  while (p.xp >= xpNeed(p.lv)) {
    p.xp -= xpNeed(p.lv);
    p.lv++;
    G.pending++;
  }
}

// ---------------------------------------------------------------- spawning
let nextId = 1;
function spawnEnemy(type, x, y, o = {}) {
  const d = ENEMIES[type];
  const min = G.time / 60;
  const hp = d.hp * (d.prop ? 1 : d.boss ? (G.endless ? 2 + (min - RUN_MINUTES) * 0.5 : 1) : enemyHpScale(min)) * (o.hpMul || 1);
  const scale = o.scale || 1;
  const e = {
    id: nextId++, type, d, x, y, r: d.r * scale, hp, maxHp: hp, spd: d.spd * (d.boss ? 1 : rand(0.9, 1.1)), dmg: d.dmg * (1 + Math.max(0, min - RUN_MINUTES) * 0.15),
    kbr: d.kbr, kx: 0, ky: 0, flash: 0, slowT: 0, burnT: 0, burn: 0, burnAcc: 0, atkT: 0, anim: rand(4), face: 1, t: 0, st: null, stT: 0, cd: rand(1.5, 3),
    boss: !!d.boss, prop: !!d.prop, fly: !!d.fly, scale, inv: 0, ...o,
  };
  G.enemies.push(e);
  return e;
}

/** A random point just outside the visible rectangle. */
function spawnPoint(m = 26) {
  if (!MAPS[G.map].walk) return ringPoint(m);
  for (let i = 0; i < 24; i++) {
    const q = ringPoint(m);
    if (walkable(q.x, q.y + 10)) return q;
  }
  // cornered: use the closest hidden spot on the map
  const [bx, by, bw, bh] = MAPS[G.map].bounds;
  let best = null;
  let bd = 1e18;
  for (let i = 0; i < 80; i++) {
    const q = { x: bx + rand(bw), y: by + rand(bh) };
    const d = dist2(q.x, q.y, G.p.x, G.p.y);
    if (d < bd && walkable(q.x, q.y + 10) && !onScreen(q, 20)) { bd = d; best = q; }
  }
  return best || ringPoint(m);
}
function ringPoint(m) {
  const hw = G.view.w / 2 + m;
  const hh = G.view.h / 2 + m;
  const { x, y } = G.p;
  return Math.random() < hw / (hw + hh) ? { x: x + rand(-hw, hw), y: y + (Math.random() < 0.5 ? -hh : hh) } : { x: x + (Math.random() < 0.5 ? -hw : hw), y: y + rand(-hh, hh) };
}

function spawnBoss(type) {
  const q = spawnPoint(40);
  spawnEnemy(type, q.x, q.y, { cd: 3 });
  G.banner = { text: ENEMIES[type].name, t: 3, color: '#ff5a4a', sub: type === 'inspector' ? 'has arrived for a surprise visit' : 'has entered the kitchen' };
  Sound.mode = 'boss';
  Sound.play('boss');
}

function runEvent(ev) {
  if (ev.type === 'elite') {
    const q = spawnPoint();
    const d = ENEMIES[ev.id];
    spawnEnemy(ev.id, q.x, q.y, { elite: true, hpMul: 9 + G.time / 90, scale: 1.6, kbr: Math.max(0.8, d.kbr), dmg: d.dmg * 1.4 });
  } else if (ev.type === 'swarm') {
    const a = rand(TAU);
    const R = Math.hypot(G.view.w, G.view.h) / 2 + 60;
    for (let i = 0; i < ev.n; i++) {
      const off = rand(-90, 90);
      const back = rand(0, 130);
      spawnEnemy(ev.id, G.p.x + Math.cos(a) * (R + back) - Math.sin(a) * off, G.p.y + Math.sin(a) * (R + back) + Math.cos(a) * off, { ai: 'swarm', vx: -Math.cos(a) * 112, vy: -Math.sin(a) * 112, hpMul: 0.7 });
    }
  } else {
    const R = Math.min(G.view.w, G.view.h) * 0.5 + 60;
    for (let i = 0; i < ev.n; i++) {
      const a = (i / ev.n) * TAU;
      let q = { x: G.p.x + Math.cos(a) * R * 1.25, y: G.p.y + Math.sin(a) * R };
      if (!walkable(q.x, q.y + 10)) q = spawnPoint();
      spawnEnemy(ev.id, q.x, q.y, { spd: 24, kbr: 0.6 });
    }
  }
}

function updateSpawns(dt) {
  const m = Math.floor(G.time / 60);
  const wave = WAVES[G.endless ? 14 : Math.min(m, WAVES.length - 1)];
  if (m !== G.minute) {
    G.minute = m;
    if (G.endless) { if (m % 2 === 0) spawnBoss(pick(['pumpkin', 'lobster', 'garlic', 'wellington', 'inspector'])); }
    else if (wave.boss && m < WAVES.length) spawnBoss(wave.boss);
  }
  while (G.eventI < EVENTS.length && G.time >= EVENTS[G.eventI].t) runEvent(EVENTS[G.eventI++]);

  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    G.spawnT = wave.int;
    let alive = 0;
    for (const e of G.enemies) if (!e.prop) alive++;
    const n = Math.min(MAX_ENEMIES - alive, clamp(wave.min - alive, 1, 7));
    for (let i = 0; i < n; i++) {
      const q = spawnPoint();
      spawnEnemy(pick(wave.types), q.x, q.y);
    }
  }
  G.crateT -= dt;
  if (G.crateT <= 0) {
    G.crateT = 7;
    if (G.enemies.filter((e) => e.prop).length < 7) {
      const q = spawnPoint(rand(20, 90));
      spawnEnemy('crate', q.x, q.y);
    }
  }
}

// ---------------------------------------------------------------- scenery (deterministic per cell)
const PROP_CELL = 190;
const propCache = new Map();
function propAt(cx, cy) {
  const kinds = MAPS[G.map].props;
  const key = G.map + cx + ',' + cy;
  let p = propCache.get(key);
  if (p === undefined) {
    if (propCache.size > 600) propCache.clear();
    p = null;
    if (hash2(cx, cy, 5) < 0.5) {
      const k = kinds[(hash2(cx, cy, 6) * kinds.length) | 0];
      const x = (cx + 0.5 + (hash2(cx, cy, 7) - 0.5) * 0.6) * PROP_CELL;
      const y = (cy + 0.5 + (hash2(cx, cy, 8) - 0.5) * 0.6) * PROP_CELL;
      const m = MAPS[G.map];
      const st = m.start || { x: 0, y: 0 };
      // on bounded maps keep clear of edges, bridges, the hob and built-in fittings
      const room = !m.walk || [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => walkable(x + a * 85, y + b * 75)));
      if (room && dist2(x, y, st.x, st.y) > 90 * 90) p = { ...k, x, y, h: SPR[k.s].h };
    }
    propCache.set(key, p);
  }
  return p;
}
/** Slide an entity's feet around solid scenery. foot = distance from centre to feet. */
function collideProps(o, foot) {
  const fy = o.y + foot;
  const cx = Math.round(o.x / PROP_CELL) - 1;
  const cy = Math.round(fy / PROP_CELL) - 1;
  for (let j = cy; j <= cy + 1; j++)
    for (let i = cx; i <= cx + 1; i++) {
      const q = propAt(i, j);
      if (!q) continue;
      const nx = (o.x - q.x) / (q.rx + 4);
      const ny = (fy - q.y) / (q.ry + 3);
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      const k = d < 0.01 ? 1 : 1 / d;
      o.x = q.x + (d < 0.01 ? 1 : nx) * k * (q.rx + 4);
      o.y = q.y + ny * k * (q.ry + 3) - foot;
    }
}

// ---------------------------------------------------------------- enemy behaviour
function enemyShot(e, spr, ang, speed, dmg, r = 4, life = 4) {
  G.eshots.push({ spr, x: e.x, y: e.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, dmg, r, life, t: 0 });
}
function ring(e, spr, n, speed, dmg, off = 0, r = 4) {
  for (let i = 0; i < n; i++) enemyShot(e, spr, off + (i / n) * TAU, speed, dmg, r);
}

/** Wind up, dash at the player, then run `end`. Returns a velocity while active. */
function dashCycle(e, dt, dx, dy, d, o) {
  if (!e.st) {
    e.cd -= dt;
    if (e.cd > 0 || d > 340) return null;
    e.st = 'wind';
    e.stT = o.wind;
    e.left = o.times || 1;
  }
  e.stT -= dt;
  if (e.st === 'wind') {
    if (e.stT <= 0) {
      e.st = 'dash';
      e.stT = o.dash;
      e.vx = (dx / d) * o.speed;
      e.vy = (dy / d) * o.speed;
    }
    return [0, 0];
  }
  if (e.stT <= 0) {
    if (--e.left > 0) {
      e.st = 'wind';
      e.stT = o.wind * 0.6;
    } else {
      e.st = null;
      e.cd = o.cd;
    }
    if (o.end) o.end(e);
  }
  return [e.vx, e.vy];
}

const AI = {
  dasher: (e, dt, dx, dy, d) => (d < 130 || e.st ? dashCycle(e, dt, dx, dy, d, { wind: 0.45, dash: 0.55, speed: 190, cd: 2.8 }) : null),
  shooter(e, dt, dx, dy, d) {
    e.cd -= dt;
    if (d < 170) {
      if (e.cd <= 0) {
        e.cd = rand(2.6, 3.8);
        enemyShot(e, e.d.shot, Math.atan2(dy, dx), 95, e.dmg);
      }
      if (d < 120) return [0, 0];
    }
    return null;
  },
  swarm(e) {
    if (e.t > 9) e.dead = true;
    return [e.vx, e.vy];
  },
  pumpkin: (e, dt, dx, dy, d) => dashCycle(e, dt, dx, dy, d, { wind: 0.8, dash: 0.8, speed: 200, cd: 3, end: () => ring(e, 'p_seed', 12, 85, 9, rand(1)) }),
  lobster(e, dt, dx, dy, d) {
    e.shotT = (e.shotT ?? 2) - dt;
    if (e.shotT <= 0) {
      e.shotT = 2.6;
      const a = Math.atan2(dy, dx);
      for (let i = -2; i <= 2; i++) enemyShot(e, 'p_bubble', a + i * 0.22, 105, 11, 5);
    }
    const v = dashCycle(e, dt, dx, dy, d, { wind: 0.6, dash: 0.6, speed: 260, cd: 4.5, times: 2 });
    if (v) return v;
    // scuttle sideways while closing in
    const s = Math.sin(e.t * 1.2) > 0 ? 1 : -1;
    return [e.gx * e.spd * 0.7 - e.gy * e.spd * s, e.gy * e.spd * 0.7 + e.gx * e.spd * s];
  },
  garlic(e, dt, dx, dy, d) {
    e.cd -= dt;
    if (e.st === 'mist') {
      e.stT -= dt;
      if (e.stT <= 0) {
        e.st = null;
        const a = Math.atan2(dy, dx) + rand(-0.7, 0.7);
        e.x = G.p.x + Math.cos(a) * 110;
        e.y = G.p.y + Math.sin(a) * 100;
        fxBurst(e.x, e.y, '#4d1f63', 24, 130);
        ring(e, 'p_blood', 16, 90, 12, rand(1));
        for (let i = 0; i < 5; i++) spawnEnemy('bat', e.x + rand(-20, 20), e.y + rand(-20, 20));
        e.cd = 3.8;
      }
      return [0, 0];
    }
    if (e.cd <= 0) {
      e.st = 'mist';
      e.stT = 0.9;
      e.inv = 0.9;
      fxBurst(e.x, e.y, '#4d1f63', 30, 120);
      Sound.play('splash');
    }
    e.shotT = (e.shotT ?? 1.5) - dt;
    if (e.shotT <= 0) {
      e.shotT = 1.7;
      const a = Math.atan2(dy, dx);
      for (let i = -1; i <= 1; i++) enemyShot(e, 'p_blood', a + i * 0.18, 125, 12);
    }
    return null;
  },
  wellington(e, dt, dx, dy, d) {
    e.shotT = (e.shotT ?? 2) - dt;
    if (e.shotT <= 0 && !e.st) {
      e.shotT = 2.2;
      const a = Math.atan2(dy, dx);
      for (let i = 0; i < 4; i++) later(i * 0.14, () => !e.dead && enemyShot(e, 'p_ball', a + rand(-0.12, 0.12), 150, 15, 6));
    }
    return dashCycle(e, dt, dx, dy, d, { wind: 0.7, dash: 0.65, speed: 275, cd: 4.4, times: 3, end: () => ring(e, 'p_ball', 8, 100, 14, rand(1), 6) });
  },
  inspector(e, dt, dx, dy, d) {
    e.shotT = (e.shotT ?? 2) - dt;
    const rage = e.hp < e.maxHp * 0.5;
    if (e.shotT <= 0) {
      e.n = (e.n || 0) + 1;
      if (e.n % 3 === 0) {
        e.shotT = 2.4;
        const o = rand(TAU);
        for (let i = 0; i < (rage ? 34 : 24); i++) later(i * 0.05, () => !e.dead && enemyShot(e, 'p_paper', o + i * 0.42, 110, 12, 5));
      } else {
        e.shotT = rage ? 1 : 1.5;
        const a = Math.atan2(dy, dx);
        for (let i = -2; i <= 2; i++) enemyShot(e, 'p_paper', a + i * 0.2, 135, 12, 5);
      }
    }
    return dashCycle(e, dt, dx, dy, d, { wind: 0.6, dash: 0.5, speed: rage ? 330 : 290, cd: rage ? 3 : 4, times: rage ? 2 : 1 });
  },
};

function updateEnemies(dt) {
  const p = G.p;
  const es = G.enemies;
  const parity = (G.tick = (G.tick || 0) + 1) & 1;
  const far = Math.hypot(G.view.w, G.view.h) / 2 + 130;
  const kdec = Math.exp(-7 * dt);
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.dead) continue;
    if (e.flash > 0) e.flash -= dt;
    let dx = p.x - e.x;
    let dy = p.y - e.y;
    let d = Math.hypot(dx, dy) || 1;
    if (e.prop) {
      if (d > far + 320) e.dead = true;
      continue;
    }
    e.t += dt;
    if (e.inv > 0) e.inv -= dt;
    if (e.atkT > 0) e.atkT -= dt;
    if (e.slowT > 0) e.slowT -= dt;
    if (e.burnT > 0) {
      e.burnT -= dt;
      e.burnAcc += dt;
      if (e.burnAcc > 0.4) {
        e.burnAcc -= 0.4;
        hurt(e, e.burn * 0.4, e.burnSrc, 0, 0, 0, true);
        if (onScreen(e) && G.fx.length < 300) G.fx.push({ k: 'p', x: e.x + rand(-5, 5), y: e.y, vx: 0, vy: -40, c: '#ffb347', life: 0.35, sz: 2, g: 0 });
        if (e.dead) continue;
      }
    }
    const foot = (SPR[e.type].h / 2) * e.scale - 3;
    const frozen = G.freezeT > 0 && !e.boss;
    if (!frozen) {
      Nav.steer(e, dt, dx, dy, d, foot);
      const ai = AI[e.ai || e.d.ai || e.type];
      const v = ai ? ai(e, dt, dx, dy, d) : null;
      const sl = (e.slowT > 0 ? (e.boss ? 0.85 : 0.62) : 1) * (G.freezeT > 0 ? 0.5 : 1);
      let vx = v ? v[0] : e.gx * e.spd;
      let vy = v ? v[1] : e.gy * e.spd;
      const kl = Math.abs(e.kx) + Math.abs(e.ky);
      const stag = kl > 40 && !e.boss ? 0 : 1;
      e.x += (vx * sl * stag + e.kx) * dt;
      e.y += (vy * sl * stag + e.ky) * dt;
      e.anim += dt * (4 + e.spd * 0.06) * sl;
      if (Math.abs(vx) > 2 && !(v && !v[0] && !v[1])) e.face = vx > 0 ? 1 : -1;
      else if (Math.abs(dx) > 3) e.face = dx > 0 ? 1 : -1;
    }
    e.kx *= kdec;
    e.ky *= kdec;

    // crowd separation, half of the horde each tick
    if ((e.id & 1) === parity && e.r <= Grid.maxR && e.ai !== 'swarm') {
      let seen = 0;
      for (let j = Grid.head[Grid.cell(e.x, e.y)]; j >= 0 && seen < 8; j = Grid.next[j], seen++) {
        const o = es[j];
        if (!o || o === e || o.dead || o.prop) continue;
        const sx = e.x - o.x;
        const sy = e.y - o.y;
        const rr = (e.r + o.r) * 0.85;
        const q = sx * sx + sy * sy;
        if (q < rr * rr) {
          const l = Math.sqrt(q) || 0.1;
          const push = (rr - l) * 0.3;
          e.x += (sx / l) * push;
          e.y += (sy / l) * push;
          o.x -= (sx / l) * push;
          o.y -= (sy / l) * push;
        }
      }
    }
    if (!e.fly && !e.boss && !e.elite) collideProps(e, foot);
    if (!e.fly) keepOnFloor(e, foot);

    dx = p.x - e.x;
    dy = p.y - e.y;
    d = Math.hypot(dx, dy);
    if (d < e.r + p.r && e.atkT <= 0 && !frozen && !(e.inv > 0)) {
      e.atkT = 0.55;
      hitPlayer(e.dmg, e.type);
    }
    // anything left behind re-enters from the other side
    if (d > far && e.ai !== 'swarm') {
      const q = spawnPoint();
      e.x = q.x;
      e.y = q.y;
    }
  }
}

// ---------------------------------------------------------------- main step
/** Advance the run by dt seconds. `move` is the stick vector (length 0..1). */
function step(dt, move) {
  const p = G.p;
  if (G.state === 'dying') {
    G.dyingT -= dt;
    updateFx(dt);
    if (G.dyingT <= 0) {
      bankGold();
      G.state = 'results';
    }
    return;
  }
  if (G.state !== 'play') return;
  if (G.won) {
    G.winT -= dt;
    if (G.winT <= 0) {
      bankGold();
      G.state = 'results';
      return;
    }
  } else G.time += dt;

  // player
  const ml = Math.hypot(move.x, move.y);
  p.moving = ml > 0.15;
  if (p.moving) {
    const k = Math.min(1, ml) / ml;
    p.ax = move.x / ml;
    p.ay = move.y / ml;
    if (Math.abs(p.ax) > 0.2) p.face = p.ax > 0 ? 1 : -1;
    const sp = PLAYER_SPEED * p.m.move;
    p.x += move.x * k * sp * dt;
    p.y += move.y * k * sp * dt;
    p.anim += dt * 8 * p.m.move;
    collideProps(p, 13);
    keepOnFloor(p, 13);
  } else p.anim = 0;
  if (p.inv > 0) p.inv -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.m.regen) p.hp = Math.min(p.maxHp, p.hp + p.m.regen * dt);
  if (G.freezeT > 0) G.freezeT -= dt;
  G.cam.x = p.x;
  G.cam.y = p.y;

  if (!G.won) updateSpawns(dt);
  Grid.build();
  Nav.update(dt);
  updateEnemies(dt);
  if (!G.won) updateWeapons(dt);
  for (const l of G.later) if ((l.t -= dt) <= 0) { l.dead = true; l.fn(); }
  compact(G.later);
  updateShots(dt);

  for (const s of G.eshots) {
    s.t += dt;
    s.life -= dt;
    if (s.life <= 0) { s.dead = true; continue; }
    if (G.freezeT > 0) continue;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (dist2(s.x, s.y, p.x, p.y) < (s.r + p.r) * (s.r + p.r)) {
      s.dead = true;
      hitPlayer(s.dmg, s.spr);
    }
  }

  // pickups
  const reach = 34 * p.m.magnet;
  for (const g of G.gems) {
    const d = Math.hypot(p.x - g.x, p.y - g.y) || 1;
    if (d < reach) g.pull = true;
    if (g.pull) {
      g.vel = Math.min(420, g.vel + 620 * dt);
      const s = Math.min(d, g.vel * dt);
      g.x += ((p.x - g.x) / d) * s;
      g.y += ((p.y - g.y) / d) * s;
      if (d < 9) {
        g.dead = true;
        gainXp(g.v);
        Sound.play('gem');
      }
    }
  }
  for (const o of G.picks) {
    o.t += dt;
    const d = Math.hypot(p.x - o.x, p.y - o.y) || 1;
    if (o.k !== 'chest' && d < reach * 0.8) o.pull = true;
    if (o.pull) {
      o.vel = Math.min(380, o.vel + 600 * dt);
      const s = Math.min(d, o.vel * dt);
      o.x += ((p.x - o.x) / d) * s;
      o.y += ((p.y - o.y) / d) * s;
    }
    if (d < (o.k === 'chest' ? 18 : 10) && G.state === 'play') takePick(o);
  }

  updateFx(dt);
  compact(G.enemies);
  compact(G.eshots);
  compact(G.gems);
  compact(G.picks);
  if (G.pending > 0 && G.state === 'play' && !G.won) openLevelUp();
}

function updateFx(dt) {
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 18);
  if (G.whiteT > 0) G.whiteT -= dt;
  if (G.hurtT > 0) G.hurtT -= dt;
  if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
  for (const f of G.fx) {
    f.life -= dt;
    if (f.life <= 0) { f.dead = true; continue; }
    if (f.k === 'p') {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= 0.94;
      f.vy = f.vy * 0.94 + (f.g || 0) * dt;
    }
  }
  for (const t of G.texts) {
    t.life -= dt;
    t.y -= 26 * dt;
    if (t.life <= 0) t.dead = true;
  }
  for (const d of G.decals) if ((d.life -= dt) <= 0) d.dead = true;
  compact(G.fx);
  compact(G.texts);
  compact(G.decals);
}

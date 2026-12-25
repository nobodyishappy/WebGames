// The ants. They share a dig plan and scent maps; everything else is each ant deciding for itself.
import { W, H, SEEN, TPS, M, SOLID, PASS, GRIP, DIG, rnd, pick, noise } from './world.js';
const N8 = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], FAR = 65535, CAP = 320, STEEP = .55; // slope of an ant hill
const isFood = (m) => m === M.SEED || m === M.SUGAR;
export const ROOMS = ['Queen’s chamber', 'Larder', 'Nursery', 'Resting hall'];
const BROOD_TIME = 75, MEAL = 480;

export class Colony {
  constructor(world, life) {
    this.w = world; this.life = life; this.ants = []; this.brood = []; this.rooms = []; this.shafts = []; this.sites = []; this.spent = []; this.calm = 0; this.tamped = 0; this.doors = []; this.land = []; this.queen = null; this.news = []; this.nextId = 1;
    this.store = 0; this.hunger = 0; this.eaten = 0; this.layT = 0; this.cut = 0; this.noQueen = 0; this.moved = 0; this.space = 0; this.todo = 0;
    this.occ = new Uint8Array(W * H); this.f = {}; for (const k of ['home', 'larder', 'nursery', 'dig', 'out', 'stray', 'rest', 'pile', 'tidy', 'fill', 'deep']) this.f[k] = new Uint16Array(W * H).fill(FAR);
    this.q = new Int32Array(W * H);
  }
  say(t) { this.news.push(t); }

  // ---------- the plan ----------
  // Modelled on casts of real nests: thin shafts wind down from the surface, gently at first and then steeply. Each
  // chamber is a flat-floored, domed room at the end of its own side passage, largest and closest together near the top.
  get royal() { return this.rooms.find((r) => r.type === 0) || this.rooms[0]; }
  open(r) { return this.f.home[r.y * W + r.x] < FAR; }
  cells(r, fn) { const id = this.rooms.indexOf(r) + 2, { plan } = this.w; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) { const i = y * W + x; if (plan[i] === id) fn(i, x); } }
  size(r) { if (r.size === undefined) { let n = 0; this.cells(r, () => n++); r.size = n; } return r.size; }
  // The top and bottom rows of a chamber, t columns in from its door, when it is len columns long.
  dome(r, len, t) {
    const u = Math.abs((t * 2 + 1) / len - 1), tall = Math.min(r.tall, 3 + len * .3), h = 2.5 + (tall - 2.5) * (1 - u ** 2.6) + (noise((r.sx + r.side * (r.gap + t)) * .2, r.floor) - .5) * 2.2 * (1 - u);
    const lift = u > .88 && len > 8 ? 1 : 0; return [r.floor - Math.max(2, Math.min(r.tall, Math.round(h))) + 1 - lift, r.floor - lift];
  }
  // Can column t of a chamber be dug? It needs earth without much stone, and thick walls between it and other diggings.
  clear(r, id, t) {
    const { plan, mat, ground } = this.w, x = r.sx + r.side * (r.gap + t); let hard = 0;
    if (x < 9 || x > W - 10 || r.floor - r.tall - 5 < ground[x] || r.floor > SEEN - 12) return false;
    for (let y = r.floor - r.tall + 1; y <= r.floor; y++) if (mat[y * W + x] === M.STONE) hard += y > r.floor - 3 ? 2 : 1;
    if (hard > 3) return false;
    const m = t < 3 ? 1 : 3; for (let y = r.floor - r.tall + 1 - m; y <= r.floor + m; y++) for (let k = 0; k <= m; k++) { const p = plan[y * W + x + r.side * k]; if (p && p !== id) return false; }
    return true;
  }
  // Lengthen a chamber by up to n columns.
  extend(r, n) {
    const { plan, mat } = this.w, id = this.rooms.indexOf(r) + 2; let len = r.len;
    for (; n > 0 && len < r.max; n--, len++) if (!this.clear(r, id, len)) { r.full = true; break; }
    if (len >= r.max) r.full = true; if (len === r.len) return false; r.len = len;
    for (let t = 0; t < len; t++) {
      const x = r.sx + r.side * (r.gap + t), [a, b] = this.dome(r, len, t); for (let y = a; y <= b; y++) { const i = y * W + x; if (!plan[i] && mat[i] !== M.STONE) plan[i] = id; }
      r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x);
    }
    r.size = undefined; return true;
  }
  // A new chamber near a place on a shaft, set back at the end of a side passage. If none fits, nothing is dug.
  addRoom(type, at, len = 0) {
    const { plan, mat } = this.w, id = this.rooms.length + 2, max = Math.round((18 + 24 * .92 ** at.level) * (.7 + rnd() * .6)), tall = Math.max(6, Math.min(12, Math.round(max * .17 + 1.5 + rnd() * 3))); let best = null, got = 0; len ||= Math.max(12, Math.round(max * .7));
    for (let gap = 6 + ((rnd() * 5) | 0); gap < 20 && got < len; gap += 2) {
      const drop = ((rnd() * 4) | 0) - 1, r = { type, sx: at.x, side: at.side, level: at.level, gap, tall, floor: at.y + 1 + drop, len: 0, max: Math.max(max, len) }; let ok = true, n = 0;
      for (let k = 4; k < gap && ok; k++) for (let v = -4; v <= 4; v++) { const i = (at.y + v) * W + at.x + at.side * k; if (plan[i] || (Math.abs(v) < 3 && mat[i] === M.STONE)) ok = false; }
      while (ok && n < len && this.clear(r, id, n)) n++; if (ok && n > got) { got = n; best = r; }
    }
    if (got < 8) return null; const r = best, x = r.sx + r.side * r.gap;
    Object.assign(r, { x: x + r.side * 4, y: r.floor - 1, x0: x, x1: x, y0: r.floor - r.tall, y1: r.floor }); this.rooms.push(r); this.extend(r, len);
    this.stampPath([[at.x, at.y], [x - r.side * 3, r.floor - 1], [x, r.floor - 1]]); return r;
  }
  // Take a shaft down to its next bend.
  deepen(s) {
    const { mat, plan, ground } = this.w, dy = Math.round(15 + Math.min(32, s.level * 3.4) + rnd() * 6), y = s.y + dy; if (y > SEEN - 18) { s.done = true; return null; }
    const wind = (dx) => (q) => s.x + dx * (q - Math.sin(q * Math.PI * 2) * .1); let best = null, score = 1e9;
    for (const side of [s.side, -s.side]) for (let dx = 3; dx <= 17; dx += 2) {
      const x = s.x + side * dx, at = wind(side * dx); if (x < 24 || x > W - 25) continue;
      let bad = Math.abs(dx - Math.max(5, 14 - s.level * 1.1)) * .6 + (side === s.side ? 0 : 5) + rnd() * 3;
      for (let k = 2; k <= dy; k++) for (let u = -5; u <= 5; u++) { const X = Math.round(at(k / dy)) + u, i = (s.y + k) * W + X; if (mat[i] === M.STONE && u > -3 && u < 3) bad += 3; if (k > 6 && plan[i]) bad += 3; if (s.y + k < ground[X] + Math.min(9, k * .7)) bad += 3; } // clear of stone, other tunnels and the hillside
      for (let u = 5; u < 24; u += 2) for (let v = -9; v <= 3; v += 2) for (const d of [side, -side]) { const i = (y + v) * W + x + d * u; if (mat[i] === M.STONE || plan[i]) bad += d === side ? .4 : .15; }
      if (bad < score) { score = bad; best = { x, y, side, at }; }
    }
    if (!best) { s.done = true; return null; }
    const line = []; let stone = 0; for (let k = 0; k <= dy; k++) { const x = best.at(k / dy); line.push([x, s.y + k]); for (let u = -1; u <= 1; u++) if (mat[(s.y + k) * W + Math.round(x) + u] === M.STONE) stone++; }
    const path = stone > 1 ? this.route(s.x, s.y, (i) => Math.abs(i % W - best.x) < 3 && Math.abs(((i / W) | 0) - best.y) < 3) : line; if (!path) { s.done = true; return null; }
    this.stampPath(path); const xs = path.map((p) => p[0]); s.face = [Math.floor(Math.min(...xs)) - 2, Math.ceil(Math.max(...xs)) + 2, s.y, y + 2]; // where the digging is
    [s.x, s.y] = path[path.length - 1].map(Math.round); s.side = -best.side; const at = { x: s.x, y: s.y, side: best.side, level: s.level }; s.level++;
    (s.bends ||= []).push({ x: s.x, y: s.y, level: at.level });
    // places a chamber could open: outside the bend, sometimes across from it, or part way down
    this.sites.push(at); if (rnd() < .45) this.sites.push({ ...at, side: -at.side });
    if (at.level > 1) for (const t of dy > 34 ? [.33, .67] : [.5]) if (rnd() < .6) { const p = path[(path.length * t) | 0].map(Math.round); this.sites.push({ x: p[0], y: p[1], side: rnd() < .5 ? 1 : -1, level: at.level }); }
    return at;
  }
  // A long side gallery from a bend, to open ground where a new shaft can start down.
  branch() {
    const { plan, mat } = this.w, from = pick(this.shafts.filter((s) => s.bends?.length)); if (!from) return false; const b = [pick(from.bends), pick(from.bends)].sort((p, q) => q.y - p.y)[0]; if (this.f.home[b.y * W + b.x] === FAR) return false;
    let best = null, score = 40;
    for (const side of [-1, 1]) for (let far = 34; far < 90; far += 7) {
      const x = b.x + side * far, y = b.y + 8 + ((rnd() * 14) | 0); if (x < 40 || x > W - 41 || y > SEEN - 60) continue; let bad = rnd() * 12;
      for (let v = -14; v < 40; v += 3) for (let u = -20; u <= 20; u += 4) { const i = (y + v) * W + x + u; if (plan[i]) bad += 4; else if (mat[i] === M.STONE) bad += 1; }
      if (bad < score) { score = bad; best = { x, y, side }; }
    }
    if (!best) return false; const path = this.route(b.x, b.y, (i) => Math.abs(i % W - best.x) < 3 && Math.abs(((i / W) | 0) - best.y) < 3, true, true); if (!path) return false;
    this.stampPath(path); const [x, y] = path[path.length - 1].map(Math.round); this.shafts.push({ x, y, side: best.side, level: b.level + 1, from: b.level + 1, born: this.ants.length }); this.sites.unshift({ x, y, side: best.side, level: b.level + 1, end: true }); return true; // it always leads to a chamber
  }
  // ---------- the ant hill: a smooth cone built up layer by layer around each entrance, with the way in kept open up through the middle ----------
  addDoor(x, y) { if (!this.doors.some((d) => Math.abs(d.x - x) < 8)) this.doors.push({ x, y }); }
  // An opening nobody planned as a door, such as one in an older world: it gets a hill of its own.
  spotDoor(x, y) {
    const { plan } = this.w, up = []; for (let v = 0; v < 5 && !up.length; v++) for (let u = -6; u <= 6; u++) if (plan[(y + v) * W + x + u] === 1) up.push(x + u);
    if (up.length && this.doors.length < 10) this.addDoor(up[up.length >> 1], y + 1);
  }
  nearDoor(x) { let best = null; for (const d of this.doors) if (!best || Math.abs(d.x - x) < Math.abs(best.x - x)) best = d; return best; }
  tendDoors() {
    const { plan, mat, ground } = this.w;
    for (const d of this.doors) {
      const rim = (s) => { for (let k = 2; k < 7; k++) if (ground[d.x + s * k] < d.y + 5) return ground[d.x + s * k]; return d.y; }, top = Math.max(4, Math.min(d.y, Math.max(rim(-1), rim(1))) - 1);
      for (let x = d.x - 1; x <= d.x + 1; x++) {
        for (let y = top; y <= d.y + 2; y++) { const i = y * W + x; if (!plan[i] && mat[i] !== M.STONE) plan[i] = 1; }
        for (let y = Math.max(2, top - 14); y < top; y++) if (plan[y * W + x] === 1) plan[y * W + x] = 0;
      }
    }
  }
  // The lie of the land under the hill, with its small bumps evened out.
  get bed() {
    if (this.bedOf !== this.land) { const l = this.bedOf = this.land; this.even = l.map((_, x) => { let n = 0, t = 0; for (let u = -10; u <= 10; u++) if (l[x + u] !== undefined) { t += l[x + u]; n++; } return t / n; }); }
    return this.even;
  }
  // Height of a hill at its middle, for each side: [left, right].
  heights(d) {
    if (!d.h) d.h = [-1, 1].map((s) => { let h = 0; for (let off = 2; off < 9; off++) h = Math.max(h, this.bed[d.x + s * off] - this.w.ground[d.x + s * off] + off * STEEP || 0); return h; });
    return d.h;
  }
  // The row where the next grain on column x would sit, or -1 for nowhere. Over an open tunnel that is a roof, which needs a neighbour to hold on to.
  // A puddle or food doesn't count as in the way: press() slips the grain in underneath and lifts it, so nothing gets buried.
  seat(x) {
    const { mat, ground, plan } = this.w; let y = Math.max(2, ground[x] - 4); while (y < H - 4 && !SOLID[mat[(y + 1) * W + x]]) y++;
    while (y > 2 && plan[y * W + x]) y--;
    const i = y * W + x, m = mat[i];
    if (m === M.WATER || isFood(m)) {
      let n = 1; while (n < 15 && y - n > 2 && (mat[i - n * W] === M.WATER || isFood(mat[i - n * W]))) n++;
      return n < 15 && mat[i - n * W] === M.AIR && !plan[i - n * W] ? y : -1;
    }
    return (m === M.AIR || m === M.SNOW) && (SOLID[mat[i + W]] || SOLID[mat[i - 1]] || SOLID[mat[i + 1]]) ? y : -1;
  }
  // How many grains column x is short of the layer being built.
  short(x) {
    let top = 0; for (const d of this.doors) { const off = Math.abs(x - d.x); if (off < 2) return 0; top = Math.max(top, this.heights(d)[x < d.x ? 0 : 1] - off * STEEP); }
    const y = this.seat(x); return y < 0 ? 0 : y + 1 - this.bed[x] + top;
  }
  // A low spot on one side of the hill. When the layer is full, the next one is started.
  lowSpot(d, side) {
    const h = this.heights(d), k = side < 0 ? 0 : 1;
    for (let tries = 0; tries < 12; tries++) {
      const low = []; for (let off = 2; off * STEEP < h[k] + 1; off++) { const x = d.x + side * off; if (x > 4 && x < W - 5 && this.short(x) >= 1) low.push(x); }
      if (low.length) { let best = pick(low); for (let n = 0; n < 2; n++) { const x = pick(low); if (this.short(x) > this.short(best)) best = x; } return best; }
      if (h[k] > h[1 - k] + 4) return this.lowSpot(d, -side); // this side is well ahead: take it to the other
      h[k] += .5;
    }
    return -1;
  }
  // Presses a grain onto the top of column x, or of the lowest column nearby. False if something is in the way.
  press(x, m, near = 0) {
    let y = this.seat(x); for (let u = -near; u <= near; u++) { const c = x + u, v = c > 3 && c < W - 4 && !this.doors.some((d) => Math.abs(d.x - c) < 2) ? this.seat(c) : -1; if (v > y) { y = v; x = c; } }
    if (y < 0) return false; const { mat } = this.w; let t = y; while (mat[t * W + x] === M.WATER || isFood(mat[t * W + x])) t--;
    for (; t < y; t++) this.w.swap(t * W + x, (t + 1) * W + x);
    this.w.set(y * W + x, m === M.LOOSE ? M.SOIL : m); this.w.held[y * W + x] = 1; this.w.ground[x] = y; return true;
  }
  // One step along the surface toward column x.
  toward(a, x) {
    const i = a.y * W + a.x, { ground, plan } = this.w; let best = -1, bc = 1e9;
    for (const o of N8) {
      const j = i + o; if (!this.canStep(i, j)) continue; const c = j % W, y = (j / W) | 0;
      const cost = Math.abs(c - x) * 2 + Math.abs(y - ground[c] + 1) * .6 + (j === a.last ? 4 : 0) + (plan[j] && !plan[i] ? 6 : 0) + (plan[j] && y > a.y ? 8 : 0) + rnd() * 1.5;
      if (cost < bc) { bc = cost; best = j; }
    }
    if (best < 0) return false; this.move(a, best); return true;
  }
  newShaft(x) { this.addDoor(x, this.w.ground[x] - 1); const s = { x, y: this.w.ground[x] - 1, side: rnd() < .5 ? 1 : -1, level: 0, top: true, born: this.ants.length }; this.shafts.push(s); return s; }
  // What a chamber at this depth would be most useful for: seeds in the middle, brood deep, idle workers near the top.
  bestUse(level) {
    const pop = this.ants.length, room = [0, 0, 0, 0]; for (const r of this.rooms) if (!r.old) room[r.type] += this.size(r); if (!room[1] || (this.store > this.shelf * .85 && room[1] < room[2] + room[3] + 200)) return 1;
    const need = [0, this.store / (room[1] * .4) * (level < 1 || level > 9 ? .6 : 1.2), this.brood.length * 6 / (room[2] + 30) * (level > 1 ? 1.3 : .5), pop * 4 / (room[3] + 40) * (level < 2 ? 1.4 : .8)];
    return need.indexOf(Math.max(...need));
  }
  get area() { let n = 0; for (const r of this.rooms) if (!r.old) n += this.size(r); return n; }
  get want() { return 90 + this.ants.length * 13 + Math.min(400, this.store); }
  // A nest is never finished: once it is big enough, the ants pack an old, empty chamber with the soil from a new one.
  renew() {
    const w = this.w, old = this.rooms.find((r) => r.old);
    if (old) {
      let left = 0; this.cells(old, (i) => { if (SOLID[w.mat[i]]) w.plan[i] = 0; else left++; });
      if (left > 5) { old.slow = left < (old.left ?? 1e9) ? 0 : (old.slow || 0) + 1; old.left = left; if (old.slow > 90) { old.old = false; old.slow = 0; old.left = 1e9; this.calm = 0; } return; } // no progress for three minutes: keep it after all
      const k = this.rooms.indexOf(old), id = k + 2, { plan } = w; for (let i = 0; i < plan.length; i++) if (plan[i] === id) plan[i] = 1; else if (plan[i] > id) plan[i]--;
      this.rooms.splice(k, 1); this.spent.push({ x: old.sx, y: old.floor - (old.gap ? 1 : 2), side: old.side, level: old.level }); this.calm = 0; return;
    }
    if (w.cold || !this.settled || this.rooms.length < 7 || this.todo > 60 || this.area < this.want * .85 || ++this.calm < 12) return;
    const empty = this.rooms.filter((r) => {
      if (r.type === 0 || r.len < 6 || !this.open(r) || (r.type < 3 && this.rooms.filter((o) => o.type === r.type).length < 3)) return false;
      const id = this.rooms.indexOf(r) + 2; let food = 0; this.cells(r, (i) => { if (isFood(w.mat[i])) food++; }); return food < 6 && !this.brood.some((b) => w.plan[b.y * W + b.x] === id);
    });
    if (!empty.length) return; const r = empty.sort((a, b) => a.floor - b.floor)[(rnd() * Math.min(3, empty.length)) | 0]; // the shallow ones go first, so the nest works its way down
    r.old = true; this.say(`The ants are filling in an old ${ROOMS[r.type].toLowerCase()}.`);
  }
  // How far down the first shaft should lead by now: a nest gets deeper with the biggest colony it has held, and stays deep.
  get depth() { this.most = Math.max(this.most || 0, this.ants.length); return Math.min(SEEN - 20, (this.land[this.shafts[0].x] ?? 112) + 50 + this.most * 1.8); }
  // The nest grows with the colony: about ten grains of chamber floor space for every ant.
  grow() {
    const pop = this.ants.length, w = this.w; const area = this.area, old = this.rooms.some((r) => r.old);
    const reached = (s) => this.f.home[s.y * W + s.x] < FAR; // finish one flight before starting the next
    const end = this.sites.find((at) => at.end && this.f.home[at.y * W + at.x] < FAR); // the chamber a finished gallery was dug for
    if (end) { this.sites.splice(this.sites.indexOf(end), 1); const type = this.bestUse(end.level); if (this.addRoom(type, end) || this.addRoom(type, { ...end, side: -end.side })) { this.say(`The colony is digging a new ${ROOMS[type].toLowerCase()}.`); return; } }
    if (area > this.want && !(old && this.todo < 12 && area < this.want * 2)) return; // while an old chamber is being filled, the soil comes from a new one
    if (!this.sites.length && this.spent.length > 1) this.sites.push(this.spent.shift()); // ground filled in long ago is good to dig again
    // chambers first, wherever the shafts already dug leave room for one: as often as not the deepest spot, so rooms spread all the way down
    for (let near = this.sites.filter(reached).sort((a, b) => b.y - a.y); near.length;) {
      const at = near.splice(pop > 24 && rnd() < .7 ? (rnd() * Math.min(3, near.length)) | 0 : (rnd() * near.length) | 0, 1)[0]; this.sites.splice(this.sites.indexOf(at), 1);
      const type = this.bestUse(at.level); if (this.addRoom(type, at)) { this.say(`The colony is digging a new ${ROOMS[type].toLowerCase()}.`); return; }
    }
    const pits = this.shafts.filter((s) => !s.done && reached(s)), long = this.rooms.filter((r) => !r.full && !r.old && this.open(r)).sort((a, b) => a.len / a.max - b.len / b.max)[0];
    let bends = 0; for (const s of this.shafts) bends += s.level - (s.from || 0); const room = bends < 3 + pop / 8;
    if (pop > 40 && this.shafts.length < Math.min(14, 1 + pop / 26) && this.shafts.filter((s) => !s.done && !reached(s)).length < 1 + pop / 70 && rnd() < .5) { // spread out sideways, and now and then up to a new entrance
      if (this.doors.length < Math.min(5, 1 + pop / 70) && rnd() < .5) {
        let x = 0, high = 0; // the driest spot of a few: a rise in the ground, not a dip
        for (let k = 0; k < 8; k++) { const c = Math.round(pick(this.doors).x + (rnd() < .5 ? -1 : 1) * (62 + rnd() * 60)); if (c < 40 || c > W - 40 || this.doors.some((d) => Math.abs(d.x - c) < 48) || w.mat[(w.ground[c] - 1) * W + c] === M.WATER) continue; const up = (w.ground[c - 28] + w.ground[c + 28]) / 2 - w.ground[c]; if (up > high) { high = up; x = c; } }
        if (!x) return; const web = this.web(), s = this.newShaft(x); if (!this.deepen(s)) return; this.say('The ants are opening another entrance.');
        const p = this.route(s.x, s.y, (i) => web.has(i), false, true); if (p) this.stampPath(p); return; // a gallery joins it to the queen's part of the nest
      }
      if (this.branch()) { this.say('The ants are digging a side gallery.'); return; }
    }
    if (pits.length && room && (!long || rnd() < .55)) {
      const s = pick(pits);
      this.deepen(s);
      return;
    }
    const pantry = this.store > this.shelf * .6 && this.rooms.find((r) => r.type === 1 && !r.full && !r.old && this.open(r));
    if (pantry || long) { this.extend(pantry || long, 7); return; }
    if (pits.length) this.deepen(pick(pits));
  }
  // Cheapest route for a tunnel on a coarse grid, from (x,y) until goal(cell) holds. Bends round stone and water.
  route(...way) { return this.trace(0, ...way) || this.trace(1, ...way); } // well clear of stone if it can be
  trace(graze, x, y, goal, avoidPlan = false, under = false) {
    const S = 3, gw = W / S, gh = Math.floor(H / S), cost = new Float32Array(gw * gh).fill(1e9), from = new Int32Array(gw * gh).fill(-1), done = new Uint8Array(gw * gh), w = this.w, wob = rnd() * 99;
    const s0 = ((y / S) | 0) * gw + ((x / S) | 0), bins = [[s0]]; cost[s0] = 0; let end = -1;
    for (let b = 0; b < bins.length && end < 0; b++) for (let k = 0; bins[b] && k < bins[b].length; k++) {
      const c = bins[b][k]; if (done[c]) continue; done[c] = 1;
      const cx = c % gw, cy = (c / gw) | 0, i = (cy * S + 1) * W + cx * S + 1;
      if (c !== s0 && goal(i)) { end = c; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (nx < 2 || nx > gw - 3 || ny < 1 || ny * S > SEEN - 4 || (under && ny * S < w.ground[nx * S + 1] + 9)) continue; // galleries keep well below the surface
        const n = ny * gw + nx, j = (ny * S + 1) * W + nx * S + 1, m = w.mat[j]; let hard = 0;
        for (const o of [0, 1, -1, W, -W]) if (w.mat[j + o] === M.STONE) hard++;
        if (hard > graze || m === M.STONE || (dx && dy && (w.mat[j - dx] === M.STONE || w.mat[j - dy * W] === M.STONE || w.mat[j - dx - dy * W] === M.STONE || w.mat[j - 2 * dx - dy * W] === M.STONE || w.mat[j - dx - 2 * dy * W] === M.STONE))) continue;
        const e = (1 + noise(nx / 3 + wob, ny / 3) * 3 + (m === M.CLAY ? 2 : m === M.AIR ? -.7 : m === M.SAND || m === M.LOOSE ? 1.5 : m === M.WATER ? 12 : 0) + (avoidPlan && w.plan[j] ? 3 : 0) + (avoidPlan && under && (w.plan[j - 7 * W] || w.plan[j + 7 * W] || w.plan[j - 7] || w.plan[j + 7]) ? 3 : 0)) * (dx && dy ? 1.4 : 1) * (dx === 0 ? 1.25 : 1);
        if (cost[c] + e < cost[n]) { cost[n] = cost[c] + e; from[n] = c; const q = (cost[n] * 2) | 0; (bins[q] ||= []).push(n); }
      }
    }
    if (end < 0) return null;
    const path = []; for (let c = end; c >= 0; c = from[c]) path.push([(c % gw) * S + 1, ((c / gw) | 0) * S + 1]);
    path.reverse(); // round off its corners, except beside stone
    return path.map((p, k) => { const a = path[k - 1], b = path[k + 1]; if (!a || !b) return p; const q = [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4], i = Math.round(q[1]) * W + Math.round(q[0]); return [0, 1, -1, W, -W].some((o) => w.mat[i + o] === M.STONE) ? p : q; });
  }
  stampPath(path, size = 2.24) { // tunnels are three grains wide
    const { plan, mat } = this.w; let [px, py] = path[0];
    for (const [x, y] of path) {
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) * 1.5));
      for (let k = 0; k <= n; k++) { const cx = px + (x - px) * k / n, cy = py + (y - py) * k / n, X = Math.round(cx), Y = Math.round(cy); for (let v = Y - 2; v <= Y + 2; v++) for (let u = X - 2; u <= X + 2; u++) if ((u - cx) ** 2 + (v - cy) ** 2 < size) { const i = v * W + u; if (!plan[i] && mat[i] !== M.STONE && mat[i] !== undefined) plan[i] = 1; } }
      px = x; py = y;
    }
  }
  openDoor(x, y, second = false) {
    const w = this.w, path = this.route(x, y, (i) => w.ground[i % W] > ((i / W) | 0) + 2 && w.mat[i] !== M.WATER, second);
    if (path) this.addDoor(...path[path.length - 1].map(Math.round)); if (path) this.stampPath(path); return !!path;
  }
  // A queen and a few workers on bare ground. Everything below it, they dig.
  found(first, tries = 0) {
    const w = this.w; w.plan.fill(0); this.rooms = []; let x = W >> 1, best = 1e9;
    for (let k = 0; k < 60; k++) {
      const c = Math.round(first ? W / 2 + (rnd() - .5) * 120 : 60 + rnd() * (W - 120)), y = w.ground[c] + 34; let bad = rnd() * 3;
      for (let v = -40; v < 30; v += 3) for (let u = -30; u <= 30; u += 3) { const m = w.mat[(y + v) * W + c + u]; if (m === M.STONE || m === M.WATER) bad++; }
      if (bad < best) { best = bad; x = c; }
    }
    // one winding shaft with a single chamber at its foot, as founding queens dig
    this.shafts = []; this.sites = []; this.spent = []; this.doors = []; if (!this.land.length) this.land = [...w.ground]; const s = this.newShaft(x); s.born = 0; const bend = this.deepen(s), foot = this.deepen(s) || bend; if (!this.addRoom(0, foot, 14)) this.addRoom(0, { ...foot, side: -foot.side }, 14);
    if (!this.rooms.length || (this.rooms[0].len < 13 && tries < 8)) return this.found(first, tries + 1); // too cramped here
    const qy = w.ground[x] - 1;
    this.settled = false; this.queen = { x, y: qy, rx: x, ry: qy, a: 0, ux: 0, uy: -1, wet: 0, mv: 0 };
    for (let k = 0; k < 12; k++) this.addAnt(x + ((rnd() * 7) | 0) - 3, qy);
    this.moved = 0; this.space = 0; this.hunger = 0; this.noQueen = 0; w.findGround(); for (const k in this.f) this.sense(k);
  }
  addAnt(x, y) {
    const a = { id: this.nextId++, x, y, rx: x, ry: y, a: 0, ux: 0, uy: -1, job: 'idle', t: rnd() * 60, mv: 0, lx: 0, ly: 0, dir: rnd() < .5 ? 1 : -1, load: 0, wet: 0, lost: 0, age: 0, life: 560 + rnd() * 420, size: .9 + rnd() * .22, step: rnd() * 9 };
    this.ants.push(a); return a;
  }

  // ---------- scent maps: steps to each kind of place, spread along everything an ant can walk on ----------
  walk(i) {
    const { mat, plan, veg } = this.w; if (!PASS[mat[i]]) return false;
    if (plan[i] || veg[i] || GRIP[mat[i]] || mat[i + W] === M.WATER) return true; // light enough to cross still water
    for (const d of N8) if (GRIP[mat[i + d]]) return true;
    return false;
  }
  inside(i) { const x = i % W; return x > 1 && x < W - 2 && i > W * 2 && i < W * (H - 3); }
  canStep(i, j) { if (!this.inside(j) || !this.walk(j)) return false; const d = j - i; if (d === 1 || d === -1 || d === W || d === -W) return true; const dx = d > 0 ? (d === W + 1 ? 1 : -1) : (d === -W - 1 ? -1 : 1), { mat } = this.w; return !!(PASS[mat[i + dx]] || PASS[mat[i + d - dx]]); }
  roomType(i) { const r = this.rooms[this.w.plan[i] - 2]; return r && !r.old ? r.type : -1; }
  sense(name) {
    const f = this.f[name], q = this.q, { mat, plan, ground } = this.w; let n = 0; f.fill(FAR);
    const add = (i) => { if (f[i]) { f[i] = 0; q[n++] = i; } };
    const roomCells = (type) => { for (const r of this.rooms) if (r.type === type && !r.old) this.cells(r, (i) => { if (PASS[mat[i]]) add(i); }); };
    if (name === 'home') { roomCells(0); if (!n && this.queen) add(this.queen.y * W + this.queen.x); }
    else if (name === 'larder') { // food goes well back from the shaft. A larder that has filled up stays closed until it has emptied a good bit, or carriers would turn back for every free spot
      const spots = (r, rows, fn) => this.cells(r, (i, x) => { if (Math.abs(x - r.sx) > (r.gap ? r.gap + 2 : 6) && i / W > r.floor - rows) fn(i); }), larders = this.rooms.filter((r) => r.type === 1 && !r.old);
      for (const r of larders) { let free = 0, all = 0; spots(r, 3, (i) => { all++; if (mat[i] === M.AIR) free++; }); if (free < 3) r.take = false; else if (r.take === undefined || free > Math.max(8, all * .35)) r.take = true; if (r.take) spots(r, 3, (i) => { if (mat[i] === M.AIR) add(i); }); }
      if (!n) for (const r of larders) spots(r, 5, (i) => { if (mat[i] === M.AIR) add(i); }); // stack higher
      if (!n || !larders.some((r) => this.open(r))) roomCells(0);
    }
    else if (name === 'nursery') { if (this.broodRoom()) roomCells(2); if (!n) roomCells(0); }
    else if (name === 'pile') { for (const p of this.piles || []) for (let x = p - (p % 10); x < p - (p % 10) + 10; x++) for (let y = Math.max(3, ground[x] - 24); y < ground[x]; y++) { const i = y * W + x; if (isFood(mat[i]) && !plan[i] && this.inside(i) && this.crowd(i) < 5) add(i); } }
    else if (name === 'tidy') { if (this.store < this.shelf) for (let i = W * 3; i < W * SEEN; i++) if (plan[i] && isFood(mat[i]) && (plan[i] === 1 || this.roomType(i) > 1 || this.rooms[plan[i] - 2]?.old)) add(i); this.mess = n; } // food that has rolled into the shafts
    else if (name === 'rest') { // open floor, in any room but the queen's if there is one
      this.shareRooms(); for (const r of this.rooms) if (r.type && !r.old && r.room) this.cells(r, (i) => { if (PASS[mat[i]] && this.crowd(i) < 3) add(i); });
      if (!n) for (const r of this.rooms) if (r.type && !r.old) this.cells(r, (i) => { if (PASS[mat[i]] && this.crowd(i) < 3) add(i); });
      if (!n) roomCells(0);
    }
    else if (name === 'deep') { // the leading end of the first shaft
      const face = this.shafts[0]?.face; if (face) for (let y = face[2]; y <= face[3]; y++) for (let x = face[0]; x <= face[1]; x++) { const i = y * W + x; if (plan[i] === 1 && DIG[mat[i]]) for (const d of N8) if (PASS[mat[i + d]] && this.inside(i + d) && this.f.home[i + d] < FAR) add(i + d); }
    }
    else if (name === 'fill') { for (const r of this.rooms) if (r.old) this.cells(r, (i) => { if (PASS[mat[i]]) add(i); }); }
    else if (name === 'stray') { for (const b of this.brood) if (!b.held && this.roomType(b.y * W + b.x) !== this.broodRoom()) add(b.y * W + b.x); this.strays = n; }
    else if (name === 'out') { for (let x = 3; x < W - 3; x++) { const i = (ground[x] - 1) * W + x; if (i > W * 2 && PASS[mat[i]] && !plan[i]) add(i); } }
    else { this.todo = 0; const busy = [], sealed = this.queen && this.f.out[this.queen.y * W + this.queen.x] === FAR; for (let i = W * 3; i < W * SEEN; i++) if (plan[i] && DIG[mat[i]] && !(sealed && plan[i] > 1)) { this.todo++; for (const d of N8) if (PASS[mat[i + d]] && this.inside(i + d) && this.f.home[i + d] < FAR) (this.crowd(i + d) < 8 ? add(i + d) : busy.push(i + d)); } this.faces = n + busy.length; if (!n) busy.forEach(add); } // crowded faces are left to the ants already there
    for (let h = 0; h < n; h++) { const i = q[h], d = f[i] + 1; for (const o of N8) { const j = i + o; if (f[j] > d && this.canStep(i, j)) { f[j] = d; q[n++] = j; } } }
  }
  // How many resting ants each room has, and its fair share of them by the space it has left.
  shareRooms() {
    let all = 0, idle = 0; for (const r of this.rooms) { r.n = 0; r.free = 0; if (r.type && !r.old) this.cells(r, (i) => { if (this.w.mat[i] === M.AIR) r.free++; }); if (r.type === 3) r.free *= 1.6; all += r.free; }
    for (const a of this.ants) if (a.job === 'idle') { idle++; const r = this.rooms[this.w.plan[a.y * W + a.x] - 2]; if (r) r.n++; }
    for (const r of this.rooms) { r.share = 2 + idle * 1.25 * r.free / (all || 1); r.room = r.n < r.share * (r.room === false ? .75 : 1); } // once full, a room stays closed until a good few have left
  }
  broodRoom() { return this.rooms.some((r) => r.type === 2 && !r.old && this.open(r)) ? 2 : 0; }

  // ---------- every tick ----------
  step() {
    const t = this.w.tick, names = ['home', 'larder', 'nursery', 'dig', 'out', 'stray', 'rest', 'pile', 'tidy', 'fill', 'deep'];
    if (t % 4 === 0) this.sense(names[(t / 4) % names.length]);
    if (t % 30 === 0) this.manage();
    if (t % 8 === 0) { this.occ.fill(0); for (const a of this.ants) this.occ[a.y * W + a.x]++; }
    for (const b of this.brood) if (!b.held) this.settle(b);
    for (const a of this.ants) this.act(a);
    if (this.queen) this.actQueen(this.queen);
    if (this.ants.some((a) => a.dead)) this.ants = this.ants.filter((a) => { if (a.dead && a.held) a.held.held = false; return !a.dead; });
  }
  settle(b) {
    const { mat } = this.w, i = b.y * W + b.x;
    if (mat[i] === M.WATER) { b.wet++; if (mat[i - W] === M.WATER) b.y--; } else if (b.wet) b.wet--;
    if (mat[i] === M.AIR && mat[i + W] === M.AIR && b.y < H - 4) b.y++;
  }
  manage() {
    const w = this.w, pop = this.ants.length; let store = 0;
    for (let i = 0; i < w.mat.length; i++) if (w.plan[i] && isFood(w.mat[i])) store++; // anywhere in the nest counts: seeds roll down shafts
    this.store = store; this.shelf = 0; for (const r of this.rooms) if (r.type === 1 && !r.old && this.open(r)) this.shelf += Math.max(0, r.len - 4) * 3; // room to stack food
    // a cluster of food can be smelled from a long way off; single seeds can't
    this.piles = []; const door = (this.queen || this.royal).x;
    for (let b = 0; b < W; b += 10) if (Math.abs(b + 5 - door) < 230) { let n = 0, at = 0; for (let x = b; x < b + 10; x++) for (let y = Math.max(2, w.ground[x] - 24); y < w.ground[x]; y++) { const i = y * W + x; if (isFood(w.mat[i]) && !w.plan[i]) { n++; at = x; } } if (n >= 4) this.piles.push(at); }
    // meals
    this.eaten += (pop + this.brood.length * .4) / MEAL * (w.cold ? .4 : 1);
    while (this.eaten >= 1) { this.eaten--; if (this.takeFood()) this.hunger = Math.max(0, this.hunger - 4); else this.hunger += 1.5; }
    if (this.hunger > 40 && pop && rnd() < .5) { pick(this.ants).dead = true; if (!this.starving) this.say('The larder is empty and ants are starving.'); this.starving = true; } else if (this.hunger < 5) this.starving = false;
    // eggs
    for (const b of this.brood) { if (!b.held && !w.cold || b.age > 30) b.age++; if (b.age > BROOD_TIME && !b.held) { b.done = true; this.addAnt(b.x, b.y); } if (b.wet > 700 || SOLID[w.mat[b.y * W + b.x]] && (b.buried = (b.buried || 0) + 1) > 40) b.done = true; }
    this.brood = this.brood.filter((b) => !b.done);
    const q = this.queen;
    // every egg costs a meal, and a full larder means a much bigger family
    if (q && !w.cold && --this.layT < 0 && pop + this.brood.length < CAP && store > 4 + pop * .1 && this.roomType(q.y * W + q.x) === 0) { this.takeFood(); this.layT = store > 25 + pop * .35 ? 1 : store > 12 + pop * .2 ? 3 : 8; this.brood.push({ x: q.x, y: q.y, age: 0, wet: 0, held: false }); }
    if (!q && ++this.noQueen > 45) { this.say('A new queen has landed and is starting a nest.'); this.brood = []; this.found(false); return; }
    // keep the plan possible, connected and big enough
    for (let i = 0; i < w.plan.length; i++) if (w.plan[i] && w.mat[i] === M.STONE) w.plan[i] = 0;
    if (!this.settled && q && this.roomType(q.y * W + q.x) === 0) { this.settled = true; this.say('The queen is home. Her workers can start looking for food.'); }
    this.tendDoors();
    if (!q || w.tick % 60) return;
    const home = this.royal, o = this.f.out[q.y * W + q.x];
    if (o === FAR) {
      if ((this.cut += this.moved > (this.was || 0) ? .1 : 1) > 7) {
        this.cut = -8; for (let i = 0; i < w.plan.length; i++) if (w.plan[i] === 1 && DIG[w.mat[i]]) w.plan[i] = 0; // give up on tunnels that have filled in
        if (this.openDoor(q.x, q.y) && !this.sealed) { this.sealed = true; this.say('Cut off from the surface. The ants are digging a new way out.'); }
      }
    } else { this.cut = 0; if (this.sealed) { this.sealed = false; this.say('The ants have dug their way back to daylight.'); } }
    for (const r of this.rooms) {
      if (r.old || this.open(r)) r.cut = 0; else if ((r.cut = (r.cut || 0) + (this.moved > (this.was || 0) ? .2 : 1)) > 20) {
        r.cut = -10; const id = this.rooms.indexOf(r) + 2; if (this.linked(r)) continue; // already on its way
        const p = this.route(home.x, home.y, (i) => w.plan[i] === id, false, true) || this.route(home.x, home.y, (i) => w.plan[i] === id); if (p) this.stampPath(p);
      }
    }
    this.was = this.moved;
    const main = this.shafts[0]; if (this.settled && pop > 24 && !main.done && main.y < this.depth && this.f.home[main.y * W + main.x] < FAR) this.deepen(main); // the first shaft leads the way down, well ahead of the rest
    this.renew(); if (this.todo < 40 + pop * 1.8 && this.settled) this.grow();
    // once there is a deeper chamber ready, the queen moves down to it
    const deep = this.rooms.find((r) => r.type > 1 && !r.old && r.level >= home.level + 2 && r.level < 12 && r.len > 9 && this.open(r));
    if (deep && this.todo < 60) { home.type = 2; deep.type = 0; this.say('The queen is moving to a deeper chamber.'); }
  }
  // Every planned cell, dug or not, that joins up with the queen's chamber underground.
  web() {
    const { plan, mat } = this.w, home = this.royal, q = [home.y * W + home.x], seen = new Set(q);
    for (const i of q) for (const o of [1, -1, W, -W]) { const j = i + o; if (plan[j] && mat[j] !== M.STONE && !seen.has(j)) { seen.add(j); q.push(j); } }
    return seen;
  }
  linked(r, web = this.web()) { let yes = false; this.cells(r, (i) => { if (web.has(i)) yes = true; }); return yes; }
  takeFood() {
    const { plan, mat } = this.w, n = mat.length, from = (rnd() * n) | 0;
    for (let k = 0; k < n; k++) { const i = (from + k) % n; if (plan[i] && isFood(mat[i])) { mat[i] = M.AIR; return true; } }
    return false;
  }
  body(a) { // shared by workers and queen: falling, swimming, being buried. True if it used up the tick
    const { mat } = this.w, i = a.y * W + a.x, m = mat[i];
    if (m === M.WATER) {
      a.wet++; if (this.w.tick % 5) return true;
      if (mat[i - W] === M.WATER || PASS[mat[i - W]]) { a.y--; return true; }
      const d = rnd() < .7 ? a.dir || 1 : -(a.dir || 1), j = i + d; if (this.inside(j) && !SOLID[mat[j]]) a.x += d; else a.dir = -(a.dir || 1);
      return true;
    }
    if (a.wet) a.wet = Math.max(0, a.wet - 2);
    if (SOLID[m]) {
      for (const d of [-W, -1, 1, W, -W - 1, -W + 1]) if (PASS[mat[i + d]] && this.inside(i + d)) { a.x = (i + d) % W; a.y = ((i + d) / W) | 0; return true; }
      a.t = 0; a.buried = (a.buried || 0) + 1; if (a.buried < 25) return true; a.buried = 0; // wriggle up between the grains
      const s = [-W, -W - 1, -W + 1][(rnd() * 3) | 0]; if (mat[i + s] !== M.STONE && this.inside(i + s)) { a.x = (i + s) % W; a.y = ((i + s) / W) | 0; } else { a.x += rnd() < .5 ? 1 : -1; a.x = Math.min(W - 3, Math.max(2, a.x)); }
      return true;
    }
    if (!this.walk(i)) { if (a.y < H - 5) a.y++; return true; }
    return false;
  }
  actQueen(q) {
    if (q.wet > TPS * 45) { this.queen = null; this.say('The queen has drowned.'); return; }
    if (this.body(q)) return;
    if (++q.mv < 9) return; q.mv = 0;
    const i = q.y * W + q.x, { mat } = this.w;
    if (this.roomType(i) !== 0) this.follow(q, this.f.home);
    else if (PASS[mat[i + W]] && this.canStep(i, i + W)) q.y++; // rest on the floor
    else { const mid = (this.royal.x0 + this.royal.x1) >> 1, off = Math.abs(mid - q.x) > 4; if (rnd() > (off ? .3 : .02)) return; const d = off ? Math.sign(mid - q.x) : rnd() < .5 ? 1 : -1; // well inside, away from the door
      if (this.canStep(i, i + d) && this.roomType(i + d) === 0) { q.x += d; q.lx = d; } }
  }
  move(a, j) { const i = a.y * W + a.x; const nx = j % W, ny = (j / W) | 0; a.lx = nx - a.x; a.ly = ny - a.y; if (a.lx) a.dir = a.lx; a.x = nx; a.y = ny; a.last = i; }
  // One step downhill on a scent map. 0: arrived, 1: moving, 2: no way there
  follow(a, f) {
    const i = a.y * W + a.x, d = f[i]; if (d === 0) return 0;
    let best = -1, bd = d === FAR ? FAR : d + 1, n = 0;
    for (const o of N8) { const j = i + o; if (f[j] < bd && this.canStep(i, j)) { bd = f[j]; best = j; n = 1; } else if (f[j] === bd && bd < FAR && this.canStep(i, j) && rnd() < 1 / ++n) best = j; }
    if (best < 0) return 2; this.move(a, best); return 1;
  }
  roam(a, seek) {
    const { plan, veg, scent } = this.w, i = a.y * W + a.x, home = this.f.home; let sum = 0, best = -1;
    for (const o of N8) {
      const j = i + o; if (!this.canStep(i, j)) continue;
      const x = j % W, dx = x - a.x, dy = ((j / W) | 0) - a.y, dot = dx * a.lx + dy * a.ly; let k = dot > 0 ? 4 : dot < 0 ? .12 : 1;
      if (dx === a.dir) k *= seek ? 2.6 : 1.6; if (j === a.last) k *= .05;
      if (seek) { if (a.mem && a.job === 'forage' && dx * (a.mem - a.x) > 0) k *= 3; if (plan[j]) k *= a.job === 'dump' ? .01 : .04; if (veg[j]) k *= .35; if (a.job !== 'dump' && scent[j] > .05 && home[j] < FAR && home[j] > home[i]) k += 30 * Math.min(1, scent[j]); }
      sum += k; if (rnd() * sum < k) best = j;
    }
    if (best < 0) return false; this.move(a, best); return true;
  }
  nearFood(a) {
    const { mat } = this.w; let best = 99, at = -1;
    for (let y = -6; y <= 6; y++) for (let x = -7; x <= 7; x++) { const i = (a.y + y) * W + a.x + x, d = Math.max(Math.abs(x), Math.abs(y)); if (d < best && isFood(mat[i]) && this.inside(i) && !this.w.plan[i]) { best = d; at = i; } }
    return at;
  }
  choose(a) {
    if (this.f.home[a.y * W + a.x] === FAR) return 'home';
    if (!this.settled) return this.f.dig[a.y * W + a.x] < FAR ? 'dig' : 'idle'; // founders dig a home before anything else
    const w = this.w, pop = this.ants.length, busy = (j) => this.ants.reduce((n, b) => n + (b.job === j), 0), near = (j) => this.ants.reduce((n, b) => n + (b.job === j && !b.deep), 0), i = a.y * W + a.x;
    const space = this.store < this.shelf + 40 + pop * .15; // somewhere left to put food
    if (this.strays && this.f.stray[i] < FAR && busy('fetch') < this.strays + 1) return 'fetch';
    if (this.mess && this.f.tidy[i] < FAR && busy('tidy') < 2 + this.mess * .2) return 'tidy';
    if (this.piles?.length && !w.cold && w.rain < .7 && this.f.out[i] < FAR && this.store < 40 + pop * 1.2 && space && busy('forage') + busy('haul') < pop * .5) return 'forage';
    if (this.todo && this.f.dig[i] < FAR && this.f.out[i] === FAR && busy('dig') < 6 + pop * .2) return 'dig'; // shut in: getting out comes before anything, even in winter
    // a hungry colony looks for food whenever the weather is good, and digs at night and in the rain
    const fair = !w.cold && w.rain < .55 && w.sun > .12, want = this.store < pop * .9 ? .65 : .4;
    const out = fair && space && this.f.out[i] < FAR && busy('forage') + busy('haul') < pop * want;
    if (out && this.store < pop * .9) return 'forage';
    if (this.todo && this.f.dig[i] < FAR && near('dig') + near('dump') * .5 < Math.min(pop * (w.cold ? .2 : .45), 4 + this.todo * .4, 8 + this.faces * 1.2)) return 'dig';
    if (out) return 'forage';
    return 'idle';
  }
  act(a) {
    const w = this.w, { mat } = w; a.age += 1 / TPS;
    if (a.age > a.life || a.wet > TPS * 14) { a.dead = true; this.spill(a); return; }
    if (this.body(a)) return;
    if (--a.mv > 0) return; const i = a.y * W + a.x, pace = (a.load || a.held ? 2 : 1.5) + (w.cold ? 1.5 : 0) - (w.plan[i] === 1 ? .35 : 0); a.mv += pace; a.t -= pace; // quickest along the tunnels
    let r = 1;
    switch (a.job) {
      case 'idle': // of those who go digging, a small crew leads the way down and the rest dig wherever is nearest
        if (a.t < 0) { a.job = this.choose(a); a.t = a.job === 'idle' ? 60 + rnd() * 160 : 0; a.n = 0; a.up = false; a.want = -1; if (a.job === 'forage') a.t = TPS * 90; if (a.job === 'dig') a.deep = this.f.deep[i] < FAR && this.ants.reduce((n, b) => n + (b.deep && (b.job === 'dig' || b.job === 'dump') ? 1 : 0), 0) < 5 + this.ants.length * .09; const at = this.rooms[w.plan[i] - 2]; a.shift = a.job === 'idle' && at?.n > at?.share * 1.3 && rnd() < 1 - at.share / at.n; break; }
        if (a.shift && this.f.rest[i] < 2) a.shift = false; // found a room with more space
{
          const at = this.rooms[w.plan[i] - 2];
          if (a.shift || !at?.type || at.old) { if (rnd() < .1 || !(r = this.follow(a, this.f.rest))) { this.roam(a, false); r = 1; } }
          else if (rnd() < .4 && (this.crowd(i) > 3 || Math.abs(a.x - at.sx) < (at.gap || 3) + 5)) { // move up, and leave the doorway free for the next one
            const d = rnd() < .8 ? at.side : -at.side, j = [d, d + W, d - W, W, -W].map((o) => i + o).filter((j) => w.plan[j] === w.plan[i] && this.canStep(i, j)); if (j.length) this.move(a, j[(rnd() ** 2 * j.length) | 0]);
          } else if (rnd() < .06) this.roam(a, false);
        }
        break;
      case 'dig': {
        const reach = (j) => w.plan[j] && DIG[mat[j]], busy = a.want > 0 && reach(a.want) && Math.abs(a.want % W - a.x) < 2 && Math.abs(((a.want / W) | 0) - a.y) < 2; // finish a grain once started
        if (a.deep && this.f.deep[i] === FAR) a.deep = false; if (busy) r = 1; else r = this.follow(a, a.deep ? this.f.deep : this.f.dig); if (r && !busy) { if (r === 2) { a.job = 'idle'; a.t = 20; r = 1; } break; }
        const at = N8.map((d) => i + d).filter(reach); if (!at.length) { if ((a.miss = (a.miss || 0) + 1) > 6) { a.job = 'idle'; a.t = 0; } else this.roam(a, false); break; }
        const j = at.find((k) => k === a.want) ?? pick(at); a.want = j; a.miss = 0; // progress carries over if a nestmate takes the grain first
         a.lx = Math.sign((j % W) - a.x); a.work = 6;
        if ((a.n += pace * (this.settled ? 1 : 2)) >= DIG[mat[j]]) {
          a.load = mat[j] === M.CLAY || mat[j] === M.SOIL ? M.LOOSE : mat[j]; mat[j] = M.AIR; this.moved++; a.extra = 0;
          for (const d of N8) if (w.plan[j + d] && mat[j + d] === M.SOIL && a.load === M.LOOSE) { mat[j + d] = M.AIR; this.moved++; if (++a.extra > 4) break; }
          a.job = 'dump'; a.n = 0; a.up = false; a.t = TPS * 90; a.fill = rnd() < .95;
          for (const d of N8) if (!w.plan[j + d] && (mat[j + d] === M.SAND || mat[j + d] === M.LOOSE)) mat[j + d] = M.SOIL; // walls are pressed firm
        } break;
      }
      case 'dump':
        if (!a.up && a.fill && a.load !== M.WATER && this.f.fill[i] < FAR && a.t > 0) { // pack an old chamber, from its far end back toward the door
          const room = this.rooms[w.plan[i] - 2]; if (!room?.old) { r = this.follow(a, this.f.fill); if (r === 1) break; a.fill = false; r = 1; break; }
          const back = [W, room.side + W, room.side, room.side - W].map((d) => i + d).find((j) => w.plan[j] === w.plan[i] && this.canStep(i, j));
          if (back !== undefined) { this.move(a, back); break; }
          if (mat[i] !== M.AIR) { this.roam(a, false); break; }
          w.set(i, a.load === M.LOOSE ? M.SOIL : a.load); w.held[i] = 1; w.plan[i] = 0; this.filled = (this.filled || 0) + 1; if (a.extra > 0) a.extra--; else { a.load = 0; a.job = 'idle'; a.t = 0; }
          break;
        }
        if (!a.up && this.f.out[i] === FAR) { // shut in: heap the soil in a chamber for now, and carry it out later
          if (a.load === M.WATER) { a.load = a.extra = 0; a.job = 'idle'; a.t = 0; break; } // drunk, or left to soak away
          if (a.t < 0) { this.spill(a); a.job = 'idle'; break; }
          const room = this.rooms[w.plan[i] - 2];
          if (room && (room.type || this.rooms.length === 1)) { // pack it firm against the far wall, working back toward the door
            const back = [W, room.side + W, room.side, room.side - W].map((d) => i + d).find((j) => w.plan[j] === w.plan[i] && this.canStep(i, j));
            if (back !== undefined) this.move(a, back);
            else if (mat[i] === M.AIR) { w.set(i, a.load === M.LOOSE ? M.SOIL : a.load); w.held[i] = 1; if (a.extra > 0) a.extra--; else { a.load = 0; a.job = 'idle'; a.t = 0; } }
            else this.roam(a, false);
          }
          else if (a.load === M.LOOSE && ++a.n > 50) { this.tamped += 1 + (a.extra || 0); a.load = a.extra = 0; a.job = 'idle'; a.t = 0; } // nowhere to put it: tamp it into the walls, to be carried out once there is a way
          else if (!(r = this.follow(a, this.f.rest)) || r === 2) { this.roam(a, false); r = 1; }
          break;
        }
        if (!a.up) { r = this.follow(a, this.f.out); if (r === 0) { a.up = true; a.n = 0; a.goal = -1; if (this.tamped && a.load === M.LOOSE) { const n = Math.min(this.tamped, Math.max(0, 6 - a.extra)); a.extra += n; this.tamped -= n; } const d = this.nearDoor(a.x); if (!d || Math.abs(d.x - a.x) > 12) this.spotDoor(a.x, a.y); r = 1; } break; }
        {
          const d = this.nearDoor(a.x), over = d && a.goal > 0 && (a.goal - d.x) * (a.x - d.x) <= 0 && a.y < w.ground[a.x < d.x ? d.x - 2 : d.x + 2] + 3; // crossing the top to the other side
          if (w.plan[i] && !over && this.f.out[i] > 0 && this.f.out[i] < FAR) { this.follow(a, this.f.out); break; } // slipped back in: climb out again
          const side = d && a.x < d.x ? -1 : 1;
          if (d && a.load === M.WATER) { if (!(a.goal > 0)) a.goal = Math.min(W - 6, Math.max(5, Math.round(d.x + side * (this.heights(d)[side < 0 ? 0 : 1] / STEEP + 3)))); } // tipped out at the foot
          else if (d && (!(a.goal > 0) || this.short(a.goal) < 1 || a.n % 60 === 59)) a.goal = this.lowSpot(d, side);
          const there = a.goal > 0 && Math.abs(a.x - a.goal) < 2, late = a.n++ > 300 && !w.plan[i];
          if (there || late) {
            let done; if (a.load === M.WATER) { done = mat[i] === M.AIR && !w.plan[i]; if (done) w.set(i, M.WATER, 255); } else done = late ? this.press(a.x, a.load, 9) : this.press(a.goal, a.load);
            if (done) { if (a.extra > 0) a.extra--; else { a.load = 0; a.job = 'idle'; a.t = 0; } } if (a.load !== M.WATER) a.goal = -1; if (done) break;
          }
          if (a.goal > 0 && a.n % 40 < 34) this.toward(a, a.goal); else this.roam(a, true);
        }
        break;
      case 'forage': {
        if (a.t < 0 || w.rain > .7) { a.job = 'home'; break; }
        if (!a.up) { r = this.follow(a, this.f.out); if (r === 0) { a.up = true; r = 1; a.t = TPS * (35 + rnd() * 50); a.smell = rnd() < .85; if (a.mem) a.dir = Math.sign(a.mem - a.x) || a.dir; else if (rnd() < .5) a.dir = -a.dir; a.lx = a.dir; } break; }
        if (a.smell && this.f.pile[i] < FAR && this.f.pile[i] > 1 && this.follow(a, this.f.pile) === 1) break;
        const at = this.nearFood(a); if (a.mem && Math.abs(a.mem - a.x) < 4) a.mem = 0;
        if (at >= 0) {
          const dx = (at % W) - a.x, dy = ((at / W) | 0) - a.y;
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) { a.load = mat[at]; mat[at] = M.AIR; a.extra = 0;
            for (let v = -3; v <= 3; v++) for (let u = -4; u <= 4; u++) { const j = at + v * W + u; if (a.extra < 2 && mat[j] === a.load && !w.plan[j] && this.inside(j)) { mat[j] = M.AIR; a.extra++; } } // gathers up what lies close by
            a.mem = at % W; a.job = 'haul'; a.n = 0; a.rich = 1; break; }
          const go = N8.map((d) => i + d).filter((j) => this.canStep(i, j) && j !== a.last).sort((p, q) => Math.hypot(at % W - p % W, ((at / W) | 0) - ((p / W) | 0)) - Math.hypot(at % W - q % W, ((at / W) | 0) - ((q / W) | 0)));
          if (go.length && rnd() < .85) { this.move(a, go[0]); break; }
        }
        this.roam(a, true); break;
      }
      case 'tidy': {
        r = this.follow(a, this.f.tidy); if (r === 2) { a.job = 'idle'; a.t = 20; r = 1; } if (r) break;
        const at = [0, ...N8].map((d) => i + d).find((j) => isFood(mat[j]) && w.plan[j] && (w.plan[j] === 1 || this.roomType(j) > 1)); if (at === undefined) { a.job = 'idle'; a.t = 0; break; }
        a.load = mat[at]; mat[at] = M.AIR; a.extra = 0; for (const d of N8) if (a.extra < 2 && mat[at + d] === a.load && w.plan[at + d] === 1) { mat[at + d] = M.AIR; a.extra++; }
        a.job = 'haul'; a.n = 0; a.rich = 0; break;
      }
      case 'haul':
        r = this.follow(a, this.f.larder); if (r === 2 && this.f.home[i] < FAR && (a.stuck = (a.stuck || 0) + 1) < 150) { r = 1; break; } // a puddle in the way, most likely: wait for it to move
        if (r === 1) a.stuck = 0; if (r === 2 && this.f.home[i] < FAR && mat[i] === M.AIR) { this.spill(a); a.job = 'idle'; a.t = 20; r = 1; break; } // nowhere to store it
        if (!w.plan[i]) { w.scent[i] = Math.min(1, w.scent[i] + .35 * a.rich); a.rich *= .997; }
        if (r === 0) { if (mat[i] === M.AIR) { mat[i] = a.load; w.held[i] = 1; if (a.extra > 0) { a.extra--; this.roam(a, false); } else { a.load = 0; a.job = 'idle'; a.t = 10; } } else if (++a.n > 60) { this.spill(a); a.job = 'idle'; a.t = 0; } else this.roam(a, false); } break; // larder full: leave it nearby
      case 'fetch': {
        if (a.held) { a.held.x = a.x; a.held.y = a.y; r = this.follow(a, this.f.nursery); if (r === 0) { a.held.held = false; a.held = null; a.job = 'idle'; a.t = 40; } break; }
        const b = this.brood.find((b) => !b.held && Math.abs(b.x - a.x) < 2 && Math.abs(b.y - a.y) < 2 && this.roomType(b.y * W + b.x) !== this.broodRoom());
        if (b) { b.held = true; a.held = b; break; }
        r = this.follow(a, this.f.stray); if (r !== 1) { a.job = 'idle'; a.t = 10; r = 1; } break;
      }
      case 'home': r = this.follow(a, this.f.home); if (r === 0 || (w.plan[i] && r === 1 && rnd() < .1)) { a.job = 'idle'; a.t = 30; r = 1; } break;
    }
    // shut out or shut in: wander, then start scratching a way toward the queen
    if (r === 2) {
      const q = this.queen || this.royal;
      if (++a.lost > 30 && rnd() < .25) {
        const dx = Math.sign(q.x - a.x), dy = Math.sign(q.y - a.y), j = i + (Math.abs(q.x - a.x) > rnd() * (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)) ? dx : dy * W);
        if (this.inside(j) && SOLID[mat[j]] && mat[j] !== M.STONE && mat[i] === M.AIR && (a.y > w.ground[a.x] || Math.abs(q.x - a.x) < 14)) { w.swap(i, j); a.x = j % W; a.y = (j / W) | 0; a.work = 6; } // passes the grain back behind it
        else this.roam(a, false);
      } else { if (a.y < w.ground[a.x] && Math.abs(q.x - a.x) > 6) { a.dir = Math.sign(q.x - a.x); if (a.lx !== a.dir) { a.lx = a.dir; a.last = -1; } } this.roam(a, false); }
    } else if (r === 1) a.lost = 0;
  }
  crowd(i) { const o = this.occ; let n = 0; for (let y = -2; y <= 2; y += 1) for (let x = -3; x <= 3; x++) n += o[i + y * W + x]; return n; }
  // Whatever a dying ant was carrying is left where it fell, in the nearest gaps.
  spill(a) {
    let n = a.load ? 1 + (a.extra || 0) : 0; const { w } = this;
    for (let r = 0; n && r < 40; r++) for (let y = -r; n && y <= r; y++) for (let x = -r; n && x <= r; x++) { if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue; const X = a.x + x, Y = a.y + y; if (X > 1 && X < W - 2 && Y > 1 && Y < H - 3 && w.mat[Y * W + X] === M.AIR) { w.set(Y * W + X, a.load); n--; } }
    a.load = a.extra = 0;
  }
  describe(a) {
    const load = ['', 'soil', 'soil', 'sand', 'clay', 'stone', 'a pebble', 'a drop of water', 'snow', 'a seed', 'sugar'][a.load];
    if (a.wet > 20) return 'Struggling in the water'; if (a.lost > 30) return 'Cut off, trying to dig home';
    return { idle: 'Resting in the nest', dig: a.work ? 'Digging' : 'Heading to a dig', dump: !a.up && a.fill && a.load !== M.WATER && this.rooms.some((r) => r.old) ? `Filling an old chamber with ${load}` : `Carrying ${load} outside`, forage: a.up ? 'Searching for food' : 'Leaving to find food', haul: `Bringing ${load} home`, fetch: a.held ? 'Carrying brood to the nursery' : 'Going to fetch brood', home: 'Heading home', tidy: 'Clearing spilled food from the tunnels' }[a.job];
  }
}

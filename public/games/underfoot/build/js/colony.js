// The ants. They share scent maps; everything else is each ant deciding for itself. Nobody has a plan of the nest.
import { W, H, SEEN, TPS, M, SOLID, PASS, GRIP, DIG, rnd, pick, noise } from './world.js';
const N8 = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], FAR = 65535, CAP = 320, STEEP = .55, RAD = Math.PI / 180; // slope of an ant hill
const isFood = (m) => m === M.SEED || m === M.SUGAR;
export const ROOMS = ['Queen’s chamber', 'Larder', 'Nursery', 'Resting hall'];
const BROOD_TIME = 75, MEAL = 480;

export class Colony {
  constructor(world, life) {
    this.w = world; this.life = life; this.ants = []; this.brood = []; this.rooms = []; this.heads = []; this.spots = []; this.corners = []; this.aimed = []; this.aim = new Uint8Array(W * H); this.fresh = [0, 0]; this.turned = 0; this.series = 1; this.calm = 0; this.tamped = 0; this.pockets = []; this.doors = []; this.land = []; this.queen = null; this.news = []; this.nextId = 1;
    this.store = 0; this.hunger = 0; this.eaten = 0; this.layT = 0; this.cut = 0; this.noQueen = 0; this.moved = 0; this.space = 0; this.todo = 0;
    this.occ = new Uint8Array(W * H); this.f = {}; for (const k of ['home', 'larder', 'nursery', 'dig', 'out', 'stray', 'rest', 'pile', 'tidy', 'fill', 'deep']) this.f[k] = new Uint16Array(W * H).fill(FAR);
    this.q = new Int32Array(W * H);
  }
  say(t) { this.news.push(t); }

  // ---------- digging ----------
  // How the nest takes shape. `plan` marks what has been dug: 1 is tunnel, k + 2 is chamber k. `aim` marks the few grains at each
  // working face that ants can reach next. Tunnels and chambers grow from there by rules measured in real nests; see README.md.
  get royal() { return this.rooms.find((r) => r.type === 0) || this.rooms[0] || { x: this.doors[0].x, y: this.doors[0].y, x0: this.doors[0].x, x1: this.doors[0].x, level: 0 }; }
  open(r) { return this.f.home[r.y * W + r.x] < FAR; }
  cells(r, fn) { const id = this.rooms.indexOf(r) + 2, { plan } = this.w; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) { const i = y * W + x; if (plan[i] === id) fn(i, x); } }
  size(r) { if (r.size === undefined) { let n = 0; this.cells(r, () => n++); r.size = n; } return r.size; }
  under(x, y) { return y - (this.land[Math.round(x)] ?? 112); } // depth below the original ground
  reach(i) { return (this.plan[i] || this.aim[i]) && DIG[this.w.mat[i]]; }
  get plan() { return this.w.plan; }
  // A grain has been taken: that cell now belongs to the nest, and the face moves on.
  dug(i) {
    const id = this.aim[i], x = i % W, y = (i / W) | 0; if (!id) return; this.aim[i] = 0; if (!this.w.plan[i]) this.w.plan[i] = id;
    if (id === 1) { this.fresh[0]++; for (const h of this.heads) if (Math.abs(h.x - x) < 5 && Math.abs(h.y - y) < 5) this.face(h); }
    else { this.fresh[1]++; const r = this.rooms[id - 2]; if (r) { r.size = undefined; if (--r.due < 1) this.wall(r); } }
  }
  // Every grain in reach, all over the nest.
  faces() { for (const i of this.aimed) this.aim[i] = 0; this.aimed = []; for (const h of this.heads) this.face(h); for (const r of this.rooms) this.wall(r); }
  // The end of a tunnel: the grains just ahead, across one body length. When they are all out, the end moves on.
  face(h) {
    const { plan, mat } = this.w; if (h.done || !h.on) return;
    for (let go = 0; go < 6; go++) {
      const cx = h.x + Math.cos(h.a), cy = h.y + Math.sin(h.a); let n = 0;
      for (const k of h.left > 2 ? [0, 1.6] : [0]) { // about a pellet's worth of grains, loosened at once
        const mx = cx + Math.cos(h.a) * k, my = cy + Math.sin(h.a) * k, X = Math.round(mx), Y = Math.round(my);
        for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if ((X + u - mx) ** 2 + (Y + v - my) ** 2 < 2.4) { const i = (Y + v) * W + X + u; if (plan[i] || mat[i] === M.STONE) continue; if (DIG[mat[i]]) { if (!this.aim[i]) this.aimed.push(i); this.aim[i] = 1; if (!k) n++; } else plan[i] = 1; }
      }
      if (n) return;
      h.x = cx; h.y = cy; if (h.y > SEEN - 16) h.done = true; else if (--h.left <= 0 || this.block(h, h.a, 5) > 2) this.bend(h, h.left > 0);
      if (h.done) return;
    }
  }
  // What an ant at the end of a tunnel would run into this way: stone, another part of the nest, or the open air.
  block(h, a, far) {
    const { plan, mat, ground } = this.w, c = Math.cos(a), s = Math.sin(a); let bad = 0;
    for (let k = 3; k <= far; k++) for (let v = -2; v <= 2; v++) {
      const x = Math.round(h.x + c * k - s * v), y = Math.round(h.y + s * k + c * v), i = y * W + x, near = k < 8 ? 1 : .4;
      if (x < 14 || x > W - 15 || y > SEEN - 10 || y < 4) bad += near; else if (mat[i] === M.STONE) bad += near; else if (k > 4 && plan[i]) bad += near * 1.5; else if (!h.top && y < ground[x] + 8) bad += near;
    }
    if (far > 10) for (let k = 9; k < 26; k += 4) for (const v of [-10, -6, 6, 10]) { const i = Math.round(h.y + s * k + c * v) * W + Math.round(h.x + c * k - s * v); if (plan[i]) bad += .5; } // and don't run alongside one another
    return bad;
  }
  // How steeply a tunnel runs: close to straight down at first, then no steeper than loose soil lies by itself, and steeper again in firm ground further down.
  slope(h) {
    const d = this.under(h.x, h.y), m = this.w.mat[Math.round(h.y + 3) * W + Math.round(h.x)]; if (d < 13) return 82;
    const s = 34 + Math.min(24, d * .075); return m === M.SAND || m === M.GRAVEL || m === M.LOOSE ? Math.min(s, 38) : s;
  }
  // Tunnels run in straight pieces. At the end of one, or at an obstacle, the ants set off at a new angle. Most of them turn back the
  // other way, as a spiral does when seen from the side. Along stone they go as steep or as level as it takes.
  bend(h, stuck) {
    const side = Math.cos(h.a) >= 0 ? 1 : -1, d = this.under(h.x, h.y), lie = this.slope(h), from = h.a; let best = null, score = 1e9; h.top = d < 10;
    const weigh = (a, extra) => { const c = this.block(h, a, 16) + extra + Math.abs(h.x + Math.cos(a) * 22 - h.axis) * .03; if (c < score) { score = c; best = a; } };
    for (let k = 0; k < 14; k++) { const s = rnd() < (stuck ? .55 : .82) ? -side : side, t = lie + (rnd() + rnd() - 1) * 13; weigh((s > 0 ? t : 180 - t) * RAD, rnd() * .6); }
    if (score > 4) for (let t = 0; t <= 180; t += 9) weigh(t * RAD, 2 + Math.min(Math.abs(t - lie), Math.abs(180 - t - lie)) * .02); // follow the edge of whatever is in the way
    if (score > 9) { h.done = true; return; }
    h.a = best; h.left = 13 + rnd() * 18 + d * .03; if (h.far) { h.axis = h.x; h.far = false; }
    const at = { x: Math.round(h.x), y: Math.round(h.y), series: h.series }; if (d > 22) this.corners.push(at);
    if (d > 22 && (Math.cos(best) * side < 0 || Math.abs(Math.cos(best)) < Math.abs(Math.cos(from)) - .1)) this.spots.push({ ...at, side }); // chambers start on the outside of a bend
  }
  // How long a chamber may get: largest near the surface, half as big for every few times the depth, and bigger in a bigger colony.
  longest(r) { return Math.max(r.type ? 12 : 18, Math.round(105 * (1 + Math.max(0, this.under(r.sx, r.floor)) / 45) ** -.59 * r.luck * [1, .75, .6, .45][Math.min(3, r.series)] * Math.max(.45, Math.min(1.1, Math.sqrt((this.most || 12) / 230))))); }
  // Height of a chamber t columns in from the tunnel. It is as high as its ants can work, however long it gets, and lower at both ends.
  tall(r, t, len) { const u = Math.abs((t * 2 + 1) / len - 1); return Math.round(Math.max(3, 3 + (r.tall - 3) * (1 - u ** 3.2) + (noise((r.sx + r.side * t) * .23, r.floor) - .5) * 1.8)); }
  // Can column t of a chamber be dug? It needs earth without much stone, and firm walls between it and other diggings.
  clear(r, id, t) {
    const { plan, mat, ground } = this.w, x = r.sx + r.side * (r.gap + t); let hard = 0;
    if (x < 9 || x > W - 10 || r.floor - r.tall - 5 < ground[x] || r.floor > SEEN - 12) return false;
    for (let y = r.floor - r.tall + 1; y <= r.floor; y++) if (mat[y * W + x] === M.STONE) hard += y > r.floor - 3 ? 2 : 1;
    if (hard > 3) return false;
    const m = t < 3 ? 0 : t < 6 ? 2 : 3; for (let y = r.floor - r.tall + 1 - m; y <= r.floor + m; y++) for (let k = 0; k <= m; k++) { const p = plan[y * W + x + r.side * k]; if (p && p !== id && (p > 1 || m)) return false; }
    return true;
  }
  // The wall of a chamber being widened, outward from the tunnel along a level floor.
  wall(r) {
    if (!r.grow || r.old || r.full) return; const { plan, mat } = this.w, id = this.rooms.indexOf(r) + 2;
    for (let go = 0; go < 6; go++) {
      let len = Math.min(r.max, r.len + 7), n = 0, left = 0; for (let t = r.len; t < len; t++) if (!this.clear(r, id, t)) { r.stop = true; len = t; break; }
      for (let t = 0; t < len; t++) {
        const x = r.sx + r.side * (r.gap + t); for (let y = r.floor - this.tall(r, t, len) + 1; y <= r.floor; y++) {
          const i = y * W + x; if (plan[i] || mat[i] === M.STONE) continue; if (!DIG[mat[i]]) { plan[i] = id; continue; }
          left++; if ([1, -1, W, -W].some((o) => plan[i + o] && PASS[mat[i + o]])) { if (!this.aim[i]) this.aimed.push(i); this.aim[i] = id; n++; }
        }
        r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x);
      }
      if (left) { r.due = Math.max(1, n >> 1); return; }
      r.len = len; r.size = undefined; if (r.stop || r.len >= r.max) r.full = true; if (r.full || r.len >= r.goal) { r.grow = false; return; }
    }
  }
  // Ants begin a chamber as a small niche in the outer wall of a bend.
  niche(type, at) {
    const id = this.rooms.length + 2, d = this.under(at.x, at.y), r = { type, sx: at.x, side: at.side, series: at.series || 0, gap: 1, tall: 6 + ((rnd() * 3) | 0), floor: at.y + 1, len: 0, luck: .75 + rnd() * .5, level: Math.max(0, Math.round(d / 36)), goal: type ? 12 : 18 };
    while (r.gap < 4 && this.plan[(r.floor - 1) * W + r.sx + r.side * r.gap] === 1) r.gap++; // right against the tunnel
    r.max = this.longest(r); for (let t = 0; t < 12; t++) if (!this.clear(r, id, t)) return null;
    const x = r.sx + r.side * r.gap; Object.assign(r, { x, y: r.floor, x0: x, x1: x, y0: r.floor - r.tall - 1, y1: r.floor, grow: true }); this.rooms.push(r); this.wall(r); return r;
  }
  // How cramped a chamber is: resting ants, brood or stored food against the space there is.
  squeeze(r) {
    const n = this.size(r) || 1; if (r.type === 1) { let food = 0; this.cells(r, (i) => { if (isFood(this.w.mat[i])) food++; }); return food / n * 3; }
    return ((r.n || 0) * 9 + (r.type === 2 ? this.brood.length * 5 / Math.max(1, this.rooms.filter((o) => o.type === 2 && !o.old).length) : 0)) / n + .1;
  }
  // How far apart chambers are, up and down: close together near the surface, further apart below.
  apart(at) { const d = this.under(at.x, at.y), gap = 15 + d * .1; return !this.rooms.some((r) => Math.abs(r.sx - at.x) < 70 && Math.abs(r.floor - at.y) < (r.side === at.side ? gap : gap * .55)); }
  // ---------- the ant hill: a smooth cone built up layer by layer around the entrance, with the way in kept open up through the middle ----------
  addDoor(x, y) { if (!this.doors.some((d) => Math.abs(d.x - x) < 8)) this.doors.push({ x, y }); }
  // An opening nobody planned as a door, such as one in an older world. It is closed again if the nest has another way in.
  spotDoor(x, y) {
    const { plan } = this.w, up = []; for (let v = 0; v < 5 && !up.length; v++) for (let u = -6; u <= 6; u++) if (plan[(y + v) * W + x + u] === 1) up.push(x + u);
    if (up.length && this.doors.length < 10) this.addDoor(up[up.length >> 1], y + 1);
  }
  // A nest keeps a single way in. Any others, as older worlds have, are packed with soil from the top down.
  oneDoor() {
    if (this.doors.length < 2) return; const { plan, mat } = this.w, web = this.web(true), tall = (d) => Math.max(...this.heights(d));
    const main = this.doors.filter((d) => web.has((d.y + 1) * W + d.x)).sort((a, b) => tall(b) - tall(a))[0]; if (!main) return; // not before one of them is open all the way down
    for (const d of this.doors) if (d !== main) {
      const id = this.rooms.length + 2, q = []; for (let y = d.y; y <= d.y + 2; y++) for (let x = d.x - 3; x <= d.x + 3; x++) if (plan[y * W + x] === 1) { plan[y * W + x] = id; q.push(y * W + x); }
      for (const i of q) for (const o of [1, -1, W, -W]) { const j = i + o; if (plan[j] === 1 && j < (d.y + 14) * W) { plan[j] = id; q.push(j); } }
      if (!q.length) continue; const xs = q.map((i) => i % W), ys = q.map((i) => (i / W) | 0); for (const i of q) if (!PASS[mat[i]]) plan[i] = 0;
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      this.rooms.push({ type: 3, door: true, old: true, full: true, x: d.x, y: d.y, sx: d.x, side: 1, level: 0, gap: 0, tall: 3, floor: y1, len: 0, max: 0, x0, x1, y0, y1 });
    }
    this.doors = [main]; this.say('The ants are closing an old entrance.');
  }
  nearDoor(x) { let best = null; for (const d of this.doors) if (!best || Math.abs(d.x - x) < Math.abs(best.x - x)) best = d; return best; }
  tendDoors() {
    const { plan, mat, ground } = this.w;
    if (!this.rooms.some((r) => r.door)) for (let x = 2; x < W - 2; x++) if (!this.doors.some((d) => Math.abs(d.x - x) < 4)) for (let y = 2; y < ground[x] - 3; y++) if (plan[y * W + x] === 1) plan[y * W + x] = 0; // the ground around a tunnel has gone: that part is open air now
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
  // What a new chamber at this depth would be used for: seeds in the middle, brood deep, resting workers near the top.
  bestUse(level) {
    const pop = this.ants.length, room = [0, 0, 0, 0]; for (const r of this.rooms) if (!r.old) room[r.type] += this.size(r); if (!room[1] || (this.store > this.shelf * .85 && room[1] < room[2] + room[3] + 200)) return 1;
    const need = [0, this.store / (room[1] * .4) * (level < 1 || level > 9 ? .6 : 1.2), this.brood.length * 6 / (room[2] + 30) * (level > 1 ? 1.3 : .5), pop * 4 / (room[3] + 40) * (level < 2 ? 1.4 : .8)];
    return need.indexOf(Math.max(...need));
  }
  get area() { let n = 0; for (const r of this.rooms) if (!r.old) n += this.size(r); return n; }
  get want() { return 90 + this.ants.length * 13 + Math.min(400, this.store); }
  // A chamber that is gone: what is left of it counts as tunnel.
  drop(r) { const k = this.rooms.indexOf(r), id = k + 2, { plan } = this.w; for (let i = 0; i < plan.length; i++) if (plan[i] === id) plan[i] = 1; else if (plan[i] > id) plan[i]--; this.rooms.splice(k, 1); this.faces(); }
  // A nest is never finished: once it is big enough, the ants pack an old, empty chamber with the soil from a new one.
  renew() {
    const w = this.w, old = this.rooms.find((r) => r.old && !r.door);
    for (const d of this.rooms.filter((r) => r.door)) { // an old entrance is done once it is shut and no more soil fits
      let left = 0, sky = false; this.cells(d, (i, x) => { if (SOLID[w.mat[i]]) w.plan[i] = 0; else { left++; if (i / W < w.ground[x]) sky = true; } });
      d.slow = left < (d.left ?? 1e9) ? 0 : (d.slow || 0) + 1; d.left = left; if (!left || (!sky && d.slow > 10)) this.drop(d);
    }
    if (old) {
      let left = 0; this.cells(old, (i) => { if (SOLID[w.mat[i]]) w.plan[i] = 0; else left++; });
      if (left > 5) { old.slow = left < (old.left ?? 1e9) ? 0 : (old.slow || 0) + 1; old.left = left; if (old.slow > 90) { old.old = false; old.slow = 0; old.left = 1e9; this.calm = 0; } return; } // no progress for three minutes: keep it after all
      this.drop(old); this.spots.push({ x: old.sx, y: old.floor - 1, side: old.side, series: old.series || 0 }); this.calm = 0; return;
    }
    if (w.cold || !this.settled || this.rooms.length < 7 || this.todo > 60 || this.area < this.want * .85 || ++this.calm < 12) return;
    const empty = this.rooms.filter((r) => {
      if (r.type === 0 || r.through || r.len < 6 || !this.open(r) || (r.type < 3 && this.rooms.filter((o) => o.type === r.type).length < 3)) return false;
      const id = this.rooms.indexOf(r) + 2; let food = 0; this.cells(r, (i) => { if (isFood(w.mat[i])) food++; }); return food < 6 && !this.brood.some((b) => w.plan[b.y * W + b.x] === id);
    });
    if (!empty.length) return; const r = pick(empty); r.old = true; this.say(`The ants are filling in an old ${ROOMS[r.type].toLowerCase()}.`);
  }
  // A nest gets deeper with the biggest colony it has held, and stays deep.
  get depth() { this.most = Math.max(this.most || 0, this.ants.length); return Math.min(SEEN - 20, (this.land[this.doors[0].x] ?? 112) + 50 + this.most * 1.8); }
  // Where ants start or stop digging. They dig as long as they are crowded, and most of all where they are most crowded.
  grow() {
    const pop = this.ants.length, near = (s) => this.f.home[Math.round(s.y) * W + Math.round(s.x)] < FAR, low = this.depth, top = this.land[this.doors[0].x], main = this.heads.find((h) => h.main), home = this.rooms.length;
    if (!home) { if (main && this.under(main.x, main.y) > 27) { const at = { x: Math.round(main.x), y: Math.round(main.y), series: 0 }; for (const p of [...this.spots.slice(-2).reverse(), { ...at, side: 1 }, { ...at, side: -1 }]) if (this.niche(0, p)) break; } }
    for (const h of this.heads) h.on = this.settled ? h.y < top + (low - top) * [1, .75, .6, .5][Math.min(3, h.series)] : !this.rooms.length;
    if (!this.settled) return;
    this.heads = this.heads.filter((h) => !h.done); this.fresh = this.fresh.map((v) => v * .9); // the scent of fresh digging fades
    for (const h of this.heads) { h.lost = near(h) || near({ x: h.x - Math.cos(h.a) * 2, y: h.y - Math.sin(h.a) * 2 }) ? 0 : (h.lost || 0) + 1; if (h.lost > 40) h.done = true; } // nobody can get there any more
    if (!main && rnd() < .3) { // the way down has met an obstacle or been lost: try again from a bend above it, or failing that from the deepest spot ants can reach
      let c = pick(this.corners.filter((c) => !c.series && near(c)).sort((a, b) => b.y - a.y).slice(0, 4)); const { plan, mat } = this.w;
      if (!c) for (let i = W * SEEN - 1; i > W && !c; i--) if (plan[i] === 1 && PASS[mat[i]] && this.f.home[i] < FAR) c = { x: i % W, y: (i / W) | 0 };
      if (c && c.y < low - 24) this.head(c.x, c.y, rnd() < .5 ? 1 : -1, 0, true);
    }
    // a big colony adds another shaft, from the far end of a chamber near the top
    if (pop > 45 && this.series < Math.min(4, this.most / 85) && rnd() < .06) {
      const r = pick(this.rooms.filter((r) => !r.old && r.type && r.gap && r.len > 14 && !r.grow && this.open(r) && r.floor < top + (low - top) * .4)); if (r) { const h = this.head(r.sx + r.side * (r.gap + r.len - 2), r.floor - 1, r.side, this.series, false); if (h) { r.stop = r.full = r.through = true; this.series++; this.say('The ants are digging a side gallery.'); } }
    }
    const old = this.rooms.some((r) => r.old), crowd = this.want / Math.max(60, this.area); if (crowd < 1 && !(old && this.todo < 12 && crowd > .5)) return; // while an old chamber is being filled, the soil comes from a new one
    for (const r of [...this.rooms]) if (r.grow && !r.len && r.type && !this.size(r) && (r.wait = (r.wait || 0) + 1) > 45) this.drop(r); // nobody ever got round to it
    const live = this.rooms.filter((r) => !r.old && !r.fixed); for (const r of live) { r.max = Math.max(r.len, this.longest(r)); if (!r.stop) r.full = r.len >= r.max; }
    if (live.filter((r) => r.grow).length > pop / 32) return; // ants join a dig that is going on before they start another
    const bids = []; for (const r of live) if (!r.full && !r.grow && this.open(r)) bids.push([this.squeeze(r), r]);
    this.spots = this.spots.filter((s) => !s.used); for (const s of this.spots) if (near(s) && this.apart(s) && !this.heads.some((h) => Math.hypot(h.x - s.x, h.y - s.y) < 13)) bids.push([.5 + this.crowd(s.y * W + s.x) * .12, s]); // once the tunnel has moved on
    let sum = bids.reduce((n, [v]) => n + v, 0) * rnd(); const got = bids.find(([v]) => (sum -= v) <= 0)?.[1]; if (!got) return;
    if (got.type !== undefined) { got.grow = true; got.goal = got.len + 6; this.wall(got); return; }
    got.used = true; const type = this.bestUse(Math.round(this.under(got.x, got.y) / 36)); if (this.niche(type, got) || this.niche(type, { ...got, side: -got.side })) this.say(`The colony is digging a new ${ROOMS[type].toLowerCase()}.`);
  }
  // The start of a tunnel. A side gallery first runs well away, close to level.
  head(x, y, side, series, main) {
    const h = { x, y, a: (side > 0 ? 1 : -1) > 0 ? 40 * RAD : 140 * RAD, left: 12 + rnd() * 10, series, main, axis: x, on: true };
    if (!main) { let best = 1e9; for (let t = 4; t <= 30; t += 4) { const a = (side > 0 ? t : 180 - t) * RAD, c = this.block(h, a, 34) + Math.abs(t - 14) * .05; if (c < best) { best = c; h.a = a; } } if (best > 6) return null; h.left = 30 + rnd() * 40; h.far = true; }
    this.heads.push(h); return h;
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
  // A way out for a nest that is shut in: the entrance is dug free again. If that can't be done, a new one takes its place.
  openDoor(x, y) {
    const w = this.w, up = (i) => w.ground[i % W] > ((i / W) | 0) + 2 && w.mat[i] !== M.WATER, d = this.doors[0]; this.tries = (this.tries || 0) + 1;
    const same = d && this.tries < 3 && this.route(x, y, (i) => Math.abs(i % W - d.x) < 3 && up(i)), path = same || this.route(x, y, up); if (!path) return false;
    const sky = path.findIndex(([u, v]) => up(Math.round(v) * W + Math.round(u))); if (sky >= 0) path.length = sky + 1; // it ends where it meets the open air
    const [u, v] = path[path.length - 1].map(Math.round); if (!d || Math.abs(d.x - u) > 7) this.doors = [{ x: u, y: v }]; this.stampPath(path); return true;
  }
  // A queen and a few workers on bare ground. Everything below it, they dig.
  found(first) {
    const w = this.w; w.plan.fill(0); this.rooms = []; let x = W >> 1, best = 1e9;
    for (let k = 0; k < 60; k++) {
      const c = Math.round(first ? W / 2 + (rnd() - .5) * 120 : 60 + rnd() * (W - 120)), y = w.ground[c] + 34; let bad = rnd() * 3;
      for (let v = -40; v < 30; v += 3) for (let u = -30; u <= 30; u += 3) { const m = w.mat[(y + v) * W + c + u]; if (m === M.STONE || m === M.WATER) bad++; }
      if (bad < best) { best = bad; x = c; }
    }
    // founding ants dig a single tunnel, almost straight down at first, with one chamber at its foot
    this.heads = []; this.spots = []; this.corners = []; this.series = 1; this.doors = []; this.most = 0; if (!this.land.length) this.land = [...w.ground]; this.addDoor(x, w.ground[x] - 1);
    this.heads.push({ x, y: w.ground[x] - 1, a: 90 * RAD, left: 11 + rnd() * 6, series: 0, main: true, axis: x, top: true, on: true }); this.faces();
    const qy = w.ground[x] - 1;
    this.settled = false; this.queen = { x, y: qy, rx: x, ry: qy, a: 0, ux: 0, uy: -1, wet: 0, mv: 0 };
    for (let k = 0; k < 12; k++) this.addAnt(x + ((rnd() * 7) | 0) - 3, qy);
    this.moved = 0; this.space = 0; this.hunger = 0; this.noQueen = 0; w.findGround(); for (const k in this.f) this.sense(k);
  }
  addAnt(x, y) {
    const a = { id: this.nextId++, x, y, rx: x, ry: y, a: 0, ux: 0, uy: -1, job: 'idle', t: rnd() * 60, mv: 0, lx: 0, ly: 0, dir: rnd() < .5 ? 1 : -1, load: 0, wet: 0, lost: 0, age: 0, life: 560 + rnd() * 420, size: .9 + rnd() * .22, step: rnd() * 9, zeal: rnd() ** 5 * 6 }; // a few ants are far keener to dig than the rest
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
      if (!n || !larders.some((r) => this.open(r))) { for (const r of this.rooms) if (r.type === 0) spots(r, 4, (i) => { if (mat[i] === M.AIR) add(i); }); if (!n) roomCells(0); } // at the back of the queen's chamber until there is a larder
    }
    else if (name === 'nursery') { if (this.broodRoom()) roomCells(2); if (!n) roomCells(0); }
    else if (name === 'pile') { for (const p of this.piles || []) for (let x = p - (p % 10); x < p - (p % 10) + 10; x++) for (let y = Math.max(3, ground[x] - 24); y < ground[x]; y++) { const i = y * W + x; if (isFood(mat[i]) && !plan[i] && this.inside(i) && this.crowd(i) < 5) add(i); } }
    else if (name === 'tidy') { if (this.store < this.shelf) for (let i = W * 3; i < W * SEEN; i++) if (plan[i] && isFood(mat[i]) && (plan[i] === 1 || this.roomType(i) > 1 || this.rooms[plan[i] - 2]?.old)) add(i); this.mess = n; } // food that has rolled into the shafts
    else if (name === 'rest') { // open floor, in any room but the queen's if there is one
      this.shareRooms(); for (const r of this.rooms) if (r.type && !r.old && r.room) this.cells(r, (i) => { if (PASS[mat[i]] && this.crowd(i) < 3) add(i); });
      if (!n) for (const r of this.rooms) if (r.type && !r.old) this.cells(r, (i) => { if (PASS[mat[i]] && this.crowd(i) < 3) add(i); });
      if (!n) roomCells(0);
    }
    else if (name === 'deep') { this.faces(); for (const k of this.aimed) if (this.aim[k] === 1 && DIG[mat[k]]) for (const d of N8) if (PASS[mat[k + d]] && this.inside(k + d) && this.f.home[k + d] < FAR) add(k + d); } // the ends of tunnels
    else if (name === 'fill') { for (const r of this.rooms) if (r.old) this.cells(r, (i) => { if (PASS[mat[i]]) add(i); }); }
    else if (name === 'stray') { for (const b of this.brood) if (!b.held && this.roomType(b.y * W + b.x) !== this.broodRoom()) add(b.y * W + b.x); this.strays = n; }
    else if (name === 'out') { for (let x = 3; x < W - 3; x++) { const i = (ground[x] - 1) * W + x; if (i > W * 2 && PASS[mat[i]] && !plan[i]) add(i); } }
    else { // chamber walls being dug, and soil that has got into the nest
      // while the queen is shut in, soil heaped in chambers can wait, unless ants from outside can get at it: it may be what shuts her in
      this.faces(); this.todo = 0; const busy = [], sealed = this.queen && this.f.out[this.queen.y * W + this.queen.x] === FAR, face = (i, any) => { this.todo++; for (const d of N8) if (PASS[mat[i + d]] && this.inside(i + d) && (any || this.f.home[i + d] < FAR)) (this.crowd(i + d) < 5 ? add(i + d) : busy.push(i + d)); };
      for (let i = W * 3; i < W * SEEN; i++) if (plan[i] && DIG[mat[i]] && (!sealed || plan[i] === 1 || N8.some((d) => this.f.out[i + d] < FAR))) face(i, true); this.mud = this.todo; if (!sealed) for (const k of this.aimed) if (this.aim[k] > 1 && DIG[mat[k]] && !plan[k]) face(k); if (!n) busy.forEach(add); // crowded faces are left to the ants already there
    }
    let h = 0; const spread = () => { for (; h < n; h++) { const i = q[h], d = f[i] + 1; for (const o of N8) { const j = i + o; if (f[j] > d && this.canStep(i, j)) { f[j] = d; q[n++] = j; } } } }; spread();
    if (name === 'home' && this.queen) { const i = this.queen.y * W + this.queen.x; this.adrift = f[i] === FAR; if (this.adrift) { add(i); spread(); } } // a queen cut off from her chamber: home is where she is, too
  }
  // How many resting ants each room has, and its fair share of them by the space it has left.
  shareRooms() {
    let all = 0, idle = 0; for (const r of this.rooms) { r.n = 0; r.free = 0; r.heap = 0; if (r.type && !r.old) this.cells(r, (i) => { if (this.w.mat[i] === M.AIR) r.free++; else if (DIG[this.w.mat[i]]) r.heap++; }); if (r.type === 3) r.free *= 1.6; all += r.free; }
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
    if (this.pockets.length) this.close();
    if (this.queen) this.actQueen(this.queen);
    if (this.ants.some((a) => a.dead)) this.ants = this.ants.filter((a) => { if (a.dead) { if (a.held) a.held.held = false; if (a.load) this.spill(a); } return !a.dead; });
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
    this.piles = []; const door = this.doors[0].x;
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
    if (!this.settled && q && this.roomType(q.y * W + q.x) === 0 && !this.rooms[0].grow) { this.settled = true; this.say('The queen is home. Her workers can start looking for food.'); }
    this.tendDoors(); this.sink();
    if (!q || w.tick % 60) return; this.oneDoor();
    const home = this.royal, base = this.adrift || !this.open(home) ? q : home, o = this.f.out[q.y * W + q.x]; // with her chamber buried, repairs start from where the queen is
    if (o === FAR) {
      if ((this.cut += this.moved > (this.was || 0) ? .1 : 1) > 9) {
        this.cut = -8; if (this.tries) for (let i = 0; i < w.plan.length; i++) if (w.plan[i] === 1 && DIG[w.mat[i]]) w.plan[i] = 0; // give up on tunnels that have filled in
        if (this.openDoor(q.x, q.y) && !this.sealed) { this.sealed = true; this.say('Cut off from the surface. The ants are digging a new way out.'); }
      }
    } else { this.cut = this.tries = 0; if (this.sealed) { this.sealed = false; this.say('The ants have dug their way back to daylight.'); } }
    for (const r of this.rooms) {
      if (r.old || (this.open(r) && !(r === home && this.adrift))) r.cut = 0; else if ((r.cut = (r.cut || 0) + (this.moved > (this.was || 0) ? .2 : 1)) > 20) {
        r.cut = -10; const id = this.rooms.indexOf(r) + 2; if (this.linked(r, this.web(false, base))) continue; // already on its way
        const p = this.route(base.x, base.y, (i) => w.plan[i] === id, false, true) || this.route(base.x, base.y, (i) => w.plan[i] === id); if (p) this.stampPath(p);
      }
    }
    this.was = this.moved;
    this.renew(); this.grow();
    // once there is a deeper chamber ready, the queen moves down to it
    const deep = this.rooms.find((r) => r.type > 1 && !r.old && r.level >= home.level + 2 && r.level < 10 && r.len > 11 && this.open(r));
    if (deep && this.todo < 60) { home.type = 2; deep.type = 0; this.say('The queen is moving to a deeper chamber.'); }
  }
  // Every nest cell, clear or filled in (or only the clear ones), that joins up with the queen's chamber underground.
  web(open = false, home = this.royal) {
    const { plan, mat } = this.w, q = [home.y * W + home.x], seen = new Set(q);
    for (const i of q) for (const o of [1, -1, W, -W]) { const j = i + o; if (plan[j] && (open ? PASS[mat[j]] : mat[j] !== M.STONE) && !seen.has(j)) { seen.add(j); q.push(j); } }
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
    if (this.f.home[a.y * W + a.x] === FAR) { const i = a.y * W + a.x; return this.f.dig[i] >= (this.w.plan[i] ? FAR : 60) ? 'home' : this.ants.reduce((n, b) => n + (b.job === 'dig'), 0) < 12 + this.mud ? 'dig' : 'idle'; } // clear what is in the way
    if (!this.settled) return Math.min(this.f.dig[a.y * W + a.x], this.f.deep[a.y * W + a.x]) < FAR ? 'dig' : 'idle'; // founders dig a home before anything else
    const w = this.w, pop = this.ants.length, busy = (j) => this.ants.reduce((n, b) => n + (b.job === j), 0), i = a.y * W + a.x;
    const space = this.store < this.shelf + 40 + pop * .15; // somewhere left to put food
    if (this.strays && this.f.stray[i] < FAR && busy('fetch') < this.strays + 1) return 'fetch';
    if (this.mess && this.f.tidy[i] < FAR && busy('tidy') < 2 + this.mess * .2) return 'tidy';
    if (this.piles?.length && !w.cold && w.rain < .7 && this.f.out[i] < FAR && this.store < 40 + pop * 1.2 && space && busy('forage') + busy('haul') < pop * .5) return 'forage';
    if (this.todo && this.f.dig[i] < FAR && this.f.out[i] === FAR && busy('dig') < 6 + pop * .2) return 'dig'; // shut in: getting out comes before anything, even in winter
    // a hungry colony looks for food whenever the weather is good, and digs at night and in the rain
    const fair = !w.cold && w.rain < .55 && w.sun > .12, want = this.store < pop * .9 ? .65 : .4;
    const out = fair && space && this.f.out[i] < FAR && busy('forage') + busy('haul') < pop * want;
    if (out && this.store < pop * .9) return 'forage';
    // a face only has room for a few ants, and it is mostly the same keen few that go
    const ends = this.heads.filter((h) => h.on && !h.done).length, spots = this.rooms.filter((r) => r.grow).length, need = Math.min(pop * (w.cold ? .2 : .45), 2 + spots * (5 + pop * .03) + this.mud * .4 + ends * (4 + pop * .08));
    if ((this.f.dig[i] < FAR || this.f.deep[i] < FAR) && busy('dig') + busy('dump') * .6 < need && rnd() < .08 + a.zeal * .6 + Math.max(0, .9 - pop / 90)) return 'dig'; // in a small colony everyone lends a hand
    if (out) return 'forage';
    return 'idle';
  }
  act(a) {
    const w = this.w, { mat } = w; a.age += 1 / TPS;
    if (a.age > a.life || a.wet > TPS * 14) { a.dead = true; this.spill(a); return; }
    if (this.body(a)) return;
    if (--a.mv > 0) return; const i = a.y * W + a.x, pace = (a.load || a.held ? 2 : 1.5) + (w.cold ? 1.5 : 0) - (w.plan[i] === 1 ? .35 - Math.min(1, Math.max(0, this.occ[i] + this.occ[i - 1] + this.occ[i + 1] + this.occ[i - W] + this.occ[i + W] - 3) * .2) : 0); a.mv += pace; a.t -= pace; // quickest along the tunnels, unless they are crowded
    let r = 1;
    switch (a.job) {
      case 'idle': // to a tunnel's end or a chamber wall: more ants go where there is more freshly dug soil
        if (a.t < 0) { a.job = this.choose(a); a.t = a.job === 'idle' ? 60 + rnd() * 160 : 0; a.n = a.miss = 0; a.up = false; a.want = -1; if (a.job === 'forage') a.t = TPS * 90; if (a.job === 'dig') { const [p, q] = this.fresh; a.deep = this.f.deep[i] < FAR && (this.f.dig[i] === FAR || rnd() < Math.min(.75, Math.max(.42, (p + 6) / (p + q + 12)))); } const at = this.rooms[w.plan[i] - 2]; a.shift = a.job === 'idle' && at?.n > at?.share * 1.3 && rnd() < 1 - at.share / at.n; break; }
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
        const full = a.load === M.GRAVEL || a.extra > 4, stop = (t) => { a.n = 0; if (!a.load) { a.job = 'idle'; a.t = t; return; } a.job = 'dump'; a.up = false; a.t = TPS * 90; a.fill = rnd() < .95; a.carry = 0; };
        if (a.load && full) { stop(0); break; }
        const kind = (j) => mat[j] === M.CLAY || mat[j] === M.SOIL ? M.LOOSE : mat[j], reach = (j) => this.reach(j) && (!a.load || (kind(j) === a.load && a.load !== M.GRAVEL)), busy = a.want > 0 && reach(a.want) && Math.abs(a.want % W - a.x) < 2 && Math.abs(((a.want / W) | 0) - a.y) < 2; // finish a grain once started
        if (!a.load && (a.deep ? this.f.deep[i] === FAR : this.f.dig[i] === FAR && this.f.deep[i] < FAR)) a.deep = !a.deep;
        const at = N8.map((d) => i + d).filter(reach);
        if (!busy && !(a.load && at.length)) { // on the way to the face, or looking round it for more to add to the pellet
          if (a.load) { // the nearest grain within a body length or so
            let to = -1, far = 5; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const d = Math.hypot(u, v); if (d < far && reach(i + v * W + u)) { far = d; to = i + v * W + u; } }
            const go = to < 0 || ++a.miss > 8 ? undefined : N8.map((d) => i + d).filter((k) => k !== a.last && this.canStep(i, k)).sort((p, q) => Math.hypot(p % W - to % W, ((p / W) | 0) - ((to / W) | 0)) - Math.hypot(q % W - to % W, ((q / W) | 0) - ((to / W) | 0)))[0]; if (go === undefined) stop(0); else this.move(a, go); break;
          }
          r = this.follow(a, a.deep ? this.f.deep : this.f.dig);
          if (r) { if (r === 2) { a.job = 'idle'; a.t = 20; r = 1; } break; }
          if (!at.length) { if ((a.miss = (a.miss || 0) + 1) > 6) stop(40 + rnd() * 60); else this.roam(a, false); break; }
          if (this.settled && this.crowd(i) > 6 && rnd() < .34) { a.job = 'idle'; a.t = 30 + rnd() * 90; this.turned++; break; } // no room at the face: turn back rather than add to the jam
        }
        // Any grain at the face is safe to take, as arches in the soil carry the load. Small ones come out easier.
        const ease = at.map((k) => DIG[mat[k]] ** -.5); let luck = rnd() * ease.reduce((p, q) => p + q, 0); const j = at.find((k) => k === a.want) ?? at.find((k, n) => (luck -= ease[n]) <= 0) ?? at[0]; if (j === undefined) { stop(0); break; }
        a.want = j; a.lx = Math.sign((j % W) - a.x); a.work = 6; // progress carries over if a nestmate takes the grain first
        const damp = w.moist[j], hard = damp < 40 || damp > 225 ? 1.35 : 1; // soil that is bone dry or soaked won't hold together as a pellet
        if ((a.n += pace * (this.settled ? 1 : 2)) < DIG[mat[j]] * hard) break;
        // A pellet is raked together a few grains at a time, and only carried off once it is full or there is nothing left close by.
        const take = (k) => { if (a.load) a.extra++; else { a.load = kind(k); a.extra = 0; a.first = !w.plan[k]; a.dug = (a.dug || 0) + 1; } mat[k] = M.AIR; this.moved++; this.dug(k); }; a.n = 0; a.miss = 0; take(j);
        if (a.load === M.LOOSE) for (const d of N8) if (a.extra < 5 && reach(j + d) && rnd() < .5) take(j + d);
        for (const d of N8) if (!w.plan[j + d] && !this.aim[j + d] && (mat[j + d] === M.SAND || mat[j + d] === M.LOOSE)) mat[j + d] = M.SOIL; // walls are pressed firm
        break;
      }
      case 'dump':
        if (!a.up && a.load === M.LOOSE && w.plan[i]) { let g = -1; for (const d of N8) if (this.gap(i + d)) g = i + d; if (g >= 0) { w.set(g, M.SOIL); this.patched = (this.patched || 0) + 1; if (a.extra > 0) a.extra--; else { a.load = 0; a.job = 'idle'; a.t = 0; } break; } } // a gap in the wall is closed with soil that is passing by
        if (!a.up && a.first && ++a.carry > 40 && this.f.out[i] < FAR) { // diggers don't carry soil all the way: they leave it in a chamber they pass, for others to take on
          const r = this.rooms[w.plan[i] - 2], into = (j) => { const o = this.rooms[w.plan[j] - 2]; return o && o.type > 1 && !o.old && !o.grow && o.len > 14 && !o.through && !(o.heap > 6); };
          if (r && into(i)) { if (Math.abs(a.x - r.sx) > r.gap + 6) { if (w.mat[i] === M.AIR && w.mat[i - W] === M.AIR && w.mat[i - 2 * W] === M.AIR) { r.heap = (r.heap || 0) + 1 + a.extra; this.spill(a); this.passed = (this.passed || 0) + 1; a.first = false; a.job = 'idle'; a.t = 0; break; } } const j = [r.side + W, r.side, r.side - W].map((d) => i + d).find((j) => w.plan[j] === w.plan[i] && this.canStep(i, j)); if (j !== undefined) { this.move(a, j); break; } a.first = false; }
          else if (w.plan[i] === 1 && this.mud < 10 && rnd() < .3) { const j = N8.map((d) => i + d).find((j) => w.plan[j] > 1 && into(j) && this.canStep(i, j)); if (j !== undefined) { this.move(a, j); a.carry = Math.max(a.carry, 60); break; } }
        }
        if (!a.up && a.fill && a.load !== M.WATER && this.f.fill[i] < FAR && a.t > 0) { // pack an old chamber, from its far end back toward the door
          const room = this.rooms[w.plan[i] - 2]; if (!room?.old) { r = this.follow(a, this.f.fill); if (r === 1) break; a.fill = false; r = 1; break; }
          const back = (room.door ? [-W, -W - 1, -W + 1] : [W, room.side + W, room.side, room.side - W]).map((d) => i + d).find((j) => w.plan[j] === w.plan[i] && this.canStep(i, j)); // an old entrance is closed from the top down
          if (back !== undefined) { this.move(a, back); break; }
          if (mat[i] !== M.AIR) { this.roam(a, false); break; }
          w.set(i, a.load === M.LOOSE ? M.SOIL : a.load); w.held[i] = 1; w.plan[i] = 0; this.filled = (this.filled || 0) + 1; if (room.door && PASS[mat[i + W]]) a.y++; if (a.extra > 0) a.extra--; else { a.load = 0; a.job = 'idle'; a.t = 0; }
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
      case 'home': r = this.follow(a, this.f.home); if (r === 2 && this.f.dig[i] < (w.plan[i] ? FAR : 60)) { a.job = 'idle'; a.t = rnd() * 40; r = 1; break; } // the way is blocked: help to clear it
        if (r === 0 || (w.plan[i] && r === 1 && rnd() < .1)) { a.job = 'idle'; a.t = 30; r = 1; } break;
    }
    // shut out or shut in: wander, then start scratching a way toward the queen
    if (r === 2) {
      const q = this.queen || this.royal;
      if (++a.lost > (!this.settled ? 30 : w.plan[i] ? 900 : 260) && this.f.home[i] === FAR && rnd() < .25) { // nestmates usually clear the way first
        const dx = Math.sign(q.x - a.x), dy = Math.sign(q.y - a.y); let j = i + (Math.abs(q.x - a.x) > rnd() * (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)) ? dx : dy * W); if (mat[j] === M.STONE || (a.y > w.ground[a.x] + 1 && rnd() < .12)) j = i + pick([1, -1, W, -W]); // feels its way round stone
        if (this.inside(j) && SOLID[mat[j]] && mat[j] !== M.STONE && mat[i] === M.AIR && (a.y > w.ground[a.x] || Math.abs(q.x - a.x) < 14)) this.burrow(a, i, j);
        else this.roam(a, false);
      } else { if (a.y < w.ground[a.x] && Math.abs(q.x - a.x) > 6) { a.dir = Math.sign(q.x - a.x); if (a.lx !== a.dir) { a.lx = a.dir; a.last = -1; } } this.roam(a, false); }
    } else if (r === 1) a.lost = 0;
  }
  // One step through solid soil, for an ant that is cut off. The grain it moves aside goes back in its place once the ant has gone by.
  burrow(a, i, j) {
    const w = this.w, { mat, plan } = w; if (plan[j]) w.swap(i, j); else { this.pockets.push({ i: j, m: mat[j], wet: w.moist[j], tone: w.tone[j] }); mat[j] = M.AIR; for (const d of N8) if (!plan[j + d]) { if (mat[j + d] === M.LOOSE) mat[j + d] = M.SOIL; else if (mat[j + d] === M.SAND || mat[j + d] === M.GRAVEL) w.held[j + d] = 1; } } // pressing the sides firm, so nothing runs in
    a.x = j % W; a.y = (j / W) | 0; a.work = 6;
  }
  // Closes the pockets ants have left behind them, so that a wall they came through is whole again.
  close() {
    const w = this.w; this.pockets = this.pockets.filter(({ i, m, wet, tone }) => {
      if (w.mat[i] !== M.AIR || w.plan[i]) { this.tamped++; return false; } if (this.taken(i)) return true; // filled by something else, or part of the nest by now: the grain is carried out later
      w.set(i, m === M.LOOSE || m === M.SAND ? M.SOIL : m, wet); w.tone[i] = tone; w.held[i] = 1; return false;
    });
  }
  taken(j) { const at = (b) => b.y * W + b.x === j; return this.ants.some((a) => !a.dead && at(a)) || this.brood.some(at) || (!!this.queen && at(this.queen)); }
  // A small hole in a wall, shut in on nearly every side.
  gap(j) {
    const { mat, plan, ground } = this.w; if (plan[j] || mat[j] !== M.AIR || ((j / W) | 0) <= ground[j % W] + 2) return false;
    let open = 0; for (const o of [1, -1, W, -W]) if (!plan[j + o] && !SOLID[mat[j + o]]) open++; return open < 2 && !this.taken(j);
  }
  // Snow, water or a seed that soil has covered leaves a small hollow when it goes. The ground above it sinks by a grain, so nothing is added or lost.
  sink() {
    const w = this.w, { mat, plan, ground } = w;
    for (let x = 2; x < W - 2; x++) {
      const top = ground[x] * W + x, m = mat[top]; if (plan[top] || plan[top - W] || m === M.STONE) continue; // the floor of a tunnel stays as it is
      for (let i = top + W; i < W * SEEN && !plan[i] && mat[i] !== M.STONE; i += W) if (mat[i] === M.AIR) {
        if (!this.taken(i)) { const wet = w.moist[top]; w.set(top, M.AIR); w.set(i, m === M.LOOSE ? M.SOIL : m, wet); w.held[i] = 1; ground[x]++; this.sunk = (this.sunk || 0) + 1; } break;
      }
    }
  }
  crowd(i) { const o = this.occ; let n = 0; for (let y = -2; y <= 2; y += 1) for (let x = -3; x <= 3; x++) n += o[i + y * W + x]; return n; }
  // Whatever a dying ant was carrying is left where it fell, in the nearest gaps.
  spill(a) {
    let n = a.load ? 1 + (a.extra || 0) : 0; const { w } = this;
    const at = this.rooms[w.plan[a.y * W + a.x] - 2]; if (n && (w.plan[a.y * W + a.x] === 1 || (at && Math.abs(a.x - at.sx) < at.gap + 6)) && (a.load === M.LOOSE || a.load === M.SAND)) { this.tamped += n; n = 0; } // in a tunnel or a doorway it is trodden into the walls, and carried out later
    for (let r = 0; n && r < 40; r++) for (let y = -r; n && y <= r; y++) for (let x = -r; n && x <= r; x++) { if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue; const X = a.x + x, Y = a.y + y; if (X > 1 && X < W - 2 && Y > 1 && Y < H - 3 && w.mat[Y * W + X] === M.AIR) { w.set(Y * W + X, a.load); n--; } }
    a.load = a.extra = 0;
  }
  describe(a) {
    const load = ['', 'soil', 'soil', 'sand', 'clay', 'stone', 'a pebble', 'a drop of water', 'snow', 'a seed', 'sugar'][a.load];
    if (a.wet > 20) return 'Struggling in the water'; if (a.lost > 30) return 'Cut off, trying to dig home';
    return { idle: 'Resting in the nest', dig: a.work ? 'Digging' : 'Heading to a dig', dump: !a.up && a.fill && a.load !== M.WATER && this.rooms.some((r) => r.old) ? `Filling an old ${this.rooms.find((r) => r.old).door ? 'entrance' : 'chamber'} with ${load}` : `Carrying ${load} outside`, forage: a.up ? 'Searching for food' : 'Leaving to find food', haul: `Bringing ${load} home`, fetch: a.held ? 'Carrying brood to the nursery' : 'Going to fetch brood', home: 'Heading home', tidy: 'Clearing spilled food from the tunnels' }[a.job];
  }
}

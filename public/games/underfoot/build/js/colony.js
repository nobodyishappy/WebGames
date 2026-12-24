// The ants. They share a dig plan and scent maps; everything else is each ant deciding for itself.
import { W, H, SEEN, TPS, M, SOLID, PASS, GRIP, DIG, rnd, pick, noise } from './world.js';
const N8 = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], FAR = 65535, CAP = 320;
const isFood = (m) => m === M.SEED || m === M.SUGAR;
export const ROOMS = ['Queen’s chamber', 'Larder', 'Nursery', 'Resting hall'];
const BROOD_TIME = 75, MEAL = 480;

export class Colony {
  constructor(world, life) {
    this.w = world; this.life = life; this.ants = []; this.brood = []; this.rooms = []; this.queen = null; this.news = []; this.nextId = 1;
    this.store = 0; this.hunger = 0; this.eaten = 0; this.layT = 0; this.cut = 0; this.noQueen = 0; this.moved = 0; this.space = 0; this.todo = 0;
    this.occ = new Uint8Array(W * H); this.f = {}; for (const k of ['home', 'larder', 'nursery', 'dig', 'out', 'stray', 'rest', 'pile']) this.f[k] = new Uint16Array(W * H).fill(FAR);
    this.q = new Int32Array(W * H);
  }
  say(t) { this.news.push(t); }

  // ---------- the plan ----------
  stampRoom(r, id) {
    const { plan, mat } = this.w;
    for (let y = -r.ry; y <= r.ry * .7; y++) for (let x = -r.rx; x <= r.rx; x++) {
      const e = (x / r.rx) ** 2 + (y / r.ry) ** 2, i = (r.y + y) * W + r.x + x;
      if (e < .85 + noise(r.x + x * .3, r.y + y * .3) * .3 && mat[i] !== M.STONE && r.x + x > 2 && r.x + x < W - 3) plan[i] = id;
    }
  }
  // Cheapest route for a tunnel on a coarse grid, from (x,y) until goal(cell) holds. Bends round stone and water.
  route(x, y, goal, avoidPlan = false) {
    const S = 3, gw = W / S, gh = Math.floor(H / S), cost = new Float32Array(gw * gh).fill(1e9), from = new Int32Array(gw * gh).fill(-1), done = new Uint8Array(gw * gh), w = this.w, wob = rnd() * 99;
    const s0 = ((y / S) | 0) * gw + ((x / S) | 0), bins = [[s0]]; cost[s0] = 0; let end = -1;
    for (let b = 0; b < bins.length && end < 0; b++) for (let k = 0; bins[b] && k < bins[b].length; k++) {
      const c = bins[b][k]; if (done[c]) continue; done[c] = 1;
      const cx = c % gw, cy = (c / gw) | 0, i = (cy * S + 1) * W + cx * S + 1;
      if (c !== s0 && goal(i)) { end = c; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (nx < 2 || nx > gw - 3 || ny < 1 || ny * S > SEEN - 4) continue;
        const n = ny * gw + nx, j = (ny * S + 1) * W + nx * S + 1, m = w.mat[j]; let hard = 0;
        for (const o of [0, 1, -1, W, -W]) if (w.mat[j + o] === M.STONE) hard++;
        if (hard > 1) continue;
        const e = (1 + noise(nx / 3 + wob, ny / 3) * 3 + (m === M.CLAY ? 2 : m === M.SAND || m === M.LOOSE ? 1.5 : m === M.WATER ? 12 : 0) + (avoidPlan && w.plan[j] ? 3 : 0)) * (dx && dy ? 1.4 : 1) * (dx === 0 ? 1.25 : 1);
        if (cost[c] + e < cost[n]) { cost[n] = cost[c] + e; from[n] = c; const q = (cost[n] * 2) | 0; (bins[q] ||= []).push(n); }
      }
      for (let q = 0; q < bins.length; q++) bins[q] ||= [];
    }
    if (end < 0) return null;
    const path = []; for (let c = end; c >= 0; c = from[c]) path.push([(c % gw) * S + 1, ((c / gw) | 0) * S + 1]);
    return path.reverse();
  }
  stampPath(path) {
    const { plan, mat } = this.w; let [px, py] = path[0];
    for (const [x, y] of path) { for (let k = 0; k <= 4; k++) { const cx = px + (x - px) * k / 4, cy = py + (y - py) * k / 4; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (u * u + v * v < 6.6) { const i = Math.round(cy + v) * W + Math.round(cx + u); if (!plan[i] && mat[i] !== M.STONE && mat[i] !== undefined) plan[i] = 1; } } px = x; py = y; }
  }
  addRoom(type, tries = 90) {
    const w = this.w, q = this.rooms[0], dug = this.rooms.filter((r) => this.f.home[r.y * W + r.x] < FAR), open = dug.length ? dug : [q]; let best = null, score = 1e9;
    for (let k = 0; k < tries; k++) {
      const near = pick(open), rx = 8 + (rnd() * 5 | 0) + (type === 0 ? 2 : type === 3 ? 4 : 0), ry = 5 + (rnd() * 2 | 0) + (type === 3 ? 1 : 0);
      const x = Math.round(near.x + (rnd() - .5) * 90), y = Math.round(near.y + (rnd() - .4) * 60);
      if (x < 22 || x > W - 23 || y < w.ground[x] + 17 || y > SEEN - 14) continue;
      let bad = Math.hypot(x - q.x, y - q.y) * .12 + Math.abs(x - near.x) * .1;
      for (let v = -ry - 5; v <= ry + 5; v += 2) for (let u = -rx - 5; u <= rx + 5; u += 2) { const i = (y + v) * W + x + u; if (w.plan[i]) bad += 40; else { const m = w.mat[i]; bad += m === M.STONE ? 5 : m === M.WATER ? 6 : m === M.AIR ? 1 : m === M.CLAY ? .4 : 0; } }
      if (bad < score) { score = bad; best = { type, x, y, rx, ry }; }
    }
    if (!best || score > 60) return null;
    const path = this.route(best.x, best.y, (i) => w.plan[i] > 0 && this.f.home[i] < FAR) || this.route(best.x, best.y, (i) => w.plan[i] > 0); if (!path) return null;
    this.rooms.push(best); this.stampRoom(best, this.rooms.length + 1); this.stampPath(path); return best;
  }
  openDoor(x, y, second = false) {
    const w = this.w, path = this.route(x, y, (i) => w.ground[i % W] > ((i / W) | 0) + 2 && w.mat[i] !== M.WATER, second);
    if (path) this.stampPath(path); return !!path;
  }
  // A queen and a few workers on bare ground. Everything below it, they dig.
  found(first) {
    const w = this.w; w.plan.fill(0); this.rooms = []; let x = W >> 1, best = 1e9;
    for (let k = 0; k < 60; k++) {
      const c = Math.round(first ? W / 2 + (rnd() - .5) * 120 : 60 + rnd() * (W - 120)), y = w.ground[c] + 34; let bad = rnd() * 3;
      for (let v = -40; v < 30; v += 3) for (let u = -30; u <= 30; u += 3) { const m = w.mat[(y + v) * W + c + u]; if (m === M.STONE || m === M.WATER) bad++; }
      if (bad < best) { best = bad; x = c; }
    }
    const room = { type: 0, x, y: w.ground[x] + 34, rx: 12, ry: 6 }; this.rooms.push(room); this.stampRoom(room, 2); this.openDoor(x, room.y);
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
  roomType(i) { const p = this.w.plan[i]; return p > 1 ? this.rooms[p - 2]?.type ?? -1 : -1; }
  sense(name) {
    const f = this.f[name], q = this.q, { mat, plan, ground } = this.w; let n = 0; f.fill(FAR);
    const add = (i) => { if (f[i]) { f[i] = 0; q[n++] = i; } };
    const roomCells = (type) => this.rooms.forEach((r, k) => { if (r.type !== type) return; for (let y = r.y - r.ry - 2; y <= r.y + r.ry + 2; y++) for (let x = r.x - r.rx - 2; x <= r.x + r.rx + 2; x++) { const i = y * W + x; if (plan[i] === k + 2 && PASS[mat[i]] && (type !== 1 || mat[i] === M.AIR)) add(i); } });
    if (name === 'home') { roomCells(0); if (!n && this.queen) add(this.queen.y * W + this.queen.x); }
    else if (name === 'larder') { if (this.rooms.some((r) => r.type === 1 && this.f.home[r.y * W + r.x] < FAR)) roomCells(1); if (!n) roomCells(0); }
    else if (name === 'nursery') { if (this.rooms.some((r) => r.type === 2 && this.f.home[r.y * W + r.x] < FAR)) roomCells(2); if (!n) roomCells(0); }
    else if (name === 'pile') { for (const p of this.piles || []) for (let x = p - (p % 10); x < p - (p % 10) + 10; x++) for (let y = Math.max(3, ground[x] - 24); y < ground[x]; y++) { const i = y * W + x; if (isFood(mat[i]) && !plan[i] && this.inside(i) && this.crowd(i) < 5) add(i); } }
    else if (name === 'rest') { // open floor, in any room but the queen's if there is one
      this.rooms.forEach((r, k) => { if (k) for (let y = r.y - r.ry - 2; y <= r.y + r.ry + 2; y++) for (let x = r.x - r.rx - 2; x <= r.x + r.rx + 2; x++) { const i = y * W + x; if (plan[i] === k + 2 && PASS[mat[i]] && this.crowd(i) < 2) add(i); } });
      if (!n) roomCells(0);
    }
    else if (name === 'stray') { for (const b of this.brood) if (!b.held && this.roomType(b.y * W + b.x) !== this.broodRoom()) add(b.y * W + b.x); this.strays = n; }
    else if (name === 'out') { for (let x = 3; x < W - 3; x++) { const i = (ground[x] - 1) * W + x; if (i > W * 2 && PASS[mat[i]] && !plan[i]) add(i); } }
    else { this.todo = 0; const busy = []; for (let i = W * 3; i < W * SEEN; i++) if (plan[i] && DIG[mat[i]]) { this.todo++; for (const d of N8) if (PASS[mat[i + d]] && this.inside(i + d) && this.f.home[i + d] < FAR) (this.crowd(i + d) < 8 ? add(i + d) : busy.push(i + d)); } this.faces = n + busy.length; if (!n) busy.forEach(add); } // crowded faces are left to the ants already there
    for (let h = 0; h < n; h++) { const i = q[h], d = f[i] + 1; for (const o of N8) { const j = i + o; if (f[j] > d && this.canStep(i, j)) { f[j] = d; q[n++] = j; } } }
  }
  broodRoom() { return this.rooms.some((r) => r.type === 2 && this.f.home[r.y * W + r.x] < FAR) ? 2 : 0; }

  // ---------- every tick ----------
  step() {
    const t = this.w.tick, names = ['home', 'larder', 'nursery', 'dig', 'out', 'stray', 'rest', 'pile'];
    if (t % 4 === 0) this.sense(names[(t / 4) % 8]);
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
    const w = this.w, pop = this.ants.length; let store = 0, room = 0;
    this.rooms.forEach((r, k) => { if (r.type > 1) return; for (let y = r.y - r.ry - 2; y <= r.y + r.ry + 2; y++) for (let x = r.x - r.rx - 2; x <= r.x + r.rx + 2; x++) { const i = y * W + x; if (w.plan[i] === k + 2) { if (r.type === 1) room++; } } });
    for (let i = 0; i < w.mat.length; i++) if (w.plan[i] && isFood(w.mat[i])) store++; // anywhere in the nest counts: seeds roll down shafts
    this.store = store;
    // a pile of food can be smelled from a long way off; scattered seeds can't
    this.piles = []; const door = (this.queen || this.rooms[0]).x;
    for (let b = 0; b < W; b += 10) if (Math.abs(b + 5 - door) < 170) { let n = 0, at = 0; for (let x = b; x < b + 10; x++) for (let y = Math.max(2, w.ground[x] - 24); y < w.ground[x]; y++) { const i = y * W + x; if (isFood(w.mat[i]) && !w.plan[i]) { n++; at = x; } } if (n >= 14) this.piles.push(at); }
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
    if (!q || w.tick % 60) return;
    const home = this.rooms[0], o = this.f.out[q.y * W + q.x];
    if (o === FAR) {
      if ((this.cut += this.moved > (this.was || 0) ? .3 : 1) > 7) {
        this.cut = -8; for (let i = 0; i < w.plan.length; i++) if (w.plan[i] === 1 && DIG[w.mat[i]]) w.plan[i] = 0; // give up on tunnels that have filled in
        if (this.openDoor(q.x, q.y) && !this.sealed) { this.sealed = true; this.say('Cut off from the surface. The ants are digging a new way out.'); }
      }
    } else { this.cut = 0; if (this.sealed) { this.sealed = false; this.say('The ants have dug their way back to daylight.'); } }
    for (const r of this.rooms.slice(1)) {
      if (this.f.home[r.y * W + r.x] < FAR) { r.cut = 0; r.dug = true; } else if ((r.cut = (r.cut || 0) + (this.moved > (this.was || 0) ? .2 : 1)) > 20) {
        r.cut = -10; const id = this.rooms.indexOf(r) + 2, p = this.route(home.x, home.y, (i) => w.plan[i] === id); if (p) this.stampPath(p);
      }
    }
    this.was = this.moved;
    const count = (t) => this.rooms.filter((r) => r.type === t).length;
    if (this.todo < 30 + pop * 1.6 && this.rooms.length < 26 && ++this.space > 2) {
      let type = -1;
      // dig whatever is most overfull: storage, brood space or resting space
      const need = [0, count(1) ? store / (room * .45) : 9, this.brood.length / (count(2) * 18 + 6), (pop - 10) / (count(3) * 26 + 6)]; need.forEach((v, k) => { if (v > 1 && (type < 0 || v > need[type])) type = k; });
      if (type >= 0) { this.space = 0; if (this.addRoom(type)) this.say(`The colony is digging a new ${ROOMS[type].toLowerCase()}.`); }
      else if (pop > 90 && !this.back) { this.back = true; const r = this.rooms[this.rooms.length - 1]; if (this.openDoor(r.x, r.y, true)) this.say('The ants are opening a second entrance.'); }
    }
  }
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
      if (a === this.queen) { mat[i] = M.AIR; return true; }
      a.t = 0; a.buried = (a.buried || 0) + 1; if (a.buried < 25) return true; a.buried = 0; // claw upward
      const s = [-W, -W - 1, -W + 1][(rnd() * 3) | 0]; if (mat[i + s] !== M.STONE && this.inside(i + s)) { this.w.swap(i, i + s); mat[i + s] = M.AIR; a.x = (i + s) % W; a.y = ((i + s) / W) | 0; } else { a.x += rnd() < .5 ? 1 : -1; a.x = Math.min(W - 3, Math.max(2, a.x)); }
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
    else if (rnd() < .02) { const d = rnd() < .5 ? 1 : -1; if (this.canStep(i, i + d) && this.roomType(i + d) === 0) { q.x += d; q.lx = d; } }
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
      if (seek) { if (a.mem && a.job === 'forage' && dx * (a.mem - a.x) > 0) k *= 3; if (plan[j]) k *= .04; if (veg[j]) k *= .35; if (scent[j] > .05 && home[j] < FAR && home[j] > home[i]) k += 30 * Math.min(1, scent[j]); }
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
    const w = this.w, pop = this.ants.length, busy = (j) => this.ants.reduce((n, b) => n + (b.job === j), 0), i = a.y * W + a.x;
    if (this.strays && this.f.stray[i] < FAR && busy('fetch') < this.strays + 1) return 'fetch';
    if (this.piles?.length && !w.cold && w.rain < .7 && this.f.out[i] < FAR && this.store < 40 + pop * 1.2 && busy('forage') + busy('haul') < pop * .5) return 'forage';
    if (this.todo && this.f.dig[i] < FAR && busy('dig') + busy('dump') < Math.min(pop * (w.cold ? .15 : .5), 4 + this.todo * .4, 6 + this.faces * .7)) return 'dig';
    const fair = !w.cold && w.rain < .55 && w.sun > .12, want = this.store < pop * .6 ? .65 : .4;
    if (fair && this.f.out[i] < FAR && busy('forage') + busy('haul') < pop * want) return 'forage';
    return 'idle';
  }
  act(a) {
    const w = this.w, { mat } = w; a.age += 1 / TPS;
    if (a.age > a.life || a.wet > TPS * 14) { a.dead = true; if (a.load && mat[a.y * W + a.x] === M.AIR) w.set(a.y * W + a.x, a.load); return; }
    if (this.body(a)) return;
    if (--a.mv > 0) return; a.mv = (a.load || a.held ? 3 : 2) + (w.cold ? 2 : 0);
    const i = a.y * W + a.x; a.t -= a.mv;
    let r = 1;
    switch (a.job) {
      case 'idle':
        if (a.t < 0) { a.job = this.choose(a); a.t = a.job === 'idle' ? 60 + rnd() * 160 : 0; a.n = 0; a.up = false; a.want = -1; if (a.job === 'forage') a.t = TPS * (35 + rnd() * 50); break; }
        if (this.roomType(i) < 1 || this.crowd(i) > 3) { if (rnd() < .1 || !(r = this.follow(a, this.f.rest))) { this.roam(a, false); r = 1; } } else if (rnd() < .06) this.roam(a, false);
        break;
      case 'dig': {
        r = this.follow(a, this.f.dig); if (r) { if (r === 2) { a.job = 'idle'; a.t = 20; r = 1; } break; }
        const at = N8.map((d) => i + d).filter((j) => w.plan[j] && DIG[mat[j]]); if (!at.length) { if ((a.miss = (a.miss || 0) + 1) > 6) { a.job = 'idle'; a.t = 0; } else this.roam(a, false); break; }
        const j = at.find((k) => k === a.want) ?? pick(at); a.want = j; a.miss = 0; // progress carries over if a nestmate takes the grain first
         a.lx = Math.sign((j % W) - a.x); a.work = 6;
        if ((a.n += a.mv * (this.settled ? 1 : 2)) >= DIG[mat[j]]) {
          a.load = mat[j] === M.CLAY || mat[j] === M.SOIL ? M.LOOSE : mat[j]; mat[j] = M.AIR; this.moved++; a.extra = 0;
          for (const d of N8) if (w.plan[j + d] && mat[j + d] === M.SOIL && a.load === M.LOOSE) { mat[j + d] = M.AIR; this.moved++; if (++a.extra > 2) break; }
          a.job = 'dump'; a.n = 0; a.up = false; a.t = TPS * 90;
          for (const d of N8) if (!w.plan[j + d] && (mat[j + d] === M.SAND || mat[j + d] === M.LOOSE)) mat[j + d] = M.SOIL; // walls are pressed firm
        } break;
      }
      case 'dump':
        if (!a.up && this.f.out[i] === FAR) { a.load = a.extra = 0; a.job = 'idle'; a.t = 0; break; } // sealed in: press the soil into the walls instead
        if (!a.up) { r = this.follow(a, this.f.out); if (r === 0) { a.up = true; a.n = 7 + rnd() * 20; a.dir = rnd() < .5 ? 1 : -1; a.lx = a.dir; r = 1; } break; }
        if (!this.roam(a, true)) a.n = 0;
        if (--a.n < 0 && !w.plan[a.y * W + a.x] && !w.plan[(a.y + 3) * W + a.x] && w.ground[a.x] >= a.y || a.t < 0) { const j = a.y * W + a.x; if (mat[j] === M.AIR || mat[j] === M.SNOW) { w.set(j, a.load, a.load === M.WATER ? 255 : 90); for (let k = 1; k <= a.extra; k++) if (mat[j - W * k] === M.AIR) w.set(j - W * k, a.load); a.extra = 0; a.load = 0; a.job = 'idle'; a.t = 0; } }
        break;
      case 'forage': {
        if (a.t < 0 || w.rain > .7) { a.job = 'home'; break; }
        if (!a.up) { r = this.follow(a, this.f.out); if (r === 0) { a.up = true; r = 1; a.smell = rnd() < .85; if (a.mem) a.dir = Math.sign(a.mem - a.x) || a.dir; else if (rnd() < .5) a.dir = -a.dir; a.lx = a.dir; } break; }
        if (a.smell && this.f.pile[i] < FAR && this.f.pile[i] > 1 && this.follow(a, this.f.pile) === 1) break;
        const at = this.nearFood(a); if (a.mem && Math.abs(a.mem - a.x) < 4) a.mem = 0;
        if (at >= 0) {
          const dx = (at % W) - a.x, dy = ((at / W) | 0) - a.y;
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) { a.load = mat[at]; mat[at] = M.AIR; a.extra = 0; for (const d of N8) if (a.extra < 2 && mat[at + d] === a.load && !w.plan[at + d]) { mat[at + d] = M.AIR; a.extra++; } a.mem = at % W; a.job = 'haul'; a.n = 0; a.rich = 1; break; }
          const go = N8.map((d) => i + d).filter((j) => this.canStep(i, j) && j !== a.last).sort((p, q) => Math.hypot(at % W - p % W, ((at / W) | 0) - ((p / W) | 0)) - Math.hypot(at % W - q % W, ((at / W) | 0) - ((q / W) | 0)));
          if (go.length && rnd() < .85) { this.move(a, go[0]); break; }
        }
        this.roam(a, true); break;
      }
      case 'haul':
        r = this.follow(a, this.f.larder); if (r === 2 && this.f.home[i] < FAR && mat[i] === M.AIR) { mat[i] = a.load; a.load = a.extra = 0; a.job = 'idle'; a.t = 20; r = 1; break; } // nowhere to store it
        if (!w.plan[i]) { w.scent[i] = Math.min(1, w.scent[i] + .35 * a.rich); a.rich *= .997; }
        if (r === 0) { if (mat[i] === M.AIR) { mat[i] = a.load; if (a.extra > 0) { a.extra--; this.roam(a, false); } else { a.load = 0; a.job = 'idle'; a.t = 10; } } else this.roam(a, false); } break;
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
      const q = this.queen || this.rooms[0];
      if (++a.lost > 30 && rnd() < .25) {
        const dx = Math.sign(q.x - a.x), dy = Math.sign(q.y - a.y), j = i + (Math.abs(q.x - a.x) > rnd() * (Math.abs(q.x - a.x) + Math.abs(q.y - a.y)) ? dx : dy * W);
        if (this.inside(j) && SOLID[mat[j]] && mat[j] !== M.STONE && (a.y > w.ground[a.x] || Math.abs(q.x - a.x) < 14)) { mat[j] = M.AIR; a.work = 6; } else this.roam(a, false);
      } else { if (a.y < w.ground[a.x] && Math.abs(q.x - a.x) > 6) { a.dir = Math.sign(q.x - a.x); if (a.lx !== a.dir) { a.lx = a.dir; a.last = -1; } } this.roam(a, false); }
    } else if (r === 1) a.lost = 0;
  }
  crowd(i) { const o = this.occ; let n = 0; for (let y = -2; y <= 2; y += 1) for (let x = -3; x <= 3; x++) n += o[i + y * W + x]; return n; }
  describe(a) {
    const load = ['', 'soil', 'soil', 'sand', 'clay', 'stone', 'a pebble', 'a drop of water', 'snow', 'a seed', 'sugar'][a.load];
    if (a.wet > 20) return 'Struggling in the water'; if (a.lost > 30) return 'Cut off, trying to dig home';
    return { idle: 'Resting in the nest', dig: a.work ? 'Digging' : 'Heading to a dig', dump: `Carrying ${load} outside`, forage: a.up ? 'Searching for food' : 'Leaving to find food', haul: `Bringing ${load} home`, fetch: a.held ? 'Carrying brood to the nursery' : 'Going to fetch brood', home: 'Heading home' }[a.job];
  }
}

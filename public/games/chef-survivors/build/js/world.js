'use strict';
// Bounded maps: where feet may go, and how walkers find a way around drop-offs.
// Endless maps have no `walk` list and skip all of this.

const inRect = (x, y, [rx, ry, w, h]) => x >= rx && x < rx + w && y >= ry && y < ry + h;

function walkable(x, y) {
  const m = MAPS[G.map];
  return !m.walk || (!m.solid.some((r) => inRect(x, y, r)) && m.walk.some((r) => inRect(x, y, r)));
}

/** Closest walkable point, for drops and anything displaced over an edge. */
function snapToFloor(x, y) {
  if (walkable(x, y)) return { x, y };
  let best = null;
  let bd = 1e18;
  const consider = (px, py) => {
    const d = dist2(x, y, px, py);
    if (d < bd && walkable(px, py)) { bd = d; best = { x: px, y: py }; }
  };
  const m = MAPS[G.map];
  for (const [rx, ry, w, h] of m.walk) consider(clamp(x, rx + 3, rx + w - 3), clamp(y, ry + 3, ry + h - 3));
  for (const [rx, ry, w, h] of m.solid) {
    consider(x, ry + h + 3); consider(x, ry - 3); consider(rx - 3, y); consider(rx + w + 3, y);
  }
  return best || { ...m.start };
}

/** Keep feet on the counter, sliding along edges. */
function keepOnFloor(o, foot) {
  if (!MAPS[G.map].walk) return;
  const fy = o.y + foot;
  if (walkable(o.x, fy)) { o.lx = o.x; o.ly = fy; return; }
  if (o.lx === undefined) { const q = snapToFloor(o.x, fy); o.lx = q.x; o.ly = q.y; }
  if (walkable(o.x, o.ly)) o.lx = o.x;
  else if (walkable(o.lx, fy)) o.ly = fy;
  o.x = o.lx;
  o.y = o.ly - foot;
}

function clearPath(x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 14);
  for (let i = 1; i < n; i++) if (!walkable(lerp(x0, x1, i / n), lerp(y0, y1, i / n))) return false;
  return true;
}

/** Breadth-first distance to the player over 32px cells, refreshed a few times a second. */
const Nav = {
  cs: 32, t: 0, map: null, w: 0, h: 0, ok: null, dist: null, queue: null,
  update(dt) {
    const m = MAPS[G.map];
    if (!m.walk) return;
    if (this.map !== G.map) {
      const [bx, by, bw, bh] = m.bounds;
      Object.assign(this, { map: G.map, ox: bx, oy: by, w: Math.ceil(bw / this.cs), h: Math.ceil(bh / this.cs), t: 0 });
      const n = this.w * this.h;
      this.ok = new Uint8Array(n);
      this.dist = new Int16Array(n);
      this.queue = new Int32Array(n);
      for (let i = 0; i < n; i++) { const c = this.center(i); this.ok[i] = walkable(c.x, c.y) ? 1 : 0; }
    }
    if ((this.t -= dt) > 0) return;
    this.t = 0.2;
    const { w, h, ok, dist, queue } = this;
    dist.fill(-1);
    let head = 0;
    let tail = 0;
    const push = (x, y, d) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = y * w + x;
      if (ok[i] && dist[i] < 0) { dist[i] = d; queue[tail++] = i; }
    };
    const px = Math.floor((G.p.x - this.ox) / this.cs);
    const py = Math.floor((G.p.y + 13 - this.oy) / this.cs);
    push(px, py, 0);
    if (!tail) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) push(px + x, py + y, 0);
    while (head < tail) {
      const i = queue[head++];
      const x = i % w;
      const y = (i / w) | 0;
      push(x + 1, y, dist[i] + 1); push(x - 1, y, dist[i] + 1); push(x, y + 1, dist[i] + 1); push(x, y - 1, dist[i] + 1);
    }
  },
  center(i) { return { x: this.ox + ((i % this.w) + 0.5) * this.cs, y: this.oy + (((i / this.w) | 0) + 0.5) * this.cs }; },
  /** Unit direction for a walker, cached on it as gx, gy. */
  steer(e, dt, dx, dy, d, foot) {
    if (e.fly || !MAPS[G.map].walk) { e.gx = dx / d; e.gy = dy / d; return; }
    if ((e.navT = (e.navT || 0) - dt) > 0 && e.gx !== undefined) return;
    e.navT = 0.12 + Math.random() * 0.1;
    const fy = e.y + foot;
    if (clearPath(e.x, fy, G.p.x, G.p.y + 13)) { e.gx = dx / d; e.gy = dy / d; return; }
    const cx = clamp(Math.floor((e.x - this.ox) / this.cs), 0, this.w - 1);
    const cy = clamp(Math.floor((fy - this.oy) / this.cs), 0, this.h - 1);
    const here = this.dist[cy * this.w + cx];
    let best = -1;
    let bs = here < 0 ? 1e9 : here + 0.5;
    // look two cells out so crowds round corners smoothly
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      const nx = cx + x;
      const ny = cy + y;
      if ((!x && !y) || nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) continue;
      const i = ny * this.w + nx;
      if (this.dist[i] < 0 || this.dist[i] >= bs) continue;
      const c = this.center(i);
      if (clearPath(e.x, fy, c.x, c.y)) { bs = this.dist[i]; best = i; }
    }
    if (best < 0) { e.gx = dx / d; e.gy = dy / d; return; }
    const c = this.center(best);
    const l = Math.hypot(c.x - e.x, c.y - fy) || 1;
    e.gx = (c.x - e.x) / l;
    e.gy = (c.y - fy) / l;
  },
};

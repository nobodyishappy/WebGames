// The earth itself: a grid of grains that fall, flow and soak. No DOM in here.
export const W = 600, H = 660, DEEP = 60, SEEN = H - DEEP, TPS = 30; // the lowest DEEP rows are bedrock kept off screen
export const M = { AIR: 0, SOIL: 1, LOOSE: 2, SAND: 3, CLAY: 4, STONE: 5, GRAVEL: 6, WATER: 7, SNOW: 8, SEED: 9, SUGAR: 10 };
const { AIR, SOIL, LOOSE, SAND, CLAY, STONE, GRAVEL, WATER, SNOW, SEED, SUGAR } = M;
export const SOLID = [0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0], PASS = [1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1], GRIP = [0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1];
export const DIG = [0, 14, 7, 7, 38, 0, 18, 6, 0, 0, 0]; // ticks an ant needs to lift one grain; 0 means it can't
const EARTH = [0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0];

let seed = 1;
export const reseed = (s) => { seed = (s >>> 0) || 1; };
export function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; }
export const pick = (a) => a[(rnd() * a.length) | 0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

export const DAY = 90, SEASON = 180, SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

export class World {
  constructor(s = 1) {
    reseed(s); this.seed = s;
    const n = W * H;
    this.mat = new Uint8Array(n); this.moist = new Uint8Array(n); this.tone = new Uint8Array(n); this.plan = new Uint8Array(n);
    this.held = new Uint8Array(n); // settled sand and gravel, braced by the grains around it. Only ants can move settled ground
    this.veg = new Uint16Array(n); this.scent = new Float32Array(n);
    this.ground = new Int16Array(W); this.quiet = new Uint8Array(H); // rows with nothing in them that could move
    this.tick = 0; this.time = DAY * .3; this.rain = 0; this.rainGoal = 0; this.weatherT = 100; this.clear = 0; this.sky = null; // the player's weather: null (nature decides), 'sun', 'rain', 'storm' or 'snow'
  }
  get season() { return ((this.time / SEASON) | 0) % 4; }
  get cold() { return this.sky ? this.sky === 'snow' : this.season === 3; }
  get year() { return ((this.time / SEASON / 4) | 0) + 1; }
  get sun() { return clamp(.5 + 1.5 * Math.sin((this.time / DAY) * Math.PI * 2 - Math.PI / 2 + .45), 0, 1); }

  generate(under = 0) { // under: the row where a shallower, older world will be laid on top
    const { mat, moist, tone } = this, s = this.seed % 997;
    for (let x = 0; x < W; x++) {
      const top = 112 + (noise(x / 85 + s, 1) - .5) * 62 + (noise(x / 24 + s, 2) - .5) * 13 + (noise(x / 7, s) - .5) * 3;
      for (let y = 0; y < H; y++) {
        const i = y * W + x, d = y - top;
        if (d < 0) continue;
        const warp = d + (noise(x / 50 + s, y / 40) - .5) * 34;
        const calm = clamp((d - 200) / 150, 0, 1) * .045, seam = under ? clamp((under + 60 - y) / 60, 0, 1) : 0; // fewer, larger patches further down
        let m = SOIL;
        if (noise(x / 26 + s, y / 9 + 40) > .74 + calm && d > 14) m = SAND;
        if (noise(x / 44 + 9, y / 13 + s) > .7 + calm && d > 26) m = CLAY;
        if (noise(x / 34 + s, y / 8 + 200) > .8 + calm * .5 && d > 110 && !seam) m = GRAVEL;
        const rock = noise(x / 17 + s * 2, y / 12 + 7) * .75 + noise(x / 6, y / 5 + s) * .25;
        if (rock > .79 - (clamp((d - 60) / 2400, 0, .035) * (1 - seam) + clamp((d - 60) / 900, 0, .1) * seam) && d > 9) m = STONE;
        if (y > H - 8 - noise(x / 9, 3) * 5) m = STONE;
        mat[i] = m; moist[i] = clamp(70 + d * .5, 0, 150);
        this.held[i] = 1; tone[i] = clamp(128 + (noise(warp / 9, s) - .5) * 150 + (noise(x / 5, y / 4) - .5) * 40 - (d < 7 ? 60 - d * 8 : 0), 0, 255);
      }
    }
    this.findGround();
  }
  findGround() {
    for (let x = 0; x < W; x++) { let i = x, y = 0; while (y < H - 1 && !SOLID[this.mat[i]]) { y++; i += W; } this.ground[x] = y; }
  }
  swap(i, j) {
    const { mat, moist, tone, held, quiet } = this; held[i] = held[j] = 0; quiet[(i / W) | 0] = quiet[(j / W) | 0] = 0;
    let t = mat[i]; mat[i] = mat[j]; mat[j] = t; t = moist[i]; moist[i] = moist[j]; moist[j] = t; t = tone[i]; tone[i] = tone[j]; tone[j] = t;
  }
  set(i, m, wet = 90) { this.quiet[(i / W) | 0] = 0; this.mat[i] = m; this.held[i] = 0; this.moist[i] = wet; this.tone[i] = 100 + rnd() * 60; }

  paint(cx, cy, r, m, density = 1) {
    let n = 0;
    for (let y = Math.max(1, Math.ceil(cy - r)); y <= Math.min(SEEN + 8, cy + r); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(W - 1, cx + r); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r * r || rnd() > density) continue;
      const i = y * W + x, was = this.mat[i];
      if (m === AIR ? was !== AIR : m === STONE ? was !== STONE : (was === AIR || (was === WATER && m !== WATER))) { this.set(i, m, m === WATER ? 255 : 90); n++; }
    }
    return n;
  }

  step() {
    const { mat, moist, held, quiet } = this, dt = 1 / TPS; this.tick++; this.time += dt;
    this.weather(dt);
    const right = this.tick & 1, warm = !this.cold;
    for (let y = H - 2; y >= 1; y--) if (!quiet[y] || (this.tick + y) % 8 === 0) { quiet[y] = 1; for (let k = 0; k < W; k++) {
      const x = right ? k : W - 1 - k, i = y * W + x, m = mat[i];
      if (m < 2 || m === CLAY || m === STONE || (held[i] && (m === SAND || m === GRAVEL))) continue;
      quiet[y] = 0;
      const below = i + W, b = mat[below];
      if (held[i] && (m === SEED || m === SUGAR)) { if (b === AIR) { this.swap(i, below); held[below] = 1; } continue; } // stacked by ants: doesn't roll
      if (m === WATER) {
        if (b === AIR || b === SNOW) { this.swap(i, below); continue; }
        const s = rnd() < .5 ? 1 : -1; let moved = false;
        for (const d of [s, -s]) {
          let hi = x; // run along the level to the nearest drop
          for (let q = 1; q <= 22; q++) {
            hi += d; if (hi < 0 || hi >= W) break;
            const j = y * W + hi; if (mat[j] !== AIR) break;
            if (mat[j + W] === AIR) { this.swap(i, j + W); moved = true; break; }
            if (q === 1 && mat[i - W] === WATER) { this.swap(i, j); moved = true; break; }
          }
          if (moved) break;
        }
        if (moved) continue;
        const r = rnd();
        const soak = this.plan[i] ? .06 : .02; // nest walls are full of pores and drain well
        if (r < soak) {
          const j = i + (r < soak * .6 ? W : r < soak * .8 ? 1 : -1), e = mat[j];
          if (EARTH[e] && moist[j] < 215 && (e !== CLAY || rnd() < .06)) { moist[j] = Math.min(255, moist[j] + 70); if (rnd() < .3) mat[i] = AIR; }
        } else if (r > .9998 && mat[i - W] === AIR) mat[i] = AIR;
      } else {
        const heavy = m !== SNOW && m !== SEED;
        if (b === AIR || (b === WATER && heavy && rnd() < .5)) { this.swap(i, below); continue; }
        if (b === SEED && heavy && m !== SUGAR && rnd() < .3) { this.swap(i, below); continue; } // seeds work their way up
        if (m === GRAVEL && rnd() < .7) continue;
        const d = rnd() < .5 ? 1 : -1, nx = x + d;
        if (nx < 0 || nx >= W) continue;
        const side = mat[i + d], dia = mat[below + d];
        if ((side === AIR || (side === WATER && heavy)) && (dia === AIR || (dia === WATER && heavy))) { this.swap(i, below + d); continue; }
        if (m === SNOW && warm && rnd() < .004) { if (rnd() < .35) this.set(i, WATER, 255); else mat[i] = AIR; }
      }
    } }
    this.weatherEarth();
    if (this.tick % 5 === 0) this.findGround();
    if (this.tick % 10 === 0) { const s = this.scent; for (let i = 0; i < s.length; i++) if (s[i]) s[i] = s[i] < .02 ? 0 : s[i] * .992; }
  }

  weather(dt) {
    this.weatherT -= dt;
    if (this.weatherT <= 0) {
      const chance = [.38, .18, .32, .45][this.season], wet = this.rainGoal === 0 && rnd() < chance + this.clear * .05; // the longer it stays dry, the likelier rain gets
      this.clear = wet ? 0 : this.clear + 1;
      this.rainGoal = wet ? .35 + rnd() * .65 : 0; this.weatherT = wet ? 10 + rnd() * 16 : 18 + rnd() * 40;
    }
    const goal = this.sky ? { sun: 0, rain: .55, storm: 1.5, snow: .8 }[this.sky] : this.rainGoal;
    this.rain += (goal - this.rain) * dt * .5; if (!goal && this.rain < .01) this.rain = 0;
    const snow = this.cold;
    for (let n = this.rain * (snow ? 4 : 1.5); n > 0; n--) {
      if (n < 1 && rnd() > n) break;
      const x = (rnd() * W) | 0, i = (this.ground[x] - 1) * W + x;
      if (snow) { if (this.mat[W * 2 + x] === AIR) this.set(W * 2 + x, SNOW); }
      else if (i > W && this.mat[i] === AIR) this.set(i, WATER, 255);
    }
    if (!snow && this.rain) for (let k = 0; k < 12 * this.rain; k++) { const x = (rnd() * W) | 0, i = this.ground[x] * W + x; this.moist[i] = Math.min(255, this.moist[i] + 12); }
  }

  // Slow change, on a random scatter of grains each tick: soaking, drying, and loose heaps settling firm.
  weatherEarth() {
    const { mat, moist, plan } = this, dry = (this.sky === 'sun' ? 7 : [2, 4, 2, 0][this.season]) * this.sun;
    for (let k = 0; k < 3000; k++) { // most of it near the surface, where the weather is felt
      const i = W + ((rnd() * (W * (k < 2500 ? 346 : H - 2))) | 0), m = mat[i];
      if (m === SEED && !plan[i] && rnd() < .012) { mat[i] = AIR; continue; }
      if (m === SUGAR && moist[i + W] > 200 && !plan[i] && rnd() < .05) { mat[i] = AIR; continue; }
      if (m === GRAVEL && SOLID[mat[i + W]]) this.held[i] = 1;
      if (!EARTH[m]) continue;
      const w = moist[i], j = rnd() < .6 ? i + W : i + (rnd() < .5 ? 1 : -1);
      if (EARTH[mat[j]]) {
        const give = j === i + W ? (w - moist[j] + 26) >> 2 : (w - moist[j]) >> 2;
        if (give > 0) { const g = Math.min(give, w, 255 - moist[j]); moist[i] -= g; moist[j] += g; }
      }
      if (i > W * (H - 12)) moist[i] = Math.min(moist[i], 130);
      const dn = mat[i + W], open = mat[i - W] === AIR;
      if (open && this.ground[i % W] === ((i / W) | 0)) moist[i] = Math.max(8, moist[i] - dry);
      if (SOLID[dn] && rnd() < .12 + w / 900) { if (m === LOOSE) mat[i] = SOIL; else if (m === SAND) this.held[i] = 1; }
    }
  }
}

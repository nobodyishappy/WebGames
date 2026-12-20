// Spiral galaxy pictures for tier 6, made once when the game starts. Colours are multiplied by
// alpha already.
const SIZE = 128;
export const ATLAS_TILES = 5;

// Small seeded random generator (mulberry32).
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothNoise(seed) {
  const grid = Float32Array.from({ length: 4096 }, seeded(seed));
  const at = (x, y) => grid[((y & 63) << 6) | (x & 63)];
  const one = (x, y) => {
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - ix, y - iy];
    const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
    const top = at(ix, iy) * (1 - u) + at(ix + 1, iy) * u;
    return top * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
  };
  return (x, y) => {
    let sum = 0;
    for (let o = 0, f = 0.072, a = 0.5; o < 4; o++, f *= 2, a /= 2) sum += a * one(x * f, y * f);
    return sum;
  };
}

function spiral(arms, twist, seed, core, arm, outer) {
  const img = new Float32Array(SIZE * SIZE * 4); // straight colour
  const noise = smoothNoise(seed);
  const half = SIZE / 2;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const tau = Math.PI * 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = (x + 0.5 - half) / half;
      const v = (y + 0.5 - half) / half;
      const r = Math.hypot(u, v);
      if (r >= 1) continue;
      // Logarithmic spiral arms.
      const ph = arms * (Math.atan2(v, u) - ((twist * tau) / arms) * Math.log(r + 0.03));
      const inArm = Math.pow(0.5 + 0.5 * Math.cos(ph), 3);
      const nz = noise(x, y);
      const edge = clamp01((1 - r) / 0.3);
      const disk = Math.exp(-r * 2.4) * edge;
      const bulge = Math.exp(-((r / 0.13) ** 2));
      const a = inArm * (0.45 + 1.2 * nz * nz) * Math.exp(-r * 1.15) * clamp01((r - 0.04) / 0.18) * edge;
      const k = clamp01(r * 1.3);
      const c = [0, 1, 2].map((i) => core[i] * bulge * 1.6 + (arm[i] * (1 - k) + outer[i] * k) * a * 1.7 + arm[i] * disk * 0.45);
      const inten = Math.max(...c);
      if (inten <= 0.001) continue;
      img.set([c[0] / inten, c[1] / inten, c[2] / inten, clamp01(inten)], (y * SIZE + x) * 4);
    }
  }
  // Star-forming knots strung along the arms.
  const rnd = seeded(seed * 7919);
  for (let i = 0; i < 70; i++) {
    const r = 0.15 + rnd() * 0.7;
    const th = ((twist * tau) / arms) * Math.log(r + 0.03) + (tau * Math.floor(rnd() * arms)) / arms + (rnd() - 0.5) * 0.44;
    const px = Math.trunc(half + Math.cos(th) * r * half);
    const py = Math.trunc(half + Math.sin(th) * r * half);
    const hot = rnd() < 0.5 ? [1, 0.55, 0.95] : [0.75, 0.85, 1];
    const b = (0.5 + rnd() * 0.5) * (1 - r * 0.6);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const at = ((py + dy) * SIZE + px + dx) * 4;
        const w = b * (dx || dy ? 0.35 : 1);
        const a = clamp01(img[at + 3] + w);
        const k = clamp01(w / Math.max(a, 0.001));
        for (let c = 0; c < 3; c++) img[at + c] += (hot[c] - img[at + c]) * k;
        img[at + 3] = a;
      }
    }
  }
  return img;
}

export function galaxyAtlas() {
  const tiles = [
    spiral(2, 1.15, 11, [1, 0.88, 0.96], [0.45, 0.62, 1], [0.85, 0.32, 0.98]),
    spiral(3, 0.85, 23, [1, 0.92, 0.85], [0.72, 0.42, 1], [0.3, 0.45, 1]),
    spiral(2, 1.9, 37, [0.96, 0.9, 1], [0.98, 0.38, 0.82], [0.35, 0.5, 1]),
    spiral(4, 0.7, 51, [1, 0.9, 0.92], [0.5, 0.55, 1], [0.75, 0.3, 0.9]),
  ];
  const glow = new Float32Array(SIZE * SIZE * 4).fill(1);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      glow[(y * SIZE + x) * 4 + 3] = Math.pow(Math.max(0, 1 - Math.hypot(x + 0.5 - 64, y + 0.5 - 64) / 64), 2.4);
  tiles.push(glow);
  const width = SIZE * ATLAS_TILES;
  const data = new Uint8Array(width * SIZE * 4);
  tiles.forEach((img, t) => {
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const from = (y * SIZE + x) * 4;
        const to = (y * width + t * SIZE + x) * 4;
        const a = img[from + 3];
        for (let c = 0; c < 3; c++) data[to + c] = Math.round(img[from + c] * a * 255);
        data[to + 3] = Math.round(a * 255);
      }
  });
  return { data, width, height: SIZE };
}

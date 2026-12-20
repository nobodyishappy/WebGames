'use strict';
// World drawing. The canvas is low resolution and scaled up by CSS, so every unit here
// is one fat pixel. Shapes are plotted by hand to avoid anti-aliased edges.

function pxEllipse(ctx, cx, cy, rx, ry, color) {
  ctx.fillStyle = color;
  cx = Math.round(cx);
  cy = Math.round(cy);
  for (let y = -Math.floor(ry); y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1))));
    if (w > 0) ctx.fillRect(cx - w, cy + y, w * 2, 1);
  }
}
/** Dotted or solid pixel ring. */
function pxRing(ctx, cx, cy, rx, ry, color, sz = 2, gap = 1) {
  ctx.fillStyle = color;
  const n = Math.max(8, Math.floor((TAU * Math.max(rx, ry)) / (sz * gap)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    ctx.fillRect(Math.round(cx + Math.cos(a) * rx - sz / 2), Math.round(cy + Math.sin(a) * ry - sz / 2), sz, sz);
  }
}

const shadowCache = new Map();
function drawShadow(ctx, x, y, r) {
  r = Math.max(3, Math.round(r));
  let c = shadowCache.get(r);
  if (!c) {
    c = makeCanvas(r * 2 + 2, r + 2);
    pxEllipse(c.getContext('2d'), r + 1, r / 2 + 1, r, r * 0.42, 'rgba(12,6,20,0.42)');
    shadowCache.set(r, c);
  }
  ctx.drawImage(c, Math.round(x - r - 1), Math.round(y - r / 2 - 1));
}

// ---------------------------------------------------------------- floor
const CHUNK = 256;
const chunks = new Map();

/** Polished stone worktop in big slabs, littered with kitchen mess seen from chef height. */
function buildCounterFloor(cx, cy) {
  const c = makeCanvas(CHUNK, CHUNK);
  const g = c.getContext('2d');
  const S = CHUNK / 2;
  const dot = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const tx = cx * 2 + i;
      const ty = cy * 2 + j;
      const x = i * S;
      const y = j * S;
      const h = (k) => hash2(tx, ty, k);
      dot(x, y, S, S, ['#586c74', '#556870', '#5b7078'][(h(1) * 3) | 0]);
      // granite flecks
      for (let k = 0; k < 260; k++) {
        const a = h(100 + k);
        dot(x + 2 + h(400 + k) * (S - 5), y + 2 + h(700 + k) * (S - 5), a > 0.8 ? 2 : 1, 1, a < 0.4 ? '#4c5f67' : a < 0.75 ? '#667b83' : a < 0.94 ? '#465860' : '#82979c');
      }
      // pale veins
      for (let v = 0; v < 2; v++) {
        let px = x + 8 + h(10 + v) * (S - 16);
        const drift = (h(12 + v) - 0.5) * 1.6;
        for (let k = 2; k < S - 2; k++) {
          px += drift + (hash2(tx * 131 + k, ty * 17 + v, 14) - 0.5) * 1.8;
          if (px < x + 2 || px > x + S - 4) break;
          dot(px, y + k, 1, 1, '#7b9096');
          if (k % 5 < 3) dot(px + 1, y + k, 1, 1, '#677d85');
        }
      }
      // slab seam with a polished edge
      dot(x, y, S, 1, '#7f949a');
      dot(x, y, 1, S, '#74898f');
      dot(x, y + S - 2, S, 2, '#33424a');
      dot(x + S - 2, y, 2, S, '#33424a');

      const ox = x + 8;
      const oy = y + 8;
      const put = (n) => {
        const s = SPR[n];
        g.drawImage(s.f[0].n[h(22) < 0.5 ? 1 : 0], Math.round(ox + h(20) * (S - 18 - s.w)), Math.round(oy + h(21) * (S - 18 - s.h)));
      };
      const at = (m) => [ox + m + h(20) * (S - 18 - m * 2), oy + m + h(21) * (S - 18 - m * 2)];
      const d = h(2);
      if (d < 0.08) put('d_board');
      else if (d < 0.14) put('d_towel');
      else if (d < 0.24) {
        // flour with a swipe through it
        const [fx, fy] = at(30);
        pxEllipse(g, fx, fy, 26, 14, '#8b9da1');
        pxEllipse(g, fx - 3, fy - 1, 18, 9, '#a9b6b6');
        pxEllipse(g, fx - 5, fy - 2, 9, 4, '#c0c9c6');
        for (let k = 0; k < 26; k++) dot(fx + Math.cos(k * 2.4) * (24 + h(50 + k) * 12), fy + Math.sin(k * 2.4) * (13 + h(50 + k) * 8), 1 + (k % 3 === 0), 1, '#a9b6b6');
      } else if (d < 0.35) {
        // coffee ring
        const [fx, fy] = at(22);
        pxRing(g, fx, fy, 19, 13, '#4a3b36', 2);
        pxRing(g, fx + 1, fy, 17, 12, '#5f5148', 1, 2);
        pxEllipse(g, fx + 22, fy + 10, 3, 2, '#4a3b36');
      } else if (d < 0.45) {
        // sauce spill
        const [fx, fy] = at(24);
        const red = h(23) < 0.6;
        pxEllipse(g, fx, fy, 19, 11, red ? '#702a30' : '#80651f');
        pxEllipse(g, fx + 14, fy + 7, 9, 5, red ? '#702a30' : '#80651f');
        pxEllipse(g, fx - 4, fy - 3, 10, 4, red ? '#8d3a3e' : '#a08232');
        dot(fx - 9, fy - 5, 4, 1, red ? '#b86a68' : '#c4ab5a');
        dot(fx - 24, fy + 8, 3, 2, red ? '#702a30' : '#80651f');
      }
      // crumbs, peppercorns, rice and herbs
      for (let k = 0; k < 9; k++) {
        const bx = x + 8 + h(200 + k) * (S - 18);
        const by = y + 8 + h(220 + k) * (S - 18);
        const q = h(240 + k);
        if (q < 0.3) { dot(bx, by, 3, 2, '#8f6a3e'); dot(bx, by, 2, 1, '#b48a54'); }
        else if (q < 0.5) { dot(bx, by, 2, 2, '#262a30'); dot(bx, by, 1, 1, '#59636a'); }
        else if (q < 0.68) dot(bx, by, 3, 1, '#b7c0ba');
        else if (q < 0.84) { dot(bx, by, 4, 2, '#35683c'); dot(bx + 1, by - 1, 2, 1, '#558c4a'); dot(bx + 1, by + 2, 1, 2, '#2c5535'); }
      }
      // knife scratches
      if (h(30) < 0.5) {
        const sx = x + 20 + h(31) * 70;
        const sy = y + 20 + h(32) * 70;
        for (let k = 0; k < 18; k++) { dot(sx + k, sy + k * 0.5, 1, 1, '#465860'); if (k < 12) dot(sx + 5 + k, sy - 3 + k * 0.5, 1, 1, '#7b9096'); }
      }
    }
  return c;
}

/** G-shaped wooden kitchen: painted in world coordinates, clipped to one chunk. */
function buildWoodFloor(cx, cy) {
  const c = makeCanvas(CHUNK, CHUNK);
  const g = c.getContext('2d');
  const X = cx * CHUNK;
  const Y = cy * CHUNK;
  g.translate(-X, -Y);
  const r = (x, y, w, h, col) => {
    if (x >= X + CHUNK || y >= Y + CHUNK || x + w <= X || y + h <= Y) return;
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const spr = (n, x, y) => g.drawImage(SPR[n].f[0].n[0], x, y);
  const oval = (x, y, a, b, col) => { if (x + a > X && x - a < X + CHUNK && y + b > Y && y - b < Y + CHUNK) pxEllipse(g, x, y, a, b, col); };
  const map = MAPS.wraparound;

  // kitchen floor, far below
  r(X, Y, CHUNK, CHUNK, '#17121d');
  for (let y = Math.floor(Y / 22); y * 22 < Y + CHUNK; y++)
    for (let x = Math.floor(X / 22); x * 22 < X + CHUNK; x++)
      if (y * 22 > -700) {
        r(x * 22, y * 22, 21, 21, (x + y) & 1 ? '#352f40' : '#28232f');
        r(x * 22, y * 22, 21, 1, (x + y) & 1 ? '#3f384b' : '#302a39');
      }
  // rugs in the aisles and bar stools along the peninsula
  for (const [x, y, w, h] of [[-560, -300, 170, 190], [390, 120, 170, 190]]) {
    r(x, y, w, h, '#4a2430'); r(x + 5, y + 5, w - 10, h - 10, '#6a4a3c'); r(x + 9, y + 9, w - 18, h - 18, '#4a2430');
    for (let k = 0; k < 5; k++) oval(x + w / 2, y + 25 + k * 35, 12, 8, '#6a4a3c');
  }
  for (const x of [-760, -520, -280, -40, 180, 740]) {
    oval(x + 5, 812, 38, 20, '#120e17'); oval(x, 800, 34, 18, '#3c2420'); oval(x, 796, 34, 18, '#7a3038'); oval(x - 4, 793, 24, 11, '#93434a');
  }

  // drop shadows, then the cupboard fronts under every edge that faces us
  for (const [x, y, w, h] of map.walk.slice(0, 6)) r(x + 14, y + 14, w, h + 62, 'rgba(8,5,12,0.55)');
  const front = (x, y, w) => {
    r(x, y, w, 62, '#2f5156');
    for (let k = 0; k * 64 < w; k++) {
      const a = x + k * 64;
      const b = Math.min(64, w - k * 64);
      r(a, y, 1, 62, '#1b3035');
      if (b < 30) continue;
      r(a + 5, y + 14, b - 10, 42, '#3c666a'); r(a + 5, y + 14, b - 10, 1, '#5b898a'); r(a + 8, y + 18, b - 16, 34, '#34595e');
      r(a + (k % 2 ? 9 : b - 12), y + 28, 3, 8, '#d0a040');
    }
    r(x, y + 46, w, 16, 'rgba(12,8,18,0.45)');
    r(x, y, w, 8, '#553826'); r(x, y, w, 2, '#9c7654'); r(x, y + 8, w, 3, '#152226');
  };
  front(-620, -370, 1240); front(-290, 150, 580); front(-950, 700, 1280); front(560, 700, 390);

  // butcher-block staves; the side runs are laid the other way
  const wood = ['#79593f', '#735339', '#805f45', '#6d4e37', '#7b5840'];
  for (const [x, y, w, h] of map.walk.slice(0, 6)) {
    const up = h > w;
    const x0 = Math.max(x, X); const y0 = Math.max(y, Y);
    const x1 = Math.min(x + w, X + CHUNK); const y1 = Math.min(y + h, Y + CHUNK);
    if (x1 <= x0 || y1 <= y0) continue;
    g.save();
    g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    const A = up ? x0 : y0; const A1 = up ? x1 : y1; const B = up ? y0 : x0; const B1 = up ? y1 : x1;
    const s = (a, b, da, db, col) => (up ? r(a, b, da, db, col) : r(b, a, db, da, col));
    for (let i = Math.floor(A / 16); i * 16 < A1; i++) {
      const off = Math.floor(hash2(i, up ? 1 : 2, 70) * 110);
      for (let j = Math.floor((B - off) / 110); j * 110 + off < B1; j++) {
        const a = i * 16; const b = j * 110 + off; const q = hash2(i, j, 71 + up);
        s(a, b, 16, 110, wood[(q * wood.length) | 0]);
        s(a, b, 1, 110, '#8b6a4d'); s(a + 15, b, 1, 110, '#593e2b'); s(a, b, 16, 1, '#593e2b');
        for (let k = 0; k < 5; k++) s(a + 3 + ((hash2(i, j, 80 + k) * 11) | 0), b + ((hash2(i, j, 90 + k) * 80) | 0), 1, 12 + ((hash2(i, j, 85 + k) * 18) | 0), k % 2 ? '#8b6a4d' : '#654630');
        if (q > 0.93) { s(a + 5, b + 40, 6, 8, '#593e2b'); s(a + 7, b + 42, 2, 4, '#41291c'); }
      }
    }
    g.restore();
  }
  // crumbs, flour and spills
  for (let j = Math.floor(Y / 64) - 1; j * 64 < Y + CHUNK; j++)
    for (let i = Math.floor(X / 64) - 1; i * 64 < X + CHUNK; i++) {
      const h = (k) => hash2(i, j, k);
      const x = i * 64 + 12 + Math.floor(h(1) * 40); const y = j * 64 + 12 + Math.floor(h(2) * 40);
      const clear = [-1, 1].every((a) => [-1, 1].every((b) => map.walk.slice(0, 6).some((q) => inRect(x + a * 26, y + b * 18, q)))) && !map.solid.some((q) => inRect(x, y, [q[0] - 28, q[1], q[2] + 56, q[3] + 20]));
      if (!clear) continue;
      const d = h(3);
      if (d < 0.05) { oval(x, y, 22, 12, '#94806c'); oval(x - 3, y - 1, 14, 7, '#b5a58f'); }
      else if (d < 0.1) { pxRing(g, x, y, 17, 12, '#4a3020', 2); pxRing(g, x + 1, y, 15, 11, '#5f4230', 1, 2); }
      else if (d < 0.14) { oval(x, y, 16, 9, '#6a2228'); oval(x - 3, y - 2, 8, 3, '#8d3a3e'); }
      for (let k = 0; k < 3; k++) { const bx = x + ((h(10 + k) - 0.5) * 44 | 0); const by = y + ((h(20 + k) - 0.5) * 34 | 0); const q = h(30 + k); if (q < 0.3) r(bx, by, 3, 2, '#c09a62'); else if (q < 0.5) r(bx, by, 2, 2, '#241a1a'); else if (q < 0.7) { r(bx, by, 4, 2, '#3d6e3c'); r(bx + 1, by - 1, 2, 1, '#62964e'); } }
    }

  // bright lip wherever the counter ends
  const hi = '#b98f66';
  for (const [x, y, w] of [[-620, 370, 950], [560, 370, 60], [-290, -150, 580]]) { r(x, y, w, 2, hi); r(x, y + 2, w, 1, '#593e2b'); }
  for (const [x, y, h] of [[-620, -370, 740], [290, -150, 300], [330, 370, 330]]) { r(x - 3, y, 3, h, '#553826'); r(x - 4, y, 1, h, hi); }
  for (const [x, y, h] of [[620, -370, 740], [-290, -150, 300], [560, 370, 330]]) { r(x, y, 2, h, hi); r(x + 2, y, 1, h, '#593e2b'); }

  // cutting boards as bridges
  for (const [x, y, w, h] of map.walk.slice(6)) {
    const up = h > w;
    r(x + 8, y + 12, w, h + 6, 'rgba(8,5,12,0.4)');
    r(x, y, w, h + 7, '#6a4424'); r(x, y, w, h, '#b08352'); r(x, y, w, 2, '#d8b07c'); r(x, y, 2, h, '#c99c68'); r(x + w - 2, y, 2, h, '#8a6038');
    for (let k = 10; k < (up ? w : h) - 4; k += 11) up ? r(x + k, y + 4, 1, h - 8, '#9c7144') : r(x + 4, y + k, w - 8, 1, '#9c7144');
    r(x + 7, y + 7, w - 14, 1, '#94693e'); r(x + 7, y + h - 8, w - 14, 1, '#c99c68'); r(x + 7, y + 7, 1, h - 14, '#94693e'); r(x + w - 8, y + 7, 1, h - 14, '#c99c68');
    if (up) oval(x + w / 2, y + 16, 12, 4, '#5a3a20'); else oval(x + 16, y + h / 2, 4, 12, '#5a3a20');
  }

  // glass hob on the left run
  r(-898, -138, 216, 280, '#3a2a22'); r(-900, -142, 216, 280, '#191a24'); r(-900, -142, 216, 2, '#5f6478'); r(-900, -142, 2, 280, '#41455a');
  for (const [x, y, s, hot] of [[-846, -78, 38, 1], [-738, -78, 28, 0], [-846, 38, 28, 0], [-738, 38, 38, 1]]) {
    oval(x, y, s + 3, s * 0.8 + 3, '#30333f'); oval(x, y, s, s * 0.8, hot ? '#6e1e1c' : '#20212c');
    for (let k = s - 6; k > 4; k -= 8) if (x + s > X && x - s < X + CHUNK) pxRing(g, x, y, k, k * 0.8, hot ? '#e2582c' : '#3a3d4c', 2);
  }
  for (let k = 0; k < 4; k++) { oval(-852 + k * 40, 112, 8, 6, '#8f9bb3'); r(-853 + k * 40, 107, 2, 6, '#191a24'); }

  // walls: plaster on the sides, tiles, window and cupboards at the back
  for (const s of [-1, 1]) {
    const x = s < 0 ? -990 : 950;
    r(x, -960, 40, 1760, '#8a7f86'); r(s < 0 ? x + 36 : x, -960, 4, 1760, '#b5a9a8'); r(s < 0 ? x : x + 37, -960, 3, 1760, '#5c5260');
    r(s < 0 ? -950 : 938, -692, 12, 1392, 'rgba(20,10,14,0.3)');
    r(s < 0 ? -1400 : 990, -1200, 410, 2600, '#17121d'); r(x, 800, 40, 18, '#4a4150');
  }
  r(-950, -850, 1900, 158, '#6f7f86');
  for (let j = 0; j < 10; j++) for (let i = -40; i < 40; i++) {
    const x = i * 30 + (j % 2) * 15; const y = -850 + j * 15;
    if (x < -950 || x + 29 > 950) continue;
    const q = hash2(i, j, 99);
    r(x, y, 29, 14, q < 0.08 ? '#7fa8a6' : q < 0.5 ? '#a9b5b4' : '#b4bfbd'); r(x, y, 29, 1, '#d0d8d4'); r(x, y + 13, 29, 1, '#8b999b');
  }
  r(-950, -700, 1900, 8, '#553826'); r(-950, -700, 1900, 2, '#9c7654'); r(-950, -692, 1900, 9, 'rgba(20,10,14,0.35)');
  for (let x = -950; x < 950; x += 100) {
    if (x > -200 && x < 150) continue;
    r(x, -1010, 100, 152, '#2f5156'); r(x, -1010, 2, 152, '#1b3035'); r(x + 9, -1000, 82, 130, '#3c666a'); r(x + 9, -1000, 82, 2, '#5b898a'); r(x + 15, -992, 70, 116, '#34595e');
    r(x + ((x / 50) % 4 ? 16 : 80), -896, 4, 14, '#d0a040'); r(x, -858, 100, 8, '#1b3035');
  }
  // window over the sink, moon outside
  r(-150, -1010, 300, 290, '#5a3d2c'); r(-150, -1010, 300, 3, '#9c7654'); r(-138, -1000, 276, 268, '#1c1638');
  for (let k = 0; k < 24; k++) r(-130 + Math.floor(hash2(k, 5) * 260), -990 + Math.floor(hash2(k, 6) * 200), 1, 1, '#d8c8f0');
  oval(50, -850, 46, 46, '#ffc878'); oval(44, -856, 38, 38, '#ffe0a0');
  for (let k = 0; k < 9; k++) { const q = 30 + Math.floor(hash2(k, 7) * 50); r(-138 + k * 31, -732 - q, 28, q, '#100b20'); r(-128 + k * 31, -724 - q, 4, 6, '#e0a021'); }
  r(-4, -1000, 8, 268, '#75543b'); r(-138, -870, 276, 8, '#75543b'); r(-158, -732, 316, 12, '#846044'); r(-158, -732, 316, 2, '#b98f66');
  // rail of tools and a shelf
  r(-620, -826, 340, 4, '#59627c'); r(-620, -826, 340, 1, '#c5d0de');
  ['pan', 'ladle', 'whisk', 'cleaver', 'cutter', 'pin'].forEach((n, i) => { r(-597 + i * 56, -824, 2, 8, '#8f9bb3'); spr('i_' + n, -606 + i * 56, -818); });
  r(260, -742, 380, 8, '#846044'); r(260, -742, 380, 2, '#b98f66'); r(260, -734, 380, 4, '#4a3a34');
  ['jar', 'mug', 'shaker', 'jar', 'plates', 'crock'].forEach((n, i) => spr(n, 272 + i * 58, -742 - SPR[n].h + 1));

  // sink with running tap
  r(-146, -692, 292, 146, '#59627c'); r(-146, -692, 292, 2, '#f4f8ff'); r(-146, -548, 292, 3, '#2f3447');
  for (const x of [-134, 6]) {
    r(x, -670, 128, 112, '#2f3447'); r(x + 3, -662, 122, 101, '#8f9bb3'); r(x + 3, -662, 122, 16, '#59627c'); r(x + 10, -644, 108, 78, '#a8b4c6');
    if (x < 0) { r(x + 6, -644, 116, 80, '#3f7ea0'); r(x + 6, -644, 116, 2, '#8fd0e0'); for (let k = 0; k < 13; k++) oval(x + 18 + hash2(k, 11) * 94, -634 + hash2(k, 12) * 60, 5 + hash2(k, 13) * 8, 4 + hash2(k, 13) * 5, k % 3 ? '#dfeef2' : '#ffffff'); }
    else { oval(x + 64, -606, 9, 6, '#2f3447'); oval(x + 64, -606, 5, 3, '#59627c'); }
  }
  r(-5, -724, 10, 44, '#c5d0de'); r(-5, -724, 3, 44, '#ffffff'); r(-46, -728, 51, 8, '#c5d0de'); r(-46, -728, 51, 2, '#ffffff'); r(-46, -722, 8, 16, '#8f9bb3'); r(-44, -706, 4, 66, '#9adbe8');
  oval(-20, -684, 7, 5, '#d63b2f'); oval(20, -684, 7, 5, '#3f7ee0');

  // fridge in the back corner
  r(772, -1020, 178, 500, '#2f3447'); r(778, -1016, 168, 488, '#c9cfdc'); r(778, -1016, 6, 488, '#f4f8ff'); r(934, -1016, 12, 488, '#8f9bb3');
  r(778, -800, 168, 5, '#59627c'); r(792, -880, 6, 64, '#59627c'); r(792, -780, 6, 96, '#59627c'); r(778, -534, 168, 14, '#2f3447'); r(760, -520, 190, 12, 'rgba(20,10,14,0.35)');
  r(840, -770, 44, 54, '#fff6dc'); r(856, -774, 10, 8, '#d63b2f'); r(846, -756, 30, 2, '#a3a3bd'); r(846, -748, 24, 2, '#a3a3bd'); r(846, -740, 28, 2, '#a3a3bd');
  r(890, -690, 20, 12, '#4fa03a'); r(824, -660, 14, 14, '#ffd24a');
  return c;
}

const FLOORS = { counter: buildCounterFloor, wood: buildWoodFloor };

function drawFloor(ctx, camX, camY) {
  const { w, h } = G.view;
  const x0 = Math.floor((camX - w / 2) / CHUNK);
  const y0 = Math.floor((camY - h / 2) / CHUNK);
  const x1 = Math.floor((camX + w / 2) / CHUNK);
  const y1 = Math.floor((camY + h / 2) / CHUNK);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const key = G.map + x + ',' + y;
      let c = chunks.get(key);
      if (!c) {
        if (chunks.size > 60) chunks.delete(chunks.keys().next().value);
        c = FLOORS[MAPS[G.map].floor](x, y);
        chunks.set(key, c);
      }
      ctx.drawImage(c, x * CHUNK, y * CHUNK);
    }
}

// ---------------------------------------------------------------- world
function drawWorld(ctx) {
  const { w, h } = G.view;
  const p = G.p;
  const t = G.clock;
  const sx = G.shake > 0 ? Math.round(rand(-G.shake, G.shake) * 0.6) : 0;
  const sy = G.shake > 0 ? Math.round(rand(-G.shake, G.shake) * 0.6) : 0;
  const camX = Math.round(G.cam.x);
  const camY = Math.round(G.cam.y);
  ctx.save();
  ctx.translate(Math.floor(w / 2) - camX + sx, Math.floor(h / 2) - camY + sy);
  drawFloor(ctx, camX, camY);
  const vis = (o, m) => Math.abs(o.x - camX) < w / 2 + m && Math.abs(o.y - camY) < h / 2 + m;

  for (const d of G.decals) {
    if (!vis(d, 20)) continue;
    ctx.globalAlpha = Math.min(0.42, d.life * 0.15);
    pxEllipse(ctx, d.x, d.y, d.r, d.r * 0.5, d.c);
    pxEllipse(ctx, d.x + d.r * 0.9, d.y - d.r * 0.3, d.r * 0.25, d.r * 0.18, d.c);
  }
  ctx.globalAlpha = 1;

  for (const z of G.zones) if (vis(z, z.r)) drawZone(ctx, z, t);

  const mill = getWeapon('pepper');
  if (mill) {
    const r = 42 * mill.s.area;
    ctx.globalAlpha = 0.2;
    pxEllipse(ctx, p.x, p.y + 4, r, r * 0.92, '#d7c8a0');
    ctx.globalAlpha = 0.55;
    pxRing(ctx, p.x, p.y + 4, r, r * 0.92, '#f3dfb8', 1, 4);
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4 + t * (0.5 + (i % 3) * 0.25);
      const d = r * Math.sqrt(((i * 0.37 + t * 0.12) % 1) * 0.94);
      ctx.fillStyle = i % 3 ? '#2a2030' : '#7a6a58';
      ctx.fillRect(Math.round(p.x + Math.cos(a) * d), Math.round(p.y + 4 + Math.sin(a) * d * 0.92), i % 4 ? 1 : 2, 1);
    }
    ctx.globalAlpha = 1;
  }

  for (const g of G.gems) {
    if (!vis(g, 10)) continue;
    const tier = g.v >= 10 ? 2 : g.v >= 3 ? 1 : 0;
    drawSpr(ctx, 'gem' + tier, 0, g.x, g.y + Math.sin(t * 4 + g.x) * 1.2, 0, 'n', g.sum ? 1.6 : 1);
  }
  for (const o of G.picks) {
    if (!vis(o, 20)) continue;
    const b = Math.abs(Math.sin(o.t * 3)) * -3;
    drawShadow(ctx, o.x, o.y + (o.k === 'chest' ? 12 : 7), o.k === 'chest' ? 14 : 5);
    if (o.k === 'chest') {
      ctx.globalAlpha = 0.25 + Math.sin(t * 5) * 0.1;
      pxEllipse(ctx, o.x, o.y, 24, 20, '#ffe45c');
      ctx.globalAlpha = 1;
      drawSpr(ctx, 'chest', 0, o.x, o.y);
    } else if (o.k === 'coin') drawSpr(ctx, 'coin', Math.floor(o.t * 8), o.x, o.y + b, 0, 'n', o.v > 1 ? 1.3 : 1);
    else drawSpr(ctx, o.k, 0, o.x, o.y + b);
  }

  // huge shots go under the crowd so the chef is never hidden
  const under = (s) => s.k === 'cyclone' || s.k === 'pizza';
  for (const s of G.shots) if (under(s) && vis(s, 80)) drawShot(ctx, s, t);

  // everything standing, sorted by feet
  const list = [];
  const i0 = Math.floor((camX - w / 2 - 40) / PROP_CELL);
  const i1 = Math.floor((camX + w / 2 + 40) / PROP_CELL);
  const j0 = Math.floor((camY - h / 2 - 10) / PROP_CELL);
  const j1 = Math.floor((camY + h / 2 + 60) / PROP_CELL);
  for (let j = j0 - 1; j <= j1 + 1; j++)
    for (let i = i0 - 1; i <= i1 + 1; i++) {
      const q = propAt(i, j);
      if (q) list.push({ y: q.y + 4, q });
    }
  for (const e of G.enemies) if (vis(e, 50)) list.push({ y: e.y + (SPR[e.type].h / 2) * e.scale, e });
  for (const s of G.shots) if (s.k === 'cooker' || s.k === 'hotpot') list.push({ y: s.y + 8, s });
  list.push({ y: p.y + 15, p });
  list.sort((a, b) => a.y - b.y);
  for (const o of list) {
    if (o.e) drawEnemy(ctx, o.e, t);
    else if (o.p) drawPlayer(ctx, t);
    else if (o.q) {
      drawShadow(ctx, o.q.x, o.q.y + 4, o.q.rx + 3);
      drawSpr(ctx, o.q.s, Math.floor(t * 6), o.q.x, o.q.y + 5 - o.q.h / 2);
    } else drawPot(ctx, o.s, t);
  }

  for (const s of G.shots) if (!under(s) && vis(s, 80)) drawShot(ctx, s, t);
  for (const s of G.eshots) {
    if (!vis(s, 10)) continue;
    const pulse = Math.sin(t * 16) > 0;
    pxEllipse(ctx, s.x, s.y, s.r + 4, s.r + 4, pulse ? 'rgba(255,60,60,0.5)' : 'rgba(255,220,120,0.4)');
    drawSprRot(ctx, s.spr, s.x, s.y, s.t * 5);
  }
  for (const f of G.fx) if (vis(f, 180)) drawFx(ctx, f);

  // health bar under the chef
  const hpw = 22;
  const bx = Math.round(p.x - hpw / 2);
  const by = Math.round(p.y + 19);
  ctx.fillStyle = '#140c1c';
  ctx.fillRect(bx - 1, by - 1, hpw + 2, 4);
  ctx.fillStyle = '#4a1018';
  ctx.fillRect(bx, by, hpw, 2);
  ctx.fillStyle = '#e8362e';
  ctx.fillRect(bx, by, Math.ceil(hpw * clamp(p.hp / p.maxHp, 0, 1)), 2);

  for (const x of G.texts) {
    ctx.globalAlpha = clamp(x.life * 5, 0, 1);
    drawText(ctx, x.str, x.x, x.y, { color: x.color, outline: '#140c1c', align: 'center', scale: x.scale });
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // chest and boss pointers at the screen edge
  for (const o of G.picks) if (o.k === 'chest' && !vis(o, -6)) edgeArrow(ctx, o, camX, camY, '#ffd24a');
  for (const e of G.enemies) if (e.boss && !vis(e, 0)) edgeArrow(ctx, e, camX, camY, '#ff4a3a');

  if (G.hurtT > 0) {
    ctx.globalAlpha = G.hurtT * 0.9;
    ctx.fillStyle = '#b0101c';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
    ctx.fillRect(0, 0, 6, h);
    ctx.fillRect(w - 6, 0, 6, h);
    ctx.globalAlpha = 1;
  }
  if (G.freezeT > 0) {
    ctx.fillStyle = 'rgba(120,200,255,0.12)';
    ctx.fillRect(0, 0, w, h);
  }
  if (G.whiteT > 0) {
    ctx.globalAlpha = clamp(G.whiteT * 1.8, 0, 0.7);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  if (G.state === 'dying') {
    ctx.globalAlpha = clamp(1 - G.dyingT / 1.6, 0, 0.75);
    ctx.fillStyle = '#2a0410';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}

function edgeArrow(ctx, o, camX, camY, color) {
  const { w, h } = G.view;
  const a = Math.atan2(o.y - camY, o.x - camX);
  const k = Math.min((w / 2 - 16) / Math.abs(Math.cos(a) || 1e-6), (h / 2 - 30) / Math.abs(Math.sin(a) || 1e-6));
  const x = w / 2 + Math.cos(a) * k;
  const y = h / 2 + Math.sin(a) * k;
  for (let i = 0; i < 6; i++) {
    const s = 6 - i;
    ctx.fillStyle = i === 0 ? '#140c1c' : color;
    ctx.fillRect(Math.round(x + Math.cos(a) * i * 1.5 - s / 2), Math.round(y + Math.sin(a) * i * 1.5 - s / 2), s, s);
  }
}

function drawPlayer(ctx, t) {
  const p = G.p;
  drawShadow(ctx, p.x, p.y + 14, 8);
  if (G.state === 'dying') {
    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y + 8));
    ctx.rotate(-Math.min(1, (1.6 - G.dyingT) * 3) * (Math.PI / 2));
    ctx.drawImage(SPR[p.chef].f[0].r[0], -9, -24);
    ctx.restore();
    return;
  }
  if (p.inv > 0.3 && Math.floor(t * 14) % 2) ctx.globalAlpha = 0.5;
  drawSpr(ctx, p.chef, p.moving ? 1 + (Math.floor(p.anim) % 4) : 0, p.x, p.y, p.face < 0, p.hurtT > 0 ? 'r' : 'n');
  ctx.globalAlpha = 1;
}

function drawEnemy(ctx, e, t) {
  const s = SPR[e.type];
  if (e.prop) {
    drawShadow(ctx, e.x, e.y + 8, 10);
    return drawSpr(ctx, MAPS[G.map].crate, 0, e.x, e.y);
  }
  if (e.st === 'mist') {
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 7; i++) pxEllipse(ctx, e.x + Math.sin(t * 5 + i * 2) * 20, e.y + Math.cos(t * 4 + i) * 22, 9, 7, i % 2 ? '#2c1230' : '#54265a');
    ctx.globalAlpha = 1;
    return;
  }
  const hh = (s.h / 2) * e.scale;
  drawShadow(ctx, e.x, e.y + hh - 1 + (e.fly ? 4 : 0), Math.min(26, e.r * 0.95));
  let { x, y } = e;
  if (e.st === 'wind') x += Math.sin(t * 60) * 2;
  if (e.fly) y += Math.sin(e.t * 4) * 2;
  const mode = e.flash > 0 ? 'w' : G.freezeT > 0 ? 'i' : e.st === 'wind' && Math.sin(t * 25) > 0 ? 'r' : 'n';
  if (e.elite) {
    ctx.globalAlpha = 0.3 + Math.sin(t * 6) * 0.1;
    pxEllipse(ctx, x, y + 2, e.r * 1.6, e.r * 1.6, '#ffd24a');
    ctx.globalAlpha = 1;
  }
  drawSpr(ctx, e.type, Math.floor(e.anim), x, y, e.face < 0, mode, e.scale);
  if (e.burnT > 0 && !e.flash) {
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(Math.round(x + Math.sin(t * 20 + e.id) * 5), Math.round(y - hh * 0.4), 2, 3);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(Math.round(x + Math.sin(t * 17 + e.id + 2) * 6), Math.round(y - hh * 0.1), 2, 2);
  }
  if (e.st === 'wind') drawText(ctx, '!', x, y - hh - 14, { color: '#ff4a3a', outline: '#140c1c', scale: 2, align: 'center' });
}

function drawPot(ctx, s, t) {
  const q = clamp(s.t / (s.t + s.life), 0, 1);
  drawShadow(ctx, s.x, s.y + 9, 10);
  const j = Math.sin(t * 70) * (1 + q * 2);
  const k = 1.1 + q * 0.35 + Math.sin(t * 30) * 0.05 * q;
  drawSpr(ctx, s.k === 'hotpot' ? 'i_hotpot' : 'i_cooker', 0, s.x + j, s.y, 0, 'n', k * (s.k === 'hotpot' ? 1.5 : 1));
  for (let i = 0; i < 3; i++) {
    const v = (t * 2.5 + i / 3) % 1;
    ctx.globalAlpha = 1 - v;
    ctx.fillStyle = '#f2f3fa';
    ctx.fillRect(Math.round(s.x + Math.sin(i * 9 + t * 9) * 4), Math.round(s.y - 12 - v * 16), 2 + i, 2);
  }
  ctx.globalAlpha = 1;
}

function drawZone(ctx, z, t) {
  const grow = clamp(Math.min(z.t * 6, z.life * 3), 0, 1);
  const r = z.r * grow;
  if (r < 2) return;
  if (z.k === 'fire') {
    ctx.globalAlpha = 0.45;
    pxEllipse(ctx, z.x, z.y + 3, r, r * 0.5, '#7a1a10');
    ctx.globalAlpha = 1;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + z.x;
      const fx = z.x + Math.cos(a) * r * 0.7;
      const fy = z.y + 3 + Math.sin(a) * r * 0.35;
      const f = 5 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 8 * grow;
      ctx.fillStyle = '#d63b2f';
      ctx.fillRect(Math.round(fx - 3), Math.round(fy - f * 0.7), 6, Math.round(f * 0.7));
      ctx.fillStyle = '#ee8420';
      ctx.fillRect(Math.round(fx - 2), Math.round(fy - f), 4, Math.round(f * 0.9));
      ctx.fillStyle = '#ffe45c';
      ctx.fillRect(Math.round(fx - 1), Math.round(fy - f * 0.6), 2, Math.round(f * 0.6));
    }
    return;
  }
  const lava = z.k === 'lava';
  ctx.globalAlpha = 0.88;
  pxEllipse(ctx, z.x, z.y, r, r * 0.72, lava ? '#8c1a10' : '#8a2a1c');
  pxEllipse(ctx, z.x, z.y, r * 0.88, r * 0.6, lava ? '#e0481c' : '#d0552c');
  pxEllipse(ctx, z.x - r * 0.08, z.y - r * 0.06, r * 0.66, r * 0.42, lava ? '#ff8a28' : '#ee8a42');
  pxEllipse(ctx, z.x - r * 0.15, z.y - r * 0.12, r * 0.32, r * 0.18, lava ? '#ffe45c' : '#ffc070');
  ctx.globalAlpha = 1;
  for (let i = 0; i < 5; i++) {
    const v = (t * 1.6 + i * 0.37 + z.x * 0.1) % 1;
    const bx = z.x + Math.sin(i * 12.9 + z.y) * r * 0.6;
    const by = z.y + Math.cos(i * 7.3 + z.x) * r * 0.36;
    const s = 1 + Math.round(v * 3);
    ctx.fillStyle = v > 0.85 ? '#ffffff' : lava ? '#fff3a6' : '#ffd9a0';
    ctx.fillRect(Math.round(bx), Math.round(by - v * 4), s, s);
  }
}

function drawShot(ctx, s, t) {
  switch (s.k) {
    case 'knife':
      if (s.gold) {
        ctx.globalAlpha = 0.5;
        drawSprRot(ctx, 'p_knife', s.x - s.vx * 0.025, s.y - s.vy * 0.025, s.ang, s.size);
        ctx.globalAlpha = 1;
      }
      drawSprRot(ctx, 'p_knife', s.x, s.y, s.ang, s.size);
      break;
    case 'pin': {
      drawShadow(ctx, s.x, s.y + 10 * s.size, 14 * s.size);
      ctx.globalAlpha = clamp(s.life * 6, 0, 1);
      drawSprRot(ctx, 'p_pin', s.x, s.y, s.ang, s.size, Math.floor(t * 14));
      ctx.globalAlpha = 1;
      break;
    }
    case 'cutter': drawSprRot(ctx, 'p_cutter', s.x, s.y, s.ang, s.size); break;
    case 'pizza':
      drawShadow(ctx, s.x, s.y + 22 * s.size, 24 * s.size);
      drawSprRot(ctx, 'p_pizza', s.x, s.y, s.ang, s.size);
      break;
    case 'toast': drawSprRot(ctx, 'p_toast', s.x, s.y, s.ang, s.size); break;
    case 'croque': drawSprRot(ctx, 'p_croque', s.x, s.y, Math.sin(s.t * 12) * 0.4, s.size); break;
    case 'cleaver': drawSprRot(ctx, 'p_cleaver', s.x, s.y, s.ang, s.size, 0, 0.5, 0.5, s.spin < 0); break;
    case 'whisk':
      if (s.phase === 'stay') {
        for (let i = 0; i < 3; i++) {
          const v = (t * 1.8 + i / 3) % 1;
          ctx.globalAlpha = v * 0.6;
          pxRing(ctx, s.x, s.y, s.pull * (1 - v), s.pull * (1 - v) * 0.8, '#dfe8ff', 1, 3);
        }
        ctx.globalAlpha = 1;
      }
      drawSprRot(ctx, 'p_whisk', s.x, s.y, s.ang, s.size, Math.floor(t * 16));
      break;
    case 'glob': {
      drawShadow(ctx, s.x, s.y, 5);
      const c = s.src === 'hotpot' ? 1.4 : 1;
      drawSprRot(ctx, 'p_glob', s.x, s.y - s.z, 0, c);
      break;
    }
    case 'fork':
      drawShadow(ctx, s.x, s.y + 4, 10 * s.size * clamp(s.t * 5, 0.2, 1));
      drawSprRot(ctx, 'p_fork', s.x, s.y - s.z - 12, 0, s.size);
      break;
    case 'pan':
    case 'flambe': {
      const q = s.q || 0;
      const hot = s.k === 'flambe';
      const cols = hot ? ['#b0240f', '#ee8420', '#ffe45c'] : ['#8f9bb3', '#dfe6f2', '#ffffff'];
      const span = hot ? 1.5 : 1.7;
      const start = s.mid - s.dir * s.half;
      const len = Math.min(span, q * 2 * s.half);
      for (let k = 0; k < len; k += 2.2 / s.R) {
        const a = s.ang - s.dir * k;
        const f = 1 - k / span;
        if (f <= 0 || (a - start) * s.dir < 0) break;
        const th = s.R * 0.36 * f;
        ctx.globalAlpha = 0.75 * f + 0.1;
        ctx.fillStyle = cols[f > 0.75 ? 2 : f > 0.4 ? 1 : 0];
        for (let r = s.R - th; r < s.R; r += 2) ctx.fillRect(Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r), 2, 2);
      }
      ctx.globalAlpha = 1;
      const spr = hot ? 'p_flambe' : 'p_pan';
      const sc = s.R / (hot ? 62 : 50);
      drawSprRot(ctx, spr, s.x + Math.cos(s.ang) * 8, s.y + Math.sin(s.ang) * 8, s.ang, sc, 0, 0, 0.5);
      break;
    }
    case 'cyclone': {
      const k = s.size;
      drawShadow(ctx, s.x, s.y + 30 * k, 18 * k);
      for (let i = 0; i < 9; i++) {
        const v = i / 8;
        const yy = s.y + 28 * k - v * 62 * k;
        const rr = (7 + v * 27) * k;
        const ox = Math.sin(t * 7 + i * 0.8) * 5 * k;
        ctx.globalAlpha = 0.72;
        pxEllipse(ctx, s.x + ox, yy, rr, 5 * k, i % 2 ? '#a85c26' : '#d9903c');
        pxEllipse(ctx, s.x + ox - rr * 0.2, yy - 1, rr * 0.7, 2.6 * k, '#ffd98a');
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 14; i++) {
        const a = t * 8 + i * 1.9;
        const v = (i * 0.31 + t * 0.5) % 1;
        ctx.fillStyle = i % 3 ? '#4a1a14' : '#d63b2f';
        ctx.fillRect(Math.round(s.x + Math.cos(a) * (10 + v * 30) * k), Math.round(s.y + 28 * k - v * 62 * k + Math.sin(a) * 4), 2, 2);
      }
      break;
    }
  }
}

function drawFx(ctx, f) {
  switch (f.k) {
    case 'p':
      ctx.fillStyle = f.c;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.sz, f.sz);
      break;
    case 'fl': {
      const v = 1 - f.life / f.max;
      const s = Math.round(2 + v * 7);
      ctx.globalAlpha = v > 0.75 ? 0.55 : 0.95;
      ctx.fillStyle = v < 0.15 ? '#ffffff' : v < 0.4 ? '#ffe45c' : v < 0.65 ? '#ff9a2e' : v < 0.85 ? '#d63b2f' : '#4a3a4a';
      ctx.fillRect(Math.round(f.x - s / 2), Math.round(f.y - s / 2), s, s);
      ctx.globalAlpha = 1;
      break;
    }
    case 'ring': {
      const v = 1 - f.life / f.max;
      ctx.globalAlpha = 1 - v;
      pxRing(ctx, f.x, f.y, f.r * v, f.r * v, f.c, 3);
      ctx.globalAlpha = 1;
      break;
    }
    case 'boom': {
      const v = 1 - f.life / f.max;
      const r = f.r * Math.min(1, 0.4 + v * 1.1);
      ctx.globalAlpha = (1 - v) * 0.9;
      pxEllipse(ctx, f.x, f.y, r, r, v < 0.25 ? '#ffffff' : '#ee6a20');
      if (v >= 0.15) pxEllipse(ctx, f.x, f.y, r * 0.78, r * 0.78, '#ffb347');
      pxEllipse(ctx, f.x, f.y, r * 0.5 * (1 - v), r * 0.5 * (1 - v), '#fff8d0');
      ctx.globalAlpha = 1;
      pxRing(ctx, f.x, f.y, r, r, '#fff3a6', 2, 1.4);
      break;
    }
    case 'die': {
      const v = f.life / f.max;
      const s = SPR[f.spr];
      const w = s.w * f.scale * (1 + (1 - v) * 0.35);
      const h = s.h * f.scale * v;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(s.f[0].w[f.flip ? 1 : 0], Math.round(f.x - w / 2), Math.round(f.y + (s.h * f.scale) / 2 - h), Math.round(w), Math.max(1, Math.round(h)));
      ctx.globalAlpha = 1;
      break;
    }
    case 'forkstuck':
      ctx.globalAlpha = clamp(f.life * 5, 0, 1);
      drawSprRot(ctx, 'p_fork', f.x, f.y - 10, Math.sin(f.life * 60) * 0.08, f.size);
      ctx.globalAlpha = 1;
      break;
  }
}

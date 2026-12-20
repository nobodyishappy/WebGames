'use strict';
// 5x7 bitmap font (column bytes, LSB on top), drawn from cached colour atlases.

const FONT_HEX =
  '0000000000' + '00005F0000' + '0007000700' + '147F147F14' + '242A7F2A12' + '2313086462' + '3649562050' + '0008070300' +
  '001C224100' + '0041221C00' + '2A1C7F1C2A' + '08083E0808' + '0080703000' + '0808080808' + '0000606000' + '2010080402' +
  '3E5149453E' + '00427F4000' + '7249494946' + '2141494D33' + '1814127F10' + '2745454539' + '3C4A494931' + '4121110907' +
  '3649494936' + '464949291E' + '0000140000' + '0040340000' + '0008142241' + '1414141414' + '0041221408' + '0201590906' +
  '3E415D594E' + '7C1211127C' + '7F49494936' + '3E41414122' + '7F4141413E' + '7F49494941' + '7F09090901' + '3E41415173' +
  '7F0808087F' + '00417F4100' + '2040413F01' + '7F08142241' + '7F40404040' + '7F021C027F' + '7F0408107F' + '3E4141413E' +
  '7F09090906' + '3E4151215E' + '7F09192946' + '2649494932' + '03017F0103' + '3F4040403F' + '1F2040201F' + '3F4038403F' +
  '6314081463' + '0304780403' + '6159494D43' + '007F414141' + '0204081020' + '004141417F' + '0402010204' + '4040404040' +
  '0003070800' + '2054547840' + '7F28444438' + '3844444428' + '384444287F' + '3854545418' + '00087E0902' + '18A4A49C78' +
  '7F08040478' + '00447D4000' + '2040403D00' + '7F10284400' + '00417F4000' + '7C04780478' + '7C08040478' + '3844444438' +
  'FC18242418' + '18242418FC' + '7C08040408' + '4854545424' + '04043F4424' + '3C4040207C' + '1C2040201C' + '3C4030403C' +
  '4428102844' + '4C9090907C' + '4464544C44' + '0008364100' + '0000770000' + '0041360800' + '0201020402';

const GLYPHS = [];
for (let i = 0; i < FONT_HEX.length / 10; i++) {
  const cols = [];
  for (let c = 0; c < 5; c++) cols.push(parseInt(FONT_HEX.substr(i * 10 + c * 2, 2), 16));
  let a = 0;
  let b = 4;
  while (a < 4 && !cols[a]) a++;
  while (b > 0 && !cols[b]) b--;
  if (i === 0) GLYPHS.push({ cols, a: 0, w: 2 });
  else GLYPHS.push({ cols, a, w: b - a + 1 });
}
// Digits keep a fixed width so timers and counters do not jitter.
for (let i = 16; i <= 25; i++) {
  GLYPHS[i].a = 0;
  GLYPHS[i].w = 5;
}

const CELL_W = 8;
const CELL_H = 11;
const atlasCache = new Map();

function fontAtlas(color, outline) {
  const key = color + '|' + (outline || '');
  let c = atlasCache.get(key);
  if (c) return c;
  c = makeCanvas(CELL_W * GLYPHS.length, CELL_H);
  const g = c.getContext('2d');
  const plot = (dx, dy, col) => {
    g.fillStyle = col;
    GLYPHS.forEach((gl, i) => {
      for (let x = 0; x < gl.w; x++)
        for (let y = 0; y < 8; y++)
          if (gl.cols[gl.a + x] & (1 << y)) g.fillRect(i * CELL_W + 1 + x + dx, 1 + y + dy, 1, 1);
    });
  };
  if (outline) {
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) plot(dx, dy, outline);
  }
  plot(0, 0, color);
  atlasCache.set(key, c);
  return c;
}

const glyphIndex = (ch) => {
  const i = ch.charCodeAt(0) - 32;
  return i >= 0 && i < GLYPHS.length ? i : 31;
};

function textWidth(str, scale = 1) {
  let w = 0;
  for (const ch of str) w += GLYPHS[glyphIndex(ch)].w + 1;
  return Math.max(0, w - 1) * scale;
}

/**
 * Draw bitmap text. opts: color, outline, shadow, scale, align ('left'|'center'|'right').
 * y is the top of the capital letters.
 */
function drawText(ctx, str, x, y, opts = {}) {
  str = String(str);
  const { color = '#fff', outline = null, shadow = null, scale = 1, align = 'left' } = opts;
  const w = textWidth(str, scale);
  if (align === 'center') x -= w / 2;
  else if (align === 'right') x -= w;
  x = Math.round(x);
  y = Math.round(y);
  if (shadow) drawText(ctx, str, x, y + scale, { color: shadow, scale });
  const atlas = fontAtlas(color, outline);
  for (const ch of str) {
    const i = glyphIndex(ch);
    const gl = GLYPHS[i];
    if (i)
      ctx.drawImage(atlas, i * CELL_W, 0, gl.w + 2, CELL_H, x - scale, y - scale, (gl.w + 2) * scale, CELL_H * scale);
    x += (gl.w + 1) * scale;
  }
  return w;
}

function wrapText(str, maxW, scale = 1) {
  const lines = [];
  let line = '';
  for (const word of str.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (line && textWidth(t, scale) > maxW) {
      lines.push(line);
      line = word;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

// Hand-drawn gothic capitals for the logo.
const LOGO_GLYPHS = {
  C: ['..######.#', '.###..####', '####...###', '###.....##', '###......#', '###.......', '###.......', '###......#', '###.....##', '####...###', '.###..###.', '..######..'],
  H: ['#####.#####', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.#########.', '.#########.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '#####.#####'],
  E: ['##########', '.###...###', '.###.....#', '.###..#...', '.###.##...', '.######...', '.######...', '.###.##...', '.###..#..#', '.###.....#', '.###...###', '##########'],
  F: ['##########', '.###...###', '.###.....#', '.###..#...', '.###.##...', '.######...', '.######...', '.###.##...', '.###..#...', '.###......', '.###......', '#####.....'],
  S: ['..######.#', '.###..####', '###.....##', '###......#', '#####.....', '.#######..', '..#######.', '.....#####', '#......###', '##.....###', '####..###.', '#.######..'],
  U: ['#####.#####', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '.###...###.', '..###.###..', '...#####...'],
  R: ['########...', '.###..###..', '.###...###.', '.###...###.', '.###..###..', '.#######...', '.######....', '.###.###...', '.###..###..', '.###..###..', '.###...###.', '#####..####'],
  V: ['#####.#####', '.###...###.', '.###...###.', '.###...###.', '..##...##..', '..###.###..', '..###.###..', '...##.##...', '...#####...', '....###....', '....###....', '.....#.....'],
  I: ['#####', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '#####'],
  O: ['...#####...', '..###.###..', '.###...###.', '###.....###', '###.....###', '###.....###', '###.....###', '###.....###', '###.....###', '.###...###.', '..###.###..', '...#####...'],
};

/** Render a logo word to a canvas at 1x: gradient fill, bevel, outline and drop shadow. */
function buildLogoWord(word, ramp) {
  const letters = [...word].map((c) => LOGO_GLYPHS[c]);
  const w = letters.reduce((s, l) => s + l[0].length + 1, 0) + 3;
  const h = 12 + 5;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const pts = [];
  let x = 2;
  for (const l of letters) {
    l.forEach((row, y) => [...row].forEach((ch, i) => ch === '#' && pts.push([x + i, y + 2])));
    x += l[0].length + 1;
  }
  g.fillStyle = '#0c0611';
  for (const [px, py] of pts) g.fillRect(px - 1, py - 1, 3, 5);
  g.fillStyle = '#4a0d18';
  for (const [px, py] of pts) g.fillRect(px, py + 1, 1, 1);
  const filled = new Set(pts.map(([a, b]) => a + ',' + b));
  for (const [px, py] of pts) {
    const t = (py - 2) / 12;
    g.fillStyle = ramp[Math.min(ramp.length - 1, Math.floor(t * ramp.length))];
    if (!filled.has(px - 1 + ',' + py) || !filled.has(px + ',' + (py - 1))) g.fillStyle = ramp[Math.max(0, Math.floor(t * ramp.length) - 1)];
    g.fillRect(px, py, 1, 1);
  }
  return c;
}

'use strict';
// All art is original and painted in code onto tiny pixel grids: shaded primitives plus
// ASCII maps for faces and costumes, then an automatic dark outline.

const OUT = '#140c1c';
const RAMP = {
  RED: ['#5a0f1c', '#9c1f26', '#d63b2f', '#f4714a', '#ffb08a'],
  GREEN: ['#173a1f', '#2a6a2c', '#4fa03a', '#8fd158', '#cdf08a'],
  ORANGE: ['#7a2c0e', '#bf5312', '#ee8420', '#ffb347', '#ffdf8f'],
  PURPLE: ['#2a1038', '#4d1f63', '#7a3a94', '#a866bd', '#d7a0e0'],
  TAN: ['#6b4a38', '#a67c5b', '#d9b88c', '#f3dfb8', '#fff6dc'],
  WHITE: ['#6d6a86', '#a3a3bd', '#d3d5e3', '#f2f3fa', '#ffffff'],
  STEEL: ['#2f3447', '#59627c', '#8f9bb3', '#c5d0de', '#f4f8ff'],
  IRON: ['#15141f', '#2a2a3a', '#424459', '#646a85', '#9aa3bd'],
  WOOD: ['#3e1f14', '#6d3a1f', '#9d5c2e', '#c98845', '#ebbb74'],
  GOLD: ['#6b3b0c', '#a8690f', '#e0a021', '#ffd24a', '#fff3a6'],
  YELLOW: ['#7d4f06', '#c08a0c', '#ecc022', '#ffe45c', '#fff8b8'],
  MEAT: ['#3b1212', '#6e2420', '#a8443a', '#d9776a', '#f7b5a5'],
  ONION: ['#5c2a52', '#9a5a86', '#d29cbc', '#f0d0de', '#fff2f8'],
  BLACK: ['#0d0a14', '#1b1626', '#2e273d', '#4a4060', '#6b6088'],
  BLUE: ['#14235c', '#2348a8', '#3f7ee0', '#7cc0ff', '#d4f0ff'],
  CRUST: ['#5c2e12', '#94521f', '#cc8436', '#efb95f', '#ffe3a0'],
  SKIN: ['#8a4a38', '#c07a58', '#eeb48a', '#ffd9b0', '#ffeed2'],
};
const R = RAMP;

class Px {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Array(w * h).fill(null);
  }
  set(x, y, c) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
    return this;
  }
  get(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null;
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }
  line(x0, y0, x1, y1, c, th = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(lerp(x0, x1, i / n));
      const y = Math.round(lerp(y0, y1, i / n));
      const o = Math.floor((th - 1) / 2);
      this.rect(x - o, y - o, th, th, c);
    }
    return this;
  }
  /** Shaded ellipsoid lit from the top left. */
  ball(cx, cy, rx, ry, ramp, clip) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        const r = nx * nx + ny * ny;
        if (r > 1 || (clip && !clip(x, y))) continue;
        const l = -nx * 0.5 - ny * 0.62 + Math.sqrt(1 - r) * 0.62;
        this.set(x, y, ramp[clamp(Math.floor(((l + 0.6) / 1.55) * ramp.length), 0, ramp.length - 1)]);
      }
    return this;
  }
  /** Filled polygon shaded across its bounding box (top left is bright). */
  poly(pts, ramp, bias = 0) {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    for (let y = Math.floor(y0); y <= y1; y++)
      for (let x = Math.floor(x0); x <= x1; x++) {
        let inside = false;
        const px = x + 0.5;
        const py = y + 0.5;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [ax, ay] = pts[i];
          const [bx, by] = pts[j];
          if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
        }
        if (!inside) continue;
        if (typeof ramp === 'string') this.set(x, y, ramp);
        else {
          const l = 0.85 + bias - ((px - x0) / (x1 - x0 || 1)) * 0.5 - ((py - y0) / (y1 - y0 || 1)) * 0.3;
          this.set(x, y, ramp[clamp(Math.floor(l * ramp.length), 0, ramp.length - 1)]);
        }
      }
    return this;
  }
  /** Stamp an ASCII map; '.' and ' ' are transparent. */
  map(x, y, rows, pal) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => pal[ch] && this.set(x + i, y + j, pal[ch])));
    return this;
  }
  /** Recolour only already painted pixels. */
  over(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.get(x + i, y + j)) this.set(x + i, y + j, c);
    return this;
  }
  outline(c = OUT) {
    const src = this.d.slice();
    const at = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && src[y * this.w + x];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.d[y * this.w + x] = c;
    return this;
  }
  canvas(tint) {
    const c = makeCanvas(this.w, this.h);
    const g = c.getContext('2d');
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const v = this.d[y * this.w + x];
        if (v) {
          g.fillStyle = tint || v;
          g.fillRect(x, y, 1, 1);
        }
      }
    return c;
  }
}

const SPR = {};
const flipCanvas = (c) => {
  const o = makeCanvas(c.width, c.height);
  const g = o.getContext('2d');
  g.translate(c.width, 0);
  g.scale(-1, 1);
  g.drawImage(c, 0, 0);
  return o;
};
const tintCanvas = (c, color, alpha) => {
  const o = makeCanvas(c.width, c.height);
  const g = o.getContext('2d');
  g.drawImage(c, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = alpha;
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return o;
};

/** Register a sprite: n frames, each with flipped / white-flash / frozen variants. */
function def(name, w, h, n, fn, opts = {}) {
  const frames = [];
  for (let f = 0; f < n; f++) {
    const p = new Px(w, h);
    fn(p, f);
    if (opts.outline !== null) p.outline(opts.outline || OUT);
    const c = p.canvas();
    const fl = flipCanvas(c);
    const fr = { n: [c, fl] };
    if (opts.actor) {
      fr.w = [tintCanvas(c, '#ffffff', 0.92), tintCanvas(fl, '#ffffff', 0.92)];
      fr.i = [tintCanvas(c, '#66c8ff', 0.6), tintCanvas(fl, '#66c8ff', 0.6)];
      fr.r = [tintCanvas(c, '#ff2030', 0.55), tintCanvas(fl, '#ff2030', 0.55)];
    }
    frames.push(fr);
  }
  SPR[name] = { f: frames, w, h, n };
}

/** Draw a sprite centred on (x, y). mode: n normal, w white flash, i frozen, r hurt. */
function drawSpr(ctx, name, frame, x, y, flip = 0, mode = 'n', scale = 1) {
  const s = SPR[name];
  const img = s.f[frame % s.n][mode][flip ? 1 : 0];
  if (scale === 1) ctx.drawImage(img, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
  else {
    const w = Math.round(s.w * scale);
    const h = Math.round(s.h * scale);
    ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  }
}
function drawSprRot(ctx, name, x, y, ang, scale = 1, frame = 0, ox = 0.5, oy = 0.5, flipY = false) {
  const s = SPR[name];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(ang);
  ctx.scale(scale, flipY ? -scale : scale);
  ctx.drawImage(s.f[frame % s.n].n[0], -s.w * ox, -s.h * oy);
  ctx.restore();
}

const BOB = [0, -1, 0, -1];

/** Two stubby feet, alternating with the walk frame. */
function feet(p, xa, xb, y, f, ramp, w = 4) {
  const ya = y - (f === 1 ? 2 : 0);
  const yb = y - (f === 3 ? 2 : 0);
  for (const [x, yy] of [[xa, ya], [xb, yb]]) {
    p.rect(x, yy, w, 2, ramp[2]);
    p.rect(x, yy + 2, w + 1, 1, ramp[1]);
    p.set(x, yy, ramp[3]);
  }
}

const ANGRY = ['kk.....kk', 'ykk...kky', 'yyk...kyy', '.........', '.kkkkkkk.', '.kwkwkwk.', '..kkkkk..'];
const FACE_PAL = { k: '#1c0a14', y: '#ffe45c', w: '#ffffff', r: '#e02a2a', c: '#8fe3ff' };

// ---------------------------------------------------------------- chefs
const CHEF_PAL = {
  w: '#c9cbe0', W: '#ffffff', s: '#8d8cab', h: '#5a2e1c', f: '#f2b98c', F: '#d8936a', k: '#20131f', K: '#453c5c',
  n: '#e08a64', m: '#3a1c12', r: '#b5202c', R: '#e8483f', b: '#6b3a20', B: '#95582e', g: '#8f90a8', G: '#c8cadb',
  y: '#ffd24a', p: '#f08c88', v: '#6f2f86', V: '#9c50b0', i: '#1f3a78', I: '#3560ac',
};
const CHEF_ART = {
  auguste: ['....wwWWWww.....', '..wwWWWWWWWww...', '.wWWWWWWWWWWWw..', '.wWWWwWWWwWWWw..', '.swWWwWWWwWWws..', '..swWwWWWwWws...', '...swwwwwwws....', '...swWWWWWWs....', '...ssssssssss...', '...hhhffffff....', '..hhhffffffff...', '..hhfffkffkf....', '..hFfffkffkfn...', '...ffffffffnn...', '...fffmmmmmmm...', '....ffmmfmmm....', '.....Ffffff.....', '...rrrRRRrr.....', '..wWWrrRrWWw....', '.wWWWWWWWWWWw...', '.wWWWWkWWkWWw...', '.wwWWWWWWWWww...', '.ffsWWkWWkWff...', '..fsWWWWWWWs....', '...sssssssss....'],
  nonna: ['.....gGGg.......', '....gGGGGg......', '....gGGGGg......', '....gggggggg....', '...gGGGGGGGGg...', '..gGGGGGGGGGGg..', '..gGGGgffffggg..', '..gGGffffffff...', '..gGfyyyfyyyf...', '..gGfykyfykyf...', '..ggfyyyfyyyfn..', '...gfpfffffpnn..', '....ffffrrrff...', '.....Ffffff.....', '....vVVVVVv.....', '...vVwwwwwVv....', '..vVVwWWWwVVv...', '..vVVwWWWwVVv...', '..vvVwWWWwVvv...', '..ffvwWWWwvff...', '..ffwwWWWwwff...', '...vwWWWWWwv....', '..vVwWWWWWwVv...', '..vVwwwwwwwVv...', '..vvvvvvvvvvv...'],
  jo: ['................', '....rRRRRRr.....', '...rRRRRRRRr....', '..rRRRrRRrRRr...', '..rRRRRRRRRRr...', '.rrrrrrrrrrrr...', 'rR.bbfffffff....', 'r..bBfffffffff..', '...bBffkffkff...', '...bBffkffkffn..', '...bBBfffffnnn..', '...bBBBbbbbbbb..', '...bBBBBmmmBBb..', '...bBBBBBBBBBb..', '....bBBBBBBBb...', '..rrrbBBBBBbrr..', '.rRrRkbBBBbkRrr.', '.rRRrkkbbbkkrRr.', '.rrRrkKKKKKkRrr.', '.rRRrkKKKKKkrRr.', '.fffrkKKKKKkfff.', '.fffrkkkkkkkfff.', '...rrkyykkkkr...', '....kkkkkkkk....', '....kkkkkkkk....'],
  ren: ['................', '.....kkkkkk.....', '...kkKKKKkkkk...', '..kkKKKKKKKkkk..', '..kkKKKkkkkkkk..', '..kkkkkkkkkkkk..', '.wwWWWWWRRRWWw..', 'wWwwwwwwrrrwww..', 'w..kkffffffff...', '...kffkkffkkf...', '...kfffkffkff...', '...fffffffffnn..', '....fffffffff...', '....ffffmmmff...', '.....Ffffff.....', '...iiwWfWwii....', '..iIIIwWwIIIi...', '.iIIIIIwIIIIIi..', '.iIiIIIiIIIiIi..', '.iIiIIIiIIIiIi..', '.ffiIIIiIIIiff..', '.ffiIIIiIIIiff..', '...wwwwwwwww....', '...iIIIiIIIi....', '...iIIIiIIIi....'],
};
const CHEF_LEGS = { auguste: ['#38406b', '#252a4a'], nonna: ['#f2b98c', '#d8936a'], jo: ['#3a5a8c', '#26406a'], ren: ['#2a2438', '#1b1626'] };

function buildChefs() {
  for (const id in CHEF_ART)
    def(
      id, 18, 31, 4,
      (p, f) => {
        const b = BOB[f];
        const [c, d] = CHEF_LEGS[id];
        const la = f === 1 ? 2 : f === 3 ? -1 : 0;
        const lb = f === 3 ? 2 : f === 1 ? -1 : 0;
        p.rect(5 + la, 25, 3, 3, c).rect(9 + lb, 25, 3, 3, d);
        p.rect(5 + la, 28 - (f === 3 ? 1 : 0), 4, 2, '#1c1222').rect(9 + lb, 28 - (f === 1 ? 1 : 0), 4, 2, '#2c1e33');
        p.map(1, 1 + b, CHEF_ART[id], CHEF_PAL);
      },
      { actor: true }
    );
}

// ---------------------------------------------------------------- enemies
function buildEnemies() {
  const A = { actor: true };

  def('tomato', 24, 24, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 6, 13, 19, f, R.RED);
    p.ball(12, 13 + b, 9.4, 7.8, R.RED);
    p.map(7, 2 + b, ['....g.....', '....g.....', '.g.gGg.gg.', 'gGGgGGGGg.', '.gG.GgG.Gg', '..g..g..g.'], { g: R.GREEN[1], G: R.GREEN[2] });
    p.map(8, 10 + b, ANGRY, FACE_PAL);
  }, A);

  def('bat', 30, 20, 4, (p, f) => {
    const up = [-5, 0, 5, 0][f];
    const W = [R.PURPLE[0], R.PURPLE[1], R.PURPLE[2]];
    for (const s of [-1, 1]) {
      const x = 15 + s * 3;
      p.poly([[x, 8], [x + s * 7, 5 + up], [x + s * 12, 8 + up], [x + s * 10, 9 + up], [x + s * 9, 13 + up * 0.6], [x + s * 6, 10 + up * 0.5], [x + s * 4, 13], [x, 12]], W, 0);
      p.line(x, 8, x + s * 7, 5 + up, R.PURPLE[3]);
    }
    p.ball(15, 8, 4.4, 5, R.RED);
    p.poly([[11, 9], [19, 9], [17, 15], [14, 18], [15, 14]], R.RED, -0.1);
    p.line(15, 3, 17, 1, R.GREEN[2], 2).rect(13, 3, 5, 1, R.GREEN[1]);
    p.map(12, 7, ['kk..kk', 'yk..ky', '......', '.kkkk.', '.w..w.'], FACE_PAL);
  }, A);

  def('mushroom', 26, 26, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 8, 14, 21, f, R.TAN);
    p.ball(13, 17 + b, 6, 6, R.TAN);
    p.rect(3, 12 + b, 20, 2, '#4a1830');
    p.ball(13, 12 + b, 11.4, 10, R.PURPLE, (x, y) => y < 12 + b);
    for (const [x, y, r] of [[8, 7, 2.2], [15, 5, 2.4], [19, 9, 1.8], [12, 10, 1.3]]) p.ball(x, y + b, r, r, [R.TAN[2], R.TAN[3], R.TAN[4]]);
    p.map(9, 14 + b, ['kk...kk', '.rk.kr.', '.......', '..kkk..', '.k...k.'], FACE_PAL);
  }, A);

  def('carrot', 26, 30, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 9, 14, 25, f, R.ORANGE, 3);
    p.poly([[6, 9 + b], [9, 7 + b], [18, 7 + b], [20, 9 + b], [18, 18 + b], [15, 26], [11, 26], [8, 18 + b]], R.ORANGE);
    for (const [x, y, w] of [[8, 19, 4], [14, 21, 3], [10, 23, 3], [16, 17, 2]]) p.rect(x, y + b, w, 1, R.ORANGE[1]);
    for (const [dx, dy, c] of [[-6, -5, 1], [-3, -7, 2], [0, -7, 3], [3, -7, 2], [6, -4, 1]]) p.line(13, 7 + b, 13 + dx, 8 + dy + b, R.GREEN[c], 2);
    const s = f === 1 ? -2 : f === 3 ? 2 : 0;
    p.line(7, 15 + b, 2, 13 + s, R.ORANGE[1], 2).line(19, 15 + b, 24, 13 - s, R.ORANGE[1], 2);
    p.map(9, 10 + b, ANGRY, FACE_PAL);
  }, A);

  def('onion', 26, 28, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 8, 14, 23, f, R.ONION);
    p.ball(13, 16 + b, 10, 8.6, R.ONION);
    p.poly([[9, 10 + b], [17, 10 + b], [14, 3 + b], [12, 3 + b]], R.ONION);
    for (const s of [-1, 1]) p.line(13 + s * 2, 8 + b, 13 + s * 7, 13 + b, R.ONION[1]).line(13 + s * 7, 13 + b, 13 + s * 7, 19 + b, R.ONION[1]);
    p.line(13, 4 + b, 10, 1 + b, R.GREEN[2], 1).line(13, 4 + b, 14, 1 + b, R.GREEN[3], 1).line(13, 4 + b, 17, 2 + b, R.GREEN[1], 1);
    p.map(9, 13 + b, ['.kk..kk..', 'k.k..k.k.', '.ck...ck.', '.c.....c.', '.c.kkk.c.', '..k...k..'], FACE_PAL);
  }, A);

  def('onionling', 18, 18, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 5, 10, 14, f, R.ONION, 2);
    p.ball(9, 10 + b, 6, 5.4, R.ONION);
    p.line(9, 5 + b, 8, 2 + b, R.GREEN[2], 1).line(9, 5 + b, 12, 2 + b, R.GREEN[3], 1);
    p.map(6, 9 + b, ['k...k', 'c...c', '.kkk.'], FACE_PAL);
  }, A);

  def('mustard', 22, 30, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 6, 12, 25, f, R.YELLOW);
    p.poly([[4, 13 + b], [7, 10 + b], [15, 10 + b], [18, 13 + b], [18, 25 + b], [4, 25 + b]], R.YELLOW);
    p.poly([[8, 10 + b], [14, 10 + b], [12, 3 + b], [10, 3 + b]], R.RED).rect(7, 9 + b, 8, 2, R.RED[1]);
    p.rect(10, 1 + b, 2, 2, R.YELLOW[3]);
    p.rect(5, 14 + b, 12, 8, '#fff6dc').rect(5, 21 + b, 12, 1, '#d9b88c');
    p.map(7, 14 + b, ['kk....kk', '.kk..kk.', '.rk..kr.', '........', '..kkkk..', '.k....k.'], FACE_PAL);
  }, A);

  def('fish', 32, 20, 4, (p, f) => {
    const b = [0, 1, 0, -1][f];
    const B = R.WHITE;
    p.line(6, 10 + b, 20, 10, B[2], 2);
    for (const [x, h] of [[9, 4], [13, 6], [17, 7]]) p.line(x, 10 - h, x + 1, 10, B[3]).line(x + 1, 10, x, 11 + h, B[1]);
    p.line(6, 10 + b, 1, 4 + b * 2, B[3], 2).line(6, 10 + b, 1, 16 + b * 2, B[1], 2);
    p.ball(24, 10, 6.4, 6, B);
    p.poly([[25, 12], [31, 11], [30, 14], [24, 16]], B, -0.2);
    p.rect(23, 7, 4, 4, '#1c0a14').rect(24, 8, 2, 2, '#ff3b3b').set(24, 8, '#ffd0a0');
    p.map(25, 12, ['kwkwk', '.kkkk'], FACE_PAL);
  }, A);

  def('eggplant', 30, 34, 4, (p, f) => {
    const b = BOB[f];
    feet(p, 9, 16, 29, f, R.PURPLE);
    p.ball(14, 20 + b, 9.4, 10, R.PURPLE);
    p.ball(14, 13 + b, 7, 7, R.PURPLE);
    p.ball(14, 9 + b, 8, 6, R.GREEN, (x, y) => y < 11 + b);
    for (const x of [7, 11, 17, 21]) p.line(x, 10 + b, x, 13 + b, R.GREEN[1], 2);
    p.line(14, 5 + b, 16, 1 + b, R.GREEN[1], 2);
    p.rect(9, 14 + b, 12, 4, '#1a0822').rect(11, 15 + b, 3, 2, '#ffe45c').rect(17, 15 + b, 3, 2, '#ffe45c').set(13, 15 + b, '#e02a2a').set(17, 15 + b, '#e02a2a');
    p.line(26, 10 + b, 26, 31 + b, R.STEEL[2], 1).rect(23, 8 + b, 7, 2, R.STEEL[3]);
    for (const x of [23, 26, 29]) p.line(x, 2 + b, x, 8 + b, R.STEEL[4]);
    p.ball(25, 20 + b, 2.6, 2.6, R.PURPLE);
  }, A);

  def('broccoli', 38, 38, 4, (p, f) => {
    const b = BOB[f];
    const s = f === 1 ? -2 : f === 3 ? 2 : 0;
    feet(p, 12, 20, 33, f, R.GREEN, 5);
    p.poly([[12, 14 + b], [26, 14 + b], [27, 34 + b], [11, 34 + b]], ['#4d7a35', '#7aa84c', '#a8cf6b', '#cfe89a', '#ecf8c8']);
    p.line(11, 21 + b, 5, 25 + s, '#7aa84c', 4).line(27, 21 + b, 33, 25 - s, '#7aa84c', 4);
    p.ball(5, 27 + s, 4, 4, ['#4d7a35', '#7aa84c', '#a8cf6b', '#cfe89a']).ball(33, 27 - s, 4, 4, ['#4d7a35', '#7aa84c', '#a8cf6b', '#cfe89a']);
    const G = R.GREEN.slice(0, 4);
    for (const [x, y, r] of [[8, 12, 6], [30, 12, 6], [13, 7, 6], [25, 7, 6], [19, 5, 5.4], [19, 12, 7], [12, 14, 4.6], [26, 14, 4.6]]) p.ball(x, y + b, r, r, G);
    p.map(14, 20 + b, ['kkk....kkk', '.ykk..kky.', '.yyk..kyy.', '..........', '.kkkkkkkk.', '.kwkwwkwk.', '.kkkkkkkk.'], FACE_PAL);
  }, A);

  def('steak', 38, 34, 4, (p, f) => {
    const b = [0, -1, -2, -1][f];
    const t = [0, 2, 0, -2][f];
    p.poly([[4, 12 + b], [9, 4 + b], [20, 2 + b], [31, 5 + b], [35, 13 + b], [32, 23 + b], [27, 27], [24 + t, 33], [20, 27], [15 + t, 32], [12, 26], [7, 29 - t], [5, 22 + b]], R.TAN, 0.05);
    p.poly([[7, 13 + b], [11, 7 + b], [20, 5 + b], [29, 8 + b], [32, 14 + b], [29, 21 + b], [20, 24 + b], [11, 23 + b], [8, 19 + b]], R.MEAT, 0.1);
    for (const [x, y, w] of [[11, 10, 4], [24, 9, 4], [13, 20, 5], [23, 20, 4], [27, 16, 2]]) p.rect(x, y + b, w, 1, R.MEAT[4]);
    p.map(13, 10 + b, ['kkk.....kkk', 'krrk...krrk', 'krrk...krrk', '.kk.....kk.', '...........', '...kkkkk...', '..kkwkwkk..', '..kkkkkkk..', '...kkkkk...'], FACE_PAL);
    p.line(4, 17 + b, 1, 22 + t, R.TAN[2], 2).line(34, 17 + b, 36, 22 - t, R.TAN[2], 2);
  }, A);

  // ------------------------------------------------------------ bosses
  def('pumpkin', 60, 56, 4, (p, f) => {
    const b = BOB[f];
    const s = f === 1 ? -3 : f === 3 ? 3 : 0;
    for (const [x, d] of [[16, s], [44, -s]]) p.line(x, 46, x + (x < 30 ? -5 : 5), 53 + Math.min(0, d), R.GREEN[1], 3);
    p.line(8, 32 + b, 2, 22 + s, R.GREEN[2], 3).line(2, 22 + s, 5, 14 + s, R.GREEN[3], 2).line(52, 32 + b, 57, 22 - s, R.GREEN[2], 3).line(57, 22 - s, 54, 14 - s, R.GREEN[3], 2);
    p.ball(16, 32 + b, 12, 16, R.ORANGE).ball(44, 32 + b, 12, 16, R.ORANGE.slice(0, 4)).ball(23, 32 + b, 11, 18, R.ORANGE).ball(37, 32 + b, 11, 18, R.ORANGE.slice(0, 4)).ball(30, 32 + b, 9, 18.5, R.ORANGE);
    p.poly([[14, 24 + b], [26, 31 + b], [16, 33 + b]], '#1c0a14').poly([[46, 24 + b], [34, 31 + b], [44, 33 + b]], '#1c0a14');
    p.rect(19, 29 + b, 3, 3, '#ffe45c').rect(38, 29 + b, 3, 3, '#ffe45c').rect(20, 30 + b, 1, 1, '#ffffff').rect(39, 30 + b, 1, 1, '#ffffff');
    p.poly([[12, 37 + b], [48, 37 + b], [42, 47 + b], [18, 47 + b]], '#1c0a14');
    p.poly([[18, 41 + b], [42, 41 + b], [38, 46 + b], [22, 46 + b]], '#c03018').poly([[22, 43 + b], [38, 43 + b], [35, 46 + b], [25, 46 + b]], '#ffb347');
    for (const x of [16, 23, 30, 37]) p.poly([[x, 37 + b], [x + 5, 37 + b], [x + 2.5, 42 + b]], R.ORANGE[3]);
    for (const x of [20, 28, 35]) p.poly([[x, 47 + b], [x + 5, 47 + b], [x + 2.5, 43 + b]], R.ORANGE[2]);
    p.poly([[18, 15 + b], [18, 5 + b], [23, 10 + b], [30, 2 + b], [37, 10 + b], [42, 5 + b], [42, 15 + b]], R.GOLD).rect(18, 13 + b, 25, 3, R.GOLD[1]);
    for (const [x, c] of [[21, '#e02a2a'], [29, '#3f7ee0'], [37, '#e02a2a']]) p.rect(x, 12 + b, 3, 3, c).set(x, 12 + b, '#ffffff');
  }, A);

  def('lobster', 72, 60, 4, (p, f) => {
    const b = BOB[f];
    const s = [0, 3, 0, -3][f];
    for (let i = 0; i < 4; i++) {
      p.line(27, 36 + i * 4, 15, 38 + i * 5 + (i % 2 ? s : -s) * 0.5, R.RED[1], 2);
      p.line(45, 36 + i * 4, 57, 38 + i * 5 + (i % 2 ? -s : s) * 0.5, R.RED[1], 2);
    }
    p.line(27, 28 + b, 14, 26 + b, R.RED[2], 5).line(45, 28 + b, 58, 26 + b, R.RED[2], 5);
    for (const d of [-1, 1]) {
      const x = 36 + d * 24;
      const o = s * d * 0.6;
      p.ball(x, 15 + b + o, 9, 12, R.RED);
      p.poly([[x - 2 * d, 1 + b + o], [x + 3 * d, 1 + b + o], [x + 1 * d, 16 + b + o], [x - 1 * d, 16 + b + o]], OUT);
      p.line(x - 5 * d, 4 + b + o, x - 4 * d, 12 + b + o, R.RED[4]);
    }
    p.ball(36, 50 + b, 8, 8, R.RED).ball(36, 42 + b, 10, 8, R.RED).ball(36, 32 + b, 12, 11, R.RED);
    for (const y of [40, 46, 51]) p.rect(28, y + b, 17, 1, R.RED[0]);
    p.poly([[26, 56], [46, 56], [49, 59], [23, 59]], R.RED[1]);
    p.line(31, 22 + b, 22, 4 + s, R.RED[1]).line(41, 22 + b, 50, 4 - s, R.RED[1]);
    p.line(31, 24 + b, 30, 19 + b, R.RED[1], 2).line(41, 24 + b, 42, 19 + b, R.RED[1], 2);
    p.ball(30, 19 + b, 3.4, 3.4, R.WHITE).ball(43, 19 + b, 3.4, 3.4, R.WHITE).rect(30, 18 + b, 2, 3, '#1c0a14').rect(42, 18 + b, 2, 3, '#1c0a14');
    p.map(30, 31 + b, ['kkkkkkkkkkkkk', 'kwkwkwkwkwkwk', '.kkkkkkkkkkk.', '..kwkwkwkwk..', '...kkkkkkk...'], FACE_PAL);
    p.poly([[28, 24 + b], [44, 24 + b], [41, 28 + b], [31, 28 + b]], R.RED[1]);
  }, A);

  def('garlic', 54, 62, 4, (p, f) => {
    const b = [0, -1, -2, -1][f];
    const s = [0, 2, 0, -2][f];
    p.poly([[27, 22 + b], [8, 16 + b], [4, 30 + b], [2 + s, 60], [10, 55], [16 + s, 61], [27, 56], [38 + s, 61], [44, 55], [52 + s, 60], [50, 30 + b], [46, 16 + b]], ['#1b0c1e', '#2c1230', '#3d1a40', '#54265a']);
    p.poly([[27, 30 + b], [15, 28 + b], [12 + s, 56], [27, 54], [42 + s, 56], [39, 28 + b]], ['#6e1020', '#8c1426', '#b51e30']);
    p.poly([[20, 32 + b], [34, 32 + b], [36, 54], [18, 54]], R.BLACK).poly([[24, 32 + b], [30, 32 + b], [28, 44 + b], [26, 44 + b]], '#f2f3fa');
    p.rect(25, 33 + b, 5, 3, '#d63b2f').rect(27, 34 + b, 1, 5, '#9c1f26');
    p.ball(27, 22 + b, 13, 11, R.TAN);
    p.poly([[21, 13 + b], [33, 13 + b], [29, 3 + b], [26, 3 + b]], R.TAN).line(27, 4 + b, 29, 1 + b, R.GREEN[2], 2);
    for (const d of [-1, 1]) p.line(27 + d * 2, 8 + b, 27 + d * 8, 15 + b, R.TAN[1]).line(27 + d * 8, 15 + b, 27 + d * 9, 25 + b, R.TAN[1]);
    p.map(19, 17 + b, ['kkk.........kkk', '.kkkk.....kkkk.', '..krrk...krrk..', '...kk.....kk...', '...............', '...............', '...kkkkkkkkk...', '...kwkkkkkwk...', '....w.....w....'], FACE_PAL);
    p.poly([[8, 16 + b], [17, 26 + b], [14, 33 + b], [5, 24 + b]], ['#8c1426', '#b51e30', '#d63b2f']).poly([[46, 16 + b], [37, 26 + b], [40, 33 + b], [49, 24 + b]], ['#6e1020', '#8c1426', '#b51e30']);
  }, A);

  def('wellington', 72, 64, 4, (p, f) => {
    const b = BOB[f];
    const s = f === 1 ? -2 : f === 3 ? 2 : 0;
    for (const [x, d] of [[22, s], [44, -s]]) p.rect(x, 52, 7, 6 + Math.min(0, d), '#f2f3fa').rect(x - 1, 56 + Math.min(0, d), 10, 5, '#1c1222').rect(x, 56 + Math.min(0, d), 3, 1, '#4a4060');
    p.ball(36, 38 + b, 32, 17, R.CRUST);
    for (let i = -3; i <= 3; i++) {
      p.line(36 + i * 9 - 7, 27 + b, 36 + i * 9 + 7, 49 + b, R.CRUST[1]);
      p.line(36 + i * 9 + 7, 27 + b, 36 + i * 9 - 7, 49 + b, R.CRUST[1]);
    }
    // trim lattice that leaves the loaf
    for (let y = 0; y < 64; y++) for (let x = 0; x < 72; x++) {
      const nx = (x + 0.5 - 36) / 32;
      const ny = (y + 0.5 - 38 - b) / 17;
      if (p.get(x, y) === R.CRUST[1] && nx * nx + ny * ny > 1 && y < 52) p.d[y * 72 + x] = null;
    }
    p.ball(60, 38 + b, 7, 12, R.MEAT).ball(60, 38 + b, 4.5, 8.5, ['#c05048', '#e88878', '#ffb8a8']);
    p.poly([[10, 18 + b], [36, 4 + b], [62, 18 + b], [54, 22 + b], [18, 22 + b]], ['#0f1430', '#1a2350', '#2a3878', '#3d50a0']);
    p.line(12, 18 + b, 36, 6 + b, R.GOLD[3]).line(36, 6 + b, 60, 18 + b, R.GOLD[2]);
    p.ball(36, 14 + b, 4, 4, R.RED).ball(36, 14 + b, 2, 2, ['#f2f3fa']);
    p.map(22, 28 + b, ['kkkk.........kkkk', '.kkkkk.....kkkkk.', '..kyyk.....kyyk..', '..kyrk.....kryk..', '...kk.......kk...', '.................', '..mmmmm...mmmmm..', '.mmmmmmmmmmmmmmm.', 'mm..mmmm.mmmm..mm', 'm...............m'], { ...FACE_PAL, m: '#4a2010' });
    p.rect(12, 42 + b, 3, 2, R.RED[2]).ball(13.5, 46.5 + b, 2.6, 2.6, R.GOLD).rect(18, 43 + b, 3, 2, R.BLUE[2]).ball(19.5, 47.5 + b, 2.6, 2.6, R.GOLD);
  }, A);

  def('inspector', 78, 78, 4, (p, f) => {
    const b = BOB[f];
    const s = f === 1 ? -3 : f === 3 ? 3 : 0;
    // thermometer scythe
    p.line(54, 10 + b, 50, 74 + b, R.STEEL[1], 3).line(53, 10 + b, 49, 74 + b, R.STEEL[3], 1);
    p.poly([[54, 5 + b], [64, 3 + b], [72, 10 + b], [76, 22 + b], [75, 32 + b], [69, 21 + b], [62, 15 + b], [54, 14 + b]], R.STEEL, 0.2);
    p.ball(54, 9 + b, 5.5, 5.5, R.WHITE).ball(54, 9 + b, 3.4, 3.4, ['#9c1f26', '#e8483f', '#ff9a80']);
    p.rect(23 + s * 0.6, 62, 6, 13 + Math.min(0, s), R.BLACK[2]).rect(33 - s * 0.6, 62, 6, 13 + Math.min(0, -s), R.BLACK[1]);
    p.rect(22 + s * 0.6, 73 + Math.min(0, s), 9, 3, '#0d0a14').rect(32 - s * 0.6, 73 + Math.min(0, -s), 9, 3, '#0d0a14');
    p.poly([[20, 32 + b], [42, 32 + b], [45, 66], [17, 66]], ['#1b1a2c', '#2b2b44', '#3e4062', '#565a84']);
    p.poly([[26, 32 + b], [36, 32 + b], [31, 48 + b]], '#f2f3fa').poly([[30, 33 + b], [33, 33 + b], [33, 45 + b], [31, 48 + b], [29, 45 + b]], R.RED);
    p.line(24, 33 + b, 30, 49 + b, '#14132a', 2).line(38, 33 + b, 32, 49 + b, '#14132a', 2).rect(31, 52 + b, 2, 2, '#9aa3bd').rect(31, 58 + b, 2, 2, '#9aa3bd');
    p.line(42, 36 + b, 49, 46 + b, '#2b2b44', 5).ball(51, 47 + b, 3, 3, R.SKIN);
    p.line(20, 36 + b, 12, 45 + b, '#3e4062', 5).ball(11, 47 + b, 3, 3, R.SKIN);
    p.poly([[2, 38 + b], [14, 36 + b], [16, 53 + b], [4, 55 + b]], R.WOOD).poly([[4, 41 + b], [13, 39 + b], [14, 51 + b], [5, 53 + b]], '#fff6dc').rect(6, 36 + b, 5, 3, R.STEEL[3]);
    p.line(6, 43 + b, 8, 45 + b, '#d63b2f').line(8, 43 + b, 6, 45 + b, '#d63b2f').line(6, 48 + b, 8, 50 + b, '#d63b2f').line(8, 48 + b, 6, 50 + b, '#d63b2f').rect(10, 43 + b, 3, 1, '#a3a3bd').rect(10, 48 + b, 3, 1, '#a3a3bd');
    p.ball(31, 23 + b, 9, 10, ['#7a8a86', '#a8b8a8', '#d0dcc8', '#eef4e0']);
    p.rect(19, 13 + b, 25, 3, '#14132a').rect(23, 3 + b, 17, 10, '#2b2b44').rect(23, 10 + b, 17, 3, '#b51e30').rect(24, 4 + b, 3, 6, '#3e4062');
    p.rect(22, 20 + b, 8, 5, '#14132a').rect(33, 20 + b, 8, 5, '#14132a').rect(30, 21 + b, 3, 1, '#14132a').rect(23, 21 + b, 6, 3, '#ff3b3b').rect(34, 21 + b, 6, 3, '#ff3b3b').rect(24, 21 + b, 2, 1, '#ffffff').rect(35, 21 + b, 2, 1, '#ffffff');
    p.rect(27, 29 + b, 9, 1, '#3a2030').set(26, 30 + b, '#3a2030').set(36, 30 + b, '#3a2030');
  }, A);
}

// ---------------------------------------------------------------- icons & projectiles
function buildIcons() {
  const ic = (name, fn) => def('i_' + name, 20, 20, 1, fn);

  ic('knife', (p) => {
    p.line(2, 17, 7, 12, R.WOOD[1], 3).line(2, 16, 6, 12, R.WOOD[3], 1).set(4, 15, R.GOLD[3]);
    p.poly([[6, 10], [10, 14], [18, 5], [18, 1], [15, 1]], R.STEEL, 0.15).line(8, 14, 10, 14, R.GOLD[2], 1).line(16, 3, 8, 11, R.STEEL[4]);
  });
  ic('pan', (p) => {
    p.line(2, 17, 7, 12, R.WOOD[1], 3).line(2, 16, 6, 12, R.WOOD[3], 1);
    p.ball(12, 8, 7.4, 7.4, R.IRON).ball(12, 8, 5.2, 5.2, ['#1c1b29', '#2a2a3a', '#383a4d']).line(8, 6, 10, 4, '#646a85');
  });
  ic('pin', (p) => {
    p.line(1, 18, 18, 1, R.RED[1], 3).line(1, 17, 17, 1, R.RED[3], 1);
    p.poly([[3, 11], [9, 17], [17, 9], [11, 3]], R.WOOD, 0.15).line(5, 12, 12, 5, R.WOOD[4], 1);
  });
  ic('cutter', (p) => {
    p.line(2, 17, 8, 11, R.RED[1], 3).line(2, 16, 7, 11, R.RED[3], 1);
    p.ball(12, 8, 7, 7, R.STEEL).ball(12, 8, 4, 4, R.STEEL.slice(1, 4)).rect(11, 7, 2, 2, R.GOLD[3]);
  });
  ic('torch', (p) => {
    p.poly([[4, 8], [10, 8], [10, 18], [4, 18]], R.BLUE).rect(4, 11, 6, 2, '#f2f3fa').rect(5, 5, 4, 3, R.STEEL[2]).rect(8, 5, 4, 2, R.STEEL[3]);
    p.poly([[12, 8], [18, 4], [19, 1], [12, 4]], '#ee8420').poly([[12, 7], [16, 4], [12, 5]], '#ffe45c').poly([[13, 9], [18, 8], [13, 6]], '#d63b2f');
  });
  ic('ladle', (p) => {
    p.line(17, 2, 11, 11, R.STEEL[2], 2).line(16, 2, 11, 10, R.STEEL[4], 1).line(17, 2, 14, 1, R.STEEL[2], 2);
    p.ball(8, 12, 6.5, 5.5, R.STEEL, (x, y) => y >= 11).rect(2, 10, 12, 2, '#d63b2f').rect(4, 10, 5, 1, '#f4714a').rect(10, 11, 2, 1, '#ffe45c');
  });
  ic('whisk', (p) => {
    p.line(2, 17, 7, 12, R.WOOD[1], 3).line(2, 16, 6, 12, R.WOOD[3], 1);
    for (const [a, b, c] of [[9, 2, 3], [13, 2, 4], [17, 6, 3], [17, 10, 2]]) p.line(8, 11, a, b, R.STEEL[c]);
    p.line(9, 2, 13, 2, R.STEEL[4]).line(13, 2, 17, 6, R.STEEL[4]).line(17, 6, 17, 10, R.STEEL[2]).line(8, 11, 15, 4, R.STEEL[3]);
  });
  ic('toaster', (p) => {
    p.rect(5, 2, 5, 7, R.CRUST[2]).rect(6, 3, 3, 6, R.CRUST[4]).rect(11, 4, 5, 5, R.CRUST[1]).rect(12, 5, 3, 4, R.CRUST[3]);
    p.poly([[2, 9], [4, 7], [16, 7], [18, 9], [18, 17], [2, 17]], R.STEEL).rect(5, 7, 10, 2, '#1b1626').rect(16, 11, 2, 2, R.RED[2]).rect(4, 11, 6, 1, R.STEEL[4]).rect(3, 17, 3, 1, OUT).rect(14, 17, 3, 1, OUT);
  });
  ic('cleaver', (p) => {
    p.line(2, 17, 7, 12, R.WOOD[1], 3).line(2, 16, 6, 12, R.WOOD[3], 1);
    p.poly([[5, 9], [10, 2], [18, 8], [12, 16]], R.STEEL, 0.1).line(6, 9, 10, 3, R.STEEL[4]).rect(14, 7, 2, 2, '#1b1626').line(12, 15, 17, 8, '#ffffff');
  });
  ic('pepper', (p) => {
    p.ball(10, 4, 3.2, 3, R.GOLD).poly([[7, 6], [13, 6], [12, 10], [14, 18], [6, 18], [8, 10]], R.WOOD).rect(7, 9, 6, 1, R.GOLD[2]).rect(6, 16, 8, 1, R.WOOD[0]);
    for (const [x, y] of [[2, 12], [3, 16], [17, 11], [16, 15], [18, 17], [1, 18]]) p.set(x, y, '#6b6088');
  });
  ic('cooker', (p) => {
    p.poly([[3, 9], [17, 9], [17, 17], [15, 18], [5, 18], [3, 17]], R.STEEL).ball(10, 9, 7.6, 4, R.STEEL, (x, y) => y < 9).rect(2, 9, 16, 1, R.STEEL[0]);
    p.rect(8, 3, 4, 2, '#1b1626').rect(9, 2, 2, 1, '#d63b2f').rect(1, 11, 2, 3, '#1b1626').rect(17, 11, 2, 3, '#1b1626').ball(10, 13.5, 2.6, 2.6, R.WHITE).set(10, 12, '#d63b2f').set(10, 13, '#d63b2f');
  });
  ic('forks', (p) => {
    for (const [x, y] of [[4, 4], [14, 1]]) {
      p.line(x, y + 5, x, y + 13, R.STEEL[2], 2).rect(x - 2, y + 4, 5, 2, R.STEEL[3]);
      for (const d of [-2, 0, 2]) p.line(x + d, y, x + d, y + 4, R.STEEL[4]);
    }
    p.line(9, 12, 9, 18, R.STEEL[1], 2).ball(9.5, 9, 2.6, 3.4, R.STEEL);
  });
  // fusions
  ic('omakase', (p) => {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      p.line(10 + Math.cos(a) * 3, 10 + Math.sin(a) * 3, 10 + Math.cos(a) * 8.4, 10 + Math.sin(a) * 8.4, i % 2 ? R.STEEL[2] : R.STEEL[4], i % 2 ? 1 : 2);
    }
    p.ball(10, 10, 3.4, 3.4, R.RED).ball(10, 10, 1.6, 1.6, R.GOLD);
  });
  ic('flambe', (p) => {
    p.poly([[5, 9], [4, 4], [7, 6], [9, 0], [12, 5], [15, 2], [17, 9]], R.RED).poly([[7, 9], [8, 5], [10, 3], [12, 7], [14, 5], [15, 9]], '#ee8420').poly([[9, 9], [10, 6], [13, 9]], '#ffe45c');
    p.ball(11, 11, 7.6, 4.6, R.IRON, (x, y) => y > 8).line(1, 18, 5, 14, R.WOOD[2], 3).rect(5, 9, 12, 1, '#646a85');
  });
  ic('pizzaiolo', (p) => {
    p.ball(10, 10, 9, 9, R.CRUST).ball(10, 10, 6.8, 6.8, ['#c08a0c', '#ecc022', '#ffe45c']);
    for (const [x, y] of [[7, 7], [12, 6], [13, 12], [7, 13], [10, 10]]) p.ball(x + 0.5, y + 0.5, 1.8, 1.8, [R.RED[1], R.RED[2], R.RED[2]]);
    for (const [x, y] of [[9, 5], [5, 10], [14, 9], [10, 14]]) p.set(x, y, R.GREEN[2]);
  });
  ic('hotpot', (p) => {
    p.poly([[4, 8], [5, 2], [8, 6], [10, 0], [12, 6], [15, 3], [16, 8]], R.RED).poly([[7, 8], [10, 3], [13, 8]], '#ffb347');
    p.poly([[1, 9], [19, 9], [16, 17], [4, 17]], R.IRON).rect(2, 8, 16, 2, '#ee8420').rect(5, 8, 3, 1, '#ffe45c').rect(12, 8, 3, 1, '#ffe45c').rect(5, 17, 2, 2, OUT).rect(13, 17, 2, 2, OUT).rect(0, 11, 2, 2, R.GOLD[2]).rect(18, 11, 2, 2, R.GOLD[2]);
  });
  ic('cyclone', (p) => {
    [[10, 3, 8.4, 2.2], [10, 7, 6.8, 2.2], [11, 11, 5, 2], [10, 14, 3.4, 1.8], [9, 17, 2, 1.4]].forEach(([x, y, a, b], i) => p.ball(x, y, a, b, i % 2 ? ['#8a4a20', '#c07a38', '#e8b060'] : ['#b0602a', '#e09848', '#ffdf8f']));
    for (const [x, y] of [[3, 10], [17, 13], [4, 15], [16, 17]]) p.rect(x, y, 2, 1, '#6b1a1a');
  });
  ic('croque', (p) => {
    p.poly([[2, 14], [10, 10], [18, 14], [10, 18]], R.CRUST).poly([[2, 11], [10, 7], [18, 11], [10, 16]], '#ffe45c').poly([[3, 10], [10, 6], [17, 10], [10, 14]], '#e88878').poly([[2, 7], [10, 2], [18, 7], [10, 12]], R.CRUST, 0.1);
    p.rect(8, 5, 1, 2, OUT).rect(12, 5, 1, 2, OUT).rect(8, 8, 5, 1, OUT).set(9, 9, '#fff').set(11, 9, '#fff');
  });

  // passives
  ic('hotsauce', (p) => {
    p.poly([[6, 8], [8, 6], [12, 6], [14, 8], [14, 18], [6, 18]], R.RED).rect(8, 2, 4, 4, R.GREEN[2]).rect(8, 2, 4, 1, R.GREEN[3]).rect(6, 10, 8, 5, '#fff6dc').poly([[8, 11], [12, 11], [10, 15]], '#d63b2f');
  });
  ic('espresso', (p) => {
    p.ball(9, 11, 6.5, 6, R.WHITE, (x, y) => y > 8).rect(3, 8, 12, 2, '#4a2010').rect(5, 8, 4, 1, '#9d5c2e').line(15, 10, 17, 11, R.WHITE[3], 2).line(17, 12, 14, 14, R.WHITE[2], 1).rect(3, 17, 13, 1, R.WHITE[1]);
    p.line(6, 6, 7, 2, '#a3a3bd').line(10, 6, 11, 2, '#d3d5e3');
  });
  ic('clogs', (p) => {
    p.poly([[2, 10], [8, 7], [10, 12], [17, 14], [18, 17], [2, 17]], ['#14302c', '#1f5a50', '#2f8a78', '#52c0a0', '#a0f0d0']).rect(2, 17, 17, 1, '#f2f3fa').rect(4, 10, 2, 1, OUT).rect(7, 10, 2, 1, OUT).line(1, 5, 5, 4, '#7cc0ff').line(0, 8, 2, 7, '#7cc0ff');
  });
  ic('apron', (p) => {
    p.line(6, 2, 7, 6, R.BLUE[1]).line(14, 2, 13, 6, R.BLUE[1]).line(6, 2, 14, 2, R.BLUE[1]).poly([[7, 5], [13, 5], [14, 9], [17, 10], [17, 18], [3, 18], [3, 10], [6, 9]], R.BLUE).rect(7, 12, 6, 4, R.BLUE[1]).rect(7, 12, 6, 1, R.BLUE[3]);
  });
  ic('tray', (p) => {
    p.ball(10, 14, 9, 3.4, R.STEEL).ball(10, 11, 7, 7, R.STEEL, (x, y) => y < 12).rect(9, 2, 2, 2, R.GOLD[3]).line(6, 8, 8, 6, '#ffffff', 1);
  });
  ic('timer', (p) => {
    p.ball(10, 10.5, 7, 8, R.WHITE).rect(3, 10, 14, 2, '#d63b2f').rect(9, 7, 2, 4, OUT).set(5, 9, OUT).set(14, 9, OUT).rect(9, 11, 2, 1, '#ffe45c');
  });
  ic('oil', (p) => {
    p.poly([[6, 9], [9, 6], [11, 6], [14, 9], [14, 18], [6, 18]], ['#5a5a0c', '#8f8f14', '#c8c832', '#e8ee70', '#fbffc0']).rect(9, 2, 2, 4, '#8f8f14').rect(8, 1, 4, 2, R.WOOD[2]).rect(7, 11, 6, 4, '#fff6dc').ball(10, 13, 2, 1.6, R.GREEN);
  });
  ic('broth', (p) => {
    p.ball(10, 10, 8.4, 7.6, R.BLUE, (x, y) => y > 8).rect(2, 8, 16, 2, '#e0a021').rect(4, 8, 4, 1, '#ffe45c').rect(6, 17, 8, 1, R.BLUE[0]);
    p.line(8, 7, 14, 2, '#f2f3fa', 2).ball(14, 2.5, 2, 2, R.WHITE).line(5, 6, 5, 3, '#a3a3bd');
  });
  ic('mitt', (p) => {
    p.ball(10, 8, 6, 6.6, R.RED).rect(5, 8, 10, 5, R.RED[2]).line(14, 10, 17, 7, R.RED[2], 3).rect(5, 14, 11, 4, '#f2f3fa').rect(5, 16, 11, 1, '#a3a3bd').rect(7, 6, 1, 1, '#ffb08a').rect(10, 5, 1, 1, '#ffb08a').rect(8, 9, 1, 1, '#ffb08a').rect(12, 9, 1, 1, '#ffb08a');
  });
  ic('cookbook', (p) => {
    p.poly([[3, 3], [15, 2], [17, 16], [5, 18]], ['#173a1f', '#2a6a2c', '#3c8a3a', '#5aae4a']).line(5, 18, 17, 16, '#fff6dc', 2).line(3, 3, 5, 17, '#102a16', 2).ball(10, 8, 2.8, 2.4, R.WHITE).rect(8, 10, 5, 2, '#f2f3fa').rect(8, 13, 6, 1, R.GOLD[3]);
  });
  ic('seconds', (p) => {
    p.ball(8, 12, 7.4, 4.6, R.WHITE).ball(8, 11, 4.6, 2.6, R.MEAT).ball(12, 7, 7, 4.4, R.WHITE).ball(12, 6, 4.4, 2.6, R.CRUST);
    p.rect(14, 13, 1, 5, R.GOLD[3]).rect(12, 15, 5, 1, R.GOLD[3]);
  });
  ic('cookie', (p) => {
    p.ball(10, 9, 8.4, 6.6, R.CRUST).poly([[6, 17], [10, 9], [14, 17]], OUT).line(10, 5, 10, 10, R.CRUST[1]).poly([[9, 11], [18, 13], [18, 16], [9, 14]], '#ffffff').rect(12, 13, 4, 1, '#d63b2f');
  });

  // pickups
  def('gem0', 10, 12, 1, (p) => p.poly([[5, 1], [9, 5], [5, 11], [1, 5]], R.BLUE, 0.15).line(4, 3, 2, 5, '#ffffff'));
  def('gem1', 10, 12, 1, (p) => p.poly([[5, 1], [9, 5], [5, 11], [1, 5]], ['#0f5a3a', '#1c9a50', '#4fe07a', '#b0ffb8'], 0.15).line(4, 3, 2, 5, '#ffffff'));
  def('gem2', 12, 14, 1, (p) => p.poly([[6, 1], [11, 6], [6, 13], [1, 6]], ['#6e1020', '#c01a30', '#ff4a58', '#ffb0b0'], 0.15).line(5, 3, 3, 5, '#ffffff'));
  def('coin', 10, 10, 4, (p, f) => {
    const w = [4, 3, 1.2, 3][f];
    p.ball(5, 5, w, 4, R.GOLD);
    if (w > 2) p.rect(5, 3, 1, 4, R.GOLD[1]);
  });
  def('food', 18, 18, 1, (p) => {
    p.ball(7, 8, 6, 5.6, R.CRUST).line(11, 11, 15, 15, '#f2f3fa', 2).ball(15.5, 14, 1.8, 1.8, R.WHITE).ball(14, 16, 1.8, 1.8, R.WHITE).line(4, 5, 7, 4, '#ffe3a0');
  });
  def('magnet', 18, 18, 1, (p) => {
    p.ball(9, 8, 7.4, 7.4, R.RED).rect(2, 8, 15, 5, R.RED[2]).rect(2, 13, 5, 3, '#f2f3fa').rect(12, 13, 5, 3, '#f2f3fa');
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) if ((x > 6 && x < 12 && y > 7) || dist2(x, y, 9, 8) < 7) p.d[y * 18 + x] = null;
  });
  def('soap', 18, 18, 1, (p) => {
    p.poly([[4, 9], [6, 7], [12, 7], [14, 9], [14, 17], [4, 17]], ['#1c6a6a', '#2fa8a0', '#5ce0cc', '#c0fff0']).rect(8, 3, 3, 4, '#f2f3fa').rect(5, 2, 6, 2, '#f2f3fa').rect(6, 11, 6, 3, '#ffffff').ball(15, 4, 2, 2, R.BLUE).ball(2.5, 6, 1.6, 1.6, R.BLUE);
  });
  def('ice', 18, 18, 1, (p) => {
    p.poly([[2, 6], [9, 2], [16, 6], [16, 13], [9, 17], [2, 13]], ['#4a90d8', '#7cc0ff', '#b8e4ff', '#e8f8ff'], 0.1).line(2, 6, 9, 10, '#ffffff').line(16, 6, 9, 10, '#d4f0ff').line(9, 10, 9, 16, '#ffffff');
  });
  const chest = (p, open) => {
    if (open) p.rect(4, 2, 24, 7, R.WOOD[1]).rect(6, 4, 20, 5, '#1c0a14').rect(4, 2, 24, 1, R.GOLD[3]).rect(6, 9, 20, 4, '#fff3a6');
    else p.ball(16, 12, 13, 9, R.RED, (x, y) => y < 12);
    p.rect(3, 12, 26, 12, R.RED[1]).rect(3, 12, 26, 1, R.RED[3]).rect(3, 23, 26, 1, R.RED[0]);
    for (const x of [3, 14, 26]) p.rect(x, open ? 12 : 5, 3, open ? 12 : 19, R.GOLD[2]).rect(x, open ? 12 : 5, 1, open ? 12 : 19, R.GOLD[3]);
    p.rect(3, 12, 26, 2, R.GOLD[2]).rect(3, 12, 26, 1, R.GOLD[4]).rect(13, 13, 6, 6, R.GOLD[3]).rect(15, 15, 2, 3, OUT);
  };
  def('chest', 32, 26, 1, (p) => chest(p, false));
  def('chestopen', 32, 26, 1, (p) => chest(p, true));
  def('skull', 12, 12, 1, (p) => p.ball(6, 5, 4.6, 4.4, R.WHITE).rect(4, 8, 4, 2, R.WHITE[2]).rect(3, 4, 2, 3, OUT).rect(7, 4, 2, 3, OUT).set(5, 9, OUT));

  // projectiles: long ones point right (+x)
  def('p_knife', 22, 9, 1, (p) => p.rect(1, 3, 6, 3, R.WOOD[1]).rect(1, 3, 6, 1, R.WOOD[3]).rect(7, 2, 1, 5, R.GOLD[3]).poly([[8, 2], [17, 2], [21, 4], [17, 7], [8, 7]], ['#8f9bb3', '#c5d0de', '#ffffff'], 0.1).rect(8, 2, 9, 1, '#ffffff'));
  def('p_pan', 42, 20, 1, (p) => p.rect(1, 8, 20, 4, R.WOOD[1]).rect(1, 8, 20, 1, R.WOOD[3]).ball(31, 10, 9.4, 9, R.IRON).ball(31, 10, 6.6, 6.4, ['#1c1b29', '#2a2a3a', '#383a4d']).line(26, 7, 29, 4, '#9aa3bd'));
  def('p_flambe', 56, 26, 1, (p) => p.rect(1, 11, 26, 4, R.GOLD[1]).rect(1, 11, 26, 1, R.GOLD[3]).ball(41, 13, 13, 12, R.IRON).ball(41, 13, 9.6, 9, ['#bf2a12', '#ee8420', '#ffe45c']).ball(40, 11, 4, 4, ['#ffe45c', '#ffffff']));
  def('p_pin', 12, 36, 4, (p, f) => {
    p.rect(4, 1, 4, 34, R.RED[1]).rect(5, 1, 1, 34, R.RED[3]).rect(1, 6, 10, 24, R.WOOD[2]).rect(2, 6, 2, 24, R.WOOD[4]).rect(4, 6, 2, 24, R.WOOD[3]).rect(9, 6, 2, 24, R.WOOD[1]);
    for (let y = 8; y < 29; y += 5) p.rect(1 + ((f * 3 + y) % 10), y, 1, 3, R.WOOD[0]);
  });
  def('p_cutter', 22, 22, 1, (p) => {
    p.ball(11, 11, 10, 10, R.STEEL).ball(11, 11, 6, 6, R.STEEL.slice(1, 4));
    for (let i = 0; i < 8; i++) p.line(11 + Math.cos((i * TAU) / 8) * 8, 11 + Math.sin((i * TAU) / 8) * 8, 11 + Math.cos((i * TAU) / 8) * 9, 11 + Math.sin((i * TAU) / 8) * 9, '#ffffff');
    p.ball(11, 11, 2.4, 2.4, R.RED);
  });
  def('p_toast', 14, 14, 1, (p) => p.ball(4.5, 4.5, 3.6, 3.4, [R.CRUST[2]]).ball(9.5, 4.5, 3.6, 3.4, [R.CRUST[2]]).rect(2, 5, 10, 8, R.CRUST[2]).rect(3, 5, 8, 7, R.CRUST[4]).rect(3, 3, 3, 2, R.CRUST[4]).rect(8, 3, 3, 2, R.CRUST[4]).rect(6, 7, 3, 2, '#ffe45c'));
  def('p_croque', 22, 18, 1, (p) => p.poly([[2, 13], [11, 8], [20, 13], [11, 17]], R.CRUST).poly([[2, 10], [11, 5], [20, 10], [11, 15]], '#ffe45c').poly([[3, 9], [11, 5], [19, 9], [11, 13]], '#e88878').poly([[2, 6], [11, 1], [20, 6], [11, 11]], R.CRUST, 0.1).rect(8, 4, 2, 2, OUT).rect(13, 4, 2, 2, OUT).rect(9, 7, 5, 1, OUT));
  def('p_cleaver', 26, 16, 1, (p) => p.rect(1, 2, 10, 3, R.WOOD[1]).rect(1, 2, 10, 1, R.WOOD[3]).poly([[10, 1], [25, 1], [25, 13], [12, 14], [10, 10]], R.STEEL, 0.1).rect(11, 13, 14, 1, '#ffffff').rect(21, 3, 2, 2, OUT));
  def('p_whisk', 32, 20, 2, (p, f) => {
    p.rect(1, 8, 11, 4, R.WOOD[1]).rect(1, 8, 11, 1, R.WOOD[3]);
    for (const h of f ? [8, 4] : [6, 1]) p.line(12, 10, 20, 10 - h, R.STEEL[4]).line(20, 10 - h, 27, 10 - h + 1, R.STEEL[3]).line(27, 11 - h, 30, 10, R.STEEL[3]).line(12, 10, 20, 10 + h, R.STEEL[2]).line(20, 10 + h, 27, 9 + h, R.STEEL[2]).line(27, 9 + h, 30, 10, R.STEEL[2]);
  });
  def('p_glob', 12, 12, 1, (p) => p.ball(6, 6, 4.6, 4.6, ['#9c1f26', '#d63b2f', '#f4714a', '#ffdf8f']));
  def('p_fork', 11, 30, 1, (p) => {
    p.rect(4, 1, 3, 17, R.STEEL[2]).rect(4, 1, 1, 17, R.STEEL[4]).rect(1, 18, 9, 3, R.STEEL[3]);
    for (const x of [1, 4, 8]) p.rect(x, 20, 2, 9, R.STEEL[4]);
  });
  def('p_pizza', 58, 58, 1, (p) => {
    p.ball(29, 29, 27.6, 27.6, R.CRUST).ball(29, 29, 22.6, 22.6, ['#d63b2f']).ball(29, 29, 21.4, 21.4, ['#d89a14', '#ecc022', '#ffe45c', '#fff0a0']);
    for (let i = 0; i < 8; i++) p.line(29, 29, 29 + Math.cos((i * TAU) / 8) * 26, 29 + Math.sin((i * TAU) / 8) * 26, '#a8690f');
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * TAU) / 8;
      const d = i % 2 ? 15 : 12;
      p.ball(29 + Math.cos(a) * d, 29 + Math.sin(a) * d, 3.8, 3.8, [R.RED[0], R.RED[1], R.RED[2], R.RED[2]]);
      p.rect(29 + Math.cos(a + 0.25) * 19, 29 + Math.sin(a + 0.25) * 19, 2, 1, R.GREEN[2]);
    }
  });
  def('p_seed', 8, 8, 1, (p) => p.ball(4, 4, 2.8, 2.8, R.TAN));
  def('p_mustard', 10, 10, 1, (p) => p.ball(5, 5, 3.8, 3.8, R.YELLOW));
  def('p_bubble', 12, 12, 1, (p) => p.ball(6, 6, 4.8, 4.8, R.BLUE));
  def('p_blood', 10, 10, 1, (p) => p.ball(5, 5, 3.8, 3.8, ['#6e1020', '#c01a30', '#ff5a68', '#ffc0c0']));
  def('p_ball', 14, 14, 1, (p) => p.ball(7, 7, 5.6, 5.6, R.CRUST));
  def('p_paper', 12, 14, 1, (p) => p.rect(1, 1, 10, 12, '#fff6dc').rect(1, 1, 10, 2, '#d63b2f').rect(3, 5, 6, 1, '#a3a3bd').rect(3, 7, 6, 1, '#a3a3bd').line(4, 9, 7, 11, '#d63b2f').line(7, 9, 4, 11, '#d63b2f'));
}

// ---------------------------------------------------------------- props (standing scenery)
function buildCounterProps() {
  def('mug', 46, 42, 1, (p) => {
    for (const [r, c] of [[8, R.BLUE[1]], [7, R.BLUE[2]]]) for (let a = -1.5; a < 1.6; a += 0.05) p.rect(33 + Math.cos(a) * r, 22 + Math.sin(a) * (r + 1), 3, 3, c);
    p.ball(19, 34, 16, 6, R.BLUE.slice(0, 3)).rect(3, 9, 32, 26, R.BLUE[2]).rect(5, 9, 5, 27, R.BLUE[3]).rect(27, 9, 8, 26, R.BLUE[1]);
    p.ball(19, 9, 16, 6, R.BLUE.slice(2)).ball(19, 10, 13.5, 4, ['#2e140c', '#4a2413', '#6b3a20']);
    p.map(13, 18, ['.WW...WW.', 'WWWW.WWWW', 'WWWWWWWWW', '.WWWWWWW.', '..WWWWW..', '...WWW...', '....W....'], { W: '#f2f3fa' });
  });
  def('shaker', 28, 46, 1, (p) => {
    p.poly([[6, 15], [22, 15], [26, 43], [2, 43]], ['#7c95a0', '#a8c0c8', '#cfe0e4', '#f0f8fa']).poly([[6, 25], [22, 25], [25, 42], [3, 42]], ['#c9cbd8', '#e4e6ee', '#ffffff']);
    p.rect(5, 11, 18, 5, R.STEEL[2]).rect(5, 11, 18, 1, R.STEEL[4]).ball(14, 11, 9, 8, R.STEEL, (x, y) => y < 12);
    for (const [x, y] of [[11, 6], [15, 5], [18, 8], [13, 9]]) p.set(x, y, OUT);
    p.map(11, 29, ['.kkkk', 'kk...', '.kkk.', '...kk', 'kkkk.'], { k: '#4a5a78' });
  });
  def('jar', 36, 44, 1, (p) => {
    p.ball(18, 37, 15, 5, R.RED.slice(0, 3)).rect(3, 14, 30, 24, R.RED[1]).rect(5, 14, 6, 25, R.RED[2]).rect(6, 16, 2, 18, R.RED[4]).rect(27, 14, 6, 23, R.RED[0]);
    p.rect(6, 10, 24, 5, '#cfe0e4').rect(9, 20, 18, 13, '#fff6dc').rect(9, 20, 18, 2, '#d9b88c').ball(18, 27, 4, 3.6, R.RED).rect(17, 23, 3, 1, R.GREEN[2]);
    p.rect(4, 3, 28, 8, '#f2f3fa');
    for (let y = 0; y < 8; y++) for (let x = 0; x < 28; x++) if (((x >> 2) + (y >> 2)) & 1) p.set(4 + x, 3 + y, '#d04a4a');
    p.rect(4, 10, 28, 1, '#8c2a30');
  });
  def('plates', 60, 36, 1, (p) => {
    for (let i = 4; i >= 0; i--) p.ball(30, 12 + i * 4.5, 28, 9, i % 2 ? R.WHITE.slice(0, 3) : ['#4a6a9a', '#7c9cc8', '#b0c8e8']);
    p.ball(30, 11, 28, 9, R.WHITE.slice(2)).ball(30, 11, 24, 7, ['#7c9cc8']).ball(30, 11, 22.5, 6.2, R.WHITE.slice(1, 4)).ball(30, 11.5, 15, 3.8, R.WHITE.slice(2));
  });
  def('crock', 40, 66, 1, (p) => {
    p.line(13, 40, 8, 14, R.WOOD[1], 3).line(12, 40, 7, 14, R.WOOD[3]).ball(8, 10, 5, 8, R.WOOD);
    p.line(20, 40, 21, 16, R.STEEL[1], 2).rect(16, 3, 11, 15, R.STEEL[2]).rect(16, 3, 11, 1, R.STEEL[4]);
    for (const x of [18, 21, 24]) p.rect(x, 6, 1, 9, R.STEEL[0]);
    p.line(27, 40, 33, 18, R.RED[1], 3).ball(34, 13, 4.5, 7, R.RED);
    p.ball(20, 58, 15, 6, R.TAN.slice(0, 3)).rect(5, 36, 30, 22, R.TAN[2]).rect(7, 36, 5, 24, R.TAN[3]).rect(28, 36, 7, 23, R.TAN[1]).ball(20, 36, 15, 5, R.TAN.slice(2)).ball(20, 36, 12.5, 3.4, ['#2a1a1c']);
    p.line(13, 38, 12, 34, R.WOOD[1], 3).line(20, 38, 20, 34, R.STEEL[1], 2).line(27, 38, 28, 34, R.RED[1], 3).rect(5, 44, 30, 3, R.BLUE[1]).rect(5, 49, 30, 1, R.BLUE[1]);
  });
  def('sponge', 44, 30, 1, (p) => {
    p.poly([[8, 3], [42, 3], [37, 16], [3, 16]], '#4fa03a').poly([[8, 3], [42, 3], [41, 5], [7, 5]], '#8fd158').rect(3, 16, 35, 11, R.YELLOW[2]).rect(3, 16, 35, 2, R.YELLOW[3]).poly([[37, 16], [42, 4], [42, 15], [37, 27]], R.YELLOW[1]);
    for (let k = 0; k < 14; k++) p.rect(5 + hash2(k, 1) * 30, 19 + hash2(k, 2) * 6, 2, 1 + (k % 2), R.YELLOW[1]).set(10 + hash2(k, 3) * 26, 6 + hash2(k, 4) * 8, '#2a6a2c');
    p.ball(9, 5, 4, 3.4, R.WHITE).ball(15, 3.6, 2.4, 2.4, R.WHITE);
  });
  def('milk', 36, 62, 1, (p) => {
    p.rect(3, 22, 22, 37, '#f2f3fa').poly([[25, 22], [33, 18], [33, 54], [25, 59]], '#a3a3bd').poly([[3, 22], [7, 9], [29, 7], [25, 22]], '#d3d5e3').poly([[25, 22], [29, 7], [33, 18]], '#8d8cab').rect(7, 3, 23, 6, '#f2f3fa').rect(7, 8, 23, 1, '#a3a3bd');
    p.rect(3, 26, 22, 7, R.BLUE[2]).poly([[25, 26], [33, 22], [33, 29], [25, 33]], R.BLUE[1]);
    drawPxText(p, 'MILK', 4, 26, '#ffffff');
    p.ball(14, 46, 8, 7, R.WHITE.slice(2)).ball(10, 43, 3.4, 3, [OUT]).ball(19, 48, 2.6, 2.6, [OUT]).ball(14, 50, 4.5, 2.6, ['#f08c88']).set(12, 50, OUT).set(16, 50, OUT);
  });
  def('stockpot', 62, 52, 1, (p) => {
    p.rect(1, 22, 6, 4, R.IRON[1]).rect(55, 22, 6, 4, R.IRON[1]).ball(31, 41, 25, 9, R.STEEL.slice(0, 3)).rect(6, 15, 50, 27, R.STEEL[2]).rect(9, 15, 8, 29, R.STEEL[3]).rect(11, 17, 2, 22, R.STEEL[4]).rect(44, 15, 12, 27, R.STEEL[1]);
    p.ball(31, 15, 25, 8, R.STEEL.slice(1)).ball(31, 13, 22, 7, R.STEEL.slice(2)).rect(28, 4, 7, 3, R.IRON[1]).ball(31, 4, 5, 3, R.IRON);
  });
  def('takeout', 20, 20, 1, (p) => {
    p.poly([[1, 6], [19, 6], [16, 19], [4, 19]], R.WHITE, 0.1).poly([[2, 6], [5, 2], [15, 2], [18, 6]], '#d3d5e3').rect(1, 6, 18, 1, '#8d8cab').line(5, 2, 10, 0, R.STEEL[2]).line(10, 0, 15, 2, R.STEEL[2]);
    p.ball(10, 12.5, 3.6, 3.6, [R.RED[2]]).rect(8, 11, 5, 1, '#fff').rect(10, 10, 1, 5, '#fff');
  });
  // flat decoration, stamped into the worktop
  def('d_board', 104, 66, 1, (p) => {
    p.rect(3, 5, 98, 56, '#5a3d2c').rect(3, 3, 98, 55, '#846044').rect(3, 3, 98, 1, '#a88260').rect(1, 6, 2, 49, '#75543b').rect(101, 6, 2, 50, '#5a3d2c');
    for (let y = 9; y < 58; y += 7) for (let x = 3; x < 100; x++) if (hash2(x >> 3, y, 1) < 0.75) p.set(x, y + (hash2(x >> 4, y, 2) * 3), '#75543b');
    p.rect(8, 8, 88, 1, '#6a4a34').rect(8, 53, 88, 1, '#a07a58').rect(8, 8, 1, 46, '#6a4a34').rect(95, 8, 1, 46, '#a07a58');
    p.ball(90, 30, 3, 7, ['#465860']);
    for (let k = 0; k < 9; k++) { const x = 20 + hash2(k, 3) * 50, y = 14 + hash2(k, 4) * 26; p.line(x, y, x + 9, y + 9, k % 2 ? '#6a4a34' : '#a07a58'); }
    for (const [x, y] of [[30, 40], [38, 44], [46, 39]]) p.ball(x, y, 4, 3, ['#4b7a44', '#8aa86a']).ball(x, y, 2, 1.4, ['#a8bc8a']);
  }, { outline: '#3d4c54' });
  def('d_towel', 92, 72, 1, (p) => {
    for (let y = 3; y < 68; y++) for (let x = 3; x < 88; x++) {
      const a = (x >> 3) & 1;
      const b = (y >> 3) & 1;
      p.set(x + Math.round(Math.sin(y / 9) * 1.5), y, a && b ? '#7d4148' : a || b ? '#9a7a7c' : '#aeb0aa');
    }
    for (let x = 4; x < 88; x += 3) p.rect(x, 68, 1, 3, '#aeb0aa');
    p.line(20, 5, 34, 66, '#857f80').line(62, 5, 55, 66, '#857f80');
  }, { outline: '#3d4c54' });
}
/** Stamp bitmap-font letters onto a sprite. */
function drawPxText(p, str, x, y, c) {
  for (const ch of str) {
    const gl = GLYPHS[glyphIndex(ch)];
    for (let i = 0; i < gl.w; i++) for (let j = 0; j < 7; j++) if (gl.cols[gl.a + i] & (1 << j)) p.set(x + i, y + j, c);
    x += gl.w + 1;
  }
}

function buildProps() {
  def('crate', 20, 20, 1, (p) => {
    p.rect(1, 4, 18, 15, R.WOOD[2]).rect(1, 4, 18, 4, R.WOOD[3]).rect(1, 4, 18, 1, R.WOOD[4]).rect(1, 8, 18, 1, R.WOOD[0]).line(2, 9, 17, 18, R.WOOD[1], 2).line(17, 9, 2, 18, R.WOOD[1], 2).rect(1, 9, 2, 10, R.WOOD[3]).rect(17, 9, 2, 10, R.WOOD[1]).rect(1, 17, 18, 2, R.WOOD[1]);
  }, { actor: true });
}

function buildSprites() {
  buildChefs();
  buildEnemies();
  buildIcons();
  buildProps();
  buildCounterProps();
}

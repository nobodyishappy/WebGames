// The rules of Earshot. No drawing or sound in here, so the tests and the solver can run it alone.

export const VOID = 0, SOIL = 1, STONE = 2;
export const DUST = 0, GRASS = 1, FLOWER = 2, REED = 3, WOOD = 4, WATER = 5;
export const TOP = 3; // the highest a tile can be raised
export const REACH = 2; // how many steps a bell or harp carries
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const TOOLS = {
  bell: { name: 'Bell', turns: false, text: 'Rain falls within earshot. Dust turns to grass, and hollows fill with water.' },
  drum: { name: 'Drum', turns: true, text: 'Sinks the three tiles in front by one step. The beat goes through hills and static.' },
  tuba: { name: 'Tuba', turns: false, text: 'Lifts the ground it stands on, and the four tiles around it, by one step.' },
  horn: { name: 'Horn', turns: true, text: 'Blows straight ahead until higher ground stops it. Grass in the way flowers.' },
  harp: { name: 'Harp', turns: false, text: 'Wakes roots within earshot. Low grass beside water turns to reeds, grass two steps up to woods.' },
};
export const TOOL_IDS = Object.keys(TOOLS);

// Every animal wants a patch of joined tiles; some also want it to touch something else.
export const ANIMALS = {
  hare: { name: 'Hare', life: GRASS, wants: (n) => `${n} joined tiles of open grass` },
  bees: { name: 'Bees', life: FLOWER, wants: (n) => `${n} joined tiles of flowers` },
  heron: { name: 'Heron', life: WATER, wants: (n) => `${n} joined tiles of water` },
  frog: { name: 'Frog', life: REED, wants: (n) => `${n} joined tiles of reeds` },
  owl: { name: 'Owl', life: WOOD, wants: (n) => `${n} joined tiles of woods` },
  fox: { name: 'Fox', life: WOOD, by: FLOWER, wants: (n) => `${n} joined tiles of woods touching flowers` },
  otter: { name: 'Otter', life: WATER, by: WOOD, wants: (n) => `${n} joined tiles of water touching woods` },
};

/**
 * Read a level's map. Digits are ground of that height, '.' is a gap, '#' is stone,
 * and a to d are static towers standing on ground of height 0 to 3.
 */
export function parse(level) {
  const rows = level.map, w = Math.max(...rows.map((r) => r.length)), h = rows.length, n = w * h;
  const s = { w, h, kind: new Uint8Array(n), high: new Uint8Array(n), life: new Uint8Array(n), tower: new Uint8Array(n), tool: new Array(n).fill(null), bag: { ...level.bag }, soil: 0 };
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    const i = y * w + x;
    if (c === '.' || c === ' ') return;
    if (c === '#') { s.kind[i] = STONE; s.high[i] = TOP; return; }
    s.kind[i] = SOIL;
    s.soil++;
    if (c >= 'a' && c <= 'd') { s.tower[i] = 1; s.high[i] = c.charCodeAt(0) - 97; } else s.high[i] = Number(c);
  }));
  return s;
}

export function clone(s) {
  return { ...s, kind: s.kind, high: s.high.slice(), life: s.life.slice(), tower: s.tower.slice(), tool: s.tool.slice(), bag: { ...s.bag } };
}

const step = (s, i, d) => {
  const x = (i % s.w) + DIRS[d][0], y = ((i / s.w) | 0) + DIRS[d][1];
  return x < 0 || y < 0 || x >= s.w || y >= s.h ? -1 : y * s.w + x;
};
export function neighbours(s, i) {
  const x = i % s.w, out = [];
  if (x + 1 < s.w) out.push(i + 1);
  if (i + s.w < s.high.length) out.push(i + s.w);
  if (x > 0) out.push(i - 1);
  if (i >= s.w) out.push(i - s.w);
  return out;
}

/** A working tower drowns out its own tile and the eight around it. */
export function jammed(s, i) {
  if (!s.tower.includes(1)) return false;
  const x = i % s.w, y = (i / s.w) | 0;
  for (let b = Math.max(0, y - 1); b <= Math.min(s.h - 1, y + 1); b++)
    for (let a = Math.max(0, x - 1); a <= Math.min(s.w - 1, x + 1); a++) if (s.tower[b * s.w + a] === 1) return true;
  return false;
}

/** Tiles that hear a sound made at `from`, nearest first: [index, distance] pairs. */
export function earshot(s, from, reach = REACH) {
  const seen = new Set([from]), out = [[from, 0]], top = s.high[from];
  for (let k = 0; k < out.length; k++) {
    const [i, d] = out[k];
    if (d === reach || (s.life[i] === WOOD && i !== from)) continue; // woods soak sound up
    for (const j of neighbours(s, i)) {
      if (seen.has(j)) continue;
      if (s.kind[j] === STONE || (s.kind[j] === SOIL && s.high[j] > top) || jammed(s, j)) continue;
      seen.add(j);
      out.push([j, d + 1]); // sound crosses gaps
    }
  }
  return out;
}

/** Tiles a horn's note passes over. */
export function line(s, from, dir) {
  const out = [[from, 0]], top = s.high[from];
  for (let i = step(s, from, dir), d = 1; i >= 0; i = step(s, i, dir), d++) {
    if (s.kind[i] === STONE || (s.kind[i] === SOIL && s.high[i] > top) || jammed(s, i)) break;
    out.push([i, d]);
    if (s.life[i] === WOOD) break;
  }
  return out;
}

/** Why a tool can't stand on a tile, or '' if it can. */
export function refuse(s, tool, i) {
  if (!s.bag[tool]) return 'None left';
  if (i < 0 || s.kind[i] === VOID) return 'Nothing to stand on';
  if (s.kind[i] === STONE) return 'Too steep to stand on';
  if (s.tower[i]) return 'There is a tower in the way';
  if (s.tool[i]) return 'Something is playing here already';
  if (s.life[i] === WATER) return 'Too deep to stand in';
  if (jammed(s, i) && (tool === 'bell' || tool === 'horn' || tool === 'harp')) return 'Nobody would hear it over the static';
  return '';
}

/** Let water find its level, then short out any tower it touches. `log` collects [index, delay]. */
function settle(s, log, at) {
  const open = [];
  for (let i = 0; i < s.life.length; i++) if (s.life[i] === WATER) open.push([i, at(i)]);
  for (let k = 0; k < open.length; k++) {
    const [i, d] = open[k];
    for (const j of neighbours(s, i)) if (s.kind[j] === SOIL && s.high[j] === 0 && s.life[j] !== WATER) {
      s.life[j] = WATER;
      log.push([j, d + 1]);
      open.push([j, d + 1]);
    }
  }
  for (let i = 0; i < s.tower.length; i++) if (s.tower[i] === 1 && (s.life[i] === WATER || neighbours(s, i).some((j) => s.life[j] === WATER))) {
    s.tower[i] = 2;
    log.push([i, at(i) + 2]);
  }
}

/** Play a tool. Changes `s`, and returns the tiles that were touched as [index, delay in steps]. */
export function play(s, tool, i, dir = 0) {
  const log = [], when = new Map(), x0 = i % s.w, y0 = (i / s.w) | 0;
  const at = (j) => when.get(j) ?? 0;
  const turn = (j, life, d) => { if (s.life[j] !== life) { s.life[j] = life; when.set(j, d); log.push([j, d]); } };
  s.bag[tool]--;
  s.tool[i] = { tool, dir };
  if (tool === 'bell') {
    for (const [j, d] of earshot(s, i)) if (s.kind[j] === SOIL) {
      if (s.high[j] === 0) turn(j, WATER, d);
      else if (s.life[j] === DUST) turn(j, GRASS, d);
    }
  } else if (tool === 'horn') {
    for (const [j, d] of line(s, i, dir)) if (s.life[j] === GRASS) turn(j, FLOWER, d);
  } else if (tool === 'harp') {
    for (const [j, d] of earshot(s, i)) if (s.life[j] === GRASS) {
      if (s.high[j] >= 2) turn(j, WOOD, d);
      else if (neighbours(s, j).some((k) => s.life[k] === WATER)) turn(j, REED, d);
    }
  } else if (tool === 'drum') {
    for (let j = step(s, i, dir), d = 1; j >= 0 && d <= 3 && s.kind[j] === SOIL; j = step(s, j, dir), d++)
      if (s.high[j] > 0) { s.high[j]--; when.set(j, d); log.push([j, d]); }
  } else if (tool === 'tuba') {
    for (const j of [i, ...neighbours(s, i)]) if (s.kind[j] === SOIL && s.high[j] < TOP) {
      s.high[j]++;
      if (s.life[j] === WATER) s.life[j] = GRASS;
      const d = Math.abs((j % s.w) - x0) + Math.abs(((j / s.w) | 0) - y0);
      when.set(j, d);
      log.push([j, d]);
    }
  }
  settle(s, log, at);
  return log;
}

/** Joined patches of one kind of life. */
export function patches(s, life) {
  const seen = new Uint8Array(s.life.length), out = [];
  for (let i = 0; i < s.life.length; i++) {
    if (seen[i] || s.life[i] !== life) continue;
    const group = [i];
    seen[i] = 1;
    for (let k = 0; k < group.length; k++) for (const j of neighbours(s, group[k])) if (!seen[j] && s.life[j] === life) { seen[j] = 1; group.push(j); }
    out.push(group);
  }
  return out;
}

/** The best patch for an animal, and whether it is good enough to move in. */
export function home(s, goal) {
  const a = ANIMALS[goal.who];
  let best = null;
  for (const group of patches(s, a.life)) {
    const near = !a.by || group.some((i) => neighbours(s, i).some((j) => s.life[j] === a.by));
    const ok = near && group.length >= goal.n;
    if (!best || ok > best.ok || (ok === best.ok && (near > best.near || (near === best.near && group.length > best.group.length)))) best = { group, near, ok };
  }
  return best ?? { group: [], near: !a.by, ok: false };
}

export const alive = (s) => { let n = 0; for (const l of s.life) n += l > 0; return n; };
/** Share of the ground that is alive, in whole percent. */
export const share = (s) => Math.floor((alive(s) / s.soil) * 100);
export const solved = (s, goals) => goals.every((g) => home(s, g).ok);

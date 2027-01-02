// Draws up a new stretch of metro or foundry: rooms, corridors, water or molten metal, tracks or belts, traps and things to break. The same seed gives the same level.
import { rng, clamp } from './math.js';
export const VOID = 0, FLOOR = 1, WATER = 2, TRACK = 3, BLOCK = 4, HALL = 5; // BLOCK: something stands here; you can see past it but not walk
export const walkable = (t) => t === FLOOR || t === WATER || t === TRACK || t === HALL;
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Every 100 levels are one place, in five stretches, each with its own look and habits. In the foundry, water is molten metal, track is conveyor belt and steam is hammers and flame jets. */
export const ZONES = [
  { from: 1, name: 'Ticket Halls', line: 'A', water: .15, track: .25, steam: .1, colour: '#ffb02e' },
  { from: 21, name: 'Old Line', line: 'B', water: .2, track: .5, steam: .35, colour: '#ff6a3a' },
  { from: 41, name: 'Drowned Platforms', line: 'C', water: .75, track: .25, steam: .15, colour: '#2fd3e6' },
  { from: 61, name: 'The Depot', line: 'D', water: .15, track: .65, steam: .5, colour: '#b9d83a' },
  { from: 81, name: 'Deep Line', line: 'E', water: .4, track: .5, steam: .4, colour: '#ff4673' },
  { from: 101, name: 'The Scrapyard', line: 'F', water: .15, track: .35, steam: .25, colour: '#5fe0a4' },
  { from: 121, name: 'Moulding Floor', line: 'G', water: .35, track: .3, steam: .5, colour: '#f2c94a' },
  { from: 141, name: 'Furnace Row', line: 'H', water: .8, track: .25, steam: .4, colour: '#ff5426' },
  { from: 161, name: 'Rolling Mill', line: 'I', water: .2, track: .8, steam: .5, colour: '#6f9dff' },
  { from: 181, name: 'The Crucible', line: 'J', water: .6, track: .5, steam: .5, colour: '#ffdf9a' },
];
/** The places so far. After the last one the lift starts again from the first. */
export const THEMES = [{ name: 'The metro', end: 'Terminus' }, { name: 'The foundry', end: 'The Tap Hole' }];
export const themeOf = (level) => Math.floor((level - 1) / 100) % THEMES.length;
export const zoneOf = (level) => { const l = (level - 1) % (THEMES.length * 100) + 1; let z = 0; ZONES.forEach((q, i) => { if (l >= q.from) z = i; }); return z; };
export const bossKind = (level) => (level % 100 === 0 ? 'mega' : level % 10 === 0 ? 'main' : 'mini');
const A = ['Halfpenny', 'Lantern', 'Mirror', 'Salt', 'Tallow', 'Copper', 'Nettle', 'Crooked', 'Whistle', 'Marrow', 'Thimble', 'Hollow', 'Ferry', 'Clock', 'Cinder', 'Vesper', 'Pewter', 'Orchard', 'Needle', 'Quarry', 'Gasket', 'Widow’s', 'Bishop’s', 'Glasshouse', 'Umbrella', 'Saint Lumen', 'Old Mint', 'Tinker’s'], Z = ['Cross', 'Gate', 'Row', 'Lane', 'Steps', 'Market', 'Hill', 'Wharf', 'Junction', 'Green', 'Arches', 'Parade', 'Yard', 'End', 'Circus', 'Basin'];
const A2 = ['Clinker', 'Bellows', 'Hammerby', 'Tongs', 'Soot', 'Anvil', 'Ember', 'Ladle', 'Ingot', 'Flux', 'Brimstone', 'Old Bloom', 'Rivet', 'Crooked Stack', 'Ashpan', 'Hot Side', 'Pigiron', 'Saint Cole', 'Blister', 'Tuyere', 'Dross', 'Furlong', 'Second Shift', 'Widow’s', 'Poker', 'Swarf', 'Number Nine', 'Gaffer’s'], Z2 = ['Works', 'Shop', 'Hearth', 'Yard', 'Stack', 'Shed', 'Kiln', 'Mill', 'Pit', 'Gantry', 'Forge', 'Bay', 'Floor', 'Flue', 'Rise', 'Tip'];
export const stationName = (level) => { const q = themeOf(level); if (level % 100 === 0) return THEMES[q].end; const r = rng(level * 977 + 13); return q ? r.pick(A2) + ' ' + r.pick(Z2) : r.pick(A) + ' ' + r.pick(Z); };

export function makeLevel(level, seed) { for (let k = 0; k < 60; k++) { const l = attempt(level, seed + k * 7907, k); if (l) return l; } throw new Error('no level'); }

/** What stands along the walls in each part of the works. */
const HOTROOM = [
  [['drums', 4], ['tyres', 3], ['gasrack', 2], ['lockers', 1], ['pipes', 1.5], ['workbench', 1.5], ['bin', 1.5]], [['moulds', 5], ['sandbin', 3], ['workbench', 2.5], ['gasrack', 1], ['control', 1], ['bin', 1]], [['coal', 4], ['slagpot', 3], ['gasrack', 1.5], ['control', 1.5], ['pipes', 2], ['cabinet', 1]],
  [['control', 3], ['coilrack', 4], ['ingots', 2], ['cabinet', 2], ['workbench', 1.5], ['lockers', 1.5]], [['slagpot', 4], ['ingots', 3], ['control', 2], ['cabinet', 1.5], ['gasrack', 1.5], ['pipes', 1.5]],
];

function attempt(level, seed, tries) {
  const r = rng(seed * 31 + level * 101), zone = zoneOf(level), Z = ZONES[zone], hot = themeOf(level) === 1, boss = bossKind(level), N = 110, t = new Uint8Array(N * N), rm = new Int16Array(N * N).fill(-1), rooms = [], halls = [], solid = [];
  /** The wall behind a door: the lift and the way out stand in the back wall of their room, and nothing is ever dug behind them. */
  const behind = (x, z, w) => ({ x0: x + (w - 1) / 2 - 5.5, x1: x + (w - 1) / 2 + 2.5, z0: z - 5, z1: z - 1 }), kept = (x0, z0, x1, z1) => solid.some((s) => x1 >= s.x0 && x0 <= s.x1 && z1 >= s.z0 && z0 <= s.z1);
  const at = (x, z) => z * N + x, free = (x0, z0, x1, z1, m = 3) => { if (kept(x0, z0, x1, z1)) return false; if (x0 < m + 1 || z0 < m + 1 || x1 >= N - m - 1 || z1 >= N - m - 1) return false; for (let z = z0 - m; z <= z1 + m; z++) for (let x = x0 - m; x <= x1 + m; x++) if (t[at(x, z)]) return false; return true; };
  const carve = (q) => { for (let z = q.z; z < q.z + q.h; z++) for (let x = q.x; x < q.x + q.w; x++) { const dx = Math.min(x - q.x, q.x + q.w - 1 - x), dz = Math.min(z - q.z, q.z + q.h - 1 - z); if (q.cut && dx + dz < q.cut) continue; t[at(x, z)] = FLOOR; rm[at(x, z)] = q.id; } };
  const add = (q) => { q.id = rooms.length; q.links = []; q.cx = q.x + (q.w - 1) / 2; q.cz = q.z + (q.h - 1) / 2; rooms.push(q); carve(q); return q; };
  const size = () => { const k = r(); return k < Z.track * .6 ? { kind: 'platform', long: r.int(11, 15), wide: r.int(8, 9) } : k < .5 ? { kind: 'hall', long: r.int(8, 11), wide: r.int(8, 10) } : k < .8 ? { kind: 'service', long: r.int(6, 9), wide: r.int(6, 7) } : { kind: 'booth', long: r.int(5, 7), wide: r.int(5, 6) }; };
  add({ x: 52, z: 52, w: 7, h: 7, cut: 1, kind: 'lift', role: 'start' }); solid.push(behind(52, 52, 7));
  const attach = (from, s, role, len) => {
    for (let k = 0; k < 18; k++) {
      const d = r.int(0, 3); if ((from.role === 'start' && d === 0) || (role === 'boss' && d === 2)) continue; const [dx, dz] = DIR[d], L = len ?? r.int(3, 6), turn = s.long !== s.wide && r.chance(.5), w = turn ? s.wide : s.long, h = turn ? s.long : s.wide, wide = r.chance(.3) ? 3 : 2, slide = r.int(1, (dx ? h : w) - 1 - wide), q = { w, h, cut: s.kind === 'hall' ? r.int(0, 2) : s.kind === 'arena' ? 3 : 0, kind: s.kind, role };
      const ax = dx ? 0 : r.int(from.x + 1, Math.max(from.x + 1, from.x + from.w - 1 - wide)), az = dz ? 0 : r.int(from.z + 1, Math.max(from.z + 1, from.z + from.h - 1 - wide)); if (q.cut && (slide < q.cut || slide + wide > (dx ? h : w) - q.cut)) continue; if (from.cut && (dx ? az < from.z + from.cut || az + wide > from.z + from.h - from.cut : ax < from.x + from.cut || ax + wide > from.x + from.w - from.cut)) continue;
      if (dx) { q.x = dx > 0 ? from.x + from.w + L : from.x - L - w; q.z = az - slide; } else { q.z = dz > 0 ? from.z + from.h + L : from.z - L - h; q.x = ax - slide; } if (!free(q.x, q.z, q.x + w - 1, q.z + h - 1)) continue; if (role === 'boss') { const s = behind(q.x, q.z, w); let dug = false; for (let z = s.z0; z <= s.z1 && !dug; z++) for (let x = Math.ceil(s.x0); x <= s.x1; x++) if (t[at(x, z)]) { dug = true; break; } if (dug) continue; }
      const c = dx ? { x: dx > 0 ? from.x + from.w : from.x - L, z: az, w: L, h: wide } : { x: ax, z: dz > 0 ? from.z + from.h : from.z - L, w: wide, h: L }; let ok = !kept(c.x, c.z, c.x + c.w - 1, c.z + c.h - 1); for (let z = c.z - (dx ? 3 : 0); z < c.z + c.h + (dx ? 3 : 0) && ok; z++) for (let x = c.x - (dx ? 0 : 3); x < c.x + c.w + (dx ? 0 : 3); x++) { if (t[at(x, z)]) { ok = false; break; } } if (!ok) continue;
      for (let z = c.z; z < c.z + c.h; z++) for (let x = c.x; x < c.x + c.w; x++) { t[at(x, z)] = HALL; } add(q); if (role === 'boss') solid.push(behind(q.x, q.z, w)); const door = { from: from.id, to: q.id, dx, dz, ...c }; halls.push(door); from.links.push(q.id); q.links.push(from.id); q.door = door; q.deep = (from.deep ?? 0) + 1; return q;
    } return null;
  };
  const want = boss === 'mega' ? 4 : 5 + Math.min(4, Math.floor(level / 9)) + r.int(0, 2); let guard = 90; while (rooms.length < want && guard--) attach(r.chance(.55) ? rooms.at(-1) : r.pick(rooms), size(), 'fight'); if (rooms.length < Math.min(want, 5)) return null;
  // the boss waits in the room furthest from the lift
  const big = boss === 'mega' ? { kind: 'arena', long: 23, wide: 19 } : boss === 'main' ? { kind: 'arena', long: 16, wide: 15 } : { kind: 'arena', long: 12, wide: 11 }; let end = null; for (const q of rooms.slice(1).sort((a, b) => b.deep - a.deep)) { end = attach(q, big, 'boss', 4); if (end) break; } if (!end) return null;
  const leaf = r.shuffle(rooms.filter((q) => q.role === 'fight' && q.links.length === 1)), rest = () => r.pick(rooms.filter((q) => q.role === 'fight' && q.deep > 0)); const give = (role, p) => { if (!r.chance(p)) return; const q = leaf.pop() ?? null; if (q) q.role = role; };
  if (boss !== 'mega') { if (level > 2) give('vault', level % 5 === 3 ? 1 : .35); if (level > 1) give('charger', .55); if (level > 3) give('terminal', .28); } else give('charger', 1);
  if (level > 11 && r.chance(.3)) { const q = attach(rest() ?? rooms[1], { kind: 'booth', long: 5, wide: 5 }, 'secret', 3); if (q) q.hidden = true; }
  // furniture
  const props = [], traps = [], tracks = [], lamps = [], block = (x, z) => { t[at(x, z)] = BLOCK; }, doorway = (x, z) => halls.some((c) => x >= c.x - 2 && x < c.x + c.w + 2 && z >= c.z - 2 && z < c.z + c.h + 2), put = (kind, x, z, o = {}) => { props.push({ kind, x, z, yaw: 0, ...o }); };
  /** Molten metal runs in straight channels, from wall to wall, with a bridge or two. */
  const channel = (q) => { const along = r.chance(.5), n = along ? q.h : q.w, len = along ? q.w : q.h, c = (along ? q.z : q.x) + r.int(2, Math.max(2, n - 4)), wide = n > 7 && r.chance(.4) ? 2 : 1, b0 = r.int(1, Math.max(1, len - 3)), b1 = len > 8 ? (b0 + Math.floor(len / 2)) % (len - 2) : b0; q.wet = true; let n2 = 0; for (let k = 0; k < len; k++) for (let o = 0; o < wide; o++) { const x = along ? q.x + k : c + o, z = along ? c + o : q.z + k; if (t[at(x, z)] !== FLOOR || doorway(x, z)) continue; if ((k >= b0 && k < b0 + 2) || (k >= b1 && k < b1 + 2)) { put('bridge', x, z, { yaw: along ? 0 : Math.PI / 2 }); continue; } t[at(x, z)] = WATER; n2++; if (k === 0 && !o) put('spout', x, z, { yaw: along ? Math.PI / 2 : 0, wide }); } return n2; };
  for (const q of rooms) {
    const inside = (m) => ({ x: r.int(q.x + m, q.x + q.w - 1 - m), z: r.int(q.z + m, q.z + q.h - 1 - m) }), spot = (m = 1, tries2 = 12) => { for (let k = 0; k < tries2; k++) { const p = inside(Math.min(m, 2)); if (t[at(p.x, p.z)] === FLOOR && !doorway(p.x, p.z) && !props.some((o) => Math.abs(o.x - p.x) + Math.abs(o.z - p.z) < 1.5)) return p; } return null; };
    const wallSpot = (side = false) => { for (let k = 0; k < 14; k++) { const back = !side && r.chance(.5), p = back ? { x: r.int(q.x + 1, q.x + q.w - 2), z: q.z, yaw: 0 } : { x: q.x, z: r.int(q.z + 1, q.z + q.h - 2), yaw: Math.PI / 2 }; if (t[at(p.x, p.z)] === FLOOR && !doorway(p.x, p.z) && !props.some((o) => Math.abs(o.x - p.x) + Math.abs(o.z - p.z) < 1.5)) return p; } return null; };
    if (q.role === 'start') { put('lift', q.cx, q.z); const w = wallSpot(true); if (w) { put('map', w.x, w.z, { yaw: w.yaw }); } continue; }
    if (q.kind === 'platform' && q.role === 'fight') { // a track through the long side
      const along = q.w >= q.h, c = along ? q.z + 2 : q.x + 2; for (let k = 0; k < (along ? q.w : q.h); k++) for (const o of [0, 1]) { const x = along ? q.x + k : c + o, z = along ? c + o : q.z + k; if (t[at(x, z)] === FLOOR) t[at(x, z)] = TRACK; } tracks.push({ along, c: c + .5, a: along ? q.x - .5 : q.z - .5, b: along ? q.x + q.w - .5 : q.z + q.h - .5, room: q.id, every: r.range(11, 17), at: r.range(3, 12) }); if (hot) tracks.at(-1).dir = r.chance(.75) ? 1 : -1; q.track = true; }
    if (q.role === 'boss') { q.boss = boss; if (hot && boss === 'mega') for (const s of [-1, 1]) for (let z = q.z + 3; z < q.z + q.h - 3; z++) for (const o of [0, 1]) { const x = s < 0 ? q.x + o : q.x + q.w - 1 - o; if (t[at(x, z)] === FLOOR && !doorway(x, z)) t[at(x, z)] = WATER; } if (boss === 'mini') for (const [a, b] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) if (r.chance(.7)) { block(Math.round(q.cx + a), Math.round(q.cz + b)); put('pillar', Math.round(q.cx + a), Math.round(q.cz + b)); } if (boss === 'main') for (const [a, b] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) { block(Math.round(q.cx + a), Math.round(q.cz + b)); put('pillar', Math.round(q.cx + a), Math.round(q.cz + b)); } put('exit', q.cx, q.z); continue; }
    const wet = r.chance(Z.water) && q.kind !== 'platform' && q.role === 'fight'; if (wet && hot && r.chance(zone === 9 ? .6 : .85)) channel(q); else if (wet) { const p = inside(2), R = r.range(1.6, 2.9); q.wet = true; for (let z = q.z; z < q.z + q.h; z++) for (let x = q.x; x < q.x + q.w; x++) if (t[at(x, z)] === FLOOR && Math.hypot(x - p.x, z - p.z) + r() * .8 < R) t[at(x, z)] = WATER; }
    if (q.role === 'vault') { put('vault', Math.round(q.cx), Math.round(q.cz), { solid: true }); block(Math.round(q.cx), Math.round(q.cz)); q.vault = { x: Math.round(q.cx), z: Math.round(q.cz) }; for (let i = 0; i < 2; i++) { const p = spot(); if (p) { block(p.x, p.z); put('crate', p.x, p.z, { yaw: r() * .5, breaks: true }); } } continue; }
    if (q.role === 'charger') { put('charger', Math.round(q.cx), Math.round(q.cz), { solid: true }); block(Math.round(q.cx), Math.round(q.cz)); continue; }
    if (q.role === 'terminal') { const w = wallSpot() ?? { x: Math.round(q.cx), z: Math.round(q.cz), yaw: 0 }; put('terminal', w.x, w.z, { yaw: w.yaw, solid: true }); block(w.x, w.z); }
    if (q.kind === 'hall') { const m = q.w > 9 && q.h > 8 ? 4 : 2, off = r.int(2, 3); for (const [a, b] of [[off, off], [q.w - 1 - off, off], [off, q.h - 1 - off], [q.w - 1 - off, q.h - 1 - off]].slice(0, m)) { const x = q.x + a, z = q.z + b; if (t[at(x, z)] === FLOOR && !doorway(x, z)) { block(x, z); put('pillar', x, z); } } if (r.chance(.4) && zone < 3) { const z = Math.round(q.cz); let n = 0; for (let x = q.x + 1; x < q.x + q.w - 1; x += 2) if (t[at(x, z)] === FLOOR && !doorway(x, z) && ++n !== 2) { block(x, z); put('gate', x, z); } } }
    if (hot) { // a furnace against the back wall, then whatever this part of the works is full of
      if (q.role === 'fight' && r.chance([0, .2, .75, .25, .55][zone - 5])) for (let k = 0; k < 8; k++) { const x = r.int(q.x + 2, q.x + q.w - 3), z = q.z; if (![-1, 0, 1].every((o) => t[at(x + o, z)] === FLOOR && !doorway(x + o, z)) || props.some((o) => Math.abs(o.x - x) < 2.6 && Math.abs(o.z - z) < 1.6)) continue; for (const o of [-1, 0, 1]) block(x + o, z); put('furnace', x, z, { wide: true }); break; }
      for (let i = r.int(1, 3); i > 0; i--) { const w = wallSpot(); if (w) { const k = r.weigh(HOTROOM[zone - 5]); block(w.x, w.z); put(k, w.x, w.z, { yaw: w.yaw, tint: r() }); } }
      if (q.role === 'fight' && q.kind !== 'platform' && r.chance(zone === 5 ? .7 : .25)) { const p = spot(2); if (p) { block(p.x, p.z); put(zone === 5 ? 'heap' : zone === 8 ? 'coil' : 'ingots', p.x, p.z, { yaw: r() * .5 }); } }
    } else for (let i = r.int(1, 3); i > 0; i--) { const w = wallSpot(); if (w) { const k = r.weigh([['vending', 3], ['bench', 4], ['kiosk', 1.2], ['lockers', zone === 3 ? 4 : 1], ['bin', 2], ['pipes', 2], ['cabinet', 1.5]]); block(w.x, w.z); put(k, w.x, w.z, { yaw: w.yaw, tint: r() }); } }
    const crates = r.int(q.kind === 'service' ? 2 : 0, q.kind === 'service' ? 4 : 2) + (q.role === 'secret' ? 2 : 0); for (let i = 0; i < crates; i++) { const p = spot(); if (p) { block(p.x, p.z); put(r.chance(.16) ? 'barrel' : 'crate', p.x, p.z, { yaw: r() * .6 - .3, breaks: true, good: q.role === 'secret' }); } }
    if (q.role === 'fight' && level > 4 && r.chance(Z.steam)) { const n = r.int(1, 3); if (hot) { for (let i = 0; i < n; i++) { if (r.chance(.55)) { const w = wallSpot(), a = w && Math.round(w.x + Math.sin(w.yaw) * 2), c = w && Math.round(w.z + Math.cos(w.yaw) * 2); if (!w || t[at(a, c)] !== FLOOR || doorway(a, c) || props.some((o) => Math.abs(o.x - a) + Math.abs(o.z - c) < 1.5)) continue; block(w.x, w.z); const T = { x: w.x + Math.sin(w.yaw) * 1.75, z: w.z + Math.cos(w.yaw) * 1.75, r: .95, every: r.range(2.8, 4.4), at: r() * 3, kind: 'hammer', yaw: w.yaw }; traps.push(T); put('hammer', w.x, w.z, { yaw: w.yaw, trap: traps.length - 1 }); } else { const p = spot(2); if (p) traps.push({ x: p.x, z: p.z, r: .85, every: r.range(3.4, 5), at: r() * 4, kind: 'jet' }); } } } else for (let i = 0; i < n; i++) { const p = spot(2); if (p) traps.push({ x: p.x, z: p.z, r: .85, every: r.range(3.4, 5), at: r() * 4 }); } }
  }
  // is everything still reachable? If furniture cut a room off, start over
  const S = rooms[0], sx = Math.round(S.cx), sz = Math.round(S.cz) + 1, seen = new Uint8Array(N * N), stack = [at(sx, sz)]; seen[stack[0]] = 1; while (stack.length) { const c = stack.pop(); for (const [dx, dz] of DIR) { const n = c + dx + dz * N; if (!seen[n] && walkable(t[n])) { seen[n] = 1; stack.push(n); } } } for (let i = 0; i < N * N; i++) if (walkable(t[i]) && !seen[i]) return null;
  // and without wading through molten metal? Where not, one more bridge goes in
  if (hot) for (let tries = 0; tries < 12; tries++) {
    const dry = new Uint8Array(N * N), q = [at(sx, sz)], from = new Int32Array(N * N).fill(-1); dry[q[0]] = 1; for (let i = 0; i < q.length; i++) for (const [dx, dz] of DIR) { const n = q[i] + dx + dz * N; if (!dry[n] && walkable(t[n]) && t[n] !== WATER) { dry[n] = 1; q.push(n); } }
    let end = -1; for (let i = 0; i < q.length && end < 0; i++) for (const [dx, dz] of DIR) { const n = q[i] + dx + dz * N; if (from[n] >= 0 || dry[n] || !walkable(t[n])) continue; from[n] = q[i]; if (t[n] !== WATER) { end = n; break; } q.push(n); }
    if (end < 0) break; for (let c = from[end]; t[c] === WATER; c = from[c]) { const x = c % N, z = Math.floor(c / N), i = props.findIndex((p) => p.kind === 'spout' && p.x === x && p.z === z); if (i >= 0) props.splice(i, 1); t[c] = FLOOR; put('bridge', x, z, { yaw: Math.abs(from[c] - c) === 1 ? Math.PI / 2 : 0 }); }
  }
  // trim the empty edges
  let x0 = N, z0 = N, x1 = 0, z1 = 0; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (t[at(x, z)]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } x0 -= 5; z0 -= 5; x1 += 5; z1 += 5; const w = x1 - x0 + 1, h = z1 - z0 + 1, T = new Uint8Array(w * h), M = new Int16Array(w * h).fill(-1); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const X = x + x0, Y = z + z0; if (X >= 0 && Y >= 0 && X < N && Y < N) { T[z * w + x] = t[at(X, Y)]; M[z * w + x] = rm[at(X, Y)]; } }
  for (const q of [...rooms, ...halls]) { q.x -= x0; q.z -= z0; if (q.cx !== undefined) { q.cx -= x0; q.cz -= z0; } if (q.vault) { q.vault.x -= x0; q.vault.z -= z0; } } for (const p of [...props, ...traps]) { p.x -= x0; p.z -= z0; } for (const k of tracks) { k.c -= k.along ? z0 : x0; k.a -= k.along ? x0 : z0; k.b -= k.along ? x0 : z0; }
  // which corridor cells lead to the boss or to a hidden room: they stay shut for a while
  const gate = new Uint8Array(w * h); for (const q of rooms) if (q.role === 'boss' || q.hidden) { const c = q.door; for (let z = c.z; z < c.z + c.h; z++) for (let x = c.x; x < c.x + c.w; x++) gate[z * w + x] = q.hidden ? 2 : 1; for (let i = 0; i < w * h; i++) if (M[i] === q.id) gate[i] = q.hidden ? 2 : 1; }
  return { level, seed, zone, theme: hot ? 1 : 0, name: stationName(level), w, h, t: T, room: M, gate, rooms, halls, props, traps, tracks, lamps, start: { x: S.cx, z: S.z + 1.6 }, boss: end, kind: boss };
}
/** For looking at a level as text. */
export const show = (l) => { let s = ''; for (let z = 0; z < l.h; z++) { for (let x = 0; x < l.w; x++) { const p = l.props.find((q) => Math.round(q.x) === x && Math.round(q.z) === z); s += p ? p.kind[0] : ' .~=#:'[l.t[z * l.w + x]]; } s += '\n'; } return s; };

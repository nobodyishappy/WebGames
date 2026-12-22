// The player's own progress, kept in this browser.
import { TILES, NPCS, CROPS, HATS, SPECIES, COLORS, NAMES, PLOT_SIZES, VARIANTS } from './data.js';

const KEY = 'plot-party.save';
const pick = (n) => Math.floor(Math.random() * n);
export const randomName = () => [pick(NAMES[0].length), pick(NAMES[1].length)];

function fresh() {
  return {
    v: 1, at: Date.now(), coins: 0, look: { s: pick(SPECIES.length), c: pick(COLORS.length), h: 0 }, name: randomName(), size: 0, can: false,
    tiles: Array(TILES).fill(null), seed: 0, crops: [0], hats: [0], bag: [], journal: {}, npc: NPCS.map(() => ({ hearts: 0, n: 0 })),
    fair: null, ribbons: 0, step: 0, volume: .7,
  };
}
const int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const item = (i) => i && int(i.c, CROPS.length) && int(i.v, VARIANTS.length) && i.k > 0;

export function load() {
  const s = fresh();
  let d;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* start again */ }
  if (d?.v !== 1) return s;
  // take over each part only if it still makes sense, so an odd save can't break the game
  if (d.at > 0) s.at = Math.min(d.at, Date.now());
  for (const k of ['coins', 'ribbons', 'step']) if (Number.isSafeInteger(d[k]) && d[k] >= 0) s[k] = d[k];
  if (d.volume >= 0 && d.volume <= 1) s.volume = d.volume;
  if (int(d.look?.s, SPECIES.length) && int(d.look.c, COLORS.length) && int(d.look.h, HATS.length)) s.look = d.look;
  if (int(d.name?.[0], NAMES[0].length) && int(d.name[1], NAMES[1].length)) s.name = d.name;
  if (int(d.size, PLOT_SIZES.length)) s.size = d.size;
  s.can = !!d.can;
  if (Array.isArray(d.tiles)) s.tiles = s.tiles.map((_, i) => { const t = d.tiles[i]; return t && (t.c === -1 || (int(t.c, CROPS.length) && t.g >= 0 && t.lim >= 0)) ? { q: 0, ...t } : null; });
  if (Array.isArray(d.crops)) s.crops = [...new Set([0, ...d.crops.filter((c) => int(c, CROPS.length))])].sort((a, b) => a - b);
  if (Array.isArray(d.hats)) s.hats = [...new Set([0, ...d.hats.filter((h) => int(h, HATS.length))])];
  if (!s.hats.includes(s.look.h)) s.look.h = 0;
  if (s.crops.includes(d.seed)) s.seed = d.seed;
  if (Array.isArray(d.bag)) s.bag = d.bag.filter(item);
  for (let c = 0; c < CROPS.length; c++) { const j = d.journal?.[c]; if (j?.n > 0 && j.k > 0) s.journal[c] = { n: j.n, k: j.k, vs: Array.isArray(j.vs) ? j.vs : [] }; }
  s.npc = s.npc.map((n, i) => ({ hearts: d.npc?.[i]?.hearts | 0, n: d.npc?.[i]?.n | 0 }));
  if (d.fair && Number.isInteger(d.fair.round) && item(d.fair.item)) s.fair = d.fair;
  return s;
}
export function store(s) {
  s.at = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private browsing: play on without saving */ }
}

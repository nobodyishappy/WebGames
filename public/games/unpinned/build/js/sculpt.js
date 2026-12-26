// Models sculpted in Blender (see blender/), stored as little-endian triangles: position 9 x int16, colour 3 bytes, kind 1 byte.
// Anything that fails to load is simply missing, and the game draws its plain shapes instead.
const DB = new Map();
await Promise.all(['barrow', 'stilt', 'tide', 'climber'].map(async (name) => {
  try {
    const res = await fetch(new URL(`../models/${name}.bin`, import.meta.url)); if (!res.ok) throw new Error(res.status);
    const buf = await res.arrayBuffer(), v = new DataView(buf), n = v.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
    for (const [k, [at, count, scale]] of Object.entries(head)) DB.set(`${name}.${k}`, { v, at: 4 + n + at, count, scale });
  } catch (e) { if (globalThis.document) console.warn(`Model ${name} did not load`, e); }
}));
export const has = (id) => DB.has(id);
/** Calls f(a, b, c, colour, kind) for every triangle. Kind 1 is climbable turf, 2 is hanging mane. */
export function each(id, f) {
  const { v, at, count, scale } = DB.get(id);
  for (let i = 0; i < count; i++) {
    const o = at + i * 22, p = (k) => [v.getInt16(o + k * 6, true) * scale, v.getInt16(o + k * 6 + 2, true) * scale, v.getInt16(o + k * 6 + 4, true) * scale];
    f(p(0), p(1), p(2), [v.getUint8(o + 18) / 255, v.getUint8(o + 19) / 255, v.getUint8(o + 20) / 255], v.getUint8(o + 21), i);
  }
}

// Saves live in the browser's database, packed, in three slots. Each slot keeps its last good copy too.
const DB = 'daylight-robbery', ST = 'saves', SET = 'daylight-robbery.settings'; let db = null, last = Promise.resolve();
const open = () => db ??= new Promise((ok, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); }).catch((e) => { db = null; throw e; });
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(ST, mode), q = fn(t.objectStore(ST)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error ?? new Error('not saved')); }); };
const pipe = async (data, s) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(s)).arrayBuffer());
export const pack = async (o) => pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('gzip')); export const unpack = async (u) => JSON.parse(new TextDecoder().decode(await pipe(u, new DecompressionStream('gzip'))));
const fine = (d) => d && d.v === 1 && Array.isArray(d.worlds) && Array.isArray(d.pack) && Number.isFinite(d.seed);
const about = (d) => ({ at: Date.now(), time: d.time, level: d.level, rockets: d.sphere.rockets, sails: d.sphere.fill.reduce((a, b) => a + b, 0), builds: d.worlds.reduce((a, w) => a + w.b.length, 0), won: d.won });
/** Writes a game into a slot. Saves never overlap: each waits for the one before. */
export const save = (slot, d) => last = last.catch(() => {}).then(async () => { const data = await pack(d), info = about(d); const old = await run('readonly', (s) => s.get(slot)); await run('readwrite', (s) => { if (old && (!old.keptAt || Date.now() - old.keptAt > 600000)) { s.put(old, slot + '.old'); } return s.put({ ...info, data, keptAt: old && old.keptAt && Date.now() - old.keptAt <= 600000 ? old.keptAt : Date.now() }, slot); }); return info; });
/** Reads a slot; if it is broken, the copy before it. */
export async function load(slot) { for (const k of [slot, slot + '.old']) { try { const r = await run('readonly', (s) => s.get(k)); if (!r) continue; const d = await unpack(r.data); if (fine(d)) return d; } catch (e) { console.warn('save', k, e); } } return null; }
export async function slots() { const out = []; for (const k of ['1', '2', '3']) { try { const r = await run('readonly', (s) => s.get(k)); out.push(r ? { slot: k, ...r, data: null } : { slot: k, empty: true }); } catch { out.push({ slot: k, empty: true, broken: true }); } } return out; }
export const wipe = (slot) => run('readwrite', (s) => { s.delete(slot + '.old'); return s.delete(slot); });
/** Saves to a file on your computer, and reads one back. */
export async function toFile(d) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([await pack(d)], { type: 'application/octet-stream' })); a.download = `daylight-robbery-${new Date().toISOString().slice(0, 10)}.save`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
export async function fromFile(f) { const d = await unpack(new Uint8Array(await f.arrayBuffer())); if (!fine(d)) throw new Error('not a save'); return d; }
export const settings = { sound: .8, music: .5, quality: 'high', signs: 1, ...(() => { try { return JSON.parse(localStorage.getItem(SET)) ?? {}; } catch { return {}; } })() };
export const keep = () => { try { localStorage.setItem(SET, JSON.stringify(settings)); } catch { /* private window */ } };
/** Asks the browser not to throw saves away when space runs low. */
export const guard = () => { navigator.storage?.persist?.().catch(() => {}); };

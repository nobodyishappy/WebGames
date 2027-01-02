// Keeps the game in this browser.
/** On your own computer only: ?from=101 starts a try-out at that level, kept apart from your own game. */
export const trial = ['localhost', '127.0.0.1'].includes(location.hostname) && /^\d+$/.test(new URLSearchParams(location.search).get('from') ?? '') ? new URLSearchParams(location.search).get('from') : null;
const KEY = 'out-on-a-limb' + (trial ? '.trial' + trial : '');
/** The prepared workshop for a try-out, the first time. */
export async function prepare() { if (!trial || localStorage.getItem(KEY)) return; try { const r = await fetch(`test/trial${trial}.json`); if (r.ok) localStorage.setItem(KEY, JSON.stringify({ ...(await r.json()), at: Date.now() })); } catch { /* starts from nothing */ } }
/** Reads the save. One it cannot use is put aside instead of being written over, and so is the last one from before robots had roles. */
export function load() {
  let text = null; try { text = localStorage.getItem(KEY); const s = JSON.parse(text), ok = s && (s.v === 1 || s.v === 2) && Array.isArray(s.items) && Array.isArray(s.cores) && Array.isArray(s.robots); if (text && !ok) localStorage.setItem(KEY + '.unread', text); if (ok && !s.era && s.v === 1) localStorage.setItem(KEY + '.before-roles', text); return ok ? s : null; }
  catch { try { if (text) localStorage.setItem(KEY + '.unread', text); } catch { /* full, or a private window */ } return null; }
}
export function save(S) { try { S.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } }
export function wipe() { try { localStorage.removeItem(KEY); } catch { /* private window */ } }

// What is remembered between visits. Everything lives in one entry of the browser's storage.
import { WHO, STAGES, FORMS } from './data.js'; import { GEAR } from './gear.js';
const KEY = 'beast-dressed'; const fresh = () => ({ v: 1, have: [], level: {}, gear: {}, bag: {}, stage: 0, best: {}, night: 0, forms: [], seen: {}, sound: true, music: true, speed: 1 });
export let save = fresh(); let broken = false;
export function load() {
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* blocked or damaged: start again */ } save = fresh(); if (!d || typeof d !== 'object') return save; const num = (v, a, b, z) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.floor(v))) : z);
  save.have = (Array.isArray(d.have) ? d.have : []).filter((w, i, l) => w in WHO && l.indexOf(w) === i); for (const w of save.have) { save.level[w] = num(d.level?.[w], 1, 99, 1); save.gear[w] = {}; } for (const k of Object.keys(GEAR)) { const n = num(d.bag?.[k], 0, 99, 0); if (n) save.bag[k] = n; }
  const used = new Set(); for (const w of save.have) for (const slot of ['hat', 'hand', 'body']) { const g = d.gear?.[w]?.[slot]; if (g && save.bag[g] && GEAR[g].slot === slot && !used.has(g)) { save.gear[w][slot] = g; used.add(g); } }
  save.stage = num(d.stage, 0, STAGES.length, 0); for (const s of STAGES) { const n = num(d.best?.[s.id], 0, 10, 0); if (n) save.best[s.id] = n; } save.night = num(d.night, 0, 9999, 0); save.forms = (Array.isArray(d.forms) ? d.forms : []).filter((f, i, l) => typeof f === 'string' && l.indexOf(f) === i && f.split('.')[0] in WHO && f.split('.')[1] in FORMS); if (d.seen && typeof d.seen === 'object') for (const k of Object.keys(d.seen)) if (d.seen[k]) save.seen[k] = 1; save.sound = d.sound !== false; save.music = d.music !== false; save.speed = num(d.speed, 1, 3, 1); return save;
}
export function keep() { if (broken) return; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { broken = true; } }
export function wipe() { const { sound, music } = save; save = fresh(); save.sound = sound; save.music = music; keep(); return save; }
export const join = (who, level = 1) => { if (save.have.includes(who)) return; save.have.push(who); save.level[who] = level; save.gear[who] = {}; keep(); };

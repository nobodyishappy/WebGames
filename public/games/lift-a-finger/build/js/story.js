// Turns what a machine did into the run-on sentence under an old newspaper cartoon.
import { PARTS } from './parts.js';
const NAMES = {
  hand: 'hand', marble: 'marble', bowling: 'bowling ball', tennis: 'tennis ball', balloon: 'balloon', books: 'books', teeth: 'false teeth', toast: 'toast', shelf: 'shelf', crate: 'cupboard', ramp: 'ramp', gutter: 'drainpipe', drum: 'drum',
  seesaw: 'seesaw', hoist: 'hoist', boot: 'boot', button: 'button', fan: 'fan', toaster: 'toaster', radio: 'radio', match: 'match', cactus: 'cactus', rocket: 'rocket', anvil: 'anvil', scissors: 'scissors', cat: 'cat', bell: 'bell', clock: 'alarm clock',
  egg: 'egg', pig: 'piggy bank', fly: 'fly', cake: 'candles', lamp: 'lamp', telly: 'telly', kettle: 'kettle', plate: 'plate', bowl: 'goldfish bowl', can: 'watering can', cuckoo: 'cuckoo clock', nut: 'walnut', jar: 'jar', moth: 'moth', mosquito: 'mosquito',
};
const PLURAL = new Set(['books', 'teeth', 'scissors', 'cake']);
export const nameOf = p => NAMES[p.skin] ?? NAMES[p.type];
const TOUCH = { shelf: { teeth: 'marches along', books: 'falls onto', _: 'lands on' }, crate: { _: 'lands on' }, ramp: { _: 'rolls down', books: 'slides down', teeth: 'slides down', toast: 'slides down', anvil: 'slides down' }, gutter: { _: 'swoops down' }, drum: { _: 'bounces off' } };
const KNOCK = { marble: 'bumps', tennis: 'bops', bowling: 'clobbers', anvil: 'flattens', books: 'topples onto', teeth: 'nips', toast: 'bops', boot: 'kicks', cat: 'pushes', seesaw: 'flings', hoist: 'lets go of', balloon: 'nudges', rocket: 'rams', can: 'nudges', drum: 'bounces' };
const MET = { hoist: 'drops into', seesaw: 'lands on', books: 'knocks over', teeth: 'sets off' };
const DO = { boot: 'treads on', press: 'presses', power: 'switches on', strike: 'strikes', prick: 'drifts into', snip: 'closes', ring: 'rings', fuse: 'lights', pop: 'pops', wake: 'wakes',
  hush: 'silences', crack: 'cracks', smash: 'smashes', swat: 'swats', dark: 'switches off', telly: 'switches on', boil: 'switches on', serve: 'lands on', plop: 'drops into', pour: 'tips' };
const plural = v => v.replace(/^\S+/, w => /(ss|sh|ch|x)es$/.test(w) ? w.slice(0, -2) : w.slice(0, -1));
function verb(e, by) {
  const p = e.p.type;
  if (e.kind === 'touch') return TOUCH[p]?.[by.type] ?? TOUCH[p]?._ ?? 'meets';
  if (e.kind === 'shove') return { hand: 'drops', toaster: 'fires' }[by.type];
  if (e.kind === 'knock') return KNOCK[by.type] && by.type !== 'hoist' && MET[p] || KNOCK[by.type] || 'bumps';
  if (e.kind === 'blow') return p === 'cake' ? 'blows out' : p === 'balloon' ? 'blows on' : 'blows away';
  if (e.kind === 'cut') return p === 'anvil' ? 'cuts down' : 'sets free';
  if (e.kind === 'burn') return 'burns through the string of';
  return e.kind === 'swat' && by.type === 'balloon' ? 'shoos' : DO[e.kind];
}
/** Letters for each part in the order it joined in, and the caption split into pieces: {text} or {part, letter}. */
export function tell(m, ending) {
  const chain = m.chain(), letters = new Map(), out = [], put = s => out.push({ text: s }), the = p => { if (!letters.has(p)) letters.set(p, letters.size < 26 ? String.fromCharCode(65 + letters.size) : letters.size + 1 + ''); out.push({ part: p, letter: letters.get(p), text: `${nameOf(p)} (${letters.get(p)})` }); };
  let subject = null, object = null, last = '', n = 0;
  for (const e of chain) {
    const by = e.by; if (!by || by === e.p) { if (!letters.has(e.p) && e.kind !== 'lift') { put(n ? '; the ' : 'The '); the(e.p); put(` ${PLURAL.has(e.p.type) ? 'start' : 'starts'} by itself`); object = subject = e.p; n++; } continue; }
    const v = verb(e, by); if (!v || letters.has(e.p) && (e.kind === 'touch' || PARTS[e.p.type].passive)) continue;
    const s = PLURAL.has(by.type) ? plural(v) : v;
    if (!n) { put('The '); the(by); put(` ${s} the `); } else if (by === object) put(`, which ${s} the `); else if (by === subject) put(s === last ? ' and the ' : ` and ${s} the `); else { put(n > 5 && n % 4 === 0 ? '. The ' : '; the '); the(by); put(` ${s} the `); }
    the(e.p); subject = by; object = e.p; last = s; n++;
  }
  put('. ' + ending); return { pieces: out, letters };
}

// Drawing the machine and the room beside it.
import { BOX, SIZE } from './machine.js';
import { INK, C, layers, body, foe, hero, thing } from './art.js';
import { ITEMS } from './items.js';

export const FONT = '"Franklin Gothic Medium", "Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';
/** Match a canvas to its size on the page. */
export function fit(el) {
  const r = Math.min(2, devicePixelRatio || 1), w = el.clientWidth, h = el.clientHeight;
  if (el.width !== Math.round(w * r) || el.height !== Math.round(h * r)) { el.width = Math.round(w * r); el.height = Math.round(h * r); }
  const c = el.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); return [c, w, h];
}
const rr = (c, x, y, w, h, r, fill, line = 4) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } };
const label = (c, s, x, y, size, fill = C.foam, line = 5) => { c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (line) { c.lineWidth = line; c.strokeStyle = INK; c.strokeText(s, x, y); } c.fillStyle = fill; c.fillText(s, x, y); };

// ---------- machine ----------
const PAD = 18, TOP = 40, FOOT = 34, FW = BOX.w + PAD * 2, FH = BOX.h + TOP + FOOT;
export const cab = { x: 0, y: 0, k: 1 }; // where the inside of the box starts on its canvas
export const toBox = (x, y) => [(x - cab.x) / cab.k, (y - cab.y) / cab.k];

export function drawMachine(c, w, h, m, { t = 0, over = null, canGrab = false, magnetic = false } = {}) {
  const k = cab.k = Math.min(w / FW, h / FH); cab.x = (w - BOX.w * k) / 2; cab.y = (h - FH * k) / 2 + TOP * k;
  c.save(); c.translate(cab.x + (m.bumped > .4 ? Math.sin(t * 70) * 5 * m.bumped : 0), cab.y); c.scale(k, k);
  rr(c, -PAD + 2, -TOP + 2, FW - 4, FH - 4, 20, C.deep); rr(c, -PAD + 9, -TOP + 8, FW - 18, 26, 9, C.butter, 3);
  for (let i = 0; i < 17; i++) { c.beginPath(); c.arc(8 + i * 29, -TOP + 21, 5, 0, 7); c.fillStyle = (i + Math.floor(t * (m.ready ? 2 : 7))) % 2 ? '#fff' : C.coral; c.fill(); }
  c.save(); c.beginPath(); c.roundRect(0, 0, BOX.w, BOX.h, 8); c.clip();
  c.fillStyle = '#1f4a57'; c.fillRect(0, 0, BOX.w, BOX.h);
  c.fillStyle = '#255666'; for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) c.fillRect(x * 58, y * 58, 58, 58);
  c.fillStyle = '#16323f'; c.fillRect(BOX.wall, 0, BOX.w, BOX.h);
  const g = c.createLinearGradient(0, BOX.top, 0, BOX.h); g.addColorStop(0, '#0d1c2800'); g.addColorStop(1, '#0d1c28'); c.fillStyle = g; c.fillRect(BOX.wall, BOX.top, 200, BOX.h);
  c.globalAlpha = .55; for (let i = 0; i < 3; i++) { const y = 262 + ((i * 44 + t * 30) % 132); layers(c, [[`M${BOX.chute - 18} ${y | 0}l18 14l18 -14`, 0, 6, C.butter]]); } c.globalAlpha = 1;
  if (m.level < BOX.h) { c.fillStyle = '#2f9c9555'; c.fillRect(0, m.level, BOX.wall, BOX.h); }
  // aim line
  const H = m.head;
  if (canGrab) { c.setLineDash([3, 12]); c.lineWidth = 4; c.lineCap = 'round'; c.strokeStyle = C.butter; c.beginPath(); c.moveTo(H.x, H.y + 95); c.lineTo(H.x, BOX.h - 8); c.stroke(); c.setLineDash([]); }
  layers(c, [[`M-10 ${BOX.h - 26}L26 ${BOX.h + 10}H-10z`, C.sea], [`M${BOX.wall + 6} ${BOX.h - 22}L${BOX.wall - 22} ${BOX.h + 8}H${BOX.wall + 6}z`, C.sea]]);
  for (const b of m.world.bodies) body(c, b, b === over);
  if (m.world.slick < 1) { c.fillStyle = '#f7a6a030'; c.fillRect(0, 200, BOX.wall, BOX.h); for (let i = 0; i < 9; i++) { c.beginPath(); c.arc((i * 83) % 350, BOX.h - ((t * 22 + i * 57) % 230), 4 + i % 4 * 2, 0, 7); c.strokeStyle = '#ffffff90'; c.lineWidth = 2; c.stroke(); } }
  // rail, cable and claw
  c.fillStyle = INK; c.fillRect(0, 14, BOX.w, 14); c.fillStyle = C.steel; c.fillRect(0, 16, BOX.w, 5);
  c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(H.x, 20); c.lineTo(H.x, H.y); c.stroke(); c.strokeStyle = C.steel; c.lineWidth = 4; c.setLineDash([7, 4]); c.stroke(); c.setLineDash([]);
  rr(c, H.x - 24, 8, 48, 24, 6, C.butter);
  for (const f of m.world.fingers) for (const [lw, col] of [[16, INK], [9, magnetic ? C.coral : C.foam]]) { c.lineWidth = lw; c.strokeStyle = col; c.lineJoin = c.lineCap = 'round'; c.beginPath(); f.wp.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); }
  c.beginPath(); c.arc(H.x, H.y, 17, 0, 7); c.fillStyle = C.coral; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(H.x - 5, H.y - 5, 4, 0, 7); c.fillStyle = '#ffffffb0'; c.fill();
  c.fillStyle = C.foam; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(BOX.wall - 5, BOX.top - 4, 10, BOX.h, 5); c.fill(); c.stroke();
  if (m.level < BOX.h) { c.fillStyle = '#5fd0c838'; c.beginPath(); c.moveTo(0, BOX.h); for (let x = 0; x <= BOX.wall - 5; x += 10) c.lineTo(x, m.level + Math.sin(x * .05 + t * 3) * 3); c.lineTo(BOX.wall - 5, BOX.h); c.fill(); }
  c.fillStyle = '#ffffff12'; c.beginPath(); c.moveTo(40, 0); c.lineTo(130, 0); c.lineTo(20, BOX.h); c.lineTo(-70, BOX.h); c.fill(); c.beginPath(); c.moveTo(160, 0); c.lineTo(185, 0); c.lineTo(75, BOX.h); c.lineTo(50, BOX.h); c.fill();
  c.restore(); c.beginPath(); c.roundRect(0, 0, BOX.w, BOX.h, 8); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  rr(c, BOX.wall + 6, BOX.h + 6, 108, 20, 6, INK, 0); rr(c, 6, BOX.h + 8, 340, 14, 6, '#a93625', 0);
  c.restore();
}

// ---------- room ----------
const SKY = [{ far: '#3f8a7d', wall: '#2c6f69', line: '#235c59', floor: '#1b4347', light: '#ffe9a040' }, { far: '#2f6f9a', wall: '#23577f', line: '#1b4769', floor: '#143650', light: '#8fd3d638' }, { far: '#8c4a5c', wall: '#6d3650', line: '#582a44', floor: '#3a1d35', light: '#ffcf5638' }];
export const room = { s: 1, foes: [], hero: [0, 0] };
function backdrop(c, w, h, zone, t, ground, s) {
  const p = SKY[zone]; c.fillStyle = p.wall; c.fillRect(0, 0, w, h);
  const bw = 62 * s, bh = 27 * s; c.strokeStyle = p.line; c.lineWidth = 3 * s; c.beginPath();
  for (let y = ground, r = 0; y > -bh; y -= bh, r++) { c.moveTo(0, y); c.lineTo(w, y); for (let x = (r % 2) * bw / 2; x < w; x += bw) { c.moveTo(x, y); c.lineTo(x, y - bh); } } c.stroke();
  const cx = w * .5, R = 150 * s;
  if (zone < 2) { c.beginPath(); c.arc(cx, ground - 60 * s, R, 0, 7); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(cx, ground - 60 * s, R - 9 * s, 0, 7); c.fillStyle = p.far; c.fill(); c.beginPath(); c.arc(cx + 6 * s, ground - 55 * s, R * .66, 0, 7); c.fillStyle = p.line; c.fill(); c.beginPath(); c.arc(cx + 10 * s, ground - 50 * s, R * .36, 0, 7); c.fillStyle = INK; c.fill(); }
  else for (const x of [.2, .5, .8]) { c.fillStyle = INK; c.beginPath(); c.roundRect(w * x - 40 * s, ground - 190 * s, 80 * s, 240 * s, 40 * s); c.fill(); c.fillStyle = p.far; c.beginPath(); c.roundRect(w * x - 33 * s, ground - 183 * s, 66 * s, 230 * s, 33 * s); c.fill(); c.fillStyle = C.butter; c.beginPath(); c.arc(w * x + 20 * s, ground - 80 * s, 5 * s, 0, 7); c.fill(); }
  c.fillStyle = p.light; for (const x of zone === 0 ? [.16, .42, .74] : [.3, .72]) { const o = Math.sin(t * .5 + x * 9) * 8 * s; c.beginPath(); c.moveTo(w * x - 16 * s, 0); c.lineTo(w * x + 16 * s, 0); c.lineTo(w * x + 86 * s + o, ground); c.lineTo(w * x - 26 * s + o, ground); c.fill(); }
  if (zone < 2) { c.lineWidth = 26 * s; c.strokeStyle = INK; const y = 34 * s; c.beginPath(); c.moveTo(-9, y); c.lineTo(w + 9, y); c.stroke(); c.lineWidth = 18 * s; c.strokeStyle = zone ? C.shade : C.rust; c.stroke(); for (let x = .2; x < 1; x += .3) { rr(c, w * x, y - 17 * s, 16 * s, 34 * s, 3, zone ? C.steel : '#d07d4f', 4 * s); } }
  c.fillStyle = p.floor; c.fillRect(0, ground, w, h); c.fillStyle = INK; c.fillRect(0, ground - 2 * s, w, 5 * s);
  if (zone === 1) { c.fillStyle = '#5fa3ab55'; for (let i = 0; i < 9; i++) { const x = ((i * 137 + t * 14) % (w + 90)) - 60; c.beginPath(); c.roundRect(x, ground + (14 + i * 17 % 70) * s, 46 * s, 5 * s, 3 * s); c.fill(); } }
  for (let i = 0; i < 3; i++) { const q = (t * .45 + i * .37) % 1; c.fillStyle = C.sky; c.beginPath(); c.ellipse(w * (.12 + i * .38), 50 * s + q * q * (ground - 50 * s), 2.5 * s, 5 * s, 0, 0, 7); if (q > .05) c.fill(); }
}
const shadow = (c, r) => { c.fillStyle = '#00000045'; c.beginPath(); c.ellipse(0, 3, r, 8, 0, 0, 7); c.fill(); };
const bar = (c, x, y, w, v, max, block) => {
  rr(c, x - w / 2, y, w, 15, 7, '#0008', 0); c.save(); c.beginPath(); c.roundRect(x - w / 2, y, w, 15, 7); c.clip(); c.fillStyle = C.coral; c.fillRect(x - w / 2, y, w * v / max, 15); c.restore(); rr(c, x - w / 2, y, w, 15, 7, 0, 3.5);
  label(c, `${v}/${max}`, x, y + 8, 14, '#fff', 4);
  if (block) { layers(c, [[`M${x - w / 2 - 20} ${y - 6}h26v14q0 10 -13 15q-13 -5 -13 -15z`, C.sky, 3.5]]); label(c, block, x - w / 2 - 7, y + 6, 15, INK, 0); }
};
const ICON = { atk: [['M-9 9L7 -7M7 -7L9 -13L3 -11zM-10 3L-3 10', C.coral, 4], ['M-8 8L6 -6', 0, 2, '#fff']], block: [['M-10 -10H10V1Q10 9 0 13Q-10 9 -10 1z', C.sky]], power: [['M0 -12L11 0H5V11H-5V0H-11z', C.coral]], flood: [['M0 -13Q11 1 8 6Q5 12 0 12T-8 6Q-11 1 0 -13z', C.sky]], heal: [['M-4 -11H4V-4H11V4H4V11H-4V4H-11V-4H-4z', C.moss]], grease: [['M-7 4a6 6 0 1 0 .1 0zM5 -10a6 6 0 1 0 .1 0zM7 6a4 4 0 1 0 .1 0z', C.pink, 2.5]], steal: [['M-10 -2L-4 -11L-1 -3M2 -3L6 -12L10 -2V6Q8 12 0 12T-10 6z', C.butter]] };
/** What an enemy will do next, as [icon, text] pairs. */
export function intent(b, f) {
  const m = f.next, out = []; if (!m) return out;
  if (m.atk) out.push(['atk', `${b.hitFor(f)}${m.times ? ` x${m.times}` : ''}`]); if (m.block) out.push(['block', m.block]); if (m.power) out.push(['power', `+${m.power}`]); if (m.heal) out.push(['heal', m.heal]);
  for (const id of ['lint', 'barnacle', 'bill']) if (m[id]) out.push([id, `x${m[id]}`]);
  if (m.flood) out.push(['flood', 'Flood']); if (m.grease) out.push(['grease', 'Soap']); if (m.steal) out.push(['steal', `Steal ${m.steal}`]); return out;
}
/** s: { zone, battle, hero: {dx, hurt, raise}, foes: Map(f -> {dx, hurt, gone}), pops } */
export function drawRoom(c, w, h, s, t) {
  const crowd = s.battle ? s.battle.foes.length : 0, k = Math.min(w / 540, h / 400, 1.7), ground = h * (s.battle ? .8 : .86); room.s = k;
  c.save(); if (s.shake > 0) c.translate(Math.sin(t * 60) * s.shake * 7, 0); backdrop(c, w, h, s.zone, t, ground, k);
  const hx = s.battle ? w / 2 - 158 * k : w * (s.heroAt ?? .5); room.hero = [hx, ground - 60 * k]; room.foes = [];
  if (!s.noHero) { c.save(); c.translate(hx + (s.hero.dx || 0) * k, ground + 8 * k); c.scale(k, k); shadow(c, 70); hero(c, t, { mood: s.hero.hurt > 0 ? 1 : 0, raise: s.hero.raise || 0 }); c.restore(); }
  if (s.battle) {
    const b = s.battle; c.save(); c.translate(hx, ground + 24 * k); c.scale(k, k); bar(c, 0, 0, 130, b.run.hp, b.run.max, b.block);
    const st = [b.power && `Power ${b.power}`, b.spikes && `Spikes ${b.spikes}`, b.again && 'Twice', b.magnet && `Magnet ${b.magnet}`].filter(Boolean).join('  '); if (st) label(c, st, 0, 30, 16, C.butter); c.restore();
    b.foes.forEach((f, i) => {
      const a = s.foes.get(f) ?? {}, x = w / 2 + (crowd > 1 ? 62 + i * 138 : 132) * k; if (a.gone >= 1) return;
      c.save(); c.translate(x + (a.dx || 0) * k, ground + 8 * k); c.scale(k, k); c.globalAlpha = 1 - (a.gone || 0); shadow(c, 48 * f.size);
      const q = Math.sin(t * 2.6 + i) * .018, sq = a.gone ? 1 - a.gone * .7 : 1, big = f.size * 1.12; c.scale(big * (1 - q) * (2 - sq), big * (1 + q) * sq); if (a.hurt > 0) { c.rotate(a.hurt * .16); c.filter = 'brightness(1.7)'; } foe(c, f.id, t); c.filter = 'none'; c.restore();
      const tall = { plunger: 168, landlord: 136, drip: 136, eel: 122, bob: 126, valve: 142, notice: 112, deposit: 112, puffer: 106 }[f.id] ?? 100, top = ground - tall * big * k; room.foes.push({ f, x, y: ground - 45 * f.size * k, r: 70 * f.size * k });
      if (f.hp <= 0) return;
      c.save(); c.translate(x, ground + 24 * k); c.scale(k, k); bar(c, 0, 0, 112, f.hp, f.max, f.block); label(c, f.name, 0, 30, 16, b.target === f && crowd > 1 ? C.butter : C.foam);
      const st2 = [f.power && `Power ${f.power}`, f.poison && `Poison ${f.poison}`, f.weak && 'Slippery'].filter(Boolean).join('  '); if (st2) label(c, st2, 0, 48, 14, C.moss); c.restore();
      const plan = intent(b, f); c.save(); c.translate(x, Math.max(60 * k, top - 20 * k)); c.scale(k, k); c.font = `19px ${FONT}`; const ws = plan.map(([, s]) => 34 + c.measureText(s).width), W = ws.reduce((a, b) => a + b, 14);
      rr(c, -W / 2, -17, W, 34, 9, C.foam, 3.5); layers(c, [['M-7 17L0 26L7 17', C.foam, 3.5]]); c.fillStyle = C.foam; c.fillRect(-8, 11, 16, 5); let q2 = -W / 2 + 10;
      plan.forEach(([ic, s], n) => { c.save(); c.translate(q2 + 11, 0); if (ITEMS[ic]) { c.scale(.58, .58); thing(c, ic); } else { c.scale(.85, .85); layers(c, ICON[ic]); } c.restore(); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText(s, q2 + 25, 1); q2 += ws[n]; });
      c.restore(); if (b.target === f && crowd > 1) layers(c, [[`M${(x - 9 * k) | 0} ${(ground + 90 * k) | 0}l${9 * k} ${-11 * k}l${9 * k} ${11 * k}z`, C.butter]]);
    });
  }
  for (const p of s.pops) { const q = p.t / 1.1; c.globalAlpha = Math.min(1, (1 - q) * 2.5); label(c, p.s, p.x, p.y - q * 46 * k, (p.big ? 34 : 21) * k * (q < .12 ? .6 + q * 4 : 1), p.col, 7 * k); c.globalAlpha = 1; }
  c.restore();
}

// The four rooms, printed in soft tones without any black, so that anything with a black line is part of the machine.
import { circ, rr, line, fill, dotted } from './ink.js';
export const LOOK = {
  kitchen: { wall: '#cbe5d8', deep: '#a9d0bf', soft: '#dff0e6', low: '#b9dccb', floor: '#e3b77f', plank: '#c8935a', sky: ['#fdf0c0', '#f9d98a'], page: '#8fc2ae' },
  parlour: { wall: '#f6dba2', deep: '#e6bd74', soft: '#fbe9bf', low: '#ecc985', floor: '#d99b67', plank: '#b97645', sky: ['#cdeaf2', '#f2f6df'], page: '#e2b566' },
  study: { wall: '#e9b39c', deep: '#d18d75', soft: '#f3cbb6', low: '#d99c84', floor: '#b87d5e', plank: '#955b42', sky: ['#f7b267', '#ef6f5a'], page: '#c97f69' },
  bedroom: { wall: '#a3abd6', deep: '#8089bd', soft: '#bbc2e6', low: '#8f98ca', floor: '#8f83ab', plank: '#6f638f', sky: ['#39427a', '#5a64a3'], page: '#727cb4' },
};
export function paintRoom(c, kind) {
  const L = LOOK[kind], W = 1200, soft = (d, f = L.soft, w = 2.4) => { if (f) fill(c, d, f); if (w) line(c, d, w, L.deep); };
  c.fillStyle = L.wall; c.fillRect(0, 0, W, 600);
  // wallpaper
  if (kind === 'kitchen') { c.globalAlpha = .5; for (let y = 34; y < 400; y += 60) for (let x = (y / 60 | 0) % 2 * 40 + 20; x < W; x += 80) { fill(c, `${circ(x, y, 3)}${circ(x - 6, y - 5, 3)}${circ(x + 6, y - 5, 3)}`, L.deep); line(c, `M${x},${y + 3}v9`, 1.6, L.deep); } }
  if (kind === 'parlour') { c.globalAlpha = .4; for (let x = 0; x < W; x += 60) { fill(c, `M${x},0h26v600h-26z`, L.soft); line(c, `M${x + 43},0v600`, 1.6, L.deep); } }
  if (kind === 'study') { c.globalAlpha = .42; for (let y = 0; y < 460; y += 66) for (let x = (y / 66 | 0) % 2 * 33; x < W + 40; x += 66) line(c, `M${x},${y}q14,16 0,33q-14,-17 0,-33M${x - 14},${y + 17}q-10,8 -19,0M${x + 14},${y + 17}q10,8 19,0`, 1.8, L.deep); }
  if (kind === 'bedroom') { c.globalAlpha = .5; for (let y = 26; y < 460; y += 54) for (let x = (y / 54 | 0) % 2 * 45 + 18; x < W; x += 90) (x + y) % 4 ? fill(c, `M${x},${y - 7}l2,5l5,2l-5,2l-2,5l-2,-5l-5,-2l5,-2z`, L.soft) : line(c, `M${x + 3},${y - 5}a6,6 0 1 0 3,8a5,5 0 0 1 -3,-8`, 1.6, L.soft); }
  c.globalAlpha = 1;
  // window
  const win = (x, y, w, h) => {
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, L.sky[0]); g.addColorStop(1, L.sky[1]); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = g; c.fillRect(x, y, w, h);
    if (kind === 'bedroom') { fill(c, circ(x + w * .68, y + h * .32, 26), '#f7efc9'); fill(c, circ(x + w * .68 + 8, y + h * .32 - 5, 5), '#e6dbab'); for (let i = 0; i < 22; i++) fill(c, circ(x + (i * 53) % w, y + (i * 37) % (h * .7), i % 3 ? 1.4 : 2.2), '#dfe3f7'); } else if (kind === 'study') { fill(c, circ(x + w * .4, y + h * .72, 34), '#fbe08a'); } else { fill(c, circ(x + w * .74, y + h * .3, 24), kind === 'kitchen' ? '#fffbe4' : '#fbe08a'); fill(c, `${circ(x + w * .3, y + h * .3, 22, 9)}${circ(x + w * .4, y + h * .25, 18, 11)}`, '#ffffffc0'); }
    fill(c, `M${x},${y + h * .8}q${w * .25},${-h * .22} ${w * .55},0t${w * .5},${-h * .06}v${h}h${-w * 1.1}z`, kind === 'bedroom' ? '#2f3768' : kind === 'study' ? '#b4574c' : '#9cc79a'); if (kind !== 'kitchen') for (const k of [.2, .32, .8]) line(c, `M${x + w * k},${y + h * .85}v-16m-7,0a7,7 0 0 1 14,0v16h-14z`, 2, kind === 'bedroom' ? '#4b5590' : '#8d6f64'); c.restore();
    line(c, `M${x},${y}h${w}v${h}h${-w}zM${x + w / 2},${y}v${h}M${x},${y + h / 2}h${w}`, 9, L.deep); line(c, `M${x},${y}h${w}v${h}h${-w}zM${x + w / 2},${y}v${h}M${x},${y + h / 2}h${w}`, 5, L.soft); soft(rr(x - 14, y + h + 4, w + 28, 10, 3));
    for (const s of [0, 1]) { const q = s ? x + w + 16 : x - 16, d = s ? -1 : 1; soft(`M${q},${y - 16}h${d * w * .3}q${-d * w * .02},${h * .5} ${-d * w * .3},${h * .72}z`, L.low); line(c, `M${q + d * 14},${y - 14}q${-d * 2},${h * .4} ${-d * 6},${h * .62}M${q + d * 30},${y - 14}q${-d * 4},${h * .3} ${-d * 14},${h * .5}`, 1.8, L.deep); } line(c, `M${x - 30},${y - 17}h${w + 60}`, 7, L.deep);
  };
  const frame = (x, y, w, h, who) => { soft(rr(x, y, w, h, 3), L.low, 3); soft(rr(x + 9, y + 9, w - 18, h - 18, 2)); c.save(); c.translate(x + w / 2, y + h / 2); who?.(); c.restore(); };
  const kin = hat => () => { fill(c, 'M-24,34q0,-20 24,-20t24,20z', L.deep); fill(c, 'M-15,-4C-16,-24 16,-24 15,-4C15,3 11,4 10,12H-10C-11,4 -15,3 -15,-4z', L.wall); line(c, 'M-15,-4C-16,-24 16,-24 15,-4C15,3 11,4 10,12H-10C-11,4 -15,3 -15,-4z', 2, L.deep); fill(c, `${circ(-6, -4, 4)}${circ(6, -4, 4)}`, L.deep); line(c, 'M-4,11v-4M0,11v-4M4,11v-4', 1.4, L.deep); hat(); };
  const topper = kin(() => fill(c, 'M-20,-17h40v-4h-8v-16h-24v16h-8z', L.deep)), bun = kin(() => fill(c, `${circ(0, -25, 9)}M-17,-8q0,-14 17,-14t17,14q-17,-9 -34,0z`, L.deep)), bow = kin(() => fill(c, 'M0,-19l-13,-8v15zM0,-19l13,-8v15z', L.deep));
  if (kind === 'kitchen') { win(880, 74, 170, 190); line(c, 'M200,60h270', 6, L.deep); [[230, 26], [300, 20], [366, 30], [432, 22]].forEach(([x, r], i) => { line(c, `M${x},60v22`, 3, L.deep); if (i % 2) { soft(circ(x, 92 + r, r)); line(c, circ(x, 92 + r, r * .65), 1.8, L.deep); } else { line(c, `M${x},82v44`, 5, L.deep); soft(`M${x - r},126h${2 * r}q-2,34 ${-r},34t${-r},-34z`); } }); frame(590, 90, 84, 96, topper); for (let x = 0; x < W; x += 40) line(c, `M${x},440V572`, 1.6, L.deep); for (let y = 440; y < 572; y += 33) line(c, `M0,${y}H${W}`, 1.6, L.deep); }
  if (kind === 'parlour') { win(150, 86, 170, 190); frame(430, 70, 96, 116, bun); frame(560, 100, 74, 86, topper); frame(668, 82, 80, 96, bow); soft('M880,600V372h220V600h-44V430q0,-26 -30,-26h-72q-30,0 -30,26V600z'); soft(rr(862, 356, 256, 18, 3), L.low); fill(c, 'M926,600V440q0,-20 24,-20h80q24,0 24,20V600z', L.deep); }
  if (kind === 'study') { win(820, 78, 180, 180); frame(1060, 110, 80, 92, bun); frame(560, 84, 92, 110, bow); soft('M170,60h270v350h-270z', L.low, 3); for (let y = 60; y < 400; y += 87) { line(c, `M170,${y + 87}h270`, 6, L.deep); for (let x = 180, i = y; x < 424; i += 7) { const w = 10 + i * 13 % 9, h = 46 + i * 29 % 24; soft(rr(x, y + 84 - h, w, h, 1), i % 3 ? L.soft : L.wall, 1.8); x += w + (i % 5 ? 1 : 16); } } }
  if (kind === 'bedroom') { win(560, 70, 180, 190); frame(900, 90, 84, 100, topper); frame(1010, 120, 70, 80, bun); frame(280, 100, 80, 94, bow); soft('M820,600V420q0,-30 36,-34q34,-30 70,0q36,4 36,34V600z', L.low, 3); soft('M962,600V505q10,-26 60,-26h110q40,0 44,40V600z'); soft('M960,520q24,-40 74,-30q8,20 -10,34z'); }
  // rail, skirting, floor
  if (kind !== 'bedroom') { if (kind !== 'kitchen') { c.globalAlpha = .55; c.fillStyle = L.low; c.fillRect(0, 440, W, 140); c.globalAlpha = 1; for (let x = 24; x < W; x += 116) line(c, rr(x, 460, 92, 100, 4), 2, L.deep); } soft(rr(-4, 430, W + 8, 11, 2)); }
  soft(rr(-4, 578, W + 8, 23, 1)); c.fillStyle = L.floor; c.fillRect(0, 600, W, 60); line(c, 'M0,600H1200', 3.4, '#1f1a24'); fill(c, 'M0,602h1200v5h-1200z', '#ffffff40'); for (let x = 30, i = 0; x < W; x += 74 + i * 31 % 40, i++) line(c, `M${x},604v40`, 2, L.plank); fill(c, 'M0,628h1200v20h-1200z', L.plank);
  // printed shade in the corners
  const g = c.createRadialGradient(600, 270, 300, 600, 300, 800); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000'); const t = document.createElement('canvas'), s = c.getTransform().a; t.width = 1200 * s; t.height = 600 * s; const x = t.getContext('2d'); x.scale(s, s); x.fillStyle = dotted(x, L.deep, 7, 1.8); x.fillRect(0, 0, 1200, 600); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, 1200, 600); c.drawImage(t, 0, 0, 1200, 600);
}

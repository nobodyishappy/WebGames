// The climber's model: a young wanderer in a linen tunic, with a long torn cloth, a rope, a mask pushed aside and a parasol at the hip.
import { Geo } from './geo.js';
import { has } from './sculpt.js';
import { trs, mul, frame, damp, clamp } from './math.js';

export function makeClimber(r) {
  const m = (f) => { const g = new Geo(); f(g); const o = r.mesh(g); o.ghost = true; return o; };
  // sculpted in Blender, with plain stand-ins should the model file go missing
  const sculpt = (name, plain) => m((g) => (has('climber.' + name) ? g.sculpt('climber.' + name) : plain(g)));
  const body = sculpt('body', (g) => g.lathe('#e6d9bd', [[-.4, .22], [-.06, .145], [.32, .18], [.44, 0]], { size: [1, 1, .78] }).lathe('#1d6f76', [[.15, .235], [.34, .22], [.46, .1]], { size: [1, 1, .85] }));
  const head = sculpt('head', (g) => g.ball('#e2a77d', [0, .13, .015], [.11, .14, .12]).ball('#5a2c20', [0, .19, -.03], .14));
  const plait = sculpt('plait', (g) => g.box('#5a2c20', [0, -.15, -.04], [.05, .3, .05])), arm = sculpt('arm', (g) => g.box('#e6d9bd', [0, -.12, 0], [.09, .24, .09])), fore = sculpt('forearm', (g) => g.box('#e2a77d', [0, -.13, 0], [.06, .27, .06]));
  const thigh = sculpt('thigh', (g) => g.box('#a08d6c', [0, -.14, 0], [.11, .3, .11])), shin = sculpt('shin', (g) => g.box('#6a4430', [0, -.13, 0], [.1, .27, .1]).box('#6a4430', [0, -.245, .05], [.09, .06, .19]));
  // the cloth on its back: a chain of strips, each hung from the one above
  const LINK = .125, N = 7, teal = [.114, .435, .463], deep = [.07, .3, .34], gold = [.85, .7, .42];
  const wide = (k) => .19 - k * .055 + Math.sin(k * 9) * .004, cloth = Array.from({ length: N }, (_, i) => m((g) => {
    // a gently cupped strip, seen from both sides, meeting the next one edge to edge
    const row = (y) => { const k = (i + y) / N, w = wide(k); return [-1, -.45, .1, .55, 1].map((x) => [x * w, -y * LINK, .035 * x * x + Math.sin(x * 5 + k * 6) * .008]); };
    const band = (y0, y1, c) => { const a = row(y0), b = row(y1); for (let j = 0; j < 4; j++) for (const [s, q] of [[1, c.map((v) => v * (j % 2 ? 1 : .9))], [-1, deep]]) { const o = (v) => [v[0], v[1], v[2] - s * .004]; g.tri(o(a[j]), o(a[j + 1]), o(b[j + 1]), q, [0, -LINK / 2, s * 9]); g.tri(o(a[j]), o(b[j + 1]), o(b[j]), q, [0, -LINK / 2, s * 9]); } };
    if (i === 4) { band(-.04, .55, teal); band(.55, .75, gold); band(.75, 1, teal); } else if (i === 5) { band(-.04, .1, teal); band(.1, .28, gold); band(.28, 1, teal); } else if (i < N - 1) band(-.04, 1, teal);
    else { const a = row(-.04), low = [.9, .35, 1.25, .5, 1.05]; for (let j = 0; j < 4; j++) for (const s of [1, -1]) { const t = [(a[j][0] + a[j + 1][0]) / 2, -LINK * low[j] * 1.2, .02]; g.tri(a[j], a[j + 1], t, s > 0 ? teal : deep, [0, 0, s * 9]); } }
  })), bend = Array(N).fill(0);
  const parasol = m((g) => {
    for (let i = 0; i < 10; i++) { const p = (k, y, q) => [Math.sin(k / 10 * Math.PI * 2) * q, y, Math.cos(k / 10 * Math.PI * 2) * q], c = [[.98, .95, .86], [.85, .24, .26], [.94, .92, .82], [.85, .24, .26], [.09, .5, .53]][i % 5]; g.tri(p(i, 1.15, 1.45), p(i + 1, 1.15, 1.45), [0, 1.65, 0], c, [0, 0, 0]); g.tri(p(i, 1.13, 1.45), p(i + 1, 1.13, 1.45), [0, 1.6, 0], c.map((v) => v * .75), [0, 9, 0]); }
    g.box('#3a2430', [0, .75, 0], [.05, 1.8, .05]);
  });
  // furled: striped cloth gathered loosely round the stick, tied in the middle, with a crooked handle
  const furl = [[.96, .92, .82], [.78, .25, .25], [.96, .92, .82], [.12, .46, .5]], folded = m((g) => {
    g.lathe('#ffffff', [[-.34, .012], [-.3, .045], [-.2, .058], [-.1, .06], [-.06, .042], [-.02, .062], [.1, .088], [.13, .074], [.13, 0]], { sides: 8, rough: .22, shade: .06, paint: (v, i, j) => (i === 4 ? [.55, .38, .22] : furl[j % 4]) });
    g.box('#5a3a2a', [0, -.38, 0], [.018, .1, .018]).box('#5a3a2a', [0, .22, 0], [.028, .2, .028]).box('#5a3a2a', [.02, .33, 0], [.028, .06, .028], [0, 0, -.8]).box('#5a3a2a', [.06, .345, 0], [.06, .028, .028]).box('#5a3a2a', [.092, .315, 0], [.026, .06, .028]);
  });
  let hang = 0, tilt = 0, open = 0;
  return (p, dt) => {
    hang = damp(hang, p.on && p.n[1] < .6 ? 1 : p.gripping ? .8 : 0, 12, dt); open = damp(open, p.glide ? 1 : 0, 16, dt); tilt = damp(tilt, p.mode === 'ground' ? p.move * .16 : 0, 8, dt);
    if (p.safe > 0 && p.hearts > 0 && p.stun < 0 && Math.sin(p.safe * 40) > .4) return;
    // upright when standing; hugging the surface when hanging
    const wall = p.on && p.n[1] < .6, up = wall ? p.n : [0, 1, 0], base = wall ? frame(p.p, p.n.map((v) => -v), p.face[1] > .2 ? p.face : [0, 1, 0]) : frame(p.p, [p.face[0], 0, p.face[2]], up);
    const crouch = p.gripping && !wall ? 1 : 0, root = mul(base, trs(0, -crouch * .35, 0, tilt + crouch * .7 + (p.pulling ? -.5 + Math.sin(p.stride + performance.now() / 90) * .12 : 0)));
    const s = Math.sin(p.stride), swing = (p.on || p.mode === 'ground') ? s * clamp(p.move) : 0;
    const now = performance.now() / 1000, breath = Math.sin(now * 1.7) * (1 - clamp(p.move)) * .5 + .5, inAir = p.mode === 'air' ? 1 : 0, top = mul(root, trs(0, .49 + breath * .008, 0, -tilt - hang * .3 + crouch * -.4));
    r.draw(body, mul(root, trs(0, 0, 0, 0, swing * .1, 0, 1, 1 + breath * .012, 1))); r.draw(head, top);
    const walking = (p.on || p.mode === 'ground') ? clamp(p.move) : 0, c = Math.cos(p.stride), up2 = hang > .5;
    for (const k of [1, -1]) {
      // climbing goes hand over hand; running swings from the shoulder with bent elbows
      const hand = open * (k > 0 ? 1 : 0), reach = hang * (2.35 + s * k * walking * .4) + hand * 2.85 + inAir * (1 - open) * .9, rx = -clamp(reach, 0, 3) + (up2 ? 0 : swing * k * .75);
      const shoulder = mul(root, trs(k * .172, .315, 0, rx, 0, k * (.13 + inAir * (1 - hand) * .5 - hand * .13)));
      r.draw(arm, shoulder); r.draw(fore, mul(shoulder, trs(0, -.235, 0, -(.18 + walking * (up2 ? 0 : .85) + hang * (.55 - s * k * walking * .4) + crouch * .4) * (1 - hand * .8), k > 0 ? 0 : Math.PI, 0)));
      const lift = up2 ? .85 + s * k * walking * .45 : swing * k * .85 + inAir * (k > 0 ? .75 : .1) + crouch * .9, knee = up2 ? 1.15 + s * k * walking * .4 : walking * (.18 + Math.max(0, c * k) * 1.25) + inAir * (k > 0 ? 1 : .5) + crouch * 1.3;
      const hip = mul(root, trs(k * .083, -.3, 0, -lift, 0, k * .03)); r.draw(thigh, hip); r.draw(shin, mul(hip, trs(0, -.28, 0, knee)));
    }
    // cloth streams with speed, lifts on a fall and otherwise stirs in the wind
    const run = p.mode === 'ground' ? p.move : p.mode === 'air' ? .8 : p.move * .25, lift = p.mode === 'air' ? clamp(-p.v[1] * .06, -.2, .7) : 0; let link = mul(root, trs(0, .33, -.195));
    cloth.forEach((o, i) => {
      bend[i] = damp(bend[i], (i ? .05 : .12) + run * (i ? .085 : .5) + lift * (i ? .13 : .9) - (i ? 0 : tilt + crouch * .5), 9 - i * .9, dt);
      link = mul(link, trs(0, 0, 0, Math.max(i ? -.3 : .06, bend[i] + Math.sin(now * (2.2 + run * 5) - i * .75) * (.03 + run * .055)), 0, Math.sin(now * 1.3 - i * .5) * .028)); r.draw(o, link); link = mul(link, trs(0, -LINK, 0));
    });
    r.draw(plait, mul(top, trs(0, .13, -.13, clamp(bend[0] * .7 + bend[1] * .5 + Math.sin(now * 2.6) * .06, 0, 1.5), 0, -swing * .18)));
    if (open > .05) r.draw(parasol, mul(root, trs(.2, .5, .13, 0, performance.now() / 900, 0, .2 + open * .8, 1))); else r.draw(folded, mul(root, trs(-.215, -.12, -.03, .7, .4, -.1)));
  };
}

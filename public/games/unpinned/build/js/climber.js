// The climber's model: a small person in a cream poncho, hood and goggles, with a patched parasol and a bedroll.
import { Geo } from './geo.js';
import { trs, mul, frame, damp, clamp } from './math.js';

export function makeClimber(r) {
  const m = (f) => { const g = new Geo(); f(g); const o = r.mesh(g); o.ghost = true; return o; };
  const body = m((g) => { g.lathe('#f4ead6', [[-.45, .46], [.1, .3], [.38, .13], [.4, 0]], { sides: 8, shade: .05 }); g.lathe('#157f86', [[-.46, .49], [-.3, .44]], { sides: 8, shade: 0 }).lathe('#157f86', [[.2, .29], [.39, .16]], { sides: 8, shade: 0 }); g.lathe('#8a5a3a', [[-.36, 0], [-.36, .12], [.36, .12], [.36, 0]], { at: [0, .02, -.38], rot: [0, 0, Math.PI / 2], sides: 7 }); });
  const head = m((g) => {
    g.ball('#e2a77d', [0, .15, .02], .2, { sides: 8, shade: .02 }); g.lathe('#157f86', [[-.12, .3], [.1, .3], [.32, .24], [.5, .08], [.56, 0]], { at: [0, 0, -.07], sides: 8, shade: .06, rot: [-.18, 0, 0] });
    g.box('#3a2430', [0, .19, .2], [.38, .13, .08]); for (const x of [-.09, .09]) g.ball('#ffcf5a', [x, .19, .24], [.075, .075, .04], { rings: 3, sides: 7, shade: 0 }); g.box('#d63a3f', [0, .02, .17], [.34, .14, .14]);
  });
  const limb = m((g) => g.box('#e2a77d', [0, -.2, 0], [.13, .42, .13]).box('#3a2430', [0, -.42, .02], [.15, .1, .19]));
  const parasol = m((g) => {
    for (let i = 0; i < 10; i++) { const p = (k, y, q) => [Math.sin(k / 10 * Math.PI * 2) * q, y, Math.cos(k / 10 * Math.PI * 2) * q], c = [[.98, .95, .86], [.85, .24, .26], [.94, .92, .82], [.85, .24, .26], [.09, .5, .53]][i % 5]; g.tri(p(i, 1.15, 1.45), p(i + 1, 1.15, 1.45), [0, 1.65, 0], c, [0, 0, 0]); g.tri(p(i, 1.13, 1.45), p(i + 1, 1.13, 1.45), [0, 1.6, 0], c.map((v) => v * .75), [0, 9, 0]); }
    g.box('#3a2430', [0, .75, 0], [.05, 1.8, .05]);
  });
  const folded = m((g) => g.lathe('#d63a3f', [[-.7, 0], [-.5, .1], [.4, .06], [.4, 0]], { sides: 6 }));
  let hang = 0, tilt = 0, open = 0;
  return (p, dt) => {
    hang = damp(hang, p.on && p.n[1] < .6 ? 1 : p.gripping ? .8 : 0, 12, dt); open = damp(open, p.glide ? 1 : 0, 16, dt); tilt = damp(tilt, p.mode === 'ground' ? p.move * .16 : 0, 8, dt);
    if (p.safe > 0 && p.hearts > 0 && p.stun < 0 && Math.sin(p.safe * 40) > .4) return;
    // upright when standing; hugging the surface when hanging
    const wall = p.on && p.n[1] < .6, up = wall ? p.n : [0, 1, 0], base = wall ? frame(p.p, p.n.map((v) => -v), p.face[1] > .2 ? p.face : [0, 1, 0]) : frame(p.p, [p.face[0], 0, p.face[2]], up);
    const crouch = p.gripping && !wall ? 1 : 0, root = mul(base, trs(0, -crouch * .35, 0, tilt + crouch * .7 + (p.pulling ? -.5 + Math.sin(p.stride + performance.now() / 90) * .12 : 0)));
    const s = Math.sin(p.stride), swing = (p.on || p.mode === 'ground') ? s * clamp(p.move) : 0;
    r.draw(body, root); r.draw(head, mul(root, trs(0, .42, 0, -tilt - hang * .25)));
    for (const k of [1, -1]) {
      const reach = hang * 2.7 + open * (k > 0 ? 2.9 : .6) + (p.mode === 'air' ? .8 : 0) * (1 - open), sw = swing * k * (hang > .5 ? .45 : .8);
      r.draw(limb, mul(root, trs(k * .27, .22, .04, -clamp(reach, 0, 3) + sw, 0, k * .22)));
      r.draw(limb, mul(root, trs(k * .15, -.38, 0, -sw - hang * .5 - (p.mode === 'air' ? k * .4 : 0))));
    }
    if (open > .05) r.draw(parasol, mul(root, trs(.27, .5, .1, 0, performance.now() / 900, 0, .2 + open * .8, 1))); else r.draw(folded, mul(root, trs(.05, .05, -.3, .1, 0, .6)));
  };
}

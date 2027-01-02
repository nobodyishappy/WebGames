// Small pictures of the buildings for the panels, drawn once from the same models as the game.
import { BUILD } from './data.js'; import { tintOf } from './scene.js'; import { norm, cross, mul, lin } from './math.js';
const done = {}; export const thumb = (t) => done[t] ?? '';
/** Draws every building once. Call it before the first frame; it borrows the game's own canvas. */
export function shoot(S, size = 144) {
  const G = S.G, gl = G.gl, w = G.w, h = G.h, samples = G.samples; G.size(size, size); const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  for (const t in BUILD) { const U = 60, M = S.m(t === 'belt1' || t === 'belt2' || t === 'belt3' ? 'belt' : t), s = BUILD[t].s, top = Math.min(M.top ?? 1, s * 2.1), D = Math.max(s * 1.5, top * 1.15) * 1.42, at = [0, U + top * .42, 0], e = norm([.62, .62, .78]).map((v) => v * D), eye = e.map((v, k) => v + at[k]), VP = Float32Array.from(mul(S.persp(.62, 1, .1, 100), S.look(eye, at, [0, 1, 0]))), sun = norm([.35, .9, .55]);
    G.begin(); gl.clearColor(.05, .09, .2, 1); gl.clear(gl.COLOR_BUFFER_BIT); S.drawn = []; M.k = 0; const list = t.startsWith('belt') ? [-1, 0, 1] : [0]; for (const z of list) S.put(M, [0, U, z, 1, 0, 0, 0, 0, 1], t.startsWith('belt') ? [0, 0xf2c53a, 0x3fd0e8, 0xc07bff][BUILD[t].tier] : tintOf(t), 1, .3, 0, 3);
    const sc = { uSun: sun, uCam: eye, uSky: lin('#5f9be0'), uHaze: lin('#a9c6ea'), uNight: [.16, .2, .34], uFog: 0, uTime: .4, uAir: 0, uSunPow: .8, uShOn: 0, uShadow: 1, uShM: VP }; G.use(G.pProp, sc, { uVP: VP, uPal: G.pal, uAtlas: 0, uGhost: [0, 0, 0, 0], uLift: 0 }); gl.enable(gl.CULL_FACE); G.copies(M, M.d, M.k); M.k = 0; M.on = false; G.finish({ time: 0 }); x.drawImage(G.canvas, 0, 0, size, size); done[t] = c.toDataURL('image/jpeg', .9); }
  void cross; G.samples = samples; G.size(w, h);
}

// Drawing with WebGL. World units: a card is 1 wide and 1.4 high. The desk is z = 0 and the eye is 9 above it.
import * as S from './shaders.js';
export const EYE = 9, PLATE = [6.5, 4.1];
let gl, P = {}, M = {}, T = {}, cam, rt, quadVao, bitsVao, bitsBuf, black, white, hdr = true, aniso = null;
export const lost = { now: false };

// ---------- matrices, column by column ----------
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
/** Place, turn (about x, then y, then z) and size. */
export function pose({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 }) {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
  return new Float32Array([s * c * e, s * c * f, -s * d, 0, s * (b * d * e - a * f), s * (b * d * f + a * e), s * b * c, 0, s * (a * d * e + b * f), s * (a * d * f - b * e), s * a * c, 0, x, y, z, 1]);
}
export const shiftBy = (m, x, y, z) => mul(m, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]));
export const apply = (m, x, y, z = 0) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

function program(vs, fs) {
  const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, S.HEAD + src); gl.compileShader(s); gl.attachShader(p, s); p[t] = s; }
  gl.linkProgram(p); return { p, u: {} };
}
/** Shaders compile side by side; errors and uniforms are read once all of them have been handed over. */
function ready(q) { if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error([gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map(t => gl.getShaderInfoLog(q.p[t])).join('\n') + gl.getProgramInfoLog(q.p)); for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i).name; q.u[a.replace('[0]', '')] = gl.getUniformLocation(q.p, a); } }

export function texture(src, { mip = true, alpha = true, clamp = true } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, alpha); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  const w = clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) { gl.generateMipmap(gl.TEXTURE_2D); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); } return t;
}
export const free = t => t && gl.deleteTexture(t);
/** One row of numbers the shaders can look up: where the wrapper is torn. */
export function row(n) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R16F, n, 1); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); t.n = n; return t; }
export function setRow(t, data) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.n, 1, gl.RED, gl.FLOAT, data); }

function vao(verts, sizes, index) {
  const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW); const stride = sizes.reduce((a, q) => a + q) * 4; let o = 0;
  sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); o += n * 4; }); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: index.length };
}
/** A plate with rounded corners: front, back and rim. */
function plate(w, h, r, nx, ny) {
  const line = (L, n) => { const a = [0, .3, .6, .82, 1].map(t => -L / 2 + r * t), out = [...a]; for (let i = 1; i < n; i++) out.push(-L / 2 + r + (L - 2 * r) * i / n); return [...out, ...a.map(v => -v).reverse()]; }, X = line(w, nx), Y = line(h, ny), V = [], I = [];
  const soft = (x, y) => { const a = (Math.abs(x) - (w / 2 - r)) / r, b = (Math.abs(y) - (h / 2 - r)) / r; if (a <= 0 || b <= 0) return [x, y]; return [Math.sign(x) * (w / 2 - r + r * a * Math.sqrt(1 - b * b / 2)), Math.sign(y) * (h / 2 - r + r * b * Math.sqrt(1 - a * a / 2))]; };
  for (const k of [0, 1]) { const o = V.length / 6; for (const y of Y) for (const x of X) V.push(...soft(x, y), k ? -1 : 1, k, 0, 0); const W = X.length; for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = o + j * W + i; k ? I.push(a, a + W, a + 1, a + 1, a + W, a + W + 1) : I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } }
  const rim = []; const n = 7; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) { for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; rim.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); } const e = rim.at(-1), vert = a0 % 180 !== 0, len = vert ? h - 2 * r : w - 2 * r, m = vert ? ny : nx; for (let i = 1; i < m; i++) { const t = len * i / m; rim.push(a0 === 0 ? [e[0] - t, e[1], 0, 1] : a0 === 90 ? [e[0], e[1] - t, -1, 0] : a0 === 180 ? [e[0] + t, e[1], 0, -1] : [e[0], e[1] + t, 1, 0]); } }
  const o = V.length / 6; for (const [x, y, nx_, ny_] of rim) for (const z of [1, -1]) V.push(x, y, z, 2, nx_, ny_); for (let i = 0; i < rim.length; i++) { const a = o + i * 2, b = o + (i + 1) % rim.length * 2; I.push(a, a + 1, b, b, a + 1, b + 1); } return vao(V, [3, 3], I);
}
function wrapper() { const V = [], I = [], X = 56, Y = 74; for (const s of [-1, 1]) { const o = V.length / 3; for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) V.push(-.57 + 1.14 * i / X, -.932 + 1.864 * j / Y, s); for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = o + j * (X + 1) + i; I.push(a, a + 1, a + X + 1, a + 1, a + X + 2, a + X + 1); } } return vao(V, [3], I); }

export function init(canvas) {
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl'); hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost.now = true; });
  P = { card: program(S.PLATE_VS, S.CARD_FS), pack: program(S.PACK_VS, S.PACK_FS), glass: program(S.PLATE_VS, S.GLASS_FS), film: program(S.PLATE_VS, S.FILM_FS), paper: program(S.PLATE_VS, S.PAPER_FS), table: program(S.FLAT_VS, S.TABLE_FS), shadow: program(S.FLAT_VS, S.SHADOW_FS), rays: program(S.FLAT_VS, S.RAYS_FS), bits: program(S.BITS_VS, S.BITS_FS), bright: program(S.POST_VS, S.BRIGHT_FS), down: program(S.POST_VS, S.DOWN_FS), up: program(S.POST_VS, S.UP_FS), final: program(S.POST_VS, S.FINAL_FS), lens: program(S.POST_VS, S.LENS_FS) };
  Object.values(P).forEach(ready);
  M = { card: plate(1, 1.4, .045, 12, 16), square: plate(1, 1.4, .004, 12, 16), soft: plate(...SOFT, .012, 8, 10), hard: plate(...HARD, .03, 4, 6), saver: plate(...SAVER, .02, 4, 6), slab: plate(1.3, 2.0, .075, 4, 6), label: plate(1.1, .28, .012, 4, 2), sleeve: plate(1.42, 2.1, .03, 6, 8), cloth: plate(.9, .8, .1, 10, 10), pack: wrapper() };
  const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const h = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, h); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW); bitsVao = gl.createVertexArray(); gl.bindVertexArray(bitsVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); bitsBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bitsBuf); gl.bufferData(gl.ARRAY_BUFFER, MAX * 48, gl.DYNAMIC_DRAW); for (const i of [1, 2, 3]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  const one = c => { const a = document.createElement('canvas'); a.width = a.height = 1; const x = a.getContext('2d'); if (c) { x.fillStyle = c; x.fillRect(0, 0, 1, 1); } return texture(a, { mip: false }); }; black = one(''); white = one('#fff');
}

// ---------- where pictures are drawn before they reach the screen ----------
function target(w, h, ms = 0, mip = false) {
  const f = hdr ? gl.RGBA16F : gl.RGBA8, fb = gl.createFramebuffer(), o = { w, h, fb }; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  if (ms) { o.c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.c); o.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.d); }
  else { o.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); }
  return o;
}
const drop = o => { if (!o) return; gl.deleteFramebuffer(o.fb); o.t && gl.deleteTexture(o.t); o.c && gl.deleteRenderbuffer(o.c); o.d && gl.deleteRenderbuffer(o.d); };
export function resize(w, h) {
  if (rt) { drop(rt.ms); drop(rt.main); rt.blur.forEach(drop); } const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES)[0] ?? 4), blur = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); blur.push(target(a, b)); }
  rt = { w, h, ms: target(w, h, n), main: target(w, h), blur, lens: rt?.lens }; if (!rt.lens) rt.lens = { ms: target(720, 720, n), main: target(720, 720) };
}

/** The view: tan is half the height seen at distance 1. */
export function camera(w, h, tan) { const n = .3, f = 14, a = w / h; const p = new Float32Array([1 / (tan * a), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); cam = { w, h, tan, a, vp: mul(p, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -EYE, 1])) }; cam.now = cam.vp; }
/** World point to screen, 0 to 1 from the top left. */
export const project = (x, y, z) => { const d = EYE - z; return [.5 + x / (2 * d * cam.tan * cam.a), .5 - y / (2 * d * cam.tan)]; };
/** Screen (0 to 1) to the world at height z. */
export const unproject = (u, v, z = 0) => { const d = EYE - z; return [(u - .5) * 2 * d * cam.tan * cam.a, (.5 - v) * 2 * d * cam.tan]; };
export const light = { lamp: [0, .3, 1], mood: 1 };
let used; const use = q => { if (used !== q) { gl.useProgram(q.p); used = q; } return q.u; };
const bind = (u, list) => list.forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t ?? black); gl.uniform1i(u[name], i); });
function common(u, m) { gl.uniformMatrix4fv(u.VP, false, cam.now); if (m) gl.uniformMatrix4fv(u.M, false, m); if (u.eye) gl.uniform3f(u.eye, 0, 0, EYE); if (u.lamp) gl.uniform3f(u.lamp, ...light.lamp); if (u.mood) gl.uniform1f(u.mood, light.mood); }
const mesh = m => { gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
const quad = () => { gl.bindVertexArray(quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

function begin(t) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(.02, .03, .03, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); used = null; }
const settle = (a, b) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.fb); gl.blitFramebuffer(0, 0, a.w, a.h, 0, 0, b.w, b.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
/** Draws a frame. `scene` is called once, and once more for the loupe if there is one: { u, v: where it is, r: radius (share of the height), zoom }. */
export function frame(scene, { time = 0, bloom = .8, vig = .5, flash = 0, lens = null } = {}) {
  begin(rt.ms); cam.now = cam.vp; scene(false); settle(rt.ms, rt.main);
  if (lens) { const s = 1 / lens.r * lens.zoom * .5, cx = lens.u * 2 - 1, cy = 1 - lens.v * 2; begin(rt.lens.ms); cam.now = mul(new Float32Array([s * cam.a, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, -cx * s * cam.a, -cy * s, 0, 1]), cam.vp); scene(true); settle(rt.lens.ms, rt.lens.main); cam.now = cam.vp; }
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const pass = (q, to, list, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null); gl.viewport(0, 0, to?.w ?? rt.w, to?.h ?? rt.h); const u = use(q); bind(u, list); set?.(u); quad(); };
  let src = rt.main; rt.blur.forEach((b, i) => { pass(i ? P.down : P.bright, b, [['a', src.t]], u => gl.uniform2f(u.px, .5 / src.w * 2, .5 / src.h * 2)); src = b; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = rt.blur.length - 1; i > 0; i--) pass(P.up, rt.blur[i - 1], [['a', rt.blur[i].t]], u => { gl.uniform2f(u.px, 1 / rt.blur[i].w, 1 / rt.blur[i].h); gl.uniform1f(u.k, .82); }); gl.disable(gl.BLEND);
  pass(P.final, null, [['a', rt.main.t], ['b', rt.blur[0].t]], u => { gl.uniform1f(u.bloom, bloom * .30); gl.uniform1f(u.time, time); gl.uniform1f(u.vig, vig); gl.uniform1f(u.flash, flash); });
  if (lens) { const R = lens.r * 1.42 * rt.h; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(Math.round(lens.u * rt.w - R), Math.round((1 - lens.v) * rt.h - R), Math.round(R * 2), Math.round(R * 2)); const u = use(P.lens); bind(u, [['a', rt.lens.main.t]]); quad(); }
}

// ---------- things ----------
export function desk(tex, { blur = 0, dim = 0, pool = [0, 0], time = 0 }) { gl.depthMask(false); const u = use(P.table); common(u, pose({})); gl.uniform2f(u.ext, ...PLATE); gl.uniform1f(u.blur, blur); gl.uniform1f(u.dim, dim); gl.uniform2f(u.pool, ...pool); gl.uniform1f(u.time, time); bind(u, [['art', tex]]); quad(); gl.depthMask(true); }
/** A soft shadow, w by h, on the plane of m. */
export function shadow(m, w, h, soft, dark, round = .05) { if (dark < .004) return; gl.depthMask(false); const u = use(P.shadow); common(u, m); gl.uniform2f(u.ext, w / 2 + soft, h / 2 + soft); gl.uniform2f(u.half_, w / 2, h / 2); gl.uniform1f(u.soft, soft); gl.uniform1f(u.dark, dark); gl.uniform1f(u.round_, round); quad(); gl.depthMask(true); }
const TH = .013; export const THICK = TH, SOFT = [1.065, 1.5], HARD = [1.2, 1.66], SAVER = [1.26, 1.86];
/** tex: { bg, fg, face, map, back }. c: the card's own data (see rules.js), or null for a perfect one. */
export function card(m, tex, c, { look = 0, bend = [0, 0, 0], flash = 0, depth = 0, seed = 1, fade = 1, lit = 1 } = {}) {
  const z = c?.z || 0, cut = z.t === 'miscut';
  const u = use(P.card); common(u, m); bind(u, [['bg', tex.bg], ['fg', tex.fg], ['face', tex.face], ['map', tex.map], ['back', tex.back], ['next', cut ? tex.next : null]]); gl.uniform1f(u.thick, TH); gl.uniform3f(u.bend, ...bend); gl.uniform1i(u.look, look); gl.uniform1f(u.sheen, c?.f || 0); gl.uniform1f(u.lit_, lit); gl.uniform1f(u.rad, z.t === 'square' ? .004 : .045); gl.uniform1f(u.miscut, cut ? 1 : 0); gl.uniform1f(u.nofoil, z.t === 'nofoil' ? 1 : 0); gl.uniform1f(u.bleed, z.t === 'bleed' ? z.a + .01 : 0); gl.uniform1f(u.blank, z.t === 'blank' ? 1 : 0); gl.uniform1i(u.noink, z.t === 'ink' ? z.i : 0); gl.uniform2f(u.twice, z.t === 'double' ? z.x : 0, z.t === 'double' ? z.y : 0); gl.uniform4f(u.crimp, z.t === 'crimp' ? 1 : 0, z.top ? 1 : -1, z.at || 0, z.turn || 0); gl.uniform1f(u.depth, depth); gl.uniform1f(u.seed, seed); gl.uniform1f(u.flash, flash); gl.uniform1f(u.fade, fade); gl.uniform1f(u.wet, 0);
  const s = new Float32Array(12), d = new Float32Array(3), k = new Float32Array(8); c?.s.forEach((q, i) => { if (i < 3) { s.set(q.slice(0, 4), i * 4); d[i] = q[4]; } }); c?.m.forEach((q, i) => { if (i < 2) k.set(q, i * 4); });
  gl.uniform2f(u.shift, cut ? z.x : c?.x ?? 0, cut ? z.y : c?.y ?? 0); gl.uniform2f(u.bshift, cut ? z.x : c?.bx ?? 0, cut ? z.y : c?.by ?? 0); gl.uniform4f(u.bcorn, ...(c?.b4 ?? [0, 0, 0, 0])); gl.uniform4f(u.bedge, ...(c?.be ?? [0, 0, 0, 0])); gl.uniform3f(u.spot, ...(c?.o || [0, 0, 0])); gl.uniform4f(u.corn, ...(c?.k4 ?? [0, 0, 0, 0])); gl.uniform4f(u.edge, ...(c?.e ?? [0, 0, 0, 0])); gl.uniform4fv(u.scr, s); gl.uniform1fv(u.deep, d); gl.uniform4fv(u.smu, k); gl.uniform1f(u.pline, c?.l || 0); gl.uniform3f(u.dent, ...(c?.d || [0, 0, 0])); if (fade < 1) gl.depthMask(false); mesh(z.t === 'square' ? M.square : M.card); gl.depthMask(true);
}
/** One sheet of clear film: which is soft, hard or saver. front: the side nearest the eye. */
export function film(m, which, front, { seed = 1, fade = 1, bend = [0, 0, 0] } = {}) { const u = use(P.film), size = { soft: SOFT, hard: HARD, saver: SAVER }[which]; common(u, m); gl.uniform1f(u.thick, which === 'soft' ? .002 : .02); gl.uniform3f(u.bend, ...bend); gl.uniform2f(u.size, ...size); gl.uniform1f(u.kind, which === 'soft' ? 0 : 1); gl.uniform1f(u.seed, seed); gl.uniform1f(u.front, front ? 1 : 0); gl.uniform1f(u.fade, fade); gl.depthMask(false); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); mesh(M[which]); gl.disable(gl.CULL_FACE); gl.depthMask(true); }
const facing = m => apply(m, 0, 0, 1)[2] - m[14] > 0;
/** Where the card sits inside a sleeve, and a sleeve inside a hard case. */
export const SIT = { soft: .026, hard: .036 };
/** A card in what protects it. v: 1 a soft sleeve, 2 a hard case as well. */
export function kept(m, tex, c, v, opt = {}) { const f = facing(m) ? 1 : -1, s = opt.seed ?? 1, S = shiftBy(m, 0, SIT.soft, 0), H = shiftBy(m, 0, SIT.soft + SIT.hard, 0); if (v > 1) film(shiftBy(H, 0, 0, -.03 * f), 'hard', false, { seed: s }); if (v) film(shiftBy(S, 0, 0, -.012 * f), 'soft', false, { seed: s }); card(m, tex, c, opt); if (v) film(shiftBy(S, 0, 0, .012 * f), 'soft', true, { seed: s }); if (v > 1) film(shiftBy(H, 0, 0, .03 * f), 'hard', true, { seed: s }); }
/** One piece of the wrapper. part: 0 what is left, 1 the strip that comes off. */
export function pack(m, tex, tear, { part = 0, front = -9, dir = 1, open = 0, fill = 1, ty = .74, roll = .34, loose = 0, grab = [0, 0, 0], tense = 0, seed = 1, fade = 1, dim = 1 }) {
  const u = use(P.pack); common(u, m); bind(u, [['art', tex.art], ['map', tex.map], ['tear', tear]]); for (const [k, v] of Object.entries({ part, front, dir, open, fill, ty, roll, loose, tense, seed, fade, dim })) if (u[k]) gl.uniform1f(u[k], v); gl.uniform3f(u.grab, ...grab); mesh(M.pack);
}
export function paper(m, which, tex, { size, thick = .01, bend = [0, 0, 0], gloss = .5, fade = 1, weave = 0 }) { const u = use(P.paper); common(u, m); bind(u, [['art', tex]]); gl.uniform1f(u.thick, thick); gl.uniform3f(u.bend, ...bend); gl.uniform2f(u.size, ...size); gl.uniform1f(u.gloss, gloss); gl.uniform1f(u.fade, fade); gl.uniform1f(u.weave, weave); mesh(M[which]); }
function glass(m, thick, pure, fade) { const u = use(P.glass); common(u, m); gl.uniform1f(u.thick, thick); gl.uniform3f(u.bend, 0, 0, 0); gl.uniform1f(u.pure, pure); gl.uniform1f(u.fade, fade); gl.uniform3f(u.tint, ...(pure ? [1, .86, .55] : [.92, .96, 1])); gl.depthMask(false); mesh(M.slab); gl.depthMask(true); }
/** A graded card in its case. */
export function slab(m, tex, c, label, opt = {}) {
  const facing = apply(m, 0, 0, 1)[2] - m[14] > 0, a = shiftBy(m, 0, 0, facing ? -.035 : .035), b = shiftBy(m, 0, 0, facing ? .035 : -.035), pure = c.g?.pure ? 1 : 0, f = opt.fade ?? 1; gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); glass(a, .02, pure, f);
  card(shiftBy(m, 0, -.155, 0), tex, c, opt); paper(shiftBy(m, 0, .78, 0), 'label', label, { size: [1.1, .28], thick: .008, gloss: .35, fade: f }); glass(b, .03, pure, f); gl.disable(gl.CULL_FACE);
}
export function rays(m, size, time, power, hue) { gl.depthMask(false); const u = use(P.rays); common(u, m); gl.uniform2f(u.ext, size, size); gl.uniform1f(u.time, time); gl.uniform1f(u.power, power); gl.uniform1f(u.hue, hue); quad(); gl.depthMask(true); }
const MAX = 1400, inst = new Float32Array(MAX * 12);
/** list: { x, y, z, size, kind (0 glow, 1 star, 2 scrap, 3 ring), r, g, b, a, rot, flat, lit } */
export function bits(list) { const n = Math.min(MAX, list.length); if (!n) return; for (let i = 0; i < n; i++) { const b = list[i]; inst.set([b.x, b.y, b.z, b.size, b.r, b.g, b.b, b.a, b.kind, b.lit ?? .5, b.rot ?? 0, b.flat ?? 1], i * 12); } gl.depthMask(false); const u = use(P.bits); common(u); gl.bindVertexArray(bitsVao); gl.bindBuffer(gl.ARRAY_BUFFER, bitsBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); }

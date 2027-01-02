// The renderer. Everything solid is drawn as copies of small models; each copy has a place, a palette and a few numbers.
import * as S from './shaders.js';
import { mul, ortho, lookAt, invert, norm } from './math.js';
const SHADOW = 2048, LEVELS = 5, STRIDE = 16, FXMAX = 6000, LAMPMAX = 160;
const PALW = 32, PALH = 256;

/** One picture's worth of buffers. The main view and the small live feed each have one. */
class View {
  constructor(R) { this.R = R; this.w = this.h = 0; }
  size(w, h) {
    w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (w === this.w && h === this.h) return; this.free(); this.w = w; this.h = h; const R = this.R, gl = R.gl, hdr = R.hdr ? gl.RGBA16F : gl.RGBA8, T = (f, a = w, b = h, near) => R.texture(f, a, b, near);
    this.col = T(gl.RGBA8, w, h, 1); this.nor = T(gl.RGB10_A2, w, h, 1); this.mat = T(gl.RGBA8, w, h, 1); this.dep = T(gl.DEPTH_COMPONENT24, w, h, 1); this.lit = T(hdr); this.wet = T(hdr); this.out = T(gl.RGBA8);
    const hw = Math.max(4, w >> 1), hh = Math.max(4, h >> 1); this.aoA = T(gl.R8, hw, hh); this.aoB = T(gl.R8, hw, hh); this.hw = hw; this.hh = hh;
    this.gbuf = R.frame([this.col, this.nor, this.mat], this.dep); this.litBuf = R.frame([this.lit]); this.wetBuf = R.frame([this.wet], this.dep); this.outBuf = R.frame([this.out]); this.aoBufA = R.frame([this.aoA]); this.aoBufB = R.frame([this.aoB]);
    this.blur = []; for (let i = 0, a = w, b = h; i < LEVELS; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const tex = T(hdr, a, b); this.blur.push({ tex, w: a, h: b, buf: R.frame([tex]) }); }
  }
  free() { if (!this.col) return; const gl = this.R.gl; for (const t of [this.col, this.nor, this.mat, this.dep, this.lit, this.wet, this.out, this.aoA, this.aoB, ...this.blur.map((b) => b.tex)]) gl.deleteTexture(t); for (const f of [this.gbuf, this.litBuf, this.wetBuf, this.outBuf, this.aoBufA, this.aoBufB, ...this.blur.map((b) => b.buf)]) gl.deleteFramebuffer(f); }
}
/** A list of copies to draw. Filled again every frame, or once for scenery. */
export class Batch {
  constructor() { this.by = new Map(); this.on = []; }
  clear() { for (const l of this.on) l.n = 0; this.on.length = 0; }
  /** glow: extra number for the material. Below zero also marks a moving thing, which gets a rim of light. */
  add(mesh, m, pal, flash = 0, gone = 0, glow = 0) {
    if (!mesh) return; let l = this.by.get(mesh); if (!l) this.by.set(mesh, l = { mesh, n: 0, d: new Float32Array(STRIDE * 8) }); if (!l.n) this.on.push(l); if ((l.n + 1) * STRIDE > l.d.length) { const d = new Float32Array(l.d.length * 2); d.set(l.d); l.d = d; }
    const d = l.d, o = l.n++ * STRIDE; d[o] = m[0]; d[o + 1] = m[4]; d[o + 2] = m[8]; d[o + 3] = m[12]; d[o + 4] = m[1]; d[o + 5] = m[5]; d[o + 6] = m[9]; d[o + 7] = m[13]; d[o + 8] = m[2]; d[o + 9] = m[6]; d[o + 10] = m[10]; d[o + 11] = m[14]; d[o + 12] = pal; d[o + 13] = flash; d[o + 14] = gone; d[o + 15] = glow;
  }
}

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('WebGL2 is not available');
    this.canvas = canvas; this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    const P = (v, f) => this.program(v, f); this.pMesh = P(S.MESH_VS, S.MESH_FS); this.pDepth = P(S.DEPTH_VS, S.DEPTH_FS); this.pAO = P(S.FULL_VS, S.AO_FS); this.pAOB = P(S.FULL_VS, S.AOBLUR_FS); this.pLight = P(S.FULL_VS, S.LIGHT_FS); this.pLamp = P(S.LAMP_VS, S.LAMP_FS); this.pWet = P(S.FULL_VS, S.WET_FS); this.pFx = P(S.FX_VS, S.FX_FS); this.pDown = P(S.FULL_VS, S.DOWN_FS); this.pUp = P(S.FULL_VS, S.UP_FS); this.pGrade = P(S.FULL_VS, S.GRADE_FS); this.pFxaa = P(S.FULL_VS, S.FXAA_FS); this.pCopy = P(S.FULL_VS, S.COPY_FS);
    this.ubo = gl.createBuffer(); this.fr = new Float32Array(48 + 32); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.fr.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);
    this.empty = gl.createVertexArray(); this.inst = gl.createBuffer(); this.instSize = 0;
    this.shadowTex = this.texture(gl.DEPTH_COMPONENT24, SHADOW, SHADOW); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); this.shadowBuf = this.frame([], this.shadowTex);
    this.pal = new Uint8Array(PALW * PALH * 4); this.palTex = this.texture(gl.RGBA8, PALW, PALH, 1); this.palN = 0; this.palKey = new Map(); this.palDirty = false;
    this.mapTex = null; this.atlas = this.texture(gl.RGBA8, 4, 4); this.feed = new View(this); this.main = new View(this); this.small = new View(this);
    const quad = (max, size, attrs) => { const vao = gl.createVertexArray(), buf = gl.createBuffer(), data = new Float32Array(max * size); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < attrs; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, size * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); return { vao, buf, data, max, size }; };
    this.fx = quad(FXMAX, 16, 4); this.lamps = quad(LAMPMAX, 12, 3); this.scale = 1.5;
  }
  program(vs, fs) {
    const gl = this.gl, id = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.slice(0, 1500)); }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id)); const b = gl.getUniformBlockIndex(id, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(id, b, 0);
    const u = {}; for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(id, i); u[name] = gl.getUniformLocation(id, name); } return { id, u };
  }
  texture(fmt, w, h, near) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); const f = near ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [['MIN_FILTER', f], ['MAG_FILTER', f], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); return t; }
  frame(cols, dep) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; }
  /** Takes what Shape.done() made. */
  mesh(g) {
    const gl = this.gl, m = { vb: gl.createBuffer(), ib: gl.createBuffer(), n: g.index.length, type: g.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, lo: g.lo, hi: g.hi, foot: g.foot }; gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, g.verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.index, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); m.vao = this.meshVao(m); return m;
  }
  meshVao(m, inst) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); for (let i = 0; i < 8; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 28, 12); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, 28, 16); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 28, 20); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    for (let i = 4; i < 8; i++) gl.vertexAttribDivisor(i, 1); if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); } gl.bindVertexArray(null); return vao;
  }
  /** Scenery: copies that stay where they are. */
  still(batch) { const gl = this.gl, parts = []; for (const l of batch.on) { const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, l.d.subarray(0, l.n * STRIDE), gl.STATIC_DRAW); parts.push({ mesh: l.mesh, n: l.n, buf, vao: this.meshVao(l.mesh, buf) }); } return { parts, free: () => { for (const p of parts) { gl.deleteVertexArray(p.vao); gl.deleteBuffer(p.buf); } } }; }
  /** A palette is up to 16 slots of { c: '#rrggbb', e: glow 0..8, r: roughness, m: metal, p: pattern, k: pattern strength }. Returns its row. */
  palette(key, slots) {
    if (this.palKey.has(key)) return this.palKey.get(key); const row = this.palN++ % PALH; this.palKey.set(key, row); this.setPalette(row, slots); return row;
  }
  setPalette(row, slots) { for (let i = 0; i < 16; i++) { const s = slots[i] ?? { c: '#ff00ff' }, o = (row * PALW + i * 2) * 4, h = s.c ?? '#888888'; this.pal.set([parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), Math.min(255, (s.e ?? 0) / 8 * 255), (s.r ?? .6) * 255, (s.m ?? 0) * 255, s.p ?? 0, (s.k ?? .5) * 255], o); } this.palDirty = true; }
  picture(canvas) { const gl = this.gl; gl.deleteTexture(this.atlas); this.atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  /** The darkness map: two bytes a cell, seen now and ever seen. */
  map(w, h) { const gl = this.gl, tex = this.texture(gl.RG8, w, h); return { tex, w, h, set: (d) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RG, gl.UNSIGNED_BYTE, d); }, free: () => gl.deleteTexture(tex) }; }

  /** cam: { to: [x, y, z], yaw, pitch, tall: metres from bottom to top of the picture } */
  camera(cam, V, env, time, map) {
    const aspect = V.w / V.h, cp = Math.cos(cam.pitch), dir = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp], D = 40, eye = [cam.to[0] + dir[0] * D, cam.to[1] + dir[1] * D, cam.to[2] + dir[2] * D], half = cam.tall / 2, view = lookAt(eye, cam.to), vp = mul(ortho(half * aspect, half, 1, 90), view, new Float32Array(16)), k = norm(env.key), f = cam.to, W = Math.max(half * aspect, half / Math.sin(cam.pitch)) * 1.15 + 2, snap = W * 2 / SHADOW * 8, fx = Math.round(f[0] / snap) * snap, fz = Math.round(f[2] / snap) * snap, sun = mul(ortho(W, W, 1, 80), lookAt([fx + k[0] * 40, k[1] * 40, fz + k[2] * 40], [fx, 0, fz]), new Float32Array(16));
    const b = this.fr; b.set(vp, 0); b.set(invert(vp), 16); b.set(sun, 32); b.set([...dir, time, ...k, 0, ...env.keyCol, env.keyPower ?? 1, ...env.sky, 0, ...env.ground, 0, ...(map ? [map.x, map.z, 1 / map.w, 1 / map.h] : [0, 0, 0, 0]), V.w, V.h, V.h / cam.tall, map ? 1 : 0, ...(env.haze ?? [.02, .03, .05]), env.rain ?? 0], 48);
    const gl = this.gl; gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, b); V.vp = vp; V.view = view; V.inv = b.slice(16, 32); V.dir = dir; return V;
  }
  solids(p, v) {
    const gl = this.gl, B = v.batch; gl.useProgram(p.id); for (const s of v.still ?? []) for (const q of s.parts) { gl.bindVertexArray(q.vao); gl.drawElementsInstanced(gl.TRIANGLES, q.mesh.n, q.mesh.type, 0, q.n); }
    if (!B) return; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); let o = 0; for (const l of B.on) { gl.bindVertexArray(l.mesh.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, STRIDE * 4, o + i * 16); gl.drawElementsInstanced(gl.TRIANGLES, l.mesh.n, l.mesh.type, 0, l.n); o += l.n * STRIDE * 4; }
  }
  load(B) { // all moving copies into one buffer
    const gl = this.gl; let n = 0; for (const l of B.on) n += l.n * STRIDE * 4; gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); if (n > this.instSize) { this.instSize = n * 2; } gl.bufferData(gl.ARRAY_BUFFER, Math.max(64, this.instSize), gl.DYNAMIC_DRAW); let o = 0; for (const l of B.on) { gl.bufferSubData(gl.ARRAY_BUFFER, o, l.d, 0, l.n * STRIDE); o += l.n * STRIDE * 4; }
  }
  bind(unit, tex, u) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); if (u !== undefined) gl.uniform1i(u, unit); }
  tri() { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  /** v: cam, env, time, batch, still, lamps, fx, map, glow, vig, split, tint, expo. Draws into the buffers of V; show() or blit() puts it on the page. */
  render(V, v) {
    const gl = this.gl; if (this.palDirty) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.palTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PALW, PALH, gl.RGBA, gl.UNSIGNED_BYTE, this.pal); this.palDirty = false; }
    for (let i = 0; i < 8; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); } const feed = V === this.feed ? this.palTex : this.feed.out ?? this.palTex;
    this.camera(v.cam, V, v.env, v.time, v.map); if (v.batch) this.load(v.batch); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); this.solids(this.pDepth, v); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, V.gbuf); gl.viewport(0, 0, V.w, V.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); let u = this.pMesh.u; gl.useProgram(this.pMesh.id); this.bind(0, this.palTex, u.uPal); this.bind(1, this.atlas, u.uAtlas); this.bind(2, feed, u.uFeed); this.solids(this.pMesh, v); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    for (let i = 0; i < 3; i++) this.bind(i, null);
    gl.viewport(0, 0, V.hw, V.hh); gl.bindFramebuffer(gl.FRAMEBUFFER, V.aoBufA); u = this.pAO.u; gl.useProgram(this.pAO.id); this.bind(0, V.nor, u.uNor); this.bind(1, V.dep, u.uDep); this.tri(); gl.bindFramebuffer(gl.FRAMEBUFFER, V.aoBufB); u = this.pAOB.u; gl.useProgram(this.pAOB.id); this.bind(0, V.aoA, u.uAO); gl.uniform1i(u.uDep, 1); gl.uniform2f(u.uPx, 1 / V.hw, 1 / V.hh); this.tri();
    gl.viewport(0, 0, V.w, V.h); gl.bindFramebuffer(gl.FRAMEBUFFER, V.litBuf); const G = (q) => { this.bind(0, V.col, q.uCol); this.bind(1, V.nor, q.uNor); this.bind(2, V.mat, q.uMat); this.bind(3, V.dep, q.uDep); this.bind(4, v.map?.tex ?? this.palTex, q.uMapTex); };
    u = this.pLight.u; gl.useProgram(this.pLight.id); G(u); this.bind(5, V.aoB, u.uAO); this.bind(6, this.shadowTex, u.uShadow); this.tri(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    if (v.lamps?.length) { const L = this.lamps, n = Math.min(L.max, v.lamps.length); for (let i = 0; i < n; i++) { const l = v.lamps[i], o = i * 12; L.data.set(l.at, o); L.data[o + 3] = l.r; L.data.set(l.c, o + 4); L.data[o + 7] = l.k ?? 1; if (l.to) { L.data.set(l.to, o + 8); L.data[o + 11] = l.narrow ?? .6; } else L.data.fill(0, o + 8, o + 12); } u = this.pLamp.u; gl.useProgram(this.pLamp.id); G(u); gl.bindVertexArray(L.vao); gl.bindBuffer(gl.ARRAY_BUFFER, L.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.data, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, V.outBuf); // not used yet: unbinds lit before it is read
    gl.bindFramebuffer(gl.FRAMEBUFFER, V.wetBuf); gl.depthMask(false); const wf = this.wetPass ?? (this.wetPass = new WeakMap()); let wb = wf.get(V.wet); if (!wb) { wb = this.frame([V.wet]); wf.set(V.wet, wb); } gl.bindFramebuffer(gl.FRAMEBUFFER, wb); u = this.pWet.u; gl.useProgram(this.pWet.id); G(u); this.bind(5, V.lit, u.uLit); this.tri();
    for (let i = 0; i < 7; i++) this.bind(i, null); gl.bindFramebuffer(gl.FRAMEBUFFER, V.wetBuf);
    if (v.fx?.n) { const F = this.fx, n = Math.min(F.max, v.fx.n), w = V.view; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); u = this.pFx.u; gl.useProgram(this.pFx.id); gl.uniform3f(u.uRight, w[0], w[4], w[8]); gl.uniform3f(u.uUp, w[1], w[5], w[9]); this.bind(0, this.atlas, u.uAtlas); this.bind(1, v.map?.tex ?? this.palTex, u.uMapTex); gl.bindVertexArray(F.vao); gl.bindBuffer(gl.ARRAY_BUFFER, F.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, v.fx.d, 0, n * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); }
    u = this.pDown.u; gl.useProgram(this.pDown.id); gl.uniform1i(u.uT, 0); let src = { tex: V.wet, w: V.w, h: V.h }; V.blur.forEach((t, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.buf); gl.viewport(0, 0, t.w, t.h); this.bind(0, src.tex); gl.uniform2f(u.uPx, .5 / src.w, .5 / src.h); gl.uniform1f(u.uCut, i ? 0 : .9); this.tri(); src = t; });
    u = this.pUp.u; gl.useProgram(this.pUp.id); gl.uniform1i(u.uT, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = LEVELS - 1; i > 0; i--) { const s = V.blur[i], t = V.blur[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, t.buf); gl.viewport(0, 0, t.w, t.h); this.bind(0, s.tex); gl.uniform2f(u.uPx, 1 / s.w, 1 / s.h); this.tri(); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, V.outBuf); gl.viewport(0, 0, V.w, V.h); u = this.pGrade.u; gl.useProgram(this.pGrade.id); this.bind(0, V.wet, u.uT); this.bind(1, V.blur[0].tex, u.uBloom); gl.uniform1f(u.uGlow, v.glow ?? .32); gl.uniform1f(u.uVig, v.vig ?? .5); gl.uniform1f(u.uTime, v.time); gl.uniform1f(u.uSplit, v.split ?? 0); gl.uniform1f(u.uExpo, v.expo ?? 1); gl.uniform4fv(u.uTint, v.tint ?? NONE); this.tri(); this.bind(0, null); this.bind(1, null); gl.depthMask(true);
  }
  resize() { const c = this.canvas, d = window.devicePixelRatio || 1, w = Math.max(2, Math.round(c.clientWidth * d)), h = Math.max(2, Math.round(c.clientHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const cap = Math.min(this.scale, 2200 / w, 2); this.main.size(w * cap, h * cap); }
  show(V = this.main) { const gl = this.gl, u = this.pFxaa.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.useProgram(this.pFxaa.id); this.bind(0, V.out, u.uT); gl.uniform2f(u.uPx, 1 / V.w, 1 / V.h); this.tri(); this.bind(0, null); }
  /** Puts a small view in a corner of the page. Box in CSS pixels. */
  blit(V, x, y, w, h) { const gl = this.gl, c = this.canvas, k = c.width / c.clientWidth; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(Math.round(x * k), Math.round(c.height - (y + h) * k), Math.round(w * k), Math.round(h * k)); gl.useProgram(this.pCopy.id); this.bind(0, V.out, this.pCopy.u.uT); this.tri(); this.bind(0, null); }
  /** A picture of something on a clear background, as a canvas. */
  snap(v, size = 160) {
    const gl = this.gl, V = this.small; V.size(size * 2, size * 2); this.render(V, { ...v, time: v.time ?? 0, vig: 0, glow: v.glow ?? .2 }); const S2 = size * 2, px = new Uint8Array(S2 * S2 * 4), nr = new Uint8Array(S2 * S2 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, V.outBuf); gl.readPixels(0, 0, S2, S2, gl.RGBA, gl.UNSIGNED_BYTE, px); const f = this.snapBuf ?? (this.snapBuf = gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, V.mat, 0); gl.readPixels(0, 0, S2, S2, gl.RGBA, gl.UNSIGNED_BYTE, nr); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let r = 0, g = 0, b = 0, a = 0; for (let q = 0; q < 4; q++) { const o = ((S2 - 1 - (j * 2 + (q >> 1))) * S2 + i * 2 + (q & 1)) * 4, h = nr[o + 2] ? 1 : 0; r += px[o] * h; g += px[o + 1] * h; b += px[o + 2] * h; a += h; } const o = (j * size + i) * 4; if (a) { im.data[o] = r / a; im.data[o + 1] = g / a; im.data[o + 2] = b / a; im.data[o + 3] = a * 255 / 4; } } x.putImageData(im, 0, 0); return c;
  }
  /** Where a place lands on the page, in CSS pixels. */
  project(x, y, z, V = this.main) { const m = V.vp; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) * .5 + .5) * this.canvas.clientWidth, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * .5) * this.canvas.clientHeight]; }
  /** The spot at a given height under a point on the page. */
  pick(px, py, y = 0, V = this.main) { const u = px / this.canvas.clientWidth * 2 - 1, w = 1 - py / this.canvas.clientHeight * 2, m = V.inv, P = (z) => [m[0] * u + m[4] * w + m[8] * z + m[12], m[1] * u + m[5] * w + m[9] * z + m[13], m[2] * u + m[6] * w + m[10] * z + m[14]], a = P(-1), b = P(1), t = (y - a[1]) / (b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * t, z: a[2] + (b[2] - a[2]) * t }; }
}
const NONE = new Float32Array(4);

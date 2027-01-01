// The renderer: cel-shaded monsters and scenery with ink outlines, comic effects, glow.
import * as S from './shaders.js';
import { mul, perspective, ortho, lookAt, norm, cross } from './math.js';
const SHADOW = 2048, LEVELS = 5;

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2 is not available');
    this.canvas = canvas; this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    const line = (s) => s.replace('#version 300 es\n', '#version 300 es\n#define LINE\n');
    this.actor = this.program(S.ACTOR_VS, S.ACTOR_FS); this.actorLine = this.program(line(S.ACTOR_VS), line(S.ACTOR_FS)); this.actorDepth = this.program(S.ACTOR_VS, S.DEPTH_FS);
    this.set = this.program(S.SET_VS, S.SET_FS); this.setLine = this.program(line(S.SET_VS), line(S.SET_FS)); this.setDepth = this.program(S.SET_VS, S.DEPTH_FS);
    this.fx = this.program(S.FX_VS, S.FX_FS); this.back = this.program(S.FULL_VS, S.BACK_FS); this.down = this.program(S.FULL_VS, S.DOWN_FS); this.up = this.program(S.FULL_VS, S.UP_FS); this.last = this.program(S.FULL_VS, S.LAST_FS);
    this.empty = gl.createVertexArray(); this.ubo = gl.createBuffer(); this.frame = new Float32Array(32 + 24 + 64); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferData(gl.UNIFORM_BUFFER, this.frame.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.ubo);
    this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v);
    this.shadowBuf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    this.fxData = new Float32Array(16 * 4096); this.fxVao = gl.createVertexArray(); this.fxBuf = gl.createBuffer(); gl.bindVertexArray(this.fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf); gl.bufferData(gl.ARRAY_BUFFER, this.fxData.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    this.small = null; this.size = '';
  }
  program(vs, fs) {
    const gl = this.gl, id = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + src.split('\n').slice(0, 3).join('|')); }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id));
    const b = gl.getUniformBlockIndex(id, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(id, b, 0);
    const u = {}; for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(id, i); u[name.replace('[0]', '')] = gl.getUniformLocation(id, name); } return { id, u };
  }
  /** Loads models.bin. Returns name -> model. */
  models(buf) {
    const gl = this.gl, d = new DataView(buf), n = d.getUint32(0, true), nv = d.getUint32(4, true), ni = d.getUint32(8, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 12, n))), vb = gl.createBuffer(), ib = gl.createBuffer(), out = new Map();
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 12 + n, nv * 20), gl.STATIC_DRAW);
    for (const [name, m] of Object.entries(head)) {
      const vao = gl.createVertexArray(), at = m.v[0] * 20; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, at); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_BYTE, 20, at + 6); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 20, at + 8); gl.vertexAttribPointer(3, 4, gl.BYTE, true, 20, at + 12); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, 20, at + 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); if (!out.size) gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, 12 + n + nv * 20, ni * 2), gl.STATIC_DRAW); out.set(name, { ...m, name, points: new DataView(buf, 12 + n + at, m.v[1] * 20), vao, count: m.i[1], off: m.i[0] * 2 });
    }
    gl.bindVertexArray(null); return out;
  }
  /** Scenery made by js/build.js. */
  scenery(geo) {
    const gl = this.gl, vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, geo.vertices(), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.i), gl.STATIC_DRAW);
    [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, true, 20], [4, 2, gl.FLOAT, false, 24]].forEach(([i, n, t, nn, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, nn, 32, o); }); gl.bindVertexArray(null);
    return { vao, count: geo.i.length, free: () => { gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib); } };
  }
  picture(canvas) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); }
  target(w, h, fmt, samples, depth) {
    const gl = this.gl, t = { w, h, tex: gl.createTexture(), buf: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.buf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    if (depth) { t.ms = gl.createFramebuffer(); t.rc = gl.createRenderbuffer(); t.rd = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); gl.bindRenderbuffer(gl.RENDERBUFFER, t.rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.rc); gl.bindRenderbuffer(gl.RENDERBUFFER, t.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rd); }
    return t;
  }
  free(t) { const gl = this.gl; gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.buf); if (t.ms) { gl.deleteFramebuffer(t.ms); gl.deleteRenderbuffer(t.rc); gl.deleteRenderbuffer(t.rd); } }
  resize(ratio) {
    const c = this.canvas, r = Math.min(devicePixelRatio || 1, ratio), w = Math.max(2, Math.round(c.clientWidth * r)), h = Math.max(2, Math.round(c.clientHeight * r)), key = w + 'x' + h; if (key === this.size) return; this.size = key; c.width = w; c.height = h;
    const gl = this.gl, fmt = this.hdr ? gl.RGBA16F : gl.RGBA8, n = Math.min(4, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES) ?? [0]).slice(0, 1)); if (this.main) { this.free(this.main); this.blur.forEach((t) => this.free(t)); } this.main = this.target(w, h, fmt, n, true);
    this.blur = []; for (let i = 0, a = w, b = h; i < LEVELS; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); this.blur.push(this.target(a, b, fmt)); }
  }
  camera(cam, aspect, env, px, time, lineW) {
    const view = lookAt(cam.eye, cam.to), vp = mul(perspective(cam.fov, aspect, cam.near ?? .3, cam.far ?? 90), view), k = norm(env.key), f = cam.focus ?? [0, 0, 0], S = cam.spread ?? 10, sun = mul(ortho(S, S, 1, 60), lookAt([f[0] + k[0] * 30, f[1] + k[1] * 30, f[2] + k[2] * 30], f)), b = this.frame;
    b.set(vp, 0); b.set(sun, 16); b.set([...cam.eye, 1, ...k, env.power ?? 1, ...env.keyCol, 1, ...env.shade, 1, ...env.rim, env.rimPower ?? .5, px[0], px[1], time, lineW], 32); b.fill(0, 56); (env.lights ?? []).slice(0, 8).forEach((l, i) => { b.set([...l.at, l.r], 56 + i * 4); b.set([...l.col, l.k ?? 1], 88 + i * 4); });
    const gl = this.gl; gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, b); this.vp = vp; this.view = view; return sun;
  }
  actors(p, list, pass) {
    const gl = this.gl, { u } = p; gl.useProgram(p.id);
    for (const a of list) {
      if (pass === 'depth' && (a.fade < .9 || a.noShadow)) continue; gl.uniformMatrix4fv(u.uB, false, a.skin); gl.uniform1f(u.uScale, a.model.s);
      if (pass !== 'depth') { gl.uniform4fv(u.uPal, a.pal); gl.uniform4fv(u.uFlash, a.flash ?? NONE); gl.uniform4fv(u.uEdge, a.edge ?? NONE); gl.uniform1f(u.uFade, a.fade ?? 1); gl.uniform1f(u.uGone, a.gone ?? 0); gl.uniform1f(u.uGloss, a.gloss ?? 0); gl.uniform1f(u.uGrow, a.line ?? 1); }
      if (a.flip) gl.frontFace(gl.CW); gl.bindVertexArray(a.model.vao); gl.drawElements(gl.TRIANGLES, a.model.count, gl.UNSIGNED_SHORT, a.model.off); if (a.flip) gl.frontFace(gl.CCW);
    }
  }
  sets(p, list, env, pass) { const gl = this.gl, { u } = p; gl.useProgram(p.id); if (u.uAtlas) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(u.uAtlas, 1); gl.activeTexture(gl.TEXTURE0); } if (u.uDepth) gl.uniform3fv(u.uDepth, env.void ?? [0, 0, 0]); if (u.uDim) gl.uniform1f(u.uDim, env.dim ?? 1); for (const s of list) { if (pass === 'depth' && s.noShadow) continue; gl.uniformMatrix4fv(u.uM, false, s.mat ?? ID); gl.bindVertexArray(s.mesh.vao); gl.drawElements(gl.TRIANGLES, s.mesh.count, gl.UNSIGNED_INT, 0); } }
  scene(v, sun, aspect) { // everything into whichever buffer is bound
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); for (const p of [this.actor, this.set]) { gl.useProgram(p.id); gl.uniform1i(p.u.uShadow, 0); }
    if (v.back) { const b = v.back, { id, u } = this.back; gl.useProgram(id); gl.disable(gl.DEPTH_TEST); gl.uniform3fv(u.uA, b.a); gl.uniform3fv(u.uB, b.b); gl.uniform3fv(u.uC, b.c); gl.uniform1f(u.uTime, v.time); gl.uniform1f(u.uMode, b.mode ?? 0); gl.uniform1f(u.uAspect, aspect); gl.uniform2fv(u.uMid, b.mid ?? [0, 0]); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); const solid = v.actors.filter((a) => (a.fade ?? 1) >= .99), clear = v.actors.filter((a) => (a.fade ?? 1) < .99);
    gl.cullFace(gl.BACK); if (v.sets?.length) this.sets(this.set, v.sets, v.env); this.actors(this.actor, solid);
    gl.cullFace(gl.FRONT); if (v.sets?.length) this.sets(this.setLine, v.sets, v.env); this.actors(this.actorLine, solid.filter((a) => (a.line ?? 1) > 0)); gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (clear.length) { gl.colorMask(false, false, false, false); this.actors(this.actor, clear); gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL); this.actors(this.actor, clear); gl.depthFunc(gl.LESS); }
    if (v.fx?.length) { const n = Math.min(4096, v.fx.length), d = this.fxData; for (let i = 0; i < n; i++) d.set(v.fx[i], i * 16); gl.useProgram(this.fx.id); gl.disable(gl.CULL_FACE); gl.depthMask(false); const w = this.view; gl.uniform3f(this.fx.u.uRight, w[0], w[4], w[8]); gl.uniform3f(this.fx.u.uUp, w[1], w[5], w[9]); gl.uniform1f(this.fx.u.uTime, v.time); gl.bindVertexArray(this.fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); }
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  }
  shadows(v, sun) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf); gl.viewport(0, 0, SHADOW, SHADOW); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); const keep = this.frame.slice(0, 16); gl.bindBuffer(gl.UNIFORM_BUFFER, this.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, sun); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); if (v.sets?.length) this.sets(this.setDepth, v.sets, v.env, 'depth'); this.actors(this.actorDepth, v.actors, 'depth'); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, keep); gl.disable(gl.CULL_FACE); }
  /** v: cam, env, back, actors, sets, fx, time, glow, vig, tint, shake */
  render(v) {
    const gl = this.gl, { w, h } = this.main, aspect = w / h; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    const sun = this.camera(v.cam, aspect, v.env, [w, h], v.time, (v.cam.line ?? .0032)); this.shadows(v, sun);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.ms); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.scene(v, sun, aspect);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.main.buf); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); gl.useProgram(this.down.id); let src = this.main;
    this.blur.forEach((t, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.buf); gl.viewport(0, 0, t.w, t.h); gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(this.down.u.uPx, .5 / src.w * 2, .5 / src.h * 2); gl.uniform1f(this.down.u.uCut, i ? 0 : .92); gl.drawArrays(gl.TRIANGLES, 0, 3); src = t; });
    gl.useProgram(this.up.id); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = LEVELS - 1; i > 0; i--) { const s = this.blur[i], t = this.blur[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, t.buf); gl.viewport(0, 0, t.w, t.h); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.uniform2f(this.up.u.uPx, 1 / s.w, 1 / s.h); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); const { id, u } = this.last; gl.useProgram(id); gl.bindTexture(gl.TEXTURE_2D, this.main.tex); gl.uniform1i(u.uT, 0); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.blur[0].tex); gl.uniform1i(u.uBloom, 2); gl.uniform1f(u.uGlow, v.glow ?? .55); gl.uniform1f(u.uVig, v.vig ?? .35); gl.uniform1f(u.uShake, v.split ?? 0); gl.uniform4fv(u.uTint, v.tint ?? NONE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  }
  /** Draws a few actors on nothing and returns a canvas: portraits, item pictures. */
  snap(v, size = 192) {
    const gl = this.gl; if (!this.small || this.small.w !== size) { if (this.small) this.free(this.small); this.small = this.target(size, size, gl.RGBA8, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), true); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); const sun = this.camera(v.cam, 1, v.env, [size, size], v.time ?? 0, v.cam.line ?? .011); this.shadows(v, sun); gl.bindFramebuffer(gl.FRAMEBUFFER, this.small.ms); gl.viewport(0, 0, size, size); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.scene(v, sun, 1);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.small.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.small.buf); gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.small.buf); const px = new Uint8Array(size * size * 4); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size); for (let y = 0; y < size; y++) for (let i = 0; i < size; i++) { const a = ((size - 1 - y) * size + i) * 4, b = (y * size + i) * 4, k = px[a + 3] ? 255 / px[a + 3] : 0; im.data[b] = px[a] * k; im.data[b + 1] = px[a + 1] * k; im.data[b + 2] = px[a + 2] * k; im.data[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0); return c;
  }
  /** Where a place lands on the page, in CSS pixels, from the last camera. */
  project(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * this.canvas.clientWidth, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * this.canvas.clientHeight, w]; }
}
const NONE = new Float32Array(4), ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

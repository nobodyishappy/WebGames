// The drawing layer: programs, models, streams of copies, the shadow map and the last steps of the picture. Knows nothing about the game.
import * as S from './shaders.js'; import { atlas } from './icons.js'; import { ITEMS } from './data.js'; import { hex, lin } from './math.js';
const SH = 2048, LEVELS = 5; export const PER = 16;
const PAL = [['#eef1f7', .35], ['#39435a', .3], ['#ffffff', .4], ['#a3aec0', .6], ['#1d212c', .25], ['#ffffff', .2], ['#6cc7e6', .95], ['#ffffff', .35], ['#d98a4a', .7], ['#ffffff', .1], ['#ffd890', .2], ['#ffc22e', .35], ['#ef4f49', .35], ['#a9805a', .05], ['#8c93a2', .05], ['#ffffff', .2], ['#ffffff', .2], ['#ffffff', .04], ['#ffffff', .03], ['#8d939e', .06]];

export class GL {
  constructor(canvas, o = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This browser has no WebGL2');
    this.canvas = canvas; this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); this.samples = o.samples ?? 4; this.scale = o.scale ?? 1;
    const P = (k, v, f) => (this[k] = this.program(v, f)); P('pLand', S.LAND_VS, S.LAND_FS); P('pSea', S.LAND_VS, S.SEA_FS); P('pProp', S.PROP_VS, S.PROP_FS); P('pPropD', S.PROP_VS, S.DEPTH_FS); P('pLandD', S.LAND_VS, S.DEPTH_FS); P('pItem', S.ITEM_VS, S.ITEM_FS); P('pLine', S.LINE_VS, S.LINE_FS); P('pDot', S.DOT_VS, S.DOT_FS); P('pSky', S.FULL_VS, S.SKY_FS); P('pStar', S.ORB_VS, S.STAR_FS); P('pOrb', S.ORB_VS, S.ORB_FS); P('pSail', S.SAIL_VS, S.SAIL_FS); P('pDown', S.FULL_VS, S.DOWN_FS); P('pUp', S.FULL_VS, S.UP_FS); P('pGrade', S.FULL_VS, S.GRADE_FS);
    this.empty = gl.createVertexArray(); this.stream = gl.createBuffer(); this.streamSize = 0; this.cap = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    this.shTex = this.texture(gl.DEPTH_COMPONENT24, SH, SH); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); this.shBuf = this.frame([], this.shTex);
    this.pal = new Float32Array(80); PAL.forEach(([c, g], i) => this.pal.set([...lin(c), g], i * 4)); this.cols = new Float32Array(64 * 3); ITEMS.forEach((it, i) => it && this.cols.set(hex(it.col), i * 3));
    const a = atlas(); this.atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    this.lineBuf = this.flat([[0, 3, gl.FLOAT, 0], [1, 4, gl.FLOAT, 12], [2, 2, gl.FLOAT, 28]], 36); this.dotBuf = this.flat([[0, 4, gl.FLOAT, 0], [1, 4, gl.FLOAT, 16], [2, 4, gl.FLOAT, 32]], 48, 1); this.calls = this.tris = 0;
  }
  program(vs, fs) {
    const gl = this.gl, id = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + src.slice(0, 300)); }
    gl.linkProgram(id); if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id)); const u = {}; for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name, type } = gl.getActiveUniform(id, i); u[name.replace('[0]', '')] = [gl.getUniformLocation(id, name), type]; } return { id, u };
  }
  /** Switches to a program and sets its numbers. Names it does not have are skipped. */
  use(p, ...sets) {
    const gl = this.gl; if (this.cur !== p) { gl.useProgram(p.id); this.cur = p; } for (const o of sets) for (const k in o) { const u = p.u[k]; if (!u) continue; const v = o[k]; switch (u[1]) { case gl.FLOAT: gl.uniform1f(u[0], v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u[0], v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u[0], false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u[0], false, v); break; default: gl.uniform1i(u[0], v); } } return p;
  }
  texture(fmt, w, h, near) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); const f = near ? gl.NEAREST : gl.LINEAR; for (const [k, v] of [['MIN_FILTER', f], ['MAG_FILTER', f], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v); return t; }
  frame(cols, dep) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (dep) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); if (!cols.length) gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return f; }
  bind(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  size(w, h) {
    w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (w === this.w && h === this.h && this.made === this.samples) return; const gl = this.gl; this.w = w; this.h = h; this.made = this.samples; this.canvas.width = w; this.canvas.height = h; if (this.old) for (const f of this.old) f(); const old = this.old = [], fmt = this.hdr ? gl.RGBA16F : gl.RGBA8, T = (f, a, b) => { const t = this.texture(f, a, b); old.push(() => gl.deleteTexture(t)); return t; }, F = (c, d) => { const f = this.frame(c, d); old.push(() => gl.deleteFramebuffer(f)); return f; };
    this.col = T(fmt, w, h); this.colBuf = F([this.col]); const n = Math.min(this.samples, this.cap), rb = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); n > 1 ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h); old.push(() => gl.deleteRenderbuffer(r)); return r; };
    this.ms = gl.createFramebuffer(); const ms = this.ms; old.push(() => gl.deleteFramebuffer(ms)); const c = rb(fmt), d = rb(gl.DEPTH_COMPONENT24); gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    this.blur = []; for (let i = 0, a = w, b = h; i < LEVELS; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const tex = T(fmt, a, b); this.blur.push({ tex, w: a, h: b, buf: F([tex]) }); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // --- models and buffers
  /** A model from shapes.js, ready to be copied. */
  mesh(g) {
    const gl = this.gl, m = { vb: gl.createBuffer(), ib: gl.createBuffer(), n: g.index.length, type: g.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, top: g.top, d: new Float32Array(PER * 8), k: 0, vao: gl.createVertexArray() }; gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.vb); gl.bufferData(gl.ARRAY_BUFFER, g.verts, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.index, gl.STATIC_DRAW);
    for (let i = 0; i < 8; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 32, 12); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 32, 16); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 32, 20); for (let i = 4; i < 8; i++) gl.vertexAttribDivisor(i, 1); gl.bindVertexArray(null); return m;
  }
  /** A buffer of plain corners: [[place, numbers, type, offset, whole?], ...]. */
  flat(attrs, stride, div = 0) { const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [l, n, t, off, whole] of attrs) { gl.enableVertexAttribArray(l); if (whole) gl.vertexAttribIPointer(l, n, t, stride, off); else gl.vertexAttribPointer(l, n, t, t !== gl.FLOAT, stride, off); gl.vertexAttribDivisor(l, div); } gl.bindVertexArray(null); return { vao, buf, size: 0 }; }
  fill(b, data, hint) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); if (b.size < data.byteLength || hint) { gl.bufferData(gl.ARRAY_BUFFER, data, hint ?? gl.DYNAMIC_DRAW); b.size = data.byteLength; } else { gl.bufferData(gl.ARRAY_BUFFER, b.size, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); } }
  /** Draws n copies of a model; d holds 16 numbers for each. With keep, the copies stay in their own buffer until d changes. */
  copies(m, d, n, keep = null, fresh = true) {
    if (!n) return; const gl = this.gl; gl.bindVertexArray(m.vao); let buf = this.stream; if (keep) { buf = keep.buf ??= gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (fresh) gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * PER), gl.STATIC_DRAW); } else { gl.bindBuffer(gl.ARRAY_BUFFER, buf); const need = n * PER * 4; if (need > this.streamSize) this.streamSize = need * 2; gl.bufferData(gl.ARRAY_BUFFER, this.streamSize, gl.STREAM_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * PER); }
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, PER * 4, i * 16); gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.type, 0, n); this.calls++; this.tris += m.n / 3 * n;
  }
  /** Starts a list on a model; push() adds one copy and returns where its numbers go. */
  static push(m) { if ((m.k + 1) * PER > m.d.length) { const d = new Float32Array(m.d.length * 2); d.set(m.d); m.d = d; } return m.k++ * PER; }

  // --- passes
  shadow(M, draw) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shBuf); gl.viewport(0, 0, SH, SH); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.inShadow = true; draw(M); this.inShadow = false; gl.disable(gl.POLYGON_OFFSET_FILL); }
  begin() { const gl = this.gl; this.calls = this.tris = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.bind(1, this.shTex); this.bind(0, this.atlas); }
  full(p, sets) { const gl = this.gl; this.use(p, sets); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  finish(o = {}) {
    const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.colBuf); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE0);
    let src = this.col, w = this.w, h = this.h; this.blur.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.buf); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, src); this.full(this.pDown, { uTex: 0, uPx: [.5 / w, .5 / h], uCut: i ? 0 : 1 }); src = b.tex; w = b.w; h = b.h; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = LEVELS - 1; i > 0; i--) { const a = this.blur[i], b = this.blur[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.buf); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.tex); this.full(this.pUp, { uTex: 0, uPx: [1 / a.w, 1 / a.h] }); } gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); this.bind(2, this.blur[0].tex); this.bind(0, this.col); this.full(this.pGrade, { uTex: 0, uBloom: 2, uTime: o.time ?? 0, uRed: o.red ?? 0, uDim: o.dim ?? 0 }); this.bind(0, this.atlas);
  }
}

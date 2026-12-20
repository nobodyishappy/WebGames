// WebGL 2 renderer. Shapes go into one big triangle batch and get their smooth edges in the
// fragment shader. Colours are [r, g, b, a]; additive shapes simply write no alpha, so
// everything shares one blend mode.
import { TAU } from "./core.js";
import { SHADERS } from "./shaders.js";
import { galaxyAtlas, ATLAS_TILES } from "./galaxy-art.js";

const FLOATS = 10; // x y | u v | kind px | r g b a
const MAX_VERTS = 30000;
const SOLID = 0;
const DISC = 1;
const LINE = 2;
const IMAGE = 3;
const SOFT = 4;

const VERT = `#version 300 es
layout(location=0) in vec2 pos; layout(location=1) in vec2 uv; layout(location=2) in vec2 kp; layout(location=3) in vec4 col;
uniform vec4 cam; // scale x, scale y, offset x, offset y
out vec2 v; out vec4 c; flat out vec2 k;
void main() { v = uv; c = col; k = kp; gl_Position = vec4(pos * cam.xy + cam.zw, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 v; in vec4 c; flat in vec2 k; uniform sampler2D atlas; out vec4 o;
void main() {
  float a = 1.0;
  if (k.x == 1.0) a = clamp((1.0 - length(v)) * k.y + 0.5, 0.0, 1.0);
  else if (k.x == 2.0) a = clamp((1.0 - abs(v.y)) * k.y + 0.5, 0.0, 1.0);
  else if (k.x == 4.0) a = clamp((1.0 - length(v)) / 0.85, 0.0, 1.0);
  else if (k.x == 3.0) { vec4 t = texture(atlas, v); o = vec4(c.rgb * t.rgb, c.a * t.a); return; }
  o = c * a;
}`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
    if (!this.gl) throw new Error("WebGL 2 is not available");
    this.data = new Float32Array(MAX_VERTS * FLOATS);
    this.n = 0;
    this.cam = [1, 1, 0, 0];
    this.mod = [1, 1, 1, 1]; // tint for everything drawn (used to fade a whole tier)
    this.add = false;
    this.m = null; // optional local transform [a, b, c, d, x, y]
    this.px = 1; // device pixels per unit
    this.lost = false;
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.init();
      this.lost = false;
    });
    this.init();
  }

  init() {
    const gl = this.gl;
    this.prog = this.program(VERT, FRAG);
    this.uCam = gl.getUniformLocation(this.prog, "cam");
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.STREAM_DRAW);
    let offset = 0;
    [2, 2, 2, 4].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, offset);
      offset += size * 4;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    this.atlas = this.texture();
    const { data, width, height } = galaxyAtlas();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);

    this.screen = this.texture();
    this.screenSize = "";
    this.effects = {};
    for (const [name, frag] of Object.entries(SHADERS)) {
      const prog = this.program(
        `#version 300 es
        uniform vec4 cam; uniform vec4 rect; out vec2 uv;
        void main() {
          uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
          gl_Position = vec4((rect.xy + uv * rect.zw) * cam.xy + cam.zw, 0.0, 1.0);
        }`,
        `#version 300 es
        precision highp float; in vec2 uv; out vec4 o; uniform vec4 tint_all; uniform float time;\n${frag}`
      );
      const uniforms = {};
      for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
        const info = gl.getActiveUniform(prog, i);
        uniforms[info.name] = { at: gl.getUniformLocation(prog, info.name), type: info.type };
      }
      this.effects[name] = { prog, uniforms };
    }
    this.blank = gl.createVertexArray();
  }

  texture() {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    return t;
  }

  program(vert, frag) {
    const gl = this.gl;
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  begin() {
    const gl = this.gl;
    this.n = 0;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.012, 0.012, 0.03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  // Centre the view on (x, y). w and h are the visible size in units.
  look(x, y, w, h) {
    this.flush();
    this.cam = [2 / w, -2 / h, (-2 * x) / w, (2 * y) / h];
    this.px = this.canvas.width / w;
  }

  flush() {
    if (!this.n) return;
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.uniform4fv(this.uCam, this.cam);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * FLOATS);
    gl.drawArrays(gl.TRIANGLES, 0, this.n);
    this.n = 0;
  }

  // Shader effect on a rectangle, drawn straight away.
  effect(name, x, y, w, h, values) {
    this.flush();
    const gl = this.gl;
    const { prog, uniforms } = this.effects[name];
    gl.bindTexture(gl.TEXTURE_2D, this.screen);
    if (uniforms.screen_tex) {
      // What has been drawn so far becomes a texture.
      const { width, height } = this.canvas;
      if (this.screenSize !== `${width}x${height}`) {
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, width, height, 0);
        this.screenSize = `${width}x${height}`;
      } else gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
    }
    gl.useProgram(prog);
    const all = {
      ...values,
      cam: this.cam,
      rect: [x, y, w, h],
      tint_all: this.mod,
      rect_px: [w * this.px, h * this.px],
      screen_px: [this.canvas.width, this.canvas.height],
    };
    for (const [key, u] of Object.entries(uniforms)) {
      const v = all[key];
      if (u.type === gl.FLOAT) gl.uniform1f(u.at, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3f(u.at, v[0], v[1], v[2]);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, v);
      else gl.uniform1i(u.at, v ?? 0);
    }
    gl.bindVertexArray(this.blank);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // --- shapes -------------------------------------------------------------------------
  room(n) {
    if (this.n + n > MAX_VERTS) this.flush();
  }
  v(x, y, u, w, kind, px, c, a = c[3]) {
    const m = this.m;
    if (m) {
      const tx = m[0] * x + m[2] * y + m[4];
      y = m[1] * x + m[3] * y + m[5];
      x = tx;
    }
    const d = this.data;
    const t = this.mod;
    a *= t[3];
    let i = this.n++ * FLOATS;
    d[i++] = x;
    d[i++] = y;
    d[i++] = u;
    d[i++] = w;
    d[i++] = kind;
    d[i++] = px;
    d[i++] = c[0] * t[0] * a;
    d[i++] = c[1] * t[1] * a;
    d[i++] = c[2] * t[2] * a;
    d[i] = this.add ? 0 : a;
  }
  box(x, y, r, e, kind, px, c, a) {
    this.room(6);
    const l = r * e;
    this.v(x - l, y - l, -e, -e, kind, px, c, a);
    this.v(x + l, y - l, e, -e, kind, px, c, a);
    this.v(x - l, y + l, -e, e, kind, px, c, a);
    this.v(x - l, y + l, -e, e, kind, px, c, a);
    this.v(x + l, y - l, e, -e, kind, px, c, a);
    this.v(x + l, y + l, e, e, kind, px, c, a);
  }
  circle(x, y, r, c, a = c[3]) {
    const px = r * this.px;
    if (!(px > 0) || !(a > 0)) return;
    this.box(x, y, r, 1 + 0.6 / px, DISC, px, c, a);
  }
  // Soft round blob: full strength near the centre, fading to nothing at the edge.
  blob(x, y, r, c, a) {
    this.box(x, y, r, 1, SOFT, 0, c, a);
  }
  // Circle with a layered glow and a bright core.
  glow(x, y, r, c, glow = 2.2, layers = 4) {
    const a = c[3] ?? 1;
    for (let i = layers; i > 0; i--) {
      const t = i / layers;
      this.circle(x, y, r * (1 + (glow - 1) * t), c, a * 0.18 * (1 - t * 0.6));
    }
    this.circle(x, y, r, c, a);
    this.circle(x, y, r * 0.45, [c[0] * 0.4 + 0.6, c[1] * 0.4 + 0.6, c[2] * 0.4 + 0.6, a]);
  }
  line(x1, y1, x2, y2, c, w = 1, a = c[3]) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
    const nx = -dy / len;
    const ny = dx / len;
    this.strip([x1, y1, x2, y2], [nx, ny, nx, ny], c, w, a);
  }
  // Points and their normals as flat arrays.
  strip(p, nrm, c, w, a = c[3]) {
    let hw = w / 2;
    let px = hw * this.px;
    if (px < 0.5) {
      // Thinner than a pixel: keep one pixel and lower the strength.
      a *= px / 0.5;
      hw *= 0.5 / px;
      px = 0.5;
    }
    const e = 1 + 0.5 / px;
    const l = hw * e;
    for (let i = 0; i + 3 < p.length; i += 2) {
      this.room(6);
      const ax = p[i];
      const ay = p[i + 1];
      const bx = p[i + 2];
      const by = p[i + 3];
      const nx = nrm[i] * l;
      const ny = nrm[i + 1] * l;
      const mx = nrm[i + 2] * l;
      const my = nrm[i + 3] * l;
      this.v(ax + nx, ay + ny, 0, e, LINE, px, c, a);
      this.v(ax - nx, ay - ny, 0, -e, LINE, px, c, a);
      this.v(bx + mx, by + my, 0, e, LINE, px, c, a);
      this.v(bx + mx, by + my, 0, e, LINE, px, c, a);
      this.v(ax - nx, ay - ny, 0, -e, LINE, px, c, a);
      this.v(bx - mx, by - my, 0, -e, LINE, px, c, a);
    }
  }
  polyline(p, c, w = 1) {
    for (let i = 0; i + 3 < p.length; i += 2) this.line(p[i], p[i + 1], p[i + 2], p[i + 3], c, w);
  }
  arc(x, y, r, a0, a1, n, c, w = 1) {
    if (!(r > 0) || a1 <= a0) return;
    const p = [];
    const nrm = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / (n - 1);
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      p.push(x + cs * r, y + sn * r);
      nrm.push(cs, sn);
    }
    this.strip(p, nrm, c, w);
  }
  ring(x, y, r, c, w = 2, n = 64) {
    if (!(r > 0)) return;
    // More points for rings that are large on screen.
    this.arc(x, y, r, 0, TAU, Math.max(n, Math.min(160, Math.ceil(Math.sqrt(r * this.px) * 5))), c, w);
  }
  // Filled shape around its centre.
  fan(cx, cy, p, c) {
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length;
      this.room(3);
      this.v(cx, cy, 0, 0, SOLID, 0, c);
      this.v(p[i], p[i + 1], 0, 0, SOLID, 0, c);
      this.v(p[j], p[j + 1], 0, 0, SOLID, 0, c);
    }
  }
  // Four corners (in order around the shape), each with its own colour.
  quad(p, cols) {
    this.room(6);
    for (const i of [0, 1, 2, 0, 2, 3]) this.v(p[i * 2], p[i * 2 + 1], 0, 0, SOLID, 0, cols[i]);
  }
  // Tile of the galaxy atlas, centred, r = half its size. 0-3 are galaxies, 4 is the glow.
  image(tile, x, y, r, c, a = c[3]) {
    this.room(6);
    const u0 = (tile + 0.01) / ATLAS_TILES;
    const u1 = (tile + 0.99) / ATLAS_TILES;
    this.v(x - r, y - r, u0, 0, IMAGE, 0, c, a);
    this.v(x + r, y - r, u1, 0, IMAGE, 0, c, a);
    this.v(x - r, y + r, u0, 1, IMAGE, 0, c, a);
    this.v(x - r, y + r, u0, 1, IMAGE, 0, c, a);
    this.v(x + r, y - r, u1, 0, IMAGE, 0, c, a);
    this.v(x + r, y + r, u1, 1, IMAGE, 0, c, a);
  }
}

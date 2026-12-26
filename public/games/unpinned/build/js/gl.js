// A small WebGL2 renderer: flat-shaded, instanced, with one shadow map and a gradient sky.
import { STRIDE } from './geo.js';
import { mul, perspective, ortho, lookAt, norm } from './math.js';

const INST = 24, WHITE = [1, 1, 1], SHADOW = 2048;

const HEAD = '#version 300 es\nprecision highp float;\n';
const VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in mat4 iMat; layout(location=7) in vec4 iTint; layout(location=8) in vec4 iExt;
uniform mat4 uVP, uSun; uniform float uTime;
out vec3 vWorld, vNor; out vec4 vCol, vSun; out vec4 vExt;
void main() {
  vec4 w = iMat * vec4(aPos, 1.);
  // the moss blows about in its own frame, and streams behind when its owner thrashes (iExt.y)
  float ph = aPos.x * .4 + aPos.z * .5 + iMat[3].x * .05 * step(iExt.y, .001);
  w.xyz += aCol.a * vec3(sin(uTime * 1.7 + ph), .25 * sin(uTime * 2.3 + ph * 2.), cos(uTime * 1.3 + ph)) * (.28 + iExt.y);
  mat3 m = mat3(iMat);
  vec3 s = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
  vNor = m * (aNor / max(s, 1e-6));
  vWorld = w.xyz; vSun = uSun * w;
  vCol = vec4(aCol.rgb * iTint.rgb, 1.);
  vExt = vec4(iTint.a, iExt.x, iExt.z, 0.);
  gl_Position = uVP * w;
}`;
const FS = HEAD + `
in vec3 vWorld, vNor; in vec4 vCol, vSun; in vec4 vExt;
uniform vec3 uEye, uSunDir, uSunCol, uSkyCol, uGroundCol, uFog; uniform vec2 uFogRange; uniform float uGhost; uniform vec4 uSee;
uniform highp sampler2DShadow uShadow;
out vec4 o;
void main() {
  if (uGhost > .5) { o = vec4(.98, .42, .36, 1.) * .75; return; }
  if (uSee.w * vExt.z > 0.) {
    vec3 a = uSee.xyz - uEye, q = vWorld - uEye; float l = length(a), t = dot(q, a) / l;
    if (t < l - 1.3 && length(q - a / l * t) < uSee.w * (.35 + .65 * t / l) * (.8 + .4 * fract(sin(dot(floor(gl_FragCoord.xy / 2.), vec2(12.9898, 78.233))) * 43758.5))) discard;
  }
  vec3 n = normalize(vNor), v = normalize(uEye - vWorld);
  float d = max(dot(n, uSunDir), 0.), lit = 0.;
  vec3 p = vSun.xyz * .5 + .5;
  if (d > 0. && p.x > 0. && p.x < 1. && p.y > 0. && p.y < 1. && p.z < 1.) {
    p.z -= .0008 + .002 * (1. - d);
    vec2 t = vec2(1. / ${SHADOW}.);
    for (int i = 0; i < 4; i++) lit += texture(uShadow, p + vec3((vec2(i & 1, i >> 1) * 2. - 1.) * t, 0.)) * .25;
    vec2 e = abs(p.xy - .5) * 2.;
    lit = mix(lit, 1., smoothstep(.85, 1., max(e.x, e.y)));
  } else lit = 1.;
  vec3 light = mix(uGroundCol, uSkyCol, n.y * .5 + .5) + uSunCol * d * lit;
  vec3 c = vCol.rgb * light;
  c += uSkyCol * pow(1. - max(dot(n, v), 0.), 3.) * .3;
  c = mix(c, vCol.rgb * 1.1, vExt.x);
  // haze gathers low down, so the giants stand out of it
  float r = distance(uEye, vWorld), f = smoothstep(uFogRange.x, uFogRange.y, r);
  f = max(f, .5 * smoothstep(20., 150., r) * smoothstep(14., -2., vWorld.y)) * (1. - vExt.x * .7);
  o = vec4(mix(c, uFog, f), 1.) * vExt.y;
}`;
const SKY_VS = HEAD + `out vec2 p; void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 1., 1.); }`;
const SKY_FS = HEAD + `
in vec2 p; uniform vec3 uX, uY, uZ, uTop, uFog, uSunDir, uSunCol; uniform float uStars, uTime; out vec4 o;
float h(vec3 c) { return fract(sin(dot(c, vec3(12.9, 78.2, 37.7))) * 43758.5); }
void main() {
  vec3 d = normalize(uX * p.x + uY * p.y + uZ);
  vec3 c = mix(uFog, uTop, smoothstep(-.02, .6, d.y));
  float s = dot(d, uSunDir);
  c += uSunCol * (smoothstep(.992, .9925, s) * .75 + pow(max(s, 0.), 24.) * .14);
  // thin torn-paper clouds in flat layers
  if (d.y > .01) { vec2 q = d.xz / (d.y + .16); float k = sin(q.x * 1.6 + uTime * .02) + sin(q.y * 2.3 + q.x) + .5 * sin(q.x * 5.1 - q.y * 3.) + .3 * sin(q.y * 11. + q.x * 4.);
    c = mix(c, mix(uFog, vec3(1.), .35), (smoothstep(.9, .95, k) * .22 + smoothstep(1.5, 1.55, k) * .22) * smoothstep(.01, .2, d.y)); }
  vec3 g = d * 60., cell = floor(g); float k = h(cell);
  if (k > .985 && d.y > 0.) c += uStars * smoothstep(.35, .0, length(fract(g) - .5)) * (.6 + .4 * sin(uTime * 2. + k * 900.));
  o = vec4(c, 1.);
}`;

export class Renderer {
  meshes = [];
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.canvas = canvas;
    this.main = this.program(VS, FS);
    this.depth = this.program(VS, HEAD + 'void main() {}');
    this.sky = this.program(SKY_VS, SKY_FS);
    this.empty = gl.createVertexArray();
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE]])
      gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], v);
    this.shadowBuf = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  program(vs, fs) {
    const gl = this.gl, id = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(id, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(id);
    const u = {};
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name } = gl.getActiveUniform(id, i);
      u[name.replace('[0]', '')] = gl.getUniformLocation(id, name);
    }
    return { id, u };
  }
  mesh(geo) {
    const gl = this.gl, vao = gl.createVertexArray(), inst = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.data), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 3], [2, 4, 6]].forEach(([loc, n, at]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, at * 4);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (let i = 0; i < 6; i++) {
      gl.enableVertexAttribArray(3 + i);
      gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, INST * 4, i * 16);
      gl.vertexAttribDivisor(3 + i, 1);
    }
    gl.bindVertexArray(null);
    // see-through copies are kept apart because they must be drawn last
    const m = { vao, inst, count: geo.data.length / STRIDE, solid: { n: 0, data: new Float32Array(INST * 4) }, clear: { n: 0, data: new Float32Array(INST * 4) }, shadow: true };
    this.meshes.push(m);
    return m;
  }
  /** Queue one copy of a mesh for this frame. */
  draw(mesh, mat, tint = WHITE, glow = 0, alpha = 1, sway = 0, thin = 0) {
    const l = alpha < 1 ? mesh.clear : mesh.solid, at = l.n++ * INST;
    if (at + INST > l.data.length) {
      const bigger = new Float32Array(l.data.length * 2);
      bigger.set(l.data);
      l.data = bigger;
    }
    const d = l.data;
    d.set(mat, at);
    d[at + 16] = tint[0]; d[at + 17] = tint[1]; d[at + 18] = tint[2]; d[at + 19] = glow;
    d[at + 20] = alpha; d[at + 21] = sway; d[at + 22] = thin; // 1: opens up where it hides the climber
  }
  submit(kind, shadowOnly, ghost) {
    const gl = this.gl;
    for (const m of this.meshes) {
      const l = m[kind];
      if (!l.n || (shadowOnly && !m.shadow) || (ghost && !m.ghost)) continue;
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.inst);
      gl.bufferData(gl.ARRAY_BUFFER, l.data.subarray(0, l.n * INST), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, l.n);
    }
  }
  resize(maxRatio) {
    const c = this.canvas, r = Math.min(devicePixelRatio || 1, maxRatio);
    const w = Math.max(1, Math.round(c.clientWidth * r)), h = Math.max(1, Math.round(c.clientHeight * r));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }
  /** Draw everything queued. cam: eye, to, fov. env: colours and light from sky.js. */
  render(cam, env, time, sky = true) {
    const gl = this.gl, { width: w, height: h } = this.canvas, aspect = w / h;
    const view = lookAt(cam.eye, cam.to), vp = this.vp = mul(perspective(cam.fov, aspect, .2, 900), view);
    const S = 62, step = S * 2 / SHADOW, snap = (v) => Math.round(v / step) * step;
    const f = [snap(cam.focus[0]), 0, snap(cam.focus[2])], sd = norm(env.sunDir);
    const sun = mul(ortho(S, 1, 300), lookAt([f[0] + sd[0] * 150, sd[1] * 150, f[2] + sd[2] * 150], f));

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuf);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.id);
    gl.uniformMatrix4fv(this.depth.u.uVP, false, sun);
    gl.uniform1f(this.depth.u.uTime, time);
    this.submit('solid', true);
    this.submit('clear', true);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (sky) {
      const { id, u } = this.sky, ty = Math.tan(cam.fov / 2), tx = ty * aspect;
      gl.useProgram(id);
      gl.uniform3f(u.uX, view[0] * tx, view[4] * tx, view[8] * tx);
      gl.uniform3f(u.uY, view[1] * ty, view[5] * ty, view[9] * ty);
      gl.uniform3f(u.uZ, -view[2], -view[6], -view[10]);
      gl.uniform3fv(u.uTop, env.top); gl.uniform3fv(u.uFog, env.fog);
      gl.uniform3fv(u.uSunDir, sd); gl.uniform3fv(u.uSunCol, env.sun);
      gl.uniform1f(u.uStars, env.stars); gl.uniform1f(u.uTime, time);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }
    const { id, u } = this.main;
    gl.useProgram(id);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(u.uShadow, 0);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uSun, false, sun);
    gl.uniform1f(u.uTime, time);
    gl.uniform3fv(u.uEye, cam.eye); gl.uniform3fv(u.uSunDir, sd); gl.uniform3fv(u.uSunCol, env.sun);
    gl.uniform3fv(u.uSkyCol, env.sky); gl.uniform3fv(u.uGroundCol, env.ground); gl.uniform3fv(u.uFog, env.fog);
    gl.uniform2fv(u.uFogRange, env.fogRange);
    gl.uniform1f(u.uGhost, 0); gl.uniform4f(u.uSee, ...(cam.see || [0, 0, 0]), cam.see ? 1.15 : 0);
    this.submit('solid');
    // where something hides the climber, show their outline through it
    gl.uniform1f(u.uGhost, 1);
    gl.depthFunc(gl.GREATER);
    gl.depthMask(false);
    this.submit('solid', false, true);
    gl.uniform1f(u.uGhost, 0);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    // that pass also drew over the climber's own far side, so put the near side back
    gl.depthFunc(gl.LEQUAL);
    this.submit('solid', false, true);
    gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.submit('clear');
    for (const m of this.meshes) m.solid.n = m.clear.n = 0;
  }
  /** Where a world position lands on the page, or null if it is behind the camera. */
  project(x, y, z) {
    const m = this.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w < .1) return null;
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.canvas.clientWidth,
      (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.canvas.clientHeight, w];
  }
}

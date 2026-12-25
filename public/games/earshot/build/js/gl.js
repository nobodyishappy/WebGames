// The WebGL2 renderer: land, water, instanced models from Blender, one shadow map and a sky of mist.
import { INDEX, DATA } from './models.js';
import { orthoView } from './math.js';

const SHADOW = 2048, INST = 20, RINGS = 8;
const VERT = `#version 300 es
precision highp float; precision highp int;
uniform float uTime;
`;
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uView, uSun; uniform vec3 uEye, uSunDir, uSunCol, uAmbUp, uAmbDown, uSkyA, uSkyB; uniform vec2 uRes; uniform float uTime, uLife;
uniform sampler2DShadow uShadow;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 sky(vec2 px) {
  vec2 q = px / uRes; float a = uRes.x / uRes.y;
  vec3 c = mix(uSkyB, uSkyA, smoothstep(0., 1., q.y));
  float m = fbm(vec2(q.x * a * 1.6 + uTime * .012, q.y * 5.)), n = fbm(vec2(q.x * a * 2.6 - uTime * .02, q.y * 8. + 4.));
  c = mix(c, mix(uSkyB, vec3(1.), .45), smoothstep(.45, .8, m) * .4 * (1. - q.y * .6));
  c = mix(c, uSkyA * .92, smoothstep(.5, .85, n) * .3);
  return c;
}
float lit(vec3 w, float d) {
  vec4 s = uSun * vec4(w, 1.); vec3 p = s.xyz * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
  p.z -= .0012 + .0022 * (1. - d); float l = 0.;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) l += texture(uShadow, p + vec3(vec2(i, j) * 1.3 / ${SHADOW}., 0.));
  return l / 9.;
}
float clouds(vec2 p) { return 1. - .22 * smoothstep(.52, .72, fbm(p * .16 + uTime * vec2(.022, .013))) * uLife; }
vec3 shade(vec3 c, vec3 n, vec3 w, float ao) {
  float d = max(dot(n, uSunDir), 0.);
  vec3 amb = mix(uAmbDown, uAmbUp, n.y * .5 + .5) * ao;
  return c * (amb + uSunCol * d * lit(w, d) * clouds(w.xz) * mix(1., ao, .35));
}
vec3 tone(vec3 c) { c = c * (1. + c * .08) / (1. + c * .22); return pow(max(c, 0.), vec3(1. / 2.2)); }
vec3 mist(vec3 c, float y) { return mix(c, sky(gl_FragCoord.xy), smoothstep(-.25, -2.3, y)); }
`;
const FULL_VS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 1., 1.); }`;
const SKY_FS = COMMON + `out vec4 o; void main() { o = vec4(sky(gl_FragCoord.xy), 1.); }`;

const MODEL_VS = VERT + `
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iTint; layout(location=7) in vec4 iExt;
uniform float uSize; uniform mat4 uCam;
out vec3 vW, vN; out vec4 vCol; flat out float vKind; out vec4 vTint; out vec4 vExt;
void main() {
  vec4 p = vec4(aPos.xyz * uSize, 1.);
  vec3 w = vec3(dot(iA, p), dot(iB, p), dot(iC, p));
  float g = sin(uTime * 1.3 + iA.w * 1.1 + iC.w * .8) + .5 * sin(uTime * 3.1 + iA.w * 3. + aPos.x * 4.);
  w.xz += aPos.w * vec2(g, g * .6) * (.7 + iExt.y);
  vec3 n = aNor.xyz / 127.;
  vN = vec3(dot(iA.xyz, n), dot(iB.xyz, n), dot(iC.xyz, n));
  vW = w; vCol = aCol; vKind = aNor.w; vTint = iTint; vExt = iExt;
  gl_Position = uCam * vec4(w, 1.);
}`;
const MODEL_FS = COMMON + `
in vec3 vW, vN; in vec4 vCol; flat in float vKind; in vec4 vTint; in vec4 vExt; out vec4 o;
void main() {
  vec3 n = normalize(vN), c = lin(vCol.rgb * vTint.rgb); float ao = vCol.a;
  vec3 l;
  if (vKind > 1.5) l = c * (1.3 + .5 * vExt.z);
  else {
    l = shade(c, n, vW, ao);
    if (vKind > .5) { // brass: a made-up room to reflect
      vec3 r = reflect(-uEye, n);
      float band = smoothstep(-.1, .25, r.y) * .5 + smoothstep(.55, .75, r.y) * .5;
      vec3 room = mix(vec3(.16, .09, .08), mix(vec3(.95, .72, .42), vec3(1.25, 1.15, .95), smoothstep(.5, .8, r.y)), band);
      float s = pow(max(dot(r, uSunDir), 0.), 40.) * 1.6;
      l = mix(l, c * room * 1.9 * mix(.5, 1., ao), .6) + s * uSunCol * .5 * ao;
    }
  }
  l += c * vTint.a + vTint.a * .12;
  float rim = pow(1. - max(dot(n, uEye), 0.), 3.);
  l += uAmbUp * c * rim * .35;
  o = vec4(mist(tone(l), vW.y), vExt.x);
}`;
const DEPTH_FS = `#version 300 es
precision mediump float; void main() {}`;

// Land. aInfo is the tile's column and row, the height of its top, and how open to the sky the corner is.
const LAND_VS = VERT + `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aInfo; uniform mat4 uCam;
out vec3 vW; flat out vec2 vTile; out float vTop, vAo;
void main() { vW = aPos; vTile = aInfo.xy; vTop = aInfo.z; vAo = aInfo.w; gl_Position = uCam * vec4(aPos, 1.); }`;
const TILES = `
uniform sampler2D uTiles, uMarks; uniform vec2 uGrid; uniform vec4 uRing[${RINGS}]; uniform vec3 uRingCol[${RINGS}]; uniform vec3 uRight;
ivec4 tile(vec2 t) { if (t.x < 0. || t.y < 0. || t.x >= uGrid.x || t.y >= uGrid.y) return ivec4(0); return ivec4(texelFetch(uTiles, ivec2(t), 0) * 255. + .5); }
vec3 rings(vec3 w) {
  vec3 c = vec3(0.);
  for (int i = 0; i < ${RINGS}; i++) { float d = distance(w.xz, uRing[i].xy) - uRing[i].z; c += uRingCol[i] * uRing[i].w * (smoothstep(.22, 0., abs(d)) + .35 * smoothstep(.12, 0., abs(d + .38))); }
  return c;
}
// what a tool would do here: a tinted, rounded frame, with an arrow where the ground would move
vec4 mark(vec2 g, vec2 t) {
  vec4 m = texelFetch(uMarks, ivec2(t), 0); float k = floor(m.a * 255. + .5);
  if (k < .5) return vec4(0.);
  vec2 f = fract(g) - .5; vec2 q = abs(f) - .3; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .12;
  float line = smoothstep(.025, .0, abs(d + .035) - .018), fill = smoothstep(.0, -.03, d);
  if (k > 3.5) return vec4(m.rgb, max(line * .95, fill * .3));
  if (k > 1.5) { // 2 up, 3 down
    vec2 s = vec2(dot(f, uRight.xz), dot(f, vec2(uRight.z, -uRight.x))); s.y *= k > 2.5 ? -1. : 1.;
    float a = 1.; for (int i = 0; i < 2; i++) { float y = s.y + .02 - float(i) * .17 + abs(s.x) * .8; a = min(a, max(abs(y) - .035, abs(s.x) - .2)); }
    return vec4(m.rgb, max(max(line * .95, fill * .28), smoothstep(.02, 0., a)));
  }
  return vec4(m.rgb, smoothstep(.07, .05, length(f)) * .7);
}
`;
const LAND_FS = COMMON + TILES + `
in vec3 vW; flat in vec2 vTile; in float vTop, vAo; out vec4 o;
vec2 cracks(vec2 p) {
  vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = g + vec2(h21(i + g), h21(i + g + 31.7)) * .85 - f; float d = dot(c, c); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return vec2(sqrt(b) - sqrt(a), a);
}
vec3 ground(int life, vec2 p, float n, float m) {
  if (life == 0) { vec2 k = cracks(p * 3.1); vec3 c = mix(vec3(.75, .665, .635), vec3(.63, .55, .575), n); return c * mix(.74, 1., smoothstep(.02, .10, k.x)) * (1. - .06 * k.y); }
  if (life == 1) return mix(mix(vec3(.36, .55, .31), vec3(.50, .64, .34), n), vec3(.61, .70, .40), step(.72, m) * .45);
  if (life == 2) return mix(mix(vec3(.42, .60, .34), vec3(.58, .68, .38), n), vec3(.90, .66, .60), step(.74, m) * .6);
  if (life == 3) return mix(vec3(.29, .48, .34), vec3(.42, .56, .35), n);
  if (life == 4) return mix(mix(vec3(.19, .39, .31), vec3(.28, .47, .31), n), vec3(.50, .52, .29), step(.76, m) * .4);
  return mix(vec3(.62, .56, .45), vec3(.42, .50, .46), n);
}
vec3 living(ivec4 t, vec2 p, float n, float m, out float edge) {
  int was = t.r / 16, now = t.r % 16; float g = float(t.g) / 255.;
  float k = smoothstep(0., .12, g * 1.15 - (fbm(p * 3.7) * .8 + .1)); if (g >= .999) k = 1.; if (g <= .001) k = 0.;
  edge = k * (1. - k) * 4.;
  return mix(ground(was, p, n, m), ground(now, p, n, m), k);
}
void main() {
  vec3 nor = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(nor, uEye) < 0.) nor = -nor;
  vec2 g = vW.xz + uGrid * .5, own = vTile;
  ivec4 me = tile(own);
  float n = fbm(vW.xz * 1.9), m = noise(vW.xz * 9.), edge = 0.;
  vec3 c; bool top = nor.y > .55; float glow = 0.;
  if (top) {
    // let neighbouring patches run into each other along a ragged line
    vec2 q = floor(g + (vec2(noise(g * 4.3), noise(g * 4.3 + 19.)) - .5) * .42);
    ivec4 t = tile(q); if (t.r == 255 || abs(t.b - me.b) > 6) t = me;
    c = living(t, vW.xz, n, m, edge);
    if (t.a > 0) { // static crawls over the ground around a tower
      float s = h21(floor(vW.xz * 13.) + floor(uTime * 11.) * 3.7), b = step(.5, fract(vW.x * 1.3 + vW.z * 1.3 - uTime * .35));
      c = mix(c, mix(vec3(.23, .20, .27), vec3(.86, .55, .52), step(.80, s)), .30 + .16 * b);
    }
  } else {
    float y = vW.y + (noise(vec2(vW.x + vW.z, vW.x - vW.z) * 1.7) - .5) * .13, k = floor(y / .135);
    c = mix(vec3(.60, .47, .47), vec3(.76, .62, .55), h21(vec2(k, 3.)));
    c = mix(c, vec3(.47, .37, .43), step(.78, h21(vec2(k, 9.))) * .8) * (.93 + .14 * n);
    float lip = vTop - vW.y; int now = me.r % 16;
    if (now > 0 && now < 5 && lip < .07 + .13 * noise(vec2((vW.x + vW.z) * 6., 1.)) * float(me.g) / 255.) c = ground(now, vW.xz, n, m) * .92;
    if (now == 5) c *= .8;
  }
  vec3 l = shade(lin(c), nor, vW, vAo) + edge * vec3(.55, .6, .25) * (top ? 1. : 0.);
  l += rings(vW) * (top ? 1. : .4) * (.35 + lin(c));
  if (top) { vec4 k = mark(g, own); l = mix(l, lin(k.rgb) * 1.25, k.a); }
  o = vec4(mist(tone(l), vW.y), 1.);
}`;
// Water. aInfo here is column, row, how far down a fall (0 on the flat), and how full the tile is.
const WATER_FS = COMMON + TILES + `
in vec3 vW; flat in vec2 vTile; in float vTop, vAo; out vec4 o;
bool wet(vec2 t) { ivec4 k = tile(t); return k.r != 255 && k.r % 16 == 5; }
bool open_(vec2 t) { return tile(t).r == 255; }
void main() {
  vec2 g = vW.xz + uGrid * .5, f = g - vTile; float shore = 1.;
  if (!wet(vTile + vec2(1, 0)) && !open_(vTile + vec2(1, 0))) shore = min(shore, 1. - f.x);
  if (!wet(vTile - vec2(1, 0)) && !open_(vTile - vec2(1, 0))) shore = min(shore, f.x);
  if (!wet(vTile + vec2(0, 1)) && !open_(vTile + vec2(0, 1))) shore = min(shore, 1. - f.y);
  if (!wet(vTile - vec2(0, 1)) && !open_(vTile - vec2(0, 1))) shore = min(shore, f.y);
  // round off the corners, where only the diagonal tile is dry
  for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1), s = d * 2. - 1.; if (!wet(vTile + s) && !open_(vTile + s)) shore = min(shore, distance(f, d)); }
  float n = fbm(vW.xz * 2.2 + uTime * vec2(.09, .06)), w = noise(vW.xz * 5. - uTime * vec2(.25, -.18));
  vec3 deep = vec3(.10, .42, .52), pale = vec3(.30, .68, .68);
  vec3 c = mix(pale, deep, smoothstep(.05, .55, shore + n * .2 - .1));
  float foam = smoothstep(.05, .02, abs(shore - .09 - .035 * sin(uTime * 1.4 + n * 9.)) - .012) * .75 + smoothstep(.05, .03, shore) * .6;
  float glint = smoothstep(.80, .86, w * .6 + n * .55);
  if (vTop > 0.) { // falling over the edge of the world
    float s = noise(vec2((vW.x + vW.z) * 11., vW.y * 1.6 + uTime * 2.6));
    c = mix(vec3(.24, .56, .62), vec3(.80, .92, .94), smoothstep(.45, .85, s) * .75); foam = 0.; glint = 0.;
  }
  vec3 nor = normalize(vec3((n - .5) * .35, 1., (w - .5) * .25));
  vec3 l = shade(lin(c), nor, vW, 1.);
  vec3 r = reflect(-uEye, nor); l += uSunCol * pow(max(dot(r, uSunDir), 0.), 60.) * .6;
  l = mix(l, vec3(1.) * (.55 + .5 * lit(vW, 1.)), clamp(foam + glint * .5, 0., 1.) * .8);
  l += rings(vW) * .7;
  float a = mix(.86, .97, vTop > 0. ? 1. : foam) * smoothstep(0., .25, vAo);
  if (vTop <= 0.) { vec4 k = mark(g, vTile); l = mix(l, lin(k.rgb) * 1.25, k.a); a = max(a, k.a); }
  o = vec4(mist(tone(l), vW.y), a);
}`;

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.canvas = canvas;
    this.sky = this.program(FULL_VS, SKY_FS);
    this.model = this.program(MODEL_VS, MODEL_FS);
    this.modelDepth = this.program(MODEL_VS, DEPTH_FS);
    this.land = this.program(LAND_VS, LAND_FS);
    this.landDepth = this.program(LAND_VS, DEPTH_FS);
    this.water = this.program(LAND_VS, WATER_FS);
    this.blank = gl.createVertexArray();
    this.landMesh = this.dynamic();
    this.waterMesh = this.dynamic();
    this.tiles = this.dataTexture();
    this.marks = this.dataTexture();
    this.rings = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, r: 0, a: 0, col: [0, 0, 0] }));

    this.shadow = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadow);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowBuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadow, 0);
    gl.drawBuffers([gl.NONE]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const bytes = Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0));
    this.meshes = {};
    for (const [name, m] of Object.entries(INDEX)) this.meshes[name] = this.instanced(bytes.subarray(m.v, m.v + m.n * 16), bytes.slice(m.i, m.i + m.c * 2), m);
    // one tiny shape for rain, petals, dust and sparks
    const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], b = new DataView(new ArrayBuffer(6 * 16));
    v.forEach((p, i) => { p.forEach((c, k) => { b.setInt16(i * 16 + k * 2, c * 32767, true); b.setInt8(i * 16 + 8 + k, c * 127); }); b.setUint32(i * 16 + 12, 0xffffffff); });
    this.meshes.bit = this.instanced(new Uint8Array(b.buffer), new Uint8Array(new Uint16Array([0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 2, 0, 5, 1, 2, 5, 3, 1, 5, 0, 3, 5]).buffer), { size: 1, c: 24 });
  }
  program(vs, fs) {
    const gl = this.gl, id = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id));
    const u = {};
    for (let i = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(id, i); u[name.replace('[0]', '')] = gl.getUniformLocation(id, name); }
    return { id, u };
  }
  dataTexture() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  setTiles(texture, w, h, data) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    this.grid = [w, h];
  }
  /** Land and water: seven floats a corner, replaced whenever the ground moves. */
  dynamic() {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null);
    return { vao, buf, count: 0 };
  }
  fill(mesh, data) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    mesh.count = data.length / 7;
  }
  instanced(verts, index, info) {
    const gl = this.gl, vao = gl.createVertexArray(), inst = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, true, 16, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, false, 16, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 16, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, INST * 4, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindVertexArray(null);
    const list = () => ({ n: 0, data: new Float32Array(INST * 8) });
    return { ...info, vao, inst, solid: list(), clear: list(), flat: list() };
  }
  /**
   * Queue a copy of a model for this frame. o: x y z, yaw, size (number or [x, y, z]), pitch, roll,
   * tint [r, g, b], glow, alpha, sway, lamp, and flat to leave it out of the shadows.
   */
  draw(name, o) {
    const m = this.meshes[name], l = (o.alpha ?? 1) < 1 ? m.clear : o.flat ? m.flat : m.solid;
    if ((l.n + 1) * INST > l.data.length) { const d = new Float32Array(l.data.length * 2); d.set(l.data); l.data = d; }
    const [sx, sy, sz] = Array.isArray(o.size) ? o.size : [o.size ?? 1, o.size ?? 1, o.size ?? 1];
    const cy = Math.cos(o.yaw ?? 0), s_y = Math.sin(o.yaw ?? 0), cp = Math.cos(o.pitch ?? 0), sp = Math.sin(o.pitch ?? 0), cr = Math.cos(o.roll ?? 0), sr = Math.sin(o.roll ?? 0);
    // yaw about y (turning +x towards +z), then pitch about z (nose up), then roll about x
    const a = l.n++ * INST, d = l.data;
    d[a] = cy * cp * sx; d[a + 1] = (-cy * sp * cr - s_y * sr) * sy; d[a + 2] = (cy * sp * sr - s_y * cr) * sz; d[a + 3] = o.x;
    d[a + 4] = sp * sx; d[a + 5] = cp * cr * sy; d[a + 6] = -cp * sr * sz; d[a + 7] = o.y;
    d[a + 8] = s_y * cp * sx; d[a + 9] = (-s_y * sp * cr + cy * sr) * sy; d[a + 10] = (s_y * sp * sr + cy * cr) * sz; d[a + 11] = o.z;
    const t = o.tint; d[a + 12] = t ? t[0] : 1; d[a + 13] = t ? t[1] : 1; d[a + 14] = t ? t[2] : 1; d[a + 15] = o.glow ?? 0;
    d[a + 16] = o.alpha ?? 1; d[a + 17] = o.sway ?? 0; d[a + 18] = o.lamp ?? 0; d[a + 19] = 0;
  }
  use(p, cam) {
    const gl = this.gl, u = p.u, e = this.env;
    gl.useProgram(p.id);
    if (u.uCam) gl.uniformMatrix4fv(u.uCam, false, cam);
    if (u.uSun) gl.uniformMatrix4fv(u.uSun, false, this.sun.m);
    for (const k of ['uEye', 'uSunDir', 'uSunCol', 'uAmbUp', 'uAmbDown', 'uSkyA', 'uSkyB', 'uRight']) if (u[k]) gl.uniform3fv(u[k], e[k]);
    if (u.uRes) gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    if (u.uTime) gl.uniform1f(u.uTime, e.time);
    if (u.uLife) gl.uniform1f(u.uLife, e.life);
    if (u.uGrid) gl.uniform2fv(u.uGrid, this.grid);
    if (u.uShadow) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shadow); gl.uniform1i(u.uShadow, 0); }
    if (u.uTiles) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tiles); gl.uniform1i(u.uTiles, 1); }
    if (u.uMarks) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.marks); gl.uniform1i(u.uMarks, 2); }
    if (u.uRing) {
      gl.uniform4fv(u.uRing, this.rings.flatMap((r) => [r.x, r.z, r.r, r.a]));
      gl.uniform3fv(u.uRingCol, this.rings.flatMap((r) => r.col));
    }
    gl.activeTexture(gl.TEXTURE0);
    return u;
  }
  models(p, cam, which) {
    const gl = this.gl, u = this.use(p, cam);
    for (const m of Object.values(this.meshes)) for (const k of which) {
      const l = m[k];
      if (!l.n) continue;
      gl.uniform1f(u.uSize, m.size);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.inst);
      gl.bufferData(gl.ARRAY_BUFFER, l.data.subarray(0, l.n * INST), gl.STREAM_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES, m.c, gl.UNSIGNED_SHORT, 0, l.n);
    }
  }
  surface(p, mesh, cam) {
    if (!mesh.count) return;
    this.use(p, cam);
    this.gl.bindVertexArray(mesh.vao);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, mesh.count);
  }
  /** Draw everything queued. `view` comes from orthoView; `env` holds light, colours and time. */
  render(view, env, { land = true, size = 8, at = [0, 0, 0], target = null, side = 0 } = {}) {
    const gl = this.gl;
    this.env = { ...env, uEye: view.z, uRight: view.x };
    this.sun = orthoView(at, env.uSunDir.map((v) => -v), size, size, 24);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    // unbind the shadow map while drawing into it
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    if (land) this.surface(this.landDepth, this.landMesh, this.sun.m);
    this.models(this.modelDepth, this.sun.m, ['solid']);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, side || this.canvas.width, side || this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    if (!target) {
      gl.disable(gl.DEPTH_TEST);
      this.use(this.sky);
      gl.bindVertexArray(this.blank);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }
    if (land) this.surface(this.land, this.landMesh, view.m);
    this.models(this.model, view.m, ['solid', 'flat']);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (land) { gl.depthMask(false); this.surface(this.water, this.waterMesh, view.m); gl.depthMask(true); }
    this.models(this.model, view.m, ['clear']);
    gl.bindVertexArray(null);
    for (const m of Object.values(this.meshes)) m.solid.n = m.clear.n = m.flat.n = 0;
  }
  /** A small see-through picture of whatever `queue` draws, for the buttons. */
  portrait(queue, view, env, side = 256) {
    const gl = this.gl, make = (samples) => {
      const fb = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, side, side);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, side, side);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      return { fb, c, d };
    };
    const a = make(4), b = make(0), px = new Uint8Array(side * side * 4);
    queue();
    this.render(view, env, { land: false, size: 2, target: a.fb, side });
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.fb);
    gl.blitFramebuffer(0, 0, side, side, 0, 0, side, side, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.fb);
    gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (const t of [a, b]) { gl.deleteFramebuffer(t.fb); gl.deleteRenderbuffer(t.c); gl.deleteRenderbuffer(t.d); }
    const out = document.createElement('canvas'), ctx = out.getContext('2d'), img = ctx.createImageData(side, side);
    out.width = out.height = side;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const s = ((side - 1 - y) * side + x) * 4, d = (y * side + x) * 4, al = px[s + 3];
      for (let k = 0; k < 3; k++) img.data[d + k] = al ? Math.min(255, (px[s + k] * 255) / al) : 0;
      img.data[d + 3] = al;
    }
    ctx.putImageData(img, 0, 0);
    return out.toDataURL();
  }
}

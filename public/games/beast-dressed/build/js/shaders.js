const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
const FRAME = `layout(std140) uniform Frame { mat4 uVP, uSun; vec4 uEye, uKey, uKeyCol, uShade, uRim, uView; vec4 uLP[8], uLC[8]; };
`; // uKey: direction, strength. uShade: tint of the shaded side, amount of light there. uView: width, height, time, line width
export const ACTOR_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=1) in uvec2 aBone; layout(location=2) in vec4 aNor; layout(location=3) in vec4 aOut; layout(location=4) in uvec4 aSlot;
uniform mat4 uB[40]; uniform float uScale, uGrow; uniform vec4 uPal[16];
out vec3 vW, vN, vL; out vec4 vSun; flat out vec4 vA, vC; flat out ivec2 vS; out float vT, vAO;
void main() {
  mat4 b = uB[aBone.x] * aNor.w + uB[aBone.y] * (1. - aNor.w);
  vec3 p = aPos * uScale; vec4 w = b * vec4(p, 1.); mat3 m = mat3(b); vec3 s = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])) + 1e-9;
  vN = m * (aNor.xyz / s); vL = p; vT = aOut.w; vAO = float(aSlot.z) / 255.; vS = ivec2(aSlot.xy); vA = uPal[aSlot.x]; vC = uPal[aSlot.y];
#ifdef LINE
  vec4 c = uVP * w; vec3 o = normalize(m * (aOut.xyz / s)); vec2 q = (uVP * vec4(o, 0.)).xy; q.x *= uView.x / uView.y; q = normalize(q + 1e-5); q.x *= uView.y / uView.x;
  c.xy += q * uView.w * uGrow * c.w * (.35 + .65 * clamp(9. / c.w, .4, 2.5)); c.z += .0006 * c.w; gl_Position = c;
#else
  gl_Position = uVP * w;
#endif
  vW = w.xyz; vSun = uSun * w;
}`;
const LIGHT = `
uniform highp sampler2DShadow uShadow;
float sun(vec4 s, float d) {
  vec3 p = s.xyz * .5 + .5; if (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1. || p.z > 1.) return 1.;
  p.z -= .0012 + .0025 * (1. - d); float l = 0.; for (int i = 0; i < 4; i++) l += texture(uShadow, p + vec3((vec2(i & 1, i >> 1) * 2. - 1.) * .00032, 0.)) * .25; return l;
}
// two flat tones and a soft edge between them, the way a webtoon is coloured
vec3 toon(vec3 base, vec3 n, vec3 w, vec4 s, float ao, float soft) {
  float d = dot(n, uKey.xyz), lit = d > -.2 ? sun(s, max(d, 0.)) : 0.;
  float k = smoothstep(.16 - soft, .16 + soft, min(d + (ao - .75) * .7, lit * 1.4 - .3)) * uKey.w;
  vec3 dark = base * uShade.rgb, deep = dark * mix(vec3(.72, .66, .86), vec3(1.), smoothstep(.18, .42, ao));
  vec3 c = mix(deep, base * uKeyCol.rgb, k) + base * max(n.y, 0.) * .05;
  for (int i = 0; i < 8; i++) { if (uLC[i].a <= 0.) continue; vec3 v = uLP[i].xyz - w; float r = length(v), a = clamp(1. - r / uLP[i].w, 0., 1.); a *= a; float g = smoothstep(-.1, .35, dot(n, v / max(r, .01))); c += (base * .85 + .05) * uLC[i].rgb * a * g * uLC[i].a; }
  return c;
}`;
export const ACTOR_FS = HEAD + FRAME + LIGHT + `
in vec3 vW, vN, vL; in vec4 vSun; flat in vec4 vA, vC; flat in ivec2 vS; in float vT, vAO;
uniform vec4 uFlash, uEdge; uniform float uFade, uGone, uGloss, uTime, uGrow; out vec4 o;
float h3(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {
  float e = fwidth(vT) * .75 + 1e-4, k = smoothstep(-e, e, vT); vec4 b = mix(vC, vA, k); int slot = vT < 0. ? vS.y : vS.x;
  float burn = 0.; if (uGone > 0.) { float q = noise(vL * 9.) * .8 + noise(vL * 21.) * .2 - uGone * 1.15 + .05; if (q < 0.) discard; burn = smoothstep(.10, .0, q); }
#ifdef LINE
  vec3 ink = mix(b.rgb * .22 * uShade.rgb, uEdge.rgb, uEdge.a); ink = mix(ink, b.rgb * .55, step(.5, b.a)); o = vec4(mix(ink, uFlash.rgb, uFlash.a), 1.) * uFade; return;
#endif
  vec3 n = normalize(vN), v = normalize(uEye.xyz - vW), c = toon(b.rgb, n, vW, vSun, vAO, .03); vec3 r = reflect(-v, n);
  bool metal = slot == 7 || slot == 8;
  if (metal) { float m = r.y * .6 + dot(r, uKey.xyz) * .6; c *= mix(.72, 1.05, smoothstep(.0, .06, m)); c += (b.rgb * .5 + .28) * (smoothstep(.62, .66, m) * .55 + smoothstep(.93, .96, m) * .7); }
  else { float g = slot == 13 || slot == 15 ? 1. : slot == 0 || slot == 1 ? uGloss : 0.; c += smoothstep(.93, .955, dot(r, uKey.xyz)) * g * .55 * mix(b.rgb, vec3(1.), .7); }
  float f = 1. - max(dot(n, v), 0.); c += uRim.rgb * uRim.a * smoothstep(.62, .72, f) * smoothstep(-.35, .35, n.y + dot(n, -uKey.xyz) * .5) * (.35 + b.rgb);
  c = mix(c, uEdge.rgb, uEdge.a * smoothstep(.55, .75, f) * .8);
  c = mix(c, b.rgb * (1. + b.a * 1.1), clamp(b.a, 0., 1.) * .92);
  c = mix(c, uFlash.rgb, uFlash.a); c += uFlash.rgb * burn * 2.2 * step(.001, uGone); o = vec4(c, 1.) * uFade;
}`;
export const SET_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aOut; layout(location=3) in vec4 aCol; layout(location=4) in vec2 aUV;
uniform mat4 uM; out vec3 vW, vN; out vec4 vSun, vCol; out vec2 vUV; out float vY;
void main() {
  vec4 w = uM * vec4(aPos, 1.); vN = mat3(uM) * aNor; vUV = aUV; vCol = aCol; vY = aPos.y;
#ifdef LINE
  if (aOut.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 c = uVP * w; vec3 o = normalize(mat3(uM) * aOut.xyz); vec2 q = (uVP * vec4(o, 0.)).xy; q.x *= uView.x / uView.y; q = normalize(q + 1e-5); q.x *= uView.y / uView.x; c.xy += q * uView.w * aOut.w * 2. * c.w * (.35 + .65 * clamp(9. / c.w, .4, 2.5)); c.z += .0008 * c.w; gl_Position = c;
#else
  gl_Position = uVP * w;
#endif
  vW = w.xyz; vSun = uSun * w;
}`;
export const SET_FS = HEAD + FRAME + LIGHT + `
in vec3 vW, vN; in vec4 vSun, vCol; in vec2 vUV; in float vY; uniform sampler2D uAtlas; uniform vec3 uDepth; uniform float uDim; out vec4 o;
void main() {
  vec4 t = texture(uAtlas, vUV); vec3 b = vCol.rgb * t.rgb; float e = vCol.a * 2. * t.a;
#ifdef LINE
  o = vec4(b * .25 * uShade.rgb * uDim, 1.); return;
#endif
  vec3 c = toon(b, normalize(vN), vW, vSun, 1., .03); c = mix(c, b * (1. + .7 * e), min(e, 1.)); c = mix(uDepth, c, smoothstep(-2.6, -.15, vW.y)); o = vec4(c * uDim, 1.);
}`;
export const DEPTH_FS = HEAD + 'void main() {}';
// effects: flat comic shapes on cards that face the camera or lie on the ground
export const FX_VS = HEAD + FRAME + `
layout(location=0) in vec4 iPos; layout(location=1) in vec4 iCol; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; uniform vec3 uRight, uUp;
out vec2 p; out vec4 vCol; flat out vec4 vA; flat out vec3 vB;
void main() { // iPos: place, size. iA: kind, age, turn, seed. iB: direction for streaks (or lying flat when w = 1), add
  p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 q = p; float c = cos(iA.z), s = sin(iA.z); vec3 w; float flat_ = step(.5, mod(iB.w, 2.));
  if (dot(iB.xyz, iB.xyz) > 1e-6) { vec3 d = iB.xyz, side = normalize(cross(d, uEye.xyz - iPos.xyz)); if (flat_ > .5) side = normalize(cross(d, vec3(0., 1., 0.))); w = iPos.xyz + d * (q.x * .5 + .5) + side * q.y * iPos.w; }
  else { q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iPos.w; w = iPos.xyz + (flat_ > .5 ? vec3(q.x, 0., -q.y) : uRight * q.x + uUp * q.y); }
  vCol = iCol; vA = iA; vB = vec3(step(1.5, iB.w), iPos.w, length(iB.xyz)); gl_Position = uVP * vec4(w, 1.);
}`;
export const FX_FS = HEAD + `
in vec2 p; in vec4 vCol; flat in vec4 vA; flat in vec3 vB; uniform float uTime; out vec4 o;
float h(float n) { return fract(sin(n * 127.1) * 43758.5453); } float n1(float x) { float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f * f * (3. - 2. * f)); }
float hh(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
void main() {
  int k = int(vA.x + .5); float t = vA.y, r = length(p), a = atan(p.y, p.x), m = 0., aa = fwidth(r) * 1.5; vec3 c = vCol.rgb; float s = vA.w;
  if (k == 0) { // puff of comic smoke: thins from one side
    float e = .78 + .12 * n1(a * 1.9 + s * 9.) + .06 * sin(a * 5. + s * 20.); m = smoothstep(e, e - aa * 2., r); m *= 1. - smoothstep(0., aa * 3., r - 0. - e * 2. + length(p - vec2(.5, .6) * (1.4 - t * 2.2)) * 0.); float bite = length(p - vec2(cos(s * 6.3), sin(s * 6.3)) * (1.7 - t * 1.6)) - .75; m *= smoothstep(-aa, aa * 2., bite); c *= mix(.72, 1., smoothstep(-.1, .0, dot(p, vec2(.3, .8)) + .1)); }
  else if (k == 1) m = smoothstep(1., .8, r) ; // dot
  else if (k == 2) { float w = mix(.5, .02, t); m = smoothstep(1., 1. - aa, r) * smoothstep(1. - w - aa, 1. - w, r); } // ring
  else if (k == 3) { float d = length(p - vec2(-.28, 0.)) ; float f = smoothstep(1., .96, r) * smoothstep(.0, .05, d - .86 - t * .15); float sweep = smoothstep(-.05, .1, t * 2.4 - (a + 2.2) * .35); m = f * sweep * smoothstep(1., .7, t); c = mix(c, vec3(1.), smoothstep(.85, 1., d * .85)); } // slash
  else if (k == 4) { float q = pow(abs(cos(a * 2. + s)), 9.) * .75 + pow(abs(sin(a * 2. + s)), 30.) * .4 + .16; q *= 1. - t * .6; m = smoothstep(q, q - aa * 2. - .02, r); c = mix(c, vec3(1.), smoothstep(q * .7, 0., r)); } // hit star
  else if (k == 5) { float w = (1. - abs(p.x)) * (1. - t); m = smoothstep(w, w * .5, abs(p.y)); c = mix(c, vec3(1.), .5 * smoothstep(w * .5, 0., abs(p.y))); } // streak
  else if (k == 6) { float y = p.y * .5 + .5, w = .55 * sqrt(max(0., 1. - y)) * smoothstep(-.02, .25, y) + .0; float x = p.x + (n2(vec2(s * 9., y * 2.6 - uTime * 2.2)) - .5) * y * 1.3; w *= 1. - t * t; m = smoothstep(w, w - .1, abs(x)); c = mix(c, vec3(1.15, 1.1, .8), smoothstep(w * .62, w * .3, abs(x)) * smoothstep(.75, .3, y)); } // flame
  else if (k == 7) { vec2 q = abs(p); float e = max(q.x, q.y), g = .92; float line = smoothstep(g - .07 - aa, g - .07, e) * smoothstep(g + aa, g, e); float corner = step(.45, min(q.x, q.y) + .0); m = max(line * mix(.35, 1., corner), smoothstep(g, g - aa, e) * t); } // tile
  else if (k == 8) { m = smoothstep(1., 1. - aa, r) * (.10 + .9 * smoothstep(.985 - vB.x * 0. - .05 / max(vB.y, .5), .985, r)); float d = smoothstep(.35, .45, fract(a * 6.3662 * .5 + uTime * .12)); m *= mix(1., mix(.45, 1., d), step(.9, r)); } // reach
  else if (k == 9) { float w = .22 + .5 * (1. - abs(p.x)) ; float z = (n2(vec2(p.x * 5. + s * 50., floor(uTime * 24.) + s * 7.)) - .5) * 1.5 * (1. - p.x * p.x); m = smoothstep(.22, .05, abs(p.y - z)) ; c = mix(c, vec3(1.), smoothstep(.12, .0, abs(p.y - z))); m *= 1. - t; } // lightning
  else if (k == 10) { float e = .55 + .35 * abs(p.x); m = smoothstep(e, e - .2, abs(p.y)) * smoothstep(0., .12, p.x * .5 + .5) * (1. - t); float q = n2(vec2(p.x * 4. - uTime * 9., p.y * 2.5 + s * 9.)); m *= smoothstep(.15, .45, q + .35 - abs(p.y) * .5); c = mix(c, vec3(1.2, 1.15, .8), smoothstep(.45, .0, abs(p.y)) * .8); } // breath
  else if (k == 11) { float u = fract(a / 6.2832 * 8.), line = smoothstep(.5 - .03 / r, .5, u) * smoothstep(.5 + .03 / r, .5, u); float y = fract(r * 5.), rr = smoothstep(.12, 0., abs(y - .5 - .12 * sin(u * 3.1416) + .0)); m = max(line, rr) * smoothstep(1., .9, r) * smoothstep(1., .6, t); } // web
  else if (k == 12) { float y = mod(p.x * vB.z * 1.6 / 1. - uTime * 1.4, 1.); float x = abs(p.y); m = smoothstep(.16, .1, abs(y - .5 + x * .35)) * smoothstep(.8, .7, x); m *= smoothstep(-1., -.8, p.x) * smoothstep(1., .8, p.x); } // marching arrows
  else if (k == 13) { float y = p.y * .5 + .5; m = (1. - y) * smoothstep(1., .2, abs(p.x)) * (1. - t); m *= .7 + .3 * step(.5, fract(p.x * 3. + s)); } // pillar of light
  else if (k == 14) { float v = a / 6.2832 * 5. + r * 2.2 - uTime * .9; float w = n2(vec2(v * 2., r * 4. - uTime)) ; float e = .86 + .09 * n2(vec2(a * 3. + 9., uTime * 1.6)) ; m = smoothstep(e, e - .03, r); float b = smoothstep(.42, .5, fract(v) * .6 + w * .5); c = mix(c * .10, c * .55, b); c = mix(c, vCol.rgb * 1.6, smoothstep(e - .16, e - .05, r) + smoothstep(.34, .0, r) * .0); c += vCol.rgb * smoothstep(.55, .0, r) * .5; } // the gate
  else if (k == 15) { vec2 q = p * vec2(1., 1.25); q.y += .15; float d = pow(q.x * q.x + q.y * q.y - .35, 3.) - q.x * q.x * q.y * q.y * q.y * 1.; m = smoothstep(.01, 0., d); } // heart
  else if (k == 17) { vec2 q = vec2(p.x, p.y * 7.); vec2 d = abs(q) - vec2(.93, .93); float e = length(max(d, 0.)) + min(max(d.x * 7., d.y), 0.); float in_ = step(abs(p.x), .96) * step(abs(q.y), .62); m = step(abs(p.x), 1.) * step(abs(q.y), 1.); float f = step(p.x * .5 / .96 + .5, t); c = mix(vec3(.07, .05, .13), mix(vec3(.24, .2, .36), mix(c, vec3(1.), .35 * step(.1, q.y)), f), in_); } // bar
  else if (k == 16) { m = exp(-r * r * 4.5) * smoothstep(1., .6, r); } // glow
  else { float d = abs(p.x) + abs(p.y); m = smoothstep(1., .9, d); } // diamond
  m *= vCol.a; if (m < .004) discard; o = vec4(c * m, m * (1. - vB.x));
}`;
export const FULL_VS = HEAD + 'out vec2 p; void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, .99999, 1.); }';
export const BACK_FS = HEAD + `
in vec2 p; uniform vec3 uA, uB, uC; uniform float uTime, uMode, uAspect, uP; uniform vec2 uMid; out vec4 o;
float hh(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float dots(vec2 f, float s, float v) { vec2 q = mat2(.866, .5, -.5, .866) * f / s; q = fract(q) - .5; float r = sqrt(clamp(v, 0., 1.)) * .72; return smoothstep(r + .09, r - .09, length(q)) * step(.01, v); }
void main() {
  vec2 q = vec2(p.x * uAspect, p.y); vec3 c;
  if (uMode > 1.5) { // plain gradient with printed dots
    c = mix(uA, uB, smoothstep(-1., 1., p.y)); c = mix(c, uC, .22 * dots(q, .03, .8 - length(q - vec2(0., .1)) * .8)); }
  else if (uMode > .5) { // speed lines from the middle
    vec2 d = q - uMid; float a = atan(d.y, d.x), r = length(d), l = 0.; float ph = floor(uTime * 16.);
    for (int i = 0; i < 2; i++) { float f = float(i), n = 70. + f * 74., id = floor(a / 6.2832 * n), x = fract(a / 6.2832 * n) - .5, h = hh(vec2(id, ph + f * 9.)), s = .30 + h * .62; l = max(l, smoothstep(.5 * smoothstep(s, s + .8, r) * (.5 + h * .5), 0., abs(x)) * step(s, r) * step(.35, h)); }
    c = mix(uA, uB, smoothstep(.1, 1.3, r)); c = mix(c, uC, .5 * dots(q, .034, 1. - r * 1.25)); c = mix(c, vec3(.03, .02, .06), l * .9); }
  else { // the nothing around a place a gate has cut out
    float y = p.y * .5 + .5, w = n2(q * 1.3 + vec2(uTime * .02, -uTime * .03)) * .6 + n2(q * 3.1 - uTime * .03) * .4; c = mix(uA, uB, smoothstep(.1, 1., y + (w - .5) * .5)); float band = smoothstep(.50, .78, w); c = mix(c, uC, band * .25); c = mix(c, uC, .30 * dots(q + uTime * .004, .028, band * .75 - .08)); 
    for (int i = 0; i < 3; i++) { float f = float(i); vec2 g = q * (5. + f * 4.) + vec2(f * 7., -uTime * (.10 + f * .05)), id = floor(g); float h = hh(id + f); vec2 e = fract(g) - .5 - (vec2(hh(id + 3.), hh(id + 5.)) - .5) * .6; c += uC * step(.86, h) * smoothstep(.06, .03, abs(e.x) + abs(e.y)) * (.5 + .5 * sin(uTime * 2. + h * 90.)) * .8; } }
  o = vec4(c, 1.);
}`;
export const DOWN_FS = HEAD + `in vec2 p; uniform sampler2D uT; uniform vec2 uPx; uniform float uCut; out vec4 o; void main() { vec2 u = p * .5 + .5; vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 s = texture(uT, u + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx).rgb; c += uCut > 0. ? max(s - uCut, 0.) : s; } o = vec4(c * .25, 1.); }`;
export const UP_FS = HEAD + `in vec2 p; uniform sampler2D uT; uniform vec2 uPx; out vec4 o; void main() { vec2 u = p * .5 + .5; vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture(uT, u + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); o = vec4(c / 16., 1.); }`;
export const LAST_FS = HEAD + `
in vec2 p; uniform sampler2D uT, uBloom; uniform float uGlow, uVig, uShake, uAspect; uniform vec4 uTint; out vec4 o;
void main() { vec2 u = p * .5 + .5; vec3 c = texture(uT, u).rgb; if (uShake > 0.) { vec2 d = p * uShake * .006; c.r = texture(uT, u + d).r; c.b = texture(uT, u - d).b; } c += texture(uBloom, u).rgb * uGlow; c *= 1. - uVig * smoothstep(.55, 1.5, length(p * vec2(.95, 1.))); c = mix(c, uTint.rgb, uTint.a); c = c / (1. + max(vec3(0.), c - .85) * .55); o = vec4(c, 1.); }`;

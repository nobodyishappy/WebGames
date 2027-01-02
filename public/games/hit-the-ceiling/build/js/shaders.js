// The picture: a glossy table that mirrors what stands on it, lit by its own lamps.
// The world is x to the right, y up off the table, z towards you. A place (x, y) on the table is (x, 0, -y) here.
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n';
// uEye: where the eye is, time. uKey: direction to the key light, how strong. uGlowA/B: the two colours of this flat. uMisc: width, height, mirrored pass, seconds the pads burn.
const FRAME = `layout(std140) uniform Frame { mat4 uVP, uSun; vec4 uEye, uKey, uKeyCol, uSky, uGround, uGlowA, uGlowB, uMisc; };
const vec4 AREA = vec4(-14., -38., 30., 44.); vec2 field(vec2 xz) { return vec2((xz.x - AREA.x) / AREA.z, (xz.y - AREA.y) / AREA.w); }
`;
const NOISE = `
float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 x) { return n2(x) * .55 + n2(x * 2.13 + 7.) * .28 + n2(x * 4.7 + 3.) * .17; }
`;
const LIGHT = `
uniform sampler2D uLight, uArt, uInsert; uniform sampler2DShadow uShadow;
float sun(vec3 w, float nd) { vec4 s = uSun * vec4(w, 1.); vec3 q = s.xyz * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.; q.z -= .0012 + .003 * (1. - nd); float l = 0., a = 6.2832 * hh(gl_FragCoord.xy); for (int i = 0; i < 6; i++) { float t = a + float(i) * 2.4, r = sqrt((float(i) + .5) / 6.) * .0021; l += texture(uShadow, q + vec3(cos(t) * r, sin(t) * r, 0.)); } return l / 6.; }
vec3 lamps(vec2 xz) { return textureLod(uLight, field(xz), 0.).rgb; }
// what a mirror-like thing sees in direction r: the table below it, the strip lights of the room above
vec3 around(vec3 w, vec3 r, float rough) {
  vec3 up = mix(uGround.rgb, uSky.rgb, smoothstep(-.2, .9, r.y)) * .7; float e = .03 + rough * .5;
  vec2 q = r.xz / max(r.y, .08); float strip = (smoothstep(.16 + e, .16 - e * .5, abs(q.x - .95)) + smoothstep(.10 + e, .10 - e * .5, abs(q.x + 1.25)) * .7) * smoothstep(3.2, 1.6, abs(q.y + .3)) + smoothstep(.13 + e, .13 - e * .5, abs(q.y - 1.5)) * smoothstep(2.2, 1.2, abs(q.x)) * .6;
  up += vec3(1., .97, .92) * strip * step(0., r.y) * mix(3.4, .7, rough); up += uGlowA.rgb * smoothstep(.0, -.9, r.z) * smoothstep(-.1, .35, r.y) * .55;
  float d = max(w.y, .15) / max(-r.y, .04); vec2 p = w.xz + r.xz * min(d, 9.); vec3 down = pow(textureLod(uArt, field(p), 2.5).rgb, vec3(2.2)) * (uSky.rgb * .9 + lamps(p) * 1.1 + uKeyCol.rgb * .35) + textureLod(uInsert, field(p), 0.).rgb * .8;
  return mix(down, up, smoothstep(-.06, .08, r.y));
}
vec3 shade(vec3 w, vec3 n, vec3 c, float rough, float metal, float ao, float sh) {
  vec3 v = normalize(uEye.xyz - w), f0 = mix(vec3(.045), c, metal), base = c * (1. - metal); float nl = max(dot(n, uKey.xyz), 0.), nv = max(dot(n, v), 0.);
  vec3 h = normalize(v + uKey.xyz); float a = max(rough * rough, .012), nh = max(dot(n, h), 0.), q = nh * nh * (a * a - 1.) + 1., sp = a * a / (3.1416 * q * q) * .25 / max(.25, .5 * (nl + nv));
  vec3 L = (base + f0 * min(sp, 8.)) * nl * sh * uKeyCol.rgb * uKey.w; L += mix(uGround.rgb, uSky.rgb, n.y * .5 + .5) * base * ao;
  vec3 near = lamps(w.xz + n.xz * 1.2) * exp(-max(w.y - .6, 0.) * .17); L += near * base * (.55 + .45 * (1. - abs(n.y))) * 1.25 * ao;
  float fr = pow(1. - nv, 4.); vec3 r = reflect(-v, n); L += around(w, r, rough) * (f0 + (1. - rough) * fr * .55) * mix(1., .35, rough * (1. - metal)) * ao; return L;
}
`;
const MATERIAL = `
uniform sampler2D uPal, uAtlas;
struct Mat { vec3 c; float glow, rough, metal, k; int pat; };
Mat slot(int s, int row) { vec4 A = texelFetch(uPal, ivec2(s * 2, row), 0), B = texelFetch(uPal, ivec2(s * 2 + 1, row), 0); return Mat(pow(A.rgb, vec3(2.2)), A.a * 8., B.r, B.g, B.a, int(B.b * 255. + .5)); }
`;
export const MESH_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in uvec2 aSlot; layout(location=3) in vec2 aUV;
layout(location=4) in vec4 iX; layout(location=5) in vec4 iY; layout(location=6) in vec4 iZ; layout(location=7) in vec4 iD;
out vec3 vW, vN, vL; out vec2 vUV; flat out ivec2 vS; flat out vec4 vD; out float vE;
void main() {
  vec4 p = vec4(aPos, 1.); vec3 w = vec3(dot(iX, p), dot(iY, p), dot(iZ, p)), s = iX.xyz * iX.xyz + iY.xyz * iY.xyz + iZ.xyz * iZ.xyz, n = aNor / max(s, vec3(1e-6));
  vN = vec3(dot(iX.xyz, n), dot(iY.xyz, n), dot(iZ.xyz, n)); vL = aPos; vUV = aUV; vS = ivec2(int(aSlot.x), int(iD.x)); vE = float(aSlot.y) / 255.; vD = iD; vW = w;
  if (uMisc.z > .5) w.y = -w.y; gl_Position = uVP * vec4(w, 1.);
}`;
export const DEPTH_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=4) in vec4 iX; layout(location=5) in vec4 iY; layout(location=6) in vec4 iZ; layout(location=7) in vec4 iD;
void main() { vec4 p = vec4(aPos, 1.); gl_Position = uSun * vec4(dot(iX, p), dot(iY, p), dot(iZ, p), 1.); if (iD.z > .5) gl_Position = vec4(2., 2., 2., 1.); }`;
export const DEPTH_FS = HEAD + 'void main() {}';
export const MESH_FS = HEAD + FRAME + NOISE + LIGHT + MATERIAL + `
in vec3 vW, vN, vL; in vec2 vUV; flat in ivec2 vS; flat in vec4 vD; in float vE; out vec4 o; // vD: palette row, flash, how far gone, extra glow
void main() {
  if (vD.z > 0. && n2(vL.xy * 6. + vL.z * 5.) * .7 + n2(vL.yz * 15.) * .3 < vD.z * 1.05 - .02) discard; if (uMisc.z > .5 && vW.y < .02) discard;
  Mat m = slot(vS.x, vS.y); vec3 n = normalize(vN), c = m.c; float glow = m.glow, rough = m.rough, metal = m.metal, time = uEye.w; if (!gl_FrontFacing && uMisc.z < .5) n = -n;
  if (vE > .5) { c = c * 1.35 + .01; rough = max(.18, rough - .12); }
  if (m.pat == 1) { vec2 q = vec2(abs(n.x) > abs(n.z) ? vW.z : vW.x, vW.y) * vec2(.9, 1.8); if (abs(n.y) > .7) q = vW.xz * vec2(.9, 1.8); q.x += .5 * step(1., mod(q.y, 2.)); vec2 f = abs(fract(q) - .5), id = floor(q); float e = max(smoothstep(.44, .48, f.x), smoothstep(.40, .46, f.y)); c *= (.7 + .5 * hh(id)) * (.8 + .4 * fbm(q * 3.)); c = mix(c, vec3(.05, .045, .05), e * .85); rough = .85; } // bricks
  else if (m.pat == 2) { float g = fbm(vec2(vL.x * 1.3 + vL.z * .4, vL.y * 9. + vL.z * 7.) * 2.); c *= .62 + .75 * g; rough += .1 * g; } // wood
  else if (m.pat == 3) { vec2 q = vec2(abs(n.x) > abs(n.z) ? vW.z : vW.x, vW.y) * 1.1; vec2 f = abs(fract(q) - .5); float e = smoothstep(.45, .48, max(f.x, f.y)); c *= .8 + .35 * hh(floor(q)); c = mix(c, c * .25, e); rough = mix(.12, .7, e); } // wall tiles
  else if (m.pat == 4) { vec2 q = vec2(vW.x, vW.y) * .55; q.x += .5 * step(1., mod(floor(q.y), 2.)); vec2 f = fract(q) - .5; float d = abs(length(f * vec2(1.3, 1.)) - .28); c = mix(c, c * 2.6 + .01, smoothstep(.06, .03, d) * m.k); rough = .7; } // wallpaper
  else if (m.pat == 5) { float s = step(.5, fract(vL.x * (2. + m.k * 20.))); c = mix(c * .55, c * 1.15, s); } // stripes
  else if (m.pat == 6) { float s = step(.5, fract((vL.x + vL.y + vL.z) * (1. + m.k * 8.))); c = mix(vec3(.02), c, s); } // hazard tape
  else if (m.pat == 7) { vec4 t = texture(uAtlas, vUV); if (t.a < .4) discard; c *= t.r; }
  else if (m.pat == 8) { float r = length(vL.xz); c *= .55 + .55 * step(.5, fract(r * 5.)); } // rings
  else if (m.pat == 9) { glow *= .6 + .4 * sin(time * 5. + vW.x * .8 - vW.z * .8); } // running light
  c = mix(c, vec3(1.), clamp(vD.y, 0., 1.) * .8); glow = glow * (1. + vD.w) + max(vD.y, 0.) * 2.2; float nl = dot(n, uKey.xyz), sh = nl > 0. && uMisc.z < .5 ? sun(vW, nl) : .75;
  float ao = uMisc.z > .5 ? 1. : mix(.42, 1., smoothstep(-.1, 1.3, vW.y + .9 * max(n.y, 0.))); vec3 L = shade(vW, n, c, rough, metal, ao, sh) + c * glow; o = vec4(min(L, vec3(14.)), 1.);
}`;
/** The neighbours and their arms: one skin over a few bones. */
export const SKIN_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNor; layout(location=2) in uvec2 aBone; layout(location=3) in uvec2 aSlot; layout(location=4) in float aPaint; layout(location=5) in float aAo;
uniform vec4 uBones[78]; uniform float uSize; uniform vec2 uGoo; out vec3 vW, vN, vL; flat out ivec2 vS; out vec2 vM; uniform bool uDepth;
void main() {
  vec3 q = aPos * uSize; vec4 p = vec4(q, 1.); int a = int(aBone.x) * 3, b = int(aBone.y) * 3; float k = aNor.w; vec4 X = mix(uBones[b], uBones[a], k), Y = mix(uBones[b + 1], uBones[a + 1], k), Z = mix(uBones[b + 2], uBones[a + 2], k);
  vec3 w = vec3(dot(X, p), dot(Y, p), dot(Z, p)), s = X.xyz * X.xyz + Y.xyz * Y.xyz + Z.xyz * Z.xyz, n = aNor.xyz / max(s, vec3(1e-6)); vN = normalize(vec3(dot(X.xyz, n), dot(Y.xyz, n), dot(Z.xyz, n))); w += vN * uGoo.x * sin(uGoo.y + q.y * 9. + q.x * 5.); vL = q; vS = ivec2(aSlot); vM = vec2(aPaint, aAo); vW = w;
  if (uDepth) { gl_Position = uSun * vec4(w, 1.); return; } if (uMisc.z > .5) w.y = -w.y; gl_Position = uVP * vec4(w, 1.);
}`;
export const SKIN_FS = HEAD + FRAME + NOISE + LIGHT + MATERIAL + `
in vec3 vW, vN, vL; flat in ivec2 vS; in vec2 vM; out vec4 o; uniform vec4 uLook; // palette row, flash, rim, gone
void main() {
  if (uLook.w > 0. && n2(vL.xy * 9. + vL.z * 7.) < uLook.w) discard; if (uMisc.z > .5 && vW.y < .02) discard; int row = int(uLook.x + .5); Mat A = slot(vS.x, row), B = slot(vS.y, row); float e = fwidth(vM.x), t = vS.x == vS.y ? 1. : smoothstep(-e, e, vM.x); vec3 c = mix(B.c, A.c, t); float glow = mix(B.glow, A.glow, t), rough = mix(B.rough, A.rough, t), metal = mix(B.metal, A.metal, t); vec3 n = normalize(vN); if (!gl_FrontFacing && uMisc.z < .5) n = -n;
  if (A.pat == 5) { float s = step(.86, fract(vL.x * 11.)); c = mix(c, c * 2.2 + .02, s * .7); } if (A.pat == 10) { vec2 q = vec2(atan(vL.x, vL.z) * 3.2, vL.y * 7.); q.x += .5 * step(1., mod(q.y, 2.)); c = mix(c, vec3(1., .32, .42), smoothstep(.27, .23, length(fract(q) - .5))); }
  float nl = dot(n, uKey.xyz), sh = nl > 0. && uMisc.z < .5 ? sun(vW, nl) : .75, ao = .35 + .65 * vM.y; vec3 v = normalize(uEye.xyz - vW); c = mix(c, vec3(1.), clamp(uLook.y, 0., 1.) * .85); vec3 L = shade(vW, n, c, rough, metal, ao, sh);
  float wrap = smoothstep(-.6, .6, nl) * (1. - metal); L += c * wrap * uKeyCol.rgb * .12 * ao; float rim = pow(1. - max(dot(n, v), 0.), 2.6); L += rim * mix(uGlowA.rgb, uGlowB.rgb, n.x * .5 + .5) * (.55 + uLook.z) * ao; L += c * (glow + uLook.y * 2.); o = vec4(min(L, vec3(14.)), 1.);
}`;
export const FULL_VS = HEAD + 'out vec2 p; void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(p * 2. - 1., 0., 1.); }';
/** Lights and painted lamps are first drawn flat, as seen from straight above the table. */
export const LAMP_VS = HEAD + FRAME + `
layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; out vec2 p; flat out vec4 vC; // place x, z, reach
void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vC = iC; vec2 u = field(iP.xy + p * iP.z); gl_Position = vec4(u * 2. - 1., 0., 1.); }`;
export const LAMP_FS = HEAD + `in vec2 p; flat in vec4 vC; out vec4 o; void main() { float r = length(p); if (r > 1.) discard; float q = 1. - r * r; o = vec4(vC.rgb * vC.a * q * q / (1. + r * r * 7.), 1.); }`;
export const INSERT_VS = HEAD + FRAME + `
layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; layout(location=2) in vec4 iA; out vec2 p; flat out vec4 vP, vC, vA; // iP: x, z, half width, half height. iC: colour, brightness. iA: kind, turn, a, b
void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float c = cos(iA.y), s = sin(iA.y); vec2 q = p * iP.zw; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); vP = iP; vC = iC; vA = iA; gl_Position = vec4(field(vec2(iP.x + q.x, iP.y - q.y)) * 2. - 1., 0., 1.); }`;
export const INSERT_FS = HEAD + NOISE + `
in vec2 p; flat in vec4 vP, vC, vA; uniform sampler2D uAtlas; out vec4 o;
void main() {
  int k = int(vA.x + .5); vec2 h = vP.zw, q = p * h; float d; // distance to the edge in table units, below zero inside
  if (k == 0) d = length(q) - h.x; else if (k == 1) { vec2 e = vec2(abs(q.x), q.y); d = max(dot(e - vec2(0., h.y), normalize(vec2(2. * h.y, h.x))), -q.y - h.y); } else if (k == 2) { vec2 e = abs(q) - h + .18; d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - .18; }
  else if (k == 3) d = abs(length(q) - h.x + vA.z) - vA.z; else if (k == 4) { float a = atan(q.x, q.y), r = length(q); a = abs(mod(a + 3.1416 / 5., 6.2832 / 5.) - 3.1416 / 5.); d = (r * cos(a) + r * sin(a) * 1.4 - h.x * .62); }
  else if (k == 5) { vec2 u = vec2(mix(vA.z, vA.z + 1. / 16., p.x * .5 + .5), mix(vA.w + 1. / 8., vA.w, p.y * .5 + .5)); vec4 t = texture(uAtlas, u); float m = t.r * t.a; o = vec4(vC.rgb * vC.a * m, m * min(1., vC.a)); return; }
  else if (k == 6) { float y = q.y + abs(q.x) * .8 - h.y * .2; d = max(abs(y) - h.y * .32, abs(q.x) - h.x); } else if (k == 7) { float r = length(q); d = abs(r - h.x * .72) - h.x * .24; d = max(d, q.y - h.x * .25); d = min(d, max(abs(abs(q.x) - h.x * .72) - h.x * .24, max(-q.y + h.x * .2, q.y - h.x * .9))); }
  else { o = vec4(vC.rgb * vC.a * smoothstep(1., 0., length(p)), 0.); return; }
  float e = .035, in0 = smoothstep(e, -e, d), rim = smoothstep(e, -e, abs(d + .05) - .045), b = vC.a; vec3 c = vC.rgb; float cell = .82 + .18 * sin(q.x * 30.) * sin(q.y * 30.);
  vec3 off = c * .045 * cell, lit = (c * .8 + .2 * c * c) * b * (.75 + .5 * smoothstep(.0, -.5, d)) * cell; o = vec4((off + lit) * in0 + vec3(.30) * rim * .35, in0 * .94);
}`;
export const FIELD_VS = HEAD + FRAME + `out vec3 vW; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vW = vec3(mix(-10.4, 12.8, q.x), 0., mix(2.2, -36., q.y)); gl_Position = uVP * vec4(vW, 1.); }`;
export const FIELD_FS = HEAD + FRAME + NOISE + LIGHT + `
in vec3 vW; out vec4 o; uniform sampler2D uMirror; uniform vec4 uWaves[8], uMagnets[4]; uniform vec4 uWet; // waves: x, z, radius, strength. magnets: x, z, pole, strength. uWet: water line, level, shine, hole
void main() {
  vec2 xz = vW.xz, uv = field(xz); float time = uEye.w; vec2 push = vec2(0.); vec3 more = vec3(0.);
  for (int i = 0; i < 8; i++) if (uWaves[i].w > 0.) { vec2 d = xz - uWaves[i].xy; float r = length(d), e = r - uWaves[i].z, f = exp(-e * e * 1.6) * uWaves[i].w; push += d / max(r, .1) * f * .5; more += mix(uGlowA.rgb, vec3(1.), .25) * (exp(-e * e * 9.) * 1.5 + f * .25) * uWaves[i].w; }
  vec3 c = pow(texture(uArt, uv + push * vec2(1., 1.) / AREA.zw).rgb, vec3(2.2)); vec4 ins = texture(uInsert, uv + push / AREA.zw); c *= 1. - ins.a;
  for (int i = 0; i < 4; i++) if (uMagnets[i].w > 0.) { vec2 d = xz - uMagnets[i].xy; float r = length(d), a = atan(d.y, d.x), g = smoothstep(7.5, 1., r) * uMagnets[i].w; float line = smoothstep(.16, .0, abs(fract(r * .62 + uMagnets[i].z * time * 1.5) - .5) - .02) * (.35 + .65 * smoothstep(.2, .9, sin(a * 9.))); vec3 mc = uMagnets[i].z > 0. ? vec3(1., .10, .06) : vec3(.10, .42, 1.); more += mc * line * g * .9 + mc * exp(-r * r * .9) * uMagnets[i].w * 1.4; }
  float sh = sun(vW, 1.); vec3 v = normalize(uEye.xyz - vW); vec3 L = c * (uKeyCol.rgb * uKey.w * uKey.y * sh + uSky.rgb + lamps(xz) * 1.5) + ins.rgb + more;
  float fr = .055 + .6 * pow(1. - max(v.y, 0.), 3.5); vec2 s = gl_FragCoord.xy / uMisc.xy; vec2 wob = (vec2(n2(xz * 9.), n2(xz * 9. + 40.)) - .5) * .0016 + push * .01; vec3 R = vec3(0.); for (int i = 0; i < 5; i++) { vec2 k = vec2(cos(float(i) * 2.4), sin(float(i) * 2.4)) * sqrt(float(i) / 5.) * .0028; R += min(texture(uMirror, s + wob + k).rgb, vec3(4.)); } R /= 5.;
  vec3 r = reflect(-v, vec3(0., 1., 0.)); R += uSky.rgb * .4; float streak = smoothstep(.34, .0, abs(r.x * 1.1 + .16 * sin(xz.y * .2) - .2)) * .05; L += (R + uKeyCol.rgb * streak) * fr * 2.3; o = vec4(min(L, vec3(12.)), 1.);
}`;
/** The bath water. */
export const WATER_VS = HEAD + FRAME + `out vec3 vW; uniform vec4 uWet; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vW = vec3(mix(-10., 10., q.x), .95, mix(2.2, -uWet.x - 1.2, q.y)); gl_Position = uVP * vec4(vW, 1.); }`;
export const WATER_FS = HEAD + FRAME + NOISE + LIGHT + `
in vec3 vW; out vec4 o; uniform vec4 uWet;
void main() {
  vec2 q = vW.xz; float t = uEye.w, edge = uWet.x + sin(q.x * .9 + t * 2.1) * .22 + sin(q.x * 2.3 - t * 3.) * .10 + (n2(vec2(q.x * 1.6, t * 1.3)) - .5) * .5, d = edge + q.y; if (d < 0.) discard; float a = fbm(q * .55 + vec2(t * .18, t * .12)), b = fbm(q * .75 - vec2(t * .15, -t * .2) + 5.); vec3 n = normalize(vec3((a - .5) * 1.1, 1., (b - .5) * 1.1));
  float w = abs(fbm(q * .7 + t * .22) - fbm(q * .7 + 9. - t * .2)), net = smoothstep(.055, .0, w); float foam = smoothstep(.55, .0, d) + smoothstep(.62, .75, fbm(q * 2.4 + vec2(0., t * .3))) * smoothstep(3., .2, d); foam = clamp(foam, 0., 1.); vec3 v = normalize(uEye.xyz - vW), r = reflect(-v, n); float fr = .05 + .8 * pow(1. - max(dot(n, v), 0.), 4.);
  vec3 c = mix(vec3(.02, .22, .30), vec3(.05, .55, .60), net * .7 + .15) * (uSky.rgb * 1.6 + lamps(q) * .55 + .25) + around(vW, r, .05) * fr * 1.1; c = mix(c, vec3(.80, .97, 1.) * (.6 + lamps(q) * .5), foam * .85); o = vec4(c, mix(.50 + .18 * smoothstep(0., 6., d), .95, foam));
}`;
/** The front of the building, on both sides of the table. */
export const BACK_FS = HEAD + FRAME + NOISE + `
in vec2 p; out vec4 o; uniform vec4 uRect; uniform vec3 uBack; // uRect: where the table is on the screen. uBack: how far up the building, beat, anger
void main() {
  vec2 px = p * uMisc.xy, u = (px - vec2((uRect.x + uRect.z) * .5, 0.)) / uMisc.y * 26.; u.y += uBack.x * 26.; vec2 b = u * vec2(1.25, 2.7); b.x += .5 * step(1., mod(floor(b.y), 2.)); vec2 f = abs(fract(b) - .5), id = floor(b); float e = max(smoothstep(.455, .485, f.x), smoothstep(.41, .47, f.y)), g = fbm(u * .35); vec3 c = mix(vec3(.060, .034, .044), vec3(.10, .052, .056), hh(id)) * (.55 + .9 * g); c = mix(c, vec3(.022, .018, .026), e);
  float side = smoothstep(0., 1., (abs(px.x - (uRect.x + uRect.z) * .5) - (uRect.z - uRect.x) * .5) / uMisc.y * 2.6); vec2 cell = vec2(6.4, 7.4), w = vec2(abs(u.x) - 13.6, u.y + 1.2), wi = floor(w / cell), q = fract(w / cell) * cell - vec2(cell.x * .5, 3.4); float s = hh(wi + vec2(sign(u.x) * 17., 3.)), on = step(.42 - uBack.z * .3, s); vec2 a = abs(q);
  float pane = step(a.x, 1.45) * step(a.y, 2.1), frame = step(a.x, 1.72) * step(a.y, 2.36) * (1. - pane), bar = pane * max(step(a.x, .07), step(abs(q.y - .35), .07)), sill = step(a.x, 2.) * step(abs(q.y + 2.55), .2); vec3 warm = mix(vec3(1., .60, .24), mix(vec3(.45, .75, 1.), uGlowB.rgb, .5), step(.78, s)); float cur = .55 + .45 * sin(a.x * 9. + sin(q.y * 1.3 + s * 9.) * .7); cur = mix(1., cur, smoothstep(.5, 1.1, a.x)); float fl = .85 + .15 * sin(uEye.w * (2. + s * 5.) + s * 40.);
  float who = step(.62, s) * step(s, .76), hx = q.x + sin(uEye.w * .7 + s * 60.) * .35, head = min(length(vec2(hx, q.y + .25)) - .5, max(abs(hx) - .85 + (q.y + 1.) * .25, q.y + .85)); float sil = who * smoothstep(.04, -.04, head);
  c = mix(c, vec3(.11, .09, .10) * (.7 + .5 * g), max(frame, sill)); vec3 glass = mix(vec3(.012, .016, .03) + .02 * smoothstep(.1, .0, abs(fract((q.x + q.y) * .22) - .5) - .1), warm * (.50 + .5 * smoothstep(-2., 2., q.y)) * cur * fl * (1. - sil * .93), on); c = mix(c, glass, pane * (1. - bar)); vec2 o2 = q / vec2(3.4, 4.2); c += warm * on * .05 * exp(-dot(o2, o2) * 2.) * (1. - pane);
  c += (uGlowA.rgb * .17 + uGlowB.rgb * .05) * exp(-side * 3.4) * (.55 + .8 * uBack.y) * (.6 + .6 * g); c *= mix(.55, 1., smoothstep(1.3, .1, abs(p.y - .5) * 2.)); o = vec4(c, 1.);
}`;
// Sprites: sparks, smoke, rings, beams, numbers
export const FX_VS = HEAD + FRAME + `
layout(location=0) in vec4 iPos; layout(location=1) in vec4 iCol; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; uniform vec3 uRight, uUp;
out vec2 p; out vec4 vCol; flat out vec4 vA; flat out vec4 vB;
void main() { // iPos: place, size. iA: kind, age 0..1, turn, seed. iB: direction (beams), and 0 faces you, 1 lies flat, +2 adds light
  p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 q = p; float c = cos(iA.z), s = sin(iA.z), lie = mod(iB.w, 2.), k = iA.x; vec3 w;
  if (k >= 99.) { vec2 m = vec2(q.x * iB.y + iB.x, q.y) * iPos.w; m = vec2(c * m.x - s * m.y, s * m.x + c * m.y); w = iPos.xyz + uRight * m.x + uUp * m.y; }
  else if (dot(iB.xyz, iB.xyz) > 1e-6) { vec3 d = iB.xyz, side = lie > .5 ? normalize(cross(d, vec3(0., 1., 0.))) : normalize(cross(d, uEye.xyz - iPos.xyz)); w = iPos.xyz + d * (q.x * .5 + .5) + side * q.y * iPos.w; }
  else { q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iPos.w; w = iPos.xyz + (lie > .5 ? vec3(q.x, 0., -q.y) : uRight * q.x + uUp * q.y); }
  vCol = iCol; vA = iA; vB = iB; gl_Position = uVP * vec4(w, 1.); if (k >= 99.) gl_Position.z = -.98 * gl_Position.w; else gl_Position.z -= .002 * gl_Position.w;
}`;
export const FX_FS = HEAD + FRAME + NOISE + `
in vec2 p; in vec4 vCol; flat in vec4 vA; flat in vec4 vB; uniform sampler2D uAtlas; out vec4 o;
void main() {
  int k = int(vA.x + .5); float t = vA.y, s = vA.w, r = length(p), a = atan(p.y, p.x), m = 0., time = uEye.w, aa = fwidth(r) * 1.5, add = step(1.5, vB.w); vec3 c = vCol.rgb;
  if (k == 0) m = exp(-r * r * 4.) * smoothstep(1., .6, r); // glow
  else if (k == 1) { float w = (1. - abs(p.x)) * (1. - t * .6); m = smoothstep(w, w * .2, abs(p.y)); c = mix(c, vec3(1.), .6 * smoothstep(w * .5, 0., abs(p.y))); } // spark
  else if (k == 2) { float e = .55 + .45 * fbm(p * 1.6 + s * 31.), q = 1. - smoothstep(e - .45, e, r); m = q * (.35 + .65 * fbm(p * 2.3 + s * 17. + vec2(0., -t))); c *= .6 + .7 * smoothstep(-.8, .8, p.y + p.x * .3); } // smoke
  else if (k == 3) { float w = mix(.26, .03, t), e = smoothstep(1. - w - .08, 1., r); m = smoothstep(1., 1. - aa, r) * (e * e * .7 + smoothstep(1. - w * .3, 1. - w * .1, r) * .9); c = mix(c, vec3(1.), .55 * smoothstep(1. - w * .3, 1., r)); } // ring
  else if (k == 4) { float w = .16 + .1 * (1. - abs(p.x)), z = (n2(vec2(p.x * 7. + s * 50., floor(time * 26.) + s * 7.)) - .5) * 1.6 * (1. - p.x * p.x), y = abs(p.y - z); m = smoothstep(w, 0., y) * .55 + smoothstep(.10, .02, y); c = mix(c, vec3(1.), smoothstep(.10, .0, y)); m *= 1. - t; } // bolt
  else if (k == 5) { float y = abs(p.y); m = (smoothstep(1., .0, y) * .35 + smoothstep(.45, .2, y)) * smoothstep(1., .2, p.x); c = mix(c, vec3(1.), smoothstep(.3, .0, y)); m *= 1. - t * t; } // beam
  else if (k == 6) { float d = fract(p.x * vB.y * .0 + (p.x * .5 + .5) * s - time * 2.5); m = smoothstep(.5, .42, abs(d - .5) * 1.25) * smoothstep(1., .6, abs(p.y)) * smoothstep(1., .5, p.x); } // dashes of an aim line
  else if (k == 7) { float y = p.y * .5 + .5, w = .6 * sqrt(max(0., 1. - y)) * smoothstep(-.05, .3, y), x = p.x + (n2(vec2(s * 9., y * 2.6 - time * 3.2)) - .5) * y * 1.5; w *= 1. - t * t; m = smoothstep(w, w * .3, abs(x)); c = mix(c, vec3(1., .95, .7), smoothstep(w * .6, 0., abs(x)) * smoothstep(.9, .2, y)); } // flame
  else if (k == 8) { float e = smoothstep(1., .96, r), f = pow(r, 4.) * .9 + .05; float hi = smoothstep(.22, .1, length(p - vec2(-.45, .48))) + .5 * smoothstep(.1, .05, length(p - vec2(.5, -.5))); c = mix(c, .5 + .5 * cos(vec3(0., 2., 4.) + a * 2. + time + s * 9.), .45 * r); m = e * (f + hi); } // soap bubble
  else if (k == 9) { float h = length((p - vec2(-.3, -.55)) * vec2(1., 1.35)) - .33, st = max(abs(p.x - .0) - .06, abs(p.y - .1) - .68), fl = max(abs(p.x - .25 + (p.y - .6) * .3) - .28, abs(p.y - .62 + (p.x) * .5) - .12); m = smoothstep(.04, -.04, min(h, min(st, fl))); } // note
  else if (k == 10) { m = smoothstep(1., .85, r); float f = smoothstep(.72, .66, r) * smoothstep(.56, .62, r) + step(abs(p.x), .12) * step(abs(p.y), .36); c *= .75 + .5 * f + .5 * smoothstep(.3, .0, abs(p.x + p.y)); } // coin
  else if (k == 11) { float q = pow(abs(cos(a * 2. + s)), 12.) + .18 + .3 * pow(abs(sin(a * 2. + s)), 40.); q *= 1. - t * .5; m = smoothstep(q, q * .3, r); c = mix(c, vec3(1.), smoothstep(q * .8, 0., r)); } // burst
  else if (k == 12) { m = smoothstep(1., .0, r) * .8; m *= m; } // soft spot
  else if (k == 13) { float y = p.y * .5 + .5; m = (1. - y) * smoothstep(1., .1, abs(p.x)) * (1. - t) * .8; } // column of light
  else if (k == 99) { vec2 u = vec2(mix(vB.z, vB.z + 1. / 16., p.x * .5 + .5), mix(vA.w + 1. / 8., vA.w, p.y * .5 + .5)); vec4 q = texture(uAtlas, u); m = q.a; c = mix(vec3(.015, .01, .03), c, q.r); } // letters
  m *= vCol.a; if (m < .003) discard; o = vec4(c * m, m * (1. - add));
}`;
export const DOWN_FS = HEAD + `in vec2 p; uniform sampler2D uT; uniform vec2 uPx; uniform float uCut; out vec4 o; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 s = min(texture(uT, p + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx).rgb, vec3(12.)); if (uCut > 0.) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(uCut, uCut * 2.4, l); } c += s; } o = vec4(c * .25, 1.); }`;
export const UP_FS = HEAD + `in vec2 p; uniform sampler2D uT; uniform vec2 uPx; out vec4 o; void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture(uT, p + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); o = vec4(c / 16., 1.); }`;
export const GRADE_FS = HEAD + NOISE + `
in vec2 p; uniform sampler2D uT, uBloom; uniform float uGlow, uTime, uSplit, uExpo; uniform vec4 uTint; out vec4 o;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 c = texture(uT, p).rgb; if (uSplit > 0.) { vec2 d = (p - .5) * uSplit * .012; c.r = texture(uT, p + d).r; c.b = texture(uT, p - d).b; } c += texture(uBloom, p).rgb * uGlow; c *= uExpo;
  c = film(c); c = pow(c, vec3(1. / 2.2)); float l = dot(c, vec3(.3, .6, .1)); c = mix(vec3(l), c, 1.12); c = mix(c, uTint.rgb, uTint.a); c += (hh(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .014; o = vec4(c, dot(c, vec3(.299, .587, .114)));
}`;
export const FXAA_FS = HEAD + `
in vec2 p; uniform sampler2D uT; uniform vec2 uPx; out vec4 o;
void main() {
  vec4 m = texture(uT, p); float a = texture(uT, p + vec2(-.75, -.75) * uPx).a, b = texture(uT, p + vec2(.75, -.75) * uPx).a, c = texture(uT, p + vec2(-.75, .75) * uPx).a, d = texture(uT, p + vec2(.75, .75) * uPx).a, lo = min(m.a, min(min(a, b), min(c, d))), hi = max(m.a, max(max(a, b), max(c, d)));
  if (hi - lo < max(.05, hi * .14)) { o = vec4(m.rgb, 1.); return; } vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = max((a + b + c + d) * .03125, .0078), q = 1. / (min(abs(g.x), abs(g.y)) + k); g = clamp(g * q, -6., 6.) * uPx;
  vec3 e = .5 * (texture(uT, p + g * (1. / 3. - .5)).rgb + texture(uT, p + g * (2. / 3. - .5)).rgb), f = e * .5 + .25 * (texture(uT, p - g * .5).rgb + texture(uT, p + g * .5).rgb); float l = dot(f, vec3(.299, .587, .114)); o = vec4(l < lo || l > hi ? e : f, 1.); }`;

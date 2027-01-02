// Every shader. LIGHT is shared by all things that stand on a planet, so they sit in the same sun, sky and shadow.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
const LIGHT = `
uniform vec3 uSun, uCam, uSky, uHaze, uNight; uniform mat4 uShM; uniform highp sampler2DShadow uShadow; uniform float uFog, uTime, uShOn, uAir, uSunPow;
float dayAt(vec3 up) { return smoothstep(-.1, .28, dot(up, uSun)); }
float shade(vec3 P, vec3 N) {
  if (uShOn < .5) return 1.; vec4 q = uShM * vec4(P + N * .07, 1.); vec3 s = q.xyz * .5 + .5; if (s.x < .01 || s.y < .01 || s.x > .99 || s.y > .99 || s.z > 1.) return 1.;
  float t = 1. / 2048., a = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 1.5 - .75; a += texture(uShadow, vec3(s.xy + o * t, s.z - .0006)); } a *= .25; vec2 e = smoothstep(.5, .42, abs(s.xy - .5)); return mix(1., a, e.x * e.y);
}
vec3 lit(vec3 base, vec3 N, vec3 P, float gloss, float ao, vec3 glow) {
  vec3 up = normalize(P), V = normalize(uCam - P); float h = dot(up, uSun), day = dayAt(up), nl = max(dot(N, uSun), 0.), sh = nl > 0. && day > 0. ? shade(P, N) : 0.;
  vec3 sun = mix(vec3(1.5, .62, .28), vec3(1.34, 1.22, 1.04), smoothstep(0., .42, h)) * smoothstep(-.06, .12, h) * uSunPow; float top = dot(N, up) * .5 + .5;
  vec3 amb = mix(uNight, mix(uHaze * .34, uSky * .5 + .1, top), day) * (.55 + .45 * top); vec3 H = normalize(V + uSun); float spec = pow(max(dot(N, H), 0.), 12. + gloss * 110.) * gloss * 1.6, rim = pow(1. - max(dot(N, V), 0.), 3.);
  vec3 c = base * (amb * ao + sun * nl * sh * mix(1., ao, .35)) + sun * spec * sh + (amb * .5 + sun * .05) * rim * (.25 + gloss) * ao; c += base * vec3(.35, .5, .9) * .16 * (1. - day) * max(dot(N, V), 0.) * ao; return c + glow;
}
vec3 haze(vec3 c, vec3 P) { vec3 up = normalize(P), V = uCam - P; float d = length(V), day = dayAt(up), f = 1. - exp(-d * uFog), r = pow(1. - clamp(dot(V / d, up), 0., 1.), 3.5) * uAir; return mix(c, uHaze * (.06 + day * .94), clamp(f * .7 + r * .4, 0., .8)); }
`;
const HASH = `
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
// --- the ground
export const LAND_VS = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; out vec3 vP, vN; out vec4 vC; void main() { vP = aP; vN = aN; vC = aC; gl_Position = uVP * vec4(aP, 1.); }`;
export const LAND_FS = HEAD + LIGHT + HASH + `
in vec3 vP, vN; in vec4 vC; out vec4 o; uniform vec4 uGrid; uniform vec3 uGridAt; uniform float uCells, uWild, uLava;
vec2 cellOf(vec3 p, out float f) { vec3 a = abs(p); vec2 q; if (a.x >= a.y && a.x >= a.z) { f = p.x > 0. ? 0. : 1.; q = p.x > 0. ? vec2(-p.z, p.y) : vec2(p.z, p.y); q /= a.x; } else if (a.y >= a.z) { f = p.y > 0. ? 2. : 3.; q = p.y > 0. ? vec2(p.x, -p.z) : vec2(p.x, p.z); q /= a.y; } else { f = p.z > 0. ? 4. : 5.; q = p.z > 0. ? vec2(p.x, p.y) : vec2(-p.x, p.y); q /= a.z; } return (atan(q) / .78539816 + 1.) * .5 * uCells; }
void main() {
  vec3 up = normalize(vP), N = normalize(vN); float d = length(uCam - vP), near = exp(-d * .03), rock = vC.a; vec3 c = vC.rgb; c *= c;
  float a = vn(vP * .55), b = vn(vP * 2.3), g = vn(vP * 9.), t = a * .5 + b * .3; c *= .74 + t * .5; c *= mix(1., .82 + .36 * g, near); float tuft = smoothstep(.62, .8, vn(vP * 5.) * .6 + a * .4) * uWild * (1. - rock); c = mix(c, c * vec3(.62, .78, .5), tuft * .6);
  float st = vn(vec3(vP * 1.7) + up * length(vP) * 2.); c = mix(c, c * (.55 + .8 * st), rock * .7); vec3 w = vec3(vn(vP * 7.), vn(vP * 7. + 9.), vn(vP * 7. + 21.)) - .5; N = normalize(N + w * (.18 + .5 * rock) * near);
  vec3 col = lit(c, N, vP, .06, .82 + .18 * clamp(dot(N, up) * 2. - 1., 0., 1.), vec3(0)); float deep = length(vP) - uGridAt.x * 0.;
  if (uGrid.w > 0.) { float f, r = length(vP - uGrid.xyz); vec2 q = cellOf(vP, f), w2 = fwidth(q), e = abs(fract(q - .5) - .5) / max(w2, vec2(1e-4)); float l = 1. - min(min(e.x, e.y), 1.); col += vec3(.55, .85, 1.) * l * .3 * uGrid.w * smoothstep(1., .25, r / uGridAt.y) * (1. - rock); }
  o = vec4(haze(col, vP), 1.);
}`;
// --- water, lava and murk
export const SEA_FS = HEAD + LIGHT + HASH + `
in vec3 vP, vN; in vec4 vC; out vec4 o; uniform vec3 uSeaA, uSeaB; uniform float uLava;
void main() {
  vec3 up = normalize(vP), V = normalize(uCam - vP); float t = uTime, d = length(uCam - vP), k = vC.r; vec3 q = vP * 1.3;
  if (uLava > .5) { mat3 tw = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6); vec3 wp = tw * q * .55; wp += (vec3(vn(wp * 1.3 + 3.), vn(wp * 1.3 + 11.), vn(wp * 1.3 + 23.)) - .5) * 1.9; float n = vn(wp + vec3(0, t * .07, 0)) * .55 + vn(tw * wp * 2.1 - t * .05) * .3 + vn(tw * tw * wp * 4.7 + t * .06) * .15, c = smoothstep(.38, .62, n); vec3 hot = mix(uSeaB * 1.35, uSeaA * .3, c) * (uLava > 1.5 ? .55 + .2 * sin(t + vP.x) : 1.); hot += uSeaB * 1.6 * smoothstep(.45, .1, k) * .5; o = vec4(haze(hot, vP), 1.); return; }
  float e = exp(-d * .02); vec3 w = vec3(vn(q * 2. + t * .5), vn(q * 2. + 7. - t * .4), vn(q * 2. + 13. + t * .45)) - .5, w2 = vec3(vn(q * 5. - t * .7), vn(q * 5. + 7. + t * .6), vn(q * 5. + 13.)) - .5; vec3 N = normalize(up + (w * .28 + w2 * .14) * (.25 + .75 * e));
  float f = pow(1. - max(dot(N, V), 0.), 4.); vec3 c = mix(uSeaA, uSeaB, smoothstep(0., .9, k)); vec3 col = lit(c, N, vP, .0, 1., vec3(0)); { vec3 Hs = normalize(V + uSun); float a = max(dot(N, Hs), 0.), path = pow(max(dot(up, Hs), 0.), 60.), g = pow(a, 260.) * smoothstep(.52, .78, vn(q * 9. + t * .8)); vec3 sc = mix(vec3(1.2, .6, .3), vec3(1.1, 1.05, .95), smoothstep(0., .42, dot(up, uSun))) * smoothstep(-.02, .12, dot(up, uSun)) * uSunPow; col += sc * (path * .16 + min(g, 1.) * .8 * e); } col = mix(col, uSky * (.1 + .9 * dayAt(up)), f * .6); float foam = smoothstep(.2, .02, k + (vn(q * 3. + t * .3) - .5) * .22) * (.5 + .5 * sin(k * 40. - t * 1.6)); col += foam * .35 * (.1 + dayAt(up));
  o = vec4(haze(col, vP), .62 + .36 * smoothstep(0., .6, k) + f * .1);
}`;
// --- buildings, robots, moths, rocks: copies of models. Each copy: place + colour, left + busy, front + phase, icon/aim/flash/rise.
const ANIM = `
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void animate(inout vec3 p, inout vec3 n, float part, vec3 piv, float busy, float ph, float aux, float icon, float t) {
  if (part < .5 || part > 15.5) return; vec3 q = p - piv;
  if (part < 1.5) { mat2 r = rot(ph * 3.); q.xz = r * q.xz; n.xz = r * n.xz; } else if (part < 2.5) { mat2 r = rot(ph * 3.); q.yz = r * q.yz; n.yz = r * n.yz; } else if (part < 3.5) q.y += sin(ph * 4. + piv.x * 3. + piv.z * 5.) * .11; else if (part < 4.5) { mat2 r = rot(ph * 3.); q.xy = r * q.xy; n.xy = r * n.xy; }
  else if (part < 6.5) { mat2 r = rot(-aux); q.xz = r * q.xz; n.xz = r * n.xz; } else if (part < 7.5) q *= 1. + .07 * busy * sin(ph * 5.); else if (part < 8.5) { mat2 r = rot(ph * .5); q.xz = r * q.xz; n.xz = r * n.xz; }
  else if (part < 9.5) { if (icon < .5) q = vec3(0); mat2 r = rot(-aux); q.xz = r * q.xz; n.xz = r * n.xz; } else if (part < 10.5) { float s = sign(piv.x); mat2 r = rot(s * (.25 + sin(ph * 9. + piv.z * 2.) * (.35 + .55 * busy))); q.xy = r * q.xy; n.xy = r * n.xy; }
  else if (part > 12.5 && part < 13.5) { mat2 r = rot(sin(t * 1.3 + piv.x * 9.) * .06); q.yz = r * q.yz; } else if (part > 13.5 && part < 14.5) { if (aux < piv.x) q = vec3(0, -9, 0); return; } else if (part > 14.5) { mat2 r = rot(sin(ph * 6. + (piv.x > 0. ? 0. : 3.14159) + piv.z * 4.) * .7 * busy); q.yz = r * q.yz; n.yz = r * n.yz; }
  p = piv + q;
}`;
export const PROP_VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in uvec4 aS; layout(location=3) in vec3 aV; layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3;
uniform mat4 uVP; uniform float uTime, uLift; out vec3 vP, vN, vL; flat out vec3 vTint; flat out int vSlot; out float vEdge, vAO, vBusy; out vec2 vUV; flat out vec4 vI; flat out float vIcon;` + ANIM + `
void main() {
  vec3 p = aP, n = aN; float part = float(aS.z); animate(p, n, part, aV, i1.w, i2.w, i3.y, i3.x, uTime); if (part > 15.5 && i3.x < .5) p = vec3(0); float sc = (length(i1.xyz) + length(i2.xyz)) * .5; vec3 up = normalize(i0.xyz); float rise = i3.w; p.y = rise < 1. ? p.y * rise * (1.1 - .1 * rise) : p.y;
  vec3 P = i0.xyz + i1.xyz * p.x + up * (p.y * sc + uLift) + i2.xyz * p.z; vP = P; vL = p; vN = normalize(normalize(i1.xyz) * n.x + up * n.y + normalize(i2.xyz) * n.z); float c = i0.w; vTint = vec3(floor(c / 65536.), mod(floor(c / 256.), 256.), mod(c, 256.)) / 255.;
  vSlot = int(aS.x); vEdge = float(aS.y) / 255.; vAO = float(aS.w) / 255.; vBusy = i1.w; vUV = aV.xy; vI = vec4(i1.w, i2.w, i3.y, i3.z); vIcon = part > 15.5 || part > 8.5 && part < 9.5 ? i3.x : 0.; if (part > 10.5 && part < 11.5) vIcon = -1.; gl_Position = uVP * vec4(P, 1.);
}`;
export const PROP_FS = HEAD + LIGHT + `
in vec3 vP, vN, vL; flat in vec3 vTint; flat in int vSlot; in float vEdge, vAO, vBusy; in vec2 vUV; flat in vec4 vI; flat in float vIcon; out vec4 o; uniform vec4 uPal[20]; uniform sampler2D uAtlas; uniform vec4 uGhost; uniform float uSoft;
void main() {
  vec4 m = uPal[vSlot]; vec3 tint = vTint * vTint, c = m.rgb, N = normalize(vN), glow = vec3(0); float gloss = m.a, ao = vAO, night = 1. - dayAt(normalize(vP));
  if (vSlot == 2 || vSlot == 5) c = tint; else if (vSlot == 7) c = tint * .45; else if (vSlot == 17) c = tint; else if (vSlot == 18) c = tint * .6;
  if (vSlot == 5) { glow = (tint + .1) * (.15 + vBusy * 2.2 * (.85 + .15 * sin(uTime * 5.))); c *= .5; } else if (vSlot == 10) glow = vec3(1., .74, .36) * (.25 + 1.3 * night); else if (vSlot == 15) glow = vec3(1.6, 1.7, 1.9) * (.25 + vBusy); else if (vSlot == 16) glow = tint * (.35 + .9 * night);
  if (vIcon > .5 && vSlot == 9) { vec2 q = clamp(vUV, .015, .985); float k = vIcon; vec4 t = texture(uAtlas, (vec2(mod(k, 8.), floor(k / 8.)) + q) / 8.); c = mix(vec3(.05, .065, .1), t.rgb / max(t.a, .01), t.a); c *= c * .4 + .6; glow = c * .25 * (1. + night); gloss = .2; }
  if (vIcon < -.5) { float v = vUV.y - uTime * vI.z, w = abs(fract(v * 2. + abs(vUV.x - .5) * .9) - .5); c = mix(vec3(.055, .06, .08), tint, smoothstep(.13, .09, w) * smoothstep(.36, .3, abs(vUV.x - .5)) * .8); gloss = .25; }
  c = mix(c, min(c * 1.35 + .05, 1.), vEdge * .55); vec3 col = lit(c, N, vP, gloss, ao, glow); col += vec3(1.4, .5, .4) * vI.w;
  if (uGhost.a > 0.) { float s = .6 + .4 * step(.5, fract(dot(vP, normalize(vP)) * 7. - uTime * .7)); float f = pow(1. - abs(dot(N, normalize(uCam - vP))), 1.5); vec3 h = uGhost.rgb; o = vec4(h * (.3 + .5 * max(dot(N, normalize(vP)), 0.) + f * 1.2) * s + col * .12, uGhost.a * (.5 + f * .5)); return; }
  o = vec4(haze(col, vP), 1.);
}`;
export const DEPTH_FS = HEAD + `out vec4 o; void main() { o = vec4(1); }`;
// --- items on belts: one number each, places come from a picture
export const ITEM_VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aT; layout(location=3) in uint aI; uniform mat4 uVP; uniform sampler2D uSlots; uniform vec4 uPh; uniform float uSize; out vec3 vP, vN; out vec2 vUV; flat out int vI; out float vTop;
void main() {
  int s = int(aI & 0x3ffffu), k = int((aI >> 18) & 63u), tier = int((aI >> 24) & 3u); bool moved = ((aI >> 26) & 1u) == 1u; ivec2 q = ivec2((s & 1023) * 2, s >> 10); vec3 a = texelFetch(uSlots, q, 0).xyz, b = texelFetch(uSlots, q + ivec2(1, 0), 0).xyz;
  vec3 up = normalize(a), f = a - b; f = normalize(f - up * dot(f, up) + vec3(1e-5)); vec3 r = cross(up, f), c = moved ? mix(b, a, uPh[tier]) : a, P = c + (r * aP.x + up * aP.y + f * aP.z) * uSize; vP = P; vN = r * aN.x + up * aN.y + f * aN.z; vUV = aT; vI = k; vTop = aN.y; gl_Position = uVP * vec4(P, 1.);
}`;
export const ITEM_FS = HEAD + LIGHT + `
in vec3 vP, vN; in vec2 vUV; flat in int vI; in float vTop; out vec4 o; uniform sampler2D uAtlas; uniform vec3 uCol[64];
void main() { vec3 c = uCol[vI]; c *= c; if (vTop > .9) { vec2 q = clamp(vUV, .02, .98); vec4 t = texture(uAtlas, (vec2(vI & 7, vI >> 3) + q) / 8.); c = mix(c * .55 + .12, t.rgb / max(t.a, .01) * 1.02, t.a); c *= c * .35 + .65; } else c *= .75; o = vec4(haze(lit(c, normalize(vN), vP, .25, vTop > .5 ? 1. : .7, c * .1), vP), 1.); }`;
// --- ribbons and sprites
export const LINE_VS = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in vec2 aT; uniform mat4 uVP; out vec4 vC; out vec2 vT; void main() { vC = aC; vT = aT; gl_Position = uVP * vec4(aP, 1.); }`;
export const LINE_FS = HEAD + `in vec4 vC; in vec2 vT; out vec4 o; uniform float uTime; void main() { float a = 1. - smoothstep(.6, 1., abs(vT.y)); if (vT.x > 0.) a *= smoothstep(.35, .45, abs(fract(vT.x - uTime * .8) - .5) * 1.2 + .1); o = vec4(vC.rgb * vC.a * a, vC.a * a * .5); }`;
export const DOT_VS = HEAD + `layout(location=0) in vec4 aA; layout(location=1) in vec4 aC; layout(location=2) in vec4 aB; uniform mat4 uVP; uniform vec3 uRight, uUp; out vec4 vC; out vec2 vT; flat out float vK;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vT = q; vC = aC; vK = aB.w; vec3 P; if (aB.w > 9.5) { vec3 up = normalize(aA.xyz), x = normalize(cross(up, vec3(.13, .97, .2))), z = cross(x, up); P = aA.xyz + (x * q.x + z * q.y) * aA.w; } else if (dot(aB.xyz, aB.xyz) > 0. && aB.w < 1.5) { vec3 f = aB.xyz, s = normalize(cross(f, cross(uRight, uUp))); P = aA.xyz + f * q.y + s * q.x * aA.w; } else P = aA.xyz + (uRight * q.x + uUp * q.y) * aA.w; gl_Position = uVP * vec4(P, 1.); }`;
export const DOT_FS = HEAD + `in vec4 vC; in vec2 vT; flat in float vK; out vec4 o; uniform sampler2D uAtlas; uniform float uTime;
void main() {
  if (vK > 1.5 && vK < 9.5) { float k = floor(vC.r * 255. + .5); vec2 q = vec2(vT.x, -vT.y) * .5 + .5; float r = length(vT); vec4 t = texture(uAtlas, (vec2(mod(k, 8.), floor(k / 8.)) + clamp(q * 1.35 - .175, .01, .99)) / 8.); if (abs(vT.x) > .74 || abs(vT.y) > .74) t = vec4(0); float d = smoothstep(1., .94, r); vec3 c = mix(vec3(vC.g, .03, .07), t.rgb / max(t.a, .01), t.a); o = vec4(c * d, d) * vC.a; return; }
  float r = length(vT), a = vK > .5 && vK < 1.5 ? smoothstep(1., 0., r) * (1. - .5 * r) : vK > 10.5 ? smoothstep(1., .92, r) * smoothstep(.72, .96, r) : pow(max(0., 1. - r), 2.); if (vK < .5) a = a * .75 + smoothstep(.32, .1, r) * .8; o = vec4(vC.rgb * a, vK > .5 && vK < 1.5 ? vC.a * a : 0.);
}`;
// --- sky
export const FULL_VS = HEAD + `out vec2 vT; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vT = p; gl_Position = vec4(p * 2. - 1., 1., 1.); }`;
export const SKY_FS = HEAD + HASH + `in vec2 vT; out vec4 o; uniform mat4 uInv; uniform mat3 uTurn; uniform vec3 uCam, uSun, uSky, uHaze; uniform float uR, uTime, uAirH, uSunSize;
vec3 stars(vec3 d) { vec3 c = vec3(0); for (int k = 0; k < 2; k++) { float s = k == 0 ? 90. : 190.; vec3 q = d * s, i = floor(q); float h = h13(i + float(k) * 17.); if (h > .975) { vec3 f = fract(q) - .5; float m = smoothstep(.35, 0., length(f)); c += m * m * mix(vec3(.7, .82, 1.), vec3(1., .85, .7), fract(h * 977.)) * (.4 + fract(h * 313.) * 1.8) * (k == 0 ? 1. : .5); } } return c; }
void main() {
  vec4 q = uInv * vec4(vT * 2. - 1., 1., 1.); vec3 d = normalize(q.xyz / q.w - uCam), s = uTurn * d; float band = exp(-pow(abs(dot(s, normalize(vec3(.35, .8, .5)))) * 3.2, 2.)); float n = vn(s * 3.) * .6 + vn(s * 8.) * .3 + vn(s * 19.) * .15; vec3 c = stars(s) * (1. + band) + vec3(.02, .035, .09) * .5 + band * n * n * vec3(.14, .1, .3) * .55 + smoothstep(.52, .95, vn(s * 2.1 + 5.)) * vec3(.03, .1, .16) * .7;
  float sd = dot(d, uSun); vec3 halo = vec3(1., .72, .36) * (pow(max(sd, 0.), 22.) * .16 + pow(max(sd, 0.), 260.) * .5);
  if (uR > 0.) {
    float L = length(uCam), a = L - uR, inn = exp(-max(a, 0.) / uAirH); vec3 up = uCam / L; float b = -dot(uCam, d), near = length(uCam + d * max(b, 0.)) - uR; vec3 at = normalize(uCam + d * max(b, 0.)); float day = smoothstep(-.22, .25, dot(at, uSun)), ring = exp(-max(near, 0.) / (uR * .045)) * step(0., b);
    vec3 rim = mix(uHaze, uSky, .5) * ring * day * 1.1; float e = dot(d, up), dy = smoothstep(-.18, .22, dot(up, uSun)), low = smoothstep(.3, 0., abs(dot(up, uSun))); vec3 sky = mix(uHaze * .9, uSky * .7, smoothstep(-.12, .5, e)) * dy; sky += vec3(1., .42, .16) * low * exp(-max(e, 0.) * 5.) * (.25 + .75 * pow(max(sd, 0.), 3.)) * .9; c = c * (1. - dy * smoothstep(.05, .5, inn) * .985) + sky * inn + rim * (1. - inn);
  }
  o = vec4(c + halo, 1.);
}`;
// --- things in the sky: sun, planets, the sphere
export const STAR_FS = HEAD + HASH + `in vec3 vP, vN; in vec4 vC; out vec4 o; uniform vec3 uCam, uMid; uniform float uTime; void main() { vec3 n = normalize(vN); float f = max(dot(n, normalize(uCam - vP)), 0.), t = vn(n * 5. + uTime * .05) * .6 + vn(n * 14. - uTime * .09) * .4; o = vec4(mix(vec3(2.6, 1.05, .28), vec3(3.4, 2.5, 1.25), f * .7 + t * .4) * (.8 + .4 * t), 1.); }`;
export const ORB_VS = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP, uM; out vec3 vP, vN; out vec4 vC; void main() { vec4 p = uM * vec4(aP, 1.); vP = p.xyz; vN = mat3(uM) * aN; vC = aC; gl_Position = uVP * p; }`;
export const ORB_FS = HEAD + HASH + `in vec3 vP, vN; in vec4 vC; out vec4 o; uniform vec3 uCam, uMid, uLightAt, uAir; uniform float uGlow; void main() { vec3 n = normalize(vN), m = normalize(vP - uMid), l = normalize(uLightAt - vP), v = normalize(uCam - vP); float d = smoothstep(-.1, .6, dot(m, l)), e = vC.a > .97 ? uGlow : 0., f = pow(1. - max(dot(m, v), 0.), 3.); vec3 c = vC.rgb * vC.rgb; o = vec4(c * (d * max(dot(n, l) * .8 + .35, 0.) * 1.5 + .012) + c * e * 2. + uAir * f * (d + .03) * .9, 1.); }`;
export const SAIL_VS = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aA; uniform mat4 uVP, uM; uniform float uTime; uniform vec3 uRight, uUp; out vec3 vP, vN; flat out vec2 vA; void main() { vec3 p = aP; vA = vec2(aA.w, 0.); vec4 q = uM * vec4(p, 1.); vP = q.xyz; vN = normalize(mat3(uM) * aA.xyz); gl_Position = uVP * q; }`;
export const SAIL_FS = HEAD + `in vec3 vP, vN; flat in vec2 vA; out vec4 o; uniform vec3 uCam, uMid; uniform float uTime, uBright; void main() { vec3 n = normalize(vN), v = normalize(uCam - vP); float out_ = dot(n, v), k = vA.x; vec3 c; if (k > 1.5) { c = mix(vec3(.35, .42, .55), vec3(1.3, 1.5, 1.8), .2 + .8 * pow(1. - abs(out_), 2.)) * (k > 2.5 ? 1.5 : .8); o = vec4(c * uBright, 1.); return; } float tw = .85 + .15 * sin(k * 90. + uTime * 1.5); if (out_ < 0.) c = mix(vec3(1.9, 1., .34), vec3(2.3, 1.6, .7), k) * tw; else { float g = pow(max(0., 1. - out_), 2.); c = mix(vec3(.05, .11, .3), vec3(.12, .3, .62), k) * tw + vec3(.9, .55, .2) * g * .5 + vec3(.5, .24, .07) * .35; } o = vec4(c * uBright, 1.); }`;
// --- putting the picture together
export const DOWN_FS = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uCut; void main() { vec3 a = texture(uTex, vT + uPx * vec2(-1, -1)).rgb + texture(uTex, vT + uPx * vec2(1, -1)).rgb + texture(uTex, vT + uPx * vec2(-1, 1)).rgb + texture(uTex, vT + uPx).rgb; a = min(a * .25, vec3(12.)); if (uCut > 0.) { float l = max(a.r, max(a.g, a.b)); a *= max(l - uCut, 0.) / max(l, 1e-4); } o = vec4(a, 1.); }`;
export const UP_FS = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; void main() { vec3 a = texture(uTex, vT).rgb * 4.; for (int i = 0; i < 4; i++) { float s = i < 2 ? 1. : -1.; vec2 k = (i & 1) == 0 ? vec2(s, 0) : vec2(0, s); a += texture(uTex, vT + uPx * k).rgb * 2. + texture(uTex, vT + uPx * (k + k.yx * vec2(1., -1.))).rgb; } o = vec4(a / 16., 1.); }`;
export const GRADE_FS = HEAD + `in vec2 vT; out vec4 o; uniform sampler2D uTex, uBloom; uniform float uTime, uRed, uDim; vec3 tone(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() { vec3 c = texture(uTex, vT).rgb + texture(uBloom, vT).rgb * .55; vec2 q = vT - .5; float v = 1. - dot(q, q) * .55; c *= v; c = pow(tone(c), vec3(1. / 2.2)); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.12); c = mix(c, c * c * (3. - 2. * c), .14); c = mix(c, vec3(.9, .1, .12), uRed * smoothstep(.25, .75, length(q)) * .55); c *= 1. - uDim; o = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.2)) + uTime) * 43758.5) - .5) / 255., 1.); }`;

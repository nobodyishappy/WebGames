// The picture is made in steps: surfaces (colour, direction, material), then light added up on top,
// then wet reflections, effects, glow and the final grade. The camera has no perspective, so depth is even.
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
const FRAME = `layout(std140) uniform Frame { mat4 uVP, uInv, uSun; vec4 uView, uKey, uKeyCol, uSky, uGround, uMap, uMisc, uWash; };
`; // uView: direction to the eye, time. uKey: direction to the key light. uMap: where the darkness map lies (x, z, 1/w, 1/h). uMisc: size in pixels, pixels per metre, darkness on. uWash: colour and strength of the haze
const NOISE = `
float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 x) { return n2(x) * .55 + n2(x * 2.13 + 7.) * .28 + n2(x * 4.7 + 3.) * .17; }
`;
export const MESH_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in uvec2 aSlot; layout(location=3) in vec2 aUV;
layout(location=4) in vec4 iX; layout(location=5) in vec4 iY; layout(location=6) in vec4 iZ; layout(location=7) in vec4 iD;
out vec3 vW, vN, vL; out vec2 vUV; flat out ivec2 vS; flat out vec4 vD; out float vE;
void main() {
  vec4 p = vec4(aPos, 1.); vec3 w = vec3(dot(iX, p), dot(iY, p), dot(iZ, p)); vec3 s = iX.xyz * iX.xyz + iY.xyz * iY.xyz + iZ.xyz * iZ.xyz, n = aNor / s;
  vN = vec3(dot(iX.xyz, n), dot(iY.xyz, n), dot(iZ.xyz, n)); vW = w; vL = aPos * sqrt(s); vUV = aUV; vS = ivec2(int(aSlot.x), int(iD.x)); vE = float(aSlot.y) / 255.; vD = iD;
  gl_Position = uVP * vec4(w, 1.);
}`;
export const DEPTH_VS = HEAD + FRAME + `
layout(location=0) in vec3 aPos; layout(location=4) in vec4 iX; layout(location=5) in vec4 iY; layout(location=6) in vec4 iZ; layout(location=7) in vec4 iD;
void main() { vec4 p = vec4(aPos, 1.); gl_Position = uSun * vec4(dot(iX, p), dot(iY, p), dot(iZ, p), 1.); if (iD.z > .5) gl_Position = vec4(2., 2., 2., 1.); }`;
export const DEPTH_FS = HEAD + 'void main() {}';
// Materials. Each palette slot is two texels: colour and glow, then roughness, metal, pattern, pattern strength.
export const MESH_FS = HEAD + FRAME + NOISE + `
in vec3 vW, vN, vL; in vec2 vUV; flat in ivec2 vS; flat in vec4 vD; in float vE; uniform sampler2D uPal, uAtlas, uFeed, uMapTex;
layout(location=0) out vec4 oCol; layout(location=1) out vec4 oNor; layout(location=2) out vec4 oMat;
float grid(vec2 p, float w) { vec2 f = abs(fract(p) - .5), e = fwidth(p); vec2 g = smoothstep(.5 - w - e, .5 - w + e * .0 + .0001, f); return max(g.x, g.y); }
void main() {
  if (vD.z > 0.) { float q = n2(vL.xy * 14. + vL.z * 9.) * .7 + n2(vL.yz * 31.) * .3; if (q < vD.z * 1.05 - .02) discard; }
  vec4 A = texelFetch(uPal, ivec2(vS.x * 2, vS.y), 0), B = texelFetch(uPal, ivec2(vS.x * 2 + 1, vS.y), 0);
  vec3 c = pow(A.rgb, vec3(2.2)), n = normalize(vN); float glow = A.a * 8., rough = B.r, metal = B.g, k = B.a, time = uView.w, rim = 0.; int pat = int(B.b * 255. + .5);
  if (vE > .5) { // worn edge: lighter, and bare metal where the paint is gone
    float wear = smoothstep(.45, .75, n2(vL.xy * 19. + vL.zx * 23.)); c = mix(c * 1.45 + .012, mix(c * 1.6, vec3(.34, .35, .36), .55), wear * k * step(4., float(pat)) * step(float(pat), 4.)); rough = max(.25, rough - .12); }
  if (pat == 1) { // slabs on the ground, with puddles
    float e = grid(vW.xz * k * 4., .012 * k * 4.), m = fbm(vW.xz * 1.7), d = fbm(vW.xz * .43 + 9.), id = hh(floor(vW.xz * k * 4.)); c *= (.72 + .42 * m) * (.90 + .2 * id); c *= 1. - .55 * e; float wet = smoothstep(.50, .63, d + .05 * m) * step(.9, n.y); rough = mix(rough + .15 * (m - .5), .05, wet); c *= 1. - .55 * wet; rough = mix(rough, .6, e * (1. - wet));
    if (wet > .01) { vec2 q = vW.xz * 3.; float r1 = 0.; for (int i = 0; i < 2; i++) { vec2 g = q + float(i) * 5.3, id2 = floor(g); float h = hh(id2), t = fract(time * .8 + h), l = length(fract(g) - .5 - (h - .5) * .4); r1 += sin((l - t * .5) * 50.) * smoothstep(.12, 0., abs(l - t * .5)) * (1. - t); } n = normalize(n + vec3(dFdx(r1), 0., dFdy(r1)) * .12 * wet * uWash.a); } }
  else if (pat == 2) { float s = step(.5, fract((vL.x + vL.y + vL.z) * (2. + k * 14.))); c = mix(vec3(.018), c, s); }
  else if (pat == 3) { // flooded floor; k or the instance says how live it is
    vec2 q = vW.xz; float a = fbm(q * 1.4 + time * .11), b = fbm(q * 1.9 - time * .14 + 4.), h = sin((a + b) * 14. + time * .9); n = normalize(vec3((a - .5) * .22, 1., (b - .5) * .22)); rough = .04; c *= .6 + .7 * b; float live = vD.w, v = abs(fbm(q * 2.2 + vec2(0., time * 1.7)) - fbm(q * 2.2 + vec2(time * 1.9, 9.))); float arc = smoothstep(.045, .0, v) * live; c += vec3(.12, .75, 1.) * arc; glow = arc * 5.; }
  else if (pat == 4) { // paint on metal: chips and grime
    float m = fbm(vL.xy * 7. + vL.z * 5.), f = smoothstep(.70 - k * .07, .73 - k * .07, n2(vL.xy * 34. + vL.zy * 27.) * .62 + m * .5); c *= .74 + .42 * m; c *= 1. - .35 * k * smoothstep(.55, .75, fbm(vec2(vL.x * 16. + vL.z * 13., vL.y * 3.5))); c = mix(c, vec3(.25, .25, .26) * (.5 + m), f * k); metal = mix(metal, .8, f * k); rough += (m - .5) * .18; }
  else if (pat == 5) { vec3 t = texture(uFeed, vec2(vUV.x, 1. - vUV.y)).rgb; float l = .8 + .2 * sin(vUV.y * 260.); c = t * l + .006; glow = 1.4; c = max(c, vec3(.0005)); }
  else if (pat == 6) { vec4 t = texture(uAtlas, vUV); if (t.a < .35) discard; c = pow(t.rgb, vec3(2.2)) * (k > .5 ? vec3(1.) : c); float f = A.a > 0. ? 1. - .25 * step(.93, n2(vec2(time * 7., vD.w * 91.))) : 1.; glow *= f * (k > .5 ? smoothstep(.02, .2, max(t.r, max(t.g, t.b))) : 1.); }
  else if (pat == 7) { // glazed wall tiles
    vec2 q = vec2(abs(n.x) > abs(n.z) ? vW.z : vW.x, vW.y) * vec2(3., 6.); q.x += .5 * step(1., mod(q.y, 2.)); vec2 id = floor(q); float e = grid(q, .035); float h = hh(id + 3.); float g = fbm(vec2(q.x * .35, q.y * .12)), low = smoothstep(.9, .0, vW.y); c *= (.82 + .3 * h) * (1. - .55 * smoothstep(.45, .8, g) - .35 * low * g); float gone = step(.965, h); c = mix(c, vec3(.05, .045, .04), max(e * .75, gone)); rough = mix(.18 + .25 * g, .8, max(e, gone)); n = normalize(n + (vec3(hh(id), hh(id + 9.), hh(id + 5.)) - .5) * .05 * (1. - gone)); }
  else if (pat == 8) { vec2 q = vUV * vec2(64., 10.); vec2 f = fract(q) - .5; float on = texture(uAtlas, vec2(fract(vUV.x * .25 + time * .03), .5)).a; c *= smoothstep(.45, .3, length(f)); glow *= .5 + .5 * on; }
  else if (pat == 9) { float m = fbm(vW.xz * 2.1 + vW.y * 1.7), d = fbm(vW.zx * .6 + vW.y); c *= .7 + .5 * m; c *= 1. - .3 * smoothstep(.5, .8, d); rough += (m - .5) * .2; }
  else if (pat == 10) { vec2 q = vW.xz * 7.; float e = grid(q, .16); c *= mix(.12, 1., e); rough = mix(1., rough, e); }
  else if (pat == 11) { float w = sin((abs(n.x) > abs(n.z) ? vW.z : vW.x) * 38.), m = fbm(vW.xy * vec2(2., .8) + vW.z * 2.); n = normalize(n + cross(vec3(0., 1., 0.), n) * w * .35); c *= (.75 + .4 * m) * (.85 + .15 * w); c = mix(c, vec3(.13, .045, .016), smoothstep(.55, .8, m + .1 * w) * k); rough += .2 * m; }
  else if (pat == 12) { float p = fract(vL.y * 9. - time * 1.1); glow *= .35 + .9 * smoothstep(.5, 1., p); }
  else if (pat == 13) { float p = .5 + .5 * sin(time * 3. + vD.w * 40.); glow *= .45 + .7 * p; }
  else if (pat == 14) { vec2 q = vec2(abs(n.x) > abs(n.z) ? vW.z : vW.x, vW.y) * vec2(2.2, 4.4); if (abs(n.y) > .7) q = vW.xz * vec2(2.2, 4.4); q.x += .5 * step(1., mod(q.y, 2.)); float e = grid(q, .05), h = hh(floor(q)), m = fbm(q * 1.3); c *= (.65 + .5 * h) * (.75 + .5 * m); c = mix(c, vec3(.03), e * .8); rough = .75 + .2 * m; }
  else if (pat == 15) { // molten metal: a dark skin that drifts and tears over white heat
    vec2 q = vW.xz; float a = fbm(q * .9 + vec2(time * .05, time * .03)), b = fbm(q * 2.1 + a * 1.8 - vec2(time * .06, -time * .045)), v = abs(fbm(q * 1.7 + b * 1.1 + vec2(-time * .03, time * .05)) - .5); float h = clamp(max(smoothstep(.52, .30, b) * .9, smoothstep(.06, .01, v)) * (.78 + .25 * sin(time * .8 + a * 11.)), 0., 1.); c = mix(vec3(.045, .012, .007), mix(vec3(1., .10, .006), vec3(1., .46, .07), h * h * h), h); glow = h * 2.3; rough = .55; n = normalize(vec3((a - .5) * .3, 1., (b - .5) * .3)); }
  else if (pat == 16) { // tread plate
    vec2 q = vW.xz * 4.5, id = floor(q), f = fract(q) - .5; vec2 g = vec2(f.x - f.y, f.x + f.y) * .7071; if (mod(id.x + id.y, 2.) > .5) g = g.yx; float l = smoothstep(.13, .06, abs(g.x)) * smoothstep(.40, .30, abs(g.y)), m = fbm(vW.xz * 1.9), e = grid(vW.xz * .5 + .25, .008); c *= (.68 + .5 * m) * (1. + .45 * l) * (1. - .6 * e); c = mix(c, vec3(.11, .05, .025), smoothstep(.58, .8, fbm(vW.xz * 1.1 + 5.)) * .7); rough = mix(rough + .25 * (m - .4), .28, l); n = normalize(n + vec3(dFdx(l), 0., dFdy(l)) * .25); }
  else if (pat == 17) { // raked moulding sand
    float a = fbm(vW.xz * 1.3), b = fbm(vW.xz * 11.), t = vW.x * 15. + vW.z * 4. + a * 10.; c *= (.66 + .42 * a) * (.88 + .24 * b) * (.93 + .08 * sin(t)); c = mix(c, vec3(.03, .024, .02), smoothstep(.62, .8, fbm(vW.xz * .8 + 3.)) * .75); rough = .95; n = normalize(n + vec3(cos(t) * .12 + (b - .5) * .25, 0., cos(t) * .03 + (b - .5) * .2)); }
  c = mix(c, vec3(1.), clamp(vD.y, 0., 1.)); glow += max(vD.y, 0.) * 2.5; rim = vD.w < 0. ? 1. : 0.;
  oCol = vec4(sqrt(clamp(c, 0., 1.)), clamp(sqrt(glow / 8.), 0., 1.)); oNor = vec4(normalize(n) * .5 + .5, 1.); oMat = vec4(clamp(rough, .04, 1.), metal, 1., rim);
}`;
export const FULL_VS = HEAD + 'out vec2 p; void main() { p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(p * 2. - 1., 0., 1.); }';
const READ = `
uniform sampler2D uCol, uNor, uMat, uDep, uMapTex; uniform highp sampler2DShadow uShadow;
vec3 place(vec2 u, float d) { vec4 w = uInv * vec4(u * 2. - 1., d * 2. - 1., 1.); return w.xyz; }
// x: seen right now, y: ever seen
vec2 known(vec3 w) { if (uMisc.w < .5) return vec2(1.); vec2 u = (w.xz - uMap.xy) * uMap.zw; return texture(uMapTex, u).rg; }
`;
export const AO_FS = HEAD + FRAME + `
in vec2 p; uniform sampler2D uNor, uDep; out vec4 o;
vec3 place(vec2 u, float d) { vec4 w = uInv * vec4(u * 2. - 1., d * 2. - 1., 1.); return w.xyz; }
void main() {
  float d = texture(uDep, p).r; if (d >= 1.) { o = vec4(1.); return; } vec3 w = place(p, d), n = normalize(texture(uNor, p).xyz * 2. - 1.); w += n * .02; float a = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), occ = 0.; vec2 px = uMisc.z / uMisc.xy;
  for (int i = 0; i < 10; i++) { float r = (float(i) + .5) / 10.; r = .05 + r * r * .62; float t = a + float(i) * 2.4; vec2 u = p + vec2(cos(t), sin(t)) * r * px; vec3 v = place(u, texture(uDep, u).r) - w; float l = length(v); occ += max(0., dot(n, v / max(l, .001)) - .08) * smoothstep(1., .25, l); }
  o = vec4(clamp(1. - occ * .21, 0., 1.)); }`;
export const AOBLUR_FS = HEAD + `in vec2 p; uniform sampler2D uAO, uDep; uniform vec2 uPx; out vec4 o; void main() { float d = texture(uDep, p).r, t = 0., s = 0.; for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 u = p + (vec2(x, y) + .5) * uPx; float w = max(.0001, 1. - abs(texture(uDep, u).r - d) * 260.); s += texture(uAO, u).r * w; t += w; } o = vec4(s / t); }`;
export const LIGHT_FS = HEAD + FRAME + READ + NOISE + `
in vec2 p; uniform sampler2D uAO; out vec4 o;
float sun(vec3 w, float nd) { vec4 s = uSun * vec4(w, 1.); vec3 q = s.xyz * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1. || q.z > 1.) return 1.; q.z -= .0008 + .0022 * (1. - nd); float l = 0., a = 6.2832 * hh(gl_FragCoord.xy); for (int i = 0; i < 8; i++) { float t = a + float(i) * 2.4, r = sqrt((float(i) + .5) / 8.) * .0016; l += texture(uShadow, q + vec3(cos(t) * r, sin(t) * r, 0.)); } return l / 8.; }
void main() {
  float d = texture(uDep, p).r; if (d >= 1.) { o = vec4(uWash.rgb * .30, 0.); return; }
  vec4 A = texture(uCol, p), N = texture(uNor, p), M = texture(uMat, p); vec3 w = place(p, d), n = normalize(N.xyz * 2. - 1.), v = uView.xyz, c = A.rgb * A.rgb; float ao = texture(uAO, p).r, rough = M.r, metal = M.g; vec2 see = known(w);
  vec3 f0 = mix(vec3(.04), c, metal), base = c * (1. - metal * .85); float nl = max(dot(n, uKey.xyz), 0.), sh = nl > 0. ? sun(w, nl) : 0.;
  vec3 h = normalize(v + uKey.xyz); float a = rough * rough, nh = max(dot(n, h), 0.), q = nh * nh * (a * a - 1.) + 1., sp = a * a / (3.1416 * q * q) * .25 / max(.25, .5 * (nl + max(dot(n, v), 0.)));
  vec3 L = (base + f0 * min(sp, 6.)) * nl * sh * uKeyCol.rgb * uKeyCol.a;
  vec3 amb = mix(uGround.rgb, uSky.rgb, n.y * .5 + .5); vec3 r = reflect(-v, n); float fr = pow(1. - max(dot(n, v), 0.), 4.);
  L += amb * (base + f0 * (.5 + .5 * r.y)) * ao * ao; L += amb * fr * .6 * (1. - rough) * ao;
  float rim = M.a * smoothstep(.45, .85, 1. - max(dot(n, v), 0.)) * (.35 + .65 * max(n.y, 0.)); L += rim * uSky.rgb * 2.2 + M.a * base * .05 * ao;
  float lit = see.y * (.16 + .84 * see.x); L *= lit * mix(1., ao, .35); float g = A.a * A.a * 8.; L += c * g * see.y * (.35 + .65 * see.x);
  float haze = clamp(uWash.a * .0 + .0, 0., 1.); o = vec4(mix(L, uWash.rgb, haze), 1.);
}`;
export const LAMP_VS = HEAD + FRAME + `
layout(location=0) in vec4 iP; layout(location=1) in vec4 iC; layout(location=2) in vec4 iA; flat out vec4 vP, vC, vA; out vec2 p;
void main() { vec4 c = uVP * vec4(iP.xyz, 1.); vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 e = iP.w * uMisc.z / uMisc.xy * 2.; c.xy += q * e; p = c.xy * .5 + .5; vP = iP; vC = iC; vA = iA; gl_Position = vec4(c.xy, 0., 1.); }`;
export const LAMP_FS = HEAD + FRAME + READ + `
flat in vec4 vP, vC, vA; in vec2 p; out vec4 o; // vP: place, reach. vC: colour, strength. vA: direction and how narrow (0 for a bare bulb)
void main() {
  float d = texture(uDep, p).r; if (d >= 1.) discard; vec3 w = place(p, d), l = vP.xyz - w; float r = length(l); if (r > vP.w) discard; l /= max(r, .001);
  vec4 A = texture(uCol, p), M = texture(uMat, p); vec3 n = normalize(texture(uNor, p).xyz * 2. - 1.), v = uView.xyz, c = A.rgb * A.rgb; float q = r / vP.w, fall = (1. - q * q); fall = fall * fall / (1. + r * r * 1.1); if (vA.w > 0.) fall *= smoothstep(vA.w, mix(vA.w, 1., .45), dot(-l, vA.xyz));
  float nl = dot(n, l), wrap = max(0., (nl + .18) / 1.18), rough = M.r, metal = M.g; vec3 f0 = mix(vec3(.04), c, metal), h = normalize(v + l); float a = max(rough * rough, .02), nh = max(dot(n, h), 0.), k = nh * nh * (a * a - 1.) + 1., sp = a * a / (3.1416 * k * k) * .25 / max(.2, .5 * (max(nl, 0.) + max(dot(n, v), 0.)));
  vec2 see = known(w); vec3 L = (c * (1. - metal * .8) * wrap + (f0 + .02 * (1. - rough)) * min(sp, 9.) * max(nl, 0.)) * vC.rgb * vC.a * fall * 3.; o = vec4(L * see.y * (.2 + .8 * see.x), 0.);
}`;
// Wet ground. With an even camera every reflected ray runs the same way up the picture, so this is a short straight walk.
export const WET_FS = HEAD + FRAME + READ + NOISE + `
in vec2 p; uniform sampler2D uLit; out vec4 o;
void main() {
  vec4 L = texture(uLit, p); float d = texture(uDep, p).r, rough = texture(uMat, p).r; vec3 n = normalize(texture(uNor, p).xyz * 2. - 1.); o = L; if (d >= 1. || n.y < .82 || rough > .42) return;
  vec3 w = place(p, d), v = -uView.xyz, r = normalize(reflect(v, normalize(mix(vec3(0., 1., 0.), n, .55)))); float j = hh(gl_FragCoord.xy + fract(uView.w) * 60.); vec3 hit = vec3(0.); float got = 0.; 
  for (int i = 0; i < 22; i++) { float t = (float(i) + j) * .15 + .04; vec4 q = uVP * vec4(w + r * t, 1.); vec2 u = q.xy * .5 + .5; float z = q.z * .5 + .5, s = texture(uDep, u).r; if (u.y > 1. || u.x < 0. || u.x > 1.) break; float gap = (z - s); if (gap > 0. && gap < .0062) { hit = texture(uLit, u).rgb; got = smoothstep(3.4, 1.2, t); break; } }
  float f = .10 + .62 * pow(1. - max(dot(n, -v), 0.), 2.5), k = smoothstep(.42, .06, rough); o = vec4(L.rgb + min(hit, vec3(3.5)) * got * k * (f + .28), 1.); }`;
// Sprites: sparks, smoke, rings, beams, ground warnings, numbers
export const FX_VS = HEAD + FRAME + `
layout(location=0) in vec4 iPos; layout(location=1) in vec4 iCol; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; uniform vec3 uRight, uUp;
out vec2 p; out vec4 vCol; flat out vec4 vA; flat out vec4 vB; out vec3 vW; flat out float vS;
void main() { // iPos: place, size. iA: kind, age 0..1, turn, seed. iB: direction (beams, cones) and mode: 0 faces you, 1 lies flat, +2 adds light
  p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 q = p; float c = cos(iA.z), s = sin(iA.z), lie = mod(iB.w, 2.); vec3 w; float k = iA.x;
  if (dot(iB.xyz, iB.xyz) > 1e-6 && k < 99. && k != 7. && k != 9.) { vec3 d = iB.xyz, side = lie > .5 ? normalize(cross(d, vec3(0., 1., 0.))) : normalize(cross(d, uView.xyz)); w = iPos.xyz + d * (q.x * .5 + .5) + side * q.y * iPos.w; }
  else if (k >= 99.) { q *= iPos.w; q.x *= iB.y; w = iPos.xyz + uRight * (q.x + iB.x) + uUp * q.y; }
  else { q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * iPos.w; w = iPos.xyz + (lie > .5 ? vec3(q.x, 0., -q.y) : uRight * q.x + uUp * q.y); }
  vCol = iCol; vA = iA; vB = iB; vS = iPos.w; vW = w; gl_Position = uVP * vec4(w, 1.); if (lie < .5) gl_Position.z -= .004; if (k >= 99.) gl_Position.z = -.98;
}`;
export const FX_FS = HEAD + FRAME + NOISE + `
in vec2 p; in vec4 vCol; flat in vec4 vA; flat in vec4 vB; in vec3 vW; flat in float vS; uniform sampler2D uAtlas, uMapTex; out vec4 o;
void main() {
  int k = int(vA.x + .5); float t = vA.y, s = vA.w, r = length(p), a = atan(p.y, p.x), m = 0., time = uView.w, aa = fwidth(r) * 1.5, add = step(1.5, vB.w); vec3 c = vCol.rgb;
  if (k == 0) m = exp(-r * r * 4.) * smoothstep(1., .6, r); // glow
  else if (k == 1) { float w = (1. - abs(p.x)) * (1. - t * .6); m = smoothstep(w, w * .2, abs(p.y)); c = mix(c, vec3(1.), .6 * smoothstep(w * .5, 0., abs(p.y))); } // spark
  else if (k == 2) { float e = .55 + .45 * fbm(p * 1.6 + s * 31.), q = 1. - smoothstep(e - .45, e, r); m = q * (.35 + .65 * fbm(p * 2.3 + s * 17. + vec2(0., -t))) ; c *= .6 + .7 * smoothstep(-.8, .8, p.y + p.x * .3); } // smoke
  else if (k == 3) { float w = mix(.32, .015, t); m = smoothstep(1., 1. - aa, r) * smoothstep(1. - w - .1, 1., r); } // ring
  else if (k == 4) { float w = .16 + .1 * (1. - abs(p.x)); float z = (n2(vec2(p.x * 7. + s * 50., floor(time * 26.) + s * 7.)) - .5) * 1.6 * (1. - p.x * p.x), y = abs(p.y - z); m = smoothstep(w, 0., y) * .55 + smoothstep(.10, .02, y); c = mix(c, vec3(1.), smoothstep(.10, .0, y)); m *= 1. - t; } // bolt
  else if (k == 5) { float y = abs(p.y); m = smoothstep(1., .0, y) * .35 + smoothstep(.45, .2, y); c = mix(c, vec3(1.), smoothstep(.3, .0, y)); m *= 1. - t * t; } // beam
  else if (k == 6) { float d = length(p - vec2(-.25, 0.)), f = smoothstep(1., .97, r) * smoothstep(0., .22, d - .78 - t * .2), g = smoothstep(-.1, .2, t * 2.6 - (a + 2.1) * .4); m = f * g * smoothstep(1., .55, t); c = mix(c, vec3(1.), smoothstep(.8, 1.05, d) * .7); } // slash
  else if (k == 7) { float e = smoothstep(1., 1. - aa * 1.3 - .012, r), line = smoothstep(1. - .05 / vS * 1.4 - aa, 1. - .05 / vS * 1.4, r), f = step(r, t); float in0 = vB.x > 0. ? smoothstep(vB.x - aa, vB.x, r) : 1.; if (vB.x > 0.) line = max(line, smoothstep(.05 / vS * 1.6 + aa, .05 / vS * 1.6, abs(r - vB.x - .02))); m = e * in0 * (line * .95 + .16 + f * .20 + .1 * step(.5, fract((vW.x + vW.z) * 2.4))); } // ground warning, circle
  else if (k == 8) { vec2 q = vec2(p.x * .5 + .5, abs(p.y)); float line = max(smoothstep(.93, .96, q.y), max(step(.985, q.x), step(q.x, .012))), f = step(q.x, t); m = line * .95 + .16 + f * .20 + .1 * step(.5, fract((vW.x + vW.z) * 2.4)); } // ground warning, strip
  else if (k == 9) { float h = vB.x, da = abs(a); float e = smoothstep(1., 1. - aa, r) * smoothstep(h + .01, h - .01, da), line = max(smoothstep(.96, .98, r), smoothstep(h - .05 / max(r, .1) * .6, h - .02, da)); m = e * (line * .95 + .16 + .2 * step(r, t)); } // ground warning, cone (turned by iA.z)
  else if (k == 10) { float y = p.y * .5 + .5, w = .6 * sqrt(max(0., 1. - y)) * smoothstep(-.05, .3, y), x = p.x + (n2(vec2(s * 9., y * 2.6 - time * 3.2)) - .5) * y * 1.5; w *= 1. - t * t; m = smoothstep(w, w * .3, abs(x)); c = mix(c, vec3(1., .95, .7), smoothstep(w * .6, 0., abs(x)) * smoothstep(.9, .2, y)); } // flame
  else if (k == 11) { float e = smoothstep(1., .96, r), f = pow(r, 3.) * .7 + .05; float hx = smoothstep(.42, .5, max(abs(fract(p.x * 4.) - .5), abs(fract(p.y * 4. + floor(p.x * 4.) * .5) - .5))); m = e * (f + hx * .25 * (.4 + r)); } // shield bubble
  else if (k == 12) { float y = p.y * .5 + .5; m = (1. - y) * smoothstep(1., .1, abs(p.x)) * (1. - t) * .8; } // column of light
  else if (k == 13) { float w = smoothstep(1., .3, abs(p.y)); m = w * (.5 + .5 * fract(-p.x * 2. + time * 3.)) * .7 * smoothstep(1., .9, abs(p.x)); } // repair beam
  else if (k == 14) { vec2 q = abs(p); float b = step(max(q.x, q.y), .96) * step(.80, max(q.x, q.y)) * step(.45, min(q.x, q.y)); m = b; } // corners of a target
  else if (k == 15) { float q = max(abs(p.x) * 3., abs(p.y)), z = max(abs(p.y) * 3., abs(p.x)); m = step(min(q, z), .95); } // plus
  else if (k == 16) { vec2 q = vec2(p.x, p.y); float e = step(abs(q.x), 1.) * step(abs(q.y), 1.), f = step(q.x * .5 + .5, t), b = step(.985 - .0, abs(q.x)) + step(.72, abs(q.y)); m = e * .92; c = mix(mix(vec3(.02, .025, .03), c * (.8 + .5 * step(0., q.y)), f), vec3(.01), min(b, 1.)); } // health bar
  else if (k == 17) { float l = smoothstep(.06, .0, abs(p.x)) * smoothstep(1., .2, abs(p.y)); m = l; } // rain streak
  else if (k == 18) { float w = mix(.12, .03, t); m = smoothstep(1., 1. - aa, r) * smoothstep(1. - w, 1. - w + .01, r) * (.55 + .45 * step(.5, fract(a * 3.82 + time * .6))); } // dashed ring
  else if (k == 19) { float q = pow(abs(cos(a * 2. + s)), 12.) + .18 + .3 * pow(abs(sin(a * 2. + s)), 40.); q *= 1. - t * .5; m = smoothstep(q, q * .3, r); c = mix(c, vec3(1.), smoothstep(q * .8, 0., r)); } // burst
  else if (k == 20) { m = smoothstep(1., .0, r) * .8; m *= m; } // soft dark spot
  else if (k == 21) { float f = smoothstep(1., 0., p.x * .5 + .5); m = f * f * smoothstep(1., .1, abs(p.y) / (.15 + .85 * (p.x * .5 + .5))); } // cone of lamplight
  else if (k == 99) { vec2 u = vec2(mix(vB.z, vB.z + vA.w, p.x * .5 + .5), mix(vA.z + .03125, vA.z, p.y * .5 + .5)); vec4 q = texture(uAtlas, u); m = q.a; c = mix(vec3(.01), c, q.r); } // letters
  if (mod(vB.w, 2.) < .5 && k < 99 && dot(vB.xyz, vB.xyz) < 1e-6) m *= smoothstep(0., min(.5, vS * .6), vW.y + .02); // glows fade out towards the floor instead of being sliced by it
  m *= vCol.a; if (uMisc.w > .5 && k != 99 && k != 16) { m *= texture(uMapTex, (vW.xz - uMap.xy) * uMap.zw).g; } if (m < .003) discard; o = vec4(c * m, m * (1. - add));
}`;
export const DOWN_FS = HEAD + `in vec2 p; uniform sampler2D uT; uniform vec2 uPx; uniform float uCut; out vec4 o; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 s = min(texture(uT, p + (vec2(i & 1, i >> 1) * 2. - 1.) * uPx).rgb, vec3(12.)); if (uCut > 0.) { float l = max(s.r, max(s.g, s.b)); s *= smoothstep(uCut, uCut * 2.2, l); } c += s; } o = vec4(c * .25, 1.); }`;
export const UP_FS = HEAD + `in vec2 p; uniform sampler2D uT; uniform vec2 uPx; out vec4 o; void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture(uT, p + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); o = vec4(c / 16., 1.); }`;
export const GRADE_FS = HEAD + NOISE + `
in vec2 p; uniform sampler2D uT, uBloom; uniform float uGlow, uVig, uTime, uSplit, uExpo; uniform vec4 uTint; out vec4 o;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 c = texture(uT, p).rgb; if (uSplit > 0.) { vec2 d = (p - .5) * uSplit * .012; c.r = texture(uT, p + d).r; c.b = texture(uT, p - d).b; }
  c += texture(uBloom, p).rgb * uGlow; c *= uExpo; c *= 1. - uVig * smoothstep(.35, .95, length((p - .5) * vec2(1.15, 1.)));
  c = film(c); c = pow(c, vec3(1. / 2.2)); float l = dot(c, vec3(.3, .6, .1)); c = mix(c, c * vec3(.90, 1.02, 1.07) + vec3(.0, .006, .012), (1. - l) * .6); c = mix(vec3(l), c, 1.10); c = mix(c, uTint.rgb, uTint.a); c += (hh(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .018; o = vec4(c, dot(c, vec3(.299, .587, .114)));
}`;
export const FXAA_FS = HEAD + `
in vec2 p; uniform sampler2D uT; uniform vec2 uPx; out vec4 o;
void main() {
  vec4 m = texture(uT, p); float a = texture(uT, p + vec2(-.75, -.75) * uPx).a, b = texture(uT, p + vec2(.75, -.75) * uPx).a, c = texture(uT, p + vec2(-.75, .75) * uPx).a, d = texture(uT, p + vec2(.75, .75) * uPx).a, lo = min(m.a, min(min(a, b), min(c, d))), hi = max(m.a, max(max(a, b), max(c, d)));
  if (hi - lo < max(.035, hi * .10)) { o = vec4(m.rgb, 1.); return; }
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = max((a + b + c + d) * .03125, .0078), q = 1. / (min(abs(g.x), abs(g.y)) + k); g = clamp(g * q, -8., 8.) * uPx;
  vec3 e = .5 * (texture(uT, p + g * (1. / 3. - .5)).rgb + texture(uT, p + g * (2. / 3. - .5)).rgb), f = e * .5 + .25 * (texture(uT, p - g * .5).rgb + texture(uT, p + g * .5).rgb); float l = dot(f, vec3(.299, .587, .114)); o = vec4(l < lo || l > hi ? e : f, 1.); }`;
export const COPY_FS = HEAD + `in vec2 p; uniform sampler2D uT; out vec4 o; void main() { o = vec4(texture(uT, p).rgb, 1.); }`;

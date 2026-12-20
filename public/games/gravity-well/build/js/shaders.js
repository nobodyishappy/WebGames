// Fragment shaders for the star, the accretion disk and the black hole's lensing.
// uv runs from the top left; outputs are premultiplied (alpha 0 = additive).
const noise = (octaves, scale, shift) => `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < ${octaves}; i++) { v += a * noise(p); p = p * ${scale} + vec2(${shift}); a *= 0.5; }
  return v;
}`;

export const SHADERS = {
  // Star surface and corona. |p| = 1 at the edge of the square; star_r is the star's radius there.
  star: `
uniform float star_r, heat, activity, pulse;
uniform vec3 limb_color;
const vec3 core_color = vec3(1.0, 0.98, 0.88), danger_color = vec3(1.0, 0.32, 0.12);
${noise(5, "2.03", "1.7, 9.2")}
void main() {
  vec2 p = (uv - 0.5) * 2.0;
  float r = length(p), t = time;
  float hot = smoothstep(0.6, 1.0, heat);
  vec3 surf_hi = mix(core_color, vec3(1.0, 0.85, 0.7), hot);
  vec3 surf_lo = mix(limb_color, danger_color, hot);
  vec3 col;
  if (r < star_r) {
    float x = r / star_r;
    float limb = pow(max(1.0 - x * x, 0.0), 0.4);
    vec2 sp = p / star_r;
    float g = fbm(sp * 5.0 + vec2(t * 0.11, -t * 0.07));
    float g2 = fbm(sp * 11.0 - vec2(t * 0.17, t * 0.05));
    vec3 c = mix(surf_lo, surf_hi, limb);
    c *= 0.55 + 0.55 * (smoothstep(0.35, 0.75, g) * 0.6 + g2 * 0.4);
    c = mix(c, c * vec3(1.0, 0.8, 0.55), smoothstep(0.6, 1.0, x) * 0.5);
    c += vec3(1.0, 0.95, 0.85) * pow(1.0 - x, 3.0) * 0.12;
    col = c * (1.0 + pulse * 0.25);
  } else {
    float d = (r - star_r) / max(1.0 - star_r, 0.001);
    vec2 dir = p / r;
    float n = fbm(dir * 2.6 + vec2(0.0, t * 0.12) + vec2(d * 1.5 - t * 0.3));
    float n2 = fbm(dir * 6.0 - vec2(t * 0.2, 0.0) + vec2(d * 3.0 - t * 0.5));
    float reach = 0.10 + 0.22 * activity + 0.25 * heat;
    float streak = pow(n, 2.2) * 2.2 + n2 * 0.35;
    float flare = exp(-d / max(reach * (0.2 + 1.6 * streak), 0.01));
    float halo = exp(-d * 5.0) * 0.55 + exp(-d * 1.6) * 0.12;
    vec3 c_in = mix(surf_hi, surf_lo, 0.35);
    vec3 c_out = mix(limb_color, danger_color, 0.4 + 0.6 * hot);
    float inten = (halo + flare * (0.55 + 0.45 * activity)) * (1.0 + pulse * 0.4);
    col = mix(c_in, c_out, clamp(d * 1.6, 0.0, 1.0)) * inten * (1.0 - smoothstep(0.82, 1.0, r));
  }
  o = vec4(col * tint_all.rgb * tint_all.a, 0.0);
}`,

  // Tilted accretion disk, drawn twice: layer 0 is the far half (behind the hole), layer 1 the
  // near half plus the bent image of the far half and the photon ring. Radii are in units.
  disk: `
uniform vec2 half_size;
uniform float inner_r, outer_r, horizon_r, tilt, fill_level, spin, jet;
uniform int layer;
uniform vec3 hot_color;
const vec3 mid_color = vec3(1.0, 0.55, 0.15), cool_color = vec3(0.55, 0.12, 0.45);
${noise(4, "2.07", "3.1, 1.3")}
vec3 disk_color(float temp) {
  return mix(mix(cool_color, mid_color, smoothstep(0.0, 0.55, temp)), hot_color, smoothstep(0.5, 1.0, temp));
}
vec3 disk(vec2 q, float t) {
  float r = length(q);
  if (r < inner_r * 0.92 || r > outer_r) return vec3(0.0);
  float x = inner_r / r, k = r / inner_r;
  float a = atan(q.y, q.x) + t * (0.9 + 1.4 * spin) * pow(x, 1.5);
  vec2 d = vec2(cos(a), sin(a));
  float n1 = fbm(d * (2.0 + 3.0 * k) + vec2(k * 1.7, 0.0));
  float n2 = fbm(d * 7.0 + vec2(11.0 + k * 0.9, k * 0.6));
  float n3 = noise(d * 9.0 + vec2(k * 12.0));
  float streaks = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
  float rings = 0.85 + 0.15 * sin(k * 22.0 + n1 * 6.0);
  float edge = smoothstep(inner_r * 0.92, inner_r * 1.12, r) * (1.0 - smoothstep(outer_r * 0.45, outer_r, r));
  float temp = pow(x, 0.85);
  float beam = 1.0 + 0.55 * (-q.x / r);
  float inten = edge * (0.25 + 1.6 * streaks * streaks) * rings * beam;
  inten *= (0.55 + 0.6 * clamp(fill_level, 0.0, 1.2)) * (1.0 - 0.6 * jet);
  return disk_color(temp) * inten * (0.6 + 1.2 * temp);
}
void main() {
  vec2 p = (uv - 0.5) * 2.0 * half_size;
  float t = time, pr = length(p);
  vec2 q = vec2(p.x, p.y / tilt);
  vec3 col = vec3(0.0);
  if (layer == 0) {
    if (p.y < 0.0) col = disk(q, t);
    col += vec3(0.45, 0.2, 0.85) * exp(-max(pr - horizon_r, 0.0) / (horizon_r * 0.9)) * 0.25;
  } else {
    if (p.y >= 0.0) col = disk(q, t);
    if (pr > horizon_r) {
      float band = exp(-pow(abs(pr - horizon_r * 1.22) / (horizon_r * 0.16), 2.0)) * 1.6;
      float a = atan(p.y, p.x) - t * (0.9 + 1.4 * spin) * 0.8;
      float n = fbm(vec2(cos(a), sin(a)) * 4.0 + 5.0);
      float top = mix(0.35, 1.0, 1.0 - smoothstep(-0.7, 0.4, p.y / pr));
      float beam = 1.0 + 0.45 * (-p.x / pr);
      col += disk_color(0.75) * band * (0.3 + 1.2 * n) * top * beam * (0.5 + 0.5 * clamp(fill_level, 0.0, 1.0)) * (1.0 - 0.6 * jet);
      float ring = exp(-pow(abs(pr - horizon_r * 1.04) / (horizon_r * 0.035), 2.0));
      col += mix(vec3(1.0, 0.8, 0.55), vec3(0.8, 0.6, 1.0), 0.4) * ring * 1.1;
    }
  }
  float edge = 1.0 - smoothstep(0.9, 1.0, max(abs(uv.x - 0.5), abs(uv.y - 0.5)) * 2.0);
  o = vec4(col * edge * tint_all.rgb * tint_all.a, 0.0);
}`,

  // Bends what is behind the black hole: each pixel shows where an Einstein lens would have
  // sent its light from.
  lens: `
uniform sampler2D screen_tex;
uniform float einstein, shadow;
uniform vec2 rect_px, screen_px;
void main() {
  vec2 p = (uv - 0.5) * 2.0;
  float r = max(length(p), 0.0001);
  float k = min(einstein * einstein / r, 0.9) * (1.0 - smoothstep(0.55, 1.0, r));
  vec2 shift = -(p / r) * k * 0.5 * rect_px;
  vec3 c = texture(screen_tex, (gl_FragCoord.xy + vec2(shift.x, -shift.y)) / screen_px).rgb;
  float ring = exp(-pow(abs(r - einstein) / (einstein * 0.35), 2.0));
  c = c * (1.0 + ring * 0.6) + vec3(0.55, 0.3, 1.0) * ring * 0.05;
  if (r < shadow) c = vec3(0.0);
  float a = (1.0 - smoothstep(0.9, 1.0, r)) * tint_all.a;
  o = vec4(c * tint_all.rgb * a, a);
}`,
};

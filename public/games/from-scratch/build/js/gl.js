// Drawing with WebGL: the table, pictures from the sheet, small bits and the tickets.
import { ATLAS, SIZE } from './atlas.js';
let gl, view = { w: 1, h: 1, s: 1, ox: 0, oy: 0, dpr: 1 }, batch, ticket, table, white;
export const lost = { now: false };
const HEAD = '#version 300 es\nprecision highp float;\n', NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}`;
function program(vs, fs) {
  const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, HEAD + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u };
}
export function texture(src, { mip = false, one = false, w, h, data } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !one); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (one) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  t.w = w ?? src.width ?? src.naturalWidth; t.h = h ?? src.height ?? src.naturalHeight; t.mip = mip; return t;
}
export function redraw(t, src) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); if (t.mip) gl.generateMipmap(gl.TEXTURE_2D); }
export function rows(t, data, y0, y1) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, t.w, y1 - y0, gl.RED, gl.UNSIGNED_BYTE, data, y0 * t.w); }
export const free = (...t) => t.forEach(q => q && gl.deleteTexture(q));

const MAX = 3000, STRIDE = 13; let inst, count = 0, sheet = null;
/** Little shapes for crumbs, glows and confetti, drawn once on a canvas. Cells are 64 pixels. */
export const BIT = { soft: 0, crumb: 1, curl: 2, flake: 3, spark: 4, paper: 5, ring: 6, shadow: 7 };
function bits() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'), cell = (i, f) => { x.save(); x.translate(i * 64 + 32, 32); f(); x.restore(); }; x.fillStyle = x.strokeStyle = '#fff';
  cell(0, () => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 31); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.2})`); x.fillStyle = g; x.fillRect(-32, -32, 64, 64); });
  cell(1, () => { x.beginPath(); for (const [a, b] of [[-18, -8], [-6, -20], [14, -14], [22, 4], [6, 10], [2, 20], [-16, 12]]) x.lineTo(a, b); x.fill(); }); cell(2, () => { x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.arc(2, 8, 17, 2.9, 5.6); x.stroke(); }); cell(3, () => { x.beginPath(); for (const [a, b] of [[-26, -3], [-10, -11], [10, -7], [26, 2], [8, 7], [-14, 9]]) x.lineTo(a, b); x.fill(); });
  cell(4, () => { for (const [r, w] of [[30, 4], [18, 9]]) { x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? w : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); } }); cell(5, () => x.fillRect(-20, -11, 40, 22)); cell(6, () => { x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 28, 0, 7); x.stroke(); });
  cell(7, () => { x.filter = 'blur(5px)'; x.fillRect(-21, -21, 42, 42); }); return texture(c, { mip: true });
}

export function init(canvas, art) {
  gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  // pictures: one quad each, all drawn together. add > 0 makes light instead of paint
  batch = program(`layout(location=0) in vec2 q;layout(location=1) in vec4 pos;layout(location=2) in vec4 uv;layout(location=3) in vec4 col;layout(location=4) in float rot;uniform vec4 view;out vec2 t;out vec4 c;out vec2 k;flat out float a;
void main(){vec2 p=q*pos.zw;float s=sin(rot),o=cos(rot);p=pos.xy+vec2(p.x*o-p.y*s,p.x*s+p.y*o);gl_Position=vec4(p*view.xy+view.zw,0,1);t=mix(uv.xy,uv.zw,q+.5);c=col;a=col.a<0.?1.:0.;c.a=abs(col.a);}`,
    'in vec2 t;in vec4 c;flat in float a;uniform sampler2D tex;out vec4 o;void main(){vec4 s=texture(tex,t);o=vec4(s.rgb*c.rgb,s.a)*c.a;if(a>.5)o.a=0.;}');
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
  batch.vao = gl.createVertexArray(); gl.bindVertexArray(batch.vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); batch.buf = gl.createBuffer(); inst = new Float32Array(MAX * STRIDE); gl.bindBuffer(gl.ARRAY_BUFFER, batch.buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW); [[1, 4, 0], [2, 4, 16], [3, 4, 32], [4, 1, 48]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o); gl.vertexAttribDivisor(i, 1); });
  table = program('layout(location=0) in vec2 q;uniform vec4 r;out vec2 t;void main(){t=q+.5;gl_Position=vec4(q*r.xy+r.zw,0,1);}', `in vec2 t;uniform sampler2D tex;uniform float time,neon;uniform vec2 px;out vec4 o;${NOISE}
void main(){vec3 c=texture(tex,vec2(t.x,1.-t.y)).rgb;float m=smoothstep(.42,.0,t.x)*neon;c*=mix(vec3(1),vec3(.74,.86,.95),m*.75);c=c*1.1+c*c*.18;vec2 e=(gl_FragCoord.xy*px-.5);c*=1.-dot(e,e)*.62;c+=(hash(gl_FragCoord.xy+fract(time))-.5)*.012;o=vec4(c,1);}`);
  table.vao = gl.createVertexArray(); gl.bindVertexArray(table.vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // a ticket: a sheet of paper that curls, tips towards the pointer and carries foil that can be scratched away
  const GX = 28, GY = 20, v = [], ix = []; for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) v.push(i / GX, j / GY); for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i; ix.push(a, a + 1, a + GX + 1, a + 1, a + GX + 2, a + GX + 1); }
  ticket = program(`layout(location=0) in vec2 q;uniform vec4 view,at;uniform vec2 size,tilt;uniform float curl,squash,seed;out vec2 t;out vec3 n;out vec2 w;
float hgt(vec2 p){vec2 e=p*2.-1.;return curl*(.55*e.x*e.x*e.x*e.x+.35*pow(abs(e.x*e.y),3.)*sign(e.x+.2)+.12*sin(p.x*5.+seed)*sin(p.y*4.+seed*1.7)+.18*e.y*e.y);}
void main(){t=q;vec2 e=vec2(.02,0);float h=hgt(q);n=normalize(vec3((hgt(q-e.xy)-hgt(q+e.xy))/(.04*size.x)*26.,(hgt(q-e.yx)-hgt(q+e.yx))/(.04*size.y)*26.,1.));vec3 p=vec3((q-.5)*size,h*26.);
float a=tilt.x,b=tilt.y;p=vec3(p.x*cos(a)+p.z*sin(a),p.y,-p.x*sin(a)+p.z*cos(a));n=vec3(n.x*cos(a)+n.z*sin(a),n.y,-n.x*sin(a)+n.z*cos(a));p=vec3(p.x,p.y*cos(b)-p.z*sin(b),p.y*sin(b)+p.z*cos(b));n=vec3(n.x,n.y*cos(b)-n.z*sin(b),n.y*sin(b)+n.z*cos(b));
float f=1./(1.-p.z/1500.);p.xy*=f*at.z;float s=sin(at.w),c=cos(at.w);p.xy=vec2(p.x*c-p.y*s,(p.x*s+p.y*c)*squash);w=at.xy+p.xy;gl_Position=vec4(w*view.xy+view.zw,0,1);}`,
  `in vec2 t;in vec3 n;in vec2 w;uniform sampler2D art,foil,shine,mask;uniform vec2 size,look;uniform vec3 lamp;uniform float time,holo,flash,fade,metal,grime,crisp;out vec4 o;${NOISE}
float left(vec2 p){return texture(mask,p).r;}
float solid(vec2 p){vec2 g=p*size;float m=left(p)+(fbm(g*.42)-.5)*.34+(noise(g*1.7)-.5)*.2*crisp;return smoothstep(.40,.40+.13*max(.35,1.-crisp*.6),m);}
vec3 rainbow(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}
void main(){vec4 a=texture(art,t);if(a.a<.02)discard;vec3 c=a.rgb/a.a;vec4 s=texture(shine,t);vec2 g=t*size;vec2 px=1./size;
vec3 N=normalize(n);float hx=texture(shine,t+vec2(px.x,0)).b-texture(shine,t-vec2(px.x,0)).b,hy=texture(shine,t+vec2(0,px.y)).b-texture(shine,t-vec2(0,px.y)).b;N=normalize(N+vec3(-hx,-hy,0)*.55);
vec3 L=normalize(vec3(lamp.xy-w,lamp.z)),V=normalize(vec3(look*.9,1.)),H=normalize(L+V);float d=.80+.26*max(dot(N,L),0.);
vec3 lit=c*d;lit*=1.+(noise(g*2.3)-.5)*.045;
// gloss varnish
float sp=pow(max(dot(N,H),0.),60.);lit+=vec3(1.,.93,.82)*sp*s.g*.5;
// rainbow foil: each kind breaks light up in its own way
if(s.r>.01){float ph,sparkle=0.;if(holo<1.5){vec2 q=t-.5;ph=atan(q.y,q.x*size.x/size.y)*1.6+length(q)*3.;}else if(holo<2.5){vec2 q=g/26.,id=floor(q);float best=9.,ang=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 k=id+vec2(i,j),r=k+vec2(hash(k),hash(k+9.1));float e=dot(r-q,r-q);if(e<best){best=e;ang=hash(k+3.3);}}ph=ang*3.+(q.x*cos(ang*6.28)+q.y*sin(ang*6.28))*.14;sparkle=ang;}else ph=(g.x+g.y)*.012+sin(g.y*.05)*.3;
float tilt=dot(N.xy+look*1.5,vec2(1.3,.9));vec3 rb=rainbow(ph+tilt*2.2+time*.012);float band=.5+.5*sin((ph+tilt*2.)*6.28+sparkle*20.);lit=mix(lit,lit*(.72+.75*rb)+rb*(.10+.34*pow(band,4.)),s.r*.72);
float gl=hash(floor(g*1.15));lit+=vec3(1.)*step(.985,gl)*pow(.5+.5*sin(gl*900.+tilt*40.+time*.6),12.)*s.r*.9;}
// the scratch-off layer on top
vec4 f=texture(foil,t);if(f.a>.003){float here=solid(t);vec2 lt=normalize(lamp.xy-w)*px*2.6;float over=solid(t+lt)*texture(foil,t+lt).a;float m=left(t);
lit*=1.-.42*over*(1.-here);
// a dusty film where the coin has only half done its job
float film=smoothstep(.06,.42,m)*(1.-here)*(.35+.65*noise(g*vec2(.9,.5)));lit=mix(lit,f.rgb/max(f.a,.01)*.92,film*.55*(1.-grime*.3));
vec3 fc=f.rgb/f.a;vec2 e=px*1.3;float gx=solid(t+vec2(e.x,0))-solid(t-vec2(e.x,0)),gy=solid(t+vec2(0,e.y))-solid(t-vec2(0,e.y));vec3 M=normalize(vec3(-gx*1.1+N.x,-gy*1.1+N.y,1.));
float grain=noise(vec2(g.x*.35,g.y*3.2))*.5+noise(g*2.7)*.5;float shn=pow(max(dot(normalize(M+vec3((grain-.5)*.22,(grain-.5)*.12,0.)),H),0.),18.);vec3 top=fc*(.70+.26*max(dot(M,L),0.))*(.92+grain*.16)+vec3(1.,.96,.9)*shn*.42*(1.-grime);top+=rainbow(g.x*.004+g.y*.003+dot(look,vec2(1.5,1.)))*.05*(1.-grime);
float gk=hash(floor(g*1.4)+4.);top+=step(.975,gk)*pow(.5+.5*sin(gk*700.+dot(look,vec2(50.,30.))+time*.5),10.)*.5*(1.-grime);lit=mix(lit,top,here*min(1.,f.a*1.02));}
if(metal>0.){float r=pow(max(dot(normalize(N+vec3((c.rg-.5)*.3,0.)),H),0.),22.);lit+=c*r*.7*metal;}
lit+=vec3(1.,.95,.8)*flash*(.35+.65*smoothstep(.12,.0,abs(fract((t.x+t.y*.35)*.6-time*1.1)-.5)));o=vec4(lit*a.a,a.a)*fade;}`);
  ticket.vao = gl.createVertexArray(); gl.bindVertexArray(ticket.vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); ticket.n = ix.length; gl.bindVertexArray(null);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost.now = true; });
  return { table: texture(art.table), things: texture(art.things, { mip: true }), bits: bits() };
}
/** Camera: `s` device pixels for one game unit, with game point (0, 0) at (ox, oy) in device pixels. */
export function camera(v) { view = v; gl.viewport(0, 0, v.w, v.h); }
const mat = () => [2 * view.s / view.w, -2 * view.s / view.h, 2 * view.ox / view.w - 1, 1 - 2 * view.oy / view.h];
export function drawTable(tex, time, neon, wide) { const s = Math.max(view.s * wide / 100 * 100, view.w / 1920 , view.h / 1200), w = 1920 * s, h = 1200 * s; gl.useProgram(table.p); gl.bindVertexArray(table.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform4f(table.u.r, 2 * w / view.w, 2 * h / view.h, clamp(2 * view.ox / view.w - 1, w / view.w - 1), clamp(1 - 2 * view.oy / view.h, h / view.h - 1)); gl.uniform1f(table.u.time, time); gl.uniform1f(table.u.neon, neon); gl.uniform2f(table.u.px, 1 / view.w, 1 / view.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
const clamp = (v, m) => Math.max(-m, Math.min(m, v));
/** Queue a quad: centre, size, turn, piece of the sheet, tint, strength. Negative strength adds light. */
export function quad(tex, x, y, w, h, rot, u0, v0, u1, v1, r = 1, g = 1, b = 1, a = 1) { if (sheet !== tex || count >= MAX) flush(); sheet = tex; const o = count++ * STRIDE; inst[o] = x; inst[o + 1] = y; inst[o + 2] = w; inst[o + 3] = h; inst[o + 4] = u0; inst[o + 5] = v0; inst[o + 6] = u1; inst[o + 7] = v1; inst[o + 8] = r; inst[o + 9] = g; inst[o + 10] = b; inst[o + 11] = a; inst[o + 12] = rot; }
export function flush() { if (!count) return; gl.useProgram(batch.p); gl.uniform4f(batch.u.view, ...mat()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sheet); gl.bindVertexArray(batch.vao); gl.bindBuffer(gl.ARRAY_BUFFER, batch.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, count * STRIDE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); count = 0; }
/** A picture from the sheet with its foot at (x, y). */
export function thing(tex, name, x, y, { f = 0, s = 1, rot = 0, flip = 1, a = 1, tint = 1 } = {}) { const e = ATLAS[name], [px, py] = e.at[f % e.at.length], k = s / e.k, w = e.w * k, h = e.h * k, dx = (e.w / 2 - e.ax) * k * flip, dy = (e.h / 2 - e.ay) * k, c = Math.cos(rot), q = Math.sin(rot), u0 = px / SIZE[0], u1 = (px + e.w) / SIZE[0], t = Array.isArray(tint) ? tint : [tint, tint, tint]; quad(tex, x + dx * c - dy * q, y + dx * q + dy * c, w, h, rot, flip < 0 ? u1 : u0, py / SIZE[1], flip < 0 ? u0 : u1, (py + e.h) / SIZE[1], t[0], t[1], t[2], a); }
export const bit = (tex, i, x, y, w, h, rot, r, g, b, a) => quad(tex, x, y, w, h, rot, i / 8 + .002, .01, (i + 1) / 8 - .002, .99, r, g, b, a);
/** A soft shadow under something flat. */
export const shadow = (tex, x, y, w, h, rot, a) => bit(tex, BIT.shadow, x, y, w * 1.52, h * 1.52, rot, .05, .01, .04, a);
const none = { x: 0, y: 0 };
export function sheetOfPaper(t, { x, y, s = 1, rot = 0, tilt = none, curl = .5, squash = 1, look = none, lamp = [180, -420, 520], time = 0, holo = 1, flash = 0, fade = 1, metal = 0, grime = 0, crisp = 1, seed = 0 }) {
  flush(); const u = ticket.u; gl.useProgram(ticket.p); gl.bindVertexArray(ticket.vao); gl.uniform4f(u.view, ...mat()); gl.uniform4f(u.at, x, y, s, rot); gl.uniform2f(u.size, t.w, t.h); gl.uniform2f(u.tilt, tilt.x, tilt.y); gl.uniform1f(u.curl, curl); gl.uniform1f(u.squash, squash); gl.uniform1f(u.seed, seed); gl.uniform2f(u.look, look.x, look.y); gl.uniform3f(u.lamp, ...lamp); gl.uniform1f(u.time, time); gl.uniform1f(u.holo, holo); gl.uniform1f(u.flash, flash); gl.uniform1f(u.fade, fade); gl.uniform1f(u.metal, metal); gl.uniform1f(u.grime, grime); gl.uniform1f(u.crisp, crisp);
  [t.art, t.foil, t.shine, t.mask].forEach((q, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, q); }); gl.uniform1i(u.art, 0); gl.uniform1i(u.foil, 1); gl.uniform1i(u.shine, 2); gl.uniform1i(u.mask, 3); gl.drawElements(gl.TRIANGLES, ticket.n, gl.UNSIGNED_SHORT, 0); gl.activeTexture(gl.TEXTURE0);
}

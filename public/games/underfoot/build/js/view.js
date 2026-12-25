// Paints the grid of grains with a shader, rounding the grains into smooth earth, water and light.
import { W, H, SEEN, SOLID } from './world.js';
const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0,1); }`;
const FS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D grid; uniform vec2 cam,res; uniform float px,time,sun,wet; uniform vec4 season; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
// out-of-focus grass far behind, in three depths
float blades(vec2 p,float sz,float soft,float sd){ float a=0.; for(int k=-1;k<=1;k++){ float c=floor(p.x/sz)+float(k),r=h(vec2(c,sd)),t=h(vec2(c,sd+7.));
  float top=60.-r*75.,v=clamp((p.y-top)/95.,0.,1.),x=(c+.5+(t-.5)*.8)*sz+(r-.5)*sz*1.6*(1.-v)*(1.-v)+sin(time*.6+c)*1.2*(1.-v);
  a=max(a,(1.-smoothstep(sz*.20*sqrt(v),sz*.20*sqrt(v)+soft,abs(p.x-x)))*smoothstep(0.,.12,v)); } return a; }
void main(){
  vec2 p=cam+vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/px;
  vec2 q=p+(vec2(n(p*.73),n(p*.73+50.))-.5)*1.1+(vec2(n(p*2.7+9.),n(p*2.7+70.))-.5)*.22;
  vec2 c=floor(q),f=q-c; vec3 wx=vec3(.5*(1.-f.x)*(1.-f.x),.5+f.x*(1.-f.x),.5*f.x*f.x),wy=vec3(.5*(1.-f.y)*(1.-f.y),.5+f.y*(1.-f.y),.5*f.y*f.y);
  float w[11]; for(int k=0;k<11;k++) w[k]=0.;
  float moist=0.,tone=0.,ws=1e-4,li=0.,wa=1e-4; vec2 g=vec2(0);
  for(int y=0;y<3;y++) for(int x=0;x<3;x++){
    ivec2 t=clamp(ivec2(c)+ivec2(x-1,y-1),ivec2(0),ivec2(${W - 1},${H - 1})); vec4 s=texelFetch(grid,t,0); int m=int(s.r*255.+.5); float a=wx[x]*wy[y]; w[m]+=a;
    if(m>0&&m<7){ moist+=s.g*a; tone+=s.b*a; ws+=a; g+=a*vec2(x-1,y-1); } else { li+=s.a*a; wa+=a; } }
  moist/=ws; tone/=ws; li/=wa; if(wa<.01) li=0.;
  int m=0; float solid=w[1]+w[2]+w[3]+w[4]+w[5]+w[6],b=0.;
  if(solid>.5){ for(int k=1;k<7;k++) if(w[k]>b){b=w[k];m=k;} } else { for(int k=7;k<11;k++) if(w[k]>.3&&w[k]>b){b=w[k];m=k;} }
  float dawn=smoothstep(.0,.35,sun)*(1.-smoothstep(.35,.8,sun)),up=clamp(1.-p.y/150.,0.,1.);
  vec3 day=mix(vec3(.80,.89,.78),vec3(.42,.69,.80),up),night=mix(vec3(.24,.36,.46),vec3(.10,.17,.31),up),sky=mix(night,day,smoothstep(0.,.7,sun));
  sky=mix(sky,mix(vec3(.98,.70,.45),vec3(.62,.55,.68),up),dawn*.6); sky=mix(sky,vec3(dot(sky,vec3(.33)))*vec3(.86,.93,.97),wet*.65);
  vec3 leaf=vec3(.42,.62,.26)*season.x+vec3(.36,.56,.22)*season.y+vec3(.76,.52,.20)*season.z+vec3(.72,.78,.80)*season.w; leaf*=mix(.30,1.,sun);
  vec2 bp=p-cam*.55; sky=mix(sky,leaf,blades(bp,46.,14.,1.)*.28); bp=p-cam*.35; sky=mix(sky,leaf*.86,blades(bp,30.,6.,5.)*.36); bp=p-cam*.18; sky=mix(sky,leaf*.72,blades(bp,58.,4.5,9.)*.42);
  vec2 sp=(p-cam*.9)*.22,st=floor(sp); sky+=step(.965,h(st))*(1.-smoothstep(.03,.10,length(fract(sp)-.3-.4*vec2(h(st+3.),h(st+8.)))))*(1.-smoothstep(0.,.25,sun))*(1.-wet)*.8*(1.-smoothstep(60.,100.,p.y));
  // the back wall of the nest: pale, so ants read clearly against it
  vec3 wall=vec3(.80,.63,.43)*(.86+.14*n(p*.5)+.08*n(p*3.)); wall*=1.-.55*smoothstep(0.,.5,solid);
  vec3 air=mix(wall,sky,smoothstep(.62,.97,li)); vec3 col=air;
  vec2 e=p;
  if(m>0&&m<7){
    float gr=n(e*2.1)*.5+n(e*5.3)*.5; vec3 s;
    if(m==1||m==2){ s=mix(vec3(.20,.12,.085),vec3(.56,.33,.19),tone); s=mix(s,vec3(.42,.27,.20),.25*n(e*.16)); if(m==2) s=s*1.18+.02;
      vec2 k=floor(e/5.),u=fract(e/5.)-.5-(vec2(h(k),h(k+9.))-.5)*.5; float r=h(k+3.)*.24-.09; float d=length(u*vec2(1.,1.3))-r; if(m==1&&r>.03) s=mix(s,vec3(.60,.50,.41)*(.75+.5*h(k+5.))-u.y*.6,1.-smoothstep(-.02,.03,d)); }
    else if(m==3) s=mix(vec3(.80,.62,.34),vec3(.93,.79,.50),tone*.6+h(floor(e*3.))*.4);
    else if(m==4) s=mix(vec3(.52,.27,.20),vec3(.72,.42,.31),tone)*(.92+.12*sin(e.y*1.4+n(e*.3)*6.));
    else if(m==6){ vec2 k=floor(e/1.7),u=fract(e/1.7)-.5; float r=1.,id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 z=vec2(x,y),v=z+(vec2(h(k+z),h(k+z+31.))-.5)*.7-u; float d=length(v*vec2(1.,1.25)); if(d<r){ r=d; id=h(k+z+77.); } } // pebbles packed in earth
      s=mix(mix(vec3(.50,.48,.44),vec3(.74,.68,.58),id),vec3(.27,.18,.13),smoothstep(.34,.56,r)); }
    else { float v=n(e*.33)*.6+n(e*1.1)*.4; s=mix(vec3(.30,.34,.37),vec3(.58,.61,.60),v); s*=.88+.2*smoothstep(.0,.08,abs(n(e*.21+7.)-.5)); }
    s*=.82+.3*gr; s*=mix(1.12,.62,smoothstep(.2,.95,moist)*(m==5?.3:1.));
    float edge=smoothstep(1.,.55,solid); s*=1.+edge*clamp(g.y*1.6,-.4,.75)*(.3+.7*max(sun,.35));
    // turf on the open surface
    float turf=edge*smoothstep(.75,1.,li)*step(.05,g.y); if(m==1) s=mix(s,leaf*(.7+.6*gr)*mix(.8,1.,sun),turf*.75*(1.-season.w*.4));
    s*=mix(vec3(1),vec3(.74,.75,.80),smoothstep(140.,560.,p.y))*mix(.80,1.,sun); col=s; // cooler and darker with depth
  } else if(m==7){ float top=1.-smoothstep(.5,.95,w[7]+solid); vec3 s=mix(vec3(.12,.40,.47),vec3(.25,.60,.62),.5+.5*n(p*.35+vec2(time*.25,-time*.1))); col=mix(air,s*mix(.55,1.,max(sun,.4)),.80)+top*.28*max(sun,.3); }
  else if(m==8) col=mix(vec3(.80,.87,.93),vec3(1.),n(p*2.))*mix(.62,1.,sun);
  else if(m==9) col=mix(vec3(.85,.52,.12),vec3(1.,.78,.32),smoothstep(.3,.8,w[9]))*mix(.8,1.,sun);
  else if(m==10) col=mix(vec3(.88,.80,.86),vec3(1.),step(.5,h(floor(p*4.))));
  o=vec4(col,1);
}`;

export class View {
  constructor(canvas) {
    this.cv = canvas; const g = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false }); if (!g) throw new Error('webgl2');
    this.data = new Uint8Array(W * H * 4); this.light = new Uint8Array(W * H); this.n = 0; this.setup();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => this.setup());
  }
  setup() {
    const g = this.gl, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); }
    g.linkProgram(p); g.useProgram(p); this.u = {}; for (const k of ['grid', 'cam', 'res', 'px', 'time', 'sun', 'wet', 'season']) this.u[k] = g.getUniformLocation(p, k);
    [[0, g.RGBA8, g.RGBA, W, H]].forEach(([n, i, f, w, h]) => { g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, i, w, h, 0, f, g.UNSIGNED_BYTE, null); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.NEAREST); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); });
    g.uniform1i(this.u.grid, 0);
  }
  spreadLight(w) { // daylight leaks a little way into every opening
    const L = this.light, { mat, ground, plan } = w, low = Math.min(H, Math.max(...ground) + 26); // it never gets further than this
    for (let x = 0; x < W; x++) { const g = ground[x]; for (let y = 0, i = x; y < low; y++, i += W) L[i] = y < g && !plan[i] ? 255 : 0; } // tunnels up through the hill are inside the nest
    for (let i = W; i < (low - 1) * W; i++) if (!SOLID[mat[i]]) { const v = Math.max(L[i - 1], L[i - W], L[i - W - 1], L[i - W + 1]) - 13; if (v > L[i]) L[i] = v; }
    for (let i = (low - 1) * W - 1; i > W; i--) if (!SOLID[mat[i]]) { const v = Math.max(L[i + 1], L[i + W], L[i + W + 1], L[i + W - 1]) - 13; if (v > L[i]) L[i] = v; }
  }
  draw(w, cam, px, t, wet) {
    const g = this.gl, d = this.data, { mat, moist, tone } = w; if (g.isContextLost()) return;
    if (this.n++ % 3 === 0) this.spreadLight(w); const L = this.light, y0 = Math.max(0, (cam.y | 0) - 4), y1 = Math.min(H, Math.ceil(cam.y + this.cv.height / px) + 4); // only the rows on screen
    for (let i = y0 * W, j = 0; i < y1 * W; i++, j += 4) { d[j] = mat[i]; d[j + 1] = moist[i]; d[j + 2] = tone[i]; d[j + 3] = L[i]; }
    g.viewport(0, 0, this.cv.width, this.cv.height);
    g.activeTexture(g.TEXTURE0); g.texSubImage2D(g.TEXTURE_2D, 0, 0, y0, W, y1 - y0, g.RGBA, g.UNSIGNED_BYTE, d);
    const u = this.u; g.uniform2f(u.cam, cam.x, cam.y); g.uniform2f(u.res, this.cv.width, this.cv.height); g.uniform1f(u.px, px); g.uniform1f(u.time, t); g.uniform1f(u.sun, w.sun); g.uniform1f(u.wet, wet);
    const s = (w.time / 180) % 4, k = [0, 0, 0, 0], a = s | 0, f = Math.max(0, (s % 1) * 6 - 5); k[a] = 1 - f; k[(a + 1) % 4] += f; g.uniform4fv(u.season, k);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
}

// Draws the land. One fixed camera, painted pictures for everything that stands, real geometry for the ground.
import { SPRITES, PPU, SHADOW_PPU, SIZE, SHADOW_SIZE, LAYERS } from './sprites.js';

export const SIN = Math.sin(42 * Math.PI / 180), COS = Math.cos(42 * Math.PI / 180), Q = Math.SQRT1_2, LEVEL = .62;
export const BED_DROP = .36, WATER_DROP = .13, PAD = 4;
/** Where a point in the land falls on the picture, in units. */
export const project = (x, y, z = 0) => [(x - y) * Q, (x + y) * Q * SIN - z * COS];
export const unproject = (sx, sy, z = 0) => { const a = sx / Q, b = (sy + z * COS) / (Q * SIN); return [(a + b) / 2, (b - a) / 2]; };
export const warp = (x, y) => [x + .10 * Math.sin(y * 2.3 + 1.3 * Math.sin(x * 1.1)) + .045 * Math.sin(y * 5.3 + x * 1.7), y + .10 * Math.sin(x * 2.1 + 1.3 * Math.sin(y * 1.3)) + .045 * Math.sin(x * 5.9 + y * 1.9)];

const COMMON = `#version 300 es
precision highp float; precision highp sampler2DArray;
const float SIN=${SIN.toFixed(6)},COS=${COS.toFixed(6)},Q=.70710678,LEVEL=${LEVEL};
uniform vec4 uCam; uniform float uTime,uN; uniform vec3 uLight; uniform float uSat; uniform sampler2D uNoise;
vec4 project(vec3 p){vec2 s=vec2((p.x-p.y)*Q,(p.x+p.y)*Q*SIN-p.z*COS);float d=(p.x+p.y)*Q*COS+p.z*SIN;return vec4((s.x-uCam.x)*uCam.z,-(s.y-uCam.y)*uCam.w,1.-(d+6.)/64.*2.,1.);}
float n1(vec2 p){return texture(uNoise,p/256.).r;} vec2 n2(vec2 p){return texture(uNoise,p/256.).gb;}
float fbm(vec2 p){return n1(p)*.53+n1(p*2.1+7.)*.29+n1(p*4.3+31.)*.18;}
float cloud(vec2 p){return smoothstep(.52,.74,fbm(p*.11+vec2(uTime*.018,-uTime*.009)));}
vec3 grade(vec3 c){float l=dot(c,vec3(.3,.59,.11));return max(vec3(0.),mix(vec3(l),c,uSat))*uLight;}
`;
const PAPER = `
uniform vec2 uView; uniform float uDpr;
vec3 paper(vec2 f){vec2 px=vec2(f.x,uView.y-f.y);vec2 s=(px/uView-.5)*2.*vec2(1./uCam.z,1./uCam.w)+uCam.xy;vec2 w=vec2(s.x/Q+s.y/(Q*SIN),s.y/(Q*SIN)-s.x/Q)*.5;
 vec3 c=mix(vec3(.945,.902,.812),vec3(.905,.846,.738),fbm(px/uDpr*.012));c*=.972+.05*n1(px/uDpr*.9)*n1(px/uDpr*.33+9.)*2.;
 float h=fbm(w*.16+40.)*9.,e=abs(fract(h)-.5)/max(fwidth(h),1e-4);c=mix(c,vec3(.72,.60,.46),.30*(1.-smoothstep(.5,1.5,e/uDpr))*step(fwidth(h),.4));return c*mix(vec3(1.),uLight,.75);}
`;
const STATE = `
uniform sampler2D uState,uInfo; uniform sampler2DArray uGround,uCliff; uniform sampler2D uShade; uniform float uOver; uniform vec3 uTint,uGlow;
ivec2 lim(ivec2 t){return clamp(t,ivec2(0),ivec2(int(uN)-1));}
vec4 st(ivec2 t){return texelFetch(uState,lim(t),0);} vec4 inf(ivec2 t){return texelFetch(uInfo,lim(t),0);}
float kindOf(ivec2 t){return floor(st(t).a*255./64.+.5);}
float zOf(ivec2 t){return floor(inf(t).r*255.+.5)*LEVEL-(kindOf(t)==1.?${BED_DROP}:0.);}
`;
const GROUND_VS = COMMON + `
layout(location=0)in vec3 aPos;layout(location=1)in vec4 aUV;layout(location=2)in vec3 aTile;out vec4 vUV;out vec3 vPos;flat out vec3 vTile;
void main(){vUV=aUV;vTile=aTile;vPos=aPos;gl_Position=project(aPos);}`;
const GROUND_FS = COMMON + PAPER + STATE + `
in vec4 vUV;in vec3 vPos;flat in vec3 vTile;out vec4 o;
float W[9];
void add(ivec2 t,float w,vec2 p,float grain){vec4 s=st(t);int now=int(s.r*255.+.5),was=int(s.g*255.+.5);float g=s.b;vec2 c=vec2(t)+.5;
 float a=now==was?1.:smoothstep(0.,.22,g*1.75-length(p-c)*.8-grain*.55);W[now]+=w*a;W[was]+=w*(1.-a);}
vec3 lay(int k,vec2 p){vec3 c=texture(uGround,vec3(p/8.,float(k))).rgb;if(k==2||k==3||k==4||k==6)c*=uTint;return c;}
void main(){
 vec2 p=vUV.xy;ivec2 me=ivec2(vTile.xy);float kind=vTile.z;vec3 col;float edge;vec2 q=p;
 if(kind<1.5){
  float z=zOf(me);vec2 wob=(n2(p*3.1)-.5)*.42+(n2(p*11.)-.5)*.17;vec2 g=p+wob-.5;ivec2 b=ivec2(floor(g));vec2 f=fract(g);f=f*f*(3.-2.*f);float grain=n1(p*13.+3.);
  for(int i=0;i<9;i++)W[i]=0.;
  for(int i=0;i<4;i++){ivec2 d=ivec2(i&1,i>>1),t=b+d;if(kindOf(t)!=kindOf(me)||zOf(t)!=z)t=me;t=lim(t);float w=(d.x==1?f.x:1.-f.x)*(d.y==1?f.y:1.-f.y);add(t,w,clamp(p,vec2(0.),vec2(uN)),grain);}
  int a=0,c=0;float x=-1.,y=-1.;for(int i=0;i<9;i++){if(W[i]>x){y=x;c=a;x=W[i];a=i;}else if(W[i]>y){y=W[i];c=i;}}
  col=lay(a,p);if(y>.02){float m=smoothstep(-.16,.16,x-y+(grain-.5)*.22);col=mix(lay(c,p),col,m);float rim=1.-abs(m*2.-1.);col*=1.-.16*rim;}
  float big=fbm(p*.35+5.);col*=.86+.30*big;col=mix(col,col*vec3(1.09,1.03,.86),smoothstep(.45,.7,fbm(p*.22+50.)));
  if(kind>.5){col=mix(col,vec3(.21,.24,.25),inf(me).g*.55);}
  // dark at the foot of a cliff, a worn lip along the top of one
  float ao=0.,lip=0.;vec2 l=p-vec2(me);if(p.x>0.&&p.y>0.&&p.x<uN&&p.y<uN){
   for(int i=0;i<4;i++){ivec2 d=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);float dz=zOf(me+d)-z,e=i==0?1.-l.x:i==1?l.x:i==2?1.-l.y:l.y;if(dz>.05)ao=max(ao,exp(-e/.17)*min(1.,dz*1.7));if(dz<-.05)lip=max(lip,exp(-pow((e+(grain-.5)*.05)/.055,2.)));}}
  col*=1.-.55*ao;col=mix(col,vec3(.20,.13,.10)+.1*grain,lip*.62);
  // shade thrown by higher ground, found by walking towards the sun
  float sh=0.;for(int k=1;k<14;k++){float d=float(k)*.125;vec2 t=p+wob*.35+vec2(-.8917,.4526)*d;float need=z+d*1.0355,h=zOf(ivec2(floor(t)));sh=max(sh,smoothstep(-.02,.24,h-need));}
  sh=max(sh*.95,texture(uShade,gl_FragCoord.xy/uView).r);col*=mix(vec3(1.),vec3(.47,.50,.66),sh);
  if(uOver>0.){vec4 i=inf(me);float on=i.b,re=i.a;vec2 e2=min(l,1.-l);float line=0.,ln2=0.;
   for(int k=0;k<4;k++){ivec2 d=k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1);float e=k==0?1.-l.x:k==1?l.x:k==2?1.-l.y:l.y;vec4 j=inf(me+d);if(j.b<on-.3)line=max(line,1.-smoothstep(.05,.09,e));if(j.a<re-.3)ln2=max(ln2,1.-smoothstep(.03,.06,e));}
   float dash=step(.5,fract((p.x-p.y)*2.+(p.x+p.y)*2.-uTime*.6));
   col=mix(col,uGlow,on*uOver*(.30+.07*sin(uTime*4.+(p.x+p.y))));col=mix(col,uGlow*1.25+.1,line*uOver*.9);col=mix(col,vec3(1.,.97,.86),ln2*dash*uOver*.85*step(on,.3)+ln2*dash*uOver*.4);}
  col*=1.-.17*cloud(p);
 }else{
  int side=int(kind)-2;q=side==0?vec2(vPos.x,vUV.x):vec2(vUV.x,vPos.y);float al=side==0?-vUV.x:vUV.x,top=vUV.z,low=vUV.w,gr=n1(vec2(al*9.,top*6.));
  col=texture(uCliff,vec3(al/8.,-vPos.z/${(LEVEL * 2).toFixed(3)},float(side))).rgb;col=mix(col,col*vec3(1.12,1.0,.88),.5);
  float live=st(me).r*255.;bool green=live>1.5&&live<4.5||live>5.5&&live<6.5;
  col=mix(col,vec3(.24,.155,.115)*(.8+.5*gr),smoothstep(.15,.02,top+(gr-.5)*.09));if(green)col=mix(col,vec3(.30,.40,.17)*uTint*(.6+.7*gr)*(side==0?.72:1.),smoothstep(.26,.0,top+(n1(vec2(al*5.,2.))-.5)*.36)*.8);
  col*=mix(.50,1.,smoothstep(-.02,.34,low));col*=1.-.14*cloud(q);
 }
 col=grade(col);
 float m=min(min(q.x,q.y),min(uN-q.x,uN-q.y)),t=m+(fbm(q*1.05)-.5)*3.1+(n1(q*6.)-.5)*.5,a=smoothstep(-1.75,-1.05,t);if(a<.004)discard;
 col*=1.-.26*(1.-abs(smoothstep(-1.75,-.75,t)*2.-1.));o=vec4(mix(paper(gl_FragCoord.xy),col,a),1.);
}`;
const WATER_FS = COMMON + PAPER + STATE + `
uniform sampler2D uFlow;in vec4 vUV;in vec3 vPos;flat in vec3 vTile;out vec4 o;
float cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 r=g+.5+.42*sin(uTime*.7+6.28*texture(uNoise,(i+g+.5)/256.).rg)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void main(){
 vec2 p=vUV.xy;ivec2 me=ivec2(vTile.xy);float wet=inf(me).g;vec3 col;float al=1.;vec2 q=p;
 if(vTile.z<1.5){
  vec2 w=(n2(p*2.7+uTime*.05)-.5)*.35,g=p+w-.5;ivec2 b=ivec2(floor(g));vec2 f=fract(g);float bed=0.,full=0.;for(int i=0;i<4;i++){ivec2 d=ivec2(i&1,i>>1);float k=(d.x==1?f.x:1.-f.x)*(d.y==1?f.y:1.-f.y);float is=kindOf(b+d)==1.?1.:0.;bed+=k*is;full+=k*(is>0.?inf(b+d).g:wet);}
  float mid=smoothstep(.5,1.,bed);vec2 fl=(texture(uFlow,clamp(p/uN,0.,1.)).rg*2.-1.);float sp=length(fl);
  float t0=fract(uTime*.22),t1=fract(uTime*.22+.5),k=abs(t0*2.-1.);vec2 sq=vec2(dot(p,fl/max(sp,.05)),dot(p,vec2(-fl.y,fl.x)/max(sp,.05)));
  float s=mix(n1((p-fl*t0*2.2)*4.6),n1((p-fl*t1*2.2)*4.6+17.),k),c=cell(p*2.7-fl*uTime*.7+w*2.2);
  col=mix(vec3(.40,.70,.66),vec3(.17,.48,.55),mid);col=mix(col,col*1.35+.03,smoothstep(.55,.8,s)*.5);
  float net=(1.-smoothstep(.0,.10,c))*smoothstep(.42,.66,fbm(p*.9+uTime*.05));col+=vec3(.45,.60,.56)*net*.20;
  float shore=1.-smoothstep(.50,.62+.05*sin(uTime*1.4+n1(p*2.)*9.),bed);col=mix(col,vec3(.86,.95,.92),shore*.62*smoothstep(.35,.6,n1(p*9.+uTime*.3)));
  col*=.84+.34*fbm(p*.33+11.);col=mix(col,vec3(.36,.60,.50),.22*smoothstep(.42,.70,fbm(p*.21+70.)));float gl=smoothstep(.90,1.0,n1(p*vec2(5.,5.)+vec2(uTime*.35,-uTime*.21))*.6+n1(p*13.-uTime*.4)*.5);col+=vec3(1.,.97,.85)*gl*.42;
  float z=zOf(me)+${(BED_DROP - WATER_DROP).toFixed(3)},sh=0.;vec2 lap=w*.55+(n2(p*5.3-uTime*.12)-.5)*.10;for(int i=1;i<13;i++){float d=float(i)*.11;vec2 t=p+lap+vec2(-.8917,.4526)*d;sh=max(sh,smoothstep(-.04,.30,zOf(ivec2(floor(t)))-z-d*1.0355));}
  sh=max(sh*.62,texture(uShade,gl_FragCoord.xy/uView).r*.7);col*=mix(vec3(1.),vec3(.52,.58,.74),sh);al=mix(.80,.95,mid)*smoothstep(.15,.75,full);col*=1.-.15*cloud(p);
  if(uOver>0.){float on=inf(me).b;col=mix(col,uGlow,on*uOver*.45);}
 }else{ // falling water
  int side=int(vTile.z)-2;float u=vUV.x,v=vUV.z;q=side==0?vec2(vPos.x,u):vec2(u,vPos.y);float s=n1(vec2(u*11.,v*2.2-uTime*3.2))*.6+n1(vec2(u*27.,v*4.-uTime*5.))*.4;
  col=mix(vec3(.23,.55,.62),vec3(.93,.98,.97),smoothstep(.38,.66,s+.25*smoothstep(.35,.0,vUV.w)));if(side==0)col*=.86;al=.94*smoothstep(.3,.8,wet);
 }
 col=grade(col);float m=min(min(q.x,q.y),min(uN-q.x,uN-q.y)),t=m+(fbm(q*1.05)-.5)*3.1+(n1(q*6.)-.5)*.5;al*=smoothstep(-1.7,-1.0,t);o=vec4(col*al,al);
}`;
const SPRITE_VS = COMMON + `
layout(location=0)in vec3 aPos;layout(location=1)in vec4 aBox;layout(location=2)in vec4 aUV;layout(location=3)in vec4 aAnim;layout(location=4)in vec4 aLife;
out vec2 vUV;out vec4 vTint;uniform float uGhost;
void main(){int row=gl_VertexID>>1;float sx=float(gl_VertexID&1),age=uTime-aLife.x,s=age<=0.?0.:1.-exp(-5.5*age)*cos(8.*age);s*=1.-smoothstep(0.,.4,uTime-aLife.y);s*=aLife.z;
 float up=row==0?aBox.z:0.,down=row==2?aBox.w:0.,x=mix(-aBox.x,aBox.y,sx);x+=sin(uTime*1.25+aPos.x*.8+aPos.y*.5+sin(uTime*.4+aPos.y*.3))*aAnim.w*up*step(.5,float(row==0));
 vec3 p=aPos+vec3(Q,-Q,0.)*x*s+vec3(0.,0.,up/COS*s)+vec3(Q,Q,0.)*down/SIN*s;gl_Position=project(p);gl_Position.z-=.0125;
 float fr=floor(mod(uTime*aAnim.y+aAnim.z,max(aAnim.x,1.)));float v=row==0?0.:row==1?aBox.z/(aBox.z+aBox.w):1.;vUV=vec2(aUV.x+(fr+sx)*aUV.z,aUV.y+v*aUV.w);
 float c=1.-.17*cloud(aPos.xy);vTint=vec4(vec3(aLife.w*c),s>.001?1.:0.);}`;
const SPRITE_FS = COMMON + `
uniform sampler2D uAtlas;uniform vec4 uWash;in vec2 vUV;in vec4 vTint;out vec4 o;
void main(){vec4 c=texture(uAtlas,vUV);if(c.a<.01)discard;vec3 k=mix(grade(c.rgb*vTint.rgb),uWash.rgb,uWash.a);float a=c.a*vTint.a*uCamA();o=vec4(k*a,a);}`.replace('*uCamA()', '*uAlpha').replace('uniform vec4 uWash;', 'uniform vec4 uWash;uniform float uAlpha;');
const SHADE_VS = COMMON + `
layout(location=0)in vec3 aPos;layout(location=1)in vec4 aBox;layout(location=2)in vec4 aUV;layout(location=4)in vec4 aLife;out vec2 vUV;out vec3 vSoft;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vSoft=vec3(c*2.-1.,step(aUV.z,0.));float s=clamp((uTime-aLife.x)*2.2,0.,1.)*(1.-smoothstep(0.,.4,uTime-aLife.y))*aLife.z;vec4 p=project(aPos);p.x+=mix(-aBox.x,aBox.y,c.x)*s*uCam.z;p.y+=mix(aBox.z,-aBox.w,c.y)*s*uCam.w;p.z=0.;gl_Position=p;vUV=aUV.xy+c*aUV.zw;}`;
const SHADE_FS = `#version 300 es
precision mediump float;uniform sampler2D uAtlas;in vec2 vUV;in vec3 vSoft;out vec4 o;void main(){o=vec4(vSoft.z>.5?.62*(1.-smoothstep(.25,1.,length(vSoft.xy))):texture(uAtlas,vUV).r);}`;
const PAPER_VS = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,.99999,1.);}`;
const PAPER_FS = COMMON + PAPER + `out vec4 o;void main(){o=vec4(paper(gl_FragCoord.xy),1.);}`;
const CABLE_VS = COMMON + `layout(location=0)in vec4 aPos;out float vS;void main(){gl_Position=project(aPos.xyz);gl_Position.z-=.05;gl_Position.y+=aPos.w*uCam.w*.019;vS=aPos.w;}`;
const CABLE_FS = COMMON + `in float vS;out vec4 o;void main(){o=vec4(grade(mix(vec3(.13,.12,.14),vec3(.46,.42,.40),smoothstep(-.2,1.,vS))),1.);}`;
const DUST_VS = COMMON + `
layout(location=0)in vec4 aPos;layout(location=1)in vec4 aCol;layout(location=2)in vec3 aKind;out vec2 vP;out vec4 vC;flat out float vK;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c;vC=aCol;vK=aKind.x;float a=aKind.y,st=aKind.z;vec4 p=project(aPos.xyz);p.z-=.03;vec2 r=mat2(cos(a),sin(a),-sin(a),cos(a))*(c*vec2(1.,st))*aPos.w;p.xy+=r*uCam.zw;gl_Position=p;}`;
const DUST_FS = COMMON + `
in vec2 vP;in vec4 vC;flat in float vK;out vec4 o;
void main(){float r=length(vP),a;if(vK<.5)a=smoothstep(1.,.2,r);else if(vK<1.5)a=smoothstep(1.,.86,r);else if(vK<2.5){a=smoothstep(1.,.8,length(vP*vec2(1.,1.+.8*vP.x*vP.x)))*1.;}else if(vK<3.5)a=smoothstep(1.,.92,r)*smoothstep(.70,.80,r);else if(vK<4.5){float g=atan(vP.y,vP.x);a=smoothstep(1.,.75,r/(.62+.38*abs(cos(g*2.5))));}else a=smoothstep(1.,.0,r)*smoothstep(1.,.0,r);
 a*=vC.a;vec3 c=vK>4.5?vC.rgb:grade(vC.rgb);o=vec4(c*a,vK>4.5?0.:a);}`;
const AIR_FS = COMMON + PAPER + `uniform vec4 uMist;uniform float uRain;out vec4 o;
void main(){vec2 px=vec2(gl_FragCoord.x,uView.y-gl_FragCoord.y);vec2 s=(px/uView-.5)*2.*vec2(1./uCam.z,1./uCam.w)+uCam.xy;float m=smoothstep(.35,.85,fbm(s*.42+vec2(uTime*.07,uTime*.02))*.7+fbm(s*1.1-vec2(uTime*.05,0.))*.4)*uMist.a;
 vec3 c=uMist.rgb*m;float a=m;if(uRain>0.){float v=0.;for(int i=0;i<3;i++){float k=1.+float(i)*.55;vec2 q=px/uDpr/vec2(17.,190.)*k;q.x+=q.y*.55;q.y-=uTime*(5.2+float(i));float h=texture(uNoise,(floor(q)+.5)/256.).r;v+=step(.80,h)*smoothstep(.5,.0,abs(fract(q.x)-.5)*7.)*smoothstep(0.,.5,fract(q.y))*smoothstep(1.,.75,fract(q.y))/k;}a=max(a,uRain*.20);c=mix(c,vec3(.30,.38,.48)*a,uRain*.7);c+=vec3(.75,.85,.92)*v*.26*uRain;a+=v*.12*uRain;}
 float d=length((px/uView-.5)*vec2(1.,.9));float vg=smoothstep(.42,.85,d)*.30;o=vec4(mix(c,vec3(.16,.09,.05)*vg,vg*(1.-a)),a+vg*(1.-a));}`;

export const SPRITE_FLOATS = 19, SHADE_FLOATS = 15, DUST_FLOATS = 11;
const box = new Map();
/** Size and place of a picture, in units and in texture coordinates. */
export function picture(name) {
  let b = box.get(name); if (b) return b;
  const s = SPRITES[name]; if (!s) throw new Error(`no picture called ${name}`);
  const [x, y, w, h, fx, fy, n] = s; b = { l: fx / PPU, r: (w - fx) / PPU, u: fy / PPU, d: Math.max(.01, (h - fy) / PPU), u0: x / SIZE[0], v0: y / SIZE[1], du: w / SIZE[0], dv: h / SIZE[1], n, px: [x, y, w, h], shade: null };
  if (s.length > 7) { const [a, c, sw, sh, gx, gy] = s.slice(7); b.shade = { l: gx / SHADOW_PPU, r: (sw - gx) / SHADOW_PPU, u: gy / SHADOW_PPU, d: (sh - gy) / SHADOW_PPU, u0: a / SHADOW_SIZE[0], v0: c / SHADOW_SIZE[1], du: sw / SHADOW_SIZE[0], dv: sh / SHADOW_SIZE[1] }; }
  box.set(name, b); return b;
}
export const hasPicture = (n) => n in SPRITES;

/** Loads a picture, trying a few times more if the connection drops. */
const load = (src, tries = 4) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => tries > 1 ? setTimeout(() => load(src, tries - 1).then(ok, no), (5 - tries) * 500) : no(new Error(`could not load ${src}`)); i.src = src; });

export class View {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This game needs WebGL 2.');
    this.canvas = canvas; this.cam = { x: 0, y: 0, zoom: 60 }; this.light = [1, 1, 1]; this.sat = 1; this.mist = [.9, .92, .9, 0]; this.rain = 0; this.over = 0; this.glow = [.62, .86, .38]; this.tint = [1, 1, 1];
    const make = (vs, fs) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => `${i + 1}: ${l}`).slice(0, 60).join('\n')); gl.attachShader(p, s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.pg = { ground: make(GROUND_VS, GROUND_FS), water: make(GROUND_VS, WATER_FS), sprite: make(SPRITE_VS, SPRITE_FS), shade: make(SHADE_VS, SHADE_FS), paper: make(PAPER_VS, PAPER_FS), cable: make(CABLE_VS, CABLE_FS), dust: make(DUST_VS, DUST_FS), air: make(PAPER_VS, AIR_FS) };
    const noise = new Uint8Array(256 * 256 * 4); let a = 12345; for (let i = 0; i < noise.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; noise[i] = (a >> 16) & 255; }
    this.noise = this.texture(gl.RGBA8, 256, 256, noise, gl.LINEAR, gl.REPEAT);
    this.buf = {}; for (const [n, layout] of Object.entries({ ground: [3, 4, 3], water: [3, 4, 3], sprites: [3, 4, 4, 4, 4], movers: [3, 4, 4, 4, 4], ghost: [3, 4, 4, 4, 4], shades: [3, 4, 4, 0, 4], moving: [3, 4, 4, 0, 4], cables: [4], dust: [4, 4, 3] })) this.buf[n] = this.vao(layout, !['ground', 'water', 'cables'].includes(n));
    this.none = gl.createVertexArray(); this.size = [0, 0];
  }
  texture(fmt, w, h, data, filter, wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt === gl.R8 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, data); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  vao(layout, each) {
    const gl = this.gl, v = gl.createVertexArray(), b = gl.createBuffer(), stride = layout.reduce((s, n) => s + n, 0); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); const at = []; let off = 0;
    layout.forEach((n, i) => { if (n) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); if (each) gl.vertexAttribDivisor(i, 1); at.push([i, n, off]); } off += n; }); gl.bindVertexArray(null); return { v, b, stride, at, count: 0, room: 0 };
  }
  fill(name, data, count) { const gl = this.gl, q = this.buf[name]; gl.bindBuffer(gl.ARRAY_BUFFER, q.b); const n = count * q.stride; if (n * 4 > q.room) { q.room = Math.ceil(n * 1.3) * 4; gl.bufferData(gl.ARRAY_BUFFER, q.room, gl.DYNAMIC_DRAW); } if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n); q.count = count; }
  async load(base = 'img/') {
    const gl = this.gl, [ground, cliff, atlas, shade] = await Promise.all([Promise.all(LAYERS.map((n) => load(`${base}${n}.webp`))), load(`${base}cliff.webp`), load(`${base}sprites.webp`), load(`${base}shadows.webp`)]);
    const smooth = (t, wrap) => { gl.generateMipmap(t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(t, k, v); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(t, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
    const stack = (imgs, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h, imgs.length); imgs.forEach((m, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, m)); smooth(gl.TEXTURE_2D_ARRAY, gl.REPEAT); return t; };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    this.ground = stack(ground, 1024, 1024); const half = (y) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; c.getContext('2d').drawImage(cliff, 0, -y); return c; }; this.cliff = stack([half(0), half(256)], 1024, 256);
    const one = (img) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); smooth(gl.TEXTURE_2D, gl.CLAMP_TO_EDGE); return t; }; this.atlas = one(atlas); this.shadeAtlas = one(shade); this.atlasImage = atlas;
  }

  /** Builds the shape of the land: tops, the two cliff sides that can be seen, water and falls. */
  shape(s) {
    const N = s.N, S = 3, old = this.shapeN === N ? this.pieces : null, pieces = this.pieces = []; this.shapeN = N; let G, W, k = 0; const at = (x, y) => Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x)); this.N = N;
    const top = (i) => s.h[i] * LEVEL - (s.kind[i] === 1 ? BED_DROP : 0), surf = (i) => s.h[i] * LEVEL - WATER_DROP;
    const quad = (out, a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let y = -PAD; y < N + PAD; y++) for (let x = -PAD; x < N + PAD; x++) {
      const i = at(x, y), z = top(i), cx = i % N, cy = (i / N) | 0, bed = s.kind[i] === 1, r = at(x + 1, y), d = at(x, y + 1);
      // a tile's shape depends only on itself and the two neighbours it can drop to, so unchanged tiles are kept
      const look = ((s.h[i] * 4 + s.kind[i]) * 64 + s.h[r] * 4 + s.kind[r]) * 64 + s.h[d] * 4 + s.kind[d], had = old?.[k++]; if (had?.look === look) { pieces.push(had); continue; } G = []; W = [];
      const v = (a, b, h, k) => { const p = warp(x + a, y + b); return [p[0], p[1], h, x + a, y + b, 0, 0, cx, cy, k]; };
      for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { quad(G, v(a / S, b / S, z, bed ? 1 : 0), v((a + 1) / S, b / S, z, bed ? 1 : 0), v((a + 1) / S, (b + 1) / S, z, bed ? 1 : 0), v(a / S, (b + 1) / S, z, bed ? 1 : 0)); if (bed) { const h = surf(i); quad(W, v(a / S, b / S, h, 1), v((a + 1) / S, b / S, h, 1), v((a + 1) / S, (b + 1) / S, h, 1), v(a / S, (b + 1) / S, h, 1)); } }
      for (const side of [0, 1]) {
        const j = side ? at(x, y + 1) : at(x + 1, y), lo = top(j); if (lo >= z - .001) continue;
        // the two sides bulge a little and meet again at every corner
        const e = (t, h) => { const p = side ? warp(x + t, y + 1) : warp(x + 1, y + t), k = (z - h) / Math.max(.2, z - lo), o = .07 * k * Math.min(1, 6 * t * (1 - t)); return [p[0] + (side ? 0 : o), p[1] + (side ? o : 0), h, side ? x + t : y + t, 0, z - h, h - lo, cx, cy, 2 + side]; };
        const mid = (z + lo) / 2; for (let a = 0; a < S; a++) { quad(G, e(a / S, z), e((a + 1) / S, z), e((a + 1) / S, mid), e(a / S, mid)); quad(G, e(a / S, mid), e((a + 1) / S, mid), e((a + 1) / S, lo - .02), e(a / S, lo - .02)); }
        if (bed && s.kind[j] === 1) { const hi = surf(i), dn = surf(j), f = (t, h) => { const p = side ? warp(x + t, y + 1) : warp(x + 1, y + t), o = .09 + .07 * Math.sqrt(Math.max(0, (hi - h) / (hi - dn))); return [p[0] + (side ? 0 : o), p[1] + (side ? o : 0), h, side ? x + t : y + t, 0, hi - h, h - dn, cx, cy, 2 + side]; }; for (let a = 0; a < S; a++) for (let k = 0; k < 3; k++) { const h0 = hi - (hi - dn) * k / 3, h1 = hi - (hi - dn) * (k + 1) / 3; quad(W, f(a / S, h0), f((a + 1) / S, h0), f((a + 1) / S, h1), f(a / S, h1)); } }
      }
      pieces.push({ look, G: Float32Array.from(G), W: Float32Array.from(W) });
    }
    for (const [name, q] of [['ground', 'G'], ['water', 'W']]) { let n = 0; for (const p of pieces) n += p[q].length; const all = this[q]?.length >= n ? this[q] : this[q] = new Float32Array(Math.ceil(n * 1.1)); let o = 0; for (const p of pieces) { all.set(p[q], o); o += p[q].length; } this.fill(name, all, n / 10); }
    if (!this.state || this.stateN !== N) { const gl = this.gl; for (const t of [this.state, this.info, this.flow]) if (t) gl.deleteTexture(t); this.state = this.texture(gl.RGBA8, N, N, null, gl.NEAREST, gl.CLAMP_TO_EDGE); this.info = this.texture(gl.RGBA8, N, N, null, gl.NEAREST, gl.CLAMP_TO_EDGE); this.flow = this.texture(gl.RGBA8, N, N, null, gl.LINEAR, gl.CLAMP_TO_EDGE); this.stateN = N; }
  }
  tiles(which, data) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this[which]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.N, this.N, gl.RGBA, gl.UNSIGNED_BYTE, data); }

  resize(w, h, dpr) {
    this.dpr = dpr; const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr)); if (this.size[0] === W && this.size[1] === H) return; this.canvas.width = W; this.canvas.height = H; this.size = [W, H]; const gl = this.gl;
    if (this.shadeTex) { gl.deleteTexture(this.shadeTex); gl.deleteFramebuffer(this.shadeBuf); } this.shadeSize = [Math.ceil(W / 2), Math.ceil(H / 2)]; this.shadeTex = this.texture(gl.R8, ...this.shadeSize, null, gl.LINEAR, gl.CLAMP_TO_EDGE); this.shadeBuf = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadeBuf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadeTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  use(name, tex = {}) {
    const gl = this.gl, { p, u } = this.pg[name], [W, H] = this.size, k = this.cam.zoom * this.dpr; gl.useProgram(p); const set = (n, f, ...v) => u[n] !== undefined && gl[f](u[n], ...v);
    set('uCam', 'uniform4f', this.cam.x, this.cam.y, 2 * k / W, 2 * k / H); set('uTime', 'uniform1f', this.time); set('uN', 'uniform1f', this.N ?? 1); set('uLight', 'uniform3f', ...this.light); set('uSat', 'uniform1f', this.sat); set('uView', 'uniform2f', W, H); set('uDpr', 'uniform1f', this.dpr); set('uOver', 'uniform1f', this.over); set('uTint', 'uniform3f', ...this.tint); set('uGlow', 'uniform3f', ...this.glow);
    let i = 0; for (const [n, t] of Object.entries({ uNoise: this.noise, ...tex })) { if (u[n] === undefined) continue; gl.activeTexture(gl.TEXTURE0 + i); const arr = n === 'uGround' || n === 'uCliff'; gl.bindTexture(arr ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t); gl.uniform1i(u[n], i++); } gl.activeTexture(gl.TEXTURE0); return set;
  }
  /** Draws part of an instanced buffer, starting at `from`. */
  some(q, from, n, verts) { const gl = this.gl; if (n <= 0) return; gl.bindVertexArray(q.v); gl.bindBuffer(gl.ARRAY_BUFFER, q.b); for (const [i, k, off] of q.at) gl.vertexAttribPointer(i, k, gl.FLOAT, false, q.stride * 4, (from * q.stride + off) * 4); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, verts, n); }

  /** `moves`: where each moving picture belongs among the standing ones, so that everything overlaps correctly. */
  draw(time, moves = [], ghost = null) {
    const gl = this.gl, B = this.buf, [W, H] = this.size; this.time = time; gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadeBuf); gl.viewport(0, 0, ...this.shadeSize); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); this.use('shade', { uAtlas: this.shadeAtlas }); this.some(B.shades, 0, B.shades.count, 4); this.some(B.moving, 0, B.moving.count, 4); gl.blendEquation(gl.FUNC_ADD);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    const land = { uState: this.state, uInfo: this.info, uGround: this.ground, uCliff: this.cliff, uShade: this.shadeTex, uFlow: this.flow };
    if (B.ground.count) { this.use('ground', land); gl.bindVertexArray(B.ground.v); gl.drawArrays(gl.TRIANGLES, 0, B.ground.count); }
    this.use('paper'); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (B.water.count) { this.use('water', land); gl.bindVertexArray(B.water.v); gl.drawArrays(gl.TRIANGLES, 0, B.water.count); }
    const set = this.use('sprite', { uAtlas: this.atlas }); set('uWash', 'uniform4f', 0, 0, 0, 0); set('uAlpha', 'uniform1f', 1); let at = 0;
    for (let k = 0; k < moves.length;) { let e = k; while (e < moves.length && moves[e] === moves[k]) e++; this.some(B.sprites, at, moves[k] - at, 6); at = Math.max(at, moves[k]); this.some(B.movers, k, e - k, 6); k = e; } this.some(B.sprites, at, B.sprites.count - at, 6);
    if (B.cables.count) { this.use('cable'); gl.bindVertexArray(B.cables.v); gl.drawArrays(gl.TRIANGLES, 0, B.cables.count); }
    if (ghost) { const g = this.use('sprite', { uAtlas: this.atlas }); gl.disable(gl.DEPTH_TEST); g('uWash', 'uniform4f', ...ghost.wash); g('uAlpha', 'uniform1f', ghost.alpha); this.fill('ghost', ghost.data, ghost.count); this.some(B.ghost, 0, ghost.count, 6); gl.enable(gl.DEPTH_TEST); }
    if (B.dust.count) { this.use('dust'); this.some(B.dust, 0, B.dust.count, 4); }
    gl.disable(gl.DEPTH_TEST); const a = this.use('air'); a('uMist', 'uniform4f', ...this.mist); a('uRain', 'uniform1f', this.rain); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
}

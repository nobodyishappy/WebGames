// The look of everything: card stock, rainbow foil, wrapper, plastic, light.
export const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 hash2(vec2 p){return vec2(hash(p),hash(p+17.17));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 lin(vec3 c){return c*c*(c*.305+.682)+c*.0125;}`;
// The room, as shiny things see it: a tall window, a strip light, a warm lamp, a green mat below.
const ROOM = `
uniform vec3 lamp;uniform float mood;
float pane(vec2 p,vec2 c,vec2 h,float b){vec2 d=abs(p-c)-h;return smoothstep(b,-b,d.x)*smoothstep(b,-b,d.y);}
vec3 room(vec3 r,float b){
 vec3 low=mix(vec3(.05,.12,.10),vec3(.13,.16,.18),smoothstep(-.6,.6,r.z)),c=mix(low,vec3(.42,.47,.52),smoothstep(-.3,1.,r.y*.55+r.z*.45));
 float z=max(r.z,.04);vec2 p=r.xy/z;float up=smoothstep(0.,.18,r.z);
 float w=0.;for(int i=0;i<2;i++)for(int j=0;j<3;j++)w+=pane(p,vec2(-1.25+float(i)*.62,.25+float(j)*.55),vec2(.26,.23),.04+b*.55);
 c+=vec3(1.05,1.12,1.25)*min(w,1.)*2.1*up*mood;c+=vec3(1.2,1.1,.95)*pane(p,vec2(1.35,.1),vec2(.12,1.5),.05+b*.5)*1.7*up*mood;
 vec3 l=normalize(lamp);float d=max(dot(normalize(r),l),0.);c+=vec3(1.3,1.15,.9)*(pow(d,mix(500.,22.,b))*mix(5.,1.4,b));return c;}`;
const BEND = `uniform vec3 bend;float lift(vec2 p){return bend.x*(p.x*p.x-.08)+bend.y*(p.y*p.y-.16)+bend.z*p.x*p.y;}vec2 slope(vec2 p){return vec2(2.*bend.x*p.x+bend.z*p.y,2.*bend.y*p.y+bend.z*p.x);}`;

/** Any flat thing with rounded corners and thickness. at: x, y, height through the thickness (-1..1); k: 0 front, 1 back, 2 side. */
export const PLATE_VS = `layout(location=0) in vec3 at;layout(location=1) in vec3 k;uniform mat4 VP,M;uniform float thick;${BEND}
out vec2 p;out vec3 w,n,tx,ty;out float h;flat out int side;
void main(){p=at.xy;h=at.z;side=int(k.x);vec2 s=slope(p);vec3 N=normalize(vec3(-s,1.)),q=vec3(p,lift(p))+N*at.z*thick*.5;vec3 nn=side==0?N:side==1?-N:vec3(k.yz,0.);
vec4 W=M*vec4(q,1.);w=W.xyz;mat3 R=mat3(M);n=R*nn;tx=R*normalize(vec3(1.,0.,s.x));ty=R*normalize(vec3(0.,1.,s.y));gl_Position=VP*W;}`;

export const CARD_FS = `in vec2 p;in vec3 w,n,tx,ty;in float h;flat in int side;
uniform sampler2D bg,fg,face,map,back,next;uniform vec3 eye;uniform int look,noink;uniform float sheen,depth,seed,flash,fade,pline,wet,rad,miscut,nofoil,bleed,blank,lit_;uniform vec2 shift,bshift,twice;uniform vec4 corn,edge,bcorn,bedge,scr[3],smu[2],crimp;uniform float deep[3];uniform vec3 dent,spot;out vec4 o;
${NOISE}${ROOM}
vec3 bump(vec3 x){return max(1.-x*x,0.);}
vec3 spectrum(float y){vec3 c=vec3(0.);for(int i=1;i<5;i++){float t=(y/float(i)-.38)/.34;c+=bump(vec3(4.*(t-.76),4.*(t-.5),4.*(t-.22)))/sqrt(float(i));}return c;}
// light split by fine grooves running at angle a, for one light direction
vec3 split(vec2 t,float a,float d){vec2 g=vec2(cos(a),sin(a));float v=dot(t,vec2(-g.y,g.x));return spectrum(abs(dot(t,g))*d)*exp(-v*v*3.6);}
vec2 H1,H2,H3;
vec3 foil(float a,float d){return split(H1,a,d)*.85+split(H2,a+.5,d)*.6+split(H3,a,d)*1.1;}
float spark(vec2 q,float amount){vec2 i=floor(q),f=fract(q)-.5;vec2 r=hash2(i)-.5;float s=0.;s+=smoothstep(.10,.0,length(H1*.55-r*1.2));s+=smoothstep(.10,.0,length(H3*.55-r*1.2))*1.4;return s*smoothstep(.5,.1,length(f))*step(hash(i+3.7),amount);}
vec3 cosmos(vec2 q){vec3 c=foil(noise(q*2.2)*5.+q.x*1.5,1.5)*.34;float sc=4.6;for(int L=0;L<3;L++){vec2 g=q*sc,i=floor(g);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 id=i+vec2(x,y),r=hash2(id+float(L)*31.);vec2 d=g-id-.15-r*.7;float R=.12+.3*r.y*r.x,k=hash(id+9.);float D=length(d);
 float star=pow(abs(d.x*d.y)*26.+.0001,.5);float m=k>.72?smoothstep(.34,.0,star)*smoothstep(.55,.0,D):smoothstep(R,R-.04,D)*(.45+.55*smoothstep(R*.4,R,D));c+=foil(r.x*6.28+atan(d.y,d.x)*.5*step(k,.4),1.2+r.y)*m*.95;}sc*=1.9;}return c;}
vec3 halos(vec2 q){vec2 g=q*vec2(6.5,6.5);g.x+=.5*step(1.,mod(g.y,2.));vec2 i=floor(g),d=fract(g)-.5;float D=length(d),a=atan(d.y,d.x),r=hash(i);float m=smoothstep(.03,.0,abs(D-.40)-.035)+smoothstep(.03,.0,abs(D-.25)-.012);return foil(a+r*2.,1.55)*m*1.1+foil(r*6.28,1.4+r*.5)*(1.-min(m,1.))*.42;}
vec3 golden(vec2 q){vec2 g=q*7.;g.x+=.5*step(1.,mod(g.y,2.));vec2 d=fract(g)-.5;float m=smoothstep(.03,.0,abs(length(d*vec2(1.,2.6)-vec2(0.,.72))-.24)-.03)+smoothstep(.07,.04,length(d-vec2(-.12,.0)))+smoothstep(.07,.04,length(d-vec2(.12,.0)))+smoothstep(.03,.0,abs(length(d-vec2(0.,-.10))-.14)-.02)*step(d.y,-.14);m=min(m,1.);
 vec3 c=foil(q.y*1.7+q.x*.9,1.35)*(1.-m)*.75+foil(q.x*5.+q.y*2.,1.3)*m*1.4;float l=dot(c,vec3(.45));return l*vec3(1.55,.98,.26)+vec3(.34,.20,.03)*(.35+m*1.1);}
vec3 beams(vec2 q){vec2 d=q-vec2(.5,.5);float a=atan(d.y,d.x)/6.2832+.5,D=length(d);float k=floor(a*44.),f=fract(a*44.),r=hash(vec2(k,2.));vec3 c=foil(a*6.28+r*1.3,1.3+r*.7)*(.35+.65*smoothstep(.0,.12,f)*smoothstep(1.,.86,f));c*=.75+.45*sin(D*26.-r*6.);return c*.85;}
float tone(vec2 q,float a,float v,float f){vec2 r=vec2(cos(a),sin(a));vec2 g=vec2(dot(q,r),dot(q,vec2(-r.y,r.x)))*f*3.14159;float c=.5+.25*(cos(g.x*2.)+cos(g.y*2.));return smoothstep(1.-v-.12,1.-v+.12,c*.94+.03);}
// four inks in tiny dots: only a loupe gets close enough to see them
vec3 dots(vec3 c,vec2 q){float K=1.-max(c.r,max(c.g,c.b));vec3 m=(1.-c-K)/max(1.-K,.02);const float F=205.;vec3 i=mix(vec3(1),vec3(.02,.66,.92),tone(q,.26,m.r,F));i*=mix(vec3(1),vec3(.92,.08,.52),tone(q,1.31,m.g,F));i*=mix(vec3(1),vec3(1.,.9,.05),tone(q,0.,m.b,F));return i*mix(1.,.08,tone(q,.785,K,F));}
float seg(vec2 a,vec2 b,vec2 q){vec2 d=b-a;float t=clamp(dot(q-a,d)/dot(d,d),0.,1.);return length(q-a-d*t);}
void main(){vec3 V=normalize(eye-w),N=normalize(n);
 float ed=-box(p,vec2(.5,.7),rad),fw=fwidth(p.x)+fwidth(p.y);
 if(side==2){float core=smoothstep(.3,.16,abs(h));vec3 c=mix(vec3(.86,.84,.80),vec3(.17,.18,.26),core)*(.9+.2*noise(p*300.));if(look==4)c=mix(c,vec3(.9,.62,.16),.7);o=vec4(c*(.45+.6*max(dot(N,normalize(vec3(-.4,.6,.7))),0.)),1.)*fade;return;}
 // wear: paper showing where ink has rubbed off
 vec2 q0=vec2(p.x+.5,.7-p.y);float nz=noise(p*85.+seed)*.6+noise(p*210.+seed)*.4,worn=0.;
 vec4 far=vec4(length(p-vec2(-.5,.7)),length(p-vec2(.5,.7)),length(p-vec2(.5,-.7)),length(p-vec2(-.5,-.7)));
 vec4 cn=side==1?max(corn,bcorn):corn,eg=side==1?max(edge,bedge):edge;
 for(int i=0;i<4;i++){float c=cn[i];if(c>0.){float R=.05+.11*c;worn=max(worn,smoothstep(0.,.004+fw,(.0055+.024*c)*smoothstep(R,R*.25,far[i])-ed-(nz-.42)*(.008+.02*c)));}}
 vec4 ea=vec4(q0.x,q0.y,q0.x,q0.y),es=vec4(.7-p.y,.5-p.x,p.y+.7,p.x+.5);
 for(int i=0;i<4;i++){float c=eg[i];if(c>0.){float t=noise(vec2(ea[i]*26.+seed*3.,float(i)*7.)),u=noise(vec2(ea[i]*120.,seed));worn=max(worn,smoothstep(0.,.003+fw,(.004+.016*c)*smoothstep(.62-.3*c,.8,t*.75+u*.3)-es[i]-(nz-.45)*.007));}}
 vec3 paper=vec3(.90,.89,.86)*(.88+.2*noise(p*260.));
 vec3 T=normalize(tx),B=normalize(ty);if(side==1){T=-T;}vec3 L1=normalize(vec3(-.55,.62,.75)),L2=normalize(vec3(.8,.12,.6)),L3=normalize(lamp);
 // a dent bends the light
 float dl=0.;if(dent.z>0.){vec2 d=p-vec2(dent.x-.5,.7-dent.y*1.4);d*=side==1?vec2(1.):vec2(1.);float g=exp(-dot(d,d)/(dent.z*dent.z)*3.);vec2 s=d/dent.z*g*1.6*(side==1?-1.:1.);N=normalize(N+T*s.x+B*s.y);dl=dot(s,vec2(-.6,.7));}
 // bitten by the machine that seals the packs
 float bite=0.;if(crimp.x>0.){vec2 cq=p;float yy=(crimp.y>0.?.7-cq.y:cq.y+.7)-crimp.z-cq.x*crimp.w;bite=smoothstep(-.058,-.050,yy)*smoothstep(.058,.050,yy);float k=cos(cq.x*200.);N=normalize(N+T*k*.62*bite*(side==1?-1.:1.));worn=max(worn,bite*smoothstep(.80,.97,sin(cq.x*200.)*.9+nz*.32)*.75);}
 vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.),fr=.045+.95*pow(1.-nv,5.);
 float day=.70+.30*max(dot(N,L1),0.)+.10*max(dot(N,L2),0.);day=day*mix(.55,1.,mood)+.42*(1.-mood)*max(dot(N,L3),0.)+.05;
 #define TAN(L) vec2(dot(L+V,T),dot(L+V,B))
 H1=TAN(L1);H2=TAN(L2);H3=TAN(L3);
 vec3 c;float gloss=1.,shine=0.;vec3 rb=vec3(0.);
 if(side==1){vec2 u=vec2(.5-p.x,.5-p.y/1.4)+vec2(bshift.x,-bshift.y/1.4);if(miscut>.5){vec2 g=vec2(.03,.0214);vec2 v=mod(u+g*.5,1.+g)-g*.5;vec2 a=abs(v-.5)-.5;c=lin(texture(back,clamp(v,0.,1.)).rgb);if(max(a.x,a.y)>0.)c=vec3(.88,.87,.84);}else c=lin(texture(back,u).rgb);if(blank>.5)c=paper*1.02;c=mix(c,paper,worn);}
 else{
  vec2 u=vec2(p.x+.5,.5-p.y/1.4)-vec2(shift.x,shift.y/1.4);vec3 vt=vec3(dot(V,T),dot(V,B),max(dot(V,N),.35));vec2 par=vec2(vt.x,-vt.y/1.4)/vt.z*depth;
  vec4 F=texture(face,u),K=texture(map,u);vec2 ub=u-par*.05,uf=u+par*.016;vec3 art=texture(bg,(ub-.5)*mix(1.,.94,depth)+.5).rgb;vec4 G=texture(fg,uf);
  float win=1.-F.a,inside=step(box(u-.5,vec2(.4435,.4595),.02),0.);
  float sh=textureLod(fg,u-par*.03-vec2(.014,.02),3.5).a*.5*depth;art*=1.-sh*(1.-G.a);
  float bgm=win*(1.-G.a);vec3 g=art;
  bool pop=look==1||look==2;float cut=pop?smoothstep(.640,.632,u.y)*inside:1.;
  if(look>=3){g=g*(1.-G.a)+G.rgb;g=g*(1.-F.a)+F.rgb;}
  else if(pop){g=g*(1.-F.a)+F.rgb;g=g*(1.-G.a*cut)+G.rgb*cut;}
  else{g=g*(1.-G.a)+G.rgb;g=g*(1.-F.a)+F.rgb;}
  float up=pop?G.a*cut:0.;
  float px=fwidth(u.x)*205.;float ht=smoothstep(.5,.22,px);if(ht>.01&&look!=4)g=mix(g,mix(g,dots(g,vec2(u.x,u.y*1.4)),.8),ht);
  // printed twice: a second, paler picture on top
  if(twice.x!=0.){vec2 ud=u-vec2(twice.x,twice.y/1.4);vec4 F2=texture(face,ud),G2=texture(fg,ud);vec3 t2=texture(bg,ud).rgb;t2=t2*(1.-G2.a)+G2.rgb;t2=t2*(1.-F2.a)+F2.rgb;g*=mix(vec3(1.),t2,.58);}
  // one of the inks ran out
  if(noink>0){float w1=max(g.r,max(g.g,g.b));if(noink==1)g.r=w1;else if(noink==2)g.g=w1;else g.b=w1;}
  c=lin(g);vec2 qh=vec2(u.x,1.4-u.y*1.4);
  if(look==1){rb=cosmos(qh)*bgm;shine=bgm;}
  else if(look==2){float m=max(bgm,K.r*(1.-up)*.8);rb=beams(qh)*m+spark(qh*95.,.5)*m*1.2;shine=m*.9;}
  else if(look==3){float f=fbm(qh*3.2+2.)*9.+dot(art,vec3(2.));float ln=sin(f*22.);vec2 gr=vec2(dFdx(f),dFdy(f));float a=atan(gr.y,gr.x);float m=mix(1.,.34,G.a)*(1.-K.b*.85);rb=foil(a*.5+f*.6,1.45)*(.55+.45*ln)*m*.62+foil(qh.y*3.,1.2)*m*.16+spark(qh*120.,.35)*m;shine=m*.6;N=normalize(N+(T*cos(f*3.)+B*sin(f*3.))*ln*.05*m);R=reflect(-V,N);}
  else if(look==4){float l=dot(g,vec3(.35,.5,.15));vec2 e=vec2(1.4/750.,0.);vec2 gu=u;float a0=dot(texture(bg,gu).rgb,vec3(.33))*(1.-texture(fg,gu).a)+dot(texture(fg,gu).rgb,vec3(.33)),ax=dot(texture(bg,gu+e).rgb,vec3(.33))*(1.-texture(fg,gu+e).a)+dot(texture(fg,gu+e).rgb,vec3(.33)),ay=dot(texture(bg,gu+e.yx).rgb,vec3(.33))*(1.-texture(fg,gu+e.yx).a)+dot(texture(fg,gu+e.yx).rgb,vec3(.33));
   vec2 s=vec2(ax-a0,-(ay-a0))*5.*(1.-F.a)+vec2(dFdx(F.a),dFdy(F.a))*.3;float ln=sin((qh.x+qh.y)*420.+l*30.);N=normalize(N-T*s.x-B*s.y+(T-B)*ln*.03);R=reflect(-V,N);vec3 au=mix(vec3(.52,.165,.006),vec3(1.,.60,.085),smoothstep(.02,.70,l));vec3 ink=lin(F.rgb/max(F.a,.01));
   c=au*(room(R,.22)*1.25+.34)*(.60+.85*l);c=mix(c,ink*day,K.b*.85);rb=foil(l*6.+qh.y*2.,1.3)*vec3(.12,.07,.03)+spark(qh*110.,.4)*.9*vec3(1.,.85,.5);shine=.25;fr*=.4;day=1.;}
  if(sheen>0.&&look<4){float m=K.r*(1.-up);rb+=(sheen>1.5?golden(qh)*1.15:halos(qh))*m;shine=max(shine,m*(sheen>1.5?1.5:1.));}
  if(bleed>0.){vec2 bd=vec2(cos(bleed),sin(bleed));float m=smoothstep(-.25,.45,dot(p,bd)+(fbm(u*4.+seed)-.5)*1.1);m*=1.-.5*K.b*(1.-win);rb+=cosmos(qh*.9+3.)*m*1.15;shine=max(shine,m*.8);c=mix(c,vec3(dot(c,vec3(.34)))+.10,m*.30);}
  if(nofoil>.5){rb=vec3(0.);shine=0.;}
  gloss=.75+.5*K.g;
  if(miscut>.5){vec2 gp=vec2(.03,.0214),cl=floor((u+gp*.5)/(1.+gp));if(cl!=vec2(0.)){vec2 v=u-cl*(1.+gp),a=abs(v-.5)-.5;c=lin(texture(next,clamp(v,0.,1.)).rgb);rb=foil(v.y*3.,1.4)*.10*(1.-step(0.,max(a.x,a.y)));shine=0.;gloss=1.;
    if(max(a.x,a.y)>0.){c=vec3(.88,.87,.84);}}
   // the printer's own marks, which nobody was meant to see
   vec2 mk=(u-.5)*vec2(1.,1.4);mk=abs(mk)-vec2(.515,.715);float dm=length(mk);if(dm<.0125){c=vec3(.02);rb=vec3(0.);}else if(dm<.017)c=vec3(.88);}
  if(spot.z>0.){vec2 d=p-vec2(spot.x-.5,.7-spot.y*1.4);float D=length(d)*(1.+.35*(noise(d*300.+seed)-.5)),r=spot.z*.5;worn=max(worn,smoothstep(r+fw,r-fw*.3,D)*smoothstep(r*.28,r*.42+fw*.5,D));}
  rb*=1.-worn;c=mix(c,paper,worn);
  c*=1.-shine*.34;rb*=.42+.95*lin(g);
 }
 vec3 lit=c*day+rb*(.62+.5*(1.-mood));lit*=1.+dl*.22;
 vec3 sp=room(R,.34-wet*.2)*fr*gloss*(1.-worn)*(look==4&&side==0?vec3(1.2,.72,.2):vec3(1.));
 // thumbprints: a greasy film that dulls foil and catches light in ridges
 if(side==0)for(int i=0;i<2;i++){vec4 s=smu[i];if(s.w>.01){vec2 d=(p-vec2(s.x-.5,.7-s.y*1.4))/s.z;d=mat2(.9,.43,-.43,.9)*d;d.y*=.74;float D=length(d+vec2(0.,.18*noise(d*2.)));float rg=.5+.5*sin((length(d*vec2(1.,.7)+vec2(.1,.25))+.16*noise(d*2.6+seed))*62.);float m=smoothstep(1.,.62,D)*s.w*(.55+.45*noise(d*5.+seed));float cat=.35+1.5*smoothstep(.9,.0,length(H3))+.4*smoothstep(1.2,.2,length(H1));lit=mix(lit,lit*.80+vec3(.105,.11,.115)*cat*(.35+rg),m*.72);sp*=1.-m*.6;}}
 // scratches: nearly invisible until the light runs across them
 if(side==0)for(int i=0;i<3;i++)if(deep[i]>0.){vec2 a=vec2(scr[i].x-.5,.7-scr[i].y*1.4),b=vec2(scr[i].z-.5,.7-scr[i].w*1.4),dr=normalize(b-a);vec2 q=p+vec2(-dr.y,dr.x)*(noise(p*9.+seed)-.5)*.012;float d=seg(a,b,q),wd=.0007+.0011*deep[i],m=smoothstep(wd+fw*.6,wd*.4,d)*min(1.,.35+wd/(fw*.7+.0001));m*=.55+.45*noise(p*60.);
  float v=exp(-pow(dot(H1,dr)*2.6,2.))*.5+exp(-pow(dot(H2,dr)*2.6,2.))*.35+exp(-pow(dot(H3,dr)*2.8,2.))*1.1;lit+=m*deep[i]*(v*.85+.05)*(vec3(.95,.97,1.)+rb*.5);lit*=1.-m*.18*deep[i];}
 if(side==0&&pline>0.){float d=abs(p.x+.5-pline),m=smoothstep(.0009+fw*.5,.0,d)*.8;float v=.025+.40*exp(-pow(dot(H3,vec2(0.,1.))*2.8,2.))+.10*exp(-pow(dot(H1,vec2(0.,1.))*2.,2.));lit+=m*v*(.6+.4*noise(vec2(p.y*40.,1.)));}
 lit+=sp;lit+=(vec3(1.,.96,.88)+rb)*flash;lit*=smoothstep(-.002,.010,ed)*.22+.78;o=vec4(lit*lit_,1.)*fade;}`;

/** The wrapper: two sheets of printed foil. s: 1 front, -1 back. */
export const PACK_VS = `layout(location=0) in vec3 at;uniform mat4 VP,M;uniform float part,front,dir,open,fill,ty,roll,loose;uniform vec3 grab;out vec2 p;out vec3 w,n,tx,tyy;flat out float s;out float gone;
vec3 shape(vec2 q){float ax=abs(q.x)/.57,ay=abs(q.y);float z=at.z*fill*.092*(1.-pow(ax,3.2))*smoothstep(.845,.50,ay);
 float torn=smoothstep(0.,.45,(front-q.x)*dir),g=max(open,.42*torn);z+=at.z*g*.115*max(0.,1.-ax*ax)*smoothstep(ty-.75,ty,q.y)*step(part,.5);
 z-=at.z*grab.z*.05*exp(-dot(q-grab.xy,q-grab.xy)*26.);
 // the block of cards inside holds the foil out
 float hold=smoothstep(.32,.7,fill),blk=.047*hold*smoothstep(.568,.512,abs(q.x))*smoothstep(.842,.735,ay);float az=abs(z),k=.012;az=max(az,blk)+k*exp(-abs(az-blk)/k)*.35*hold*step(.001,blk);z=at.z*az;vec3 r=vec3(q,z);
 if(part>.5){float d=(front-q.x)*dir;if(d>0.){float a=min(d/roll,5.6);r.x=front-dir*roll*sin(a);r.z=z*cos(a)+roll*(1.-cos(a));r.y+=d*.16+d*d*.10;}}
 else{float d=(front-q.x)*dir;}
 r.z+=loose*.09*sin(q.y*3.4+1.+q.x*2.)*(1.-hold);return r;}
void main(){p=at.xy;s=at.z;vec3 q=shape(p),a=shape(p+vec2(.008,0.)),b=shape(p+vec2(0.,.008));vec3 t=normalize(a-q),u=normalize(b-q);vec3 N=normalize(cross(t,u))*s;mat3 R=mat3(M);n=R*N;tx=R*t;tyy=R*u;vec4 W=M*vec4(q,1.);w=W.xyz;gone=(front-p.x)*dir;gl_Position=VP*W;}`;
export const PACK_FS = `in vec2 p;in vec3 w,n,tx,tyy;flat in float s;in float gone;uniform sampler2D art,map,tear;uniform vec3 eye,grab;uniform float part,front,dir,seed,tense,fade,dim;out vec4 o;
${NOISE}${ROOM}
float ridge(vec2 q){return abs(noise(q)-.5)*2.;}
float hill(vec2 q){float ay=abs(q.y),near=smoothstep(.40,.86,ay);float h=noise(vec2(q.x*13.+seed,q.y*1.6))*near*.030+noise(vec2(q.x*31.,q.y*2.6+seed))*near*.011;
 h+=(1.-ridge(q*vec2(2.6,1.9)+seed))*.020*(.5+tense)+ridge(q*vec2(5.2,4.1)+seed*2.)*.010*(.55+tense);h+=noise(q*vec2(9.,7.)+seed)*.006;
 float gr=exp(-dot(q-grab.xy,q-grab.xy)*9.)*grab.z;h+=gr*ridge(q*15.+seed)*.022;h+=smoothstep(.835,.845,ay)*sin(q.x*210.)*.0028;return h;}
void main(){float y=texture(tear,vec2(p.x/1.14+.5,.5)).r;bool strip=part>.5;if(gone>-.004){if(strip?p.y<y:p.y>=y)discard;}else if(strip?p.y<y:p.y>=y)discard;
 float ay=abs(p.y),zz=abs(fract(p.x*30.)-.5)*.026;if(ay>.93-zz)discard;
 bool inner=(dot(normalize(eye-w),n)<0.);vec3 V=normalize(eye-w),N=normalize(n)*(inner?-1.:1.);
 vec2 e=vec2(.0028,0.);float h=hill(p);vec2 g=vec2(hill(p+e)-h,hill(p+e.yx)-h)/e.x*(inner?-1.:1.)*s;N=normalize(N-normalize(tx)*g.x-normalize(tyy)*g.y);
 vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.);vec3 E=room(R,.07),Es=room(R,.45);E/=1.+.34*E;Es/=1.+.2*Es;
 vec2 u=vec2((s>0.?p.x:-p.x)/1.14+.5,.5-p.y/1.86);vec3 c;
 if(inner)c=vec3(.80,.82,.85)*(E*.75+Es*.35)+.02;
 else{vec4 A=texture(art,u);float m=texture(map,u).r;if(s<0.){m=.55;}vec3 a=lin(A.rgb);vec3 metal=a*(E*1.35+Es*.9+.10)+E*.05;float d=.52+.55*max(dot(N,normalize(vec3(-.5,.6,.75))),0.);vec3 ink=a*d+E*(.05+.5*fr);c=mix(ink,metal,m);
  // foil has a faint rainbow of its own
  vec2 ht=vec2(dot(R,vec3(1,0,0)),dot(R,vec3(0,1,0)));c+=m*.055*(.5+.5*cos(6.28*(ht.x*2.2+ht.y*1.4+vec3(0.,.33,.67))));}
 float te=abs(p.y-y);if(gone>-.01){float f=noise(vec2(p.x*160.,p.y*90.));c=mix(c,vec3(.93,.94,.97)*(Es*.4+.62),smoothstep(.013,.004,te-f*.005)*.92);}
 // foil whitens under strain just ahead of the tear
 float st=exp(-pow(length(vec2(p.x-front,(p.y-y)*1.4))*9.,2.))*tense;c=mix(c,vec3(.95)*(Es*.5+.5),st*.6*ridge(p*vec2(60.,34.)));
 o=vec4(c*dim,1.)*fade;}`;

/** Clear plastic with bevelled edges and raised lips around the wells. */
export const GLASS_FS = `in vec2 p;in vec3 w,n,tx,ty;in float h;flat in int side;uniform vec3 eye;uniform float pass_,pure,fade;uniform vec3 tint;out vec4 o;
${NOISE}${ROOM}
void main(){vec3 V=normalize(eye-w),N=normalize(n);float ou=-box(p,vec2(.65,1.0),.075);vec2 g=vec2(0.);float f=0.;
 if(side==2){vec3 R=reflect(-V,N);float fr=.12+.8*pow(1.-max(dot(N,V),0.),3.);vec3 E=room(R,.12);o=vec4((E*(.35+fr)+tint*.16)*fade,.42*fade);return;}
 vec2 d=normalize(p-clamp(p,vec2(-.56,-.91),vec2(.56,.91))+1e-5);float bv=smoothstep(.055,.0,ou);g+=d*bv*.85;
 float a=box(p-vec2(0.,-.155),vec2(.532,.732),.05),b=box(p-vec2(0.,.78),vec2(.56,.15),.03);for(int i=0;i<2;i++){float q=i==0?a:b;vec2 e=vec2(.003,0.);vec2 gr=i==0?vec2(box(p+e-vec2(0.,-.155),vec2(.532,.732),.05)-a,box(p+e.yx-vec2(0.,-.155),vec2(.532,.732),.05)-a):vec2(box(p+e-vec2(0.,.78),vec2(.56,.15),.03)-b,box(p+e.yx-vec2(0.,.78),vec2(.56,.15),.03)-b);gr/=e.x;float r=smoothstep(.0,.008,q)*smoothstep(.026,.018,q),s1=smoothstep(.0,.006,q)*smoothstep(.013,.006,q),s2=smoothstep(.013,.020,q)*smoothstep(.028,.020,q);g+=gr*(s2-s1)*.8;f+=r*.12;}
 float solid=smoothstep(.0,.01,min(a,b))*.10;N=normalize(N+normalize(tx)*g.x+normalize(ty)*g.y);vec3 R=reflect(-V,N);float fr=.05+.9*pow(1.-max(dot(N,V),0.),5.);vec3 E=room(R,.03);
 float al=(solid+f+bv*.16)*(side==0?1.:1.3);vec3 c=E*(fr+bv*.10+f*.5)+tint*al*.85;o=vec4(c,al+.02)*fade;}`;

/** Clear film. kind 0: a soft sleeve, thin and a little creased, open at the top. kind 1: a hard case, thick at the sides, with a thumb notch at the top. */
export const FILM_FS=`in vec2 p;in vec3 w,n,tx,ty;in float h;flat in int side;uniform vec3 eye;uniform vec2 size;uniform float kind,seed,front,fade;out vec4 o;
${NOISE}${ROOM}
float crease(vec2 q){return (1.-abs(noise(q*vec2(2.2,1.5)+seed)-.5)*2.)*.016+noise(q*vec2(6.,3.5)+seed*2.)*.006;}
void main(){vec3 V=normalize(eye-w),N=normalize(n);vec2 b=size*.5;float sx=b.x-abs(p.x),bot=p.y+b.y,top=b.y-p.y,edge=min(sx,bot),line=0.;vec2 g=vec2(0.);
 if(side==2){o=vec4(room(reflect(-V,N),.2)*.35,.35)*fade;return;}
 if(kind<.5){vec2 e=vec2(.004,0.);float c=crease(p);g=vec2(crease(p+e)-c,crease(p+e.yx)-c)/e.x*.9;line=smoothstep(.004,.0,abs(edge-.016))*.8+smoothstep(.006,.0,edge)*.9+smoothstep(.006,.0,top)*1.2;}
 else{float notch=length(p-vec2(0.,b.y+.085))-.145;if(notch<0.)discard;float in_=min(sx,bot);line=smoothstep(.012,.0,abs(in_-.058))*.8+smoothstep(.012,.0,in_)*.9+smoothstep(.010,.0,min(top,notch))*1.1;g.x=-sign(p.x)*(smoothstep(.0,.03,sx)*smoothstep(.07,.045,sx))*.5;g.y=-(smoothstep(.0,.03,bot)*smoothstep(.07,.045,bot))*.5;}
 N=normalize(N+normalize(tx)*g.x+normalize(ty)*g.y);vec3 R=reflect(-V,N);float fr=.028+.9*pow(1.-max(dot(N,V),0.),5.);vec3 E=room(R,kind<.5?.16:.05);E/=1.+.30*E;float rim=kind<.5?0.:smoothstep(.062,.05,min(sx,bot));
 float al=(kind<.5?.022:.030)+line*.20+rim*.10;vec3 c=E*(fr*(front>.5?1.:.4)+line*.10+rim*.05)+vec3(.80,.88,.95)*al*.55;o=vec4(c,al)*fade;}`;

/** Printed paper and card: labels, sleeves, cloths. */
export const PAPER_FS = `in vec2 p;in vec3 w,n,tx,ty;in float h;flat in int side;uniform sampler2D art;uniform vec3 eye;uniform vec2 size;uniform float gloss,fade,weave;out vec4 o;
${NOISE}${ROOM}
void main(){vec3 V=normalize(eye-w),N=normalize(n);vec2 u=vec2(p.x/size.x+.5,.5-p.y/size.y);if(side==1)u.x=1.-u.x;vec4 a=side==2?vec4(.75,.73,.70,1.):texture(art,u);if(a.a<.02)discard;
 float g=(noise(p*70.)-.5)*.10+(noise(p*190.)-.5)*.06;if(weave>0.){g+=(sin(p.x*420.)*sin(p.y*420.))*.10;vec2 k=vec2(noise(p*5.)-.5,noise(p*5.+9.)-.5)*1.1;N=normalize(N+vec3(k,0.));}
 float d=.62+.48*max(dot(N,normalize(vec3(-.55,.62,.75))),0.);d*=mix(.6,1.,mood);vec3 c=lin(a.rgb/a.a)*d*(1.+g);vec3 R=reflect(-V,N);c+=room(R,.4)*(.03+.5*pow(1.-max(dot(N,V),0.),5.))*gloss;o=vec4(c*a.a,a.a)*fade;}`;

export const FLAT_VS = `layout(location=0) in vec2 q;uniform mat4 VP,M;uniform vec2 ext;out vec2 t;void main(){t=q*ext;gl_Position=VP*M*vec4(q*ext,0.,1.);}`;
export const TABLE_FS = `in vec2 t;uniform sampler2D art;uniform vec2 ext;uniform float blur,dim,time;uniform vec2 pool;out vec4 o;
${NOISE}
void main(){vec2 u=t/(2.*ext)+.5;u.y=1.-u.y;vec3 c=vec3(0.);if(blur>.01){float r=blur*.0032;for(int i=0;i<12;i++){float a=float(i)*2.39996,d=sqrt((float(i)+.5)/12.);c+=textureLod(art,u+vec2(cos(a),sin(a)*1.6)*d*r,blur*2.4).rgb;}c/=12.;}else c=texture(art,u).rgb;
 c=lin(c);float d=length(t-pool);vec3 night=c*vec3(.30,.36,.52)*(.16+.8*exp(-d*d*.16));c=mix(c*(1.04-.012*dot(t,t)),night,dim);o=vec4(c,1.);}`;
export const SHADOW_FS = `in vec2 t;uniform vec2 half_;uniform float soft,dark,round_;out vec4 o;
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){float d=box(t,half_,min(round_+soft*.5,min(half_.x,half_.y)));float a=1.-smoothstep(-soft,soft,d);o=vec4(vec3(.01,.03,.03)*a*dark,a*dark);}`;
/** Rays of light behind a big hit. */
export const RAYS_FS = `in vec2 t;uniform float time,power,hue;out vec4 o;
float hash(float n){return fract(sin(n*91.7)*4375.5);}
void main(){float a=atan(t.y,t.x)/6.2832+.5,D=length(t),c=0.;for(int k=0;k<3;k++){float n=k==0?18.:k==1?27.:41.,x=a*n+time*(k==1?-.35:.28)*(1.+float(k)*.3),i=mod(floor(x),n),f=fract(x);float r=hash(i+float(k)*50.);c+=smoothstep(0.,.5,f)*smoothstep(1.,.5,f)*r*r;}
 float fall=exp(-D*D*.55)*smoothstep(.15,.7,D);vec3 rain=.55+.45*cos(6.2832*(a*2.+D*.25-time*.08+vec3(0.,.33,.67)));vec3 col=mix(vec3(1.,.80,.42),rain,hue);o=vec4(col*c*fall*power+col*exp(-D*D*1.3)*power*.22,0.);}`;
export const BITS_VS = `layout(location=0) in vec2 q;layout(location=1) in vec4 at;layout(location=2) in vec4 col;layout(location=3) in vec4 ex;uniform mat4 VP;out vec2 t;out vec4 c;flat out vec2 k;void main(){t=q*2.;c=col;k=ex.xy;vec2 d=q*at.w*vec2(ex.w,1.);float s=sin(ex.z),o=cos(ex.z);d=vec2(d.x*o-d.y*s,d.x*s+d.y*o);gl_Position=VP*vec4(at.xyz+vec3(d,0.),1.);}`;
export const BITS_FS = `in vec2 t;in vec4 c;flat in vec2 k;out vec4 o;
void main(){float D=length(t),a;if(k.x<.5){a=pow(max(0.,1.-D),2.2);o=vec4(c.rgb*a*c.a,0.);}else if(k.x<1.5){float s=max(0.,1.-abs(t.x*t.y)*60.-D);float x=max(0.,1.-abs(t.x)*14.)*max(0.,1.-abs(t.y)),y=max(0.,1.-abs(t.y)*14.)*max(0.,1.-abs(t.x));a=x*x+y*y+pow(max(0.,1.-D*2.6),2.);o=vec4(c.rgb*a*c.a,0.);}
 else if(k.x<2.5){float e=step(max(abs(t.x+t.y*.2),abs(t.y)*1.5),.8);if(e<.5)discard;o=vec4(c.rgb*(.55+k.y)*c.a,c.a);}else{a=smoothstep(1.,.9,D)*smoothstep(.8,.9,D);o=vec4(c.rgb*a*c.a,0.);}}`;

export const POST_VS = `layout(location=0) in vec2 q;out vec2 t;void main(){t=q*.5+.5;gl_Position=vec4(q,0.,1.);}`;
export const BRIGHT_FS = `in vec2 t;uniform sampler2D a;uniform vec2 px;out vec4 o;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 s=min(texture(a,t+px*(vec2(i&1,i>>1)*2.-1.)).rgb,vec3(6.));float l=max(s.r,max(s.g,s.b));c+=s*smoothstep(.95,1.7,l);}o=vec4(c*.25,1.);}`;
export const DOWN_FS = `in vec2 t;uniform sampler2D a;uniform vec2 px;out vec4 o;void main(){vec3 c=texture(a,t).rgb*4.;for(int i=0;i<4;i++)c+=texture(a,t+px*(vec2(i&1,i>>1)*2.-1.)).rgb;o=vec4(c/8.,1.);}`;
export const UP_FS = `in vec2 t;uniform sampler2D a;uniform vec2 px;uniform float k;out vec4 o;void main(){vec3 c=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture(a,t+px*vec2(x,y)*1.2).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(c/16.*k,1.);}`;
const GRADE = `vec3 roll(vec3 x){vec3 s=max(x-.72,0.);return min(x,.72)+.28*(1.-exp(-s/.28));}vec3 out_(vec3 c){c=roll(c);return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}`;
export const FINAL_FS = `in vec2 t;uniform sampler2D a,b;uniform float bloom,time,vig,flash;out vec4 o;${NOISE}${GRADE}
void main(){vec3 c=texture(a,t).rgb+texture(b,t).rgb*bloom;vec2 e=t-.5;c*=1.-dot(e,e)*vig;c+=vec3(1.,.95,.85)*flash;o=vec4(out_(c)+(hash(gl_FragCoord.xy+fract(time)*61.)-.5)*.012,1.);}`;
/** The loupe: what it sees, bent a little at the rim, in a dark metal ring. */
export const LENS_FS = `in vec2 t;uniform sampler2D a;uniform float r;out vec4 o;${NOISE}${GRADE}
void main(){vec2 d=(t*2.-1.)*1.42;float D=length(d);if(D>1.40)discard;if(D>1.17){float s=smoothstep(1.40,1.18,D);o=vec4(vec3(0.),1.)*s*s*.42;return;}
 if(D>1.){float k=(D-1.)/.17;vec2 u=d/D;float l=dot(u,normalize(vec2(-.6,.75)));vec3 c=vec3(.10,.105,.12)+pow(max(0.,1.-abs(k-.28)*5.),2.)*(.5+.5*l)*vec3(.85,.9,.95)+pow(max(0.,l),6.)*.5*smoothstep(.5,.9,k)*smoothstep(1.,.9,k);c+=.14*smoothstep(.0,.05,sin(atan(d.y,d.x)*90.))*smoothstep(.55,.65,k)*smoothstep(1.,.92,k);float e=smoothstep(1.17,1.155,D);o=vec4(c*e,e);return;}
 vec2 q=d*(1.+.10*D*D*D*D)/1.10;vec3 c;c.r=texture(a,q*.5*.994+.5).r;c.g=texture(a,q*.5+.5).g;c.b=texture(a,q*.5*1.006+.5).b;c*=1.-.35*smoothstep(.72,1.,D);float gl=smoothstep(.34,.0,abs(length(d-vec2(-.18,.2))-.86))*smoothstep(.1,.8,dot(d,vec2(-.6,.7)));o=vec4(out_(c)+gl*.10,1.);}`;

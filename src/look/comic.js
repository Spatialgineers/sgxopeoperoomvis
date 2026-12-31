// Capa de cómic e impact frames sobre la imagen ya pintada. Licencia MIT. Spatialgineers LLC.
// La usa paint-look.js. Todo ocurre en pantalla: la silueta del modelo llega en el canal alfa.
export const FPS = 12;
// Tratamientos de un cuadro
export const FX = { nada: 0, silueta: 1, negativo: 2, duotono: 3, planchas: 4, vinetas: 5, zoom: 6, trazo: 7, anime: 8, fulgor: 9 };
// Ráfagas: un tratamiento por cuadro, a 12 por segundo. Ninguna pasa de tres destellos por segundo.
export const BURSTS = {
  golpe:    { name: 'Golpe',    seq: [1, 1, 2, 2, 3, 3, 6, 4], shake: 1 },
  planchas: { name: 'Planchas', seq: [4, 4, 4, 3, 3, 4, 4], shake: .7 },
  vinetas:  { name: 'Viñetas',  seq: [2, 5, 5, 5, 5, 5, 5, 5, 5, 4], shake: .4 },
  voltaje:  { name: 'Voltaje',  seq: [2, 2, 7, 7, 7, 3, 3, 6], shake: .8 },
  tinta:    { name: 'Tinta',    seq: [1, 1, 1, 1, 7, 7, 4, 4], shake: .5 },
  anime:    { name: 'Anime',    seq: [9, 9, 8, 8, 8, 1, 8, 8], shake: .9 },
  suave:    { name: 'Suave',    seq: [4, 4, 6, 6, 4, 4], shake: .25 },     // sin destellos
};
// Efectos dibujados en el mismo shader: tinta, punto de imprenta y borde de brocha, redibujados cada dos cuadros
export const ENERGY = { ninguno: 'Ninguno', rayo: 'Rayo', onda: 'Onda', estallido: 'Estallido', colmena: 'Colmena', engranes: 'Engranes', vidrio: 'Vidrio', vortice: 'Vórtice', corte: 'Corte 45°' };
export const COMIC_F = /* glsl */`precision highp float; precision highp int;
in vec2 vUv; out vec4 o; uniform sampler2D uTex,uWord; uniform vec2 uPx,uAt,uWordAt; uniform float uScale,uAsp,uBoil;
uniform vec3 uKey,uMid,uShade,uRim,uPop,uPaper;
uniform float uTone,uDots,uHatch,uInk,uShift,uEcho,uKirby,uCell; uniform int uFx,uFf; uniform vec2 uShake; uniform vec3 uWordS; uniform int uEn; uniform float uEf;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
vec4 T(vec2 u){ return textureLod(uTex,u,0.); }
mat2 rot(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
// punto de imprenta: el radio sale del tono en el centro de su celda
vec2 cellC(vec2 px, float a, float s, out float d){ vec2 g=rot(a)*px/s; d=length(fract(g)-.5); return (transpose(rot(a))*((floor(g)+.5)*s))*uScale*uPx; }
float aa(float r, float d, float s){ float w=.7/s; return smoothstep(r+w,r-w,d); }
vec2 par(vec2 u){ return (u-.5)*vec2(uAsp,1.); }
float edge(vec2 u, float w){ vec2 e=uPx*uScale*w; vec4 a=T(u+vec2(e.x,0.)),b=T(u-vec2(e.x,0.)),c=T(u+vec2(0.,e.y)),d=T(u-vec2(0.,e.y));
  float l=length(vec2(lum(a.rgb)-lum(b.rgb),lum(c.rgb)-lum(d.rgb))), m=length(vec2(a.a-b.a,c.a-d.a)), in_=min(min(a.a,b.a),min(c.a,d.a));
  return max(smoothstep(.45,.8,m),smoothstep(.2,.42,l)*in_); }
// rayas que salen del punto de impacto
float rays(vec2 u, float seed, float dens){ vec2 v=par(u)-par(uAt); float a=atan(v.y,v.x)*dens, r=length(v), i=floor(a), k=h2(vec2(i,seed)), w=abs(fract(a)-.5);
  return step(.42,k)*step(w,(r-.1-k*.32)*(.35+k*.7)); }
vec3 look(vec2 uv, vec2 px){
  float m=T(uv).a, far=1.-m; vec2 dir=normalize(vec2(1.,.4)), sh=dir*uPx*uScale*uShift*(1.6+7.*far);
  vec3 c=vec3(T(uv+sh).r,T(uv).g,T(uv-sh).b); float d;
  float l=lum(c);
  if(uTone>.01){ float n=4., q=l*n, s=(floor(q)+smoothstep(.36,.64,fract(q)))/n; vec3 p=c*(s+.03)/(l+.03); p=mix(vec3(lum(p)),p,1.28); c=mix(c,p,uTone); }
  if(uDots>.01){ vec2 cu=cellC(px,.42,uCell,d); float lc=lum(T(cu).rgb), t=1.-smoothstep(.06,.62,lc); c=mix(c,c*mix(uShade,vec3(1.),.12)*1.15,aa(.72*sqrt(t),d,uCell)*step(.03,t)*uDots*.85);
    cu=cellC(px,1.18,uCell,d); lc=lum(T(cu).rgb); t=smoothstep(.55,.95,lc); c=mix(c,mix(uKey,vec3(1.),.5),aa(.6*sqrt(t),d,uCell)*step(.03,t)*uDots*.75); }
  if(uHatch>.01){ float ls=lum(T(uv).rgb), w=(ns(px*.05+uBoil)-.5)*3., s=uCell*1.05; float a=abs(fract((px.x+px.y+w)/s*.7)-.5), b=abs(fract((px.x-px.y+w)/s*.7)-.5);
    float k=smoothstep(.34,.2,ls)*.3, k2=smoothstep(.2,.08,ls)*.26; c=mix(c,uShade*.25,max(step(a,k),step(b,k2))*uHatch*mix(.35,1.,m)); }
  if(uEcho>.01&&m<.6){ // siluetas corridas, como una plancha mal puesta
    for(int i=3;i>0;i--){ float k=float(i); vec2 q=uv-vec2(.034*k,-.009*k)*uEcho/vec2(uAsp,1.); float e=T(q).a; cellC(px,.3+k*.5,uCell*1.15,d);
      vec3 t=i==1?uRim:i==2?uPop:uMid; c=mix(c,t,step(.5,e)*(1.-m)*mix(aa(.5,d,uCell),1.,.45)*min(1.,uEcho*1.4)*(1.-.16*k)); } }
  if(uKirby>.01){ // nubes de puntos de energía en el fondo
    float f=ns(par(uv)*2.4+3.+vec2(0.,uBoil*.01))+.35*ns(par(uv)*7.)+(uKirby-.7)*.4; for(int i=0;i<2;i++){ float s=i==0?17.:10.; vec2 g=px/s+float(i)*3.7, id=floor(g); float r=h2(id+float(i)*9.); float t=smoothstep(i==0?.8:.93,i==0?1.12:1.2,f+r*.16);
      float q=length(fract(g)-.5-(vec2(r,h2(id+4.))-.5)*.35); float on=aa(.52*sqrt(t),q,s)*step(.02,t)*(1.-m)*min(1.,uKirby*2.); c=mix(c,i==0?uShade*.3:mix(uPop,uRim,step(.55,ns(px*.02))),on); } }
  if(uInk>.01){ vec2 j=(vec2(ns(px*.07+uBoil),ns(px*.07+9.+uBoil))-.5)*uPx*uScale*3.; c=mix(c,uShade*.16,edge(uv+j,.5+1.5*uInk)*min(1.,uInk*2.)); }
  return c; }
float flat2(vec2 u, float t){ return smoothstep(t-.03,t+.03,lum(T(u).rgb)); }
vec3 treat(int fx, vec2 uv, vec2 px, vec3 c){
  float m=T(uv).a, l=lum(T(uv).rgb), seed=float(uFf/2), d; vec3 K=vec3(.02,.02,.03), Wh=vec3(1.);
  if(fx==1){ float r=rays(uv,seed,26.); vec3 b=mix(Wh,K,r); return mix(b,mix(K,Wh,step(.74,l)),step(.5,m)); }
  if(fx==2){ float r=rays(uv,seed+3.,34.); vec3 b=mix(K,mix(uPop,Wh,step(.5,h2(vec2(seed,2.)))),r); vec3 f=mix(Wh,K,step(l,.3)); f=mix(f,uPop,step(.3,l)*step(l,.5)); f=mix(f,Wh,edge(uv,1.6)); return mix(b,f,step(.5,m)); }
  if(fx==3){ cellC(px,.5,uCell*1.6,d); float r=length(par(uv)-par(uAt)); vec3 b=mix(uRim,uShade*.5,aa(clamp(r*.85,.0,.68),d,uCell*1.6)); b=mix(b,Wh,rays(uv,seed+5.,18.)); vec3 f=mix(uShade*.3,uPop,flat2(uv,.34)); f=mix(f,Wh,step(.8,l)); return mix(b,mix(f,K,edge(uv,2.)),step(.5,m)); }
  if(fx==4){ vec2 e=vec2(.022/uAsp,.008); vec3 p=vec3(.985,.97,.92); vec2 a=uv-e,b=uv+e,k=uv+vec2(0.,-e.y); // tres tintas corridas
    float A=(1.-flat2(a,.5))*T(a).a, B=(1.-flat2(b,.62))*T(b).a, Y=T(k).a; cellC(px,.3,uCell*1.2,d); float sc=mix(1.,aa(.46,d,uCell*1.2),.7);
    p*=mix(Wh,vec3(1.,.86,.12),Y); p*=mix(Wh,vec3(.05,.78,.95),A*sc); p*=mix(Wh,vec3(.95,.12,.5),B*mix(1.,.55,step(.4,l))); p=mix(p,K,max(edge(uv,1.7),step(l,.16)*step(.5,m))); return mix(p,vec3(.05,.78,.95),rays(uv,seed+7.,20.)*(1.-Y)*.8); }
  if(fx==6){ vec3 s=vec3(0.); for(int i=0;i<8;i++) s+=T(mix(uv,uAt,float(i)*.035)).rgb; s/=8.; s=mix(c,s*1.2,.75*(1.-m*.6)); return mix(s,Wh,rays(uv,seed+2.,30.)*(1.-m)); }
  if(fx==8){ vec3 n=mix(uShade*.22,uRim*.5,.25), b=n; float r=rays(uv,seed+4.,46.), g=length(par(uv)-par(uAt)); b=mix(b,uRim,rays(uv,seed+9.,26.)*.75); b=mix(b,Wh,r); b=mix(b,Wh,smoothstep(.16,.02,g)); vec3 f=T(uv).rgb*1.12; vec2 e=uPx*uScale*3.4; float bo=1.-min(min(T(uv+vec2(e.x,0.)).a,T(uv-vec2(e.x,0.)).a),min(T(uv+vec2(0.,e.y)).a,T(uv-vec2(0.,e.y)).a)); f=mix(f,Wh,smoothstep(.4,.7,bo)); return mix(b,f,step(.5,m)); }
  if(fx==9){ float g=length(par(uv)-par(uAt)), r=rays(uv,seed,40.); vec3 b=mix(uRim*1.1,Wh,smoothstep(.75,.1,g)); b=mix(b,mix(uRim,K,.75),r); vec3 f=mix(uShade*.5,Wh,smoothstep(.55,.6,l)); f=mix(f,uRim,smoothstep(.3,.34,l)*(1.-smoothstep(.55,.6,l))); return mix(b,mix(f,K,edge(uv,1.5)),step(.5,m)); }
  if(fx==7){ vec3 b=mix(uRim*.55,uShade,.35); float e=max(edge(uv,1.4),edge(uv+vec2(.006,.003),1.)*.6); cellC(px,.42,uCell*1.4,d); vec3 f=mix(K,b,aa(.45*step(.3,l),d,uCell*1.4)); return mix(mix(mix(K,b,.6*rays(uv,seed+1.,14.)),f,step(.5,m)),mix(Wh,uPop,step(.5,h2(vec2(seed,8.)))),e); }
  return c; }
// una forma con cuerpo de color, trama, borde de tinta y su plancha corrida. s: distancia (negativo es adentro)
vec3 inked(vec3 c, float s, float s2, vec3 col, vec3 dot_, vec2 px, float w){ float d; cellC(px,.6,uCell*1.3,d); float f=.004;
  c=mix(c,uRim,smoothstep(f,-f,s2-w)*.9); c=mix(c,vec3(.02,.02,.03),smoothstep(f,-f,s-w));
  vec3 b=mix(col,dot_,aa(clamp(.62+s*9.,0.,.6),d,uCell*1.3)); return mix(c,b,smoothstep(f,-f,s)); }
float bolt(vec2 v, float a0, float len, float seed){ float r=length(v), a=atan(v.y,v.x)-a0; a=mod(a+3.14159,6.28318)-3.14159; float k=r*10., i=floor(k), f=fract(k);
  float z=mix(h2(vec2(i,seed)),h2(vec2(i+1.,seed)),f)-.5; float w=.052*(1.-r/len)*(1.-.6*f)*smoothstep(.12,.3,r); return r>len||r<.14?1.:abs(a*r-z*.2)-max(w,0.); }
float gear(vec2 v, float R, float n, float a){ float r=length(v), t=cos((atan(v.y,v.x)+a)*n); float e=R*(1.+.13*smoothstep(-.35,.35,t)); return max(r-e,R*.34-r); }
float ease(float k){ k=clamp(k,0.,1.); return 1.-pow(1.-k,3.); }
vec3 energy(vec2 uv, vec2 px, vec3 c){
  float k=uEf, m=smoothstep(.4,.6,T(uv).a), sd=floor(k/2.), out_=1.-smoothstep(10.,14.,k); vec2 v=par(uv)-par(uAt), off=vec2(.016,-.01);
  vec2 wob=(vec2(ns(px*.035+sd*7.),ns(px*.035+40.+sd*7.))-.5)*.03; vec2 q=v+wob; float r=length(q), an=atan(q.y,q.x), dry=ns(vec2(an*9.,r*60.)+sd*5.); vec3 e=c, W=vec3(1.);
  if(uEn==1){ float g=ease((k+1.)/4.)*1.25*out_; float s=1.,s2=1.; for(int i=0;i<7;i++){ float f=float(i), a=f*.8976+h2(vec2(f,sd))*.7, L=g*(.55+.45*h2(vec2(f,3.))); s=min(s,bolt(q,a,L,f*3.+sd)); s2=min(s2,bolt(q+off,a,L,f*3.+sd)); }
    e=inked(c,s,s2,uPop,W,px,.011); return mix(e,c,m*(sd<1.?.0:1.)*step(.12,r)); }
  if(uEn==2){ for(int i=0;i<3;i++){ float t=k-float(i)*2.; if(t<0.) continue; float R=ease(t/9.)*(1.25-.18*float(i)), w=.085*(1.-t/11.); if(w<.004) continue; float s=abs(r-R)-w*(.55+.6*dry), s2=abs(length(q+off)-R)-w*.8; if(dry<.2) s=.1; e=inked(e,s,s2,i==1?uRim:uPop,i==1?W:mix(uPop,vec3(.95,.12,.5),.75),px,.009); } return mix(e,c,m); }
  if(uEn==3){ float g=ease((k+1.)/4.)*(.75+k*.02)*out_; for(int i=2;i>=0;i--){ float f=float(i), n=11.+2.*f, a=(an/6.28318+.5)*n+sd*.37+f*.3, id=mod(floor(a),n), tri=abs(fract(a)-.5)*2.; float R=g*(.5+.25*f)*(.62+h2(vec2(id,f+sd))*.5*0.+mix(.62,0.,pow(tri,.8))*(.6+.7*h2(vec2(id,f+sd)))); float s=(r-R)*.6;
      e=inked(e,s,s-.01,i==2?uShade*1.4:i==1?uPop:W,i==2?uRim:i==1?vec3(.95,.12,.5):uKey,px,.009); } return mix(e,c,m); }
  if(uEn==4){ float s=.085, R=.12+k*.08; vec2 p=v/s, a=vec2(1.,1.7320508), h1=mod(p,a)-a*.5, h3=mod(p-a*.5,a)-a*.5, g=dot(h1,h1)<dot(h3,h3)?h1:h3, id=p-g; float rc=length(id)*s, band=smoothstep(.36,.05,abs(rc-R))*(1.-smoothstep(9.,14.,k)); if(band<.03) return c;
    vec2 ag=abs(g); float hx=max(dot(ag,vec2(.5,.8660254)),ag.x); vec2 cu=uAt+id*s/vec2(uAsp,1.)+normalize(id+.001)*band*.02; vec3 t=T(cu).rgb; float l=lum(t), rn=h2(id+3.); vec3 cc=rn<.33?uPop:rn<.66?uRim:t*1.4; cellC(px,.4,uCell*1.2,k); cc=mix(cc,uShade*.5,aa(.6*(1.-l),k,uCell*1.2)); 
    float sz=.5*mix(.25,1.02,band); return mix(mix(c,vec3(.02,.02,.03),step(hx,sz)*step(.06,band)),cc,step(hx,sz-.055)); }
  if(uEn==5){ float g=ease((k+2.)/5.)*out_, a=k*.11; vec2 A=q-vec2(-.2,.13), B=q-vec2(.42,-.12); float RA=.42*g+.001, RB=.25*g+.001; // distinto tamaño, mismo paso de diente
    e=inked(e,gear(B,RB,9.,-a*15./9.+.2),gear(B+off,RB,9.,-a*15./9.+.2),uRim,uShade,px,.01); e=inked(e,gear(A,RA,15.,a),gear(A+off,RA,15.,a),uPop,vec3(.95,.12,.5),px,.011); return mix(e,c,m); }
  if(uEn==7){ float g=ease((k+1.)/6.)*1.3*out_, n=5., a=an/6.28318*n+log(r+.06)*1.7-k*.22, f=fract(a)-.5, id=mod(floor(a),n), w=.3*smoothstep(g,g*.35,r)*smoothstep(.03,.2,r); float s=(abs(f)-w*(.55+.6*ns(vec2(r*9.,f*22.)+id*7.+sd)))*r*.75; if(r>g) return c;
    e=inked(c,s,s-.008,mod(id,2.)<.5?uPop:id<2.?uRim:W,uShade,px,.008); return mix(e,c,m); }
  return c; }
// vidrio y corte mueven la imagen misma. Devuelve grieta en z
vec3 breakUv(vec2 uv){ float k=uEf; vec2 v=par(uv)-par(uAt); vec3 R=vec3(uv,0.);
  if(uEn==6){ float g=smoothstep(12.,3.,k)*min(1.,k*.6+.3), b1=9.,b2=9.,ds; vec2 best=vec2(0.); float r=length(v), a=atan(v.y,v.x)/6.28318*9., rr=log(r*6.+1.)*2.1; vec2 p=vec2(a,rr), i=floor(p);
    for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 id=i+vec2(x,y), h=vec2(mod(id.x,9.),id.y), o_=id+vec2(h2(h),h2(h+5.))*.8+.1; ds=length((p-o_)*vec2(1.,.9)); if(ds<b1){ b2=b1; b1=ds; best=h; } else if(ds<b2) b2=ds; }
    vec2 o2=(vec2(h2(best+2.),h2(best+8.))-.5)*g; vec2 w=v-o2*.13-normalize(v+.001)*g*.03; w=rot(o2.x*.4)*w; R=vec3((w+par(uAt))/vec2(uAsp,1.)+.5,smoothstep(.07,.02,b2-b1)*g+.0); }
  if(uEn==8){ float g=ease(k/3.)*(1.-smoothstep(7.,12.,k)), s=dot(v,vec2(.70711,-.70711))+(ns(uv*vec2(40.)+floor(k/2.))-.5)*.014, w=.13*g; if(abs(s)<w) R.z=2.+abs(s)/max(w,.001); else R.xy=((v-sign(s)*(vec2(.70711,.70711)*.1*g+vec2(.70711,-.70711)*w))+par(uAt))/vec2(uAsp,1.)+.5; }
  return R; }
void main(){ vec2 px=gl_FragCoord.xy/uScale, uv=vUv+uShake*uPx*uScale; vec3 br=uEn>0&&uFx!=5?breakUv(uv):vec3(uv,0.); uv=br.xy; vec3 c; vec3 K=vec3(.02,.02,.03);
  if(uFx==5){ // tres viñetas cortadas en diagonal; entra una por cuadro
    bool tall=uAsp<1.25; float q=tall?vUv.y+(vUv.x-.5)*.26:vUv.x+(vUv.y-.5)*.3; q=clamp(q,.0,.9999); float w=tall?q*3.:q*3.; int i=int(w), n=tall?2-i:i; float f=fract(w);
    vec2 cc=tall?vec2(.5,(float(i)+.5)/3.):vec2((float(i)+.5)/3.,.5); vec2 ctr=n==0?uAt:n==1?vec2(.5,.52):mix(uAt,vec2(.5,.42),.6); float z=n==0?.36:n==1?.8:.52; vec2 u=ctr+(vUv-cc)*z; 
    c=n>uFf-1?K:n==0?treat(3,u,px,K):n==1?look(u,px):treat(2,u,px,K);
    float b=min(f,1.-f)*(tall?uAsp>.0?1./uPx.y:1.:1./uPx.x)/3./uScale; if((i>0||f>.5)&&(i<2||f<.5)) c=mix(vec3(1.),c,smoothstep(2.5,3.5,b)); }
  else { bool plain=uFx==1||uFx==2||uFx==3||uFx==4||uFx>=7; c=plain?K:look(uv,px); if(uFx>0) c=treat(uFx,uv,px,c); }
  if(uEn>0&&uFx!=5) c=energy(uv,px,c);
  if(br.z>1.9){ float d, t=br.z-2.; cellC(px,.785,uCell*1.5,d); c=t>.86?K:t>.72?vec3(1.):mix(uPop,vec3(.95,.12,.5),aa(.62*(1.-t),d,uCell*1.5)); }
  else if(br.z>.01) c=mix(c,br.z>.55?vec3(1.):K,smoothstep(.05,.3,br.z));
  if(uWordS.x>.001){ vec2 v=rot(uWordS.y)*(par(vUv)-par(uWordAt))/uWordS.x; vec2 w=v*vec2(1.,2.5)+.5; vec2 e=vec2(.012,.012);
    #define WT(p) (all(greaterThan(p,vec2(0.)))&&all(lessThan(p,vec2(1.)))?texture(uWord,p):vec4(0.))
    vec4 a=WT(w+e), b=WT(w-e), t=WT(w); c=mix(c,uRim,a.a*uWordS.z); c=mix(c,vec3(.95,.12,.5),b.a*uWordS.z); c=mix(c,t.rgb/max(t.a,.001),t.a); }
  o=vec4(c,1.); }`;

// La palabra del golpe, dibujada a mano en un canvas de 5:2
export function drawWord(cv, text, { pop = '#fdcc0d', ink = '#050505', hi = '#ffffff' } = {}) {
  const W = cv.width = 1000, H = cv.height = 400, g = cv.getContext('2d'); g.clearRect(0, 0, W, H); if (!text) return;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'miter'; g.miterLimit = 3;
  const t = [...text.toUpperCase()]; let s = 230; const F = k => `900 ${k}px Orbitron, "Arial Black", sans-serif`, wd = () => t.reduce((a, c, i) => a + g.measureText(c).width * (1 + .1 * Math.sin(i * 2.1)), 0);
  g.font = F(s); s = Math.min(s, s * 860 / wd()); g.font = F(s); let x = W / 2 - wd() / 2; const L = t.map((c, i) => { const k = 1 + .1 * Math.sin(i * 2.1), w = g.measureText(c).width * k, r = { c, k, x: x + w / 2, y: H / 2 + Math.sin(i * 1.7) * 14, a: Math.sin(i * 3.3) * .07 }; x += w; return r; });
  const each = f => { for (const l of L) { g.save(); g.translate(l.x, l.y); g.rotate(l.a); g.transform(1, 0, -.16, 1, 0, 0); g.scale(l.k, l.k * 1.15); f(l.c); g.restore(); } };
  g.lineWidth = s * .3; g.strokeStyle = hi; each(c => g.strokeText(c, 0, 0)); g.lineWidth = s * .19; g.strokeStyle = ink; each(c => { g.strokeText(c, 0, 0); g.strokeText(c, s * .05, s * .06); });
  g.fillStyle = pop; each(c => g.fillText(c, 0, 0));
  const k = document.createElement('canvas'); k.width = W; k.height = H; const h = k.getContext('2d'); h.font = g.font; h.textAlign = 'center'; h.textBaseline = 'middle'; h.fillStyle = hi;
  for (const l of L) { h.save(); h.translate(l.x, l.y); h.rotate(l.a); h.transform(1, 0, -.16, 1, 0, 0); h.scale(l.k, l.k * 1.15); h.fillText(l.c, 0, 0); h.restore(); }
  const p = document.createElement('canvas'); p.width = W; p.height = H; const d = p.getContext('2d'); d.fillStyle = hi; for (let y = 60, n = 0; y < H * .56; y += 11, n++) for (let q = n % 2 ? 7 : 0; q < W; q += 14) { d.beginPath(); d.arc(q, y, 6.4 * Math.max(0, 1 - (y - 60) / (H * .42)), 0, 7); d.fill(); }
  d.globalCompositeOperation = 'destination-in'; d.drawImage(k, 0, 0); g.drawImage(p, 0, 0);
}

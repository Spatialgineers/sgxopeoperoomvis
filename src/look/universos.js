// Los estilos del Multiverso de Brawlrikua (Spatialgineers): cada función pinta la imagen ya dibujada.
// Copiados de ese estudio. Allá cada peleador va en su capa y el estilo sabe si pinta figura o fondo con el uniform `uFondo`;
// aquí `uFondo` sale de la silueta de las piezas, así que en un solo pase las piezas llevan un universo y el mundo otro.
export const UNIVERSOS = { anime: 'Anime', pintura: 'Pintura', comic: 'Cómic', manga: 'Manga', acuarela: 'Acuarela', grabado: 'Grabado', pixel: 'Píxel', neon: 'Neón' };
export const COMUN = /* glsl */`float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
mat2 rot(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 sat(vec3 c,float k){ return max(mix(vec3(lum(c)),c,k),0.); }
vec3 tono(vec3 c){ float x=min(c.r,min(c.g,c.b)), f=x<.08?x-6.25*x*x:.04; c-=f; float p=max(c.r,max(c.g,c.b)); if(p>.76){ float d=.24, q=1.-d*d/(p+d-.76); c*=q/p; float g=1.-1./(.15*(p-q)+1.); c=mix(c,vec3(q),g); } c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }`;
export const LINEA = /* glsl */`vec4 T(vec2 u){ return textureLod(uTex,u,0.); }
float Z(vec2 u){ return 200./(400.-textureLod(uDep,u,0.).r*399.5); }
vec4 kuwa(vec2 u,float st){ vec2 e=uPx*uE*st; vec4 best=vec4(0.); float mv=1e9; for(int k=0;k<4;k++){ vec2 s=vec2((k&1)==0?-1.:1.,(k>>1)==0?-1.:1.); vec4 m=vec4(0.); vec3 q=vec3(0.); for(int i=0;i<3;i++) for(int j=0;j<3;j++){ vec4 c=T(u+s*vec2(i,j)*e); m+=vec4(c.rgb*c.a,c.a); q+=c.rgb*c.rgb*c.a; } float w=max(m.a,1e-3); vec3 a=m.rgb/w; q=abs(q/w-a*a); float v=q.r+q.g+q.b+(9.-m.a)*.02; if(v<mv){ mv=v; best=vec4(a,m.a/9.); } } best.a=T(u).a; return best; }
// línea: el borde de la figura, los pliegues que dice la profundidad y los cambios fuertes de tono
float linea(vec2 u,float w){ vec2 x=vec2(uPx.x*uE*w,0.), y=vec2(0.,uPx.y*uE*w); vec4 a=T(u+x),b=T(u-x),c=T(u+y),d=T(u-y); float m=length(vec2(a.a-b.a,c.a-d.a)), z=Z(u), q=abs(Z(u+x)+Z(u-x)-2.*z)+abs(Z(u+y)+Z(u-y)-2.*z), k=mix(.075,z*.022,uFondo);
 float in_=min(min(a.a,b.a),min(c.a,d.a)), l=length(vec2(lum(a.rgb)-lum(b.rgb),lum(c.rgb)-lum(d.rgb))); return max(smoothstep(.45,.8,m),in_*max(smoothstep(k,k*2.2,q),smoothstep(.30,.52,l)*mix(.85,.45,uFondo))); }
vec2 celda(vec2 px,float a,float s,out float d){ vec2 g=rot(a)*px/s; d=length(fract(g)-.5); return (transpose(rot(a))*((floor(g)+.5)*s)); }
float aa(float r,float d,float s){ float w=.7/(s*uE); return smoothstep(r+w,r-w,d); }`;
/** Cada uno deja su color en `o`. */
export const CUERPOS = {
  pintura: /* glsl */`void main(){ vec2 px=gl_FragCoord.xy/uE, w=(vec2(ns(px*.09+uB),ns(px*.09+40.+uB))-.5)*uPx*uE*5.; vec4 k=kuwa(vUv+w,2.4); float a=smoothstep(.4,.6,k.a); vec3 c=sat(k.rgb,1.22); c=mix(c,c*vec3(.8,.78,1.1)+vec3(.03,.02,.07),1.-smoothstep(.05,.35,lum(c))); o=vec4(c*(.93+.14*ns(px*vec2(.9,.12))),a); }`,
  comic: /* glsl */`void main(){ vec2 px=gl_FragCoord.xy/uE-uAnc/uE; vec2 sh=normalize(vec2(1.,.4))*uPx*uE*mix(1.1,2.6,uFondo); vec4 k=kuwa(vUv,1.3); float a=smoothstep(.45,.6,k.a), d; vec3 c=vec3(mix(k.r,T(vUv+sh).r,.85),k.g,mix(k.b,T(vUv-sh).b,.85));
  float l=lum(c), n=4., q=l*n, s=(floor(q)+smoothstep(.36,.64,fract(q)))/n; c=sat(c*(s+.03)/(l+.03),1.42);
  float ce=4.6; vec2 cu=(celda(px,.42,ce,d)+uAnc/uE)*uE*uPx; float t=1.-smoothstep(.05,.55,lum(T(cu).rgb)); c=mix(c,c*vec3(.30,.26,.52),aa(.70*sqrt(t),d,ce)*step(.03,t)*.8);
  cu=(celda(px,1.18,ce,d)+uAnc/uE)*uE*uPx; t=smoothstep(.55,.95,lum(T(cu).rgb)); c=mix(c,vec3(1.,.97,.86),aa(.58*sqrt(t),d,ce)*step(.03,t)*.75);
  float f=ns(px*.07+uB)-.5, h=abs(fract((px.x+px.y+f*4.)/5.4)-.5); c=mix(c,vec3(.05,.03,.09),step(h,smoothstep(.24,.06,l)*.32)*.85);
  vec2 j=(vec2(ns(px*.09+uB),ns(px*.09+9.+uB))-.5)*uPx*uE*2.2; float li=linea(vUv+j,mix(1.7,1.1,uFondo)); o=vec4(mix(c,vec3(.03,.02,.05),li),max(a,li)); }`,
  manga: /* glsl */`void main(){ vec2 px=gl_FragCoord.xy/uE-uAnc/uE; vec4 k=kuwa(vUv,1.2); float a=smoothstep(.45,.6,k.a), l=pow(lum(k.rgb),mix(.82,.50,uFondo)), d, m=max(k.r,max(k.g,k.b)), sa=(m-min(k.r,min(k.g,k.b)))/max(m,.01); vec3 c=vec3(.985);
  float ce=3.4; vec2 cu=(celda(px,.785,ce,d)+uAnc/uE)*uE*uPx; float lc=pow(lum(T(cu).rgb),mix(.82,.50,uFondo)), t=1.-smoothstep(.20,.62,lc); c=mix(c,vec3(.06),aa(.66*sqrt(t),d,ce)*step(.04,t)); c=mix(c,vec3(.04),smoothstep(.235,.205,l));
  c=mix(c,uTin,smoothstep(.72,.82,m)*smoothstep(.55,.7,sa)*.95); vec2 j=(vec2(ns(px*.08+uB),ns(px*.08+9.+uB))-.5)*uPx*uE*1.6; float li=linea(vUv+j,mix(1.35,.9,uFondo)); c=mix(c,mix(vec3(.02),vec3(.985),smoothstep(.2,.1,l)*(1.-uFondo)*.8),li); o=vec4(c,max(a,li)); }`,
  acuarela: /* glsl */`void main(){ vec2 px=gl_FragCoord.xy/uE-uAnc/uE, w=(vec2(ns(px*.05+uB*.3),ns(px*.05+30.+uB*.3))-.5)*uPx*uE*9.+(vec2(ns(px*.3),ns(px*.3+7.))-.5)*uPx*uE*2.5; vec4 k=kuwa(vUv+w,2.6); float a=smoothstep(.35,.62,k.a), ab=0.; for(int i=0;i<8;i++){ float f=float(i)*.785; ab+=T(vUv+w+vec2(cos(f),sin(f))*uPx*uE*5.).a; } ab/=8.;
  float li=linea(vUv+w*.5,.75), z=Z(vUv+w), bo=max(smoothstep(.95,.55,ab)*a*(1.-uFondo),uFondo*smoothstep(.02,.07,abs(z-Z(vUv+w+uPx*uE*4.))/z)); float man=ns(px*.028+uB*.2)*.7+ns(px*.09)*.3, gr=ns(px*.95)*.6+ns(px*2.1)*.4;
  vec3 pa=vec3(.975,.955,.90)*(.955+.06*gr), c=sat(k.rgb,1.35); float den=mix(.62,1.18,man)*(1.+bo*.75)*(.86+.28*gr); vec3 q=pa*exp(-(1.-c)*1.75*den); q=mix(q,q*vec3(.42,.36,.40),li*.62*step(.28,ns(px*.12))); o=vec4(q,max(a,li*.7)); }`,
  grabado: /* glsl */`void main(){ vec2 px=gl_FragCoord.xy/uE-uAnc/uE; vec4 k=kuwa(vUv,1.6); float a=smoothstep(.45,.6,k.a), l=pow(lum(k.rgb),.72), m=max(k.r,max(k.g,k.b)), sa=(m-min(k.r,min(k.g,k.b)))/max(m,.02), z=Z(vUv); vec2 di=rot(mix(.5,.12,uFondo))*vec2(0.,1.);
  float ph=dot(px,di)*mix(2.5,1.15,uFondo)+mix(z*30.,sin(px.x*.035)*3.,uFondo)+(ns(px*.10+uB)-.5)*2.2, s=.5+.5*sin(ph), t=clamp(l*mix(1.5,1.75,uFondo)-mix(.10,.04,uFondo),0.,1.); float ti=smoothstep(t-.16,t+.16,s)*step(.02,1.-t);
  vec3 pa=vec3(.955,.915,.82)*(.95+.07*ns(px*1.3)), ta=k.r>k.b?uTin2:uTin; vec3 c=mix(pa,ta*(.92+.12*ns(px*.6)),smoothstep(.22,.34,sa)*smoothstep(.10,.2,l)); c=mix(c,vec3(.085,.065,.075),ti); vec2 j=(vec2(ns(px*.1+uB),ns(px*.1+9.+uB))-.5)*uPx*uE*2.5; float li=linea(vUv+j,mix(1.6,1.,uFondo)); c=mix(c,vec3(.085,.065,.075),li); o=vec4(c*(.97+.05*ns(px*3.)),max(a,li)); }`,
  pixel: /* glsl */`vec4 P(vec2 g,float ce){ vec2 u=((g+.5)*ce*uE+uAnc)*uPx, e=uPx*uE*ce*.24; vec4 c=vec4(0.); for(int i=0;i<4;i++){ vec4 t=T(u+e*vec2((i&1)==0?-1.:1.,(i>>1)==0?-1.:1.)); c+=vec4(t.rgb*t.a,t.a); } return vec4(c.rgb/max(c.a,.001),c.a*.25); }
 void main(){ float ce=mix(2.3,3.6,uFondo); vec2 g=floor((gl_FragCoord.xy-uAnc)/(ce*uE)); vec4 t=P(g,ce); int x=int(mod(g.x,4.)),y=int(mod(g.y,4.)); int B[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); float b=(float(B[y*4+x])+.5)/16.-.5; vec3 c=sat(t.rgb,1.35); c=pow(c,vec3(.86)); float n=5.; c=clamp(floor(c*n+.5+b*.62)/n,0.,1.); c=mix(c,vec3(.09,.06,.16),step(lum(c),.05));
  float a=step(.5,t.a), v=0.; if(uFondo<.5&&a<.5){ v=max(max(step(.5,P(g+vec2(1,0),ce).a),step(.5,P(g-vec2(1,0),ce).a)),max(step(.5,P(g+vec2(0,1),ce).a),step(.5,P(g-vec2(0,1),ce).a))); } c=mix(c,vec3(.05,.03,.10),v); o=vec4(c,max(a,v)); }`,
  neon: /* glsl */`void main(){ vec2 px=gl_FragCoord.xy/uE; vec4 k=kuwa(vUv,1.1); float a=smoothstep(.45,.6,k.a), l=lum(k.rgb), li=linea(vUv,.8), h=max(li,max(linea(vUv+uPx*uE*vec2(1.6,0.),1.8),linea(vUv-uPx*uE*vec2(1.6,0.),1.8))*.42); vec3 t=mix(uTin,k.rgb*1.4,mix(.25,.55,uFondo)); float sc=.72+.28*step(.5,fract(px.y*.25+uB*.02));
  vec3 c=mix(vec3(.012,.016,.045),t*.55,floor(l*4.+.5)/4.*.85*sc); c+=t*h*mix(1.25,.65,uFondo)+vec3(1.)*li*.45; o=vec4(min(c,1.),max(a,max(li,h*.8*(1.-uFondo)))); }`,
};

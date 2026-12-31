// Lee los gestos de un cuerpo a partir de sus puntos (los 33 de MediaPipe Pose). No sabe nada de cámaras ni de pantallas: entran puntos con su hora y salen los mandos del juego.
//   const g=creaLector(); g.lee(puntos, puntosEnMetros, ancho/alto, segundos)  → {hay, listo, x, y, cubre, gestos:['pega',…], hacia, punos, lejos, cerca}
//   gestos: salta · pega · duro · gancho · poder · esquiva (agacharse hacia un lado, como un boxeador; hacia: −1 o 1). punos: qué manos contaron (0 izquierda, 1 derecha). lejos, cerca y brazos: para decirle que se acomode
// Aprende de quien juega: con cada puño y cada brinco que hace, se ajusta a su fuerza. Así también entiende a un niño o a quien se mueve suave, y no confunde a quien pega duro.
// x, y: hacia dónde va (de lado, inclinándose o dando un paso; abajo, agachándose). Todo se mide en anchos de hombro, así da igual si está cerca o lejos.
const N=0, HI=11, HD=12, CI=13, CD=14, MI=15, MD=16, KI=23, KD=24, RI=25, RD=26, TI=27, TD=28;
export const UMBRAL={ // en anchos de hombro (s), grados o segundos
 anda:.40, para:.25,                       // cuánto se mueve de su sitio para caminar, y a cuánto se detiene
 sube:.20, prisa:2.1, vuelve:.12,          // el brinco: altura y velocidad de los hombros, y a cuánto se vuelve a armar
 baja:.42, levanta:.28,                    // agacharse y levantarse
 tira:.080, ayuda:.055, frente:.05,        // el puño: cuánto se estira el brazo en .12 s (en largos de brazo); con menos basta si la mano además avanza hacia la cámara
 dos:.14, parejo:.68, junta:.075,          // los dos a la vez: cuánto cada uno, qué tan parejos, y cuánto se espera para saberlo
 vuelto:.045,                              // cuánto se tiene que recoger el brazo para poder tirar otro
 cruza:.22, descruza:.06,                  // muñecas cruzadas
 arriba:.30, abajo:.0,                     // las dos manos por encima de la nariz
 solo:.02,                                 // si el otro brazo no se ha movido ni esto, es un solo puño: sale enseguida
 esquiva:.34,                              // agacharse de lado: cuánto se tiene que correr del medio
 lejos:.075, cerca:.42,                    // el ancho de los hombros en la imagen: con menos está muy lejos, y con más, muy cerca
 paso:2.2 };                               // segundos corrido de su sitio, derecho: ya ese es su sitio nuevo
export function creaLector(U=UMBRAL){
 let H=[], base=null, quieto=0, S=0, x=0, y=0, aire=-9, armado=true, cubre=false, arriba=false, tCruz=0, tBaja=0; const br=[{armado:true,t:-9,tope:0,ve:0},{armado:true,t:-9,tope:0,ve:0}], pat=[{t:-9},{t:-9}]; let espera=null, calma=0, esq=-9, rodo=false, corrido=0, ve=1; // calma: hasta cuándo no se cuentan puños (los brazos vienen bajando o descruzándose)
 // lo que se aprende: la fuerza de sus puños y lo alto de sus brincos, con los últimos siete de cada uno
 const F_=[], A_=[]; let tira=U.tira, ayuda=U.ayuda, sube=U.sube, prisa=U.prisa, pico=null, salto=null; const medio=L=>[...L].sort((a,b)=>a-b)[L.length>>1], cab=(x,a,b)=>Math.min(b,Math.max(a,x));
 const aprende=(L,v)=>{ L.push(v); if(L.length>7) L.shift(); }; function ajusta(){ if(F_.length>2){ tira=cab(medio(F_)*.48,.070,.100); ayuda=tira*U.ayuda/U.tira; } if(A_.length>1){ sube=cab(medio(A_)*.46,.14,.24); prisa=cab(U.prisa*sube/U.sube,1.5,2.4); } }
 const mide3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const hace=s=>{ const t=H[H.length-1].t-s; let r=H[0]; for(const h of H){ if(h.t<=t+.004) r=h; else break; } return r; };
 function lee(l,w,asp,t){ const sale={hay:false,listo:!!base,x:0,y:0,cubre:false,gestos:[],hacia:0,punos:[],lejos:false,cerca:false,brazos:true,d:null}; if(!l||!w||l[HI][3]<.5||l[HD][3]<.5){ if(H.length&&t-H[H.length-1].t>.6){ H=[]; x=y=0; cubre=false; quieto=0; } return Object.assign(sale,{x:0,y:0}); }
  const p=i=>[(1-l[i][0])*asp,l[i][1],l[i][3]]; // como en un espejo: su derecha, a la derecha
  const a=p(HI), b=p(HD), m=[(a[0]+b[0])/2,(a[1]+b[1])/2], an=Math.hypot(a[0]-b[0],a[1]-b[1]); S=S?Math.max(an,S+(an-S)*.02):an; sale.hay=true; sale.lejos=S/asp<U.lejos; sale.cerca=S/asp>U.cerca;
  const brazo=(s,c,m_)=>{ const L=mide3(w[s],w[c])+mide3(w[c],w[m_]); return {ex:mide3(w[s],w[m_])/(L||1),al:w[s][1]-w[m_][1],fr:w[s][2]-w[m_][2],v:Math.min(l[c][3],l[m_][3])}; };
  const h={t,m,S,br:[brazo(HI,CI,MI),brazo(HD,CD,MD)],mu:[p(MI),p(MD)],na:p(N),pie:[TI,TD].map((k,i)=>({y:p(k)[1],x:p(k)[0],v:l[k][3],ro:p(i?RI:RD)[1]})),la:l[KI][3]>.5&&l[KD][3]>.5?m[0]-(p(KI)[0]+p(KD)[0])/2:null}; H.push(h); while(H.length>3&&H[1].t<t-.7) H.shift();
  // el sitio de donde parte: cuando se queda quieto medio segundo
  { const q=hace(.25), mv=Math.hypot(m[0]-q.m[0],m[1]-q.m[1])/S; quieto=mv<.10&&t-H[0].t>.2?quieto+Math.min(.1,t-(H.length>1?H[H.length-2].t:t)):0; ve+=(Math.min(l[MI][3],l[MD][3])-ve)*.06; sale.brazos=ve>.35; if(!base){ if(quieto>.5) base={x:m[0],y:m[1],la:h.la}; else return sale; } sale.listo=true; }
  const rx=(m[0]-base.x)/S, ry=(base.y-m[1])/S; // cuánto se movió, y cuánto subió
  if(Math.abs(rx)<.18) base.x+=(m[0]-base.x)*.01; if(Math.abs(ry)<.14) base.y+=(m[1]-base.y)*.02; else if(quieto>2.5&&!arriba) base.y+=(m[1]-base.y)*.05;
  // si dio un paso y ahí se quedó, derecho, ese es su sitio nuevo: así no camina solo quien se fue corriendo de a poquito mientras peleaba. Inclinado, no cuenta
  { const inclina=h.la!==null&&base.la!==null&&base.la!==undefined?Math.abs(h.la-base.la)/S:0; if(Math.abs(rx)>U.para&&inclina<.20){ if(!corrido) corrido=t; if(t-corrido>U.paso) base.x+=(m[0]-base.x)*.07; } else corrido=0; }
  // caminar
  x=x?(Math.abs(rx)<U.para?0:Math.sign(rx)):(Math.abs(rx)>U.anda?Math.sign(rx):0);
  // brincar
  const q1=hace(.10), dt=Math.max(.03,t-q1.t), vy=((q1.m[1]-m[1])/S)/dt; if(armado&&ry>sube&&vy>prisa){ armado=false; aire=t; salto=ry; sale.gestos.push('salta'); } if(!armado){ salto=Math.max(salto,ry); if(ry<U.vuelve||t-aire>.9){ armado=true; if(salto){ aprende(A_,salto); ajusta(); } salto=null; } }
  // agacharse
  if(ry<-U.baja){ if(!tBaja) tBaja=t; if(t-tBaja>.05){ if(!y&&!rodo&&Math.abs(rx)>U.esquiva&&t-esq>.6&&!cubre&&!arriba){ esq=t; rodo=true; sale.gestos.push('esquiva'); sale.hacia=Math.sign(rx); calma=Math.max(calma,t+.2); espera=null; } else if(!rodo) y=-1; } } else if(ry>-U.levanta){ y=0; tBaja=0; rodo=false; }
  // cruzar los brazos: la izquierda del lado derecho y al revés, a la altura del pecho o de la cara
  { const A=h.mu[0], B=h.mu[1], c=(A[0]-B[0])/S, alto=k=>k[1]>h.na[1]-.35*S&&k[1]<m[1]+1.05*S; const si=c>(cubre?U.descruza:U.cruza)&&alto(A)&&alto(B); if(si){ if(!tCruz) tCruz=t; cubre=cubre||t-tCruz>.06; } else { cubre=false; tCruz=0; } }
  // los dos brazos arriba: el poder, hacia donde esté inclinado
  { const A=h.mu[0][1]<h.na[1]-U.arriba*S, B=h.mu[1][1]<h.na[1]-U.arriba*S; if(A&&B){ if(!arriba){ arriba=true; espera=null; sale.gestos.push('poder'); } } else if(h.mu[0][1]>h.na[1]&&h.mu[1][1]>h.na[1]) arriba=false; }
  // los puños: el brazo se estira de golpe. Se espera un momento para saber si fue uno, los dos, o si iba para otra cosa (cruzarse o subir)
  // si el cuerpo entero se está moviendo, los brazos se estiran solos: ahí se pide más
  if(arriba) calma=t+.4; if(cubre) calma=t+.22; const p1=hace(.12), mas=Math.hypot(m[0]-p1.m[0],m[1]-p1.m[1])/S>.13?1.55:1; for(let i=0;i<2;i++){ const B=h.br[i], A=p1.br[i], P=br[i]; P.ve=B.ex-A.ex; P.vf=B.fr-A.fr; P.va=B.al-A.al; if(P.armado) P.tope=B.ex; else { P.tope=Math.max(P.tope,B.ex); if(P.tope-B.ex>U.vuelto||t-P.t>.45&&P.ve<.02) P.armado=true; }
   if(!cubre&&!arriba&&P.armado&&B.v>.3&&P.va>-.12&&t>calma&&(P.ve>=tira*mas||P.ve>=ayuda*mas&&P.vf>=U.frente*mas)){ P.armado=false; P.t=t; P.tope=B.ex; if(!espera) espera={i,t,m:[0,0],a:[0,0],c:0}; } }
  // lo más que se estiró en ese puño: de ahí sale su fuerza
  if(pico){ pico.v=Math.max(pico.v,br[pico.i].ve); if(t-pico.t>.16){ aprende(F_,pico.v); ajusta(); pico=null; } }
  const cr=(h.mu[0][0]-h.mu[1][0]-p1.mu[0][0]+p1.mu[1][0])/S; if(espera){ for(let i=0;i<2;i++){ espera.m[i]=Math.max(espera.m[i],br[i].ve); espera.a[i]=Math.max(espera.a[i],br[i].va); } espera.c=Math.max(espera.c,cr);
   if(cubre||arriba||espera.c>.5) espera=null; else if(t===espera.t&&br[1-espera.i].ve<U.solo&&br[espera.i].va<.06&&Math.abs(cr)<.16&&mas===1){ sale.gestos.push('pega'); sale.punos=[espera.i]; pico={i:espera.i,t,v:br[espera.i].ve}; espera=null; } else if(t-espera.t>=U.junta){ const [a_,b_]=espera.m, k=a_>b_?0:1, sube_=i=>espera.a[i]>.18; if(sube_(k)){ const mano=h.mu[k][1]<h.na[1]-.1*S; if(sube_(1-k)&&espera.m[1-k]>.12){ if(t-espera.t>.35) espera=null; } else if(mano){ sale.gestos.push('gancho'); sale.punos=[k]; espera=null; } else if(t-espera.t>.3){ sale.gestos.push('pega'); sale.punos=[k]; espera=null; } } else { const dos=Math.min(a_,b_)>=U.dos&&Math.min(a_,b_)>=Math.max(a_,b_)*U.parejo; sale.gestos.push(dos?'duro':'pega'); sale.punos=dos?[0,1]:[k]; pico={i:k,t,v:br[k].ve}; espera=null; br.forEach(P=>{ if(P.ve>.05){ P.armado=false; P.t=t; } }); } } }
  // una patada: un pie sube de golpe hasta la rodilla del otro
  for(let i=0;i<2;i++){ const F=h.pie[i], a_=hace(.14).pie[i]; if(F.v>.6&&a_.v>.6&&F.y<F.ro+.10*S&&(a_.y-F.y)/S>.55&&t-pat[i].t>.5&&t-aire>.4){ pat[i].t=t; sale.gestos.push('duro'); } }
  Object.assign(sale,{x,y,cubre,arriba,enAire:t-aire<.55,d:{rx,ry,vy,S,quieto,br:h.br}}); return sale; }
 return {lee,get base(){ return base; },get suyo(){ return {tira,sube,prisa,punos:F_.length,brincos:A_.length}; },olvida(){ H=[]; base=null; quieto=0; S=0; x=y=0; cubre=arriba=false; espera=null; pico=salto=null; calma=0; esq=-9; rodo=false; corrido=0; ve=1; }}; } // lo aprendido se queda: es la misma persona

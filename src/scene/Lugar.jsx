// ==========================================
// EL MUNDO: mar, cielo, nubes gordas y cuatro lugares
// ==========================================
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { BRAND } from '../config.js';
import { CASA } from '../../almacen/indice.mjs';
import { LUGARES } from './lugares.js';
import { world } from '../core/instance.js';
import { ponLuz, toonifica } from './toon.js';
import { ponTinta } from './Tinta.jsx';
import { conEspejo } from './Brazo.jsx';
import { junta } from '../piezas/junta.js';
import { PIRATAS, barco, palma, roca, veta } from '../piezas/piratas.js';
import { tracker } from '../core/handTracker.js';

const PISO = -5, MAR = -7.3;

class SinPieza extends Component { // una pieza que no llega no tumba la escena
  state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  render() { return this.state.mal ? null : this.props.children; }
}

const sombras = (o, echa = true) => { o.traverse((c) => { if (c.isMesh) { c.castShadow = echa; c.receiveShadow = true; } }); return o; };
/** Lo que se arma aquí una vez y se bota al salir del lugar. */
function useHecho(hace, deps) {
  const o = useMemo(hace, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => o.traverse((c) => { if (c.isMesh) { c.geometry.dispose(); [].concat(c.material).forEach((m) => m.dispose()); } }), [o]);
  return o;
}

function Prop({ id, x, y, z, giro, k }) {
  const { scene } = useGLTF(`${CASA}/pieza/${id}.glb`);
  const obj = useMemo(() => sombras(toonifica(scene.clone(true))), [scene]);
  return <primitive object={obj} position={[x, y, z]} rotation-y={THREE.MathUtils.degToRad(giro)} scale={k} />;
}

// ---------- cielo: cúmulos pintados. Se hornea una vez por lugar en una textura, así no cuesta por cuadro ----------
const RUIDO = `float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<6;i++){ s += a*n2(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return s; }`;
const HORNO = `${RUIDO}
  uniform vec3 a, b, c, luz, medio, som, so, sol; uniform float cumulo, noche; varying vec2 v;
  // bultos de coliflor: círculos de varios tamaños que se suman
  float bultos(vec2 p){ float m = 0.; for(int k=0;k<4;k++){ float e = pow(2.05, float(k)); vec2 q = p*e + float(k)*17.3, i = floor(q); float best = 0.;
      for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = i+vec2(float(x),float(y)); float r = .55+.4*h2(g+9.); vec2 d = q-g-vec2(h2(g),h2(g+3.7)); best = max(best, 1.-dot(d,d)/(r*r)); } m += max(best,0.)/e; } return m*.56; }
  float nube(vec2 p, float base, float alto, float s){ float torre = alto*(.05+1.15*smoothstep(.42,.78,n2(vec2(p.x*1.15+s,s))))*(.65+.6*n2(vec2(p.x*2.3+s*3.,2.))), y = (p.y-base)/max(torre,.001);
    return bultos(p*vec2(4.2,5.)+s)*.62 + .95*(1.-y) - .5 - smoothstep(.12,-.05,y)*1.2; }
  void main(){
    float az = (v.x-.5)*6.28318, el = (v.y-.5)*3.14159; vec3 d = vec3(sin(az)*cos(el), sin(el), -cos(az)*cos(el)); float h = d.y;
    vec3 k = mix(c, b, smoothstep(-.02,.24,h)); k = mix(k, a, smoothstep(.18,.85,h));
    float m = max(dot(d, sol),0.); k = mix(k, so, pow(m,14.)*.5); k = mix(k, so, pow(m,120.)*.6);
    k = mix(k, min(vec3(1.), so*1.05), smoothstep(.99885,.9991,m));
    // cirros a brochazos, altos
    float ci = fbm(vec2(az*2.2+el*3.,el*15.))*smoothstep(.28,.6,h); k = mix(k, luz, smoothstep(.56,.8,ci)*.45*cumulo);
    vec2 ls = normalize(vec2(atan(sol.x,-sol.z)-az, asin(sol.y)-el)+1e-4)*.028;
    for(int i=0;i<3;i++){ float f = float(i), base = -.03+.015*f, alto = (i==0?.42:i==1?.27:.12)*cumulo; if(cumulo<.05) break; vec2 p = vec2(az*(1.+f*.35)*1.6+f*5.1, el*1.6*(1.+f*.2)); float s = f*7.7+2.;
      float n = nube(p,base,alto,s), n1 = nube(p+ls*1.6,base,alto,s), n3 = nube(p+ls*4.5,base,alto,s); float dentro = smoothstep(.0,.03,n); if(dentro<.01) continue;
      float l = clamp((n-n1)*3.2+(n-n3)*1.1+.42,0.,1.) + (fbm(p*9.)-.5)*.22; // de cara al sol, claro
      vec3 q = mix(som, medio, smoothstep(.16,.24,l)); q = mix(q, luz, smoothstep(.42,.5,l)); q = mix(q, vec3(1.)*max(luz,vec3(.0)), smoothstep(.72,.78,l)*.7);
      q = mix(q, c, (1.-f*.3)*smoothstep(.2,-.02,el)*.55); // el aire se come la base
      k = mix(k, q, dentro); }
    if(noche>.5){ vec2 g = v*vec2(520.,260.), i = floor(g); float e = step(.988,h2(i))*smoothstep(.5,.0,length(fract(g)-.5))*smoothstep(.05,.4,h); float tapa = step(.4,length(k-som)); k += e*vec3(.9,.95,1.)*smoothstep(.5,.2,dot(k,vec3(.33))); }
    gl_FragColor = vec4(k,1.); }`;
/** Dónde está el disco del sol o la luna: se ve, aunque la luz venga de más adelante para que las piezas no queden a contraluz. */
const DISCO = (L) => new THREE.Vector3(L.oscuro ? -0.42 : 0.52, L.oscuro ? 0.5 : L.id === 'puerto' ? 0.13 : 0.62, -1).normalize();
const crudo = (c) => { const k = new THREE.Color(c); k.convertLinearToSRGB(); return k; }; // el cielo se pinta en color de pantalla
function useCielo(L) {
  const gl = useThree((s) => s.gl);
  const rt = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: false, generateMipmaps: false }); t.texture.wrapS = THREE.RepeatWrapping;
    const u = { a: { value: crudo(L.cielo[0]) }, b: { value: crudo(L.cielo[1]) }, c: { value: crudo(L.cielo[2]) }, luz: { value: crudo(L.nubes[0]) }, medio: { value: crudo(L.nubes[1]) }, som: { value: crudo(L.nubes[2]) }, so: { value: crudo(L.sol) }, sol: { value: DISCO(L) }, cumulo: { value: L.cumulo }, noche: { value: L.id === 'monte' || L.id === 'barrio' ? 1 : 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: HORNO });
    const g = new THREE.PlaneGeometry(2, 2), q = new THREE.Mesh(g, m), e = new THREE.Scene(), antes = gl.getRenderTarget(); q.frustumCulled = false; e.add(q);
    gl.setRenderTarget(t); gl.render(e, new THREE.Camera()); gl.setRenderTarget(antes); g.dispose(); m.dispose();
    return t;
  }, [L, gl]);
  useEffect(() => () => rt.dispose(), [rt]);
  return rt.texture;
}
const LEE_CIELO = 'vec3 cieloEn(sampler2D t, vec3 d, float g){ return pow(texture2D(t, vec2(atan(d.x,-d.z)/6.28318+.5+g, asin(clamp(d.y,-1.,1.))/3.14159+.5)).rgb, vec3(2.2)); }';
const DERIVA = () => Math.sin(world.time * 0.006) * 0.012;

function Cielo({ tex }) {
  const u = useMemo(() => ({ t: { value: tex }, g: { value: 0 } }), [tex]);
  useFrame(() => { u.g.value = DERIVA(); });
  return (
    <mesh renderOrder={-10}>
      <sphereGeometry args={[250, 40, 28]} />
      <shaderMaterial key={tex.uuid} side={THREE.BackSide} depthWrite={false} uniforms={u}
        vertexShader="varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
        fragmentShader={`uniform sampler2D t; uniform float g; varying vec3 d; ${LEE_CIELO} void main(){ gl_FragColor = vec4(min(cieloEn(t, normalize(d), g), vec3(.9)), 1.); }`} />
    </mesh>
  );
}

// ---------- el mar: olas de verdad pintadas en planos; refleja el cielo de ese lugar ----------
function Mar({ L, tex }) {
  const u = useMemo(() => ({ t: { value: 0 }, g: { value: 0 }, cielo: { value: tex }, hondo: { value: new THREE.Color(L.mar[0]) }, medio: { value: new THREE.Color(L.mar[1]) }, claro: { value: new THREE.Color(L.mar[2]) }, so: { value: new THREE.Color(L.sol) }, sol: { value: DISCO(L) } }), [L, tex]);
  useFrame(() => { u.t.value = world.time; u.g.value = DERIVA(); });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={MAR}>
      <planeGeometry args={[520, 520, 150, 150]} />
      <shaderMaterial key={tex.uuid} uniforms={u}
        vertexShader={`uniform float t; varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); float f = smoothstep(9.,40.,length(p.xz));
            p.y += (sin(p.x*.11 + t*.9) + sin(p.z*.17 - t*.7 + p.x*.05)) * .36 * f; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`}
        fragmentShader={`uniform vec3 hondo, medio, claro, so, sol; uniform float t, g; uniform sampler2D cielo; varying vec3 w; ${RUIDO} ${LEE_CIELO}
          float menudo; float alto(vec2 p){ vec2 q = p + vec2(n2(p*.23+t*.12), n2(p*.23+7.-t*.1))*2.6; float a = 1.-abs(n2(q*vec2(.22,.42)+vec2(t*.12,t*.22))*2.-1.); float b = 1.-abs(n2(q*vec2(.62,1.1)-vec2(t*.2,-t*.34)+5.)*2.-1.); return a*a*.75 + b*b*.3*menudo + .12*(1.-menudo) + n2(p*1.3+t*.4)*.08*menudo; }
          void main(){ vec3 V = cameraPosition - w; float d = length(V.xz); V = normalize(V); float lejos = smoothstep(22., 120., d), e = .3 + d*.02; menudo = 1.-smoothstep(14., 55., d);
            float h = alto(w.xz), hx = alto(w.xz+vec2(e,0.)), hz = alto(w.xz+vec2(0.,e)); vec3 N = normalize(vec3((h-hx)/e*.8, 1., (h-hz)/e*.8)); N = normalize(mix(N, vec3(0.,1.,0.), lejos*.75));
            float fr = pow(1.-max(dot(N,V),0.), 4.); vec3 R = reflect(-V,N); R.y = abs(R.y)+.02; vec3 r = cieloEn(cielo, normalize(R), g);
            vec3 c = mix(hondo, medio, smoothstep(.38,.46,h)*.75+.12); c = mix(c, claro, smoothstep(.72,.77,h)*.5*(1.-lejos)); // dos planos de color y la cresta
            c = mix(c, r, clamp(fr*.75+.08, 0., .58));
            float s = max(dot(R, sol),0.), chispa = smoothstep(.972,.982,s + (n2(w.xz*vec2(.25,1.1)+t*.6)-.5)*.06); c = mix(c, so*1.1, chispa*.85); // el camino del sol
            float esp = smoothstep(.9,.96,h + n2(w.xz*1.7+t*.4)*.16)*menudo*(1.-lejos); c = mix(c, vec3(1.), esp*.75);
            c = mix(c, cieloEn(cielo, normalize(vec3(-V.x,.012,-V.z)), g), smoothstep(110., 245., d)); gl_FragColor = vec4(c,1.); }`} />
    </mesh>
  );
}

// ---------- la rosa de los vientos en el piso: se enciende con el Room ----------
function rosa() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.translate(512, 512); g.lineJoin = 'round';
  const aro = (r, w, col) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  aro(498, 8, '#fff'); aro(470, 3, '#fff'); aro(300, 5, '#fff'); aro(118, 9, '#fff');
  for (let i = 0; i < 72; i++) { g.save(); g.rotate((i * Math.PI) / 36); g.fillStyle = '#fff'; g.fillRect(-2, -466, 4, i % 6 ? 16 : 34); g.restore(); }
  for (let k = 0; k < 3; k++) for (let i = 0; i < [8, 4, 4][k]; i++) {
    g.save(); g.rotate([(i * Math.PI) / 4 + Math.PI / 8, (i * Math.PI) / 2 + Math.PI / 4, (i * Math.PI) / 2][k]); const L = [270, 360, 452][k], w = [22, 40, 56][k];
    g.beginPath(); g.moveTo(0, -L); g.lineTo(w, -128); g.lineTo(0, -118); g.closePath(); g.fillStyle = 'rgba(255,255,255,.95)'; g.fill();
    g.beginPath(); g.moveTo(0, -L); g.lineTo(-w, -128); g.lineTo(0, -118); g.closePath(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  }
  g.beginPath(); g.moveTo(16, -78); g.lineTo(-46, 10); g.lineTo(-6, 10); g.lineTo(-22, 78); g.lineTo(46, -16); g.lineTo(6, -16); g.closePath(); g.fillStyle = '#fff'; g.fill();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
function Rosa({ L }) {
  const tex = useMemo(rosa, []), ref = useRef(), brasa = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    const m = ref.current.material, on = world.room.active;
    brasa.set(on ? (world.room.kroom ? BRAND.YELLOW : L.room) : L.oscuro ? '#7fb6d8' : '#4a2a14');
    m.color.lerp(brasa, Math.min(1, dt * 5)); m.opacity += ((on ? 0.95 : 0.34) - m.opacity) * Math.min(1, dt * 5);
    ref.current.rotation.z += dt * (on ? 0.12 : 0);
  });
  return <mesh ref={ref} rotation-x={-Math.PI / 2} position={[0, PISO + 0.03, 0]}><circleGeometry args={[6.6, 72]} /><meshBasicMaterial map={tex} transparent opacity={0.3} depthWrite={false} toneMapped={false} /></mesh>;
}

// ---------- tablas ----------
function tablas(w, h, col) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); let s = 99; const az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const F = 9, a = 1024 / F, tono = (k, m = 0) => { const C = new THREE.Color(col).multiplyScalar(k); C.lerp(new THREE.Color('#6b5a86'), m); return `#${C.getHexString()}`; };
  for (let f = 0; f < F; f++) { let x = -az() * 700; while (x < 2048) {
    const l = 620 + az() * 620, k = 0.84 + az() * 0.3, y0 = f * a; g.save(); g.beginPath(); g.rect(x, y0, l, a); g.clip(); g.fillStyle = tono(k, az() * 0.14); g.fillRect(x, y0, l, a);
    for (let i = 0; i < 26; i++) { const y = y0 + az() * a, o = az(); g.globalAlpha = 0.1 + o * 0.26; g.strokeStyle = o > 0.72 ? tono(1.35) : tono(0.5, 0.12); g.lineWidth = 1 + az() * 4.5; const x1 = x + az() * l * 0.6, x2 = x1 + 90 + az() * l * 0.7; g.beginPath(); g.moveTo(x1, y); g.bezierCurveTo(x1 + (x2 - x1) * 0.3, y + (az() - 0.5) * 16, x1 + (x2 - x1) * 0.7, y + (az() - 0.5) * 16, x2, y + (az() - 0.5) * 6); g.stroke(); }
    if (az() > 0.45) { const nx = x + 90 + az() * (l - 180), ny = y0 + a * (0.3 + az() * 0.4); for (let i = 4; i > 0; i--) { g.globalAlpha = 0.34; g.strokeStyle = tono(0.42); g.lineWidth = 2.4; g.beginPath(); g.ellipse(nx, ny, i * 7, i * 4, 0, 0, 7); g.stroke(); } }
    g.globalAlpha = 0.5; g.fillStyle = tono(1.4); g.fillRect(x, y0 + 7, l, 3.5); g.globalAlpha = 0.42; g.fillStyle = tono(0.45, 0.2); g.fillRect(x, y0 + a - 13, l, 13);
    g.globalAlpha = 1; g.fillStyle = tono(0.2, 0.2); g.fillRect(x, y0, 6, a); for (const q of [26, a - 30]) for (const dx of [30, l - 26]) { g.beginPath(); g.arc(x + dx, y0 + q, 6, 0, 7); g.fill(); } g.restore(); x += l; }
    g.fillStyle = tono(0.18, 0.2); g.fillRect(0, f * a, 2048, 6); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 17, h / 8.5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const MADERA = /^#(8a4b22|5f3017|9a6236|5f3a22)$/i;
const en = (g, geo, m, x, y, z, r) => { if (m.userData.m === undefined) { m.userData.m = MADERA.test(`#${m.color.getHexString()}`); if (m.userData.m) m.userData.grano = veta(geo, 0.6); } const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (r) o.rotation.set(...r); g.add(o); return o; };
const piratas = (id, x, y, z, giro, k) => { const o = PIRATAS[id].crea(); o.position.set(x, y, z); o.rotation.y = giro; o.scale.setScalar(k); return o; };

function Cubierta() {
  const o = useHecho(() => {
    const g = new THREE.Group(), mad = S('#8a4b22'), osc = S('#5f3017'), oro = S('#ffc928', { metalness: 0.3 }), tela = S('#fff1d2', { side: THREE.DoubleSide }), soga = S('#d9a95f'), rojo = S('#d8342a');
    const piso = en(g, new THREE.BoxGeometry(34, 0.5, 18), S('#ffffff', { map: tablas(34, 18, '#d59a5b') }), 0, PISO - 0.25, -0.2); piso.userData.piso = true;
    en(g, new THREE.BoxGeometry(35, 0.6, 0.7), osc, 0, PISO - 0.3, 9); en(g, new THREE.BoxGeometry(34.4, 3, 0.4), mad, 0, PISO - 1.9, 9);
    // la borda, con balaustres torneados
    const bal = new THREE.LatheGeometry([[0, 0], [0.22, 0], [0.2, 0.15], [0.1, 0.32], [0.24, 0.85], [0.12, 1.35], [0.2, 1.6], [0, 1.65]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
    const nx = 26, inst = new THREE.InstancedMesh(bal, mad, nx + 20), M4 = new THREE.Matrix4();
    for (let i = 0; i < nx; i++) inst.setMatrixAt(i, M4.makeTranslation(-16 + (i * 32) / (nx - 1), PISO, -8.6));
    for (let i = 0; i < 20; i++) inst.setMatrixAt(nx + i, M4.makeTranslation(i < 10 ? -16.4 : 16.4, PISO, -7.6 + (i % 10) * 1.7)); g.add(inst);
    en(g, new THREE.BoxGeometry(34, 0.42, 0.75), osc, 0, PISO + 1.82, -8.6); en(g, new THREE.BoxGeometry(34, 0.12, 0.85), oro, 0, PISO + 2.08, -8.6);
    for (const x of [-16.4, 16.4]) en(g, new THREE.BoxGeometry(0.75, 0.42, 17), osc, x, PISO + 1.82, 0);
    // el palo mayor con su vela
    en(g, new THREE.CylinderGeometry(0.42, 0.62, 30, 20), mad, -11.6, 9, -5.4); for (const y of [-4.6, -1, 3.4]) en(g, new THREE.CylinderGeometry(0.7, 0.7, 0.35, 20), oro, -11.6, y, -5.4);
    en(g, new THREE.CylinderGeometry(0.2, 0.2, 15, 12), osc, -11.6, 6.6, -5, [0, 0, Math.PI / 2 + 0.04]);
    const v = new THREE.BoxGeometry(13.4, 9, 0.08, 20, 12, 1), P = v.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i) / 6.7, b = P.getY(i) / 4.5; P.setZ(i, P.getZ(i) - 1.9 * (1 - a * a) * (1 - b * b * 0.7)); } v.computeVertexNormals(); en(g, v, tela, -11.6, 11.2, -5);
    for (const [a, b] of [[[-16.2, PISO + 2, -7], [-12, 8, -5.4]], [[-14.4, PISO + 2, -8.4], [-11.8, 9, -5.4]], [[-7.6, PISO + 2, -8.5], [-11.4, 9, -5.4]], [[-5.6, PISO + 2, -8.5], [-11.3, 10, -5.4]]]) en(g, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 2, 0.055, 6), soga, 0, 0, 0);
    // el puesto del timón
    en(g, new THREE.CylinderGeometry(0.34, 0.6, 2.1, 18), osc, 11.8, PISO + 1.05, -5.6); g.add(piratas('pi-timon', 11.8, PISO + 2.9, -5, 0, 1.15));
    g.add(piratas('pi-barril', -13.6, PISO + 1.2, -2.6, 0.4, 1.2), piratas('pi-barril', -14.9, PISO + 1.05, -0.4, -0.5, 1.05), piratas('pi-cofre', 14.6, PISO, -2.4, -0.7, 1.15));
    for (const [x, y] of [[0, 0], [0, 0.17], [0, 0.34]]) en(g, new THREE.TorusGeometry(0.85 - y * 0.5, 0.13, 10, 30), soga, 14 + x, PISO + 0.12 + y * 1.2, 2.4, [Math.PI / 2, 0, 0]);
    return sombras(toonifica(junta(g)));
  }, []);
  return <primitive object={o} />;
}

/** Una loma tupida: copas de árbol de varios verdes, en una sola malla por verde. */
function monte(semilla) {
  const g = new THREE.Group(), o = new THREE.Object3D(); let s = semilla * 7331; const az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  ['#2c6b3f', '#3b8147', '#5b9a4a'].forEach((c, k) => {
    const n = 46, geo = roca(semilla + k, c).children[0].geometry, m = new THREE.InstancedMesh(geo, S(c), n);
    for (let i = 0; i < n; i++) { const a = az() * 6.28, d = Math.sqrt(az()) * 0.98, y = Math.sqrt(1 - d * d), r = 0.75 + az() * 0.75; o.position.set(-1.4 + Math.cos(a) * d * 7, 0.6 + y * (4 + k * 0.35), -0.8 + Math.sin(a) * d * 4.3); o.rotation.set(az() * 6, az() * 6, 0); o.scale.set(r * 1.25, r, r * 1.2); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
    g.add(m);
  });
  const d = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), S('#2c6b3f')); d.scale.set(7, 4.3, 4.3); d.position.set(-1.4, 0.3, -0.8); g.add(d); return g;
}

function Isla({ x, z, k = 1, palmas = 3, semilla = 1 }) {
  const o = useHecho(() => {
    const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18), S('#ffd98c')); a.scale.set(11, 2.4, 7); g.add(a); g.add(monte(semilla));
    for (let i = 0; i < palmas; i++) { const p = palma(5 + (i % 3), semilla * 7 + i); p.position.set(-5 + i * 3.6, 1.6 + (i % 2) * 1.8, 2.4 - (i % 2) * 2); p.rotation.y = i * 1.7; p.scale.setScalar(1.25); g.add(p); }
    for (let i = 0; i < 4; i++) { const r = roca(semilla + i * 3); r.position.set(-9 + i * 6.2, 0.2, 3.6 - (i % 2) * 1.4); r.scale.setScalar(1 + (i % 3) * 0.6); g.add(r); }
    return toonifica(junta(g));
  }, []);
  return <primitive object={o} position={[x, MAR, z]} scale={k} />;
}

function Barquito({ x, z, k = 1, giro = 0, vela }) {
  const o = useHecho(() => toonifica(junta(barco(vela ? { velaColor: vela } : {}))), []);
  const ref = useRef();
  useFrame(() => { const t = world.time * 0.8 + x; ref.current.position.y = MAR + 0.45 * k + Math.sin(t) * 0.13 * k; ref.current.rotation.set(Math.sin(t * 0.7) * 0.05, giro, Math.sin(t * 0.9) * 0.035); });
  return <primitive ref={ref} object={o} position={[x, MAR, z]} scale={k} />;
}

function Muelle() {
  const o = useHecho(() => {
    const g = new THREE.Group(), mad = S('#9a6236'), osc = S('#5f3a22'), soga = S('#e0b26b'); en(g, new THREE.BoxGeometry(26, 0.5, 16), S('#ffffff', { map: tablas(26, 16, '#b98556') }), 0, PISO - 0.25, 0);
    for (let i = 0; i < 6; i++) for (const z of [-7.8, 7.6]) { const x = -12.4 + i * 5; en(g, new THREE.CylinderGeometry(0.42, 0.48, z < 0 ? 5 : 3.4, 16), osc, x, PISO - (z < 0 ? 0.6 : 1.7), z); if (z < 0) { en(g, new THREE.TorusGeometry(0.47, 0.1, 8, 20), soga, x, PISO + 1.2, z, [Math.PI / 2, 0, 0]); if (i < 5) en(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, PISO + 1.2, z), new THREE.Vector3(x + 2.5, PISO + 0.2, z), new THREE.Vector3(x + 5, PISO + 1.2, z)), 14, 0.09, 8), soga, 0, 0, 0); } }
    en(g, new THREE.BoxGeometry(26.4, 0.35, 0.5), mad, 0, PISO - 0.2, 8.1);
    g.add(piratas('pi-barril', 10.6, PISO + 1.15, -3.6, 0.3, 1.15), piratas('pi-barril', 11.8, PISO + 1, -1.7, -0.4, 1), piratas('pi-ancla', -11.4, PISO + 1.9, -4.2, 0.5, 1.35));
    return sombras(toonifica(junta(g)));
  }, []);
  return <primitive object={o} />;
}

function Cueva() {
  const o = useHecho(() => {
    const g = new THREE.Group(), oro = S('#ffc928', { metalness: 0.3 }), P = (x, y, z, k, s, c) => { const r = roca(s, c); r.position.set(x, y, z); r.scale.set(...k); g.add(r); };
    const pis = en(g, new THREE.CylinderGeometry(17, 19, 2.4, 40), S('#c9a06a'), 0, PISO - 1.2, -1); pis.userData.piso = true;
    for (let i = 0; i < 15; i++) { const a = -1.75 + (i / 14) * 3.5; P(Math.sin(a) * 25, 0.5 + (i % 3) * 2, -Math.cos(a) * 25 - 2, [6.5, 13 + (i % 4) * 2, 5.5], 11 + i, i % 2 ? '#4a4470' : '#3b3a63'); }
    for (let i = 0; i < 9; i++) P(-24 + i * 6, 15.5 + (i % 2) * 1.6, -13 + (i % 3) * 3, [5.6, 3.6, 7], 40 + i, '#37325c');
    for (let i = 0; i < 13; i++) { const x = -17 + i * 2.9, h = 3 + ((i * 7) % 5) * 0.9; en(g, new THREE.ConeGeometry(0.55 + (i % 3) * 0.22, h, 9), S('#5a5488'), x, 13.6 - h / 2, -10 + (i % 4) * 2, [Math.PI, 0, 0]); }
    const azar = (() => { let s = 31; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    for (const [x, z, k] of [[-10.4, -5.4, 1], [10.6, -6, 1.15], [-13.6, -1.6, 0.7], [14, -1.4, 0.75], [2, -10.5, 1.2]]) {
      const m = en(g, new THREE.SphereGeometry(1, 26, 14), oro, x, PISO - 0.15, z); m.scale.set(3 * k, 1.7 * k, 2.2 * k);
      for (let i = 0; i < 34; i++) { const a = azar() * 6.28, d = Math.sqrt(azar()), c = en(g, new THREE.CylinderGeometry(0.26, 0.26, 0.09, 14), i % 4 ? oro : S('#d98a1a'), x + Math.cos(a) * d * 3.1 * k, PISO - 0.05 + 1.7 * k * Math.sqrt(Math.max(0, 1 - d * d)), z + Math.sin(a) * d * 2.3 * k); c.rotation.set((azar() - 0.5) * 1.6, 0, (azar() - 0.5) * 1.6); }
    }
    g.add(piratas('pi-cofre', -10, PISO + 1.35, -5, 0.5, 1.2), piratas('pi-bandera', 5.4, PISO + 3, -9.6, 0, 1.5));
    return sombras(toonifica(junta(g)));
  }, []);
  return <primitive object={o} />;
}

// Los pilares de la versión de AI Studio, en media luna detrás de la mesa.
const PILARES = [['pillar-story', '#5f8fd0'], ['pillar-showcase', '#00ddff'], ['pillar-spark', '#e0902a'], ['pillar-stage', '#fdcc0d'], ['pillar-system', '#a8b4c8'], ['pillar-synthesize', '#ffffff']];
function Pilar({ id, color, i }) {
  const { scene } = useGLTF(`./modelos/${id}.glb`), ref = useRef(), a = THREE.MathUtils.degToRad(-62 + i * 24.8);
  const o = useMemo(() => { const g = toonifica(scene.clone(true)), c = new THREE.Box3().setFromObject(g), t = c.getSize(new THREE.Vector3()), m = c.getCenter(new THREE.Vector3()), f = new THREE.Group(); g.position.sub(m); f.add(g); f.scale.setScalar(4.1 / Math.max(t.x, t.y, t.z)); return sombras(f); }, [scene]);
  useFrame(() => { ref.current.rotation.y = -a + Math.sin(world.time * 0.4 + i) * 0.25; ref.current.position.y = 0.9 + Math.sin(world.time * 0.8 + i * 1.1) * 0.16; });
  return <group position={[Math.sin(a) * 15.5, 0, -Math.cos(a) * 13 + 0.5]}><group ref={ref}><primitive object={o} /></group><mesh position={[0, -3.9, 0]}><cylinderGeometry args={[1.5, 1.8, 2.2, 6]} /><meshToonMaterial color="#1b2b4a" /></mesh><mesh position={[0, -2.76, 0]}><cylinderGeometry args={[1.52, 1.52, 0.09, 6]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh></group>;
}
function Craneo() { const { scene } = useGLTF('./modelos/calavera.glb'), o = useMemo(() => sombras(toonifica(scene.clone(true))), [scene]); return <primitive object={o} position={[10.4, PISO + 2.75, -5.4]} rotation={[-0.12, -0.45, 0.08]} scale={1.35} />; }
function Gremio() {
  const o = useHecho(() => { const g = new THREE.Group(), p = en(g, new THREE.CylinderGeometry(18, 19, 1.6, 6), S('#22355a'), 0, PISO - 0.8, -3); p.rotation.y = Math.PI / 6; const q = en(g, new THREE.CylinderGeometry(18.2, 18.2, 0.16, 6), S('#d79a30', { metalness: 1 }), 0, PISO - 0.2, -3); q.rotation.y = Math.PI / 6; const r = en(g, new THREE.CylinderGeometry(9, 9, 0.08, 48), S('#2e4877'), 0, PISO - 0.02, 0); r.receiveShadow = true; return sombras(toonifica(junta(g))); }, []);
  return <><primitive object={o} />{PILARES.map(([id, c], i) => <SinPieza key={id}><Suspense fallback={null}><Pilar id={id} color={c} i={i} /></Suspense></SinPieza>)}</>;
}

function Monte() {
  const o = useHecho(() => {
    const g = new THREE.Group(); const p = en(g, new THREE.CylinderGeometry(24, 26, 2.4, 48), S('#2f7a4a'), 0, PISO - 1.2, -6); p.userData.piso = true; const c = en(g, new THREE.CylinderGeometry(8, 8, 0.12, 48), S('#c79b62'), 0, PISO - 0.04, 0); c.receiveShadow = true;
    for (const [x, z, h, s] of [[-17, -10, 8, 3], [16, -8, 7, 5], [18.5, -13, 9, 7], [-19, -4, 6, 11]]) { const q = palma(h, s); q.position.set(x, PISO, z); q.scale.setScalar(1.35); g.add(q); }
    return sombras(toonifica(junta(g)));
  }, []);
  return <primitive object={o} />;
}

/**
 * Cucubanos: vuelan lento y cada uno prende y apaga a su ritmo.
 * No uses <Sparkles> de drei con Bloom: divide entre la distancia al centro, da infinito y la pantalla parpadea en negro.
 */
function Cucubanos({ n = 60, color = '#d8ff5e' }) {
  const { geo, u } = useMemo(() => {
    const pos = new Float32Array(n * 3), azar = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos.set([(Math.random() - 0.5) * 36, PISO + 0.4 + Math.random() * 6.5, -12 + Math.random() * 15], i * 3); azar.set([Math.random() * 6.28, 0.5 + Math.random(), Math.random() * 6.28], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('azar', new THREE.BufferAttribute(azar, 3));
    return { geo: g, u: { t: { value: 0 }, px: { value: 1 }, color: { value: new THREE.Color(color) } } };
  }, [n, color]);
  useFrame(({ gl, size }) => { u.t.value = world.time; u.px.value = gl.getPixelRatio() * size.height; });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} uniforms={u}
        vertexShader={`attribute vec3 azar; uniform float t, px; varying float luz;
          void main() { vec3 p = position + vec3(sin(t * .31 * azar.y + azar.x), .5 * sin(t * .47 * azar.y + azar.z), cos(t * .27 * azar.y + azar.x)) * .9; luz = smoothstep(.1, .9, .5 + .5 * sin(t * 1.7 * azar.y + azar.z)); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = .42 * px / max(1., -mv.z); gl_Position = projectionMatrix * mv; }`}
        fragmentShader={`uniform vec3 color; varying float luz; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 3.) * .8 + (1. - smoothstep(.1, .24, d)); gl_FragColor = vec4(color * 1.6, a * luz); }`} />
    </points>
  );
}

function Luces({ L }) {
  useLayoutEffect(() => { ponLuz(L.paleta, L.posSol); ponTinta(); }, [L]);
  return (
    <>
      <directionalLight position={L.posSol} intensity={3} color="#ffffff" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.05} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={16} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={60} />
      {/* siempre dos lámparas: si cambia cuántas luces hay, three recompila todo */}
      {[-7.6, 8.2].map((x) => <pointLight key={x} position={[x, -2.2, -3.6]} intensity={L.oscuro ? 95 : 0} color="#ff9a3c" distance={20} />)}
      <hemisphereLight args={['#dfeaff', '#8a7a9a', 1.2]} />
    </>
  );
}

/** Tu cuarto de fondo: la cámara, en espejo, detrás de las piezas. */
function Real() {
  const { scene, size } = useThree();
  useEffect(() => { conEspejo(true); return () => conEspejo(false); }, []);
  useEffect(() => {
    const t = new THREE.VideoTexture(tracker.video); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    const v = tracker.video, a = (v.videoWidth || 4) / (v.videoHeight || 3) / (size.width / size.height); // cubre sin estirar
    t.repeat.set(-(a > 1 ? 1 / a : 1), a > 1 ? 1 : a); t.offset.set(a > 1 ? 0.5 + 0.5 / a : 1, a > 1 ? 0 : (1 - a) / 2);
    const antes = scene.background; scene.background = t;
    return () => { scene.background = antes; t.dispose(); };
  }, [scene, size.width, size.height]);
  return null;
}

function Fondo({ L }) { const tex = useCielo(L); return <><Cielo tex={tex} /><Mar L={L} tex={tex} /></>; }

const CUBRE = LUGARES[0];
export function Lugar({ id, real }) {
  const L = LUGARES.find((x) => x.id === id) ?? CUBRE;
  if (real) return <><Real /><Luces L={CUBRE} /><Rosa L={CUBRE} /></>;
  return (
    <group key={L.id}>
      <Luces L={L} />
      <Fondo L={L} />
      <Rosa L={L} />
      {L.id === 'cubierta' && <><Cubierta /><Isla x={34} z={-62} k={1.5} palmas={4} semilla={2} /><Isla x={-46} z={-86} k={1.7} palmas={3} semilla={5} /><Barquito x={3} z={-46} k={2.5} giro={0.5} /></>}
      {L.id === 'puerto' && <><Muelle /><Isla x={20} z={-30} k={1.25} palmas={4} semilla={3} /><Barquito x={2} z={-24} k={2.4} giro={2.7} vela="#ffdfb8" /></>}
      {L.id === 'cueva' && <><Cueva /><SinPieza><Suspense fallback={null}><Craneo /></Suspense></SinPieza><Cucubanos n={46} color="#ffd86b" /></>}
      {L.id === 'gremio' && <Gremio />}
      {(L.id === 'monte' || L.id === 'barrio') && <Monte />}
      {L.cucubanos && <Cucubanos />}
      {L.piezas.map(([p, x, y, z, giro, k], i) => (
        <SinPieza key={i}><Suspense fallback={null}><Prop id={p} x={x} y={y} z={z} giro={giro} k={k} /></Suspense></SinPieza>
      ))}
    </group>
  );
}

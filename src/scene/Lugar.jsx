// ==========================================
// EL MUNDO: mar, cielo, nubes gordas y cuatro lugares
// ==========================================
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Stars, useGLTF } from '@react-three/drei';
import { BRAND } from '../config.js';
import { CASA } from '../../almacen/indice.mjs';
import { LUGARES } from './lugares.js';
import { world } from '../core/instance.js';
import { LUZ, toonifica } from './toon.js';
import { PIRATAS, barco, palma, roca } from '../piezas/piratas.js';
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

// ---------- cielo y nubes ----------
function Cielo({ L }) {
  const u = useMemo(() => ({ a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, so: { value: new THREE.Color() } }), []);
  useLayoutEffect(() => { u.a.value.set(L.cielo[0]); u.b.value.set(L.cielo[1]); u.c.value.set(L.cielo[2]); u.so.value.set(L.sol); u.s.value.set(L.oscuro ? -0.42 : 0.5, L.oscuro ? 0.42 : 0.24, -1).normalize(); }, [L, u]);
  return (
    <mesh renderOrder={-10}>
      <sphereGeometry args={[250, 40, 28]} />
      <shaderMaterial side={THREE.BackSide} depthWrite={false} uniforms={u}
        vertexShader="varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
        fragmentShader={`uniform vec3 a,b,c,s,so; varying vec3 d;
          void main(){ vec3 n = normalize(d); float h = n.y; vec3 k = mix(c, b, smoothstep(-.04,.2,h)); k = mix(k, a, smoothstep(.16,.62,h));
            float m = dot(n, s); k = mix(k, so, smoothstep(.9,1.,m)*.35); k = mix(k, min(vec3(1.), so*1.08), smoothstep(.9962,.9968,m)); // el disco, de orilla limpia
            gl_FragColor = vec4(k,1.); }`} />
    </mesh>
  );
}

/** Cúmulos: bolas juntas con la base plana. Un solo dibujo para todas. */
function Nubes({ L }) {
  const ref = useRef();
  const datos = useMemo(() => {
    let s = 4242; const az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const D = [], N = 13;
    for (let n = 0; n < N; n++) {
      const a = -1.25 + (n / (N - 1)) * 2.5 + (az() - 0.5) * 0.12, r = 105 + az() * 55, y = n % 3 === 1 ? 24 + az() * 26 : 1 + az() * 9, k = (n % 3 === 1 ? 0.75 : 1.5) + az() * 0.7, cx = Math.sin(a) * r, cz = -Math.cos(a) * r;
      const B = 9 + Math.floor(az() * 6);
      for (let i = 0; i < B; i++) { const t = i / (B - 1) - 0.5, alto = 1 - Math.abs(t) * 1.7, q = (3.2 + 3.6 * alto * az() + 2.6 * alto) * k; D.push([cx + Math.cos(a) * t * 30 * k, y + q * 0.42 + alto * 2.4 * k * az(), cz + Math.sin(a) * t * 30 * k + (az() - 0.5) * 5, q]); }
    }
    return D;
  }, []);
  const u = useMemo(() => ({ luz: { value: new THREE.Color() }, som: { value: new THREE.Color() }, sol: LUZ.sol }), []);
  useLayoutEffect(() => { u.luz.value.set(L.nubes); u.som.value.set(L.sombra); }, [L, u]);
  useLayoutEffect(() => { const o = new THREE.Object3D(); datos.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.scale.set(r, r * 0.86, r); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); }); ref.current.instanceMatrix.needsUpdate = true; }, [datos]);
  useFrame(() => { ref.current.rotation.y = Math.sin(world.time * 0.008) * 0.12; });
  return (
    <instancedMesh ref={ref} args={[null, null, datos.length]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 4]} />
      <shaderMaterial uniforms={u}
        vertexShader="varying vec3 n; void main(){ n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position,1.); }"
        fragmentShader="uniform vec3 luz, som, sol; varying vec3 n; void main(){ float l = dot(normalize(n), normalize(sol + vec3(0.,.35,0.))); vec3 c = mix(som, mix(som, luz, .55), smoothstep(-.35,-.15,l)); c = mix(c, luz, smoothstep(.08,.26,l)); gl_FragColor = vec4(c,1.); }" />
    </instancedMesh>
  );
}

// ---------- el mar ----------
function Mar({ L }) {
  const u = useMemo(() => ({ t: { value: 0 }, hondo: { value: new THREE.Color() }, claro: { value: new THREE.Color() }, lejos: { value: new THREE.Color() } }), []);
  useLayoutEffect(() => { u.hondo.value.set(L.mar[0]); u.claro.value.set(L.mar[1]); u.lejos.value.set(L.cielo[2]); }, [L, u]);
  useFrame(() => { u.t.value = world.time; });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={MAR}>
      <planeGeometry args={[520, 520, 120, 120]} />
      <shaderMaterial uniforms={u}
        vertexShader={`uniform float t; varying vec3 w; varying float o;
          void main(){ vec4 p = modelMatrix * vec4(position,1.); float f = smoothstep(8.,40.,length(p.xz));
            o = sin(p.x*.11 + t*.9) * .5 + sin(p.z*.17 - t*.7 + p.x*.05) * .5; p.y += o * .75 * f; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`}
        fragmentShader={`uniform vec3 hondo, claro, lejos; uniform float t; varying vec3 w; varying float o;
          vec2 az(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
          // la red de espuma: distancia a la orilla de cada celda
          float red(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(float(x),float(y)), q = g + .5 + .42*sin(t*.8 + 6.283*az(i+g)) - f; float d = dot(q,q); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(b)-sqrt(a); }
          void main(){ float d = length(w.xz - cameraPosition.xz);
            vec3 c = mix(hondo, claro, smoothstep(-.7,.9,o)*.75 + .12);
            float cerca = 1. - smoothstep(35., 110., d);
            c = mix(c, claro*1.12 + .05, (1.-smoothstep(.1,.16, red(w.xz*.16 + o*.1))) * .45 * cerca);
            c = mix(c, vec3(1.), (1.-smoothstep(.025,.055, red(w.xz*.34 + 7.))) * .7 * cerca * smoothstep(.15,.6,o));
            c = mix(c, lejos, smoothstep(70., 230., d)); gl_FragColor = vec4(c,1.); }`} />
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
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); let s = 99; const az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const F = 8, a = 512 / F;
  for (let f = 0; f < F; f++) { let x = -az() * 300; while (x < 1024) { const l = 300 + az() * 260, k = 0.86 + az() * 0.26, C = new THREE.Color(col).multiplyScalar(k); g.fillStyle = `#${C.getHexString()}`; g.fillRect(x, f * a, l, a); g.strokeStyle = 'rgba(70,30,10,.28)'; g.lineWidth = 2.5; for (let i = 0; i < 3; i++) { const y = f * a + 12 + az() * (a - 24); g.beginPath(); g.moveTo(x + 14, y); g.bezierCurveTo(x + l * 0.3, y + 7, x + l * 0.6, y - 7, x + l - 14, y); g.stroke(); } g.fillStyle = 'rgba(50,20,8,.75)'; g.fillRect(x, f * a, 5, a); for (const q of [16, a - 20]) { g.beginPath(); g.arc(x + 20, f * a + q, 4.5, 0, 7); g.fill(); } x += l; } g.fillStyle = 'rgba(50,20,8,.8)'; g.fillRect(0, f * a, 1024, 5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 13, h / 6.5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const en = (g, geo, m, x, y, z, r) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (r) o.rotation.set(...r); g.add(o); return o; };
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
    return sombras(toonifica(g));
  }, []);
  return <primitive object={o} />;
}

function Isla({ x, z, k = 1, palmas = 3, semilla = 1 }) {
  const o = useHecho(() => {
    const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18), S('#ffd98c')); a.scale.set(11, 2.4, 7); g.add(a); const h = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 16), S('#3fae55')); h.scale.set(7.4, 5.2, 4.6); h.position.set(-1.4, 0.3, -0.8); g.add(h);
    for (let i = 0; i < palmas; i++) { const p = palma(5 + (i % 3), semilla * 7 + i); p.position.set(-5 + i * 3.6, 1.6 + (i % 2) * 1.8, 2.4 - (i % 2) * 2); p.rotation.y = i * 1.7; p.scale.setScalar(1.25); g.add(p); }
    for (let i = 0; i < 4; i++) { const r = roca(semilla + i * 3); r.position.set(-9 + i * 6.2, 0.2, 3.6 - (i % 2) * 1.4); r.scale.setScalar(1 + (i % 3) * 0.6); g.add(r); }
    return toonifica(g);
  }, []);
  return <primitive object={o} position={[x, MAR, z]} scale={k} />;
}

function Barquito({ x, z, k = 1, giro = 0, vela }) {
  const o = useHecho(() => toonifica(barco(vela ? { velaColor: vela } : {})), []);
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
    return sombras(toonifica(g));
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
    g.add(piratas('pi-cofre', -10, PISO + 1.35, -5, 0.5, 1.2), piratas('pi-calavera', 10.4, PISO + 2.6, -5.4, -0.4, 1.15), piratas('pi-bandera', 5.4, PISO + 3, -9.6, 0, 1.5));
    return sombras(toonifica(g));
  }, []);
  return <primitive object={o} />;
}

function Monte() {
  const o = useHecho(() => {
    const g = new THREE.Group(); const p = en(g, new THREE.CylinderGeometry(24, 26, 2.4, 48), S('#2f7a4a'), 0, PISO - 1.2, -6); p.userData.piso = true; const c = en(g, new THREE.CylinderGeometry(8, 8, 0.12, 48), S('#c79b62'), 0, PISO - 0.04, 0); c.receiveShadow = true;
    for (const [x, z, h, s] of [[-17, -10, 8, 3], [16, -8, 7, 5], [18.5, -13, 9, 7], [-19, -4, 6, 11]]) { const q = palma(h, s); q.position.set(x, PISO, z); q.scale.setScalar(1.35); g.add(q); }
    return sombras(toonifica(g));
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
  const ref = useRef();
  useLayoutEffect(() => { LUZ.borde.value.set(L.borde); LUZ.sol.value.set(...L.posSol).normalize(); }, [L]);
  return (
    <>
      <hemisphereLight args={[L.cielito, L.suelito, L.hemi]} />
      <directionalLight ref={ref} position={L.posSol} intensity={L.fuerza} color={L.sol} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006} shadow-normalBias={0.06} shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={16} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={60} />
      {L.oscuro && [-7.6, 8.2].map((x) => <pointLight key={x} position={[x, -2.2, -3.6]} intensity={70} color="#ffb04a" distance={22} />)}
    </>
  );
}

/** Tu cuarto de fondo: la cámara, en espejo, detrás de las piezas. */
function Real() {
  const { scene, size } = useThree();
  useEffect(() => {
    const t = new THREE.VideoTexture(tracker.video); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    const v = tracker.video, a = (v.videoWidth || 4) / (v.videoHeight || 3) / (size.width / size.height); // cubre sin estirar
    t.repeat.set(-(a > 1 ? 1 / a : 1), a > 1 ? 1 : a); t.offset.set(a > 1 ? 0.5 + 0.5 / a : 1, a > 1 ? 0 : (1 - a) / 2);
    const antes = scene.background; scene.background = t;
    return () => { scene.background = antes; t.dispose(); };
  }, [scene, size.width, size.height]);
  return null;
}

const CUBRE = LUGARES[0];
export function Lugar({ id, real }) {
  const L = LUGARES.find((x) => x.id === id) ?? CUBRE;
  if (real) return <><Real /><Luces L={CUBRE} /><Rosa L={CUBRE} /></>;
  return (
    <group key={L.id}>
      <Luces L={L} />
      <Cielo L={L} />
      {L.oscuro && L.id !== 'cueva' && <Stars radius={150} depth={30} count={1200} factor={5} saturation={0} fade speed={0.6} />}
      {L.id !== 'cueva' && <Nubes L={L} />}
      <Mar L={L} />
      <Rosa L={L} />
      {L.id === 'cubierta' && <><Cubierta /><Isla x={34} z={-62} k={1.5} palmas={4} semilla={2} /><Isla x={-46} z={-86} k={1.7} palmas={3} semilla={5} /><Barquito x={3} z={-46} k={2.5} giro={0.5} /></>}
      {L.id === 'puerto' && <><Muelle /><Isla x={20} z={-30} k={1.25} palmas={4} semilla={3} /><Barquito x={2} z={-24} k={2.4} giro={2.7} vela="#ffdfb8" /></>}
      {L.id === 'cueva' && <><Cueva /><Cucubanos n={46} color="#ffd86b" /></>}
      {L.id === 'monte' && <Monte />}
      {L.cucubanos && <Cucubanos />}
      {L.piezas.map(([p, x, y, z, giro, k], i) => (
        <SinPieza key={i}><Suspense fallback={null}><Prop id={p} x={x} y={y} z={z} giro={giro} k={k} /></Suspense></SinPieza>
      ))}
    </group>
  );
}

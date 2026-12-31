// ==========================================
// CÓMO SE VEN LOS MODOS: Hilo, Candela, Trinca, Honda y Temporal. Los motores están en src/core/poderes.js.
// Todo esto son diseños nuestros: nailon de pesca, candela por capas, tres hojas encadenadas y una honda de guayabo.
// ==========================================
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { world } from '../core/instance.js';
import { punteria } from '../core/poderes.js';
import { MUNICION } from '../core/modos.js';
import { bus } from '../core/store.js';
import { Cintas } from './cintas.js';
import { toonifica } from './toon.js';
import { useHoja } from './Hoja.jsx';
import { puntero } from './Puntero.jsx';
import { hands } from './Controller.jsx';

const base = import.meta.env?.BASE_URL ?? './', o3 = new THREE.Object3D(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), col = new THREE.Color();
/** Las piezas que cumplen algo; vuelve a dibujar solo cuando la lista cambia. */
function useVivas(f) {
  const [L, pon] = useState([]), k = useRef('');
  useFrame(() => { const A = world.entities.filter(f), n = A.map((e) => e.id).join(); if (n !== k.current) { k.current = n; pon(A); } });
  return L;
}
/** Lo que pasó hace poco, para dibujarlo mientras dura. */
function useReciente(tipos, dura) {
  const L = useRef([]);
  useEffect(() => bus.on((ev) => { if (tipos.includes(ev.type)) L.current.push(ev); if (L.current.length > 12) L.current.shift(); }), []); // eslint-disable-line react-hooks/exhaustive-deps
  return () => { L.current = L.current.filter((e) => world.time - e.t < dura); return L.current; };
}
const brilla = (color, k = 1.3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false, side: THREE.DoubleSide, transparent: true, depthWrite: false }); // sin profundidad: así la tinta no lo pinta de negro

// ---------- HILO ----------
const ovillo = (() => { // vueltas de nailon alrededor de una esfera, por tres ejes
  let g = null;
  return () => {
    if (g) return g;
    const P = [], n = 520; for (let i = 0; i <= n; i++) { const t = i / n, a = t * Math.PI * 2 * 13, f = Math.sin(t * Math.PI * 3.2) * 1.15, p = new THREE.Vector3(Math.cos(a) * Math.cos(f), Math.sin(f), Math.sin(a) * Math.cos(f)); p.applyAxisAngle(new THREE.Vector3(0.3, 0.2, 1).normalize(), t * 7); P.push(p.multiplyScalar(0.93 + 0.05 * Math.sin(t * 90))); }
    return (g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 900, 0.021, 5));
  };
})();
function Enredada({ e }) {
  const ref = useRef(), geo = useMemo(() => { const g = new THREE.BufferGeometry(), s = ovillo(); g.setIndex(s.index); for (const k of ['position', 'normal']) g.setAttribute(k, s.attributes[k]); return g; }, []), mat = useMemo(() => brilla('#fff6da', 1.0), []);
  useFrame(() => { const t = world.time - (e.enredo?.t ?? world.time); geo.setDrawRange(0, Math.floor(ovillo().index.count * Math.min(1, Math.max(0, t / 0.55)) / 3) * 3); ref.current.position.copy(e.pos); ref.current.quaternion.copy(e.rot); ref.current.scale.setScalar(e.size * (1 + 0.012 * Math.sin(world.time * 9))); });
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}
function Hilos() {
  const L = useVivas((e) => e.enredo), { camera } = useThree(), C = useMemo(() => new Cintas(90, 12), []), mat = useMemo(() => brilla('#fff3d0', 1.1), []);
  useFrame(() => {
    const A = [];
    for (const e of world.entities) { if (!e.enredo) continue; const k = Math.min(1, Math.max(0, (world.time - e.enredo.t) / 0.3));
      if (e.titere) for (let i = 0; i < 5; i++) { const a = i * 1.257 + world.time * 0.3; A.push({ a: world.mano.clone().add(v1.set((i - 2) * 0.32, 0.3, 0)), b: e.pos.clone().add(v2.set(Math.cos(a) * e.size * 0.85, e.size * 0.4, Math.sin(a) * e.size * 0.85)), comba: -0.15, ancho: 0.075, tiembla: 0.02 }); }
      else for (let i = 0; i < 3; i++) A.push({ a: new THREE.Vector3(e.home.x * 1.4 + [-9, 0, 9][i], [13, 16, 13][i], -3 + i), b: e.pos.clone(), comba: 0.1, ancho: 0.07, tiembla: 0.05 * (1 - k), hasta: k }); }
    C.pon(A, camera, world.time);
  });
  return <><mesh geometry={C.geo} material={mat} frustumCulled={false} />{L.map((e) => <Enredada key={e.id} e={e} />)}</>;
}

// ---------- CANDELA ----------
const FUEGO_V = `attribute vec4 dato; varying vec2 u; varying vec4 d; void main(){ u = uv; d = dato; vec4 c = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.); vec2 e = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)); c.xy += vec2(position.x*e.x, (position.y+.42)*e.y); gl_Position = projectionMatrix * c; }`;
const FUEGO_F = `uniform float t; varying vec2 u; varying vec4 d;
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 p = vec2(u.x*2.-1., u.y); float s = d.x*37.; p.x += (n(vec2(p.y*2.6 - t*3.4, s))-.5)*1.1*p.y; p.x += (n(vec2(p.y*6. - t*6., s+9.))-.5)*.35*p.y;
    float w = pow(max(0.,1.-p.y),.75)*(.35+.65*smoothstep(0.,.22,p.y))*.92, f = 1.-abs(p.x)/max(w,.001); f += (n(vec2(p.x*3.+s, p.y*4.-t*5.))-.5)*.55; f *= d.y;
    if(f < .08) discard; vec3 c = f < .3 ? vec3(.86,.16,.05) : f < .58 ? vec3(1.,.47,.07) : f < .82 ? vec3(1.,.82,.24) : vec3(1.,.98,.82); // cuatro planos, como en animación
    gl_FragColor = vec4(pow(c, vec3(2.2))*(f > .58 ? 1.25 : 1.), 1.); }`;
const MAXF = 240;
function Candela() {
  const ref = useRef(), u = useMemo(() => ({ t: { value: 0 } }), []), dato = useMemo(() => new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4).setUsage(THREE.DynamicDrawUsage), []);
  const columnas = useReciente(['columna', 'llamarada'], 1.2);
  useFrame(() => {
    u.t.value = world.time; let n = 0; const m = ref.current;
    const lengua = (x, y, z, ancho, alto, semilla, f) => { if (n >= MAXF) return; o3.position.set(x, y, z); o3.rotation.set(0, 0, 0); o3.scale.set(ancho, alto, 1); o3.updateMatrix(); m.setMatrixAt(n, o3.matrix); dato.setXYZW(n, semilla, f, 0, 0); n++; };
    for (const e of world.entities) { if (!e.fuego) continue; const k = world.time - e.fuego.t, f = Math.min(1, k * 2.4) * (0.85 + 0.2 * e.fuego.fuerza), S = e.size * (e.planes.length ? 0.72 : 1);
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + e.home.x, r = S * (0.25 + 0.6 * ((i * 0.37) % 1)), y = e.pos.y - S * 0.55 + S * 1.1 * ((i * 0.53) % 1); const tras = i % 3 !== 0; lengua(e.pos.x + Math.cos(a) * r * (tras ? 1.1 : 1), tras ? y + S * 0.25 : e.pos.y - S * 0.85, e.pos.z + (tras ? -0.75 * S : 0.7 * S), S * (tras ? 1.05 : 0.62) * (0.9 + 0.3 * Math.sin(i * 5)) * f, S * (tras ? 1.5 : 0.85) * (1 + 0.3 * Math.sin(i * 3 + world.time * 5)) * f, i / 9 + e.home.x * 0.1, f); }
      for (let i = 0; i < 4; i++) { const q = (world.time * 0.7 + i * 0.27) % 1; lengua(e.pos.x + Math.sin(i * 9 + q * 5) * S * 0.7, e.pos.y + S * (0.5 + q * 2.2), e.pos.z + 0.4, 0.2 * (1 - q), 0.32 * (1 - q), i, 1); } } // pavesas
    for (const x of world.tiros) if (x.tipo === 'fuego') { for (let i = 0; i < 5; i++) lengua(x.pos.x - x.vel.x * 0.018 * i, x.pos.y - x.vel.y * 0.018 * i - 0.4, x.pos.z - x.vel.z * 0.018 * i, 1.3 - i * 0.2, 1.5 - i * 0.2, i * 0.3, 1.1); }
    for (const c of columnas()) { const k = (world.time - c.t) / 1.2, f = Math.sin(Math.min(1, k) * Math.PI);
      if (c.type === 'columna') c.pos.forEach((p, j) => { for (let i = 0; i < 5; i++) lengua(p.x + (i - 2) * 0.35, p.y, p.z + 0.2 * i, 2.2 * f, (6.5 + 2 * Math.sin(i * 7 + j)) * f, i * 0.21 + j, f * 1.15); });
      else for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2, r = 2 + k * 12; lengua(Math.cos(a) * r, -5, Math.sin(a) * r * 0.6, 2 * f, (2.6 + Math.sin(i * 5)) * f, i * 0.13, f * 1.1); } }
    m.count = n; m.instanceMatrix.needsUpdate = true; dato.needsUpdate = true; m.visible = n > 0;
  });
  return <instancedMesh ref={ref} args={[null, null, MAXF]} frustumCulled={false} renderOrder={6}><planeGeometry args={[1, 1]}><primitive object={dato} attach="attributes-dato" /></planeGeometry><shaderMaterial uniforms={u} vertexShader={FUEGO_V} fragmentShader={FUEGO_F} side={THREE.DoubleSide} toneMapped={false} /></instancedMesh>;
}

// ---------- TRINCA: tres hojas unidas por una cadena. La primera sigue tu mano; la segunda, a la primera; la tercera, a la segunda ----------
const TINTES = ['#7fe9ff', '#ffc43a', '#ff6f61'];
function Trinca() {
  const A = [useHoja(), useHoja(), useHoja()], refs = [useRef(), useRef(), useRef()], raiz = useRef(), { camera } = useThree();
  const C = useMemo(() => new Cintas(6, 16), []), mat = useMemo(() => brilla('#ffd98a', 1.2), []), luz = useMemo(() => TINTES.map((c) => brilla(c, 1.5)), []);
  const S = useMemo(() => ({ p: [0, 1, 2].map(() => new THREE.Vector3()), v: [0, 1, 2].map(() => new THREE.Vector3()), g: [0, 0, 0], antes: new THREE.Vector3(), vel: new THREE.Vector3(), der: new THREE.Vector3(), arr: new THREE.Vector3(), atr: new THREE.Vector3(), q: new THREE.Quaternion(), z: new THREE.Vector3(0, 0, 1) }), []);
  const golpes = useReciente(['tranque', 'molino', 'ciclon', 'trinca'], 0.75);
  useFrame((_, dt) => {
    const on = world.modo === 'trinca'; raiz.current.visible = on; if (!on) return;
    dt = Math.min(dt, 1 / 30); camera.matrixWorld.extractBasis(S.der, S.arr, S.atr); const G = golpes().at(-1), k = G ? (world.time - G.t) / 0.75 : 1, mano = world.mano;
    S.vel.lerp(v1.copy(mano).sub(S.antes).divideScalar(Math.max(dt, 1e-3)), 0.25); S.antes.copy(mano); const rapido = Math.min(1, S.vel.length() / 16), dir = Math.atan2(S.vel.dot(S.arr), S.vel.dot(S.der));
    for (let i = 0; i < 3; i++) {
      const a = world.time * 1.5 + i * 2.094; let meta, giro, fuerza = 120 - i * 26;
      if (G?.type === 'tranque' && k < 1) { const b = i * 2.094 + 0.5, d = (1 - k * 2.2) * 6; meta = v2.copy(G.pos).addScaledVector(S.der, Math.cos(b) * d).addScaledVector(S.arr, Math.sin(b) * d); giro = b + Math.PI / 2; fuerza = 420; }
      else if (G?.type === 'molino' && k < 1) { const n = G.pos.length, x = Math.min(n - 1.001, Math.max(0, k * n)), p = G.pos[Math.floor(x)].clone().lerp(G.pos[Math.min(n - 1, Math.floor(x) + 1)], x % 1), b = world.time * 24 + i * 2.094; meta = v2.copy(p).addScaledVector(S.der, Math.cos(b) * 0.7).addScaledVector(S.arr, Math.sin(b) * 0.7); giro = b - Math.PI / 2; fuerza = 700; }
      else if (G?.type === 'ciclon') { const b = world.time * 8 + i * 2.094; meta = v2.set(Math.cos(b) * 5, -2 + k * 6, Math.sin(b) * 3); giro = -0.9; fuerza = 300; }
      else { // en reposo giran alrededor de la mano; al moverse se ponen en fila, paralelas, y la cola llega tarde
        const jefe = i ? S.p[i - 1] : mano, r = 1.75 * (1 - rapido), paral = (i - 1) * 0.75 * rapido;
        meta = v2.copy(i ? v1.copy(mano).lerp(jefe, 0.45) : mano).addScaledVector(S.der, Math.cos(a) * r - Math.sin(dir) * paral).addScaledVector(S.arr, Math.sin(a) * r + Math.cos(dir) * paral); giro = THREE.MathUtils.lerp(a - Math.PI / 2 + 0.6, dir - Math.PI / 2, rapido); }
      meta.addScaledVector(S.atr, 1.8); S.v[i].addScaledVector(v1.copy(meta).sub(S.p[i]), fuerza * dt).multiplyScalar(Math.exp(-dt * Math.sqrt(fuerza) * 1.5)); S.p[i].addScaledVector(S.v[i], dt); if (S.p[i].distanceToSquared(meta) > 900) S.p[i].copy(meta);
      S.g[i] += Math.atan2(Math.sin(giro - S.g[i]), Math.cos(giro - S.g[i])) * Math.min(1, dt * (fuerza > 200 ? 30 : 12 - i * 2.5));
      const g = refs[i].current; g.position.copy(S.p[i]); g.quaternion.copy(camera.quaternion).multiply(S.q.setFromAxisAngle(S.z, S.g[i]));
    }
    const mango = (i) => new THREE.Vector3(0, -1.5, 0).multiplyScalar(0.72).applyQuaternion(refs[i].current.quaternion).add(S.p[i]), M = [0, 1, 2].map(mango);
    C.pon([[0, 1], [1, 2], [2, 0]].map(([a, b]) => ({ a: M[a], b: M[b], comba: 0.5 * (1 - rapido), ancho: 0.11, tiembla: 0.02 + 0.05 * rapido })), camera, world.time);
  });
  return <group ref={raiz}>{A.map((h, i) => <group key={i} ref={refs[i]}><primitive object={h} scale={0.72} /><mesh position={[0.02, 1.55, -0.04]} material={luz[i]} scale={[0.05, 2.7, 1]}><planeGeometry /></mesh></group>)}<mesh geometry={C.geo} material={mat} frustumCulled={false} /></group>;
}

// ---------- HONDA ----------
export const municion = { tipo: 'bomba' };
/** De dónde salen los tiros: la honda, abajo en el centro del cuadro. */
export function boca(camera, o = new THREE.Vector3()) { const b = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; camera.matrixWorld.extractBasis(...b); return o.copy(camera.position).addScaledVector(b[1], -2.35).addScaledVector(b[2], -9); }
/** Hala y suelta: cuánto y hacia dónde. `h` = { a, b } en el plano de las piezas. */
export function tiroDe(camera, h) { const o = boca(camera), d = v1.copy(h.a).sub(h.b), l = d.length(); if (l < 0.7) return null; const meta = h.a.clone().add(d.multiplyScalar(1.9)); return { o, v: punteria(o, meta, 0.85) }; }
const BOLA = new THREE.SphereGeometry(0.42, 20, 14), PUNTO = new THREE.SphereGeometry(0.11, 10, 8);
function Honda() {
  const { scene } = useGLTF(`${base}modelos/honda.glb`), { camera } = useThree(), palo = useMemo(() => toonifica(scene.clone(true)), [scene]);
  const g = useRef(), carga = useRef(), guia = useRef(), S = useMemo(() => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), b: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }), []), C = useMemo(() => new Cintas(4, 8), []), matC = useMemo(() => brilla('#c2552e', 0.8), []);
  const bolas = useMemo(() => Object.fromEntries(Object.entries(MUNICION).map(([k, m]) => [k, toonifica(new THREE.Mesh(BOLA, new THREE.MeshStandardMaterial({ color: m.color }))).material])), []);
  useFrame((_, dt) => {
    const on = world.modo === 'honda'; g.current.visible = on; carga.current.visible = on; guia.current.visible = false; C.geo.setDrawRange(0, 0); if (!on) return;
    camera.matrixWorld.extractBasis(...S.b); boca(camera, g.current.position); g.current.quaternion.copy(camera.quaternion); g.current.scale.setScalar(1.25);
    const h = puntero.hala, y = 1.05, reposo = v1.copy(g.current.position).addScaledVector(S.b[1], y), meta = reposo.clone();
    if (h) { const d = v2.copy(h.b).sub(h.a).multiplyScalar(0.26).clampLength(0, 1.9); meta.add(d).addScaledVector(S.b[2], 0.5 + d.length() * 0.6); }
    dt = Math.min(dt, 1 / 30); for (let i = 0; i < 2; i++) { S.v.addScaledVector(v2.copy(meta).sub(S.p), 900 * dt / 2).multiplyScalar(Math.exp(-dt * 7)); S.p.addScaledVector(S.v, dt / 2); } if (S.p.distanceTo(meta) > 6) S.p.copy(meta); // la goma tiembla al soltar
    carga.current.position.copy(S.p); carga.current.material = bolas[municion.tipo]; const punta = (x, yy) => g.current.position.clone().addScaledVector(S.b[0], x * 1.25).addScaledVector(S.b[1], yy * 1.25);
    C.pon([{ a: punta(-0.46, 0.87), b: S.p, ancho: 0.13 }, { a: punta(0.44, 0.85), b: S.p, ancho: 0.13 }], camera);
    const t = h && tiroDe(camera, h); if (t) { guia.current.visible = true; for (let i = 0; i < 14; i++) { const s = 0.09 + i * 0.066; o3.position.set(t.o.x + t.v.x * s, t.o.y + t.v.y * s - 7.5 * s * s, t.o.z + t.v.z * s); o3.rotation.set(0, 0, 0); o3.scale.setScalar(1.25 - i * 0.05); o3.updateMatrix(); guia.current.setMatrixAt(i, o3.matrix); } guia.current.instanceMatrix.needsUpdate = true; }
  });
  return <><group ref={g} visible={false}><primitive object={palo} /></group><mesh ref={carga} geometry={BOLA} visible={false} /><mesh geometry={C.geo} material={matC} frustumCulled={false} /><instancedMesh ref={guia} args={[PUNTO, null, 14]} visible={false} frustumCulled={false}><meshBasicMaterial color="#fdcc0d" toneMapped={false} transparent opacity={0.85} depthTest={false} /></instancedMesh></>;
}
function Tiros() {
  const ref = useRef(), mat = useMemo(() => new THREE.MeshToonMaterial({ color: '#ffffff' }), []);
  useFrame(() => { let n = 0; for (const x of world.tiros) { if (x.tipo === 'fuego' || n > 23) continue; o3.position.copy(x.pos); o3.rotation.set(world.time * 9, world.time * 7, 0); o3.scale.setScalar(1); o3.updateMatrix(); ref.current.setMatrixAt(n, o3.matrix); ref.current.setColorAt(n, col.set(MUNICION[x.tipo].color)); n++; } ref.current.count = n; ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[BOLA, mat, 24]} frustumCulled={false} castShadow />;
}

// ---------- TEMPORAL ----------
const cristal = (() => { let g = null; return () => { if (g) return g; const P = [], N = []; { const b = new THREE.IcosahedronGeometry(1.16, 1), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const k = 0.88 + 0.26 * Math.abs(Math.sin(q.getX(i) * 12.9 + q.getY(i) * 78.2 + q.getZ(i) * 37.7)); q.setXYZ(i, q.getX(i) * k, q.getY(i) * k, q.getZ(i) * k); } b.computeVertexNormals(); P.push(...q.array); N.push(...b.attributes.normal.array); }
  for (let i = 0; i < 11; i++) { const a = i * 2.4, y = i < 8 ? -0.75 + 0.1 * (i % 3) : 0.8, r = i < 8 ? 0.8 : 0.45, d = new THREE.Vector3(Math.cos(a) * r, y + 0.55, Math.sin(a) * r).normalize(), c = new THREE.CylinderGeometry(0.02, 0.15 + 0.07 * ((i * 0.37) % 1), 0.55 + 0.4 * ((i * 0.61) % 1), 6, 1).toNonIndexed(); c.computeVertexNormals(); o3.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o3.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); o3.scale.setScalar(1); o3.updateMatrix(); c.applyMatrix4(o3.matrix); P.push(...c.attributes.position.array); N.push(...c.attributes.normal.array); } g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; }; })();
function Congelada({ e, mat }) { const ref = useRef(); useFrame(() => { const k = Math.min(1, Math.max(0, (world.time - (e.hielo?.t ?? world.time)) / 0.35)); ref.current.position.copy(e.pos); ref.current.quaternion.copy(e.rot); ref.current.scale.setScalar(Math.max(0.001, e.size * (0.6 + 0.42 * k) * (k < 1 ? 1 + 0.2 * Math.sin(k * 9) : 1))); }); return <mesh ref={ref} geometry={cristal()} material={mat} />; }
function Temporal() {
  const L = useVivas((e) => e.hielo), hielo = useMemo(() => toonifica(new THREE.Mesh(BOLA, new THREE.MeshStandardMaterial({ color: '#a9e4ff', transparent: true, opacity: 0.46, metalness: 0.7 }))).material, []), aros = useRef(), agua = useRef(), viento = useReciente(['huracan', 'ciclon'], 6), lluvia = useReciente(['lluvia'], 1.7);
  useFrame(() => {
    const V = viento().at(-1), dura = V?.type === 'ciclon' ? 2.6 : 6, k = V ? world.time - V.t : 99, f = V ? Math.min(1, k * 1.6, (dura - k) * 1.6) : 0; aros.current.visible = f > 0;
    if (f > 0) { for (let i = 0; i < 22; i++) { const h = i / 21; o3.position.set(Math.sin(world.time * 1.6 + h * 4) * 0.5, -4.8 + h * 13, 0); o3.rotation.set(Math.PI / 2 + 0.12 * Math.sin(i), 0, -world.time * (9 - h * 4) + i * 1.7); const r = (1.1 + h * h * 7.5) * f; o3.scale.set(r, r, r * 0.6); o3.updateMatrix(); aros.current.setMatrixAt(i, o3.matrix); aros.current.setColorAt(i, col.set(i % 3 ? '#8fb4d8' : '#ffffff')); } aros.current.instanceMatrix.needsUpdate = true; aros.current.instanceColor.needsUpdate = true; }
    const A = lluvia().at(-1); agua.current.visible = !!A; if (A) { for (let i = 0; i < 150; i++) { const x = ((i * 0.618) % 1) * 30 - 15, z = ((i * 0.377) % 1) * 12 - 7, y = 13 - ((world.time * 22 + i * 3.1) % 19); o3.position.set(x + y * 0.08, y, z); o3.rotation.set(0, 0, 0.08); o3.scale.set(1, 1, 1); o3.updateMatrix(); agua.current.setMatrixAt(i, o3.matrix); } agua.current.instanceMatrix.needsUpdate = true; }
  });
  return (
    <>
      {L.map((e) => <Congelada key={e.id} e={e} mat={hielo} />)}
      <instancedMesh ref={aros} args={[null, null, 22]} visible={false} frustumCulled={false}><torusGeometry args={[1, 0.055, 6, 56, 4.1]} /><meshBasicMaterial transparent opacity={0.72} toneMapped={false} depthWrite={false} /></instancedMesh>
      <instancedMesh ref={agua} args={[null, null, 150]} visible={false} frustumCulled={false}><planeGeometry args={[0.035, 0.9]} /><meshBasicMaterial color="#cfeeff" transparent opacity={0.6} side={THREE.DoubleSide} toneMapped={false} depthWrite={false} /></instancedMesh>
    </>
  );
}

export function Modos() {
  useFrame(() => { world.mano.copy(hands.right.present ? hands.right.pos : hands.left.present ? hands.left.pos : puntero.pos); world.mano.x = THREE.MathUtils.clamp(world.mano.x, -8.5, 8.5); world.mano.y = THREE.MathUtils.clamp(world.mano.y, -2.4, 6.5); }, -0.9); // que no se esconda detrás de los botones
  return <><Hilos /><Candela /><Tiros /><Temporal /><Suspense fallback={null}><Trinca /></Suspense><Suspense fallback={null}><Honda /></Suspense></>;
}

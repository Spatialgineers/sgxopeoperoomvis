// La Centella: la hoja de la casa, esculpida en herramientas/blender/esculpe.py. Pasa sola en cada tajo;
// en Modo Corte va en tu mano derecha, y con Marea Alta crece y se enciende.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { world } from '../core/instance.js';
import { toonifica } from './toon.js';
import { hands } from './Controller.jsx';
import { puntero } from './Puntero.jsx';

useGLTF.setDecoderPath('./draco/'); // los modelos comprimidos se abren con el decodificador que viaja con la app
const URL = `${import.meta.env?.BASE_URL ?? './'}modelos/centella.glb`;
const moldes = new WeakMap();
/** Una hoja nueva que comparte geometría y materiales con las demás. */
export function useHoja() {
  const { scene } = useGLTF(URL);
  return useMemo(() => { if (!moldes.has(scene)) moldes.set(scene, toonifica(scene.clone(true))); return moldes.get(scene).clone(true); }, [scene]);
}
export const luzDeHoja = { pos: new THREE.Vector3(), v: 0, oro: false }; // la lee Ayudas.jsx: una luz fija en la escena, para no recompilar al sacar la hoja
const RASTRO = 16;
/** La estela: la superficie que barre la hoja, de la guarda a la punta. */
function rastro() {
  const g = new THREE.BufferGeometry(), idx = [], col = new Float32Array(RASTRO * 8); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RASTRO * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  for (let i = 0; i < RASTRO - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx); return g;
}
const conHoja = (g) => g === 'pinch-index' || g === 'pinch-pinky' || g === 'victory' || g === 'fist';

export function HojaEnMano() {
  const ref = useRef(), cola = useRef(), hoja = useHoja(), geo = useMemo(rastro, []), pasos = useMemo(() => Array.from({ length: RASTRO }, () => [new THREE.Vector3(), new THREE.Vector3(), 0]), []);
  const e = useMemo(() => ({ antes: new THREE.Vector3(), vel: new THREE.Vector3(), giro: 0.5, largo: 1, der: new THREE.Vector3(), arr: new THREE.Vector3(), atras: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useFrame(({ camera }, dt) => {
    const R = hands.right, K = world.room.kroom, donde = R.present ? (conHoja(R.gesture.pose) ? null : R.pos) : puntero.tajo?.b, g = ref.current;
    g.visible = world.room.active && (K || world.modo === 'corta') && (world.modo === 'corta' || world.modo === 'mueve') && !!donde && !world.tact;
    luzDeHoja.v += ((g.visible ? 1 : 0) - luzDeHoja.v) * Math.min(1, dt * 8); cola.current.visible = g.visible;
    if (!g.visible) { e.q0 = false; pasos.forEach((p) => { p[2] = 0; }); return; }
    e.vel.lerp(e.q0 ? donde.clone().sub(e.antes).divideScalar(Math.max(dt, 1e-3)) : e.vel.set(0, 0, 0), 0.35);
    e.q0 = true; e.antes.copy(donde);
    camera.matrixWorld.extractBasis(e.der, e.arr, e.atras);
    const vx = e.vel.dot(e.der), vy = e.vel.dot(e.arr), rapido = Math.hypot(vx, vy);
    // quieta descansa inclinada; al moverse, la punta va adelante
    const quiere = rapido > 4 ? Math.atan2(vy, vx) - Math.PI / 2 : -0.5;
    e.giro += Math.atan2(Math.sin(quiere - e.giro), Math.cos(quiere - e.giro)) * Math.min(1, dt * 14);
    e.largo += ((K ? 1.55 : 1) - e.largo) * Math.min(1, dt * 7);
    g.position.copy(donde).addScaledVector(e.atras, 2.6); g.scale.set(1, e.largo, 1);
    g.quaternion.copy(camera.quaternion).multiply(e.q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), e.giro));
    // el paso más viejo se vuelve el más nuevo
    const P = pasos.pop(); pasos.unshift(P); P[0].set(0, 1.2, 0).applyQuaternion(g.quaternion).add(g.position); P[1].set(0.3, 4.5 * e.largo, 0).applyQuaternion(g.quaternion).add(g.position); P[2] = Math.min(1, Math.max(0, (rapido - 7) / 16));
    luzDeHoja.pos.copy(P[0]).lerp(P[1], 0.5); luzDeHoja.oro = K;
    const p = geo.attributes.position, c = geo.attributes.color; pasos.forEach((q, i) => { const a = q[2] * (1 - i / (RASTRO - 1)) ** 1.6; for (const k of [0, 1]) { p.setXYZ(i * 2 + k, q[k].x, q[k].y, q[k].z); c.setXYZW(i * 2 + k, K ? 1 : 0.55, K ? 0.72 : 0.93, K ? 0.12 : 1, a * (k ? 0.75 : 0.06)); } }); p.needsUpdate = c.needsUpdate = true;
  });
  return <><group ref={ref} visible={false}><primitive object={hoja} scale={1.1} /></group><mesh ref={cola} geometry={geo} visible={false} frustumCulled={false} renderOrder={14}><meshBasicMaterial vertexColors transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh></>;
}

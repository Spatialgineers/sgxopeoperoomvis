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
const conHoja = (g) => g === 'pinch-index' || g === 'pinch-pinky' || g === 'victory' || g === 'fist';

export function HojaEnMano() {
  const ref = useRef(), hoja = useHoja();
  const e = useMemo(() => ({ antes: new THREE.Vector3(), vel: new THREE.Vector3(), giro: 0.5, largo: 1, der: new THREE.Vector3(), arr: new THREE.Vector3(), atras: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useFrame(({ camera }, dt) => {
    const R = hands.right, K = world.room.kroom, donde = R.present ? (conHoja(R.gesture.pose) ? null : R.pos) : puntero.tajo?.b, g = ref.current;
    g.visible = world.room.active && (K || world.modo === 'corta') && (world.modo === 'corta' || world.modo === 'mueve') && !!donde && !world.tact;
    if (!g.visible) { e.q0 = false; return; }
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
  });
  return <group ref={ref} visible={false}><primitive object={hoja} scale={1.1} /></group>;
}

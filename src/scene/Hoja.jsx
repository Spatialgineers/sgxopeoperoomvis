// La Centella: la hoja de la casa. Pasa sola en cada tajo y, con Marea Alta, se queda en tu mano derecha.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { world } from '../core/instance.js';
import { centella } from '../piezas/piratas.js';
import { junta } from '../piezas/junta.js';
import { toonifica } from './toon.js';
import { hands } from './Controller.jsx';
import { puntero } from './Puntero.jsx';

let molde = null;
export const nuevaHoja = () => (molde ??= toonifica(junta(centella()))).clone(true);

export function HojaEnMano() {
  const ref = useRef(), hoja = useMemo(() => nuevaHoja(), []);
  const e = useMemo(() => ({ antes: new THREE.Vector3(), vel: new THREE.Vector3(), giro: 0.5, der: new THREE.Vector3(), arr: new THREE.Vector3(), atras: new THREE.Vector3(), q: new THREE.Quaternion() }), []);
  useFrame(({ camera }, dt) => {
    const R = hands.right, donde = R.present ? R.pos : puntero.tajo?.b, g = ref.current;
    g.visible = world.room.active && world.room.kroom && !!donde && !world.tact;
    if (!g.visible) return;
    e.vel.lerp(e.q0 ? donde.clone().sub(e.antes).divideScalar(Math.max(dt, 1e-3)) : e.vel.set(0, 0, 0), 0.35);
    e.q0 = true; e.antes.copy(donde);
    camera.matrixWorld.extractBasis(e.der, e.arr, e.atras);
    const vx = e.vel.dot(e.der), vy = e.vel.dot(e.arr), rapido = Math.hypot(vx, vy);
    // quieta descansa inclinada; al moverse, la punta va adelante
    const quiere = rapido > 4 ? Math.atan2(vy, vx) - Math.PI / 2 : -0.5;
    e.giro += Math.atan2(Math.sin(quiere - e.giro), Math.cos(quiere - e.giro)) * Math.min(1, dt * 14);
    g.position.copy(donde).addScaledVector(e.atras, 2.6);
    g.quaternion.copy(camera.quaternion).multiply(e.q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), e.giro));
  });
  return <group ref={ref} visible={false}><primitive object={hoja} scale={1.15} /></group>;
}

// ==========================================
// CURSORES HOLOGRÁFICOS DE LAS MANOS
// Izquierda (cian) = poderes · Derecha (amarillo) = target y Takt
// ==========================================
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRAND } from '../config.js';
import { hands } from './Controller.jsx';
import { puntero } from './Puntero.jsx';
import { world } from '../core/instance.js';
import { byId } from '../core/world.js';

const SEGMENTS = 64;
const scaleTmp = new THREE.Vector3();

function Cursor({ side, color }) {
  const root = useRef();
  const ring = useRef();
  const core = useRef();
  const charge = useRef();
  const chargeGeo = useMemo(() => new THREE.RingGeometry(0.62, 0.72, SEGMENTS, 1, Math.PI / 2, Math.PI * 2), []);
  const chargeMat = useRef();

  useFrame(({ camera }, dt) => {
    const h = hands[side];
    const g = root.current;
    g.visible = h.present;
    if (!h.present) return;
    g.position.lerp(h.pos, 1 - Math.exp(-dt * 30));
    g.quaternion.copy(camera.quaternion);

    const pose = h.gesture.pose;
    const pinching = pose === 'pinch-index' || pose === 'pinch-pinky';
    const s = pinching ? 0.55 : 1;
    ring.current.scale.lerp(scaleTmp.setScalar(s), 0.25);
    ring.current.rotation.z += dt * (pinching ? 6 : 1.5);
    core.current.scale.setScalar(pinching ? 1.4 : 1);

    // Arco de carga: Remolino (cian), cerrar (rojo), Marea Alta (amarillo), Candela (naranja).
    const c = h.charge;
    charge.current.visible = c > 0;
    chargeGeo.setDrawRange(0, Math.floor(c * SEGMENTS) * 6);
    chargeMat.current.color.set({ collapse: BRAND.HEART, kroom: BRAND.YELLOW, gamma: '#ff8a2a' }[h.chargeKind] ?? BRAND.ROOM);
  });

  return (
    <group ref={root} visible={false} renderOrder={20}>
      <mesh ref={core}>
        <circleGeometry args={[0.12, 24]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={false} />
      </mesh>
      <group ref={ring}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation-z={(i * Math.PI * 2) / 3}>
            <ringGeometry args={[0.38, 0.44, 16, 1, 0, Math.PI / 2]} />
            <meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent opacity={0.9} />
          </mesh>
        ))}
      </group>
      <mesh ref={charge} geometry={chargeGeo} visible={false}>
        <meshBasicMaterial ref={chargeMat} toneMapped={false} depthTest={false} transparent side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// Línea de la mano derecha a lo que estás apuntando.
function Tether() {
  const line = useMemo(() => {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineDashedMaterial({ color: BRAND.YELLOW, dashSize: 0.25, gapSize: 0.15, transparent: true, opacity: 0.7, toneMapped: false, depthTest: false });
    return new THREE.Line(geo, mat);
  }, []);

  useFrame(() => {
    const target = world.hoverId && byId(world, world.hoverId);
    const via = world.tact?.via === 'puntero' ? puntero.pos : hands.right.present ? hands.right.pos : null;
    line.visible = !!(via && target);
    if (!line.visible) return;
    const p = line.geometry.attributes.position;
    p.setXYZ(0, via.x, via.y, via.z);
    p.setXYZ(1, target.pos.x, target.pos.y, target.pos.z);
    p.needsUpdate = true;
    line.computeLineDistances();
    line.material.color.set(world.tact ? BRAND.ROOM : BRAND.YELLOW);
  });

  return <primitive object={line} renderOrder={19} />;
}

export function HandCursors() {
  return (
    <>
      <Cursor side="left" color={BRAND.CYAN} />
      <Cursor side="right" color={BRAND.YELLOW} />
      <Tether />
    </>
  );
}

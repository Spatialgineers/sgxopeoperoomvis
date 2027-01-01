// Lo que estaba en la versión de AI Studio y ayuda a apuntar: cámaras, línea del corte, profundidad de la hoja y sacudida.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { BRAND } from '../config.js';
import { world } from '../core/instance.js';
import { bus } from '../core/store.js';
import { ponReloj } from './toon.js';
import { luzDeHoja } from './Hoja.jsx';

export const CAMARAS = { orbita: { nombre: 'Órbita', v: [0, 0.1, 1], d: 1 }, cerca: { nombre: 'De cerca', v: [0.32, 0.12, 1], d: 0.62 }, tactica: { nombre: 'Desde arriba', v: [0, 1.5, 1], d: 1.05 }, filo: { nombre: 'Al filo', v: [-0.95, -0.02, 1], d: 0.72 } };
let va = null;
export const ponCamara = (id) => { va = { ...CAMARAS[id], t: 0 }; };

/** Lleva la cámara a la toma y sacude en los golpes. */
export function Camaras() {
  const luz = useRef(), { camera, controls } = useThree(), base = useRef(0), sac = useRef(0), antes = useRef(new THREE.Vector3());
  useEffect(() => bus.on((ev) => { const k = { tajo: ev.nombre ? 0.35 : 0, cantazo: 0.3 + 0.22 * (ev.fuerza ?? 0), gamma: 0.8, shambles: 0.5, calambre: 0.7, kroom: 0.9, explota: ev.tipo === 'bomba' ? 0.75 : 0.35, trueno: 0.8, temblor: 1.2, quiebre: 0.5, columna: 0.5, llamarada: 0.6, tranque: 0.4 }[ev.type]; if (k) sac.current = Math.min(1.2, sac.current + k); }), []);
  useFrame((_, dt) => {
    ponReloj(world.time % 1000);
    luz.current.position.copy(luzDeHoja.pos); luz.current.intensity = luzDeHoja.v * (luzDeHoja.oro ? 46 : 22); luz.current.color.set(luzDeHoja.oro ? '#ffc43a' : '#7fe9ff');
    camera.position.sub(antes.current); antes.current.set(0, 0, 0);
    const T = controls?.target ?? new THREE.Vector3(), d = camera.position.distanceTo(T); if (!va) { if (!base.current) base.current = d; } else {
      if (!va.t) { va.d0 = d; va.p0 = camera.position.clone().sub(T).normalize(); va.meta = (camera.userData.lejos ?? d) * va.d; }
      va.t = Math.min(1, va.t + dt / 0.7); const e = 1 - (1 - va.t) ** 3, n = va.p0.clone().lerp(new THREE.Vector3(...va.v).normalize(), e).normalize();
      camera.position.copy(T).addScaledVector(n, THREE.MathUtils.lerp(va.d0, va.meta, e)); camera.lookAt(T); if (va.t >= 1) va = null;
    }
    if (sac.current > 0.01 && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const a = sac.current ** 2 * 0.42, t = world.time * 43; antes.current.set(Math.sin(t * 1.3) * a, Math.cos(t * 1.7) * a, 0).applyQuaternion(camera.quaternion); camera.position.add(antes.current); }
    sac.current *= Math.exp(-dt * 6);
  }, -0.5); // antes de dibujar, sin adueñarse del ciclo
  return <pointLight ref={luz} intensity={0} distance={9} />;
}

/** La línea por donde va a cortar el botón, y con profundidad fija, el plano de la hoja y la sombra de cada pieza en el piso. */
export function Precision({ ver }) {
  const linea = useRef(), plano = useRef(), sonar = useRef(), { camera } = useThree(), o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []);
  useFrame(() => {
    const on = ver && world.modo === 'corta' && world.room.active, P = world.entities.filter((e) => e.kind === 'fruit').slice(0, 24);
    linea.current.visible = on && world.angulo !== null;
    if (linea.current.visible) { const T = P.filter((e) => world.targets.includes(e.id)), L = T.length ? T : P, x = new THREE.Vector3(); L.forEach((e) => x.add(e.pos)); x.divideScalar(Math.max(1, L.length)); linea.current.position.copy(x); linea.current.quaternion.copy(camera.quaternion); linea.current.rotateZ(THREE.MathUtils.degToRad(world.angulo)); linea.current.scale.x = T.length === 1 ? T[0].size * 3 : 22; }
    const f = on && world.fondo !== null; plano.current.visible = f; sonar.current.visible = f; if (!f) return;
    plano.current.position.set(0, -4.94, world.fondo);
    P.forEach((e, i) => { const ya = Math.abs(e.pos.z - world.fondo) < e.size * 0.9; o.position.set(e.pos.x, -4.93, e.pos.z); o.rotation.x = -Math.PI / 2; o.scale.setScalar(e.size * 0.7); o.updateMatrix(); sonar.current.setMatrixAt(i, o.matrix); sonar.current.setColorAt(i, c.set(ya ? BRAND.YELLOW : BRAND.CYAN)); }); sonar.current.count = P.length; sonar.current.instanceMatrix.needsUpdate = true; if (sonar.current.instanceColor) sonar.current.instanceColor.needsUpdate = true;
  });
  const M = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
  return (
    <>
      <mesh ref={linea} visible={false} renderOrder={18}><planeGeometry args={[1, 0.05]} /><meshBasicMaterial color={BRAND.YELLOW} opacity={0.75} {...M} /></mesh>
      <mesh ref={plano} visible={false} rotation-x={-Math.PI / 2}><planeGeometry args={[22, 0.12]} /><meshBasicMaterial color={BRAND.YELLOW} opacity={0.9} {...M} depthTest /></mesh>
      <instancedMesh ref={sonar} args={[null, null, 24]} visible={false} frustumCulled={false}><ringGeometry args={[0.86, 1, 40]} /><meshBasicMaterial {...M} depthTest opacity={0.9} /></instancedMesh>
    </>
  );
}

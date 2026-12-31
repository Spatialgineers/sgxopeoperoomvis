// ==========================================
// EFECTOS TRANSITORIOS (cortes, ondas, Shambles)
// Escuchan el bus de eventos y se autodestruyen al terminar.
// ==========================================
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { BRAND, MACHETE } from '../config.js';
import { bus } from '../core/store.js';
import { world } from '../core/instance.js';

let fxId = 0;
const Z = new THREE.Vector3(0, 0, 1);

/** Llama `fn(p)` con el progreso 0→1 y `done()` una sola vez al terminar. */
function useLifetime(fx, dur, done, fn) {
  const finished = useRef(false);
  useFrame((state) => {
    if (finished.current) return;
    const p = (world.time - fx.t) / dur;
    if (p >= 1) {
      finished.current = true;
      done();
      return;
    }
    fn(Math.max(0, p), state);
  });
}

// Disco de luz en el plano del corte.
function CutFlash({ fx, done }) {
  const ref = useRef();
  const q = new THREE.Quaternion().setFromUnitVectors(Z, fx.normal);
  useLifetime(fx, 0.45, done, (p) => {
    ref.current.scale.setScalar(fx.size * (0.4 + 1.6 * Math.sqrt(p)));
    ref.current.material.opacity = 1 - p;
  });
  return (
    <mesh ref={ref} position={fx.pos} quaternion={q}>
      <circleGeometry args={[1, 48]} />
      <meshBasicMaterial color="#e8fdff" transparent side={THREE.DoubleSide} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}

// Onda esférica (Shambles, Mes, ROOM).
function Shock({ fx, done }) {
  const ref = useRef();
  useLifetime(fx, fx.dur, done, (p, { camera }) => {
    const e = 1 - (1 - p) ** 3;
    ref.current.scale.setScalar(fx.from + (fx.to - fx.from) * e);
    ref.current.material.opacity = (1 - p) * fx.alpha;
    ref.current.quaternion.copy(camera.quaternion);
  });
  return (
    <mesh ref={ref} position={fx.pos}>
      <ringGeometry args={[0.9, 1, 64]} />
      <meshBasicMaterial color={fx.color} transparent toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
  );
}

function WireBurst({ fx, done }) {
  const ref = useRef();
  useLifetime(fx, 0.5, done, (p) => {
    ref.current.scale.setScalar(fx.size * (1 + p * 1.5));
    ref.current.rotation.y = p * 2;
    ref.current.material.opacity = 1 - p;
  });
  return (
    <mesh ref={ref} position={fx.pos}>
      <icosahedronGeometry args={[1, 1]} />
      <meshBasicMaterial color={fx.color} wireframe transparent toneMapped={false} />
    </mesh>
  );
}

// El machete del Almacén cruza la escena por donde fue el corte, con su estela.
function Machete({ fx, done }) {
  const { scene } = useGLTF(MACHETE);
  const hoja = useMemo(() => scene.clone(true), [scene]);
  const ref = useRef(), estela = useRef();
  useLifetime(fx, 0.38, done, (p, { camera }) => {
    const vista = camera.getWorldDirection(new THREE.Vector3());
    const dir = new THREE.Vector3().crossVectors(vista, fx.normal);
    if (dir.lengthSq() < 0.05) dir.set(1, 0, 0).applyQuaternion(camera.quaternion); // corte de frente
    dir.normalize();
    const e = 1 - (1 - p) ** 2.4, L = fx.size * 3.4;
    const arriba = new THREE.Vector3().crossVectors(dir, vista).normalize();
    // la hoja viaja con la punta adelante y gira la muñeca al pasar
    const eje = dir.clone().applyAxisAngle(vista, 0.95 - e * 1.5);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(eje, vista), eje, vista.clone().negate()));
    ref.current.quaternion.copy(q);
    ref.current.position.copy(fx.pos).addScaledVector(dir, (e - 0.62) * L * 1.5).addScaledVector(vista, -fx.size * 1.5);
    ref.current.visible = p > 0.01;
    const m = new THREE.Matrix4().makeBasis(dir, arriba, vista.clone().negate());
    estela.current.quaternion.setFromRotationMatrix(m);
    estela.current.position.copy(fx.pos).addScaledVector(dir, (e - 1) * L * 0.5).addScaledVector(vista, -fx.size * 1.3);
    estela.current.scale.set(L * (0.3 + e), 0.16 * (1 - p), 1);
    estela.current.material.opacity = 1 - p;
  });
  return (
    <>
      <group ref={ref} visible={false}><primitive object={hoja} scale={fx.size * 2.7} position-y={-fx.size * 0.5} /></group>
      <mesh ref={estela} renderOrder={18}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color={BRAND.YELLOW} transparent toneMapped={false} depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

const KINDS = { machete: Machete, cut: CutFlash, shock: Shock, burst: WireBurst };

function toFx(ev) {
  const base = { t: world.time };
  switch (ev.type) {
    case 'cut':
      return [{ ...base, kind: 'cut', pos: ev.pos, normal: ev.normal, size: ev.size }];
    case 'tajo':
      return [{ ...base, kind: 'machete', pos: ev.pos, normal: ev.normal, size: Math.max(1.2, ev.size) }];
    case 'llega':
      return [{ ...base, kind: 'shock', pos: ev.pos, color: ev.color, from: 0.4, to: 2.6, dur: 0.5, alpha: 0.8 }];
    case 'room-open':
      return [
        { ...base, kind: 'shock', pos: ev.pos, color: BRAND.ROOM, from: 0.2, to: 6, dur: 0.6, alpha: 1 },
        { ...base, kind: 'shock', pos: ev.pos, color: '#ffffff', from: 0.1, to: 3, dur: 0.4, alpha: 0.8 },
      ];
    case 'room-collapse':
      return [{ ...base, kind: 'shock', pos: world.room.center.clone(), color: BRAND.ROOM, from: world.room.radius, to: 0.5, dur: 0.35, alpha: 0.8 }];
    case 'mes':
      return [
        { ...base, kind: 'shock', pos: ev.pos, color: BRAND.HEART, from: 0.5, to: 3.5, dur: 0.5, alpha: 1 },
        { ...base, kind: 'burst', pos: ev.pos, color: BRAND.HEART, size: 1 },
      ];
    case 'heart-return':
      return [{ ...base, kind: 'shock', pos: ev.pos, color: BRAND.HEART, from: 3, to: 0.3, dur: 0.4, alpha: 1 }];
    case 'shambles':
      return ev.from.flatMap((p, i) => [
        { ...base, kind: 'burst', pos: p, color: BRAND.ROOM, size: 1.4 },
        { ...base, kind: 'shock', pos: ev.to[i], color: ev.colors[i], from: 0.3, to: 4, dur: 0.45, alpha: 1 },
      ]);
    case 'target-on':
      return [{ ...base, kind: 'shock', pos: ev.pos, color: BRAND.YELLOW, from: 3.5, to: 1.8, dur: 0.25, alpha: 0.9 }];
    default:
      return [];
  }
}

export function Effects() {
  const [list, setList] = useState([]);

  useEffect(() => bus.on((ev) => {
    const add = toFx(ev);
    if (add.length) setList((l) => [...l, ...add.map((f) => ({ ...f, id: ++fxId }))]);
  }), []);

  const remove = (id) => setList((l) => l.filter((f) => f.id !== id));

  return list.map((fx) => {
    const C = KINDS[fx.kind];
    return <Suspense key={fx.id} fallback={null}><C fx={fx} done={() => remove(fx.id)} /></Suspense>;
  });
}

// ==========================================
// EFECTOS TRANSITORIOS (cortes, ondas, Shambles)
// Escuchan el bus de eventos y se autodestruyen al terminar.
// ==========================================
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRAND } from '../config.js';
import { nuevaHoja } from './Hoja.jsx';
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

// La Centella cruza la escena por donde fue el corte, con su estela.
function Hoja({ fx, done }) {
  const hoja = useMemo(() => nuevaHoja(), []);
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
    estela.current.scale.set(L * (0.3 + e), (fx.kroom ? 0.5 : 0.24) * (1 - p), 1);
    estela.current.material.opacity = 1 - p;
  });
  return (
    <>
      <group ref={ref} visible={false}><primitive object={hoja} scale={fx.size * (fx.kroom ? 1.05 : 0.8)} position-y={-fx.size * 1.2} /></group>
      <mesh ref={estela} renderOrder={18}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color={fx.kroom ? BRAND.YELLOW : '#eafcff'} transparent toneMapped={false} depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

// Doblones que saltan de lo que se corta: caen y se apagan.
const monedaGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), monedaMat = new THREE.MeshToonMaterial({ color: '#ffc928' });
function Doblones({ fx, done }) {
  const ref = useRef(), o = useMemo(() => new THREE.Object3D(), []);
  const V = useMemo(() => Array.from({ length: fx.n }, () => [(Math.random() - 0.5) * 9, 4 + Math.random() * 6, (Math.random() - 0.5) * 7, Math.random() * 9]), [fx.n]);
  useLifetime(fx, 1.1, done, (p) => {
    const t = p * 1.1;
    V.forEach(([x, y, z, g], i) => { o.position.set(fx.pos.x + x * t, fx.pos.y + y * t - 9 * t * t, fx.pos.z + z * t); o.rotation.set(g + t * 11, g, t * 7); o.scale.setScalar(p > 0.8 ? (1 - p) * 5 : 1); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[monedaGeo, monedaMat, fx.n]} frustumCulled={false} />;
}

// La cortina del Catalejo: un aro que barre el Room de abajo a arriba.
function Barrida({ fx, done }) {
  const ref = useRef();
  useLifetime(fx, 0.9, done, (p) => { const y = -1 + 2 * p; ref.current.position.set(fx.pos.x, fx.pos.y + y * fx.size, fx.pos.z); ref.current.scale.setScalar(fx.size * Math.sqrt(Math.max(0.001, 1 - y * y))); ref.current.material.opacity = 0.9 * (1 - p * 0.6); });
  return <mesh ref={ref} rotation-x={Math.PI / 2}><torusGeometry args={[1, 0.008, 8, 90]} /><meshBasicMaterial color={BRAND.CYAN} transparent toneMapped={false} depthWrite={false} /></mesh>;
}

const KINDS = { hoja: Hoja, doblones: Doblones, barrida: Barrida, cut: CutFlash, shock: Shock, burst: WireBurst };

function toFx(ev) {
  const base = { t: world.time };
  switch (ev.type) {
    case 'cut':
      return [{ ...base, kind: 'cut', pos: ev.pos, normal: ev.normal, size: ev.size }];
    case 'tajo':
      return [{ ...base, kind: 'hoja', pos: ev.pos, normal: ev.normal, size: Math.max(1.2, ev.size), kroom: ev.kroom }, ...(ev.nombre ? [{ ...base, kind: 'doblones', pos: ev.pos, n: ev.combo > 3 ? 14 : 8 }] : [])];
    case 'scan':
      return [{ ...base, kind: 'barrida', pos: ev.pos, size: ev.radio }];
    case 'gamma':
      return [{ ...base, kind: 'shock', pos: ev.pos, color: '#7dffb8', from: 0.2, to: 4.5, dur: 0.55, alpha: 1 }, { ...base, kind: 'burst', pos: ev.pos, color: '#7dffb8', size: 1.3 }];
    case 'kroom':
      return [{ ...base, kind: 'shock', pos: ev.pos, color: BRAND.YELLOW, from: 1, to: 16, dur: 0.8, alpha: 1 }];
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

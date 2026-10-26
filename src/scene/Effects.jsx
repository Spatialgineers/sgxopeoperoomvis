// ==========================================
// EFECTOS TRANSITORIOS (cortes, ondas, Shambles)
// Escuchan el bus de eventos y se autodestruyen al terminar.
// ==========================================
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRAND } from '../config.js';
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

const KINDS = { cut: CutFlash, shock: Shock, burst: WireBurst };

function toFx(ev) {
  const base = { t: world.time };
  switch (ev.type) {
    case 'cut':
      return [{ ...base, kind: 'cut', pos: ev.pos, normal: ev.normal, size: ev.size }];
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
    return <C key={fx.id} fx={fx} done={() => remove(fx.id)} />;
  });
}

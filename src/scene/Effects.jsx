// ==========================================
// EFECTOS TRANSITORIOS (cortes, ondas, Shambles)
// Escuchan el bus de eventos y se autodestruyen al terminar.
// ==========================================
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRAND } from '../config.js';
import { useHoja } from './Hoja.jsx';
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
  const hoja = useHoja();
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

// Un rayo entre dos puntos: quebrado, y se redibuja tres veces mientras dura.
function Rayo({ fx, done }) {
  const ref = useRef(), geo = useMemo(() => new THREE.BufferGeometry(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const paso = useRef(-1);
  useLifetime(fx, 0.5, done, (p, { camera }) => {
    const k = Math.floor(p * 6); ref.current.material.opacity = 1 - p * p;
    if (k === paso.current) return; paso.current = k;
    const N = 13, v = camera.getWorldDirection(new THREE.Vector3()), d = fx.b.clone().sub(fx.a), L = d.length(), l = new THREE.Vector3().crossVectors(d, v).normalize(), pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, s = (i && i < N ? (Math.random() - 0.5) * L * 0.2 : 0), c = fx.a.clone().addScaledVector(d, t).addScaledVector(l, s).addScaledVector(v, -1.2), w = 0.14 * (1 - p) * (0.5 + Math.random()); pos.push(...c.clone().addScaledVector(l, w).toArray(), ...c.addScaledVector(l, -w).toArray()); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  });
  return <mesh ref={ref} geometry={geo} frustumCulled={false} renderOrder={17}><meshBasicMaterial color={fx.color} transparent toneMapped={false} depthTest={false} side={THREE.DoubleSide} /></mesh>;
}
// Una raya de luz por donde pasó el trazo: hilo, candela o las tres hojas.
function Raya({ fx, done }) {
  const refs = useRef([]); const N = fx.n ?? 1;
  useLifetime(fx, 0.34, done, (p, { camera }) => {
    const v = camera.getWorldDirection(new THREE.Vector3()), d = fx.b.clone().sub(fx.a), L = d.length(), y = new THREE.Vector3().crossVectors(d.clone().normalize(), v).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.normalize(), y, v.clone().negate()));
    refs.current.forEach((m, i) => { if (!m) return; const e = Math.min(1, p * 2.4 - i * 0.12); m.position.lerpVectors(fx.a, fx.b, 0.5 * Math.max(0, e)).addScaledVector(y, (i - (N - 1) / 2) * 0.62).addScaledVector(v, -2); m.quaternion.copy(q); m.scale.set(Math.max(0.01, L * e), (fx.ancho ?? 0.12) * (1 - p), 1); m.material.opacity = 1 - p * p; });
  });
  return Array.from({ length: N }, (_, i) => <mesh key={i} ref={(m) => { refs.current[i] = m; }} renderOrder={18}><planeGeometry /><meshBasicMaterial color={fx.colores?.[i] ?? fx.color} transparent toneMapped={false} depthTest={false} side={THREE.DoubleSide} /></mesh>);
}
// Explosión de anime: bolas que crecen por capas, de blanco a humo.
const bolaBum = new THREE.IcosahedronGeometry(1, 3);
const matBum = new THREE.ShaderMaterial({ toneMapped: false, // tres planos por bola: orilla oscura, cuerpo y luz arriba
  vertexShader: 'varying vec3 c, n; void main(){ c = instanceColor; n = normalize(normalMatrix * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec3 c, n; void main(){ vec3 N = normalize(n); float l = dot(N, normalize(vec3(-.35,.7,.6))); vec3 k = mix(c * vec3(.42,.22,.24), c, smoothstep(.12,.17,l)); k = mix(k, min(c * 1.35 + .22, vec3(1.)), smoothstep(.72,.77,l)); gl_FragColor = vec4(k, 1.); }' });
function Bum({ fx, done }) {
  const ref = useRef(), o = useMemo(() => new THREE.Object3D(), []), c = useMemo(() => new THREE.Color(), []), N = 20;
  const V = useMemo(() => Array.from({ length: N }, () => { const a = Math.random() * 6.28, y = Math.random() * 2 - 0.7, r = Math.sqrt(Math.max(0, 1 - y * y * 0.6)); return [Math.cos(a) * r, y, Math.sin(a) * r, 0.5 + Math.random() * 0.7, Math.random() * 0.18]; }), []);
  useLifetime(fx, 0.95, done, (p) => {
    V.forEach(([x, y, z, s, t], i) => { const k = Math.max(0, Math.min(1, (p - t) / (1 - t))), e = 1 - (1 - k) ** 3; o.position.set(fx.pos.x + x * fx.r * 0.55 * e, fx.pos.y + (y * 0.5 + k * 0.35) * fx.r * e, fx.pos.z + z * fx.r * 0.45 * e); o.scale.setScalar(Math.max(0.001, s * fx.r * 0.235 * Math.sin(Math.min(1, k * 1.25 + 0.12) * Math.PI) ** 0.6)); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); ref.current.setColorAt(i, c.set(k < 0.12 ? '#ffffff' : k < 0.3 ? '#ffe07a' : k < 0.5 ? '#ff8a2a' : k < 0.66 ? '#b8371e' : '#3a3340')); });
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[bolaBum, matBum, N]} frustumCulled={false} />;
}
// Cohete de fiestas patronales: rayitas de colores que se abren y caen.
const chispaGeo = new THREE.PlaneGeometry(0.09, 0.62), PATRONALES = ['#00ddff', '#fdcc0d', '#ff4f7b', '#ffffff', '#7dff9a'];
function Cohete({ fx, done }) {
  const ref = useRef(), o = useMemo(() => new THREE.Object3D(), []), N = 72, up = useMemo(() => new THREE.Vector3(0, 1, 0), []), c = useMemo(() => new THREE.Color(), []);
  const V = useMemo(() => Array.from({ length: N }, (_, i) => { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(i % 2 ? 11 : 7.5); }), []);
  useLifetime(fx, 1.25, done, (p) => { const t = p * 1.25; V.forEach((v, i) => { const f = 1 - Math.exp(-t * 3); o.position.copy(v).multiplyScalar(f / 3).add(fx.pos); o.position.y -= 3.2 * t * t; o.quaternion.setFromUnitVectors(up, v.clone().normalize()); o.scale.set(1, Math.max(0.01, 1.4 * (1 - p)), 1); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); ref.current.setColorAt(i, c.set(PATRONALES[i % 5])); }); ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true; ref.current.material.opacity = p > 0.7 ? (1 - p) / 0.3 : 1; });
  return <instancedMesh ref={ref} args={[chispaGeo, null, N]} frustumCulled={false}><meshBasicMaterial transparent toneMapped={false} side={THREE.DoubleSide} depthWrite={false} /></instancedMesh>;
}
const entre = (base, P, color) => P.slice(1).map((b, i) => ({ ...base, kind: 'rayo', a: P[i], b, color }));

// La cortina del Catalejo: un aro que barre el Room de abajo a arriba.
function Barrida({ fx, done }) {
  const ref = useRef();
  useLifetime(fx, 0.9, done, (p) => { const y = -1 + 2 * p; ref.current.position.set(fx.pos.x, fx.pos.y + y * fx.size, fx.pos.z); ref.current.scale.setScalar(fx.size * Math.sqrt(Math.max(0.001, 1 - y * y))); ref.current.material.opacity = 0.9 * (1 - p * 0.6); });
  return <mesh ref={ref} rotation-x={Math.PI / 2}><torusGeometry args={[1, 0.008, 8, 90]} /><meshBasicMaterial color={BRAND.CYAN} transparent toneMapped={false} depthWrite={false} /></mesh>;
}

const KINDS = { raya: Raya, bum: Bum, cohete: Cohete, rayo: Rayo, hoja: Hoja, doblones: Doblones, barrida: Barrida, cut: CutFlash, shock: Shock, burst: WireBurst };

function toFx(ev) {
  const base = { t: world.time };
  switch (ev.type) {
    case 'hilazo':
      return [{ ...base, kind: 'raya', a: ev.a, b: ev.b, color: '#fff3d0', ancho: 0.07 }];
    case 'fuegazo':
      return [{ ...base, kind: 'raya', a: ev.a, b: ev.b, n: 2, colores: ['#ffd23a', '#ff6a1e'], ancho: 0.42 }];
    case 'trinca':
      return [{ ...base, kind: 'raya', a: ev.a, b: ev.b, n: 3, colores: ['#7fe9ff', '#ffc43a', '#ff6f61'], ancho: 0.2 }];
    case 'apreton':
      return ev.pos.map((p) => ({ ...base, kind: 'shock', pos: p, color: '#fff3d0', from: 2.6, to: 0.2, dur: 0.22, alpha: 1 }));
    case 'explota':
      return ev.tipo === 'cohete' ? [{ ...base, kind: 'cohete', pos: ev.pos }, { ...base, kind: 'shock', pos: ev.pos, color: '#ffffff', from: 0.2, to: 3, dur: 0.3, alpha: 1 }] : [{ ...base, kind: 'bum', pos: ev.pos, r: ev.r * (ev.tipo === 'pique' ? 0.6 : 0.85) }, { ...base, kind: 'shock', pos: ev.pos, color: '#ffe9a8', from: 0.4, to: ev.r, dur: 0.35, alpha: 1 }];
    case 'trueno':
      return [...entre(base, [new THREE.Vector3(ev.pos.x + 2.5, 17, ev.pos.z - 1), ev.pos], '#ffffff'), ...entre(base, [new THREE.Vector3(ev.pos.x - 1, 17, ev.pos.z), ev.pos], '#fff07a'), ...entre(base, [ev.pos, new THREE.Vector3(ev.pos.x + 1.5, -5, ev.pos.z)], '#9fe8ff'), { ...base, kind: 'shock', pos: ev.pos, color: '#fff9d0', from: 0.2, to: 4.5, dur: 0.4, alpha: 1 }];
    case 'escarcha':
      return ev.pos.map((p) => ({ ...base, kind: 'shock', pos: p, color: '#c9f1ff', from: 3, to: 1, dur: 0.4, alpha: 1 }));
    case 'quiebre':
      return [{ ...base, kind: 'burst', pos: ev.pos, color: '#dff6ff', size: ev.size * 1.2 }, { ...base, kind: 'shock', pos: ev.pos, color: '#ffffff', from: 0.5, to: 5, dur: 0.4, alpha: 1 }];
    case 'temblor':
      return [0, 1, 2].map((i) => ({ ...base, t: base.t + i * 0.09, kind: 'barrida', pos: new THREE.Vector3(0, -5 + i * 0.4, 0), size: 9 + i * 2 }));
    case 'cut':
      return [{ ...base, kind: 'cut', pos: ev.pos, normal: ev.normal, size: ev.size }];
    case 'tajo':
      if (world.modo !== 'corta' && world.modo !== 'mueve') return ev.nombre ? [{ ...base, kind: 'doblones', pos: ev.pos, n: 5 }] : []; // cada modo trae su propia hoja
      return [{ ...base, kind: 'hoja', pos: ev.pos, normal: ev.normal, size: Math.max(1.2, ev.size), kroom: ev.kroom }, ...(ev.nombre ? [{ ...base, kind: 'doblones', pos: ev.pos, n: ev.combo > 3 ? 14 : 8 }] : [])];
    case 'scan':
      return [{ ...base, kind: 'barrida', pos: ev.pos, size: ev.radio }];
    case 'gamma':
      return [{ ...base, kind: 'shock', pos: ev.pos, color: '#ff8a2a', from: 0.2, to: 4.5, dur: 0.55, alpha: 1 }, { ...base, kind: 'burst', pos: ev.pos, color: '#ff8a2a', size: 1.3 }];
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
      return [...entre(base, [...ev.from, ev.from.length > 2 ? ev.from[0] : ev.to[0]], BRAND.CYAN), ...ev.from.flatMap((p, i) => [
        { ...base, kind: 'burst', pos: p, color: BRAND.ROOM, size: 1.4 },
        { ...base, kind: 'shock', pos: ev.to[i], color: ev.colors[i], from: 0.3, to: 4, dur: 0.45, alpha: 1 },
      ])];
    case 'calambre':
      return [...entre(base, ev.pos.length > 1 ? ev.pos : [new THREE.Vector3(ev.pos[0].x - 2, 8, ev.pos[0].z), ev.pos[0]], '#fff3a0'), ...entre(base, ev.pos.length > 1 ? ev.pos : [new THREE.Vector3(ev.pos[0].x + 2, 8, ev.pos[0].z), ev.pos[0]], BRAND.CYAN), ...ev.pos.map((p) => ({ ...base, kind: 'burst', pos: p, color: '#fff3a0', size: 1.5 }))];
    case 'cantazo':
      if (ev.eco) return [{ ...base, kind: 'doblones', pos: ev.pos, n: 4 }];
      return [{ ...base, kind: 'shock', pos: ev.pos, color: '#ffffff', from: 0.3, to: 1.6 + 1.5 * ev.fuerza, dur: 0.3, alpha: 1 }, { ...base, kind: 'doblones', pos: ev.pos, n: ev.fuerza > 2 ? 16 : 5 }];
    case 'levante':
      return ev.pos.map((p) => ({ ...base, kind: 'shock', pos: p, color: BRAND.CYAN, from: 2.4, to: 0.6, dur: 0.5, alpha: 0.8 }));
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

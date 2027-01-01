// ==========================================
// ESCENA 3D
// ==========================================
import { Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from '@react-three/postprocessing';
import { world } from '../core/instance.js';
import { bus } from '../core/store.js';
import { Controller } from './Controller.jsx';
import { RoomDome } from './RoomDome.jsx';
import { Entities } from './Entities.jsx';
import { HandCursors } from './HandCursors.jsx';
import { Effects } from './Effects.jsx';
import { Lugar } from './Lugar.jsx';
import { Puntero } from './Puntero.jsx';
import { visor } from './visor.js';
import { HojaEnMano } from './Hoja.jsx';
import { Tinta } from './Tinta.jsx';
import { Impacto } from './Impacto.jsx';
import { Universo } from './Universo.jsx';
import { Modos } from './Modos.jsx';
import { Brazo } from './Brazo.jsx';
import { Camaras, Precision } from './Ayudas.jsx';

// Re-renderiza la lista de entidades solo cuando el mundo cambia de estructura.
function WorldEntities() {
  const [, setVersion] = useState(world.version);
  useFrame(() => setVersion((v) => (v === world.version ? v : world.version)));
  return <Entities />;
}

// Aberración cromática que "golpea" en cortes y Shambles.
function PostFX({ estilo }) {
  const dpr = useThree((s) => s.viewport.dpr), size = useThree((s) => s.size), comp = useRef();
  useEffect(() => { comp.current?.setSize(size.width, size.height); }, [dpr, size.width, size.height]); // el compositor no se entera solo de que cambió la resolución
  const ca = useRef();
  const kick = useRef(0);
  useEffect(() => bus.on((ev) => {
    if (ev.type === 'shambles') kick.current = 1;
    else if (ev.type === 'tajo' || ev.type === 'room-open') kick.current = Math.max(kick.current, 0.6);
  }), []);
  useFrame((_, dt) => {
    kick.current = Math.max(0, kick.current - dt * 2.5);
    const o = 0.0003 + kick.current * 0.01;
    ca.current?.offset.set(o, o * 0.6);
  });
  return (
    <EffectComposer ref={comp} disableNormalPass multisampling={0}>
      <Tinta grosor={Math.max(0.7, dpr * 0.85)} />
      <Impacto />
      <Universo piezas={estilo.piezas} mundo={estilo.mundo} lapiz={estilo.lapiz} />
      <Bloom luminanceThreshold={1} luminanceSmoothing={0.06} intensity={0.38} mipmapBlur />
      <ChromaticAberration ref={ca} offset={new THREE.Vector2(0.0003, 0.0002)} radialModulation={false} />
      <Vignette eskil={false} offset={0.2} darkness={0.4} />
    </EffectComposer>
  );
}

// La cámara encuadra #hueco, la parte que ningún panel tapa. En pantallas angostas se aleja para que quepa la mesa.
const MEDIO_ANCHO = 9, MEDIO_ALTO = 5;
function Encuadre() {
  const { camera, size, controls, gl } = useThree();
  useEffect(() => {
    const hueco = document.getElementById('hueco');
    const mide = () => {
      const c = gl.domElement.getBoundingClientRect(), h = hueco?.getBoundingClientRect();
      if (!c.width || !c.height) return;
      const r = h && h.width > 40 && h.height > 40 ? h : c;
      const cx = r.left + r.width / 2 - c.left, cy = r.top + r.height / 2 - c.top;
      visor.x = (cx / c.width) * 2 - 1; visor.y = 1 - (cy / c.height) * 2;
      visor.w = r.width / c.width; visor.h = r.height / c.height;
      camera.setViewOffset(c.width, c.height, c.width / 2 - cx, c.height / 2 - cy, c.width, c.height);
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const dist = THREE.MathUtils.clamp(Math.max((MEDIO_ANCHO * c.height) / (tan * r.width), (MEDIO_ALTO * c.height) / (tan * r.height)), 20, 58);
      const target = controls?.target ?? new THREE.Vector3();
      camera.position.sub(target).setLength(dist).add(target); camera.userData.lejos = dist;
      camera.updateProjectionMatrix();
    };
    let pedido = 0;
    const luego = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; mide(); }); };
    mide();
    const ro = new ResizeObserver(luego);
    if (hueco) ro.observe(hueco);
    ro.observe(gl.domElement);
    return () => { ro.disconnect(); cancelAnimationFrame(pedido); };
  }, [camera, controls, gl, size.width, size.height]);
  return null;
}

const FIJA = new URLSearchParams(location.search).has('fija'); // ?fija: no baja la resolución, para sacar fotos en un equipo sin GPU
export function Scene({ lugar, real, quieto, estilo, ligero, linea }) {
  // Si el equipo no da abasto (MediaPipe también usa la GPU), bajamos la resolución.
  const tope = FIJA ? 1.5 : ligero ? 0.75 : Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.25 : 1.75);
  const [dpr, setDpr] = useState(tope);
  useEffect(() => setDpr(tope), [tope]);
  return (
    <Canvas
      shadows={ligero ? false : { type: THREE.PCFShadowMap }}
      flat
      frameloop={quieto ? 'never' : 'always'}
      dpr={dpr}
      gl={{ localClippingEnabled: true, antialias: false, powerPreference: 'high-performance' }}
      camera={{ position: [0, 2.4, 24], fov: 45, near: 0.1, far: 320 }}
    >
      {!FIJA && <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.6, d - 0.25))} onIncline={() => setDpr((d) => Math.min(tope, d + 0.25))} flipflops={3} />}
      <Controller />
      <OrbitControls makeDefault enableDamping dampingFactor={0.06} enablePan={false} minDistance={10} maxDistance={64} minPolarAngle={0.35} maxPolarAngle={1.72} minAzimuthAngle={-1.1} maxAzimuthAngle={1.1} target={[0, 0, 0]} />
      <Encuadre />
      <Lugar id={lugar} real={real} />
      <RoomDome />
      <WorldEntities />
      <Camaras />
      <Precision ver={linea} />
      <Brazo />
      <Modos />
      <Suspense fallback={null}><HojaEnMano /></Suspense>
      <HandCursors />
      <Puntero />
      <Effects />
      <PostFX estilo={estilo} />
    </Canvas>
  );
}

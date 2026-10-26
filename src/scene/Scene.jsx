// ==========================================
// ESCENA 3D
// ==========================================
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls, PerformanceMonitor, Sparkles } from '@react-three/drei';
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from '@react-three/postprocessing';
import { BRAND } from '../config.js';
import { world } from '../core/instance.js';
import { bus } from '../core/store.js';
import { Controller } from './Controller.jsx';
import { RoomDome } from './RoomDome.jsx';
import { Entities } from './Entities.jsx';
import { HandCursors } from './HandCursors.jsx';
import { Effects } from './Effects.jsx';

// Re-renderiza la lista de entidades solo cuando el mundo cambia de estructura.
function WorldEntities() {
  const [, setVersion] = useState(world.version);
  useFrame(() => setVersion((v) => (v === world.version ? v : world.version)));
  return <Entities />;
}

// Aberración cromática que "golpea" en cortes y Shambles.
function PostFX() {
  const ca = useRef();
  const kick = useRef(0);
  useEffect(() => bus.on((ev) => {
    if (ev.type === 'shambles') kick.current = 1;
    else if (ev.type === 'cut' || ev.type === 'room-open') kick.current = Math.max(kick.current, 0.6);
  }), []);
  useFrame((_, dt) => {
    kick.current = Math.max(0, kick.current - dt * 2.5);
    const o = 0.0006 + kick.current * 0.012;
    ca.current?.offset.set(o, o * 0.6);
  });
  return (
    <EffectComposer disableNormalPass multisampling={0}>
      <Bloom luminanceThreshold={0.55} luminanceSmoothing={0.2} intensity={0.9} mipmapBlur />
      <ChromaticAberration ref={ca} offset={new THREE.Vector2(0.0006, 0.0004)} radialModulation={false} />
      <Vignette eskil={false} offset={0.15} darkness={0.85} />
    </EffectComposer>
  );
}

// En pantallas angostas (móvil vertical) alejamos la cámara para que quepan las tres frutas.
const HALF_WIDTH = 9.5;
function ResponsiveCamera() {
  const { camera, size, controls } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = THREE.MathUtils.clamp(HALF_WIDTH / (tanHalf * aspect), 24, 60);
    const target = controls?.target ?? new THREE.Vector3();
    camera.position.sub(target).setLength(dist).add(target);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, controls]);
  return null;
}

function Stage() {
  return (
    <>
      <color attach="background" args={[BRAND.NAVY]} />
      <fog attach="fog" args={[BRAND.NAVY, 40, 110]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[10, 20, 10]} intensity={1.6} />
      <directionalLight position={[-12, -6, -10]} intensity={2.2} color={BRAND.CYAN} />
      <pointLight position={[0, -3, 6]} intensity={25} color={BRAND.MAGENTA} distance={30} />
      <Grid
        position={[0, -5, 0]}
        infiniteGrid
        cellSize={1}
        cellThickness={0.6}
        cellColor="#0f2233"
        sectionSize={5}
        sectionThickness={1}
        sectionColor={BRAND.STEEL}
        fadeDistance={45}
        fadeStrength={4}
      />
      <Sparkles count={120} scale={[40, 18, 30]} size={2} speed={0.2} opacity={0.35} color={BRAND.CYAN} />
    </>
  );
}

export function Scene() {
  // Si el equipo no da abasto (MediaPipe también usa la GPU), bajamos la resolución.
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio || 1, 1.75));
  return (
    <Canvas
      dpr={dpr}
      gl={{ localClippingEnabled: true, antialias: false, powerPreference: 'high-performance' }}
      camera={{ position: [0, 2, 24], fov: 45, near: 0.1, far: 200 }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} onIncline={() => setDpr((d) => Math.min(Math.min(window.devicePixelRatio || 1, 1.75), d + 0.25))} />
      <Controller />
      <Stage />
      <OrbitControls makeDefault enableDamping dampingFactor={0.06} enablePan={false} minDistance={12} maxDistance={64} target={[0, 0, 0]} />
      <ResponsiveCamera />
      <RoomDome />
      <WorldEntities />
      <HandCursors />
      <Effects />
      <PostFX />
    </Canvas>
  );
}

// ==========================================
// FRUTAS, PEDAZOS Y CORAZONES
// ==========================================
import { Component, Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Billboard, useGLTF } from '@react-three/drei';
import { BRAND, FRUITS } from '../config.js';
import { world } from '../core/instance.js';

FRUITS.forEach((f) => useGLTF.preload(f.url));

// ---------- Plantillas normalizadas: centradas en el origen, radio 1 ----------
const templateCache = new WeakMap();
function normalizeTemplate(scene) {
  if (templateCache.has(scene)) return templateCache.get(scene);
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
  const wrapper = new THREE.Group();
  root.position.sub(sphere.center);
  wrapper.add(root);
  wrapper.scale.setScalar(1 / (sphere.radius || 1));
  templateCache.set(scene, wrapper);
  return wrapper;
}

let fallbackTemplate = null;
function proceduralFruit() {
  // Fruta del diablo genérica: esfera con remolinos + tallo, por si el GLB no carga.
  if (fallbackTemplate) return fallbackTemplate;
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.85, 4),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, metalness: 0.1 }),
  );
  body.userData.tint = true;
  g.add(body);
  for (let i = 0; i < 5; i++) {
    const swirl = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.035, 8, 64, Math.PI * 1.4),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }),
    );
    swirl.rotation.set(Math.PI / 2 + (i - 2) * 0.32, 0, i * 1.1);
    g.add(swirl);
  }
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: '#3b7a2a' }),
  );
  stem.position.y = 0.95;
  g.add(stem);
  fallbackTemplate = g;
  return g;
}

// ---------- Fruta (exterior + interior brillante para la cara del corte) ----------
function FruitBody({ template, entity, planes }) {
  const { color, heartless, size } = entity;

  const outer = useMemo(() => {
    const s = template.clone(true);
    s.traverse((c) => {
      if (!c.isMesh) return;
      // Material propio por pedazo: los cortes de una fruta no afectan a las demás.
      c.material = Array.isArray(c.material) ? c.material.map((m) => m.clone()) : c.material.clone();
      // Solo caras frontales: por el corte se tiene que ver la cara interna brillante, no el reverso.
      for (const m of [].concat(c.material)) m.side = THREE.FrontSide;
      if (c.userData.tint) c.material.color.set(color);
      c.userData.baseMaterial = c.material;
    });
    return s;
  }, [template, color]);

  // Cara interna (BackSide) emisiva: a través del corte se ve como una sección sólida que brilla.
  const inner = useMemo(() => {
    const s = template.clone(true);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false });
    s.traverse((c) => { if (c.isMesh) c.material = mat; });
    return s;
  }, [template, color]);

  const ghost = useMemo(() => new THREE.MeshBasicMaterial({
    color, wireframe: true, transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false,
  }), [color]);

  useLayoutEffect(() => {
    outer.traverse((c) => {
      if (!c.isMesh) return;
      c.material = heartless ? ghost : c.userData.baseMaterial;
      for (const m of [].concat(c.material)) {
        m.clippingPlanes = planes;
        m.needsUpdate = true;
      }
    });
    inner.traverse((c) => {
      if (!c.isMesh) return;
      c.material.clippingPlanes = planes;
      c.material.needsUpdate = true;
    });
  }, [outer, inner, ghost, planes, heartless]);

  return (
    <group scale={size}>
      <primitive object={outer} />
      <primitive object={inner} visible={!heartless} />
    </group>
  );
}

function GlbFruit(props) {
  const { scene } = useGLTF(props.entity.fruit.url);
  return <FruitBody {...props} template={normalizeTemplate(scene)} />;
}

// Holograma mientras descarga el GLB.
function LoadingFruit({ entity }) {
  const ref = useRef();
  useFrame(() => { ref.current.rotation.y = world.time * 1.5; });
  return (
    <mesh ref={ref} scale={entity.size}>
      <icosahedronGeometry args={[0.9, 1]} />
      <meshBasicMaterial color={entity.color} wireframe transparent opacity={0.35} toneMapped={false} />
    </mesh>
  );
}

class FruitBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.warn('[ope] modelo GLB no disponible, usando fruta procedural:', err?.message || err); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// ---------- Corazón en cubo (Mes) ----------
const heartGeometry = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.55);
  s.bezierCurveTo(-0.15, -0.38, -0.62, -0.12, -0.6, 0.18);
  s.bezierCurveTo(-0.58, 0.48, -0.2, 0.55, 0, 0.3);
  s.bezierCurveTo(0.2, 0.55, 0.58, 0.48, 0.6, 0.18);
  s.bezierCurveTo(0.62, -0.12, 0.15, -0.38, 0, -0.55);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 24 });
  g.center();
  return g;
})();
const cubeEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, 1.5, 1.5));

function HeartCube({ entity }) {
  const heart = useRef();
  useFrame(() => {
    // "Lub-dub": dos latidos y una pausa.
    const t = (world.time * 1.2) % 1;
    const beat = Math.exp(-((t - 0.1) ** 2) / 0.002) + 0.6 * Math.exp(-((t - 0.3) ** 2) / 0.002);
    heart.current.scale.setScalar(1 + beat * 0.18);
    const intro = Math.min(1, (world.time - entity.bornAt) / 0.35);
    heart.current.parent.scale.setScalar(entity.size * (0.3 + 0.7 * intro));
  });
  return (
    <group>
      <mesh ref={heart}>
        <primitive object={heartGeometry} attach="geometry" />
        <meshStandardMaterial color={BRAND.HEART} emissive={BRAND.HEART} emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      <mesh>
        <boxGeometry args={[1.5, 1.5, 1.5]} />
        <meshPhysicalMaterial color={BRAND.CYAN} transparent opacity={0.08} roughness={0.1} depthWrite={false} />
      </mesh>
      <lineSegments geometry={cubeEdges}>
        <lineBasicMaterial color={BRAND.CYAN} toneMapped={false} />
      </lineSegments>
    </group>
  );
}

// ---------- Retícula de target (amarillo SGX) ----------
const bracket = new THREE.RingGeometry(1.0, 1.08, 24, 1, -Math.PI / 8, Math.PI / 4);

function Reticle({ entity }) {
  const ref = useRef();
  const hover = useRef();
  useFrame(() => {
    const targeted = world.targets.includes(entity.id);
    const hovered = world.hoverId === entity.id;
    ref.current.visible = targeted;
    hover.current.visible = hovered && !targeted;
    const r = entity.size * 1.35;
    if (targeted) {
      ref.current.rotation.z = world.time * 1.2;
      ref.current.scale.setScalar(r * (1 + Math.sin(world.time * 6) * 0.04));
    }
    if (hovered) hover.current.scale.setScalar(r * 0.95);
  });
  return (
    <Billboard>
      <group ref={ref} visible={false}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} geometry={bracket} rotation-z={(i * Math.PI) / 2}>
            <meshBasicMaterial color={BRAND.YELLOW} toneMapped={false} transparent depthTest={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={hover} visible={false}>
        <ringGeometry args={[0.98, 1.0, 64]} />
        <meshBasicMaterial color={BRAND.MAGENTA} toneMapped={false} transparent opacity={0.6} depthTest={false} />
      </mesh>
    </Billboard>
  );
}

// ---------- Entidad genérica ----------
function Entity({ entity }) {
  const group = useRef();
  const planeCount = entity.planes.length;
  const worldPlanes = useMemo(() => entity.planes.map(() => new THREE.Plane()), [entity.planes]);

  useFrame(() => {
    const g = group.current;
    g.position.copy(entity.pos);
    g.quaternion.copy(entity.rot);
    g.updateMatrixWorld();
    for (let i = 0; i < planeCount; i++) {
      worldPlanes[i].copy(entity.planes[i]).applyMatrix4(g.matrixWorld);
    }
  });

  const fallback = <FruitBody template={proceduralFruit()} entity={entity} planes={worldPlanes} />;
  return (
    <group>
      <group ref={group}>
        {entity.kind === 'heart' ? (
          <HeartCube entity={entity} />
        ) : (
          <FruitBoundary fallback={fallback}>
            <Suspense fallback={<LoadingFruit entity={entity} />}>
              <GlbFruit entity={entity} planes={worldPlanes} />
            </Suspense>
          </FruitBoundary>
        )}
      </group>
      <PositionFollower entity={entity}>
        <Reticle entity={entity} />
      </PositionFollower>
    </group>
  );
}

// La retícula sigue la posición pero no la rotación de la entidad.
function PositionFollower({ entity, children }) {
  const ref = useRef();
  useFrame(() => ref.current.position.copy(entity.pos));
  return <group ref={ref}>{children}</group>;
}

// El padre vuelve a renderizar esto cada vez que cambia world.version (cortes, corazones, reset).
export function Entities() {
  return world.entities.map((e) => <Entity key={e.id} entity={e} />);
}

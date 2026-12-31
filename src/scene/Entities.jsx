// ==========================================
// FRUTAS, PEDAZOS Y CORAZONES
// ==========================================
import { Component, Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Billboard, useGLTF, useTexture } from '@react-three/drei';
import { clone as clonaEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BRAND } from '../config.js';
import { PIRATAS } from '../piezas/piratas.js';
import { junta } from '../piezas/junta.js';
import { aToon } from './toon.js';
import { CAPA } from './Impacto.jsx';
import { SCAN_S } from '../core/world.js';
import { world } from '../core/instance.js';


// ---------- Plantillas normalizadas: centradas en el origen, radio 1 ----------
const templateCache = new WeakMap();
function normalizeTemplate(scene) {
  if (templateCache.has(scene)) return templateCache.get(scene);
  const root = clonaEsqueleto(scene); // los animales y la gente traen esqueleto
  root.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(root), c = caja.getCenter(new THREE.Vector3());
  // Radio de verdad, no el de la caja: lo alto y flaco también llena su espacio.
  const [x, y, z] = caja.getSize(new THREE.Vector3()).toArray().sort((p, q) => q - p);
  const radio = Math.max(x * 0.56, Math.hypot(x, y) * 0.5, z * 0.5) || 1;
  const wrapper = new THREE.Group();
  root.position.sub(c);
  wrapper.add(root);
  wrapper.scale.setScalar(1 / radio);
  templateCache.set(scene, wrapper);
  return wrapper;
}

// Una imagen (un «se busca», una lámina) también se corta: es una placa con grosor.
const placas = new WeakMap();
function placaDe(tex) {
  if (placas.has(tex)) return placas.get(tex);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const w = tex.image?.naturalWidth || tex.image?.width || 1, h = tex.image?.naturalHeight || tex.image?.height || 1, d = Math.hypot(w, h) / 2;
  const cara = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, transparent: false });
  const canto = new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.8 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w / d, h / d, 0.09), [canto, canto, canto, canto, cara, cara]));
  placas.set(tex, g);
  return g;
}

const hechas = new Map(); // las piezas piratas se hacen en código, una vez
function plantillaHecha(id) {
  if (!hechas.has(id)) hechas.set(id, normalizeTemplate(junta(PIRATAS[id].crea())));
  return hechas.get(id);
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

// ---------- Pieza (exterior + interior brillante para la cara del corte) ----------
const lista = (m) => [].concat(m);
const hueca = (m) => m.userData.doble || m.alphaTest > 0 || m.transparent; // hojas, telas y techos: no tienen "adentro"

function FruitBody({ template, entity, planes }) {
  const { color, heartless, size } = entity;
  const cortada = planes.length > 0;
  const visto = useRef(0);

  const outer = useMemo(() => {
    const s = clonaEsqueleto(template);
    s.traverse((c) => {
      if (!c.isMesh) return;
      // Material propio por pedazo: los cortes de una pieza no afectan a las demás.
      const M = lista(c.material).map((m) => aToon(m, color));
      c.castShadow = true;
      c.material = Array.isArray(c.material) ? M : M[0];
      if (c.userData.tint) c.material.color.set(color);
      c.userData.baseMaterial = c.material;
      if (c.isSkinnedMesh) c.frustumCulled = false;
    });
    return s;
  }, [template, color]);

  // Cara interna (BackSide) emisiva: a través del corte se ve como una sección sólida que brilla.
  const inner = useMemo(() => {
    const s = clonaEsqueleto(template);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, toneMapped: false });
    s.traverse((c) => {
      if (!c.isMesh) return;
      if (lista(c.material).every((m) => m.side === THREE.DoubleSide || m.alphaTest > 0 || m.transparent)) c.visible = false;
      c.material = mat;
      if (c.isSkinnedMesh) c.frustumCulled = false;
    });
    return s;
  }, [template, color]);

  // Sin corazón: malla de alambre si es sencilla; holograma si es tan densa que el alambre la tapa.
  const ghost = useMemo(() => {
    let tri = 0;
    template.traverse((c) => { if (c.isMesh) tri += (c.geometry.index?.count ?? c.geometry.attributes.position.count) / 3; });
    const malla = tri < 5000;
    return new THREE.MeshBasicMaterial({
      color, wireframe: malla, transparent: true, opacity: malla ? 0.2 : 0.17, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, depthWrite: false,
    });
  }, [template, color]);

  useLayoutEffect(() => {
    outer.traverse((c) => {
      if (!c.isMesh) return;
      c.material = heartless ? ghost : c.userData.baseMaterial;
      for (const m of lista(c.material)) {
        m.clippingPlanes = planes;
        // Cortada, solo caras de afuera: por el tajo se tiene que ver lo de adentro, no el reverso.
        if (m !== ghost) m.side = hueca(m) ? THREE.DoubleSide : THREE.FrontSide;
        m.needsUpdate = true;
      }
    });
    inner.traverse((c) => {
      if (!c.isMesh) return;
      c.material.clippingPlanes = planes;
      c.material.needsUpdate = true;
    });
  }, [outer, inner, ghost, planes, heartless]);

  // Centella: destello por dentro y después, carbón con las orillas ardiendo
  useFrame(() => {
    const v = entity.quemada ? Math.min(1, (world.time - entity.gammaAt) / 0.5) + 1.6 * Math.exp(-(world.time - entity.gammaAt) * 4) : 0;
    if (v === visto.current) return;
    visto.current = v;
    outer.traverse((c) => { if (c.isMesh) lista(c.userData.baseMaterial).forEach((m) => { if (m.userData.u) m.userData.u.uGamma.value = v; }); });
  });

  return (
    <group scale={size}>
      <primitive object={outer} />
      {cortada && !heartless && !entity.quemada && <primitive object={inner} />}
    </group>
  );
}

function GlbFruit(props) {
  const { scene } = useGLTF(props.entity.fruit.url);
  return <FruitBody {...props} template={normalizeTemplate(scene)} />;
}

const HechaFruit = (props) => <FruitBody {...props} template={plantillaHecha(props.entity.fruit.hecha)} />;

function PlacaFruit(props) {
  const tex = useTexture(props.entity.fruit.url);
  return <FruitBody {...props} template={placaDe(tex)} />;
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
const bracket = new THREE.RingGeometry(1.0, 1.045, 16, 1, -Math.PI / 13, Math.PI / 6.5);

function Reticle({ entity }) {
  const ref = useRef();
  const hover = useRef();
  useFrame(() => {
    const targeted = world.targets.includes(entity.id);
    const hovered = world.hoverId === entity.id;
    ref.current.visible = targeted;
    hover.current.visible = hovered && !targeted;
    const r = entity.size * (entity.planes.length ? 0.72 : 1.2);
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
        <meshBasicMaterial color={BRAND.CYAN} toneMapped={false} transparent opacity={0.6} depthTest={false} />
      </mesh>
    </Billboard>
  );
}

// ---------- Catalejo: lo de adentro, por encima de todo ----------
function Radiografia({ entity }) {
  const g = useRef(), h = useRef();
  useFrame(() => {
    const t = world.time - entity.scanAt, v = t < SCAN_S;
    g.current.visible = v;
    if (!v) return;
    const a = Math.min(1, t / 0.25, (SCAN_S - t) / 0.4);
    g.current.scale.setScalar(entity.size * a);
    g.current.children.forEach((c) => { if (c.material) c.material.opacity = 0.9 * a; });
    h.current.visible = !entity.heartless && !entity.quemada;
    h.current.scale.setScalar(0.34 + 0.05 * Math.sin(world.time * 9));
  });
  const X = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
  return (
    <Billboard>
      <group ref={g} visible={false} renderOrder={22}>
        <mesh ref={h} geometry={heartGeometry}><meshBasicMaterial color={BRAND.HEART} {...X} /></mesh>
        <mesh><ringGeometry args={[1.02, 1.06, 6]} /><meshBasicMaterial color={entity.tesoro ? BRAND.YELLOW : BRAND.CYAN} {...X} /></mesh>
        {entity.tesoro && <mesh position={[0.72, 0.72, 0]}><circleGeometry args={[0.24, 6]} /><meshBasicMaterial color={BRAND.YELLOW} {...X} /></mesh>}
        {entity.tesoro && <mesh position={[0.72, 0.72, 0.01]} rotation-z={0.6}><planeGeometry args={[0.1, 0.3]} /><meshBasicMaterial color="#6b4a00" {...X} /></mesh>}
      </group>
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
    g.traverse((o) => { if (o.isMesh && !o.layers.isEnabled(CAPA)) o.layers.enable(CAPA); }); // la silueta para los impact frames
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
              {entity.fruit.hecha ? <HechaFruit entity={entity} planes={worldPlanes} /> : entity.fruit.tipo === 'imagen' ? <PlacaFruit entity={entity} planes={worldPlanes} /> : <GlbFruit entity={entity} planes={worldPlanes} />}
            </Suspense>
          </FruitBoundary>
        )}
      </group>
      <PositionFollower entity={entity}>
        <Reticle entity={entity} />
        {entity.kind === 'fruit' && <Radiografia entity={entity} />}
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

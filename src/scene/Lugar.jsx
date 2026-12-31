// ==========================================
// EL LUGAR: jíbaro futurista
// Piezas del Almacén + cordillera de noche con filo de neón, batey con sol de luz y cucubanos.
// ==========================================
import { Component, Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Stars, useGLTF } from '@react-three/drei';
import { BRAND } from '../config.js';
import { CASA } from '../../almacen/indice.mjs';
import { LUGARES } from './lugares.js';
import { world } from '../core/instance.js';

const PISO = -5;

class SinPieza extends Component { // una mata que no llega no tumba la escena
  state = { mal: false };
  static getDerivedStateFromError() { return { mal: true }; }
  render() { return this.state.mal ? null : this.props.children; }
}

function Prop({ id, x, z, giro, k }) {
  const { scene } = useGLTF(`${CASA}/pieza/${id}.glb`);
  const obj = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={obj} position={[x, PISO, z]} rotation-y={THREE.MathUtils.degToRad(giro)} scale={k} />;
}

// El sol del batey: dibujo nuestro, de líneas, no un petroglifo.
function texturaSol() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'); g.translate(512, 512); g.lineCap = 'round'; g.lineJoin = 'round';
  const aro = (r, w, col) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  aro(496, 5, BRAND.CYAN); aro(476, 2, '#32527b'); aro(250, 7, BRAND.YELLOW); aro(226, 2, BRAND.YELLOW);
  for (let i = 0; i < 16; i++) {
    g.save(); g.rotate((i * Math.PI) / 8);
    g.strokeStyle = i % 2 ? BRAND.CYAN : BRAND.YELLOW; g.lineWidth = i % 2 ? 4 : 7;
    g.beginPath();
    if (i % 2) { g.moveTo(0, -282); g.lineTo(0, -430); }
    else { g.moveTo(-34, -274); g.lineTo(-34, -372); g.lineTo(0, -420); g.lineTo(34, -372); g.lineTo(34, -274); }
    g.stroke(); g.restore();
  }
  // en el centro, un coquí de trazos rectos con engranaje en la espalda
  g.strokeStyle = BRAND.YELLOW; g.lineWidth = 8;
  g.beginPath(); g.moveTo(0, -150); g.lineTo(62, -112); g.lineTo(70, -20); g.lineTo(44, 84); g.lineTo(0, 112); g.lineTo(-44, 84); g.lineTo(-70, -20); g.lineTo(-62, -112); g.closePath(); g.stroke();
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(s * 66, -60); g.lineTo(s * 132, -96); g.lineTo(s * 150, -160); g.stroke();
    g.beginPath(); g.moveTo(s * 54, 50); g.lineTo(s * 142, 14); g.lineTo(s * 128, 122); g.lineTo(s * 176, 150); g.stroke();
    g.beginPath(); g.arc(s * 40, -124, 17, 0, 7); g.stroke();
  }
  g.strokeStyle = BRAND.CYAN; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 26, 0, 7); g.stroke();
  for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.beginPath(); g.moveTo(0, -26); g.lineTo(0, -42); g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function Batey() {
  const tex = useMemo(texturaSol, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [tex]);
  useFrame(() => { mat.opacity = (world.room.active ? 0.95 : 0.42) + Math.sin(world.time * 1.6) * 0.05; });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, PISO - 0.03, 0]}>
        <circleGeometry args={[90, 64]} />
        <meshStandardMaterial color="#0c1a1c" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, PISO + 0.02, 0]} material={mat}>
        <circleGeometry args={[8.6, 96]} />
      </mesh>
    </>
  );
}

// Una cadena de montes: silueta oscura y filo encendido.
function Cordillera({ radio, alto, semilla, color, filo }) {
  const { cara, linea } = useMemo(() => {
    const N = 260, pos = [], idx = [], borde = [];
    const h = (a) => alto * (0.42 + 0.26 * Math.sin(a * 3 + semilla) + 0.17 * Math.sin(a * 7 + semilla * 2.1) + 0.09 * Math.sin(a * 17 + semilla) + 0.05 * Math.sin(a * 41 + semilla * 3));
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.sin(a) * radio, z = -Math.cos(a) * radio, y = PISO + Math.max(0.4, h(a));
      pos.push(x, PISO - 2, z, x, y, z); borde.push(x, y, z);
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(borde, 3));
    return { cara: g, linea: new THREE.Line(l, new THREE.LineBasicMaterial({ color: filo, transparent: true, opacity: 0.75, toneMapped: false, fog: false })) };
  }, [radio, alto, semilla, filo]);
  return <group><mesh geometry={cara}><meshBasicMaterial color={color} side={THREE.DoubleSide} fog={false} /></mesh><primitive object={linea} /></group>;
}

function Cielo({ colores }) {
  const u = useMemo(() => ({ a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } }), []);
  u.a.value.set(colores[0]); u.b.value.set(colores[1]); u.c.value.set(colores[2]);
  return (
    <mesh renderOrder={-10}>
      <sphereGeometry args={[150, 32, 24]} />
      <shaderMaterial side={THREE.BackSide} depthWrite={false} uniforms={u}
        vertexShader="varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }"
        fragmentShader="uniform vec3 a,b,c; varying float h; void main(){ vec3 k = mix(c, b, smoothstep(-.03,.14,h)); k = mix(k, a, smoothstep(.1,.55,h)); gl_FragColor = vec4(k,1.); }" />
    </mesh>
  );
}

function Luna() {
  return (
    <group position={[-34, 34, -95]}>
      <mesh><circleGeometry args={[6, 48]} /><meshBasicMaterial color="#fff3cf" fog={false} toneMapped={false} /></mesh>
      <mesh position-z={-0.1}><ringGeometry args={[7.4, 7.6, 64]} /><meshBasicMaterial color={BRAND.YELLOW} transparent opacity={0.6} fog={false} toneMapped={false} /></mesh>
    </group>
  );
}

/**
 * Cucubanos: vuelan lento y cada uno prende y apaga a su ritmo.
 * No uses <Sparkles> de drei con Bloom: divide entre la distancia al centro, da infinito y la pantalla parpadea en negro.
 */
function Cucubanos({ n = 70 }) {
  const { geo, u } = useMemo(() => {
    const pos = new Float32Array(n * 3), azar = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 36, PISO + 0.4 + Math.random() * 6.5, -12 + Math.random() * 15], i * 3);
      azar.set([Math.random() * 6.28, 0.5 + Math.random(), Math.random() * 6.28], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('azar', new THREE.BufferAttribute(azar, 3));
    return { geo: g, u: { t: { value: 0 }, px: { value: 1 }, color: { value: new THREE.Color('#d8ff5e') } } };
  }, [n]);
  useFrame(({ gl, size }) => { u.t.value = world.time; u.px.value = gl.getPixelRatio() * size.height; });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} uniforms={u}
        vertexShader={`attribute vec3 azar; uniform float t, px; varying float luz;
          void main() {
            vec3 p = position + vec3(sin(t * .31 * azar.y + azar.x), .5 * sin(t * .47 * azar.y + azar.z), cos(t * .27 * azar.y + azar.x)) * .9;
            luz = smoothstep(.1, .9, .5 + .5 * sin(t * 1.7 * azar.y + azar.z));
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            gl_PointSize = .42 * px / max(1., -mv.z);
            gl_Position = projectionMatrix * mv;
          }`}
        fragmentShader={`uniform vec3 color; varying float luz;
          void main() {
            float d = length(gl_PointCoord - .5) * 2.;
            float a = pow(max(0., 1. - d), 3.) * .8 + (1. - smoothstep(.1, .24, d));
            gl_FragColor = vec4(color * 1.6, a * luz);
          }`} />
    </points>
  );
}

export function Lugar({ id }) {
  const L = LUGARES.find((x) => x.id === id) ?? LUGARES[0];
  return (
    <>
      <color attach="background" args={[L.cielo[0]]} />
      <fog attach="fog" args={[L.cielo[1], 42, 130]} />
      <Cielo colores={L.cielo} />
      <Stars radius={120} depth={20} count={1400} factor={4.5} saturation={0} fade speed={0.6} />
      <Luna />
      <Cordillera radio={86} alto={26} semilla={1.7} color="#071425" filo={BRAND.STEEL} />
      <Cordillera radio={62} alto={14} semilla={4.2} color="#050d18" filo={BRAND.CYAN} />
      <Batey />
      <hemisphereLight args={['#8fb6e6', '#1b2a1a', 0.75]} />
      <directionalLight position={[-10, 18, 14]} intensity={1.7} color="#eaf3ff" />
      {/* la luz de la mesa: solo llega a lo que se corta */}
      <spotLight position={[0, 9, 17]} angle={0.62} penumbra={0.7} intensity={1500} distance={30} decay={2} color="#fff1d6" />
      <directionalLight position={[8, 5, -14]} intensity={2.2} color={BRAND.CYAN} />
      <pointLight position={[-7.6, -1.2, -4.4]} intensity={60} color="#ffb04a" distance={20} />
      <pointLight position={[8.7, -1.2, -4.6]} intensity={60} color="#ffb04a" distance={20} />
      <Cucubanos />
      {L.piezas.map(([p, x, z, giro, k], i) => (
        <SinPieza key={`${L.id}-${i}`}><Suspense fallback={null}><Prop id={p} x={x} z={z} giro={giro} k={k} /></Suspense></SinPieza>
      ))}
    </>
  );
}

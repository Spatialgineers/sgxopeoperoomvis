// ==========================================
// ROOM: domo translúcido con borde fresnel que nace de tu mano
// ==========================================
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { BRAND } from '../config.js';
import { world } from '../core/instance.js';

const vertex = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vPosW;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vPosW = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  varying vec3 vNormalW;
  varying vec3 vPosW;
  varying vec3 vLocal;

  void main() {
    vec3 V = normalize(cameraPosition - vPosW);
    float rim = pow(max(0.0, 1.0 - abs(dot(V, normalize(vNormalW)))), 2.6); // max: un negativo daría NaN y el Bloom lo riega

    vec3 p = normalize(vLocal);
    float lat = asin(clamp(p.y, -1.0, 1.0));
    float lon = atan(p.z, p.x);
    float grid = max(
      smoothstep(0.985, 1.0, abs(sin(lat * 9.0))),
      smoothstep(0.985, 1.0, abs(sin(lon * 9.0 + uTime * 0.05)))
    );

    // Banda de escaneo que recorre el domo de arriba a abajo.
    float band = 1.0 - smoothstep(0.0, 0.05, abs(p.y - (1.0 - fract(uTime * 0.18) * 2.0)));
    // Brillo extra cuando se acaba de abrir (uPulse 1 → 0).
    float borde = smoothstep(0.52, 0.66, rim); // orilla de dibujo: un escalón limpio
    float a = (borde * 0.26 + rim * 0.015 + grid * 0.008 + band * 0.02 + uPulse * 0.12) * uOpacity; // que se vean las piezas: el color va en la orilla
    vec3 col = mix(uColor, vec3(1.0), clamp(borde * 0.12 + band * 0.3 + uPulse * 0.4, 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`;

const easeOutBack = (x) => {
  const c1 = 1.4, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

const OPEN_S = 0.9;
const CLOSE_S = 0.35;
const FLOOR_Y = -5;

export function RoomDome() {
  const dome = useRef();
  const ring = useRef();
  const uniforms = useMemo(() => ({
    uColor: { value: new THREE.Color(BRAND.ROOM) },
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPulse: { value: 0 },
  }), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const r = world.room;
    const t = world.time;
    uniforms.uTime.value = t;
    uniforms.uColor.value.lerp(color.set(r.kroom ? BRAND.YELLOW : '#19b9ff'), 0.12);
    ring.current.material.color.copy(uniforms.uColor.value);

    let k; // 0 = cerrado, 1 = abierto
    if (r.active) {
      const p = Math.min(1, (t - r.openedAt) / OPEN_S);
      k = easeOutBack(p);
      uniforms.uPulse.value = 1 - Math.min(1, (t - r.openedAt) / 1.4);
      pos.lerpVectors(r.origin, r.center, Math.min(1, p * 1.3));
    } else {
      const p = Math.min(1, (t - r.closedAt) / CLOSE_S);
      k = 1 - p * p;
      uniforms.uPulse.value = 1 - p;
    }
    const radius = Math.max(0.001, r.radius * k);
    uniforms.uOpacity.value = Math.min(1, k * 1.5);

    const visible = k > 0.001;
    dome.current.visible = visible;
    dome.current.position.copy(r.active ? pos : r.center);
    dome.current.scale.setScalar(radius);

    // Anillo donde el domo toca el piso.
    const dy = FLOOR_Y - dome.current.position.y;
    const floorR = radius > Math.abs(dy) ? Math.sqrt(radius * radius - dy * dy) : 0;
    ring.current.visible = visible && floorR > 0.1;
    ring.current.position.set(dome.current.position.x, FLOOR_Y + 0.02, dome.current.position.z);
    ring.current.scale.setScalar(Math.max(0.001, floorR));
    ring.current.material.opacity = 0.7 * uniforms.uOpacity.value;
  });

  return (
    <group>
      <mesh ref={dome} visible={false} renderOrder={10}>
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          side={THREE.BackSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.97, 1, 128]} />
        <meshBasicMaterial color={BRAND.ROOM} transparent toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
}

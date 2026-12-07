import * as THREE from 'three';
import { SgxCharacterLookId } from '../types/room';

// ============================================================================
// SGX CHARACTER LOOKS (`sgx-character-looks` MCP Skill by Spatialgineers LLC)
// Zero-lag implementation using WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>
// so original materials are never serialized inside mesh.userData.
// ============================================================================

export const SGX_LOOK_CATALOG: ReadonlyArray<{
  id: SgxCharacterLookId;
  label: string;
  badge: string;
}> = [
  { id: 'orig', label: 'ORIGINAL', badge: 'GUILD HALL' },
  { id: 'toon', label: 'TOON SGX', badge: 'ANIME' },
  { id: 'holo', label: 'HOLOGRAMA', badge: 'XR' },
  { id: 'chrome', label: 'CROMO', badge: 'METAL' },
  { id: 'blue', label: 'BLUEPRINT', badge: 'CAD' },
  { id: 'clay', label: 'ARCILLA', badge: 'ESCULTURA' },
];

export const LOOK_COLORS = {
  clay: '#CFC8BF',
  chrome: '#FFFFFF',
  holo: '#00DDFF',
  blue: '#32527B',
  blueLine: '#FFFFFF',
  toonLine: '#050505',
};

const origMatMap = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();

const toonGrad = (() => {
  const tex = new THREE.DataTexture(
    new Uint8Array([
      70, 70, 70, 255,
      150, 150, 150, 255,
      215, 215, 215, 255,
      255, 255, 255, 255,
    ]),
    4,
    1,
    THREE.RGBAFormat
  );
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
})();

export function createSgxOutlineMaterial(
  thick: number,
  colorHex: string,
  clippingPlanes: THREE.Plane[]
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.BackSide,
    clippingPlanes,
  });
  mat.customProgramCacheKey = () => 'sgx-outline-constant-v1';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec3 sgxNormal = normal;
      vec4 sgxClip = projectionMatrix * modelViewMatrix * vec4(sgxNormal, 0.0);
      float sgxLen = length(sgxClip.xy);
      if (sgxLen > 1e-6) {
        vec2 sgxDir = sgxClip.xy / sgxLen;
        sgxDir.x *= projectionMatrix[0][0] / projectionMatrix[1][1];
        gl_Position.xy += sgxDir * ${(thick * 2).toFixed(5)} * gl_Position.w;
      }`
    );
  };
  return mat;
}

export function createSgxHoloMaterial(
  colorHex: string,
  clippingPlanes: THREE.Plane[]
): THREE.MeshPhongMaterial {
  const col = new THREE.Color(colorHex);
  return new THREE.MeshPhongMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 0.45,
    shininess: 90,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    clippingPlanes,
  });
}

export function applySgxLookToContainer(
  outerContainer: THREE.Group,
  look: SgxCharacterLookId,
  clippingPlanes: THREE.Plane[],
  isHeartless: boolean,
  precomputedTris?: number
): void {
  if (look === 'orig' && !isHeartless && !outerContainer.userData.hasLookOverride) {
    return;
  }

  const twinsToRemove: THREE.Object3D[] = [];
  outerContainer.traverse((child) => {
    if (child.userData?.isSgxTwinMesh) {
      twinsToRemove.push(child);
    }
  });
  for (const twin of twinsToRemove) {
    twin.parent?.remove(twin);
    const twinMesh = twin as THREE.Mesh;
    const mats = Array.isArray(twinMesh.material) ? twinMesh.material : [twinMesh.material];
    mats.forEach((m) => m?.dispose());
  }

  let totalTris = precomputedTris || 0;
  const targetMeshes: THREE.Mesh[] = [];
  outerContainer.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData?.isSgxTwinMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.name === 'glb_loading_ring' || mesh.name === 'mes_heart_core') return;
      targetMeshes.push(mesh);
      if (!precomputedTris) {
        const count = mesh.geometry.index
          ? mesh.geometry.index.count / 3
          : (mesh.geometry.attributes.position?.count || 0) / 3;
        totalTris += count;
      }
    }
  });

  const allowTwinMesh = totalTris < 35000 && !isHeartless;
  const wireFade = Math.max(0.28, Math.min(1.0, Math.sqrt(12000 / Math.max(1, totalTris))));
  const density = Math.max(0.12, Math.min(0.55, Math.sqrt(8000 / Math.max(1, totalTris)) * 0.55));

  for (const mesh of targetMeshes) {
    if (!origMatMap.has(mesh)) {
      origMatMap.set(mesh, mesh.material);
    }
    const orig = origMatMap.get(mesh)!;
    const m0 = (Array.isArray(orig) ? orig[0] : orig) as THREE.MeshStandardMaterial;
    const baseColor = m0?.color ? m0.color.clone() : new THREE.Color('#00DDFF');
    const baseMap = m0?.map || null;

    if (mesh.material !== orig) {
      const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      oldMats.forEach((m) => m?.dispose());
    }

    if (look === 'orig') {
      mesh.material = orig;
    } else if (look === 'toon') {
      mesh.material = new THREE.MeshToonMaterial({
        color: baseColor,
        map: baseMap,
        gradientMap: toonGrad,
        side: THREE.DoubleSide,
        clippingPlanes,
      });

      if (allowTwinMesh) {
        const outlineTwin = new THREE.Mesh(
          mesh.geometry,
          createSgxOutlineMaterial(0.0045, '#00DDFF', clippingPlanes)
        );
        outlineTwin.userData.isSgxTwinMesh = true;
        outlineTwin.frustumCulled = false;
        mesh.add(outlineTwin);
      }
    } else if (look === 'holo') {
      mesh.material = createSgxHoloMaterial(LOOK_COLORS.holo, clippingPlanes);
      if (allowTwinMesh) {
        const wireTwin = new THREE.Mesh(
          mesh.geometry,
          new THREE.MeshBasicMaterial({
            color: LOOK_COLORS.holo,
            wireframe: true,
            transparent: true,
            opacity: Math.max(0.14, 0.28 * wireFade * wireFade),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            clippingPlanes,
          })
        );
        wireTwin.userData.isSgxTwinMesh = true;
        wireTwin.frustumCulled = false;
        mesh.add(wireTwin);
      }
    } else if (look === 'chrome') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: LOOK_COLORS.chrome,
        roughness: 0.1,
        metalness: 0.96,
        envMapIntensity: 1.75,
        side: THREE.DoubleSide,
        clippingPlanes,
      });
    } else if (look === 'blue') {
      mesh.material = new THREE.MeshBasicMaterial({
        color: LOOK_COLORS.blue,
        wireframe: !allowTwinMesh,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
        side: THREE.DoubleSide,
        clippingPlanes,
      });
      if (allowTwinMesh) {
        const wireTwin = new THREE.Mesh(
          mesh.geometry,
          new THREE.MeshBasicMaterial({
            color: LOOK_COLORS.blueLine,
            wireframe: true,
            transparent: true,
            opacity: density * 0.82,
            clippingPlanes,
          })
        );
        wireTwin.userData.isSgxTwinMesh = true;
        wireTwin.frustumCulled = false;
        mesh.add(wireTwin);
      }
    } else if (look === 'clay') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: LOOK_COLORS.clay,
        roughness: 0.9,
        metalness: 0.04,
        envMapIntensity: 0.35,
        side: THREE.DoubleSide,
        clippingPlanes,
      });
    }

    if (isHeartless) {
      const currentMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of currentMats) {
        if (!m) continue;
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = true;
        }
        m.transparent = true;
        m.opacity = 0.24;
      }
    } else if (look === 'orig') {
      const currentMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of currentMats) {
        if (!m) continue;
        if ('wireframe' in m) {
          (m as THREE.MeshStandardMaterial).wireframe = false;
        }
        m.transparent = false;
        m.opacity = 1.0;
      }
    }
  }

  outerContainer.userData.hasLookOverride = look !== 'orig' || isHeartless;
}

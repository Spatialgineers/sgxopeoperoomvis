import * as THREE from 'three';
import { PillarId, SGX_PILLARS } from '../types/room';

// ============================================================================
// SGX GUILD HALL PILLARS (`sgx-pilares` & `sgx-tilelab-three` MCP Skills)
// Uses a WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry> to cache the 30°
// EdgesGeometry by BufferGeometry reference (avoiding Object3D.clone()'s
// JSON.stringify(userData) trap!) so cloning and slicing take 0.00ms!
// ============================================================================

const FINISH_COLOR_MAP: Record<PillarId, string> = {
  'SGX.Story': '#5F86B4', // Brighter legible blue in the dark Hall per sgx-pilares
  'SGX.Showcase': '#00DDFF',
  'SGX.Spark': '#B87000',
  'SGX.Stage': '#FDCC0D',
  'SGX.System': '#A3A3A3', // Brighter legible silver-grey in the dark Hall per sgx-pilares
  'SGX.Synthesize': '#FFFFFF',
};

const edgesGeoCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();

export function getPillarFinishColor(pillar?: PillarId, fallbackHex = '#00DDFF'): string {
  if (pillar && FINISH_COLOR_MAP[pillar]) {
    return FINISH_COLOR_MAP[pillar];
  }
  return fallbackHex;
}

// Singleton procedural SGX Tile Lab (`sgx-metal` + `sgx-hud`) brushed gunmetal normal map
let sharedGunmetalNormalMap: THREE.DataTexture | null = null;

export function getGuildHallGunmetalNormalMap(): THREE.DataTexture {
  if (sharedGunmetalNormalMap) return sharedGunmetalNormalMap;

  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const seamX = x % 32 === 0 ? 22 : x % 32 === 1 ? -22 : 0;
      const seamY = y % 32 === 0 ? 22 : y % 32 === 1 ? -22 : 0;
      const brush = Math.sin(y * 0.85 + Math.sin(x * 0.15) * 1.5) * 10;

      const localX = x % 32;
      const localY = y % 32;
      const isRivet =
        (localX === 4 || localX === 28) && (localY === 4 || localY === 28) ? 18 : 0;

      const nx = Math.max(0, Math.min(255, Math.round(128 + seamX + isRivet)));
      const ny = Math.max(0, Math.min(255, Math.round(128 + seamY + brush)));
      data[idx] = nx;
      data[idx + 1] = ny;
      data[idx + 2] = 245;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.1, 1.1);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  sharedGunmetalNormalMap = tex;
  return tex;
}

export function ensureBoxProjectedUVs(mesh: THREE.Mesh): void {
  const geom = mesh.geometry;
  if (!geom.getAttribute('normal')) {
    geom.computeVertexNormals();
  }
  if (geom.getAttribute('uv')) return;

  const pos = geom.getAttribute('position');
  const norm = geom.getAttribute('normal');
  if (!pos) return;

  const count = pos.count;
  const uv = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = norm ? Math.abs(norm.getX(i)) : 0;
    const ny = norm ? Math.abs(norm.getY(i)) : 0;
    const nz = norm ? Math.abs(norm.getZ(i)) : 1;

    if (nx >= ny && nx >= nz) {
      uv[i * 2] = pz * 0.85;
      uv[i * 2 + 1] = py * 0.85;
    } else if (ny >= nx && ny >= nz) {
      uv[i * 2] = px * 0.85;
      uv[i * 2 + 1] = pz * 0.85;
    } else {
      uv[i * 2] = px * 0.85;
      uv[i * 2 + 1] = py * 0.85;
    }
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function preparePillarPrototypeForGuildHall(prototype: THREE.Group): void {
  prototype.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      ensureBoxProjectedUVs(mesh);
      if (!edgesGeoCache.has(mesh.geometry)) {
        edgesGeoCache.set(mesh.geometry, new THREE.EdgesGeometry(mesh.geometry, 30));
      }
    }
  });
}

export function applyGuildHallPillarFinish(
  container: THREE.Group,
  pillarId: PillarId | undefined,
  fallbackColorHex: string,
  clippingPlanes: THREE.Plane[]
): void {
  const accentHex = getPillarFinishColor(pillarId, fallbackColorHex);
  const col = new THREE.Color(accentHex);

  // 1. Official Guild Hall dark gunmetal body material (`#141c28` lerped 12% with pillar color)
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0x141c28).lerp(col, 0.12),
    metalness: 0.92,
    roughness: 0.28,
    emissive: col,
    emissiveIntensity: 0.3,
    normalMap: getGuildHallGunmetalNormalMap(),
    normalScale: new THREE.Vector2(0.45, 0.45),
    side: THREE.DoubleSide,
    clippingPlanes,
  });

  // 2. Official Guild Hall 30° lit edges material (`col * 1.6`, toneMapped: false)
  const edgeColor = col.clone().multiplyScalar(1.6);
  const lineMat = new THREE.LineBasicMaterial({
    color: edgeColor,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
    clippingPlanes,
  });

  const targetMeshes: THREE.Mesh[] = [];
  container.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && !child.userData?.isSgxTwinMesh) {
      targetMeshes.push(child as THREE.Mesh);
    }
  });

  for (const mesh of targetMeshes) {
    mesh.material = bodyMat;

    for (let i = mesh.children.length - 1; i >= 0; i--) {
      if (mesh.children[i].userData?.isGuildHallEdgeLines) {
        mesh.remove(mesh.children[i]);
      }
    }

    let edgesGeo = edgesGeoCache.get(mesh.geometry);
    if (!edgesGeo) {
      edgesGeo = new THREE.EdgesGeometry(mesh.geometry, 30);
      edgesGeoCache.set(mesh.geometry, edgesGeo);
    }

    const lines = new THREE.LineSegments(edgesGeo, lineMat);
    lines.userData.isGuildHallEdgeLines = true;
    lines.raycast = () => undefined;
    mesh.add(lines);
  }
}

export { SGX_PILLARS };

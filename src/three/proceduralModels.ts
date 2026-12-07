import * as THREE from 'three';
import { RoomEntityData } from '../types/room';

// ============================================================================
// AUTHENTIC 3D ASSEMBLIES (Zero Generic Crystal Placeholders for GLB Models)
// - GLB Entities (SGX Pillars, Highbot, Drones, Wrench, Devil Fruits):
//   Render ONLY a minimal thin SGX cyan loading reticle while streaming, which
//   vanishes the instant the official GLB mounts!
// - Heart Cube ("MES"): 6-part sculpted surgical containment reactor cube.
// - Kikoku Nodachi: 12-part anime-accurate curved cursed katana with KROOM
//   awakening elongation & electric plasma helix.
// ============================================================================

export function buildEntityPlaceholderOrHeart(
  data: RoomEntityData,
  activePlanes: THREE.Plane[]
): { root: THREE.Group; innerCore: THREE.Group } {
  const root = new THREE.Group();
  const innerCore = new THREE.Group();

  const mainColor = new THREE.Color(data.color);
  const accentColor = new THREE.Color(data.accentColor);

  if (data.category === 'heart_cube') {
    // 6-part Extracted Surgical Heart Reactor Cube ("MES")
    const trimMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.14,
      metalness: 0.92,
      emissive: accentColor,
      emissiveIntensity: 0.55,
      clippingPlanes: activePlanes,
    });

    const glassCube = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 1.38, 1.38),
      new THREE.MeshStandardMaterial({
        color: mainColor,
        emissive: mainColor,
        emissiveIntensity: 0.45,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.48,
      })
    );
    root.add(glassCube);

    // Pulsing surgical heart core inside the containment cube
    const heartCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 2),
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        emissive: mainColor,
        emissiveIntensity: 2.8,
        roughness: 0.15,
      })
    );
    heartCore.name = 'mes_heart_core';
    root.add(heartCore);

    const ringGeo = new THREE.TorusGeometry(0.58, 0.035, 12, 32);
    const ring1 = new THREE.Mesh(ringGeo, trimMat);
    const ring2 = new THREE.Mesh(ringGeo, trimMat);
    ring2.rotation.x = Math.PI / 2;
    root.add(ring1, ring2);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.46, 1.46, 1.46)),
      new THREE.LineBasicMaterial({ color: '#00DDFF' })
    );
    root.add(edges);

    return { root, innerCore };
  }

  // Minimal SGX holographic loading ring (ONLY shown while GLB streams, removed on mount)
  const loaderRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.025, 8, 36),
    new THREE.MeshBasicMaterial({
      color: '#00DDFF',
      transparent: true,
      opacity: 0.55,
    })
  );
  loaderRing.name = 'glb_loading_ring';
  root.add(loaderRing);

  return { root, innerCore };
}

// ============================================================================
// TRAFALGAR LAW'S KIKOKU NODACHI (12-Part Curved Cursed Katana + KROOM Mode)
// Origin (0,0,0) = Hilt grip center so it locks naturally onto the user's hand!
// Blade tip extends along +Y up to y = +6.4 (and elongates to +13.5 in KROOM!)
// ============================================================================
export interface KikokuRig {
  root: THREE.Group;
  bladePivot: THREE.Group;
  kroomAuraGroup: THREE.Group;
  edgeMaterial: THREE.MeshBasicMaterial;
  auraMaterial: THREE.MeshBasicMaterial;
  baseAnchor: THREE.Object3D;
  tipAnchor: THREE.Object3D;
}

export function buildKikokuKatanaRig(): KikokuRig {
  const root = new THREE.Group();
  const bladePivot = new THREE.Group();
  // Anchor directly on top of the white fur tsuba so KROOM y-elongation grows seamlessly with zero gap
  bladePivot.position.y = 0.52;
  root.add(bladePivot);

  // 1. Curved Nodachi Blade (ExtrudeGeometry with authentic sori curve & kissaki point)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.075, 0.0);
  bladeShape.quadraticCurveTo(-0.04, 2.7, -0.22, 5.25);
  bladeShape.lineTo(-0.05, 5.85); // Razor kissaki tip
  bladeShape.quadraticCurveTo(0.11, 5.45, 0.085, 5.05);
  bladeShape.quadraticCurveTo(0.16, 2.65, 0.095, 0.0);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 20,
  });
  bladeGeo.translate(0, 0.02, -0.0275);

  const steelMat = new THREE.MeshStandardMaterial({
    color: '#D8E5F0',
    metalness: 0.96,
    roughness: 0.12,
    emissive: '#081822',
    emissiveIntensity: 0.4,
  });
  const bladeMesh = new THREE.Mesh(bladeGeo, steelMat);
  bladePivot.add(bladeMesh);

  // 2. Razor Hamon Energy Edge running along the cutting edge curve
  const edgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.11, 0.06, 0),
    new THREE.Vector3(0.17, 1.68, 0),
    new THREE.Vector3(0.14, 3.58, 0),
    new THREE.Vector3(0.08, 4.98, 0),
    new THREE.Vector3(-0.05, 5.88, 0),
  ]);
  const edgeMaterial = new THREE.MeshBasicMaterial({
    color: '#00DDFF',
  });
  const edgeRibbon = new THREE.Mesh(
    new THREE.TubeGeometry(edgeCurve, 28, 0.024, 6, false),
    edgeMaterial
  );
  bladePivot.add(edgeRibbon);

  // 3. Dark Carbon Mune Spine Accent
  const spineMat = new THREE.MeshStandardMaterial({
    color: '#1A1A1A',
    metalness: 0.85,
    roughness: 0.35,
  });
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.06, 0),
    new THREE.Vector3(-0.06, 1.98, 0),
    new THREE.Vector3(-0.15, 3.98, 0),
    new THREE.Vector3(-0.22, 5.28, 0),
  ]);
  const spineMesh = new THREE.Mesh(
    new THREE.TubeGeometry(spineCurve, 20, 0.026, 6, false),
    spineMat
  );
  bladePivot.add(spineMesh);

  // 4. Golden Habaki (Blade Collar) & Seppa Washer (mounted on root directly atop tsuba so it never stretches)
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FDCC0D',
    metalness: 0.92,
    roughness: 0.18,
    emissive: '#B87000',
    emissiveIntensity: 0.2,
  });
  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.14), goldMat);
  habaki.position.y = 0.62;
  root.add(habaki);

  // 5. Iconic White Fur-Lined Oblong Tsuba (Multi-ring sculpted handguard)
  const furMat = new THREE.MeshStandardMaterial({
    color: '#F2F0EA',
    roughness: 0.88,
    metalness: 0.05,
  });
  const tsubaCore = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.15, 20), furMat);
  tsubaCore.scale.set(1.25, 1.0, 0.85);
  tsubaCore.position.y = 0.44;
  root.add(tsubaCore);

  const tsubaOuterFluff = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.095, 10, 24), furMat);
  tsubaOuterFluff.rotation.x = Math.PI / 2;
  tsubaOuterFluff.scale.set(1.18, 0.85, 1.0);
  tsubaOuterFluff.position.y = 0.44;
  root.add(tsubaOuterFluff);

  const tsubaGoldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 8, 20), goldMat);
  tsubaGoldTrim.rotation.x = Math.PI / 2;
  tsubaGoldTrim.position.y = 0.52;
  root.add(tsubaGoldTrim);

  // 6. Violet-Navy Tsuka (Hilt Grip centered around y = -0.35)
  const hiltMat = new THREE.MeshStandardMaterial({
    color: '#32527B',
    roughness: 0.72,
    metalness: 0.2,
  });
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 1.55, 12), hiltMat);
  hilt.scale.set(1.2, 1.0, 0.85);
  hilt.position.y = -0.38;
  root.add(hilt);

  // 7. Diamond Ito Grip Wraps along Tsuka (5 metallic bands)
  for (let i = 0; i < 5; i++) {
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 6, 12), goldMat);
    wrap.rotation.x = Math.PI / 2 + 0.22;
    wrap.position.y = 0.16 - i * 0.28;
    root.add(wrap);
  }

  // 8. Golden Kashira Pommel & SGX Cross Guard Pin
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.22, 12), goldMat);
  pommel.position.y = -1.2;
  root.add(pommel);

  // 9. Awakened KROOM Plasma Helix & Ring Aura wrapping the blade
  const kroomAuraGroup = new THREE.Group();
  kroomAuraGroup.visible = false;

  const auraMaterial = new THREE.MeshBasicMaterial({
    color: '#FDCC0D',
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const helixPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const angle = t * Math.PI * 6;
    const radius = 0.24 + Math.sin(t * Math.PI) * 0.14;
    helixPts.push(new THREE.Vector3(Math.cos(angle) * radius, 0.18 + t * 5.6, Math.sin(angle) * radius));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helixMesh = new THREE.Mesh(
    new THREE.TubeGeometry(helixCurve, 44, 0.032, 6, false),
    auraMaterial
  );
  kroomAuraGroup.add(helixMesh);

  const kroomCollarRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 32), auraMaterial);
  kroomCollarRing.rotation.x = Math.PI / 2;
  kroomCollarRing.position.y = 0.28;
  kroomAuraGroup.add(kroomCollarRing);

  bladePivot.add(kroomAuraGroup);

  // Invisible world-space anchors for blade collision segment & ribbon trail
  const baseAnchor = new THREE.Object3D();
  baseAnchor.position.set(0, 0.2, 0);
  bladePivot.add(baseAnchor);

  const tipAnchor = new THREE.Object3D();
  tipAnchor.position.set(-0.04, 5.83, 0);
  bladePivot.add(tipAnchor);

  return {
    root,
    bladePivot,
    kroomAuraGroup,
    edgeMaterial,
    auraMaterial,
    baseAnchor,
    tipAnchor,
  };
}

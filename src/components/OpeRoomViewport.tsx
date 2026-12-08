import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import {
  CameraPresetId,
  InteractionMode,
  RoomEntityData,
  SgxCharacterLookId,
} from '../types/room';
import {
  createFloorRippleMaterial,
  createRoomDomeMaterial,
  createScanCurtainMaterial,
} from '../three/sgxShaders';
import { applySgxLookToContainer } from '../three/sgxCharacterLooks';
import {
  applyGuildHallPillarFinish,
  preparePillarPrototypeForGuildHall,
} from '../three/sgxGuildHallPillars';
import {
  buildEntityPlaceholderOrHeart,
  buildKikokuKatanaRig,
} from '../three/proceduralModels';
import {
  BladeTrailSystem,
  DimensionalRiftPool,
  SurgicalSparkPool,
} from '../three/fxSystems';
import {
  canSliceEntity,
  checkBladeSegmentSphereHit,
  computeDepthLockFactor,
  computeHandGripQuaternion,
  computeSlashCutNormal,
  findBestTargetDepthZ,
} from '../game/slashEngine';
import { spawnBlitzWaveEntity } from '../three/arenaPresets';

// Pre-allocated scratch math helpers (Zero GC in render loop per Three.js skill §4.3)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _vec3D = new THREE.Vector3();
const _vec3CamDir = new THREE.Vector3();
const _bladeBaseWorld = new THREE.Vector3();
const _bladeTipWorld = new THREE.Vector3();
const _bladeMidWorld = new THREE.Vector3();
const _prevBladeTipWorld = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quatA = new THREE.Quaternion();
const _quatTarget = new THREE.Quaternion();
const _eulerA = new THREE.Euler();
const _raycaster = new THREE.Raycaster();
const _pointerNDC = new THREE.Vector2();
const _workPlane = new THREE.Plane();
const _planeIntersect = new THREE.Vector3();
const _inactivePlaneNormal = new THREE.Vector3(0, 1, 0);
const INACTIVE_PLANE_CONSTANT = 10000;
const FLOOR_Y = -5.5;

// Software WebGL detection from GPU renderer string (Three.js skill §2.1)
export const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

interface NormalizedGlbEntry {
  prototype: THREE.Group;
  normBaseScale: number;
  totalTris: number;
}

interface EntitySceneRecord {
  id: string;
  group: THREE.Group;
  hitSphere: THREE.Mesh;
  targetReticle: THREE.Mesh;
  scanRing: THREE.Mesh;
  taktPillar: THREE.Mesh;
  depthStemLine: THREE.Line;
  depthStemPositions: Float32Array;
  depthStemMat: THREE.LineBasicMaterial;
  floorAnchorGroup: THREE.Group;
  floorRingMat: THREE.MeshBasicMaterial;
  outerContainer: THREE.Group;
  innerContainer: THREE.Group;
  /** Fixed 2-plane array pre-bound on all materials to avoid shader recompilation hitches */
  worldPlanes: [THREE.Plane, THREE.Plane];
  loadedGlbUrl?: string;
  totalTris?: number;
  lastHeartless: boolean;
  lastAppliedLook: SgxCharacterLookId;
  lastTeleportKey: number;
}

export interface OpeRoomEngineBridge {
  triggerRipple: (x: number, z: number, isActionColor?: boolean) => void;
  triggerSlashEffect: (
    fromPos: THREE.Vector3,
    normal: THREE.Vector3,
    primaryHex: string,
    isGold?: boolean
  ) => void;
  triggerLightningEffect: (posA: THREE.Vector3, posB: THREE.Vector3, colorHex: string) => void;
  triggerScanWave: () => void;
  setCameraPreset: (preset: CameraPresetId) => void;
}

interface OpeRoomViewportProps {
  entitiesRef: React.MutableRefObject<RoomEntityData[]>;
  entityVersion: number;
  roomActive: boolean;
  kroomActive: boolean;
  blitzMode: boolean;
  arMode: boolean;
  liteMode: boolean;
  characterLook: SgxCharacterLookId;
  cutAngleDeg: number;
  bladeDepthOffset: number;
  showCutPreview: boolean;
  interactionMode: InteractionMode;
  handTrackingEnabled: boolean;
  targetIds: string[];
  onToggleTarget: (id: string) => void;
  onHoverEntity: (id: string | null) => void;
  onSliceEntityDirect: (entityId: string, worldNormal: THREE.Vector3, isBlitzTarget: boolean) => void;
  onBlitzWaveSpawned: () => void;
  onFragmentPruned: () => void;
  onAdjustBladeDepth: (deltaZ: number) => void;
  onDepthTelemetryChange: (info: { bladeZ: number; lockedTargetName: string | null }) => void;
  onHandGestureCommand: (
    cmd:
      | 'ROOM_ON'
      | 'ROOM_OFF'
      | 'ROOM_TOGGLE'
      | 'KROOM_TOGGLE'
      | 'AMPUTATE'
      | 'MES'
      | 'SHAMBLES'
      | 'GAMMA_KNIFE',
    palmNormal?: THREE.Vector3,
    targetEntityId?: string
  ) => void;
  onHandStatusChange: (status: {
    leftTracked: boolean;
    rightTracked: boolean;
    gestureLabel: string;
  }) => void;
  bridgeRef: React.MutableRefObject<OpeRoomEngineBridge | null>;
}

export const OpeRoomViewport: React.FC<OpeRoomViewportProps> = ({
  entitiesRef,
  entityVersion,
  roomActive,
  kroomActive,
  blitzMode,
  arMode,
  liteMode,
  characterLook,
  cutAngleDeg,
  bladeDepthOffset,
  showCutPreview,
  interactionMode,
  handTrackingEnabled,
  targetIds,
  onToggleTarget,
  onHoverEntity,
  onSliceEntityDirect,
  onBlitzWaveSpawned,
  onFragmentPruned,
  onAdjustBladeDepth,
  onDepthTelemetryChange,
  onHandGestureCommand,
  onHandStatusChange,
  bridgeRef,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraStreamActive, setCameraStreamActive] = useState(false);

  const livePropsRef = useRef({
    roomActive,
    kroomActive,
    blitzMode,
    arMode,
    liteMode,
    characterLook,
    cutAngleDeg,
    bladeDepthOffset,
    showCutPreview,
    interactionMode,
    handTrackingEnabled,
    targetIds,
    onToggleTarget,
    onHoverEntity,
    onSliceEntityDirect,
    onBlitzWaveSpawned,
    onFragmentPruned,
    onAdjustBladeDepth,
    onDepthTelemetryChange,
    onHandGestureCommand,
    onHandStatusChange,
  });

  useEffect(() => {
    livePropsRef.current = {
      roomActive,
      kroomActive,
      blitzMode,
      arMode,
      liteMode,
      characterLook,
      cutAngleDeg,
      bladeDepthOffset,
      showCutPreview,
      interactionMode,
      handTrackingEnabled,
      targetIds,
      onToggleTarget,
      onHoverEntity,
      onSliceEntityDirect,
      onBlitzWaveSpawned,
      onFragmentPruned,
      onAdjustBladeDepth,
      onDepthTelemetryChange,
      onHandGestureCommand,
      onHandStatusChange,
    };
  }, [
    roomActive,
    kroomActive,
    blitzMode,
    arMode,
    liteMode,
    characterLook,
    cutAngleDeg,
    bladeDepthOffset,
    showCutPreview,
    interactionMode,
    handTrackingEnabled,
    targetIds,
    onToggleTarget,
    onHoverEntity,
    onSliceEntityDirect,
    onBlitzWaveSpawned,
    onFragmentPruned,
    onAdjustBladeDepth,
    onDepthTelemetryChange,
    onHandGestureCommand,
    onHandStatusChange,
  ]);

  const syncSceneEntitiesRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    syncSceneEntitiesRef.current?.();
  }, [entityVersion, characterLook]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Renderer setup with alpha: true so AR Passthrough Mode works seamlessly!
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.localClippingEnabled = true;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(width, height);
    // Disabled heavy per-frame 1024x1024 shadow map pass in favor of 3D Floor Sonar Shadow Rings (2x faster!)
    renderer.shadowMap.enabled = false;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 2. Scene, Environment Reflection & Fog (Official Guild Hall deep navy #05080F per sgx-pilares)
    const scene = new THREE.Scene();
    const solidBgColor = new THREE.Color('#05080F');
    const defaultFog = new THREE.FogExp2(0x05080f, 0.011);
    scene.background = solidBgColor;
    scene.fog = defaultFog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.65;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls (Responsive framing for mobile portrait & desktop landscape)
    const getResponsiveOrbitalZ = (aspect: number) =>
      aspect < 1 ? Math.min(33, 21.5 / Math.max(0.6, aspect * 1.12)) : 21.5;
    const initialAspect = width / Math.max(1, height);
    const camera = new THREE.PerspectiveCamera(
      initialAspect < 1 ? 52 : 45,
      initialAspect,
      0.1,
      260
    );
    camera.position.set(0, 3.4, getResponsiveOrbitalZ(initialAspect));

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = false;
    controls.enableRotate = false;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.target.set(0, 0.5, 0);
    camera.lookAt(controls.target);

    let activeCameraTransition: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

    // 4. Balanced 3-Point Warm/Cool Studio Lighting Rig + Dynamic Blade Depth Light
    const hemiLight = new THREE.HemisphereLight('#00DDFF', '#0D1522', 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF5E0', 1.8);
    keyLight.position.set(12, 22, 14);
    scene.add(keyLight);

    const rimLightCyan = new THREE.DirectionalLight('#00DDFF', 1.4);
    rimLightCyan.position.set(-14, -10, -12);
    scene.add(rimLightCyan);

    const rimLightGold = new THREE.DirectionalLight('#FDCC0D', 0.95);
    rimLightGold.position.set(14, 6, -14);
    scene.add(rimLightGold);

    // Dynamic 3D Depth PointLight mounted to Kikoku's blade so nearby 3D models physically illuminate!
    const bladePointLight = new THREE.PointLight('#00DDFF', 3.4, 9.5, 1.5);
    scene.add(bladePointLight);

    // 5. Post-Processing Composer (Used in standard non-AR mode on hardware GPU)
    let composer: EffectComposer | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(
        new UnrealBloomPass(new THREE.Vector2(width / 2, height / 2), 0.42, 0.35, 0.75)
      );
    }

    // 6. SGX Shader Floor with 4 Ripples & Concentric Depth Calibration Rings
    const floorMat = createFloorRippleMaterial();
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = FLOOR_Y;
    scene.add(floorMesh);

    let rippleCursor = 0;
    let elapsedClock = 0;
    let cameraTrauma = 0;
    let lastBlitzSpawnTime = 0;
    let lastTelemetryTime = 0;

    const triggerRipple = (x: number, z: number, isActionColor = false) => {
      const ripples = floorMat.uniforms.uRipples.value as THREE.Vector4[];
      ripples[rippleCursor].set(x, z, elapsedClock, isActionColor ? 1.0 : 0.0);
      rippleCursor = (rippleCursor + 1) % 4;
    };

    // 7. Ope Ope ROOM Surgical Energy Dome
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const domeMat = createRoomDomeMaterial();
    const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(23, 36, 28), domeMat);
    roomGroup.add(domeMesh);

    const wireDomeMat = new THREE.MeshBasicMaterial({
      color: '#00DDFF',
      wireframe: true,
      transparent: true,
      opacity: 0.07,
      side: THREE.BackSide,
    });
    const wireDomeMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(23.2, 2), wireDomeMat);
    roomGroup.add(wireDomeMesh);

    const equatorRingMat = new THREE.MeshBasicMaterial({
      color: '#00DDFF',
      transparent: true,
      opacity: 0.36,
    });
    const equatorRing = new THREE.Mesh(new THREE.TorusGeometry(22.5, 0.045, 8, 96), equatorRingMat);
    equatorRing.rotation.x = Math.PI / 2;
    roomGroup.add(equatorRing);

    // 8. Masterpiece 12-Part Curved Kikoku Nodachi + Exotic FX Systems + 3D Blade Depth Laser
    const kikokuRig = buildKikokuKatanaRig();
    kikokuRig.root.position.set(10.6, -1.1, 2.0);
    kikokuRig.root.rotation.set(-0.1, -0.32, -0.18);
    scene.add(kikokuRig.root);

    // 3D Blade Depth Laser (vertical laser stem from Kikoku blade center to floor + 3D depth ring)
    const bladeLaserPositions = new Float32Array(6);
    const bladeLaserGeo = new THREE.BufferGeometry();
    bladeLaserGeo.setAttribute('position', new THREE.BufferAttribute(bladeLaserPositions, 3));
    const bladeLaserMat = new THREE.LineBasicMaterial({
      color: '#00DDFF',
      transparent: true,
      opacity: 0.55,
    });
    const bladeLaserLine = new THREE.Line(bladeLaserGeo, bladeLaserMat);
    bladeLaserLine.frustumCulled = false;
    scene.add(bladeLaserLine);

    const bladeFloorCrosshairMat = new THREE.MeshBasicMaterial({
      color: '#00DDFF',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const bladeFloorCrosshair = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 24),
      bladeFloorCrosshairMat
    );
    bladeFloorCrosshair.rotation.x = -Math.PI / 2;
    bladeFloorCrosshair.position.y = FLOOR_Y + 0.03;
    scene.add(bladeFloorCrosshair);

    // Floating 3D Depth Lock Halo at Kikoku's active cutting Z-depth
    const bladeDepthHaloMat = new THREE.MeshBasicMaterial({
      color: '#00DDFF',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const bladeDepthHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 28),
      bladeDepthHaloMat
    );
    scene.add(bladeDepthHalo);

    const bladeTrail = new BladeTrailSystem();
    scene.add(bladeTrail.mesh);

    const sparkPool = new SurgicalSparkPool();
    scene.add(sparkPool.mesh);

    const riftPool = new DimensionalRiftPool(8);
    scene.add(riftPool.root);

    // Laser Cut Angle Preview Plane
    const cutPreviewMat = new THREE.MeshBasicMaterial({
      color: '#FDCC0D',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cutPreviewPlaneMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), cutPreviewMat);
    const cutPreviewEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(5.0, 5.0)),
      new THREE.LineBasicMaterial({ color: '#FDCC0D' })
    );
    cutPreviewPlaneMesh.add(cutPreviewEdges);
    cutPreviewPlaneMesh.visible = false;
    scene.add(cutPreviewPlaneMesh);

    // Scan Curtain
    const scanCurtainMat = createScanCurtainMaterial();
    const scanCurtainMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), scanCurtainMat);
    scanCurtainMesh.visible = false;
    scene.add(scanCurtainMesh);
    let scanWaveZ = -20;
    let scanWaveActive = false;

    // Pre-Allocated Zero-GC Lightning Bolt Pool (10 reusable lines, 0 allocations on slice!)
    const LIGHTNING_POOL_SIZE = 10;
    const LIGHTNING_SEGMENTS = 10;
    const lightningGroup = new THREE.Group();
    scene.add(lightningGroup);

    const lightningPool: Array<{
      line: THREE.Line;
      positions: Float32Array;
      attr: THREE.BufferAttribute;
      mat: THREE.LineBasicMaterial;
      expiresAt: number;
    }> = [];

    for (let p = 0; p < LIGHTNING_POOL_SIZE; p++) {
      const positions = new Float32Array((LIGHTNING_SEGMENTS + 1) * 3);
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(positions, 3);
      geo.setAttribute('position', attr);
      const mat = new THREE.LineBasicMaterial({
        color: '#00DDFF',
        transparent: true,
        opacity: 0.95,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      lightningGroup.add(line);
      lightningPool.push({ line, positions, attr, mat, expiresAt: -1 });
    }
    let lightningCursor = 0;

    const triggerLightningEffect = (posA: THREE.Vector3, posB: THREE.Vector3, colorHex: string) => {
      const slot = lightningPool[lightningCursor];
      lightningCursor = (lightningCursor + 1) % LIGHTNING_POOL_SIZE;
      const arr = slot.positions;
      for (let i = 0; i <= LIGHTNING_SEGMENTS; i++) {
        const t = i / LIGHTNING_SEGMENTS;
        let x = posA.x + (posB.x - posA.x) * t;
        let y = posA.y + (posB.y - posA.y) * t;
        let z = posA.z + (posB.z - posA.z) * t;
        if (i > 0 && i < LIGHTNING_SEGMENTS) {
          x += (Math.random() - 0.5) * 1.25;
          y += (Math.random() - 0.5) * 1.25;
          z += (Math.random() - 0.5) * 1.25;
        }
        arr[i * 3] = x;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = z;
      }
      slot.attr.needsUpdate = true;
      slot.mat.color.set(colorHex);
      slot.mat.opacity = 0.95;
      slot.line.visible = true;
      slot.expiresAt = elapsedClock + 0.32;
    };

    const triggerSlashEffect = (
      fromPos: THREE.Vector3,
      normal: THREE.Vector3,
      primaryHex: string,
      isGold = false
    ) => {
      riftPool.spawn(fromPos, normal, isGold);
      sparkPool.burstAlongPlane(
        fromPos,
        normal,
        isGold ? '#FDCC0D' : '#00DDFF',
        primaryHex,
        isGold ? 36 : 24
      );
      triggerRipple(fromPos.x, fromPos.z, isGold);
      cameraTrauma = Math.min(0.6, cameraTrauma + (isGold ? 0.32 : 0.2));

      if (isGold) {
        _vec3A.copy(fromPos).addScaledVector(normal, 3.0);
        _vec3B.copy(fromPos).addScaledVector(normal, -3.0);
        triggerLightningEffect(_vec3A, _vec3B, '#FDCC0D');
      }
    };

    const triggerScanWave = () => {
      scanWaveZ = -18;
      scanWaveActive = true;
      scanCurtainMesh.visible = true;
    };

    // 9. Holographic Left Hand Pointer
    const leftHandPointer = new THREE.Group();
    leftHandPointer.visible = false;
    leftHandPointer.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 14, 14),
        new THREE.MeshBasicMaterial({ color: '#00DDFF', transparent: true, opacity: 0.9 })
      ),
      new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.032, 10, 28),
        new THREE.MeshBasicMaterial({ color: '#00DDFF' })
      )
    );
    scene.add(leftHandPointer);

    // Sword & 3D Depth Tracking State
    const handSwordState = {
      handTracked: false,
      handPos: new THREE.Vector3(4.2, -1.5, 2.0),
      handQuat: new THREE.Quaternion(),
      handSpeed: 0,
      cursorWorldPos: new THREE.Vector3(4.5, -1.6, 2.0),
      prevCursorWorldPos: new THREE.Vector3(4.5, -1.6, 2.0),
      cursorVelocity: new THREE.Vector3(),
      activeBladeZ: 2.0,
      targetBladeZ: 2.0,
      lockedTargetName: null as string | null,
      isPointerDownSlashing: false,
      pointerActive: false,
      leftHandPos: new THREE.Vector3(),
      leftHandVisible: false,
    };

    // 10. Official GLTFLoader with DRACOLoader + MeshoptDecoder + Pre-Normalized Prototype Cache
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    dracoLoader.preload();

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);

    const glbCache = new Map<string, NormalizedGlbEntry>();
    const glbInFlight = new Map<string, Promise<NormalizedGlbEntry | null>>();
    const entityRecords = new Map<string, EntitySceneRecord>();
    const entitiesRootGroup = new THREE.Group();
    scene.add(entitiesRootGroup);
    const clickableHitSpheres: THREE.Mesh[] = [];

    // Shared geometries for entity depth stems & floor sonar rings (Zero duplicate geometry allocations)
    const sharedHitSphereGeo = new THREE.SphereGeometry(1.0, 10, 10);
    const sharedReticleGeo = new THREE.IcosahedronGeometry(2.15, 1);
    const sharedScanRingGeo = new THREE.RingGeometry(1.85, 2.02, 28);
    const sharedTaktPillarGeo = new THREE.CylinderGeometry(0.42, 1.05, 6.2, 14, 1, true);
    const sharedFloorDiscGeo = new THREE.CircleGeometry(1.25, 24);
    const sharedFloorRingGeo = new THREE.RingGeometry(1.28, 1.48, 28);

    const loadGlbCached = (url: string): Promise<NormalizedGlbEntry | null> => {
      const cached = glbCache.get(url);
      if (cached) return Promise.resolve(cached);
      const pending = glbInFlight.get(url);
      if (pending) return pending;

      const promise = new Promise<NormalizedGlbEntry | null>((resolve) => {
        gltfLoader.load(
          url,
          (gltf) => {
            // Compute bounding box ONCE per GLB URL, never on slice!
            gltf.scene.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(gltf.scene);
            const size = new THREE.Vector3();
            const center = new THREE.Vector3();
            box.getSize(size);
            box.getCenter(center);
            const maxDim = Math.max(size.x, size.y, size.z, 0.001);
            const normBaseScale = (2.25 / maxDim) * 0.52;

            const prototype = new THREE.Group();
            gltf.scene.position.sub(center);
            prototype.add(gltf.scene);

            // Pre-compute triangle count AND (for SGX Pillars) Guild Hall 30° EdgesGeometry + Box UVs ONCE!
            let totalTris = 0;
            prototype.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const mesh = child as THREE.Mesh;
                const count = mesh.geometry.index
                  ? mesh.geometry.index.count / 3
                  : (mesh.geometry.attributes.position?.count || 0) / 3;
                totalTris += count;
              }
            });

            if (url.includes('pillar-')) {
              preparePillarPrototypeForGuildHall(prototype);
            }

            const entry: NormalizedGlbEntry = { prototype, normBaseScale, totalTris };
            glbCache.set(url, entry);
            glbInFlight.delete(url);
            resolve(entry);
          },
          undefined,
          (err) => {
            console.warn('[SGX GLTF] Load warning:', url, err);
            glbInFlight.delete(url);
            resolve(null);
          }
        );
      });
      glbInFlight.set(url, promise);
      return promise;
    };

    const disposeEntityRecord = (rec: EntitySceneRecord) => {
      const disposeContainerMats = (container: THREE.Group) => {
        container.traverse((child) => {
          if ((child as THREE.Mesh).isMesh || (child as THREE.LineSegments).isLineSegments) {
            const obj = child as THREE.Mesh;
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              m?.dispose();
            }
          }
        });
      };
      disposeContainerMats(rec.outerContainer);
      disposeContainerMats(rec.innerContainer);
      rec.depthStemLine.geometry.dispose();
      rec.depthStemMat.dispose();
      rec.floorRingMat.dispose();
    };

    const attachGlbToRecord = (
      rec: EntitySceneRecord,
      entry: NormalizedGlbEntry,
      data: RoomEntityData
    ) => {
      rec.outerContainer.clear();
      rec.innerContainer.clear();
      rec.totalTris = entry.totalTris;

      const pivotWrapper = entry.prototype.clone(true);
      pivotWrapper.scale.setScalar(entry.normBaseScale * data.scale);

      if (data.category === 'sgx_pillar') {
        // Official Guild Hall finish (`hallFinish` / `acabadoGremio` from sgx-pilares + sgx-tilelab-three)
        applyGuildHallPillarFinish(pivotWrapper, data.pillar, data.color, rec.worldPlanes);
      } else {
        // Single-pass DoubleSide rendering for Devil Fruits (50% fewer vertices & draw calls vs innerClone!)
        pivotWrapper.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (mesh.material) {
              const prepareFruitMat = (m: THREE.Material) => {
                const cloned = m.clone() as THREE.MeshStandardMaterial;
                cloned.side = THREE.DoubleSide;
                cloned.clippingPlanes = rec.worldPlanes;
                return cloned;
              };
              mesh.material = Array.isArray(mesh.material)
                ? mesh.material.map(prepareFruitMat)
                : prepareFruitMat(mesh.material);
            }
          }
        });
      }

      rec.outerContainer.add(pivotWrapper);
      rec.innerContainer.visible = false;

      const activeLook = livePropsRef.current.characterLook;
      if (activeLook !== 'orig' || data.isHeartless) {
        applySgxLookToContainer(
          rec.outerContainer,
          activeLook,
          rec.worldPlanes,
          data.isHeartless,
          entry.totalTris
        );
      }
      rec.lastAppliedLook = activeLook;
      rec.lastHeartless = data.isHeartless;
    };

    const syncSceneEntities = () => {
      const currentList = entitiesRef.current;
      const activeIds = new Set(currentList.map((e) => e.id));

      for (const [id, rec] of entityRecords.entries()) {
        if (!activeIds.has(id)) {
          entitiesRootGroup.remove(rec.group);
          const idx = clickableHitSpheres.indexOf(rec.hitSphere);
          if (idx !== -1) clickableHitSpheres.splice(idx, 1);
          disposeEntityRecord(rec);
          entityRecords.delete(id);
        }
      }

      for (const data of currentList) {
        let rec = entityRecords.get(data.id);
        if (!rec) {
          const group = new THREE.Group();
          group.position.copy(data.pos);
          group.quaternion.copy(data.rot);

          // Pre-allocated fixed 2-plane clipping array (inactive planes sit at y + 10000 > 0)
          const worldPlanes: [THREE.Plane, THREE.Plane] = [
            new THREE.Plane(_inactivePlaneNormal.clone(), INACTIVE_PLANE_CONSTANT),
            new THREE.Plane(_inactivePlaneNormal.clone(), INACTIVE_PLANE_CONSTANT),
          ];

          // Skip building throwaway procedural placeholder when GLB is already cached (e.g. on slice!)
          const hasCachedGlb =
            Boolean(data.glbUrl) &&
            data.category !== 'heart_cube' &&
            glbCache.has(data.glbUrl!);

          let outerContainer: THREE.Group;
          let innerContainer: THREE.Group;
          if (hasCachedGlb) {
            outerContainer = new THREE.Group();
            innerContainer = new THREE.Group();
          } else {
            const built = buildEntityPlaceholderOrHeart(data, worldPlanes);
            outerContainer = built.root;
            innerContainer = built.innerCore;
          }

          group.add(outerContainer);
          group.add(innerContainer);

          // Invisible proxy collision sphere
          const hitSphere = new THREE.Mesh(
            sharedHitSphereGeo,
            new THREE.MeshBasicMaterial({ visible: false })
          );
          hitSphere.scale.setScalar(data.hitRadius);
          hitSphere.userData.entityId = data.id;
          group.add(hitSphere);
          clickableHitSpheres.push(hitSphere);

          // Surgical Target Lock Reticle
          const targetReticle = new THREE.Mesh(
            sharedReticleGeo,
            new THREE.MeshBasicMaterial({
              color: '#00DDFF',
              wireframe: true,
              transparent: true,
              opacity: 0.6,
            })
          );
          targetReticle.visible = false;
          group.add(targetReticle);

          // Scan Telemetry Halo Ring
          const scanRing = new THREE.Mesh(
            sharedScanRingGeo,
            new THREE.MeshBasicMaterial({
              color: '#FDCC0D',
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.8,
            })
          );
          scanRing.rotation.x = Math.PI / 2;
          scanRing.visible = false;
          group.add(scanRing);

          // TAKT Anti-Gravity Spire
          const taktPillar = new THREE.Mesh(
            sharedTaktPillarGeo,
            new THREE.MeshBasicMaterial({
              color: '#00DDFF',
              wireframe: true,
              transparent: true,
              opacity: 0.35,
            })
          );
          taktPillar.position.y = -3.3;
          taktPillar.visible = false;
          group.add(taktPillar);

          // 3D Vertical Depth Stem Line + Floor Sonar Shadow Anchor
          const depthStemPositions = new Float32Array([0, 0, 0, 0, FLOOR_Y - data.pos.y, 0]);
          const depthStemGeo = new THREE.BufferGeometry();
          depthStemGeo.setAttribute('position', new THREE.BufferAttribute(depthStemPositions, 3));
          const depthStemMat = new THREE.LineBasicMaterial({
            color: data.color,
            transparent: true,
            opacity: 0.38,
          });
          const depthStemLine = new THREE.Line(depthStemGeo, depthStemMat);
          depthStemLine.frustumCulled = false;
          group.add(depthStemLine);

          const floorAnchorGroup = new THREE.Group();
          floorAnchorGroup.position.set(0, FLOOR_Y + 0.02 - data.pos.y, 0);

          const floorShadowDisc = new THREE.Mesh(
            sharedFloorDiscGeo,
            new THREE.MeshBasicMaterial({
              color: '#02060A',
              transparent: true,
              opacity: 0.55,
              depthWrite: false,
            })
          );
          floorShadowDisc.rotation.x = -Math.PI / 2;
          floorAnchorGroup.add(floorShadowDisc);

          const floorRingMat = new THREE.MeshBasicMaterial({
            color: data.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
          });
          const floorRingMesh = new THREE.Mesh(sharedFloorRingGeo, floorRingMat);
          floorRingMesh.rotation.x = -Math.PI / 2;
          floorAnchorGroup.add(floorRingMesh);
          group.add(floorAnchorGroup);

          entitiesRootGroup.add(group);

          rec = {
            id: data.id,
            group,
            hitSphere,
            targetReticle,
            scanRing,
            taktPillar,
            depthStemLine,
            depthStemPositions,
            depthStemMat,
            floorAnchorGroup,
            floorRingMat,
            outerContainer,
            innerContainer,
            worldPlanes,
            lastHeartless: data.isHeartless,
            lastAppliedLook: 'orig',
            lastTeleportKey: data.teleportKey,
          };
          entityRecords.set(data.id, rec);

          if (data.glbUrl && data.category !== 'heart_cube') {
            rec.loadedGlbUrl = data.glbUrl;
            const cachedEntry = glbCache.get(data.glbUrl);
            if (cachedEntry) {
              attachGlbToRecord(rec, cachedEntry, data);
            } else {
              loadGlbCached(data.glbUrl).then((entry) => {
                const latestRec = entityRecords.get(data.id);
                const latestData = entitiesRef.current.find((e) => e.id === data.id);
                if (entry && latestRec && latestData) {
                  attachGlbToRecord(latestRec, entry, latestData);
                }
              });
            }
          } else {
            applySgxLookToContainer(
              rec.outerContainer,
              livePropsRef.current.characterLook,
              rec.worldPlanes,
              data.isHeartless
            );
            rec.lastAppliedLook = livePropsRef.current.characterLook;
          }
        }

        const desiredLook = livePropsRef.current.characterLook;
        if (rec.lastAppliedLook !== desiredLook || rec.lastHeartless !== data.isHeartless) {
          applySgxLookToContainer(
            rec.outerContainer,
            desiredLook,
            rec.worldPlanes,
            data.isHeartless,
            rec.totalTris
          );
          rec.lastAppliedLook = desiredLook;
          rec.lastHeartless = data.isHeartless;
        }
        rec.innerContainer.visible =
          data.category === 'heart_cube' && !data.isHeartless && data.cutPlanesLocal.length > 0;
      }
    };

    syncSceneEntitiesRef.current = syncSceneEntities;
    syncSceneEntities();

    // Expose engine bridge methods to parent App
    bridgeRef.current = {
      triggerRipple,
      triggerSlashEffect,
      triggerLightningEffect,
      triggerScanWave,
      setCameraPreset: (preset: CameraPresetId) => {
        const aspect =
          (container.clientWidth || window.innerWidth) /
          Math.max(1, container.clientHeight || window.innerHeight);
        if (preset === 'orbital') {
          activeCameraTransition = {
            pos: new THREE.Vector3(0, 3.4, getResponsiveOrbitalZ(aspect)),
            target: new THREE.Vector3(0, 0.5, 0),
          };
        } else if (preset === 'surgeon') {
          activeCameraTransition = {
            pos: new THREE.Vector3(-9.5, 2.2, aspect < 1 ? 18.5 : 13.5),
            target: new THREE.Vector3(0, 0.6, 0),
          };
        } else if (preset === 'tactical_top') {
          activeCameraTransition = {
            pos: new THREE.Vector3(0, aspect < 1 ? 32 : 26, 4.5),
            target: new THREE.Vector3(0, 0, 0),
          };
        } else if (preset === 'kroom_close') {
          activeCameraTransition = {
            pos: new THREE.Vector3(3.2, 1.6, 11.2),
            target: new THREE.Vector3(0, 0.8, 0),
          };
        }
      },
    };

    // 11. Pointer & Multi-Touch AR Gesture Engine:
    // Replicates ALL 8 AR Hand Gestures directly via Mobile Touch & Pointer Gestures:
    // - 1-Finger Swipe: Kikoku 3D Slash at exact swipe angle
    // - 1-Finger Tap on Entity: Target Lock / Unlock (replicates Right Pinky Pinch)
    // - 1-Finger Long-Press (~240ms) + Drag on Entity: 360° Telekinesis Grab (replicates Right Index Pinch)
    // - 1-Finger Double-Tap on Entity: MES Reactor Core Extraction (replicates Left Pinky Pinch)
    // - 1-Finger Double-Tap on Empty Space OR 2-Finger Tap: SHAMBLES Spatial Swap (replicates Left 2-Finger Peace Sign)
    // - 2-Finger Swipe Up: KROOM Golden Awakened Blade Toggle (replicates Left Open Palm Up)
    // - 2-Finger Swipe Down: ROOM Spherical Domain Toggle (replicates Left Open Palm Down / Fist)
    // - 2-Finger Horizontal Swipe: AMPUTATE Remote Surgical Cut (replicates Left Index Pinch)
    // - 2-Finger Pinch Spread / Close (in Blade Mode): Adjusts 3D Blade Depth (Z)
    // - 3-Finger Tap: GAMMA KNIFE Internal Plasma Discharge
    let draggedEntity: RoomEntityData | null = null;
    let pointerDownPos = { x: 0, y: 0 };
    let pointerDownTime = 0;
    let isDraggingEntity = false;
    let lastHoverCheck = 0;
    let longPressTimer: number | null = null;
    let lastSingleTapTime = 0;
    let lastSingleTapPos = { x: 0, y: 0 };
    let multiTouchActive = false;
    let multiTouchMaxFingers = 0;
    let multiTouchStartTime = 0;
    let multiTouchStartCenter = { x: 0, y: 0 };
    let multiTouchLastCenter = { x: 0, y: 0 };
    let multiTouchInitialSpan = 0;
    let multiTouchLastPinchSpan = 0;
    let multiTouchConsumed = false;
    let touchFeedbackTimer: number | null = null;
    const slicedInCurrentSwipe = new Set<string>();

    const announceTouchGesture = (label: string) => {
      livePropsRef.current.onHandStatusChange({
        leftTracked: true,
        rightTracked: true,
        gestureLabel: label,
      });
      if (touchFeedbackTimer) {
        window.clearTimeout(touchFeedbackTimer);
      }
      touchFeedbackTimer = window.setTimeout(() => {
        if (!livePropsRef.current.handTrackingEnabled) {
          livePropsRef.current.onHandStatusChange({
            leftTracked: false,
            rightTracked: false,
            gestureLabel: '',
          });
        }
      }, 2400);
    };

    const clearLongPressTimer = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const updatePointerNDC = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const findEntityAtClientPoint = (clientX: number, clientY: number): RoomEntityData | null => {
      updatePointerNDC(clientX, clientY);
      _raycaster.setFromCamera(_pointerNDC, camera);
      const hits = _raycaster.intersectObjects(clickableHitSpheres, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.entityId as string;
        return entitiesRef.current.find((item) => item.id === hitId) || null;
      }
      return null;
    };

    const projectPointerToBladePlane = (clientX: number, clientY: number, out: THREE.Vector3) => {
      updatePointerNDC(clientX, clientY);
      _raycaster.setFromCamera(_pointerNDC, camera);

      // Ray-guided 3D depth targeting: smoothly locks blade Z depth onto the entity under your aim ray!
      const { targetZ, lockedEntityIndex } = findBestTargetDepthZ(
        _raycaster.ray.origin,
        _raycaster.ray.direction,
        entitiesRef.current,
        1.4,
        livePropsRef.current.bladeDepthOffset
      );
      handSwordState.targetBladeZ = targetZ;
      handSwordState.lockedTargetName =
        lockedEntityIndex >= 0 ? entitiesRef.current[lockedEntityIndex]?.name || null : null;

      handSwordState.activeBladeZ = THREE.MathUtils.lerp(
        handSwordState.activeBladeZ,
        handSwordState.targetBladeZ,
        0.38
      );

      camera.getWorldDirection(_vec3CamDir);
      _workPlane.setFromNormalAndCoplanarPoint(
        _vec3CamDir,
        _vec3A.set(0, 0.6, handSwordState.activeBladeZ)
      );
      if (_raycaster.ray.intersectPlane(_workPlane, _planeIntersect)) {
        out.copy(_planeIntersect);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (multiTouchActive) return;

      pointerDownPos = { x: e.clientX, y: e.clientY };
      pointerDownTime = performance.now();
      isDraggingEntity = false;
      slicedInCurrentSwipe.clear();
      clearLongPressTimer();
      const mode = livePropsRef.current.interactionMode;

      if (e.button === 2) {
        return;
      }

      const hitEntity = findEntityAtClientPoint(e.clientX, e.clientY);

      if (mode === 'blade' && !e.shiftKey) {
        controls.enabled = false;
        handSwordState.isPointerDownSlashing = true;
        handSwordState.pointerActive = true;
        projectPointerToBladePlane(e.clientX, e.clientY, handSwordState.cursorWorldPos);
        handSwordState.prevCursorWorldPos.copy(handSwordState.cursorWorldPos);

        // Long-Press Hold (~240ms) on an entity engages 360° Telekinesis Grab without switching modes (replicates AR Index Pinch!)
        if (hitEntity) {
          const downX = e.clientX;
          const downY = e.clientY;
          longPressTimer = window.setTimeout(() => {
            if (!multiTouchActive && slicedInCurrentSwipe.size === 0) {
              draggedEntity = hitEntity;
              handSwordState.isPointerDownSlashing = false;
              controls.enabled = false;
              camera.getWorldDirection(_vec3CamDir);
              _workPlane.setFromNormalAndCoplanarPoint(_vec3CamDir, hitEntity.pos);
              triggerRipple(hitEntity.pos.x, hitEntity.pos.z, true);
              announceTouchGesture(`TELEQUINESIS 360° // ${hitEntity.name}`);
              updatePointerNDC(downX, downY);
            }
          }, 240);
        }
        return;
      }

      if (mode === 'telekinesis' || e.shiftKey) {
        if (hitEntity) {
          draggedEntity = hitEntity;
          controls.enabled = false;
          camera.getWorldDirection(_vec3CamDir);
          _workPlane.setFromNormalAndCoplanarPoint(_vec3CamDir, hitEntity.pos);
          announceTouchGesture(`TELEQUINESIS 360° // ${hitEntity.name}`);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (multiTouchActive) return;
      const mode = livePropsRef.current.interactionMode;

      const moveDistFromDown = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (moveDistFromDown > 14) {
        clearLongPressTimer();
      }

      if (draggedEntity) {
        if (moveDistFromDown > 4) isDraggingEntity = true;
        updatePointerNDC(e.clientX, e.clientY);
        _raycaster.setFromCamera(_pointerNDC, camera);
        if (_raycaster.ray.intersectPlane(_workPlane, _planeIntersect)) {
          _planeIntersect.y = THREE.MathUtils.clamp(_planeIntersect.y, -4.2, 10.5);
          draggedEntity.pos.copy(_planeIntersect);
          draggedEntity.targetPos.copy(_planeIntersect);
        }
        return;
      }

      if (mode === 'blade' && !handSwordState.handTracked) {
        handSwordState.pointerActive = true;
        handSwordState.prevCursorWorldPos.copy(handSwordState.cursorWorldPos);
        projectPointerToBladePlane(e.clientX, e.clientY, handSwordState.cursorWorldPos);
        handSwordState.cursorVelocity.subVectors(
          handSwordState.cursorWorldPos,
          handSwordState.prevCursorWorldPos
        );

        // Live Swipe-to-Slice while dragging 1 finger or holding Left Mouse Button in Blade Mode!
        if (
          handSwordState.isPointerDownSlashing &&
          livePropsRef.current.roomActive &&
          handSwordState.cursorVelocity.length() > 0.12
        ) {
          clearLongPressTimer();
          isDraggingEntity = true;
          camera.getWorldDirection(_vec3CamDir);
          const cutNormal = computeSlashCutNormal(
            handSwordState.prevCursorWorldPos,
            handSwordState.cursorWorldPos,
            _vec3CamDir
          );

          const snapshotList = [...entitiesRef.current];
          for (const ent of snapshotList) {
            if (slicedInCurrentSwipe.has(ent.id)) continue;
            if (!canSliceEntity(ent, elapsedClock)) continue;
            const hit = checkBladeSegmentSphereHit(
              handSwordState.prevCursorWorldPos,
              handSwordState.cursorWorldPos,
              ent.pos,
              ent.hitRadius * 1.12
            );
            if (hit) {
              slicedInCurrentSwipe.add(ent.id);
              ent.lastSlicedAt = elapsedClock;
              announceTouchGesture(`TAJO KIKOKU // ${ent.name}`);
              livePropsRef.current.onSliceEntityDirect(
                ent.id,
                cutNormal,
                Boolean(ent.isBlitzTarget)
              );
            }
          }
        }
      }

      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      updatePointerNDC(e.clientX, e.clientY);
      _raycaster.setFromCamera(_pointerNDC, camera);
      const hits = _raycaster.intersectObjects(clickableHitSpheres, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.entityId as string;
        renderer.domElement.style.cursor =
          mode === 'blade' ? 'crosshair' : mode === 'telekinesis' ? 'grab' : 'pointer';
        livePropsRef.current.onHoverEntity(hitId);
      } else {
        renderer.domElement.style.cursor = mode === 'blade' ? 'crosshair' : 'default';
        livePropsRef.current.onHoverEntity(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      clearLongPressTimer();
      handSwordState.isPointerDownSlashing = false;
      controls.enabled = false;

      if (multiTouchActive) return;

      if (draggedEntity) {
        triggerRipple(draggedEntity.pos.x, draggedEntity.pos.z, false);
        draggedEntity = null;
        if (isDraggingEntity) return;
      }

      const clickDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      const clickDur = performance.now() - pointerDownTime;
      if (clickDist < 12 && clickDur < 320 && e.button === 0) {
        const now = performance.now();
        const hitEntity = findEntityAtClientPoint(e.clientX, e.clientY);
        const dtTap = now - lastSingleTapTime;
        const dTapPos = Math.hypot(
          e.clientX - lastSingleTapPos.x,
          e.clientY - lastSingleTapPos.y
        );

        // Double-Tap Detection (< 340ms, < 36px apart):
        // - Double-Tap ON an Entity => MES (Reactor Heart Cube Extraction)
        // - Double-Tap on Empty Space => SHAMBLES (Spatial Coordinate Swap)
        if (dtTap < 340 && dTapPos < 36) {
          lastSingleTapTime = 0;
          if (hitEntity && hitEntity.category !== 'heart_cube') {
            announceTouchGesture(`MES [DOBLE TOQUE] // ${hitEntity.name}`);
            livePropsRef.current.onHandGestureCommand('MES', undefined, hitEntity.id);
          } else {
            announceTouchGesture('SHAMBLES [DOBLE TOQUE // PERMUTACIÓN]');
            livePropsRef.current.onHandGestureCommand('SHAMBLES');
          }
          return;
        }

        lastSingleTapTime = now;
        lastSingleTapPos = { x: e.clientX, y: e.clientY };

        if (hitEntity) {
          triggerRipple(hitEntity.pos.x, hitEntity.pos.z, true);
          announceTouchGesture(`BLANCO FIJADO [TOQUE] // ${hitEntity.name}`);
          livePropsRef.current.onToggleTarget(hitEntity.id);
        }
      }
    };

    // Multi-Touch Gesture Recognizer (2-Finger & 3-Finger AR Equivalents on Mobile/Touch)
    const getTouchCenterAndSpan = (touches: TouchList) => {
      let cx = 0;
      let cy = 0;
      for (let i = 0; i < touches.length; i++) {
        cx += touches[i].clientX;
        cy += touches[i].clientY;
      }
      cx /= touches.length;
      cy /= touches.length;
      let span = 0;
      if (touches.length >= 2) {
        span = Math.hypot(
          touches[0].clientX - touches[1].clientX,
          touches[0].clientY - touches[1].clientY
        );
      }
      return { cx, cy, span };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        clearLongPressTimer();
        handSwordState.isPointerDownSlashing = false;
        draggedEntity = null;
        multiTouchActive = true;
        multiTouchConsumed = false;
        multiTouchMaxFingers = Math.max(multiTouchMaxFingers, e.touches.length);
        multiTouchStartTime = performance.now();
        const { cx, cy, span } = getTouchCenterAndSpan(e.touches);
        multiTouchStartCenter = { x: cx, y: cy };
        multiTouchLastCenter = { x: cx, y: cy };
        multiTouchInitialSpan = span;
        multiTouchLastPinchSpan = span;

        if (livePropsRef.current.interactionMode === 'blade') {
          controls.enabled = false;
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!multiTouchActive || e.touches.length < 2) return;
      multiTouchMaxFingers = Math.max(multiTouchMaxFingers, e.touches.length);
      const { cx, cy, span } = getTouchCenterAndSpan(e.touches);
      multiTouchLastCenter = { x: cx, y: cy };

      const dx = cx - multiTouchStartCenter.x;
      const dy = cy - multiTouchStartCenter.y;
      const moveDist = Math.hypot(dx, dy);
      const spanDelta = span - multiTouchInitialSpan;

      // 2-Finger Pinch Spread / Close adjusts 3D Blade Depth (Z) smoothly if not swiping
      if (Math.abs(spanDelta) > 34 && moveDist < 42) {
        const stepSpan = span - multiTouchLastPinchSpan;
        if (Math.abs(stepSpan) > 14) {
          multiTouchLastPinchSpan = span;
          multiTouchConsumed = true;
          const deltaZ = stepSpan > 0 ? 0.35 : -0.35;
          livePropsRef.current.onAdjustBladeDepth(deltaZ);
          announceTouchGesture(
            `PROFUNDIDAD Z [PELLIZCO 2 DEDOS] // ${
              livePropsRef.current.bladeDepthOffset >= 0
                ? `+${livePropsRef.current.bladeDepthOffset.toFixed(1)}`
                : livePropsRef.current.bladeDepthOffset.toFixed(1)
            }m`
          );
        }
        return;
      }

      // 2-Finger Directional Swipes (> 48px):
      // - Swipe UP => KROOM Toggle (replicates AR Left Palm Up)
      // - Swipe DOWN => ROOM Toggle (replicates AR Left Palm Down / Fist)
      // - Swipe LEFT/RIGHT => AMPUTATE Remote Cut (replicates AR Left Index Pinch)
      if (!multiTouchConsumed && moveDist > 48 && e.touches.length === 2) {
        multiTouchConsumed = true;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          if (dy < 0) {
            announceTouchGesture('KROOM DESPERTAR [2 DEDOS ARRIBA]');
            livePropsRef.current.onHandGestureCommand('KROOM_TOGGLE');
          } else {
            announceTouchGesture('DOMINIO ROOM [2 DEDOS ABAJO]');
            livePropsRef.current.onHandGestureCommand('ROOM_TOGGLE');
          }
        } else {
          const angle = Math.atan2(-dy, dx);
          const cutNormal = new THREE.Vector3(-Math.sin(angle), Math.cos(angle), 0).normalize();
          announceTouchGesture('AMPUTATE [CORTE 2 DEDOS]');
          livePropsRef.current.onHandGestureCommand('AMPUTATE', cutNormal);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!multiTouchActive) return;

      if (e.touches.length === 0) {
        const dur = performance.now() - multiTouchStartTime;
        const moveDist = Math.hypot(
          multiTouchLastCenter.x - multiTouchStartCenter.x,
          multiTouchLastCenter.y - multiTouchStartCenter.y
        );
        const spanChange = Math.abs(multiTouchLastPinchSpan - multiTouchInitialSpan);

        // Quick Multi-Finger Tap (< 320ms, minimal movement):
        // - 3-Finger Tap => GAMMA KNIFE
        // - 2-Finger Tap => SHAMBLES (replicates AR 2-Finger Peace Gesture!)
        if (!multiTouchConsumed && dur < 340 && moveDist < 28 && spanChange < 28) {
          if (multiTouchMaxFingers >= 3) {
            announceTouchGesture('GAMMA KNIFE [TOQUE 3 DEDOS]');
            livePropsRef.current.onHandGestureCommand('GAMMA_KNIFE');
          } else if (multiTouchMaxFingers === 2) {
            announceTouchGesture('SHAMBLES [TOQUE 2 DEDOS]');
            livePropsRef.current.onHandGestureCommand('SHAMBLES');
          }
        }

        multiTouchActive = false;
        multiTouchMaxFingers = 0;
        multiTouchConsumed = false;
        controls.enabled = false;
      }
    };

    // Mouse wheel in Blade Mode pushes/pulls Kikoku's 3D Z-depth plane with tactile precision!
    const onWheel = (e: WheelEvent) => {
      if (livePropsRef.current.interactionMode === 'blade' && !e.ctrlKey) {
        e.preventDefault();
        const deltaZ = e.deltaY > 0 ? 0.45 : -0.45;
        livePropsRef.current.onAdjustBladeDepth(deltaZ);
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const domElem = renderer.domElement;
    domElem.style.touchAction = 'none';
    domElem.addEventListener('pointerdown', onPointerDown);
    domElem.addEventListener('contextmenu', onContextMenu);
    domElem.addEventListener('wheel', onWheel, { passive: false });
    domElem.addEventListener('touchstart', onTouchStart, { passive: true });
    domElem.addEventListener('touchmove', onTouchMove, { passive: true });
    domElem.addEventListener('touchend', onTouchEnd, { passive: true });
    domElem.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // 12. Resize Handler
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;
      camera.fov = aspect < 1 ? 52 : 45;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // 13. Animation Loop with AR Transparency, Depth Stems, Zero-Recompile Clipping & Auto Fragment Pruning
    const clock = new THREE.Clock();
    let frameId = 0;
    let roomRadiusCurrent = 0.01;
    let bladeExtensionCurrent = 1.0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const rawDt = Math.min(clock.getDelta(), 0.05);
      elapsedClock += rawDt;
      const props = livePropsRef.current;

      // Toggle AR Passthrough transparency vs. Solid Guild Hall dark navy (#05080F)
      if (props.arMode) {
        if (scene.background !== null) {
          scene.background = null;
          scene.fog = null;
          renderer.setClearColor(0x000000, 0);
        }
      } else {
        if (scene.background === null) {
          scene.background = solidBgColor;
          scene.fog = defaultFog;
          renderer.setClearColor(0x05080f, 1);
        }
      }

      const simDt = rawDt;

      if (activeCameraTransition) {
        camera.position.lerp(activeCameraTransition.pos, 1 - Math.exp(-5.5 * rawDt));
        controls.target.lerp(activeCameraTransition.target, 1 - Math.exp(-5.5 * rawDt));
        if (camera.position.distanceTo(activeCameraTransition.pos) < 0.08) {
          activeCameraTransition = null;
        }
      }
      camera.lookAt(controls.target);

      // Decaying trauma^2 camera shake
      let shakeOffsetX = 0;
      let shakeOffsetY = 0;
      if (cameraTrauma > 0.001) {
        const shake = cameraTrauma * cameraTrauma * 0.36;
        shakeOffsetX = (Math.random() - 0.5) * shake;
        shakeOffsetY = (Math.random() - 0.5) * shake;
        camera.position.x += shakeOffsetX;
        camera.position.y += shakeOffsetY;
        cameraTrauma = Math.max(0, cameraTrauma - rawDt * 2.8);
      }

      // Update Ope Ope ROOM Dome expansion & shader uniforms
      const targetScale = props.roomActive ? 1.0 : 0.005;
      roomRadiusCurrent = THREE.MathUtils.damp(roomRadiusCurrent, targetScale, 6.5, rawDt);
      roomGroup.scale.setScalar(roomRadiusCurrent);
      roomGroup.visible = roomRadiusCurrent > 0.01;
      roomGroup.rotation.y = elapsedClock * 0.04;

      domeMat.uniforms.uTime.value = elapsedClock;
      domeMat.uniforms.uExpansion.value = THREE.MathUtils.clamp(roomRadiusCurrent, 0, 1);
      domeMat.uniforms.uIsKroom.value = props.kroomActive ? 1.0 : 0.0;
      domeMat.uniforms.uLiteMode.value = props.liteMode ? 1.0 : 0.0;

      wireDomeMat.color.set(props.kroomActive ? '#FDCC0D' : '#00DDFF');
      equatorRingMat.color.set(props.kroomActive ? '#FDCC0D' : '#00DDFF');

      floorMat.uniforms.uTime.value = elapsedClock;
      floorMat.uniforms.uRoomRadius.value = props.roomActive ? roomRadiusCurrent * 22.5 : 0.0;
      floorMat.uniforms.uArMode.value = props.arMode ? 1.0 : 0.0;

      // Update KROOM blade elongation & electric aura on Kikoku
      const targetExt = props.kroomActive
        ? handSwordState.isPointerDownSlashing || handSwordState.handSpeed > 12
          ? 2.15
          : 1.55
        : 1.0;
      bladeExtensionCurrent = THREE.MathUtils.damp(bladeExtensionCurrent, targetExt, 9.0, rawDt);
      kikokuRig.bladePivot.scale.set(1, bladeExtensionCurrent, 1);
      kikokuRig.kroomAuraGroup.visible = props.kroomActive;
      if (props.kroomActive) {
        kikokuRig.kroomAuraGroup.rotation.y = elapsedClock * 7.5;
        kikokuRig.edgeMaterial.color.set('#FDCC0D');
      } else {
        kikokuRig.edgeMaterial.color.set('#00DDFF');
      }

      // Position & Orient Kikoku
      _prevBladeTipWorld.copy(_bladeTipWorld);

      if (handSwordState.handTracked) {
        kikokuRig.root.position.lerp(handSwordState.handPos, 1 - Math.exp(-20 * rawDt));
        kikokuRig.root.quaternion.slerp(handSwordState.handQuat, 1 - Math.exp(-18 * rawDt));
        handSwordState.activeBladeZ = kikokuRig.root.position.z;
      } else if (props.interactionMode === 'blade' && handSwordState.pointerActive) {
        // Keep the blade's midpoint right at cursorWorldPos.z (activeBladeZ) for true 1:1 3D depth!
        _vec3A.copy(handSwordState.cursorWorldPos).add(_vec3B.set(1.65, -2.15, 0.35));
        kikokuRig.root.position.lerp(_vec3A, 1 - Math.exp(-22 * rawDt));

        const vx = THREE.MathUtils.clamp(handSwordState.cursorVelocity.x, -2.5, 2.5);
        const vy = THREE.MathUtils.clamp(handSwordState.cursorVelocity.y, -2.5, 2.5);
        const slashPitch = handSwordState.isPointerDownSlashing ? -0.35 : -0.14;
        const slashRoll = 0.56 - vx * 0.34;
        const slashYaw = -0.22 + vy * 0.25;
        _eulerA.set(slashPitch, slashYaw, slashRoll, 'YXZ');
        _quatTarget.setFromEuler(_eulerA);
        kikokuRig.root.quaternion.slerp(_quatTarget, 1 - Math.exp(-16 * rawDt));
      } else {
        _vec3A.set(
          10.6 + Math.sin(elapsedClock * 0.9) * 0.45,
          -1.1 + Math.sin(elapsedClock * 1.7) * 0.35,
          2.0
        );
        kikokuRig.root.position.lerp(_vec3A, 1 - Math.exp(-4.5 * rawDt));
        _eulerA.set(-0.1, -0.32, -0.18 + Math.sin(elapsedClock * 1.1) * 0.05);
        _quatTarget.setFromEuler(_eulerA);
        kikokuRig.root.quaternion.slerp(_quatTarget, 1 - Math.exp(-4.5 * rawDt));
        handSwordState.activeBladeZ = kikokuRig.root.position.z;
      }

      kikokuRig.root.updateMatrixWorld(true);
      kikokuRig.baseAnchor.getWorldPosition(_bladeBaseWorld);
      kikokuRig.tipAnchor.getWorldPosition(_bladeTipWorld);
      _bladeMidWorld.lerpVectors(_bladeBaseWorld, _bladeTipWorld, 0.52);

      // Update Dynamic 3D Blade Depth PointLight, Laser Stem & Floor Crosshair
      bladePointLight.position.copy(_bladeMidWorld);
      bladePointLight.color.set(props.kroomActive ? '#FDCC0D' : '#00DDFF');

      const showBladeDepthGuides =
        props.interactionMode === 'blade' || handSwordState.handTracked;
      bladeLaserLine.visible = showBladeDepthGuides;
      bladeFloorCrosshair.visible = showBladeDepthGuides;
      bladeDepthHalo.visible = showBladeDepthGuides;

      if (showBladeDepthGuides) {
        bladeLaserPositions[0] = _bladeMidWorld.x;
        bladeLaserPositions[1] = _bladeMidWorld.y;
        bladeLaserPositions[2] = _bladeMidWorld.z;
        bladeLaserPositions[3] = _bladeMidWorld.x;
        bladeLaserPositions[4] = FLOOR_Y + 0.03;
        bladeLaserPositions[5] = _bladeMidWorld.z;
        (bladeLaserGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

        bladeFloorCrosshair.position.set(_bladeMidWorld.x, FLOOR_Y + 0.03, _bladeMidWorld.z);
        bladeFloorCrosshair.rotation.z = elapsedClock * 1.8;

        bladeDepthHalo.position.copy(_bladeMidWorld);
        bladeDepthHalo.quaternion.copy(camera.quaternion);
      }

      const bladeTipSpeed =
        rawDt > 0.0001 ? _bladeTipWorld.distanceTo(_prevBladeTipWorld) / rawDt : 0;
      handSwordState.handSpeed = bladeTipSpeed;

      // Update volumetric plasma ribbon trail behind Kikoku
      bladeTrail.update(
        _bladeBaseWorld,
        _bladeTipWorld,
        bladeTipSpeed,
        props.kroomActive,
        handSwordState.isPointerDownSlashing || (handSwordState.handTracked && bladeTipSpeed > 9),
        elapsedClock
      );

      // MediaPipe Real-Time Hand-Swing-to-Slice Collision
      if (handSwordState.handTracked && props.roomActive && bladeTipSpeed > 11.0) {
        camera.getWorldDirection(_vec3CamDir);
        const cutNormal = computeSlashCutNormal(
          _prevBladeTipWorld,
          _bladeTipWorld,
          _vec3CamDir
        );
        const snapshotList = [...entitiesRef.current];
        for (const ent of snapshotList) {
          if (!canSliceEntity(ent, elapsedClock)) continue;
          const hit =
            checkBladeSegmentSphereHit(_bladeBaseWorld, _bladeTipWorld, ent.pos, ent.hitRadius * 1.15) ||
            checkBladeSegmentSphereHit(_prevBladeTipWorld, _bladeTipWorld, ent.pos, ent.hitRadius * 1.15);
          if (hit) {
            ent.lastSlicedAt = elapsedClock;
            props.onSliceEntityDirect(ent.id, cutNormal, Boolean(ent.isBlitzTarget));
          }
        }
      }

      sparkPool.update(rawDt);
      riftPool.update(rawDt);

      // Blitz Mode Spawner
      if (props.blitzMode && props.roomActive) {
        if (elapsedClock - lastBlitzSpawnTime > 2.35 && entitiesRef.current.length < 11) {
          lastBlitzSpawnTime = elapsedClock;
          entitiesRef.current.push(spawnBlitzWaveEntity(elapsedClock));
          syncSceneEntities();
          props.onBlitzWaveSpawned();
        }
      }

      // Scan Curtain Wave
      if (scanWaveActive) {
        scanCurtainMat.uniforms.uTime.value = elapsedClock;
        scanWaveZ += rawDt * 26.0;
        scanCurtainMesh.position.set(0, 1.5, scanWaveZ);
        if (scanWaveZ > 18) {
          scanWaveActive = false;
          scanCurtainMesh.visible = false;
        }
      }

      // Update pooled lightning bolts (Zero GC / Zero geometry disposal in frame loop!)
      for (let i = 0; i < LIGHTNING_POOL_SIZE; i++) {
        const slot = lightningPool[i];
        if (!slot.line.visible) continue;
        const remaining = slot.expiresAt - elapsedClock;
        if (remaining <= 0) {
          slot.line.visible = false;
        } else {
          slot.mat.opacity = remaining / 0.32;
        }
      }

      leftHandPointer.visible = handSwordState.leftHandVisible;
      if (handSwordState.leftHandVisible) {
        leftHandPointer.position.lerp(handSwordState.leftHandPos, 0.35);
        leftHandPointer.rotation.z = elapsedClock * 2.5;
      }

      // Update All 3D Entities (Kinematics, Zero-Recompile Clipping Planes, Depth Stems & Auto Fragment Dissolve)
      let firstTargetedEntity: RoomEntityData | null = null;
      let entitiesPruned = false;
      let maxDepthLockAcrossScene = 0;

      for (let i = entitiesRef.current.length - 1; i >= 0; i--) {
        const ent = entitiesRef.current[i];
        const rec = entityRecords.get(ent.id);
        if (!rec) continue;

        // Automatic fragment lifecycle: dissolve quarter-fragments & old slice fragments so FPS stays 60!
        if ((ent.isFragment && ent.sliceDepth >= 2) || (ent.isFragment && entitiesRef.current.length > 10)) {
          const age = elapsedClock - (ent.bornAt || 0);
          const maxAge = ent.sliceDepth >= 2 ? 4.4 : 6.2;
          if (ent.bornAt && age > maxAge) {
            entitiesRef.current.splice(i, 1);
            entitiesPruned = true;
            continue;
          } else if (ent.bornAt && age > maxAge - 0.55) {
            const shrink = Math.max(0.05, (maxAge - age) / 0.55);
            rec.group.scale.setScalar(shrink);
          } else {
            rec.group.scale.setScalar(1.0);
          }
        } else {
          rec.group.scale.setScalar(1.0);
        }

        // Blitz anti-gravity arc physics
        if (ent.isBlitzTarget) {
          ent.pos.addScaledVector(ent.velocity, simDt);
          ent.velocity.y -= 3.6 * simDt;
          if (ent.pos.y < -6.8) {
            entitiesRef.current.splice(i, 1);
            entitiesPruned = true;
            continue;
          }
        } else if (ent.velocity.lengthSq() > 0.001) {
          ent.pos.addScaledVector(ent.velocity, simDt);
          ent.velocity.multiplyScalar(Math.exp(-3.4 * simDt));
        }

        const isTargeted = props.targetIds.includes(ent.id);
        if (isTargeted && !firstTargetedEntity) {
          firstTargetedEntity = ent;
        }

        if (ent.teleportKey !== rec.lastTeleportKey) {
          rec.group.position.copy(ent.pos);
          rec.lastTeleportKey = ent.teleportKey;
        } else {
          const bobOffset = ent.isBlitzTarget ? 0 : Math.sin(elapsedClock * 2.1 + i * 1.3) * 0.14;
          const levitateBoost = ent.isLevitating ? Math.sin(elapsedClock * 3.8 + i) * 0.35 : 0;

          rec.group.position.x = THREE.MathUtils.damp(rec.group.position.x, ent.pos.x, 9.0, simDt);
          rec.group.position.y = THREE.MathUtils.damp(
            rec.group.position.y,
            ent.pos.y + bobOffset + levitateBoost,
            9.0,
            simDt
          );
          rec.group.position.z = THREE.MathUtils.damp(rec.group.position.z, ent.pos.z, 9.0, simDt);
        }

        _quatA.setFromAxisAngle(
          _vec3D.set(0, 1, 0),
          simDt * (ent.isBlitzTarget ? 1.65 : ent.isLevitating ? 1.15 : 0.36)
        );
        ent.rot.multiply(_quatA);
        rec.group.quaternion.slerp(ent.rot, 0.32);

        // Update 3D Vertical Depth Stem & Floor Sonar Shadow Disc (Counter-rotated so it always points straight down to FLOOR_Y!)
        const floorRelY = FLOOR_Y + 0.02 - rec.group.position.y;
        _quatA.copy(rec.group.quaternion).invert();
        rec.depthStemLine.quaternion.copy(_quatA);
        rec.depthStemPositions[4] = floorRelY;
        (rec.depthStemLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

        rec.floorAnchorGroup.quaternion.copy(_quatA);
        rec.floorAnchorGroup.position.set(0, floorRelY, 0);

        // Compute 3D Depth Alignment Factor between Kikoku's active Z plane and this entity!
        const depthLock = computeDepthLockFactor(
          _bladeMidWorld.z,
          rec.group.position.z,
          ent.hitRadius
        );
        const xyProximity = Math.hypot(
          _bladeMidWorld.x - rec.group.position.x,
          _bladeMidWorld.y - rec.group.position.y
        );
        const isBladeAligned = depthLock > 0.65 && xyProximity < ent.hitRadius * 2.1;
        if (isBladeAligned) {
          maxDepthLockAcrossScene = Math.max(maxDepthLockAcrossScene, depthLock);
        }

        rec.depthStemMat.color.set(isBladeAligned ? '#FDCC0D' : ent.color);
        rec.depthStemMat.opacity = isBladeAligned ? 0.88 : 0.25 + depthLock * 0.25;
        rec.floorRingMat.color.set(isBladeAligned ? '#FDCC0D' : ent.color);
        rec.floorRingMat.opacity = isBladeAligned ? 0.92 : 0.35 + depthLock * 0.3;
        const heightScale = THREE.MathUtils.clamp(
          1.15 - (rec.group.position.y - FLOOR_Y) * 0.045,
          0.55,
          1.35
        );
        rec.floorAnchorGroup.scale.setScalar(heightScale * (isBladeAligned ? 1.22 : 1.0));

        const loaderRing = rec.outerContainer.getObjectByName('glb_loading_ring');
        if (loaderRing) {
          loaderRing.rotation.x = elapsedClock * 2.5;
          loaderRing.rotation.y = elapsedClock * 1.8;
        }

        const heartCore = rec.outerContainer.getObjectByName('mes_heart_core');
        if (heartCore) {
          const beat = 1.0 + Math.pow(Math.abs(Math.sin(elapsedClock * 4.2)), 6) * 0.25;
          heartCore.scale.setScalar(beat);
        }

        if (elapsedClock - ent.shockTimestamp < 0.55 && ent.shockTimestamp > 0) {
          rec.group.position.x += (Math.random() - 0.5) * 0.32;
          rec.group.position.y += (Math.random() - 0.5) * 0.32;
        }

        rec.targetReticle.visible = isTargeted || isBladeAligned;
        if (rec.targetReticle.visible) {
          rec.targetReticle.rotation.x = elapsedClock * 0.7;
          rec.targetReticle.rotation.y = elapsedClock * 0.9;
          const mat = rec.targetReticle.material as THREE.MeshBasicMaterial;
          mat.color.set(isBladeAligned || props.kroomActive ? '#FDCC0D' : '#00DDFF');
          mat.opacity = isBladeAligned ? 0.72 : 0.4 + Math.sin(elapsedClock * 6.0) * 0.2;
        }

        rec.scanRing.visible = ent.isScanned;
        if (ent.isScanned) {
          rec.scanRing.rotation.z = elapsedClock * 1.5;
        }

        rec.taktPillar.visible = ent.isLevitating;
        if (ent.isLevitating) {
          rec.taktPillar.rotation.y = -elapsedClock * 2.5;
        }

        // Update pre-bound 2-plane worldPlanes in place (ZERO shader recompilation!)
        const planeCount = ent.cutPlanesLocal.length;
        rec.innerContainer.visible =
          ent.category === 'heart_cube' && !ent.isHeartless && planeCount > 0;
        if (planeCount > 0) {
          _mat4.compose(rec.group.position, rec.group.quaternion, _vec3C.set(1, 1, 1));
          rec.worldPlanes[0].copy(ent.cutPlanesLocal[0]).applyMatrix4(_mat4);
          if (planeCount > 1) {
            rec.worldPlanes[1].copy(ent.cutPlanesLocal[1]).applyMatrix4(_mat4);
          } else {
            rec.worldPlanes[1].set(_inactivePlaneNormal, INACTIVE_PLANE_CONSTANT);
          }
        } else {
          rec.worldPlanes[0].set(_inactivePlaneNormal, INACTIVE_PLANE_CONSTANT);
          rec.worldPlanes[1].set(_inactivePlaneNormal, INACTIVE_PLANE_CONSTANT);
        }
      }

      // Color blade depth indicators gold when locked onto a target's 3D Z-depth!
      const bladeLockedColor =
        maxDepthLockAcrossScene > 0.65 || props.kroomActive ? '#FDCC0D' : '#00DDFF';
      bladeLaserMat.color.set(bladeLockedColor);
      bladeFloorCrosshairMat.color.set(bladeLockedColor);
      bladeDepthHaloMat.color.set(bladeLockedColor);
      bladeDepthHalo.scale.setScalar(maxDepthLockAcrossScene > 0.65 ? 1.25 : 0.95);

      if (entitiesPruned) {
        syncSceneEntities();
        props.onFragmentPruned();
      }

      // Throttled 3D depth telemetry update for HUD
      if (elapsedClock - lastTelemetryTime > 0.14) {
        lastTelemetryTime = elapsedClock;
        props.onDepthTelemetryChange({
          bladeZ: Number(handSwordState.activeBladeZ.toFixed(1)),
          lockedTargetName: handSwordState.lockedTargetName,
        });
      }

      if (
        firstTargetedEntity &&
        props.roomActive &&
        props.showCutPreview &&
        !handSwordState.isPointerDownSlashing &&
        !handSwordState.handTracked
      ) {
        cutPreviewPlaneMesh.visible = true;
        cutPreviewPlaneMesh.position.copy(firstTargetedEntity.pos);
        cutPreviewPlaneMesh.rotation.set(0, 0, THREE.MathUtils.degToRad(props.cutAngleDeg));
      } else {
        cutPreviewPlaneMesh.visible = false;
      }

      // Render Frame (In AR Mode or Software WebGL or Lite Mode, render directly to preserve alpha transparency!)
      if (props.arMode || isSoftwareGl || props.liteMode || !composer) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }

      if (shakeOffsetX !== 0 || shakeOffsetY !== 0) {
        camera.position.x -= shakeOffsetX;
        camera.position.y -= shakeOffsetY;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    frameId = requestAnimationFrame(tick);

    // 14. MediaPipe HandLandmarker + Camera Stream (Used by BOTH AI Hand Tracking AND Full-Screen AR Mode!)
    let landmarker: HandLandmarker | null = null;
    let handLoopId = 0;
    let mediaStream: MediaStream | null = null;
    let isHandLoopCancelled = false;
    let cameraInitAttempted = false;

    const prevGesturesLeft: Record<string, boolean> = {};
    const prevGesturesRight: Record<string, boolean> = {};
    let fistHoldStart: number | null = null;
    let lastRoomGestureTime = 0;
    let grabbedByHandEntity: RoomEntityData | null = null;

    const distLm = (
      p1: { x: number; y: number; z: number },
      p2: { x: number; y: number; z: number }
    ) => Math.hypot(p1.x - p2.x, p1.y - p2.y, p1.z - p2.z);

    const getHandPos3D = (lm: { x: number; y: number; z: number }) => {
      const raw = new THREE.Vector3((0.5 - lm.x) * 20, (0.5 - lm.y) * 14, -lm.z * 18 + 1.4);
      raw.applyQuaternion(camera.quaternion);
      return raw;
    };

    const analyzeHand = (landmarks: { x: number; y: number; z: number }[]) => {
      const wrist = landmarks[0];
      const isExtended = (tip: number, pip: number) =>
        distLm(landmarks[tip], wrist) > distLm(landmarks[pip], wrist) + 0.02;

      const index = isExtended(8, 6);
      const middle = isExtended(12, 10);
      const ring = isExtended(16, 14);
      const pinky = isExtended(20, 18);

      const v1 = new THREE.Vector3().subVectors(getHandPos3D(landmarks[5]), getHandPos3D(wrist));
      const v2 = new THREE.Vector3().subVectors(getHandPos3D(landmarks[17]), getHandPos3D(wrist));
      const palmNormal = new THREE.Vector3().crossVectors(v2, v1).normalize();
      const isPalmDown = palmNormal.y < -0.25;
      const isPalmUp = palmNormal.y > 0.45;

      const isIndexPinch = distLm(landmarks[4], landmarks[8]) < 0.055;
      const isPinkyPinch = distLm(landmarks[4], landmarks[20]) < 0.055;

      return {
        isFist: !index && !middle && !ring && !pinky,
        isOpen: index && middle && ring && pinky,
        isPalmDown,
        isPalmUp,
        palmNormal,
        isIndexPinch: isIndexPinch && !isPinkyPinch,
        isPinkyPinch: isPinkyPinch && !isIndexPinch,
        isShambles: index && middle && !ring && !pinky && !isIndexPinch && !isPinkyPinch,
      };
    };

    const processHandFrame = async () => {
      if (isHandLoopCancelled) return;

      const needsCamera =
        livePropsRef.current.handTrackingEnabled || livePropsRef.current.arMode;

      if (needsCamera) {
        if (videoRef.current && !mediaStream && !cameraInitAttempted && navigator.mediaDevices?.getUserMedia) {
          cameraInitAttempted = true;
          try {
            mediaStream = await navigator.mediaDevices.getUserMedia({
              video: { width: 1280, height: 720, facingMode: 'user' },
            });
            videoRef.current.srcObject = mediaStream;
            await videoRef.current.play();
            setCameraStreamActive(true);
          } catch {
            setCameraStreamActive(false);
            livePropsRef.current.onHandStatusChange({
              leftTracked: false,
              rightTracked: false,
              gestureLabel: livePropsRef.current.arMode
                ? 'PASSTHROUGH XR SIMULADO ACTIVO'
                : 'SIN CÁMARA FÍSICA // USA MOUSE',
            });
          }
        }

        if (livePropsRef.current.handTrackingEnabled && mediaStream && !landmarker) {
          try {
            const vision = await FilesetResolver.forVisionTasks(
              'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm'
            );
            landmarker = await HandLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath:
                  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
                delegate: 'GPU',
              },
              runningMode: 'VIDEO',
              numHands: 2,
            });
          } catch {
            // Ignore offline fallback
          }
        }

        if (
          livePropsRef.current.handTrackingEnabled &&
          videoRef.current &&
          videoRef.current.readyState >= 2 &&
          landmarker
        ) {
          const results = landmarker.detectForVideo(videoRef.current, performance.now());
          if (results.landmarks && results.landmarks.length > 0) {
            let leftHand: { x: number; y: number; z: number }[] | null = null;
            let rightHand: { x: number; y: number; z: number }[] | null = null;

            results.handednesses.forEach((h, idx) => {
              if (h[0]?.categoryName === 'Right') leftHand = results.landmarks[idx];
              else if (h[0]?.categoryName === 'Left') rightHand = results.landmarks[idx];
            });

            handSwordState.leftHandVisible = !!leftHand;
            handSwordState.handTracked = !!rightHand;
            let activeGestureName = 'KIKOKU EN MANO // ¡CORTA EN AR!';

            if (rightHand) {
              const g = analyzeHand(rightHand);
              const wrist3D = getHandPos3D(rightHand[0]);
              const indexMcp3D = getHandPos3D(rightHand[5]);
              const middleMcp3D = getHandPos3D(rightHand[9]);
              const pinkyMcp3D = getHandPos3D(rightHand[17]);

              handSwordState.handPos.copy(middleMcp3D);
              handSwordState.handQuat.copy(
                computeHandGripQuaternion(wrist3D, indexMcp3D, middleMcp3D, pinkyMcp3D)
              );

              if (g.isIndexPinch) {
                activeGestureName = 'TELEQUINESIS 360° [PINCH ÍNDICE]';
                if (!grabbedByHandEntity) {
                  let closest: RoomEntityData | null = null;
                  let minDist = Infinity;
                  entitiesRef.current.forEach((ent) => {
                    const d = middleMcp3D.distanceTo(ent.pos);
                    if (d < 6.5 && d < minDist) {
                      minDist = d;
                      closest = ent;
                    }
                  });
                  if (closest) grabbedByHandEntity = closest;
                }
                if (grabbedByHandEntity) {
                  grabbedByHandEntity.pos.copy(middleMcp3D);
                  grabbedByHandEntity.targetPos.copy(middleMcp3D);
                }
              } else {
                grabbedByHandEntity = null;
              }

              if (g.isPinkyPinch && !prevGesturesRight.isPinkyPinch) {
                activeGestureName = 'TARGET LOCK [PINCH MEÑIQUE]';
                let closest: RoomEntityData | null = null;
                let minDist = Infinity;
                entitiesRef.current.forEach((ent) => {
                  const d = middleMcp3D.distanceTo(ent.pos);
                  if (d < 15.0 && d < minDist) {
                    minDist = d;
                    closest = ent;
                  }
                });
                if (closest) {
                  livePropsRef.current.onToggleTarget((closest as RoomEntityData).id);
                }
              }

              prevGesturesRight.isIndexPinch = g.isIndexPinch;
              prevGesturesRight.isPinkyPinch = g.isPinkyPinch;
            }

            if (leftHand) {
              const g = analyzeHand(leftHand);
              handSwordState.leftHandPos.copy(getHandPos3D(leftHand[9]));

              if (g.isOpen && g.isPalmDown && !livePropsRef.current.roomActive) {
                if (performance.now() - lastRoomGestureTime > 1000) {
                  lastRoomGestureTime = performance.now();
                  activeGestureName = 'ROOM DESPLEGADO [PALMA ABAJO]';
                  livePropsRef.current.onHandGestureCommand('ROOM_ON');
                }
              }

              if (
                g.isOpen &&
                g.isPalmUp &&
                !prevGesturesLeft.isPalmUp &&
                livePropsRef.current.roomActive
              ) {
                if (performance.now() - lastRoomGestureTime > 1400) {
                  lastRoomGestureTime = performance.now();
                  activeGestureName = 'KROOM DESPERTAR [PALMA ARRIBA]';
                  livePropsRef.current.onHandGestureCommand('KROOM_TOGGLE');
                }
              }

              if (g.isFist && livePropsRef.current.roomActive) {
                activeGestureName = 'COLAPSANDO ROOM [PUÑO]';
                if (!fistHoldStart) fistHoldStart = performance.now();
                else if (performance.now() - fistHoldStart > 2200) {
                  fistHoldStart = null;
                  lastRoomGestureTime = performance.now();
                  livePropsRef.current.onHandGestureCommand('ROOM_OFF');
                }
              } else {
                fistHoldStart = null;
              }

              if (livePropsRef.current.roomActive) {
                if (g.isIndexPinch && !prevGesturesLeft.isIndexPinch) {
                  activeGestureName = 'AMPUTATE [CORTE QUIRÚRGICO]';
                  livePropsRef.current.onHandGestureCommand('AMPUTATE', g.palmNormal);
                }
                if (g.isPinkyPinch && !prevGesturesLeft.isPinkyPinch) {
                  activeGestureName = 'MES [EXTRACCIÓN NÚCLEO]';
                  livePropsRef.current.onHandGestureCommand('MES');
                }
                if (g.isShambles && !prevGesturesLeft.isShambles) {
                  activeGestureName = 'SHAMBLES [PERMUTACIÓN]';
                  livePropsRef.current.onHandGestureCommand('SHAMBLES');
                }
              }

              prevGesturesLeft.isIndexPinch = g.isIndexPinch;
              prevGesturesLeft.isPinkyPinch = g.isPinkyPinch;
              prevGesturesLeft.isShambles = g.isShambles;
              prevGesturesLeft.isPalmUp = g.isPalmUp;
            }

            livePropsRef.current.onHandStatusChange({
              leftTracked: handSwordState.leftHandVisible,
              rightTracked: handSwordState.handTracked,
              gestureLabel: activeGestureName,
            });
          } else {
            handSwordState.leftHandVisible = false;
            handSwordState.handTracked = false;
          }
        }
      } else {
        handSwordState.leftHandVisible = false;
        handSwordState.handTracked = false;
        cameraInitAttempted = false;
        if (mediaStream) {
          mediaStream.getTracks().forEach((t) => t.stop());
          mediaStream = null;
          setCameraStreamActive(false);
        }
      }

      handLoopId = window.setTimeout(processHandFrame, 45);
    };

    handLoopId = window.setTimeout(processHandFrame, 150);

    return () => {
      isHandLoopCancelled = true;
      clearLongPressTimer();
      if (touchFeedbackTimer) {
        window.clearTimeout(touchFeedbackTimer);
      }
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearTimeout(handLoopId);
      domElem.removeEventListener('pointerdown', onPointerDown);
      domElem.removeEventListener('contextmenu', onContextMenu);
      domElem.removeEventListener('wheel', onWheel);
      domElem.removeEventListener('touchstart', onTouchStart);
      domElem.removeEventListener('touchmove', onTouchMove);
      domElem.removeEventListener('touchend', onTouchEnd);
      domElem.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
      landmarker?.close();
      dracoLoader.dispose();
      bladeTrail.dispose();
      sparkPool.dispose();
      riftPool.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden" data-testid="ope-room-viewport">
      {/* =====================================================================
          AR PASSTHROUGH LAYER (Full-Screen Camera Feed + Spatialgineers XR LiDAR Room Backdrop)
         ===================================================================== */}
      {arMode && (
        <div
          className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
          data-testid="ar-passthrough-layer"
        >
          {/* Simulated Spatial Computing Studio Environment (visible when no physical webcam is streaming, or as subtle LiDAR depth mesh over camera) */}
          <div
            className={`absolute inset-0 transition-opacity duration-300 ${
              cameraStreamActive ? 'opacity-30' : 'opacity-100'
            }`}
            style={{
              background:
                'radial-gradient(circle at 50% 42%, rgba(22, 48, 72, 0.72) 0%, rgba(12, 22, 34, 0.88) 52%, rgba(6, 10, 16, 0.96) 100%)',
            }}
          >
            {/* Architectural Room Perspective Wall & Ceiling LiDAR Scan Grid */}
            <div
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(0, 221, 255, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 221, 255, 0.22) 1px, transparent 1px)',
                backgroundSize: '64px 64px',
              }}
            />
            {/* Spatial Horizon Depth Calibration Line */}
            <div className="absolute inset-x-0 top-[46%] h-px bg-gradient-to-r from-transparent via-[#00DDFF]/50 to-transparent" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-gradient-to-b from-transparent via-[#00DDFF]/30 to-transparent" />
          </div>

          {/* AR Spatial Visor HUD Corners & Depth Sensor Telemetry (positioned cleanly below Top Bar) */}
          <div className="absolute inset-x-3 sm:inset-x-5 top-14 bottom-16 sm:bottom-20 border border-[#00DDFF]/25 pointer-events-none">
            <div className="sgx-visor-tl" />
            <div className="sgx-visor-tr" />
            <div className="sgx-visor-bl" />
            <div className="sgx-visor-br" />
            <div className="absolute top-2 right-2.5 flex items-center gap-1.5 bg-[#050505]/85 border border-[#00DDFF]/50 px-2 py-0.5 text-[10px] sm:text-[11px]">
              <span className="sgx-led sgx-led--action" />
              <span className="sgx-type-telemetry text-[#00DDFF]">
                {cameraStreamActive ? 'AR EN VIVO' : 'AR ESPACIAL XR'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Live Camera Video Element:
          - In AR Mode: Expands to FULL-SCREEN behind the transparent 3D WebGL scene!
          - In Standard Mode with Hand Tracking: Renders as a tactical PIP monitor in top-right! */}
      <video
        ref={videoRef}
        playsInline
        muted
        className={
          arMode
            ? `fixed inset-0 z-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300 ${
                cameraStreamActive ? 'opacity-90' : 'opacity-0'
              }`
            : `fixed top-14 right-3 sm:right-5 z-20 w-28 h-20 sm:w-44 sm:h-32 object-cover border border-[#FDCC0D] bg-[#050505] pointer-events-none transition-opacity duration-200 ${
                handTrackingEnabled && cameraStreamActive ? 'opacity-95' : 'opacity-0 hidden'
              }`
        }
        style={
          arMode
            ? { transform: 'scaleX(-1)' }
            : {
                clipPath:
                  'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)',
                transform: 'scaleX(-1)',
              }
        }
      />

      {/* Dedicated WebGL Mount Container (z-10 so 3D ROOM & Kikoku float directly over AR passthrough) */}
      <div ref={canvasMountRef} className="relative z-10 w-full h-full" />
    </div>
  );
};

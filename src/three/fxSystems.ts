import * as THREE from 'three';

// ============================================================================
// EXOTIC OPE OPE FX SYSTEMS (Zero-GC Pooled Rendering for 60 FPS)
// 1. BladeTrailSystem: Dynamic 3D volumetric plasma ribbon behind Kikoku blade
// 2. SurgicalSparkPool: 220-instance InstancedMesh directional spark bursts
// 3. DimensionalRiftPool: Expanding spatial slash fissure planes at exact cut
// ============================================================================

const TRAIL_SEGMENTS = 26;

export class BladeTrailSystem {
  public mesh: THREE.Mesh;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;
  private positions: Float32Array;
  private baseHistory: THREE.Vector3[] = [];
  private tipHistory: THREE.Vector3[] = [];
  private initialized = false;

  constructor() {
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      this.baseHistory.push(new THREE.Vector3());
      this.tipHistory.push(new THREE.Vector3());
    }

    const vertexCount = TRAIL_SEGMENTS * 2;
    this.positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indices: number[] = [];

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const t = i / (TRAIL_SEGMENTS - 1);
      // Base vertex (2*i) and Tip vertex (2*i + 1)
      uvs[i * 4 + 0] = t;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = t;
      uvs[i * 4 + 3] = 1;

      if (i < TRAIL_SEGMENTS - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uColorCore: { value: new THREE.Color('#FFFFFF') },
        uColorEdge: { value: new THREE.Color('#00DDFF') },
        uIntensity: { value: 0.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColorCore;
        uniform vec3 uColorEdge;
        uniform float uIntensity;
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          // vUv.x = 0 (newest at blade) -> 1 (oldest tail)
          // vUv.y = 0 (blade hilt) -> 1 (blade tip)
          float tailFade = pow(1.0 - vUv.x, 1.75);
          float tipBoost = smoothstep(0.05, 0.92, vUv.y);
          float razorEdge = smoothstep(0.62, 1.0, vUv.y);
          float streak = 0.85 + 0.15 * sin(vUv.x * 38.0 - uTime * 28.0);

          vec3 col = mix(uColorEdge, uColorCore, razorEdge * 0.8 + (1.0 - vUv.x) * 0.35);
          float alpha = tailFade * tipBoost * streak * uIntensity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
  }

  public update(
    baseWorld: THREE.Vector3,
    tipWorld: THREE.Vector3,
    speed: number,
    isKroom: boolean,
    isSlashing: boolean,
    elapsedTime: number
  ): void {
    if (!this.initialized) {
      for (let i = 0; i < TRAIL_SEGMENTS; i++) {
        this.baseHistory[i].copy(baseWorld);
        this.tipHistory[i].copy(tipWorld);
      }
      this.initialized = true;
    } else {
      // Shift ring history back
      for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
        this.baseHistory[i].copy(this.baseHistory[i - 1]);
        this.tipHistory[i].copy(this.tipHistory[i - 1]);
      }
      this.baseHistory[0].copy(baseWorld);
      this.tipHistory[0].copy(tipWorld);
    }

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const b = this.baseHistory[i];
      const t = this.tipHistory[i];
      const idx = i * 6;
      this.positions[idx + 0] = b.x;
      this.positions[idx + 1] = b.y;
      this.positions[idx + 2] = b.z;
      this.positions[idx + 3] = t.x;
      this.positions[idx + 4] = t.y;
      this.positions[idx + 5] = t.z;
    }
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    this.material.uniforms.uTime.value = elapsedTime;
    this.material.uniforms.uColorEdge.value.set(isKroom ? '#FDCC0D' : '#00DDFF');
    this.material.uniforms.uColorCore.value.set(isKroom ? '#FFF9E2' : '#E6FBFF');

    const targetIntensity = isSlashing
      ? Math.min(1.0, 0.45 + speed * 0.045)
      : Math.min(0.65, speed * 0.025);
    this.material.uniforms.uIntensity.value = THREE.MathUtils.lerp(
      this.material.uniforms.uIntensity.value,
      targetIntensity,
      0.28
    );
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ============================================================================
// ZERO-GC POOLED SURGICAL SPARKS (InstancedMesh ring buffer)
// ============================================================================
const MAX_SPARKS = 220;
const _sparkDummy = new THREE.Object3D();
const _sparkColor = new THREE.Color();
const _sparkTangentA = new THREE.Vector3();
const _sparkTangentB = new THREE.Vector3();
const _sparkUp = new THREE.Vector3(0, 1, 0);

interface SparkSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
}

export class SurgicalSparkPool {
  public mesh: THREE.InstancedMesh;
  private slots: SparkSlot[] = [];
  private cursor = 0;
  private geometry: THREE.BufferGeometry;
  private material: THREE.MeshBasicMaterial;

  constructor() {
    this.geometry = new THREE.OctahedronGeometry(0.11, 0);
    // Elongate into a sleek anime slash shard
    this.geometry.scale(0.45, 2.4, 0.45);
    this.material = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX_SPARKS);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.slots.push({
        active: false,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
      });
      _sparkDummy.position.set(0, -999, 0);
      _sparkDummy.scale.setScalar(0);
      _sparkDummy.updateMatrix();
      this.mesh.setMatrixAt(i, _sparkDummy.matrix);
      this.mesh.setColorAt(i, _sparkColor.set('#00DDFF'));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public burstAlongPlane(
    origin: THREE.Vector3,
    cutNormal: THREE.Vector3,
    primaryHex: string,
    accentHex: string,
    count = 46
  ): void {
    // Build orthonormal tangent basis on the exact cutting plane
    _sparkTangentA.crossVectors(cutNormal, _sparkUp);
    if (_sparkTangentA.lengthSq() < 1e-4) {
      _sparkTangentA.set(1, 0, 0);
    } else {
      _sparkTangentA.normalize();
    }
    _sparkTangentB.crossVectors(cutNormal, _sparkTangentA).normalize();

    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_SPARKS;

      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const radialSpeed = 5.5 + Math.random() * 11.5;
      const normalKick = (Math.random() - 0.5) * 3.8;

      slot.active = true;
      slot.pos.copy(origin);
      slot.vel
        .copy(_sparkTangentA)
        .multiplyScalar(Math.cos(angle) * radialSpeed)
        .addScaledVector(_sparkTangentB, Math.sin(angle) * radialSpeed)
        .addScaledVector(cutNormal, normalKick);

      slot.maxLife = 0.32 + Math.random() * 0.36;
      slot.life = slot.maxLife;
      slot.scale = 0.65 + Math.random() * 1.15;

      _sparkColor.set(i % 3 === 0 ? accentHex : primaryHex);
      this.mesh.setColorAt(this.cursor === 0 ? MAX_SPARKS - 1 : this.cursor - 1, _sparkColor);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      anyDirty = true;

      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        _sparkDummy.position.set(0, -999, 0);
        _sparkDummy.scale.setScalar(0);
        _sparkDummy.updateMatrix();
        this.mesh.setMatrixAt(i, _sparkDummy.matrix);
        continue;
      }

      slot.pos.addScaledVector(slot.vel, dt);
      slot.vel.multiplyScalar(Math.exp(-3.5 * dt));

      const t = slot.life / slot.maxLife;
      _sparkDummy.position.copy(slot.pos);
      if (slot.vel.lengthSq() > 0.01) {
        _sparkDummy.lookAt(
          slot.pos.x + slot.vel.x,
          slot.pos.y + slot.vel.y,
          slot.pos.z + slot.vel.z
        );
        _sparkDummy.rotateX(Math.PI / 2);
      }
      _sparkDummy.scale.set(slot.scale * t, slot.scale * (0.6 + t * 1.1), slot.scale * t);
      _sparkDummy.updateMatrix();
      this.mesh.setMatrixAt(i, _sparkDummy.matrix);
    }
    if (anyDirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

// ============================================================================
// EXPANDING DIMENSIONAL CUT FISSURE POOL (Exact anime spatial slice ring)
// ============================================================================
interface RiftSlot {
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export class DimensionalRiftPool {
  public root = new THREE.Group();
  private slots: RiftSlot[] = [];
  private cursor = 0;

  constructor(count = 6) {
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const ringMat = new THREE.MeshBasicMaterial({
        color: '#00DDFF',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.25, 40), ringMat);

      const coreMat = new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      // Razor spatial cross-line flash
      const slashBar = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.14), coreMat);

      group.add(ring, slashBar);
      this.root.add(group);
      this.slots.push({ group, ringMat, coreMat, life: 0, maxLife: 0.42 });
    }
  }

  public spawn(pos: THREE.Vector3, normal: THREE.Vector3, isGold: boolean): void {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % this.slots.length;

    slot.group.position.copy(pos);
    slot.group.lookAt(pos.x + normal.x, pos.y + normal.y, pos.z + normal.z);
    slot.group.scale.setScalar(0.35);
    slot.group.visible = true;
    slot.maxLife = 0.42;
    slot.life = slot.maxLife;

    slot.ringMat.color.set(isGold ? '#FDCC0D' : '#00DDFF');
    slot.coreMat.color.set(isGold ? '#FFF9E2' : '#FFFFFF');
  }

  public update(dt: number): void {
    for (const slot of this.slots) {
      if (slot.life <= 0) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.group.visible = false;
        continue;
      }
      const progress = 1 - slot.life / slot.maxLife;
      const easeOut = 1 - Math.pow(1 - progress, 3);
      slot.group.scale.setScalar(0.35 + easeOut * 2.1);
      slot.ringMat.opacity = (1 - progress) * 0.88;
      slot.coreMat.opacity = (1 - progress) * 0.95;
    }
  }

  public dispose(): void {
    for (const slot of this.slots) {
      slot.ringMat.dispose();
      slot.coreMat.dispose();
    }
  }
}

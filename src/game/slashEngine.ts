import * as THREE from 'three';
import { GuildRankInfo, RoomEntityData, SGX_GUILD_RANKS } from '../types/room';

export const MAX_SLICE_DEPTH = 2;
export const SLICE_COOLDOWN_SEC = 0.28;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Computes the 3D cutting plane normal from a hand/blade swing vector and camera view direction.
 * The cutting plane contains both the swing tangent and the camera forward ray so the visual
 * slice matches the exact line the user drew through the 3D object.
 */
export function computeSlashCutNormal(
  prevPos: Vec3Like,
  currPos: Vec3Like,
  cameraForward: Vec3Like
): THREE.Vector3 {
  const swing = new THREE.Vector3(
    currPos.x - prevPos.x,
    currPos.y - prevPos.y,
    currPos.z - prevPos.z
  );

  if (swing.lengthSq() < 1e-6) {
    return new THREE.Vector3(0, 1, 0);
  }

  swing.normalize();
  const camDir = new THREE.Vector3(cameraForward.x, cameraForward.y, cameraForward.z);
  if (camDir.lengthSq() < 1e-6) {
    camDir.set(0, 0, -1);
  } else {
    camDir.normalize();
  }

  const normal = new THREE.Vector3().crossVectors(swing, camDir);
  if (normal.lengthSq() < 1e-5) {
    // Swing was parallel to view ray: pick an orthogonal axis
    normal.crossVectors(swing, new THREE.Vector3(0, 1, 0));
    if (normal.lengthSq() < 1e-5) {
      normal.set(1, 0, 0);
    }
  }

  return normal.normalize();
}

/**
 * Exact 3D line-segment vs. sphere intersection check used for real-time Kikoku blade slashing.
 */
export function checkBladeSegmentSphereHit(
  segStart: Vec3Like,
  segEnd: Vec3Like,
  sphereCenter: Vec3Like,
  radius: number
): boolean {
  if (radius <= 0) return false;
  const ax = segStart.x;
  const ay = segStart.y;
  const az = segStart.z;
  const abx = segEnd.x - ax;
  const aby = segEnd.y - ay;
  const abz = segEnd.z - az;

  const acx = sphereCenter.x - ax;
  const acy = sphereCenter.y - ay;
  const acz = sphereCenter.z - az;

  const abLenSq = abx * abx + aby * aby + abz * abz;
  let t = 0;
  if (abLenSq > 1e-8) {
    t = Math.max(0, Math.min(1, (acx * abx + acy * aby + acz * abz) / abLenSq));
  }

  const closestX = ax + abx * t;
  const closestY = ay + aby * t;
  const closestZ = az + abz * t;

  const dx = sphereCenter.x - closestX;
  const dy = sphereCenter.y - closestY;
  const dz = sphereCenter.z - closestZ;

  return dx * dx + dy * dy + dz * dz <= radius * radius;
}

/**
 * Determines whether an entity is legally sliceable right now (excludes heart cubes,
 * respects slice depth limit so users can chop objects up to quarters without lagging GPU,
 * and enforces per-entity cooldown so one swing doesn't re-slice the newly spawned half).
 */
export function canSliceEntity(
  entity: Pick<RoomEntityData, 'category' | 'sliceDepth' | 'lastSlicedAt'>,
  nowSec: number,
  maxDepth: number = MAX_SLICE_DEPTH
): boolean {
  if (entity.category === 'heart_cube') return false;
  if (entity.sliceDepth >= maxDepth) return false;
  if (nowSec - entity.lastSlicedAt < SLICE_COOLDOWN_SEC) return false;
  return true;
}

/**
 * Computes an orthonormal 3D grip orientation quaternion from MediaPipe hand landmarks
 * (wrist = 0, indexMcp = 5, middleMcp = 9, pinkyMcp = 17) so Kikoku locks naturally onto the user's hand.
 */
export function computeHandGripQuaternion(
  wrist: Vec3Like,
  indexMcp: Vec3Like,
  middleMcp: Vec3Like,
  pinkyMcp: Vec3Like
): THREE.Quaternion {
  // Blade extends along local +Y from wrist through middle knuckle (grip alignment)
  const bladeUp = new THREE.Vector3(
    middleMcp.x - wrist.x,
    middleMcp.y - wrist.y,
    middleMcp.z - wrist.z
  );
  if (bladeUp.lengthSq() < 1e-6) {
    return new THREE.Quaternion();
  }
  bladeUp.normalize();

  // Palm width from pinky knuckle to index knuckle
  const across = new THREE.Vector3(
    indexMcp.x - pinkyMcp.x,
    indexMcp.y - pinkyMcp.y,
    indexMcp.z - pinkyMcp.z
  );
  if (across.lengthSq() < 1e-6) {
    across.set(1, 0, 0);
  } else {
    across.normalize();
  }

  // Forward (blade edge normal) is perpendicular to palm plane
  const forward = new THREE.Vector3().crossVectors(across, bladeUp);
  if (forward.lengthSq() < 1e-6) {
    forward.set(0, 0, 1);
  } else {
    forward.normalize();
  }

  // Re-orthogonalize right vector
  const right = new THREE.Vector3().crossVectors(bladeUp, forward).normalize();

  const rotMat = new THREE.Matrix4().makeBasis(right, bladeUp, forward);
  return new THREE.Quaternion().setFromRotationMatrix(rotMat);
}

/**
 * Resolves the active SGX Guild rank for a given XP value.
 */
export function resolveGuildRank(
  xp: number,
  ranks: GuildRankInfo[] = SGX_GUILD_RANKS
): GuildRankInfo {
  let matched = ranks[0];
  for (const r of ranks) {
    if (xp >= r.minXp) matched = r;
  }
  return matched;
}

/**
 * Computes the next combo multiplier (1x up to 12x) and score award for exotic slashes.
 */
export function computeSlashScore(
  currentCombo: number,
  isKroomActive: boolean,
  isBlitzTarget: boolean
): { nextCombo: number; xpAward: number; callout: string } {
  const nextCombo = Math.min(currentCombo + 1, 12);
  const kroomBonus = isKroomActive ? 1.5 : 1.0;
  const blitzBonus = isBlitzTarget ? 1.75 : 1.0;
  const xpAward = Math.round(95 * (1 + (nextCombo - 1) * 0.15) * kroomBonus * blitzBonus);

  let callout = 'AMPUTATE';
  if (isKroomActive) {
    callout = nextCombo >= 4 ? 'PUNCTURE WILLE' : 'SHOCK WILLE';
  } else if (nextCombo >= 6) {
    callout = 'SURGEON OF DEATH';
  } else if (nextCombo >= 3) {
    callout = 'RADIO KNIFE';
  }

  return { nextCombo, xpAward, callout };
}

/**
 * Computes a 0..1 depth alignment factor indicating how closely the Kikoku blade's Z depth
 * matches a target entity's 3D Z position.
 */
export function computeDepthLockFactor(
  bladeZ: number,
  targetZ: number,
  hitRadius: number
): number {
  const safeRadius = Math.max(0.5, hitRadius);
  const dz = Math.abs(bladeZ - targetZ);
  const innerZone = safeRadius * 0.55;
  const outerZone = safeRadius * 1.85;
  if (dz <= innerZone) return 1.0;
  if (dz >= outerZone) return 0.0;
  return 1.0 - (dz - innerZone) / (outerZone - innerZone);
}

/**
 * Finds the optimal 3D Z-depth plane for the Kikoku blade based on the user's current aim ray
 * so objects at any foreground or background depth (e.g. z = -3.5 to +2.5) can be smoothly
 * targeted and sliced with tactile depth feedback.
 */
export function findBestTargetDepthZ(
  rayOrigin: Vec3Like,
  rayDir: Vec3Like,
  entities: ReadonlyArray<{ pos: Vec3Like; hitRadius: number }>,
  defaultZ = 0.8,
  manualOffsetZ = 0
): { targetZ: number; lockedEntityIndex: number } {
  const dirLen = Math.hypot(rayDir.x, rayDir.y, rayDir.z);
  if (dirLen < 1e-6 || entities.length === 0) {
    return { targetZ: defaultZ + manualOffsetZ, lockedEntityIndex: -1 };
  }

  const dx = rayDir.x / dirLen;
  const dy = rayDir.y / dirLen;
  const dz = rayDir.z / dirLen;

  let bestIdx = -1;
  let bestPerpDist = Infinity;
  let bestZ = defaultZ;

  for (let i = 0; i < entities.length; i++) {
    const ent = entities[i];
    const vx = ent.pos.x - rayOrigin.x;
    const vy = ent.pos.y - rayOrigin.y;
    const vz = ent.pos.z - rayOrigin.z;

    const t = vx * dx + vy * dy + vz * dz;
    if (t <= 0.5) continue;

    const closestX = rayOrigin.x + dx * t;
    const closestY = rayOrigin.y + dy * t;
    const closestZ = rayOrigin.z + dz * t;

    const perpDist = Math.hypot(ent.pos.x - closestX, ent.pos.y - closestY, ent.pos.z - closestZ);
    const snapThreshold = Math.max(2.6, ent.hitRadius * 1.75);

    if (perpDist <= snapThreshold && perpDist < bestPerpDist) {
      bestPerpDist = perpDist;
      bestIdx = i;
      bestZ = ent.pos.z;
    }
  }

  const clampedZ = Math.max(-7.5, Math.min(6.5, bestZ + manualOffsetZ));
  return { targetZ: clampedZ, lockedEntityIndex: bestIdx };
}


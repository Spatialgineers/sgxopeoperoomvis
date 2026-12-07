import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  canSliceEntity,
  checkBladeSegmentSphereHit,
  computeDepthLockFactor,
  computeHandGripQuaternion,
  computeSlashCutNormal,
  computeSlashScore,
  findBestTargetDepthZ,
  resolveGuildRank,
} from './slashEngine';

test('computeSlashCutNormal produces unit normal perpendicular to horizontal swipe and camera forward', () => {
  const normal = computeSlashCutNormal(
    { x: -2, y: 0, z: 0 },
    { x: 2, y: 0, z: 0 },
    { x: 0, y: 0, z: -1 }
  );
  assert.ok(Math.abs(normal.length() - 1) < 1e-5);
  // Cross product of (+X) and (-Z) is (+Y)
  assert.ok(Math.abs(normal.y - 1) < 1e-5);
});

test('computeSlashCutNormal handles zero-length swing gracefully', () => {
  const normal = computeSlashCutNormal(
    { x: 1, y: 1, z: 1 },
    { x: 1, y: 1, z: 1 },
    { x: 0, y: 0, z: -1 }
  );
  assert.equal(normal.y, 1);
});

test('checkBladeSegmentSphereHit detects intersecting and non-intersecting blade swings', () => {
  assert.equal(
    checkBladeSegmentSphereHit({ x: -3, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }, { x: 0, y: 0.5, z: 0 }, 1.5),
    true
  );
  assert.equal(
    checkBladeSegmentSphereHit({ x: -3, y: 4, z: 0 }, { x: 3, y: 4, z: 0 }, { x: 0, y: 0, z: 0 }, 1.5),
    false
  );
  // Segment stops before reaching sphere
  assert.equal(
    checkBladeSegmentSphereHit({ x: -5, y: 0, z: 0 }, { x: -3, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1.5),
    false
  );
});

test('canSliceEntity enforces category, depth limit, and cooldown', () => {
  assert.equal(
    canSliceEntity({ category: 'devil_fruit', sliceDepth: 0, lastSlicedAt: 0 }, 5.0),
    true
  );
  assert.equal(
    canSliceEntity({ category: 'devil_fruit', sliceDepth: 1, lastSlicedAt: 4.0 }, 5.0),
    true
  );
  // Already at max depth 2
  assert.equal(
    canSliceEntity({ category: 'devil_fruit', sliceDepth: 2, lastSlicedAt: 0 }, 5.0),
    false
  );
  // Cooldown active
  assert.equal(
    canSliceEntity({ category: 'sgx_pillar', sliceDepth: 0, lastSlicedAt: 4.9 }, 5.0),
    false
  );
  // Heart cube cannot be sliced
  assert.equal(
    canSliceEntity({ category: 'heart_cube', sliceDepth: 0, lastSlicedAt: 0 }, 5.0),
    false
  );
});

test('computeHandGripQuaternion aligns local +Y with wrist-to-knuckle vector', () => {
  const q = computeHandGripQuaternion(
    { x: 0, y: 0, z: 0 },
    { x: 0.5, y: 1, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: -0.5, y: 1, z: 0 }
  );
  const transformedY = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  assert.ok(transformedY.distanceTo(new THREE.Vector3(0, 1, 0)) < 1e-4);
});

test('computeSlashScore and resolveGuildRank scale combo and rank accurately', () => {
  const s1 = computeSlashScore(1, false, false);
  assert.equal(s1.nextCombo, 2);
  assert.equal(s1.callout, 'AMPUTATE');

  const s2 = computeSlashScore(3, true, true);
  assert.equal(s2.nextCombo, 4);
  assert.equal(s2.callout, 'PUNCTURE WILLE');
  assert.ok(s2.xpAward > s1.xpAward);

  assert.equal(resolveGuildRank(0).rank, 1);
  assert.equal(resolveGuildRank(5200).rank, 8);
});

test('computeDepthLockFactor and findBestTargetDepthZ provide accurate 3D depth locking', () => {
  assert.equal(computeDepthLockFactor(1.2, 1.3, 2.0), 1.0);
  assert.equal(computeDepthLockFactor(1.2, -5.0, 2.0), 0.0);
  const mid = computeDepthLockFactor(0.0, 2.2, 2.0);
  assert.ok(mid > 0 && mid < 1);

  const entities = [
    { pos: { x: 0, y: 0.7, z: 1.5 }, hitRadius: 2.0 },
    { pos: { x: -4.2, y: 1.5, z: -2.8 }, hitRadius: 2.0 },
  ];
  // Aiming toward background Highbot at (-4.2, 1.5, -2.8) from camera (0, 3.4, 21.5)
  const dirToHighbot = { x: -4.2 - 0, y: 1.5 - 3.4, z: -2.8 - 21.5 };
  const depthRes = findBestTargetDepthZ({ x: 0, y: 3.4, z: 21.5 }, dirToHighbot, entities, 0.8, 0);
  assert.equal(depthRes.lockedEntityIndex, 1);
  assert.ok(Math.abs(depthRes.targetZ - -2.8) < 1e-5);
});


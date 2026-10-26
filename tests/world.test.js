import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import {
  createWorld, openRoom, collapseRoom, toggleTarget, amputate, mes, shambles,
  tactGrab, tactMove, tactRelease, resetWorld, stepWorld, drainEvents, insideRoom, byId,
} from '../src/core/world.js';

let w;
const fruits = () => w.entities.filter((e) => e.kind === 'fruit');
const v = (x, y, z) => new THREE.Vector3(x, y, z);

beforeEach(() => { w = createWorld(); });

describe('ROOM', () => {
  it('opens around every fruit and collapses clearing targets and Takt', () => {
    expect(openRoom(w, v(-3, 0, 0)).ok).toBe(true);
    expect(w.entities.every((e) => insideRoom(w, e.pos))).toBe(true);
    toggleTarget(w, fruits()[0].id);
    collapseRoom(w);
    expect(w.room.active).toBe(false);
    expect(w.targets).toEqual([]);
    expect(drainEvents(w).map((e) => e.type)).toEqual(['room-open', 'target-on', 'room-collapse']);
  });

  it('every power is refused without a ROOM', () => {
    toggleTarget(w, fruits()[0].id);
    expect(amputate(w, v(0, 1, 0)).ok).toBe(false);
    expect(mes(w).ok).toBe(false);
    expect(shambles(w, v(0, 0, 0)).ok).toBe(false);
    expect(tactGrab(w, fruits()[0].id, v(0, 0, 0)).ok).toBe(false);
  });
});

describe('targets', () => {
  it('toggles and clears', () => {
    const [a, b] = fruits();
    toggleTarget(w, a.id); toggleTarget(w, b.id);
    expect(w.targets).toEqual([a.id, b.id]);
    toggleTarget(w, a.id);
    expect(w.targets).toEqual([b.id]);
    toggleTarget(w, null);
    expect(w.targets).toEqual([]);
  });
});

describe('AMPUTATE', () => {
  it('splits a target into two complementary pieces that drift apart', () => {
    openRoom(w);
    const target = fruits()[1];
    toggleTarget(w, target.id);
    const before = w.version;
    expect(amputate(w, v(0, 1, 0)).ok).toBe(true);
    expect(w.version).toBeGreaterThan(before);
    const pieces = fruits().filter((e) => e.fruit.id === target.fruit.id);
    expect(pieces).toHaveLength(2);
    const [n1, n2] = pieces.map((p) => p.planes[0].normal);
    expect(n1.dot(n2)).toBeCloseTo(-1);
    expect(w.targets).toHaveLength(2); // ambas mitades siguen fijadas
    for (let i = 0; i < 60; i++) stepWorld(w, 1 / 60);
    expect(pieces[0].pos.distanceTo(pieces[1].pos)).toBeGreaterThan(1);
  });

  it('caps the number of cuts per piece', () => {
    openRoom(w);
    toggleTarget(w, fruits()[0].id);
    const normals = [v(0, 1, 0), v(1, 0, 0), v(0, 0, 1), v(1, 1, 0)];
    const results = normals.map((n) => amputate(w, n).ok);
    expect(results).toEqual([true, true, true, false]);
    expect(w.entities.filter((e) => e.fruit.id === 'gomu')).toHaveLength(8);
  });
});

describe('MES', () => {
  it('extracts a beating heart and gives it back', () => {
    openRoom(w);
    const f = fruits()[0];
    toggleTarget(w, f.id);
    expect(mes(w, v(0, 0, 1)).ok).toBe(true);
    const heart = w.entities.find((e) => e.kind === 'heart');
    expect(heart.heartOf).toBe(f.id);
    expect(f.heartless).toBe(true);
    // Mes otra vez sobre el mismo target ⇒ devuelve el corazón.
    expect(mes(w).ok).toBe(true);
    expect(f.heartless).toBe(false);
    expect(w.entities.some((e) => e.kind === 'heart')).toBe(false);
  });

  it('a cut fruit still has ONE heart, shared by all its pieces', () => {
    openRoom(w);
    const f = fruits()[1];
    toggleTarget(w, f.id);
    amputate(w, v(1, 0, 0));
    expect(w.targets).toHaveLength(2);
    mes(w);
    const pieces = fruits().filter((e) => e.lineage === f.id);
    expect(w.entities.filter((e) => e.kind === 'heart')).toHaveLength(1);
    expect(pieces.every((p) => p.heartless)).toBe(true);
    // Cortar una pieza sin corazón produce otra pieza sin corazón.
    amputate(w, v(0, 1, 0));
    expect(fruits().filter((e) => e.lineage === f.id).every((p) => p.heartless)).toBe(true);
    mes(w);
    expect(w.entities.some((e) => e.kind === 'heart')).toBe(false);
    expect(fruits().filter((e) => e.lineage === f.id).some((p) => p.heartless)).toBe(false);
  });

  it('targeting the heart itself returns it to its owner', () => {
    openRoom(w);
    const f = fruits()[2];
    toggleTarget(w, f.id);
    mes(w);
    const heart = w.entities.find((e) => e.kind === 'heart');
    toggleTarget(w, null);
    toggleTarget(w, heart.id);
    mes(w);
    expect(f.heartless).toBe(false);
    expect(byId(w, heart.id)).toBeUndefined();
  });
});

describe('SHAMBLES', () => {
  it('rotates the positions of 2+ targets', () => {
    openRoom(w);
    const [a, b, c] = fruits();
    const [pa, pb, pc] = [a.pos.clone(), b.pos.clone(), c.pos.clone()];
    [a, b, c].forEach((e) => toggleTarget(w, e.id));
    expect(shambles(w).ok).toBe(true);
    expect(a.pos.equals(pb) && b.pos.equals(pc) && c.pos.equals(pa)).toBe(true);
    expect(a.teleportKey).toBe(1);
  });

  it('with one target, swaps it with your hand', () => {
    openRoom(w);
    const a = fruits()[0];
    toggleTarget(w, a.id);
    expect(shambles(w, v(1, 2, 3)).ok).toBe(true);
    expect(a.pos.toArray()).toEqual([1, 2, 3]);
  });
});

describe('TAKT', () => {
  it('drags a piece with the hand and flings it on release', () => {
    openRoom(w);
    const a = fruits()[1];
    expect(tactGrab(w, a.id, a.pos.clone()).ok).toBe(true);
    let cursor = a.pos.clone();
    for (let i = 0; i < 30; i++) {
      cursor = cursor.clone().add(v(0.1, 0, 0));
      tactMove(w, cursor, 1 / 60);
      stepWorld(w, 1 / 60);
    }
    expect(a.pos.x).toBeGreaterThan(2);
    tactRelease(w);
    expect(a.vel.x).toBeGreaterThan(0);
  });
});

describe('reset', () => {
  it('restores the three intact fruits and collapses the ROOM', () => {
    openRoom(w);
    toggleTarget(w, fruits()[0].id);
    amputate(w, v(0, 1, 0));
    mes(w);
    resetWorld(w);
    expect(w.entities).toHaveLength(3);
    expect(w.entities.every((e) => e.kind === 'fruit' && !e.planes.length && !e.heartless)).toBe(true);
    expect(w.room.active).toBe(false);
  });
});

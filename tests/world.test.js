import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import {
  createWorld, openRoom, collapseRoom, toggleTarget, amputate, mes, shambles,
  tactGrab, tactMove, tactRelease, resetWorld, stepWorld, drainEvents, insideRoom, byId,
  addPiece, removePiece, setMesa, slash, toggleKroom, scan, gammaKnife, empiezaOleada, paraOleada,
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
    expect(w.entities.filter((e) => e.fruit.id === 'op-gomu')).toHaveLength(8);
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

describe('la mesa', () => {
  const def = (id) => ({ id, name: id, color: '#fff', size: 1 });
  it('serves any piece, spreads the table and drops the oldest past six', () => {
    for (let i = 0; i < 5; i++) addPiece(w, def('a-' + i));
    expect(w.defs).toHaveLength(6);
    expect(w.entities.some((e) => e.fruit.id === 'op-gomu')).toBe(false);
    for (let i = 0; i < 240; i++) stepWorld(w, 1 / 60);
    const xs = fruits().map((e) => e.pos.x).sort((a, b) => a - b);
    expect(xs[5] - xs[0]).toBeGreaterThan(12);
    expect(Math.min(...xs.slice(1).map((x, i) => x - xs[i]))).toBeGreaterThan(2);
  });
  it('reset brings back what is on the table now, not the original', () => {
    setMesa(w, [def('a-coqui'), def('a-pava')]);
    openRoom(w); toggleTarget(w, fruits()[0].id); amputate(w, v(1, 0, 0));
    resetWorld(w);
    expect(fruits().map((e) => e.fruit.id)).toEqual(['a-coqui', 'a-pava']);
  });
  it('removing a piece takes its halves and its heart', () => {
    openRoom(w); const f = fruits()[1]; toggleTarget(w, f.id); amputate(w, v(1, 0, 0)); mes(w);
    removePiece(w, f.lineage);
    expect(w.entities).toHaveLength(2);
    expect(w.targets).toEqual([]);
  });
});

describe('tajo libre', () => {
  const vista = new THREE.Vector3(0, 0, -1);
  it('cuts only what the stroke crosses, along the stroke', () => {
    openRoom(w);
    const [izq] = fruits();
    const c = izq.pos.clone();
    expect(slash(w, c.clone().add(v(0, 3, 0)), c.clone().add(v(0, -3, 0)), vista).ok).toBe(true);
    expect(w.entities).toHaveLength(4);
    expect(Math.abs(w.entities.find((e) => e.id === izq.id).planes[0].normal.y)).toBeLessThan(0.01);
  });
  it('one long stroke cuts everything in its way', () => {
    openRoom(w);
    expect(slash(w, v(-9, 0.2, 0), v(9, 0.2, 0), vista).ok).toBe(true);
    expect(w.entities).toHaveLength(6);
  });
  it('an off-centre stroke gives an off-centre cut: both planes share the stroke line', () => {
    openRoom(w);
    const e = fruits()[1]; e.rot.identity();
    slash(w, e.pos.clone().add(v(-3, 0.7, 0)), e.pos.clone().add(v(3, 0.7, 0)), vista);
    const halves = fruits().filter((x) => x.lineage === e.lineage);
    for (const h of halves) expect(Math.abs(h.planes[0].distanceToPoint(v(0, 0.7, 0)))).toBeLessThan(1e-6);
  });
  it('misses in the air and needs a ROOM', () => {
    expect(slash(w, v(-9, 0, 0), v(9, 0, 0), vista).ok).toBe(false);
    openRoom(w);
    expect(slash(w, v(-9, 7, 0), v(9, 7, 0), vista).ok).toBe(false);
    expect(w.entities).toHaveLength(3);
  });
});

describe('poderes de la otra versión', () => {
  const vista = v(0, 0, -1);
  it('K-Room lives inside a ROOM and dies with it', () => {
    expect(toggleKroom(w).ok).toBe(false);
    openRoom(w); toggleKroom(w);
    expect(w.room.kroom).toBe(true);
    collapseRoom(w); openRoom(w);
    expect(w.room.kroom).toBe(false);
  });
  it('names the technique by what it did', () => {
    const nombre = () => drainEvents(w).find((e) => e.type === 'tajo').nombre;
    openRoom(w); slash(w, v(-9, 0.2, 0), v(9, 0.2, 0), vista); expect(nombre()).toBe('Tajo Redondo');
    resetWorld(w); openRoom(w); toggleKroom(w); slash(w, v(-9, 0.2, 0), v(9, 0.2, 0), vista); expect(nombre()).toBe('Tajo de Marea');
  });
  it('Gamma Knife burns the inside, takes the heart and leaves the outside whole', () => {
    openRoom(w); const f = fruits()[1]; toggleTarget(w, f.id); mes(w);
    expect(gammaKnife(w).ok).toBe(true);
    expect([f.quemada, f.planes.length, f.heartless]).toEqual([true, 0, false]);
    expect(w.entities.some((e) => e.kind === 'heart')).toBe(false);
    expect(mes(w).ok).toBe(false);
    expect(gammaKnife(w).ok).toBe(false);
  });
  it('Scan marks what is inside the ROOM', () => {
    expect(scan(w).ok).toBe(false);
    openRoom(w); scan(w);
    expect(fruits().every((e) => e.scanAt === w.time)).toBe(true);
  });
  it('treasure pays triple, combos pay more', () => {
    fruits().forEach((e) => { e.tesoro = false; });
    openRoom(w); toggleTarget(w, fruits()[0].id); amputate(w, v(1, 0, 0)); expect(w.recompensa).toBe(100);
    toggleTarget(w, null); const t = w.entities.find((e) => !e.planes.length); t.tesoro = true; w.combo = 0; w.comboHasta = -1;
    toggleTarget(w, t.id); amputate(w, v(1, 0, 0)); expect(w.recompensa).toBe(400);
  });
});

describe('oleada', () => {
  it('launches pieces, ends on time and gives the table back', () => {
    const antes = w.defs.map((d) => d.id);
    empiezaOleada(w, w.defs, 6);
    let max = 0, alto = -99;
    for (let i = 0; i < 5 * 60; i++) { stepWorld(w, 1 / 60); max = Math.max(max, w.entities.length); alto = Math.max(alto, ...w.entities.map((e) => e.pos.y)); }
    expect(max).toBeGreaterThan(2);
    expect(alto).toBeGreaterThan(-2); expect(alto).toBeLessThan(6);
    for (let i = 0; i < 2 * 60; i++) stepWorld(w, 1 / 60);
    expect(w.oleada).toBe(null);
    expect(w.entities.map((e) => e.fruit.id)).toEqual(antes);
    expect(drainEvents(w).some((e) => e.type === 'oleada-fin')).toBe(true);
  });
  it('closing the ROOM or stopping it never loses the table', () => {
    empiezaOleada(w, w.defs, 6); for (let i = 0; i < 120; i++) stepWorld(w, 1 / 60);
    collapseRoom(w); expect(w.entities).toHaveLength(3); expect(w.oleada).toBe(null);
    empiezaOleada(w, w.defs, 6); addPiece(w, { id: 'x', name: 'x', color: '#fff', size: 1 }); expect(w.defs).toHaveLength(4);
    empiezaOleada(w, w.defs, 6); paraOleada(w); expect(w.entities).toHaveLength(4);
  });
});

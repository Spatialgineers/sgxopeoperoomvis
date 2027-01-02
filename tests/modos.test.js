import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MAX_PEDAZOS } from '../src/config.js';
import { MODOS } from '../src/core/modos.js';
import { calambre, cantazo, createWorld, cruza, drainEvents, levanta, openRoom, ponModo, rebana, resetWorld, stepWorld, toggleTarget } from '../src/core/world.js';
import * as M from '../src/core/poderes.js';
import { sinLuces } from '../src/scene/toon.js';
import { cerrada } from '../src/piezas/cerrada.js';

const defs = [1, 2, 3].map((i) => ({ id: `x${i}`, name: `Pieza ${i}`, color: '#fff', size: 1.6 })), v = (...a) => new THREE.Vector3(...a), VISTA = v(0, 0, -1);
let w; const P = () => w.entities.filter((e) => e.kind === 'fruit'), corre = (s) => { for (let i = 0; i < s * 60; i++) stepWorld(w, 1 / 60); }, tipos = () => drainEvents(w).map((e) => e.type);
const sano = () => w.entities.every((e) => [...e.pos.toArray(), ...e.vel.toArray()].every(Number.isFinite));
beforeEach(() => { w = M.conPoderes(createWorld(defs)); });

describe('ataques del Remolino', () => {
  it('Rebanada makes four slabs that share the piece without overlapping', () => {
    openRoom(w); toggleTarget(w, P()[0].id); const l = P()[0].lineage; rebana(w, v(1, 0, 0));
    const L = P().filter((e) => e.lineage === l); expect(L.map((e) => e.planes.length)).toEqual([1, 2, 2, 1]);
    // cada punto de la pieza cae en una sola lasca
    for (const x of [-1.2, -0.4, 0.3, 1.1]) expect(L.filter((e) => e.planes.every((p) => p.distanceToPoint(v(x, 0.2, 0)) >= 0))).toHaveLength(1);
  });
  it('Cruz leaves quarters, Calambre and Levante need the Remolino', () => {
    expect(calambre(w).ok).toBe(false); expect(levanta(w).ok).toBe(false);
    openRoom(w); toggleTarget(w, P()[1].id); const l = P()[1].lineage; cruza(w, v(1, 0, 0), v(0, 1, 0)); expect(P().filter((e) => e.lineage === l)).toHaveLength(4);
  });
});
describe('Goma', () => {
  it('a hit piece flies off and comes back to its place', () => {
    ponModo(w, 'goma'); const e = P()[0]; cantazo(w, e.id, v(0, 0, -1)); corre(0.2); expect(e.pos.distanceTo(e.home)).toBeGreaterThan(0.5); corre(4); expect(e.pos.distanceTo(e.home)).toBeLessThan(0.2);
  });
});
describe('Hilo', () => {
  it('ties, holds still, and tightening cuts it up', () => {
    const e = P()[0]; M.enreda(w, e.id); const p = e.pos.clone(); e.vel.set(9, 9, 0); corre(0.5); expect(e.pos.distanceTo(p)).toBeLessThan(0.01);
    M.aprieta(w); expect(P().length).toBeGreaterThan(5); expect(P().some((x) => x.enredo)).toBe(false);
  });
  it('a puppet follows the hand', () => { M.trasmallo(w); M.titere(w); w.mano.set(4, 5, 0); corre(3); const c = P().reduce((s, e) => s + e.pos.x, 0) / 3; expect(c).toBeGreaterThan(3); });
});
describe('Candela', () => {
  it('spreads to neighbours, ends in charcoal, and rain puts it out', () => {
    const [a, b] = P(); a.pos.set(0, 0, 0); a.home.set(0, 0, 0); b.pos.set(3, 0, 0); b.home.set(3, 0, 0); P()[2].pos.set(40, 0, 0); P()[2].home.set(40, 0, 0); a.goto = b.goto = P()[2].goto = null;
    M.prende(w, a); corre(3); expect(!!b.fuego).toBe(true); expect(!!P()[2].fuego).toBe(false); M.apaga(w); expect(P().some((e) => e.fuego)).toBe(false); const k = a.carbon; corre(1); expect(a.carbon).toBe(k); M.prende(w, a); corre(8); expect(a.carbon).toBe(1); expect(a.fuego).toBe(null);
  });
  it('fire burns the thread and melts the ice', () => { const e = P()[0]; M.enreda(w, e.id); M.prende(w, e); expect(e.enredo).toBe(null); const f = P()[1]; toggleTarget(w, f.id); M.escarcha(w); M.prende(w, f); expect(f.hielo).toBe(null); expect(f.fuego).toBeFalsy(); });
});
describe('Trinca y Honda', () => {
  it('one stroke passes three blades', () => { const e = P()[0], n = P().length; M.trinca(w, e.pos.clone().add(v(-4, 0, 0)), e.pos.clone().add(v(4, 0, 0)), VISTA); expect(P().length).toBeGreaterThanOrEqual(n + 5); });
  it('a shot lands where it is aimed, and pique sets fire', () => { const e = P()[0], a = v(0, -4, 12); M.tira(w, a, M.punteria(a, e.pos), 'pique'); corre(1.2); expect(w.tiros).toHaveLength(0); expect(tipos()).toContain('explota'); expect(!!e.fuego).toBe(true); });
  it('a miss explodes on the floor instead of flying forever', () => { M.tira(w, v(30, 0, 0), v(2, 2, 0)); corre(4); expect(w.tiros).toHaveLength(0); });
});
describe('Temporal', () => {
  it('ice holds, and the next blow shatters it', () => { const e = P()[0]; toggleTarget(w, e.id); M.escarcha(w); corre(0.6); M.truenazo(w, e.id); expect(P().length).toBeGreaterThan(6); expect(tipos()).toContain('quiebre'); });
  it('the hurricane lets them go home', () => { M.huracan(w); corre(1); expect(P().every((e) => e.orbita)).toBe(true); corre(9); expect(P().every((e) => !e.orbita && e.pos.distanceTo(e.home) < 0.3)).toBe(true); });
});
describe('todo junto', () => {
  it('no combination breaks the numbers or the piece limit', () => {
    let s = 7; const az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, A = ['trasmallo', 'titere', 'aprieta', 'llamarada', 'columna', 'apaga', 'molino', 'ciclon', 'escarcha', 'temblor', 'huracan'];
    for (let i = 0; i < 260; i++) { const f = A[Math.floor(az() * A.length)]; M[f](w); const e = P()[Math.floor(az() * P().length)]; if (e) { if (az() < 0.3) M.truenazo(w, e.id); if (az() < 0.3) M.tira(w, v(0, 0, 10), M.punteria(v(0, 0, 10), e.pos)); if (az() < 0.3) cantazo(w, e.id, VISTA); } corre(0.15); expect(sano(), f).toBe(true); expect(P().length).toBeLessThanOrEqual(MAX_PEDAZOS); if (i % 60 === 59) resetWorld(w); }
  });
  it('every attack and body gesture of every mode points to something real', () => { for (const [k, m] of Object.entries(MODOS)) { expect(m.ataques.length, k).toBeGreaterThan(2); expect(Object.keys(m.cuerpo).sort(), k).toEqual(['duro', 'esquiva', 'gancho', 'pega', 'poder', 'salta']); expect(new Set(m.ataques.map((a) => a[2])).size, k).toBe(m.ataques.length); } });
});

describe('modelos que trae la gente', () => {
  it('lights and cameras inside a model never reach the scene', () => {
    const g = new THREE.Group(), b = new THREE.Group(), m = new THREE.Mesh(); b.add(new THREE.DirectionalLight('#fff', 4), m); g.add(b, new THREE.PointLight(), new THREE.PerspectiveCamera()); sinLuces(g);
    const queda = []; g.traverse((o) => queda.push(o.type)); expect(queda).toEqual(['Group', 'Group', 'Mesh']);
  });
  it('a closed mesh gets its filling when cut, whatever its material says; cloth does not', () => {
    expect([new THREE.SphereGeometry(1, 24, 16), new THREE.BoxGeometry(), new THREE.PlaneGeometry(2, 2, 8, 8), new THREE.CylinderGeometry(1, 1, 2, 24, 4, true)].map(cerrada)).toEqual([true, true, false, false]);
  });
});

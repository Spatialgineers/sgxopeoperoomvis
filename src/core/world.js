// ==========================================
// MUNDO + PODERES DE LA OPE OPE NO MI
// Estado mutable a 60fps fuera de React. React solo se entera cuando cambia
// la lista de entidades (world.version) o el HUD (subscribe).
// ==========================================
import * as THREE from 'three';
import { FRUITS, ROOM, MAX_CUTS_PER_PIECE } from '../config.js';

let nextId = 1;
const uid = (prefix) => `${prefix}-${nextId++}`;

function makeFruit(def) {
  const home = new THREE.Vector3(...def.home);
  const id = uid(def.id);
  return {
    id,
    lineage: id, // los pedazos cortados heredan el linaje (y comparten corazón)
    kind: 'fruit',
    fruit: def,
    color: def.color,
    size: def.size,
    pos: home.clone(),
    home,
    rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * Math.PI * 2, 0)),
    vel: new THREE.Vector3(),
    spin: 0.12 + Math.random() * 0.08,
    planes: [], // planos de corte en espacio LOCAL (se conserva el lado positivo)
    heartless: false,
    teleportKey: 0,
    bornAt: 0,
  };
}

export function createWorld() {
  const world = {
    version: 0, // cambia ⇒ React vuelve a montar entidades
    entities: [],
    targets: [],
    room: {
      active: false,
      center: new THREE.Vector3(...ROOM.center),
      origin: new THREE.Vector3(), // de dónde nace la animación (la mano)
      radius: ROOM.minRadius,
      openedAt: -Infinity,
      closedAt: -Infinity,
    },
    tact: null, // { id, offset }
    hoverId: null,
    time: 0,
    listeners: new Set(),
    events: [], // cola de efectos/sonidos/textos para el frame actual
  };
  world.entities = FRUITS.map(makeFruit);
  return world;
}

// ---------- utilidades ----------
export const byId = (world, id) => world.entities.find((e) => e.id === id);
const emit = (world, type, data = {}) => world.events.push({ type, t: world.time, ...data });
const bump = (world) => { world.version++; };

export function insideRoom(world, pos) {
  return world.room.active && pos.distanceTo(world.room.center) <= world.room.radius;
}

function liveTargets(world) {
  world.targets = world.targets.filter((id) => byId(world, id));
  return world.targets.map((id) => byId(world, id));
}

function inRoomTargets(world) {
  const all = liveTargets(world);
  const inside = all.filter((e) => insideRoom(world, e.pos));
  return { all, inside, outside: all.length - inside.length };
}

function fail(world, log) {
  emit(world, 'denied', { log });
  return { ok: false, log };
}

// ---------- ROOM ----------
export function openRoom(world, fromPos) {
  if (world.room.active) return { ok: false };
  const r = world.room;
  r.active = true;
  r.openedAt = world.time;
  r.origin.copy(fromPos ?? r.center);
  const far = Math.max(...world.entities.map((e) => e.pos.distanceTo(r.center) + e.size));
  r.radius = THREE.MathUtils.clamp(far + ROOM.padding, ROOM.minRadius, ROOM.maxRadius);
  emit(world, 'room-open', { pos: r.origin.clone() });
  return { ok: true, log: 'ROOM: dominio expandido' };
}

export function collapseRoom(world) {
  if (!world.room.active) return { ok: false };
  world.room.active = false;
  world.room.closedAt = world.time;
  world.targets = [];
  world.tact = null;
  emit(world, 'room-collapse');
  return { ok: true, log: 'ROOM: colapsado' };
}

// ---------- TARGETS ----------
export function toggleTarget(world, id) {
  if (!id) {
    if (!world.targets.length) return { ok: false };
    world.targets = [];
    emit(world, 'target-clear');
    return { ok: true, log: 'Targets liberados' };
  }
  const e = byId(world, id);
  if (!e) return { ok: false };
  if (world.targets.includes(id)) {
    world.targets = world.targets.filter((t) => t !== id);
    emit(world, 'target-off', { id, pos: e.pos.clone() });
    return { ok: true, log: `Target liberado: ${label(e)}` };
  }
  world.targets.push(id);
  emit(world, 'target-on', { id, pos: e.pos.clone() });
  return { ok: true, log: `Target fijado: ${label(e)}` };
}

export const label = (e) => (e.kind === 'heart' ? `Corazón (${e.fruit.name})` : e.fruit.name);

// ---------- AMPUTATE ----------
/** Corta cada target con un plano que pasa por su centro. `normal` en espacio mundo. */
export function amputate(world, normal) {
  if (!world.room.active) return fail(world, 'Amputate necesita un ROOM activo');
  const { inside, outside } = inRoomTargets(world);
  const cuttable = inside.filter((e) => e.kind === 'fruit' && e.planes.length < MAX_CUTS_PER_PIECE);
  if (!cuttable.length) {
    return fail(world, outside ? 'Los targets están fuera del ROOM' : inside.length ? 'No queda nada que cortar' : 'Fija un target primero');
  }

  const n = normal.clone().normalize();
  for (const e of cuttable) {
    const local = n.clone().applyQuaternion(e.rot.clone().invert()).normalize();
    const half = {
      ...e,
      id: uid(e.fruit.id),
      pos: e.pos.clone(),
      home: e.home.clone(),
      rot: e.rot.clone(),
      vel: e.vel.clone(),
      planes: [...e.planes.map((p) => p.clone()), new THREE.Plane(local.clone().negate(), 0)],
      teleportKey: 0,
      bornAt: world.time,
    };
    e.planes = [...e.planes, new THREE.Plane(local, 0)];
    const push = 2.4 * e.size;
    e.vel.addScaledVector(n, push);
    half.vel.addScaledVector(n, -push);
    world.entities.push(half);
    if (world.targets.includes(e.id)) world.targets.push(half.id);
    emit(world, 'cut', { pos: e.pos.clone(), normal: n.clone(), size: e.size, color: e.color });
  }
  bump(world);
  return { ok: true, log: `AMPUTATE: ${cuttable.length} corte${cuttable.length > 1 ? 's' : ''} limpio${cuttable.length > 1 ? 's' : ''}` };
}

// ---------- MES ----------
// Un corazón por fruta: todos los pedazos de una fruta comparten `lineage`
// y quedan sin corazón (fantasma) mientras éste esté fuera.
const piecesOf = (world, lineage) => world.entities.filter((x) => x.kind === 'fruit' && x.lineage === lineage);
const heartOf = (world, lineage) => world.entities.find((x) => x.kind === 'heart' && x.heartOf === lineage);

/** Extrae el corazón de cada fruta fijada, o lo devuelve si ya está fuera. */
export function mes(world, towardViewer) {
  if (!world.room.active) return fail(world, 'Mes necesita un ROOM activo');
  const { inside, outside } = inRoomTargets(world);
  if (!inside.length) return fail(world, outside ? 'Los targets están fuera del ROOM' : 'Fija un target primero');

  // Una entrada por fruta: el pedazo fijado (o null si lo fijado es el corazón mismo).
  const lineages = new Map();
  for (const e of inside) {
    const lin = e.kind === 'heart' ? e.heartOf : e.lineage;
    if (!lineages.has(lin) || (e.kind === 'fruit' && !lineages.get(lin))) lineages.set(lin, e.kind === 'fruit' ? e : null);
  }

  let extracted = 0, returned = 0;
  const toward = (towardViewer ?? new THREE.Vector3(0, 0, 1)).clone().normalize();
  for (const [lin, piece] of lineages) {
    const pieces = piecesOf(world, lin);
    const out = heartOf(world, lin);
    if (out) {
      const home = piece ?? pieces[0];
      emit(world, 'heart-return', { from: out.pos.clone(), pos: (home ?? out).pos.clone(), color: out.color });
      world.entities = world.entities.filter((x) => x !== out);
      world.targets = world.targets.filter((id) => id !== out.id);
      pieces.forEach((p) => { p.heartless = false; });
      returned++;
    } else if (piece) {
      world.entities.push({
        id: uid('heart'),
        kind: 'heart',
        fruit: piece.fruit,
        color: piece.color,
        size: 0.75,
        pos: piece.pos.clone(),
        home: piece.home.clone(),
        rot: new THREE.Quaternion(),
        vel: toward.clone().multiplyScalar(7).add(new THREE.Vector3(0, 2, 0)),
        spin: 0.6,
        planes: [],
        heartless: false,
        heartOf: lin,
        teleportKey: 0,
        bornAt: world.time,
      });
      pieces.forEach((p) => { p.heartless = true; });
      emit(world, 'mes', { pos: piece.pos.clone(), color: piece.color });
      extracted++;
    }
  }
  if (!extracted && !returned) return fail(world, 'Nada que extraer');
  bump(world);
  if (extracted && returned) return { ok: true, log: `MES: ${extracted} extraído(s), ${returned} devuelto(s)` };
  return { ok: true, log: extracted ? `MES: ${extracted === 1 ? 'corazón extraído' : `${extracted} corazones extraídos`}` : 'MES: corazón devuelto' };
}

// ---------- SHAMBLES ----------
/**
 * 2+ targets: rotan posiciones. 1 target: cambia de lugar con `anchor` (tu mano).
 */
export function shambles(world, anchor) {
  if (!world.room.active) return fail(world, 'Shambles necesita un ROOM activo');
  const { inside, outside } = inRoomTargets(world);
  if (!inside.length) return fail(world, outside ? 'Los targets están fuera del ROOM' : 'Fija 1 o más targets primero');

  const before = inside.map((e) => e.pos.clone());
  if (inside.length === 1) {
    if (!anchor) return fail(world, 'Shambles con 1 target necesita tu otra mano en pantalla');
    inside[0].pos.copy(anchor);
  } else {
    inside.forEach((e, i) => e.pos.copy(before[(i + 1) % before.length]));
  }
  for (const e of inside) {
    e.vel.set(0, 0, 0);
    e.teleportKey++;
  }
  if (world.tact && inside.some((e) => e.id === world.tact.id)) world.tact = null;
  emit(world, 'shambles', { from: before, to: inside.map((e) => e.pos.clone()), colors: inside.map((e) => e.color) });
  return { ok: true, log: inside.length === 1 ? 'SHAMBLES: intercambio con tu mano' : `SHAMBLES: ${inside.length} posiciones intercambiadas` };
}

// ---------- TAKT (telequinesis) ----------
export function tactGrab(world, id, cursor) {
  if (!world.room.active) return fail(world, 'Takt necesita un ROOM activo');
  const e = byId(world, id);
  if (!e) return { ok: false };
  if (!insideRoom(world, e.pos)) return fail(world, `${label(e)} está fuera del ROOM`);
  world.tact = { id, offset: e.pos.clone().sub(cursor), last: cursor.clone(), vel: new THREE.Vector3() };
  emit(world, 'tact-grab', { id, pos: e.pos.clone() });
  return { ok: true, log: `TAKT: ${label(e)}` };
}

export function tactMove(world, cursor, dt) {
  const t = world.tact;
  if (!t) return;
  const e = byId(world, t.id);
  if (!e) { world.tact = null; return; }
  if (dt > 0) {
    const v = cursor.clone().sub(t.last).divideScalar(dt);
    t.vel.lerp(v, 0.35);
  }
  t.last.copy(cursor);
  t.offset.multiplyScalar(Math.exp(-dt * 2.5)); // el objeto "viaja" suavemente a la mano
  t.target = cursor.clone().add(t.offset);
}

export function tactRelease(world) {
  const t = world.tact;
  if (!t) return;
  const e = byId(world, t.id);
  if (e) e.vel.copy(t.vel).multiplyScalar(0.6).clampLength(0, 25); // lanzamiento
  world.tact = null;
  emit(world, 'tact-release');
}

// ---------- RESET ----------
export function resetWorld(world) {
  const fresh = createWorld();
  world.entities = fresh.entities;
  world.targets = [];
  world.tact = null;
  world.hoverId = null;
  if (world.room.active) collapseRoom(world);
  emit(world, 'reset');
  bump(world);
  return { ok: true, log: 'Mesa restaurada' };
}

// ---------- FÍSICA ----------
const FLOOR_Y = -5;
const tmp = new THREE.Vector3();
const spinQ = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

export function stepWorld(world, dt) {
  world.time += dt;
  const room = world.room;
  for (const e of world.entities) {
    const held = world.tact?.id === e.id;
    if (held && world.tact.target) {
      // Resorte críticamente amortiguado hacia la mano.
      e.pos.lerp(world.tact.target, 1 - Math.exp(-dt * 18));
      e.vel.set(0, 0, 0);
    } else {
      e.pos.addScaledVector(e.vel, dt);
      e.vel.multiplyScalar(Math.exp(-dt * (e.kind === 'heart' ? 3.5 : 4)));
      // Dentro del ROOM las cosas rebotan en la pared del dominio.
      if (room.active && e.vel.lengthSq() > 0.01) {
        tmp.copy(e.pos).sub(room.center);
        const limit = room.radius - e.size;
        if (tmp.length() > limit) {
          tmp.normalize();
          e.pos.copy(room.center).addScaledVector(tmp, limit);
          const vn = e.vel.dot(tmp);
          if (vn > 0) e.vel.addScaledVector(tmp, -1.8 * vn);
        }
      }
      if (e.pos.y - e.size < FLOOR_Y) {
        e.pos.y = FLOOR_Y + e.size;
        if (e.vel.y < 0) e.vel.y *= -0.5;
      }
    }
    spinQ.setFromAxisAngle(UP, e.spin * dt);
    e.rot.premultiply(spinQ);
  }
}

/** Consume la cola de eventos del frame. */
export function drainEvents(world) {
  const ev = world.events;
  world.events = [];
  return ev;
}

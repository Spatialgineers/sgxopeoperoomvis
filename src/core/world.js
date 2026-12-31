// ==========================================
// MUNDO + PODERES DE LA OPE OPE NO MI
// Estado mutable a 60fps fuera de React. React solo se entera cuando cambia
// la lista de entidades (world.version) o el HUD (subscribe).
// ==========================================
import * as THREE from 'three';
import { FRUITS, ROOM, MAX_CUTS_PER_PIECE, MAX_MESA, MAX_PEDAZOS } from '../config.js';

let nextId = 1;
const uid = (prefix) => `${prefix}-${nextId++}`;

function makeFruit(def) {
  const home = new THREE.Vector3(...(def.home ?? [0, 0, 0]));
  const id = uid(def.id);
  return {
    id,
    lineage: id, // los pedazos cortados heredan el linaje (y comparten corazón)
    kind: 'fruit', // cualquier pieza que se puede cortar: fruta, careta, casa o póster
    fruit: def,
    color: def.color,
    size: def.size,
    pos: home.clone(),
    home,
    goto: null, // a dónde viaja sola (al entrar o al reacomodar la mesa)
    rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (Math.random() - 0.5) * 0.7, 0)),
    vel: new THREE.Vector3(),
    spin: 0.12 + Math.random() * 0.08,
    planes: [], // planos de corte en espacio LOCAL (se conserva el lado positivo)
    heartless: false,
    teleportKey: 0,
    bornAt: 0,
  };
}

export function createWorld(defs = FRUITS) {
  const world = {
    version: 0, // cambia ⇒ React vuelve a montar entidades
    defs: [...defs], // lo que hay en la mesa; Restaurar vuelve a esto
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
    tact: null, // { id, offset, via }
    hoverId: null,
    time: 0,
    events: [], // cola de efectos/sonidos/textos para el frame actual
  };
  world.entities = world.defs.map(makeFruit);
  acomoda(world, true);
  return world;
}

// ---------- LA MESA ----------
const raices = (world) => [...new Set(world.entities.filter((e) => e.kind === 'fruit').map((e) => e.lineage))];

/** Reparte las piezas enteras en la mesa. Lo cortado se queda donde está. */
function acomoda(world, yaMismo = false) {
  const R = raices(world), n = R.length;
  const paso = n > 1 ? Math.min(5.4, 13.6 / (n - 1)) : 0;
  const talla = n <= 3 ? 2.4 : n <= 5 ? 2 : 1.75;
  R.forEach((lin, i) => {
    const P = world.entities.filter((e) => e.lineage === lin && e.kind === 'fruit');
    if (P.length !== 1 || P[0].planes.length) return;
    const e = P[0], x = (i - (n - 1) / 2) * paso;
    e.home.set(x, (n > 3 ? (i % 2 ? 1.9 : -0.9) : 0.2), 0);
    e.size = talla * (e.fruit.escala ?? 1);
    if (yaMismo) e.pos.copy(e.home);
    else e.goto = e.home.clone();
  });
}

/** Invita una pieza a la mesa: cae del cielo. Si no cabe, sale la más vieja. */
export function addPiece(world, def) {
  const R = raices(world);
  if (R.length >= MAX_MESA) quitaLinaje(world, R[0]);
  const e = makeFruit(def);
  e.bornAt = world.time;
  world.defs.push(def);
  world.entities.push(e);
  acomoda(world);
  e.pos.copy(e.home).add(new THREE.Vector3(0, 11, 0));
  emit(world, 'llega', { pos: e.home.clone(), color: e.color });
  bump(world);
  return { ok: true, id: e.id, log: `${def.name}: servido en la mesa` };
}

function quitaLinaje(world, lin) {
  const e = world.entities.find((x) => x.lineage === lin);
  const i = e ? world.defs.indexOf(e.fruit) : -1;
  if (i >= 0) world.defs.splice(i, 1);
  if (world.tact && byId(world, world.tact.id)?.lineage === lin) world.tact = null;
  world.entities = world.entities.filter((x) => x.lineage !== lin && x.heartOf !== lin);
  world.targets = world.targets.filter((id) => byId(world, id));
}

export function removePiece(world, lin) {
  quitaLinaje(world, lin);
  acomoda(world);
  bump(world);
  return { ok: true, log: 'Fuera de la mesa' };
}

/** Cambia la mesa completa. El ROOM se queda como esté. */
export function setMesa(world, defs) {
  world.defs = defs.slice(0, MAX_MESA);
  world.targets = [];
  world.tact = null;
  world.hoverId = null;
  world.entities = world.defs.map(makeFruit);
  acomoda(world, true);
  world.entities.forEach((e, i) => {
    e.goto = e.home.clone();
    e.pos.y += 10 + i * 1.6;
    e.bornAt = world.time;
  });
  emit(world, 'mesa');
  bump(world);
  return { ok: true, log: 'Mesa servida' };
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
  return { ok: true, log: 'ROOM abierto: aquí mandas tú' };
}

export function collapseRoom(world) {
  if (!world.room.active) return { ok: false };
  world.room.active = false;
  world.room.closedAt = world.time;
  world.targets = [];
  world.tact = null;
  emit(world, 'room-collapse');
  return { ok: true, log: 'ROOM cerrado' };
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
/**
 * Parte cada pieza con un plano de normal `n` (mundo). Sin `punto`, pasa por el centro de la pieza;
 * con él, pasa justo por donde fue el tajo.
 */
function corta(world, piezas, normal, punto) {
  const n = normal.clone().normalize();
  for (const e of piezas) {
    const local = n.clone().applyQuaternion(e.rot.clone().invert()).normalize();
    const d = punto ? n.dot(tmpC.copy(punto).sub(e.pos)) : 0; // del centro de la pieza al tajo
    const half = {
      ...e,
      id: uid(e.fruit.id),
      pos: e.pos.clone(),
      home: e.home.clone(),
      goto: null,
      rot: e.rot.clone(),
      vel: e.vel.clone(),
      planes: [...e.planes.map((p) => p.clone()), new THREE.Plane(local.clone().negate(), d)],
      teleportKey: 0,
      bornAt: world.time,
    };
    e.goto = null;
    e.planes = [...e.planes, new THREE.Plane(local, -d)];
    const push = 2.4 * e.size;
    e.vel.addScaledVector(n, push);
    half.vel.addScaledVector(n, -push);
    world.entities.push(half);
    if (world.targets.includes(e.id)) world.targets.push(half.id);
    emit(world, 'cut', { pos: e.pos.clone().addScaledVector(n, d), normal: n.clone(), size: e.size, color: e.color, def: e.fruit, cortes: e.planes.length });
  }
  emit(world, 'tajo', { pos: piezas[0].pos.clone(), normal: n.clone(), size: Math.max(...piezas.map((e) => e.size)) });
  bump(world);
  const k = piezas.length;
  return { ok: true, log: k > 1 ? `Amputate: ${k} cortes de un tajo` : `Amputate: ${label(piezas[0])}, corte limpio` };
}
const tmpC = new THREE.Vector3();
const seCorta = (e) => e.kind === 'fruit' && e.planes.length < MAX_CUTS_PER_PIECE;
const lleno = (world, k) => world.entities.length + k > MAX_PEDAZOS;

/** Corta cada target por el centro. `normal` en espacio mundo. */
export function amputate(world, normal) {
  if (!world.room.active) return fail(world, 'Amputate necesita un ROOM abierto');
  const { inside, outside } = inRoomTargets(world);
  const P = inside.filter(seCorta);
  if (!P.length) {
    return fail(world, outside ? 'Los targets están fuera del ROOM' : inside.length ? 'Eso ya está hecho picadillo' : 'Fija un target primero');
  }
  if (lleno(world, P.length)) return fail(world, 'La mesa está llena de pedazos: restaura');
  return corta(world, P, normal);
}

/** Un tajo libre de `a` a `b` (mundo): corta todo lo que cruza, sin fijar targets. `vista`: hacia dónde mira la cámara. */
export function slash(world, a, b, vista) {
  if (!world.room.active) return { ok: false };
  const ab = b.clone().sub(a), largo = ab.length();
  if (largo < 0.8) return { ok: false };
  const dir = ab.divideScalar(largo);
  const P = world.entities.filter((e) => {
    if (!seCorta(e) || !insideRoom(world, e.pos)) return false;
    const t = THREE.MathUtils.clamp(tmpC.copy(e.pos).sub(a).dot(dir), 0, largo);
    // distancia al trazo vista desde la cámara: la profundidad no cuenta
    tmpC.copy(a).addScaledVector(dir, t).sub(e.pos);
    tmpC.addScaledVector(vista, -tmpC.dot(vista));
    return tmpC.length() < e.size * 0.8;
  });
  const normal = new THREE.Vector3().crossVectors(dir, vista).normalize();
  if (!P.length) {
    emit(world, 'tajo', { pos: a.clone().lerp(b, 0.5), normal, size: largo / 4 });
    return { ok: false, log: 'Al aire: pasa el tajo por encima de una pieza' };
  }
  if (lleno(world, P.length)) return fail(world, 'La mesa está llena de pedazos: restaura');
  return corta(world, P, normal, a);
}

// ---------- MES ----------
// Un corazón por fruta: todos los pedazos de una fruta comparten `lineage`
// y quedan sin corazón (fantasma) mientras éste esté fuera.
const piecesOf = (world, lineage) => world.entities.filter((x) => x.kind === 'fruit' && x.lineage === lineage);
const heartOf = (world, lineage) => world.entities.find((x) => x.kind === 'heart' && x.heartOf === lineage);

/** Extrae el corazón de cada fruta fijada, o lo devuelve si ya está fuera. */
export function mes(world, towardViewer) {
  if (!world.room.active) return fail(world, 'Mes necesita un ROOM abierto');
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
  if (!world.room.active) return fail(world, 'Shambles necesita un ROOM abierto');
  const { inside, outside } = inRoomTargets(world);
  if (!inside.length) return fail(world, outside ? 'Los targets están fuera del ROOM' : 'Fija 1 o más targets primero');

  const before = inside.map((e) => e.pos.clone());
  if (inside.length === 1) {
    if (!anchor) return fail(world, 'Con un solo target, enseña la mano derecha');
    inside[0].pos.copy(anchor);
  } else {
    inside.forEach((e, i) => e.pos.copy(before[(i + 1) % before.length]));
  }
  for (const e of inside) {
    e.vel.set(0, 0, 0);
    e.goto = null;
    e.teleportKey++;
  }
  if (world.tact && inside.some((e) => e.id === world.tact.id)) world.tact = null;
  emit(world, 'shambles', { from: before, to: inside.map((e) => e.pos.clone()), colors: inside.map((e) => e.color) });
  return { ok: true, log: inside.length === 1 ? 'SHAMBLES: intercambio con tu mano' : `SHAMBLES: ${inside.length} posiciones intercambiadas` };
}

// ---------- TAKT (telequinesis) ----------
export function tactGrab(world, id, cursor, via = 'mano') {
  if (!world.room.active) return fail(world, 'Takt necesita un ROOM abierto');
  const e = byId(world, id);
  if (!e) return { ok: false };
  if (!insideRoom(world, e.pos)) return fail(world, `${label(e)} está fuera del ROOM`);
  e.goto = null;
  world.tact = { id, via, offset: e.pos.clone().sub(cursor), last: cursor.clone(), vel: new THREE.Vector3() };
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
  if (world.room.active) collapseRoom(world);
  world.entities = world.defs.map(makeFruit);
  world.targets = [];
  world.tact = null;
  world.hoverId = null;
  acomoda(world, true);
  emit(world, 'reset');
  bump(world);
  return { ok: true, log: 'Mesa restaurada: aquí no ha pasado nada' };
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
    } else if (e.goto) {
      e.pos.lerp(e.goto, 1 - Math.exp(-dt * 4.5));
      if (e.pos.distanceToSquared(e.goto) < 0.0004) e.goto = null;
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

// ==========================================
// MUNDO + PODERES DE LA OPE OPE NO MI
// Estado mutable a 60fps fuera de React. React solo se entera cuando cambia
// la lista de entidades (world.version) o el HUD (subscribe).
// ==========================================
import * as THREE from 'three';
import { MODOS } from './modos.js';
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
    quemada: false, // Brasa: por fuera intacta, por dentro ya no hay nada
    gammaAt: -Infinity,
    scanAt: -Infinity,
    tesoro: Math.random() < 0.28, // solo Catalejo lo enseña; cortarla paga triple
    golpe: null, // Modo Goma: { t, dir, fuerza } del último cantazo
    golpes: 0,
    calambreAt: -Infinity,
    alzada: false,
    vuelo: false, // las de la oleada vuelan y caen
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
      kroom: false, // el despertar: el Room se pega a la hoja
      center: new THREE.Vector3(...ROOM.center),
      origin: new THREE.Vector3(), // de dónde nace la animación (la mano)
      radius: ROOM.minRadius,
      openedAt: -Infinity,
      closedAt: -Infinity,
    },
    tact: null, // { id, offset, via }
    hoverId: null,
    time: 0,
    modo: 'corta', // uno de src/core/modos.js
    pasos: [], // lo que los modos hacen en cada cuadro (src/core/poderes.js)
    tiros: [], // lo que va por el aire: bombas, cohetes, pique
    mano: new THREE.Vector3(), // dónde apunta la mano o el ratón
    angulo: null, // grados del corte de los botones; null: va rotando
    fondo: null, // profundidad de la hoja; null: corta a cualquier profundidad
    recompensa: 0, // doblones: lo que ofrecen por tu cabeza. Es del juego; el XP del SGX Pass va aparte
    combo: 0,
    comboHasta: 0,
    oleada: null, // { hasta, proxima, defs, puntos, antes }
    events: [], // cola de efectos/sonidos/textos para el frame actual
  };
  world.entities = world.defs.map(makeFruit);
  acomoda(world, true);
  return world;
}

// ---------- LA MESA ----------
const raices = (world) => [...new Set(world.entities.filter((e) => e.kind === 'fruit' && !e.vuelo).map((e) => e.lineage))];

/** Reparte las piezas enteras en la mesa. Lo cortado se queda donde está. */
function acomoda(world, yaMismo = false) {
  const R = raices(world), n = R.length;
  const paso = n > 1 ? Math.min(5.4, 13.6 / (n - 1)) : 0;
  const talla = n <= 3 ? 2.4 : n <= 5 ? 2 : 1.75;
  R.forEach((lin, i) => {
    const P = world.entities.filter((e) => e.lineage === lin && e.kind === 'fruit');
    if (P.length !== 1 || P[0].planes.length || P[0].vuelo) return;
    const e = P[0], x = (i - (n - 1) / 2) * paso;
    e.home.set(x, (n > 3 ? (i % 2 ? 1.9 : -0.9) : 0.2), 0);
    e.size = talla * (e.fruit.escala ?? 1);
    if (yaMismo) e.pos.copy(e.home);
    else e.goto = e.home.clone();
  });
}

/** Invita una pieza a la mesa: cae del cielo. Si no cabe, sale la más vieja. */
export function addPiece(world, def) {
  if (world.oleada) terminaOleada(world);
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
  return { ok: true, id: e.id, log: `${def.name}: a bordo` };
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
  return { ok: true, log: 'Por la borda' };
}

/** Cambia la mesa completa. El ROOM se queda como esté. */
export function setMesa(world, defs) {
  world.oleada = null;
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
  return { ok: true, log: 'Botín en cubierta' };
}

// ---------- utilidades ----------
export const byId = (world, id) => world.entities.find((e) => e.id === id);
export const emit = (world, type, data = {}) => world.events.push({ type, t: world.time, ...data });
export const bump = (world) => { world.version++; };

export function insideRoom(world, pos) {
  return world.room.active && pos.distanceTo(world.room.center) <= world.room.radius;
}

function liveTargets(world) {
  world.targets = world.targets.filter((id) => byId(world, id));
  return world.targets.map((id) => byId(world, id));
}

export function inRoomTargets(world) {
  const all = liveTargets(world);
  const inside = all.filter((e) => insideRoom(world, e.pos));
  return { all, inside, outside: all.length - inside.length };
}

export function fail(world, log) {
  emit(world, 'denied', { log });
  return { ok: false, log };
}

// ---------- ROOM ----------
export function openRoom(world, fromPos) {
  if (world.room.active) return { ok: false };
  const r = world.room;
  r.active = true;
  r.kroom = false;
  r.openedAt = world.time;
  r.origin.copy(fromPos ?? r.center);
  const far = Math.max(...world.entities.map((e) => e.pos.distanceTo(r.center) + e.size));
  r.radius = THREE.MathUtils.clamp(far + ROOM.padding, ROOM.minRadius, ROOM.maxRadius);
  emit(world, 'room-open', { pos: r.origin.clone() });
  return { ok: true, log: 'Remolino abierto: aquí mandas tú' };
}

export function collapseRoom(world) {
  if (!world.room.active) return { ok: false };
  if (world.oleada) terminaOleada(world);
  world.room.active = false;
  world.room.kroom = false;
  world.room.closedAt = world.time;
  world.targets = [];
  world.tact = null;
  emit(world, 'room-collapse');
  return { ok: true, log: 'Remolino cerrado' };
}

// ---------- MAREA ALTA (kroom) ----------
/** El despertar. Con él la mano derecha es la hoja: moverla rápido corta. */
export function toggleKroom(world) {
  if (!world.room.active) return fail(world, 'Marea Alta necesita el Remolino abierto');
  world.room.kroom = !world.room.kroom;
  emit(world, world.room.kroom ? 'kroom' : 'kroom-fin', { pos: world.room.center.clone() });
  return { ok: true, log: world.room.kroom ? 'Marea Alta: la hoja despertó' : 'La hoja descansa' };
}

// ---------- CATALEJO (scan) ----------
/** Enseña por tres segundos y medio lo que cada pieza lleva por dentro: su corazón y si esconde tesoro. */
export const SCAN_S = 3.5;
export function scan(world) {
  if (!world.room.active) return fail(world, 'El Catalejo necesita el Remolino abierto');
  const P = world.entities.filter((e) => e.kind === 'fruit' && insideRoom(world, e.pos));
  if (!P.length) return fail(world, 'No hay nada que mirar');
  P.forEach((e) => { e.scanAt = world.time; });
  world.targets = P.map((e) => e.id); // lo que mira queda marcado
  const n = new Set(P.filter((e) => e.tesoro).map((e) => e.lineage)).size;
  emit(world, 'scan', { pos: world.room.center.clone(), radio: world.room.radius });
  return { ok: true, log: n ? `Catalejo: ${n === 1 ? 'una esconde' : `${n} esconden`} tesoro. Córtala y paga triple` : 'Catalejo: aquí no hay tesoro' };
}

// ---------- BRASA (gammaKnife) ----------
/** Quema por dentro sin abrir por fuera. El corazón no vuelve hasta restaurar. */
export function gammaKnife(world) {
  if (!world.room.active) return fail(world, 'Brasa necesita el Remolino abierto');
  const { inside, outside } = inRoomTargets(world);
  const L = new Set(inside.filter((e) => e.kind === 'fruit' && !e.quemada).map((e) => e.lineage));
  if (!L.size) return fail(world, outside ? 'Lo que marcaste está fuera del Remolino' : inside.length ? 'Por dentro ya no queda nada' : 'Marca una pieza primero');
  for (const lin of L) {
    for (const e of piecesOf(world, lin)) { e.quemada = true; e.gammaAt = world.time; e.heartless = false; }
    const h = heartOf(world, lin);
    if (h) { world.entities = world.entities.filter((x) => x !== h); world.targets = world.targets.filter((id) => id !== h.id); }
    emit(world, 'gamma', { pos: piecesOf(world, lin)[0].pos.clone(), size: piecesOf(world, lin)[0].size });
  }
  paga(world, 400 * L.size);
  bump(world);
  return { ok: true, log: `Brasa: ${L.size === 1 ? 'intacta por fuera' : `${L.size} intactas por fuera`}` };
}

// ---------- LEVANTE, CALAMBRE, REBANADA, CRUZ ----------
const enteras = (world, inside) => inside.filter((e) => e.kind === 'fruit');
function marcadas(world, nombre) {
  if (!world.room.active) return { r: fail(world, `${nombre} necesita el Remolino abierto`) };
  const { inside, outside } = inRoomTargets(world), P = enteras(world, inside);
  return P.length ? { P } : { r: fail(world, outside ? 'Lo que marcaste está fuera del Remolino' : 'Marca una pieza primero') };
}
/** Sube lo marcado y lo deja flotando; otra vez, lo baja. */
export function levanta(world) {
  const { P, r } = marcadas(world, 'Levante'); if (r) return r;
  const sube = P.some((e) => !e.alzada);
  P.forEach((e) => { e.alzada = sube; if (!sube) e.goto = e.home.clone(); e.vel.set(0, 0, 0); });
  emit(world, 'levante', { sube, pos: P.map((e) => e.pos.clone()) });
  return { ok: true, log: sube ? `Levante: ${P.length} en el aire` : 'Levante: abajo otra vez' };
}
/** Descarga entre todas las marcadas: tiemblan, y el corazón se les sale un instante. */
export function calambre(world) {
  const { P, r } = marcadas(world, 'Calambre'); if (r) return r;
  P.forEach((e) => { e.calambreAt = world.time; e.vel.add(tmpC.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(5)); });
  emit(world, 'calambre', { pos: P.map((e) => e.pos.clone()) });
  paga(world, 150 * P.length);
  return { ok: true, log: `Calambre: ${P.length === 1 ? 'una descarga' : `${P.length} en cadena`}` };
}
/** Tres hojas paralelas de una vez: la pieza sale en lascas. */
export function rebana(world, normal) {
  const { P, r } = marcadas(world, 'Rebanada'); if (r) return r;
  const Q = P.filter((e) => e.planes.length <= 1);
  if (!Q.length) return fail(world, 'Ya no da para más cortes');
  if (lleno(world, Q.length * 3)) return fail(world, 'Hay demasiados pedazos: restaura');
  const n = normal.clone().normalize();
  for (const e of Q) {
    const l = n.clone().applyQuaternion(e.rot.clone().invert()).normalize(), d = [-0.42, 0, 0.42].map((k) => k * e.size), antes = e.planes, v = e.vel.clone();
    // en el plano (n, c) se queda lo que cumple n·x + c >= 0
    const lascas = [[l.clone().negate(), d[0]], [l, -d[0], l.clone().negate(), d[1]], [l, -d[1], l.clone().negate(), d[2]], [l, -d[2]]];
    lascas.forEach((L, i) => {
      const planes = [...antes.map((p) => p.clone()), new THREE.Plane(L[0].clone(), L[1]), ...(L.length > 2 ? [new THREE.Plane(L[2], L[3])] : [])], vel = v.clone().addScaledVector(n, (i - 1.5) * 2.1 * e.size);
      if (i === 0) { e.planes = planes; e.vel = vel; e.goto = null; return; }
      const x = { ...e, id: uid(e.fruit.id), pos: e.pos.clone(), home: e.home.clone(), goto: null, rot: e.rot.clone(), vel, planes, bornAt: world.time };
      world.entities.push(x); if (world.targets.includes(e.id)) world.targets.push(x.id);
    });
    emit(world, 'cut', { pos: e.pos.clone(), normal: n.clone(), size: e.size, color: e.color, def: e.fruit, cortes: 3, tesoro: e.tesoro && Number.isFinite(e.scanAt) });
  }
  pagaTajo(world, [...Q, ...Q]);
  emit(world, 'tajo', { pos: Q[0].pos.clone(), normal: n, size: Q[0].size, nombre: 'Rebanada', kroom: world.room.kroom, k: 3, oleada: false, combo: world.combo });
  bump(world);
  return { ok: true, log: `Rebanada: ${Q.length * 4} lascas` };
}
/** Dos tajos en equis en el mismo instante. */
export function cruza(world, a, b) {
  const { P, r } = marcadas(world, 'Cruz'); if (r) return r;
  const Q = P.filter((e) => e.planes.length <= 1);
  if (!Q.length) return fail(world, 'Ya no da para más cortes');
  if (lleno(world, Q.length * 3)) return fail(world, 'Hay demasiados pedazos: restaura');
  const antes = new Set(world.entities);
  corta(world, Q, a, null, 'Cruz');
  const nuevas = world.entities.filter((e) => !antes.has(e));
  const res = corta(world, [...Q, ...nuevas], b, null, 'Cruz');
  return { ...res, log: `Cruz: ${Q.length === 1 ? 'en cuatro' : `${Q.length} en cuatro`}` };
}

// ---------- MODO GOMA ----------
/** El puño llegó. `dir`: hacia dónde empuja; `fuerza` 1 es un cantazo normal. */
export function cantazo(world, id, dir, fuerza = 1, eco = false) { // eco: la cogió de rebote, sin aro propio
  const e = byId(world, id);
  if (!e || e.kind !== 'fruit') return { ok: false };
  if (world.quiebra?.(id)) return { ok: true, log: '¡Se rompió!' }; // congelada, un cantazo la hace cantos
  e.enredo = null; e.titere = null;
  e.golpe = { t: world.time, dir: dir.clone().normalize(), fuerza };
  e.golpes++; e.goto = null; e.alzada = false;
  e.vel.addScaledVector(e.golpe.dir, 11 * fuerza / Math.max(0.8, e.size * 0.6));
  if (e.vuelo) { e.vel.y += 7; if (world.oleada && e.golpes === 1) world.oleada.cortadas++; }
  world.combo = world.time <= world.comboHasta ? Math.min(12, world.combo + 1) : 1;
  world.comboHasta = world.time + COMBO_S;
  paga(world, 60 * fuerza * (1 + (world.combo - 1) * 0.15) * (e.tesoro ? 3 : 1));
  emit(world, 'cantazo', { id, pos: e.pos.clone(), dir: e.golpe.dir.clone(), size: e.size, fuerza, eco, combo: world.combo, oleada: !!world.oleada, def: e.fruit });
  return { ok: true, log: `${fuerza > 2 ? 'Cantazo Mayor' : 'Cantazo'}: ${label(e)}${world.combo > 1 ? ` · combo x${world.combo}` : ''}` };
}
export function ponModo(world, modo) {
  world.modo = modo; world.tact = null; world.tiros.length = 0;
  for (const e of world.entities) { e.fijo = false; e.enredo = null; e.titere = null; e.orbita = null; }
  emit(world, 'modo', { modo });
  return { ok: true, log: MODOS[modo]?.dice };
}
/** Lo que le queda de entera a una pieza, para el Catalejo. */
export const integridad = (e) => Math.max(5, 100 - e.planes.length * 22 - Math.min(30, e.golpes * 4) - (e.quemada ? 45 : 0) - (e.heartless ? 15 : 0));

// ---------- RECOMPENSA ----------
export function paga(world, doblones) { world.recompensa += Math.round(doblones); if (world.oleada) world.oleada.puntos += Math.round(doblones); }
/** Un tajo: más piezas a la vez y tajos seguidos pagan más; el tesoro, triple; Marea Alta, la mitad más. */
export function pagaTajo(world, piezas) {
  world.combo = world.time <= world.comboHasta ? Math.min(12, world.combo + 1) : 1;
  world.comboHasta = world.time + COMBO_S;
  const base = piezas.reduce((t, e) => t + 100 * (e.tesoro ? 3 : 1), 0);
  paga(world, base * (1 + (piezas.length - 1) * 0.35) * (1 + (world.combo - 1) * 0.15) * (world.room.kroom ? 1.5 : 1));
}

// ---------- OLEADA ----------
/** Salen piezas del mar por `segundos`: córtalas antes de que caigan. La mesa vuelve al terminar. */
export function empiezaOleada(world, defs, segundos = 40) {
  if (!defs.length) return { ok: false };
  if (!world.room.active) openRoom(world);
  world.entities = [];
  world.targets = [];
  world.tact = null;
  world.combo = 0;
  // defs copiadas: así ninguna se confunde con las de la mesa
  world.oleada = { hasta: world.time + segundos, segundos, proxima: world.time + 0.8, defs: defs.map((d) => ({ ...d })), puntos: 0, cortadas: 0, n: 0 };
  emit(world, 'oleada');
  bump(world);
  return { ok: true, log: '¡Oleada! Corta todo lo que salte' };
}
function terminaOleada(world) {
  const o = world.oleada;
  world.oleada = null;
  world.entities = world.defs.map(makeFruit);
  world.targets = [];
  acomoda(world, true);
  emit(world, 'oleada-fin', { puntos: o.puntos, cortadas: o.cortadas, log: `Oleada: ${o.cortadas} cortadas, ${o.puntos.toLocaleString('es-PR')} doblones` });
  bump(world);
}
export const paraOleada = (world) => { if (world.oleada) terminaOleada(world); return { ok: true }; };
function pasoOleada(world) {
  const o = world.oleada;
  if (world.time >= o.hasta) { terminaOleada(world); return; }
  const antes = world.entities.length, n0 = o.n;
  world.entities = world.entities.filter((e) => !(e.vuelo && e.pos.y < -10 && e.vel.y < 0));
  if (world.time >= o.proxima && world.entities.length < MAX_PEDAZOS - 8) {
    const avance = 1 - (o.hasta - world.time) / o.segundos;
    o.proxima = world.time + 1.15 - avance * 0.6; // cada vez más seguido
    const cuantas = 1 + (o.n % 4 === 3 ? 2 : o.n % 2);
    for (let i = 0; i < cuantas; i++) {
      const e = makeFruit(o.defs[Math.floor(Math.random() * o.defs.length)]);
      e.vuelo = true;
      e.size = 1.65 * (e.fruit.escala ?? 1);
      e.spin = (Math.random() - 0.5) * 5;
      const x = (Math.random() - 0.5) * 13;
      e.pos.set(x, -9.5 - i, (Math.random() - 0.5) * 2);
      e.vel.set(-x * 0.12 + (Math.random() - 0.5) * 2, 15 + Math.random() * 2.6, 0);
      e.bornAt = world.time;
      world.entities.push(e);
    }
    o.n++;
  }
  if (world.entities.length !== antes || o.n !== n0) bump(world);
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
    return { ok: true, log: `Soltaste: ${label(e)}` };
  }
  world.targets.push(id);
  emit(world, 'target-on', { id, pos: e.pos.clone() });
  return { ok: true, log: `Marcaste: ${label(e)}` };
}

export const label = (e) => (e.kind === 'heart' ? `Corazón (${e.fruit.name})` : e.fruit.name);

// ---------- AMPUTATE ----------
/**
 * Parte cada pieza con un plano de normal `n` (mundo). Sin `punto`, pasa por el centro de la pieza;
 * con él, pasa justo por donde fue el tajo.
 */
export function corta(world, piezas, normal, punto, tecnica) {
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
    emit(world, 'cut', { pos: e.pos.clone().addScaledVector(n, d), normal: n.clone(), size: e.size, color: e.color, def: e.fruit, cortes: e.planes.length, tesoro: e.tesoro && Number.isFinite(e.scanAt) });
  }
  pagaTajo(world, piezas);
  const k = piezas.length, kroom = world.room.kroom;
  if (world.oleada) world.oleada.cortadas += k;
  const nombre = tecnica ?? (kroom ? (k > 1 ? 'Tajo de Marea' : 'Tajo Dorado') : world.combo >= 9 ? 'Temporal' : world.combo >= 6 ? 'Cuchilla Loca' : k > 2 ? 'Tajo Redondo' : 'Tajo');
  emit(world, 'tajo', { pos: piezas[0].pos.clone(), normal: n.clone(), size: Math.max(...piezas.map((e) => e.size)), nombre, kroom, k, oleada: !!world.oleada, combo: world.combo });
  bump(world);
  return { ok: true, log: `${nombre}: ${k > 1 ? `${k} de un tajo` : `${label(piezas[0])}, corte limpio`}${world.combo > 1 ? ` · combo x${world.combo}` : ''}` };
}
const tmpC = new THREE.Vector3();
const COMBO_S = 2.6;
export const seCorta = (e) => e.kind === 'fruit' && e.planes.length < MAX_CUTS_PER_PIECE;
export const lleno = (world, k) => world.entities.length + k > MAX_PEDAZOS;

/** Corta cada target por el centro. `normal` en espacio mundo. */
export function amputate(world, normal) {
  if (!world.room.active) return fail(world, 'El Tajo necesita el Remolino abierto');
  const { inside, outside } = inRoomTargets(world);
  const P = inside.filter(seCorta);
  if (!P.length) {
    return fail(world, outside ? 'Lo que marcaste está fuera del Remolino' : inside.length ? 'Ya no da para más cortes' : 'Marca una pieza primero');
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
    if (world.fondo !== null && Math.abs(e.pos.z - world.fondo) > e.size * 0.9) return false; // con profundidad fija, la hoja solo toca ese plano
    const t = THREE.MathUtils.clamp(tmpC.copy(e.pos).sub(a).dot(dir), 0, largo);
    // distancia al trazo vista desde la cámara: la profundidad no cuenta
    tmpC.copy(a).addScaledVector(dir, t).sub(e.pos);
    tmpC.addScaledVector(vista, -tmpC.dot(vista));
    return tmpC.length() < e.size * 0.8;
  });
  const normal = new THREE.Vector3().crossVectors(dir, vista).normalize();
  if (!P.length) {
    if (vista.callado) return { ok: false }; // en la oleada se tira al aire a cada rato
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
  if (!world.room.active) return fail(world, 'Corazonada necesita el Remolino abierto');
  const { inside, outside } = inRoomTargets(world);
  if (!inside.length) return fail(world, outside ? 'Lo que marcaste está fuera del Remolino' : 'Marca una pieza primero');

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
    } else if (piece && !piece.quemada) {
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
  if (!extracted && !returned) return fail(world, 'Ya no le queda corazón');
  bump(world);
  if (extracted && returned) return { ok: true, log: `Corazonada: ${extracted} afuera, ${returned} de vuelta` };
  return { ok: true, log: extracted ? `Corazonada: ${extracted === 1 ? 'el corazón, afuera' : `${extracted} corazones afuera`}` : 'Corazonada: el corazón volvió a su sitio' };
}

// ---------- SHAMBLES ----------
/**
 * 2+ targets: rotan posiciones. 1 target: cambia de lugar con `anchor` (tu mano).
 */
export function shambles(world, anchor) {
  if (!world.room.active) return fail(world, 'El Revolú necesita el Remolino abierto');
  const { inside, outside } = inRoomTargets(world);
  if (!inside.length) return fail(world, outside ? 'Lo que marcaste está fuera del Remolino' : 'Marca una pieza o más primero');

  const before = inside.map((e) => e.pos.clone());
  if (inside.length === 1) {
    if (!anchor) return fail(world, 'Con una sola pieza marcada, enseña la mano derecha');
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
  return { ok: true, log: inside.length === 1 ? 'Revolú: a tu otra mano' : `Revolú: ${inside.length} cambiaron de sitio` };
}

// ---------- TAKT (telequinesis) ----------
export function tactGrab(world, id, cursor, via = 'mano') {
  if (!world.room.active && world.modo !== 'goma') return fail(world, 'La Resaca necesita el Remolino abierto');
  const e = byId(world, id);
  if (!e) return { ok: false };
  if (world.modo !== 'goma' && !insideRoom(world, e.pos)) return fail(world, `${label(e)} está fuera del Remolino`);
  e.goto = null;
  world.tact = { id, via, offset: e.pos.clone().sub(cursor), last: cursor.clone(), vel: new THREE.Vector3() };
  emit(world, 'tact-grab', { id, pos: e.pos.clone() });
  return { ok: true, log: `Resaca: ${label(e)}` };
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
  world.oleada = null;
  if (world.room.active) collapseRoom(world);
  world.entities = world.defs.map(makeFruit);
  world.targets = [];
  world.tact = null;
  world.hoverId = null;
  acomoda(world, true);
  emit(world, 'reset');
  bump(world);
  return { ok: true, log: 'Todo vuelve a su sitio' };
}

// ---------- FÍSICA ----------
const FLOOR_Y = -5;
const tmp = new THREE.Vector3();
const spinQ = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

export function stepWorld(world, dt) {
  world.time += dt;
  if (world.oleada) pasoOleada(world);
  world.pasos.forEach((f) => f(world, dt));
  const room = world.room;
  for (const e of world.entities) {
    const held = world.tact?.id === e.id;
    if (e.fijo) continue; // un modo la tiene agarrada y la mueve él
    if (held && world.tact.target) {
      // Resorte críticamente amortiguado hacia la mano.
      e.pos.lerp(world.tact.target, 1 - Math.exp(-dt * 18));
      e.vel.set(0, 0, 0);
    } else if (e.vuelo) {
      e.vel.y -= 13.5 * dt;
      e.vel.x *= Math.exp(-dt * 0.4);
      e.pos.addScaledVector(e.vel, dt);
    } else if (e.alzada) { // Levante: flota y se mece
      tmp.set(e.home.x, 3 + Math.abs(e.home.x) * 0.12 + Math.sin(world.time * 1.3 + e.home.x) * 0.35, e.home.z);
      e.pos.lerp(tmp, 1 - Math.exp(-dt * 3.2)); e.vel.multiplyScalar(Math.exp(-dt * 6));
    } else if (world.modo === 'goma' && e.kind === 'fruit' && !e.goto) { // de goma: un resorte la devuelve a su sitio
      e.vel.addScaledVector(tmp.copy(e.home).sub(e.pos), 26 * dt).multiplyScalar(Math.exp(-dt * 2.6));
      e.pos.addScaledVector(e.vel, dt);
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

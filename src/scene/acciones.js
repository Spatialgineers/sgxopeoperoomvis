// Los poderes, para los botones y el teclado. Las manos hacen lo mismo desde Controller.
import * as THREE from 'three';
import { world } from '../core/instance.js';
import { openRoom, collapseRoom, amputate, mes, shambles, resetWorld, toggleKroom, scan, gammaKnife, empiezaOleada, paraOleada, levanta, calambre, rebana, cruza, ponModo } from '../core/world.js';
import { pushLog } from '../core/store.js';
import { sceneRefs, hands } from './Controller.jsx';
import { gancho, mayor, pega, rafaga } from './Brazo.jsx';
import * as P from '../core/poderes.js';
import { MODOS, MUNICION, ORDEN } from '../core/modos.js';
import { boca, municion } from './Modos.jsx';
import { bus } from '../core/store.js';
import { MESAS } from '../almacen/mesas.js';
import { mesaDefs } from '../almacen/catalogo.js';

const di = (r) => { if (r?.log) pushLog(r.log); return r; };
/** Con los botones, sin targets fijados el poder va a todo lo que hay en la mesa. */
function apunta(filtro = () => true) {
  if (world.targets.length) return;
  world.targets = world.entities.filter((e) => e.kind === 'fruit' && filtro(e)).map((e) => e.id);
}
const pieza = (id) => world.entities.find((e) => e.id === id && e.kind === 'fruit');
/** A cuál le toca: la que se tocó, la marcada, o la que menos ha cogido. */
function cual(id, sirve = () => true) {
  if (pieza(id)) return id;
  const M = world.targets.find((t) => pieza(t)); if (M && sirve(pieza(M))) return M;
  const L = world.entities.filter((e) => e.kind === 'fruit'); return (L.filter(sirve).length ? L.filter(sirve) : L).sort((a, b) => a.golpes - b.golpes || a.planes.length - b.planes.length || a.pos.length() - b.pos.length())[0]?.id;
}
let giro = 0;
/** Grados de la línea del corte: los del ajuste, o uno distinto cada vez. */
const angulo = () => world.angulo ?? [-61, 47, -7][giro++ % 3];
const normal = (g) => { const a = THREE.MathUtils.degToRad(g + 90); return new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyQuaternion(sceneRefs.camera?.quaternion ?? new THREE.Quaternion()); };
const enteras = (e) => e.planes.length <= 1;
export const acciones = {
  room: () => di(world.room.active ? collapseRoom(world) : openRoom(world, new THREE.Vector3(0, -3, 0))),
  corta() {
    if (world.room.active) apunta((e) => e.planes.length < 3);
    return di(amputate(world, normal(angulo())));
  },
  mes() { if (world.room.active) apunta(); return di(mes(world, sceneRefs.camera?.position.clone().normalize())); },
  shambles() { if (world.room.active) apunta(); return di(shambles(world, hands.right.present ? hands.right.pos.clone() : new THREE.Vector3(0, 3.6, 2))); },
  levanta() { if (world.room.active) apunta(); return di(levanta(world)); },
  calambre() { if (world.room.active) apunta(); return di(calambre(world)); },
  rebana() { if (world.room.active) apunta(enteras); return di(rebana(world, normal(angulo()))); },
  cruza() { if (world.room.active) apunta(enteras); const g = world.angulo ?? 42; return di(cruza(world, normal(g), normal(g + 90))); },
  modo: (m) => di(ponModo(world, m)),
cantazo(id, extra) { const x = cual(id); if (x) pega(x, 1, 0, extra); },
  gancho: (id) => di(gancho(cual(id))),
  rafaga: () => di(rafaga()),
  mayor: () => di(mayor()),
  // --- Hilo, Candela, Trinca, Honda y Temporal
  enreda: (id) => di(P.enreda(world, cual(id, (e) => !e.enredo))), trasmallo: () => di(P.trasmallo(world)), titere: () => di(P.titere(world)), aprieta: () => di(P.aprieta(world)),
  fogonazo(id) { const e = pieza(cual(id, (x) => !x.fuego && (x.carbon ?? 0) < 1)); if (!e) return; const o = world.mano.clone(), C = sceneRefs.camera; if (C) o.lerp(boca(C), 0.75); return di(P.tira(world, o, P.punteria(o, e.pos, 0.42), 'fuego')); },
  llamarada: () => di(P.llamarada(world)), columna: () => di(P.columna(world)), apaga: () => di(P.apaga(world)),
  tranca: (id) => di(P.tranca(world, cual(id, (e) => e.planes.length < 3))), molino: () => di(P.molino(world)), ciclon: () => di(P.ciclon(world)),
  tira(id) { const e = pieza(cual(id)), C = sceneRefs.camera; if (!e || !C) return; const o = boca(C); return di(P.tira(world, o, P.punteria(o, e.pos, 0.7), municion.tipo)); },
  racimo() { const C = sceneRefs.camera, L = world.entities.filter((e) => e.kind === 'fruit'); if (!C || !L.length) return; const o = boca(C); for (let i = 0; i < 7; i++) { const e = L[i % L.length]; P.tira(world, o, P.punteria(o, e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0)), 0.62 + i * 0.07), municion.tipo); } return di({ ok: true, log: `Racimo de ${MUNICION[municion.tipo].nombre.toLowerCase()}` }); },
  municion() { const K = Object.keys(MUNICION); municion.tipo = K[(K.indexOf(municion.tipo) + 1) % K.length]; return di({ ok: true, log: `Ahora: ${MUNICION[municion.tipo].nombre}` }); },
  truenazo: (id) => di(P.truenazo(world, cual(id))), escarcha: () => di(P.escarcha(world)), temblor: () => di(P.temblor(world)), huracan: () => di(P.huracan(world)),
  /** El trazo de un modo: látigo de hilo, tajo de candela o las tres hojas. */
  raya: (a, b, vista) => { const r = P[MODOS[world.modo].raya]?.(world, a, b, vista); if (r?.ok) di(r); return r; },
  /** Pasa a la próxima pieza, de izquierda a derecha. */
  otra(_, { hacia = 1 } = {}) { const L = world.entities.filter((e) => e.kind === 'fruit').sort((a, b) => a.pos.x - b.pos.x); if (!L.length) return; const i = L.findIndex((e) => e.id === world.targets[0]); world.targets = [L[i < 0 ? (hacia > 0 ? 0 : L.length - 1) : (i + hacia + L.length) % L.length].id]; },
  proximo: () => di(ponModo(world, ORDEN[(ORDEN.indexOf(world.modo) + 1) % ORDEN.length])),
  kroom: () => di(toggleKroom(world)),
  scan: () => di(scan(world)),
  gamma() { if (world.room.active) apunta((e) => !e.quemada); return di(gammaKnife(world)); },
  /** Salta lo que hay en la mesa; si está vacía, el botín pirata. */
  oleada: () => di(world.oleada ? paraOleada(world) : empiezaOleada(world, world.defs.length ? world.defs : mesaDefs(MESAS[0]))),
  restaura: () => di(resetWorld(world)),
};

// Los gestos del cuerpo, según el modo (src/core/modos.js)
bus.on((ev) => {
  if (ev.type !== 'cuerpo') return;
  if (ev.gesto === 'cubre' || ev.gesto === 'descubre') { world.cubre = ev.gesto === 'cubre'; if (world.cubre) pushLog('Te cubres: todo se calma'); return; }
  if (ev.gesto === 'listo') { pushLog('Te veo. ¡Dale!'); return; }
  if (ev.gesto === 'lado') { acciones.otra(null, { hacia: ev.hacia }); return; }
  const a = MODOS[world.modo].cuerpo[ev.gesto]; if (!a) return;
  acciones[a](undefined, { hacia: ev.hacia || 1, ...(ev.punos?.length === 1 ? { mano: ev.punos[0] ? 'right' : 'left' } : {}) });
});

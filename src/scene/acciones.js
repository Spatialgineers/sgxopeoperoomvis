// Los poderes, para los botones y el teclado. Las manos hacen lo mismo desde Controller.
import * as THREE from 'three';
import { world } from '../core/instance.js';
import { openRoom, collapseRoom, amputate, mes, shambles, resetWorld, toggleKroom, scan, gammaKnife, empiezaOleada, paraOleada } from '../core/world.js';
import { pushLog } from '../core/store.js';
import { sceneRefs, hands } from './Controller.jsx';
import { MESAS } from '../almacen/mesas.js';
import { mesaDefs } from '../almacen/catalogo.js';

const di = (r) => { if (r?.log) pushLog(r.log); return r; };
/** Con los botones, sin targets fijados el poder va a todo lo que hay en la mesa. */
function apunta(filtro = () => true) {
  if (world.targets.length) return;
  world.targets = world.entities.filter((e) => e.kind === 'fruit' && filtro(e)).map((e) => e.id);
}
let giro = 0;
export const acciones = {
  room: () => di(world.room.active ? collapseRoom(world) : openRoom(world, new THREE.Vector3(0, -3, 0))),
  corta() {
    if (world.room.active) apunta((e) => e.planes.length < 3);
    const a = [0.5, -0.75, 1.45][giro++ % 3]; // cada toque entra por otro ángulo
    return di(amputate(world, new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyQuaternion(sceneRefs.camera?.quaternion ?? new THREE.Quaternion())));
  },
  mes() { if (world.room.active) apunta(); return di(mes(world, sceneRefs.camera?.position.clone().normalize())); },
  shambles() { if (world.room.active) apunta(); return di(shambles(world, hands.right.present ? hands.right.pos.clone() : new THREE.Vector3(0, 3.6, 2))); },
  kroom: () => di(toggleKroom(world)),
  scan: () => di(scan(world)),
  gamma() { if (world.room.active) apunta((e) => !e.quemada); return di(gammaKnife(world)); },
  /** Salta lo que hay en la mesa; si está vacía, el botín pirata. */
  oleada: () => di(world.oleada ? paraOleada(world) : empiezaOleada(world, world.defs.length ? world.defs : mesaDefs(MESAS[0]))),
  restaura: () => di(resetWorld(world)),
};

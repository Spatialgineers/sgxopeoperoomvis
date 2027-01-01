// ==========================================
// CONTROLADOR: manos → gestos → poderes, una vez por frame.
// ==========================================
import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { HandGesture, OneEuro, toUserSpace, handFromLabel } from '../core/gestures.js';
import {
  openRoom, collapseRoom, toggleTarget, amputate, mes, shambles,
  tactGrab, tactMove, tactRelease, stepWorld, drainEvents,
  toggleKroom, scan, gammaKnife, slash,
} from '../core/world.js';
import { puntero } from './Puntero.jsx';
import { visor } from './visor.js';
import { pulso } from './Impacto.jsx';
import { MODOS } from '../core/modos.js';
import { tira } from '../core/poderes.js';
import { municion, tiroDe } from './Modos.jsx';
import { acciones } from './acciones.js';
import { TIMING } from '../config.js';
import { tracker } from '../core/handTracker.js';
import { hud, bus, pushLog } from '../core/store.js';
import { playSfx } from '../core/audio.js';
import { world } from '../core/instance.js';

const CURSOR_GAIN = 1.4; // pocas personas llegan al borde de la cámara: ampliamos el rango

function makeHandState(hand) {
  return {
    hand,
    gesture: new HandGesture(hand),
    fx: new OneEuro(), fy: new OneEuro(),
    present: false,
    ndc: new THREE.Vector2(),
    pos: new THREE.Vector3(),
    charge: 0,
    chargeKind: null, // 'room' | 'collapse' | 'kroom' | 'gamma'
    chargeSince: null,
  };
}

/** Estado compartido con los cursores 3D y la vista de cámara. */
export const hands = { left: makeHandState('left'), right: makeHandState('right') };
export const sceneRefs = { camera: null, gl: null, scene: null };
export const CURSOR = { gain: CURSOR_GAIN, visor };

const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane();
const tmpV = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const ORIGIN = new THREE.Vector3();

function anchorPoint(lm, hand) {
  // Izquierda: centro de la palma. Derecha: punto de la pinza (entre pulgar e índice).
  if (hand === 'left') return lm[9];
  return { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 };
}

function assignHands(result) {
  const out = { left: null, right: null };
  const n = result?.landmarks?.length ?? 0;
  const list = [];
  for (let i = 0; i < n; i++) {
    const label = (result.handedness ?? result.handednesses)?.[i]?.[0]?.categoryName;
    list.push({ i, hand: handFromLabel(label), x: 1 - result.landmarks[i][0].x });
  }
  // Si MediaPipe etiqueta las dos manos igual, decidimos por posición en pantalla.
  if (list.length === 2 && list[0].hand === list[1].hand) {
    list.sort((a, b) => a.x - b.x);
    list[0].hand = 'left';
    list[1].hand = 'right';
  }
  for (const h of list) {
    out[h.hand] = {
      image: result.landmarks[h.i],
      world: result.worldLandmarks?.[h.i] ?? result.landmarks[h.i],
    };
  }
  return out;
}

export function pickNearest(ndc, camera, aspect, holgura = 0.08) {
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let best = null, bestScore = Infinity;
  for (const e of world.entities) {
    tmpV.copy(e.pos).project(camera);
    if (tmpV.z > 1) continue;
    const d = Math.hypot((tmpV.x - ndc.x) * aspect, tmpV.y - ndc.y);
    const r = e.size / (camera.position.distanceTo(e.pos) * tanHalf);
    if (d < r * 1.05 + holgura && d - r < bestScore) {
      bestScore = d - r;
      best = e.id;
    }
  }
  return best;
}

function report(res) {
  if (res?.log) pushLog(res.log);
}

export function Controller() {
  const lastStamp = useRef(0);
  const lastHud = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const now = performance.now();
    const { camera, controls, size } = state;
    sceneRefs.camera = camera;
    sceneRefs.gl = state.gl;
    sceneRefs.scene = state.scene;
    const aspect = size.width / size.height;
    const L = hands.left, R = hands.right;

    // ---- 1. Nuevo resultado de MediaPipe ----
    const { result, stamp } = tracker.latest;
    if (stamp !== lastStamp.current) {
      lastStamp.current = stamp;
      const found = assignHands(result);
      const t = stamp / 1000;
      for (const h of [L, R]) {
        const data = found[h.hand];
        let change;
        if (data) {
          change = h.gesture.update(toUserSpace(data.world), now);
          const a = anchorPoint(data.image, h.hand);
          const x = THREE.MathUtils.clamp((0.5 - a.x) * 2 * CURSOR_GAIN, -1.05, 1.05);
          const y = THREE.MathUtils.clamp((0.5 - a.y) * 2 * CURSOR_GAIN, -1.05, 1.05);
          if (!h.present) { h.fx.reset(); h.fy.reset(); }
          // la mano recorre la parte libre de la pantalla, no la que tapa el panel
          h.ndc.set(visor.x + h.fx.filter(x, t) * visor.w, visor.y + h.fy.filter(y, t) * visor.h);
          h.present = true;
        } else {
          change = h.gesture.miss(now);
          if (!h.gesture.present) h.present = false;
        }
        if (change) onPoseChange(h, change, camera);
      }
    }

    // ---- 2. Cursores al mundo (plano frente a la cámara que pasa por el centro de la órbita) ----
    camera.getWorldDirection(tmpN);
    plane.setFromNormalAndCoplanarPoint(tmpN.negate(), controls?.target ?? ORIGIN);
    for (const h of [L, R]) {
      if (!h.present) continue;
      raycaster.setFromCamera(h.ndc, camera);
      raycaster.ray.intersectPlane(plane, h.pos);
    }

    // ---- 3. Hover / Takt (mano derecha) ----
    world.hoverId = world.tact?.id ?? (R.present ? pickNearest(R.ndc, camera, aspect) : puntero.sobre);
    if (world.tact) tactMove(world, world.tact.via === 'puntero' ? puntero.pos : R.pos, dt);

    // ---- 4. Cargas sostenidas y la hoja de Marea Alta ----
    updateCharge(L, now);
    updateCharge(R, now);
    if (puntero.hala?.mano) puntero.hala.b.copy(hands[puntero.hala.mano].pos);
    hojaViva(R, camera, dt);

    // ---- 5. Física + eventos ----
    stepWorld(world, dt * pulso() * (world.ritmo ?? 1));
    for (const ev of drainEvents(world)) {
      playSfx(ev.type, ev);
      bus.emit(ev);
    }

    if (now - lastHud.current > 90) {
      lastHud.current = now;
      hud.set({
        roomActive: world.room.active,
        kroom: world.room.kroom,
        modo: world.modo,
        alcanza: world.fondo === null ? '' : world.entities.filter((e) => e.kind === 'fruit' && Math.abs(e.pos.z - world.fondo) < e.size * 0.9).sort((a, b) => Math.abs(a.pos.z - world.fondo) - Math.abs(b.pos.z - world.fondo))[0]?.fruit.name ?? 'nada',
        oleada: world.oleada ? Math.max(0, Math.ceil(world.oleada.hasta - world.time)) : -1,
        recompensa: world.recompensa,
        combo: world.time <= world.comboHasta ? world.combo : 0,
        targets: world.targets.length,
        tact: !!world.tact,
        piezas: world.entities.length,
        version: world.version,
        left: L.present ? L.gesture.pose : 'none',
        right: R.present ? R.gesture.pose : 'none',
        leftPalmDown: !!(L.present && L.gesture.measure?.palmDown),
      });
    }
  }, -1);

  return null;
}

function onPoseChange(h, { entered, exited }, camera) {
  bus.emit({ type: 'pose', hand: h.hand, entered, exited });

  // Fuera del Remolino las dos manos hacen lo mismo: puño, el golpe del modo; dos dedos y meñique, sus otros ataques.
  const M = MODOS[world.modo];
  if (!M.remolino) {
    if (M.hala) { // la honda: pinza para halar, y al soltar sale
      if (entered === 'pinch-index') puntero.hala = { a: h.pos.clone(), b: h.pos.clone(), mano: h.hand };
      if (exited === 'pinch-index' && puntero.hala?.mano === h.hand) { const t = tiroDe(camera, puntero.hala); puntero.hala = null; if (t) report(tira(world, t.o, t.v, municion.tipo)); return; }
    } else if (h.hand === 'right') {
      if (exited === 'pinch-index' && world.tact?.via === 'mano') tactRelease(world);
      if (entered === 'pinch-index' && world.hoverId) report(tactGrab(world, world.hoverId, h.pos));
    }
    if (entered === 'fist') acciones[M.toca](pickNearest(h.ndc, camera, sceneRefs.gl ? sceneRefs.gl.domElement.width / sceneRefs.gl.domElement.height : 1.6, 0.35) ?? undefined, { mano: h.hand });
    if (entered === 'victory') acciones[M.ataques[1][0]]();
    if (entered === 'pinch-pinky') acciones[M.ataques[2][0]]();
    return;
  }

  if (h.hand === 'right') {
    if (exited === 'pinch-index' && world.tact?.via === 'mano') tactRelease(world);
    if (entered === 'pinch-index' && world.hoverId) report(tactGrab(world, world.hoverId, h.pos));
    if (entered === 'pinch-pinky') report(toggleTarget(world, world.hoverId));
    if (entered === 'victory') report(scan(world));
    return;
  }

  // Mano izquierda: los poderes.
  if (entered === 'pinch-index') {
    // La mano es la hoja: el corte sigue la dirección de tus dedos en pantalla.
    const n = h.gesture.measure.bladeNormal;
    const normal = new THREE.Vector3(n.x, n.y, n.z).applyQuaternion(camera.quaternion);
    report(amputate(world, normal));
  } else if (entered === 'pinch-pinky') {
    report(mes(world, camera.position.clone().normalize()));
  } else if (entered === 'victory') {
    const anchor = hands.right.present ? hands.right.pos.clone() : null;
    report(shambles(world, anchor));
  }
}

function updateCharge(h, now) {
  const g = h.gesture;
  let kind = null;
  const on = world.room.active;
  if (!h.present || !MODOS[world.modo].remolino) kind = null;
  else if (h.hand === 'right') kind = on && g.pose === 'fist' && world.targets.length ? 'gamma' : null;
  else if (g.pose === 'open' && !on && g.measure?.palmDown) kind = 'room';
  else if (g.pose === 'open' && on && g.measure?.palmUp) kind = 'kroom';
  else if (g.pose === 'fist' && on) kind = 'collapse';
  // una carga gasta la pose: hay que soltarla para volver a cargar
  if (h.gastada && h.gastada !== kind) h.gastada = null;
  if (kind && h.gastada === kind) kind = null;

  if (kind !== h.chargeKind) {
    h.chargeKind = kind;
    h.chargeSince = kind ? now : null;
  }
  if (!kind) { h.charge = 0; return; }

  const total = { room: TIMING.roomChargeMs, collapse: TIMING.collapseMs, kroom: TIMING.kroomMs, gamma: TIMING.gammaMs }[kind];
  h.charge = Math.min(1, (now - h.chargeSince) / total);
  if (h.charge >= 1) {
    report({ room: () => openRoom(world, h.pos), collapse: () => collapseRoom(world), kroom: () => toggleKroom(world), gamma: () => gammaKnife(world) }[kind]());
    h.gastada = kind;
    h.chargeKind = null;
    h.chargeSince = null;
    h.charge = 0;
  }
}

/** Con Marea Alta la mano derecha es la hoja: moverla rápido corta lo que cruza. */
const filo = { antes: new THREE.Vector3(), desde: null, estaba: false };
function hojaViva(h, camera, dt) {
  // en Modo Corte la espada va siempre en la mano, pero pide más velocidad que con Marea Alta: apuntar no corta
  const M = MODOS[world.modo], on = h.present && (M.raya || (world.room.active && M.remolino && (world.room.kroom || world.modo === 'corta'))) && !world.tact && !h.gesture.pose.startsWith('pinch'), RAPIDA = world.room.kroom || M.raya ? TIMING.hojaVel : TIMING.hojaVel * 1.7;
  const v = on && filo.estaba ? h.pos.distanceTo(filo.antes) / Math.max(dt, 1e-3) : 0;
  if (v > RAPIDA) filo.desde ??= filo.antes.clone();
  // corta al frenar, o antes si el trazo ya va largo
  if (filo.desde && (v <= RAPIDA || filo.desde.distanceTo(h.pos) > 11)) {
    if (on && filo.desde.distanceTo(h.pos) > 2.5) {
      const vista = camera.getWorldDirection(new THREE.Vector3()); vista.callado = true;
      if (M.raya) acciones.raya(filo.desde, h.pos.clone(), vista); else { const r = slash(world, filo.desde, h.pos.clone(), vista); if (r.ok) report(r); }
    }
    filo.desde = null;
  }
  filo.antes.copy(h.pos);
  filo.estaba = on;
}

// ==========================================
// MOTOR DE GESTOS (puro, sin DOM ni three.js → testeable)
//
// Espacio "usuario" (espejo): X a la derecha como te ves en un espejo, Y arriba,
// Z hacia la cámara. Todas las medidas se normalizan con el tamaño de la mano.
// ==========================================
import { GESTURE } from '../config.js';

export const LM = {
  WRIST: 0, THUMB_TIP: 4,
  INDEX_MCP: 5, INDEX_PIP: 6, INDEX_TIP: 8,
  MIDDLE_MCP: 9, MIDDLE_TIP: 12,
  RING_MCP: 13, RING_TIP: 16,
  PINKY_MCP: 17, PINKY_PIP: 18, PINKY_TIP: 20,
};

export const POSES = ['none', 'other', 'open', 'fist', 'victory', 'pinch-index', 'pinch-pinky'];

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (v) => Math.hypot(v.x, v.y, v.z);
const dist = (a, b) => len(sub(a, b));
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const normalize = (v) => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };

// MediaPipe (cámara sin espejo: x derecha, y abajo, z se aleja) → espacio usuario.
export function toUserSpace(points) {
  return points.map((p) => ({ x: -p.x, y: -p.y, z: -p.z }));
}

// MediaPipe asume imagen espejada, así que con la webcam cruda la etiqueta sale invertida:
// "Right" es tu mano IZQUIERDA.
export function handFromLabel(label) {
  return label === 'Right' ? 'left' : 'right';
}

/**
 * Mide una mano (21 puntos en espacio usuario) sin estado.
 * `hand` ('left' | 'right') hace falta para que la normal apunte SIEMPRE hacia afuera de la palma.
 */
export function measureHand(lm, hand) {
  const wrist = lm[LM.WRIST];
  const scale = dist(wrist, lm[LM.MIDDLE_MCP]) || 1e-6;
  const ratio = (tip, mcp) => dist(lm[tip], wrist) / (dist(lm[mcp], wrist) || 1e-6);

  const curl = {
    index: ratio(LM.INDEX_TIP, LM.INDEX_MCP),
    middle: ratio(LM.MIDDLE_TIP, LM.MIDDLE_MCP),
    ring: ratio(LM.RING_TIP, LM.RING_MCP),
    pinky: ratio(LM.PINKY_TIP, LM.PINKY_MCP),
  };
  const extended = {}, curled = {};
  for (const f in curl) {
    extended[f] = curl[f] > GESTURE.extendedRatio;
    curled[f] = curl[f] < GESTURE.curledRatio;
  }

  const thumb = lm[LM.THUMB_TIP];
  const pinchIndexDist = dist(thumb, lm[LM.INDEX_TIP]) / scale;
  const pinchPinkyDist = dist(thumb, lm[LM.PINKY_TIP]) / scale;
  // En el puño el pulgar descansa sobre la falange media: está más cerca del PIP que de la punta.
  const thumbOnIndexTip = dist(thumb, lm[LM.INDEX_TIP]) < dist(thumb, lm[LM.INDEX_PIP]);
  const thumbOnPinkyTip = dist(thumb, lm[LM.PINKY_TIP]) < dist(thumb, lm[LM.PINKY_PIP]);

  const sign = hand === 'right' ? 1 : -1;
  const n = cross(sub(lm[LM.PINKY_MCP], wrist), sub(lm[LM.INDEX_MCP], wrist));
  const palmNormal = normalize({ x: n.x * sign, y: n.y * sign, z: n.z * sign });

  // Hoja de Amputate: el corte sigue la dirección de los dedos EN PANTALLA (plano que contiene
  // los dedos y la línea de visión). Si los dedos apuntan a la cámara, usamos la palma.
  const finger = sub(lm[LM.MIDDLE_MCP], wrist);
  const onScreen = Math.hypot(finger.x, finger.y) / (len(finger) || 1);
  const bladeNormal = onScreen > 0.35
    ? normalize({ x: finger.y, y: -finger.x, z: 0 })
    : palmNormal;

  return {
    scale, curl, extended, curled,
    pinchIndexDist, pinchPinkyDist, thumbOnIndexTip, thumbOnPinkyTip,
    palmNormal, bladeNormal,
    palmDown: palmNormal.y < GESTURE.palmDownY,
    palmUp: palmNormal.y > -GESTURE.palmDownY,
  };
}

/** Clasifica la pose. `prev` (opcional) aplica histéresis a las pinzas. */
export function classifyPose(m, prev = { pinchIndex: false, pinchPinky: false }) {
  const pinchIndex = prev.pinchIndex
    ? m.pinchIndexDist < GESTURE.pinchOff
    : m.pinchIndexDist < GESTURE.pinchOn && m.thumbOnIndexTip && m.curl.index > GESTURE.pinchMinIndexRatio;
  const pinchPinky = !pinchIndex && (prev.pinchPinky
    ? m.pinchPinkyDist < GESTURE.pinchOff
    : m.pinchPinkyDist < GESTURE.pinchOn && m.thumbOnPinkyTip);

  const { extended: e, curled: c } = m;
  let pose = 'other';
  if (pinchIndex) pose = 'pinch-index';
  else if (pinchPinky) pose = 'pinch-pinky';
  else if (e.index && e.middle && e.ring && e.pinky) pose = 'open';
  else if (e.index && e.middle && !e.ring && !e.pinky) pose = 'victory';
  else if (c.index && c.middle && c.ring && c.pinky) pose = 'fist';

  return { pose, pinchIndex, pinchPinky };
}

/**
 * Estado por mano con anti-rebote: una pose nueva solo "entra" después de sostenerse
 * `stableMs`, y la mano solo se da por perdida tras `lostMs` sin detección.
 */
export class HandGesture {
  constructor(hand) {
    this.hand = hand;
    this.reset();
  }

  reset() {
    this.present = false;
    this.lastSeen = -Infinity;
    this.pose = 'none';
    this.poseSince = 0;
    this.candidate = 'none';
    this.candidateSince = 0;
    this.pinch = { pinchIndex: false, pinchPinky: false };
    this.measure = null;
  }

  /** Devuelve { entered, exited } cuando la pose estable cambia; si no, null. */
  update(lm, now) {
    this.present = true;
    this.lastSeen = now;
    this.measure = measureHand(lm, this.hand);
    const { pose, pinchIndex, pinchPinky } = classifyPose(this.measure, this.pinch);
    this.pinch = { pinchIndex, pinchPinky };

    if (pose !== this.candidate) {
      this.candidate = pose;
      this.candidateSince = now;
    }
    if (this.candidate !== this.pose && now - this.candidateSince >= GESTURE.stableMs) {
      return this._switch(this.candidate, now);
    }
    return null;
  }

  /** Llamar cuando un frame no trae esta mano. */
  miss(now) {
    if (this.present && now - this.lastSeen > GESTURE.lostMs) {
      this.present = false;
      this.candidate = 'none';
      this.pinch = { pinchIndex: false, pinchPinky: false };
      return this._switch('none', now);
    }
    return null;
  }

  heldMs(now) {
    return now - this.poseSince;
  }

  _switch(pose, now) {
    const exited = this.pose;
    this.pose = pose;
    this.poseSince = now;
    return { entered: pose, exited };
  }
}

/** Filtro One Euro: suaviza el temblor sin agregar retraso a movimientos rápidos. */
export class OneEuro {
  constructor({ minCutoff = 1.2, beta = 0.02, dCutoff = 1 } = {}) {
    Object.assign(this, { minCutoff, beta, dCutoff });
    this.x = null;
    this.dx = 0;
    this.t = 0;
  }

  static alpha(cutoff, dt) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value, tSeconds) {
    if (this.x === null) {
      this.x = value;
      this.t = tSeconds;
      return value;
    }
    const dt = Math.max(1e-3, tSeconds - this.t);
    this.t = tSeconds;
    const dx = (value - this.x) / dt;
    this.dx += OneEuro.alpha(this.dCutoff, dt) * (dx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += OneEuro.alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset() {
    this.x = null;
    this.dx = 0;
  }
}

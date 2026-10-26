// ==========================================
// MANOS SINTÉTICAS
// Genera resultados con la misma forma que HandLandmarker de MediaPipe para pruebas
// automáticas y para el modo ?debug (probar sin cámara).
// ==========================================

// Mano DERECHA canónica en espacio usuario (metros): palma hacia la cámara (+Z),
// dedos hacia arriba (+Y), pulgar hacia el centro del cuerpo (-X).
const MCP = {
  index: [-0.025, 0.09, 0],
  middle: [0, 0.095, 0],
  ring: [0.02, 0.088, 0],
  pinky: [0.038, 0.078, 0],
};
const SEGMENTS = {
  index: [0.04, 0.025, 0.02],
  middle: [0.045, 0.028, 0.022],
  ring: [0.042, 0.026, 0.021],
  pinky: [0.032, 0.02, 0.018],
};
const FINGER_ORDER = ['index', 'middle', 'ring', 'pinky'];
const DEG = Math.PI / 180;

// Ángulos de flexión por articulación (MCP, PIP, DIP), hacia la palma.
const CURL = {
  straight: [0, 0, 0],
  half: [35, 50, 30],
  closed: [80, 100, 70],
};

function finger(name, curl) {
  const [a1, a2, a3] = CURL[curl];
  const pts = [MCP[name]];
  let phi = 0;
  let p = MCP[name];
  [a1, a2, a3].forEach((a, i) => {
    phi += a * DEG;
    const l = SEGMENTS[name][i];
    p = [p[0], p[1] + Math.cos(phi) * l, p[2] + Math.sin(phi) * l];
    pts.push(p);
  });
  return pts; // [MCP, PIP, DIP, TIP]
}

function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const POSE_FINGERS = {
  open: { index: 'straight', middle: 'straight', ring: 'straight', pinky: 'straight' },
  fist: { index: 'closed', middle: 'closed', ring: 'closed', pinky: 'closed' },
  victory: { index: 'straight', middle: 'straight', ring: 'closed', pinky: 'closed' },
  'pinch-index': { index: 'half', middle: 'straight', ring: 'straight', pinky: 'straight' },
  'pinch-pinky': { index: 'straight', middle: 'straight', ring: 'half', pinky: 'half' },
  relaxed: { index: 'half', middle: 'half', ring: 'half', pinky: 'half' },
};

function buildRightHand(pose) {
  const fingers = {};
  for (const f of FINGER_ORDER) fingers[f] = finger(f, POSE_FINGERS[pose][f]);

  const cmc = [-0.022, 0.025, 0.01];
  let thumbTip;
  if (pose === 'pinch-index') thumbTip = fingers.index[3];
  else if (pose === 'pinch-pinky') thumbTip = fingers.pinky[3];
  else if (pose === 'fist' || pose === 'victory') thumbTip = [-0.012, 0.088, 0.05]; // sobre la falange media
  else thumbTip = [-0.085, 0.07, 0.02]; // pulgar abierto

  const thumb = [cmc, lerp3(cmc, thumbTip, 0.4), lerp3(cmc, thumbTip, 0.72), thumbTip];
  return [
    [0, 0, 0],
    ...thumb,
    ...fingers.index,
    ...fingers.middle,
    ...fingers.ring,
    ...fingers.pinky,
  ];
}

// Orientaciones: giro alrededor de X (y luego Y) aplicado a la mano canónica.
const ORIENT = {
  facing: [0, 0],      // palma a la cámara, dedos arriba
  down: [90, 0],       // palma abajo, dedos hacia la cámara
  'down-side': [90, 90], // palma abajo, dedos de lado
  up: [-90, 0],        // palma arriba
  side: [0, 90],       // de canto ("karate"): palma hacia un lado
};

function rotate([x, y, z], [ax, ay]) {
  const cx = Math.cos(ax * DEG), sx = Math.sin(ax * DEG);
  let p = [x, y * cx - z * sx, y * sx + z * cx];
  const cy = Math.cos(ay * DEG), sy = Math.sin(ay * DEG);
  p = [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy];
  return p;
}

/**
 * @param {object} o
 * @param {'left'|'right'} o.hand   mano REAL del usuario
 * @param {keyof POSE_FINGERS} o.pose
 * @param {keyof ORIENT} [o.orient]
 * @param {[number, number]} [o.at] centro de la mano en la vista espejo (0..1)
 */
export function makeHand({ hand, pose, orient = 'facing', at = [hand === 'left' ? 0.3 : 0.7, 0.55] }) {
  let pts = buildRightHand(pose);
  if (hand === 'left') pts = pts.map(([x, y, z]) => [-x, y, z]);
  pts = pts.map((p) => rotate(p, ORIENT[orient]));

  const mean = pts.reduce((m, p) => [m[0] + p[0] / 21, m[1] + p[1] / 21, m[2] + p[2] / 21], [0, 0, 0]);
  // MediaPipe "world": metros, centrados en la mano, ejes de cámara sin espejo.
  const worldLandmarks = pts.map(([x, y, z]) => ({ x: -(x - mean[0]), y: -(y - mean[1]), z: -(z - mean[2]) }));
  // MediaPipe "landmarks": normalizados a la imagen cruda (sin espejo).
  const k = 3;
  const landmarks = pts.map(([x, y, z]) => ({
    x: 1 - (at[0] + (x - mean[0]) * k),
    y: at[1] - (y - mean[1]) * k * 1.33,
    z: -(z - pts[0][2]) * k,
  }));
  const categoryName = hand === 'left' ? 'Right' : 'Left';
  return { landmarks, worldLandmarks, handedness: [{ categoryName, displayName: categoryName, score: 0.98, index: 0 }] };
}

/** Une varias manos en un objeto con la forma de HandLandmarkerResult. */
export function makeResult(hands) {
  const built = hands.map(makeHand);
  return {
    landmarks: built.map((h) => h.landmarks),
    worldLandmarks: built.map((h) => h.worldLandmarks),
    handedness: built.map((h) => h.handedness),
  };
}

export const SYNTHETIC_POSES = Object.keys(POSE_FINGERS);
export const SYNTHETIC_ORIENTS = Object.keys(ORIENT);

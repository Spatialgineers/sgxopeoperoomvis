// ==========================================
// CONFIGURACIÓN CENTRAL
// Todo lo que se ajusta "a ojo" vive aquí: colores, frutas y umbrales de gestos.
// ==========================================

export const BRAND = {
  NAVY: '#05080f',
  CYAN: '#00ddff',
  ROOM: '#7fe9ff',
  MAGENTA: '#ff2d78',
  YELLOW: '#fdcc0d', // Amarillo SGX: target lock
  STEEL: '#32527b',
  HEART: '#ff1f4b',
};

// Cada fruta se auto-centra y se escala a `size` (radio aproximado en unidades del mundo),
// así el plano de corte de Amputate siempre pasa por el centro visual del modelo.
export const FRUITS = [
  { id: 'gomu', name: 'Gomu Gomu', jp: 'ゴムゴムの実', url: 'https://static.wixstatic.com/3d/fe81a7_671d80a702e24ca28b2b3b3fe936de2f.glb', color: '#9d4dff', size: 1.7, home: [-6, 0, 0] },
  { id: 'ope', name: 'Ope Ope', jp: 'オペオペの実', url: 'https://static.wixstatic.com/3d/fe81a7_25ae6c9870b849de9299c8752be38376.glb', color: '#ff2d78', size: 2.1, home: [0, 0.4, 0] },
  { id: 'mera', name: 'Mera Mera', jp: 'メラメラの実', url: 'https://static.wixstatic.com/3d/fe81a7_b0f4340e6ae6485fa974813fa445c6e6.glb', color: '#ff6a00', size: 1.8, home: [6, 0, 0] },
];

export const MEDIAPIPE = {
  // __MEDIAPIPE_VERSION__ lo inyecta vite.config.js desde node_modules.
  wasmBase: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MEDIAPIPE_VERSION__}/wasm`,
  model: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
};

// Umbrales de gestos. Las distancias son relativas al tamaño de la mano
// (muñeca → nudillo del dedo medio), así funcionan cerca o lejos de la cámara.
export const GESTURE = {
  pinchOn: 0.32,        // pulgar-punta < esto ⇒ empieza la pinza
  pinchOff: 0.5,        // pulgar-punta > esto ⇒ suelta la pinza (histéresis)
  extendedRatio: 1.55,  // punta/nudillo desde la muñeca > esto ⇒ dedo extendido
  curledRatio: 1.3,     // < esto ⇒ dedo cerrado (puño)
  pinchMinIndexRatio: 1.15, // el índice no puede estar totalmente cerrado en una pinza (evita falsos en el puño)
  palmDownY: -0.5,      // componente Y de la normal de la palma para "palma abajo"
  stableMs: 90,         // una pose tiene que sostenerse esto antes de contar
  lostMs: 250,          // tolerancia si MediaPipe pierde la mano un instante
};

export const TIMING = {
  roomChargeMs: 450,    // sostener palma abajo para abrir ROOM
  collapseMs: 1200,     // sostener puño para colapsar ROOM
};

export const ROOM = {
  center: [0, 0, 0],
  minRadius: 9,
  maxRadius: 16,
  padding: 3,
};

export const MAX_CUTS_PER_PIECE = 3; // 3 planos ⇒ hasta 8 pedazos por fruta

// ==========================================
// CONFIGURACIÓN CENTRAL
// Todo lo que se ajusta "a ojo" vive aquí: colores, frutas y umbrales de gestos.
// ==========================================

// Paleta oficial SGX v2026.10 (sgx_design_system).
export const BRAND = {
  NAVY: '#05080f',
  CYAN: '#00ddff',
  ROOM: '#7fe9ff',
  YELLOW: '#fdcc0d', // la acción: targets, tajo
  ORANGE: '#b87000',
  ALERT: '#ffbb00',
  STEEL: '#32527b',
  HEART: '#ff1f4b', // solo el corazón de Mes: es del personaje, no de la interfaz
};

// Cada modelo se auto-centra y se escala, así el corte siempre pasa por su centro visual.
// Las tres frutas viajan con la app, optimizadas: 7.7 MB en vez de 25.
const base = import.meta.env?.BASE_URL ?? './';
export const FRUITS = [
  { id: 'op-gomu', name: 'Gomu Gomu no Mi', grupo: 'Homenaje', url: `${base}modelos/gomu.glb`, foto: `${base}mini/op-gomu.webp`, color: '#a05cff', size: 1.9 },
  { id: 'op-ope', name: 'Ope Ope no Mi', grupo: 'Homenaje', url: `${base}modelos/ope.glb`, foto: `${base}mini/op-ope.webp`, color: '#ff2d78', size: 1.9, escala: 1.1 },
  { id: 'op-mera', name: 'Mera Mera no Mi', grupo: 'Homenaje', url: `${base}modelos/mera.glb`, foto: `${base}mini/op-mera.webp`, color: '#ff6a00', size: 1.9 },
];

export const MEDIAPIPE = {
  // __MEDIAPIPE_VERSION__ lo inyecta vite.config.js desde node_modules.
  wasmBase: `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MEDIAPIPE_VERSION__}/wasm`,
  cuerpo: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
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
  kroomMs: 700,         // palma arriba, sostener: Marea Alta
  gammaMs: 800,         // puño derecho, sostener: Brasa
  hojaVel: 13,          // Marea Alta: unidades por segundo para que mover la mano sea un tajo
};

export const ROOM = {
  center: [0, 0, 0],
  minRadius: 9,
  maxRadius: 16,
  padding: 3,
};

export const MAX_CUTS_PER_PIECE = 3; // 3 planos ⇒ hasta 8 pedazos por pieza
export const MAX_MESA = 6; // piezas a la vez en la mesa
export const MAX_PEDAZOS = 56; // de ahí en adelante, a restaurar

// Textos de la guía, call-outs y tutorial (todo en un sitio para editarlos fácil).

export const POSE_LABEL = {
  none: 'Sin mano',
  other: 'Mano',
  open: 'Palma abierta',
  fist: 'Puño',
  victory: 'Dos dedos',
  'pinch-index': 'Pinza índice',
  'pinch-pinky': 'Pinza meñique',
};

export const POWERS = [
  { id: 'room', hand: 'left', pose: 'open', glyph: '🖐️', name: 'ROOM', jp: 'ルーム', how: 'Palma abajo · mantén', what: 'Abre el dominio. Todo poder ocurre dentro.' },
  { id: 'amputate', hand: 'left', pose: 'pinch-index', glyph: '👌', name: 'Amputate', jp: 'アンピュテート', how: 'Pinza pulgar + índice', what: 'Corta los targets. El corte sigue la dirección de tus dedos: inclina la mano para cambiar el ángulo.', room: true },
  { id: 'mes', hand: 'left', pose: 'pinch-pinky', glyph: '🤙', name: 'Mes', jp: 'メス', how: 'Pinza pulgar + meñique', what: 'Extrae el corazón. Repite para devolverlo.', room: true },
  { id: 'shambles', hand: 'left', pose: 'victory', glyph: '✌️', name: 'Shambles', jp: 'シャンブルズ', how: 'Dos dedos', what: 'Intercambia los targets. Con uno solo: lo trae a tu mano derecha.', room: true },
  { id: 'collapse', hand: 'left', pose: 'fist', glyph: '✊', name: 'Cerrar ROOM', jp: '', how: 'Puño · mantén', what: 'Colapsa el dominio.', room: true },
  { id: 'target', hand: 'right', pose: 'pinch-pinky', glyph: '🤙', name: 'Target', jp: '', how: 'Apunta + pinza meñique', what: 'Fija o suelta. En el vacío limpia todos.' },
  { id: 'takt', hand: 'right', pose: 'pinch-index', glyph: '👌', name: 'Takt', jp: 'タクト', how: 'Apunta + pinza índice', what: 'Telequinesis. Suelta en movimiento para lanzar.', room: true },
];

// Eventos del mundo que disparan el texto grande estilo anime.
export const CALLOUTS = {
  'room-open': { text: 'ROOM', jp: 'ルーム' },
  cut: { text: 'AMPUTATE', jp: 'アンピュテート' },
  mes: { text: 'MES', jp: 'メス' },
  shambles: { text: 'SHAMBLES', jp: 'シャンブルズ' },
  'tact-grab': { text: 'TAKT', jp: 'タクト', small: true },
};

export const TUTORIAL = [
  { id: 'hands', title: 'Muestra ambas manos', body: 'Ponte a ~1 m de la cámara con buena luz. Verás un cursor cian (izquierda) y uno magenta (derecha).', glyph: '🙌' },
  { id: 'room-open', title: 'Abre tu ROOM', body: 'Mano izquierda abierta, palma hacia abajo. Mantén hasta que se llene el anillo.', glyph: '🖐️' },
  { id: 'target-on', title: 'Fija un target', body: 'Con la derecha, apunta a una fruta y toca el meñique con el pulgar.', glyph: '🤙' },
  { id: 'cut', title: 'Amputate', body: 'Izquierda: toca el índice con el pulgar. El corte sigue la dirección de tus dedos: inclina la mano para cambiar el ángulo.', glyph: '👌' },
  { id: 'mes', title: 'Mes', body: 'Izquierda: pulgar con meñique. Saca el corazón de la fruta (repite para devolverlo).', glyph: '🤙' },
  { id: 'shambles', title: 'Shambles', body: 'Fija dos targets con la derecha y haz ✌️ con la izquierda para intercambiarlos.', glyph: '✌️' },
  { id: 'tact-grab', title: 'Takt', body: 'Derecha: pinza con el índice sobre una pieza y arrástrala. Suéltala en movimiento para lanzarla.', glyph: '👌' },
  { id: 'room-collapse', title: 'Cierra el ROOM', body: 'Izquierda: puño sostenido hasta que el anillo rojo se complete.', glyph: '✊' },
];

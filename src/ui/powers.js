// Textos de la guía, los avisos grandes y el tutorial (todo en un sitio para editarlos fácil).
import { Hand, Grab, HeartPulse, Pointer, Shuffle, Slice, Crosshair, CircleDashed } from 'lucide-react';

export const POSE_LABEL = {
  none: 'sin mano',
  other: 'lista',
  open: 'palma',
  fist: 'puño',
  victory: 'dos dedos',
  'pinch-index': 'pinza índice',
  'pinch-pinky': 'pinza meñique',
};

export const POWERS = [
  { id: 'room', hand: 'left', pose: 'open', Icon: CircleDashed, name: 'Room', jp: 'ルーム', how: 'Palma hacia abajo, y aguanta', what: 'Abre tu dominio. Todo pasa ahí adentro.', raton: 'Botón Room, o la tecla espacio' },
  { id: 'amputate', hand: 'left', pose: 'pinch-index', Icon: Slice, name: 'Amputate', jp: 'アンピュテート', how: 'Pulgar con índice', what: 'Machetazo a los targets. El corte sigue la dirección de tus dedos.', raton: 'Arrastra en lo vacío por encima de las piezas', room: true },
  { id: 'mes', hand: 'left', pose: 'pinch-pinky', Icon: HeartPulse, name: 'Mes', jp: 'メス', how: 'Pulgar con meñique', what: 'Saca el corazón en su cubo. Repite para devolverlo.', raton: 'Botón Mes', room: true },
  { id: 'shambles', hand: 'left', pose: 'victory', Icon: Shuffle, name: 'Shambles', jp: 'シャンブルズ', how: 'Dos dedos', what: 'Cambia de sitio los targets. Con uno solo, lo trae a tu otra mano.', raton: 'Botón Shambles', room: true },
  { id: 'collapse', hand: 'left', pose: 'fist', Icon: Grab, name: 'Cerrar', jp: '', how: 'Puño, y aguanta', what: 'Cierra el Room. Lo cortado se queda cortado.', raton: 'Botón Room otra vez', room: true },
  { id: 'target', hand: 'right', pose: 'pinch-pinky', Icon: Crosshair, name: 'Target', jp: '', how: 'Apunta, y pulgar con meñique', what: 'Fija o suelta una pieza. En lo vacío, las suelta todas.', raton: 'Toca la pieza' },
  { id: 'takt', hand: 'right', pose: 'pinch-index', Icon: Hand, name: 'Takt', jp: 'タクト', how: 'Apunta, y pulgar con índice', what: 'La mueves sin tocarla. Suéltala andando y sale volando.', raton: 'Arrastra la pieza', room: true },
];

// Eventos del mundo que disparan el texto grande.
export const CALLOUTS = {
  'room-open': { text: 'Room', jp: 'ルーム', pr: 'Se prendió el batey' },
  tajo: { text: 'Amputate', jp: 'アンピュテート', pr: '¡Zumba!', si: 'cut' },
  mes: { text: 'Mes', jp: 'メス', pr: 'Con el corazón en la mano' },
  shambles: { text: 'Shambles', jp: 'シャンブルズ', pr: '¡Wepa!' },
};

export const TUTORIAL = [
  { id: 'hands', title: 'Enseña las dos manos', body: 'A un metro de la cámara y con buena luz. La izquierda manda en cian; la derecha, en amarillo.', Icon: Pointer },
  { id: 'room-open', title: 'Abre tu Room', body: 'Mano izquierda abierta, palma hacia abajo. Aguanta hasta que cierre el anillo.', Icon: CircleDashed },
  { id: 'target-on', title: 'Fija un target', body: 'Con la derecha apunta a una pieza y toca el meñique con el pulgar.', Icon: Crosshair },
  { id: 'cut', title: 'Amputate', body: 'Izquierda: toca el índice con el pulgar. Inclina la mano y cambia el ángulo del machetazo.', Icon: Slice },
  { id: 'mes', title: 'Mes', body: 'Izquierda: pulgar con meñique. Sale el corazón; repite y vuelve a su sitio.', Icon: HeartPulse },
  { id: 'shambles', title: 'Shambles', body: 'Fija dos piezas con la derecha y saca dos dedos con la izquierda.', Icon: Shuffle },
  { id: 'tact-grab', title: 'Takt', body: 'Derecha: pulgar con índice sobre una pieza, y llévatela. Suéltala andando.', Icon: Hand },
  { id: 'room-collapse', title: 'Cierra el Room', body: 'Izquierda: puño, y aguanta hasta que cierre el anillo rojo.', Icon: Grab },
];

// Textos de la guía, los avisos grandes y el tutorial (todo en un sitio para editarlos fácil).
import { Hand, Grab, HeartPulse, Pointer, Shuffle, Slice, Crosshair, CircleDashed, Telescope, Waves, Zap } from 'lucide-react';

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
  { id: 'room', hand: 'left', pose: 'open', Icon: CircleDashed, name: 'Remolino', how: 'Palma hacia abajo, y aguanta', what: 'Abre tu mar. Todo pasa ahí adentro.', raton: 'Botón Remolino, o la tecla espacio' },
  { id: 'amputate', hand: 'left', pose: 'pinch-index', Icon: Slice, name: 'Tajo', how: 'Pulgar con índice', what: 'Corta lo que marcaste. El corte sigue la dirección de tus dedos.', raton: 'Arrastra en lo vacío por encima de las piezas', room: true },
  { id: 'mes', hand: 'left', pose: 'pinch-pinky', Icon: HeartPulse, name: 'Corazonada', how: 'Pulgar con meñique', what: 'Saca el corazón en su cubo. Repite para devolverlo.', raton: 'Botón Corazonada', room: true },
  { id: 'shambles', hand: 'left', pose: 'victory', Icon: Shuffle, name: 'Revolú', how: 'Dos dedos', what: 'Cambia de sitio lo que marcaste. Con uno solo, lo trae a tu otra mano.', raton: 'Botón Revolú', room: true },
  { id: 'kroom', hand: 'left', pose: 'open', Icon: Waves, name: 'Marea Alta', how: 'Con el Remolino abierto, palma hacia arriba, y aguanta', what: 'Despierta la hoja en tu derecha: muévela rápido y corta. Paga la mitad más.', raton: 'Botón Marea Alta', room: true },
  { id: 'collapse', hand: 'left', pose: 'fist', Icon: Grab, name: 'Cerrar', how: 'Puño, y aguanta', what: 'Cierra el Remolino. Lo cortado se queda cortado.', raton: 'Botón Cerrar', room: true },
  { id: 'target', hand: 'right', pose: 'pinch-pinky', Icon: Crosshair, name: 'Echar el ojo', how: 'Apunta, y pulgar con meñique', what: 'Marca o suelta una pieza. En lo vacío, las suelta todas.', raton: 'Toca la pieza' },
  { id: 'takt', hand: 'right', pose: 'pinch-index', Icon: Hand, name: 'Resaca', how: 'Apunta, y pulgar con índice', what: 'La mueves sin tocarla. Suéltala andando y sale volando.', raton: 'Arrastra la pieza', room: true },
  { id: 'scan', hand: 'right', pose: 'victory', Icon: Telescope, name: 'Catalejo', how: 'Dos dedos', what: 'Enseña lo de adentro. Si una pieza esconde tesoro, cortarla paga triple.', raton: 'Botón Catalejo', room: true },
  { id: 'gamma', hand: 'right', pose: 'fist', Icon: Zap, name: 'Candela', how: 'Con una pieza marcada, puño, y aguanta', what: 'Quema por dentro y deja la pieza entera por fuera.', raton: 'Botón Candela', room: true },
];

// Eventos del mundo que disparan el texto grande.
export const CALLOUTS = {
  'room-open': { text: 'Remolino', pr: 'Aquí mandas tú' },
  tajo: { text: 'Tajo', pr: 'Corte limpio', si: 'cut' }, // el nombre de verdad viene en el evento
  mes: { text: 'Corazonada', pr: 'Con el corazón en la mano' },
  shambles: { text: 'Revolú', pr: '¡Se formó!' },
  kroom: { text: 'Marea Alta', pr: 'La hoja despertó' },
  scan: { text: 'Catalejo', pr: 'Se ve lo de adentro' },
  gamma: { text: 'Candela', pr: 'Por fuera, enterita' },
  oleada: { text: 'Oleada', pr: 'Corta lo que salte' },
};

export const TUTORIAL = [
  { id: 'hands', title: 'Enseña las dos manos', body: 'A un metro de la cámara y con buena luz. La izquierda manda en cian; la derecha, en amarillo.', Icon: Pointer },
  { id: 'room-open', title: 'Abre el Remolino', body: 'Mano izquierda abierta, palma hacia abajo. Aguanta hasta que cierre el anillo.', Icon: CircleDashed },
  { id: 'target-on', title: 'Échale el ojo', body: 'Con la derecha apunta a una pieza y toca el meñique con el pulgar.', Icon: Crosshair },
  { id: 'cut', title: 'Tajo', body: 'Izquierda: toca el índice con el pulgar. Inclina la mano y cambia el ángulo del tajo.', Icon: Slice },
  { id: 'mes', title: 'Corazonada', body: 'Izquierda: pulgar con meñique. Sale el corazón; repite y vuelve a su sitio.', Icon: HeartPulse },
  { id: 'shambles', title: 'Revolú', body: 'Marca dos piezas con la derecha y saca dos dedos con la izquierda.', Icon: Shuffle },
  { id: 'tact-grab', title: 'Resaca', body: 'Derecha: pulgar con índice sobre una pieza, y llévatela. Suéltala andando.', Icon: Hand },
  { id: 'room-collapse', title: 'Cierra el Remolino', body: 'Izquierda: puño, y aguanta hasta que cierre el anillo rojo.', Icon: Grab },
];

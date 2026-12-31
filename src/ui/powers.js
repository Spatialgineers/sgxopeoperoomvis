// Textos de la guía, los avisos grandes y el tutorial (todo en un sitio para editarlos fácil).
import { Hand, Grab, HeartPulse, Pointer, Shuffle, Slice, Crosshair, CircleDashed, Telescope, Waves, Zap, Flame, Layers, X, ArrowUpFromLine } from 'lucide-react';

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
  { id: 'gamma', hand: 'right', pose: 'fist', Icon: Flame, name: 'Brasa', how: 'Con una pieza marcada, puño, y aguanta', what: 'Quema por dentro y deja la pieza entera por fuera.', raton: 'Botón Brasa', room: true },
  { id: 'rebana', hand: 'mas', Icon: Layers, name: 'Rebanada', what: 'Tres hojas paralelas de una vez: sale en lascas.', raton: 'Botón, o la tecla L', room: true },
  { id: 'cruz', hand: 'mas', Icon: X, name: 'Cruz', what: 'Dos tajos en equis en el mismo instante.', raton: 'Botón, o la tecla X', room: true },
  { id: 'calambre', hand: 'mas', Icon: Zap, name: 'Calambre', what: 'Una descarga que salta de pieza en pieza.', raton: 'Botón, o la tecla T', room: true },
  { id: 'levanta', hand: 'mas', Icon: ArrowUpFromLine, name: 'Levante', what: 'Sube lo marcado y lo deja flotando. Otra vez, lo baja.', raton: 'Botón, o la tecla U', room: true },
];

/** Los gestos de dedos en la pantalla. */
export const DEDOS = [['Un dedo en lo vacío', 'Tajo'], ['Tocar una pieza', 'Echar el ojo'], ['Doble toque en una pieza', 'Corazonada'], ['Doble toque en lo vacío, o dos dedos', 'Revolú'], ['Dos dedos hacia arriba', 'Marea Alta'], ['Dos dedos hacia abajo', 'Remolino'], ['Dos dedos de lado', 'Tajo a lo marcado'], ['Tres dedos', 'Brasa'], ['Separar dos dedos', 'Acercar']];
/** Rangos del juego, por recompensa en doblones. No son los del SGX Guild. */
export const RANGOS = [[0, 'Polizón'], [1500, 'Grumete'], [5000, 'Marinero'], [12000, 'Timonel'], [25000, 'Contramaestre'], [50000, 'Artillero'], [90000, 'Capitán de goleta'], [150000, 'Leyenda del Mar Revuelto']];
export const PILARES = [['SGX.Story', 'Narrativa, cultura y patrimonio', '#5f8fd0'], ['SGX.Showcase', 'Productos y lugares en 3D y XR', '#00ddff'], ['SGX.Spark', 'Interacción, juego y simulación', '#e0902a'], ['SGX.Stage', 'Espectáculo en vivo y virtual', '#fdcc0d'], ['SGX.System', 'Apps, captura, IA y automatización', '#a8b4c8'], ['SGX.Synthesize', 'Varios pilares juntos, e investigación', '#ffffff']];

// Eventos del mundo que disparan el texto grande.
export const CALLOUTS = {
  'room-open': { text: 'Remolino', pr: 'Aquí mandas tú' },
  tajo: { text: 'Tajo', pr: 'Corte limpio', si: 'cut' }, // el nombre de verdad viene en el evento
  mes: { text: 'Corazonada', pr: 'Con el corazón en la mano' },
  shambles: { text: 'Revolú', pr: '¡Se formó!' },
  kroom: { text: 'Marea Alta', pr: 'La hoja despertó' },
  scan: { text: 'Catalejo', pr: 'Se ve lo de adentro' },
  gamma: { text: 'Brasa', pr: 'Por fuera, enterita' },
  calambre: { text: 'Calambre', pr: 'Salta de una a otra' },
  levante: { text: 'Levante', pr: 'Arriba' },
  enredo: { text: 'Enredo', pr: 'Quieta ahí' },
  apreton: { text: 'Apretón', pr: 'Se cerró el hilo' },
  llamarada: { text: 'Llamarada', pr: '¡Candela!' },
  columna: { text: 'Columna', pr: 'Candela del piso' },
  lluvia: { text: 'Aguacero', pr: 'Se apagó' },
  tranque: { text: 'Tranque', pr: 'Por los tres lados' },
  molino: { text: 'Molino', pr: 'Las tres dan vuelta' },
  ciclon: { text: 'Ciclón', pr: 'Arriba y picadas' },
  trueno: { text: 'Truenazo', pr: '¡Fuácata!' },
  escarcha: { text: 'Escarcha', pr: 'Dale y se rompe' },
  quiebre: { text: 'Quiebre', pr: 'En mil cantos' },
  temblor: { text: 'Temblor', pr: 'Agárrate' },
  huracan: { text: 'Huracán', pr: 'Quédate en el ojo' },
  cantazo: { text: 'Cantazo', pr: '¡Pácata!', mayor: true },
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

/** Los gestos del lector de cuerpo, dichos en cristiano. */
export const CUERPO = [['pega', 'Tira un puño'], ['duro', 'Los dos puños a la vez, o una patada'], ['gancho', 'Un puño hacia arriba'], ['poder', 'Sube los dos brazos'], ['salta', 'Brinca'], ['esquiva', 'Agáchate de lado']];

// Las misiones de esta app para el SGX Pass. Un id no se cambia ni se reusa: de él sale el pago.
// Cada una es algo que la persona HIZO; tope de las reglas del Summit: 80 XP por misión.
export const APP = 'opeope';
export const MISIONES = [
  { id: 'primer-room', xp: 20, es: 'Abre tu primer Remolino', en: 'Open your first Remolino' },
  { id: 'corte-criollo', xp: 30, es: 'Corta una pieza del Almacén', en: 'Cut a piece from the Almacén' },
  { id: 'corazon-de-vuelta', xp: 30, es: 'Saca un corazón y devuélvelo', en: 'Take a heart out and give it back' },
  { id: 'un-solo-tajo', xp: 40, es: 'Corta 3 piezas de un solo tajo', en: 'Cut 3 pieces in one stroke', pista: 'Pon varias en cubierta y arrastra largo' },
  { id: 'shambles-triple', xp: 40, es: 'Haz un Revolú con 3 piezas', en: 'Do a Revolú with 3 pieces' },
  { id: 'cirujano', xp: 60, es: 'Termina el tutorial con las manos', en: 'Finish the hands tutorial' },
  { id: 'pieza-con-tesoro', xp: 40, es: 'Encuentra un tesoro con Catalejo y córtalo', en: 'Find treasure with Catalejo and cut it' },
  { id: 'oleada-de-veinte', xp: 60, es: 'Corta 20 piezas en una oleada', en: 'Cut 20 pieces in one wave' },
];

/** Mira los eventos del mundo y dice qué misión se cumplió. Puro: se prueba sin navegador. */
export function miraMisiones(logra) {
  let tajo = { t: -1, n: 0 };
  return (ev) => {
    if (ev.type === 'room-open') logra('primer-room');
    else if (ev.type === 'cut') {
      if (ev.tesoro) logra('pieza-con-tesoro');
      if (String(ev.def?.id).startsWith('a-')) logra('corte-criollo');
      tajo = ev.t === tajo.t ? { t: ev.t, n: tajo.n + 1 } : { t: ev.t, n: 1 };
      if (tajo.n >= 3) logra('un-solo-tajo');
    } else if (ev.type === 'heart-return') logra('corazon-de-vuelta');
    else if (ev.type === 'shambles' && ev.to.length >= 3) logra('shambles-triple');
    else if (ev.type === 'oleada-fin' && ev.cortadas >= 20) logra('oleada-de-veinte');
    else if (ev.type === 'tutorial-fin') logra('cirujano');
  };
}

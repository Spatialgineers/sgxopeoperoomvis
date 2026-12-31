// Los modos: qué hace tocar una pieza, qué hace arrastrar, sus ataques y qué hace cada gesto del cuerpo.
// Solo datos: los motores están en world.js y poderes.js, y la pinta en src/scene/.
//   ataques: [acción de src/scene/acciones.js, nombre, tecla, qué hace]
//   cuerpo: gesto del lector de Brawlrikua (cuerpo_lector.js) → acción
export const MODOS = {
  corta: { nombre: 'Corte', nota: 'La espada en la mano y el Remolino', dice: 'Modo Corte: arrastra para cortar', remolino: true,
    ataques: [['corta', 'Tajo', 'C'], ['mes', 'Corazonada', 'E'], ['shambles', 'Revolú', 'S'], ['rebana', 'Rebanada', 'L'], ['cruza', 'Cruz', 'X'], ['gamma', 'Brasa', 'G'], ['calambre', 'Calambre', 'T'], ['levanta', 'Levante', 'U'], ['scan', 'Catalejo', 'V'], ['kroom', 'Marea Alta', 'K']],
    cuerpo: { pega: 'corta', duro: 'cruza', gancho: 'levanta', poder: 'room', esquiva: 'shambles', salta: 'calambre' } },
  mueve: { nombre: 'Mover', nota: 'Arrastra las piezas y gira la cámara', dice: 'Modo Mover: arrastra las piezas', remolino: true, ataques: 'corta', cuerpo: 'corta' },
  goma: { nombre: 'Goma', nota: 'El brazo se estira y da cantazos', dice: 'Modo Goma: toca algo y dale un cantazo', toca: 'cantazo',
    ataques: [['cantazo', 'Cantazo', 'C', 'El brazo se estira hasta la pieza y le da. Es de goma: se aplasta y rebota.'], ['rafaga', 'Aguacero', 'A', 'Dieciséis cantazos seguidos con los dos brazos.'], ['gancho', 'Gancho', 'E', 'De abajo hacia arriba: la manda al cielo.'], ['mayor', 'Cantazo Mayor', 'G', 'El puño crece y se lleva todo lo que hay.']],
    cuerpo: { pega: 'cantazo', duro: 'mayor', gancho: 'gancho', poder: 'rafaga', salta: 'gancho', esquiva: 'otra' } },
  hilo: { nombre: 'Hilo', nota: 'Nailon de pesca que enreda y pica', dice: 'Modo Hilo: toca para enredar, arrastra para picar', toca: 'enreda', raya: 'latigo',
    ataques: [['enreda', 'Enredo', 'C', 'Envuelve una pieza hasta que no se puede mover.'], ['trasmallo', 'Trasmallo', 'A', 'Una red que cae y las coge a todas.'], ['titere', 'Títere', 'E', 'Lo enredado cuelga de tu mano y baila contigo.'], ['aprieta', 'Apretón', 'G', 'El hilo se cierra de golpe y lo enredado sale en pedazos.']],
    cuerpo: { pega: 'enreda', duro: 'aprieta', gancho: 'titere', poder: 'trasmallo', salta: 'aprieta', esquiva: 'otra' } },
  candela: { nombre: 'Candela', nota: 'Prende, se riega y deja carbón', dice: 'Modo Candela: toca para prender', toca: 'fogonazo', raya: 'latigazo',
    ataques: [['fogonazo', 'Fogonazo', 'C', 'Una bola de candela a la pieza. Lo que arde prende lo que tiene cerca.'], ['llamarada', 'Llamarada', 'A', 'Una ola de fuego que lo coge todo.'], ['columna', 'Columna', 'E', 'El fuego sale del piso y lo sube.'], ['apaga', 'Aguacero de mayo', 'G', 'Llueve y se apaga.']],
    cuerpo: { pega: 'fogonazo', duro: 'columna', gancho: 'columna', poder: 'llamarada', salta: 'llamarada', esquiva: 'otra' } },
  trinca: { nombre: 'Trinca', nota: 'Tres hojas encadenadas que se siguen', dice: 'Modo Trinca: arrastra y pasan las tres', toca: 'tranca', raya: 'trinca',
    ataques: [['tranca', 'Tranque', 'C', 'Las tres hojas entran por tres lados a la vez.'], ['molino', 'Molino', 'A', 'Giran como aspas y pasan por todas las piezas.'], ['ciclon', 'Ciclón', 'E', 'Las sube girando y las pica en el aire.']],
    cuerpo: { pega: 'tranca', duro: 'molino', gancho: 'ciclon', poder: 'molino', salta: 'ciclon', esquiva: 'otra' } },
  honda: { nombre: 'Honda', nota: 'Bombas, cohetes y pique', dice: 'Modo Honda: hala hacia atrás y suelta', toca: 'tira', hala: true,
    ataques: [['tira', 'Tirar', 'C', 'Le tira a la pieza más entera.'], ['municion', 'Cambiar', 'E', 'Bomba, cohete o pique.'], ['racimo', 'Racimo', 'A', 'Siete tiros de una vez.']],
    cuerpo: { pega: 'tira', duro: 'racimo', gancho: 'municion', poder: 'racimo', salta: 'racimo', esquiva: 'otra' } },
  temporal: { nombre: 'Temporal', nota: 'Rayo, escarcha, temblor y huracán', dice: 'Modo Temporal: toca y cae un rayo', toca: 'truenazo',
    ataques: [['truenazo', 'Truenazo', 'C', 'Un rayo del cielo.'], ['escarcha', 'Escarcha', 'E', 'La congela. Dale después y se rompe en cantos.'], ['temblor', 'Temblor', 'G', 'Sacude el piso y todo sale volando.'], ['huracan', 'Huracán', 'A', 'Las pone a dar vueltas alrededor del ojo.']],
    cuerpo: { pega: 'truenazo', duro: 'temblor', gancho: 'escarcha', poder: 'huracan', salta: 'temblor', esquiva: 'otra' } },
};
for (const m of Object.values(MODOS)) { if (typeof m.ataques === 'string') m.ataques = MODOS[m.ataques].ataques; if (typeof m.cuerpo === 'string') m.cuerpo = MODOS[m.cuerpo].cuerpo; }
export const ORDEN = Object.keys(MODOS);
export const MUNICION = { bomba: { nombre: 'Bomba', color: '#2b3247' }, cohete: { nombre: 'Cohete', color: '#00ddff' }, pique: { nombre: 'Pique', color: '#ff5a2a' } };

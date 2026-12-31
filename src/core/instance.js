// Única instancia del mundo, compartida por la escena, el HUD y el modo debug.
import { createWorld } from './world.js';
import { MESAS } from '../almacen/mesas.js';
import { defDe } from '../almacen/catalogo.js';

import { conPoderes } from './poderes.js';

export const world = conPoderes(createWorld(MESAS[0].piezas.map(([id, n]) => defDe(id, n))));

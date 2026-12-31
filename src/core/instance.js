// Única instancia del mundo, compartida por la escena, el HUD y el modo debug.
import { createWorld } from './world.js';
import { MESAS } from '../almacen/mesas.js';
import { defDe } from '../almacen/catalogo.js';

export const world = createWorld(MESAS[0].piezas.map(([id, n]) => defDe(id, n)));

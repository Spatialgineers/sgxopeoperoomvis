// ==========================================
// MODO ?debug — probar sin cámara
// En la consola: __ope.pose([{ hand: 'left', pose: 'open', orient: 'down' }]) mantiene una pose,
// __ope.release() la quita, __ope.hold(spec, ms) la mantiene un rato (promesa).
// ==========================================
import { tracker } from '../core/handTracker.js';
import { world } from '../core/instance.js';
import { hands, sceneRefs, CURSOR } from '../scene/Controller.jsx';
import { cuerpo, mira } from '../core/cuerpo.js';
import { acciones } from '../scene/acciones.js';
import { elImpacto } from '../scene/Impacto.jsx';
import { hud, bus } from '../core/store.js';
import { makeHand, makeResult, SYNTHETIC_POSES, SYNTHETIC_ORIENTS } from './syntheticHand.js';

export function installDebugHooks() {
  let timer = null;
  let current = [];
  const pump = () => tracker.inject(makeResult(current));

  const events = [];
  bus.on((ev) => { if (ev.type !== 'pose') events.push(`${ev.type}${ev.log ? ': ' + ev.log : ''}`); });

  const api = {
    world, hands, hud, tracker, bus, impacto: elImpacto, cuerpo, mira, acciones,
    camara: () => sceneRefs.camera,
    escena: () => sceneRefs.scene,
    events, // historial de eventos del mundo (para pruebas)
    renderInfo: () => ({ ...sceneRefs.gl?.info.render }),
    poses: SYNTHETIC_POSES,
    orients: SYNTHETIC_ORIENTS,
    pose(spec) {
      current = spec;
      if (!timer) timer = setInterval(pump, 33);
      pump();
    },
    release() {
      current = [];
      pump();
    },
    hold(spec, ms = 400) {
      api.pose(spec);
      return new Promise((r) => setTimeout(r, ms));
    },
    /** Posición (0..1, vista espejo) donde el cursor apunta a la entidad `id`. */
    screenOf(id) {
      const e = world.entities.find((x) => x.id === id);
      const cam = sceneRefs.camera;
      if (!e || !cam) return null;
      const p = e.pos.clone().project(cam);
      const g = CURSOR.gain, v = CURSOR.visor; // inverso del mapeo del Controller
      return [0.5 + (p.x - v.x) / v.w / (2 * g), 0.5 - (p.y - v.y) / v.h / (2 * g)];
    },
    /** Devuelve `spec` con `at` ajustado para que el cursor de esa mano caiga sobre la entidad `id`. */
    aimAt(spec, id) {
      const target = api.screenOf(id);
      if (!target) return spec;
      const lm = makeHand({ ...spec, at: [0.5, 0.5] }).landmarks;
      const a = spec.hand === 'left'
        ? { x: lm[9].x, y: lm[9].y }
        : { x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 };
      return { ...spec, at: [0.5 + target[0] - (1 - a.x), 0.5 + target[1] - a.y] };
    },
  };
  window.__ope = api;
  return api;
}

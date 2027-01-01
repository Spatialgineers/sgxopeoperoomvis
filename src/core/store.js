// ==========================================
// PUENTE 3D ↔ UI
// `hud`: instantánea pequeña para React (useSyncExternalStore).
// `bus`: eventos sueltos (cortes, Shambles, etc.) para efectos, sonido, textos y tutorial.
// ==========================================
import { useSyncExternalStore } from 'react';

function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      let changed = false;
      for (const k in patch) {
        if (state[k] !== patch[k]) { changed = true; break; }
      }
      if (!changed) return;
      state = { ...state, ...patch };
      subs.forEach((fn) => fn());
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
  };
}

export const hud = createStore({
  roomActive: false,
  kroom: false,
  alcanza: '', // con profundidad fija, la pieza que toca la hoja
  modo: 'corta',
  oleada: -1, // segundos que quedan; -1: no hay
  recompensa: 0,
  combo: 0,
  targets: 0,
  tact: false,
  piezas: 3,
  version: 0,
  log: 'Sistema listo',
  logId: 0,
  left: 'none',
  right: 'none',
  leftPalmDown: false,
});

export const useHud = (select) => useSyncExternalStore(hud.subscribe, () => select(hud.get()));

const listeners = new Set();
export const bus = {
  emit(ev) { listeners.forEach((fn) => fn(ev)); },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

export function pushLog(log) {
  if (log) hud.set({ log, logId: hud.get().logId + 1 });
}

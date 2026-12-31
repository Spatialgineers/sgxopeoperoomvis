// Lo que sale encima de la escena: el grito de cada técnica, el destello y el tutorial.
import { useEffect, useState } from 'react';
import { BadgeCheck, Skull, X } from 'lucide-react';
import { bus, hud, useHud } from '../core/store.js';
import { CALLOUTS, TUTORIAL } from './powers.js';

let n = 0;
export function Grito() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let timer, corto = -1;
    const off = bus.on((ev) => {
      if (ev.type === 'cut') corto = ev.t;
      const g = CALLOUTS[ev.type];
      if (!g || (g.si && corto !== ev.t) || (g.mayor && ev.fuerza <= 2 && ev.combo % 4)) return; // los cantazos sueltos no se gritan todos // un tajo al aire no se grita
      clearTimeout(timer);
      setC({ ...g, text: ev.nombre ?? (ev.fuerza > 2 ? 'Cantazo Mayor' : g.text), pr: ev.combo > 1 ? `Combo x${ev.combo}` : g.pr, oro: ev.kroom || ev.type === 'kroom', id: ++n });
      timer = setTimeout(() => setC(null), 1200);
    });
    return () => { off(); clearTimeout(timer); };
  }, []);
  return c && (
    <div key={c.id} className={`grito ${c.oro ? 'dorado' : ''} ${c.text.length > 9 ? 'largo' : ''}`} aria-live="polite">
      <strong>{c.text.replace(/O/g, 'o')}</strong><em>{c.pr}</em>
    </div>
  );
}

const COLOR = { shambles: 'cian', tajo: 'blanco', mes: 'rojo', gamma: 'verde', kroom: 'blanco' };
export function Destello() {
  const [f, setF] = useState(null);
  useEffect(() => {
    let timer;
    const off = bus.on((ev) => {
      if (!COLOR[ev.type]) return;
      clearTimeout(timer);
      setF({ k: COLOR[ev.type], id: ++n });
      timer = setTimeout(() => setF(null), 400);
    });
    return () => { off(); clearTimeout(timer); };
  }, []);
  return f && <div key={f.id} className={`destello ${f.k}`} />;
}

const KEY = 'ope-tutorial-done';
export const tutorialHecho = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const marca = () => { try { localStorage.setItem(KEY, '1'); } catch { /* ventana privada */ } };

/** Avanza solo cuando haces cada poder de verdad. */
export function Tutorial({ onClose }) {
  const [paso, setPaso] = useState(0);
  const t = TUTORIAL[paso], fin = !t;
  useEffect(() => {
    if (fin) { marca(); bus.emit({ type: 'tutorial-fin' }); return; }
    const sigue = () => setPaso((s) => s + 1);
    if (t.id === 'hands') {
      const mira = () => { const { left, right } = hud.get(); if (left !== 'none' && right !== 'none') sigue(); };
      mira();
      return hud.subscribe(mira);
    }
    return bus.on((ev) => { if (ev.type === t.id) sigue(); });
  }, [paso, t, fin]);
  const Icon = fin ? BadgeCheck : t.Icon;
  return (
    <aside className="tutorial cut" aria-live="polite">
      <Icon className="ico" aria-hidden="true" />
      <div>
        <h3>{fin ? 'Capitanía ganada' : t.title}<small>{Math.min(paso + 1, TUTORIAL.length)}/{TUTORIAL.length}</small></h3>
        <p>{fin ? 'Ya mandas en tu Remolino. Pide una oleada y sube tu recompensa.' : t.body}</p>
        <div className="barra" style={{ '--v': paso / TUTORIAL.length }} />
      </div>
      <button className="icono" aria-label={fin ? 'Cerrar' : 'Saltar el tutorial'} onClick={() => { marca(); onClose(); }}><X className="ico" /></button>
    </aside>
  );
}

/** El cartel: lo que ofrecen por tu cabeza. Son doblones del juego; el XP del SGX Pass va aparte. */
export function Cartel() {
  const r = useHud((s) => s.recompensa), combo = useHud((s) => s.combo), oleada = useHud((s) => s.oleada);
  return (
    <div className="cartel" role="status" aria-label={`Recompensa: ${r} doblones`}>
      <b>Se busca</b>
      <Skull className="ico" aria-hidden="true" />
      <strong>{r.toLocaleString('es-PR')}</strong><small>doblones</small>
      {combo > 1 && <i key={combo}>x{combo}</i>}
      {oleada >= 0 && <em>{oleada} s</em>}
    </div>
  );
}

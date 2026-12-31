// Lo que sale encima de la escena: el grito de cada técnica, el destello y el tutorial.
import { useEffect, useState } from 'react';
import { BadgeCheck, X } from 'lucide-react';
import { bus, hud } from '../core/store.js';
import { CALLOUTS, TUTORIAL } from './powers.js';

let n = 0;
export function Grito() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let timer, corto = -1;
    const off = bus.on((ev) => {
      if (ev.type === 'cut') corto = ev.t;
      const g = CALLOUTS[ev.type];
      if (!g || (g.si && corto !== ev.t)) return; // un tajo al aire no se grita
      clearTimeout(timer);
      setC({ ...g, id: ++n });
      timer = setTimeout(() => setC(null), 1200);
    });
    return () => { off(); clearTimeout(timer); };
  }, []);
  return c && (
    <div key={c.id} className="grito" aria-live="polite">
      <span lang="ja">{c.jp}</span><strong>{c.text.replace(/O/g, 'o')}</strong><em>{c.pr}</em>
    </div>
  );
}

const COLOR = { shambles: 'cian', tajo: 'blanco', mes: 'rojo' };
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
        <h3>{fin ? 'Cirujano graduado' : t.title}<small>{Math.min(paso + 1, TUTORIAL.length)}/{TUTORIAL.length}</small></h3>
        <p>{fin ? 'Ya dominas la Ope Ope. Ahora busca algo bueno en el Almacén.' : t.body}</p>
        <div className="barra" style={{ '--v': paso / TUTORIAL.length }} />
      </div>
      <button className="icono" aria-label={fin ? 'Cerrar' : 'Saltar el tutorial'} onClick={() => { marca(); onClose(); }}><X className="ico" /></button>
    </aside>
  );
}

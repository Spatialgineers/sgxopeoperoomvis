// Tutorial guiado: avanza solo cuando haces cada poder de verdad.
import { useEffect, useState } from 'react';
import { bus, hud } from '../core/store.js';
import { TUTORIAL } from './powers.js';

const KEY = 'ope-tutorial-done';
export const tutorialDone = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const markDone = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } };

export function Tutorial({ onClose }) {
  const [step, setStep] = useState(0);
  const current = TUTORIAL[step];
  const finished = step >= TUTORIAL.length;

  useEffect(() => {
    if (finished) { markDone(true); return; }
    const advance = () => setStep((s) => s + 1);
    if (current.id === 'hands') {
      const check = () => {
        const { left, right } = hud.get();
        if (left !== 'none' && right !== 'none') advance();
      };
      check();
      return hud.subscribe(check);
    }
    return bus.on((ev) => { if (ev.type === current.id) advance(); });
  }, [step, current, finished]);

  const skip = () => { markDone(true); onClose(); };

  return (
    <aside className="tutorial panel" aria-live="polite">
      <div className="tutorial-head">
        <span className="eyebrow">Tutorial · {Math.min(step + 1, TUTORIAL.length)}/{TUTORIAL.length}</span>
        <button className="link" onClick={skip}>{finished ? 'Cerrar' : 'Saltar'}</button>
      </div>
      {finished ? (
        <div className="tutorial-body">
          <div className="tutorial-glyph">⚕️</div>
          <div>
            <h3>Cirujano de la Muerte</h3>
            <p>Dominaste los poderes de la Ope Ope no Mi. La guía queda en el botón «Poderes».</p>
          </div>
        </div>
      ) : (
        <div className="tutorial-body" key={current.id}>
          <div className="tutorial-glyph">{current.glyph}</div>
          <div>
            <h3>{current.title}</h3>
            <p>{current.body}</p>
          </div>
        </div>
      )}
      <div className="dots">
        {TUTORIAL.map((t, i) => <span key={t.id} className={i < step ? 'done' : i === step ? 'now' : ''} />)}
      </div>
    </aside>
  );
}

// Texto grande estilo anime + destello de pantalla.
import { useEffect, useState } from 'react';
import { bus } from '../core/store.js';
import { CALLOUTS } from './powers.js';

let calloutId = 0;

export function Callout() {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    let timer;
    const off = bus.on((ev) => {
      const c = CALLOUTS[ev.type];
      if (!c) return;
      clearTimeout(timer);
      setCurrent({ ...c, id: ++calloutId });
      timer = setTimeout(() => setCurrent(null), c.small ? 700 : 1100);
    });
    return () => { off(); clearTimeout(timer); };
  }, []);
  if (!current) return null;
  return (
    <div key={current.id} className={`callout ${current.small ? 'small' : ''}`} aria-live="polite">
      {current.jp && <span className="callout-jp">{current.jp}</span>}
      <span className="callout-text" data-text={current.text}>{current.text}</span>
    </div>
  );
}

export function Flash() {
  const [flash, setFlash] = useState(null);
  useEffect(() => {
    let timer;
    const off = bus.on((ev) => {
      const kind = ev.type === 'shambles' ? 'cyan' : ev.type === 'cut' ? 'white' : ev.type === 'mes' ? 'red' : null;
      if (!kind) return;
      clearTimeout(timer);
      setFlash({ kind, id: Math.random() });
      timer = setTimeout(() => setFlash(null), 400);
    });
    return () => { off(); clearTimeout(timer); };
  }, []);
  return flash ? <div key={flash.id} className={`flash flash-${flash.kind}`} /> : null;
}

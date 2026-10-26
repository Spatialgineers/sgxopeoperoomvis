// HUD: título + registro, estado, botones y guía de poderes.
import { useState } from 'react';
import { useHud } from '../core/store.js';
import { POWERS } from './powers.js';

export function TitleLog() {
  const log = useHud((s) => s.log);
  const logId = useHud((s) => s.logId);
  return (
    <header className="title panel">
      <div className="title-mark" aria-hidden="true">⚕</div>
      <div>
        <h1>Ope Ope <span>no Mi</span></h1>
        <p key={logId} className="log">{log}</p>
      </div>
    </header>
  );
}

export function StatusBar({ onReset, onToggleGuide, guideOpen, onTutorial, muted, onToggleMute }) {
  const roomActive = useHud((s) => s.roomActive);
  const targets = useHud((s) => s.targets);
  const tact = useHud((s) => s.tact);
  return (
    <div className="status">
      <div className="chips" role="status">
        <span className={`chip room ${roomActive ? 'on' : ''}`}><i />ROOM {roomActive ? 'ON' : 'OFF'}</span>
        <span className={`chip targets ${targets ? 'on' : ''}`}>◎ Targets {targets}</span>
        {tact && <span className="chip tact on">Takt</span>}
      </div>
      <div className="buttons">
        <button className={guideOpen ? 'active' : ''} onClick={onToggleGuide} aria-expanded={guideOpen}>Poderes</button>
        <button onClick={onTutorial}>Tutorial</button>
        <button onClick={onToggleMute} aria-pressed={!muted}>{muted ? 'Sonido: no' : 'Sonido: sí'}</button>
        <button onClick={onReset}>Restaurar</button>
      </div>
    </div>
  );
}

function PowerRow({ p, activePose, roomActive }) {
  const live = activePose === p.pose;
  const locked = p.room && !roomActive;
  return (
    <li className={`power ${live ? 'live' : ''} ${locked ? 'locked' : ''}`}>
      <span className="glyph" aria-hidden="true">{p.glyph}</span>
      <div>
        <div className="power-name">{p.name}{p.jp && <small>{p.jp}</small>}</div>
        <div className="power-how">{p.how}</div>
        <div className="power-what">{p.what}</div>
      </div>
    </li>
  );
}

export function PowerGuide() {
  const left = useHud((s) => s.left);
  const right = useHud((s) => s.right);
  const roomActive = useHud((s) => s.roomActive);
  const [tab, setTab] = useState('left');
  const list = POWERS.filter((p) => p.hand === tab);
  return (
    <section className="guide panel" aria-label="Guía de poderes">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'left'} className={tab === 'left' ? 'active left' : ''} onClick={() => setTab('left')}>Izquierda · Poder</button>
        <button role="tab" aria-selected={tab === 'right'} className={tab === 'right' ? 'active right' : ''} onClick={() => setTab('right')}>Derecha · Mando</button>
      </div>
      <ul>
        {list.map((p) => <PowerRow key={p.id} p={p} activePose={tab === 'left' ? left : right} roomActive={roomActive} />)}
      </ul>
      {!roomActive && <p className="hint">Los poderes en gris necesitan un ROOM activo.</p>}
    </section>
  );
}

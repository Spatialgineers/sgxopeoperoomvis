// La portada: el nombre, las dos maneras de entrar y qué pasó si la cámara no abrió.
import { Camera, MousePointer2, PersonStanding } from 'lucide-react';
import { AVISO, OBRA } from './aviso.js';

const ESTADO = { idle: '', loading: 'cargando…', ready: 'lista', error: 'falló' };

export function Inicio({ phase, status, error, onCamara, onCuerpo, onSin }) {
  const carga = phase === 'loading';
  return (
    <div className="inicio">
      <div className="titulo">
        {/* en Cromo la mayúscula y la minúscula son dos dibujos de la misma letra: se escogen a mano */}
        <h1 aria-label={OBRA}>MaR <br />ReVueLTo</h1>
        <b>Un homenaje de The Highgineer</b>
      </div>
      <div className="entrada cut">
        <p>Abre un Remolino en plena cubierta y corta el botín con las manos: cofres, cañones, barcos enteros. Estira el brazo, enreda, prende y tira bombas: nada se rompe de verdad, pero tu recompensa sube.</p>
        {error && <div className="aviso-mal" role="alert">{error}</div>}
        <div className="botones">
          <button className="acc cut" onClick={onCamara} disabled={carga}><Camera className="ico" />{carga ? 'Izando velas…' : error ? 'Tratar otra vez' : 'Entrar con las manos'}</button>
          <button className="sec cut" onClick={onCuerpo} disabled={carga}><PersonStanding className="ico" />Pelear con el cuerpo</button>
          <button className="sec cut" onClick={onSin} disabled={carga}><MousePointer2 className="ico" />Sin cámara</button>
        </div>
        <p className="chico">{carga ? `Cámara ${ESTADO[status.camera]} · modelo de manos ${ESTADO[status.model]}` : 'Tu cámara se procesa en este equipo. No se graba ni se envía.'}</p>
      </div>
      <p className="credito"><b>{AVISO.corto}</b> <span>{AVISO.largo}</span></p>
    </div>
  );
}

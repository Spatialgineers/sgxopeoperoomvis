// La portada: el nombre, las dos maneras de entrar y qué pasó si la cámara no abrió.
import { Camera, MousePointer2 } from 'lucide-react';

const ESTADO = { idle: '', loading: 'cargando…', ready: 'lista', error: 'falló' };

export function Inicio({ phase, status, error, onCamara, onSin }) {
  const carga = phase === 'loading';
  return (
    <div className="inicio">
      <div className="titulo">
        {/* en Cromo la mayúscula y la minúscula son dos dibujos: la «o» chica es la que se lee como O */}
        <h1 aria-label="Ope Ope Room">oPe oPe<br />RooM</h1>
        <b>Edición pirata</b>
      </div>
      <div className="entrada cut">
        <p>Abre un Room en plena cubierta y corta el botín con las manos: cofres, cañones, barcos enteros. Nada se rompe de verdad, pero tu recompensa sube.</p>
        {error && <div className="aviso-mal" role="alert">{error}</div>}
        <div className="botones">
          <button className="acc cut" onClick={onCamara} disabled={carga}><Camera className="ico" />{carga ? 'Izando velas…' : error ? 'Tratar otra vez' : 'Entrar con las manos'}</button>
          <button className="sec cut" onClick={onSin} disabled={carga}><MousePointer2 className="ico" />Sin cámara</button>
        </div>
        <p className="chico">{carga ? `Cámara ${ESTADO[status.camera]} · modelo de manos ${ESTADO[status.model]}` : 'Tu cámara se procesa en este equipo. No se graba ni se envía.'}</p>
      </div>
      <p className="credito">Mundo y piezas originales de Spatialgineers. Proyecto de fans, sin relación con One Piece (© Eiichiro Oda / Shueisha, Toei Animation).</p>
    </div>
  );
}

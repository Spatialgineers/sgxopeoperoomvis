// Pantalla de inicio: permiso de cámara, carga del modelo y errores.
const STATUS_TEXT = { idle: 'En espera', loading: 'Cargando…', ready: 'Listo', error: 'Error' };

function Step({ label, state }) {
  return (
    <li className={`step ${state}`}>
      <span className="dot" />
      {label}
      <em>{STATUS_TEXT[state]}</em>
    </li>
  );
}

export function StartScreen({ phase, status, error, onStart, debug }) {
  const busy = phase === 'loading';
  return (
    <div className="start">
      <div className="start-card">
        <div className="start-jp" aria-hidden="true">オペオペの実</div>
        <h1>Ope Ope<span>no Mi</span></h1>
        <p className="tagline">Abre tu ROOM y opera el mundo con las manos.</p>

        <ul className="steps">
          <Step label="Cámara" state={status.camera} />
          <Step label="Modelo de manos" state={status.model} />
        </ul>

        {error && (
          <div className="error" role="alert">
            <strong>No pudimos empezar.</strong> {error}
          </div>
        )}

        <button className="cta" onClick={onStart} disabled={busy} autoFocus>
          {busy ? 'Preparando quirófano…' : error ? 'Reintentar' : debug ? 'Entrar sin cámara (debug)' : 'Abrir ROOM'}
        </button>

        <p className="privacy">
          Tu cámara se procesa en este dispositivo. No se graba ni se envía nada.
          Mejor con buena luz, ambas manos visibles y a ~1 m de la pantalla.
        </p>
      </div>
      <footer className="credits">
        Proyecto de fans inspirado en <em>One Piece</em> © Eiichiro Oda / Shueisha / Toei Animation · Un experimento de Spatialgineers
      </footer>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Boxes, CircleDashed, Compass, Crosshair, HeartPulse, RotateCcw, Shuffle, Skull, Slice, Swords, Telescope, Video, VideoOff, Volume2, VolumeX, Waves, Zap } from 'lucide-react';
import { Scene } from './scene/Scene.jsx';
import { acciones } from './scene/acciones.js';
import { Inicio } from './ui/Inicio.jsx';
import { Camara } from './ui/Camara.jsx';
import { Cartel, Destello, Grito, Tutorial, tutorialHecho } from './ui/Encima.jsx';
import { PanelAlmacen, PanelLugar, PanelMesa, PanelPoderes } from './ui/Paneles.jsx';
import { Sello } from './pase/Sello.jsx';
import { tracker } from './core/handTracker.js';
import { unlockAudio, isMuted, setMuted, setCoqui, isCoqui } from './core/audio.js';
import { cargaCatalogo } from './almacen/catalogo.js';
import { pushLog, useHud } from './core/store.js';

const Q = new URLSearchParams(location.search), DEBUG = Q.has('debug'), PRUEBA = Q.has('prueba'); // ?prueba: el 3D quieto, para medir tamaños de ventana
const guardado = (k, def) => { try { return localStorage.getItem(k) ?? def; } catch { return def; } };
const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ventana privada */ } };

const TECLAS = [
  { id: 'mesa', nombre: 'Botín', Icon: Skull },
  { id: 'almacen', nombre: 'Almacén', Icon: Boxes },
  { id: 'poderes', nombre: 'Poderes', Icon: Slice },
  { id: 'lugar', nombre: 'Lugar', Icon: Compass },
];

function Barra({ callado }) {
  const room = useHud((s) => s.roomActive), kroom = useHud((s) => s.kroom), oleada = useHud((s) => s.oleada >= 0), targets = useHud((s) => s.targets), piezas = useHud((s) => s.piezas), log = useHud((s) => s.log), logId = useHud((s) => s.logId);
  return (
    <div className="mando">
      {!callado && <p key={logId} className="dice" role="status">{log}</p>}
      <div className="accion cut">
        <button className="acc cut" aria-pressed={room} onClick={acciones.room}><CircleDashed className="ico" />{room ? 'Cerrar' : 'Remolino'}</button>
        <button className="op cut" disabled={!room} onClick={acciones.corta}><Slice className="ico" /><span>Tajo</span></button>
        <button className="op cut" disabled={!room} onClick={acciones.mes}><HeartPulse className="ico" /><span>Corazonada</span></button>
        <button className="op cut" disabled={!room} onClick={acciones.shambles}><Shuffle className="ico" /><span>Revolú</span></button>
        <button className="op cut mas" disabled={!room} aria-label="Catalejo" title="Catalejo (V)" onClick={acciones.scan}><Telescope className="ico" /></button>
        <button className="op cut mas" disabled={!room} aria-label="Candela" title="Candela (G)" onClick={acciones.gamma}><Zap className="ico" /></button>
        <button className="op cut mas" disabled={!room} aria-label="Marea Alta" title="Marea Alta (K)" aria-pressed={kroom} onClick={acciones.kroom}><Waves className="ico" /></button>
        <button className="op cut mas" aria-label="Oleada" title="Oleada (O)" aria-pressed={oleada} onClick={acciones.oleada}><Swords className="ico" /></button>
        <span className="cuenta" title="Piezas marcadas y pedazos en cubierta"><Crosshair className="ico" />{targets}<i>/</i>{piezas}</span>
        <button className="icono" aria-label="Restaurar" title="Restaurar (R)" onClick={acciones.restaura}><RotateCcw className="ico" /></button>
      </div>
    </div>
  );
}

export default function App() {
  const [phase, setPhase] = useState('intro'); // intro | loading | running
  const [status, setStatus] = useState({ camera: 'idle', model: 'idle' });
  const [error, setError] = useState(null);
  const [camara, setCamara] = useState(false);
  const [verCam, setVerCam] = useState(true);
  const [panel, setPanel] = useState(null);
  const [tutorial, setTutorial] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [coqui, setCoquiState] = useState(isCoqui());
  const [lugar, setLugar] = useState(() => guardado('ope-lugar', 'cubierta'));
  const [real, setReal] = useState(false);
  const room = useHud((s) => s.roomActive);

  const abre = useCallback((conCamara) => {
    setCamara(conCamara);
    setPhase('running');
    setTutorial(conCamara && !tutorialHecho());
    // en pantalla grande el panel abre de una vez; en el teléfono la escena va primero
    setPanel(!conCamara && window.innerWidth >= 1024 ? 'mesa' : null);
    pushLog(conCamara ? 'Enseña las manos' : 'Abre el Remolino y arrastra para cortar');
    cargaCatalogo();
  }, []);

  const conCamara = useCallback(async () => {
    unlockAudio();
    setError(null);
    setPhase('loading');
    try {
      if (DEBUG) (await import('./debug/debugHooks.js')).installDebugHooks();
      else await tracker.start((s) => setStatus((prev) => ({ ...prev, ...s })));
      abre(true);
    } catch (e) {
      console.error(e);
      setError(e.message || String(e));
      setPhase('intro');
    }
  }, [abre]);
  const sinCamara = () => { unlockAudio(); abre(false); };

  useEffect(() => () => tracker.stop(), []);

  useEffect(() => {
    if (PRUEBA) window.sgx = { va: (id) => { if (id === 'inicio') { setPhase('intro'); setPanel(null); return; } abre(true); setTutorial(id === 'manos'); setPanel(TECLAS.some((t) => t.id === id) ? id : null); } };
  }, [abre]);

  const silencio = () => { setMuted(!muted); setMutedState(!muted); };
  const running = phase === 'running';

  useEffect(() => {
    if (!running) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, sgx-pass')) return;
      const k = e.key.toLowerCase();
      if (k === ' ' && !e.target.closest?.('button')) { e.preventDefault(); acciones.room(); }
      else if (k === 'c') acciones.corta();
      else if (k === 'e') acciones.mes();
      else if (k === 's') acciones.shambles();
      else if (k === 'v') acciones.scan();
      else if (k === 'g') acciones.gamma();
      else if (k === 'k') acciones.kroom();
      else if (k === 'o') acciones.oleada();
      else if (k === 'r') acciones.restaura();
      else if (k === 'm') silencio();
      else if (k === 'escape') setPanel(null);
      else if (TECLAS[k - 1]) setPanel((p) => (p === TECLAS[k - 1].id ? null : TECLAS[k - 1].id));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <div className={`aparato muelle ${running ? '' : 'sola'}`} data-mazo={panel ? 'abierto' : 'cerrado'}>
        <section className="escena" aria-label="Escena 3D"><Scene lugar={lugar} real={real && camara && running} quieto={PRUEBA} /></section>
        <header className="estado">
          <p className="nombre"><img src="./brand/spatialgineers-logo.png" alt="Spatialgineers" width="28" height="28" />{running && <span aria-label="Mar Revuelto">MaR ReVueLTo</span>}</p>
          <span className={`led ${room ? '' : 'alerta'}`}>{room ? 'Remolino abierto' : running ? 'Mar en calma' : 'SGX.Spark'}</span>
          <span className="marca">Spatialgineers // SGX.Spark</span>
          <div className="fin">
            {running && camara && <button className="icono" aria-pressed={verCam} aria-label="Ver mi cámara" onClick={() => setVerCam(!verCam)}>{verCam ? <Video className="ico" /> : <VideoOff className="ico" />}</button>}
            <button className="icono" aria-label={muted ? 'Prender el sonido' : 'Apagar el sonido'} onClick={silencio}>{muted ? <VolumeX className="ico" /> : <Volume2 className="ico" />}</button>
          </div>
        </header>
        <div className="libre">
          <div className="arriba">{running && camara && verCam && <Camara />}{running && <Cartel />}</div>
          <div className="hueco" id="hueco" />
          {running && <div className="abajo">{tutorial && <Tutorial onClose={() => setTutorial(false)} />}<Barra callado={tutorial} /></div>}
        </div>
        {running && (
          <>
            <aside className="mazo" aria-label={TECLAS.find((t) => t.id === panel)?.nombre}>
              <div className="paneles">
                {panel === 'mesa' && <PanelMesa />}
                {panel === 'almacen' && <PanelAlmacen />}
                {panel === 'poderes' && <PanelPoderes camara={camara} onTutorial={() => { setTutorial(false); requestAnimationFrame(() => setTutorial(true)); }} />}
                {panel === 'lugar' && <PanelLugar lugar={lugar} onLugar={(l) => { setLugar(l); guarda('ope-lugar', l); }} coqui={coqui} onCoqui={(v) => { setCoqui(v); setCoquiState(v); }} camara={camara} real={real} onReal={setReal} />}
              </div>
            </aside>
            <nav className="botonera" style={{ '--cols': 4 }} aria-label="Secciones">
              {TECLAS.map(({ id, nombre, Icon }, i) => (
                <button key={id} className="tecla cut" aria-selected={panel === id} aria-expanded={panel === id} onClick={() => setPanel(panel === id ? null : id)}><Icon className="ico" />{nombre}<kbd>{i + 1}</kbd></button>
              ))}
            </nav>
          </>
        )}
      </div>
      {!running && <Inicio phase={phase} status={status} error={error} onCamara={conCamara} onSin={sinCamara} />}
      <Destello />
      <Grito />
      <div className="marco" aria-hidden="true" />
      <Sello guardado={running} />
    </>
  );
}

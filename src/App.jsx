import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Boxes, ChevronUp, CircleDashed, Compass, Crosshair, Eye, EyeOff, PersonStanding, RotateCcw, Skull, Slice, Swords, Video, VideoOff, Volume2, VolumeX } from 'lucide-react';
import { DE_ATAQUE, DE_MODO } from './ui/iconos.js';
import { MODOS, ORDEN } from './core/modos.js';
import { alCuerpo, apagaCuerpo, cuerpo, olvidaCuerpo, prendeCuerpo } from './core/cuerpo.js';
import { Scene } from './scene/Scene.jsx';
import { acciones } from './scene/acciones.js';
import { Inicio } from './ui/Inicio.jsx';
import { Camara } from './ui/Camara.jsx';
import { Cartel, Destello, Grito, Tutorial, tutorialHecho } from './ui/Encima.jsx';
import { PanelAlmacen, PanelCodice, PanelLugar, PanelMesa, PanelPoderes } from './ui/Paneles.jsx';
import { Sello } from './pase/Sello.jsx';
import { tracker } from './core/handTracker.js';
import { ponTierra, unlockAudio, isMuted, setMuted, setCoqui, isCoqui } from './core/audio.js';
import { cargaCatalogo } from './almacen/catalogo.js';
import { ponLook } from './scene/toon.js';
import { world } from './core/instance.js';
import { bus, pushLog, useHud } from './core/store.js';

const Q = new URLSearchParams(location.search), DEBUG = Q.has('debug'), PRUEBA = Q.has('prueba'); // ?prueba: el 3D quieto, para medir tamaños de ventana
const guardado = (k, def) => { try { return localStorage.getItem(k) ?? def; } catch { return def; } };
const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ventana privada */ } };

/** Universo de las piezas y del mundo, look, línea del corte y rendimiento. */
const AJUSTE = { piezas: 'anime', mundo: 'anime', lapiz: false, look: 'pintada', linea: true, angulo: null, fondo: null, ligero: false };
const TECLAS = [
  { id: 'mesa', nombre: 'Botín', Icon: Skull },
  { id: 'almacen', nombre: 'Almacén', Icon: Boxes },
  { id: 'poderes', nombre: 'Poderes', Icon: Slice },
  { id: 'lugar', nombre: 'Mundo', Icon: Compass },
  { id: 'codice', nombre: 'Códice', Icon: BookOpen },
];

const TOPE_TEXTO = 4; // con más ataques que estos, van solo los íconos
function Barra({ callado, camara, conCuerpo, onCuerpo }) {
  const room = useHud((s) => s.roomActive), modo = useHud((s) => s.modo), kroom = useHud((s) => s.kroom), oleada = useHud((s) => s.oleada >= 0), targets = useHud((s) => s.targets), piezas = useHud((s) => s.piezas), log = useHud((s) => s.log), logId = useHud((s) => s.logId);
  const alcanza = useHud((s) => s.alcanza), [abierto, setAbierto] = useState(false), M = MODOS[modo], Im = DE_MODO[modo];
  useEffect(() => { setAbierto(false); }, [modo]);
  return (
    <div className="mando">
      {!callado && !abierto && <p key={logId} className="dice" role="status">{log}</p>}
      {alcanza && modo === 'corta' && !abierto && <p className="dice fondo">Hoja a {world.fondo?.toFixed(1)} · alcanza {alcanza}</p>}
      {abierto && (
        <div className="modos cut" role="menu" aria-label="Modos">
          {ORDEN.map((id) => { const I = DE_MODO[id]; return <button key={id} role="menuitemradio" aria-checked={modo === id} aria-pressed={modo === id} className="op cut" onClick={() => { acciones.modo(id); setAbierto(false); }}><I className="ico" /><b>{MODOS[id].nombre}</b><small>{MODOS[id].nota}</small></button>; })}
        </div>
      )}
      <div className="accion cut">
        <button className="op cut elige" aria-haspopup="menu" aria-expanded={abierto} aria-label={`Modo ${M.nombre}. Cambiar`} title="Cambiar de modo (Q)" onClick={() => setAbierto(!abierto)}><Im className="ico" /><span>{M.nombre}</span><ChevronUp className="ico fle" /></button>
        {M.remolino && <button className="acc cut" aria-pressed={room} onClick={acciones.room}><CircleDashed className="ico" />{room ? 'Cerrar' : 'Remolino'}</button>}
        {M.ataques.map(([id, n, k], i) => { const I = DE_ATAQUE[id], t = i < TOPE_TEXTO && !M.remolino; return <button key={id} className={`op cut ${t ? 'dicho' : 'mas'}`} disabled={M.remolino && !room} aria-label={n} title={`${n} (${k})`} aria-pressed={id === 'kroom' ? kroom : undefined} onClick={() => acciones[id]()}><I className="ico" />{t && <span>{n}</span>}</button>; })}
        <button className="op cut mas" aria-label="Oleada" title="Oleada (O)" aria-pressed={oleada} onClick={acciones.oleada}><Swords className="ico" /></button>
        {camara && <button className="op cut mas" aria-label={conCuerpo ? 'Volver a las manos' : 'Con tu cuerpo'} title="Con tu cuerpo (B)" aria-pressed={conCuerpo} onClick={onCuerpo}><PersonStanding className="ico" /></button>}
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
  const [ajuste, setAjuste] = useState(() => { try { return { ...AJUSTE, ...JSON.parse(guardado('ope-ajuste', '{}')) }; } catch { return AJUSTE; } });
  const [oculta, setOculta] = useState(false);
  const modo = useHud((s) => s.modo);
  const ajusta = useCallback((p) => setAjuste((a) => { const n = { ...a, ...p }; guarda('ope-ajuste', JSON.stringify(n)); return n; }), []);
  useEffect(() => { ponLook(ajuste.look); world.angulo = ajuste.angulo; world.fondo = ajuste.fondo; }, [ajuste]);
  useEffect(() => { if (modo === 'goma' && camara) setReal(true); }, [modo, camara]); // con cámara, el brazo que se estira es el tuyo
  const [estCuerpo, setEstCuerpo] = useState(cuerpo.estado), conCuerpo = estCuerpo === 'mira' || estCuerpo === 'carga';
  useEffect(() => alCuerpo(() => { setEstCuerpo(cuerpo.estado); if (cuerpo.estado === 'mira') pushLog('Párate derecho a metro y medio y quédate quieto un momento'); else if (cuerpo.estado === 'motor') pushLog('Este navegador no pudo leer el cuerpo. Las manos siguen sirviendo'); }), []);
  const cambiaCuerpo = useCallback(() => { if (cuerpo.vivo) { apagaCuerpo(); pushLog('Mandan las manos'); } else { pushLog('Buscando tu cuerpo…'); prendeCuerpo(); } }, []);
  useEffect(() => { olvidaCuerpo(); }, [modo]);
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

  const conCamara = useCallback(async (pelea) => {
    unlockAudio();
    setError(null);
    setPhase('loading');
    try {
      if (DEBUG) (await import('./debug/debugHooks.js')).installDebugHooks();
      else await tracker.start((s) => setStatus((prev) => ({ ...prev, ...s })));
      abre(true);
      if (pelea === true) { setTutorial(false); acciones.modo('goma'); setPanel(null); if (!DEBUG) prendeCuerpo(); }
    } catch (e) {
      console.error(e);
      setError(e.message || String(e));
      setPhase('intro');
    }
  }, [abre]);
  /** Prender la cámara sin salirse de la partida. */
  const prendeCamara = async () => {
    unlockAudio(); pushLog('Prendiendo la cámara…');
    try { if (DEBUG) (await import('./debug/debugHooks.js')).installDebugHooks(); else await tracker.start(); setCamara(true); setVerCam(true); setTutorial(!tutorialHecho()); pushLog('Enseña las manos'); }
    catch (e) { console.error(e); pushLog(e.message || 'No se pudo abrir la cámara'); }
  };
  const sinCamara = () => { unlockAudio(); abre(false); };

  useEffect(() => () => { apagaCuerpo(); tracker.stop(); }, []);

  useEffect(() => {
    if (PRUEBA) window.sgx = { va: (id) => { if (id === 'inicio') { setPhase('intro'); setPanel(null); return; } abre(true); setTutorial(id === 'manos'); setPanel(TECLAS.some((t) => t.id === id) ? id : null); } };
  }, [abre]);

  useEffect(() => { ponTierra(lugar === 'monte' || lugar === 'barrio'); }, [lugar]);
  useEffect(() => bus.on((ev) => { if (ev.type === 'fondo') setAjuste((a) => (a.fondo === null ? a : { ...a, fondo: Math.round(Math.max(-4.5, Math.min(4.5, a.fondo + ev.d)) * 10) / 10 })); }), []);
  const silencio = () => { setMuted(!muted); setMutedState(!muted); };
  const running = phase === 'running';

  useEffect(() => {
    if (!running) return undefined;
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, sgx-pass')) return;
      const k = e.key.toLowerCase();
      if (k === ' ' && !e.target.closest?.('button')) { e.preventDefault(); acciones.room(); }
      else if (k === 'q') acciones.proximo();
      else if (k === 'b' && camara) cambiaCuerpo();
      else if (k === 'h') setOculta((v) => !v);
      else if (k === 'o') acciones.oleada();
      else if (MODOS[modo].ataques.some((x) => x[2].toLowerCase() === k)) acciones[MODOS[modo].ataques.find((x) => x[2].toLowerCase() === k)[0]]();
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
      <div className={`aparato muelle ${running ? '' : 'sola'}`} data-mazo={panel && !oculta ? 'abierto' : 'cerrado'} data-oculta={oculta ? 1 : 0}>
        <section className="escena" aria-label="Escena 3D"><Scene estilo={ajuste} ligero={ajuste.ligero} linea={ajuste.linea} lugar={lugar} real={real && camara && running} quieto={PRUEBA} /></section>
        <header className="estado">
          <p className="nombre"><img src="./brand/spatialgineers-logo.png" alt="Spatialgineers" width="28" height="28" />{running && <span aria-label="Mar Revuelto">MaR ReVueLTo</span>}</p>
          <span className={`led ${room ? '' : 'alerta'}`}>{room ? 'Remolino abierto' : running ? 'Mar en calma' : 'SGX.Spark'}</span>
          <span className="marca">Spatialgineers // SGX.Spark</span>
          <div className="fin">
            {running && !camara && <button className="icono" aria-label="Prender la cámara" title="Prender la cámara" onClick={prendeCamara}><VideoOff className="ico" /></button>}
            {running && camara && <button className="icono" aria-pressed={verCam} aria-label="Ver mi cámara" onClick={() => setVerCam(!verCam)}>{verCam ? <Video className="ico" /> : <VideoOff className="ico" />}</button>}
            {running && <button className="icono" aria-pressed={oculta} aria-label={oculta ? 'Enseñar los botones' : 'Esconder los botones'} title="Esconder los botones (H)" onClick={() => setOculta(!oculta)}>{oculta ? <EyeOff className="ico" /> : <Eye className="ico" />}</button>}
            <button className="icono" aria-label={muted ? 'Prender el sonido' : 'Apagar el sonido'} onClick={silencio}>{muted ? <VolumeX className="ico" /> : <Volume2 className="ico" />}</button>
          </div>
        </header>
        <div className="libre">
          <div className="arriba">{running && camara && verCam && <Camara />}{running && <Cartel />}</div>
          <div className="hueco" id="hueco" />
          {running && <div className="abajo">{tutorial && <Tutorial onClose={() => setTutorial(false)} />}<Barra callado={tutorial} camara={camara} conCuerpo={conCuerpo} onCuerpo={cambiaCuerpo} /></div>}
        </div>
        {running && (
          <>
            <aside className="mazo" aria-label={TECLAS.find((t) => t.id === panel)?.nombre}>
              <div className="paneles">
                {panel === 'mesa' && <PanelMesa />}
                {panel === 'almacen' && <PanelAlmacen />}
                {panel === 'poderes' && <PanelPoderes camara={camara} conCuerpo={conCuerpo} onTutorial={() => { setTutorial(false); requestAnimationFrame(() => setTutorial(true)); }} />}
                {panel === 'lugar' && <PanelLugar lugar={lugar} onLugar={(l) => { setLugar(l); guarda('ope-lugar', l); }} coqui={coqui} onCoqui={(v) => { setCoqui(v); setCoquiState(v); }} camara={camara} real={real} onReal={setReal} ajuste={ajuste} onAjuste={ajusta} />}
                {panel === 'codice' && <PanelCodice />}
              </div>
            </aside>
            <nav className="botonera" style={{ '--cols': TECLAS.length }} aria-label="Secciones">
              {TECLAS.map(({ id, nombre, Icon }, i) => (
                <button key={id} className="tecla cut" aria-selected={panel === id} aria-expanded={panel === id} onClick={() => setPanel(panel === id ? null : id)}><Icon className="ico" />{nombre}<kbd>{i + 1}</kbd></button>
              ))}
            </nav>
          </>
        )}
      </div>
      {!running && <Inicio phase={phase} status={status} error={error} onCamara={() => conCamara()} onCuerpo={() => conCamara(true)} onSin={sinCamara} />}
      <Destello />
      <Grito />
      <div className="marco" aria-hidden="true" />
      <Sello guardado={running} />
    </>
  );
}

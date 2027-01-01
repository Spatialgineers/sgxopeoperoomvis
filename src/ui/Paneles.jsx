// Los cuatro paneles del aparato: Mesa, Almacén, Poderes y Lugar.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Box, Dices, Search, Trash2, Upload } from 'lucide-react';
import { useHud, pushLog } from '../core/store.js';
import { world } from '../core/instance.js';
import { addPiece, removePiece, setMesa } from '../core/world.js';
import { GRUPO_OP, aDef, buscaPiezas, cargaCatalogo, mesaDefs, useCatalogo } from '../almacen/catalogo.js';
import { MESAS } from '../almacen/mesas.js';
import { LUGARES } from '../scene/lugares.js';
import { MODOS, ORDEN } from '../core/modos.js';
import { acciones } from '../scene/acciones.js';
import { DE_ATAQUE, DE_MODO } from './iconos.js';
import { CUERPO, DEDOS, PILARES, POWERS, RANGOS } from './powers.js';
import { UNIVERSOS } from '../look/universos.js';
import { LOOKS } from '../scene/toon.js';
import { CAMARAS, ponCamara } from '../scene/Ayudas.jsx';
import { MISIONES } from '../pase/misiones.js';
import { alCambiarPase } from '../pase/pase.js';
import { MAX_MESA } from '../config.js';
import { AVISO } from './aviso.js';

const di = (r) => { if (r?.log) pushLog(r.log); };
const Cab = ({ children }) => <h2 className="cab"><i />{children}</h2>;

function Foto({ src, alt = '' }) {
  const [mal, setMal] = useState('');
  return src && mal !== src
    ? <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setMal(src)} />
    : <span className="sinfoto" aria-hidden="true"><Box className="ico" /></span>;
}

export function PanelMesa() {
  useHud((s) => s.version); // cambia ⇒ se vuelve a leer la mesa
  const cat = useCatalogo();
  const [puesta, setPuesta] = useState('mezcla');
  const raiz = [...new Map(world.entities.filter((e) => e.kind === 'fruit').map((e) => [e.lineage, e])).values()];
  const sirve = (m) => { setPuesta(m.id); di(setMesa(world, mesaDefs(m))); };
  const azar = () => {
    const L = cat.piezas.filter((p) => p.tipo === 'modelo' && !/grandes|Taller/.test(p.grupo));
    const S = Array.from({ length: 5 }, () => L[Math.floor(Math.random() * L.length)]).filter(Boolean);
    setPuesta('azar');
    di(setMesa(world, [...new Set(S)].map(aDef)));
  };
  return (
    <div className="panel">
      <div className="grupo">
        <Cab>En cubierta <span className="dato">{raiz.length}/{MAX_MESA}</span></Cab>
        <ul className="servidas">
          {raiz.map((e) => (
            <li key={e.lineage} className="cut">
              <Foto src={e.fruit.foto || cat.piezas.find((p) => p.id === e.fruit.id)?.foto} />
              <span>{e.fruit.name}</span>
              <button className="icono" aria-label={`Quitar ${e.fruit.name}`} onClick={() => di(removePiece(world, e.lineage))}><Trash2 className="ico" /></button>
            </li>
          ))}
          {!raiz.length && <li className="vacia">No hay nada en cubierta. Escoge un botín abajo o ve al Almacén.</li>}
        </ul>
      </div>
      <div className="grupo">
        <Cab>Botines</Cab>
        <div className="mesas">
          {MESAS.map((m) => (
            <button key={m.id} className="op cut" aria-pressed={puesta === m.id} onClick={() => sirve(m)}><b>{m.nombre}</b><small>{m.nota}</small></button>
          ))}
          <button className="op cut" aria-pressed={puesta === 'azar'} disabled={!cat.piezas.length} onClick={azar}><b><Dices className="ico" /> A lo loco</b><small>Cinco al azar del Almacén</small></button>
        </div>
      </div>
    </div>
  );
}

const TOPE = 48;
export function PanelAlmacen() {
  const cat = useCatalogo();
  const [q, setQ] = useState('');
  const [grupo, setGrupo] = useState('');
  const [tope, setTope] = useState(TOPE);
  const texto = useDeferredValue(q);
  useEffect(() => { cargaCatalogo(); }, []);
  useEffect(() => setTope(TOPE), [texto, grupo]);
  const grupos = useMemo(() => [...new Set(cat.piezas.map((p) => p.grupo))], [cat.piezas]);
  const { total, piezas } = useMemo(() => buscaPiezas(texto, { grupo, tope }), [texto, grupo, tope, cat.piezas]);
  const sube = (F) => {
    for (const f of F) {
      const modelo = /\.glb$/i.test(f.name), imagen = /^image\//.test(f.type);
      if (!modelo && !imagen) { pushLog(`${f.name}: solo .glb o imágenes`); continue; }
      di(addPiece(world, { id: 'mio', name: f.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ').slice(0, 60), url: URL.createObjectURL(f), tipo: modelo ? 'modelo' : 'imagen', color: '#fdcc0d', size: 1.6 }));
    }
  };
  return (
    <div className="panel" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); sube(e.dataTransfer.files); }}>
      <div className="grupo">
        <Cab>Busca y corta</Cab>
        <label className="busca"><span className="sr">Buscar en el Almacén</span><Search className="ico" /><input className="campo cut" type="search" placeholder="cofre, cañón, faro…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <div className="pareja">
          <button className="op cut" aria-pressed={grupo === GRUPO_OP} onClick={() => setGrupo((g) => (g === GRUPO_OP ? '' : GRUPO_OP))}>Homenaje</button>
          <select className="campo cut" aria-label="Estante" value={grupo} onChange={(e) => setGrupo(e.target.value)}>
            <option value="">Todo</option>
            {grupos.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <p className="dato" role="status">{!cat.listo ? 'Buscando en el Almacén…' : cat.falla || `${total} ${total === 1 ? 'pieza' : 'piezas'}. Toca una y cae en cubierta.`}</p>
        <div className="fotos">
          {piezas.map((p) => (
            <button key={p.id} className="cut" title={p.nota || p.nombre} onClick={() => di(addPiece(world, aDef(p)))}><Foto src={p.foto} /><span>{p.nombre}</span></button>
          ))}
        </div>
        {total > piezas.length && <button className="op cut" onClick={() => setTope((t) => t + TOPE)}>Ver más</button>}
      </div>
      <div className="grupo">
        <Cab>Lo tuyo</Cab>
        <label className="op cut subir"><Upload className="ico" /> Trae un .glb o una imagen<input className="sr" type="file" multiple accept=".glb,image/png,image/jpeg,image/webp" onChange={(e) => { sube(e.target.files); e.target.value = ''; }} /></label>
        <p>Se queda en tu equipo: no se sube a ningún sitio.</p>
      </div>
    </div>
  );
}

export function PanelPoderes({ camara, conCuerpo, onTutorial }) {
  const modo = useHud((s) => s.modo), M = MODOS[modo], dicho = Object.fromEntries(Object.values(MODOS).flatMap((m) => m.ataques.map((a) => [a[0], a[1]]))), nombre = (a) => dicho[a] ?? { room: 'Remolino', otra: 'Otra pieza' }[a] ?? a;
  const left = useHud((s) => s.left), right = useHud((s) => s.right), room = useHud((s) => s.roomActive);
  const grupo = (hand) => POWERS.filter((p) => p.hand === hand).map((p) => (
    <li key={p.id} className={`poder cut ${camara && (hand === 'left' ? left : right) === p.pose ? 'va' : ''} ${p.room && !room ? 'cerrado' : ''}`}>
      <p.Icon className="ico" aria-hidden="true" />
      <div><b>{p.name}</b><em>{(camara && p.how) || p.raton}</em><p>{p.what}</p></div>
    </li>
  ));
  return (
    <div className="panel">
      {camara && <button className="sec cut" onClick={onTutorial}>Repetir el tutorial</button>}
      <div className="grupo">
        <Cab>Modos</Cab>
        <div className="fichas">{ORDEN.map((id) => { const I = DE_MODO[id]; return <button key={id} className="op cut ficha" aria-pressed={modo === id} onClick={() => acciones.modo(id)}><I className="ico" />{MODOS[id].nombre}</button>; })}</div>
        <p>{M.nota}.</p>
      </div>
      {M.remolino ? <>
      <div className="grupo"><Cab>{camara ? 'Mano izquierda: poder' : 'Los poderes'}</Cab><ul className="poderes" style={{ '--t': 'var(--cian)' }}>{grupo('left')}</ul></div>
      <div className="grupo"><Cab>{camara ? 'Mano derecha: mando' : 'Las piezas'}</Cab><ul className="poderes" style={{ '--t': 'var(--oro)' }}>{grupo('right')}</ul></div>
      <div className="grupo"><Cab>Más ataques</Cab><ul className="poderes" style={{ '--t': 'var(--cian)' }}>{grupo('mas')}</ul></div>
      </> : <div className="grupo"><Cab>Ataques de {M.nombre}</Cab><ul className="poderes" style={{ '--t': 'var(--oro)' }}>{M.ataques.map(([id, n, k, q]) => { const I = DE_ATAQUE[id]; return <li key={id} className="poder cut"><I className="ico" aria-hidden="true" /><div><b>{n}</b><em>{id === M.toca ? (camara ? 'Cierra el puño, o toca la pieza' : 'Toca la pieza') : `Botón, o la tecla ${k}`}</em><p>{q}</p></div></li>; })}</ul>
        {(M.raya || M.hala) && <p>{M.hala ? 'Arrastra hacia atrás, apunta con los puntos y suelta. Con las manos, pellizca, hala y abre.' : 'Arrastra en lo vacío por encima de las piezas. Con las manos, muévelas rápido.'}</p>}</div>}
      {camara && <div className="grupo"><Cab>Con tu cuerpo {conCuerpo && <span className="dato">prendido</span>}</Cab><dl className="dedos">{CUERPO.map(([g, t]) => <div key={g}><dt>{t}</dt><dd>{nombre(M.cuerpo[g])}</dd></div>)}<div><dt>Da un paso o inclínate</dt><dd>Otra pieza</dd></div><div><dt>Cruza los brazos</dt><dd>Todo se calma</dd></div></dl><p>La pantalla a la altura del pecho y tú a metro y medio. Es el control de Brawlrikua.</p></div>}
      <div className="grupo"><Cab>Con los dedos</Cab><dl className="dedos">{DEDOS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div>
      {M.remolino && !room && <p>Los apagados piden el Remolino abierto.</p>}
    </div>
  );
}

const Fichas = ({ de, va, al }) => <div className="fichas">{Object.entries(de).map(([k, n]) => <button key={k} className="op cut" aria-pressed={va === undefined ? undefined : va === k} onClick={() => al(k)}>{n}</button>)}</div>;
const Palanca = ({ nombre, on, al }) => <div className="fx solo cut" data-on={on ? 1 : 0}><div className="n"><b>{nombre}</b></div><button className="sw" role="switch" aria-checked={on} aria-label={nombre} onClick={() => al(!on)} /></div>;

export function PanelCodice() {
  const r = useHud((s) => s.recompensa), [hechas, setHechas] = useState([]);
  useEffect(() => alCambiarPase((s) => setHechas(s.hechas)), []);
  const i = RANGOS.findLastIndex(([n]) => r >= n), sig = RANGOS[i + 1];
  return (
    <div className="panel">
      <div className="grupo">
        <Cab>Tu rango</Cab>
        <p className="rango"><b>{RANGOS[i][1]}</b><span className="dato">{sig ? `Faltan ${(sig[0] - r).toLocaleString('es-PR')} doblones para ${sig[1]}` : 'No hay más arriba'}</span></p>
        <div className="barra" style={{ '--v': sig ? (r - RANGOS[i][0]) / (sig[0] - RANGOS[i][0]) : 1 }} />
        <ol className="rangos">{RANGOS.map(([n, t], k) => <li key={t} data-ya={k <= i ? 1 : 0}><span>{t}</span><i>{n.toLocaleString('es-PR')}</i></li>)}</ol>
        <p>Es un juego de esta partida. No son los rangos del SGX Guild.</p>
      </div>
      <div className="grupo">
        <Cab>Misiones del SGX Pass <span className="dato">{hechas.length}/{MISIONES.length}</span></Cab>
        <ol className="rangos">{MISIONES.map((m) => <li key={m.id} data-ya={hechas.includes(m.id) ? 1 : 0}><span>{m.es}</span><i>{m.xp} XP</i></li>)}</ol>
      </div>
      <div className="grupo">
        <Cab>Los seis pilares</Cab>
        <ul className="pilares">{PILARES.map(([n, d, c]) => <li key={n} style={{ '--t': c }}><b>{n}</b><span>{d}</span></li>)}</ul>
      </div>
    </div>
  );
}

export function PanelLugar({ lugar, onLugar, coqui, onCoqui, camara, real, onReal, ajuste, onAjuste }) {
  return (
    <div className="panel">
      <div className="grupo">
        <Cab>Dónde estamos</Cab>
        <div className="mesas">
          {LUGARES.map((l) => <button key={l.id} className="op cut" aria-pressed={lugar === l.id} onClick={() => onLugar(l.id)}><b>{l.nombre}</b><small>{l.nota}</small></button>)}
        </div>
      </div>
      <div className="grupo">
        <Cab>Universo de las piezas</Cab>
        <Fichas de={UNIVERSOS} va={ajuste.piezas} al={(v) => onAjuste({ piezas: v })} />
        <Cab>Universo del mundo</Cab>
        <Fichas de={UNIVERSOS} va={ajuste.mundo} al={(v) => onAjuste({ mundo: v })} />
        <Palanca nombre="El mundo se pinta a golpes" on={ajuste.lapiz} al={(v) => onAjuste({ lapiz: v })} />
        <p>Empieza a lápiz y cada golpe riega color. Los estilos son los del Multiverso de Brawlrikua.</p>
      </div>
      <div className="grupo">
        <Cab>Look de las piezas</Cab>
        <Fichas de={LOOKS} va={ajuste.look} al={(v) => onAjuste({ look: v })} />
      </div>
      <div className="grupo">
        <Cab>Cámara</Cab>
        <Fichas de={Object.fromEntries(Object.entries(CAMARAS).map(([k, c]) => [k, c.nombre]))} al={ponCamara} />
      </div>
      <div className="grupo">
        <Cab>La hoja</Cab>
        <Palanca nombre="Fijar el ángulo" on={ajuste.angulo !== null} al={(v) => onAjuste({ angulo: v ? 35 : null })} />
        {ajuste.angulo !== null && <label className="ajuste"><span>Ángulo <output>{ajuste.angulo}°</output></span><input type="range" min="-90" max="90" step="1" value={ajuste.angulo} onChange={(e) => onAjuste({ angulo: +e.target.value })} /></label>}
        <Palanca nombre="Fijar la profundidad" on={ajuste.fondo !== null} al={(v) => onAjuste({ fondo: v ? 0 : null })} />
        {ajuste.fondo !== null && <label className="ajuste"><span>Profundidad <output>{ajuste.fondo.toFixed(1)}</output></span><input type="range" min="-4.5" max="4.5" step="0.1" value={ajuste.fondo} onChange={(e) => onAjuste({ fondo: +e.target.value })} /></label>}
        <Palanca nombre="Ver la línea del corte" on={ajuste.linea} al={(v) => onAjuste({ linea: v })} />
      </div>
      <div className="grupo">
        <Cab>Ambiente</Cab>
        <Palanca nombre="Modo ligero" on={ajuste.ligero} al={(v) => onAjuste({ ligero: v })} />
        {camara && <div className="fx solo cut" data-on={real ? 1 : 0}><div className="n"><b>Tu cuarto de fondo</b></div><button className="sw" role="switch" aria-checked={real} aria-label="Tu cuarto de fondo" onClick={() => onReal(!real)} /></div>}
        <div className="fx solo cut" data-on={coqui ? 1 : 0}><div className="n"><b>Mar, gaviotas y coquíes</b></div><button className="sw" role="switch" aria-checked={coqui} aria-label="Mar, gaviotas y coquíes" onClick={() => onCoqui(!coqui)} /></div>
        <p>El barco, la cueva y el botín los hicimos nosotros. El faro, la fragata, los cañones y la cotorra son del SGX Almacén.</p>
      </div>
      <div className="grupo">
        <Cab>Sobre esta obra</Cab>
        <p>{AVISO.corto}</p>
        <p>{AVISO.largo}</p>
      </div>
    </div>
  );
}

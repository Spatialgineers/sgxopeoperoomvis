// ==========================================
// SONIDO SINTETIZADO (WebAudio, sin archivos)
// ==========================================
let ctx = null;
let master = null;
let hum = null;
let muted = false;
try { muted = localStorage.getItem('ope-muted') === '1'; } catch { /* almacenamiento bloqueado */ }

export function unlockAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  empiezaNoche();
}

// ---------- el mar ----------
let coqui = true, noche = null, mar = null; // «coqui» es el nombre viejo de la llave del ambiente: se queda para respetar lo que la persona apagó
try { coqui = localStorage.getItem('ope-coqui') !== '0'; } catch { /* almacenamiento bloqueado */ }
export const isCoqui = () => coqui;
export function setCoqui(v) {
  coqui = v;
  mar?.gain.setTargetAtTime(v ? 0.05 : 0, ctx.currentTime, 0.4);
  try { localStorage.setItem('ope-coqui', v ? '1' : '0'); } catch { /* ignore */ }
}
/** Gaviota: dos o tres graznidos que caen. */
function gaviota(vol) {
  const n = 2 + Math.floor(Math.random() * 2), f = 1150 + Math.random() * 300;
  for (let i = 0; i < n; i++) { tone({ type: 'triangle', from: f * 1.25, to: f * 0.72, dur: 0.26, gain: vol, delay: i * 0.31, attack: 0.05 }); tone({ type: 'sawtooth', from: f * 1.26, to: f * 0.73, dur: 0.22, gain: vol * 0.22, delay: i * 0.31, attack: 0.05 }); }
}
/** Madera que cruje. */
const cruje = (vol) => { for (let i = 0; i < 7; i++) noise({ dur: 0.03, gain: vol, from: 420 + i * 25, to: 300, q: 9, delay: i * (0.05 + Math.random() * 0.03) }); };
function empiezaNoche() {
  // olas: ruido grave que sube y baja despacio
  const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * 4, sr), d = b.getChannelData(0); let y = 0;
  for (let i = 0; i < d.length; i++) { y += (Math.random() * 2 - 1 - y) * 0.09; d[i] = y * 3 * Math.min(1, i / 4000, (d.length - i) / 4000); }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
  s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 700; mar = ctx.createGain(); mar.gain.value = coqui ? 0.05 : 0; g.gain.value = 0.6; l.frequency.value = 0.13; lg.gain.value = 0.38;
  l.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(mar).connect(master); s.start(); l.start();
  clearTimeout(noche);
  const otra = () => { noche = setTimeout(() => { if (coqui && !muted && !document.hidden && ctx?.state === 'running') (Math.random() < 0.55 ? gaviota : cruje)(0.012 + Math.random() * 0.018); otra(); }, 3500 + Math.random() * 6500); };
  otra();
}
/** Cañonazo: golpe hondo, estallido y cola. */
function canon(delay = 0, gain = 0.6) {
  tone({ from: 130, to: 34, dur: 0.6, gain, delay }); noise({ dur: 0.5, gain: gain * 0.6, from: 900, to: 90, q: 0.7, delay, type: 'lowpass' }); noise({ dur: 0.05, gain: gain * 0.5, from: 5000, to: 1500, delay });
}
/** Campana de barco. */
const campana = (delay = 0, gain = 0.12) => [1, 2.01, 2.76, 5.4].forEach((k, i) => tone({ from: 880 * k, dur: 1.4 / (i + 1), gain: gain / (i + 1.4), delay }));
const monedas = (n = 4, delay = 0) => { for (let i = 0; i < n; i++) tone({ type: 'triangle', from: 2300 + Math.random() * 1900, dur: 0.16, gain: 0.035, delay: delay + i * 0.045 }); };
/** Una cuerda punteada (Karplus-Strong): para el arpegio. */
function cuerda(f, delay = 0, gain = 0.2, dur = 1.1) {
  const sr = ctx.sampleRate, N = Math.round(sr / f), b = ctx.createBuffer(1, Math.ceil(sr * dur), sr), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = i < N ? Math.random() * 2 - 1 : (d[i - N] + d[i - N + 1]) * 0.4975;
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + delay;
  s.buffer = b; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(g).connect(master); s.start(t);
}
/** Golpe de tambor. */
function barril(delay = 0, gain = 0.6, f = 95) {
  tone({ from: f * 1.7, to: f, dur: 0.26, gain, delay });
  noise({ dur: 0.05, gain: gain * 0.35, from: 1800, to: 500, delay });
}

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('ope-muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05);
}

function tone({ type = 'sine', from, to = from, dur = 0.2, gain = 0.3, delay = 0, attack = 0.005 }) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.3, gain = 0.3, from = 6000, to = 800, q = 2, delay = 0, type = 'bandpass' }) {
  const t = ctx.currentTime + delay;
  const len = Math.ceil(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

function startHum() {
  if (hum) return;
  const g = ctx.createGain();
  g.gain.value = 0;
  g.gain.setTargetAtTime(0.05, ctx.currentTime, 0.6);
  const oscs = [55, 82.5, 110.4].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 0 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.connect(g);
    o.start();
    return o;
  });
  g.connect(master);
  hum = { g, oscs };
}

function stopHum() {
  if (!hum) return;
  const h = hum;
  hum = null;
  h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  h.oscs.forEach((o) => o.stop(ctx.currentTime + 0.8));
}

const SOUNDS = {
  'room-open'() {
    tone({ type: 'sawtooth', from: 80, to: 420, dur: 0.7, gain: 0.08, attack: 0.05 });
    tone({ from: 880, to: 1320, dur: 0.9, gain: 0.08, delay: 0.25, attack: 0.1 });
    noise({ dur: 0.8, gain: 0.08, from: 300, to: 3000 });
    [293.7, 370, 440, 587.3, 740].forEach((f, i) => cuerda(f, 0.12 + i * 0.07, 0.16)); 
    barril(0, 0.5, 70);
    startHum();
  },
  'room-collapse'() {
    tone({ type: 'sawtooth', from: 400, to: 60, dur: 0.5, gain: 0.08 });
    stopHum();
  },
  tajo(ev) {
    if (ev?.nombre) monedas(Math.min(9, 3 + (ev.combo ?? 1)), 0.12);
    // la hoja: silbido de la hoja y campanazo del acero
    noise({ dur: 0.2, gain: 0.3, from: 2500, to: 9500, q: 3 });
    [2093, 3136, 4710].forEach((f, i) => tone({ type: 'triangle', from: f, dur: 0.5 - i * 0.12, gain: 0.05, delay: 0.05 }));
  },
  cut() { barril(0.05, 0.35, 110); },
  llega() { barril(0.25, 0.4, 85); },
  kroom() { canon(0, 0.6); [220, 330, 440, 660, 880].forEach((f, i) => cuerda(f, 0.05 + i * 0.05, 0.2, 1.6)); noise({ dur: 1.2, gain: 0.12, from: 200, to: 2400, q: 0.8 }); },
  'kroom-fin'() { tone({ from: 500, to: 180, dur: 0.35, gain: 0.08 }); },
  scan() { tone({ from: 600, to: 2400, dur: 0.8, gain: 0.05, attack: 0.1 }); tone({ from: 1800, dur: 0.12, gain: 0.05, delay: 0.85 }); },
  gamma() { noise({ dur: 0.35, gain: 0.25, from: 7000, to: 300, q: 5 }); tone({ type: 'sawtooth', from: 1600, to: 60, dur: 0.4, gain: 0.1 }); canon(0.12, 0.4); },
  oleada() { campana(0); campana(0.35); canon(0.7, 0.5); },
  'oleada-fin'() { campana(0); monedas(12, 0.2); },
  mesa() { [0, 0.16, 0.32].forEach((d, i) => barril(0.3 + d, 0.4, 80 + i * 18)); },
  mes() {
    tone({ from: 70, to: 45, dur: 0.18, gain: 0.5 });
    tone({ from: 70, to: 45, dur: 0.18, gain: 0.4, delay: 0.22 });
    tone({ type: 'square', from: 660, to: 990, dur: 0.15, gain: 0.04, delay: 0.05 });
  },
  'heart-return'() {
    tone({ from: 440, to: 880, dur: 0.25, gain: 0.08 });
    tone({ from: 70, to: 45, dur: 0.18, gain: 0.4, delay: 0.2 });
  },
  shambles() {
    tone({ type: 'square', from: 300, to: 1800, dur: 0.12, gain: 0.06 });
    noise({ dur: 0.18, gain: 0.25, from: 1200, to: 6000, q: 1 });
    [0, 0.13, 0.33].forEach((d, i) => barril(d, 0.5, i === 1 ? 130 : 88)); 
  },
  'target-on'() { for (let i = 0; i < 6; i++) noise({ dur: 0.018, gain: 0.12, from: 5200, to: 4200, q: 4, delay: i * 0.021 }); },
  'target-off'() { tone({ type: 'square', from: 900, to: 600, dur: 0.07, gain: 0.04 }); },
  'target-clear'() { tone({ type: 'square', from: 700, to: 400, dur: 0.1, gain: 0.04 }); },
  'tact-grab'() { tone({ from: 300, to: 500, dur: 0.1, gain: 0.08 }); },
  denied() { tone({ type: 'square', from: 180, to: 160, dur: 0.12, gain: 0.05 }); },
  reset() { tone({ from: 600, to: 300, dur: 0.2, gain: 0.06 }); stopHum(); },
};

export function playSfx(type, ev) {
  if (!ctx || ctx.state !== 'running') return;
  SOUNDS[type]?.(ev);
}

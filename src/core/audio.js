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
    startHum();
  },
  'room-collapse'() {
    tone({ type: 'sawtooth', from: 400, to: 60, dur: 0.5, gain: 0.08 });
    stopHum();
  },
  cut() {
    noise({ dur: 0.25, gain: 0.35, from: 9000, to: 1500, q: 6, type: 'highpass' });
    tone({ type: 'triangle', from: 2400, to: 1800, dur: 0.5, gain: 0.08, delay: 0.02 });
  },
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
    tone({ from: 1760, to: 1760, dur: 0.6, gain: 0.07, delay: 0.1 });
  },
  'target-on'() { tone({ type: 'square', from: 1200, to: 1500, dur: 0.07, gain: 0.04 }); },
  'target-off'() { tone({ type: 'square', from: 900, to: 600, dur: 0.07, gain: 0.04 }); },
  'target-clear'() { tone({ type: 'square', from: 700, to: 400, dur: 0.1, gain: 0.04 }); },
  'tact-grab'() { tone({ from: 300, to: 500, dur: 0.1, gain: 0.08 }); },
  denied() { tone({ type: 'square', from: 180, to: 160, dur: 0.12, gain: 0.05 }); },
  reset() { tone({ from: 600, to: 300, dur: 0.2, gain: 0.06 }); stopHum(); },
};

export function playSfx(type) {
  if (!ctx || ctx.state !== 'running') return;
  SOUNDS[type]?.();
}

// ==========================================
// CON TU CUERPO: el control de Brawlrikua, aquí para pelear cuerpo a cuerpo.
// Los gestos los saca cuerpo_lector.js, copiado tal cual del Almacén (motor/cuerpo): no se edita aquí.
// Los puntos del cuerpo vienen de MediaPipe Pose, con la misma cámara que ya está prendida. La imagen no sale del equipo.
// ==========================================
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { MEDIAPIPE } from '../config.js';
import { creaLector } from './cuerpo_lector.js';
import { tracker } from './handTracker.js';
import { bus } from './store.js';

const lector = creaLector(); let motor = null, carga = null, ultimo = -1;
export const cuerpo = { vivo: false, estado: 'antes', r: null, puntos: null, aspecto: 4 / 3 }; // estado: antes · carga · mira · motor (no se pudo)
const subs = new Set(); const avisa = (estado) => { cuerpo.estado = estado; subs.forEach((f) => f()); };
export const alCuerpo = (f) => { subs.add(f); return () => subs.delete(f); };

async function modelo() {
  if (motor) return motor;
  carga ??= (async () => {
    const f = await FilesetResolver.forVisionTasks(MEDIAPIPE.wasmBase), o = (delegate) => ({ baseOptions: { modelAssetPath: MEDIAPIPE.cuerpo, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    try { motor = await PoseLandmarker.createFromOptions(f, o('GPU')); } catch { motor = await PoseLandmarker.createFromOptions(f, o('CPU')); }
    return motor;
  })().catch((e) => { carga = null; throw e; });
  return carga;
}
export async function prendeCuerpo() {
  if (cuerpo.vivo || cuerpo.estado === 'carga') return cuerpo.vivo;
  avisa('carga');
  try { await modelo(); } catch (e) { console.warn('cuerpo:', e?.message); avisa('motor'); return false; }
  lector.olvida(); cuerpo.vivo = true; tracker.pausa = true; avisa('mira'); sigue(); return true;
}
export function apagaCuerpo() { if (!cuerpo.vivo) return; cuerpo.vivo = false; tracker.pausa = false; cuerpo.r = cuerpo.puntos = null; avisa('antes'); }
/** Al empezar algo nuevo: vuelve a buscar dónde está parada la persona. */
export const olvidaCuerpo = () => lector.olvida();

function sigue() { if (!cuerpo.vivo) return; const v = tracker.video; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(lee); else requestAnimationFrame(lee); }
const plano = (P) => (P ? P.map((p) => [p.x, p.y, p.z, p.visibility ?? 1]) : null);
function lee() {
  if (!cuerpo.vivo) return; const v = tracker.video;
  if (v.readyState >= 2 && v.currentTime !== ultimo && !document.hidden) { ultimo = v.currentTime; const t = performance.now(); try { const R = motor.detectForVideo(v, t); mira(R.landmarks?.[0] ?? null, R.worldLandmarks?.[0] ?? null, (v.videoWidth || 4) / (v.videoHeight || 3), t / 1000); } catch (e) { console.warn('cuerpo:', e?.message); } }
  sigue();
}
/** Un cuadro leído: puntos adentro, gestos afuera. Las pruebas entran por aquí. */
export function mira(l, w, asp, t) {
  cuerpo.puntos = l; cuerpo.aspecto = asp; const antes = cuerpo.r, r = (cuerpo.r = lector.lee(plano(l), plano(w), asp, t));
  for (const g of r.gestos) bus.emit({ type: 'cuerpo', gesto: g, punos: r.punos, hacia: r.hacia });
  if (r.x && r.x !== antes?.x) bus.emit({ type: 'cuerpo', gesto: 'lado', hacia: r.x });
  if (!!r.cubre !== !!antes?.cubre) bus.emit({ type: 'cuerpo', gesto: r.cubre ? 'cubre' : 'descubre' });
  if (r.listo && !antes?.listo) bus.emit({ type: 'cuerpo', gesto: 'listo' });
}

// Un puño visto como 21 puntos de mano: así el brazo que se estira usa el mismo recorte con manos o con cuerpo.
const PUNO = [[0, 0], [0.3, -0.34], [0.58, -0.5], [0.84, -0.44], [1.0, -0.28], [0.98, -0.36], [1.32, -0.36], [1.26, -0.3], [1.02, -0.28], [1, -0.08], [1.4, -0.08], [1.32, -0.06], [1.04, -0.06], [0.98, 0.17], [1.36, 0.18], [1.28, 0.16], [1.0, 0.14], [0.92, 0.4], [1.24, 0.41], [1.16, 0.38], [0.92, 0.34]];
/** lado 0: su izquierda; 1: su derecha. En coordenadas de la imagen, como las manos de MediaPipe. */
export function manoDeCuerpo(lado) {
  const P = cuerpo.vivo && cuerpo.puntos; if (!P) return null; const c = P[13 + lado], m = P[15 + lado]; if ((m.visibility ?? 1) < 0.35 || (c.visibility ?? 1) < 0.3) return null;
  const A = cuerpo.aspecto, dx = (m.x - c.x) * A, dy = m.y - c.y, l = Math.hypot(dx, dy); if (l < 0.02) return null; const ex = dx / l, ey = dy / l, h = Math.max(0.045, l * 0.4), s = lado ? 1 : -1;
  return PUNO.map(([a, b]) => ({ x: m.x + ((ex * a - ey * b * s) * h) / A, y: m.y + (ey * a + ex * b * s) * h }));
}

// ==========================================
// CÁMARA + MEDIAPIPE HAND LANDMARKER
// Corre a la velocidad del video (requestVideoFrameCallback) y deja el último
// resultado en `latest`; la escena 3D lo consume en su propio frame.
// ==========================================
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { MEDIAPIPE } from '../config.js';

export class TrackerError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function cameraError(err) {
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return new TrackerError('denied', 'Permiso de cámara denegado. Actívalo en el candado de la barra de direcciones y vuelve a intentar.');
    case 'NotFoundError':
    case 'OverconstrainedError':
      return new TrackerError('nocam', 'No encontramos una cámara conectada.');
    case 'NotReadableError':
      return new TrackerError('busy', 'La cámara está en uso por otra app. Ciérrala y vuelve a intentar.');
    default:
      return new TrackerError('camera', `No se pudo abrir la cámara (${err?.message || err}).`);
  }
}

export class HandTracker {
  constructor() {
    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;
    this.landmarker = null;
    this.stream = null;
    this.latest = { result: null, stamp: 0 };
    this.frameListeners = new Set();
    this.running = false;
    this.pausa = false;
    this.fps = 0;
    this._lastVideoTime = -1;
  }

  /** onStatus({ camera?, model? }) con 'loading' | 'ready' | 'error'. */
  async start(onStatus = () => {}) {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new TrackerError('insecure', 'La cámara requiere HTTPS (o localhost).');
    }
    onStatus({ camera: 'loading', model: 'loading' });
    const camera = this._openCamera().then(
      (s) => { onStatus({ camera: 'ready' }); return s; },
      (e) => { onStatus({ camera: 'error' }); throw e; },
    );
    const model = this._loadModel().then(
      (m) => { onStatus({ model: 'ready' }); return m; },
      (e) => { onStatus({ model: 'error' }); throw e; },
    );
    // Ambos en paralelo; si uno falla, liberamos lo que sí abrió.
    const [stream, landmarker] = await Promise.allSettled([camera, model]).then((r) => {
      const failed = r.find((x) => x.status === 'rejected');
      if (failed) {
        if (r[0].status === 'fulfilled') r[0].value.getTracks().forEach((t) => t.stop());
        if (r[1].status === 'fulfilled') r[1].value.close();
        throw failed.reason;
      }
      return r.map((x) => x.value);
    });
    this.stream = stream;
    this.landmarker = landmarker;
    this.video.srcObject = stream;
    await this.video.play();
    this.running = true;
    this._schedule();
  }

  async _openCamera() {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      });
    } catch (e) {
      throw cameraError(e);
    }
  }

  async _loadModel() {
    try {
      const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE.wasmBase);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: MEDIAPIPE.model, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5,
      });
      try {
        return await HandLandmarker.createFromOptions(fileset, opts('GPU'));
      } catch {
        return await HandLandmarker.createFromOptions(fileset, opts('CPU'));
      }
    } catch (e) {
      throw new TrackerError('model', `No se pudo cargar el modelo de manos (${e?.message || e}). Revisa tu conexión.`);
    }
  }

  _schedule() {
    if (!this.running) return;
    if ('requestVideoFrameCallback' in this.video) this.video.requestVideoFrameCallback(() => this._tick());
    else requestAnimationFrame(() => this._tick());
  }

  _tick() {
    if (!this.running) return;
    const v = this.video;
    if (v.readyState >= 2 && v.currentTime !== this._lastVideoTime && !document.hidden) {
      this._lastVideoTime = v.currentTime;
      const now = performance.now();
      const result = this.pausa ? { landmarks: [] } : this.landmarker.detectForVideo(v, now); // con el cuerpo mandando, las manos descansan
      this._publish(result, now);
    }
    this._schedule();
  }

  _publish(result, now) {
    const dt = now - this.latest.stamp;
    if (dt > 0 && dt < 1000) this.fps += (1000 / dt - this.fps) * 0.1;
    this.latest = { result, stamp: now };
    this.frameListeners.forEach((fn) => fn(result));
  }

  /** Para pruebas / modo ?debug: publica un resultado sintético como si viniera de la cámara. */
  inject(result) {
    this._publish(result, performance.now());
  }

  onFrame(fn) {
    this.frameListeners.add(fn);
    return () => this.frameListeners.delete(fn);
  }

  stop() {
    this.running = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.landmarker?.close();
    this.stream = null;
    this.landmarker = null;
  }
}

export const tracker = new HandTracker();

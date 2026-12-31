// Lo que ve la cámara, en espejo, con el esqueleto de las manos y la pose detectada.
import { useEffect, useRef } from 'react';
import { tracker } from '../core/handTracker.js';
import { handFromLabel } from '../core/gestures.js';
import { useHud } from '../core/store.js';
import { BRAND } from '../config.js';
import { POSE_LABEL } from './powers.js';

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
const W = 240, H = 180;

export function Camara() {
  const canvas = useRef();
  const left = useHud((s) => s.left);
  const right = useHud((s) => s.right);
  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    return tracker.onFrame((result) => {
      const v = tracker.video;
      ctx.save();
      ctx.clearRect(0, 0, W, H);
      ctx.translate(W, 0);
      ctx.scale(-1, 1); // espejo
      if (v.readyState >= 2) ctx.drawImage(v, 0, 0, W, H);
      ctx.restore();
      ctx.fillStyle = 'rgba(5,8,15,0.35)';
      ctx.fillRect(0, 0, W, H);
      const n = result?.landmarks?.length ?? 0;
      for (let i = 0; i < n; i++) {
        const lm = result.landmarks[i];
        const hand = handFromLabel((result.handedness ?? result.handednesses)?.[i]?.[0]?.categoryName);
        ctx.strokeStyle = hand === 'left' ? BRAND.CYAN : BRAND.YELLOW;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (const [a, b] of BONES) {
          ctx.moveTo((1 - lm[a].x) * W, lm[a].y * H);
          ctx.lineTo((1 - lm[b].x) * W, lm[b].y * H);
        }
        ctx.stroke();
        ctx.fillStyle = '#fff';
        for (const p of lm) ctx.fillRect((1 - p.x) * W - 1.5, p.y * H - 1.5, 3, 3);
      }
    });
  }, []);
  return (
    <div className="camara cut">
      <canvas ref={canvas} width={W} height={H} aria-label="Tu cámara, con las manos detectadas" />
      <div className="manos">
        <span className={`izq ${left !== 'none' ? 'va' : ''}`}><b>Izq</b> {POSE_LABEL[left]}</span>
        <span className={`der ${right !== 'none' ? 'va' : ''}`}><b>Der</b> {POSE_LABEL[right]}</span>
      </div>
    </div>
  );
}

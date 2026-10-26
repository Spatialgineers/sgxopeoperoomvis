// Vista de cámara en espejo con el esqueleto de las manos y la pose detectada.
import { useEffect, useRef } from 'react';
import { tracker } from '../core/handTracker.js';
import { handFromLabel } from '../core/gestures.js';
import { useHud } from '../core/store.js';
import { BRAND } from '../config.js';
import { POSE_LABEL } from './powers.js';

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
const W = 240, H = 180;

export function CameraPreview() {
  const canvas = useRef();
  const left = useHud((s) => s.left);
  const right = useHud((s) => s.right);
  const palmDown = useHud((s) => s.leftPalmDown);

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
        const color = hand === 'left' ? BRAND.CYAN : BRAND.MAGENTA;
        const px = (p) => (1 - p.x) * W;
        const py = (p) => p.y * H;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (const [a, b] of BONES) {
          ctx.moveTo(px(lm[a]), py(lm[a]));
          ctx.lineTo(px(lm[b]), py(lm[b]));
        }
        ctx.stroke();
        ctx.fillStyle = '#fff';
        for (const p of lm) ctx.fillRect(px(p) - 1.5, py(p) - 1.5, 3, 3);
      }
    });
  }, []);

  return (
    <div className="cam panel">
      <canvas ref={canvas} width={W} height={H} aria-label="Vista de cámara con las manos detectadas" />
      <div className="cam-hands">
        <span className={`chip hand-left ${left !== 'none' ? 'on' : ''}`}>
          IZQ · {POSE_LABEL[left]}{left === 'open' && palmDown ? ' ↓' : ''}
        </span>
        <span className={`chip hand-right ${right !== 'none' ? 'on' : ''}`}>
          DER · {POSE_LABEL[right]}
        </span>
      </div>
    </div>
  );
}

import React, { useEffect, useRef } from 'react';
import { SgxImpactPresetId } from '../types/room';

export interface SgxImpactTrigger {
  id: number;
  preset: SgxImpactPresetId;
  accentColor: string;
  label: string;
}

interface SgxImpactFrameOverlayProps {
  trigger: SgxImpactTrigger | null;
}

const SGX_BOLT: [number, number][] = [
  [-0.08, -1.0],
  [0.52, -1.0],
  [0.05, -0.08],
  [0.48, -0.08],
  [-0.48, 1.0],
  [-0.12, 0.1],
  [-0.52, 0.1]
];

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gearPts(
  cx: number,
  cy: number,
  R: number,
  teeth = 12,
  rot = 0,
  depth = 0.18
): [number, number][] {
  const rIn = R * (1 - depth);
  const pts: [number, number][] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = rot + i * step;
    pts.push(
      [cx + Math.cos(a0) * rIn, cy + Math.sin(a0) * rIn],
      [cx + Math.cos(a0 + step * 0.12) * R, cy + Math.sin(a0 + step * 0.12) * R],
      [cx + Math.cos(a0 + step * 0.38) * R, cy + Math.sin(a0 + step * 0.38) * R],
      [cx + Math.cos(a0 + step * 0.5) * rIn, cy + Math.sin(a0 + step * 0.5) * rIn]
    );
  }
  return pts;
}

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  h: number,
  rot = 0
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const s = h * 0.5;
  poly(
    ctx,
    SGX_BOLT.map(([x, y]) => [x * s * 0.62, y * s])
  );
  ctx.restore();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  spikes: number,
  rng: () => number
) {
  const pts: [number, number][] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r =
      i % 2 === 0
        ? rOut * (0.75 + rng() * 0.5)
        : rIn * (0.65 + rng() * 0.45);
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  poly(ctx, pts);
}

function drawLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  jitter: number,
  rng: () => number,
  segs = 8
) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const j = (rng() - 0.5) * 2 * jitter * (1 - Math.abs(t - 0.5) * 1.4);
    ctx.lineTo(x0 + dx * t + nx * j, y0 + dy * t + ny * j);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export const SgxImpactFrameOverlay: React.FC<SgxImpactFrameOverlayProps> = ({
  trigger
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Size canvas ONCE on mount and window resize (dpr = 1) so triggers NEVER reallocate GPU canvas memory!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  useEffect(() => {
    if (!trigger) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width || window.innerWidth;
    const H = canvas.height || window.innerHeight;

    const FPS = 16;
    const TOTAL_FRAMES = 6;
    const startTime = performance.now();
    let rafId = 0;
    let lastRenderedFrame = -1;

    const renderImpactFrame = (frameIndex: number) => {
      ctx.save();
      ctx.clearRect(0, 0, W, H);

      const cx = W * 0.5;
      const cy = H * 0.5;
      const R = Math.hypot(W, H) * 0.48;
      const rng = mulberry((frameIndex + 1) * 9973 + trigger.id * 131);
      const t = frameIndex / TOTAL_FRAMES;
      const fade = Math.max(0, 1 - t * 0.85);

      if (trigger.preset === 'golpe-duro') {
        ctx.strokeStyle = frameIndex % 2 === 0 ? '#FDCC0D' : '#00DDFF';
        ctx.lineWidth = Math.max(2, (1 - t) * 8);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (0.16 + t * 0.52), 0, Math.PI * 2);
        ctx.stroke();
      } else if (trigger.preset === 'rayo-sgx') {
        const bh = Math.min(W, H) * 0.58;
        ctx.strokeStyle = frameIndex % 2 === 0 ? '#FDCC0D' : '#00DDFF';
        ctx.lineWidth = 3.5;
        drawBolt(ctx, cx, cy, bh * (0.95 + t * 0.12), -0.05);
        ctx.stroke();

        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
          drawLightning(
            ctx,
            cx + Math.cos(a) * (40 + t * 70),
            cy + Math.sin(a) * (40 + t * 70),
            cx + Math.cos(a) * R * (0.4 + t * 0.4),
            cy + Math.sin(a) * R * (0.4 + t * 0.4),
            28 * fade,
            rng,
            6
          );
        }
      } else if (trigger.preset === 'engranajes') {
        const gR = Math.min(W, H) * 0.2;
        const dA = 12;
        const dB = 8;
        const rA = gR;
        const rB = gR * (dB / dA);
        const dist = (rA + rB) * 0.91;
        const ang = -0.35;
        const ax = cx - Math.cos(ang) * dist * 0.42;
        const ay = cy - Math.sin(ang) * dist * 0.42;
        const bx = ax + Math.cos(ang) * dist;
        const by = ay + Math.sin(ang) * dist;
        const rotA = t * 0.85;
        const rotB = -rotA * (dA / dB) + Math.PI / dB;

        ctx.lineWidth = 3;
        ctx.strokeStyle = `rgba(253, 204, 13, ${0.82 * fade})`;
        poly(ctx, gearPts(ax, ay, rA, dA, rotA, 0.18));
        ctx.stroke();

        ctx.strokeStyle = `rgba(0, 221, 255, ${0.82 * fade})`;
        poly(ctx, gearPts(bx, by, rB, dB, rotB, 0.2));
        ctx.stroke();

        const mx = ax + Math.cos(ang) * rA * 0.92;
        const my = ay + Math.sin(ang) * rA * 0.92;
        ctx.fillStyle = `rgba(253, 204, 13, ${0.82 * fade})`;
        drawStar(ctx, mx, my, gR * 0.08, gR * (0.38 - t * 0.18), 10, rng);
        ctx.fill();
      } else if (trigger.preset === 'red-hex') {
        const hexR = Math.min(W, H) * (0.14 + t * 0.38);
        for (let ring = 0; ring < 2; ring++) {
          const rr = hexR * (0.65 + ring * 0.3);
          const pts: [number, number][] = [];
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6 + t * 0.3;
            pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
          }
          ctx.strokeStyle = ring % 2 === 0 ? '#00DDFF' : '#FDCC0D';
          ctx.lineWidth = Math.max(1.5, (3.5 - ring) * fade);
          poly(ctx, pts);
          ctx.stroke();
        }
      } else if (trigger.preset === 'reactor') {
        const rad = Math.min(W, H) * 0.25;
        const pillarColors = ['#5F86B4', '#00DDFF', '#B87000', '#FDCC0D', '#A3A3A3', '#FFFFFF'];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + t * 0.25;
          const nx = cx + Math.cos(a) * rad;
          const ny = cy + Math.sin(a) * rad;
          ctx.strokeStyle = pillarColors[i];
          ctx.lineWidth = 2;
          drawLightning(ctx, cx, cy, nx, ny, 16 * fade, rng, 5);
          ctx.fillStyle = pillarColors[i];
          ctx.beginPath();
          ctx.arc(nx, ny, 8 * fade, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const bw = Math.min(W, H) * (0.45 - t * 0.12);
        const bh = bw * 0.65;
        const x0 = cx - bw * 0.5;
        const y0 = cy - bh * 0.5;
        const L = 32;
        const C = 10;
        ctx.strokeStyle = '#00DDFF';
        ctx.lineWidth = 2.5;
        const corners: [number, number, number, number][] = [
          [x0, y0, 1, 1],
          [x0 + bw, y0, -1, 1],
          [x0, y0 + bh, 1, -1],
          [x0 + bw, y0 + bh, -1, -1]
        ];
        for (const [x, y, sx, sy] of corners) {
          ctx.beginPath();
          ctx.moveTo(x + sx * L, y);
          ctx.lineTo(x + sx * C, y);
          ctx.lineTo(x, y + sy * C);
          ctx.lineTo(x, y + sy * L);
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    const step = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const frameIndex = Math.floor(elapsed * FPS);
      if (frameIndex >= TOTAL_FRAMES) {
        ctx.clearRect(0, 0, W, H);
        return;
      }
      if (frameIndex !== lastRenderedFrame) {
        lastRenderedFrame = frameIndex;
        renderImpactFrame(frameIndex);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, W, H);
    };
  }, [trigger]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-25"
      aria-hidden="true"
    />
  );
};

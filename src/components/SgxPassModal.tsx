import React, { useEffect, useRef, useState } from 'react';
import { Award, Download, ShieldCheck, Sparkles, X } from 'lucide-react';
import {
  PillarId,
  SGX_GUILD_RANKS,
  SGX_PILLARS,
  SurgicalMission
} from '../types/room';

interface SgxPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  xp: number;
  totalCuts: number;
  extractedCores: number;
  missions: SurgicalMission[];
}

const PILLAR_ORDER: PillarId[] = [
  'SGX.Story',
  'SGX.Showcase',
  'SGX.Spark',
  'SGX.Stage',
  'SGX.System',
  'SGX.Synthesize'
];

export const SgxPassModal: React.FC<SgxPassModalProps> = ({
  isOpen,
  onClose,
  xp,
  totalCuts,
  extractedCores,
  missions
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [callsign, setCallsign] = useState('SURGEON // HIGHGINEER');

  // Determine which of the 6 Spatialgineers Pillars have been sealed in the Reactor
  const completedMissions = missions.filter((m) => m.completed).length;
  const sealedPillars = new Set<PillarId>();
  // Seal pillars progressively via surgical milestones & completed missions
  sealedPillars.add('SGX.Story');
  if (totalCuts >= 1 || completedMissions >= 1) sealedPillars.add('SGX.Spark');
  if (totalCuts >= 2 || xp >= 450) sealedPillars.add('SGX.Showcase');
  if (extractedCores >= 1 || completedMissions >= 2) sealedPillars.add('SGX.System');
  if (completedMissions >= 2 || xp >= 700) sealedPillars.add('SGX.Stage');
  if (completedMissions >= 3 || xp >= 1100) sealedPillars.add('SGX.Synthesize');
  for (const m of missions) {
    if (m.completed) sealedPillars.add(m.pillar);
  }

  const currentRank =
    [...SGX_GUILD_RANKS].reverse().find((r) => xp >= r.minXp) || SGX_GUILD_RANKS[0];

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1050;
    const H = 660;
    canvas.width = W;
    canvas.height = H;

    const drawHoloCard = () => {
      ctx.save();
      ctx.clearRect(0, 0, W, H);

      // 1. Carbon Background (#050505 -> #11161F)
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#07090D');
      bg.addColorStop(0.55, '#121822');
      bg.addColorStop(1, '#050505');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 2. Blueprint Grid (40px)
      ctx.strokeStyle = 'rgba(0, 221, 255, 0.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // 3. Diagonal Warning Hazard Strip (Top-Right)
      ctx.save();
      ctx.beginPath();
      ctx.rect(W - 340, 0, 340, 22);
      ctx.clip();
      ctx.fillStyle = '#FDCC0D';
      for (let i = -30; i < 380; i += 24) {
        ctx.beginPath();
        ctx.moveTo(W - 340 + i, 22);
        ctx.lineTo(W - 340 + i + 12, 22);
        ctx.lineTo(W - 340 + i + 26, 0);
        ctx.lineTo(W - 340 + i + 14, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 4. Chamfered 45° Frame
      const pad = 18;
      const cut = 26;
      ctx.strokeStyle = '#FDCC0D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pad + cut, pad);
      ctx.lineTo(W - pad - cut, pad);
      ctx.lineTo(W - pad, pad + cut);
      ctx.lineTo(W - pad, H - pad - cut);
      ctx.lineTo(W - pad - cut, H - pad);
      ctx.lineTo(pad + cut, H - pad);
      ctx.lineTo(pad, H - pad - cut);
      ctx.lineTo(pad, pad + cut);
      ctx.closePath();
      ctx.stroke();

      // Corner Rivets
      const rivets = [
        [pad + 34, pad + 14],
        [W - pad - 34, pad + 14],
        [pad + 34, H - pad - 14],
        [W - pad - 34, H - pad - 14]
      ];
      ctx.fillStyle = '#00DDFF';
      for (const [rx, ry] of rivets) {
        ctx.fillRect(rx - 3, ry - 3, 6, 6);
      }

      // 5. Header — SPATIALGINEERS SUMMIT 2026 // SGX PASS
      ctx.fillStyle = '#00DDFF';
      ctx.font = '700 15px "Share Tech Mono", monospace';
      ctx.fillText(
        'SPATIALGINEERS SUMMIT 2026 // OPE OPE ROOM SURGICAL CREDENTIAL',
        48,
        66
      );

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 44px "Chakra Petch", sans-serif';
      ctx.fillText(callsign.toUpperCase() || 'HIGHGINEER', 48, 122);

      // Rank Badge
      ctx.fillStyle = '#FDCC0D';
      ctx.fillRect(48, 142, 340, 36);
      ctx.fillStyle = '#050505';
      ctx.font = '700 17px "Chakra Petch", sans-serif';
      ctx.fillText(`RANGO GUILD: ${currentRank.title}`, 62, 166);

      // Stats Telemetry Row
      const stats = [
        { label: 'REACTOR XP', value: `${xp} XP`, color: '#00DDFF' },
        { label: 'MISIONES SGX', value: `${completedMissions}/${missions.length}`, color: '#FDCC0D' },
        { label: 'CORTES KIKOKU', value: `${totalCuts}`, color: '#FFFFFF' },
        { label: 'NÚCLEOS MES', value: `${extractedCores}`, color: '#FDCC0D' }
      ];
      stats.forEach((st, idx) => {
        const sx = 48 + idx * 172;
        const sy = 212;
        ctx.fillStyle = 'rgba(26, 26, 26, 0.9)';
        ctx.fillRect(sx, sy, 158, 74);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx, sy, 158, 74);

        ctx.fillStyle = '#9CA3AF';
        ctx.font = '700 11px "Share Tech Mono", monospace';
        ctx.fillText(st.label, sx + 12, sy + 24);

        ctx.fillStyle = st.color;
        ctx.font = '700 24px "Chakra Petch", sans-serif';
        ctx.fillText(st.value, sx + 12, sy + 56);
      });

      // 6. Highbot & SGX Reactor Emblem on Right
      const rx = 865;
      const ry = 195;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = 'rgba(0, 221, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 108, 0, Math.PI * 2);
      ctx.stroke();

      // 12-tooth gear ring
      ctx.strokeStyle = '#FDCC0D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = i % 2 === 0 ? 84 : 72;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Highbot Stylized Visor inside Reactor
      ctx.fillStyle = '#121824';
      ctx.strokeStyle = '#00DDFF';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-44, -32, 88, 64);
      ctx.strokeRect(-44, -32, 88, 64);
      ctx.fillStyle = '#00DDFF';
      ctx.fillRect(-28, -12, 20, 14);
      ctx.fillRect(8, -12, 20, 14);
      ctx.fillStyle = '#FDCC0D';
      ctx.fillRect(-16, 14, 32, 6);
      ctx.restore();

      // 7. 6 Spatialgineers Pillar Seals Grid (Bottom half)
      ctx.fillStyle = '#FDCC0D';
      ctx.font = '700 14px "Share Tech Mono", monospace';
      ctx.fillText(
        `SELLOS DEL REACTOR SGX (${sealedPillars.size}/6 PILARES ACTIVOS)`,
        48,
        332
      );

      PILLAR_ORDER.forEach((pId, idx) => {
        const p = SGX_PILLARS[pId];
        const isSealed = sealedPillars.has(pId);
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const bx = 48 + col * 322;
        const by = 352 + row * 108;
        const bw = 304;
        const bh = 92;

        ctx.fillStyle = isSealed ? 'rgba(20, 30, 44, 0.92)' : 'rgba(14, 16, 20, 0.7)';
        ctx.fillRect(bx, by, bw, bh);

        ctx.strokeStyle = isSealed ? p.color : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = isSealed ? 2.5 : 1;
        ctx.strokeRect(bx, by, bw, bh);

        ctx.fillStyle = isSealed ? p.color : '#374151';
        ctx.fillRect(bx, by, 7, bh);

        ctx.fillStyle = isSealed ? p.color : '#6B7280';
        ctx.font = '700 12px "Share Tech Mono", monospace';
        ctx.fillText(
          `PILAR ${p.index} // ${p.guildRole.toUpperCase()} // ${isSealed ? 'SELLADO' : 'PENDIENTE'}`,
          bx + 20,
          by + 28
        );

        ctx.fillStyle = isSealed ? '#FFFFFF' : '#6B7280';
        ctx.font = '700 22px "Chakra Petch", sans-serif';
        ctx.fillText(p.id.toUpperCase(), bx + 20, by + 56);

        ctx.fillStyle = '#9CA3AF';
        ctx.font = '500 12px "Space Grotesk", sans-serif';
        ctx.fillText(p.domain, bx + 20, by + 76);
      });

      // 8. Footer Serial & Co-Founders Attribution (Rule of Co-Founders)
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '700 12px "Share Tech Mono", monospace';
      ctx.fillText(
        'SERIAL: SGX-2026-OPE-001 // CO-FUNDADORES: DANELSON MALDONADO GONZÁLEZ & RICARDO A. HERNÁNDEZ DÍAZ',
        48,
        616
      );

      ctx.restore();
    };

    drawHoloCard();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => drawHoloCard());
    }
  }, [isOpen, callsign, xp, totalCuts, extractedCores, completedMissions, missions]);

  if (!isOpen) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `SGX-PASS-2026-${(callsign || 'HIGHGINEER').replace(/[^a-z0-9]/gi, '_')}.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="SGX Pass & Holo Card"
    >
      <div className="sgx-panel sgx-panel--solid w-full max-w-4xl border border-[#FDCC0D]/70 bg-[#0A0D12] p-5 text-white shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[#FDCC0D]" />
            <div>
              <div className="sgx-type-telemetry text-[10px] tracking-widest text-[#00DDFF]">
                HIGHBOT SGX PASS // REACTOR DE 6 PILARES &amp; HOLO CARD
              </div>
              <h2 className="sgx-type-title-sm tracking-wider text-white">
                CREDENCIAL SPATIALGINEERS SUMMIT 2026
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="sgx-btn sgx-btn--sm sgx-btn--ghost"
          >
            <X className="w-4 h-4" />
            CERRAR
          </button>
        </div>

        {/* Callsign Editor + Reactor Progress */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="sgx-callsign-input"
              className="sgx-type-telemetry text-xs text-gray-300"
            >
              CALLSIGN EN TARJETA:
            </label>
            <input
              id="sgx-callsign-input"
              type="text"
              maxLength={28}
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              className="border border-[#00DDFF]/50 bg-[#050505] px-3 py-1.5 sgx-type-telemetry text-xs text-[#FDCC0D] focus:border-[#FDCC0D] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="sgx-type-telemetry text-xs text-[#00DDFF] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#FDCC0D]" />
              SELLOS REACTOR: {sealedPillars.size}/6 PILARES
            </span>
            <button
              onClick={handleDownloadPng}
              className="sgx-btn sgx-btn--sm is-active"
            >
              <Download className="w-4 h-4" />
              DESCARGAR HOLO CARD (PNG)
            </button>
          </div>
        </div>

        {/* Live 1050x660 Canvas Preview */}
        <div className="mt-4 border border-white/15 bg-[#050505] p-2">
          <canvas
            ref={canvasRef}
            className="w-full h-auto block"
            data-testid="sgx-holo-card-canvas"
          />
        </div>

        {/* Footer instructions */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 sgx-type-telemetry text-[11px] text-gray-400">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FDCC0D]" />
            Corta objetivos con Kikoku, extrae núcleos con MES y completa misiones para sellar los 6 pilares.
          </span>
          <span className="text-[#00DDFF]">SERIAL: SGX-2026-OPE-001</span>
        </div>
      </div>
    </div>
  );
};

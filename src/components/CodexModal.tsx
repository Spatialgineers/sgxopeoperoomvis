import React, { useState } from 'react';
import { X, Scissors, Hand, Keyboard, Layers, Calendar, Award } from 'lucide-react';
import { ArenaPresetId, SGX_GUILD_RANKS, SGX_PILLARS, PillarId } from '../types/room';

interface CodexModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentXp: number;
  onSelectPreset: (preset: ArenaPresetId) => void;
}

const OFFICIAL_DEADLINES = [
  { label: 'PERFILES DE SPEAKERS', date: '27 de noviembre de 2026' },
  { label: 'SOLICITUDES DE AUSPICIO', date: '28 de noviembre de 2026' },
  { label: 'PAGO Y MATERIALES DE AUSPICIO', date: '30 de noviembre de 2026' },
  { label: 'SOLICITUDES DÍA 3 & PRENSA', date: '1 de diciembre de 2026' },
  { label: 'INVITACIONES DÍA 3 (CHROMA SPACE)', date: '5 de diciembre de 2026' },
  { label: 'TECH CHECK DE SPEAKERS', date: '8 de diciembre de 2026' },
];

export const CodexModal: React.FC<CodexModalProps> = ({
  isOpen,
  onClose,
  currentXp,
  onSelectPreset,
}) => {
  const [activeTab, setActiveTab] = useState<'controls' | 'pillars' | 'summit'>('controls');

  if (!isOpen) return null;

  const pillarList = Object.values(SGX_PILLARS);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4">
      <div className="sgx-panel sgx-panel--solid sgx-panel--cyan relative w-full max-w-4xl max-h-[84dvh] overflow-y-auto p-4 sm:p-6">
        <div className="sgx-visor-tl" />
        <div className="sgx-visor-tr" />
        <div className="sgx-visor-bl" />
        <div className="sgx-visor-br" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#333333]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand/sgx-gear.svg"
              alt="SGX Gear"
              referrerPolicy="no-referrer"
              className="w-6 h-6 sm:w-7 sm:h-7 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="sgx-type-title-sm text-white text-xs sm:text-sm truncate">
                CÓDICE SGX // OPE OPE ENGINE
              </h2>
              <p className="sgx-type-telemetry text-[#00DDFF] text-[11px] truncate">
                SPATIALGINEERS DESIGN SYSTEM · COMPUTACIÓN ESPACIAL
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="sgx-btn sgx-btn--xs sgx-btn--ghost shrink-0"
            aria-label="Cerrar manual"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">CERRAR</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 my-3.5">
          <button
            onClick={() => setActiveTab('controls')}
            className={`sgx-btn sgx-btn--xs ${activeTab === 'controls' ? 'is-active' : ''}`}
          >
            <Scissors className="w-3.5 h-3.5" /> 01. Controles
          </button>
          <button
            onClick={() => setActiveTab('pillars')}
            className={`sgx-btn sgx-btn--xs ${activeTab === 'pillars' ? 'is-active' : ''}`}
          >
            <Layers className="w-3.5 h-3.5" /> 02. 6 Pilares SGX
          </button>
          <button
            onClick={() => setActiveTab('summit')}
            className={`sgx-btn sgx-btn--xs ${activeTab === 'summit' ? 'is-active' : ''}`}
          >
            <Calendar className="w-3.5 h-3.5" /> 03. Summit 2026
          </button>
        </div>

        {/* Tab 1: Surgical Controls (Dual Mode: Hand-Locked Kikoku Mouse/Keyboard + MediaPipe AI Hand Tracking) */}
        {activeTab === 'controls' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
            <div className="sgx-cut p-4">
              <div className="flex items-center gap-2 mb-3">
                <Keyboard className="w-4 h-4 text-[#FDCC0D]" />
                <h3 className="sgx-type-hud text-[#FDCC0D] font-bold">
                  KIKOKU EN MANO (MOUSE / TECLADO)
                </h3>
              </div>
              <ul className="space-y-2.5 text-sm text-[#d6d6d6]">
                <li>
                  <span className="sgx-type-telemetry text-[#FDCC0D]">
                    ARRASTRAR EN MODO ESPADA [E]:
                  </span>{' '}
                  Blande la nodachi Kikoku fijada a tu mano y pica cualquier Fruta del Diablo o
                  modelo SGX en mitades y cuartos según el ángulo exacto de tu tajo.
                </li>
                <li>
                  <span className="sgx-type-telemetry text-[#00DDFF]">
                    CLIC DERECHO / [O] ÓRBITA / [M] MOVER:
                  </span>{' '}
                  Orbita 360°, fija blancos con clic o levita modelos con telequinesis.
                </li>
                <li>
                  <span className="sgx-type-telemetry text-[#00DDFF]">
                    PROFUNDIDAD 3D (Z-LOCK + RUEDA MOUSE):
                  </span>{' '}
                  El láser vertical de Kikoku detecta automáticamente la profundidad Z del modelo
                  bajo tu mira e ilumina su anillo de piso en amarillo cuando estás en rango de
                  corte. Usa la rueda del mouse o el control <strong>PROF. Z</strong> para empujar o
                  acercar la hoja.
                </li>
                <li>
                  <span className="sgx-type-telemetry text-[#FDCC0D]">
                    [V] MODO AR (PASSTHROUGH XR):
                  </span>{' '}
                  Superpone el dominio Ope Ope Room, las Frutas del Diablo y Kikoku sobre tu cámara
                  en pantalla completa y malla espacial LiDAR como un visor XR.
                </li>
                <li>
                  <span className="sgx-type-telemetry text-[#FDCC0D]">[B] MODO BLITZ &amp; [K] KROOM:</span>{' '}
                  Oleadas aéreas para picar en vuelo y despertar de hoja dorada extendida.
                </li>
                <li>
                  <span className="sgx-type-telemetry text-[#00DDFF]">
                    [1] AMPUTATE · [2] SHAMBLES · [3] MES · [4] TAKT · [5] GAMMA · [R] RESET:
                  </span>{' '}
                  Ejecuta todas las técnicas quirúrgicas de Trafalgar Law.
                </li>
              </ul>
            </div>

            <div className="sgx-cut p-4">
              <div className="flex items-center gap-2 mb-3">
                <Hand className="w-4 h-4 text-[#00DDFF]" />
                <h3 className="sgx-type-hud text-[#00DDFF] font-bold">
                  ESPADA FIJADA A TU MANO (CÁMARA IA MEDIAPIPE)
                </h3>
              </div>
              <p className="text-xs text-[#888888] mb-3">
                Activa <strong className="text-white">ESPADA EN MANO (CÁMARA)</strong> en la barra
                superior para empuñar Kikoku directamente desde tu muñeca y nudillos en 3D:
              </p>
              <div className="space-y-3 text-sm">
                <div className="border-t border-[#333333] pt-2">
                  <div className="sgx-type-hud text-[#FDCC0D] mb-1">
                    MANO DERECHA // EMPUÑADURA KIKOKU &amp; CORTE EXÓTICO
                  </div>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Empuñadura 3D en Vivo:</strong> Kikoku se fija a tu muñeca y gira con
                    tu mano en tiempo real.
                  </p>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Tajo Rápido (Swipe):</strong> Corta físicamente cualquier Fruta o
                    modelo SGX que atraviese la hoja, dejando estela de plasma y chispas.
                  </p>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Pinch Índice + Pulgar:</strong> Agarre telequinético 360° para
                    acercar o lanzar modelos.
                  </p>
                </div>

                <div className="border-t border-[#333333] pt-2">
                  <div className="sgx-type-hud text-[#00DDFF] mb-1">
                    MANO IZQUIERDA // DOMINIO ROOM &amp; KROOM
                  </div>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Palma Abierta Abajo:</strong> Desplegar el dominio esférico ROOM.
                  </p>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Palma Abierta Arriba:</strong> Alternar despertar{' '}
                    <strong>KROOM</strong> (hoja alargada dorada).
                  </p>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Puño Cerrado (2s):</strong> Colapsar el dominio ROOM.
                  </p>
                  <p className="text-xs text-[#d6d6d6]">
                    · <strong>Pinch Índice:</strong> AMPUTATE · <strong>Pinch Meñique:</strong> MES
                    · <strong>2 Dedos:</strong> SHAMBLES.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: SGX Framework (6 Pillars) & SGX Guild Ranks */}
        {activeTab === 'pillars' && (
          <div className="space-y-5 mt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="sgx-type-hud text-white font-bold">
                  LOS 6 PILARES DE SPATIALGINEERS (SGX = SPATIALGINEERS EXPERIENCE)
                </h3>
                <p className="text-xs text-[#888888]">
                  Toda experiencia necesita un sistema técnico y una historia con sentido.
                </p>
              </div>
              <button
                onClick={() => {
                  onSelectPreset('six_pillars');
                  onClose();
                }}
                className="sgx-btn sgx-btn--sm"
              >
                CARGAR LOS 6 PILARES EN EL ROOM
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pillarList.map((p) => (
                <div
                  key={p.id}
                  className="sgx-cut p-3.5"
                  style={{ '--sgx-edge': p.color } as React.CSSProperties}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="sgx-type-telemetry" style={{ color: p.color }}>
                      PILAR {p.index}
                    </span>
                    <span className="sgx-type-caption text-[#888888]">{p.guildRole}</span>
                  </div>
                  <div className="sgx-type-title-sm text-white mb-1">{p.id}</div>
                  <p className="text-xs text-[#d6d6d6]">{p.domain}</p>
                </div>
              ))}
            </div>

            {/* Guild Ranks Progress */}
            <div className="sgx-cut p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#FDCC0D]" />
                  <span className="sgx-type-hud text-white font-bold">
                    ESCALAFÓN DEL SGX GUILD (8 RANGOS)
                  </span>
                </div>
                <span className="sgx-type-telemetry text-[#00DDFF]">TU XP ACTUAL: {currentXp} XP</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SGX_GUILD_RANKS.map((r) => {
                  const unlocked = currentXp >= r.minXp;
                  return (
                    <div
                      key={r.rank}
                      className={`p-2 border text-xs ${
                        unlocked
                          ? 'border-[#FDCC0D] bg-[#FDCC0D]/10 text-white'
                          : 'border-[#333333] bg-[#111111] text-[#888888]'
                      }`}
                    >
                      <div className="sgx-type-telemetry text-[11px]">
                        RANGO 0{r.rank} · {r.minXp} XP
                      </div>
                      <div className="sgx-type-hud font-bold truncate">{r.title}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Spatialgineers Summit 2026 & Studio Info */}
        {activeTab === 'summit' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
            <div className="sgx-cut p-4 space-y-3">
              <div className="flex items-center gap-3">
                <img
                  src="/brand/summit-logo.png"
                  alt="Spatialgineers Summit"
                  referrerPolicy="no-referrer"
                  className="h-10 object-contain"
                />
                <div>
                  <h3 className="sgx-type-title-sm text-[#FDCC0D]">
                    SPATIALGINEERS SUMMIT 2026
                  </h3>
                  <p className="sgx-type-telemetry text-[#00DDFF]">
                    11–13 DE DICIEMBRE DE 2026 · PUERTO RICO
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#d6d6d6]">
                Estudio de <strong>ingeniería creativa y computación espacial</strong> en Puerto
                Rico. Construimos infraestructura digital confiable, medible y con IP protegida.
              </p>

              <div className="border-t border-[#333333] pt-2.5 space-y-1.5 text-xs text-[#d6d6d6]">
                <div className="sgx-type-hud text-white font-bold">CO-FUNDADORES (SOCIOS 50/50)</div>
                <p>
                  · <strong>Danelson Maldonado González — &ldquo;The Highgineer&rdquo;</strong>: CEO y
                  Director Creativo (visión, narrativa, dirección de arte).
                </p>
                <p>
                  · <strong>Ricardo A. Hernández Díaz — &ldquo;Lightning Fingers&rdquo;</strong>: CPO
                  y Director Técnico (ingeniería, Unity/Unreal/Roblox/WebXR, calidad).
                </p>
              </div>

              <div className="border-t border-[#333333] pt-2.5 space-y-1 text-xs text-[#d6d6d6]">
                <div className="sgx-type-hud text-[#00DDFF] font-bold">
                  FORMATO DEL EVENTO (11–13 DIC 2026)
                </div>
                <p>
                  · <strong>Día 1 (Pilares) y Día 2 (Día de la Industria):</strong> Gratis por
                  YouTube Live junto a Los Mismos TV.
                </p>
                <p>
                  · <strong>Día 3 (SGX Showcase):</strong> Presencial en Chroma Space Studios, San
                  Juan, por invitación.
                </p>
              </div>
            </div>

            <div className="sgx-cut p-4">
              <h3 className="sgx-type-hud text-[#FDCC0D] font-bold mb-3">
                FECHAS LÍMITE OFICIALES (HORA DE PUERTO RICO)
              </h3>
              <div className="space-y-2">
                {OFFICIAL_DEADLINES.map((d) => (
                  <div
                    key={d.label}
                    className="flex items-center justify-between gap-2 py-2 border-b border-[#333333] text-xs"
                  >
                    <span className="sgx-type-hud text-white">{d.label}</span>
                    <span className="sgx-type-telemetry text-[#00DDFF]">{d.date}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-2 flex items-center justify-between text-xs text-[#888888]">
                <span className="sgx-type-telemetry">
                  #SpatialgineersSummit #RoadToSummit #Spatialgineers
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

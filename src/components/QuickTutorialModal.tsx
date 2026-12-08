import React, { useState } from 'react';
import { X, Hand, Camera, Sparkles, Smartphone } from 'lucide-react';

interface QuickTutorialModalProps {
  isOpen: boolean;
  onClose: (dontShowAgain: boolean) => void;
  onEnableHandTrackingAndClose: (dontShowAgain: boolean) => void;
  isFirstVisit: boolean;
}

type TutorialTab = 'touch_ar' | 'hands';

interface TouchGestureCard {
  id: string;
  gesture: string;
  powerName: string;
  arEquivalent: string;
  action: string;
  accent: string;
  svg: React.ReactNode;
}

interface HandGestureCard {
  id: string;
  hand: 'Derecha' | 'Izquierda';
  title: string;
  action: string;
  accent: string;
  svg: React.ReactNode;
}

const TOUCH_AR_GESTURES: TouchGestureCard[] = [
  {
    id: 'touch-slash',
    gesture: 'Deslizar 1 Dedo',
    powerName: 'Tajo Kikoku',
    arEquivalent: 'AR: Mover mano derecha',
    action: 'Corta Frutas del Diablo o Pilares SGX en el ángulo exacto de tu dedo',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <path d="M12 50 L50 12" stroke="#FDCC0D" strokeWidth="3.5" strokeLinecap="square" />
        <circle cx="48" cy="14" r="5" fill="#00DDFF" />
        <path
          d="M14 34 L34 14"
          stroke="#00DDFF"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      </svg>
    ),
  },
  {
    id: 'touch-telekinesis',
    gesture: 'Mantener 1 Dedo + Arrastrar',
    powerName: 'Telequinesis 360°',
    arEquivalent: 'AR: Pinch Índice derecho',
    action: 'Mantén pulsado un objeto (0.2s) para levitarlo y moverlo en 3D sin cambiar de modo',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <circle cx="32" cy="32" r="13" fill="none" stroke="#00DDFF" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="32" cy="32" r="6" fill="#FDCC0D" />
        <path d="M32 10 L32 16 M32 48 L32 54 M10 32 L16 32 M48 32 L54 32" stroke="#00DDFF" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'touch-mes',
    gesture: 'Doble Toque en Objeto',
    powerName: 'MES (Núcleo)',
    arEquivalent: 'AR: Pinch Meñique izq.',
    action: 'Extrae el Cubo Reactor directamente de la fruta o pilar que toques dos veces',
    accent: '#FF6600',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <rect x="18" y="18" width="28" height="28" fill="none" stroke="#00DDFF" strokeWidth="2.2" />
        <rect x="26" y="26" width="12" height="12" fill="#FF6600" />
        <circle cx="46" cy="18" r="5" fill="#FDCC0D" />
      </svg>
    ),
  },
  {
    id: 'touch-shambles',
    gesture: 'Toque 2 Dedos / Doble Toque Afuera',
    powerName: 'SHAMBLES',
    arEquivalent: 'AR: 2 Dedos (Paz)',
    action: 'Intercambia al instante las posiciones 3D de los objetivos con relámpagos',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <circle cx="22" cy="32" r="6" fill="#00DDFF" />
        <circle cx="42" cy="32" r="6" fill="#FDCC0D" />
        <path d="M22 18 C28 10, 36 10, 42 18" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
        <path d="M42 46 C36 54, 28 54, 22 46" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'touch-kroom',
    gesture: '2 Dedos Arriba',
    powerName: 'KROOM Despertar',
    arEquivalent: 'AR: Palma arriba',
    action: 'Desliza 2 dedos hacia arriba para activar o apagar la espada dorada gigante',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <path d="M24 48 L24 16 M40 48 L40 16" stroke="#FDCC0D" strokeWidth="3" />
        <path d="M18 22 L24 14 L30 22 M34 22 L40 14 L46 22" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'touch-room',
    gesture: '2 Dedos Abajo',
    powerName: 'Dominio ROOM',
    arEquivalent: 'AR: Palma abajo / Puño',
    action: 'Desliza 2 dedos hacia abajo para desplegar o colapsar la esfera quirúrgica azul',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <path d="M24 16 L24 48 M40 16 L40 48" stroke="#00DDFF" strokeWidth="3" />
        <path d="M18 42 L24 50 L30 42 M34 42 L40 50 L46 42" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'touch-amputate',
    gesture: '2 Dedos Horizontal',
    powerName: 'AMPUTATE Remoto',
    arEquivalent: 'AR: Pinch Índice izq.',
    action: 'Desliza 2 dedos de lado a lado para ejecutar un corte quirúrgico a distancia',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <path d="M12 25 H52 M12 39 H52" stroke="#FDCC0D" strokeWidth="2.5" strokeDasharray="5 3" />
        <path d="M44 19 L52 25 L44 31 M44 33 L52 39 L44 45" fill="none" stroke="#00DDFF" strokeWidth="2.2" />
      </svg>
    ),
  },
  {
    id: 'touch-pinch-gamma',
    gesture: 'Pellizcar 2 Dedos · Toque 3 Dedos',
    powerName: 'Prof. Z · GAMMA KNIFE',
    arEquivalent: 'AR: Profundidad 3D + Plasma',
    action: 'Abre/cierra 2 dedos para empujar la hoja en 3D · Toca con 3 dedos para descarga Gamma',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <circle cx="20" cy="44" r="5" fill="#00DDFF" />
        <circle cx="44" cy="20" r="5" fill="#FDCC0D" />
        <path d="M25 39 L39 25" stroke="#FFFFFF" strokeWidth="2.2" strokeDasharray="3 3" />
        <path d="M14 50 L22 42 M50 14 L42 22" stroke="#00DDFF" strokeWidth="2" />
      </svg>
    ),
  },
];

const HAND_GESTURES: HandGestureCard[] = [
  {
    id: 'sword-slash',
    hand: 'Derecha',
    title: 'Mover mano / Tajo',
    action: 'Empuña Kikoku y corta frutas o pilares en el aire',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <path
          d="M14 48 L48 14"
          stroke="#FDCC0D"
          strokeWidth="3.5"
          strokeLinecap="square"
        />
        <path d="M22 44 L18 40 M25 41 L21 37" stroke="#FFFFFF" strokeWidth="2" />
        <path
          d="M12 22 C24 10, 44 10, 52 26"
          fill="none"
          stroke="#00DDFF"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <polygon points="53,30 47,23 55,22" fill="#00DDFF" />
      </svg>
    ),
  },
  {
    id: 'right-pinch',
    hand: 'Derecha',
    title: 'Pinch Índice',
    action: 'Agarra y mueve objetos en 3D con telequinesis',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <circle cx="32" cy="22" r="7" fill="none" stroke="#00DDFF" strokeWidth="2.5" />
        <path d="M18 44 Q24 28 31 24" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M40 46 Q36 30 33 24" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M44 46 L46 32 M50 48 L52 36" fill="none" stroke="#888888" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'right-pinky',
    hand: 'Derecha',
    title: 'Pinch Meñique',
    action: 'Fija o suelta el blanco más cercano',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <circle cx="42" cy="28" r="6" fill="none" stroke="#FDCC0D" strokeWidth="2.5" />
        <path d="M20 48 Q28 32 40 28" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M48 48 Q48 36 44 30" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M24 28 L24 14 M31 28 L31 12 M38 28 L38 15" stroke="#888888" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'left-palm-down',
    hand: 'Izquierda',
    title: 'Palma abajo',
    action: 'Despliega el dominio azul ROOM',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <rect x="16" y="20" width="32" height="6" fill="#00DDFF" />
        <path d="M20 26 L18 40 M27 26 L26 42 M35 26 L35 42 M43 26 L44 39" stroke="#FFFFFF" strokeWidth="2.2" />
        <path d="M32 45 L32 56 M27 51 L32 56 L37 51" fill="none" stroke="#00DDFF" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'left-palm-up',
    hand: 'Izquierda',
    title: 'Palma arriba',
    action: 'Activa KROOM (espada dorada gigante)',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <rect x="16" y="38" width="32" height="6" fill="#FDCC0D" />
        <path d="M20 38 L18 24 M27 38 L26 22 M35 38 L35 22 M43 38 L44 25" stroke="#FFFFFF" strokeWidth="2.2" />
        <path d="M32 19 L32 8 M27 13 L32 8 L37 13" fill="none" stroke="#FDCC0D" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'left-index-pinch',
    hand: 'Izquierda',
    title: 'Pinch Índice',
    action: 'AMPUTATE: corte rápido al blanco fijado',
    accent: '#FDCC0D',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <line x1="14" y1="32" x2="50" y2="32" stroke="#FDCC0D" strokeWidth="2.5" strokeDasharray="5 3" />
        <circle cx="32" cy="32" r="11" fill="none" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M26 26 L38 38" stroke="#00DDFF" strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'left-shambles',
    hand: 'Izquierda',
    title: '2 Dedos (Paz)',
    action: 'SHAMBLES: intercambia de lugar dos objetos',
    accent: '#00DDFF',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <path d="M26 44 L20 14 M36 44 L44 14" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="square" />
        <path d="M20 44 H44 V54 H20 Z" fill="none" stroke="#00DDFF" strokeWidth="2" />
        <path d="M10 26 H22 M42 26 H54" stroke="#00DDFF" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'left-mes',
    hand: 'Izquierda',
    title: 'Meñique · Puño',
    action: 'MES extrae núcleo · Puño (2s) apaga ROOM',
    accent: '#FF6600',
    svg: (
      <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" aria-hidden="true">
        <rect x="20" y="20" width="24" height="24" fill="none" stroke="#00DDFF" strokeWidth="2.5" />
        <rect x="27" y="27" width="10" height="10" fill="#FF6600" />
      </svg>
    ),
  },
];

export const QuickTutorialModal: React.FC<QuickTutorialModalProps> = ({
  isOpen,
  onClose,
  onEnableHandTrackingAndClose,
  isFirstVisit,
}) => {
  const [tab, setTab] = useState<TutorialTab>('touch_ar');
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(true);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sgx-tutorial-title"
    >
      <div className="sgx-panel sgx-panel--solid sgx-panel--cyan relative w-full max-w-2xl max-h-[84dvh] flex flex-col overflow-hidden">
        <div className="sgx-visor-tl" />
        <div className="sgx-visor-tr" />
        <div className="sgx-visor-bl" />
        <div className="sgx-visor-br" />

        {/* Pinned Header + Mode Tabs */}
        <div className="px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5 border-b border-[#333333] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="sgx-tutorial-title" className="sgx-type-title-sm text-white text-sm sm:text-base">
                {isFirstVisit ? 'Guía rápida de gestos Touch y AR' : 'Gestos Touch y Mano IA'}
              </h2>
              <p className="text-xs text-[#b8c4d4] mt-0.5">
                Todos los poderes AR también tienen su gesto multi-touch directo en pantalla móvil.
              </p>
            </div>
            <button
              onClick={() => onClose(dontShowAgain)}
              className="sgx-btn sgx-btn--xs sgx-btn--ghost shrink-0"
              aria-label="Cerrar guía"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 mt-3">
            <button
              onClick={() => setTab('touch_ar')}
              data-testid="tab-touch-ar"
              className={`sgx-btn sgx-btn--xs flex-1 sm:flex-initial ${
                tab === 'touch_ar' ? 'is-active' : 'sgx-btn--ghost'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Touch Móvil = AR (8)
            </button>
            <button
              onClick={() => setTab('hands')}
              data-testid="tab-hands-ar"
              className={`sgx-btn sgx-btn--xs flex-1 sm:flex-initial ${
                tab === 'hands' ? 'sgx-btn--cyan is-active' : 'sgx-btn--ghost'
              }`}
            >
              <Hand className="w-3.5 h-3.5" /> Cámara Mano IA (8)
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-3.5 sm:p-5 overflow-y-auto flex-1">
          {tab === 'touch_ar' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
              {TOUCH_AR_GESTURES.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center gap-2.5 p-2.5 bg-[#0c1017] border border-[#32527B]/55"
                >
                  {g.svg}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold">
                      <span
                        className="sgx-type-telemetry text-[11px] truncate"
                        style={{ color: g.accent }}
                      >
                        {g.gesture}
                      </span>
                      <span className="text-[10px] text-[#888888] shrink-0">
                        {g.arEquivalent}
                      </span>
                    </div>
                    <div className="text-xs text-white font-bold mt-0.5">{g.powerName}</div>
                    <p className="text-[11px] text-[#c8d0dc] leading-snug mt-0.5">{g.action}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'hands' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                {HAND_GESTURES.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center gap-2.5 p-2.5 bg-[#0c1017] border border-[#32527B]/55"
                  >
                    {g.svg}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <span
                          className="sgx-type-telemetry text-[11px]"
                          style={{ color: g.hand === 'Derecha' ? '#FDCC0D' : '#00DDFF' }}
                        >
                          Mano {g.hand}
                        </span>
                        <span className="text-[#666666]">·</span>
                        <span className="text-white font-bold truncate">{g.title}</span>
                      </div>
                      <p className="text-xs text-[#c8d0dc] leading-snug mt-0.5">{g.action}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-[#0c1017] border border-[#32527B]/55">
                <div className="flex items-center gap-2 text-white font-bold text-xs mb-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FDCC0D]" /> Atajos de teclado (Desktop)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs text-[#d6d6d6]">
                  <div><span className="text-[#FDCC0D] font-mono">Espacio</span> · Room</div>
                  <div><span className="text-[#FDCC0D] font-mono">K</span> · Kroom</div>
                  <div><span className="text-[#00DDFF] font-mono">2</span> · Shambles</div>
                  <div><span className="text-[#00DDFF] font-mono">3</span> · Mes</div>
                  <div><span className="text-[#FDCC0D] font-mono">V</span> · Modo AR</div>
                  <div><span className="text-[#FDCC0D] font-mono">B</span> · Blitz</div>
                  <div><span className="text-[#00DDFF] font-mono">R</span> · Reset</div>
                  <div><span className="text-[#00DDFF] font-mono">H</span> · Ocultar UI</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-t border-[#333333] bg-[#0a0d12] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <label className="flex items-center gap-2 text-xs text-[#c8d0dc] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="accent-[#FDCC0D] w-4 h-4 cursor-pointer shrink-0"
            />
            <span>No abrir automáticamente al iniciar</span>
          </label>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => onEnableHandTrackingAndClose(dontShowAgain)}
              className="sgx-btn sgx-btn--sm sgx-btn--cyan flex-1 sm:flex-initial"
            >
              <Camera className="w-3.5 h-3.5" /> Activar Mano IA
            </button>
            <button
              onClick={() => onClose(dontShowAgain)}
              className="sgx-btn sgx-btn--sm is-active flex-1 sm:flex-initial"
              data-testid="tutorial-start-btn"
            >
              ¡Empezar!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

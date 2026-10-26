import { useCallback, useEffect, useState } from 'react';
import { Scene } from './scene/Scene.jsx';
import { StartScreen } from './ui/StartScreen.jsx';
import { TitleLog, StatusBar, PowerGuide } from './ui/Hud.jsx';
import { CameraPreview } from './ui/CameraPreview.jsx';
import { Callout, Flash } from './ui/Overlays.jsx';
import { Tutorial, tutorialDone } from './ui/Tutorial.jsx';
import { tracker } from './core/handTracker.js';
import { unlockAudio, isMuted, setMuted } from './core/audio.js';
import { resetWorld } from './core/world.js';
import { world } from './core/instance.js';
import { pushLog } from './core/store.js';

const DEBUG = new URLSearchParams(location.search).has('debug');

export default function App() {
  const [phase, setPhase] = useState('intro'); // intro | loading | running
  const [status, setStatus] = useState({ camera: 'idle', model: 'idle' });
  const [error, setError] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [muted, setMutedState] = useState(isMuted());

  const start = useCallback(async () => {
    unlockAudio();
    setError(null);
    setPhase('loading');
    try {
      if (DEBUG) {
        const { installDebugHooks } = await import('./debug/debugHooks.js');
        installDebugHooks();
        setStatus({ camera: 'ready', model: 'ready' });
      } else {
        await tracker.start((s) => setStatus((prev) => ({ ...prev, ...s })));
      }
      setPhase('running');
      setShowTutorial(!tutorialDone());
      pushLog('Quirófano listo · muestra tus manos');
    } catch (e) {
      console.error(e);
      setError(e.message || String(e));
      setPhase('intro');
    }
  }, []);

  useEffect(() => () => tracker.stop(), []);

  const reset = () => pushLog(resetWorld(world).log);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  // Atajos de teclado para lo que no tiene gesto.
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e) => {
      if (e.target.closest('input, textarea')) return;
      if (e.key === 'r' || e.key === 'R') reset();
      else if (e.key === 'g' || e.key === 'G') setGuideOpen((v) => !v);
      else if (e.key === 'm' || e.key === 'M') toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const running = phase === 'running';
  return (
    <div className="app">
      <div className="stage">
        <Scene />
      </div>
      <Flash />
      <Callout />

      {running ? (
        <div className={`hud ${guideOpen ? 'guide-open' : ''}`}>
          <TitleLog />
          <CameraPreview />
          <div className="bottom-left">
            {guideOpen && <PowerGuide />}
            <StatusBar
              onReset={reset}
              guideOpen={guideOpen}
              onToggleGuide={() => setGuideOpen((v) => !v)}
              onTutorial={() => setShowTutorial(true)}
              muted={muted}
              onToggleMute={toggleMute}
            />
          </div>
          {showTutorial && <Tutorial onClose={() => setShowTutorial(false)} />}
        </div>
      ) : (
        <StartScreen phase={phase} status={status} error={error} onStart={start} debug={DEBUG} />
      )}
    </div>
  );
}

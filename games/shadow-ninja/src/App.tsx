import { useEffect, useRef, useState } from 'react';
import { GameModals } from './components/GameModals';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { TouchControls } from './components/TouchControls';
import { GameEngine } from './game/engine';
import { loadSave, persistSave } from './game/storage';
import type { HudSnapshot, SaveData } from './game/types';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => detectTouchDevice());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const initialSave = loadSave();
    const engine = new GameEngine(
      canvas,
      initialSave,
      (snapshot) => setHud(snapshot),
      (nextSave) => {
        persistSave(nextSave);
        setSave(nextSave);
      }
    );
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStartLevel = (levelIndex: number) => {
    engineRef.current?.startLevel(levelIndex, false);
  };

  const handleUpdateSave = (next: SaveData) => {
    engineRef.current?.updateSave(next);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090c11]">
      <canvas
        ref={canvasRef}
        className={`game-canvas ${hud?.screen === 'PLAYING' && !showTouchControls ? 'cursor-none' : ''}`}
        aria-label="Shadow Ninja game canvas"
      />

      {(!hud || hud.screen === 'TITLE') && (
        <MainMenu
          save={save}
          onStartLevel={handleStartLevel}
          onUpdateSave={handleUpdateSave}
          onToggleMusic={() => engineRef.current?.toggleMusic()}
          onToggleSfx={() => engineRef.current?.toggleSfx()}
        />
      )}

      {hud && hud.screen === 'PLAYING' && (
        <>
          <HUD
            hud={hud}
            showTouchControls={showTouchControls}
            onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
            onPause={() => engineRef.current?.togglePause()}
            onToggleMusic={() => engineRef.current?.toggleMusic()}
            onToggleSfx={() => engineRef.current?.toggleSfx()}
            onSwitchWeapon={() => engineRef.current?.triggerTouchAction('switchWeapon')}
          />
          {showTouchControls && (
            <TouchControls
              weapon={hud.weapon}
              stealth={hud.stealth}
              onHold={(ctrl, active) => engineRef.current?.setTouchControl(ctrl, active)}
              onAction={(action) => engineRef.current?.triggerTouchAction(action)}
            />
          )}
        </>
      )}

      {hud &&
        (hud.screen === 'PAUSED' ||
          hud.screen === 'GAME_OVER' ||
          hud.screen === 'LEVEL_COMPLETE' ||
          hud.screen === 'VICTORY') && (
          <GameModals
            hud={hud}
            onResume={() => engineRef.current?.togglePause()}
            onRestart={() =>
              hud.screen === 'VICTORY'
                ? engineRef.current?.startLevel(1, false)
                : engineRef.current?.restartLevel()
            }
            onRespawn={() => engineRef.current?.respawnAtCheckpoint()}
            onNextLevel={() => engineRef.current?.nextLevel()}
            onMainMenu={() => engineRef.current?.goToTitle()}
            onToggleMusic={() => engineRef.current?.toggleMusic()}
            onToggleSfx={() => engineRef.current?.toggleSfx()}
          />
        )}
    </div>
  );
}

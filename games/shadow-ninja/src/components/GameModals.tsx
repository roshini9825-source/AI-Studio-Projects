import { ArrowRight, Home, Play, RotateCcw, Star } from 'lucide-react';
import { TOTAL_LEVELS } from '../game/constants';
import type { HudSnapshot } from '../game/types';

interface GameModalsProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onRespawn: () => void;
  onNextLevel: () => void;
  onMainMenu: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function GameModals({
  hud,
  onResume,
  onRestart,
  onRespawn,
  onNextLevel,
  onMainMenu,
  onToggleMusic,
  onToggleSfx,
}: GameModalsProps) {
  if (hud.screen === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
        <div className="w-full max-w-sm rounded-lg border border-white/12 bg-[#0e131c] p-6 sm:p-7">
          <h2 className="font-display text-2xl font-semibold text-white">Paused</h2>
          <p className="mt-1 text-xs text-slate-400">
            Level {hud.levelIndex} · {hud.levelName}
            {hud.modifierLabel ? ` · ${hud.modifierLabel}` : ''}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="h-11 px-4 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="h-10 px-4 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 text-slate-100 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restart Level</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleMusic}
                className="h-9 px-3 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-slate-200 transition-colors whitespace-nowrap"
              >
                {hud.musicEnabled ? 'Music: On' : 'Music: Off'}
              </button>
              <button
                type="button"
                onClick={onToggleSfx}
                className="h-9 px-3 rounded-md border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-slate-200 transition-colors whitespace-nowrap"
              >
                {hud.sfxEnabled ? 'SFX: On' : 'SFX: Off'}
              </button>
            </div>
            <button
              type="button"
              onClick={onMainMenu}
              className="h-10 px-4 mt-1 rounded-md text-slate-300 hover:text-white hover:bg-white/5 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Home className="w-4 h-4" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'GAME_OVER') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 backdrop-blur-xs p-4">
        <div className="w-full max-w-sm rounded-lg border border-red-500/30 bg-[#101016] p-6 sm:p-7">
          <h2 className="font-display text-3xl font-bold text-red-400">Game Over</h2>
          <p className="mt-1.5 text-sm text-slate-300">
            Fallen in {hud.levelName}. Score{' '}
            <span className="font-mono tabular-nums text-white">{hud.score.toLocaleString()}</span>.
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onRespawn}
              className="h-11 px-4 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Last Checkpoint</span>
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="h-10 px-4 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Restart Level
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="h-10 px-4 rounded-md text-slate-300 hover:text-white hover:bg-white/5 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Main Menu
            </button>
          </div>
          <p className="mt-4 text-center text-[11px] text-slate-400">
            Press Enter, Space, or R to retry at checkpoint
          </p>
        </div>
      </div>
    );
  }

  if ((hud.screen === 'LEVEL_COMPLETE' || hud.screen === 'VICTORY') && hud.levelSummary) {
    const s = hud.levelSummary;
    const isVictory = hud.screen === 'VICTORY';

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 backdrop-blur-xs p-4">
        <div className="w-full max-w-md rounded-lg border border-amber-400/35 bg-[#0e131c] p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-amber-300">
                {isVictory ? `All ${TOTAL_LEVELS} Levels Cleared` : `Level ${s.levelIndex} Complete`}
                {s.isNewBest ? ' · New Best' : ''}
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">
                {isVictory ? 'Victory' : s.levelName}
              </h2>
            </div>
            <div className="flex items-center gap-1 pt-1 shrink-0" aria-label={`Earned ${s.stars} of 3 stars`}>
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-5 h-5 ${
                    n <= s.stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>
          {s.starHint && (
            <p className="mt-2 text-xs text-slate-400">{s.starHint}</p>
          )}
          {isVictory && (
            <p className="mt-2 text-sm text-slate-300">
              Lord Kageyama has been defeated and peace returns to the mountain valleys.
            </p>
          )}

          <div className="mt-6 divide-y divide-white/8 text-sm">
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-300">Level Score</span>
              <span className="font-mono tabular-nums font-semibold text-white">{s.score.toLocaleString()}</span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-300">Total Run Score</span>
              <span className="font-mono tabular-nums text-amber-300">{s.totalScore.toLocaleString()}</span>
            </div>
            {s.modifierLabel && (
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-300">Stage Modifier</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {s.modifierLabel} (+{s.modifierBonusPct}%)
                </span>
              </div>
            )}
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-300">Treasure Collected</span>
              <span className="font-mono tabular-nums text-slate-100">
                +{s.coinsEarned} Coins · +{s.diamondsEarned} Gems
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-300">Enemies Defeated</span>
              <span className="font-mono tabular-nums text-slate-100">
                {s.enemiesDefeated}/{s.totalEnemies}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-300">Secrets Found</span>
              <span className="font-mono tabular-nums text-slate-100">
                {s.secretsFound}/{s.totalSecrets}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-slate-300">Clear Time</span>
              <span className="font-mono tabular-nums text-slate-100">{formatTime(s.timeSeconds)}</span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            {!isVictory ? (
              <button
                type="button"
                onClick={onNextLevel}
                className="h-11 px-5 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Next Level</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onRestart}
                className="h-11 px-5 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            )}
            <button
              type="button"
              onClick={onMainMenu}
              className="h-10 px-4 rounded-md border border-white/12 bg-white/5 hover:bg-white/10 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Main Menu
            </button>
          </div>
          <p className="mt-4 text-center text-[11px] text-slate-400">
            {isVictory ? 'Press Enter or Space to play again' : 'Press Enter or Space for next level'}
          </p>
        </div>
      </div>
    );
  }

  return null;
}

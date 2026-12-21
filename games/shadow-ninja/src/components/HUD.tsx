import { Pause, Volume2, VolumeX, Music, Gamepad2 } from 'lucide-react';
import { LEVEL_MODIFIERS, TOTAL_LEVELS } from '../game/constants';
import type { HudSnapshot, LevelModifierInfo } from '../game/types';

function modifierTextClass(accent: LevelModifierInfo['accent']): string {
  switch (accent) {
    case 'emerald':
      return 'text-emerald-300';
    case 'sky':
      return 'text-sky-300';
    case 'red':
      return 'text-red-400';
    case 'amber':
      return 'text-amber-300';
    default:
      return 'text-slate-300';
  }
}

interface HUDProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  onPause: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onSwitchWeapon: () => void;
}

function MeterBar({
  value,
  max,
  fillClass,
  trackClass,
}: {
  value: number;
  max: number;
  fillClass: string;
  trackClass: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      className="w-full h-2 rounded-xs overflow-hidden block"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="100" height="8" className={trackClass} />
      <rect x="0" y="0" width={pct} height="8" className={fillClass} />
    </svg>
  );
}

function LevelProgressTrack({
  progress,
  checkpoints,
  bossProgress,
}: {
  progress: number;
  checkpoints: { pos: number; active: boolean }[];
  bossProgress: number | null;
}) {
  const px = Math.max(2, Math.min(98, progress * 100));
  return (
    <svg
      viewBox="0 0 100 10"
      preserveAspectRatio="none"
      className="w-full h-2.5 mt-1.5 block"
      aria-label={`Stage progress ${Math.round(progress * 100)} percent`}
    >
      <rect x="0" y="4" width="100" height="2" rx="1" className="fill-white/15" />
      <rect x="0" y="4" width={px} height="2" rx="1" className="fill-amber-400" />
      {checkpoints.map((cp, i) => (
        <rect
          key={i}
          x={cp.pos * 100 - 1}
          y="2"
          width="2"
          height="6"
          rx="0.5"
          className={cp.active ? 'fill-amber-300' : 'fill-slate-400/75'}
        />
      ))}
      {bossProgress !== null && (
        <rect x={bossProgress * 100 - 1.2} y="1.5" width="2.4" height="7" rx="0.5" className="fill-red-500" />
      )}
      <rect x="97.5" y="1.5" width="2.5" height="7" rx="0.5" className="fill-emerald-400" />
      <rect x={px - 1.5} y="2" width="3" height="6" rx="1" className="fill-white" />
    </svg>
  );
}

export function HUD({
  hud,
  showTouchControls,
  onToggleTouchControls,
  onPause,
  onToggleMusic,
  onToggleSfx,
  onSwitchWeapon,
}: HUDProps) {
  const lowThreshold = Math.max(25, hud.maxHp * 0.25);
  const hpState = hud.hp <= lowThreshold ? 'Low' : hud.hp <= hud.maxHp * 0.55 ? 'Wounded' : 'Healthy';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        {/* Left: Health, Energy, and Active Loadout */}
        <div className="pointer-events-auto w-56 sm:w-68 bg-[#0b0f16]/82 backdrop-blur-sm border border-white/10 rounded-md px-3.5 py-2.5">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-slate-200 whitespace-nowrap">
              Health <span className={`font-normal ${hud.hp <= lowThreshold ? 'text-red-400' : 'text-slate-400'}`}>· {hpState}</span>
            </span>
            <span className="font-mono tabular-nums text-slate-100">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>
          <MeterBar
            value={hud.hp}
            max={hud.maxHp}
            trackClass="fill-white/10"
            fillClass={hud.hp <= lowThreshold ? 'fill-red-500' : 'fill-red-600'}
          />

          <div className="flex items-center justify-between text-xs mt-2.5 mb-1">
            <span className="font-medium text-slate-300">Energy</span>
            <span className="font-mono tabular-nums text-sky-200">
              {hud.energy}/{hud.maxEnergy}
            </span>
          </div>
          <MeterBar
            value={hud.energy}
            max={hud.maxEnergy}
            trackClass="fill-white/10"
            fillClass="fill-sky-400"
          />

          {/* Compact unboxed combat readiness readout */}
          <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-col gap-1 text-[11px] text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onSwitchWeapon}
                className="text-left hover:text-white transition-colors whitespace-nowrap shrink-0"
                title="Switch thrown weapon (Q or Mouse Wheel) · Right Click to aim"
              >
                {hud.weapon === 'kunai' ? 'Kunai' : 'Shuriken'}{' '}
                <span className="text-slate-500">[Q · R-Click]</span>
              </button>
              <span className="md:hidden font-mono tabular-nums text-amber-300 whitespace-nowrap shrink-0">
                L{hud.levelIndex}/{TOTAL_LEVELS}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono tabular-nums text-[11px]">
              <span className={hud.dashReady >= 1 && hud.energy >= 10 ? 'text-slate-200' : 'text-slate-500'}>
                Dash {hud.dashReady >= 1 ? 'OK' : `${Math.round(hud.dashReady * 100)}%`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={hud.smokeReady >= 1 && hud.energy >= 22 ? 'text-slate-200' : 'text-slate-500'}>
                Smoke {hud.smokeReady >= 1 ? 'OK' : `${Math.round(hud.smokeReady * 100)}%`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={hud.specialReady >= 1 && hud.energy >= 45 ? 'text-amber-300' : 'text-slate-500'}>
                Storm {hud.specialReady >= 1 ? 'OK' : `${Math.round(hud.specialReady * 100)}%`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono tabular-nums text-[10.5px]">
              <span className={hud.fanReady >= 1 && hud.energy >= 24 ? 'text-slate-200' : 'text-slate-500'}>
                Fan[F] {hud.fanReady >= 1 ? 'OK' : `${Math.round(hud.fanReady * 100)}%`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={hud.blinkReady >= 1 && hud.energy >= 30 ? 'text-violet-300' : 'text-slate-500'}>
                Blink[G] {hud.blinkReady >= 1 ? 'OK' : `${Math.round(hud.blinkReady * 100)}%`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span
                className={
                  hud.guardActiveTimer > 0
                    ? 'text-sky-300 font-semibold'
                    : hud.guardReady >= 1 && hud.energy >= 25
                    ? 'text-sky-200'
                    : 'text-slate-500'
                }
              >
                Guard[V]{' '}
                {hud.guardActiveTimer > 0
                  ? `${hud.guardActiveTimer.toFixed(1)}s`
                  : hud.guardReady >= 1
                  ? 'OK'
                  : `${Math.round(hud.guardReady * 100)}%`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={hud.healReady >= 1 && hud.energy >= 40 && hud.hp < hud.maxHp ? 'text-emerald-300' : 'text-slate-500'}>
                Mend[H] {hud.healReady >= 1 ? 'OK' : `${Math.round(hud.healReady * 100)}%`}
              </span>
            </div>
          </div>

          {hud.stealth && (
            <div className="mt-1.5 text-[11px] font-medium text-emerald-300">
              Hidden in shadow ·{' '}
              {hud.modifierLabel === LEVEL_MODIFIERS.stealth_watch.label ? '2.5x' : '2x'} strike damage
            </div>
          )}
        </div>

        {/* Center: Level Title, Progress Track & Toast */}
        <div className="hidden md:flex flex-col items-center text-center pt-0.5 min-w-0">
          <div className="bg-[#0b0f16]/78 backdrop-blur-sm border border-white/10 rounded-md px-3.5 py-2 min-w-[260px] max-w-md">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-200">
              <span className="font-mono tabular-nums text-amber-300 whitespace-nowrap">
                Level {hud.levelIndex}/{TOTAL_LEVELS}
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-medium text-white truncate">{hud.levelName}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-300 font-mono tabular-nums whitespace-nowrap">
                Secrets {hud.secretsFound}/{hud.totalSecrets}
              </span>
            </div>
            {(hud.modifierLabel || hud.threatLabel) && (
              <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <span className="whitespace-nowrap">{hud.threatLabel}</span>
                {hud.modifierLabel && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className={`font-medium whitespace-nowrap ${modifierTextClass(hud.modifierAccent)}`}>
                      {hud.modifierLabel}
                    </span>
                  </>
                )}
              </div>
            )}
            <LevelProgressTrack
              progress={hud.progress}
              checkpoints={hud.checkpointsProgress}
              bossProgress={hud.bossProgress}
            />
          </div>
          {hud.toast && (
            <div className="mt-3 bg-[#0b0f16]/88 border border-amber-400/35 rounded-md px-4 py-1.5 text-sm font-medium text-amber-100">
              {hud.toast}
            </div>
          )}
        </div>

        {/* Right: Counters & Utility Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-3 bg-[#0b0f16]/80 backdrop-blur-sm border border-white/10 rounded-md px-3.5 py-2 text-xs">
            <div className="flex items-center gap-2.5 font-mono tabular-nums">
              <span className="text-amber-300" title="Gold Coins">
                {hud.coins} <span className="font-sans text-slate-400 text-[11px]">Coins</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-sky-300" title="Diamonds">
                {hud.diamonds} <span className="font-sans text-slate-400 text-[11px]">Gems</span>
              </span>
              <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-white hidden sm:inline" title="Score">
                {hud.score.toLocaleString()} <span className="font-sans text-slate-400 text-[11px]">Pts</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTouchControls}
              aria-label={showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
              title={showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
              className={`w-9 h-9 rounded-md border flex items-center justify-center transition-colors ${
                showTouchControls
                  ? 'bg-white/15 border-white/30 text-white'
                  : 'bg-[#0b0f16]/80 border-white/10 text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={hud.musicEnabled ? 'Mute music' : 'Unmute music'}
              title={hud.musicEnabled ? 'Mute music' : 'Unmute music'}
              className={`w-9 h-9 rounded-md border flex items-center justify-center transition-colors ${
                hud.musicEnabled
                  ? 'bg-[#0b0f16]/80 border-white/10 text-slate-200 hover:text-white hover:bg-white/10'
                  : 'bg-[#0b0f16]/80 border-white/10 text-slate-500 hover:text-slate-300'
              }`}
            >
              <Music className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleSfx}
              aria-label={hud.sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
              title={hud.sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
              className="w-9 h-9 rounded-md bg-[#0b0f16]/80 border border-white/10 text-slate-200 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
            >
              {hud.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              title="Pause (Esc)"
              className="h-9 px-3 rounded-md bg-[#0b0f16]/80 border border-white/10 text-slate-100 hover:bg-white/10 flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          </div>

          {hud.combo >= 2 && (
            <div className="font-mono tabular-nums text-sm font-semibold text-amber-300 pr-1 whitespace-nowrap">
              {hud.combo}x Combo <span className="text-xs font-normal text-amber-200/80">· {hud.comboMult.toFixed(1)}x pts</span>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Toast */}
      {hud.toast && (
        <div className="md:hidden self-center bg-[#0b0f16]/90 border border-amber-400/35 rounded-md px-3.5 py-1 text-xs font-medium text-amber-100">
          {hud.toast}
        </div>
      )}

      {/* Bottom Center: Boss Health Bar */}
      {hud.boss ? (
        <div
          className={`self-center w-full max-w-lg bg-[#0b0f16]/88 backdrop-blur-sm border border-red-500/35 rounded-md px-4 py-3 ${
            showTouchControls ? 'mb-40 sm:mb-44' : 'mb-2 sm:mb-4'
          }`}
        >
          <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
            <span className="font-display font-semibold tracking-wide text-white">
              {hud.boss.name}
              {hud.boss.phase === 2 && (
                <span className="ml-2 font-sans text-xs font-medium text-red-400">· Phase 2</span>
              )}
            </span>
            <span className="font-mono tabular-nums text-red-200">
              {hud.boss.hp}/{hud.boss.maxHp}
            </span>
          </div>
          <MeterBar
            value={hud.boss.hp}
            max={hud.boss.maxHp}
            trackClass="fill-white/10"
            fillClass={hud.boss.phase === 2 ? 'fill-orange-500' : 'fill-red-600'}
          />
        </div>
      ) : (
        <div />
      )}
    </div>
  );
}

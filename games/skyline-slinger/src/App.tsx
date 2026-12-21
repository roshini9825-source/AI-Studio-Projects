import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Heart,
  Map as MapIcon,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { GameEngine } from './game/GameEngine';
import { HudSnapshot, MinimapBuilding } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'menu',
  health: 100,
  maxHealth: 100,
  webEnergy: 100,
  maxWebEnergy: 100,
  speedKmh: 0,
  altitudeM: 0,
  score: 0,
  elapsedSeconds: 0,
  playerAction: 'idle',
  swingAvailable: false,
  isSwinging: false,
  isClimbing: false,
  isPointerLocked: false,
  swingCombo: 0,
  missions: {
    coinsCollected: 0,
    coinsTotal: 20,
    civiliansRescued: 0,
    civiliansTotal: 4,
    robbersStopped: 0,
    robbersTotal: 5,
    rooftopsReached: 0,
    rooftopsTotal: 3,
    dronesDisabled: 0,
    dronesTotal: 4,
    ringsCleared: 0,
    ringsTotal: 5,
    challengesCompleted: 0,
    challengesTotal: 6,
  },
  challenges: [],
  activeObjective: 'Patrol the city and complete skyline missions.',
  notification: null,
  damageFlash: 0,
  minimap: {
    playerX: 0,
    playerZ: 46,
    playerYaw: Math.PI,
    camYaw: 0,
    markers: [],
  },
};

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [showChallenges, setShowChallenges] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [buildings, setBuildings] = useState<MinimapBuilding[]>([]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new GameEngine(mount, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    setBuildings(engine.getBuildingFootprints());

    const onKeyToggle = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.code === 'KeyM') {
        setShowMinimap((prev) => !prev);
      } else if (e.code === 'Tab') {
        e.preventDefault();
        setShowChallenges((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyToggle);

    return () => {
      window.removeEventListener('keydown', onKeyToggle);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => engineRef.current?.startGame();
  const handlePause = () => engineRef.current?.pauseGame();
  const handleResume = () => engineRef.current?.resumeGame();
  const handleRestart = () => engineRef.current?.restartGame();
  const handleContinueFreeRoam = () => engineRef.current?.continueFreeRoam();
  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const healthPct = Math.max(0, Math.min(100, (hud.health / hud.maxHealth) * 100));
  const webPct = Math.max(0, Math.min(100, (hud.webEnergy / hud.maxWebEnergy) * 100));

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950 text-white">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Damage screen vignette */}
      {hud.damageFlash > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 border-[14px] border-red-500/70 transition-opacity duration-75"
          style={{ opacity: hud.damageFlash * 0.75 }}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud.screen === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
          {/* Top HUD Row */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left: Health, Web Energy & Telemetry */}
            <div className="pointer-events-auto w-72 rounded-xl border border-white/12 bg-slate-950/88 p-3.5 shadow-lg">
              <div className="flex items-center justify-between text-xs font-medium text-slate-200 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-red-400" />
                  Health
                </span>
                <span className="font-mono-tabular text-slate-100">
                  {hud.health} / {hud.maxHealth}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded bg-slate-800 mb-3">
                <div
                  className="h-full bg-red-500 transition-[width] duration-100"
                  style={{ width: `${healthPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs font-medium text-slate-200 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-sky-400" />
                  Web Energy
                </span>
                <span className="font-mono-tabular text-slate-100">{hud.webEnergy}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded bg-slate-800 mb-3">
                <div
                  className="h-full bg-sky-400 transition-[width] duration-75"
                  style={{ width: `${webPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-xs text-slate-300">
                <span className="font-mono-tabular">{hud.speedKmh} km/h</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono-tabular">Alt {hud.altitudeM}m</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-mono-tabular text-amber-300">{hud.score} pts</span>
              </div>
            </div>

            {/* Top-Center: Mission Objective & Counters */}
            <div className="pointer-events-auto hidden md:flex flex-col items-center max-w-xl">
              <div className="rounded-xl border border-white/12 bg-slate-950/88 px-4 py-2.5 shadow-lg text-center">
                <div className="flex items-center justify-center gap-2 text-sm font-semibold text-white">
                  <Target className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{hud.activeObjective}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5 text-xs text-slate-300 font-mono-tabular">
                  <span className="flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    Coins {hud.missions.coinsCollected}/{hud.missions.coinsTotal}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-cyan-400" />
                    Civilians {hud.missions.civiliansRescued}/{hud.missions.civiliansTotal}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                    Robbers {hud.missions.robbersStopped}/{hud.missions.robbersTotal}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    Drones {hud.missions.dronesDisabled}/{hud.missions.dronesTotal}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    Gates {hud.missions.ringsCleared}/{hud.missions.ringsTotal}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="flex items-center gap-1">
                    <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                    Rooftops {hud.missions.rooftopsReached}/{hud.missions.rooftopsTotal}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowChallenges((v) => !v)}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
                >
                  <span>
                    City Tasks &amp; Challenges ({hud.missions.challengesCompleted}/{hud.missions.challengesTotal})
                  </span>
                  {showChallenges ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {showChallenges && (
                  <div className="mt-2 border-t border-white/10 pt-2 flex flex-col gap-1 text-left text-xs">
                    {hud.challenges.map((ch) => (
                      <div
                        key={ch.id}
                        className={`flex items-center justify-between gap-4 ${
                          ch.completed ? 'text-emerald-300' : 'text-slate-300'
                        }`}
                      >
                        <span>{ch.label}</span>
                        <span className="font-mono-tabular">
                          {ch.completed ? 'Done' : ch.progressText}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {hud.notification && (
                <div className="mt-2 rounded-lg border border-sky-400/35 bg-slate-950/92 px-3.5 py-1.5 text-xs font-medium text-sky-200 shadow">
                  {hud.notification}
                </div>
              )}
            </div>

            {/* Top-Right: Pause, Mute & Restart Buttons */}
            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-slate-950/88 px-3 text-xs font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span className="hidden sm:inline">{muted ? 'Muted' : 'Sound'}</span>
              </button>
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-slate-950/88 px-3.5 text-xs font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
                <span>Pause</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/12 bg-slate-950/88 px-3.5 text-xs font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>
            </div>
          </div>

          {/* Center Crosshair & Contextual Action Indicator */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center">
              <div
                className={`h-2 w-2 rounded-full border transition-transform duration-100 ${
                  hud.isSwinging
                    ? 'scale-125 border-sky-300 bg-sky-400'
                    : hud.swingAvailable
                      ? 'scale-110 border-white bg-sky-400/70'
                      : 'border-white/75 bg-white/40'
                }`}
              />
            </div>
            <div className="mt-3 text-xs font-medium tracking-wide text-white/90 drop-shadow">
              {hud.isSwinging
                ? `Swinging · Combo x${hud.swingCombo}`
                : hud.isClimbing
                  ? 'Wall Climbing · Space to Leap'
                  : hud.swingAvailable
                    ? 'Right-Click to Swing'
                    : !hud.isPointerLocked
                      ? 'Click viewport to lock camera · Drag or move mouse to look'
                      : ''}
            </div>
          </div>

          {/* Bottom Row: Controls Dock (Center) + Radar Minimap (Bottom-Right) */}
          <div className="relative flex items-end justify-center">
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => setControlsCollapsed((v) => !v)}
                className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 rounded-md border border-white/12 bg-slate-950/88 px-2.5 py-1 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <span>{controlsCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
                {controlsCollapsed ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {!controlsCollapsed && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-xl border border-white/12 bg-slate-950/88 px-4 py-2 text-xs text-slate-200 shadow-lg">
                  <span>
                    <strong className="text-white">WASD</strong> Move &amp; Climb
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    <strong className="text-white">Shift</strong> Run
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    <strong className="text-white">Space</strong> Jump / 2x Flip
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    <strong className="text-sky-300">Left Click</strong> Shoot Web
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    <strong className="text-red-400">Right Click / E</strong> Web Swing
                  </span>
                </div>
              )}
            </div>

            {/* Bottom-Right Radar Minimap */}
            <div className="pointer-events-auto absolute right-0 bottom-0 hidden sm:flex flex-col items-end gap-1.5">
              {showMinimap && (
                <div className="rounded-2xl border border-white/12 bg-slate-950/90 p-2.5 shadow-xl flex flex-col items-center gap-2">
                  <Minimap buildings={buildings} state={hud.minimap} size={160} />
                  <div className="grid grid-cols-3 gap-x-2.5 gap-y-0.5 text-[10px] text-slate-300">
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
                      Robber
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-2 w-2 bg-cyan-400" />
                      Civilian
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-2 w-2 rounded-full bg-yellow-400" />
                      Coin
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-2 w-2 rotate-45 bg-orange-500" />
                      Drone
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-2 w-2 rounded-full border border-sky-400" />
                      Gate
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                      Roof
                    </span>
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowMinimap((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-slate-950/88 px-2.5 py-1 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{showMinimap ? 'Hide Map (M)' : 'Show Map (M)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Menu Overlay */}
      {hud.screen === 'menu' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 p-6">
          <div className="w-full max-w-xl rounded-2xl border border-white/15 bg-slate-950/92 p-7 shadow-2xl">
            <p className="text-xs font-medium tracking-wide text-sky-400 mb-2">
              Open-World 3D Superhero Patrol
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
              Skyline Slinger
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Swing between sunlit skyscrapers, scale glass towers, rescue stranded citizens, and
              web-trap city robbers across a bustling 3D metropolis.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/10 pt-5 text-xs text-slate-300">
              <div className="space-y-1.5">
                <p className="font-semibold text-white text-sm">Controls</p>
                <p>WASD — Walk, Run &amp; Climb Walls</p>
                <p>Shift — Sprint · Space — Jump &amp; Double Jump</p>
                <p>Left Click (or Q) — Shoot Web</p>
                <p>Right Click (or E) — Hold to Web Swing</p>
                <p>Mouse — Third-Person Camera</p>
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-white text-sm">City Tasks &amp; Missions</p>
                <p>Collect 20 Spider Coins &amp; 5 Sky Gates</p>
                <p>Rescue 4 Stranded Civilians</p>
                <p>Stop 5 Enemy Robbers &amp; 4 Rogue Drones</p>
                <p>Reach 3 Skyline Rooftop Beacons</p>
                <p>Complete 6 Aerial &amp; Climbing Tasks</p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={handleToggleMute}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-4 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Audio Muted' : 'Audio On'}</span>
              </button>

              <button
                type="button"
                onClick={handleStart}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-red-600 px-7 text-sm font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Patrol</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {hud.screen === 'paused' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/65 p-6">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/94 p-6 shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-white">Game Paused</h2>
            <p className="mt-1 text-sm text-slate-300">
              Coins {hud.missions.coinsCollected}/{hud.missions.coinsTotal} · Robbers{' '}
              {hud.missions.robbersStopped}/{hud.missions.robbersTotal} · Time{' '}
              <span className="font-mono-tabular">{formatTime(hud.elapsedSeconds)}</span>
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleResume}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-500 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Patrol</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 bg-slate-900 px-5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart City</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over & Victory Screens */}
      {(hud.screen === 'gameover' || hud.screen === 'victory') && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-6">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-950/95 p-7 shadow-2xl">
            <p
              className={`text-xs font-semibold tracking-wide ${
                hud.screen === 'victory' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {hud.screen === 'victory' ? 'All Primary Missions Complete' : 'Health Depleted'}
            </p>
            <h2 className="font-display mt-1 text-3xl font-bold text-white">
              {hud.screen === 'victory' ? 'City Saved' : 'Game Over'}
            </h2>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-b border-white/10 py-4 text-xs">
              <div>
                <p className="text-slate-400">Final Score</p>
                <p className="font-mono-tabular text-lg font-bold text-amber-300">{hud.score}</p>
              </div>
              <div>
                <p className="text-slate-400">Patrol Time</p>
                <p className="font-mono-tabular text-lg font-bold text-white">
                  {formatTime(hud.elapsedSeconds)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Spider Coins</p>
                <p className="font-mono-tabular text-sm font-semibold text-white">
                  {hud.missions.coinsCollected} / {hud.missions.coinsTotal}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Robbers Stopped</p>
                <p className="font-mono-tabular text-sm font-semibold text-white">
                  {hud.missions.robbersStopped} / {hud.missions.robbersTotal}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Civilians Rescued</p>
                <p className="font-mono-tabular text-sm font-semibold text-white">
                  {hud.missions.civiliansRescued} / {hud.missions.civiliansTotal}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Drones Disabled</p>
                <p className="font-mono-tabular text-sm font-semibold text-white">
                  {hud.missions.dronesDisabled} / {hud.missions.dronesTotal}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Skyline Gates</p>
                <p className="font-mono-tabular text-sm font-semibold text-white">
                  {hud.missions.ringsCleared} / {hud.missions.ringsTotal}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Rooftops Reached</p>
                <p className="font-mono-tabular text-sm font-semibold text-white">
                  {hud.missions.rooftopsReached} / {hud.missions.rooftopsTotal}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              {hud.screen === 'victory' && (
                <button
                  type="button"
                  onClick={handleContinueFreeRoam}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-slate-900 px-4 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Free Roam
                </button>
              )}
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-6 text-sm font-semibold text-white hover:bg-red-500 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

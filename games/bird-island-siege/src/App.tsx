import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Unlock,
  Volume2,
  VolumeX,
  Grid,
  ArrowRight,
  Zap,
  RotateCw,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { GameCanvas } from './components/GameCanvas';
import { soundFX } from './game/audio';
import { LEVELS } from './game/levels';
import {
  BIRD_CATALOG,
  BirdType,
  CampaignProgress,
  DifficultyLevel,
  GameState,
  LevelDef,
} from './game/types';
import img_movie_key_art_1797581733155 from './assets/images/movie_key_art_1797581733155.jpg';

const STORAGE_KEY = 'bird_island_siege_progress_v1';

function loadInitialProgress(): CampaignProgress {
  const defaults: CampaignProgress = {};
  LEVELS.forEach((lvl, idx) => {
    defaults[lvl.id] = {
      unlocked: idx === 0,
      stars: 0,
      highScore: 0,
    };
  });

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as CampaignProgress;
    LEVELS.forEach((lvl, idx) => {
      if (parsed[lvl.id]) {
        defaults[lvl.id] = {
          unlocked: idx === 0 ? true : Boolean(parsed[lvl.id].unlocked),
          stars: Number(parsed[lvl.id].stars) || 0,
          highScore: Number(parsed[lvl.id].highScore) || 0,
        };
      }
    });
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function BirdEmblem({ type, size = 28 }: { type: BirdType; size?: number }) {
  const meta = BIRD_CATALOG[type];
  return (
    <span
      className="inline-flex items-center justify-center rounded-full shrink-0 border border-slate-900/30 shadow-inner"
      style={{
        width: size,
        height: size,
        backgroundColor: meta.color,
      }}
      aria-hidden="true"
    >
      <span className="flex items-center gap-0.5">
        <span className="w-1.5 h-1.5 rounded-full bg-white border border-slate-900" />
        <span className="w-1.5 h-1.5 rounded-full bg-white border border-slate-900" />
      </span>
    </span>
  );
}

type ViewportProfile = {
  width: number;
  height: number;
  isPortrait: boolean;
  isPhonePortrait: boolean;
  isTabletPortrait: boolean;
};

function getViewportProfile(): ViewportProfile {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 800,
      isPortrait: false,
      isPhonePortrait: false,
      isTabletPortrait: false,
    };
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isPortrait = w < h;
  const shortSide = Math.min(w, h);
  const isTouch =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches) ||
    navigator.maxTouchPoints > 0;

  const isPhonePortrait = isPortrait && shortSide <= 540;
  const isTabletPortrait =
    isPortrait && isTouch && shortSide > 540 && shortSide <= 1280;

  return { width: w, height: h, isPortrait, isPhonePortrait, isTabletPortrait };
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [progress, setProgress] = useState<CampaignProgress>(() => loadInitialProgress());
  const [currentLevelIdx, setCurrentLevelIdx] = useState<number>(0);
  const [runSeed, setRunSeed] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(() => soundFX.isMuted());
  const [inspectTarget, setInspectTarget] = useState<'sling' | 'fortress'>('sling');
  const [heroImgFailed, setHeroImgFailed] = useState<boolean>(false);
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | DifficultyLevel>('ALL');
  const [swapSignal, setSwapSignal] = useState<{ type: BirdType; seq: number } | null>(null);
  const [swapQueueSignal, setSwapQueueSignal] = useState<{ index: number; seq: number } | null>(null);
  const [showBirdTray, setShowBirdTray] = useState<boolean>(false);
  const [viewport, setViewport] = useState<ViewportProfile>(() => getViewportProfile());
  const [forceLandscapeOnPhone, setForceLandscapeOnPhone] = useState<boolean>(true);
  const [tabletMovedHorizontal, setTabletMovedHorizontal] = useState<boolean>(false);
  const [tabletManualLandscape, setTabletManualLandscape] = useState<boolean | null>(null);
  const [sensorRefreshTick, setSensorRefreshTick] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const currentLevel: LevelDef = LEVELS[currentLevelIdx] ?? LEVELS[0];

  const [hud, setHud] = useState<{
    score: number;
    pigsRemaining: number;
    totalPigs: number;
    activeBird: BirdType | null;
    queuedBirds: BirdType[];
    canTriggerAbility: boolean;
    birdInFlight: boolean;
    canSwapBird: boolean;
  }>({
    score: 0,
    pigsRemaining: currentLevel.pigs.length,
    totalPigs: currentLevel.pigs.length,
    activeBird: currentLevel.birds[0] ?? null,
    queuedBirds: currentLevel.birds.slice(1),
    canTriggerAbility: false,
    birdInFlight: false,
    canSwapBird: true,
  });

  const [roundResult, setRoundResult] = useState<{
    score: number;
    stars: number;
    unusedBirds: number;
    isNewBest: boolean;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  const totalStarsEarned = useMemo(
    () => Object.values(progress).reduce((sum, item) => sum + item.stars, 0),
    [progress]
  );
  const maxTotalStars = LEVELS.length * 3;

  const requestMotionSensorsIfNeeded = useCallback(async () => {
    try {
      const DME = window.DeviceMotionEvent as
        | (typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> })
        | undefined;
      if (DME && typeof DME.requestPermission === 'function') {
        await DME.requestPermission().catch(() => undefined);
      }
      const DOE = window.DeviceOrientationEvent as
        | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> })
        | undefined;
      if (DOE && typeof DOE.requestPermission === 'function') {
        await DOE.requestPermission().catch(() => undefined);
      }
      setSensorRefreshTick((t) => t + 1);
    } catch {
      // ignore if unsupported
    }
  }, []);

  const startLevel = useCallback(
    (idx: number) => {
      soundFX.playClick();
      void requestMotionSensorsIfNeeded();
      setCurrentLevelIdx(idx);
      setRunSeed((s) => s + 1);
      setRoundResult(null);
      setInspectTarget('sling');
      setGameState('PLAYING');
    },
    [requestMotionSensorsIfNeeded]
  );

  const handlePlayCampaign = () => {
    // Launch furthest unlocked level
    let targetIdx = 0;
    for (let i = LEVELS.length - 1; i >= 0; i--) {
      if (progress[LEVELS[i].id]?.unlocked) {
        targetIdx = i;
        break;
      }
    }
    startLevel(targetIdx);
  };

  const handleRestart = useCallback(() => {
    soundFX.playClick();
    setRunSeed((s) => s + 1);
    setRoundResult(null);
    setInspectTarget('sling');
    setGameState('PLAYING');
  }, []);

  const handleToggleMute = () => {
    const nextMuted = soundFX.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) soundFX.playClick();
  };

  const handleLevelWin = useCallback(
    (finalScore: number, unusedBirds: number) => {
      const [t1, t2, t3] = currentLevel.starThresholds;
      const earnedStars =
        finalScore >= t3 ? 3 : finalScore >= t2 ? 2 : finalScore >= t1 ? 1 : 1;

      const prevBest = progress[currentLevel.id]?.highScore ?? 0;
      const isNewBest = finalScore > prevBest;

      setProgress((prev) => {
        const next: CampaignProgress = { ...prev };
        next[currentLevel.id] = {
          unlocked: true,
          stars: Math.max(prev[currentLevel.id]?.stars ?? 0, earnedStars),
          highScore: Math.max(prevBest, finalScore),
        };
        const nextLevel = LEVELS[currentLevelIdx + 1];
        if (nextLevel) {
          next[nextLevel.id] = {
            unlocked: true,
            stars: prev[nextLevel.id]?.stars ?? 0,
            highScore: prev[nextLevel.id]?.highScore ?? 0,
          };
        }
        return next;
      });

      setRoundResult({
        score: finalScore,
        stars: earnedStars,
        unusedBirds,
        isNewBest,
      });
      setGameState('ROUND_SUMMARY');
    },
    [currentLevel, currentLevelIdx, progress]
  );

  const handleLevelFail = useCallback((finalScore: number) => {
    setRoundResult({
      score: finalScore,
      stars: 0,
      unusedBirds: 0,
      isNewBest: false,
    });
    setGameState('GAME_OVER');
  }, []);

  const handleUnlockAll = () => {
    soundFX.playClick();
    setProgress((prev) => {
      const next: CampaignProgress = { ...prev };
      LEVELS.forEach((lvl) => {
        next[lvl.id] = {
          unlocked: true,
          stars: prev[lvl.id]?.stars ?? 0,
          highScore: prev[lvl.id]?.highScore ?? 0,
        };
      });
      return next;
    });
  };

  // Detect phone/tablet portrait orientation & fullscreen state
  useEffect(() => {
    const checkViewport = () => {
      const next = getViewportProfile();
      setViewport(next);
      if (!next.isTabletPortrait) {
        setTabletMovedHorizontal(false);
      }
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      checkViewport();
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  // Auto-horizontal for tablets based on physical movement / tilt (monitor view before movement)
  useEffect(() => {
    if (!viewport.isTabletPortrait || tabletManualLandscape !== null) return;

    let horizSince: number | null = null;
    let uprightSince: number | null = null;

    const applySensorTilt = (wantsHorizontal: boolean, wantsUpright: boolean) => {
      const now = performance.now();
      if (wantsHorizontal) {
        uprightSince = null;
        if (horizSince === null) horizSince = now;
        else if (now - horizSince >= 280) {
          setTabletMovedHorizontal(true);
        }
      } else if (wantsUpright) {
        horizSince = null;
        if (uprightSince === null) uprightSince = now;
        else if (now - uprightSince >= 360) {
          setTabletMovedHorizontal(false);
        }
      } else {
        horizSince = null;
        uprightSince = null;
      }
    };

    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x == null || acc.y == null) return;
      const ax = Math.abs(acc.x);
      const ay = Math.abs(acc.y);
      applySensorTilt(ax >= 5.5 && ax > ay + 1.2, ax <= 3.2 && ay >= 5.4);
    };

    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const g = Math.abs(e.gamma);
      const b = Math.abs(e.beta);
      applySensorTilt(g >= 38 && b <= 55, g <= 20 && b >= 42);
    };

    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('deviceorientation', onOrientation);
    };
  }, [viewport.isTabletPortrait, tabletManualLandscape, sensorRefreshTick]);

  const handleToggleFullscreen = async () => {
    soundFX.playClick();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orientation = screen.orientation as
          | { lock?: (mode: string) => Promise<void> }
          | undefined;
        await orientation?.lock?.('landscape').catch(() => undefined);
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore if fullscreen or orientation lock is restricted by browser/iframe
    }
  };

  // Keyboard Escape for Pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (gameState === 'PLAYING') setGameState('PAUSED');
        else if (gameState === 'PAUSED') setGameState('PLAYING');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col">
        {/* Clean Top Navigation Contract */}
        <header className="w-full border-b border-slate-800/80 bg-slate-950/90">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 sm:gap-8">
            <span className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              <img src="./favicon.png" alt="" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0" />
              Bird Island Siege
            </span>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setGameState('LEVEL_SELECT');
                }}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Island Map
              </button>
              <a
                href="#flock-roster"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                The Flock
              </a>
              <a
                href="#how-to-play"
                className="hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Controls
              </a>
              <button
                type="button"
                onClick={handleToggleMute}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {muted ? 'Audio Off' : 'Audio On'}
              </button>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handlePlayCampaign}
                className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Play Campaign
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10 sm:space-y-14">
          {/* Hero Split Section */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-8">
              <div className="space-y-4 sm:space-y-5">
                <div className="text-xs font-medium text-amber-400 tracking-wide">
                  Bird Island · 100 Siege Levels · {totalStarsEarned}/{maxTotalStars} Stars
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08]">
                  Topple the Piggy Fortresses. Rescue the Eggs.
                </h1>
                <p className="text-slate-300 text-base leading-relaxed">
                  Command 11 unique feathered heroes—Red, Chuck, Bomb, Matilda, The
                  Blues, Terence, Hal, Bubbles, Stella, Silver, and Mighty Eagle—across
                  100 escalating levels to overthrow King Leonard Mudbeard.
                </p>
              </div>

              <div className="pt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePlayCampaign}
                  className="inline-flex items-center gap-2 px-6 py-3 text-base font-bold text-slate-950 bg-amber-400 rounded-xl hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Siege
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setGameState('LEVEL_SELECT');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-base font-semibold text-white bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Grid className="w-4 h-4" />
                  Level Select
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 min-h-[340px]">
              {!heroImgFailed ? (
                <img
                  src={img_movie_key_art_1797581733155}
                  alt="Feathered birds launching from a giant wooden slingshot toward a Piggy Island fortress"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full min-h-[340px] bg-gradient-to-br from-sky-900 via-emerald-900 to-amber-900 flex items-center justify-center p-8 text-center">
                  <div className="space-y-2">
                    <div className="font-display text-2xl font-bold text-white">
                      Bird Island vs. Piggy Island
                    </div>
                    <p className="text-sm text-slate-200">
                      100 Destructible Fortresses · Real Rigid-Body Physics
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent pointer-events-none" />
              <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-100">
                <span className="font-semibold">
                  Pull slingshot to aim · Tap mid-air or press Space for bird powers
                </span>
                <span className="font-mono-num text-amber-300 font-semibold">
                  11 Playable Heroes
                </span>
              </div>
            </div>
          </section>

          {/* Meet the Flock Roster */}
          <section id="flock-roster" className="space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-slate-800 pb-4">
              <h2 className="font-display text-2xl font-bold text-white">
                The Hero Flock & Special Abilities
              </h2>
              <span className="text-sm text-slate-400">
                Trigger abilities mid-flight with Click or Spacebar
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(Object.keys(BIRD_CATALOG) as BirdType[]).map((key) => {
                const bird = BIRD_CATALOG[key];
                return (
                  <div
                    key={bird.type}
                    className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-start gap-4"
                  >
                    <BirdEmblem type={bird.type} size={42} />
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-baseline gap-2">
                        <h3 className="font-display text-lg font-bold text-white">
                          {bird.name}
                        </h3>
                        <span className="text-xs text-slate-400">· {bird.title}</span>
                      </div>
                      <div className="text-xs font-semibold text-amber-400">
                        {bird.abilityName}
                      </div>
                      <p className="text-sm text-slate-300 leading-snug">
                        {bird.abilityHint}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Controls & Mechanics */}
          <section
            id="how-to-play"
            className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-slate-800 pt-8"
          >
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-bold text-white">
                01. Pull & Aim
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Drag backward on the slingshot pouch to set launch power and follow
                the dotted trajectory arc. Drag open sky to pan across the fortress.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-bold text-white">
                02. Match Materials
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                The Blues shatter ice glass, Chuck tears through timber beams, and
                Bomb or Terence crack heavy stone walls and TNT vaults.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-bold text-white">
                03. Score Big
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Chain-react red TNT crates and spare unused birds in your queue for a
                +10,000 bonus per bird toward 3-star ratings.
              </p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  if (gameState === 'LEVEL_SELECT') {
    const filteredLevels =
      difficultyFilter === 'ALL'
        ? LEVELS
        : LEVELS.filter((l) => l.difficulty === difficultyFilter);
    const chapters = Array.from(new Set(filteredLevels.map((l) => l.chapter)));

    const diffColor = (diff: DifficultyLevel) => {
      if (diff === 'Easy') return 'text-emerald-400';
      if (diff === 'Medium') return 'text-amber-400';
      return 'text-rose-400';
    };

    return (
      <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col">
        <header className="w-full border-b border-slate-800 bg-slate-950/95 sticky top-0 z-20 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setGameState('TITLE_MENU');
              }}
              className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold text-white hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img src="./favicon.png" alt="" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg shrink-0" />
              Bird Island Siege
            </button>

            <div className="flex items-center gap-2.5 sm:gap-6 text-xs sm:text-sm text-slate-300">
              <span className="font-mono-num whitespace-nowrap">
                {totalStarsEarned}/{maxTotalStars} ★
              </span>
              <button
                type="button"
                onClick={handleUnlockAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>
                  Unlock<span className="hidden sm:inline"> All 100</span>
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 sm:space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
            <div className="space-y-1.5 sm:space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                100-Level Island Campaign
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Easy forts (1–25), Medium balloon, spike, boulder &amp; windmill trials (26–60), and Hard magma &amp; steel castles (61–100).
              </p>
            </div>

            {/* Interactive Difficulty Filter Tabs */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl self-start max-w-full">
              {(
                [
                  { id: 'ALL', label: 'All (100)' },
                  { id: 'Easy', label: 'Easy (1–25)' },
                  { id: 'Medium', label: 'Medium (26–60)' },
                  { id: 'Hard', label: 'Hard (61–100)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setDifficultyFilter(tab.id);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    difficultyFilter === tab.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {chapters.map((chapterName) => {
            const chapterLevels = filteredLevels.filter((l) => l.chapter === chapterName);
            return (
              <section key={chapterName} className="space-y-4">
                <h2 className="font-display text-lg font-bold text-amber-400 border-b border-slate-800 pb-2">
                  {chapterName}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {chapterLevels.map((lvl) => {
                    const idx = LEVELS.findIndex((x) => x.id === lvl.id);
                    const save = progress[lvl.id];
                    const unlocked = save?.unlocked ?? idx === 0;
                    const stars = save?.stars ?? 0;
                    const best = save?.highScore ?? 0;

                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => startLevel(idx)}
                        className={`text-left rounded-xl p-4 border transition-all flex flex-col justify-between gap-4 ${
                          unlocked
                            ? 'bg-slate-900 border-slate-800 hover:border-amber-400/70 hover:bg-slate-900/80 cursor-pointer'
                            : 'bg-slate-900/40 border-slate-800/50 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                            <span className="font-mono-num">
                              #{lvl.id} ·{' '}
                              <span className={diffColor(lvl.difficulty)}>
                                {lvl.difficulty}
                              </span>
                            </span>
                            {unlocked ? (
                              <span className="flex items-center gap-0.5">
                                {[1, 2, 3].map((n) => (
                                  <Star
                                    key={n}
                                    className={`w-3.5 h-3.5 ${
                                      n <= stars
                                        ? 'text-amber-400 fill-amber-400'
                                        : 'text-slate-700'
                                    }`}
                                  />
                                ))}
                              </span>
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-slate-500" />
                            )}
                          </div>
                          <h3 className="font-display text-base font-bold text-white leading-snug">
                            {lvl.name}
                          </h3>
                          <p className="text-xs text-slate-400 leading-snug line-clamp-2">
                            {lvl.subtitle}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-800/80">
                          <div className="flex items-center -space-x-1.5">
                            {lvl.birds.slice(0, 5).map((b, bIdx) => (
                              <BirdEmblem key={`${lvl.id}-${bIdx}`} type={b} size={20} />
                            ))}
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-300">
                            {best > 0 ? best.toLocaleString() : `${lvl.pigs.length} Pigs`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </main>
      </div>
    );
  }

  // PLAYING, PAUSED, ROUND_SUMMARY, or GAME_OVER view
  const activeBirdMeta = hud.activeBird ? BIRD_CATALOG[hud.activeBird] : null;
  const bestScoreForLevel = progress[currentLevel.id]?.highScore ?? 0;
  const isRotatedLandscape =
    (viewport.isPhonePortrait && forceLandscapeOnPhone) ||
    (viewport.isTabletPortrait &&
      (tabletManualLandscape !== null ? tabletManualLandscape : tabletMovedHorizontal));
  const isCompactLandscape =
    isRotatedLandscape || (viewport.width > viewport.height && viewport.height <= 540);
  const isNarrowPortrait = viewport.isPhonePortrait && !isRotatedLandscape;

  return (
    <div
      className={
        isRotatedLandscape
          ? 'fixed top-0 left-[100vw] w-[100dvh] h-[100vw] origin-top-left rotate-90 z-40 overflow-hidden bg-slate-950 flex flex-col select-none overscroll-none'
          : 'h-[100dvh] w-screen overflow-hidden bg-slate-950 flex flex-col select-none overscroll-none'
      }
    >
      {/* Compact Top Gameplay HUD & Scoreboard */}
      <header
        className={`shrink-0 bg-slate-950/95 border-b border-slate-800 px-2.5 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-3 z-20 ${
          isCompactLandscape
            ? 'py-1 flex-nowrap'
            : isNarrowPortrait
              ? 'py-1.5 flex-wrap'
              : 'py-2 flex-nowrap'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setGameState('LEVEL_SELECT');
            }}
            className={`px-2.5 sm:px-3 text-xs font-semibold text-slate-200 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompactLandscape || isNarrowPortrait ? 'h-9' : 'min-h-[40px]'
            }`}
          >
            Levels
          </button>
          <div
            className={`${
              isCompactLandscape ? 'flex' : 'hidden sm:flex'
            } items-baseline gap-2 min-w-0`}
          >
            <span className="font-display text-xs sm:text-sm lg:text-base font-bold text-white truncate max-w-[140px] md:max-w-[240px] lg:max-w-none">
              Lv {currentLevel.id}/100: {currentLevel.name}
            </span>
            <span className="hidden xl:inline text-xs text-slate-400 truncate shrink-0">
              · {currentLevel.difficulty} · {currentLevel.chapter}
            </span>
          </div>
        </div>

        {/* Center Scoreboard */}
        <div className="flex items-center gap-2.5 sm:gap-4 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 shrink-0">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] sm:text-xs text-slate-400">Score</span>
            <span className="font-mono-num font-bold text-amber-400 text-sm sm:text-base">
              {hud.score.toLocaleString()}
            </span>
          </div>
          <div className="hidden lg:flex items-baseline gap-1.5">
            <span className="text-xs text-slate-400">Best</span>
            <span className="font-mono-num font-semibold text-slate-200 text-sm">
              {Math.max(bestScoreForLevel, hud.score).toLocaleString()}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] sm:text-xs text-slate-400">Pigs</span>
            <span className="font-mono-num font-bold text-lime-400 text-sm sm:text-base">
              {hud.pigsRemaining}/{hud.totalPigs}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setInspectTarget((prev) => (prev === 'sling' ? 'fortress' : 'sling'));
            }}
            className={`inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompactLandscape || isNarrowPortrait
                ? 'h-9 w-9 lg:w-auto lg:px-3'
                : 'min-h-[40px] min-w-[40px] px-2.5 lg:px-3'
            } ${
              inspectTarget === 'fortress'
                ? 'bg-amber-400 text-slate-950 border-amber-300'
                : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
            }`}
            title="Pan camera to inspect fortress"
          >
            <Eye className="w-4 h-4" />
            <span className="hidden lg:inline">
              {inspectTarget === 'fortress' ? 'Back to Sling' : 'Inspect'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className={`inline-flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer ${
              isCompactLandscape || isNarrowPortrait ? 'h-9 w-9' : 'min-h-[40px] min-w-[40px] p-2'
            }`}
            aria-label="Restart level"
            title="Restart level"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className={`inline-flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer ${
              isCompactLandscape || isNarrowPortrait ? 'h-9 w-9' : 'min-h-[40px] min-w-[40px] p-2'
            }`}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {viewport.isPhonePortrait && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setForceLandscapeOnPhone((v) => !v);
              }}
              className={`h-9 inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 text-[11px] sm:text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                forceLandscapeOnPhone
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
              }`}
              title={forceLandscapeOnPhone ? 'Switch to portrait view' : 'Switch to horizontal view'}
              aria-label="Toggle horizontal view"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">
                {forceLandscapeOnPhone ? 'Horiz' : 'Port'}
              </span>
            </button>
          )}

          {viewport.isTabletPortrait && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                void requestMotionSensorsIfNeeded();
                setTabletManualLandscape((prev) => {
                  if (prev === null) return true;
                  setTabletMovedHorizontal(false);
                  return null;
                });
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isRotatedLandscape
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
              }`}
              title={
                tabletManualLandscape === true
                  ? 'Return to tablet movement auto-horizontal'
                  : 'Lock horizontal view (or tilt tablet sideways)'
              }
              aria-label="Toggle tablet auto-horizontal"
            >
              <RotateCw className="w-4 h-4" />
              <span className="whitespace-nowrap">
                {tabletManualLandscape === true
                  ? 'Horizontal'
                  : tabletMovedHorizontal
                    ? 'Auto Horiz'
                    : 'Auto Rotate'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className={`inline-flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer ${
              isCompactLandscape || isNarrowPortrait ? 'h-9 w-9' : 'min-h-[40px] min-w-[40px] p-2'
            }`}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen landscape'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen landscape'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setGameState((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'));
            }}
            className={`inline-flex items-center justify-center rounded-lg bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer ${
              isCompactLandscape || isNarrowPortrait ? 'h-9 w-9' : 'min-h-[40px] min-w-[40px] p-2'
            }`}
            aria-label="Pause game"
            title="Pause"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Physics Viewport */}
      <div className="relative flex-1 w-full overflow-hidden">
        <GameCanvas
          key={`${currentLevel.id}-${runSeed}`}
          level={currentLevel}
          isPaused={gameState !== 'PLAYING'}
          isRotatedLandscape={isRotatedLandscape}
          inspectTarget={inspectTarget}
          swapSignal={swapSignal}
          swapQueueSignal={swapQueueSignal}
          onInspectReset={() => setInspectTarget('sling')}
          onHudUpdate={setHud}
          onLevelWin={handleLevelWin}
          onLevelFail={handleLevelFail}
        />

        {/* Unobtrusive Active Bird & Ability Callout + Bird Swapper */}
        {gameState === 'PLAYING' && activeBirdMeta && (
          <div
            className={`pointer-events-none absolute flex items-end justify-between ${
              isCompactLandscape
                ? 'bottom-2 left-2.5 right-2.5 flex-nowrap gap-2'
                : 'bottom-3 sm:bottom-4 left-3 sm:left-4 right-3 sm:right-4 flex-wrap gap-2 sm:gap-4'
            }`}
          >
            <div
              className={`flex items-center gap-2 rounded-xl border backdrop-blur-md transition-colors ${
                isCompactLandscape || isNarrowPortrait ? 'px-2.5 py-1.5' : 'px-4 py-2.5'
              } ${
                hud.canTriggerAbility
                  ? 'bg-amber-500/95 border-amber-300 text-slate-950 shadow-lg'
                  : 'bg-slate-950/80 border-slate-700/80 text-slate-100'
              }`}
            >
              <BirdEmblem
                type={activeBirdMeta.type}
                size={isCompactLandscape || isNarrowPortrait ? 22 : 30}
              />
              <div className="text-[11px] sm:text-xs leading-tight">
                <div className="font-bold flex items-center gap-1.5 whitespace-nowrap">
                  <span>{activeBirdMeta.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeBirdMeta.abilityName}</span>
                  {hud.canTriggerAbility && (
                    <span className="inline-flex items-center gap-0.5 font-extrabold uppercase tracking-wide ml-0.5">
                      <Zap className="w-3.5 h-3.5 fill-current" />
                      Tap!
                    </span>
                  )}
                </div>
                <div
                  className={`${isCompactLandscape || isNarrowPortrait ? 'hidden md:block' : ''} ${
                    hud.canTriggerAbility ? 'text-slate-900 font-medium' : 'text-slate-300'
                  }`}
                >
                  {activeBirdMeta.abilityHint}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
              {showBirdTray && hud.canSwapBird && (
                <div className="bg-slate-950/95 border border-slate-700 rounded-xl p-2 sm:p-2.5 shadow-2xl backdrop-blur-md grid grid-cols-4 sm:grid-cols-6 gap-1.5 max-h-[210px] overflow-y-auto">
                  {(Object.keys(BIRD_CATALOG) as BirdType[]).map((bKey) => {
                    const meta = BIRD_CATALOG[bKey];
                    const selected = hud.activeBird === bKey;
                    return (
                      <button
                        key={bKey}
                        type="button"
                        onClick={() => {
                          soundFX.playClick();
                          setSwapSignal((prev) => ({
                            type: bKey,
                            seq: (prev?.seq ?? 0) + 1,
                          }));
                          setShowBirdTray(false);
                        }}
                        className={`flex flex-col items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-600'
                        }`}
                        title={`${meta.name}: ${meta.abilityHint}`}
                      >
                        <BirdEmblem type={bKey} size={20} />
                        <span className="truncate max-w-[56px]">{meta.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                {hud.queuedBirds.length > 0 && (
                  <div className="flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-xl bg-slate-950/85 border border-slate-700/80 backdrop-blur-md text-[11px] sm:text-xs text-slate-300">
                    <span className="hidden lg:inline pl-1">Tap Next to swap:</span>
                    <span className="lg:hidden pl-0.5">Next:</span>
                    <div className="flex items-center gap-1">
                      {hud.queuedBirds.map((qb, i) => {
                        const qbMeta = BIRD_CATALOG[qb];
                        return (
                          <button
                            key={`${qb}-${i}`}
                            type="button"
                            disabled={!hud.canSwapBird}
                            onClick={() => {
                              setSwapQueueSignal((prev) => ({
                                index: i,
                                seq: (prev?.seq ?? 0) + 1,
                              }));
                            }}
                            title={`Tap to swap ${qbMeta.name} into slingshot`}
                            aria-label={`Swap ${qbMeta.name} into slingshot`}
                            className={`inline-flex items-center justify-center rounded-lg border transition-transform ${
                              isCompactLandscape || isNarrowPortrait
                                ? 'min-w-[32px] min-h-[32px]'
                                : 'min-w-[38px] min-h-[38px]'
                            } ${
                              hud.canSwapBird
                                ? 'bg-slate-900 border-slate-700 hover:border-amber-400 active:scale-95 cursor-pointer'
                                : 'bg-slate-900/50 border-slate-800 opacity-60 cursor-default'
                            }`}
                          >
                            <BirdEmblem
                              type={qb}
                              size={isCompactLandscape || isNarrowPortrait ? 20 : 24}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {hud.canSwapBird && (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setShowBirdTray((s) => !s);
                    }}
                    className={`rounded-xl border backdrop-blur-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCompactLandscape || isNarrowPortrait
                        ? 'min-h-[36px] px-2.5 py-1.5'
                        : 'min-h-[40px] px-3.5 py-2'
                    } ${
                      showBirdTray
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-950/85 text-slate-100 border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    {showBirdTray ? 'Close' : isCompactLandscape ? 'Birds (11)' : 'All Birds (11)'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-30 overflow-y-auto">
            <div
              className={`w-full bg-slate-900 border border-slate-700 rounded-2xl text-center shadow-2xl my-auto ${
                isCompactLandscape ? 'max-w-md p-4 space-y-3' : 'max-w-sm p-6 sm:p-7 space-y-5'
              }`}
            >
              <div className="space-y-1">
                <h2
                  className={`font-display font-bold text-white ${
                    isCompactLandscape ? 'text-xl' : 'text-2xl'
                  }`}
                >
                  Game Paused
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  Level {currentLevel.id} · {currentLevel.difficulty} · {currentLevel.name}
                </p>
              </div>
              <div
                className={
                  isCompactLandscape ? 'grid grid-cols-3 gap-2' : 'flex flex-col gap-2.5 sm:gap-3'
                }
              >
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setGameState('PLAYING');
                  }}
                  className="w-full py-2 sm:py-2.5 px-3 sm:px-4 bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold rounded-xl hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="w-full py-2 sm:py-2.5 px-3 sm:px-4 bg-slate-800 text-white text-xs sm:text-sm font-semibold rounded-xl border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setGameState('LEVEL_SELECT');
                  }}
                  className="w-full py-2 sm:py-2.5 px-3 sm:px-4 bg-slate-950 text-slate-300 text-xs sm:text-sm font-medium rounded-xl border border-slate-800 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Levels
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Round Summary (Victory Scoreboard) Modal */}
        {gameState === 'ROUND_SUMMARY' && roundResult && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-30 overflow-y-auto">
            <div
              className={`w-full bg-slate-900 border border-slate-700 rounded-2xl text-center shadow-2xl my-auto ${
                isCompactLandscape ? 'max-w-lg p-4 space-y-2.5' : 'max-w-md p-6 sm:p-8 space-y-5'
              }`}
            >
              <div className={isCompactLandscape ? 'space-y-1' : 'space-y-2'}>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`${isCompactLandscape ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'} ${
                        n <= roundResult.stars
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
                <h2
                  className={`font-display font-extrabold text-white ${
                    isCompactLandscape ? 'text-xl' : 'text-2xl sm:text-3xl'
                  }`}
                >
                  Fortress Cleared!
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  Level {currentLevel.id} · {currentLevel.difficulty} · {currentLevel.name}
                </p>
              </div>

              {isCompactLandscape ? (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[11px] text-slate-400">Final Score</div>
                      <div className="font-mono-num font-bold text-base text-amber-400">
                        {roundResult.score.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Unused Bonus</div>
                      <div className="font-mono-num font-semibold text-sm text-emerald-400">
                        {roundResult.unusedBirds} × 10k
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400">Best Score</div>
                      <div className="font-mono-num font-semibold text-sm text-slate-100">
                        {Math.max(bestScoreForLevel, roundResult.score).toLocaleString()}
                      </div>
                    </div>
                  </div>
                  {roundResult.isNewBest && (
                    <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-amber-300">
                      <Trophy className="w-3.5 h-3.5" />
                      New Level Record
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Final Score</span>
                    <span className="font-mono-num font-bold text-lg text-amber-400">
                      {roundResult.score.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Unused Flock Bonus</span>
                    <span className="font-mono-num text-emerald-400">
                      {roundResult.unusedBirds} × 10,000
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Best Score</span>
                    <span className="font-mono-num text-slate-200">
                      {Math.max(bestScoreForLevel, roundResult.score).toLocaleString()}
                    </span>
                  </div>
                  {roundResult.isNewBest && (
                    <div className="pt-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Trophy className="w-3.5 h-3.5" />
                      New Level Record
                    </div>
                  )}
                </div>
              )}

              <div
                className={`flex gap-2.5 sm:gap-3 ${
                  isCompactLandscape ? 'flex-row' : 'flex-col sm:flex-row'
                }`}
              >
                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex-1 py-2 sm:py-2.5 px-4 bg-slate-800 text-white text-sm font-semibold rounded-xl border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Replay
                </button>
                {currentLevelIdx < LEVELS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => startLevel(currentLevelIdx + 1)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2 sm:py-2.5 px-4 bg-amber-400 text-slate-950 text-sm font-bold rounded-xl hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    Next Level
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setGameState('LEVEL_SELECT');
                    }}
                    className="flex-1 py-2 sm:py-2.5 px-4 bg-amber-400 text-slate-950 text-sm font-bold rounded-xl hover:bg-amber-300 transition-colors cursor-pointer"
                  >
                    Island Map
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Game Over (Defeat Scoreboard) Modal */}
        {gameState === 'GAME_OVER' && roundResult && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-30 overflow-y-auto">
            <div
              className={`w-full bg-slate-900 border border-slate-700 rounded-2xl text-center shadow-2xl my-auto ${
                isCompactLandscape ? 'max-w-md p-4 space-y-3' : 'max-w-md p-6 sm:p-8 space-y-5'
              }`}
            >
              <div className="space-y-1.5">
                <h2
                  className={`font-display font-extrabold text-white ${
                    isCompactLandscape ? 'text-xl' : 'text-2xl sm:text-3xl'
                  }`}
                >
                  Pigs Held the Fort!
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  {hud.pigsRemaining} {hud.pigsRemaining === 1 ? 'pig' : 'pigs'} survived in{' '}
                  {currentLevel.name}. Try aiming for weak supports or TNT crates.
                </p>
              </div>

              <div
                className={`bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between text-sm ${
                  isCompactLandscape ? 'p-2.5' : 'p-4'
                }`}
              >
                <span className="text-slate-400">Score Reached</span>
                <span className="font-mono-num font-bold text-slate-100">
                  {roundResult.score.toLocaleString()}
                </span>
              </div>

              <div
                className={`flex gap-2.5 sm:gap-3 ${
                  isCompactLandscape ? 'flex-row' : 'flex-col sm:flex-row'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    setGameState('LEVEL_SELECT');
                  }}
                  className="flex-1 py-2 sm:py-2.5 px-4 bg-slate-800 text-white text-sm font-semibold rounded-xl border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Level Select
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="flex-1 py-2 sm:py-2.5 px-4 bg-amber-400 text-slate-950 text-sm font-bold rounded-xl hover:bg-amber-300 transition-colors cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

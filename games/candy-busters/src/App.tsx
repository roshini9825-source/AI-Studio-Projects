import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import {
  Check,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CandyIcon,
  JamPuddleIcon,
  RibbonLockIcon,
  SugarGlassIcon,
  WaferCrateIcon,
} from './components/CandyPiece';
import type { ActiveEffectPayload } from './components/EffectsOverlay';
import { EndModal } from './components/EndModal';
import { GameBoard } from './components/GameBoard';
import { RewardsModal } from './components/RewardsModal';
import { TitleScreen } from './components/TitleScreen';
import {
  ColorPopIcon,
  MalletIcon,
  ShuffleJarIcon,
  WhiskIcon,
} from './components/ToolIcons';
import {
  applyColorPopBooster,
  applyGravityAndRefill,
  applyHammerBooster,
  applyRowBlastBooster,
  countJam,
  createInitialGrid,
  resolveTap,
  shuffleBoard,
  spreadJam,
} from './game/engine';
import { LEVELS } from './game/levels';
import { getMilestoneReward } from './game/rewards';
import { candyAudio } from './game/sound';
import { loadProgress, saveProgress } from './game/storage';
import type {
  BoosterType,
  BurstEvent,
  Cell,
  GameState,
  GoalProgress,
  LevelConfig,
  MilestoneReward,
  SavedProgress,
} from './game/types';
import img_candy_busters_table_1797744131769 from './assets/images/candy_busters_table_1797744131769.jpg';

const TABLE_BG = img_candy_busters_table_1797744131769;

function computeStars(score: number, starScores: [number, number, number]): number {
  if (score >= starScores[2]) return 3;
  if (score >= starScores[1]) return 2;
  if (score >= starScores[0]) return 1;
  return 0;
}

const TOOL_OPTIONS: {
  id: BoosterType;
  label: string;
  hint: string;
  Icon: ComponentType<{ className?: string }>;
  idleBg: string;
  activeBg: string;
}[] = [
  {
    id: 'hammer',
    label: 'Mallet',
    hint: 'Tap any candy, lock, crate, or jam to bust it',
    Icon: MalletIcon,
    idleBg:
      'border-rose-300/30 bg-gradient-to-b from-rose-500/20 to-[#281617]/95 hover:border-rose-300/60 hover:from-rose-500/30',
    activeBg:
      'border-rose-300 bg-gradient-to-b from-rose-500/40 to-rose-900/60 ring-2 ring-rose-300/70 shadow-[0_0_20px_rgba(244,63,94,0.4)]',
  },
  {
    id: 'row-blast',
    label: 'Whisk',
    hint: 'Tap any row to sweep it clean',
    Icon: WhiskIcon,
    idleBg:
      'border-amber-300/30 bg-gradient-to-b from-amber-500/20 to-[#281a10]/95 hover:border-amber-300/60 hover:from-amber-500/30',
    activeBg:
      'border-amber-300 bg-gradient-to-b from-amber-500/40 to-amber-900/60 ring-2 ring-amber-300/70 shadow-[0_0_20px_rgba(245,158,11,0.4)]',
  },
  {
    id: 'color-pop',
    label: 'Color Pop',
    hint: 'Tap any candy to pop every matching color',
    Icon: ColorPopIcon,
    idleBg:
      'border-emerald-300/30 bg-gradient-to-b from-emerald-500/20 to-[#14251e]/95 hover:border-emerald-300/60 hover:from-emerald-500/30',
    activeBg:
      'border-emerald-300 bg-gradient-to-b from-emerald-500/40 to-emerald-900/60 ring-2 ring-emerald-300/70 shadow-[0_0_20px_rgba(16,185,129,0.4)]',
  },
  {
    id: 'shuffle',
    label: 'Shuffle',
    hint: '',
    Icon: ShuffleJarIcon,
    idleBg:
      'border-indigo-300/30 bg-gradient-to-b from-indigo-500/20 to-[#1a1829]/95 hover:border-indigo-300/60 hover:from-indigo-500/30',
    activeBg:
      'border-indigo-300 bg-gradient-to-b from-indigo-500/40 to-indigo-900/60 ring-2 ring-indigo-300/70',
  },
];

function emptyEvent(): BurstEvent {
  return {
    clearedCells: [],
    damagedCrates: [],
    damagedGlass: [],
    unlockedCells: [],
    clearedJam: [],
    forgedBuster: null,
    beams: [],
    explosions: [],
    lightningArcs: [],
    scoreGained: 0,
    clusterSize: 0,
    comboLabel: null,
    usedBuster: false,
    shakeLevel: 'none',
  };
}

function GoalIcon({ goal }: { goal: GoalProgress }) {
  if (goal.kind === 'color' && goal.color) return <CandyIcon color={goal.color} />;
  if (goal.kind === 'sugarGlass') return <SugarGlassIcon level={1} />;
  if (goal.kind === 'crate') return <WaferCrateIcon hp={goal.label.includes('Cocoa') ? 3 : 1} />;
  if (goal.kind === 'lock') return <RibbonLockIcon />;
  if (goal.kind === 'jam') return <JamPuddleIcon />;
  return (
    <div className="flex h-full w-full items-center justify-center rounded-md bg-amber-500/20 text-amber-300">
      <Star className="h-4 w-4 fill-current" />
    </div>
  );
}

export default function App() {
  const [progress, setProgress] = useState<SavedProgress>(() => {
    const loaded = loadProgress();
    candyAudio.setMuted(loaded.muted);
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [activeLevel, setActiveLevel] = useState<LevelConfig>(LEVELS[0]);
  const [grid, setGrid] = useState<Cell[][]>(() => createInitialGrid(LEVELS[0]));
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(LEVELS[0].moves);
  const [goals, setGoals] = useState<GoalProgress[]>(() =>
    LEVELS[0].goals.map((g) => ({ ...g, current: 0 }))
  );
  const [boosters, setBoosters] = useState<Record<BoosterType, number>>(LEVELS[0].boosters);
  const [activeBooster, setActiveBooster] = useState<BoosterType | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [shakeLevel, setShakeLevel] = useState<'none' | 'sm' | 'lg'>('none');
  const [latestEffect, setLatestEffect] = useState<ActiveEffectPayload | null>(null);
  const [bonusScoreApplied, setBonusScoreApplied] = useState(false);
  const [showRewards, setShowRewards] = useState(false);
  const [lastCoinsEarned, setLastCoinsEarned] = useState(0);
  const [unlockedReward, setUnlockedReward] = useState<MilestoneReward | null>(null);

  const effectIdRef = useRef(1);
  const timersRef = useRef<number[]>([]);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearPendingTimers();
  }, [clearPendingTimers]);

  const queueTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const persist = useCallback((updater: (prev: SavedProgress) => SavedProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const toggleMute = () => {
    persist((prev) => {
      const muted = !prev.muted;
      candyAudio.setMuted(muted);
      return { ...prev, muted };
    });
  };

  const startLevel = useCallback(
    (level: LevelConfig) => {
      clearPendingTimers();
      setActiveLevel(level);
      setGrid(createInitialGrid(level));
      setScore(0);
      setMovesLeft(level.moves);
      setGoals(level.goals.map((g) => ({ ...g, current: 0 })));
      setBoosters({ ...level.boosters });
      setActiveBooster(null);
      setIsBusy(false);
      setShakeLevel('none');
      setLatestEffect(null);
      setBonusScoreApplied(false);
      setLastCoinsEarned(0);
      setUnlockedReward(null);
      setGameState('PLAYING');
    },
    [clearPendingTimers]
  );

  const totalBoosterCount = useCallback(
    (id: BoosterType) => boosters[id] + (progress.stash[id] ?? 0),
    [boosters, progress.stash]
  );

  const consumeBooster = useCallback(
    (type: BoosterType) => {
      if (boosters[type] > 0) {
        setBoosters((prev) => ({ ...prev, [type]: Math.max(0, prev[type] - 1) }));
      } else {
        persist((prev) => ({
          ...prev,
          stash: {
            ...prev.stash,
            [type]: Math.max(0, (prev.stash[type] ?? 0) - 1),
          },
        }));
      }
    },
    [boosters, persist]
  );

  const handleStartLevelById = useCallback(
    (id: number) => {
      const found = LEVELS.find((l) => l.id === id) ?? LEVELS[0];
      startLevel(found);
    },
    [startLevel]
  );

  const finalizeRound = useCallback(
    (won: boolean, finalScore: number, remainingMoves: number) => {
      const bonus = won ? remainingMoves * 250 : 0;
      const total = finalScore + bonus;
      if (bonus > 0 && !bonusScoreApplied) {
        setScore(total);
        setBonusScoreApplied(true);
      }

      const stars = won ? Math.max(1, computeStars(total, activeLevel.starScores)) : 0;

      if (won) {
        candyAudio.playVictory();
        const reward = getMilestoneReward(activeLevel.id);
        const stageCoins = 15 + stars * 5;
        const isNewReward = Boolean(reward && !progress.claimedRewards.includes(activeLevel.id));
        setLastCoinsEarned(stageCoins);
        setUnlockedReward(isNewReward ? reward : null);

        persist((prev) => {
          const currentRec = prev.records[activeLevel.id];
          const grantReward = Boolean(reward && !prev.claimedRewards.includes(activeLevel.id));
          const nextStash = { ...prev.stash };
          if (grantReward && reward) {
            (Object.entries(reward.boosters) as [BoosterType, number][]).forEach(([key, qty]) => {
              nextStash[key] = (nextStash[key] ?? 0) + qty;
            });
          }
          const nextBadges =
            grantReward && reward?.badge && !prev.badges.includes(reward.badge)
              ? [...prev.badges, reward.badge]
              : prev.badges;

          return {
            ...prev,
            unlockedLevel: Math.max(
              prev.unlockedLevel,
              Math.min(LEVELS.length, activeLevel.id + 1)
            ),
            coins: prev.coins + stageCoins + (grantReward && reward ? reward.coins : 0),
            stash: nextStash,
            claimedRewards:
              grantReward && reward
                ? [...prev.claimedRewards, reward.levelId]
                : prev.claimedRewards,
            badges: nextBadges,
            records: {
              ...prev.records,
              [activeLevel.id]: {
                stars: Math.max(currentRec?.stars ?? 0, stars),
                bestScore: Math.max(currentRec?.bestScore ?? 0, total),
              },
            },
          };
        });
        setGameState('ROUND_SUMMARY');
      } else {
        candyAudio.playGameOver();
        setLastCoinsEarned(0);
        setUnlockedReward(null);
        persist((prev) => {
          const currentRec = prev.records[activeLevel.id];
          return {
            ...prev,
            records: {
              ...prev.records,
              [activeLevel.id]: {
                stars: currentRec?.stars ?? 0,
                bestScore: Math.max(currentRec?.bestScore ?? 0, total),
              },
            },
          };
        });
        setGameState('GAME_OVER');
      }
    },
    [activeLevel, bonusScoreApplied, persist, progress.claimedRewards]
  );

  const applyBurstOutcome = useCallback(
    (
      nextGridAfterBurst: Cell[][],
      event: BurstEvent,
      originRow: number,
      originCol: number,
      spentMove: boolean
    ) => {
      if (event.lightningArcs.length > 0) {
        candyAudio.playStar();
      } else if (event.explosions.length > 0) {
        candyAudio.playBomb();
      } else if (event.beams.length > 0) {
        candyAudio.playRocket();
      } else if (event.forgedBuster) {
        candyAudio.playForgeBuster();
      } else {
        candyAudio.playBurst(event.clusterSize);
      }
      if (event.damagedCrates.length > 0) {
        candyAudio.playCrateCrack();
      }
      if (event.unlockedCells.length > 0) {
        candyAudio.playUnlock();
      }

      setShakeLevel(event.shakeLevel);
      if (event.shakeLevel !== 'none') {
        queueTimeout(() => setShakeLevel('none'), 280);
      }

      setLatestEffect({
        id: effectIdRef.current++,
        event,
        originRow,
        originCol,
      });

      const updatedScore = score + event.scoreGained;
      const updatedMoves = spentMove ? Math.max(0, movesLeft - 1) : movesLeft;

      setScore(updatedScore);
      setMovesLeft(updatedMoves);
      setGrid(nextGridAfterBurst);
      setIsBusy(true);

      const jamClearedThisTurn = event.clearedJam.length;

      queueTimeout(() => {
        const { nextGrid: settledRaw, reshuffled } = applyGravityAndRefill(
          nextGridAfterBurst,
          activeLevel.colors
        );

        let finalGrid = settledRaw;
        const hasJamGoal = goals.some((g) => g.kind === 'jam');
        const liveJamBeforeSpread = countJam(settledRaw);

        // Spreading Jam Struggle: on a normal move where no jam was wiped, jam creeps to 1 adjacent cell
        if (spentMove && hasJamGoal && jamClearedThisTurn === 0 && liveJamBeforeSpread > 0) {
          const spreadResult = spreadJam(settledRaw);
          if (spreadResult.spreadTo) {
            finalGrid = spreadResult.nextGrid;
            candyAudio.playJamSpread();
            setLatestEffect({
              id: effectIdRef.current++,
              event: emptyEvent(),
              originRow: spreadResult.spreadTo.row,
              originCol: spreadResult.spreadTo.col,
              customText: 'Jam Spread',
            });
          }
        } else if (reshuffled) {
          setLatestEffect({
            id: effectIdRef.current++,
            event: emptyEvent(),
            originRow: 3,
            originCol: 3,
            customText: 'Reshuffled',
          });
        }

        const liveJamAfter = countJam(finalGrid);
        const updatedGoals = goals.map((g) => {
          if (g.kind === 'score') {
            return { ...g, current: updatedScore };
          }
          if (g.kind === 'color' && g.color) {
            const clearedCount = event.clearedCells.filter((c) => c.color === g.color).length;
            return { ...g, current: g.current + clearedCount };
          }
          if (g.kind === 'sugarGlass') {
            const glassCount = event.damagedGlass.filter((sg) => sg.remainingLevel === 0).length;
            return { ...g, current: g.current + glassCount };
          }
          if (g.kind === 'crate') {
            const crateCount = event.damagedCrates.filter((cr) => cr.remainingHp === 0).length;
            return { ...g, current: g.current + crateCount };
          }
          if (g.kind === 'lock') {
            return { ...g, current: g.current + event.unlockedCells.length };
          }
          if (g.kind === 'jam') {
            // Jam goal completes only when 0 live jam tiles remain on the board
            return { ...g, current: Math.max(0, g.target - liveJamAfter) };
          }
          return g;
        });

        setGrid(finalGrid);
        setGoals(updatedGoals);

        queueTimeout(() => {
          setIsBusy(false);
          const allGoalsComplete = updatedGoals.every((g) =>
            g.kind === 'jam' ? liveJamAfter === 0 : g.current >= g.target
          );
          if (allGoalsComplete) {
            finalizeRound(true, updatedScore, updatedMoves);
          } else if (updatedMoves <= 0) {
            finalizeRound(false, updatedScore, 0);
          }
        }, 230);
      }, 150);
    },
    [activeLevel, finalizeRound, goals, movesLeft, queueTimeout, score]
  );

  const handleCellTap = useCallback(
    (row: number, col: number) => {
      if (gameState !== 'PLAYING' || isBusy) return;

      if (activeBooster === 'hammer') {
        if (totalBoosterCount('hammer') <= 0) {
          setActiveBooster(null);
          return;
        }
        const res = applyHammerBooster(grid, row, col);
        if (!res) {
          candyAudio.playInvalidTap();
          return;
        }
        consumeBooster('hammer');
        setActiveBooster(null);
        applyBurstOutcome(res.nextGrid, res.event, row, col, false);
        return;
      }

      if (activeBooster === 'row-blast') {
        if (totalBoosterCount('row-blast') <= 0) {
          setActiveBooster(null);
          return;
        }
        const res = applyRowBlastBooster(grid, row);
        if (!res) {
          candyAudio.playInvalidTap();
          return;
        }
        consumeBooster('row-blast');
        setActiveBooster(null);
        applyBurstOutcome(res.nextGrid, res.event, row, col, false);
        return;
      }

      if (activeBooster === 'color-pop') {
        if (totalBoosterCount('color-pop') <= 0) {
          setActiveBooster(null);
          return;
        }
        const res = applyColorPopBooster(grid, row, col);
        if (!res) {
          candyAudio.playInvalidTap();
          return;
        }
        consumeBooster('color-pop');
        setActiveBooster(null);
        applyBurstOutcome(res.nextGrid, res.event, row, col, false);
        return;
      }

      const result = resolveTap(grid, row, col);
      if (!result) {
        candyAudio.playInvalidTap();
        return;
      }

      applyBurstOutcome(result.nextGrid, result.event, row, col, true);
    },
    [activeBooster, applyBurstOutcome, consumeBooster, gameState, grid, isBusy, totalBoosterCount]
  );

  const handleShuffle = useCallback(() => {
    if (gameState !== 'PLAYING' || isBusy || totalBoosterCount('shuffle') <= 0) return;
    setActiveBooster(null);
    candyAudio.playForgeBuster();
    consumeBooster('shuffle');
    setGrid((prev) => shuffleBoard(prev, activeLevel.colors));
    setLatestEffect({
      id: effectIdRef.current++,
      event: emptyEvent(),
      originRow: 3,
      originCol: 3,
      customText: 'Shuffled',
    });
  }, [activeLevel.colors, consumeBooster, gameState, isBusy, totalBoosterCount]);

  const toggleBooster = (type: BoosterType) => {
    if (gameState !== 'PLAYING' || isBusy) return;
    if (type === 'shuffle') {
      handleShuffle();
      return;
    }
    if (totalBoosterCount(type) <= 0) return;
    setActiveBooster((prev) => (prev === type ? null : type));
  };

  const currentBest = useMemo(() => {
    return Math.max(progress.records[activeLevel.id]?.bestScore ?? 0, score);
  }, [activeLevel, progress, score]);

  const liveJamCount = useMemo(() => countJam(grid), [grid]);
  const currentStars = computeStars(score, activeLevel.starScores);
  const starProgressPct = Math.min(100, (score / activeLevel.starScores[2]) * 100);

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-x-clip bg-[#1b120e] bg-cover bg-center bg-fixed text-[#f7efe6]"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(20, 12, 9, 0.72), rgba(16, 10, 8, 0.86)), url(${TABLE_BG})`,
      }}
    >
      {/* Clean Top Bar Contract (3 zones) */}
      <header className="sticky top-0 z-40 border-b border-amber-100/10 bg-[#170f0c]/88 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 w-full max-w-[1280px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8">
          <button
            type="button"
            onClick={() => {
              clearPendingTimers();
              setGameState('TITLE_MENU');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-[#fff7ee] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
          >
            <img src="./favicon.png" alt="" className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg shrink-0 shadow-sm" />
            Candy Busters
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#d3beab]">
            {gameState === 'PLAYING' ? (
              <>
                <span className="whitespace-nowrap shrink-0 text-[#fff4e6]">
                  {activeLevel.chapterName} · Stage {activeLevel.id}
                </span>
                <span className="whitespace-nowrap shrink-0 tabular-nums">
                  Score {score.toLocaleString()}
                </span>
                <span className="whitespace-nowrap shrink-0 tabular-nums">
                  Best {currentBest.toLocaleString()}
                </span>
              </>
            ) : (
              <span className="whitespace-nowrap shrink-0 text-[#cbb6a3]">
                200 Stages · 10 Chapters
              </span>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={progress.muted ? 'Unmute sound' : 'Mute sound'}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-amber-100/15 bg-white/5 text-[#f0e0d0] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
            >
              {progress.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            {gameState === 'PLAYING' ? (
              <button
                type="button"
                onClick={() => startLevel(activeLevel)}
                aria-label="Restart stage"
                className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-lg bg-amber-500 px-3 sm:px-4 text-xs font-semibold text-[#1a100c] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleStartLevelById(Math.min(LEVELS.length, progress.unlockedLevel))}
                className="inline-flex h-9 sm:h-10 items-center rounded-lg bg-amber-500 px-4 text-xs font-semibold text-[#1a100c] transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 cursor-pointer"
              >
                Play
              </button>
            )}
          </div>
        </div>
      </header>

      {gameState === 'TITLE_MENU' ? (
        <TitleScreen
          progress={progress}
          onStartLevel={handleStartLevelById}
          onOpenRewards={() => setShowRewards(true)}
        />
      ) : (
        <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col items-center justify-between gap-3 px-3 py-3 sm:px-8 sm:py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
          {/* Compact Mobile Vertical Top HUD Strip */}
          <section
            aria-label="Stage status"
            className="relative w-full max-w-[560px] overflow-hidden rounded-xl border border-amber-100/15 bg-[#201510]/92 px-3.5 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.4)] lg:hidden"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="shrink-0">
                <div className="text-[10px] font-medium text-[#bfa996]">
                  Stage {activeLevel.id}
                </div>
                <div
                  className={`font-display text-2xl font-bold leading-tight tabular-nums ${
                    movesLeft <= 5 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {movesLeft}
                  <span className="ml-1 font-sans text-[11px] font-medium text-[#bfa996]">
                    moves
                  </span>
                </div>
              </div>

              <div className="flex flex-1 items-center justify-center gap-3 overflow-x-auto">
                {goals.map((g) => {
                  const remaining =
                    g.kind === 'jam' ? liveJamCount : Math.max(0, g.target - g.current);
                  const done = remaining === 0;
                  return (
                    <div key={g.id} className="flex items-center gap-1.5 shrink-0">
                      <div className="h-7 w-7 shrink-0">
                        <GoalIcon goal={g} />
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          done ? 'text-emerald-400' : 'text-[#fff7ee]'
                        }`}
                      >
                        {done ? (
                          <Check className="h-4 w-4" aria-label={`${g.label} done`} />
                        ) : g.kind === 'score' ? (
                          remaining.toLocaleString()
                        ) : (
                          remaining
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="shrink-0 text-right">
                <div className="text-[10px] font-medium text-[#bfa996]">Score</div>
                <div className="font-display text-lg font-bold leading-tight text-[#fff7ee] tabular-nums">
                  {score.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#130c09]">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${starProgressPct}%` }}
              />
            </div>
          </section>

          {/* Desktop Side HUD Rail */}
          <aside className="hidden lg:flex w-72 shrink-0 flex-col gap-5 rounded-2xl border border-amber-100/15 bg-[#201510]/88 p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
            <div className="flex items-end justify-between border-b border-amber-100/12 pb-4">
              <div className="min-w-0 pr-2">
                <div className="text-xs text-[#bfa996]">
                  {activeLevel.chapterName} · {activeLevel.id}
                </div>
                <div className="font-display text-xl font-bold text-[#fff7ee] truncate">
                  {activeLevel.name}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs text-[#bfa996]">Moves</div>
                <div
                  className={`font-display text-4xl font-bold leading-none tabular-nums ${
                    movesLeft <= 5 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {movesLeft}
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[#bfa996]">Score</span>
                <span className="font-display text-2xl font-bold text-[#fff7ee] tabular-nums">
                  {score.toLocaleString()}
                </span>
              </div>
              <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#130c09]">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${starProgressPct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-[#bfa996]">
                <span className="tabular-nums">Best {currentBest.toLocaleString()}</span>
                <span className="flex items-center gap-0.5" aria-label={`${currentStars} stars`}>
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`h-3.5 w-3.5 ${
                        n <= currentStars
                          ? 'fill-amber-400 text-amber-400'
                          : 'fill-transparent text-[#6f5b4d]'
                      }`}
                    />
                  ))}
                </span>
              </div>
            </div>

            <div className="border-t border-amber-100/12 pt-4">
              <div className="mb-3 flex items-center justify-between text-xs font-medium text-[#bfa996]">
                <span>Goals</span>
                {goals.some((g) => g.kind === 'jam') && liveJamCount > 0 && (
                  <span className="text-fuchsia-300">Spreads if missed</span>
                )}
              </div>
              <div className="flex flex-col gap-3">
                {goals.map((g) => {
                  const remaining =
                    g.kind === 'jam' ? liveJamCount : Math.max(0, g.target - g.current);
                  const done = remaining === 0;
                  return (
                    <div key={g.id} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-8 shrink-0">
                          <GoalIcon goal={g} />
                        </div>
                        <span className="truncate text-sm font-medium text-[#efe2d4]">
                          {g.label}
                        </span>
                      </div>
                      <span
                        className={`flex items-center gap-1 text-sm font-bold tabular-nums shrink-0 ${
                          done ? 'text-emerald-400' : 'text-[#fff7ee]'
                        }`}
                      >
                        {done ? (
                          <>
                            <Check className="h-4 w-4" />
                            Done
                          </>
                        ) : g.kind === 'score' ? (
                          remaining.toLocaleString()
                        ) : (
                          remaining
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-amber-100/12 pt-4">
              <div className="mb-2.5 flex items-center justify-between text-xs text-[#bfa996]">
                <span>Candy Busters</span>
                {activeBooster && (
                  <button
                    type="button"
                    onClick={() => setActiveBooster(null)}
                    className="font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {TOOL_OPTIONS.map(({ id, label, Icon, idleBg, activeBg }) => {
                  const count = totalBoosterCount(id);
                  const isActive = activeBooster === id;
                  const disabled = count <= 0 || isBusy;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleBooster(id)}
                      className={`group relative flex flex-col items-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                        isActive
                          ? activeBg
                          : count > 0
                          ? `${idleBg} cursor-pointer active:scale-[0.96]`
                          : 'border-white/5 bg-white/[0.03] opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <span className="absolute right-2 top-1.5 text-[11px] font-bold text-[#fff4e6]/90 tabular-nums">
                        {count}
                      </span>
                      <Icon className="h-10 w-10 drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] transition-transform duration-150 group-hover:scale-110 group-hover:-rotate-6" />
                      <span className="text-xs font-semibold text-[#fff4e6] whitespace-nowrap">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
              {activeBooster && (
                <p className="mt-2.5 text-center text-xs text-amber-200">
                  {TOOL_OPTIONS.find((t) => t.id === activeBooster)?.hint}
                </p>
              )}
            </div>
          </aside>

          {/* Dominant Centered Board */}
          <div className="flex w-full flex-1 flex-col items-center justify-center">
            <GameBoard
              grid={grid}
              activeBooster={activeBooster}
              disabled={isBusy || gameState !== 'PLAYING'}
              shakeLevel={shakeLevel}
              latestEffect={latestEffect}
              onCellTap={handleCellTap}
            />
            <div className="mt-3 hidden sm:flex flex-wrap items-center justify-center gap-3 text-xs text-[#bfa996]">
              <span>5–6 Rocket</span>
              <span aria-hidden="true">·</span>
              <span>7–8 Bomb</span>
              <span aria-hidden="true">·</span>
              <span>9+ Color Star</span>
              <span aria-hidden="true">·</span>
              <span>
                {goals.some((g) => g.kind === 'jam')
                  ? 'Clear a jam tile each move or it spreads'
                  : 'Bust beside locks & crates to break them'}
              </span>
            </div>
          </div>

          {/* Mobile Vertical Cute Bottom Tools Dock */}
          <section aria-label="Candy buster tools" className="w-full max-w-[560px] lg:hidden">
            {activeBooster && (
              <div className="mb-1.5 flex items-center justify-between px-1 text-xs text-amber-200">
                <span>{TOOL_OPTIONS.find((t) => t.id === activeBooster)?.hint}</span>
                <button
                  type="button"
                  onClick={() => setActiveBooster(null)}
                  className="ml-2 shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
            <div className="grid grid-cols-4 gap-2">
              {TOOL_OPTIONS.map(({ id, label, Icon, idleBg, activeBg }) => {
                const count = totalBoosterCount(id);
                const isActive = activeBooster === id;
                const disabled = count <= 0 || isBusy;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleBooster(id)}
                    className={`relative flex min-h-[70px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-1.5 py-2 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                      isActive
                        ? activeBg
                        : count > 0
                        ? `${idleBg} active:scale-[0.95] cursor-pointer`
                        : 'border-white/5 bg-[#201510]/50 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <span className="absolute right-2 top-1 text-[10px] font-bold text-[#fff4e6]/90 tabular-nums">
                      {count}
                    </span>
                    <Icon className="h-9 w-9 drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]" />
                    <span className="text-[11px] font-semibold leading-tight text-[#fff4e6] whitespace-nowrap">
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {(gameState === 'ROUND_SUMMARY' || gameState === 'GAME_OVER') && (
        <EndModal
          mode={gameState === 'ROUND_SUMMARY' ? 'victory' : 'gameover'}
          level={activeLevel}
          score={score}
          bestScore={currentBest}
          starsEarned={
            gameState === 'ROUND_SUMMARY'
              ? Math.max(1, computeStars(score, activeLevel.starScores))
              : 0
          }
          movesLeft={movesLeft}
          coinsEarned={lastCoinsEarned}
          unlockedReward={unlockedReward}
          hasNextLevel={activeLevel.id < LEVELS.length}
          onNextLevel={() => handleStartLevelById(activeLevel.id + 1)}
          onReplay={() => startLevel(activeLevel)}
          onBackToMenu={() => {
            clearPendingTimers();
            setGameState('TITLE_MENU');
          }}
        />
      )}

      {showRewards && (
        <RewardsModal progress={progress} onClose={() => setShowRewards(false)} />
      )}
    </div>
  );
}

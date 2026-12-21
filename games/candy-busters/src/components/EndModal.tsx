import type { ComponentType } from 'react';
import { ArrowRight, RotateCcw, Star } from 'lucide-react';
import type { BoosterType, LevelConfig, MilestoneReward } from '../game/types';
import {
  ColorPopIcon,
  GiftBoxIcon,
  GrandChestIcon,
  MalletIcon,
  ShuffleJarIcon,
  SugarCoinIcon,
  WhiskIcon,
} from './ToolIcons';

interface EndModalProps {
  mode: 'victory' | 'gameover';
  level: LevelConfig;
  score: number;
  bestScore: number;
  starsEarned: number;
  movesLeft: number;
  coinsEarned: number;
  unlockedReward: MilestoneReward | null;
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onBackToMenu: () => void;
}

const BOOSTER_META: Record<
  BoosterType,
  { label: string; Icon: ComponentType<{ className?: string }> }
> = {
  hammer: { label: 'Mallet', Icon: MalletIcon },
  'row-blast': { label: 'Whisk', Icon: WhiskIcon },
  'color-pop': { label: 'Color Pop', Icon: ColorPopIcon },
  shuffle: { label: 'Shuffle', Icon: ShuffleJarIcon },
};

export function EndModal({
  mode,
  level,
  score,
  bestScore,
  starsEarned,
  movesLeft,
  coinsEarned,
  unlockedReward,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onBackToMenu,
}: EndModalProps) {
  const isWin = mode === 'victory';
  const isFinalClear = isWin && !hasNextLevel;
  const isNewBest = score >= bestScore && score > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0907]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="end-modal-title"
    >
      <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-amber-200/25 bg-[#221611] p-6 sm:p-7 text-center shadow-[0_32px_80px_rgba(0,0,0,0.75)]">
        <div className="text-xs font-medium text-amber-300/90">
          {level.chapterName} · Stage {level.id} · {level.name}
        </div>
        <h2
          id="end-modal-title"
          className="font-display mt-1.5 text-3xl font-bold text-[#fff7ee]"
        >
          {isFinalClear
            ? 'All 200 Stages Cleared'
            : isWin
            ? 'Stage Cleared'
            : 'Out of Moves'}
        </h2>

        {isWin && (
          <div className="mt-4 flex items-center justify-center gap-2.5" aria-label={`${starsEarned} of 3 stars`}>
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-8 w-8 sm:h-9 sm:w-9 transition-transform duration-300 ${
                  n <= starsEarned
                    ? 'fill-amber-400 text-amber-300 scale-105'
                    : 'fill-transparent text-[#5a473b]'
                }`}
              />
            ))}
          </div>
        )}

        {/* Milestone Reward Unlock Showcase */}
        {isWin && unlockedReward && (
          <div className="mt-5 rounded-xl border border-amber-300/40 bg-gradient-to-b from-amber-500/20 to-[#1c110b] p-4 text-left">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                {unlockedReward.isGrand ? (
                  <GrandChestIcon className="h-12 w-12" />
                ) : (
                  <GiftBoxIcon className="h-11 w-11" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-amber-300">
                  Reward Unlocked
                </div>
                <div className="font-display text-lg font-bold text-[#fff7ee]">
                  {unlockedReward.title}
                </div>
                {unlockedReward.badge && (
                  <div className="text-xs text-amber-200">
                    New Title: {unlockedReward.badge}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-amber-200/15 pt-2.5 text-xs font-semibold text-[#fff4e6] tabular-nums">
              <span className="inline-flex items-center gap-1 text-amber-300">
                <SugarCoinIcon className="h-4 w-4" />
                +{unlockedReward.coins} Coins
              </span>
              {(Object.entries(unlockedReward.boosters) as [BoosterType, number][]).map(
                ([key, qty]) => {
                  const { label, Icon } = BOOSTER_META[key];
                  return (
                    <span key={key} className="inline-flex items-center gap-1">
                      <Icon className="h-5 w-5" />
                      +{qty} {label}
                    </span>
                  );
                }
              )}
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-4 border-y border-amber-100/12 py-4 text-left">
          <div>
            <div className="text-xs text-[#bfa996]">Final Score</div>
            <div className="font-display mt-0.5 text-2xl font-bold text-[#fff7ee] tabular-nums">
              {score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#bfa996]">
              {isNewBest ? 'New Best' : 'Best Score'}
            </div>
            <div className="font-display mt-0.5 text-2xl font-bold text-amber-300 tabular-nums">
              {bestScore.toLocaleString()}
            </div>
          </div>
        </div>

        {isWin && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-[#d3beab] tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
              <SugarCoinIcon className="h-4 w-4" />
              +{coinsEarned} Coins earned
            </span>
            {movesLeft > 0 && (
              <span>· +{movesLeft * 250} move bonus</span>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          {isWin && hasNextLevel ? (
            <button
              type="button"
              onClick={onNextLevel}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#1a100c] transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              Next Stage
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#1a100c] transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          )}

          {isWin && hasNextLevel && (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-100/20 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#f5e7d8] transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              Replay
            </button>
          )}

          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center justify-center rounded-lg border border-amber-100/15 px-4 py-2.5 text-sm font-medium text-[#d9c8b8] transition-colors hover:bg-white/8 hover:text-[#fff7ee] whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            Stages
          </button>
        </div>
      </div>
    </div>
  );
}

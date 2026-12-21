import type { ComponentType } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { ALL_MILESTONES } from '../game/rewards';
import type { BoosterType, SavedProgress } from '../game/types';
import {
  ColorPopIcon,
  GiftBoxIcon,
  GrandChestIcon,
  MalletIcon,
  ShuffleJarIcon,
  SugarCoinIcon,
  WhiskIcon,
} from './ToolIcons';

interface RewardsModalProps {
  progress: SavedProgress;
  onClose: () => void;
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

export function RewardsModal({ progress, onClose }: RewardsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f0907]/80 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rewards-modal-title"
    >
      <div className="animate-modal-enter flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-200/25 bg-[#221611] shadow-[0_32px_80px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-100/12 px-5 py-4">
          <div className="flex items-center gap-3">
            <GrandChestIcon className="h-9 w-9 shrink-0" />
            <div>
              <h2 id="rewards-modal-title" className="font-display text-xl font-bold text-[#fff7ee]">
                Milestone Rewards
              </h2>
              <p className="text-xs text-[#bfa996]">
                Bonus tools & coins earned automatically every 5 stages
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewards"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-100/15 bg-white/5 text-[#f0e0d0] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stash summary bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100/12 bg-[#1a110d] px-5 py-3">
          <div className="flex items-center gap-2">
            <SugarCoinIcon className="h-6 w-6" />
            <span className="font-display text-lg font-bold text-amber-300 tabular-nums">
              {progress.coins.toLocaleString()}
            </span>
            <span className="text-xs text-[#bfa996]">Coins</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {(Object.keys(BOOSTER_META) as BoosterType[]).map((key) => {
              const { label, Icon } = BOOSTER_META[key];
              return (
                <div key={key} className="flex items-center gap-1.5" title={`Reserve ${label}`}>
                  <Icon className="h-6 w-6" />
                  <span className="text-xs font-bold text-[#fff4e6] tabular-nums">
                    +{progress.stash[key]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Badges */}
        {progress.badges.length > 0 && (
          <div className="border-b border-amber-100/12 px-5 py-3">
            <div className="mb-1.5 text-[11px] font-medium text-[#bfa996]">Earned Titles</div>
            <div className="flex flex-wrap gap-2 text-xs text-amber-200">
              {progress.badges.map((b, i) => (
                <span key={b} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden="true" className="text-[#786151]">·</span>}
                  <span>{b}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Scrollable milestone list */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ALL_MILESTONES.map((reward) => {
              const claimed = progress.claimedRewards.includes(reward.levelId);
              return (
                <div
                  key={reward.levelId}
                  className={`flex items-center gap-3 rounded-xl border p-3 ${
                    claimed
                      ? 'border-emerald-400/30 bg-emerald-500/10'
                      : reward.isGrand
                      ? 'border-amber-300/35 bg-amber-500/10'
                      : 'border-amber-100/12 bg-[#1b120e]'
                  }`}
                >
                  <div className="shrink-0">
                    {reward.isGrand ? (
                      <GrandChestIcon className="h-10 w-10" />
                    ) : (
                      <GiftBoxIcon className="h-9 w-9" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#fff7ee]">
                        {reward.title}
                      </span>
                      {claimed ? (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Claimed" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-[#8e7867]" aria-label="Locked" />
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#d3beab] tabular-nums">
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <SugarCoinIcon className="h-3.5 w-3.5" />
                        +{reward.coins}
                      </span>
                      {(Object.entries(reward.boosters) as [BoosterType, number][]).map(
                        ([k, qty]) => {
                          const { Icon, label } = BOOSTER_META[k];
                          return (
                            <span key={k} className="inline-flex items-center gap-1">
                              <Icon className="h-4 w-4" />
                              +{qty} {label}
                            </span>
                          );
                        }
                      )}
                    </div>
                    {reward.badge && (
                      <div className="mt-1 text-[11px] font-medium text-amber-200/90">
                        Title: {reward.badge}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

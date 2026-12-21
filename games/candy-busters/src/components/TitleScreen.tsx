import { useState } from 'react';
import { Lock, Play, Star } from 'lucide-react';
import { CHAPTERS, LEVELS, TOTAL_LEVELS } from '../game/levels';
import { getNextMilestone } from '../game/rewards';
import type { SavedProgress } from '../game/types';
import {
  JamPuddleIcon,
  RibbonLockIcon,
  SugarGlassIcon,
  WaferCrateIcon,
} from './CandyPiece';
import { GiftBoxIcon, GrandChestIcon, SugarCoinIcon } from './ToolIcons';
import img_candy_busters_hero_1797744133784 from '../assets/images/candy_busters_hero_1797744133784.jpg';

interface TitleScreenProps {
  progress: SavedProgress;
  onStartLevel: (levelId: number) => void;
  onOpenRewards: () => void;
}

const HERO_IMG = img_candy_busters_hero_1797744133784;

const CHAPTER_CUPCAKE_THEMES: Record<
  number,
  {
    frostTop: string;
    frostBottom: string;
    icingEdge: string;
    sprinkleA: string;
    sprinkleB: string;
    glow: string;
  }
> = {
  1: { frostTop: '#ff9eb0', frostBottom: '#e04a6c', icingEdge: '#ffd8e0', sprinkleA: '#ffe066', sprinkleB: '#7ce8ff', glow: 'rgba(224,74,108,0.42)' },
  2: { frostTop: '#f2c185', frostBottom: '#b8682a', icingEdge: '#fae3c5', sprinkleA: '#ffdf6e', sprinkleB: '#ff8ea1', glow: 'rgba(184,104,42,0.42)' },
  3: { frostTop: '#e3a1f0', frostBottom: '#9341a6', icingEdge: '#f7dcfb', sprinkleA: '#ffe66d', sprinkleB: '#8cf2d5', glow: 'rgba(147,65,166,0.42)' },
  4: { frostTop: '#ff94c2', frostBottom: '#cf3475', icingEdge: '#ffd4e6', sprinkleA: '#fff08a', sprinkleB: '#93e5ff', glow: 'rgba(207,52,117,0.42)' },
  5: { frostTop: '#9bf0ed', frostBottom: '#23949c', icingEdge: '#d4faf8', sprinkleA: '#ffdf75', sprinkleB: '#ffa6c9', glow: 'rgba(35,148,156,0.42)' },
  6: { frostTop: '#ffe08a', frostBottom: '#cc7b18', icingEdge: '#fff1c7', sprinkleA: '#ff7fa3', sprinkleB: '#82f0c4', glow: 'rgba(204,123,24,0.42)' },
  7: { frostTop: '#9dc4ff', frostBottom: '#3567cc', icingEdge: '#d9e8ff', sprinkleA: '#ffe066', sprinkleB: '#ff9ec2', glow: 'rgba(53,103,204,0.42)' },
  8: { frostTop: '#9bf0c5', frostBottom: '#269463', icingEdge: '#d1fae5', sprinkleA: '#ffe066', sprinkleB: '#ff94b8', glow: 'rgba(38,148,99,0.42)' },
  9: { frostTop: '#ffea8a', frostBottom: '#c98812', icingEdge: '#fff5c7', sprinkleA: '#ff7fa3', sprinkleB: '#7ae8ff', glow: 'rgba(201,136,18,0.45)' },
  10: { frostTop: '#ff99a8', frostBottom: '#c42748', icingEdge: '#ffe7b3', sprinkleA: '#ffe169', sprinkleB: '#fff6d6', glow: 'rgba(229,165,45,0.48)' },
};

interface CandyCupcakeProps {
  levelId: number;
  chapter: number;
  unlocked: boolean;
  isCurrent: boolean;
  isChest: boolean;
  isGift: boolean;
  stars: number;
}

function CandyCupcakeGraphic({
  levelId,
  chapter,
  unlocked,
  isCurrent,
  isChest,
  isGift,
  stars,
}: CandyCupcakeProps) {
  const theme = CHAPTER_CUPCAKE_THEMES[chapter] ?? CHAPTER_CUPCAKE_THEMES[1];
  const frostId = `frost-${levelId}`;
  const cupId = `cup-${levelId}`;

  const frostTop = !unlocked ? '#5e493e' : isChest ? '#fff09e' : theme.frostTop;
  const frostBottom = !unlocked ? '#382a23' : isChest ? '#cf8913' : theme.frostBottom;
  const cupTop = !unlocked ? '#362720' : isChest ? '#e3a52d' : '#f7e1c3';
  const cupBottom = !unlocked ? '#231915' : isChest ? '#a36408' : '#cfb089';
  const fluteColor = !unlocked ? '#2b1e19' : isChest ? '#8c5305' : '#b5926b';
  const outline = !unlocked ? '#4f3e34' : isCurrent ? '#ffd45e' : isChest ? '#f7c954' : '#3a1f15';
  const strokeW = isCurrent || isChest ? 2.2 : 1.6;

  return (
    <svg
      viewBox="0 0 88 86"
      className="h-auto w-full overflow-visible select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={frostId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={frostTop} />
          <stop offset="100%" stopColor={frostBottom} />
        </linearGradient>
        <linearGradient id={cupId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={cupTop} />
          <stop offset="100%" stopColor={cupBottom} />
        </linearGradient>
      </defs>

      {/* Soft grounding shadow oval */}
      <ellipse
        cx="44"
        cy="79.5"
        rx="26"
        ry="4.2"
        fill="#0d0705"
        opacity={unlocked ? 0.55 : 0.35}
      />

      {/* Active glowing halo behind the next playable cupcake */}
      {isCurrent && (
        <circle cx="44" cy="46" r="34" fill="#fbbf24" opacity="0.16" />
      )}

      {/* Fluted bakery paper wrapper cup */}
      <path
        d="M15 47 H73 L65 76.5 C64.4 78.6 62.5 80 60.3 80 H27.7 C25.5 80 23.6 78.6 23 76.5 Z"
        fill={`url(#${cupId})`}
        stroke={outline}
        strokeWidth={strokeW}
        strokeLinejoin="round"
      />

      {/* Wrapper pleat / flute lines */}
      <g stroke={fluteColor} strokeWidth="1.2" strokeLinecap="round" opacity={unlocked ? 0.45 : 0.5}>
        <line x1="26" y1="50" x2="29.5" y2="77.5" />
        <line x1="35" y1="50" x2="36.5" y2="77.5" />
        <line x1="44" y1="50" x2="44" y2="77.5" />
        <line x1="53" y1="50" x2="51.5" y2="77.5" />
        <line x1="62" y1="50" x2="58.5" y2="77.5" />
      </g>

      {/* Subtle cream badge on wrapper front for ultra-crisp stage number */}
      <rect
        x="26"
        y="53.5"
        width="36"
        height="21"
        rx="10.5"
        fill={!unlocked ? '#2a1f1a' : isChest ? '#fff3cf' : '#fff7eb'}
        opacity={unlocked ? 0.92 : 0.85}
        stroke={!unlocked ? '#4d3c33' : isChest ? '#b87616' : '#c9a682'}
        strokeWidth="1.1"
      />

      {/* Bottom swirl tier of frosting */}
      <path
        d="M11 45
           C8.5 39 14.5 31.5 23 32
           C28 24.5 36.5 22 44 22
           C51.5 22 60 24.5 65 32
           C73.5 31.5 79.5 39 77 45
           C75 49.8 68.5 52.5 62.5 50.5
           C57 53 50 53.2 44 51.2
           C38 53.2 31 53 25.5 50.5
           C19.5 52.5 13 49.8 11 45 Z"
        fill={`url(#${frostId})`}
        stroke={outline}
        strokeWidth={strokeW}
        strokeLinejoin="round"
      />

      {/* Middle plump frosting swirl wave */}
      <path
        d="M21 34.5
           C19.5 28.5 25.5 22.5 34.5 22.5
           C38.5 15.8 49.5 15.5 53.5 22.5
           C62.5 22.5 68.5 28.5 67 34.5
           C64.5 38.5 56 40 44 37.2
           C32 40 23.5 38.5 21 34.5 Z"
        fill={`url(#${frostId})`}
        stroke={outline}
        strokeWidth={strokeW * 0.85}
        strokeLinejoin="round"
      />

      {/* Glossy frosting top swirl tip */}
      <path
        d="M32 23.5
           C32.5 15 41.5 10.5 47.5 12
           C52 13 55 17 55.5 22
           C56 26.5 49.5 28.5 44 27
           C38 28.5 31.8 27 32 23.5 Z"
        fill={frostTop}
        stroke={outline}
        strokeWidth={strokeW * 0.8}
        strokeLinejoin="round"
      />

      {/* Soft glossy icing highlights */}
      {unlocked && (
        <g fill="#ffffff" opacity="0.45">
          <path d="M17.5 41.5 C19.5 36.8 24.5 35.2 28 36.2 C24 38 21.5 40.5 20.5 43.2 Z" />
          <path d="M27.5 31 C29.5 26.8 34.5 25.2 38.5 26.2 C34 27.6 31 29.8 29.8 32.5 Z" />
          <ellipse cx="41.5" cy="18" rx="4.5" ry="2.2" transform="rotate(-16 41.5 18)" />
        </g>
      )}

      {/* Colorful sugar sprinkles on unlocked cupcakes */}
      {unlocked && (
        <g strokeLinecap="round">
          <rect x="24" y="42" width="5.5" height="2.4" rx="1.2" fill={theme.sprinkleA} transform="rotate(-24 26.7 43.2)" />
          <rect x="57" y="41.5" width="5.5" height="2.4" rx="1.2" fill={theme.sprinkleB} transform="rotate(28 59.7 42.7)" />
          <rect x="38" y="43.5" width="5" height="2.2" rx="1.1" fill="#ffffff" opacity="0.9" transform="rotate(14 40.5 44.6)" />
          <rect x="49" y="31" width="4.8" height="2.2" rx="1.1" fill={theme.sprinkleA} transform="rotate(-18 51.4 32.1)" />
          <rect x="32" y="31.5" width="4.5" height="2.2" rx="1.1" fill={theme.sprinkleB} transform="rotate(32 34.2 32.6)" />
          <circle cx="65" cy="36.5" r="1.4" fill="#fff7d6" />
          <circle cx="19" cy="37.5" r="1.3" fill={theme.sprinkleA} />
        </g>
      )}

      {/* Topper: Crown for Grand Chest (every 20th), Star for Gift (every 5th), Cherry otherwise */}
      {isChest ? (
        <g>
          <path
            d="M34 14.5 L32 6 L39.5 10 L44 3 L48.5 10 L56 6 L54 14.5 Z"
            fill={unlocked ? '#ffd94d' : '#634f44'}
            stroke={outline}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {unlocked && (
            <>
              <circle cx="44" cy="11.2" r="1.7" fill="#ef476f" />
              <circle cx="38" cy="11.8" r="1.2" fill="#32d4a5" />
              <circle cx="50" cy="11.8" r="1.2" fill="#32d4a5" />
            </>
          )}
        </g>
      ) : isGift && unlocked ? (
        <path
          d="M44 2.5 L46.6 7.8 L52.4 8.6 L48.2 12.6 L49.2 18.2 L44 15.5 L38.8 18.2 L39.8 12.6 L35.6 8.6 L41.4 7.8 Z"
          fill="#ffd84f"
          stroke="#7d4a07"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      ) : unlocked ? (
        <g>
          {/* Cherry curved stem */}
          <path
            d="M44.5 9.5 Q47.5 3 53.5 3.8"
            fill="none"
            stroke="#59311e"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Glossy maraschino cherry (turns golden when 3 stars earned!) */}
          <circle
            cx="44"
            cy="12.5"
            r="6.2"
            fill={stars === 3 ? '#ffcb2b' : '#e62e56'}
            stroke={stars === 3 ? '#8c5305' : '#6e0d24'}
            strokeWidth="1.5"
          />
          {/* Glossy highlight crescent */}
          <circle cx="41.8" cy="10.2" r="1.9" fill="#ffffff" opacity="0.72" />
        </g>
      ) : (
        <circle
          cx="44"
          cy="14"
          r="4.2"
          fill="#4a3931"
          stroke={outline}
          strokeWidth="1.3"
        />
      )}

      <title>{`Stage ${levelId}`}</title>
    </svg>
  );
}

export function TitleScreen({ progress, onStartLevel, onOpenRewards }: TitleScreenProps) {
  const nextStageId = Math.min(TOTAL_LEVELS, progress.unlockedLevel);
  const defaultChapter = LEVELS.find((l) => l.id === nextStageId)?.chapter ?? 1;
  const [selectedChapter, setSelectedChapter] = useState<number>(defaultChapter);

  const visibleLevels = LEVELS.filter((l) => l.chapter === selectedChapter);
  const activeChapterMeta = CHAPTERS.find((c) => c.id === selectedChapter) ?? CHAPTERS[0];
  const totalStars = Object.values(progress.records).reduce((sum, r) => sum + r.stars, 0);
  const nextReward = getNextMilestone(progress.unlockedLevel, progress.claimedRewards);

  return (
    <main className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-center gap-6 px-4 py-5 sm:gap-9 sm:px-8 sm:py-8 lg:py-10">
      {/* Hero 2-column split */}
      <section className="grid items-stretch gap-5 sm:gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <h1
            className="font-display text-4xl font-bold tracking-tight text-[#fff7ee] sm:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            Candy Busters
          </h1>
          <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-[#d9c8b8] sm:mt-4 sm:text-lg">
            200 handcrafted stages across 10 chapters. Bust clusters, unlock milestone chests, and master every sweet obstacle.
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => onStartLevel(nextStageId)}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-[#1a100c] shadow-[0_8px_24px_rgba(245,158,11,0.3)] transition-transform duration-150 hover:bg-amber-400 active:scale-[0.98] whitespace-nowrap shrink-0 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Play Stage {nextStageId}
            </button>

            <button
              type="button"
              onClick={onOpenRewards}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-200/25 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#f7efe6] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 cursor-pointer"
            >
              <GiftBoxIcon className="h-5 w-5" />
              Rewards
              <span className="inline-flex items-center gap-1 text-xs text-amber-300 tabular-nums">
                · <SugarCoinIcon className="h-3.5 w-3.5" />
                {progress.coins.toLocaleString()}
              </span>
            </button>
          </div>

          {/* Next Milestone Reward Tracker */}
          {nextReward && (
            <button
              type="button"
              onClick={onOpenRewards}
              className="mt-4 flex w-full items-center gap-3 rounded-xl border border-amber-200/20 bg-[#221611]/90 p-3 text-left transition-colors hover:border-amber-300/45 cursor-pointer"
            >
              {nextReward.isGrand ? (
                <GrandChestIcon className="h-9 w-9 shrink-0" />
              ) : (
                <GiftBoxIcon className="h-8 w-8 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#fff4e6] truncate">
                    Next Reward: {nextReward.title}
                  </span>
                  <span className="text-amber-300 tabular-nums shrink-0">
                    Stage {nextReward.levelId}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#130c09]">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-300"
                    style={{
                      width: `${Math.max(
                        8,
                        Math.min(100, ((progress.unlockedLevel - 1) / nextReward.levelId) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </button>
          )}

          {/* 4 Obstacles quick guide */}
          <div className="mt-5 grid grid-cols-2 gap-3 border-y border-amber-100/12 py-3.5 sm:mt-6 sm:grid-cols-4 sm:gap-3">
            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <div className="h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                <SugarGlassIcon level={2} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#fff4e6]">Glass</div>
                <div className="text-[11px] text-[#bfa996]">Bust on top</div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <div className="h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                <WaferCrateIcon hp={3} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#fff4e6]">Cocoa</div>
                <div className="text-[11px] text-[#bfa996]">Up to 3 hits</div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <div className="h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                <RibbonLockIcon />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#fff4e6]">Locks</div>
                <div className="text-[11px] text-[#bfa996]">Bust beside</div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <div className="h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                <JamPuddleIcon />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#fff4e6]">Jam</div>
                <div className="text-[11px] text-[#bfa996]">Spreads fast</div>
              </div>
            </div>
          </div>
        </div>

        {/* Hero editorial photograph */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-100/15 bg-[#241813] shadow-[0_24px_60px_rgba(0,0,0,0.55)] lg:col-span-6">
          <img
            src={HERO_IMG}
            alt="Artisanal ruby berry drops, amber citrus slices, emerald mint pastilles, cobalt blueberry gems, plum lozenges, and a brass confectionery hammer on walnut wood"
            referrerPolicy="no-referrer"
            className="h-40 w-full object-cover sm:h-68 lg:h-full"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#160e0b]/75 via-transparent to-transparent" />
          <div className="hidden sm:flex absolute bottom-4 left-4 right-4 items-center justify-between text-xs text-[#f5e7d8]">
            <span>5–6 Rocket · 7–8 Bomb · 9+ Color Star</span>
            <span>Rewards every 5 stages · Chests every 20</span>
          </div>
        </div>
      </section>

      {/* 10-Chapter 200-Stage Selector */}
      <section aria-labelledby="stage-select-heading" className="border-t border-amber-100/12 pt-5 sm:pt-7">
        <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="stage-select-heading" className="font-display text-xl font-semibold text-[#fff7ee] sm:text-2xl">
            200 Stages
          </h2>
          <div className="text-xs text-[#bfa996] tabular-nums sm:text-sm">
            {totalStars} / {TOTAL_LEVELS * 3} Stars
          </div>
        </div>

        {/* Scrollable horizontal Chapter strip */}
        <div className="mb-4 flex gap-1.5 overflow-x-auto rounded-xl bg-[#160e0b]/85 p-1.5">
          {CHAPTERS.map((ch) => {
            const active = ch.id === selectedChapter;
            const chStars = LEVELS.filter((l) => l.chapter === ch.id).reduce(
              (s, l) => s + (progress.records[l.id]?.stars ?? 0),
              0
            );
            const chUnlocked = progress.unlockedLevel >= ch.start;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChapter(ch.id)}
                className={`shrink-0 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  active
                    ? 'bg-amber-500 text-[#1a100c] shadow-sm'
                    : chUnlocked
                    ? 'text-[#d9c8b8] hover:bg-white/5 hover:text-[#fff7ee]'
                    : 'text-[#8e7867] hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-1.5 whitespace-nowrap">
                  <span className="text-xs font-semibold">{ch.id}. {ch.name}</span>
                  {!chUnlocked && <Lock className="h-3 w-3 opacity-70" />}
                </div>
                <div
                  className={`mt-0.5 text-[10px] tabular-nums whitespace-nowrap ${
                    active ? 'text-[#3b2009]/85' : 'text-[#8e7867]'
                  }`}
                >
                  {ch.range} · {chStars}/60
                </div>
              </button>
            );
          })}
        </div>

        <div className="mb-4 flex items-center justify-between text-xs text-[#cbb6a3]">
          <span>{activeChapterMeta.name}: {activeChapterMeta.hint}</span>
          <span className="hidden sm:inline text-[#a6907e]">Star cupcake every 5th stage · Crown chest every 20th</span>
        </div>

        <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5 sm:gap-x-3.5 sm:gap-y-5 lg:grid-cols-10 lg:gap-x-2.5 lg:gap-y-4">
          {visibleLevels.map((lvl) => {
            const unlocked = lvl.id <= progress.unlockedLevel;
            const isCurrent = lvl.id === nextStageId;
            const rec = progress.records[lvl.id];
            const stars = rec?.stars ?? 0;
            const isChest = lvl.id % 20 === 0;
            const isGift = !isChest && lvl.id % 5 === 0;
            const claimed = progress.claimedRewards.includes(lvl.id);
            const theme = CHAPTER_CUPCAKE_THEMES[lvl.chapter] ?? CHAPTER_CUPCAKE_THEMES[1];

            return (
              <button
                key={lvl.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onStartLevel(lvl.id)}
                title={lvl.name}
                aria-label={`Stage ${lvl.id}: ${lvl.name}${unlocked ? '' : ' (Locked)'}`}
                className={`group relative flex flex-col items-center rounded-xl px-1 pt-1 pb-1 text-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  unlocked
                    ? 'cursor-pointer hover:-translate-y-1.5 hover:scale-[1.03] active:translate-y-0 active:scale-[0.95]'
                    : 'cursor-not-allowed opacity-70'
                }`}
              >
                {/* Reward box / grand chest perched neatly beside the frosting */}
                {(isChest || isGift) && (
                  <span
                    className={`absolute right-0 -top-1 z-10 drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)] ${
                      claimed ? 'opacity-45' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {isChest ? (
                      <GrandChestIcon className="h-6 w-6" />
                    ) : (
                      <GiftBoxIcon className="h-5 w-5" />
                    )}
                  </span>
                )}

                {/* Glossy Candy Cupcake silhouette */}
                <div
                  className="relative w-full max-w-[88px] transition-all duration-150"
                  style={
                    isCurrent
                      ? { filter: 'drop-shadow(0 0 14px rgba(251, 191, 36, 0.6))' }
                      : unlocked
                      ? { filter: `drop-shadow(0 6px 9px ${theme.glow})` }
                      : undefined
                  }
                >
                  <CandyCupcakeGraphic
                    levelId={lvl.id}
                    chapter={lvl.chapter}
                    unlocked={unlocked}
                    isCurrent={isCurrent}
                    isChest={isChest}
                    isGift={isGift}
                    stars={stars}
                  />

                  {/* Crisp stage number centered inside the wrapper plaque */}
                  <span
                    className={`pointer-events-none absolute inset-x-[22%] top-[62%] bottom-[13%] flex items-center justify-center font-display font-bold leading-none tabular-nums tracking-tight ${
                      lvl.id >= 100
                        ? 'text-[12px] sm:text-[14px] lg:text-[12px]'
                        : 'text-[14px] sm:text-[16px] lg:text-[14px]'
                    } ${
                      unlocked
                        ? isChest
                          ? 'text-[#593204]'
                          : 'text-[#311910]'
                        : 'text-[#967e6d]'
                    }`}
                  >
                    {lvl.id}
                  </span>

                  {/* Padlock badge on locked cupcakes */}
                  {!unlocked && (
                    <span className="pointer-events-none absolute bottom-[6%] right-[12%] flex h-4 w-4 items-center justify-center rounded-full bg-[#1b120e]/95 border border-[#5e4a3f] text-[#b89f8b]">
                      <Lock className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>

                {/* Star row aligned beneath every cupcake */}
                <div
                  className="mt-0.5 flex items-center justify-center gap-0.5"
                  aria-label={`${stars} of 3 stars`}
                >
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`h-2.5 w-2.5 sm:h-3 sm:w-3 ${
                        n <= stars
                          ? 'fill-amber-400 text-amber-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'
                          : 'fill-[#211611] text-[#665246]'
                      }`}
                    />
                  ))}
                </div>

                {isCurrent && (
                  <span className="mt-0.5 text-[10px] font-bold leading-none text-amber-300 tracking-wide">
                    NEXT
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}

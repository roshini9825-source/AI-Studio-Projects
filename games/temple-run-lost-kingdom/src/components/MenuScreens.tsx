import { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Calendar,
  Check,
  Clock,
  Coins,
  Compass,
  Crown,
  Film,
  Footprints,
  Gauge,
  Gem,
  Gift,
  Heart,
  Home,
  Infinity as InfinityIcon,
  Lock,
  LogOut,
  Magnet,
  Map as MapIcon,
  Music,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  User,
  Volume2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { CHARACTERS, getCharacterById } from '../game/characters';
import {
  CHALLENGES,
  getDailyChallenge,
  getKingdomById,
  getNextStageId,
  getTodayKey,
  KINGDOMS,
} from '../game/kingdoms';
import { getContinueStageId, MISSIONS } from '../game/storage';
import {
  ChallengeDefinition,
  GameMode,
  GameSettings,
  KingdomId,
  RunResult,
  SaveGameData,
  ScreenState,
} from '../game/types';
import { CharacterTurntable } from './CharacterTurntable';

interface ArtworkImageProps {
  src: string;
  alt: string;
  className?: string;
}

function ArtworkImage({ src, alt, className = '' }: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-stone-900 via-stone-800 to-amber-950/60 flex items-center justify-center ${className}`}
      >
        <Compass className="w-8 h-8 text-amber-500/60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface TopHeaderProps {
  icon: typeof Compass;
  saveData: SaveGameData;
  onBack: () => void;
}

function SubScreenHeader({ icon: Icon, saveData, onBack }: TopHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-6 px-6 py-4 border-b border-stone-800 bg-[#0c1018]">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          aria-label="Back"
          className="p-2.5 rounded-xl bg-stone-900 border border-stone-700 text-stone-200 hover:border-amber-500/50 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300">
          <Icon className="w-5 h-5" />
        </div>
      </div>

      <div className="flex items-center gap-5 text-sm font-mono-tabular">
        <div className="flex items-center gap-1.5 text-stone-100">
          <Coins className="w-4 h-4 text-amber-400" />
          <span>{saveData.coins.toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-1.5 text-stone-100">
          <Gem className="w-4 h-4 text-sky-400" />
          <span>{saveData.gems.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

/* ==================== SPLASH SCREEN (VISUAL ONLY) ==================== */
export function SplashScreen({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex items-center justify-center">
      <ArtworkImage
        src={KINGDOMS[0].artworkUrl}
        alt=""
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#080b10]/85 via-[#080b10]/30 to-[#080b10]/45" />

      <div className="relative z-10 flex flex-col items-center gap-8">
        <div className="w-24 h-24 rounded-full bg-amber-500/20 border-2 border-amber-400/70 flex items-center justify-center shadow-2xl">
          <Crown className="w-12 h-12 text-amber-300" />
        </div>

        <button
          onClick={onEnter}
          aria-label="Start"
          className="w-24 h-24 rounded-full bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 flex items-center justify-center shadow-2xl transition-all cursor-pointer"
        >
          <Play className="w-12 h-12 fill-stone-950 ml-1.5" />
        </button>
      </div>
    </div>
  );
}

/* ==================== MAIN MENU OVERLAY (ICON ONLY) ==================== */
interface MainMenuProps {
  saveData: SaveGameData;
  onQuickPlay: () => void;
  onContinue: () => void;
  onNavigate: (screen: ScreenState) => void;
}

export function MainMenuOverlay({
  saveData,
  onQuickPlay,
  onContinue,
  onNavigate,
}: MainMenuProps) {
  const continueStage = getKingdomById(getContinueStageId(saveData));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 md:p-8">
      {/* Top Bar: Numeric Counters Only */}
      <div className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-4 bg-[#0b0f17]/90 border border-stone-800 rounded-xl px-4 py-2.5 text-sm font-mono-tabular">
          <div className="flex items-center gap-1.5 text-amber-300">
            <Trophy className="w-4 h-4" />
            <span>{saveData.highScore.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5 text-stone-200">
            <Footprints className="w-4 h-4 text-emerald-400" />
            <span>{saveData.bestDistance.toLocaleString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-5 bg-[#0b0f17]/90 border border-stone-800 rounded-xl px-4 py-2.5 text-sm font-mono-tabular">
          <div className="flex items-center gap-1.5 text-stone-100">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{saveData.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5 text-stone-100">
            <Gem className="w-4 h-4 text-sky-400" />
            <span>{saveData.gems.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Left-docked Icon Navigation Column */}
      <div className="my-auto pointer-events-auto w-56 space-y-2.5">
        {/* Primary Triangular Play Button */}
        <button
          onClick={onQuickPlay}
          aria-label="Play"
          className="w-full h-16 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-stone-950 flex items-center justify-center transition-all cursor-pointer shadow-lg"
        >
          <Play className="w-9 h-9 fill-stone-950 ml-1" />
        </button>

        {/* Continue Stage Thumbnail Trigger */}
        <button
          onClick={onContinue}
          aria-label="Continue stage"
          className="w-full h-14 rounded-xl bg-[#0c1018]/95 border border-amber-500/50 hover:border-amber-400 overflow-hidden flex items-center justify-between pr-3.5 transition-colors cursor-pointer"
        >
          <div className="h-full w-20 relative">
            <ArtworkImage src={continueStage.artworkUrl} alt="" className="w-full h-full object-cover" />
          </div>
          <span className="font-mono-tabular text-sm font-bold text-amber-300">
            {String(continueStage.order).padStart(2, '0')}
          </span>
          <ArrowRight className="w-5 h-5 text-amber-400" />
        </button>

        {/* Icon Grid */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => onNavigate(ScreenState.STORY_MAP)}
            aria-label="Stage selection"
            className="h-14 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <MapIcon className="w-6 h-6" />
          </button>
          <button
            onClick={() => onNavigate(ScreenState.ENDLESS_SETUP)}
            aria-label="Endless mode"
            className="h-14 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <InfinityIcon className="w-6 h-6" />
          </button>
          <button
            onClick={() => onNavigate(ScreenState.CHALLENGES)}
            aria-label="Challenges"
            className="h-14 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <Swords className="w-6 h-6" />
          </button>
          <button
            onClick={() => onNavigate(ScreenState.CHARACTERS)}
            aria-label="Characters"
            className="h-14 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <User className="w-6 h-6" />
          </button>
          <button
            onClick={() => onNavigate(ScreenState.SHOP)}
            aria-label="Shop"
            className="h-14 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <ShoppingBag className="w-6 h-6" />
          </button>
          <button
            onClick={() => onNavigate(ScreenState.MISSIONS)}
            aria-label="Missions"
            className="h-14 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-amber-400 flex items-center justify-center cursor-pointer"
          >
            <Award className="w-6 h-6" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onNavigate(ScreenState.SETTINGS)}
            aria-label="Settings"
            className="h-12 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-200 flex items-center justify-center cursor-pointer"
          >
            <SettingsIcon className="w-5 h-5" />
          </button>
          <button
            onClick={() => onNavigate(ScreenState.SPLASH)}
            aria-label="Title screen"
            className="h-12 rounded-xl bg-[#0c1018]/90 border border-stone-800 hover:border-stone-600 text-stone-400 hover:text-stone-200 flex items-center justify-center cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div />
    </div>
  );
}

/* ==================== STAGE SELECTION (THUMBNAILS + NUMBERS ONLY) ==================== */
interface StoryMapScreenProps {
  saveData: SaveGameData;
  onStartStory: (kingdom: KingdomId, useHeadstart: boolean) => void;
  onBack: () => void;
}

export function StoryMapScreen({ saveData, onStartStory, onBack }: StoryMapScreenProps) {
  const [useHeadstart, setUseHeadstart] = useState(false);

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={MapIcon} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-5">
        {saveData.upgrades.starterHeadstart > 0 && (
          <div className="flex justify-end">
            <button
              onClick={() => setUseHeadstart((v) => !v)}
              aria-label="Toggle headstart"
              className={`px-4 py-2 rounded-xl border flex items-center gap-2 font-mono-tabular text-sm font-bold cursor-pointer ${
                useHeadstart
                  ? 'bg-amber-500 text-stone-950 border-amber-300'
                  : 'bg-[#111722] text-amber-300 border-stone-800'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>{saveData.upgrades.starterHeadstart}</span>
              {useHeadstart && <Check className="w-4 h-4" />}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {KINGDOMS.map((k) => {
            const unlocked = saveData.unlockedKingdoms.includes(k.id);
            const completed = saveData.completedKingdoms.includes(k.id);
            return (
              <div
                key={k.id}
                className="bg-[#111722] border border-stone-800 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative h-52 w-full">
                  <ArtworkImage
                    src={k.artworkUrl}
                    alt=""
                    className={`w-full h-full object-cover ${!unlocked ? 'grayscale opacity-40' : ''}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111722] via-transparent to-black/30" />

                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 border border-white/15 font-mono-tabular text-sm font-bold text-amber-300 flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: k.accentHex }}
                    />
                    <span>{String(k.order).padStart(2, '0')}</span>
                  </div>

                  {completed && (
                    <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-emerald-500/90 text-stone-950 flex items-center justify-center">
                      <Check className="w-5 h-5" />
                    </div>
                  )}

                  {!unlocked && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-14 h-14 rounded-full bg-black/75 border border-stone-700 flex items-center justify-center text-stone-400">
                        <Lock className="w-7 h-7" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 text-xs font-mono-tabular text-stone-200">
                    <span className="flex items-center gap-1">
                      <Footprints className="w-4 h-4 text-emerald-400" />
                      {k.storyDistanceGoal}
                    </span>
                    <span className="flex items-center gap-1">
                      <Coins className="w-4 h-4 text-amber-400" />
                      {k.rewardCoins}
                    </span>
                    <span className="flex items-center gap-1">
                      <Gem className="w-4 h-4 text-sky-400" />
                      {k.rewardGems}
                    </span>
                  </div>

                  <button
                    onClick={() => unlocked && onStartStory(k.id, useHeadstart)}
                    disabled={!unlocked}
                    aria-label="Start stage"
                    className={`w-12 h-10 rounded-xl flex items-center justify-center cursor-pointer ${
                      unlocked
                        ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                        : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    {unlocked ? (
                      <Play className="w-5 h-5 fill-stone-950 ml-0.5" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== ENDLESS MODE & LEADERBOARD (VISUAL ONLY) ==================== */
interface EndlessScreenProps {
  saveData: SaveGameData;
  onStartEndless: (kingdom: KingdomId, useHeadstart: boolean) => void;
  onBack: () => void;
}

export function EndlessScreen({ saveData, onStartEndless, onBack }: EndlessScreenProps) {
  const [selectedKingdom, setSelectedKingdom] = useState<KingdomId>(KingdomId.JUNGLE);
  const [useHeadstart, setUseHeadstart] = useState(false);

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={InfinityIcon} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#111722] border border-stone-800 rounded-2xl p-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {KINGDOMS.map((k) => {
                const active = selectedKingdom === k.id;
                return (
                  <button
                    key={k.id}
                    onClick={() => setSelectedKingdom(k.id)}
                    aria-label="Select environment"
                    className={`relative rounded-xl overflow-hidden border-2 transition-colors cursor-pointer ${
                      active ? 'border-amber-400' : 'border-stone-800 hover:border-stone-600'
                    }`}
                  >
                    <ArtworkImage src={k.artworkUrl} alt="" className="w-full h-28 object-cover" />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 font-mono-tabular text-xs font-bold text-amber-300">
                      {String(k.order).padStart(2, '0')}
                    </div>
                    {active && (
                      <div className="absolute bottom-2 right-2 w-6 h-6 rounded-full bg-amber-400 text-stone-950 flex items-center justify-center">
                        <Check className="w-4 h-4" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-stone-800 flex items-center justify-between gap-4">
              {saveData.upgrades.starterHeadstart > 0 ? (
                <button
                  onClick={() => setUseHeadstart((v) => !v)}
                  aria-label="Toggle headstart"
                  className={`px-4 py-2.5 rounded-xl border flex items-center gap-2 font-mono-tabular text-sm font-bold cursor-pointer ${
                    useHeadstart
                      ? 'bg-amber-500 text-stone-950 border-amber-300'
                      : 'bg-[#0b0f17] text-amber-300 border-stone-700'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>{saveData.upgrades.starterHeadstart}</span>
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={() => onStartEndless(selectedKingdom, useHeadstart)}
                aria-label="Start endless run"
                className="px-8 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center cursor-pointer"
              >
                <Play className="w-6 h-6 fill-stone-950 ml-0.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Numeric Trophy Board */}
        <div className="lg:col-span-5 bg-[#111722] border border-stone-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <Trophy className="w-6 h-6 text-amber-400" />
            <span className="font-mono-tabular text-sm font-bold text-amber-300">
              {saveData.highScore.toLocaleString()}
            </span>
          </div>

          <div className="space-y-2.5">
            {saveData.leaderboard.slice(0, 8).map((entry, idx) => {
              const k = getKingdomById(entry.kingdom);
              return (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-mono-tabular ${
                    entry.isPlayer
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                      : 'bg-[#0b0f17] border-stone-800 text-stone-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-stone-400 w-6">#{idx + 1}</span>
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: k.accentHex }}
                    />
                    {entry.isPlayer ? (
                      <Crown className="w-4 h-4 text-amber-300" />
                    ) : (
                      <User className="w-4 h-4 text-stone-500" />
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1 text-amber-300 font-bold">
                      <Trophy className="w-3.5 h-3.5" />
                      {entry.score.toLocaleString()}
                    </span>
                    <span className="flex items-center gap-1 text-stone-300">
                      <Footprints className="w-3.5 h-3.5 text-emerald-400" />
                      {entry.distance.toLocaleString()}
                    </span>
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

/* ==================== CHALLENGES (THUMBNAILS + ICONS ONLY) ==================== */
interface ChallengesScreenProps {
  saveData: SaveGameData;
  onStartChallenge: (challenge: ChallengeDefinition) => void;
  onBack: () => void;
}

export function ChallengesScreen({ saveData, onStartChallenge, onBack }: ChallengesScreenProps) {
  const daily = getDailyChallenge();
  const dailyDone = saveData.completedDailyChallengeDate === getTodayKey();
  const dailyKingdom = getKingdomById(daily.kingdom);

  const challengeIcon = (type: ChallengeDefinition['type']) => {
    switch (type) {
      case 'time_distance':
        return Footprints;
      case 'coin_rush':
        return Coins;
      case 'no_damage':
        return Shield;
      case 'artifact_hunt':
        return Crown;
    }
  };

  const DailyIcon = challengeIcon(daily.type);

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={Swords} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
        {/* Daily Challenge Highlight */}
        <div className="bg-[#141c2b] border-2 border-amber-500/50 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 relative h-44 md:h-auto">
            <ArtworkImage src={dailyKingdom.artworkUrl} alt="" className="w-full h-full object-cover" />
            <div className="absolute top-3 left-3 w-10 h-10 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            {dailyDone && (
              <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-emerald-500 text-stone-950 flex items-center justify-center">
                <Check className="w-5 h-5" />
              </div>
            )}
          </div>
          <div className="md:col-span-7 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5 font-mono-tabular text-sm">
              <span className="flex items-center gap-1.5 text-amber-300 font-bold">
                <DailyIcon className="w-5 h-5" />
                {daily.targetValue}
              </span>
              <span className="flex items-center gap-1.5 text-rose-400">
                <Clock className="w-4 h-4" />
                {daily.timeLimitSeconds}
              </span>
              <span className="flex items-center gap-1 text-stone-100">
                <Coins className="w-4 h-4 text-amber-400" />
                {daily.rewardCoins}
              </span>
              <span className="flex items-center gap-1 text-stone-100">
                <Gem className="w-4 h-4 text-sky-400" />
                {daily.rewardGems}
              </span>
            </div>

            <button
              onClick={() => onStartChallenge(daily)}
              aria-label="Play daily challenge"
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center cursor-pointer"
            >
              <Play className="w-5 h-5 fill-stone-950 ml-0.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {CHALLENGES.map((ch) => {
            const k = getKingdomById(ch.kingdom);
            const done = saveData.completedChallenges.includes(ch.id);
            const TypeIcon = challengeIcon(ch.type);
            return (
              <div
                key={ch.id}
                className="bg-[#111722] border border-stone-800 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative h-40">
                  <ArtworkImage src={k.artworkUrl} alt="" className="w-full h-full object-cover" />
                  <div className="absolute top-3 left-3 w-9 h-9 rounded-lg bg-black/75 border border-white/15 text-amber-300 flex items-center justify-center">
                    <TypeIcon className="w-5 h-5" />
                  </div>
                  {done && (
                    <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-emerald-500 text-stone-950 flex items-center justify-center">
                      <Check className="w-5 h-5" />
                    </div>
                  )}
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 text-xs font-mono-tabular">
                    <span className="flex items-center gap-1 text-stone-100 font-bold">
                      <TypeIcon className="w-4 h-4 text-amber-300" />
                      {ch.targetValue}
                    </span>
                    <span className="flex items-center gap-1 text-rose-400">
                      <Clock className="w-3.5 h-3.5" />
                      {ch.timeLimitSeconds}
                    </span>
                    <span className="flex items-center gap-1 text-stone-200">
                      <Coins className="w-3.5 h-3.5 text-amber-400" />
                      {ch.rewardCoins}
                    </span>
                    <span className="flex items-center gap-1 text-stone-200">
                      <Gem className="w-3.5 h-3.5 text-sky-400" />
                      {ch.rewardGems}
                    </span>
                  </div>

                  <button
                    onClick={() => onStartChallenge(ch)}
                    aria-label="Start challenge"
                    className="w-12 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-stone-950 ml-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== CHARACTERS (3D PREVIEW + PORTRAIT SWATCHES) ==================== */
interface CharactersScreenProps {
  saveData: SaveGameData;
  onSelectCharacter: (charId: string) => void;
  onUnlockCharacter: (charId: string) => void;
  onSelectCostume: (charId: string, costumeId: string) => void;
  onUnlockCostume: (charId: string, costumeId: string, costCoins: number) => void;
  onBack: () => void;
}

export function CharactersScreen({
  saveData,
  onSelectCharacter,
  onUnlockCharacter,
  onSelectCostume,
  onUnlockCostume,
  onBack,
}: CharactersScreenProps) {
  const [inspectId, setInspectId] = useState(saveData.selectedCharacterId);
  const inspected = getCharacterById(inspectId);
  const isUnlocked = saveData.unlockedCharacters.includes(inspected.id);
  const isEquipped = saveData.selectedCharacterId === inspected.id;
  const activeCostumeId = saveData.selectedCostumes[inspected.id] || inspected.costumes[0].id;

  const canAffordChar =
    saveData.coins >= inspected.unlockCostCoins && saveData.gems >= inspected.unlockCostGems;

  const statRows = [
    { icon: Zap, pct: Math.min(100, Math.round(inspected.baseStats.agility * 80)), val: Math.round(inspected.baseStats.agility * 100) },
    { icon: Sparkles, pct: Math.min(100, Math.round(inspected.baseStats.treasureMultiplier * 55)), val: inspected.baseStats.treasureMultiplier },
    { icon: Magnet, pct: Math.min(100, Math.round((inspected.baseStats.magnetBonus + 1) * 20)), val: inspected.baseStats.magnetBonus },
    { icon: Shield, pct: Math.min(100, Math.round((inspected.baseStats.shieldBonus + 1) * 20)), val: inspected.baseStats.shieldBonus },
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={User} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#111722] border border-stone-800 rounded-2xl p-5 space-y-4">
          <CharacterTurntable characterId={inspected.id} costumeId={activeCostumeId} />

          {/* Visual Stat Bars */}
          <div className="grid grid-cols-2 gap-3">
            {statRows.map((s, idx) => {
              const Icon = s.icon;
              return (
                <div key={idx} className="bg-[#0b0f17] border border-stone-800 rounded-xl p-2.5 flex items-center gap-2.5">
                  <Icon className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="flex-1 h-1.5 bg-stone-800 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-400" style={{ width: `${s.pct}%` }} />
                  </div>
                  <span className="font-mono-tabular text-xs text-stone-300">{s.val}</span>
                </div>
              );
            })}
          </div>

          {/* Costume Swatches */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-800">
            {inspected.costumes.map((cos) => {
              const cosUnlocked =
                cos.costCoins === 0 || saveData.unlockedCostumes.includes(cos.id);
              const cosActive = activeCostumeId === cos.id;
              return (
                <button
                  key={cos.id}
                  onClick={() =>
                    cosUnlocked
                      ? onSelectCostume(inspected.id, cos.id)
                      : onUnlockCostume(inspected.id, cos.id, cos.costCoins)
                  }
                  disabled={!isUnlocked || (!cosUnlocked && saveData.coins < cos.costCoins)}
                  aria-label="Select costume"
                  className={`px-3 py-2 rounded-xl border flex items-center gap-2 font-mono-tabular text-xs cursor-pointer ${
                    cosActive
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : 'border-stone-700 bg-[#0b0f17] hover:border-amber-400'
                  } disabled:opacity-45`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/25"
                    style={{
                      backgroundColor: `#${cos.primaryHex.toString(16).padStart(6, '0')}`,
                    }}
                  />
                  {cosUnlocked ? (
                    cosActive && <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <span className="flex items-center gap-1 text-amber-300">
                      <Coins className="w-3 h-3" />
                      {cos.costCoins}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {isUnlocked ? (
            <button
              onClick={() => onSelectCharacter(inspected.id)}
              disabled={isEquipped}
              aria-label="Equip character"
              className={`w-full h-12 rounded-xl flex items-center justify-center cursor-pointer ${
                isEquipped
                  ? 'bg-emerald-600/25 border border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
            >
              {isEquipped ? <Check className="w-6 h-6" /> : <Play className="w-6 h-6 fill-stone-950" />}
            </button>
          ) : (
            <button
              onClick={() => onUnlockCharacter(inspected.id)}
              disabled={!canAffordChar}
              aria-label="Unlock character"
              className="w-full h-12 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-sm font-mono-tabular flex items-center justify-center gap-4 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span className="flex items-center gap-1">
                <Coins className="w-4 h-4" />
                {inspected.unlockCostCoins}
              </span>
              {inspected.unlockCostGems > 0 && (
                <span className="flex items-center gap-1">
                  <Gem className="w-4 h-4" />
                  {inspected.unlockCostGems}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Visual Portrait Roster Grid */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-4 content-start">
          {CHARACTERS.map((char) => {
            const unlocked = saveData.unlockedCharacters.includes(char.id);
            const selected = saveData.selectedCharacterId === char.id;
            const inspecting = inspectId === char.id;
            const baseCos = char.costumes[0];
            const primaryHex = `#${baseCos.primaryHex.toString(16).padStart(6, '0')}`;
            const accentHex = `#${baseCos.accentHex.toString(16).padStart(6, '0')}`;
            return (
              <button
                key={char.id}
                onClick={() => setInspectId(char.id)}
                aria-label="Inspect character"
                className={`relative p-5 rounded-2xl border-2 flex flex-col items-center justify-center gap-3 transition-colors cursor-pointer ${
                  inspecting
                    ? 'bg-[#17202e] border-amber-400'
                    : 'bg-[#111722] border-stone-800 hover:border-stone-600'
                }`}
              >
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center border-2"
                  style={{ backgroundColor: primaryHex, borderColor: accentHex }}
                >
                  <User className="w-9 h-9 text-stone-100" />
                </div>

                {selected ? (
                  <div className="w-7 h-7 rounded-full bg-emerald-500 text-stone-950 flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                ) : unlocked ? (
                  <div className="w-7 h-7 rounded-full bg-stone-800 text-amber-300 flex items-center justify-center">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <div className="flex items-center gap-1 font-mono-tabular text-xs text-amber-400">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{char.unlockCostCoins}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== UPGRADE SHOP (ICON ONLY) ==================== */
interface ShopScreenProps {
  saveData: SaveGameData;
  onUpgradePowerUp: (
    key: 'magnetLevel' | 'shieldLevel' | 'boostLevel' | 'doubleTreasureLevel',
    cost: number
  ) => void;
  onBuyConsumable: (
    key: 'starterHeadstart' | 'reviveTotems',
    costCoins: number,
    costGems: number
  ) => void;
  onBack: () => void;
}

export function ShopScreen({ saveData, onUpgradePowerUp, onBuyConsumable, onBack }: ShopScreenProps) {
  const upgradeItems = [
    { key: 'magnetLevel' as const, level: saveData.upgrades.magnetLevel, icon: Magnet },
    { key: 'shieldLevel' as const, level: saveData.upgrades.shieldLevel, icon: Shield },
    { key: 'boostLevel' as const, level: saveData.upgrades.boostLevel, icon: Zap },
    { key: 'doubleTreasureLevel' as const, level: saveData.upgrades.doubleTreasureLevel, icon: Sparkles },
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={ShoppingBag} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {upgradeItems.map((item) => {
            const Icon = item.icon;
            const maxed = item.level >= 5;
            const cost = item.level * 300;
            return (
              <div
                key={item.key}
                className="bg-[#111722] border border-stone-800 rounded-2xl p-5 flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <div className="p-3 rounded-xl bg-stone-900 border border-stone-800 text-amber-400">
                    <Icon className="w-7 h-7" />
                  </div>
                  <span className="font-mono-tabular text-sm font-bold text-amber-300">
                    {item.level} / 5
                  </span>
                </div>

                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((lv) => (
                    <div
                      key={lv}
                      className={`h-2 flex-1 rounded-full ${
                        lv <= item.level ? 'bg-amber-400' : 'bg-stone-800'
                      }`}
                    />
                  ))}
                </div>

                <button
                  onClick={() => onUpgradePowerUp(item.key, cost)}
                  disabled={maxed || saveData.coins < cost}
                  aria-label="Upgrade"
                  className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-sm font-mono-tabular flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {maxed ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <>
                      <Coins className="w-4 h-4" />
                      <span>{cost}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#111722] border border-stone-800 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800 text-amber-400">
                <Zap className="w-6 h-6" />
              </div>
              <span className="font-mono-tabular text-xl font-bold text-stone-100">
                ×{saveData.upgrades.starterHeadstart}
              </span>
            </div>
            <button
              onClick={() => onBuyConsumable('starterHeadstart', 250, 0)}
              disabled={saveData.coins < 250}
              aria-label="Buy headstart"
              className="px-5 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-sm font-mono-tabular flex items-center gap-1.5 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>250</span>
            </button>
          </div>

          <div className="bg-[#111722] border border-stone-800 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800 text-emerald-400">
                <Heart className="w-6 h-6 fill-emerald-400" />
              </div>
              <span className="font-mono-tabular text-xl font-bold text-stone-100">
                ×{saveData.upgrades.reviveTotems}
              </span>
            </div>
            <button
              onClick={() => onBuyConsumable('reviveTotems', 0, 3)}
              disabled={saveData.gems < 3}
              aria-label="Buy revive"
              className="px-5 h-11 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-sm font-mono-tabular flex items-center gap-1.5 cursor-pointer"
            >
              <Gem className="w-4 h-4" />
              <span>3</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== MISSIONS (ICONS + NUMBERS ONLY) ==================== */
interface MissionsScreenProps {
  saveData: SaveGameData;
  onClaimMission: (missionId: string, coins: number, gems: number) => void;
  onBack: () => void;
}

export function MissionsScreen({ saveData, onClaimMission, onBack }: MissionsScreenProps) {
  const getMetric = (metric: (typeof MISSIONS)[number]['metric']) => {
    switch (metric) {
      case 'total_distance':
        return { val: saveData.stats.totalDistance, icon: Footprints };
      case 'total_coins':
        return { val: saveData.stats.totalCoins, icon: Coins };
      case 'total_gems':
        return { val: saveData.stats.totalGems, icon: Gem };
      case 'artifacts_collected':
        return { val: saveData.stats.artifactsCollected, icon: Crown };
      case 'runs_completed':
        return { val: saveData.stats.runsCompleted, icon: Trophy };
      case 'obstacles_dodged':
        return { val: saveData.stats.obstaclesDodged, icon: Shield };
      case 'stages_completed':
        return { val: saveData.completedKingdoms.length, icon: MapIcon };
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={Award} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-4">
        {MISSIONS.map((m) => {
          const { val: cur, icon: Icon } = getMetric(m.metric);
          const pct = Math.min(100, (cur / m.target) * 100);
          const ready = cur >= m.target;
          const claimed = saveData.claimedMissions.includes(m.id);

          return (
            <div
              key={m.id}
              className="bg-[#111722] border border-stone-800 rounded-2xl p-4 flex items-center gap-4"
            >
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800 text-amber-400 shrink-0">
                <Icon className="w-6 h-6" />
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-stone-100 font-bold">
                    {Math.min(cur, m.target).toLocaleString()} / {m.target.toLocaleString()}
                  </span>
                  <div className="flex items-center gap-3 text-amber-300">
                    <span className="flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      {m.rewardCoins}
                    </span>
                    <span className="flex items-center gap-1 text-sky-300">
                      <Gem className="w-3.5 h-3.5" />
                      {m.rewardGems}
                    </span>
                  </div>
                </div>
                <div className="h-2 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${claimed ? 'bg-emerald-500' : 'bg-amber-400'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <button
                onClick={() => onClaimMission(m.id, m.rewardCoins, m.rewardGems)}
                disabled={!ready || claimed}
                aria-label="Claim reward"
                className={`w-14 h-12 rounded-xl flex items-center justify-center shrink-0 cursor-pointer ${
                  claimed
                    ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                    : ready
                    ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                }`}
              >
                {claimed ? <Check className="w-5 h-5" /> : <Gift className="w-5 h-5" />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== SETTINGS (ICON ONLY) ==================== */
interface SettingsScreenProps {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onResetSave: () => void;
  onBack: () => void;
  saveData: SaveGameData;
}

export function SettingsScreen({
  settings,
  onChangeSettings,
  onResetSave,
  onBack,
  saveData,
}: SettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader icon={SettingsIcon} saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-2xl mx-auto w-full space-y-5">
        <div className="bg-[#111722] border border-stone-800 rounded-2xl p-6 space-y-6">
          {[
            { key: 'masterVolume' as const, icon: Volume2, value: settings.masterVolume },
            { key: 'sfxVolume' as const, icon: Bell, value: settings.sfxVolume },
            { key: 'musicVolume' as const, icon: Music, value: settings.musicVolume },
          ].map(({ key, icon: Icon, value }) => (
            <div key={key} className="flex items-center gap-4">
              <Icon className="w-5 h-5 text-amber-400 shrink-0" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={value}
                onChange={(e) => update(key, Number(e.target.value))}
                className="flex-1 accent-amber-500"
              />
              <span className="font-mono-tabular text-sm text-stone-200 w-10 text-right">
                {Math.round(value * 100)}
              </span>
            </div>
          ))}

          <div className="pt-4 border-t border-stone-800 grid grid-cols-3 gap-3">
            <button
              onClick={() =>
                update('graphicsQuality', settings.graphicsQuality === 'high' ? 'balanced' : 'high')
              }
              aria-label="Toggle graphics quality"
              className={`h-14 rounded-xl border flex items-center justify-center cursor-pointer ${
                settings.graphicsQuality === 'high'
                  ? 'bg-amber-500 text-stone-950 border-amber-300'
                  : 'bg-[#0b0f17] text-stone-300 border-stone-700'
              }`}
            >
              {settings.graphicsQuality === 'high' ? (
                <Sparkles className="w-6 h-6" />
              ) : (
                <Gauge className="w-6 h-6" />
              )}
            </button>

            <button
              onClick={() => update('cameraShake', !settings.cameraShake)}
              aria-label="Toggle camera shake"
              className={`h-14 rounded-xl border flex items-center justify-center cursor-pointer ${
                settings.cameraShake
                  ? 'bg-amber-500 text-stone-950 border-amber-300'
                  : 'bg-[#0b0f17] text-stone-500 border-stone-700'
              }`}
            >
              <Activity className="w-6 h-6" />
            </button>

            <button
              onClick={() => update('cinematicsEnabled', !settings.cinematicsEnabled)}
              aria-label="Toggle cinematics"
              className={`h-14 rounded-xl border flex items-center justify-center cursor-pointer ${
                settings.cinematicsEnabled
                  ? 'bg-amber-500 text-stone-950 border-amber-300'
                  : 'bg-[#0b0f17] text-stone-500 border-stone-700'
              }`}
            >
              <Film className="w-6 h-6" />
            </button>
          </div>

          <div className="pt-4 border-t border-stone-800 flex justify-center">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                aria-label="Reset progress"
                className="px-6 h-12 rounded-xl bg-stone-900 border border-rose-900/60 text-rose-400 hover:bg-rose-950/40 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            ) : (
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  aria-label="Confirm reset"
                  className="w-16 h-12 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer"
                >
                  <Check className="w-6 h-6" />
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  aria-label="Cancel reset"
                  className="w-16 h-12 rounded-xl bg-stone-800 text-stone-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== PAUSE MODAL (ICON ONLY) ==================== */
interface PauseModalProps {
  onResume: () => void;
  onRetry: () => void;
  onMainMenu: () => void;
}

export function PauseModal({ onResume, onRetry, onMainMenu }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-[#111722] border border-stone-700 rounded-2xl p-6 flex items-center gap-4">
        <button
          onClick={onResume}
          aria-label="Resume"
          className="w-20 h-20 rounded-2xl bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center cursor-pointer"
        >
          <Play className="w-10 h-10 fill-stone-950 ml-1" />
        </button>
        <button
          onClick={onRetry}
          aria-label="Restart"
          className="w-20 h-20 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-100 flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-8 h-8" />
        </button>
        <button
          onClick={onMainMenu}
          aria-label="Home"
          className="w-20 h-20 rounded-2xl bg-stone-900 border border-stone-700 hover:border-stone-500 text-stone-200 flex items-center justify-center cursor-pointer"
        >
          <Home className="w-8 h-8" />
        </button>
      </div>
    </div>
  );
}

/* ==================== RUN SUMMARY MODAL (ICONS + NUMBERS ONLY) ==================== */
interface RunSummaryModalProps {
  result: RunResult;
  reviveTotems: number;
  onRevive: () => void;
  onRetry: () => void;
  onNextStage?: (nextKingdom: KingdomId) => void;
  onMainMenu: () => void;
}

export function RunSummaryModal({
  result,
  reviveTotems,
  onRevive,
  onRetry,
  onNextStage,
  onMainMenu,
}: RunSummaryModalProps) {
  const kingdom = getKingdomById(result.kingdom);
  const nextStageId =
    result.victory && result.mode === GameMode.STORY ? getNextStageId(result.kingdom) : null;
  const nextStage = nextStageId ? getKingdomById(nextStageId) : null;

  return (
    <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#111722] border border-stone-700 rounded-2xl p-6 md:p-7 w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div
            className={`w-20 h-20 rounded-full flex items-center justify-center border-2 ${
              result.victory
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-rose-500/20 border-rose-400 text-rose-300'
            }`}
          >
            {result.victory ? <Crown className="w-10 h-10" /> : <XCircle className="w-10 h-10" />}
          </div>
          <span className="font-mono-tabular text-sm font-bold px-3 py-1 rounded-full bg-stone-900 border border-stone-700 text-amber-300">
            {String(kingdom.order).padStart(2, '0')}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-[#0b0f17] border border-stone-800 rounded-xl p-4 font-mono-tabular">
          <div className="flex items-center gap-2 text-amber-400">
            <Trophy className="w-5 h-5" />
            <span className="text-lg font-bold">{result.score.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2 text-stone-100">
            <Footprints className="w-5 h-5 text-emerald-400" />
            <span className="text-lg font-bold">{result.distance.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2 text-amber-300">
            <Coins className="w-5 h-5" />
            <span className="text-base font-bold">+{result.coinsCollected.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2 text-sky-300">
            <Gem className="w-5 h-5" />
            <span className="text-base font-bold">+{result.gemsCollected}</span>
          </div>
          {result.artifactsCollected > 0 && (
            <div className="col-span-2 flex items-center justify-center gap-2 text-yellow-300 pt-1 border-t border-stone-800">
              <Crown className="w-5 h-5" />
              <span className="text-base font-bold">+{result.artifactsCollected}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-3">
          {nextStage && onNextStage && (
            <button
              onClick={() => onNextStage(nextStage.id)}
              aria-label="Next stage"
              className="flex-1 h-14 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-mono-tabular font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-6 h-6 fill-stone-950" />
              <span>{String(nextStage.order).padStart(2, '0')}</span>
            </button>
          )}

          {!result.victory && reviveTotems > 0 && (
            <button
              onClick={onRevive}
              aria-label="Revive"
              className="flex-1 h-14 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-mono-tabular font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Heart className="w-6 h-6 fill-stone-950" />
              <span>{reviveTotems}</span>
            </button>
          )}

          <button
            onClick={onRetry}
            aria-label="Retry"
            className="flex-1 h-14 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-6 h-6" />
          </button>

          <button
            onClick={onMainMenu}
            aria-label="Home"
            className="flex-1 h-14 rounded-xl bg-stone-900 border border-stone-700 hover:border-stone-500 text-stone-200 flex items-center justify-center cursor-pointer"
          >
            <Home className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}

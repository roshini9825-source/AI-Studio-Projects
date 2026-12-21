import { ArrowLeft, Check, Lock, Play, RefreshCw, Star, Volume2, VolumeX, Music } from 'lucide-react';
import { useState } from 'react';
import {
  CONTROLS_LIST,
  DIFFICULTY_CONFIG,
  LEVEL_MODIFIERS,
  LEVELS_PER_CHAPTER,
  LEVELS_PER_REALM,
  NINJA_SKINS,
  TOTAL_LEVELS,
  UPGRADE_DEFS,
  getThreatTier,
} from '../game/constants';
import { LEVEL_METAS, REALM_INFOS } from '../game/levels';
import {
  BOUNTY_REFRESH_COST,
  DAILY_BONUS_COINS,
  DAILY_BONUS_SHARDS,
  claimDailyBonus,
  claimMissionReward,
  countClaimableRewards,
  ensureMissionBoard,
  getNextDailyResetLabel,
  refreshBountyBoard,
} from '../game/missions';
import type {
  Difficulty,
  LevelModifierInfo,
  MenuTab,
  MissionRarity,
  NinjaSkin,
  SaveData,
  UpgradeDef,
} from '../game/types';
import { SkinPreview } from './SkinPreview';

function rarityLabelClass(rarity?: MissionRarity): string {
  switch (rarity) {
    case 'legendary':
      return 'text-amber-300';
    case 'rare':
      return 'text-violet-300';
    default:
      return 'text-slate-400';
  }
}

function modifierAccentClass(accent: LevelModifierInfo['accent']): string {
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

interface MainMenuProps {
  save: SaveData;
  onStartLevel: (levelIndex: number) => void;
  onUpdateSave: (next: SaveData) => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
}

export function MainMenu({
  save,
  onStartLevel,
  onUpdateSave,
  onToggleMusic,
  onToggleSfx,
}: MainMenuProps) {
  const [tab, setTab] = useState<MenuTab>('HOME');
  const [selectedRealm, setSelectedRealm] = useState<number>(() =>
    Math.min(REALM_INFOS.length, Math.max(1, Math.ceil(save.unlockedLevel / LEVELS_PER_REALM)))
  );
  const [selectedChapter, setSelectedChapter] = useState<number>(() => {
    const posInRealm = (save.unlockedLevel - 1) % LEVELS_PER_REALM;
    return Math.floor(Math.max(0, posInRealm) / LEVELS_PER_CHAPTER);
  });
  const [skinMessage, setSkinMessage] = useState<string | null>(null);
  const [upgradeMessage, setUpgradeMessage] = useState<string | null>(null);
  const [bountyMessage, setBountyMessage] = useState<string | null>(null);

  const board = ensureMissionBoard(save.missions);
  const claimableCount = countClaimableRewards(save);
  const dailyDoneCount = board.dailyMissions.filter((m) => m.progress >= m.target).length;
  const allDailyDone = dailyDoneCount >= board.dailyMissions.length;
  const totalUpgradeRanks = UPGRADE_DEFS.reduce((sum, d) => sum + save.upgrades[d.id], 0);
  const maxUpgradeRanks = UPGRADE_DEFS.reduce((sum, d) => sum + d.maxLevel, 0);
  const totalStars = Object.values(save.bestLevelStars).reduce((sum, s) => sum + s, 0);
  const maxStars = TOTAL_LEVELS * 3;

  const handleSetDifficulty = (difficulty: Difficulty) => {
    onUpdateSave({ ...save, difficulty });
  };

  const handleToggleFreePlay = () => {
    onUpdateSave({ ...save, freePlay: !save.freePlay });
  };

  const handleSkinAction = (skin: NinjaSkin) => {
    const owned = save.unlockedSkins.includes(skin.id);
    if (owned) {
      onUpdateSave({ ...save, equippedSkin: skin.id });
      setSkinMessage(`${skin.name} equipped.`);
      return;
    }
    if (save.totalCoins < skin.costCoins || save.totalDiamonds < skin.costDiamonds) {
      setSkinMessage(`Need ${skin.costCoins} coins${skin.costDiamonds > 0 ? ` and ${skin.costDiamonds} gems` : ''}.`);
      return;
    }
    onUpdateSave({
      ...save,
      totalCoins: save.totalCoins - skin.costCoins,
      totalDiamonds: save.totalDiamonds - skin.costDiamonds,
      unlockedSkins: [...save.unlockedSkins, skin.id],
      equippedSkin: skin.id,
    });
    setSkinMessage(`${skin.name} unlocked and equipped.`);
  };

  const handleSkinUnlockShards = (skin: NinjaSkin) => {
    if (save.unlockedSkins.includes(skin.id)) return;
    if (save.skinShards < skin.costShards) {
      setSkinMessage(`Need ${skin.costShards} skin shards.`);
      return;
    }
    onUpdateSave({
      ...save,
      skinShards: save.skinShards - skin.costShards,
      unlockedSkins: [...save.unlockedSkins, skin.id],
      equippedSkin: skin.id,
    });
    setSkinMessage(`${skin.name} forged with ${skin.costShards} shards and equipped.`);
  };

  const handleClaimMission = (missionId: string) => {
    const res = claimMissionReward(save, missionId);
    if (!res.mission) return;
    onUpdateSave(res.save);
    setBountyMessage(
      `Claimed ${res.mission.title}: +${res.mission.rewardCoins} coins, +${res.mission.rewardShards} shards.`
    );
  };

  const handleClaimDailyBonus = () => {
    const res = claimDailyBonus(save);
    if (!res.claimed) return;
    onUpdateSave(res.save);
    setBountyMessage(`Daily Mastery claimed: +${DAILY_BONUS_COINS} coins, +${DAILY_BONUS_SHARDS} shards.`);
  };

  const handleRefreshBounties = () => {
    const res = refreshBountyBoard(save);
    if (!res.refreshed) {
      setBountyMessage(`Need ${BOUNTY_REFRESH_COST} coins to rotate bounty contracts.`);
      return;
    }
    onUpdateSave(res.save);
    setBountyMessage('Issued 4 fresh ninja bounties.');
  };

  const handleUpgrade = (def: UpgradeDef) => {
    const level = save.upgrades[def.id];
    if (level >= def.maxLevel) return;
    const cost = def.costs[level];
    if (save.totalCoins < cost.coins || save.totalDiamonds < cost.diamonds) {
      setUpgradeMessage(`Need ${cost.coins} coins${cost.diamonds > 0 ? ` and ${cost.diamonds} gems` : ''}.`);
      return;
    }
    onUpdateSave({
      ...save,
      totalCoins: save.totalCoins - cost.coins,
      totalDiamonds: save.totalDiamonds - cost.diamonds,
      upgrades: {
        ...save.upgrades,
        [def.id]: level + 1,
      },
    });
    setUpgradeMessage(`${def.name} upgraded to Rank ${level + 1}.`);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col">
      {/* Directional contrast scrim letting the live animated ninja shine on the right */}
      <div
        className={`absolute inset-0 pointer-events-none ${
          tab === 'HOME'
            ? 'bg-gradient-to-r from-[#070a0f]/92 via-[#070a0f]/68 to-transparent'
            : 'bg-[#070a0f]/86 backdrop-blur-sm'
        }`}
      />

      {/* Minimal Header Utility Row */}
      <header className="relative z-10 flex items-center justify-between gap-6 px-6 sm:px-10 py-5">
        <div className="flex items-center gap-3 text-xs text-slate-300 font-mono tabular-nums">
          <span className="text-amber-300">{save.totalCoins} Coins</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-sky-300">{save.totalDiamonds} Gems</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-violet-300">{save.skinShards} Shards</span>
          {totalStars > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-amber-200 hidden sm:inline-flex items-center gap-1">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                {totalStars}/{maxStars}
              </span>
            </>
          )}
          {save.highScore > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-600 hidden md:inline">·</span>
              <span className="text-slate-200 hidden md:inline">Best {save.highScore.toLocaleString()}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={save.musicEnabled ? 'Mute music' : 'Unmute music'}
            className="h-9 px-3 rounded-md border border-white/12 bg-[#0d121a]/80 text-xs text-slate-200 hover:bg-white/10 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Music className="w-3.5 h-3.5" />
            <span>{save.musicEnabled ? 'Music On' : 'Music Off'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={save.sfxEnabled ? 'Mute sound effects' : 'Unmute sound effects'}
            className="h-9 px-3 rounded-md border border-white/12 bg-[#0d121a]/80 text-xs text-slate-200 hover:bg-white/10 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            {save.sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
            <span>{save.sfxEnabled ? 'SFX On' : 'SFX Off'}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-6 sm:px-10 pb-8 flex items-center">
        {tab === 'HOME' && (
          <div className="w-full max-w-xl my-auto">
            <div className="flex items-center gap-4 mb-3">
              <img
                src="./app-icon-192.png"
                alt="Shadow Ninja app icon"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl shrink-0 object-cover"
              />
              <div>
                <p className="text-sm font-medium text-red-400 tracking-wide">
                  2D Action Platformer · {TOTAL_LEVELS} Levels · 6 Realms
                </p>
                <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white leading-[1.05] text-balance">
                  Shadow Ninja
                </h1>
              </div>
            </div>
            <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-md">
              Cross bamboo groves, lantern-lit villages, stormy cliffs, and hidden caverns. Master the katana, shadow stealth, and acrobatic traversal to defeat Lord Kageyama.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartLevel(save.unlockedLevel)}
                className="h-12 px-7 rounded-md bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{save.unlockedLevel > 1 ? `Continue (Level ${save.unlockedLevel})` : 'Play Game'}</span>
              </button>
              {save.unlockedLevel > 1 && (
                <button
                  type="button"
                  onClick={() => onStartLevel(1)}
                  className="h-12 px-5 rounded-md border border-white/15 bg-[#10151f]/80 hover:bg-white/10 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  New Run
                </button>
              )}
            </div>

            {/* Clean Navigation Row */}
            <nav className="mt-7 flex flex-wrap items-center gap-6 text-sm font-medium text-slate-200">
              <button
                type="button"
                onClick={() => {
                  const realmNum = Math.min(
                    REALM_INFOS.length,
                    Math.max(1, Math.ceil(save.unlockedLevel / LEVELS_PER_REALM))
                  );
                  const posInRealm = (save.unlockedLevel - 1) % LEVELS_PER_REALM;
                  setSelectedRealm(realmNum);
                  setSelectedChapter(Math.floor(Math.max(0, posInRealm) / LEVELS_PER_CHAPTER));
                  setTab('LEVELS');
                }}
                className="py-1 border-b border-transparent hover:border-red-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Select Level ({TOTAL_LEVELS})
              </button>
              <button
                type="button"
                onClick={() => {
                  setBountyMessage(null);
                  setTab('BOUNTIES');
                }}
                className="py-1 border-b border-transparent hover:border-red-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Bounties
                {claimableCount > 0 && (
                  <span className="ml-1.5 font-mono tabular-nums text-amber-300">
                    ({claimableCount})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUpgradeMessage(null);
                  setTab('UPGRADES');
                }}
                className="py-1 border-b border-transparent hover:border-red-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Upgrades ({totalUpgradeRanks}/{maxUpgradeRanks})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSkinMessage(null);
                  setTab('SKINS');
                }}
                className="py-1 border-b border-transparent hover:border-red-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Ninja Skins ({save.unlockedSkins.length}/{NINJA_SKINS.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('CONTROLS')}
                className="py-1 border-b border-transparent hover:border-red-500 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                Controls
              </button>
            </nav>

            {/* Difficulty Segmented Selector */}
            <div className="mt-8 pt-6 border-t border-white/10 max-w-md">
              <div className="flex items-center justify-between gap-4 mb-2.5">
                <span className="text-xs font-medium text-slate-300">Difficulty</span>
                <span className="text-xs text-slate-400">{DIFFICULTY_CONFIG[save.difficulty].detail}</span>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-md bg-[#0e131c]/90 border border-white/10">
                {(['normal', 'hard', 'master'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleSetDifficulty(d)}
                    className={`px-4 py-1.5 rounded-sm text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      save.difficulty === d
                        ? 'bg-white text-[#0b0e14]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {DIFFICULTY_CONFIG[d].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'LEVELS' && (() => {
          const realm = REALM_INFOS[selectedRealm - 1] ?? REALM_INFOS[0];
          const realmLevels = LEVEL_METAS.filter((l) => l.realmIndex === realm.index);
          const chaptersCount = Math.ceil(LEVELS_PER_REALM / LEVELS_PER_CHAPTER);
          const safeChapter = Math.min(chaptersCount - 1, Math.max(0, selectedChapter));
          const chapterLevels = realmLevels.slice(
            safeChapter * LEVELS_PER_CHAPTER,
            (safeChapter + 1) * LEVELS_PER_CHAPTER
          );
          const clearedInRealm = realmLevels.filter((l) => save.bestLevelScores[l.index] !== undefined).length;
          const totalCleared = LEVEL_METAS.filter((l) => save.bestLevelScores[l.index] !== undefined).length;
          const startTier = getThreatTier(realm.startLevel).label;
          const endTier = getThreatTier(realm.endLevel).label;
          const tierRange = startTier === endTier ? `${startTier} Tier` : `${startTier}–${endTier} Tier`;

          return (
            <div className="w-full max-w-5xl mx-auto my-auto">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setTab('HOME')}
                    className="h-9 px-3.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">Select Level</h2>
                    <p className="text-xs text-slate-400 font-mono tabular-nums">
                      {totalCleared}/{TOTAL_LEVELS} cleared · {totalStars}/{maxStars} stars
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleFreePlay}
                  className={`h-9 px-3.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    save.freePlay
                      ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                      : 'border-white/15 bg-white/5 text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {save.freePlay ? `All ${TOTAL_LEVELS} Unlocked` : 'Unlock All Levels'}
                </button>
              </div>

              {/* Realm Tabs (6 Realms × 40 Levels = 240) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3">
                {REALM_INFOS.map((r) => {
                  const active = r.index === realm.index;
                  const realmUnlocked = save.freePlay || save.unlockedLevel >= r.startLevel;
                  return (
                    <button
                      key={r.index}
                      type="button"
                      onClick={() => {
                        setSelectedRealm(r.index);
                        if (save.unlockedLevel >= r.startLevel && save.unlockedLevel <= r.endLevel) {
                          setSelectedChapter(Math.floor((save.unlockedLevel - r.startLevel) / LEVELS_PER_CHAPTER));
                        } else {
                          setSelectedChapter(0);
                        }
                      }}
                      className={`h-9 px-3.5 rounded-md border text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#0b0e14] border-white'
                          : realmUnlocked
                          ? 'bg-[#10151f] text-slate-200 border-white/12 hover:border-white/30'
                          : 'bg-[#0d1119] text-slate-500 border-white/6 hover:text-slate-300'
                      }`}
                    >
                      <span className="font-mono tabular-nums">
                        {r.startLevel}–{r.endLevel}
                      </span>
                      <span>{r.shortName}</span>
                    </button>
                  );
                })}
              </div>

              {/* Active Realm Banner */}
              <div className="relative rounded-lg overflow-hidden border border-white/12 bg-[#10151f] mb-3 h-32 sm:h-36 flex items-end">
                <img
                  src={realm.backdropUrl}
                  alt={realm.name}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090d14] via-[#090d14]/55 to-black/20" />
                <div className="relative z-10 p-5 w-full flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-amber-300 font-mono tabular-nums">
                      Realm {realm.index} · Levels {realm.startLevel}–{realm.endLevel} · {tierRange}
                    </p>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold text-white">{realm.name}</h3>
                    <p className="text-xs text-slate-300 mt-0.5 max-w-xl">{realm.description}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-200">
                    {clearedInRealm}/{LEVELS_PER_REALM} cleared
                  </span>
                </div>
              </div>

              {/* 4 Chapter Tabs inside the Selected Realm (10 stages each) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 mb-3">
                {Array.from({ length: chaptersCount }, (_, cIdx) => {
                  const start = realm.startLevel + cIdx * LEVELS_PER_CHAPTER;
                  const end = Math.min(realm.endLevel, start + LEVELS_PER_CHAPTER - 1);
                  const chCleared = realmLevels
                    .slice(cIdx * LEVELS_PER_CHAPTER, (cIdx + 1) * LEVELS_PER_CHAPTER)
                    .filter((l) => save.bestLevelScores[l.index] !== undefined).length;
                  const chUnlocked = save.freePlay || save.unlockedLevel >= start;
                  const active = cIdx === safeChapter;
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => setSelectedChapter(cIdx)}
                      className={`h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-red-600/90 text-white border-red-500'
                          : chUnlocked
                          ? 'bg-[#10151f] text-slate-200 border-white/12 hover:border-white/30'
                          : 'bg-[#0d1119] text-slate-500 border-white/6 hover:text-slate-300'
                      }`}
                    >
                      <span className="font-mono tabular-nums">
                        Levels {start}–{end}
                      </span>
                      {chCleared > 0 && (
                        <span className={`font-mono tabular-nums ${active ? 'text-amber-100' : 'text-amber-300'}`}>
                          · {chCleared}/{LEVELS_PER_CHAPTER}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 10 Stage Tiles for the Selected Chapter */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {chapterLevels.map((lvl) => {
                  const unlocked = save.freePlay || lvl.index <= save.unlockedLevel;
                  const best = save.bestLevelScores[lvl.index];
                  const isCurrent = lvl.index === save.unlockedLevel;
                  const mod = LEVEL_MODIFIERS[lvl.modifier];
                  const hasMod = mod.id !== 'none';
                  return (
                    <button
                      key={lvl.index}
                      type="button"
                      disabled={!unlocked}
                      title={hasMod ? `${mod.label}: ${mod.shortDesc} (+${Math.round(mod.scoreBonus * 100)}% score)` : undefined}
                      onClick={() => onStartLevel(lvl.index)}
                      className={`text-left rounded-md border p-3.5 min-h-[116px] flex flex-col justify-between transition-colors ${
                        unlocked
                          ? lvl.hasBoss
                            ? 'bg-[#171117] border-red-500/45 hover:border-red-400'
                            : isCurrent
                            ? 'bg-[#141a26] border-amber-400/55 hover:border-amber-300'
                            : 'bg-[#10151f] border-white/12 hover:border-red-500/70'
                          : 'bg-[#0c1017] border-white/6 opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono tabular-nums font-semibold text-amber-300">
                          {String(lvl.index).padStart(3, '0')}
                        </span>
                        {!unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        ) : best !== undefined ? (
                          <span
                            className="flex items-center gap-0.5 shrink-0"
                            aria-label={`${save.bestLevelStars[lvl.index] ?? 1} of 3 stars`}
                          >
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`w-3 h-3 ${
                                  n <= (save.bestLevelStars[lvl.index] ?? 1)
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-600'
                                }`}
                              />
                            ))}
                          </span>
                        ) : lvl.hasBoss ? (
                          <span className="text-[11px] font-medium text-red-400">Boss</span>
                        ) : null}
                      </div>

                      <div className="mt-2">
                        <p className="text-sm font-semibold text-white leading-snug line-clamp-2">{lvl.name}</p>
                        {hasMod && (
                          <p className={`mt-1 text-[11px] font-medium truncate ${modifierAccentClass(mod.accent)}`}>
                            {mod.label}
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-slate-400 font-mono tabular-nums truncate">
                          {best !== undefined
                            ? `Best ${best.toLocaleString()}${lvl.hasBoss ? ' · Boss' : ''}`
                            : lvl.hasBoss && lvl.bossName
                            ? lvl.bossName
                            : `Stage ${lvl.stageInRealm}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {tab === 'BOUNTIES' && (
          <div className="w-full max-w-5xl mx-auto my-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTab('HOME')}
                  className="h-9 px-3.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                    Missions & Bounties
                  </h2>
                  <p className="text-xs text-slate-400 font-mono tabular-nums">
                    Daily reset in {getNextDailyResetLabel()} · {board.completedTotal} completed · {save.skinShards} skin shards
                  </p>
                </div>
              </div>
              {bountyMessage && <p className="text-xs text-amber-200">{bountyMessage}</p>}
            </div>

            {/* Daily Missions */}
            <div className="mb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-white">
                  Daily Missions{' '}
                  <span className="font-mono tabular-nums font-normal text-slate-400">
                    · {dailyDoneCount}/{board.dailyMissions.length}
                  </span>
                </h3>
                <button
                  type="button"
                  disabled={!allDailyDone || board.dailyBonusClaimed}
                  onClick={handleClaimDailyBonus}
                  className={`h-8 px-3.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    board.dailyBonusClaimed
                      ? 'bg-white/10 text-emerald-300 cursor-default'
                      : allDailyDone
                      ? 'bg-amber-500 text-[#0b0e14] hover:bg-amber-400'
                      : 'bg-white/5 text-slate-400 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  {board.dailyBonusClaimed
                    ? 'Daily Bonus Claimed'
                    : `Daily Bonus · +${DAILY_BONUS_COINS} Coins · +${DAILY_BONUS_SHARDS} Shards`}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {board.dailyMissions.map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                  const done = m.progress >= m.target;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-lg border p-4 bg-[#10151f] flex flex-col justify-between gap-3 ${
                        m.claimed
                          ? 'border-white/8 opacity-65'
                          : done
                          ? 'border-amber-400/60'
                          : 'border-white/12'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-white">{m.title}</h4>
                          <span className="font-mono tabular-nums text-[11px] text-amber-300 whitespace-nowrap shrink-0">
                            {m.progress}/{m.target}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300 leading-relaxed">{m.description}</p>
                        <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="w-full h-1.5 mt-3 rounded-xs overflow-hidden block" aria-hidden="true">
                          <rect x="0" y="0" width="100" height="6" className="fill-white/10" />
                          <rect x="0" y="0" width={pct} height="6" className={done ? 'fill-amber-400' : 'fill-red-500'} />
                        </svg>
                      </div>

                      <div className="pt-2.5 border-t border-white/8 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-slate-200">
                          <span className="text-amber-300">+{m.rewardCoins}c</span>
                          <span className="text-slate-600 mx-1">·</span>
                          <span className="text-violet-300">+{m.rewardShards}sh</span>
                        </span>
                        <button
                          type="button"
                          disabled={!done || m.claimed}
                          onClick={() => handleClaimMission(m.id)}
                          className={`h-7 px-3 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            m.claimed
                              ? 'bg-white/10 text-emerald-300 cursor-default'
                              : done
                              ? 'bg-amber-500 text-[#0b0e14] hover:bg-amber-400'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {m.claimed ? 'Claimed' : done ? 'Claim' : `${pct}%`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rotating Ninja Bounty Board */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-semibold text-white">
                  Bounty Board{' '}
                  <span className="font-normal text-xs text-slate-400">
                    · Claiming a contract issues a new bounty
                  </span>
                </h3>
                <button
                  type="button"
                  disabled={save.totalCoins < BOUNTY_REFRESH_COST}
                  onClick={handleRefreshBounties}
                  className={`h-8 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    save.totalCoins >= BOUNTY_REFRESH_COST
                      ? 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      : 'border-white/8 bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Rotate ({BOUNTY_REFRESH_COST} Coins)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {board.bounties.map((b) => {
                  const pct = Math.min(100, Math.round((b.progress / b.target) * 100));
                  const done = b.progress >= b.target;
                  const rarityName = b.rarity === 'legendary' ? 'Legendary' : b.rarity === 'rare' ? 'Rare' : 'Standard';
                  return (
                    <div
                      key={b.id}
                      className={`rounded-lg border p-4 bg-[#12151e] flex flex-col justify-between gap-3 ${
                        done ? 'border-violet-400/70' : b.rarity === 'legendary' ? 'border-amber-500/40' : 'border-white/12'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className={`text-[11px] font-medium ${rarityLabelClass(b.rarity)}`}>
                              {rarityName} Bounty
                            </p>
                            <h4 className="text-sm font-semibold text-white">{b.title}</h4>
                          </div>
                          <span className="font-mono tabular-nums text-xs text-slate-200 whitespace-nowrap shrink-0">
                            {b.progress}/{b.target}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300 leading-relaxed">{b.description}</p>
                        <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="w-full h-1.5 mt-3 rounded-xs overflow-hidden block" aria-hidden="true">
                          <rect x="0" y="0" width="100" height="6" className="fill-white/10" />
                          <rect
                            x="0"
                            y="0"
                            width={pct}
                            height="6"
                            className={done ? 'fill-violet-400' : b.rarity === 'legendary' ? 'fill-amber-400' : 'fill-sky-400'}
                          />
                        </svg>
                      </div>

                      <div className="pt-2.5 border-t border-white/8 flex items-center justify-between gap-2">
                        <span className="text-xs font-mono tabular-nums">
                          <span className="text-amber-300">+{b.rewardCoins} Coins</span>
                          <span className="text-slate-600 mx-1.5">·</span>
                          <span className="text-violet-300">+{b.rewardShards} Shards</span>
                        </span>
                        <button
                          type="button"
                          disabled={!done}
                          onClick={() => handleClaimMission(b.id)}
                          className={`h-8 px-3.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            done
                              ? 'bg-violet-500 text-white hover:bg-violet-400'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {done ? 'Claim Bounty' : `${pct}%`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'UPGRADES' && (
          <div className="w-full max-w-4xl mx-auto my-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTab('HOME')}
                  className="h-9 px-3.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">Upgrades</h2>
                  <p className="text-xs text-slate-400">
                    Spend coins and gems to strengthen your ninja across all {TOTAL_LEVELS} levels.
                  </p>
                </div>
              </div>
              {upgradeMessage && <p className="text-xs text-amber-200">{upgradeMessage}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {UPGRADE_DEFS.map((def) => {
                const level = save.upgrades[def.id];
                const isMax = level >= def.maxLevel;
                const cost = isMax ? null : def.costs[level];
                const canAfford = cost !== null && save.totalCoins >= cost.coins && save.totalDiamonds >= cost.diamonds;
                return (
                  <div
                    key={def.id}
                    className="rounded-lg border border-white/12 bg-[#10151f] p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-base font-semibold text-white">{def.name}</h3>
                        <span className="font-mono tabular-nums text-xs text-amber-300">
                          Rank {level}/{def.maxLevel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">{def.description}</p>

                      {/* Rank pips */}
                      <div className="mt-3.5 flex items-center gap-1.5" aria-hidden="true">
                        {Array.from({ length: def.maxLevel }, (_, i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-xs ${
                              i < level ? 'bg-amber-400' : 'bg-white/12'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 text-xs font-mono tabular-nums">
                        <span className="text-slate-100">{def.formatValue(level)}</span>
                        {!isMax && (
                          <span className="text-emerald-300">→ {def.formatValue(level + 1)}</span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3">
                      {cost ? (
                        <span className="text-xs font-mono tabular-nums text-amber-300">
                          {cost.coins} Coins{cost.diamonds > 0 ? ` · ${cost.diamonds} Gems` : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-emerald-300 font-medium">Maximum rank</span>
                      )}
                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => handleUpgrade(def)}
                        className={`h-9 px-4 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          isMax
                            ? 'bg-white/10 text-slate-400 cursor-default'
                            : canAfford
                            ? 'bg-red-600 text-white hover:bg-red-500'
                            : 'bg-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'Maxed' : 'Upgrade'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'SKINS' && (
          <div className="w-full max-w-5xl mx-auto my-auto">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTab('HOME')}
                  className="h-9 px-3.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">Ninja Skins</h2>
                <span className="text-xs font-mono tabular-nums text-violet-300">
                  {save.skinShards} Skin Shards
                </span>
              </div>
              {skinMessage && <p className="text-xs text-amber-200">{skinMessage}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {NINJA_SKINS.map((skin) => {
                const owned = save.unlockedSkins.includes(skin.id);
                const equipped = save.equippedSkin === skin.id;
                const canAfford = save.totalCoins >= skin.costCoins && save.totalDiamonds >= skin.costDiamonds;
                const canForge = skin.costShards > 0 && save.skinShards >= skin.costShards;
                return (
                  <div
                    key={skin.id}
                    className={`rounded-lg border p-5 bg-[#10151f] flex flex-col justify-between gap-4 ${
                      equipped ? 'border-red-500/80' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <SkinPreview skin={skin} />
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-white">{skin.name}</h3>
                        <p className="mt-1 text-xs text-slate-300 leading-relaxed">{skin.description}</p>
                        {!owned && (
                          <p className="mt-2 text-xs font-mono tabular-nums text-amber-300">
                            {skin.costCoins} Coins
                            {skin.costDiamonds > 0 ? ` · ${skin.costDiamonds} Gems` : ''}
                            {skin.costShards > 0 && (
                              <>
                                <span className="text-slate-600"> / </span>
                                <span className="text-violet-300">{skin.costShards} Shards</span>
                              </>
                            )}
                          </p>
                        )}
                      </div>
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        onClick={() => handleSkinAction(skin)}
                        disabled={equipped}
                        className={`h-9 px-4 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          equipped
                            ? 'bg-white/10 text-slate-300 cursor-default'
                            : 'bg-white text-[#0b0e14] hover:bg-slate-200'
                        }`}
                      >
                        {equipped ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Equipped</span>
                          </>
                        ) : (
                          <span>Equip</span>
                        )}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSkinAction(skin)}
                          disabled={!canAfford}
                          className={`flex-1 h-9 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            canAfford
                              ? 'bg-red-600 text-white hover:bg-red-500'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Unlock
                        </button>
                        {skin.costShards > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSkinUnlockShards(skin)}
                            disabled={!canForge}
                            className={`flex-1 h-9 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              canForge
                                ? 'bg-violet-600 text-white hover:bg-violet-500'
                                : 'bg-white/5 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            Forge ({skin.costShards}sh)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'CONTROLS' && (
          <div className="w-full max-w-2xl mx-auto my-auto bg-[#0f141e] border border-white/10 rounded-lg p-6 sm:p-8">
            <div className="flex items-center gap-4 mb-6">
              <button
                type="button"
                onClick={() => setTab('HOME')}
                className="h-9 px-3.5 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <h2 className="font-display text-2xl font-semibold text-white">Controls</h2>
            </div>

            <div className="divide-y divide-white/8">
              {CONTROLS_LIST.map((row) => (
                <div key={row.keys} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                  <span className="font-mono text-xs text-amber-200">{row.keys}</span>
                  <span className="text-slate-200">{row.action}</span>
                </div>
              ))}
            </div>

            <p className="mt-5 text-xs text-slate-400">
              Touchscreen controls appear automatically on mobile devices, and can also be toggled from the gamepad icon in the HUD.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

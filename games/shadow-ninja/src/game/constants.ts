import { createInitialMissionBoard } from './missions';
import type {
  BiomeId,
  BiomePalette,
  Difficulty,
  LevelModifierId,
  LevelModifierInfo,
  LevelScaling,
  NinjaSkin,
  SaveData,
  UpgradeDef,
  UpgradeLevels,
} from './types';
import img_bg_bamboo_forest_1797574784153 from '../assets/images/bg_bamboo_forest_1797574784153.jpg';
import img_bg_japanese_village_1797574782520 from '../assets/images/bg_japanese_village_1797574782520.jpg';
import img_bg_dark_mountain_1797574782933 from '../assets/images/bg_dark_mountain_1797574782933.jpg';
import img_bg_underground_cave_1797574785015 from '../assets/images/bg_underground_cave_1797574785015.jpg';
import img_bg_ninja_temple_1797574785861 from '../assets/images/bg_ninja_temple_1797574785861.jpg';
import img_bg_samurai_castle_1797574786407 from '../assets/images/bg_samurai_castle_1797574786407.jpg';

export const TILE = 48;
export const LEVELS_PER_CHAPTER = 10;
export const LEVELS_PER_REALM = 40;
export const TOTAL_LEVELS = 240;

export const PHYSICS = {
  GRAVITY: 1950,
  MAX_FALL: 940,
  RUN_SPEED: 325,
  STEALTH_SPEED: 175,
  GROUND_ACCEL: 2900,
  GROUND_DECEL: 2600,
  AIR_ACCEL: 2050,
  AIR_DECEL: 950,
  JUMP_VEL: -690,
  DOUBLE_JUMP_VEL: -640,
  WALL_SLIDE_SPEED: 145,
  WALL_CLIMB_SPEED: 200,
  WALL_JUMP_VX: 390,
  WALL_JUMP_VY: -660,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.12,
  SLIDE_SPEED: 490,
  SLIDE_DURATION: 0.34,
  SLIDE_COOLDOWN: 0.45,
  DASH_SPEED: 780,
  DASH_DURATION: 0.18,
  DASH_COOLDOWN: 0.72,
  PLAYER_W: 28,
  PLAYER_H: 48,
  PLAYER_CROUCH_H: 28,
};

export const COMBAT = {
  SWORD_DAMAGE: 26,
  SWORD_COMBO3_DAMAGE: 40,
  SWORD_RANGE: 64,
  SWORD_DURATION: 0.17,
  SWORD_COOLDOWN: 0.21,
  SHURIKEN_COST: 7,
  SHURIKEN_DAMAGE: 16,
  SHURIKEN_SPEED: 780,
  KUNAI_COST: 14,
  KUNAI_DAMAGE: 28,
  KUNAI_SPEED: 980,
  THROW_COOLDOWN: 0.22,
  SMOKE_COST: 22,
  SMOKE_COOLDOWN: 4.0,
  SMOKE_DURATION: 4.2,
  SMOKE_RADIUS: 135,
  SPECIAL_COST: 45,
  SPECIAL_COOLDOWN: 5.5,
  SPECIAL_DAMAGE: 65,
  STEALTH_DRAIN: 5.5,
  STEALTH_CRIT_MULT: 2.0,
  ENERGY_REGEN: 11,
  ENERGY_ON_HIT: 8,
  DASH_ENERGY: 10,
  FAN_COST: 24,
  FAN_COOLDOWN: 2.8,
  FAN_DAMAGE: 20,
  BLINK_COST: 30,
  BLINK_COOLDOWN: 4.2,
  BLINK_DAMAGE: 58,
  BLINK_RANGE: 230,
  GUARD_COST: 25,
  GUARD_COOLDOWN: 6.0,
  GUARD_DURATION: 3.0,
  HEAL_COST: 40,
  HEAL_COOLDOWN: 12.0,
  HEAL_BASE_HP: 30,
};

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  { label: string; enemyHp: number; enemyDamage: number; scoreMult: number; detail: string }
> = {
  normal: {
    label: 'Normal',
    enemyHp: 1.0,
    enemyDamage: 1.0,
    scoreMult: 1.0,
    detail: 'Balanced baseline that ramps across all 240 stages.',
  },
  hard: {
    label: 'Hard',
    enemyHp: 1.32,
    enemyDamage: 1.28,
    scoreMult: 1.5,
    detail: 'Tougher guards, heavier hits, and more elites.',
  },
  master: {
    label: 'Master',
    enemyHp: 1.62,
    enemyDamage: 1.55,
    scoreMult: 2.0,
    detail: 'Relentless scaling and elite patrols throughout.',
  },
};

export const LEVEL_MODIFIERS: Record<LevelModifierId, LevelModifierInfo> = {
  none: {
    id: 'none',
    label: '',
    shortDesc: '',
    scoreBonus: 0,
    accent: 'slate',
  },
  stealth_watch: {
    id: 'stealth_watch',
    label: 'Shadow Patrol',
    shortDesc: 'Alert guards, extra cover, and 2.5x stealth strikes.',
    scoreBonus: 0.15,
    accent: 'emerald',
  },
  tempest_gauntlet: {
    id: 'tempest_gauntlet',
    label: 'Storm Gauntlet',
    shortDesc: 'Faster lifts and quicker falling boulders.',
    scoreBonus: 0.2,
    accent: 'sky',
  },
  elite_guard: {
    id: 'elite_guard',
    label: 'Elite Garrison',
    shortDesc: 'More armored veteran enemies with bonus coin drops.',
    scoreBonus: 0.25,
    accent: 'red',
  },
  archer_ridge: {
    id: 'archer_ridge',
    label: 'Volley Watch',
    shortDesc: 'Faster twin-arrow volleys; double deflect score.',
    scoreBonus: 0.2,
    accent: 'amber',
  },
  treasure_vault: {
    id: 'treasure_vault',
    label: 'Gilded Run',
    shortDesc: 'Extra hidden vault and +50% coin value.',
    scoreBonus: 0.15,
    accent: 'amber',
  },
};

export function getThreatTier(levelIndex: number): { index: number; label: string } {
  if (levelIndex <= 40) return { index: 1, label: 'Apprentice' };
  if (levelIndex <= 80) return { index: 2, label: 'Veteran' };
  if (levelIndex <= 120) return { index: 3, label: 'Shadow' };
  if (levelIndex <= 180) return { index: 4, label: 'Master' };
  return { index: 5, label: 'Grandmaster' };
}

export function getStageModifier(levelIndex: number): LevelModifierId {
  // Keep opening tutorial stages and the 6 showcase realm entry/boss anchors clean
  if (
    levelIndex <= 5 ||
    levelIndex === 41 ||
    levelIndex === 81 ||
    levelIndex === 121 ||
    levelIndex === 200 ||
    levelIndex === 240
  ) {
    return 'none';
  }
  const stageInRealm = ((levelIndex - 1) % LEVELS_PER_REALM) + 1;
  const stageInChapter = ((levelIndex - 1) % LEVELS_PER_CHAPTER) + 1;
  const chapterIndex = Math.floor((levelIndex - 1) / LEVELS_PER_CHAPTER);
  // First stage of a new realm stays brisk and readable
  if (stageInRealm === 1) return 'none';
  // Boss stages every 5th level; select mid-late bosses carry thematic flair
  if (stageInChapter === 5 || stageInChapter === 10) {
    if (levelIndex >= 45 && levelIndex % 20 === 0) return 'elite_guard';
    if (levelIndex >= 55 && levelIndex % 30 === 25) return 'tempest_gauntlet';
    if (levelIndex >= 70 && levelIndex % 40 === 30) return 'stealth_watch';
    return 'none';
  }
  // Rotate modifiers across chapters for rich variety
  const pattern = (stageInChapter + chapterIndex) % 8;
  if (stageInChapter === 2) return levelIndex >= 22 ? 'stealth_watch' : 'none';
  if (stageInChapter === 3) {
    return levelIndex <= 30 ? 'treasure_vault' : pattern < 4 ? 'archer_ridge' : 'elite_guard';
  }
  if (stageInChapter === 4) {
    return levelIndex >= 14 ? (pattern % 2 === 0 ? 'stealth_watch' : 'tempest_gauntlet') : 'none';
  }
  if (stageInChapter === 6) return pattern % 2 === 0 ? 'tempest_gauntlet' : 'archer_ridge';
  if (stageInChapter === 7) return levelIndex >= 17 ? 'treasure_vault' : 'none';
  if (stageInChapter === 8) return pattern < 4 ? 'stealth_watch' : 'archer_ridge';
  if (stageInChapter === 9) return 'elite_guard';
  return 'none';
}

export function getLevelScaling(
  levelIndex: number,
  difficulty: Difficulty,
  modifier: LevelModifierId = 'none'
): LevelScaling {
  const idx = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelIndex)));
  const t = (idx - 1) / (TOTAL_LEVELS - 1); // 0..1 across 240 stages
  const stageInRealm = ((idx - 1) % LEVELS_PER_REALM) + 1;
  const stageInChapter = ((idx - 1) % LEVELS_PER_CHAPTER) + 1;
  // Sawtooth breather at realm transitions and gentle reset at new 10-stage chapters
  const realmRelief = idx > 1 && stageInRealm === 1 ? 0.91 : idx > 10 && stageInChapter === 1 ? 0.95 : 1.0;
  const diff = DIFFICULTY_CONFIG[difficulty];
  const mod = LEVEL_MODIFIERS[modifier];
  const threat = getThreatTier(idx);

  // Smooth curve across 240 stages: approachable early, rewards upgrades & mastery in late realms
  const rawHp = (1 + t * 1.95 + t * t * 0.9) * realmRelief; // 1.0 -> ~3.85
  const rawDmg = (0.9 + t * 0.78) * realmRelief; // 0.9 -> ~1.68
  const rawSpeed = 0.94 + t * 0.36; // 0.94 -> 1.30
  const rawAggro = 0.9 + t * 0.46; // 0.90 -> 1.36
  const rawProjSpeed = 0.92 + t * 0.36 + (modifier === 'archer_ridge' ? 0.12 : 0);
  const rawDetect = 0.92 + t * 0.3 + (modifier === 'stealth_watch' ? 0.15 : 0);
  const rawHazardDmg = 0.9 + t * 0.6; // capped safely in engine to avoid unfair one-shots

  const diffEliteBonus = difficulty === 'master' ? 0.1 : difficulty === 'hard' ? 0.05 : 0;
  const baseElite = idx < 25 ? 0 : Math.min(0.35, 0.07 + ((idx - 25) / (TOTAL_LEVELS - 25)) * 0.28);
  const modElite = modifier === 'elite_guard' ? 0.28 : 0;

  const baseRockWarn = Math.max(0.34, 0.58 - t * 0.22);
  const baseRockRespawn = Math.max(3.2, 5.8 - t * 2.4);

  return {
    tierIndex: threat.index,
    tierLabel: threat.label,
    hpMult: rawHp * diff.enemyHp,
    dmgMult: rawDmg * diff.enemyDamage,
    speedMult: rawSpeed * (difficulty === 'master' ? 1.08 : difficulty === 'hard' ? 1.04 : 1.0),
    aggressionMult: rawAggro * (difficulty === 'master' ? 1.1 : difficulty === 'hard' ? 1.05 : 1.0),
    projectileSpeedMult: rawProjSpeed,
    detectRangeMult: rawDetect,
    hazardDmgMult: rawHazardDmg * (difficulty === 'master' ? 1.2 : difficulty === 'hard' ? 1.1 : 1.0),
    rockWarnTime: modifier === 'tempest_gauntlet' ? Math.max(0.3, baseRockWarn * 0.85) : baseRockWarn,
    rockRespawnDelay: modifier === 'tempest_gauntlet' ? Math.max(2.7, baseRockRespawn * 0.84) : baseRockRespawn,
    moverSpeedMult: 1 + (modifier === 'tempest_gauntlet' ? 0.18 : 0),
    eliteChance: Math.min(0.62, baseElite + diffEliteBonus + modElite),
    bossPhaseThreshold: idx <= 60 ? 0.45 : idx <= 140 ? 0.5 : 0.55,
    scoreMult: (1 + t * 1.35) * (1 + mod.scoreBonus),
    coinValue: modifier === 'treasure_vault' ? 15 : 10,
    stealthCritMult: modifier === 'stealth_watch' ? 2.5 : COMBAT.STEALTH_CRIT_MULT,
    deflectBonus: modifier === 'archer_ridge' ? 100 : 50,
  };
}

export const BACKDROP_URLS: Record<BiomeId, string> = {
  bamboo_forest: img_bg_bamboo_forest_1797574784153,
  japanese_village: img_bg_japanese_village_1797574782520,
  dark_mountain: img_bg_dark_mountain_1797574782933,
  underground_cave: img_bg_underground_cave_1797574785015,
  ninja_temple: img_bg_ninja_temple_1797574785861,
  samurai_castle: img_bg_samurai_castle_1797574786407,
};

export const BIOMES: Record<BiomeId, BiomePalette> = {
  bamboo_forest: {
    id: 'bamboo_forest',
    name: 'Bamboo Forest',
    subtitle: 'Misty moonlit grove of whispering stalks',
    backdropUrl: BACKDROP_URLS.bamboo_forest,
    skyTop: '#0b1c1f',
    skyMid: '#15383c',
    skyBottom: '#235354',
    moonColor: '#f3f1dc',
    moonGlow: 'rgba(220, 238, 224, 0.25)',
    dimColor: 'rgba(7, 17, 19, 0.44)',
    fogColor: 'rgba(130, 192, 182, 0.14)',
    hillFar: '#0d2629',
    hillNear: '#091b1e',
    groundTop: '#2e614e',
    groundBody: '#131d1b',
    groundAccent: '#1f332c',
    groundStroke: '#070c0b',
    waterSurface: 'rgba(78, 178, 174, 0.72)',
    waterDeep: 'rgba(12, 46, 54, 0.92)',
    weather: 'leaves',
    ambientTint: 'rgba(20, 48, 44, 0.08)',
  },
  japanese_village: {
    id: 'japanese_village',
    name: 'Japanese Village',
    subtitle: 'Lantern-lit rooftops at crimson dusk',
    backdropUrl: BACKDROP_URLS.japanese_village,
    skyTop: '#1b1a29',
    skyMid: '#4f2c33',
    skyBottom: '#9b4b38',
    moonColor: '#ffd99c',
    moonGlow: 'rgba(255, 190, 110, 0.28)',
    dimColor: 'rgba(18, 11, 14, 0.46)',
    fogColor: 'rgba(235, 152, 104, 0.13)',
    hillFar: '#261a24',
    hillNear: '#191218',
    groundTop: '#5b4338',
    groundBody: '#1b1514',
    groundAccent: '#2f2320',
    groundStroke: '#0a0707',
    waterSurface: 'rgba(116, 148, 168, 0.7)',
    waterDeep: 'rgba(24, 30, 44, 0.92)',
    weather: 'petals',
    ambientTint: 'rgba(70, 26, 18, 0.09)',
  },
  dark_mountain: {
    id: 'dark_mountain',
    name: 'Dark Mountain',
    subtitle: 'Storm-lashed cliffs above the clouds',
    backdropUrl: BACKDROP_URLS.dark_mountain,
    skyTop: '#0b1019',
    skyMid: '#1a2434',
    skyBottom: '#2d3b4e',
    moonColor: '#e2ebf5',
    moonGlow: 'rgba(180, 206, 236, 0.22)',
    dimColor: 'rgba(8, 12, 20, 0.48)',
    fogColor: 'rgba(148, 174, 202, 0.14)',
    hillFar: '#121a26',
    hillNear: '#0b1018',
    groundTop: '#475569',
    groundBody: '#141922',
    groundAccent: '#252e3d',
    groundStroke: '#070a0f',
    waterSurface: 'rgba(92, 134, 168, 0.72)',
    waterDeep: 'rgba(16, 28, 42, 0.94)',
    weather: 'rain',
    ambientTint: 'rgba(16, 28, 48, 0.1)',
  },
  underground_cave: {
    id: 'underground_cave',
    name: 'Underground Cave',
    subtitle: 'Ancient jade-lit tunnels beneath the peaks',
    backdropUrl: BACKDROP_URLS.underground_cave,
    skyTop: '#090b0f',
    skyMid: '#12181c',
    skyBottom: '#1a2629',
    moonColor: '#6ee7b7',
    moonGlow: 'rgba(110, 231, 183, 0.18)',
    dimColor: 'rgba(6, 9, 12, 0.48)',
    fogColor: 'rgba(82, 172, 154, 0.12)',
    hillFar: '#10161a',
    hillNear: '#0a0e11',
    groundTop: '#355052',
    groundBody: '#111518',
    groundAccent: '#1f282c',
    groundStroke: '#050708',
    waterSurface: 'rgba(64, 184, 162, 0.7)',
    waterDeep: 'rgba(10, 40, 40, 0.94)',
    weather: 'cave',
    ambientTint: 'rgba(10, 32, 30, 0.1)',
  },
  ninja_temple: {
    id: 'ninja_temple',
    name: 'Ancient Ninja Temple',
    subtitle: 'Sacred sanctuary guarded by the Iron Shogun',
    backdropUrl: BACKDROP_URLS.ninja_temple,
    skyTop: '#120f1c',
    skyMid: '#2a1d2e',
    skyBottom: '#5a3228',
    moonColor: '#f5b971',
    moonGlow: 'rgba(245, 168, 92, 0.28)',
    dimColor: 'rgba(14, 10, 14, 0.46)',
    fogColor: 'rgba(218, 152, 86, 0.12)',
    hillFar: '#1d1421',
    hillNear: '#130d16',
    groundTop: '#6c493b',
    groundBody: '#191418',
    groundAccent: '#2e2328',
    groundStroke: '#090709',
    waterSurface: 'rgba(164, 118, 88, 0.68)',
    waterDeep: 'rgba(34, 20, 22, 0.92)',
    weather: 'embers',
    ambientTint: 'rgba(54, 24, 14, 0.08)',
  },
  samurai_castle: {
    id: 'samurai_castle',
    name: 'Enemy Samurai Castle',
    subtitle: 'Blood-moon fortress of Lord Kageyama',
    backdropUrl: BACKDROP_URLS.samurai_castle,
    skyTop: '#11090d',
    skyMid: '#2e1118',
    skyBottom: '#521820',
    moonColor: '#ef4444',
    moonGlow: 'rgba(239, 68, 68, 0.3)',
    dimColor: 'rgba(12, 6, 9, 0.48)',
    fogColor: 'rgba(214, 72, 72, 0.12)',
    hillFar: '#1b0d12',
    hillNear: '#11080b',
    groundTop: '#4c3840',
    groundBody: '#151114',
    groundAccent: '#281e24',
    groundStroke: '#070507',
    waterSurface: 'rgba(168, 62, 72, 0.72)',
    waterDeep: 'rgba(36, 10, 16, 0.94)',
    weather: 'blood_rain',
    ambientTint: 'rgba(58, 10, 16, 0.1)',
  },
};

export const NINJA_SKINS: NinjaSkin[] = [
  {
    id: 'classic',
    name: 'Shadow Classic',
    description: 'Traditional obsidian shinobi garb with crimson scarf and amber eyes.',
    costCoins: 0,
    costDiamonds: 0,
    costShards: 0,
    suitColor: '#12151c',
    suitHighlight: '#272d3a',
    wrapColor: '#3a4152',
    scarfColor: '#dc2626',
    scarfShadow: '#8f1313',
    eyeColor: '#fde68a',
    eyeGlow: '#f59e0b',
    bladeColor: '#e2e8f0',
    slashColor: '#f87171',
    slashCore: '#ffffff',
    trimColor: '#991b1b',
  },
  {
    id: 'crimson_ronin',
    name: 'Crimson Ronin',
    description: 'Charcoal lacquer armor accented with vermilion wraps and ember steel.',
    costCoins: 250,
    costDiamonds: 0,
    costShards: 4,
    suitColor: '#1c1416',
    suitHighlight: '#382529',
    wrapColor: '#5c2b29',
    scarfColor: '#f97316',
    scarfShadow: '#9a3412',
    eyeColor: '#ffedd5',
    eyeGlow: '#fb923c',
    bladeColor: '#fed7aa',
    slashColor: '#fb923c',
    slashCore: '#fff7ed',
    trimColor: '#ea580c',
  },
  {
    id: 'moonlight_ghost',
    name: 'Moonlight Ghost',
    description: 'Midnight indigo silk woven with silver scarf tails and frost-white eyes.',
    costCoins: 500,
    costDiamonds: 0,
    costShards: 6,
    suitColor: '#111827',
    suitHighlight: '#26344f',
    wrapColor: '#475569',
    scarfColor: '#e2e8f0',
    scarfShadow: '#64748b',
    eyeColor: '#e0f2fe',
    eyeGlow: '#38bdf8',
    bladeColor: '#bae6fd',
    slashColor: '#7dd3fc',
    slashCore: '#ffffff',
    trimColor: '#94a3b8',
  },
  {
    id: 'jade_viper',
    name: 'Jade Viper',
    description: 'Deep pine shinobi weave paired with emerald cloth and jade gaze.',
    costCoins: 850,
    costDiamonds: 1,
    costShards: 9,
    suitColor: '#0e1a16',
    suitHighlight: '#1f3a30',
    wrapColor: '#2f5748',
    scarfColor: '#10b981',
    scarfShadow: '#047857',
    eyeColor: '#d1fae5',
    eyeGlow: '#34d399',
    bladeColor: '#a7f3d0',
    slashColor: '#34d399',
    slashCore: '#ecfdf5',
    trimColor: '#059669',
  },
  {
    id: 'sakura_phantom',
    name: 'Sakura Phantom',
    description: 'Dark plum dusk attire flowing with blossom-rose ribbons.',
    costCoins: 1200,
    costDiamonds: 2,
    costShards: 12,
    suitColor: '#1a121d',
    suitHighlight: '#36243d',
    wrapColor: '#573652',
    scarfColor: '#fb7185',
    scarfShadow: '#9f1239',
    eyeColor: '#ffe4e6',
    eyeGlow: '#fda4af',
    bladeColor: '#fecdd3',
    slashColor: '#fda4af',
    slashCore: '#fff1f2',
    trimColor: '#e11d48',
  },
  {
    id: 'golden_shogun',
    name: 'Golden Shogun',
    description: 'Pitch-black ceremonial stealth armor trimmed with imperial gold.',
    costCoins: 1800,
    costDiamonds: 4,
    costShards: 16,
    suitColor: '#101012',
    suitHighlight: '#2b2820',
    wrapColor: '#6e5722',
    scarfColor: '#f59e0b',
    scarfShadow: '#92400e',
    eyeColor: '#fef9c3',
    eyeGlow: '#facc15',
    bladeColor: '#fef08a',
    slashColor: '#facc15',
    slashCore: '#ffffff',
    trimColor: '#d97706',
  },
];

export const DEFAULT_UPGRADES: UpgradeLevels = {
  blade: 0,
  vitality: 0,
  chi: 0,
  agility: 0,
};

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'blade',
    name: 'Blade Mastery',
    description: 'Increases katana, shuriken, kunai, deflect, and Shadow Tempest damage.',
    maxLevel: 4,
    costs: [
      { coins: 150, diamonds: 0 },
      { coins: 350, diamonds: 0 },
      { coins: 700, diamonds: 0 },
      { coins: 1200, diamonds: 1 },
    ],
    formatValue: (lvl) => `${Math.round((1 + lvl * 0.2) * 100)}% Damage`,
  },
  {
    id: 'vitality',
    name: 'Iron Vitality',
    description: 'Raises maximum health by 20 per rank for tougher realms and bosses.',
    maxLevel: 4,
    costs: [
      { coins: 150, diamonds: 0 },
      { coins: 350, diamonds: 0 },
      { coins: 700, diamonds: 0 },
      { coins: 1200, diamonds: 1 },
    ],
    formatValue: (lvl) => `${100 + lvl * 20} Max HP`,
  },
  {
    id: 'chi',
    name: 'Shadow Focus',
    description: 'Boosts maximum energy and speeds up energy recovery.',
    maxLevel: 4,
    costs: [
      { coins: 150, diamonds: 0 },
      { coins: 350, diamonds: 0 },
      { coins: 700, diamonds: 0 },
      { coins: 1200, diamonds: 1 },
    ],
    formatValue: (lvl) => `${100 + lvl * 15} EN · ${(COMBAT.ENERGY_REGEN + lvl * 2.5).toFixed(1)}/s`,
  },
  {
    id: 'agility',
    name: 'Wind Step',
    description: 'Increases running speed and reduces dash cooldown.',
    maxLevel: 3,
    costs: [
      { coins: 200, diamonds: 0 },
      { coins: 500, diamonds: 0 },
      { coins: 1000, diamonds: 1 },
    ],
    formatValue: (lvl) => `+${lvl * 7}% Speed · ${(PHYSICS.DASH_COOLDOWN - lvl * 0.09).toFixed(2)}s Dash`,
  },
];

export interface ComputedUpgradeStats {
  damageMult: number;
  maxHp: number;
  maxEnergy: number;
  energyRegen: number;
  speedMult: number;
  dashCooldown: number;
}

export function getUpgradeStats(upgrades: UpgradeLevels): ComputedUpgradeStats {
  return {
    damageMult: 1 + upgrades.blade * 0.2,
    maxHp: 100 + upgrades.vitality * 20,
    maxEnergy: 100 + upgrades.chi * 15,
    energyRegen: COMBAT.ENERGY_REGEN + upgrades.chi * 2.5,
    speedMult: 1 + upgrades.agility * 0.07,
    dashCooldown: Math.max(0.35, PHYSICS.DASH_COOLDOWN - upgrades.agility * 0.09),
  };
}

export const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  freePlay: false,
  totalCoins: 0,
  totalDiamonds: 0,
  skinShards: 0,
  highScore: 0,
  bestLevelScores: {},
  bestLevelStars: {},
  upgrades: { ...DEFAULT_UPGRADES },
  unlockedSkins: ['classic'],
  equippedSkin: 'classic',
  difficulty: 'normal',
  musicEnabled: true,
  sfxEnabled: true,
  missions: createInitialMissionBoard(),
};

export const CONTROLS_LIST: { keys: string; action: string }[] = [
  { keys: 'A / D  or  Left / Right', action: 'Run left and right' },
  { keys: 'Space  (or W / Up)', action: 'Jump, double jump, wall jump' },
  { keys: 'Hold W / Up on Wall', action: 'Climb up vertical walls' },
  { keys: 'S / Down', action: 'Crouch, slide while running, hide in shadow' },
  { keys: 'S + Space', action: 'Drop through wooden bridges' },
  { keys: 'J  or  Left Click', action: 'Katana 3-hit combo (deflects arrows toward cursor)' },
  { keys: 'Right Click', action: 'Aim and throw shuriken or kunai toward cursor' },
  { keys: 'K', action: 'Throw shuriken or kunai straight ahead' },
  { keys: 'Q  or  Mouse Wheel', action: 'Switch between Shuriken and Kunai' },
  { keys: 'L', action: 'Throw smoke bomb (blinds enemies & hides)' },
  { keys: 'C', action: 'Toggle shadow stealth (2x strike damage)' },
  { keys: 'Shift', action: 'Dash forward through attacks' },
  { keys: 'F', action: 'Shuriken Fan (5-blade spread toward cursor)' },
  { keys: 'G', action: 'Shadow Blink (teleport slash through foes)' },
  { keys: 'V', action: 'Wind Guard (3s auto-deflect barrier & -60% dmg)' },
  { keys: 'H', action: 'Lotus Mend (restore health using chi energy)' },
  { keys: 'E', action: 'Shadow Tempest special attack' },
  { keys: 'R', action: 'Quick restart level (or retry checkpoint)' },
  { keys: 'Enter  or  Space', action: 'Continue or retry on stage screens' },
  { keys: 'Esc  or  P', action: 'Pause game' },
];

export function getSkinById(id: string): NinjaSkin {
  return NINJA_SKINS.find((s) => s.id === id) ?? NINJA_SKINS[0];
}

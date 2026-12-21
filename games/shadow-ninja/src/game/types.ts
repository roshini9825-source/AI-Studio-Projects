export type GameScreen =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER'
  | 'VICTORY';

export type MenuTab = 'HOME' | 'LEVELS' | 'BOUNTIES' | 'UPGRADES' | 'SKINS' | 'CONTROLS';

export type MissionEventType =
  | 'defeat_enemy'
  | 'defeat_stealth'
  | 'defeat_boss'
  | 'defeat_samurai'
  | 'defeat_archer'
  | 'defeat_ninja'
  | 'deflect'
  | 'collect_coin'
  | 'collect_diamond'
  | 'find_secret'
  | 'open_chest'
  | 'use_skill'
  | 'complete_stage'
  | 'flawless_stage';

export type MissionTier = 'daily' | 'bounty';
export type MissionRarity = 'standard' | 'rare' | 'legendary';
export type MissionSkillTag = 'fan' | 'blink' | 'guard' | 'heal' | 'smoke' | 'special';

export interface MissionItem {
  id: string;
  tier: MissionTier;
  title: string;
  description: string;
  event: MissionEventType;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardShards: number;
  claimed: boolean;
  rarity?: MissionRarity;
  skillTag?: MissionSkillTag;
}

export interface MissionBoardState {
  dailyDateKey: string;
  dailyMissions: MissionItem[];
  dailyBonusClaimed: boolean;
  bounties: MissionItem[];
  bountyRotation: number;
  completedTotal: number;
}

export type UpgradeId = 'blade' | 'vitality' | 'chi' | 'agility';

export interface UpgradeLevels {
  blade: number;
  vitality: number;
  chi: number;
  agility: number;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  maxLevel: number;
  costs: { coins: number; diamonds: number }[];
  formatValue: (level: number) => string;
}

export type Difficulty = 'normal' | 'hard' | 'master';

export type LevelModifierId =
  | 'none'
  | 'stealth_watch'
  | 'tempest_gauntlet'
  | 'elite_guard'
  | 'archer_ridge'
  | 'treasure_vault';

export interface LevelModifierInfo {
  id: LevelModifierId;
  label: string;
  shortDesc: string;
  scoreBonus: number; // e.g. 0.2 means +20%
  accent: 'slate' | 'emerald' | 'sky' | 'red' | 'amber';
}

export interface LevelScaling {
  tierIndex: number; // 1..5
  tierLabel: string;
  hpMult: number;
  dmgMult: number;
  speedMult: number;
  aggressionMult: number;
  projectileSpeedMult: number;
  detectRangeMult: number;
  hazardDmgMult: number;
  rockWarnTime: number;
  rockRespawnDelay: number;
  moverSpeedMult: number;
  eliteChance: number;
  bossPhaseThreshold: number;
  scoreMult: number;
  coinValue: number;
  stealthCritMult: number;
  deflectBonus: number;
}

export type BiomeId =
  | 'bamboo_forest'
  | 'japanese_village'
  | 'dark_mountain'
  | 'underground_cave'
  | 'ninja_temple'
  | 'samurai_castle';

export type ThrowWeapon = 'shuriken' | 'kunai';

export interface NinjaSkin {
  id: string;
  name: string;
  description: string;
  costCoins: number;
  costDiamonds: number;
  costShards: number;
  suitColor: string;
  suitHighlight: string;
  wrapColor: string;
  scarfColor: string;
  scarfShadow: string;
  eyeColor: string;
  eyeGlow: string;
  bladeColor: string;
  slashColor: string;
  slashCore: string;
  trimColor: string;
}

export interface SaveData {
  unlockedLevel: number;
  freePlay: boolean;
  totalCoins: number;
  totalDiamonds: number;
  skinShards: number;
  highScore: number;
  bestLevelScores: Record<number, number>;
  bestLevelStars: Record<number, number>;
  upgrades: UpgradeLevels;
  unlockedSkins: string[];
  equippedSkin: string;
  difficulty: Difficulty;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  missions: MissionBoardState;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformKind = 'solid' | 'bridge' | 'wall';

export interface Platform extends Rect {
  kind: PlatformKind;
  style?: 'earth' | 'stone' | 'wood' | 'roof' | 'moss' | 'castle' | 'bamboo';
}

export interface MovingPlatform extends Rect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  phase: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
}

export interface Spike extends Rect {
  dir: 'up' | 'down' | 'left' | 'right';
}

export type WaterZone = Rect;

export interface FallingRock {
  id: number;
  x: number;
  y: number;
  originX: number;
  originY: number;
  w: number;
  h: number;
  vy: number;
  state: 'idle' | 'shaking' | 'falling' | 'broken';
  timer: number;
  triggerRangeX: number;
  respawnDelay: number;
}

export interface SecretWall extends Rect {
  id: number;
  revealed: boolean;
  opacity: number;
  counted: boolean;
}

export type StealthZone = Rect;

export interface Checkpoint {
  id: number;
  x: number;
  y: number;
  activated: boolean;
}

export interface TreasureChest {
  id: number;
  x: number;
  y: number;
  opened: boolean;
  coins: number;
  diamonds: number;
  isSecret?: boolean;
}

export type CollectibleKind = 'coin' | 'diamond' | 'health' | 'energy';

export interface Collectible {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseY: number;
  phase: number;
  collected: boolean;
  dynamic?: boolean;
  life?: number;
}

export type PropKind =
  | 'lantern'
  | 'torii'
  | 'banner'
  | 'brazier'
  | 'pine'
  | 'sakura'
  | 'rock'
  | 'bamboo_cluster'
  | 'crystal'
  | 'pillar'
  | 'sign_arrow'
  | 'pagoda_prop';

export interface WorldProp {
  kind: PropKind;
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
}

export type EnemyKind =
  | 'samurai'
  | 'archer'
  | 'ninja'
  | 'bat'
  | 'boss_samurai'
  | 'boss_ninja';

export type EnemyAIState =
  | 'patrol'
  | 'chase'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'hurt'
  | 'stealth'
  | 'charge'
  | 'leap'
  | 'dead';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name?: string;
  isBoss: boolean;
  isElite?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  patrolMinX: number;
  patrolMaxX: number;
  homeY: number;
  state: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  animTime: number;
  grounded: boolean;
  alpha: number;
  alerted: boolean;
  confusedTimer: number;
  phase: 1 | 2;
  attackPattern: number;
  didDealDamage: boolean;
  deathTimer: number;
  scoreValue: number;
  coinDrop: number;
}

export type ProjectileKind =
  | 'shuriken'
  | 'kunai'
  | 'arrow'
  | 'enemy_shuriken'
  | 'smoke_bomb'
  | 'shockwave'
  | 'shadow_wave';

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  piercing: boolean;
  hitIds: Set<number>;
  gravity: number;
  color?: string;
}

export interface SmokeCloud {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface SlashArc {
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  comboStep: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  isSpecial?: boolean;
  isEnemy?: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
  color: string;
  crouching: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  shape: 'circle' | 'spark' | 'leaf' | 'petal' | 'ring' | 'square';
  rotation: number;
  rotSpeed: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export type PlayerAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'wall_slide'
  | 'wall_climb'
  | 'crouch'
  | 'slide'
  | 'attack'
  | 'throw'
  | 'dash'
  | 'hurt'
  | 'dead';

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  grounded: boolean;
  onBridge: boolean;
  onWall: -1 | 0 | 1;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsLeft: number;
  crouching: boolean;
  sliding: boolean;
  slideTimer: number;
  slideCooldown: number;
  dashing: boolean;
  dashTimer: number;
  dashCooldown: number;
  attackTimer: number;
  attackCooldown: number;
  attackBufferTimer: number;
  attackCombo: number;
  activeComboStep: number;
  comboResetTimer: number;
  attackHitIds: Set<number>;
  throwTimer: number;
  throwCooldown: number;
  smokeCooldown: number;
  specialCooldown: number;
  fanCooldown: number;
  blinkCooldown: number;
  guardCooldown: number;
  guardTimer: number;
  healCooldown: number;
  stealthActive: boolean;
  inStealthZone: boolean;
  inSmoke: boolean;
  stealthAlpha: number;
  invulnTimer: number;
  hurtTimer: number;
  hitFlash: number;
  dropThroughTimer: number;
  weapon: ThrowWeapon;
  animState: PlayerAnimState;
  animTime: number;
  dead: boolean;
  deathTimer: number;
  safeX: number;
  safeY: number;
  spawnX: number;
  spawnY: number;
  scarf: ScarfNode[];
  stepTimer: number;
  wallJumpLockTimer: number;
}

export interface BiomePalette {
  id: BiomeId;
  name: string;
  subtitle: string;
  backdropUrl: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  moonColor: string;
  moonGlow: string;
  dimColor: string;
  fogColor: string;
  hillFar: string;
  hillNear: string;
  groundTop: string;
  groundBody: string;
  groundAccent: string;
  groundStroke: string;
  waterSurface: string;
  waterDeep: string;
  weather: 'leaves' | 'petals' | 'rain' | 'cave' | 'embers' | 'blood_rain';
  ambientTint: string;
}

export interface RealmInfo {
  index: number;
  name: string;
  shortName: string;
  biome: BiomeId;
  description: string;
  backdropUrl: string;
  startLevel: number;
  endLevel: number;
}

export interface LevelMeta {
  index: number;
  realmIndex: number;
  realmName: string;
  stageInRealm: number;
  name: string;
  biome: BiomeId;
  description: string;
  backdropUrl: string;
  hasBoss: boolean;
  bossName?: string;
  bossKind?: 'boss_samurai' | 'boss_ninja';
  modifier: LevelModifierId;
  threatTier: number;
  threatLabel: string;
  atmosphereTint: string;
}

export interface LevelData {
  meta: LevelMeta;
  width: number;
  height: number;
  spawn: { x: number; y: number };
  exit: { x: number; y: number; w: number; h: number };
  platforms: Platform[];
  movingPlatforms: MovingPlatform[];
  spikes: Spike[];
  water: WaterZone[];
  fallingRocks: FallingRock[];
  secretWalls: SecretWall[];
  stealthZones: StealthZone[];
  checkpoints: Checkpoint[];
  chests: TreasureChest[];
  collectibles: Collectible[];
  props: WorldProp[];
  enemies: Enemy[];
  bossArena?: {
    triggerX: number;
    leftWallX: number;
    rightWallX: number;
    bossName: string;
  };
  hints?: { x: number; y: number; text: string }[];
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  jumpPressed: boolean;
  upPressed: boolean;
  downPressed: boolean;
  attackPressed: boolean;
  throwPressed: boolean;
  dashPressed: boolean;
  specialPressed: boolean;
  smokePressed: boolean;
  stealthPressed: boolean;
  switchWeaponPressed: boolean;
  fanPressed: boolean;
  blinkPressed: boolean;
  guardPressed: boolean;
  healPressed: boolean;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
}

export interface LevelSummary {
  levelIndex: number;
  levelName: string;
  score: number;
  totalScore: number;
  coinsEarned: number;
  diamondsEarned: number;
  enemiesDefeated: number;
  totalEnemies: number;
  secretsFound: number;
  totalSecrets: number;
  timeSeconds: number;
  isNewBest: boolean;
  stars: number;
  starHint: string;
  modifierLabel: string | null;
  modifierBonusPct: number;
}

export interface HudSnapshot {
  screen: GameScreen;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  coins: number;
  diamonds: number;
  score: number;
  combo: number;
  comboMult: number;
  levelIndex: number;
  levelName: string;
  realmName: string;
  threatLabel: string;
  modifierLabel: string | null;
  modifierAccent: LevelModifierInfo['accent'];
  progress: number; // 0..1
  checkpointsProgress: { pos: number; active: boolean }[];
  bossProgress: number | null;
  weapon: ThrowWeapon;
  stealth: boolean;
  smokeReady: number; // 0..1
  specialReady: number; // 0..1
  dashReady: number; // 0..1
  fanReady: number; // 0..1
  blinkReady: number; // 0..1
  guardReady: number; // 0..1
  guardActiveTimer: number; // seconds remaining
  healReady: number; // 0..1
  secretsFound: number;
  totalSecrets: number;
  enemiesDefeated: number;
  totalEnemies: number;
  boss: BossHudInfo | null;
  toast: string | null;
  levelSummary: LevelSummary | null;
  musicEnabled: boolean;
  sfxEnabled: boolean;
}

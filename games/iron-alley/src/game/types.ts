export type GameMode = 'cpu' | 'local';
export type Difficulty = 'easy' | 'normal' | 'hard';

export type GamePhase =
  | 'TITLE_MENU'
  | 'ROUND_INTRO'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_OVER'
  | 'MATCH_OVER';

export type FighterId = 'kenji' | 'vera' | 'malik' | 'sora';
export type StageId = 'overpass' | 'dockyard';

export type FighterAction =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'crouch'
  | 'jump'
  | 'dash_fwd'
  | 'dash_back'
  | 'block_high'
  | 'block_low'
  | 'hitstun'
  | 'blockstun'
  | 'knockdown'
  | 'wakeup'
  | 'ko'
  | 'victory'
  | 'light'
  | 'heavy'
  | 'crouch_light'
  | 'crouch_heavy'
  | 'air_light'
  | 'air_heavy'
  | 'special'
  | 'super';

export type AttackMoveId =
  | 'light'
  | 'heavy'
  | 'crouch_light'
  | 'crouch_heavy'
  | 'air_light'
  | 'air_heavy'
  | 'special'
  | 'super';

export type AttackHeight = 'high' | 'mid' | 'low';

export interface HitboxSpec {
  offsetX: number;
  offsetY: number;
  w: number;
  h: number;
}

export interface MoveSpec {
  id: AttackMoveId;
  name: string;
  startup: number;   // seconds
  active: number;    // seconds
  recovery: number;  // seconds
  damage: number;
  chipDamage: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  knockbackX: number;
  knockbackY: number;
  guardDamage: number;
  meterGain: number;
  height: AttackHeight;
  hitbox: HitboxSpec;
  lungeX?: number;
  lungeY?: number;
  launches?: boolean;
  sweeps?: boolean;
  multiHits?: number;
  multiHitInterval?: number;
  spawnsProjectile?: boolean;
  superFreeze?: boolean;
  invincibleStartup?: boolean;
  cancelsInto?: AttackMoveId[];
}

export interface FighterPalette {
  skin: string;
  skinShadow: string;
  hair: string;
  primary: string;
  primaryShade: string;
  secondary: string;
  pants: string;
  pantsShade: string;
  shoes: string;
  wrap: string;
  accent: string;
  fxPrimary: string;
  fxGlow: string;
  fxCore: string;
}

export interface FighterConfig {
  id: FighterId;
  name: string;
  archetype: string;
  portraitUrl: string;
  maxHp: number;
  walkFwdSpeed: number;
  walkBackSpeed: number;
  dashSpeed: number;
  jumpVelocity: number;
  height: number;
  bodyWidth: number;
  bulk: number; // visual scale factor for shoulders/arms
  palette: FighterPalette;
  specialName: string;
  superName: string;
  specialType: 'projectile' | 'lunge' | 'quake' | 'slash';
  superType: 'rising_dragon' | 'tempest_flurry' | 'breaker_meteor' | 'phantom_gale';
  stats: {
    power: number;
    speed: number;
    range: number;
  };
  moves: Record<AttackMoveId, MoveSpec>;
}

export interface StageConfig {
  id: StageId;
  name: string;
  subtitle: string;
  backgroundUrl: string;
  groundY: number;
  weather: 'embers_steam' | 'rain';
  ambientTint: string;
  floorReflectionTint: string;
  accentColor: string;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  light: boolean;
  heavy: boolean;
  special: boolean;
  super: boolean;
  lightJust: boolean;
  heavyJust: boolean;
  specialJust: boolean;
  superJust: boolean;
  upJust: boolean;
  dashFwdJust: boolean;
  dashBackJust: boolean;
}

export interface ClothNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface FighterState {
  slot: 0 | 1;
  config: FighterConfig;
  x: number;
  y: number; // 0 = on ground, negative = airborne height upward
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  displayHp: number; // trailing delayed-damage bar
  fury: number; // 0..100
  guard: number; // 0..100
  guardBrokenTimer: number;
  action: FighterAction;
  actionTime: number;
  moveId: AttackMoveId | null;
  moveHasHit: boolean;
  moveHitsCount: number;
  nextMultiHitAt: number;
  hitstunDuration: number;
  blockstunDuration: number;
  invulnTimer: number;
  flashTimer: number;
  hitTintColor: string;
  specialCooldown: number;
  comboCount: number;
  comboTimer: number;
  maxComboMatch: number;
  damageDealtMatch: number;
  roundsWon: number;
  walkCycle: number;
  breathCycle: number;
  scaleX: number;
  scaleY: number;
  lastTapDir: -1 | 0 | 1;
  lastTapTimer: number;
  cloth: ClothNode[];
  cloth2: ClothNode[];
  hasSpawnedProjectile: boolean;
  pendingSuperBurst: boolean;
  knockdownTimer: number;
  bounceDone: boolean;
  stepSoundTimer: number;
  inputBuffer: { move: AttackMoveId; expiresAt: number } | null;
  lastDamageWasCounter: boolean;
}

export interface Projectile {
  id: number;
  ownerSlot: 0 | 1;
  kind: 'flame_wave' | 'quake_wave' | 'jade_crescent';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  chipDamage: number;
  hitstun: number;
  blockstun: number;
  knockbackX: number;
  knockbackY: number;
  life: number;
  maxLife: number;
  color: string;
  glow: string;
  core: string;
  hasHit: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  gravity: number;
  drag: number;
  kind: 'spark' | 'dust' | 'ember' | 'ring' | 'debris' | 'steam' | 'slash_shard' | 'rain_splash';
  angle?: number;
  spin?: number;
  length?: number;
  grow?: number;
}

export interface SlashArc {
  x: number;
  y: number;
  facing: 1 | -1;
  radiusX: number;
  radiusY: number;
  startAngle: number;
  endAngle: number;
  life: number;
  maxLife: number;
  color: string;
  core: string;
  thickness: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  action: FighterAction;
  actionTime: number;
  moveId: AttackMoveId | null;
  bulk: number;
  height: number;
  color: string;
  life: number;
  maxLife: number;
  scaleX: number;
  scaleY: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface AmbientDrop {
  x: number;
  y: number;
  speed: number;
  length: number;
  alpha: number;
  size: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  difficulty: Difficulty;
  roundNumber: number;
  timer: number;
  bannerText: string;
  bannerSubtext: string;
  bannerTone: 'amber' | 'crimson' | 'emerald' | 'neutral';
  winnerSlot: 0 | 1 | 'draw' | null;
  superFlashActive: boolean;
  superFlashColor: string;
  muted: boolean;
  fighters: [
    {
      id: FighterId;
      name: string;
      portraitUrl: string;
      hp: number;
      maxHp: number;
      displayHp: number;
      fury: number;
      guard: number;
      guardBroken: boolean;
      roundsWon: number;
      combo: number;
      maxCombo: number;
      damageDealt: number;
      accent: string;
      fxColor: string;
      specialName: string;
      superName: string;
    },
    {
      id: FighterId;
      name: string;
      portraitUrl: string;
      hp: number;
      maxHp: number;
      displayHp: number;
      fury: number;
      guard: number;
      guardBroken: boolean;
      roundsWon: number;
      combo: number;
      maxCombo: number;
      damageDealt: number;
      accent: string;
      fxColor: string;
      specialName: string;
      superName: string;
    }
  ];
}

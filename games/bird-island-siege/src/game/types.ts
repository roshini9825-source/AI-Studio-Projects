export type GameState =
  | 'TITLE_MENU'
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export type BirdType =
  | 'red'
  | 'chuck'
  | 'bomb'
  | 'matilda'
  | 'blues'
  | 'terence'
  | 'hal'
  | 'bubbles'
  | 'stella'
  | 'silver'
  | 'mighty';

export type PigType = 'minion' | 'helmet' | 'corporal' | 'king';

export type MaterialType =
  | 'wood'
  | 'ice'
  | 'stone'
  | 'tnt'
  | 'boulder'
  | 'egg'
  | 'steel'
  | 'bumper'
  | 'balloon'
  | 'spike'
  | 'windmill'
  | 'magma';

export type LevelTheme = 'beach' | 'jungle' | 'castle';

export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

export interface BirdMetadata {
  type: BirdType;
  name: string;
  title: string;
  abilityName: string;
  abilityHint: string;
  color: string;
  radius: number;
  density: number;
}

export const BIRD_CATALOG: Record<BirdType, BirdMetadata> = {
  red: {
    type: 'red',
    name: 'Red',
    title: 'Flock Leader',
    abilityName: 'Battle Cry',
    abilityHint: 'Tap mid-air for a sonic shockwave push',
    color: '#DC2626',
    radius: 21,
    density: 0.0046,
  },
  chuck: {
    type: 'chuck',
    name: 'Chuck',
    title: 'Speedster',
    abilityName: 'Turbo Dash',
    abilityHint: 'Tap mid-air to rocket forward through wood',
    color: '#FACC15',
    radius: 20,
    density: 0.004,
  },
  bomb: {
    type: 'bomb',
    name: 'Bomb',
    title: 'Demolitionist',
    abilityName: 'Blast Wave',
    abilityHint: 'Tap mid-air or after impact to detonate',
    color: '#1E293B',
    radius: 25,
    density: 0.0062,
  },
  matilda: {
    type: 'matilda',
    name: 'Matilda',
    title: 'Zen Bomber',
    abilityName: 'Egg Drop',
    abilityHint: 'Tap mid-air to drop an explosive egg bomb',
    color: '#F8FAFC',
    radius: 24,
    density: 0.0048,
  },
  blues: {
    type: 'blues',
    name: 'The Blues',
    title: 'Triple Trouble',
    abilityName: 'Triple Split',
    abilityHint: 'Tap mid-air to split into 3 glass-shattering birds',
    color: '#38BDF8',
    radius: 15,
    density: 0.0034,
  },
  terence: {
    type: 'terence',
    name: 'Terence',
    title: 'Heavy Tank',
    abilityName: 'Crushing Mass',
    abilityHint: 'Unstoppable weight that smashes through stone',
    color: '#991B1B',
    radius: 32,
    density: 0.011,
  },
  hal: {
    type: 'hal',
    name: 'Hal',
    title: 'Boomerang Toucan',
    abilityName: 'Boomerang Spin',
    abilityHint: 'Tap mid-air to spin backward behind front shields',
    color: '#16A34A',
    radius: 21,
    density: 0.0044,
  },
  bubbles: {
    type: 'bubbles',
    name: 'Bubbles',
    title: 'Balloon Bird',
    abilityName: 'Mega Inflate',
    abilityHint: 'Tap mid-air or after impact to swell 3x and push towers',
    color: '#F97316',
    radius: 16,
    density: 0.0038,
  },
  stella: {
    type: 'stella',
    name: 'Stella',
    title: 'Bubble Galah',
    abilityName: 'Bubble Lift',
    abilityHint: 'Tap mid-air to lift nearby blocks and pigs in bubbles',
    color: '#EC4899',
    radius: 19,
    density: 0.004,
  },
  silver: {
    type: 'silver',
    name: 'Silver',
    title: 'Loop Falcon',
    abilityName: 'Loop Slam',
    abilityHint: 'Tap mid-air to loop and slam straight down through roofs',
    color: '#94A3B8',
    radius: 20,
    density: 0.0047,
  },
  mighty: {
    type: 'mighty',
    name: 'Mighty Eagle',
    title: 'Island Legend',
    abilityName: 'Eagle Quake',
    abilityHint: 'Tap mid-air to dive-bomb with a massive shockwave',
    color: '#78350F',
    radius: 29,
    density: 0.009,
  },
};

export interface BlockDef {
  x: number; // offset from fortress anchor (e.g. 950..1650)
  y: number; // center Y above ground (ground is at WORLD_GROUND_Y = 640)
  w: number;
  h: number;
  material: MaterialType;
  angle?: number;
  shape?: 'rect' | 'circle';
}

export interface PigDef {
  x: number;
  y: number;
  type: PigType;
}

export interface LevelDef {
  id: number;
  chapter: string;
  name: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  theme: LevelTheme;
  birds: BirdType[];
  blocks: BlockDef[];
  pigs: PigDef[];
  starThresholds: [number, number, number];
}

export interface LevelSaveData {
  unlocked: boolean;
  stars: number;
  highScore: number;
}

export type CampaignProgress = Record<number, LevelSaveData>;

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
  rotation: number;
  vRot: number;
  kind: 'feather' | 'wood' | 'ice' | 'stone' | 'smoke' | 'spark' | 'ring';
}

export interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

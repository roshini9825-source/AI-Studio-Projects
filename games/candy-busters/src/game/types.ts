export type CandyColor = 'berry' | 'citrus' | 'mint' | 'blueberry' | 'plum';

export type BusterType = 'none' | 'rocket-h' | 'rocket-v' | 'bomb' | 'star';

export type BoosterType = 'hammer' | 'row-blast' | 'color-pop' | 'shuffle';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';

export interface CandyPiece {
  id: number;
  color: CandyColor;
  buster: BusterType;
  dropDistance: number;
  justForged?: boolean;
}

export interface Cell {
  row: number;
  col: number;
  candy: CandyPiece | null;
  sugarGlass: number; // 0 = none, 1 = thin frost, 2 = thick double frost
  crate: number; // 0 = none, 1 = wafer crate, 2 = double crate, 3 = triple cocoa block
  locked: boolean; // ribbon sugar cage over candy: cannot tap/fall until broken
  jam: boolean; // spreading blackberry jam puddle under candy
}

export type GoalKind = 'color' | 'sugarGlass' | 'crate' | 'lock' | 'jam' | 'score';

export interface GoalDef {
  id: string;
  kind: GoalKind;
  color?: CandyColor;
  target: number;
  label: string;
}

export interface GoalProgress extends GoalDef {
  current: number;
}

export interface LevelConfig {
  id: number;
  chapter: number;
  chapterName: string;
  name: string;
  rows: number;
  cols: number;
  colors: CandyColor[];
  moves: number;
  starScores: [number, number, number];
  goals: GoalDef[];
  sugarGlassMap?: { row: number; col: number; level: number }[];
  crateMap?: { row: number; col: number; hp: number }[];
  lockedMap?: { row: number; col: number }[];
  jamMap?: { row: number; col: number }[];
  boosters: Record<BoosterType, number>;
}

export interface BurstEvent {
  clearedCells: { row: number; col: number; color: CandyColor; wasBuster: BusterType }[];
  damagedCrates: { row: number; col: number; remainingHp: number }[];
  damagedGlass: { row: number; col: number; remainingLevel: number }[];
  unlockedCells: { row: number; col: number }[];
  clearedJam: { row: number; col: number }[];
  forgedBuster: { row: number; col: number; color: CandyColor; buster: BusterType } | null;
  beams: {
    orientation: 'h' | 'v';
    index: number;
    color: string;
    thickness: number;
  }[];
  explosions: {
    row: number;
    col: number;
    radius: number;
    color: string;
  }[];
  lightningArcs: {
    fromRow: number;
    fromCol: number;
    toRow: number;
    toCol: number;
    color: string;
  }[];
  scoreGained: number;
  clusterSize: number;
  comboLabel: string | null;
  usedBuster: boolean;
  shakeLevel: 'none' | 'sm' | 'lg';
}

export interface MilestoneReward {
  levelId: number;
  title: string;
  isGrand: boolean;
  coins: number;
  boosters: Partial<Record<BoosterType, number>>;
  badge?: string;
}

export interface LevelRecord {
  stars: number;
  bestScore: number;
}

export interface SavedProgress {
  unlockedLevel: number;
  records: Record<number, LevelRecord>;
  coins: number;
  stash: Record<BoosterType, number>;
  claimedRewards: number[];
  badges: string[];
  muted: boolean;
}

export const CANDY_PALETTE: Record<
  CandyColor,
  { name: string; primary: string; dark: string; light: string; particle: string }
> = {
  berry: {
    name: 'Berry',
    primary: '#E11D48',
    dark: '#9F1239',
    light: '#FB7185',
    particle: '#F43F5E',
  },
  citrus: {
    name: 'Citrus',
    primary: '#F59E0B',
    dark: '#B45309',
    light: '#FCD34D',
    particle: '#FBBF24',
  },
  mint: {
    name: 'Mint',
    primary: '#10B981',
    dark: '#047857',
    light: '#6EE7B7',
    particle: '#34D399',
  },
  blueberry: {
    name: 'Blueberry',
    primary: '#2563EB',
    dark: '#1E40AF',
    light: '#93C5FD',
    particle: '#3B82F6',
  },
  plum: {
    name: 'Plum',
    primary: '#8B5CF6',
    dark: '#5B21B6',
    light: '#C4B5FD',
    particle: '#A78BFA',
  },
};

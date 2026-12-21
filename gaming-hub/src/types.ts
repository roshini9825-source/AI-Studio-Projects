export type Control = 'keyboard' | 'mouse' | 'touch' | 'gamepad';

export interface GameManifest {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  entry: string;
  thumbnail: string;
  icon?: string;
  accent: string;
  players: string;
  controls: Control[];
  hasScore: boolean;
  sizeBytes?: number;
  builtin?: boolean;
  /** Base URL (relative) the game files are served from, e.g. "games/bird-island-siege/" */
  baseUrl?: string;
  disabled?: boolean;
}

export interface Profile {
  id: string;            // 'guest' or Firebase uid
  displayName: string;
  avatar: string;        // key into avatar set
  xp: number;
  level: number;
  totalPlayMs: number;
  achievements: string[];
  favourites: string[];
  updatedAt: number;
}

export interface PlaySession {
  id: string;            // `${profileId}:${startedAt}:${gameId}` (deterministic => no duplicates)
  profileId: string;
  gameId: string;
  startedAt: number;
  durationMs: number;
}

export interface ScoreRecord {
  id: string;            // `${profileId}:${gameId}`
  profileId: string;
  gameId: string;
  score: number;
  updatedAt: number;
  synced: boolean;
}

export interface SaveRecord {
  id: string;            // gameId
  gameId: string;
  payload: Record<string, string>; // game's own localStorage keys (un-prefixed)
  updatedAt: number;
  deviceId: string;
  syncedAt: number;      // last successful cloud sync (0 = never)
  dirty: boolean;
}

export interface Settings {
  volume: number;        // 0..1 master volume applied to every game
  muted: boolean;
  language: string;
  reducedMotion: boolean;
  autoFullscreen: boolean;
  lockLandscape: boolean;
  theme: 'fun' | 'night';
  developerMode: boolean;
  touchControlsHint: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.8, muted: false, language: 'en', reducedMotion: false,
  autoFullscreen: false, lockLandscape: true, theme: 'fun', developerMode: false, touchControlsHint: true,
};

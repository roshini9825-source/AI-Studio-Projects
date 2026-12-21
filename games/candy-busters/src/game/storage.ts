import type { SavedProgress } from './types';

const STORAGE_KEY = 'candy_busters_progress_v1';

const DEFAULT_PROGRESS: SavedProgress = {
  unlockedLevel: 1,
  records: {},
  coins: 0,
  stash: { hammer: 0, 'row-blast': 0, 'color-pop': 0, shuffle: 0 },
  claimedRewards: [],
  badges: [],
  muted: false,
};

export function loadProgress(): SavedProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      unlockedLevel: typeof parsed.unlockedLevel === 'number' ? Math.max(1, Math.min(200, parsed.unlockedLevel)) : 1,
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      coins: typeof parsed.coins === 'number' ? Math.max(0, parsed.coins) : 0,
      stash: {
        hammer: Math.max(0, parsed.stash?.hammer ?? 0),
        'row-blast': Math.max(0, parsed.stash?.['row-blast'] ?? 0),
        'color-pop': Math.max(0, parsed.stash?.['color-pop'] ?? 0),
        shuffle: Math.max(0, parsed.stash?.shuffle ?? 0),
      },
      claimedRewards: Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: SavedProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

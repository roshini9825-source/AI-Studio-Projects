import { DEFAULT_SAVE, DEFAULT_UPGRADES, TOTAL_LEVELS, UPGRADE_DEFS } from './constants';
import { createInitialMissionBoard, ensureMissionBoard } from './missions';
import type { SaveData, UpgradeLevels } from './types';

const STORAGE_KEY = 'shadow_ninja_save_v1';

function createFreshSave(): SaveData {
  return {
    ...DEFAULT_SAVE,
    bestLevelScores: {},
    bestLevelStars: {},
    upgrades: { ...DEFAULT_UPGRADES },
    unlockedSkins: ['classic'],
    missions: createInitialMissionBoard(),
  };
}

function parseUpgrades(raw: unknown): UpgradeLevels {
  const out: UpgradeLevels = { ...DEFAULT_UPGRADES };
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const def of UPGRADE_DEFS) {
    const v = obj[def.id];
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(v)));
    }
  }
  return out;
}

function parseStars(raw: unknown): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const idx = Number(k);
    if (Number.isInteger(idx) && idx >= 1 && idx <= TOTAL_LEVELS && typeof v === 'number' && Number.isFinite(v)) {
      out[idx] = Math.max(1, Math.min(3, Math.floor(v)));
    }
  }
  return out;
}

export function loadSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createFreshSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlockedLevel:
        typeof parsed.unlockedLevel === 'number' && parsed.unlockedLevel >= 1 && parsed.unlockedLevel <= TOTAL_LEVELS
          ? Math.floor(parsed.unlockedLevel)
          : typeof parsed.unlockedLevel === 'number' && parsed.unlockedLevel > TOTAL_LEVELS
          ? TOTAL_LEVELS
          : 1,
      freePlay: Boolean(parsed.freePlay),
      totalCoins: typeof parsed.totalCoins === 'number' && parsed.totalCoins >= 0 ? Math.floor(parsed.totalCoins) : 0,
      totalDiamonds:
        typeof parsed.totalDiamonds === 'number' && parsed.totalDiamonds >= 0 ? Math.floor(parsed.totalDiamonds) : 0,
      skinShards:
        typeof parsed.skinShards === 'number' && parsed.skinShards >= 0 ? Math.floor(parsed.skinShards) : 0,
      highScore: typeof parsed.highScore === 'number' && parsed.highScore >= 0 ? Math.floor(parsed.highScore) : 0,
      bestLevelScores:
        parsed.bestLevelScores && typeof parsed.bestLevelScores === 'object' ? { ...parsed.bestLevelScores } : {},
      bestLevelStars: parseStars(parsed.bestLevelStars),
      upgrades: parseUpgrades(parsed.upgrades),
      unlockedSkins:
        Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0
          ? Array.from(new Set(['classic', ...parsed.unlockedSkins.filter((s) => typeof s === 'string')]))
          : ['classic'],
      equippedSkin: typeof parsed.equippedSkin === 'string' ? parsed.equippedSkin : 'classic',
      difficulty:
        parsed.difficulty === 'normal' || parsed.difficulty === 'hard' || parsed.difficulty === 'master'
          ? parsed.difficulty
          : 'normal',
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : true,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      missions: ensureMissionBoard(parsed.missions),
    };
  } catch {
    return createFreshSave();
  }
}

export function persistSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode errors gracefully.
  }
}

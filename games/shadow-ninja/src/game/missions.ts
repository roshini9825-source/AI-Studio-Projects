import type {
  MissionBoardState,
  MissionEventType,
  MissionItem,
  MissionRarity,
  MissionSkillTag,
  SaveData,
} from './types';

export const DAILY_MISSION_COUNT = 3;
export const ACTIVE_BOUNTY_COUNT = 4;
export const DAILY_BONUS_COINS = 220;
export const DAILY_BONUS_SHARDS = 3;
export const BOUNTY_REFRESH_COST = 75;

interface MissionTemplate {
  key: string;
  title: string;
  description: string;
  event: MissionEventType;
  target: number;
  rewardCoins: number;
  rewardShards: number;
  rarity?: MissionRarity;
  skillTag?: MissionSkillTag;
}

const DAILY_POOL: MissionTemplate[] = [
  {
    key: 'daily_slay_10',
    title: 'Night Patrol',
    description: 'Defeat 10 enemies across any stage.',
    event: 'defeat_enemy',
    target: 10,
    rewardCoins: 140,
    rewardShards: 1,
  },
  {
    key: 'daily_stealth_3',
    title: 'Silent Blade',
    description: 'Eliminate 3 foes with shadow stealth strikes.',
    event: 'defeat_stealth',
    target: 3,
    rewardCoins: 165,
    rewardShards: 2,
  },
  {
    key: 'daily_deflect_4',
    title: 'Steel Reflection',
    description: 'Deflect 4 arrows or shurikens with katana or Wind Guard.',
    event: 'deflect',
    target: 4,
    rewardCoins: 160,
    rewardShards: 2,
  },
  {
    key: 'daily_coins_60',
    title: 'Gilded Path',
    description: 'Collect 60 gold coins in battle.',
    event: 'collect_coin',
    target: 60,
    rewardCoins: 130,
    rewardShards: 1,
  },
  {
    key: 'daily_secrets_2',
    title: 'Hidden Seals',
    description: 'Reveal 2 secret passages or hidden walls.',
    event: 'find_secret',
    target: 2,
    rewardCoins: 150,
    rewardShards: 2,
  },
  {
    key: 'daily_chests_2',
    title: 'Relic Hunter',
    description: 'Open 2 treasure chests.',
    event: 'open_chest',
    target: 2,
    rewardCoins: 145,
    rewardShards: 1,
  },
  {
    key: 'daily_blink_5',
    title: 'Shadow Step',
    description: 'Cast Shadow Blink (G) 5 times.',
    event: 'use_skill',
    skillTag: 'blink',
    target: 5,
    rewardCoins: 135,
    rewardShards: 1,
  },
  {
    key: 'daily_fan_5',
    title: 'Iron Tempest',
    description: 'Throw Shuriken Fan (F) 5 times.',
    event: 'use_skill',
    skillTag: 'fan',
    target: 5,
    rewardCoins: 135,
    rewardShards: 1,
  },
  {
    key: 'daily_guard_4',
    title: 'Gale Ward',
    description: 'Activate Wind Guard (V) 4 times.',
    event: 'use_skill',
    skillTag: 'guard',
    target: 4,
    rewardCoins: 140,
    rewardShards: 1,
  },
  {
    key: 'daily_clear_2',
    title: 'Swift Messenger',
    description: 'Complete 2 stages on any realm.',
    event: 'complete_stage',
    target: 2,
    rewardCoins: 170,
    rewardShards: 2,
  },
  {
    key: 'daily_samurai_4',
    title: 'Red Crest',
    description: 'Defeat 4 enemy samurai.',
    event: 'defeat_samurai',
    target: 4,
    rewardCoins: 150,
    rewardShards: 1,
  },
  {
    key: 'daily_archer_4',
    title: 'Broken Bowstrings',
    description: 'Defeat 4 archers guarding the high ground.',
    event: 'defeat_archer',
    target: 4,
    rewardCoins: 150,
    rewardShards: 1,
  },
];

const BOUNTY_POOL: MissionTemplate[] = [
  {
    key: 'bounty_boss_2',
    title: 'Warlord Reckoning',
    description: 'Slay 2 realm bosses in combat.',
    event: 'defeat_boss',
    target: 2,
    rewardCoins: 380,
    rewardShards: 5,
    rarity: 'rare',
  },
  {
    key: 'bounty_flawless_1',
    title: 'Untouched Phantom',
    description: 'Clear any stage without taking health damage.',
    event: 'flawless_stage',
    target: 1,
    rewardCoins: 480,
    rewardShards: 6,
    rarity: 'legendary',
  },
  {
    key: 'bounty_stealth_10',
    title: 'Whispering Death',
    description: 'Land 10 fatal stealth strikes from shadow or smoke.',
    event: 'defeat_stealth',
    target: 10,
    rewardCoins: 310,
    rewardShards: 4,
    rarity: 'rare',
  },
  {
    key: 'bounty_deflect_12',
    title: 'Mirror of Wind',
    description: 'Deflect 12 enemy arrows or shurikens.',
    event: 'deflect',
    target: 12,
    rewardCoins: 330,
    rewardShards: 4,
    rarity: 'rare',
  },
  {
    key: 'bounty_ninja_10',
    title: 'Rival Clan Purge',
    description: 'Defeat 10 enemy shadow ninjas.',
    event: 'defeat_ninja',
    target: 10,
    rewardCoins: 320,
    rewardShards: 4,
    rarity: 'rare',
  },
  {
    key: 'bounty_samurai_12',
    title: 'Fall of the Guard',
    description: 'Defeat 12 armored samurai.',
    event: 'defeat_samurai',
    target: 12,
    rewardCoins: 260,
    rewardShards: 3,
    rarity: 'standard',
  },
  {
    key: 'bounty_archer_10',
    title: 'Silence the Towers',
    description: 'Defeat 10 enemy archers.',
    event: 'defeat_archer',
    target: 10,
    rewardCoins: 250,
    rewardShards: 3,
    rarity: 'standard',
  },
  {
    key: 'bounty_chests_6',
    title: 'Vault Breaker',
    description: 'Plunder 6 treasure chests across the realms.',
    event: 'open_chest',
    target: 6,
    rewardCoins: 300,
    rewardShards: 4,
    rarity: 'rare',
  },
  {
    key: 'bounty_secrets_5',
    title: 'Cartographer of Shadow',
    description: 'Uncover 5 secret walls.',
    event: 'find_secret',
    target: 5,
    rewardCoins: 290,
    rewardShards: 4,
    rarity: 'rare',
  },
  {
    key: 'bounty_coins_200',
    title: 'Shogun Tribute',
    description: 'Gather 200 gold coins from foes and caches.',
    event: 'collect_coin',
    target: 200,
    rewardCoins: 340,
    rewardShards: 4,
    rarity: 'rare',
  },
  {
    key: 'bounty_diamonds_4',
    title: 'Frost Gem Syndicate',
    description: 'Collect 4 rare diamonds.',
    event: 'collect_diamond',
    target: 4,
    rewardCoins: 360,
    rewardShards: 5,
    rarity: 'rare',
  },
  {
    key: 'bounty_stages_5',
    title: 'Crimson Campaign',
    description: 'Complete 5 stages to earn master status.',
    event: 'complete_stage',
    target: 5,
    rewardCoins: 520,
    rewardShards: 6,
    rarity: 'legendary',
  },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickFromPool(pool: MissionTemplate[], count: number, seedStr: string, excludeKeys: Set<string> = new Set()): MissionTemplate[] {
  const available = pool.filter((t) => !excludeKeys.has(t.key));
  const src = available.length >= count ? available : [...pool];
  const rand = seededRand(hashSeed(seedStr));
  for (let i = src.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [src[i], src[j]] = [src[j], src[i]];
  }
  return src.slice(0, count);
}

function instantiate(tpl: MissionTemplate, tier: 'daily' | 'bounty', id: string): MissionItem {
  return {
    id,
    tier,
    title: tpl.title,
    description: tpl.description,
    event: tpl.event,
    target: tpl.target,
    progress: 0,
    rewardCoins: tpl.rewardCoins,
    rewardShards: tpl.rewardShards,
    claimed: false,
    rarity: tpl.rarity,
    skillTag: tpl.skillTag,
  };
}

export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextDailyResetLabel(now = new Date()): string {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, next.getTime() - now.getTime());
  const totalMin = Math.floor(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function generateDailyMissions(dateKey: string): MissionItem[] {
  const chosen = pickFromPool(DAILY_POOL, DAILY_MISSION_COUNT, `daily:${dateKey}`);
  return chosen.map((tpl, i) => instantiate(tpl, 'daily', `d_${dateKey}_${i}_${tpl.key}`));
}

function generateBounties(rotation: number, excludeKeys: Set<string> = new Set()): MissionItem[] {
  const chosen = pickFromPool(BOUNTY_POOL, ACTIVE_BOUNTY_COUNT, `bounty:${rotation}`, excludeKeys);
  return chosen.map((tpl, i) => instantiate(tpl, 'bounty', `b_${rotation}_${i}_${tpl.key}`));
}

function nextSingleBounty(rotation: number, currentIds: string[]): MissionItem {
  const activeKeys = new Set<string>();
  for (const id of currentIds) {
    const match = BOUNTY_POOL.find((t) => id.endsWith(t.key));
    if (match) activeKeys.add(match.key);
  }
  const [tpl] = pickFromPool(BOUNTY_POOL, 1, `bounty_single:${rotation}:${currentIds.join(',')}`, activeKeys);
  return instantiate(tpl, 'bounty', `b_${rotation}_r_${tpl.key}`);
}

export function createInitialMissionBoard(now = new Date()): MissionBoardState {
  const today = getTodayDateKey(now);
  return {
    dailyDateKey: today,
    dailyMissions: generateDailyMissions(today),
    dailyBonusClaimed: false,
    bounties: generateBounties(1),
    bountyRotation: 1,
    completedTotal: 0,
  };
}

function isValidMissionItem(raw: unknown): raw is MissionItem {
  if (!raw || typeof raw !== 'object') return false;
  const m = raw as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    (m.tier === 'daily' || m.tier === 'bounty') &&
    typeof m.title === 'string' &&
    typeof m.description === 'string' &&
    typeof m.event === 'string' &&
    typeof m.target === 'number' &&
    Number.isFinite(m.target) &&
    m.target > 0 &&
    typeof m.progress === 'number' &&
    Number.isFinite(m.progress) &&
    typeof m.rewardCoins === 'number' &&
    typeof m.rewardShards === 'number' &&
    typeof m.claimed === 'boolean'
  );
}

export function ensureMissionBoard(raw: unknown, now = new Date()): MissionBoardState {
  const today = getTodayDateKey(now);
  if (!raw || typeof raw !== 'object') {
    return createInitialMissionBoard(now);
  }
  const obj = raw as Partial<MissionBoardState>;
  const rotation =
    typeof obj.bountyRotation === 'number' && Number.isFinite(obj.bountyRotation) && obj.bountyRotation >= 1
      ? Math.floor(obj.bountyRotation)
      : 1;
  const completedTotal =
    typeof obj.completedTotal === 'number' && Number.isFinite(obj.completedTotal) && obj.completedTotal >= 0
      ? Math.floor(obj.completedTotal)
      : 0;

  let dailyMissions = Array.isArray(obj.dailyMissions) ? obj.dailyMissions.filter(isValidMissionItem) : [];
  let dailyBonusClaimed = Boolean(obj.dailyBonusClaimed);
  if (obj.dailyDateKey !== today || dailyMissions.length !== DAILY_MISSION_COUNT) {
    dailyMissions = generateDailyMissions(today);
    dailyBonusClaimed = false;
  }

  let bounties = Array.isArray(obj.bounties) ? obj.bounties.filter(isValidMissionItem) : [];
  if (bounties.length !== ACTIVE_BOUNTY_COUNT) {
    bounties = generateBounties(rotation);
  }

  return {
    dailyDateKey: today,
    dailyMissions,
    dailyBonusClaimed,
    bounties,
    bountyRotation: rotation,
    completedTotal,
  };
}

export function advanceMissions(
  board: MissionBoardState,
  event: MissionEventType,
  amount = 1,
  meta?: { skillTag?: MissionSkillTag }
): { board: MissionBoardState; changed: boolean; newlyCompleted: MissionItem[] } {
  if (amount <= 0) return { board, changed: false, newlyCompleted: [] };
  let changed = false;
  const newlyCompleted: MissionItem[] = [];

  const updateList = (list: MissionItem[]): MissionItem[] =>
    list.map((m) => {
      if (m.claimed || m.progress >= m.target) return m;
      if (m.event !== event) return m;
      if (event === 'use_skill' && m.skillTag && m.skillTag !== meta?.skillTag) return m;
      const nextProgress = Math.min(m.target, m.progress + amount);
      if (nextProgress === m.progress) return m;
      changed = true;
      const updated = { ...m, progress: nextProgress };
      if (nextProgress >= m.target) {
        newlyCompleted.push(updated);
      }
      return updated;
    });

  const dailyMissions = updateList(board.dailyMissions);
  const bounties = updateList(board.bounties);
  if (!changed) return { board, changed: false, newlyCompleted };

  return {
    board: {
      ...board,
      dailyMissions,
      bounties,
    },
    changed: true,
    newlyCompleted,
  };
}

export function claimMissionReward(
  save: SaveData,
  missionId: string
): { save: SaveData; mission: MissionItem | null } {
  const board = ensureMissionBoard(save.missions);
  let claimedMission: MissionItem | null = null;

  const dailyMissions = board.dailyMissions.map((m) => {
    if (m.id === missionId && !m.claimed && m.progress >= m.target) {
      claimedMission = { ...m, claimed: true };
      return claimedMission;
    }
    return m;
  });

  let nextRotation = board.bountyRotation;
  let bounties = board.bounties;
  if (!claimedMission) {
    const idx = board.bounties.findIndex((m) => m.id === missionId && !m.claimed && m.progress >= m.target);
    if (idx >= 0) {
      claimedMission = { ...board.bounties[idx], claimed: true };
      nextRotation += 1;
      const replacement = nextSingleBounty(
        nextRotation,
        board.bounties.map((b) => b.id)
      );
      bounties = board.bounties.map((b, i) => (i === idx ? replacement : b));
    }
  }

  if (!claimedMission) return { save, mission: null };

  return {
    save: {
      ...save,
      totalCoins: save.totalCoins + claimedMission.rewardCoins,
      skinShards: save.skinShards + claimedMission.rewardShards,
      missions: {
        ...board,
        dailyMissions,
        bounties,
        bountyRotation: nextRotation,
        completedTotal: board.completedTotal + 1,
      },
    },
    mission: claimedMission,
  };
}

export function claimDailyBonus(save: SaveData): { save: SaveData; claimed: boolean } {
  const board = ensureMissionBoard(save.missions);
  const allDone = board.dailyMissions.every((m) => m.progress >= m.target);
  if (!allDone || board.dailyBonusClaimed) {
    return { save, claimed: false };
  }
  return {
    save: {
      ...save,
      totalCoins: save.totalCoins + DAILY_BONUS_COINS,
      skinShards: save.skinShards + DAILY_BONUS_SHARDS,
      missions: {
        ...board,
        dailyBonusClaimed: true,
        completedTotal: board.completedTotal + 1,
      },
    },
    claimed: true,
  };
}

export function refreshBountyBoard(save: SaveData): { save: SaveData; refreshed: boolean } {
  if (save.totalCoins < BOUNTY_REFRESH_COST) {
    return { save, refreshed: false };
  }
  const board = ensureMissionBoard(save.missions);
  const nextRotation = board.bountyRotation + 1;
  const activeKeys = new Set<string>();
  for (const b of board.bounties) {
    const match = BOUNTY_POOL.find((t) => b.id.endsWith(t.key));
    if (match) activeKeys.add(match.key);
  }
  return {
    save: {
      ...save,
      totalCoins: save.totalCoins - BOUNTY_REFRESH_COST,
      missions: {
        ...board,
        bounties: generateBounties(nextRotation, activeKeys),
        bountyRotation: nextRotation,
      },
    },
    refreshed: true,
  };
}

export function countClaimableRewards(save: SaveData): number {
  const board = ensureMissionBoard(save.missions);
  let count = 0;
  for (const m of board.dailyMissions) {
    if (!m.claimed && m.progress >= m.target) count++;
  }
  for (const m of board.bounties) {
    if (!m.claimed && m.progress >= m.target) count++;
  }
  if (!board.dailyBonusClaimed && board.dailyMissions.every((m) => m.progress >= m.target)) {
    count++;
  }
  return count;
}

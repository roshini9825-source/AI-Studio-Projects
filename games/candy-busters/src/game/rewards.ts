import type { MilestoneReward } from './types';

const CHAPTER_BADGES: Record<number, string> = {
  20: 'Pantry Keeper',
  40: 'Cocoa Breaker',
  60: 'Ribbon Cutter',
  80: 'Jam Tamer',
  100: 'Frost Champion',
  120: 'Caramel Master',
  140: 'Spire Climber',
  160: 'Berry Hero',
  180: 'Gilded Baker',
  200: 'Grand Confectioner',
};

export function getMilestoneReward(levelId: number): MilestoneReward | null {
  if (levelId <= 0 || levelId > 200 || levelId % 5 !== 0) {
    return null;
  }

  const isGrand = levelId % 20 === 0;
  const isMiniBig = levelId % 10 === 0;

  if (isGrand) {
    const tier = levelId / 20;
    return {
      levelId,
      title: `Chapter ${tier} Chest`,
      isGrand: true,
      coins: 250 + tier * 50,
      boosters: {
        hammer: 2,
        'row-blast': 2,
        'color-pop': 2,
        shuffle: 1,
      },
      badge: CHAPTER_BADGES[levelId],
    };
  }

  if (isMiniBig) {
    return {
      levelId,
      title: `Stage ${levelId} Gift Box`,
      isGrand: false,
      coins: 120 + Math.floor(levelId / 10) * 10,
      boosters: {
        hammer: 1,
        'color-pop': 1,
        'row-blast': 1,
      },
    };
  }

  // Every 5th level (5, 15, 25, ...)
  const cycle = Math.floor(levelId / 10) % 3;
  return {
    levelId,
    title: `Stage ${levelId} Treat`,
    isGrand: false,
    coins: 75,
    boosters:
      cycle === 0
        ? { hammer: 1, shuffle: 1 }
        : cycle === 1
        ? { 'row-blast': 1, shuffle: 1 }
        : { 'color-pop': 1 },
  };
}

export function getNextMilestone(unlockedLevel: number, claimedRewards: number[]): MilestoneReward | null {
  for (let lvl = 5; lvl <= 200; lvl += 5) {
    if (!claimedRewards.includes(lvl) && lvl >= unlockedLevel) {
      return getMilestoneReward(lvl);
    }
  }
  for (let lvl = 5; lvl <= 200; lvl += 5) {
    if (!claimedRewards.includes(lvl)) {
      return getMilestoneReward(lvl);
    }
  }
  return null;
}

export const ALL_MILESTONES: MilestoneReward[] = Array.from({ length: 40 }, (_, i) =>
  getMilestoneReward((i + 1) * 5)!
);

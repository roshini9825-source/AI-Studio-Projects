import type { Profile } from '../types';

/** XP needed to reach level n (n>=1): 0, 100, 400, 900 ... (quadratic) */
export function xpForLevel(level: number): number { return 100 * (level - 1) * (level - 1); }
export function levelFromXp(xp: number): number { return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1); }
export function levelProgress(xp: number): { level: number; into: number; need: number; pct: number } {
  const level = levelFromXp(xp);
  const base = xpForLevel(level), next = xpForLevel(level + 1);
  return { level, into: xp - base, need: next - base, pct: Math.min(100, ((xp - base) / (next - base)) * 100) };
}

/** XP is earned from real play: 1 XP per 30 s played, 25 XP per session of >= 1 min, plus bonuses for new best scores. */
export function xpForSession(durationMs: number): number {
  if (durationMs < 10_000) return 0;
  return Math.floor(durationMs / 30_000) + (durationMs >= 60_000 ? 25 : 0);
}
export const XP_NEW_BEST = 50;
export const XP_FIRST_PLAY = 40;

export interface Stats {
  totalPlayMs: number; sessions: number; gamesPlayed: string[]; bestScores: Record<string, number>; favouriteCount: number;
  longestSessionMs: number; installedGames: number;
}

export interface AchievementDef { id: string; title: string; description: string; badge: string; xp: number; gameId?: string; test: (s: Stats, p: Profile) => boolean; }

const mins = (n: number) => n * 60_000;
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-play', title: 'First Steps', description: 'Finish your first play session.', badge: '🎮', xp: 50, test: s => s.sessions >= 1 },
  { id: 'five-sessions', title: 'Regular', description: 'Play 5 sessions.', badge: '🔥', xp: 100, test: s => s.sessions >= 5 },
  { id: 'twenty-five-sessions', title: 'Dedicated', description: 'Play 25 sessions.', badge: '💎', xp: 250, test: s => s.sessions >= 25 },
  { id: 'half-hour', title: 'Half-Hour Hero', description: 'Play for 30 minutes in total.', badge: '⏱️', xp: 100, test: s => s.totalPlayMs >= mins(30) },
  { id: 'five-hours', title: 'Marathoner', description: 'Play for 5 hours in total.', badge: '🏃', xp: 400, test: s => s.totalPlayMs >= mins(300) },
  { id: 'long-run', title: 'In The Zone', description: 'Play a single session of 20+ minutes.', badge: '🧘', xp: 150, test: s => s.longestSessionMs >= mins(20) },
  { id: 'explorer-3', title: 'Explorer', description: 'Try 3 different games.', badge: '🧭', xp: 150, test: s => s.gamesPlayed.length >= 3 },
  { id: 'explorer-all', title: 'Completionist', description: 'Try every installed game.', badge: '🏆', xp: 300, test: s => s.installedGames > 1 && s.gamesPlayed.length >= s.installedGames },
  { id: 'collector', title: 'Curator', description: 'Mark 3 games as favourites.', badge: '⭐', xp: 60, test: s => s.favouriteCount >= 3 },
  { id: 'level-5', title: 'Rising Star', description: 'Reach player level 5.', badge: '🌟', xp: 0, test: (_s, p) => p.level >= 5 },
  // Game-specific milestones (use scores read from that game's own save data)
  { id: 'bird-10000', title: 'Sling Rookie', description: 'Reach a Bird Island Siege campaign score of 10,000.', badge: '🐦', xp: 120, gameId: 'bird-island-siege', test: s => (s.bestScores['bird-island-siege'] ?? 0) >= 10_000 },
  { id: 'bird-100000', title: 'Siege Master', description: 'Reach a Bird Island Siege campaign score of 100,000.', badge: '🐷', xp: 300, gameId: 'bird-island-siege', test: s => (s.bestScores['bird-island-siege'] ?? 0) >= 100_000 },
  { id: 'temple-10000', title: 'Relic Runner', description: 'Score 10,000 in Temple Run: The Lost Kingdom.', badge: '🗿', xp: 120, gameId: 'temple-run-lost-kingdom', test: s => (s.bestScores['temple-run-lost-kingdom'] ?? 0) >= 10_000 },
  { id: 'temple-50000', title: 'Guardian Escape', description: 'Score 50,000 in Temple Run: The Lost Kingdom.', badge: '🏺', xp: 300, gameId: 'temple-run-lost-kingdom', test: s => (s.bestScores['temple-run-lost-kingdom'] ?? 0) >= 50_000 },
  { id: 'blackbox-1', title: 'First Heist', description: 'Record a BLACKBOX // RL best score above 0.', badge: '🕶️', xp: 100, gameId: 'blackbox-rl', test: s => (s.bestScores['blackbox-rl'] ?? 0) > 0 },
  { id: 'blackbox-5000', title: 'Ghost Operative', description: 'Reach a BLACKBOX // RL best score of 5,000.', badge: '👻', xp: 300, gameId: 'blackbox-rl', test: s => (s.bestScores['blackbox-rl'] ?? 0) >= 5_000 },
  { id: 'candy-10000', title: 'Sweet Starter', description: 'Reach a Candy Busters total best score of 10,000.', badge: '🍬', xp: 120, gameId: 'candy-busters', test: s => (s.bestScores['candy-busters'] ?? 0) >= 10_000 },
  { id: 'candy-100000', title: 'Candy Crusher', description: 'Reach a Candy Busters total best score of 100,000.', badge: '🍭', xp: 300, gameId: 'candy-busters', test: s => (s.bestScores['candy-busters'] ?? 0) >= 100_000 },
  { id: 'chess-played', title: 'Opening Gambit', description: 'Play a session of Aurelia Chess.', badge: '♟️', xp: 60, gameId: 'aurelia-chess', test: s => s.gamesPlayed.includes('aurelia-chess') },
  { id: 'skyline-played', title: 'Web Swinger', description: 'Play a session of Skyline Slinger.', badge: '🕸️', xp: 60, gameId: 'skyline-slinger', test: s => s.gamesPlayed.includes('skyline-slinger') },
];

/** Returns achievement ids that are newly unlocked given stats. Pure function. */
export function evaluateAchievements(stats: Stats, profile: Profile): AchievementDef[] {
  return ACHIEVEMENTS.filter(a => !profile.achievements.includes(a.id) && a.test(stats, profile));
}

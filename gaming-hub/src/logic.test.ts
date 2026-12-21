import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, evaluateAchievements, levelFromXp, levelProgress, xpForLevel, xpForSession, type Stats } from './services/progression';
import { decideSave, mergeProfiles } from './services/syncMerge';
import { extractScore } from './game-engine/scoreExtractors';
import { validateManifest } from './game-engine/registry';
import * as repo from './database/repo';
import { clearStore } from './database/db';
import type { Profile, SaveRecord } from './types';

const P = (o: Partial<Profile> = {}): Profile => ({ ...repo.newProfile('u1', 'Ann'), ...o });
const S = (o: Partial<SaveRecord> = {}): SaveRecord => ({ id: 'g', gameId: 'g', payload: { a: '1' }, updatedAt: 100, deviceId: 'A', syncedAt: 0, dirty: false, ...o });
const stats = (o: Partial<Stats> = {}): Stats => ({ totalPlayMs: 0, sessions: 0, gamesPlayed: [], bestScores: {}, favouriteCount: 0, longestSessionMs: 0, installedGames: 5, ...o });

describe('progression', () => {
  it('level curve is monotonic and consistent', () => {
    expect(levelFromXp(0)).toBe(1); expect(levelFromXp(99)).toBe(1); expect(levelFromXp(100)).toBe(2); expect(levelFromXp(400)).toBe(3);
    for (let l = 1; l < 50; l++) expect(levelFromXp(xpForLevel(l))).toBe(l);
    expect(levelProgress(150).pct).toBeGreaterThan(0);
  });
  it('xp comes only from real play time', () => {
    expect(xpForSession(5_000)).toBe(0); expect(xpForSession(60_000)).toBe(2 + 25); expect(xpForSession(600_000)).toBe(20 + 25);
  });
  it('unlocks achievements once and never re-unlocks', () => {
    const p = P();
    const got = evaluateAchievements(stats({ sessions: 5, gamesPlayed: ['a', 'b', 'c'], totalPlayMs: 31 * 60_000 }), p).map(a => a.id);
    expect(got).toEqual(expect.arrayContaining(['first-play', 'five-sessions', 'explorer-3', 'half-hour']));
    expect(evaluateAchievements(stats({ sessions: 5 }), P({ achievements: got })).map(a => a.id)).not.toContain('first-play');
  });
  it('candy milestone unlocks at 10,000', () => {
    expect(evaluateAchievements(stats({ bestScores: { 'candy-busters': 10_000 } }), P()).map(a => a.id)).toContain('candy-10000');
    expect(evaluateAchievements(stats({ bestScores: { 'candy-busters': 9_999 } }), P()).map(a => a.id)).not.toContain('candy-10000');
  });
  it('game-specific milestones use real scores', () => {
    expect(evaluateAchievements(stats({ bestScores: { 'temple-run-lost-kingdom': 10_000 } }), P()).map(a => a.id)).toContain('temple-10000');
    expect(evaluateAchievements(stats({ bestScores: { 'temple-run-lost-kingdom': 9_999 } }), P()).map(a => a.id)).not.toContain('temple-10000');
  });
  it('achievement ids are unique', () => { expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length); });
});

describe('profile merge (forward-only)', () => {
  it('never loses xp, time, achievements or favourites', () => {
    const m = mergeProfiles(P({ xp: 500, totalPlayMs: 10, achievements: ['a'], favourites: ['x'], updatedAt: 5 }), P({ xp: 300, totalPlayMs: 99, achievements: ['b'], favourites: ['y'], updatedAt: 9, displayName: 'Cloud' }));
    expect(m.xp).toBe(500); expect(m.totalPlayMs).toBe(99); expect(m.achievements.sort()).toEqual(['a', 'b']); expect(m.favourites.sort()).toEqual(['x', 'y']);
    expect(m.displayName).toBe('Cloud'); expect(m.level).toBe(levelFromXp(500));
  });
  it('returns local when cloud has none', () => { const l = P({ xp: 7 }); expect(mergeProfiles(l, null)).toBe(l); });
});

describe('save reconciliation', () => {
  it('pushes when only local changed', () => expect(decideSave(S({ dirty: true, syncedAt: 50 }), { payload: {}, updatedAt: 40, deviceId: 'B' }).action).toBe('push'));
  it('pulls when only cloud changed', () => expect(decideSave(S({ dirty: false, syncedAt: 50 }), { payload: { a: '9' }, updatedAt: 80, deviceId: 'B' }).action).toBe('pull'));
  it('noop when nothing changed', () => expect(decideSave(S({ syncedAt: 200 }), { payload: {}, updatedAt: 100, deviceId: 'B' }).action).toBe('noop'));
  it('pulls on a brand-new device', () => expect(decideSave(undefined, { payload: { a: '1' }, updatedAt: 1, deviceId: 'B' }).action).toBe('pull'));
  it('pushes first save to empty cloud', () => expect(decideSave(S({ dirty: true }), null).action).toBe('push'));
  it('conflict: newest wins and loser is archived', () => {
    const d = decideSave(S({ dirty: true, updatedAt: 300, syncedAt: 50 }), { payload: { a: 'c' }, updatedAt: 200, deviceId: 'B' });
    expect(d).toMatchObject({ action: 'conflict-keep-newer', keep: 'local' });
    const d2 = decideSave(S({ dirty: true, updatedAt: 100, syncedAt: 50 }), { payload: { a: 'c' }, updatedAt: 200, deviceId: 'B' });
    expect(d2).toMatchObject({ action: 'conflict-keep-newer', keep: 'cloud' });
    expect((d2 as { loser: { payload: object } }).loser.payload).toEqual({ a: '1' });
  });
  it('own writes echoed from cloud are not treated as foreign changes', () => expect(decideSave(S({ dirty: false, syncedAt: 50 }), { payload: {}, updatedAt: 80, deviceId: 'A' }).action).toBe('noop'));
});

describe('score extraction from real save formats', () => {
  it('bird island: sums per-level highScore', () => expect(extractScore('bird-island-siege', { bird_island_siege_progress_v1: JSON.stringify({ l1: { highScore: 100 }, l2: { highScore: 250 } }) })).toBe(350));
  it('shadow ninja', () => { expect(extractScore('shadow-ninja', { shadow_ninja_save_v1: '{"highScore":777}' })).toBe(777); expect(extractScore('shadow-ninja', { shadow_ninja_save_v1: '{oops' })).toBeNull(); expect(extractScore('iron-alley', { iron_alley_btn_size_v1: 'large' })).toBeNull(); });
  it('temple run', () => expect(extractScore('temple-run-lost-kingdom', { temple_run_lost_kingdom_save_v1: '{"highScore":4200}' })).toBe(4200));
  it('candy busters: sums best score of every level record', () => expect(extractScore('candy-busters', { candy_busters_progress_v1: JSON.stringify({ records: { 1: { stars: 3, bestScore: 8000 }, 2: { stars: 1, bestScore: 4100 } }, coins: 5 }) })).toBe(12100));
  it('candy busters: no records yet -> 0, corrupt -> null', () => { expect(extractScore('candy-busters', { candy_busters_progress_v1: '{"records":{}}' })).toBe(0); expect(extractScore('candy-busters', { candy_busters_progress_v1: 'x' })).toBeNull(); });
  it('blackbox', () => expect(extractScore('blackbox-rl', { blackbox_rl_best_score_v1: '777' })).toBe(777));
  it('returns null for missing/corrupt data and for games without scores', () => {
    expect(extractScore('blackbox-rl', {})).toBeNull(); expect(extractScore('temple-run-lost-kingdom', { temple_run_lost_kingdom_save_v1: '{oops' })).toBeNull(); expect(extractScore('aurelia-chess', { x: '1' })).toBeNull();
  });
});

describe('manifest validation', () => {
  const ok = { id: 'my-game', name: 'My', version: '1.0.0', entry: 'index.html', thumbnail: 't.jpg' };
  it('accepts valid', () => expect(validateManifest(ok)).toBe(true));
  it('rejects path traversal, absolute and remote entries, bad ids', () => {
    for (const bad of [{ ...ok, entry: '../x.html' }, { ...ok, entry: '/etc/passwd' }, { ...ok, entry: 'https://evil.test/' }, { ...ok, id: '../x' }, { ...ok, id: 'A' }, { ...ok, name: '' }, null]) expect(validateManifest(bad)).toBe(false);
  });
});

describe('local database', () => {
  beforeEach(async () => { for (const s of ['profiles', 'sessions', 'scores', 'saves', 'kv'] as const) await clearStore(s); });
  it('keeps only the best score per game and profile', async () => {
    expect(await repo.submitScore('guest', 'g', 100)).toBe(true); expect(await repo.submitScore('guest', 'g', 50)).toBe(false); expect(await repo.submitScore('guest', 'g', 150)).toBe(true);
    expect((await repo.listScores('guest'))[0].score).toBe(150); expect(await repo.listScores('guest')).toHaveLength(1);
  });
  it('separates saves per game (no cross-game overwrite)', async () => {
    await repo.updateSavePayload('game-a', 'k', 'A'); await repo.updateSavePayload('game-b', 'k', 'B');
    expect((await repo.getSave('game-a'))!.payload.k).toBe('A'); expect((await repo.getSave('game-b'))!.payload.k).toBe('B');
    await repo.updateSavePayload('game-a', 'k', null); expect((await repo.getSave('game-a'))!.payload).toEqual({}); expect((await repo.getSave('game-b'))!.payload.k).toBe('B');
  });
  it('session ids are deterministic so re-recording cannot duplicate', async () => {
    const s = { id: 'guest:1:g', profileId: 'guest', gameId: 'g', startedAt: 1, durationMs: 5000 };
    await repo.recordSession(s); await repo.recordSession({ ...s, durationMs: 9000 });
    const l = await repo.listSessions('guest'); expect(l).toHaveLength(1); expect(l[0].durationMs).toBe(9000);
  });
  it('profiles and settings persist', async () => {
    const p = await repo.loadProfile('guest'); await repo.saveProfile({ ...p, xp: 250 });
    expect((await repo.loadProfile('guest')).level).toBe(2);
    await repo.saveSettings({ ...(await repo.getSettings()), volume: 0.3 }); expect((await repo.getSettings()).volume).toBe(0.3);
  });
});

import type { Profile, SaveRecord } from '../types';
import { levelFromXp } from './progression';

/** Union of two string arrays without duplicates, stable order. */
export const union = (a: string[], b: string[]): string[] => [...new Set([...a, ...b])];

/**
 * Merge a local and a cloud profile. Progress only ever moves forward:
 * xp / playtime take the max, achievements and favourites are unioned, name/avatar from the newer write.
 */
export function mergeProfiles(local: Profile, cloud: Profile | null): Profile {
  if (!cloud) return local;
  const newer = local.updatedAt >= cloud.updatedAt ? local : cloud;
  const xp = Math.max(local.xp, cloud.xp);
  return {
    id: local.id, displayName: newer.displayName, avatar: newer.avatar,
    xp, level: levelFromXp(xp), totalPlayMs: Math.max(local.totalPlayMs, cloud.totalPlayMs),
    achievements: union(local.achievements, cloud.achievements), favourites: union(local.favourites, cloud.favourites),
    updatedAt: Math.max(local.updatedAt, cloud.updatedAt),
  };
}

export type SaveDecision =
  | { action: 'push'; save: SaveRecord }                       // local is newer / cloud empty -> upload
  | { action: 'pull'; payload: Record<string, string>; updatedAt: number; deviceId: string }  // cloud newer, local untouched -> adopt
  | { action: 'conflict-keep-newer'; keep: 'local' | 'cloud'; loser: object }                 // both changed -> newest wins, loser archived
  | { action: 'noop' };

export interface CloudSave { payload: Record<string, string>; updatedAt: number; deviceId: string }

/**
 * Decide how to reconcile one game's save. Never discards data silently:
 *  - only local changed since last sync  -> push
 *  - only cloud changed since last sync  -> pull
 *  - both changed                        -> newest timestamp wins, the other copy is archived in the conflicts store
 */
export function decideSave(local: SaveRecord | undefined, cloud: CloudSave | null): SaveDecision {
  if (!local && !cloud) return { action: 'noop' };
  if (!local && cloud) return { action: 'pull', ...cloud };
  if (local && !cloud) return Object.keys(local.payload).length ? { action: 'push', save: local } : { action: 'noop' };
  const l = local!, c = cloud!;
  const cloudChanged = c.updatedAt > l.syncedAt && c.deviceId !== l.deviceId;
  const localChanged = l.dirty;
  if (!localChanged && !cloudChanged) return { action: 'noop' };
  if (localChanged && !cloudChanged) return { action: 'push', save: l };
  if (!localChanged && cloudChanged) return { action: 'pull', ...c };
  // both changed
  if (l.updatedAt >= c.updatedAt) return { action: 'conflict-keep-newer', keep: 'local', loser: { gameId: l.gameId, source: 'cloud', ...c } };
  return { action: 'conflict-keep-newer', keep: 'cloud', loser: { gameId: l.gameId, source: 'local', payload: l.payload, updatedAt: l.updatedAt, deviceId: l.deviceId } };
}

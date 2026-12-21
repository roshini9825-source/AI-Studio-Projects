import { deviceId } from '../utils/format';
import { addConflict, getSave, listSaves, listScores, loadProfile, markScoreSynced, putSave, saveProfile } from '../database/repo';
import { decideSave, mergeProfiles } from './syncMerge';
import { applySaveToLocalStorage, isActiveGame } from './gameStorage';
import { fetchProfile, fetchSave, pushLeaderboardEntry, pushProfile, pushSave } from '../firebase/cloud';

export type SyncState = { status: 'idle' | 'syncing' | 'ok' | 'error' | 'offline'; message?: string; at?: number };
let running = false;

/**
 * Offline-first sync. Local data is the source of truth for play; this only reconciles with the cloud.
 * Safe to call at any time (idempotent, deterministic doc ids). Any failure leaves local data untouched.
 */
export async function syncAll(uid: string, displayName: string, hasGame: (id: string) => boolean, knownGameIds: string[] = []): Promise<SyncState> {
  if (!navigator.onLine) return { status: 'offline' };
  if (running) return { status: 'syncing' };
  running = true;
  try {
    // 1. profile: merge forward-only, then write merged result to both sides
    const local = await loadProfile(uid, displayName);
    const merged = mergeProfiles(local, await fetchProfile(uid));
    const saved = await saveProfile({ ...merged, displayName: merged.displayName || displayName });
    await pushProfile(saved);

    // 2. per-game saves
    const gameIds = new Set<string>((await listSaves()).map(s => s.gameId));
    for (const g of knownGameIds) gameIds.add(g); // new device: pull cloud saves for every installed game
    for (const id of gameIds) {
      if (!hasGame(id)) continue;
      const localSave = await getSave(id);
      const cloud = await fetchSave(uid, id);
      const d = decideSave(localSave, cloud);
      if (d.action === 'push') {
        await pushSave(uid, id, d.save.payload, d.save.updatedAt, d.save.deviceId);
        await putSave({ ...d.save, dirty: false, syncedAt: Date.now() });
      } else if (d.action === 'pull') {
        if (isActiveGame(id)) continue; // never overwrite a game that is running; try again next sync
        applySaveToLocalStorage(id, d.payload);
        await putSave({ id, gameId: id, payload: d.payload, updatedAt: d.updatedAt, deviceId: d.deviceId, syncedAt: Date.now(), dirty: false });
      } else if (d.action === 'conflict-keep-newer') {
        if (d.keep === 'cloud' && isActiveGame(id)) continue;
        await addConflict(d.loser);
        if (d.keep === 'local') { await pushSave(uid, id, localSave!.payload, localSave!.updatedAt, deviceId()); await putSave({ ...localSave!, dirty: false, syncedAt: Date.now() }); }
        else { applySaveToLocalStorage(id, cloud!.payload); await putSave({ id, gameId: id, payload: cloud!.payload, updatedAt: cloud!.updatedAt, deviceId: cloud!.deviceId, syncedAt: Date.now(), dirty: false }); }
      }
    }

    // 3. best scores -> public leaderboard (only unsynced improvements)
    for (const s of await listScores(uid)) {
      if (s.synced) continue;
      await pushLeaderboardEntry(s.gameId, uid, saved.displayName, s.score);
      await markScoreSynced(s.id);
    }
    return { status: 'ok', at: Date.now() };
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Sync failed', at: Date.now() };
  } finally { running = false; }
}

/** Fold anonymous guest progress into a freshly signed-in account (forward-only merge, guest data is kept). */
export async function adoptGuestProgress(uid: string, displayName: string): Promise<void> {
  const guest = await loadProfile('guest');
  const acct = await loadProfile(uid, displayName);
  await saveProfile({ ...mergeProfiles({ ...acct, updatedAt: Date.now() }, { ...guest, id: uid }), id: uid });
}

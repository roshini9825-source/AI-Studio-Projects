import { DEFAULT_SETTINGS, type PlaySession, type Profile, type SaveRecord, type ScoreRecord, type Settings } from '../types';
import { clearStore, del, get, getAll, put } from './db';
import { deviceId } from '../utils/format';
import { levelFromXp } from '../services/progression';

export const GUEST_ID = 'guest';

export function newProfile(id: string, displayName: string): Profile {
  return { id, displayName, avatar: 'rocket', xp: 0, level: 1, totalPlayMs: 0, achievements: [], favourites: [], updatedAt: Date.now() };
}

// ---- kv / settings / active profile --------------------------------------------------------
export function cachedTheme(): Settings['theme'] { try { return localStorage.getItem('gv_theme') === 'night' ? 'night' : 'fun'; } catch { return 'fun'; } }
export async function getSettings(): Promise<Settings> {
  const r = await get<{ key: string; value: Partial<Settings> }>('kv', 'settings');
  let cached: Settings['theme'] = DEFAULT_SETTINGS.theme;
  try { if (localStorage.getItem('gv_theme') === 'night') cached = 'night'; } catch { /* ignore */ }
  return { ...DEFAULT_SETTINGS, theme: cached, ...(r?.value ?? {}) };
}
export async function saveSettings(s: Settings): Promise<void> { await put('kv', { key: 'settings', value: s }); }
export async function getActiveProfileId(): Promise<string> {
  return (await get<{ key: string; value: string }>('kv', 'activeProfile'))?.value ?? GUEST_ID;
}
export async function setActiveProfileId(id: string): Promise<void> { await put('kv', { key: 'activeProfile', value: id }); }
export async function getKv<T>(key: string): Promise<T | undefined> { return (await get<{ key: string; value: T }>('kv', key))?.value; }
export async function setKv<T>(key: string, value: T): Promise<void> { await put('kv', { key, value }); }

// ---- profiles --------------------------------------------------------------------------------
export async function loadProfile(id: string, fallbackName = 'Guest'): Promise<Profile> {
  const p = await get<Profile>('profiles', id);
  if (p) return p;
  const created = newProfile(id, id === GUEST_ID ? 'Guest' : fallbackName);
  await put('profiles', created);
  return created;
}
export async function saveProfile(p: Profile): Promise<Profile> {
  const next = { ...p, level: levelFromXp(p.xp), updatedAt: Date.now() };
  await put('profiles', next);
  return next;
}

export async function listProfiles(): Promise<Profile[]> { return getAll<Profile>('profiles'); }

// ---- sessions ----------------------------------------------------------------------------------
export async function recordSession(s: PlaySession): Promise<void> { await put('sessions', s); }
export async function listSessions(profileId: string): Promise<PlaySession[]> {
  return (await getAll<PlaySession>('sessions')).filter(s => s.profileId === profileId).sort((a, b) => b.startedAt - a.startedAt);
}

// ---- scores --------------------------------------------------------------------------------------
/** Keeps only the best score per profile+game. Returns true when a new best was stored. */
export async function submitScore(profileId: string, gameId: string, score: number): Promise<boolean> {
  const id = `${profileId}:${gameId}`;
  const cur = await get<ScoreRecord>('scores', id);
  if (cur && cur.score >= score) return false;
  await put('scores', { id, profileId, gameId, score, updatedAt: Date.now(), synced: false } satisfies ScoreRecord);
  return true;
}
export async function listScores(profileId?: string): Promise<ScoreRecord[]> {
  const all = await getAll<ScoreRecord>('scores');
  return (profileId ? all.filter(s => s.profileId === profileId) : all).sort((a, b) => b.score - a.score);
}
export async function markScoreSynced(id: string): Promise<void> {
  const cur = await get<ScoreRecord>('scores', id);
  if (cur) await put('scores', { ...cur, synced: true });
}

// ---- game saves (snapshots of each game's own localStorage keys) --------------------------------
export async function getSave(gameId: string): Promise<SaveRecord | undefined> { return get<SaveRecord>('saves', gameId); }
export async function listSaves(): Promise<SaveRecord[]> { return getAll<SaveRecord>('saves'); }
export async function putSave(r: SaveRecord): Promise<void> { await put('saves', r); }
export async function updateSavePayload(gameId: string, key: string, value: string | null): Promise<void> {
  const cur = (await getSave(gameId)) ?? { id: gameId, gameId, payload: {}, updatedAt: 0, deviceId: deviceId(), syncedAt: 0, dirty: false };
  const payload = { ...cur.payload };
  if (value === null) delete payload[key]; else payload[key] = value;
  await put('saves', { ...cur, payload, updatedAt: Date.now(), deviceId: deviceId(), dirty: true } satisfies SaveRecord);
}
export async function deleteSave(gameId: string): Promise<void> { await del('saves', gameId); }

// ---- conflicts (kept so nothing is ever silently lost) --------------------------------------------
export async function addConflict(entry: object): Promise<void> { await put('conflicts', { ...entry, at: Date.now() }); }
export async function listConflicts(): Promise<object[]> { return getAll('conflicts'); }

export async function wipeLocalData(): Promise<void> {
  for (const s of ['profiles', 'sessions', 'scores', 'saves', 'conflicts', 'kv', 'games'] as const) await clearStore(s);
}

import { getFirebase } from './client';
import type { Profile } from '../types';
import type { CloudSave } from '../services/syncMerge';

type ProfileDoc = Pick<Profile, 'displayName' | 'avatar' | 'xp' | 'level' | 'totalPlayMs' | 'achievements' | 'favourites' | 'updatedAt'>;

export async function fetchProfile(uid: string): Promise<Profile | null> {
  const { db } = await getFirebase(); const { doc, getDoc } = await import('firebase/firestore');
  const s = await getDoc(doc(db, 'gv_profiles', uid));
  if (!s.exists()) return null;
  const d = s.data() as ProfileDoc;
  return { id: uid, displayName: d.displayName, avatar: d.avatar ?? 'rocket', xp: d.xp, level: d.level, totalPlayMs: d.totalPlayMs, achievements: d.achievements ?? [], favourites: d.favourites ?? [], updatedAt: d.updatedAt };
}
export async function pushProfile(p: Profile): Promise<void> {
  const { db } = await getFirebase(); const { doc, setDoc } = await import('firebase/firestore');
  const body: ProfileDoc = { displayName: p.displayName, avatar: p.avatar, xp: p.xp, level: p.level, totalPlayMs: p.totalPlayMs, achievements: p.achievements.slice(0, 300), favourites: p.favourites.slice(0, 100), updatedAt: p.updatedAt };
  await setDoc(doc(db, 'gv_profiles', p.id), body); // deterministic id => idempotent, no duplicates
}
export async function fetchSave(uid: string, gameId: string): Promise<CloudSave | null> {
  const { db } = await getFirebase(); const { doc, getDoc } = await import('firebase/firestore');
  const s = await getDoc(doc(db, 'gv_profiles', uid, 'saves', gameId));
  if (!s.exists()) return null;
  const d = s.data() as { payload: string; updatedAt: number; deviceId: string };
  try { return { payload: JSON.parse(d.payload) as Record<string, string>, updatedAt: d.updatedAt, deviceId: d.deviceId }; } catch { return null; }
}
export async function pushSave(uid: string, gameId: string, payload: Record<string, string>, updatedAt: number, deviceId: string): Promise<void> {
  const { db } = await getFirebase(); const { doc, setDoc } = await import('firebase/firestore');
  const json = JSON.stringify(payload);
  if (json.length > 600000) throw new Error(`Save for ${gameId} is too large to sync.`);
  await setDoc(doc(db, 'gv_profiles', uid, 'saves', gameId), { payload: json, updatedAt, deviceId, schema: 1 });
}
export async function pushLeaderboardEntry(gameId: string, uid: string, displayName: string, score: number): Promise<void> {
  const { db } = await getFirebase(); const { doc, setDoc } = await import('firebase/firestore');
  await setDoc(doc(db, 'gv_leaderboard', gameId, 'entries', uid), { uid, displayName, score: Math.round(score), updatedAt: Date.now() });
}
export interface BoardRow { uid: string; displayName: string; score: number }
export async function fetchLeaderboard(gameId: string, n = 25): Promise<BoardRow[]> {
  const { db } = await getFirebase(); const { collection, getDocs, limit, orderBy, query } = await import('firebase/firestore');
  const snap = await getDocs(query(collection(db, 'gv_leaderboard', gameId, 'entries'), orderBy('score', 'desc'), limit(n)));
  return snap.docs.map(d => d.data() as BoardRow);
}

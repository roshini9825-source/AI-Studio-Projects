import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_SETTINGS, type GameManifest, type PlaySession, type Profile, type ScoreRecord, type Settings } from './types';
import * as repo from './database/repo';
import { loadRegistry } from './game-engine/registry';
import { extractScore } from './game-engine/scoreExtractors';
import { ACHIEVEMENTS, XP_FIRST_PLAY, XP_NEW_BEST, evaluateAchievements, xpForSession, type Stats } from './services/progression';
import { adoptGuestProgress, syncAll, type SyncState } from './services/sync';
import { firebaseConfigured } from './firebase/client';
import { logError } from './services/logger';
import { hideNativeSplash } from './services/platform';
import { sanitizeName } from './utils/format';
import type { CloudUser } from './firebase/auth';

export interface Toast { id: number; text: string; kind: 'info' | 'success' | 'error' }

interface Ctx {
  ready: boolean; games: GameManifest[]; settings: Settings; profile: Profile; sessions: PlaySession[]; scores: ScoreRecord[];
  online: boolean; user: CloudUser | null; sync: SyncState; toasts: Toast[]; bootError: string | null;
  toast: (text: string, kind?: Toast['kind']) => void;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  toggleFavourite: (gameId: string) => Promise<void>;
  updateProfile: (patch: Partial<Pick<Profile, 'displayName' | 'avatar'>>) => Promise<void>;
  finishSession: (g: GameManifest, startedAt: number, durationMs: number) => Promise<void>;
  reloadGames: () => Promise<void>;
  reloadData: () => Promise<void>;
  syncNow: () => Promise<void>;
  signedIn: (u: CloudUser) => Promise<void>;
  signedOut: () => Promise<void>;
}
const AppCtx = createContext<Ctx | null>(null);
export const useApp = (): Ctx => { const c = useContext(AppCtx); if (!c) throw new Error('AppProvider missing'); return c; };

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [games, setGames] = useState<GameManifest[]>([]);
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, theme: repo.cachedTheme() }));
  const [profile, setProfile] = useState<Profile>(repo.newProfile(repo.GUEST_ID, 'Guest'));
  const [sessions, setSessions] = useState<PlaySession[]>([]);
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [online, setOnline] = useState<boolean>(navigator.onLine);
  const [user, setUser] = useState<CloudUser | null>(null);
  const [sync, setSync] = useState<SyncState>({ status: 'idle' });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const profileRef = useRef(profile); profileRef.current = profile;
  const gamesRef = useRef(games); gamesRef.current = games;
  const userRef = useRef(user); userRef.current = user;

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500);
  }, []);

  const reloadData = useCallback(async () => {
    const pid = await repo.getActiveProfileId();
    const p = await repo.loadProfile(pid, userRef.current?.displayName ?? 'Player');
    setProfile(p); setSessions(await repo.listSessions(pid)); setScores(await repo.listScores(pid));
  }, []);

  const reloadGames = useCallback(async () => { setGames(await loadRegistry()); }, []);

  // ---- boot (local only; never waits for the network) ----
  useEffect(() => {
    (async () => {
      try {
        setSettings(await repo.getSettings());
        await reloadGames();
        await reloadData();
        setReady(true);
        void hideNativeSplash();
      } catch (e) { logError('boot', e); setBootError(e instanceof Error ? e.message : 'Failed to start'); }
    })();
  }, [reloadGames, reloadData]);

  const syncNow = useCallback(async () => {
    const u = userRef.current;
    if (!u || !firebaseConfigured) return;
    setSync({ status: 'syncing' });
    const r = await syncAll(u.uid, u.displayName || profileRef.current.displayName, id => gamesRef.current.some(g => g.id === id), gamesRef.current.map(g => g.id));
    setSync(r);
    if (r.status === 'ok') await reloadData();
    if (r.status === 'error') logError('sync', r.message);
  }, [reloadData]);

  // ---- theme (also cached in localStorage so the next launch paints the right theme immediately) ----
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    try { localStorage.setItem('gv_theme', settings.theme); } catch { /* ignore */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'night' ? '#0b1020' : '#7dd3fc');
  }, [settings.theme]);

  // ---- connectivity ----
  useEffect(() => {
    const on = () => { setOnline(true); void syncNow(); }, off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [syncNow]);

  // ---- optional cloud auth (lazy, after local boot) ----
  useEffect(() => {
    if (!ready || !firebaseConfigured) return;
    let unsub: (() => void) | undefined; let cancelled = false;
    import('./firebase/auth').then(m => m.onAuth(async u => {
      if (cancelled) return;
      setUser(u); userRef.current = u;
      if (u) {
        if ((await repo.getActiveProfileId()) !== u.uid) { await adoptGuestProgress(u.uid, u.displayName ?? 'Player'); await repo.setActiveProfileId(u.uid); }
        await reloadData(); void syncNow();
      } else if ((await repo.getActiveProfileId()) !== repo.GUEST_ID) { await repo.setActiveProfileId(repo.GUEST_ID); await reloadData(); }
    })).then(u => { unsub = u; }).catch(e => logError('auth-init', e));
    return () => { cancelled = true; unsub?.(); };
  }, [ready, reloadData, syncNow]);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings(prev => { const next = { ...prev, ...patch }; void repo.saveSettings(next); return next; });
  }, []);

  const toggleFavourite = useCallback(async (gameId: string) => {
    const p = profileRef.current;
    const favourites = p.favourites.includes(gameId) ? p.favourites.filter(f => f !== gameId) : [...p.favourites, gameId];
    setProfile(await repo.saveProfile({ ...p, favourites }));
  }, []);

  const updateProfile = useCallback(async (patch: Partial<Pick<Profile, 'displayName' | 'avatar'>>) => {
    const p = profileRef.current;
    const displayName = patch.displayName !== undefined ? sanitizeName(patch.displayName) || p.displayName : p.displayName;
    setProfile(await repo.saveProfile({ ...p, ...patch, displayName }));
  }, []);

  const finishSession = useCallback(async (g: GameManifest, startedAt: number, durationMs: number) => {
    if (durationMs < 3000) return;
    let p = profileRef.current;
    const prior = await repo.listSessions(p.id);
    const firstEver = !prior.some(s => s.gameId === g.id);
    await repo.recordSession({ id: `${p.id}:${startedAt}:${g.id}`, profileId: p.id, gameId: g.id, startedAt, durationMs });

    let xp = xpForSession(durationMs) + (firstEver ? XP_FIRST_PLAY : 0);
    // score straight from the game's own save data
    if (g.hasScore) {
      const sv = await repo.getSave(g.id);
      const score = sv ? extractScore(g.id, sv.payload) : null;
      if (score !== null && score > 0 && (await repo.submitScore(p.id, g.id, score))) { xp += XP_NEW_BEST; toast(`New best in ${g.name}: ${Math.round(score).toLocaleString()}`, 'success'); }
    }
    const allSessions = [...prior, { id: 'x', profileId: p.id, gameId: g.id, startedAt, durationMs }];
    const best: Record<string, number> = {};
    for (const s of await repo.listScores(p.id)) best[s.gameId] = s.score;
    const stats: Stats = {
      totalPlayMs: p.totalPlayMs + durationMs, sessions: allSessions.length, gamesPlayed: [...new Set(allSessions.map(s => s.gameId))],
      bestScores: best, favouriteCount: p.favourites.length, longestSessionMs: Math.max(...allSessions.map(s => s.durationMs)),
      installedGames: gamesRef.current.filter(x => !x.disabled).length,
    };
    p = { ...p, xp: p.xp + xp, totalPlayMs: p.totalPlayMs + durationMs };
    for (let round = 0; round < 3; round++) { // achievements can grant XP which unlocks level-based ones
      const unlocked = evaluateAchievements(stats, { ...p, level: Math.floor(Math.sqrt(p.xp / 100)) + 1 });
      if (!unlocked.length) break;
      p = { ...p, xp: p.xp + unlocked.reduce((a, u) => a + u.xp, 0), achievements: [...p.achievements, ...unlocked.map(u => u.id)] };
      unlocked.forEach(u => toast(`Achievement unlocked: ${u.title} ${u.badge}`, 'success'));
    }
    const before = profileRef.current.level;
    const saved = await repo.saveProfile(p);
    setProfile(saved); setSessions(await repo.listSessions(saved.id)); setScores(await repo.listScores(saved.id));
    if (saved.level > before) toast(`Level up! You are now level ${saved.level}`, 'success');
    void syncNow();
  }, [toast, syncNow]);

  const signedIn = useCallback(async (u: CloudUser) => { setUser(u); userRef.current = u; }, []);
  const signedOut = useCallback(async () => { setUser(null); userRef.current = null; await repo.setActiveProfileId(repo.GUEST_ID); await reloadData(); }, [reloadData]);

  const value = useMemo<Ctx>(() => ({
    ready, games, settings, profile, sessions, scores, online, user, sync, toasts, bootError,
    toast, updateSettings, toggleFavourite, updateProfile, finishSession, reloadGames, reloadData, syncNow, signedIn, signedOut,
  }), [ready, games, settings, profile, sessions, scores, online, user, sync, toasts, bootError, toast, updateSettings, toggleFavourite, updateProfile, finishSession, reloadGames, reloadData, syncNow, signedIn, signedOut]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
export { ACHIEVEMENTS };

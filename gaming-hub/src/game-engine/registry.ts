import type { GameManifest } from '../types';
import { del, getAll, put } from '../database/db';
import { isDesktop } from '../services/platform';

/** Metadata edits / enable flags the admin screen stores locally for any game (built-in or user-added). */
export interface GameOverride { id: string; name?: string; description?: string; category?: string; disabled?: boolean }

const REQUIRED = ['id', 'name', 'version', 'entry', 'thumbnail'] as const;
const ID_RE = /^[a-z0-9][a-z0-9-]{1,47}$/;

export function validateManifest(m: unknown): m is GameManifest {
  if (!m || typeof m !== 'object') return false;
  const o = m as Record<string, unknown>;
  if (!REQUIRED.every(k => typeof o[k] === 'string' && (o[k] as string).length > 0)) return false;
  if (!ID_RE.test(o.id as string)) return false;
  const entry = o.entry as string;
  return !entry.startsWith('/') && !entry.includes('..') && !/^[a-z]+:/i.test(entry);
}

async function loadBuiltin(): Promise<GameManifest[]> {
  const res = await fetch('./games/registry.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`registry.json ${res.status}`);
  const data = (await res.json()) as { games: GameManifest[] };
  return data.games.filter(validateManifest).map(g => ({ ...g, baseUrl: `games/${g.id}/`, builtin: true }));
}

async function loadUserGames(): Promise<GameManifest[]> {
  if (!isDesktop()) return [];
  try {
    const list = await window.gameverseDesktop!.listUserGames();
    return list.filter(validateManifest).map(g => ({ ...(g as unknown as GameManifest), baseUrl: `user-games/${(g as { id: string }).id}/`, builtin: false }));
  } catch { return []; }
}

export async function loadRegistry(): Promise<GameManifest[]> {
  const [builtin, user, overrides] = await Promise.all([loadBuiltin(), loadUserGames(), getAll<GameOverride>('games')]);
  const byId = new Map<string, GameManifest>();
  for (const g of [...builtin, ...user]) byId.set(g.id, g);       // user-added with same id replaces (= update)
  return [...byId.values()].map(g => {
    const o = overrides.find(x => x.id === g.id);
    return o ? { ...g, ...(o.name ? { name: o.name } : {}), ...(o.description ? { description: o.description } : {}), ...(o.category ? { category: o.category } : {}), disabled: !!o.disabled } : g;
  }).sort((a, b) => a.name.localeCompare(b.name));
}
export async function setOverride(o: GameOverride): Promise<void> { await put('games', o); }
export async function clearOverride(id: string): Promise<void> { await del('games', id); }

export function gameUrl(g: GameManifest, volume: number): string {
  return `${g.baseUrl}${g.entry}?gv_game=${encodeURIComponent(g.id)}&gv_volume=${volume}`;
}
export const thumbUrl = (g: GameManifest): string => `${g.baseUrl}${g.thumbnail}`;
export const iconUrl = (g: GameManifest): string => (g.icon ? `${g.baseUrl}${g.icon}` : './logo.svg');

/** Direct access to a game's namespaced localStorage keys (same origin as the hub; see gameverse-bridge.js). */
let activeGame: string | null = null;
export const setActiveGame = (id: string | null): void => { activeGame = id; };
export const isActiveGame = (id: string): boolean => activeGame === id;
const prefix = (id: string) => `gv:${id}:`;

export function applySaveToLocalStorage(gameId: string, payload: Record<string, string>): void {
  try {
    for (const [k, v] of Object.entries(payload)) if (typeof v === 'string') localStorage.setItem(prefix(gameId) + k, v);
  } catch { /* storage blocked */ }
}
export function readGameStorage(gameId: string): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(prefix(gameId))) out[k.slice(prefix(gameId).length)] = localStorage.getItem(k) ?? ''; }
  } catch { /* ignore */ }
  return out;
}
export function clearGameStorage(gameId: string): number {
  let n = 0;
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(prefix(gameId))) keys.push(k); }
    keys.forEach(k => { localStorage.removeItem(k); n++; });
  } catch { /* ignore */ }
  return n;
}

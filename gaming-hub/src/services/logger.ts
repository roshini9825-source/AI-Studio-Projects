/** Local error log (ring buffer in localStorage). Nothing leaves the device. */
const KEY = 'gv_error_log';
export interface LogEntry { at: number; scope: string; message: string }
export function logError(scope: string, err: unknown): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[gameverse:${scope}]`, message);
  try {
    const list: LogEntry[] = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    list.push({ at: Date.now(), scope, message: message.slice(0, 300) });
    localStorage.setItem(KEY, JSON.stringify(list.slice(-100)));
  } catch { /* ignore */ }
}
export function readLog(): LogEntry[] { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } }
export function clearLog(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

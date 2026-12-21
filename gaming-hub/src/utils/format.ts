export function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}
export function formatNumber(n: number): string { return new Intl.NumberFormat().format(Math.round(n)); }
export function timeAgo(ts: number): string {
  const d = Date.now() - ts;
  if (d < 60000) return 'just now';
  if (d < 3600000) return `${Math.floor(d / 60000)} min ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)} h ago`;
  return `${Math.floor(d / 86400000)} d ago`;
}
export function sanitizeName(raw: string): string {
  return raw.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40);
}
export function isValidEmail(e: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 254; }
export function deviceId(): string {
  try {
    let id = localStorage.getItem('gv_device_id');
    if (!id) { id = (crypto.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now()).slice(0, 36); localStorage.setItem('gv_device_id', id); }
    return id;
  } catch { return 'ephemeral'; }
}

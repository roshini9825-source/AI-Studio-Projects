import { useEffect, useState } from 'react';
import { FolderPlus, Trash2 } from 'lucide-react';
import { useApp } from '../state';
import { clearOverride, setOverride } from '../game-engine/registry';
import { isDesktop } from '../services/platform';
import { formatBytes } from '../utils/format';
import { Modal } from '../components/ui';
import type { GameManifest } from '../types';

type Check = 'checking' | 'ok' | 'missing';

export default function AdminPage() {
  const { games, reloadGames, toast } = useApp();
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [edit, setEdit] = useState<GameManifest | null>(null);
  const [form, setForm] = useState({ name: '', description: '', category: '' });

  useEffect(() => { (async () => {
    const next: Record<string, Check> = {};
    await Promise.all(games.map(async g => {
      try { const [a, b] = await Promise.all([fetch(`${g.baseUrl}${g.entry}`), fetch(`${g.baseUrl}${g.thumbnail}`)]); next[g.id] = a.ok && b.ok ? 'ok' : 'missing'; } catch { next[g.id] = 'missing'; }
    }));
    setChecks(next);
  })(); }, [games]);

  const toggle = async (g: GameManifest) => { await setOverride({ id: g.id, name: g.name, description: g.description, category: g.category, disabled: !g.disabled }); await reloadGames(); };
  const save = async () => { if (!edit) return; await setOverride({ id: edit.id, name: form.name.trim() || edit.name, description: form.description.trim() || edit.description, category: form.category.trim() || edit.category, disabled: edit.disabled }); setEdit(null); await reloadGames(); toast('Metadata saved', 'success'); };
  const importFolder = async () => {
    const r = await window.gameverseDesktop!.importGameFolder();
    if (r.ok) { await reloadGames(); toast(`Game "${r.id}" installed`, 'success'); } else if (r.error) toast(r.error, 'error');
  };
  const removeUser = async (g: GameManifest) => { if (!window.confirm(`Remove ${g.name}? Its files are deleted from this device (saves are kept).`)) return; await window.gameverseDesktop!.removeUserGame(g.id); await clearOverride(g.id); await reloadGames(); };

  return (
    <div className="page">
      <div className="row between wrap"><div><h1>Game management</h1><p className="muted">Integration status of every game in the registry. Built-in games ship inside the app; they can be disabled but not deleted.</p></div>
        {isDesktop() && <button className="btn primary" onClick={() => void importFolder()}><FolderPlus size={16} /> Add game from folder…</button>}</div>
      {!isDesktop() && <div className="card muted small" style={{ marginBottom: 16 }}>Adding or removing game packages is available in the Windows app (it needs access to the local games folder). On this platform you can enable/disable games and edit their metadata. To add a game for all platforms, place its built folder under <code>games/&lt;id&gt;/</code> in the repository and rebuild.</div>}
      <div className="card" style={{ overflowX: 'auto' }}><table className="table"><thead><tr><th>Game</th><th>Id</th><th>Version</th><th>Source</th><th>Size</th><th>Controls</th><th>Files</th><th>Enabled</th><th /></tr></thead><tbody>
        {games.map(g => <tr key={g.id}>
          <td>{g.name}<div className="muted small">{g.category}</div></td><td><code>{g.id}</code></td><td>{g.version}</td><td>{g.builtin ? 'Bundled' : 'User-added'}</td><td>{g.sizeBytes ? formatBytes(g.sizeBytes) : '—'}</td><td className="small">{g.controls.join(', ')}</td>
          <td><span className={`pill ${checks[g.id] === 'ok' ? 'ok' : checks[g.id] === 'missing' ? 'bad' : 'off'}`}>{checks[g.id] === 'ok' ? 'Entry + thumbnail found' : checks[g.id] === 'missing' ? 'Files missing' : 'Checking…'}</span></td>
          <td><button className="btn sm" onClick={() => void toggle(g)}>{g.disabled ? 'Enable' : 'Disable'}</button></td>
          <td className="row"><button className="btn sm" onClick={() => { setEdit(g); setForm({ name: g.name, description: g.description, category: g.category }); }}>Edit</button>{!g.builtin && isDesktop() && <button className="btn sm danger" aria-label={`Remove ${g.name}`} onClick={() => void removeUser(g)}><Trash2 size={13} /></button>}</td>
        </tr>)}</tbody></table></div>
      {edit && <Modal title={`Edit ${edit.name}`} onClose={() => setEdit(null)}><div className="col">
        <label className="field">Display name<input value={form.name} maxLength={60} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field">Category<input value={form.category} maxLength={30} onChange={e => setForm({ ...form, category: e.target.value })} /></label>
        <label className="field">Description<input value={form.description} maxLength={300} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
        <div className="row"><button className="btn primary" onClick={() => void save()}>Save</button><button className="btn" onClick={async () => { await clearOverride(edit.id); setEdit(null); await reloadGames(); }}>Reset to original</button></div></div></Modal>}
    </div>
  );
}

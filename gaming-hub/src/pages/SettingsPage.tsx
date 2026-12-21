import { useEffect, useState } from 'react';
import { Download, Maximize, Trash2 } from 'lucide-react';
import { useApp } from '../state';
import { approxUsage } from '../database/db';
import * as repo from '../database/repo';
import { clearGameStorage } from '../services/gameStorage';
import { clearLog, readLog } from '../services/logger';
import { isDesktop, isNative, platformName } from '../services/platform';
import { formatBytes } from '../utils/format';

const SIZES: Array<[number, number]> = [[1280, 720], [1600, 900], [1920, 1080]];

export default function SettingsPage() {
  const { settings, updateSettings, games, toast, reloadData } = useApp();
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [version, setVersion] = useState('1.0.0');
  const [log, setLog] = useState(readLog());
  const [confirmWipe, setConfirmWipe] = useState(false);
  useEffect(() => { void approxUsage().then(setUsage); if (isDesktop()) void window.gameverseDesktop!.version().then(setVersion); }, []);

  const exportBackup = async () => {
    const data = { app: 'Gaming Verse', version, exportedAt: new Date().toISOString(), profiles: await repo.listProfiles(), scores: await repo.listScores(), saves: await repo.listSaves() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `playnova-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  const resetGame = async (id: string, name: string) => {
    if (!window.confirm(`Delete ALL saved progress for ${name} on this device? This cannot be undone.`)) return;
    clearGameStorage(id); await repo.deleteSave(id); toast(`${name} progress deleted`);
  };
  const wipe = async () => { await repo.wipeLocalData(); Object.keys(localStorage).filter(k => k.startsWith('gv:')).forEach(k => localStorage.removeItem(k)); await reloadData(); setConfirmWipe(false); toast('All local data deleted'); };

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <h1>Settings</h1>
      <section className="section"><div className="head"><h2>Audio</h2></div><div className="card col">
        <label className="field">Master volume – {Math.round(settings.volume * 100)}%<input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={e => void updateSettings({ volume: Number(e.target.value) })} /></label>
        <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={settings.muted} onChange={e => void updateSettings({ muted: e.target.checked })} /> Mute all games</label>
        <p className="muted small" style={{ margin: 0 }}>Applies to every game, including while playing.</p>
      </div></section>

      <section className="section"><div className="head"><h2>Display</h2></div><div className="card col">
        <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={settings.reducedMotion} onChange={e => void updateSettings({ reducedMotion: e.target.checked })} /> Reduce hub animations</label>
        {!isDesktop() && !isNative() && <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={settings.autoFullscreen} onChange={e => void updateSettings({ autoFullscreen: e.target.checked })} /> Enter fullscreen when a game starts</label>}
        {isNative() && <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={settings.lockLandscape} onChange={e => void updateSettings({ lockLandscape: e.target.checked })} /> Lock to landscape while playing</label>}
        {isDesktop() && <div className="col" style={{ gap: 8 }}><span className="muted small">Window size</span><div className="row wrap">
          {SIZES.map(([w, h]) => <button key={w} className="btn sm" onClick={() => void window.gameverseDesktop!.setWindowSize(w, h)}>{w}×{h}</button>)}
          <button className="btn sm" onClick={() => void window.gameverseDesktop!.toggleFullscreen()}><Maximize size={14} /> Toggle fullscreen</button></div></div>}
      </div></section>

      <section className="section"><div className="head"><h2>Controls &amp; language</h2></div><div className="card col">
        <p className="muted small" style={{ margin: 0 }}>Each game has its own control scheme: use its in-game help or controls screen. Keyboard and mouse work on Windows; touch works on Android in games that list "touch" support (shown in the Admin view).</p>
        <p style={{ margin: 0 }}>Language: <b>English</b> <span className="muted small">(the only language available in this version)</span></p>
      </div></section>

      <section className="section"><div className="head"><h2>Storage</h2></div><div className="card col">
        <div className="muted small">{usage ? `Using about ${formatBytes(usage.usage)} of ${formatBytes(usage.quota)} available browser storage.` : 'Storage usage is not reported on this platform.'} Games themselves are bundled with the app.</div>
        <table className="table"><tbody>{games.map(g => <tr key={g.id}><td>{g.name}</td><td style={{ textAlign: 'right' }}><button className="btn sm danger" onClick={() => void resetGame(g.id, g.name)}><Trash2 size={13} /> Delete save</button></td></tr>)}</tbody></table>
        <div className="row wrap">
          {!isNative() && <button className="btn" onClick={() => void exportBackup()}><Download size={15} /> Export backup (JSON)</button>}
          {!confirmWipe ? <button className="btn danger" onClick={() => setConfirmWipe(true)}>Delete all local data…</button>
            : <><span className="small">Really delete profile, scores and every game save?</span><button className="btn danger" onClick={() => void wipe()}>Yes, delete everything</button><button className="btn" onClick={() => setConfirmWipe(false)}>Cancel</button></>}
        </div>
      </div></section>

      <section className="section"><div className="head"><h2>About</h2></div><div className="card col">
        <div>Gaming Verse <b>v{version}</b> · running on <b>{platformName()}</b></div>
        <label className="row"><input type="checkbox" style={{ width: 'auto' }} checked={settings.developerMode} onChange={e => void updateSettings({ developerMode: e.target.checked })} /> Developer mode (shows Game management)</label>
        <details><summary className="muted small">Local error log ({log.length})</summary>
          <div className="small" style={{ maxHeight: 160, overflow: 'auto', marginTop: 8 }}>{log.length ? log.slice().reverse().map((l, i) => <div key={i} className="muted">{new Date(l.at).toLocaleString()} · {l.scope}: {l.message}</div>) : 'No errors recorded.'}</div>
          {log.length > 0 && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => { clearLog(); setLog([]); }}>Clear log</button>}
        </details>
      </div></section>
    </div>
  );
}

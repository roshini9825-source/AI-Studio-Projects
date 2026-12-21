import { useEffect, useState } from 'react';
import { useApp } from '../state';
import { firebaseConfigured } from '../firebase/client';
import { fetchLeaderboard, type BoardRow } from '../firebase/cloud';
import { listProfiles, listScores } from '../database/repo';
import { formatNumber } from '../utils/format';
import { logError } from '../services/logger';
import type { ScoreRecord } from '../types';

export default function LeaderboardPage() {
  const { games, online, user, scores } = useApp();
  const scored = games.filter(g => g.hasScore && !g.disabled);
  const [gid, setGid] = useState(scored[0]?.id ?? '');
  const [tab, setTab] = useState<'local' | 'global'>('local');
  const [local, setLocal] = useState<(ScoreRecord & { name: string })[]>([]);
  const [global, setGlobal] = useState<BoardRow[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => { (async () => {
    const names = new Map((await listProfiles()).map(p => [p.id, p.displayName]));
    setLocal((await listScores()).filter(s => s.gameId === gid).map(s => ({ ...s, name: names.get(s.profileId) ?? 'Player' })));
  })(); }, [gid, scores]);

  useEffect(() => {
    if (tab !== 'global' || !gid || !online || !firebaseConfigured) return;
    let off = false; setGlobal(null); setErr('');
    fetchLeaderboard(gid).then(r => { if (!off) setGlobal(r); }).catch(e => { logError('leaderboard', e); if (!off) setErr('Could not load global rankings right now.'); });
    return () => { off = true; };
  }, [tab, gid, online]);

  if (!scored.length) return <div className="page empty"><h2>Leaderboard</h2><p>No installed game reports scores.</p></div>;
  return (
    <div className="page">
      <h1>Leaderboard</h1>
      <p className="muted">Scores are read from each game's own save data. Games without a score system (Aurelia Chess, Skyline Slinger) are not ranked.</p>
      <div className="row wrap" style={{ margin: '16px 0' }}>{scored.map(g => <button key={g.id} className={`chip ${gid === g.id ? 'on' : ''}`} onClick={() => setGid(g.id)}>{g.name}</button>)}</div>
      <div className="row" style={{ marginBottom: 14 }}>
        <button className={`chip ${tab === 'local' ? 'on' : ''}`} onClick={() => setTab('local')}>On this device</button>
        <button className={`chip ${tab === 'global' ? 'on' : ''}`} onClick={() => setTab('global')}>Global</button>
      </div>
      {tab === 'local' && (local.length ? <div className="card"><table className="table"><thead><tr><th>#</th><th>Player</th><th>Best score</th></tr></thead><tbody>
        {local.map((s, i) => <tr key={s.id}><td>{i + 1}</td><td>{s.name}</td><td>{formatNumber(s.score)}</td></tr>)}</tbody></table></div>
        : <div className="empty">No score recorded yet. Play this game and set a score.</div>)}
      {tab === 'global' && (
        !firebaseConfigured ? <div className="empty">Global rankings need cloud services, which are not configured in this build.</div>
        : !online ? <div className="empty">You're offline. Global rankings will load when you reconnect – local play and scores are unaffected.</div>
        : err ? <div className="empty">{err}</div>
        : global === null ? <div className="empty">Loading…</div>
        : global.length ? <div className="card"><table className="table"><thead><tr><th>#</th><th>Player</th><th>Best score</th></tr></thead><tbody>
          {global.map((r, i) => <tr key={r.uid} style={r.uid === user?.uid ? { background: 'rgba(124,58,237,.18)' } : undefined}><td>{i + 1}</td><td>{r.displayName}</td><td>{formatNumber(r.score)}</td></tr>)}</tbody></table>
          {!user && <p className="muted small">Sign in to have your best scores appear here.</p>}</div>
        : <div className="empty">No global scores yet.{!user && ' Sign in to be the first.'}</div>)}
    </div>
  );
}

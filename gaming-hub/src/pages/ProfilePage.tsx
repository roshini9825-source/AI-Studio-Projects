import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { useApp } from '../state';
import { AVATARS, avatarOf } from '../utils/avatars';
import { Stat } from '../components/ui';
import { formatDuration, formatNumber, timeAgo } from '../utils/format';
import { levelProgress } from '../services/progression';

export default function ProfilePage() {
  const { profile, updateProfile, sessions, games, scores, user } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.displayName);
  const lp = levelProgress(profile.xp);
  const gameName = (id: string) => games.find(g => g.id === id)?.name ?? id;
  const perGame = games.map(g => ({ g, ms: sessions.filter(s => s.gameId === g.id).reduce((a, s) => a + s.durationMs, 0), n: sessions.filter(s => s.gameId === g.id).length, best: scores.find(s => s.gameId === g.id)?.score }))
    .filter(x => x.n > 0).sort((a, b) => b.ms - a.ms);
  return (
    <div className="page">
      <div className="row wrap" style={{ gap: 22 }}>
        <div className="avatar">{avatarOf(profile.avatar)}</div>
        <div className="col grow" style={{ gap: 6 }}>
          {editing ? (
            <form className="row" onSubmit={e => { e.preventDefault(); void updateProfile({ displayName: name }); setEditing(false); }}>
              <input aria-label="Display name" value={name} maxLength={40} onChange={e => setName(e.target.value)} autoFocus style={{ maxWidth: 280 }} />
              <button className="btn primary sm" type="submit">Save</button>
            </form>
          ) : (
            <div className="row"><h1>{profile.displayName}</h1><button className="btn sm ghost" aria-label="Edit name" onClick={() => { setName(profile.displayName); setEditing(true); }}><Pencil size={14} /></button></div>
          )}
          <span className="muted">{user ? `Signed in as ${user.email}` : 'Guest profile – saved on this device'}{!user && <> · <Link to="/account" style={{ color: 'var(--accent2)' }}>create an account to sync</Link></>}</span>
          <div style={{ maxWidth: 420 }}><div className="row between small muted"><span>Level {lp.level}</span><span>{formatNumber(lp.into)} / {formatNumber(lp.need)} XP</span></div><div className="bar"><i style={{ width: `${lp.pct}%` }} /></div></div>
        </div>
      </div>
      <div className="row wrap" style={{ margin: '18px 0' }} aria-label="Choose avatar">
        {Object.entries(AVATARS).map(([k, e]) => <button key={k} className={`chip ${profile.avatar === k ? 'on' : ''}`} onClick={() => void updateProfile({ avatar: k })} aria-label={`Avatar ${k}`} aria-pressed={profile.avatar === k} style={{ fontSize: '1.3rem' }}>{e}</button>)}
      </div>
      <div className="stats">
        <Stat label="Total XP" value={formatNumber(profile.xp)} /><Stat label="Total play time" value={formatDuration(profile.totalPlayMs)} />
        <Stat label="Sessions" value={sessions.length} /><Stat label="Achievements" value={profile.achievements.length} /><Stat label="Games played" value={new Set(sessions.map(s => s.gameId)).size} />
      </div>
      <section className="section"><div className="head"><h2>Per-game statistics</h2></div>
        {perGame.length ? <div className="card"><table className="table"><thead><tr><th>Game</th><th>Sessions</th><th>Time</th><th>Best score</th></tr></thead><tbody>
          {perGame.map(x => <tr key={x.g.id}><td>{x.g.name}</td><td>{x.n}</td><td>{formatDuration(x.ms)}</td><td>{x.g.hasScore ? (x.best !== undefined ? formatNumber(x.best) : '—') : <span className="muted">n/a</span>}</td></tr>)}
        </tbody></table></div> : <div className="empty">Play a game and your statistics will appear here.</div>}
      </section>
      <section className="section"><div className="head"><h2>Game history</h2></div>
        {sessions.length ? <div className="card"><table className="table"><thead><tr><th>Game</th><th>When</th><th>Duration</th></tr></thead><tbody>
          {sessions.slice(0, 25).map(s => <tr key={s.id}><td>{gameName(s.gameId)}</td><td>{timeAgo(s.startedAt)}</td><td>{formatDuration(s.durationMs)}</td></tr>)}
        </tbody></table></div> : <div className="empty">No sessions yet.</div>}
      </section>
    </div>
  );
}

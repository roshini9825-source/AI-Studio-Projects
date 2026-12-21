import { useApp } from '../state';
import { ACHIEVEMENTS, levelProgress } from '../services/progression';
import { formatNumber } from '../utils/format';

export default function AchievementsPage() {
  const { profile, games } = useApp();
  const lp = levelProgress(profile.xp);
  const done = ACHIEVEMENTS.filter(a => profile.achievements.includes(a.id)).length;
  const general = ACHIEVEMENTS.filter(a => !a.gameId);
  const byGame = games.map(g => ({ g, list: ACHIEVEMENTS.filter(a => a.gameId === g.id) })).filter(x => x.list.length);
  const Item = ({ a }: { a: typeof ACHIEVEMENTS[number] }) => {
    const got = profile.achievements.includes(a.id);
    return <div className={`card ach ${got ? '' : 'locked'}`}><div className="badge" aria-hidden>{a.badge}</div><div className="col" style={{ gap: 2 }}><b>{a.title}</b><span className="muted small">{a.description}</span><span className="small" style={{ color: got ? 'var(--ok)' : 'var(--muted)' }}>{got ? 'Unlocked' : 'Locked'}{a.xp ? ` · +${a.xp} XP` : ''}</span></div></div>;
  };
  return (
    <div className="page">
      <h1>Achievements</h1>
      <div className="card" style={{ margin: '16px 0 8px' }}>
        <div className="row between"><div><span className="muted small">Player level</span><div className="display" style={{ fontSize: '2.2rem', fontWeight: 700 }}>{lp.level}</div></div><div className="muted small" style={{ textAlign: 'right' }}>{formatNumber(profile.xp)} XP total<br />{done} / {ACHIEVEMENTS.length} achievements</div></div>
        <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${lp.pct}%` }} /></div>
        <p className="muted small" style={{ marginBottom: 0 }}>Earn XP from playing time (1 XP per 30 s, +25 per session of 1+ min), trying a game for the first time, new best scores and achievements.</p>
      </div>
      <section className="section"><div className="head"><h2>General</h2></div><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px,1fr))' }}>{general.map(a => <Item key={a.id} a={a} />)}</div></section>
      {byGame.map(({ g, list }) => <section className="section" key={g.id}><div className="head"><h2>{g.name}</h2></div><div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px,1fr))' }}>{list.map(a => <Item key={a.id} a={a} />)}</div></section>)}
    </div>
  );
}

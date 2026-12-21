import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../state';
import { GameCard, Stat } from '../components/ui';
import { Mascot } from '../components/Mascot';
import { thumbUrl } from '../game-engine/registry';
import { catEmoji, tileColor } from '../utils/avatars';
import { formatDuration, formatNumber, timeAgo } from '../utils/format';
import { levelProgress } from '../services/progression';

export default function Home() {
  const { games, sessions, profile, scores } = useApp();
  const nav = useNavigate();
  const active = games.filter(g => !g.disabled);
  const recent = useMemo(() => {
    const seen = new Set<string>(); const out: { g: typeof active[number]; at: number }[] = [];
    for (const s of sessions) { if (seen.has(s.gameId)) continue; const g = active.find(x => x.id === s.gameId); if (g) { seen.add(s.gameId); out.push({ g, at: s.startedAt }); } }
    return out.slice(0, 6);
  }, [sessions, active]);
  const featured = recent[0]?.g ?? active[0];
  const playedIds = new Set(sessions.map(s => s.gameId));
  const fresh = active.filter(g => !playedIds.has(g.id));
  const cats = [...new Set(active.map(g => g.category))];
  const lp = levelProgress(profile.xp);
  const bestTotal = scores.reduce((a, s) => a + s.score, 0);

  if (!active.length) return <div className="page empty"><h2>No games yet</h2><p>Ask a grown-up to turn on Developer mode in Settings to add games.</p></div>;
  return (
    <div className="page">
      <div className="greet">
        <Mascot />
        <div className="grow"><h1>Hi, {profile.displayName}! 👋</h1><p className="muted" style={{ margin: '4px 0 0' }}>Pick a game and let's play!</p></div>
        <Link to="/achievements" className="levelbadge" aria-label={`Level ${lp.level}`}><span className="small muted">Level</span><b>{lp.level}</b><div className="bar" style={{ height: 12, marginTop: 4 }}><i style={{ width: `${lp.pct}%` }} /></div></Link>
      </div>

      <div className="home-top">
        {featured && (
          <section className="hero" style={{ ['--acc' as string]: featured.accent }}>
            <div className="bg" style={{ backgroundImage: `url(${thumbUrl(featured)})` }} />
            <div className="in">
              <span className="pill">{recent[0] ? '👉 Keep playing' : '🌟 Try this one'} · {catEmoji(featured.category)} {featured.category}</span>
              <h1>{featured.name}</h1>
              <button className="btn primary" onClick={() => nav(`/play/${featured.id}`)}>▶ {recent[0] ? 'Keep playing!' : 'Play now!'}</button>
            </div>
          </section>
        )}
        <div className="stats" aria-label="Your stats">
          <Stat label="⭐ My level" value={lp.level} hint={`${formatNumber(lp.need - lp.into)} XP to level up`} />
          <Stat label="⏱️ Time played" value={formatDuration(profile.totalPlayMs)} />
          <Stat label="🎮 Games tried" value={`${playedIds.size} / ${active.length}`} />
          <Stat label="🏅 Badges" value={profile.achievements.length} hint={bestTotal ? `Best scores: ${formatNumber(bestTotal)}` : undefined} />
        </div>
      </div>

      {recent.length > 0 && (
        <section className="section"><div className="head"><h2>🕹️ Play again</h2></div>
          <div className="shelf">{recent.map(r => <div key={r.g.id}><GameCard g={r.g} /><div className="muted small" style={{ padding: '8px 6px', fontWeight: 600 }}>Played {timeAgo(r.at)}</div></div>)}</div>
        </section>
      )}

      {fresh.length > 0 && (
        <section className="section"><div className="head"><h2>🌈 Try something new</h2></div>
          <div className="shelf">{fresh.map(g => <GameCard key={g.id} g={g} />)}</div>
        </section>
      )}

      <section className="section"><div className="head"><h2>🎨 Pick a kind of game</h2></div>
        <div className="catbtns">{cats.map((c, i) => <Link key={c} to={`/library?cat=${encodeURIComponent(c)}`} style={{ ['--tile' as string]: tileColor(i) }}><span>{catEmoji(c)}</span>{c}</Link>)}</div>
      </section>
    </div>
  );
}

import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApp } from '../state';
import { GameCard } from '../components/ui';

export default function LibraryPage() {
  const { games, profile, sessions } = useApp();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? '', cat = sp.get('cat') ?? '', favOnly = sp.get('fav') === '1', sort = sp.get('sort') ?? 'name';
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const cats = [...new Set(games.filter(g => !g.disabled).map(g => g.category))];
  const lastPlayed = useMemo(() => { const m = new Map<string, number>(); for (const s of sessions) if (!m.has(s.gameId)) m.set(s.gameId, s.startedAt); return m; }, [sessions]);
  const list = games.filter(g => !g.disabled)
    .filter(g => !cat || g.category === cat)
    .filter(g => !favOnly || profile.favourites.includes(g.id))
    .filter(g => !q || `${g.name} ${g.description} ${g.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === 'recent' ? (lastPlayed.get(b.id) ?? 0) - (lastPlayed.get(a.id) ?? 0) : a.name.localeCompare(b.name));
  return (
    <div className="page">
      <h1>🎮 All my games</h1>
      <p className="muted">{games.filter(g => !g.disabled).length} games installed · all playable offline</p>
      <div className="row wrap" style={{ margin: '18px 0' }}>
        <div className="row grow" style={{ position: 'relative', minWidth: 220 }}>
          <Search size={16} style={{ position: 'absolute', left: 14, color: 'var(--muted)' }} />
          <input aria-label="Search games" placeholder="Search games…" value={q} onChange={e => set('q', e.target.value)} style={{ paddingLeft: 40 }} />
        </div>
        <select aria-label="Sort" value={sort} onChange={e => set('sort', e.target.value)} style={{ width: 'auto' }}>
          <option value="name">Sort: Name</option><option value="recent">Sort: Recently played</option>
        </select>
      </div>
      <div className="row wrap" style={{ marginBottom: 20 }}>
        <button className={`chip ${!cat && !favOnly ? 'on' : ''}`} onClick={() => { set('cat', ''); set('fav', ''); }}>All</button>
        <button className={`chip ${favOnly ? 'on' : ''}`} onClick={() => set('fav', favOnly ? '' : '1')}>★ Favourites</button>
        {cats.map(c => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => set('cat', cat === c ? '' : c)}>{c}</button>)}
      </div>
      {list.length ? <div className="grid">{list.map(g => <GameCard key={g.id} g={g} />)}</div>
        : <div className="empty">{favOnly ? 'No favourites yet – tap the heart on any game.' : 'No games match your search.'}</div>}
    </div>
  );
}

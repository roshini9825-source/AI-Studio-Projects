import { useNavigate } from 'react-router-dom';
import type { GameManifest } from '../types';
import { iconUrl, thumbUrl } from '../game-engine/registry';
import { useApp } from '../state';
import { catEmoji } from '../utils/avatars';

export function GameCard({ g }: { g: GameManifest }) {
  const nav = useNavigate(); const { profile, toggleFavourite } = useApp();
  const fav = profile.favourites.includes(g.id);
  return (
    <div className="gcard" style={{ ['--acc' as string]: g.accent }}>
      <div className="art" style={{ backgroundImage: `url(${thumbUrl(g)})` }} role="img" aria-label={`${g.name} picture`}>
        <span className="tag">{catEmoji(g.category)} {g.category}</span>
        <button className={`fav ${fav ? 'on' : ''}`} aria-label={fav ? 'Remove favourite' : 'Add favourite'} aria-pressed={fav} onClick={() => void toggleFavourite(g.id)}>{fav ? '❤️' : '🤍'}</button>
      </div>
      <div className="body">
        <div className="gcard-title">
          {g.icon && <img className="gcard-icon" src={iconUrl(g)} alt="" />}
          <h3>{g.name}</h3>
        </div>
        <p>{g.description}</p>
        <button className="btn primary playbtn" onClick={() => nav(`/play/${g.id}`)}>▶ Play!</button>
      </div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return <div className="stat"><span className="muted small">{label}</span><b>{value}</b>{hint && <span className="muted small">{hint}</span>}</div>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 14 }}><h2>{title}</h2><button className="btn sm ghost" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </div>
  );
}

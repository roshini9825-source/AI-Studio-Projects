import { Suspense, lazy, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './state';
import { avatarOf } from './utils/avatars';
import Home from './pages/Home';
import LibraryPage from './pages/LibraryPage';
import PlayPage from './pages/PlayPage';
import { ErrorBoundary } from './components/ErrorBoundary';

const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));

function Splash({ done }: { done: boolean }) {
  const { bootError } = useApp();
  return (
    <div className={`splash ${done ? 'hide' : ''}`} role="status" aria-live="polite">
      <div style={{ textAlign: 'center' }}>
        <img className="appicon" src="./logo.svg" alt="Gaming Verse icon" />
        <h1 className="display" style={{ marginTop: 20, letterSpacing: '.18em' }}>GAMING VERSE</h1>
        <div className="loadbar"><i /></div>
        <p className="small" style={{ color: '#2a2350' }}>{bootError ? `Startup problem: ${bootError}` : 'Getting your games ready…'}</p>
      </div>
    </div>
  );
}

const NAV = [
  { to: '/', ico: '🏠', label: 'Home', end: true, c: '#ffe27a' }, { to: '/library', ico: '🎮', label: 'Games', end: false, c: '#b8f0d8' },
  { to: '/achievements', ico: '⭐', label: 'Stars', end: false, c: '#ffc6dd' }, { to: '/leaderboard', ico: '🏆', label: 'Winners', end: false, c: '#c9dcff' },
  { to: '/profile', ico: '🦊', label: 'Me', end: false, c: '#e3d4ff' }, { to: '/settings', ico: '⚙️', label: 'Settings', end: false, c: '#ffd9b8' },
];

function Shell() {
  const { profile, settings } = useApp();
  return (
    <div className={`shell ${settings.reducedMotion ? 'reduced' : ''}`}>
      <aside className="side">
        <div className="brand"><img src="./logo.svg" alt="" /><b>GAMING VERSE</b></div>
        <nav className="nav" aria-label="Main">
          {NAV.map(n => <NavLink key={n.to} to={n.to} end={n.end} style={{ ['--c' as string]: n.c }}><span className="ico" aria-hidden>{n.ico}</span>{n.label}</NavLink>)}
          {settings.developerMode && <NavLink to="/admin" style={{ ['--c' as string]: '#d6d6e8' }}><span className="ico" aria-hidden>🛠️</span>Manage</NavLink>}
        </nav>
        <div className="spacer" />
        <NavLink to="/account" className="me"><span className="avatar sm">{avatarOf(profile.avatar)}</span><span><b>{profile.displayName}</b></span><span className="muted">Level {profile.level}</span></NavLink>
      </aside>
      <main className="main">
        <ErrorBoundary>
          <Suspense fallback={<p className="muted">Loading…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/achievements" element={<AchievementsPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/admin" element={settings.developerMode ? <AdminPage /> : <Navigate to="/settings" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <nav className="tabbar" aria-label="Main (portrait)">
        {[NAV[0], NAV[1], NAV[2], NAV[3], { to: '/account', ico: avatarOf(profile.avatar), label: 'Me', end: false, c: '#e3d4ff' }].map(n => <NavLink key={n.to} to={n.to} end={n.end} style={{ ['--c' as string]: n.c }}><span className="ico" aria-hidden>{n.ico}</span>{n.label}</NavLink>)}
      </nav>
    </div>
  );
}

export default function App() {
  const { ready, toasts } = useApp();
  const loc = useLocation();
  const [minShown, setMinShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMinShown(true), 900); return () => clearTimeout(t); }, []);
  const playing = loc.pathname.startsWith('/play/');
  return (
    <>
      <Splash done={ready && minShown} />
      {ready && (playing
        ? <ErrorBoundary><Routes><Route path="/play/:id" element={<PlayPage />} /></Routes></ErrorBoundary>
        : <Shell />)}
      <div className="toasts" aria-live="polite">{toasts.map(t => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </>
  );
}

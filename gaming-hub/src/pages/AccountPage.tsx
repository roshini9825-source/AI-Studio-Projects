import { useState } from 'react';
import { Cloud, LogOut, RefreshCw } from 'lucide-react';
import { useApp } from '../state';
import { firebaseConfigured } from '../firebase/client';
import { authMessage } from '../firebase/auth';
import { isValidEmail, sanitizeName, timeAgo } from '../utils/format';
import { logError } from '../services/logger';

type Mode = 'login' | 'register' | 'reset';

export default function AccountPage() {
  const { user, online, sync, syncNow, signedIn, signedOut, toast, profile } = useApp();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState('');
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    if (!isValidEmail(email)) return setMsg('Enter a valid email address.');
    if (mode !== 'reset' && pw.length < 6) return setMsg('Password must be at least 6 characters.');
    if (mode === 'register' && !sanitizeName(name)) return setMsg('Choose a display name.');
    setBusy(true);
    try {
      const a = await import('../firebase/auth');
      if (mode === 'login') { await signedIn(await a.login(email.trim(), pw)); toast('Signed in – syncing your progress', 'success'); }
      else if (mode === 'register') { await signedIn(await a.register(email.trim(), pw, sanitizeName(name))); toast('Account created – your guest progress was kept and will sync', 'success'); }
      else { await a.resetPassword(email.trim()); setMsg('If an account exists for that email, a reset link has been sent.'); }
      setPw('');
    } catch (err) { logError('auth', err); setMsg(authMessage(err)); } finally { setBusy(false); }
  };
  const out = async () => { try { await (await import('../firebase/auth')).logout(); await signedOut(); toast('Signed out. Your progress stays on this device as a guest.'); } catch (e) { logError('logout', e); toast('Could not sign out', 'error'); } };

  return (
    <div className="page" style={{ maxWidth: 560 }}>
      <h1>Account</h1>
      {!firebaseConfigured && <div className="card" style={{ marginTop: 16 }}><h3><Cloud size={16} /> Cloud sync not configured</h3><p className="muted">This build has no cloud project attached, so you're playing as <b>Guest</b>. Everything – games, saves, XP, achievements – is stored on this device. (Developers: see README → Firebase setup.)</p></div>}
      {firebaseConfigured && user && (
        <div className="card col" style={{ marginTop: 16 }}>
          <div><b>{user.displayName || profile.displayName}</b><div className="muted">{user.email}</div></div>
          <div className="row wrap"><span className={`pill ${sync.status === 'ok' ? 'ok' : sync.status === 'error' ? 'bad' : 'off'}`}>
            {sync.status === 'ok' ? `Synced ${sync.at ? timeAgo(sync.at) : ''}` : sync.status === 'syncing' ? 'Syncing…' : sync.status === 'offline' || !online ? 'Offline – will sync when connected' : sync.status === 'error' ? `Sync problem: ${sync.message}` : 'Not synced yet'}</span></div>
          <div className="row"><button className="btn" onClick={() => void syncNow()} disabled={!online || sync.status === 'syncing'}><RefreshCw size={15} /> Sync now</button><button className="btn danger" onClick={() => void out()}><LogOut size={15} /> Sign out</button></div>
          <p className="muted small" style={{ margin: 0 }}>Sync never blocks play. If cloud and device both changed a save, the newest wins and the other copy is archived locally.</p>
        </div>
      )}
      {firebaseConfigured && !user && (
        <form className="card col" style={{ marginTop: 16 }} onSubmit={e => void submit(e)} noValidate>
          <div className="row">{(['login', 'register', 'reset'] as Mode[]).map(m => <button type="button" key={m} className={`chip ${mode === m ? 'on' : ''}`} onClick={() => { setMode(m); setMsg(''); }}>{m === 'login' ? 'Sign in' : m === 'register' ? 'Create account' : 'Forgot password'}</button>)}</div>
          {mode === 'register' && <label className="field">Display name<input value={name} maxLength={40} onChange={e => setName(e.target.value)} autoComplete="nickname" /></label>}
          <label className="field">Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
          {mode !== 'reset' && <label className="field">Password<input type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
          {msg && <div role="alert" className="small" style={{ color: msg.startsWith('If an') ? 'var(--ok)' : 'var(--bad)' }}>{msg}</div>}
          <button className="btn primary" type="submit" disabled={busy || !online}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset link'}</button>
          {!online && <p className="muted small" style={{ margin: 0 }}>You're offline. You can keep playing as Guest and sign in later.</p>}
          <p className="muted small" style={{ margin: 0 }}>Prefer not to register? Just keep playing as <b>Guest</b> – all features work offline, and your progress is merged into an account if you create one later.</p>
        </form>
      )}
    </div>
  );
}

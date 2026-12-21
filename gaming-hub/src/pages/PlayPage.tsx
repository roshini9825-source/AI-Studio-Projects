import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Maximize2, Minimize2, Pause, Play, RotateCw, Save } from 'lucide-react';
import { useApp } from '../state';
import { gameUrl, iconUrl } from '../game-engine/registry';
import { updateSavePayload, putSave } from '../database/repo';
import { deviceId, formatDuration } from '../utils/format';
import { isDesktop, lockLandscape, onBackButton, setImmersive } from '../services/platform';
import { logError } from '../services/logger';
import { setActiveGame } from '../services/gameStorage';

type Phase = 'loading' | 'running' | 'paused' | 'failed';
const START_TIMEOUT_MS = 20000;

export default function PlayPage() {
  const { id } = useParams(); const nav = useNavigate();
  const { games, settings, finishSession, toast } = useApp();
  const game = games.find(g => g.id === id && !g.disabled);
  const [phase, setPhase] = useState<Phase>('loading');
  const [nonce, setNonce] = useState(0);
  const [fs, setFs] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<Phase>('loading'); phaseRef.current = phase;
  const acc = useRef({ startedAt: Date.now(), ms: 0, last: Date.now() });
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(new Map<string, string | null>());
  const flushTimer = useRef<number | undefined>(undefined);
  const volume = settings.muted ? 0 : settings.volume;

  // --- serialise game-save writes (batched) so nothing races or gets lost ---
  const flush = useCallback(() => {
    window.clearTimeout(flushTimer.current);
    const batch = [...pending.current]; pending.current.clear();
    if (!batch.length || !game) return queue.current;
    queue.current = queue.current.then(async () => { for (const [k, v] of batch) await updateSavePayload(game.id, k, v); }).catch(e => logError('save', e));
    return queue.current;
  }, [game]);

  // --- message bridge ---
  useEffect(() => {
    if (!game) return;
    const onMsg = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const d = ev.data as { source?: string; game?: string; type?: string; key?: string; value?: string | null; message?: string; data?: Record<string, string> };
      if (!d || d.source !== 'gameverse' || d.game !== game.id) return;
      if (d.type === 'ready') { setPhase(p => (p === 'loading' ? 'running' : p)); acc.current.last = Date.now(); }
      else if (d.type === 'save' && typeof d.key === 'string') { pending.current.set(d.key, d.value ?? null); window.clearTimeout(flushTimer.current); flushTimer.current = window.setTimeout(() => void flush(), 600); }
      else if (d.type === 'error') logError(`game:${game.id}`, d.message ?? 'error');
      else if (d.type === 'snapshot' && d.data) {
        const now = Date.now();
        queue.current = queue.current.then(() => putSave({ id: game.id, gameId: game.id, payload: d.data!, updatedAt: now, deviceId: deviceId(), syncedAt: 0, dirty: true }))
          .then(() => toast('Progress saved', 'success')).catch(e => { logError('snapshot', e); toast('Could not save progress', 'error'); });
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [game, flush, toast]);

  // --- play-time accounting (only while running & tab visible) ---
  useEffect(() => {
    const t = window.setInterval(() => {
      const now = Date.now();
      if (phaseRef.current === 'running' && !document.hidden) acc.current.ms += now - acc.current.last;
      acc.current.last = now; setElapsed(acc.current.ms);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  // --- startup watchdog ---
  useEffect(() => {
    if (phase !== 'loading') return;
    const t = window.setTimeout(() => { if (phaseRef.current === 'loading') { setPhase('failed'); logError(`game:${id}`, 'did not signal ready'); } }, START_TIMEOUT_MS);
    return () => window.clearTimeout(t);
  }, [phase, nonce, id]);

  useEffect(() => {
    if (!game) return;
    setActiveGame(game.id);
    const prevTitle = document.title;
    document.title = `${game.name} — Gaming Verse`;
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const prevHref = link?.getAttribute('href') ?? './logo.svg';
    const prevType = link?.getAttribute('type') ?? 'image/svg+xml';
    if (link && game.icon) {
      link.setAttribute('href', iconUrl(game));
      link.setAttribute('type', 'image/png');
    }
    return () => {
      setActiveGame(null);
      document.title = prevTitle;
      if (link) {
        link.setAttribute('href', prevHref);
        link.setAttribute('type', prevType);
      }
    };
  }, [game]);

  // --- finish / leave ---
  const finished = useRef(false);
  const finish = useCallback(async () => {
    if (finished.current || !game) return; finished.current = true;
    await flush();
    await finishSession(game, acc.current.startedAt, acc.current.ms);
  }, [game, flush, finishSession]);
  const exit = useCallback(async () => { await finish(); await lockLandscape(false); await setImmersive(false); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); nav('/library'); }, [finish, nav]);
  useEffect(() => { const h = () => { void flush(); }; window.addEventListener('pagehide', h); return () => window.removeEventListener('pagehide', h); }, [flush]);
  useEffect(() => () => { void finish(); }, [finish]);

  // --- native niceties ---
  useEffect(() => {
    if (settings.lockLandscape) void lockLandscape(true);
    void setImmersive(true);
    let off = () => {};
    void onBackButton(() => { if (document.fullscreenElement) void document.exitFullscreen(); else void exit(); }).then(o => { off = o; });
    return () => { off(); void lockLandscape(false); void setImmersive(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const h = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h);
  }, []);
  useEffect(() => { if (settings.autoFullscreen && !isDesktop()) void stageRef.current?.requestFullscreen?.().catch(() => {}); }, [settings.autoFullscreen]);

  // --- live volume ---
  useEffect(() => { iframeRef.current?.contentWindow?.postMessage({ source: 'gameverse-hub', type: 'volume', value: volume }, '*'); }, [volume, phase]);

  const toggleFs = async () => {
    try {
      if (isDesktop()) setFs(await window.gameverseDesktop!.toggleFullscreen());
      else if (document.fullscreenElement) await document.exitFullscreen(); else await stageRef.current?.requestFullscreen();
    } catch (e) { logError('fullscreen', e); toast('Fullscreen is not available here', 'error'); }
  };
  const saveNow = () => iframeRef.current?.contentWindow?.postMessage({ source: 'gameverse-hub', type: 'snapshot' }, '*');
  const retry = () => { setPhase('loading'); setNonce(n => n + 1); acc.current.last = Date.now(); };

  if (!game) return <div className="page empty" style={{ margin: 40 }}><h2>Game not found</h2><p>This game is not installed or has been disabled.</p><button className="btn primary" onClick={() => nav('/library')}>Back to library</button></div>;
  const paused = phase === 'paused';
  return (
    <div className="player" ref={stageRef} style={{ ['--acc' as string]: game.accent }}>
      <div className="bar-top">
        <button className="btn sm" onClick={() => void exit()} aria-label="Back to Gaming Verse"><ArrowLeft size={16} /> Hub</button>
        {game.icon && <img className="gameicon" src={iconUrl(game)} alt="" />}
        <b className="display grow" style={{ fontSize: '1.15rem' }}>{game.name}</b>
        <span className="muted small" aria-label="Session time">{formatDuration(elapsed)}</span>
        <button className="btn sm" onClick={saveNow} disabled={phase !== 'running'}><Save size={15} /> Save</button>
        <button className="btn sm" onClick={() => setPhase(paused ? 'running' : 'paused')} disabled={phase === 'loading' || phase === 'failed'}>
          {paused ? <><Play size={15} /> Resume</> : <><Pause size={15} /> Pause</>}
        </button>
        <button className="btn sm" onClick={() => void toggleFs()} aria-label="Toggle fullscreen">{fs ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
      </div>
      <div className="stage">
        <iframe key={nonce} ref={iframeRef} title={game.name} src={gameUrl(game, volume)}
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms" allow="fullscreen; autoplay; gamepad; accelerometer; gyroscope"
          style={{ display: paused ? 'none' : 'block' }} />
        {phase === 'loading' && <div className="overlay"><div><img className="appicon" src={iconUrl(game)} alt={`${game.name} icon`} /><h2 style={{ marginTop: 16 }}>{game.name}</h2><div className="loadbar"><i /></div><p className="muted">Getting ready…</p></div></div>}
        {paused && <div className="overlay"><div className="col" style={{ alignItems: 'center' }}><h2>Paused</h2><p className="muted small">Game rendering is frozen while paused. Progress is kept.</p><button className="btn primary" onClick={() => { acc.current.last = Date.now(); setPhase('running'); }}><Play size={16} /> Resume</button></div></div>}
        {phase === 'failed' && <div className="overlay"><div className="col" style={{ alignItems: 'center' }}><h2>This game didn't start</h2><p className="muted">Your saved progress is untouched. You can retry or go back to the library.</p><div className="row"><button className="btn primary" onClick={retry}><RotateCw size={16} /> Retry</button><button className="btn" onClick={() => void exit()}>Back to library</button></div></div></div>}
      </div>
    </div>
  );
}

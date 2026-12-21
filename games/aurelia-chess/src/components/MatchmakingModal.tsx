import { useEffect, useState } from 'react';
import { Check, KeyRound, LogIn, Play, Search, Swords, X } from 'lucide-react';
import type { MatchDoc, PlayerProfile, TimeControlKey } from '../types/chess';
import { TIME_CONTROLS } from '../types/chess';
import { fetchMyRecentMatches, updatePlayerDisplayName } from '../services/multiplayerService';

interface MatchmakingModalProps {
  profile: PlayerProfile | null;
  signingIn: boolean;
  timeControl: TimeControlKey;
  isSearching: boolean;
  searchElapsedSec: number;
  busy: boolean;
  errorText: string | null;
  onTimeControlChange: (tc: TimeControlKey) => void;
  onStartSearch: () => void;
  onCancelSearch: () => void;
  onCreatePrivateRoom: () => void;
  onJoinPrivateRoom: (code: string) => void;
  onOpenMatch: (matchId: string) => void;
  onProfileUpdated: (next: PlayerProfile) => void;
  onSignIn: () => void;
  onClose: () => void;
}

type TabKey = 'quick' | 'private' | 'active';
const TC_LIST: TimeControlKey[] = ['3+0', '5+3', '10+0'];

export function MatchmakingModal({
  profile,
  signingIn,
  timeControl,
  isSearching,
  searchElapsedSec,
  busy,
  errorText,
  onTimeControlChange,
  onStartSearch,
  onCancelSearch,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onOpenMatch,
  onProfileUpdated,
  onSignIn,
  onClose,
}: MatchmakingModalProps) {
  const [tab, setTab] = useState<TabKey>('quick');
  const [joinCode, setJoinCode] = useState('');
  const [recentMatches, setRecentMatches] = useState<MatchDoc[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile?.displayName ?? '');
  const [savingName, setSavingName] = useState(false);

  useEffect(() => {
    setNameDraft(profile?.displayName ?? '');
  }, [profile?.displayName]);

  useEffect(() => {
    if (!profile || tab !== 'active') return;
    let cancelled = false;
    setLoadingMatches(true);
    fetchMyRecentMatches(profile.userId)
      .then((list) => {
        if (!cancelled) setRecentMatches(list);
      })
      .catch(() => {
        if (!cancelled) setRecentMatches([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMatches(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile, tab]);

  const handleSaveName = async () => {
    if (!profile || !nameDraft.trim()) return;
    setSavingName(true);
    try {
      const updated = await updatePlayerDisplayName(profile.userId, nameDraft);
      onProfileUpdated({ ...profile, displayName: updated });
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#100c09]/76 p-4">
      <div className="w-full max-w-[520px] rounded-xl border border-[#d0a85c]/32 bg-[#1e1712] text-[#f3eadc]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d0a85c]/18 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Swords className="h-5 w-5 text-[#d8ae5d]" />
            <h2 className="font-display text-xl font-semibold text-[#f5ebd9]">Online Matchmaking</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close matchmaking"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#bfb098] transition-colors hover:bg-[#2c2119] hover:text-[#f5ebd9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!profile ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm leading-relaxed text-[#cfc1aa]">
              Sign in with Google to enter live two-player matchmaking, share private room codes across devices, and track your rating.
            </p>
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignIn}
              className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-6 py-2.5 text-sm font-semibold text-[#1a130d] transition-colors hover:bg-[#e3be76] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>
        ) : (
          <div className="p-6">
            {/* Compact player summary line */}
            <div className="flex items-center justify-between pb-4 border-b border-[#d0a85c]/14 text-sm">
              {editingName ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleSaveName();
                      if (e.key === 'Escape') setEditingName(false);
                    }}
                    className="min-h-[36px] flex-1 rounded-md border border-[#d0a85c]/35 bg-[#140f0c] px-3 text-sm text-[#f5ebd9]"
                    autoFocus
                  />
                  <button
                    type="button"
                    disabled={savingName}
                    onClick={() => void handleSaveName()}
                    className="inline-flex h-9 items-center gap-1 rounded-md bg-[#d0a85c] px-3 text-xs font-semibold text-[#1a130d]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate font-semibold text-[#f5ebd9]">{profile.displayName}</span>
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="text-xs text-[#c8a662] hover:text-[#e7c783] whitespace-nowrap"
                  >
                    Edit
                  </button>
                </div>
              )}
              <div className="ml-4 flex items-center gap-2 text-xs text-[#bfb098] tabular-nums shrink-0">
                <span className="font-mono-num text-[#e3c27b] font-semibold">{profile.rating}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {profile.wins}W / {profile.draws}D / {profile.losses}L
                </span>
              </div>
            </div>

            {/* Segmented tabs */}
            <div className="mt-4 grid grid-cols-3 gap-1 rounded-lg bg-[#140f0c] p-1 border border-[#d0a85c]/16">
              {(
                [
                  ['quick', 'Quick Match'],
                  ['private', 'Private Room'],
                  ['active', 'Active Games'],
                ] as [TabKey, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`min-h-[36px] rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === key ? 'bg-[#35271c] text-[#f5e3ba]' : 'text-[#b6a68d] hover:text-[#f3eadc]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {errorText && (
              <p className="mt-4 rounded-lg border border-[#c4493d]/40 bg-[#2f1917] px-3.5 py-2.5 text-xs text-[#f2b3ac]">
                {errorText}
              </p>
            )}

            {tab === 'quick' && (
              <div className="mt-5">
                <p className="text-xs text-[#bfb098]">Select time control</p>
                <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                  {TC_LIST.map((tc) => {
                    const cfg = TIME_CONTROLS[tc];
                    const selected = timeControl === tc;
                    return (
                      <button
                        key={tc}
                        type="button"
                        disabled={isSearching}
                        onClick={() => onTimeControlChange(tc)}
                        className={`flex min-h-[68px] flex-col items-center justify-center rounded-lg border transition-colors ${
                          selected
                            ? 'border-[#d8ae5d] bg-[#302318] text-[#f8e7c2]'
                            : 'border-[#d0a85c]/20 bg-[#17110d] text-[#c7b8a0] hover:border-[#d0a85c]/45'
                        } disabled:opacity-60`}
                      >
                        <span className="font-mono-num text-base font-semibold">{tc}</span>
                        <span className="mt-0.5 text-[11px] text-[#b4a48b]">
                          {cfg.label.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {isSearching ? (
                  <div className="mt-6 rounded-lg border border-[#d0a85c]/28 bg-[#16100c] p-5 text-center">
                    <p className="text-sm font-medium text-[#f5ebd9]">
                      Searching for a {timeControl} opponent...
                    </p>
                    <p className="mt-1 font-mono-num text-xs text-[#d6b672]">
                      Elapsed {Math.floor(searchElapsedSec / 60)}:
                      {(searchElapsedSec % 60).toString().padStart(2, '0')}
                    </p>
                    <p className="mt-2.5 text-xs text-[#a5957d]">
                      Waiting for another real player in the queue. You can also switch to Private Room to share a direct invite link.
                    </p>
                    <button
                      type="button"
                      onClick={onCancelSearch}
                      className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#d0a85c]/35 px-5 text-xs font-medium text-[#f3eadc] hover:bg-[#2a2018]"
                    >
                      Cancel search
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onStartSearch}
                    className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-5 text-sm font-semibold text-[#1a130d] transition-colors hover:bg-[#e3be76] disabled:opacity-60"
                  >
                    <Search className="h-4 w-4" />
                    {busy ? 'Joining queue...' : `Find ${timeControl} match`}
                  </button>
                )}
              </div>
            )}

            {tab === 'private' && (
              <div className="mt-5 space-y-6">
                <div>
                  <p className="text-sm font-medium text-[#f5ebd9]">Host a private board</p>
                  <p className="mt-1 text-xs text-[#b5a58d]">
                    Creates a six-character invite code with your selected clock ({timeControl}).
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-lg bg-[#140f0c] p-1 border border-[#d0a85c]/18">
                      {TC_LIST.map((tc) => (
                        <button
                          key={tc}
                          type="button"
                          onClick={() => onTimeControlChange(tc)}
                          className={`min-h-[34px] rounded-md px-2.5 font-mono-num text-xs font-medium ${
                            timeControl === tc
                              ? 'bg-[#35271c] text-[#f5e3ba]'
                              : 'text-[#b4a48b] hover:text-[#f3eadc]'
                          }`}
                        >
                          {tc}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={onCreatePrivateRoom}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-4 text-sm font-semibold text-[#1a130d] transition-colors hover:bg-[#e3be76] disabled:opacity-60"
                    >
                      <KeyRound className="h-4 w-4" />
                      Create room
                    </button>
                  </div>
                </div>

                <div className="border-t border-[#d0a85c]/14 pt-5">
                  <p className="text-sm font-medium text-[#f5ebd9]">Join with invite code</p>
                  <div className="mt-3 flex items-center gap-2.5">
                    <input
                      type="text"
                      maxLength={16}
                      placeholder="e.g. K7M2P9"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCode.trim()) {
                          onJoinPrivateRoom(joinCode);
                        }
                      }}
                      className="min-h-[42px] flex-1 rounded-lg border border-[#d0a85c]/30 bg-[#140f0c] px-3.5 font-mono-num text-sm tracking-widest text-[#f5ebd9] placeholder:tracking-normal placeholder:text-[#7d6e59]"
                    />
                    <button
                      type="button"
                      disabled={busy || joinCode.trim().length < 4}
                      onClick={() => onJoinPrivateRoom(joinCode)}
                      className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#d0a85c]/40 bg-[#2a2018] px-5 text-sm font-medium text-[#f5ebd9] transition-colors hover:bg-[#382b20] disabled:opacity-45"
                    >
                      Join
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'active' && (
              <div className="mt-5">
                {loadingMatches ? (
                  <p className="py-8 text-center text-xs text-[#b5a58d]">Loading active matches...</p>
                ) : recentMatches.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#a5957d]">
                    No active online matches right now.
                  </p>
                ) : (
                  <div className="aurelia-scroll max-h-[260px] divide-y divide-[#d0a85c]/14 overflow-y-auto">
                    {recentMatches.map((m) => {
                      const amWhite = m.whitePlayerId === profile.userId;
                      const oppName = amWhite
                        ? m.blackPlayerName || 'Waiting for player'
                        : m.whitePlayerName;
                      const myTurn =
                        m.status === 'active' &&
                        ((amWhite && m.turn === 'w') || (!amWhite && m.turn === 'b'));
                      return (
                        <div key={m.matchId} className="flex items-center justify-between py-3 gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#f5ebd9]">
                              vs. {oppName}
                            </p>
                            <p className="mt-0.5 text-xs text-[#b4a48b] tabular-nums">
                              {m.timeControl} · {m.mode === 'private' ? `Room ${m.matchId}` : m.mode} ·{' '}
                              {m.status === 'waiting'
                                ? 'Waiting'
                                : myTurn
                                  ? 'Your turn'
                                  : 'Opponent turn'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenMatch(m.matchId)}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#33261b] px-3.5 text-xs font-medium text-[#f5e3ba] hover:bg-[#433224] whitespace-nowrap shrink-0"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Resume
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

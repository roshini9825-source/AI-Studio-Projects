import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Eye,
  LogIn,
  Play,
  Plus,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  BracketSlot,
  LocalTournament,
  PlayerProfile,
  TimeControlKey,
  TournamentDoc,
  TournamentEntryDoc,
} from '../types/chess';
import {
  createLocalCup,
  createTournament,
  createTournamentTiebreak,
  deleteLocalCup,
  deleteOpenTournament,
  fetchTournamentEntries,
  joinTournament,
  leaveTournament,
  loadLocalTournaments,
  startOnlineTournament,
} from '../services/tournamentService';
import { fetchLeaderboard } from '../services/multiplayerService';

interface TournamentsModalProps {
  profile: PlayerProfile | null;
  signingIn: boolean;
  tournaments: TournamentDoc[];
  initialTournamentId: string | null;
  initialLocalCupId: string | null;
  onSignIn: () => void;
  onOpenOnlineMatch: (matchId: string) => void;
  onStartLocalCupMatch: (cup: LocalTournament, slot: BracketSlot) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type TabKey = 'online' | 'local' | 'leaderboard' | 'create';
const TC_LIST: TimeControlKey[] = ['3+0', '5+3', '10+0'];

function BracketView({
  bracket,
  maxPlayers,
  currentUid,
  isLocal,
  onPlaySlot,
  onWatchSlot,
}: {
  bracket: BracketSlot[];
  maxPlayers: 4 | 8;
  currentUid: string | null;
  isLocal: boolean;
  onPlaySlot: (slot: BracketSlot) => void;
  onWatchSlot?: (slot: BracketSlot) => void;
}) {
  const rounds = maxPlayers === 8 ? [1, 2, 3] : [1, 2];
  const roundLabels = maxPlayers === 8 ? ['Quarterfinals', 'Semifinals', 'Final'] : ['Semifinals', 'Final'];

  return (
    <div
      className={`grid gap-4 overflow-x-auto pb-2 ${
        maxPlayers === 8 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'
      }`}
    >
      {rounds.map((r, rIdx) => {
        const slots = bracket.filter((s) => s.round === r);
        return (
          <div key={r} className="flex flex-col gap-3 min-w-[200px]">
            <p className="text-xs font-medium text-[#d8b873]">{roundLabels[rIdx]}</p>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {slots.map((slot) => {
                const isParticipant =
                  isLocal ||
                  (Boolean(currentUid) &&
                    (slot.whiteId === currentUid || slot.blackId === currentUid));
                const canPlay =
                  (slot.status === 'active' || slot.status === 'ready') &&
                  Boolean(slot.whiteId) &&
                  Boolean(slot.blackId) &&
                  isParticipant;
                const canWatch =
                  !isLocal && !isParticipant && slot.status === 'active' && Boolean(slot.matchId);
                const whiteWon = slot.status === 'finished' && slot.winnerId === slot.whiteId && Boolean(slot.whiteId);
                const blackWon = slot.status === 'finished' && slot.winnerId === slot.blackId && Boolean(slot.blackId);

                return (
                  <div
                    key={slot.matchIndex}
                    className="rounded-lg border border-[#d0a85c]/22 bg-[#16100c] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between py-1">
                      <span
                        className={`truncate ${
                          whiteWon
                            ? 'font-semibold text-[#f3d48c]'
                            : slot.whiteId
                              ? 'text-[#f2e8d8]'
                              : 'text-[#7f705b]'
                        }`}
                      >
                        {slot.whiteName || 'TBD'}
                      </span>
                      <span className="ml-2 text-[11px] text-[#9b8b72] shrink-0">
                        {whiteWon ? 'Win' : 'W'}
                      </span>
                    </div>
                    <div className="my-1 h-px bg-[#d0a85c]/14" />
                    <div className="flex items-center justify-between py-1">
                      <span
                        className={`truncate ${
                          blackWon
                            ? 'font-semibold text-[#f3d48c]'
                            : slot.blackId
                              ? 'text-[#f2e8d8]'
                              : 'text-[#7f705b]'
                        }`}
                      >
                        {slot.blackName || 'TBD'}
                      </span>
                      <span className="ml-2 text-[11px] text-[#9b8b72] shrink-0">
                        {blackWon ? 'Win' : 'B'}
                      </span>
                    </div>

                    {(canPlay || canWatch) && (
                      <div className="mt-2.5 flex items-center justify-end gap-2 pt-2 border-t border-[#d0a85c]/12">
                        {canPlay && (
                          <button
                            type="button"
                            onClick={() => onPlaySlot(slot)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[#d0a85c] px-3 text-[11px] font-semibold text-[#1a130d] hover:bg-[#e3be76]"
                          >
                            <Play className="h-3 w-3" />
                            Play
                          </button>
                        )}
                        {canWatch && onWatchSlot && (
                          <button
                            type="button"
                            onClick={() => onWatchSlot(slot)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#d0a85c]/30 px-2.5 text-[11px] font-medium text-[#e6d6bc] hover:bg-[#291f17]"
                          >
                            <Eye className="h-3 w-3" />
                            Watch
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TournamentsModal({
  profile,
  signingIn,
  tournaments,
  initialTournamentId,
  initialLocalCupId,
  onSignIn,
  onOpenOnlineMatch,
  onStartLocalCupMatch,
  onNotify,
  onClose,
}: TournamentsModalProps) {
  const [tab, setTab] = useState<TabKey>(initialLocalCupId ? 'local' : 'online');
  const [selectedOnlineId, setSelectedOnlineId] = useState<string | null>(initialTournamentId);
  const [entries, setEntries] = useState<TournamentEntryDoc[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);

  const [localCups, setLocalCups] = useState<LocalTournament[]>(() => loadLocalTournaments());
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(initialLocalCupId);
  const [localCupName, setLocalCupName] = useState('Parlor Cup');
  const [localPlayers, setLocalPlayers] = useState<[string, string, string, string]>([
    'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
  ]);
  const [localTc, setLocalTc] = useState<TimeControlKey>('5+3');

  const [cupName, setCupName] = useState('');
  const [cupSize, setCupSize] = useState<4 | 8>(4);
  const [cupTc, setCupTc] = useState<TimeControlKey>('5+3');

  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const selectedOnline = tournaments.find((t) => t.tournamentId === selectedOnlineId) ?? null;
  const selectedLocal = localCups.find((c) => c.id === selectedLocalId) ?? null;

  useEffect(() => {
    setLocalCups(loadLocalTournaments());
  }, []);

  useEffect(() => {
    if (!selectedOnline || !profile) {
      setEntries([]);
      return;
    }
    let cancelled = false;
    setLoadingEntries(true);
    fetchTournamentEntries(selectedOnline.tournamentId)
      .then((list) => {
        if (!cancelled) setEntries(list);
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingEntries(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedOnline?.tournamentId, selectedOnline?.participantCount, profile]);

  useEffect(() => {
    if (tab !== 'leaderboard' || !profile) return;
    let cancelled = false;
    setLoadingBoard(true);
    fetchLeaderboard()
      .then((list) => {
        if (!cancelled) setLeaderboard(list);
      })
      .catch(() => {
        if (!cancelled) setLeaderboard([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingBoard(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, profile]);

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErrorText(null);
    try {
      await fn();
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOnline = () =>
    runAction(async () => {
      if (!profile) return;
      const id = await createTournament(profile, cupName, cupSize, cupTc);
      setCupName('');
      setSelectedOnlineId(id);
      setTab('online');
      onNotify('Tournament created.');
    });

  const handleCreateLocal = () => {
    const cup = createLocalCup(localCupName, localPlayers, localTc);
    setLocalCups(loadLocalTournaments());
    setSelectedLocalId(cup.id);
    onNotify('Local 4-player cup ready.');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#100c09]/76 p-4">
      <div className="flex max-h-[88vh] w-full max-w-[780px] flex-col rounded-xl border border-[#d0a85c]/32 bg-[#1e1712] text-[#f3eadc]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d0a85c]/18 px-6 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[#d8ae5d]" />
            <h2 className="font-display text-xl font-semibold text-[#f5ebd9]">Tournaments</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tournaments"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#bfb098] transition-colors hover:bg-[#2c2119] hover:text-[#f5ebd9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation tabs */}
        <div className="px-6 pt-4 shrink-0">
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-[#140f0c] p-1 border border-[#d0a85c]/16">
            {(
              [
                ['online', 'Online Cups'],
                ['local', 'Local 4-Player'],
                ['leaderboard', 'Leaderboard'],
                ['create', 'Create Cup'],
              ] as [TabKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setErrorText(null);
                  if (key !== 'online') setSelectedOnlineId(null);
                  if (key !== 'local') setSelectedLocalId(null);
                }}
                className={`min-h-[36px] rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  tab === key ? 'bg-[#35271c] text-[#f5e3ba]' : 'text-[#b6a68d] hover:text-[#f3eadc]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {errorText && (
            <p className="mt-3 rounded-lg border border-[#c4493d]/40 bg-[#2f1917] px-3.5 py-2.5 text-xs text-[#f2b3ac]">
              {errorText}
            </p>
          )}
        </div>

        {/* Scrollable body */}
        <div className="aurelia-scroll flex-1 overflow-y-auto px-6 py-5">
          {/* ONLINE CUPS */}
          {tab === 'online' && !profile && (
            <div className="py-10 text-center">
              <p className="mx-auto max-w-md text-sm leading-relaxed text-[#cfc1aa]">
                Sign in with Google to browse, join, or create live knockout tournaments. You can also switch to Local 4-Player to run an offline bracket on one screen.
              </p>
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-6 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76] disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
          )}

          {tab === 'online' && profile && !selectedOnline && (
            <div>
              {tournaments.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-[#c4b59d]">No online tournaments yet.</p>
                  <button
                    type="button"
                    onClick={() => setTab('create')}
                    className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#d0a85c] px-5 text-xs font-semibold text-[#1a130d] hover:bg-[#e3be76]"
                  >
                    <Plus className="h-4 w-4" />
                    Create the first cup
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#d0a85c]/14">
                  {tournaments.map((t) => {
                    const isJoined = t.participantIds.includes(profile.userId);
                    const statusLabel =
                      t.status === 'open'
                        ? 'Open'
                        : t.status === 'active'
                          ? 'In progress'
                          : `Champion: ${t.championName}`;
                    return (
                      <div key={t.tournamentId} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#f5ebd9]">{t.name}</p>
                          <p className="mt-0.5 text-xs text-[#b5a58d] tabular-nums">
                            {t.participantCount}/{t.maxPlayers} players · {t.timeControl} · {statusLabel}
                            {isJoined ? ' · Joined' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedOnlineId(t.tournamentId)}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-[#d0a85c]/32 bg-[#281e17] px-4 text-xs font-medium text-[#f3e4c3] hover:bg-[#36281d] whitespace-nowrap shrink-0"
                        >
                          View bracket
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'online' && profile && selectedOnline && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#d0a85c]/16">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedOnlineId(null)}
                    className="inline-flex items-center gap-1 text-xs text-[#c8a662] hover:text-[#e8c986]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All cups
                  </button>
                  <h3 className="mt-1 font-display text-lg font-semibold text-[#f5ebd9]">
                    {selectedOnline.name}
                  </h3>
                  <p className="text-xs text-[#b5a58d] tabular-nums">
                    {selectedOnline.participantCount}/{selectedOnline.maxPlayers} players ·{' '}
                    {selectedOnline.timeControl} · Hosted by {selectedOnline.creatorName}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedOnline.status === 'open' &&
                    !selectedOnline.participantIds.includes(profile.userId) &&
                    selectedOnline.participantCount < selectedOnline.maxPlayers && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await joinTournament(profile, selectedOnline.tournamentId);
                            onNotify('Joined tournament.');
                          })
                        }
                        className="inline-flex min-h-[38px] items-center rounded-lg bg-[#d0a85c] px-4 text-xs font-semibold text-[#1a130d] hover:bg-[#e3be76] disabled:opacity-60"
                      >
                        Join seat
                      </button>
                    )}

                  {selectedOnline.status === 'open' &&
                    selectedOnline.participantIds.includes(profile.userId) &&
                    selectedOnline.creatorId !== profile.userId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await leaveTournament(profile.userId, selectedOnline.tournamentId);
                            onNotify('Left tournament.');
                          })
                        }
                        className="inline-flex min-h-[38px] items-center rounded-lg border border-[#d0a85c]/30 px-3.5 text-xs font-medium text-[#e5d5bc] hover:bg-[#2a2018]"
                      >
                        Leave
                      </button>
                    )}

                  {selectedOnline.status === 'open' &&
                    selectedOnline.participantCount === selectedOnline.maxPlayers &&
                    selectedOnline.participantIds.includes(profile.userId) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await startOnlineTournament(selectedOnline, profile.userId);
                            onNotify('Bracket started.');
                          })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#d0a85c] px-4 text-xs font-semibold text-[#1a130d] hover:bg-[#e3be76] disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start tournament
                      </button>
                    )}

                  {selectedOnline.status === 'open' &&
                    selectedOnline.creatorId === profile.userId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void runAction(async () => {
                            await deleteOpenTournament(selectedOnline);
                            setSelectedOnlineId(null);
                            onNotify('Tournament deleted.');
                          })
                        }
                        aria-label="Delete tournament"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#d98a82] hover:bg-[#311c1a]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                </div>
              </div>

              {selectedOnline.status === 'finished' && (
                <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#d8ae5d]/35 bg-[#292014] px-4 py-3 text-sm text-[#f7e4b6]">
                  <Crown className="h-4 w-4 text-[#e3be76] shrink-0" />
                  <span>Champion: {selectedOnline.championName}</span>
                </div>
              )}

              {selectedOnline.status === 'open' ? (
                <div className="mt-4">
                  <p className="text-xs font-medium text-[#d8b873]">
                    Registered players ({selectedOnline.participantCount}/{selectedOnline.maxPlayers})
                  </p>
                  {loadingEntries ? (
                    <p className="py-6 text-xs text-[#a5957d]">Loading roster...</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {Array.from({ length: selectedOnline.maxPlayers }).map((_, idx) => {
                        const entry = entries[idx];
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between rounded-lg border border-[#d0a85c]/16 bg-[#16100c] px-3.5 py-2.5 text-xs"
                          >
                            <span className={entry ? 'text-[#f2e8d8] font-medium' : 'text-[#7b6c57]'}>
                              {idx + 1}. {entry ? entry.displayName : 'Open seat'}
                            </span>
                            {entry && (
                              <span className="font-mono-num text-[#d4b36d]">{entry.rating}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <p className="mt-4 text-xs text-[#a5957d]">
                    Once all {selectedOnline.maxPlayers} seats are filled, any participant can launch the seeded knockout bracket.
                  </p>
                </div>
              ) : (
                <div className="mt-4">
                  <BracketView
                    bracket={selectedOnline.bracket}
                    maxPlayers={selectedOnline.maxPlayers}
                    currentUid={profile.userId}
                    isLocal={false}
                    onPlaySlot={(slot) => {
                      if (slot.matchId) onOpenOnlineMatch(slot.matchId);
                    }}
                    onWatchSlot={(slot) => {
                      if (slot.matchId) onOpenOnlineMatch(slot.matchId);
                    }}
                  />
                  {/* Tiebreak replay utility for drawn active bracket slots */}
                  {selectedOnline.status === 'active' &&
                    selectedOnline.participantIds.includes(profile.userId) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {selectedOnline.bracket
                          .filter(
                            (s) =>
                              s.status === 'active' &&
                              (s.whiteId === profile.userId || s.blackId === profile.userId),
                          )
                          .map((s) => (
                            <button
                              key={s.matchIndex}
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(async () => {
                                  const nextId = await createTournamentTiebreak(
                                    selectedOnline,
                                    s.matchIndex,
                                    profile.userId,
                                  );
                                  onOpenOnlineMatch(nextId);
                                })
                              }
                              className="text-xs text-[#c8a662] underline underline-offset-2 hover:text-[#ebd093]"
                            >
                              Start tiebreak rematch for Round {s.round} (if drawn)
                            </button>
                          ))}
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          {/* LOCAL 4-PLAYER CUP */}
          {tab === 'local' && !selectedLocal && (
            <div className="space-y-6">
              <div>
                <p className="text-sm font-semibold text-[#f5ebd9]">New pass-and-play cup</p>
                <p className="mt-0.5 text-xs text-[#b5a58d]">
                  Play two semifinals and a final right on this screen. Saved locally in your browser.
                </p>
                <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2 flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      maxLength={40}
                      value={localCupName}
                      onChange={(e) => setLocalCupName(e.target.value)}
                      placeholder="Cup name"
                      className="min-h-[40px] flex-1 rounded-lg border border-[#d0a85c]/26 bg-[#140f0c] px-3 text-sm text-[#f5ebd9]"
                    />
                    <div className="flex items-center gap-1 rounded-lg bg-[#140f0c] p-1 border border-[#d0a85c]/18">
                      {TC_LIST.map((tc) => (
                        <button
                          key={tc}
                          type="button"
                          onClick={() => setLocalTc(tc)}
                          className={`min-h-[32px] rounded-md px-2.5 font-mono-num text-xs ${
                            localTc === tc
                              ? 'bg-[#35271c] text-[#f5e3ba]'
                              : 'text-[#b4a48b] hover:text-[#f3eadc]'
                          }`}
                        >
                          {tc}
                        </button>
                      ))}
                    </div>
                  </div>
                  {localPlayers.map((name, i) => (
                    <input
                      key={i}
                      type="text"
                      maxLength={32}
                      value={name}
                      onChange={(e) => {
                        const next = [...localPlayers] as [string, string, string, string];
                        next[i] = e.target.value;
                        setLocalPlayers(next);
                      }}
                      placeholder={`Player ${i + 1}`}
                      className="min-h-[40px] rounded-lg border border-[#d0a85c]/22 bg-[#140f0c] px-3 text-sm text-[#f5ebd9]"
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleCreateLocal}
                  className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d0a85c] px-5 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76]"
                >
                  <Users className="h-4 w-4" />
                  Launch 4-player bracket
                </button>
              </div>

              {localCups.length > 0 && (
                <div className="border-t border-[#d0a85c]/16 pt-4">
                  <p className="text-xs font-medium text-[#d8b873]">Saved local cups</p>
                  <div className="mt-2 divide-y divide-[#d0a85c]/12">
                    {localCups.map((cup) => (
                      <div key={cup.id} className="flex items-center justify-between py-2.5 gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#f5ebd9]">{cup.name}</p>
                          <p className="text-xs text-[#b5a58d]">
                            {cup.timeControl} ·{' '}
                            {cup.status === 'finished' ? `Champion: ${cup.championName}` : 'In progress'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedLocalId(cup.id)}
                            className="inline-flex min-h-[34px] items-center rounded-lg border border-[#d0a85c]/30 px-3 text-xs font-medium text-[#f3e4c3] hover:bg-[#2a2018]"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => setLocalCups(deleteLocalCup(cup.id))}
                            aria-label="Delete local cup"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#d98a82] hover:bg-[#311c1a]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'local' && selectedLocal && (
            <div>
              <div className="pb-4 border-b border-[#d0a85c]/16">
                <button
                  type="button"
                  onClick={() => setSelectedLocalId(null)}
                  className="inline-flex items-center gap-1 text-xs text-[#c8a662] hover:text-[#e8c986]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All local cups
                </button>
                <h3 className="mt-1 font-display text-lg font-semibold text-[#f5ebd9]">
                  {selectedLocal.name}
                </h3>
                <p className="text-xs text-[#b5a58d]">4-player pass-and-play · {selectedLocal.timeControl}</p>
              </div>
              {selectedLocal.status === 'finished' && (
                <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[#d8ae5d]/35 bg-[#292014] px-4 py-3 text-sm text-[#f7e4b6]">
                  <Crown className="h-4 w-4 text-[#e3be76] shrink-0" />
                  <span>Champion: {selectedLocal.championName}</span>
                </div>
              )}
              <div className="mt-4">
                <BracketView
                  bracket={selectedLocal.bracket}
                  maxPlayers={4}
                  currentUid={null}
                  isLocal
                  onPlaySlot={(slot) => onStartLocalCupMatch(selectedLocal, slot)}
                />
              </div>
            </div>
          )}

          {/* LEADERBOARD */}
          {tab === 'leaderboard' && !profile && (
            <div className="py-10 text-center">
              <p className="text-sm text-[#cfc1aa]">Sign in with Google to view global ELO standings.</p>
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d0a85c] px-5 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76]"
              >
                <LogIn className="h-4 w-4" />
                Sign in with Google
              </button>
            </div>
          )}

          {tab === 'leaderboard' && profile && (
            <div>
              {loadingBoard ? (
                <p className="py-8 text-center text-xs text-[#a5957d]">Loading standings...</p>
              ) : leaderboard.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#a5957d]">No ranked players recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#d0a85c]/18 text-[#b6a68d]">
                      <tr>
                        <th className="py-2 pr-3 font-medium">#</th>
                        <th className="py-2 pr-3 font-medium">Player</th>
                        <th className="py-2 pr-3 font-medium text-right">Rating</th>
                        <th className="py-2 pr-3 font-medium text-right">W / D / L</th>
                        <th className="py-2 font-medium text-right">Cups</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d0a85c]/10">
                      {leaderboard.map((p, idx) => (
                        <tr
                          key={p.userId}
                          className={p.userId === profile.userId ? 'bg-[#2a2016]' : ''}
                        >
                          <td className="py-2.5 pr-3 font-mono-num text-[#a5957d]">{idx + 1}</td>
                          <td className="py-2.5 pr-3 font-medium text-[#f4ead9] max-w-[200px] truncate">
                            {p.displayName}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-[#e4c37c]">
                            {p.rating}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono-num text-[#cbbba2]">
                            {p.wins} / {p.draws} / {p.losses}
                          </td>
                          <td className="py-2.5 text-right font-mono-num text-[#cbbba2]">
                            {p.tournamentsWon}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CREATE ONLINE CUP */}
          {tab === 'create' && !profile && (
            <div className="py-10 text-center">
              <p className="text-sm text-[#cfc1aa]">Sign in with Google to host an online tournament.</p>
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#d0a85c] px-5 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76]"
              >
                <LogIn className="h-4 w-4" />
                Sign in with Google
              </button>
            </div>
          )}

          {tab === 'create' && profile && (
            <div className="mx-auto max-w-md space-y-5 py-2">
              <div>
                <label htmlFor="cup-name" className="block text-xs font-medium text-[#d4c5ae]">
                  Tournament name
                </label>
                <input
                  id="cup-name"
                  type="text"
                  maxLength={48}
                  placeholder="e.g. Evening Blitz Cup"
                  value={cupName}
                  onChange={(e) => setCupName(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-[#d0a85c]/28 bg-[#140f0c] px-3.5 text-sm text-[#f5ebd9] placeholder:text-[#7a6b56]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-[#d4c5ae]">Bracket size</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-[#140f0c] p-1 border border-[#d0a85c]/18">
                    {([4, 8] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setCupSize(sz)}
                        className={`min-h-[36px] rounded-md text-xs font-medium ${
                          cupSize === sz
                            ? 'bg-[#35271c] text-[#f5e3ba]'
                            : 'text-[#b4a48b] hover:text-[#f3eadc]'
                        }`}
                      >
                        {sz} players
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#d4c5ae]">Time control</p>
                  <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-[#140f0c] p-1 border border-[#d0a85c]/18">
                    {TC_LIST.map((tc) => (
                      <button
                        key={tc}
                        type="button"
                        onClick={() => setCupTc(tc)}
                        className={`min-h-[36px] rounded-md font-mono-num text-xs font-medium ${
                          cupTc === tc
                            ? 'bg-[#35271c] text-[#f5e3ba]'
                            : 'text-[#b4a48b] hover:text-[#f3eadc]'
                        }`}
                      >
                        {tc}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || cupName.trim().length < 2}
                onClick={() => void handleCreateOnline()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-5 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {busy ? 'Creating...' : 'Create online tournament'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

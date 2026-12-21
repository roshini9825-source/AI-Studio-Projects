import { Crown, Home, Play, RotateCw, Swords, Trophy } from 'lucide-react';
import type { ActiveSession } from '../types/chess';
import { describeEndReason } from '../utils/chessHelpers';

export function PauseModal({
  session,
  onResume,
  onRematch,
  onOpenMatchmaking,
  onOpenTournaments,
  onMainMenu,
}: {
  session: ActiveSession;
  onResume: () => void;
  onRematch: () => void;
  onOpenMatchmaking: () => void;
  onOpenTournaments: () => void;
  onMainMenu: () => void;
}) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#100c09]/76 p-4">
      <div className="w-full max-w-[360px] rounded-xl border border-[#d0a85c]/32 bg-[#1e1712] p-6 text-center text-[#f3eadc]">
        <h2 className="font-display text-2xl font-semibold text-[#f5ebd9]">Match Menu</h2>
        <p className="mt-1 text-xs text-[#b5a58d]">
          {session.mode === 'local'
            ? 'Local 2-Player'
            : session.mode === 'tournament'
              ? 'Tournament Match'
              : session.mode === 'private'
                ? `Private Room · ${session.matchId ?? ''}`
                : 'Ranked Online Match'}{' '}
          · {session.timeControl}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-4 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76]"
          >
            <Play className="h-4 w-4" />
            Resume
          </button>

          {session.mode === 'local' && !session.localTournamentId && (
            <button
              type="button"
              onClick={onRematch}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#d0a85c]/28 bg-[#281e17] px-4 text-sm font-medium text-[#f3eadc] hover:bg-[#35281e]"
            >
              <RotateCw className="h-4 w-4 text-[#d8ae5d]" />
              Restart match
            </button>
          )}

          {(session.tournamentId || session.localTournamentId) && (
            <button
              type="button"
              onClick={onOpenTournaments}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#d0a85c]/28 bg-[#281e17] px-4 text-sm font-medium text-[#f3eadc] hover:bg-[#35281e]"
            >
              <Trophy className="h-4 w-4 text-[#d8ae5d]" />
              View bracket
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMatchmaking}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#d0a85c]/22 bg-[#17110d] px-4 text-sm font-medium text-[#dfd2be] hover:bg-[#261d16]"
          >
            <Swords className="h-4 w-4 text-[#d8ae5d]" />
            Online matchmaking
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-[#bfb098] hover:bg-[#261d16] hover:text-[#f3eadc]"
          >
            <Home className="h-4 w-4" />
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({
  session,
  moveCount,
  onRematch,
  onOpenBracket,
  onInspectBoard,
  onMainMenu,
}: {
  session: ActiveSession;
  moveCount: number;
  onRematch: () => void;
  onOpenBracket: () => void;
  onInspectBoard: () => void;
  onMainMenu: () => void;
}) {
  const isDraw = session.winner === 'draw';
  const winnerName =
    session.winner === 'w'
      ? session.whiteName
      : session.winner === 'b'
        ? session.blackName
        : '';

  const headline = isDraw
    ? 'Draw'
    : session.endReason === 'cancelled'
      ? 'Match Cancelled'
      : `${winnerName} wins`;

  const isTournament = Boolean(session.tournamentId || session.localTournamentId);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#100c09]/76 p-4">
      <div className="w-full max-w-[400px] rounded-xl border border-[#d8ae5d]/38 bg-[#1e1712] p-7 text-center text-[#f3eadc]">
        {!isDraw && session.endReason !== 'cancelled' && (
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#d8ae5d]/40 bg-[#2a2014]">
            <Crown className="h-6 w-6 text-[#e3be76]" />
          </div>
        )}
        <h2 className="font-display text-2xl font-semibold text-[#f7ecd7] text-balance">{headline}</h2>
        <p className="mt-1.5 text-sm text-[#cfc1aa]">{describeEndReason(session.endReason)}</p>

        <div className="mt-4 flex items-center justify-center gap-3 text-xs text-[#b5a58d] tabular-nums">
          <span>{Math.ceil(moveCount / 2)} moves</span>
          <span aria-hidden="true">·</span>
          <span>{session.timeControl}</span>
          {session.ratingDelta !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`font-mono-num font-semibold ${
                  session.ratingDelta > 0
                    ? 'text-[#7fd1a8]'
                    : session.ratingDelta < 0
                      ? 'text-[#e3867c]'
                      : 'text-[#d8be8e]'
                }`}
              >
                {session.ratingDelta > 0 ? `+${session.ratingDelta}` : session.ratingDelta} ELO
              </span>
            </>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          {isTournament ? (
            <>
              {isDraw && session.localTournamentId && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-4 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76]"
                >
                  <RotateCw className="h-4 w-4" />
                  Replay tiebreak
                </button>
              )}
              <button
                type="button"
                onClick={onOpenBracket}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold ${
                  isDraw && session.localTournamentId
                    ? 'border border-[#d0a85c]/32 bg-[#281e17] text-[#f3eadc] hover:bg-[#35281e]'
                    : 'bg-[#d0a85c] text-[#1a130d] hover:bg-[#e3be76]'
                }`}
              >
                <Trophy className="h-4 w-4" />
                Return to bracket
              </button>
            </>
          ) : (
            session.myColor !== 'spectator' &&
            session.endReason !== 'cancelled' && (
              <button
                type="button"
                onClick={onRematch}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#d0a85c] px-4 text-sm font-semibold text-[#1a130d] hover:bg-[#e3be76]"
              >
                <RotateCw className="h-4 w-4" />
                {session.rematchId ? 'Join rematch' : 'Rematch'}
              </button>
            )
          )}

          <button
            type="button"
            onClick={onInspectBoard}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#d0a85c]/26 bg-[#261d16] px-4 text-xs font-medium text-[#e7dac4] hover:bg-[#33271e]"
          >
            Review board
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-medium text-[#bfb098] hover:bg-[#261d16] hover:text-[#f3eadc]"
          >
            <Home className="h-3.5 w-3.5" />
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}

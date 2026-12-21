import { Swords, Trophy, Users, Volume2, VolumeX, LogOut, LogIn } from 'lucide-react';
import type { BoardTheme, PieceStyle, PlayerProfile, TimeControlKey } from '../types/chess';
import { BrandLockup } from './BrandLockup';

interface TitleOverlayProps {
  profile: PlayerProfile | null;
  authReady: boolean;
  signingIn: boolean;
  muted: boolean;
  timeControl: TimeControlKey;
  pieceStyle: PieceStyle;
  boardTheme: BoardTheme;
  onTimeControlChange: (tc: TimeControlKey) => void;
  onPieceStyleChange: (style: PieceStyle) => void;
  onBoardThemeChange: (theme: BoardTheme) => void;
  onStartLocal: () => void;
  onOpenMatchmaking: () => void;
  onOpenTournaments: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleMute: () => void;
}

const TC_OPTIONS: TimeControlKey[] = ['3+0', '5+3', '10+0'];

export function TitleOverlay({
  profile,
  authReady,
  signingIn,
  muted,
  timeControl,
  pieceStyle,
  boardTheme,
  onTimeControlChange,
  onPieceStyleChange,
  onBoardThemeChange,
  onStartLocal,
  onOpenMatchmaking,
  onOpenTournaments,
  onSignIn,
  onSignOut,
  onToggleMute,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Measured left-side dark-umber gradient scrim leaving the 3D board luminous on the right */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-full max-w-[680px] bg-[linear-gradient(90deg,rgba(22,17,14,0.94)_0%,rgba(22,17,14,0.80)_56%,rgba(22,17,14,0)_100%)]"
        aria-hidden="true"
      />

      {/* Minimal top-right account & audio actions */}
      <div className="relative z-10 flex items-center justify-end gap-4 px-6 py-5">
        {authReady && (
          <div className="pointer-events-auto flex items-center gap-3 text-sm text-[#dfd2be]">
            {profile ? (
              <>
                <span className="max-w-[180px] truncate font-medium text-[#f5ede0]">
                  {profile.displayName}
                </span>
                <span className="text-[#8e7d65]" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono-num text-xs text-[#dfc07e]">{profile.rating}</span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="ml-1 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#cbbba2] transition-colors hover:bg-[#2a2019] hover:text-[#f6efe2] whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#d0a85c]/35 bg-[#201813]/95 px-4 py-2 text-xs font-medium text-[#f3eadc] transition-colors hover:border-[#d0a85c]/70 hover:bg-[#2a2019] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 text-[#d8ae5d]" />
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d0a85c]/25 bg-[#201813]/95 text-[#e6d8c3] transition-colors hover:border-[#d0a85c]/60 hover:bg-[#2a2019]"
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Left-aligned editorial title lockup & primary controls */}
      <div className="relative z-10 flex flex-1 items-center px-8 sm:px-14">
        <div className="pointer-events-auto w-full max-w-[420px]">
          <BrandLockup />
          <p className="mt-4 max-w-[36ch] text-[15px] leading-relaxed text-[#cfc1aa] text-balance">
            Antique carved Staunton pieces and minted coin medallions on a handcrafted board. Play two-player matches locally, queue online, or host knockout cups.
          </p>

          {/* Compact live-preview set & clock selectors */}
          <div className="mt-7 flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-[#15100c]/95 p-1 border border-[#d0a85c]/20">
                <button
                  type="button"
                  onClick={() => onPieceStyleChange('staunton')}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    pieceStyle === 'staunton'
                      ? 'bg-[#36281d] text-[#f5e3ba]'
                      : 'text-[#b6a68d] hover:text-[#f3eadc]'
                  }`}
                >
                  Staunton
                </button>
                <button
                  type="button"
                  onClick={() => onPieceStyleChange('coins')}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    pieceStyle === 'coins'
                      ? 'bg-[#36281d] text-[#f5e3ba]'
                      : 'text-[#b6a68d] hover:text-[#f3eadc]'
                  }`}
                >
                  Minted Coins
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-[#15100c]/95 p-1 border border-[#d0a85c]/20">
                <button
                  type="button"
                  onClick={() => onBoardThemeChange('walnut')}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    boardTheme === 'walnut'
                      ? 'bg-[#36281d] text-[#f5e3ba]'
                      : 'text-[#b6a68d] hover:text-[#f3eadc]'
                  }`}
                >
                  Walnut
                </button>
                <button
                  type="button"
                  onClick={() => onBoardThemeChange('marble')}
                  className={`min-h-[34px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    boardTheme === 'marble'
                      ? 'bg-[#36281d] text-[#f5e3ba]'
                      : 'text-[#b6a68d] hover:text-[#f3eadc]'
                  }`}
                >
                  Marble
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mr-1.5 text-xs text-[#b6a68d]">Clock</span>
              <div className="flex items-center gap-1 rounded-lg bg-[#15100c]/95 p-1 border border-[#d0a85c]/20">
                {TC_OPTIONS.map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    onClick={() => onTimeControlChange(tc)}
                    className={`min-h-[32px] rounded-md px-3 font-mono-num text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      timeControl === tc
                        ? 'bg-[#36281d] text-[#f5e3ba]'
                        : 'text-[#b6a68d] hover:text-[#f3eadc]'
                    }`}
                  >
                    {tc}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary & secondary CTAs */}
          <div className="mt-7 flex flex-col gap-3">
            <button
              type="button"
              onClick={onStartLocal}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-lg bg-[#d0a85c] px-6 py-3 text-sm font-semibold text-[#1a130d] transition-colors hover:bg-[#e3be76] active:bg-[#c09648] whitespace-nowrap shrink-0"
            >
              <Users className="h-4 w-4" />
              Play 2-Player
            </button>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onOpenMatchmaking}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#d0a85c]/35 bg-[#221913]/95 px-4 py-2.5 text-sm font-medium text-[#f3eadc] transition-colors hover:border-[#d0a85c]/70 hover:bg-[#2c2119] whitespace-nowrap shrink-0"
              >
                <Swords className="h-4 w-4 text-[#d8ae5d]" />
                Online Match
              </button>
              <button
                type="button"
                onClick={onOpenTournaments}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#d0a85c]/35 bg-[#221913]/95 px-4 py-2.5 text-sm font-medium text-[#f3eadc] transition-colors hover:border-[#d0a85c]/70 hover:bg-[#2c2119] whitespace-nowrap shrink-0"
              >
                <Trophy className="h-4 w-4 text-[#d8ae5d]" />
                Tournaments
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Single flat genre-matched control hint line */}
      <div className="relative z-10 px-8 pb-5 sm:px-14">
        <p className="text-xs text-[#a89880]">
          Click piece to move · Drag to orbit · Scroll to zoom · Enter to play
        </p>
      </div>
    </div>
  );
}

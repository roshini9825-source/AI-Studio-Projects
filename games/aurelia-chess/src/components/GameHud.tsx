import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Flag,
  Handshake,
  ListOrdered,
  Menu,
  RotateCcw,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActiveSession,
  BoardTheme,
  CameraPreset,
  MoveRecord,
  PieceColor,
  PieceStyle,
  PromotionPiece,
} from '../types/chess';
import { formatClock } from '../utils/chessHelpers';
import { PieceSvg } from './BrandLockup';

interface GameHudProps {
  session: ActiveSession;
  turn: PieceColor;
  isCheck: boolean;
  whiteTimeMs: number;
  blackTimeMs: number;
  whiteMatDiff: number;
  blackMatDiff: number;
  moves: MoveRecord[];
  muted: boolean;
  dockOpen: boolean;
  cameraPreset: CameraPreset;
  pieceStyle: PieceStyle;
  boardTheme: BoardTheme;
  autoFlip: boolean;
  currentUid: string | null;
  pendingPromotion: { from: string; to: string; color: PieceColor } | null;
  onToggleDock: () => void;
  onToggleMute: () => void;
  onOpenPause: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onFlipBoard: () => void;
  onPieceStyleChange: (style: PieceStyle) => void;
  onBoardThemeChange: (theme: BoardTheme) => void;
  onToggleAutoFlip: () => void;
  onUndo: () => void;
  onOfferDraw: () => void;
  onAcceptDraw: () => void;
  onDeclineDraw: () => void;
  onResign: () => void;
  onSelectPromotion: (piece: PromotionPiece) => void;
  onCancelPromotion: () => void;
  onCopyCode: () => void;
  onCopyInviteLink: () => void;
  onCancelWaiting: () => void;
}

const PROMO_OPTIONS: { piece: PromotionPiece; label: string }[] = [
  { piece: 'q', label: 'Queen' },
  { piece: 'r', label: 'Rook' },
  { piece: 'b', label: 'Bishop' },
  { piece: 'n', label: 'Knight' },
];

export function GameHud({
  session,
  turn,
  isCheck,
  whiteTimeMs,
  blackTimeMs,
  whiteMatDiff,
  blackMatDiff,
  moves,
  muted,
  dockOpen,
  cameraPreset,
  pieceStyle,
  boardTheme,
  autoFlip,
  currentUid,
  pendingPromotion,
  onToggleDock,
  onToggleMute,
  onOpenPause,
  onCameraPreset,
  onFlipBoard,
  onPieceStyleChange,
  onBoardThemeChange,
  onToggleAutoFlip,
  onUndo,
  onOfferDraw,
  onAcceptDraw,
  onDeclineDraw,
  onResign,
  onSelectPromotion,
  onCancelPromotion,
  onCopyCode,
  onCopyInviteLink,
  onCancelWaiting,
}: GameHudProps) {
  const [showMoves, setShowMoves] = useState(false);

  const isLocal = session.mode === 'local';
  const isOnline = !isLocal;
  const isSpectator = session.myColor === 'spectator';
  const isActive = session.status === 'active';
  const isWaiting = session.status === 'waiting';
  const hasIncomingDraw =
    isOnline &&
    isActive &&
    !isSpectator &&
    Boolean(session.drawOfferBy) &&
    session.drawOfferBy !== currentUid;
  const hasOutgoingDraw =
    isOnline &&
    isActive &&
    !isSpectator &&
    Boolean(session.drawOfferBy) &&
    session.drawOfferBy === currentUid;

  const whiteActive = isActive && turn === 'w';
  const blackActive = isActive && turn === 'b';
  const whiteLow = whiteTimeMs < 20000;
  const blackLow = blackTimeMs < 20000;

  let centerLabel = turn === 'w' ? 'White to move' : 'Black to move';
  if (isWaiting) centerLabel = 'Waiting for opponent';
  else if (session.status === 'finished') centerLabel = 'Match ended';
  else if (isCheck) centerLabel = turn === 'w' ? 'White in check' : 'Black in check';

  // Group moves into full-move pairs
  const movePairs: { num: number; white?: string; black?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      white: moves[i]?.san,
      black: moves[i + 1]?.san,
    });
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Top perimeter bar: compact centered scoreboard + minimal top-right utility icons */}
      <div className="relative flex items-start justify-center px-4 pt-3.5">
        <div className="pointer-events-auto flex items-stretch overflow-hidden rounded-xl border border-[#d0a85c]/28 bg-[#19130f]/95">
          {/* White player cell */}
          <div
            className={`flex items-center gap-3 px-4 py-2 border-b-2 transition-colors ${
              whiteActive ? 'border-[#d8ae5d] bg-[#241b14]' : 'border-transparent'
            }`}
          >
            <span className="h-3 w-3 rounded-full bg-[#efe2c6] border border-[#8e6d2f] shrink-0" aria-hidden="true" />
            <div className="flex flex-col leading-tight min-w-0">
              <span className="max-w-[120px] truncate text-xs font-semibold text-[#f5ede0]">
                {session.whiteName}
              </span>
              <span className="text-[11px] text-[#b4a48b] tabular-nums">
                {session.whiteRating ? `${session.whiteRating}` : 'Ivory'}
                {whiteMatDiff > 0 ? ` · +${whiteMatDiff}` : ''}
              </span>
            </div>
            <span
              className={`ml-1 font-mono-num text-sm font-semibold tabular-nums ${
                whiteLow && whiteActive
                  ? 'text-[#e06a5f]'
                  : whiteActive
                    ? 'text-[#f8e7c2]'
                    : 'text-[#c4b59d]'
              }`}
            >
              {formatClock(whiteTimeMs)}
            </span>
          </div>

          {/* Center status divider */}
          <div className="flex flex-col items-center justify-center border-x border-[#d0a85c]/18 px-3.5 py-1.5 text-center">
            <span
              className={`text-[11px] font-medium whitespace-nowrap ${
                isCheck && isActive ? 'text-[#e37368]' : 'text-[#d8be8e]'
              }`}
            >
              {centerLabel}
            </span>
            <span className="font-mono-num text-[10px] text-[#9b8b72] whitespace-nowrap">
              {session.timeControl} · Move {Math.max(1, Math.ceil((moves.length + 1) / 2))}
            </span>
          </div>

          {/* Black player cell */}
          <div
            className={`flex items-center gap-3 px-4 py-2 border-b-2 transition-colors ${
              blackActive ? 'border-[#d8ae5d] bg-[#241b14]' : 'border-transparent'
            }`}
          >
            <span
              className={`mr-1 font-mono-num text-sm font-semibold tabular-nums ${
                blackLow && blackActive
                  ? 'text-[#e06a5f]'
                  : blackActive
                    ? 'text-[#f8e7c2]'
                    : 'text-[#c4b59d]'
              }`}
            >
              {formatClock(blackTimeMs)}
            </span>
            <div className="flex flex-col items-end leading-tight min-w-0">
              <span className="max-w-[120px] truncate text-xs font-semibold text-[#f5ede0]">
                {session.blackName || 'Open seat'}
              </span>
              <span className="text-[11px] text-[#b4a48b] tabular-nums">
                {blackMatDiff > 0 ? `+${blackMatDiff} · ` : ''}
                {session.blackRating ? `${session.blackRating}` : 'Ebony'}
              </span>
            </div>
            <span className="h-3 w-3 rounded-full bg-[#352d27] border border-[#b58a4b] shrink-0" aria-hidden="true" />
          </div>
        </div>

        {/* Quiet top-right utility buttons */}
        <div className="pointer-events-auto absolute right-4 top-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#d0a85c]/25 bg-[#19130f]/95 text-[#e6d8c3] transition-colors hover:border-[#d0a85c]/60 hover:bg-[#261d17]"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenPause}
            aria-label="Open match menu"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#d0a85c]/25 bg-[#19130f]/95 px-3 text-xs font-medium text-[#f3eadc] transition-colors hover:border-[#d0a85c]/60 hover:bg-[#261d17] whitespace-nowrap shrink-0"
          >
            <Menu className="h-4 w-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>

        {/* Private waiting room invite bar */}
        {isWaiting && session.matchId && (
          <div className="pointer-events-auto absolute top-[68px] flex flex-wrap items-center justify-center gap-3 rounded-xl border border-[#d0a85c]/35 bg-[#1e1712]/98 px-4 py-2.5 text-xs text-[#efe5d5]">
            <span className="text-[#c5b59d]">Room code</span>
            <span className="font-mono-num text-base font-semibold tracking-widest text-[#e6c47c]">
              {session.matchId}
            </span>
            <button
              type="button"
              onClick={onCopyCode}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md bg-[#33261b] px-2.5 font-medium text-[#f5e7c9] hover:bg-[#413123]"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy code
            </button>
            <button
              type="button"
              onClick={onCopyInviteLink}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#d0a85c]/30 px-2.5 font-medium text-[#e5d5bc] hover:bg-[#2b2017]"
            >
              Copy link
            </button>
            <button
              type="button"
              onClick={onCancelWaiting}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[#d48b83] hover:bg-[#311c1a]"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        )}

        {/* Incoming draw offer prompt */}
        {hasIncomingDraw && (
          <div className="pointer-events-auto absolute top-[68px] flex items-center gap-3 rounded-xl border border-[#d0a85c]/40 bg-[#1e1712]/98 px-4 py-2.5 text-xs text-[#f3eadc]">
            <span>Opponent offered a draw</span>
            <button
              type="button"
              onClick={onAcceptDraw}
              className="min-h-[32px] rounded-md bg-[#d0a85c] px-3 font-semibold text-[#1a130d] hover:bg-[#e3be76]"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={onDeclineDraw}
              className="min-h-[32px] rounded-md border border-[#d0a85c]/30 px-3 font-medium text-[#e5d5bc] hover:bg-[#2c2119]"
            >
              Decline
            </button>
          </div>
        )}

        {hasOutgoingDraw && (
          <div className="pointer-events-auto absolute top-[68px] flex items-center gap-3 rounded-xl border border-[#d0a85c]/25 bg-[#1e1712]/96 px-4 py-2 text-xs text-[#d6c6ae]">
            <span>Draw offer sent</span>
            <button
              type="button"
              onClick={onDeclineDraw}
              className="text-[#e3c078] underline underline-offset-2 hover:text-[#f5dfa8]"
            >
              Withdraw
            </button>
          </div>
        )}
      </div>

      {/* Promotion chooser modal */}
      {pendingPromotion && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center bg-[#120d0a]/65 p-4">
          <div className="rounded-xl border border-[#d0a85c]/40 bg-[#1f1813] p-5 text-center">
            <h2 className="font-display text-lg font-semibold text-[#f3e4c3]">Promote pawn</h2>
            <div className="mt-4 flex items-center gap-2.5">
              {PROMO_OPTIONS.map((opt) => (
                <button
                  key={opt.piece}
                  type="button"
                  onClick={() => onSelectPromotion(opt.piece)}
                  className="flex min-h-[76px] min-w-[72px] flex-col items-center justify-center gap-1.5 rounded-lg border border-[#d0a85c]/25 bg-[#292019] px-3 py-2 text-xs font-medium text-[#f3eadc] transition-colors hover:border-[#d8ae5d] hover:bg-[#382b20]"
                >
                  <PieceSvg type={opt.piece} color={pendingPromotion.color} size={34} />
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onCancelPromotion}
              className="mt-3 text-xs text-[#bfb098] hover:text-[#f3eadc]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Collapsible unified bottom control dock (zero side-panel occlusion) */}
      <div className="relative flex flex-col items-center px-3 pb-3.5">
        {/* Move history popover anchored above the bottom dock when toggled */}
        {dockOpen && showMoves && (
          <div className="pointer-events-auto mb-2 w-full max-w-[360px] rounded-xl border border-[#d0a85c]/30 bg-[#19130f]/97 p-3.5 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#d0a85c]/15">
              <span className="font-medium text-[#e6c988]">Move history</span>
              <button
                type="button"
                onClick={() => setShowMoves(false)}
                aria-label="Close move history"
                className="text-[#b6a68d] hover:text-[#f3eadc]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {movePairs.length === 0 ? (
              <p className="py-4 text-center text-[#9d8d74]">No moves played yet.</p>
            ) : (
              <div className="aurelia-scroll mt-2 max-h-[168px] overflow-y-auto pr-1">
                {movePairs.map((pair) => (
                  <div
                    key={pair.num}
                    className="grid grid-cols-[36px_1fr_1fr] items-center py-1 font-mono-num text-xs text-[#ede2d0]"
                  >
                    <span className="text-[#8d7d65]">{pair.num}.</span>
                    <span>{pair.white ?? ''}</span>
                    <span className="text-[#cfc0a8]">{pair.black ?? ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Collapse / Expand toggle tab */}
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-[#d0a85c]/25 bg-[#19130f]/95 px-3 py-1 text-[11px] font-medium text-[#c8b9a0] transition-colors hover:text-[#f5e7c9]"
        >
          {dockOpen ? (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              Hide controls
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Show controls
            </>
          )}
        </button>

        {/* Main single-row compact dock */}
        <div
          className={`pointer-events-auto max-w-[min(960px,96vw)] overflow-x-auto rounded-xl border border-[#d0a85c]/28 bg-[#19130f]/96 px-2.5 py-2 transition-transform duration-200 ${
            dockOpen ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-24 opacity-0 h-0 p-0 border-0 overflow-hidden'
          }`}
        >
          <div className="flex items-center gap-2 whitespace-nowrap">
            {/* Camera presets */}
            <div className="flex items-center gap-0.5 rounded-lg bg-[#120e0b] p-0.5 border border-[#d0a85c]/15">
              {(['play', 'top', 'side'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onCameraPreset(preset)}
                  className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium capitalize transition-colors ${
                    cameraPreset === preset
                      ? 'bg-[#35271c] text-[#f4e0b4]'
                      : 'text-[#b4a48b] hover:text-[#f3eadc]'
                  }`}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                onClick={onFlipBoard}
                title="Flip camera side"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2.5 text-xs font-medium text-[#b4a48b] transition-colors hover:bg-[#241b14] hover:text-[#f3eadc]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Flip
              </button>
            </div>

            {/* Piece style */}
            <div className="flex items-center gap-0.5 rounded-lg bg-[#120e0b] p-0.5 border border-[#d0a85c]/15">
              <button
                type="button"
                onClick={() => onPieceStyleChange('staunton')}
                className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                  pieceStyle === 'staunton'
                    ? 'bg-[#35271c] text-[#f4e0b4]'
                    : 'text-[#b4a48b] hover:text-[#f3eadc]'
                }`}
              >
                Staunton
              </button>
              <button
                type="button"
                onClick={() => onPieceStyleChange('coins')}
                className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                  pieceStyle === 'coins'
                    ? 'bg-[#35271c] text-[#f4e0b4]'
                    : 'text-[#b4a48b] hover:text-[#f3eadc]'
                }`}
              >
                Coins
              </button>
            </div>

            {/* Board theme */}
            <div className="flex items-center gap-0.5 rounded-lg bg-[#120e0b] p-0.5 border border-[#d0a85c]/15">
              <button
                type="button"
                onClick={() => onBoardThemeChange('walnut')}
                className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                  boardTheme === 'walnut'
                    ? 'bg-[#35271c] text-[#f4e0b4]'
                    : 'text-[#b4a48b] hover:text-[#f3eadc]'
                }`}
              >
                Walnut
              </button>
              <button
                type="button"
                onClick={() => onBoardThemeChange('marble')}
                className={`min-h-[34px] rounded-md px-2.5 text-xs font-medium transition-colors ${
                  boardTheme === 'marble'
                    ? 'bg-[#35271c] text-[#f4e0b4]'
                    : 'text-[#b4a48b] hover:text-[#f3eadc]'
                }`}
              >
                Marble
              </button>
            </div>

            <div className="h-5 w-px bg-[#d0a85c]/18" aria-hidden="true" />

            {/* Moves history */}
            <button
              type="button"
              onClick={() => setShowMoves((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                showMoves
                  ? 'bg-[#35271c] text-[#f4e0b4]'
                  : 'text-[#d4c5ae] hover:bg-[#241b14]'
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              Moves
            </button>

            {isLocal && (
              <>
                <button
                  type="button"
                  onClick={onToggleAutoFlip}
                  className={`inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs font-medium transition-colors ${
                    autoFlip
                      ? 'bg-[#35271c] text-[#f4e0b4]'
                      : 'text-[#b4a48b] hover:bg-[#241b14] hover:text-[#f3eadc]'
                  }`}
                >
                  Auto-flip
                </button>
                <button
                  type="button"
                  disabled={!isActive || moves.length === 0}
                  onClick={onUndo}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#d4c5ae] transition-colors hover:bg-[#241b14] disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Undo
                </button>
              </>
            )}

            {isOnline && isActive && !isSpectator && !hasIncomingDraw && !hasOutgoingDraw && (
              <button
                type="button"
                onClick={onOfferDraw}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#d4c5ae] transition-colors hover:bg-[#241b14]"
              >
                <Handshake className="h-3.5 w-3.5" />
                Draw
              </button>
            )}

            {isActive && !isSpectator && (
              <button
                type="button"
                onClick={onResign}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#df8c83] transition-colors hover:bg-[#311c1a]"
              >
                <Flag className="h-3.5 w-3.5" />
                Resign
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

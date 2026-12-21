import { Chess } from 'chess.js';
import type { MatchEndReason, PieceColor, PieceType } from '../types/chess';
import { PIECE_VALUES } from '../types/chess';

const SAFE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SAFE_ALPHABET[bytes[i] % SAFE_ALPHABET.length];
  }
  return out;
}

export function generateId(prefix: string, length = 10): string {
  return `${prefix}_${generateRoomCode(length)}`;
}

export function sanitizeDisplayName(raw: string | null | undefined, fallback = 'Player'): string {
  const trimmed = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function formatClock(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 100) * 100);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (totalSec < 15) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function computeEloDelta(myRating: number, oppRating: number, score: 0 | 0.5 | 1): number {
  const k = 32;
  const expected = 1 / (1 + Math.pow(10, (oppRating - myRating) / 400));
  return Math.max(-48, Math.min(48, Math.round(k * (score - expected))));
}

export function findKingSquare(chess: Chess, color: PieceColor): string | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const cell = board[r][f];
      if (cell && cell.type === 'k' && cell.color === color) {
        return cell.square;
      }
    }
  }
  return null;
}

export function computeMaterialAdvantage(fen: string): { whiteDiff: number; blackDiff: number } {
  const chess = new Chess(fen);
  let w = 0;
  let b = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const val = PIECE_VALUES[cell.type as PieceType];
      if (cell.color === 'w') w += val;
      else b += val;
    }
  }
  return {
    whiteDiff: Math.max(0, w - b),
    blackDiff: Math.max(0, b - w),
  };
}

export function describeEndReason(reason: MatchEndReason): string {
  switch (reason) {
    case 'checkmate':
      return 'Checkmate';
    case 'resign':
      return 'Resignation';
    case 'timeout':
      return 'Time expired';
    case 'stalemate':
      return 'Stalemate';
    case 'draw_agreed':
      return 'Draw agreed';
    case 'insufficient':
      return 'Insufficient material';
    case 'repetition':
      return 'Threefold repetition';
    case 'fifty_move':
      return 'Fifty-move rule';
    case 'cancelled':
      return 'Match cancelled';
    default:
      return 'Match complete';
  }
}

export function evaluateGameOver(chess: Chess): {
  finished: boolean;
  winner: '' | 'w' | 'b' | 'draw';
  reason: MatchEndReason;
} {
  if (chess.isCheckmate()) {
    return {
      finished: true,
      winner: chess.turn() === 'w' ? 'b' : 'w',
      reason: 'checkmate',
    };
  }
  if (chess.isStalemate()) {
    return { finished: true, winner: 'draw', reason: 'stalemate' };
  }
  if (chess.isThreefoldRepetition()) {
    return { finished: true, winner: 'draw', reason: 'repetition' };
  }
  if (chess.isInsufficientMaterial()) {
    return { finished: true, winner: 'draw', reason: 'insufficient' };
  }
  if (chess.isDraw()) {
    return { finished: true, winner: 'draw', reason: 'fifty_move' };
  }
  return { finished: false, winner: '', reason: '' };
}

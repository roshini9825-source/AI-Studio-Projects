import type { Timestamp } from 'firebase/firestore';

export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export type PieceStyle = 'staunton' | 'coins';
export type BoardTheme = 'walnut' | 'marble';
export type CameraPreset = 'play' | 'top' | 'side';
export type TimeControlKey = '3+0' | '5+3' | '10+0';

export interface TimeControlConfig {
  key: TimeControlKey;
  label: string;
  initialTimeMs: number;
  incrementMs: number;
}

export const TIME_CONTROLS: Record<TimeControlKey, TimeControlConfig> = {
  '3+0': { key: '3+0', label: 'Bullet 3+0', initialTimeMs: 3 * 60 * 1000, incrementMs: 0 },
  '5+3': { key: '5+3', label: 'Blitz 5+3', initialTimeMs: 5 * 60 * 1000, incrementMs: 3000 },
  '10+0': { key: '10+0', label: 'Rapid 10+0', initialTimeMs: 10 * 60 * 1000, incrementMs: 0 },
};

export type GameMode = 'local' | 'ranked' | 'private' | 'tournament';
export type MatchStatus = 'waiting' | 'active' | 'finished';
export type MatchWinner = '' | 'w' | 'b' | 'draw';
export type MatchEndReason =
  | ''
  | 'checkmate'
  | 'resign'
  | 'timeout'
  | 'stalemate'
  | 'draw_agreed'
  | 'insufficient'
  | 'repetition'
  | 'fifty_move'
  | 'cancelled';

export interface PlayerProfile {
  userId: string;
  displayName: string;
  rating: number;
  wins: number;
  losses: number;
  draws: number;
  tournamentsWon: number;
  isPublic: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MatchDoc {
  matchId: string;
  mode: 'ranked' | 'private' | 'tournament';
  isPrivate: boolean;
  isPublic: boolean;
  status: MatchStatus;
  timeControl: TimeControlKey;
  initialTimeMs: number;
  incrementMs: number;
  whitePlayerId: string;
  whitePlayerName: string;
  whiteRating: number;
  blackPlayerId: string;
  blackPlayerName: string;
  blackRating: number;
  fen: string;
  turn: PieceColor;
  ply: number;
  lastMoveFrom: string;
  lastMoveTo: string;
  lastMoveSan: string;
  lastMoveFlags: string;
  lastMovePiece: string;
  lastMoveCaptured: string;
  lastMovePromotion: string;
  whiteTimeMs: number;
  blackTimeMs: number;
  drawOfferBy: string;
  winner: MatchWinner;
  endReason: MatchEndReason;
  tournamentId: string;
  bracketIndex: number;
  rematchId: string;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MoveRecord {
  ply: number;
  from: string;
  to: string;
  san: string;
  color: PieceColor;
  fen: string;
}

export interface BracketSlot {
  matchIndex: number;
  round: number;
  whiteId: string;
  whiteName: string;
  blackId: string;
  blackName: string;
  matchId: string;
  winnerId: string;
  winnerName: string;
  status: 'pending' | 'ready' | 'active' | 'finished';
}

export interface TournamentDoc {
  tournamentId: string;
  name: string;
  creatorId: string;
  creatorName: string;
  maxPlayers: 4 | 8;
  timeControl: TimeControlKey;
  status: 'open' | 'active' | 'finished';
  isPublic: boolean;
  participantIds: string[];
  participantCount: number;
  bracket: BracketSlot[];
  championId: string;
  championName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TournamentEntryDoc {
  userId: string;
  displayName: string;
  rating: number;
  seed: number;
  joinedAt?: Timestamp;
}

export interface LocalTournament {
  id: string;
  name: string;
  timeControl: TimeControlKey;
  players: { id: string; name: string }[];
  bracket: BracketSlot[];
  status: 'active' | 'finished';
  championName: string;
  createdAt: number;
}

export interface AnimatedMoveEvent {
  id: number;
  from: string;
  to: string;
  color: PieceColor;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PromotionPiece;
  flags: string;
  san: string;
  isCheck: boolean;
  isCheckmate: boolean;
  checkedKingSquare?: string | null;
}

export type ScreenState = 'title' | 'playing';
export type ActiveModal = 'none' | 'matchmaking' | 'tournaments' | 'pause' | 'gameover';

export interface ActiveSession {
  mode: GameMode;
  matchId: string | null;
  timeControl: TimeControlKey;
  myColor: PieceColor | 'both' | 'spectator';
  whiteName: string;
  blackName: string;
  whiteRating: number | null;
  blackRating: number | null;
  status: MatchStatus;
  winner: MatchWinner;
  endReason: MatchEndReason;
  drawOfferBy: string;
  tournamentId: string | null;
  bracketIndex: number;
  localTournamentId: string | null;
  rematchId: string;
  ratingDelta: number | null;
}

export const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

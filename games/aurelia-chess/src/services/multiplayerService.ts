import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  INITIAL_FEN,
  TIME_CONTROLS,
  type MatchDoc,
  type MatchEndReason,
  type MatchWinner,
  type MoveRecord,
  type PieceColor,
  type PlayerProfile,
  type TimeControlKey,
} from '../types/chess';
import {
  computeEloDelta,
  generateId,
  generateRoomCode,
  sanitizeDisplayName,
} from '../utils/chessHelpers';

export async function ensurePlayerProfile(
  uid: string,
  rawDisplayName: string | null,
): Promise<PlayerProfile> {
  const path = `players/${uid}`;
  const ref = doc(db, 'players', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as PlayerProfile;
    }
    const profile: Omit<PlayerProfile, 'createdAt' | 'updatedAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
    } = {
      userId: uid,
      displayName: sanitizeDisplayName(rawDisplayName, `Player ${uid.slice(0, 4)}`),
      rating: 1200,
      wins: 0,
      losses: 0,
      draws: 0,
      tournamentsWon: 0,
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return {
      userId: profile.userId,
      displayName: profile.displayName,
      rating: 1200,
      wins: 0,
      losses: 0,
      draws: 0,
      tournamentsWon: 0,
      isPublic: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updatePlayerDisplayName(uid: string, nextName: string): Promise<string> {
  const clean = sanitizeDisplayName(nextName, 'Player');
  const path = `players/${uid}`;
  try {
    await updateDoc(doc(db, 'players', uid), {
      displayName: clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordOwnMatchOutcome(
  profile: PlayerProfile,
  opponentRating: number,
  score: 0 | 0.5 | 1,
): Promise<{ updated: PlayerProfile; delta: number }> {
  const delta = computeEloDelta(profile.rating, opponentRating, score);
  const nextRating = Math.max(400, Math.min(3500, profile.rating + delta));
  const nextWins = profile.wins + (score === 1 ? 1 : 0);
  const nextLosses = profile.losses + (score === 0 ? 1 : 0);
  const nextDraws = profile.draws + (score === 0.5 ? 1 : 0);
  const path = `players/${profile.userId}`;
  try {
    await updateDoc(doc(db, 'players', profile.userId), {
      rating: nextRating,
      wins: nextWins,
      losses: nextLosses,
      draws: nextDraws,
      updatedAt: serverTimestamp(),
    });
    return {
      delta,
      updated: {
        ...profile,
        rating: nextRating,
        wins: nextWins,
        losses: nextLosses,
        draws: nextDraws,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboard(): Promise<PlayerProfile[]> {
  const path = 'players';
  try {
    const q = query(collection(db, path), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PlayerProfile)
      .sort((a, b) => b.rating - a.rating || b.wins - a.wins)
      .slice(0, 25);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function buildNewMatchPayload(params: {
  matchId: string;
  mode: 'ranked' | 'private' | 'tournament';
  isPrivate: boolean;
  isPublic: boolean;
  status: 'waiting' | 'active';
  timeControl: TimeControlKey;
  white: { uid: string; name: string; rating: number };
  black: { uid: string; name: string; rating: number } | null;
  createdBy: string;
  tournamentId?: string;
  bracketIndex?: number;
}) {
  const tc = TIME_CONTROLS[params.timeControl];
  return {
    matchId: params.matchId,
    mode: params.mode,
    isPrivate: params.isPrivate,
    isPublic: params.isPublic,
    status: params.status,
    timeControl: params.timeControl,
    initialTimeMs: tc.initialTimeMs,
    incrementMs: tc.incrementMs,
    whitePlayerId: params.white.uid,
    whitePlayerName: sanitizeDisplayName(params.white.name, 'White'),
    whiteRating: Math.round(params.white.rating),
    blackPlayerId: params.black ? params.black.uid : '',
    blackPlayerName: params.black ? sanitizeDisplayName(params.black.name, 'Black') : '',
    blackRating: params.black ? Math.round(params.black.rating) : 0,
    fen: INITIAL_FEN,
    turn: 'w' as PieceColor,
    ply: 0,
    lastMoveFrom: '',
    lastMoveTo: '',
    lastMoveSan: '',
    lastMoveFlags: '',
    lastMovePiece: '',
    lastMoveCaptured: '',
    lastMovePromotion: '',
    whiteTimeMs: tc.initialTimeMs,
    blackTimeMs: tc.initialTimeMs,
    drawOfferBy: '',
    winner: '' as MatchWinner,
    endReason: '' as MatchEndReason,
    tournamentId: params.tournamentId ?? '',
    bracketIndex: params.bracketIndex ?? -1,
    rematchId: '',
    createdBy: params.createdBy,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function enterMatchmaking(
  profile: PlayerProfile,
  timeControl: TimeControlKey,
): Promise<{ matchedMatchId: string | null }> {
  const queuePath = 'matchmaking_queue';
  try {
    // 1. Clean up any stale ticket of our own first
    await deleteDoc(doc(db, queuePath, profile.userId)).catch(() => {});

    // 2. Look for waiting opponents (sort in JS to stay index-free)
    const q = query(collection(db, queuePath), where('status', '==', 'waiting'), limit(20));
    const snap = await getDocs(q);
    const candidates = snap.docs
      .map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }))
      .filter((c) => c.id !== profile.userId && c.data.timeControl === timeControl)
      .sort((a, b) => {
        const ra = Number(a.data.rating ?? 1200);
        const rb = Number(b.data.rating ?? 1200);
        return Math.abs(ra - profile.rating) - Math.abs(rb - profile.rating);
      });

    // 3. Atomically claim the closest waiting opponent
    for (const candidate of candidates) {
      const matchId = generateId('rm', 10);
      const claimed = await runTransaction(db, async (tx) => {
        const ticketRef = doc(db, queuePath, candidate.id);
        const fresh = await tx.get(ticketRef);
        if (!fresh.exists()) return false;
        const tData = fresh.data();
        if (tData.status !== 'waiting' || tData.timeControl !== timeControl) return false;

        const coinIsWhite = (crypto.getRandomValues(new Uint8Array(1))[0] & 1) === 0;
        const me = { uid: profile.userId, name: profile.displayName, rating: profile.rating };
        const opp = {
          uid: String(tData.userId),
          name: String(tData.displayName),
          rating: Number(tData.rating ?? 1200),
        };
        const white = coinIsWhite ? me : opp;
        const black = coinIsWhite ? opp : me;

        const matchRef = doc(db, 'matches', matchId);
        tx.set(
          matchRef,
          buildNewMatchPayload({
            matchId,
            mode: 'ranked',
            isPrivate: false,
            isPublic: true,
            status: 'active',
            timeControl,
            white,
            black,
            createdBy: profile.userId,
          }),
        );
        tx.update(ticketRef, {
          status: 'matched',
          matchId,
          updatedAt: serverTimestamp(),
        });
        return true;
      }).catch(() => false);

      if (claimed) {
        return { matchedMatchId: matchId };
      }
    }

    // 4. Otherwise place our own waiting ticket
    await setDoc(doc(db, queuePath, profile.userId), {
      userId: profile.userId,
      displayName: sanitizeDisplayName(profile.displayName, 'Player'),
      rating: profile.rating,
      timeControl,
      status: 'waiting',
      matchId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { matchedMatchId: null };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, queuePath);
  }
}

export async function leaveMatchmaking(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'matchmaking_queue', uid));
  } catch {
    // Ticket may already be deleted
  }
}

export function subscribeMatchmakingTicket(
  uid: string,
  onMatched: (matchId: string) => void,
): Unsubscribe {
  const path = `matchmaking_queue/${uid}`;
  return onSnapshot(
    doc(db, 'matchmaking_queue', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      if (data.status === 'matched' && typeof data.matchId === 'string' && data.matchId.length >= 4) {
        onMatched(data.matchId);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export async function createPrivateRoom(
  profile: PlayerProfile,
  timeControl: TimeControlKey,
): Promise<string> {
  const code = generateRoomCode(6);
  const path = `matches/${code}`;
  try {
    await setDoc(
      doc(db, 'matches', code),
      buildNewMatchPayload({
        matchId: code,
        mode: 'private',
        isPrivate: true,
        isPublic: false,
        status: 'waiting',
        timeControl,
        white: { uid: profile.userId, name: profile.displayName, rating: profile.rating },
        black: null,
        createdBy: profile.userId,
      }),
    );
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinPrivateRoom(profile: PlayerProfile, rawCode: string): Promise<MatchDoc> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
  if (code.length < 4 || code.length > 64) {
    throw new Error('Enter a valid 6-character room code.');
  }
  const path = `matches/${code}`;
  try {
    const result = await runTransaction(db, async (tx) => {
      const ref = doc(db, 'matches', code);
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('Room not found. Double-check the invite code.');
      }
      const data = snap.data() as MatchDoc;
      if (data.whitePlayerId === profile.userId || data.blackPlayerId === profile.userId) {
        return data;
      }
      if (data.status !== 'waiting' || data.blackPlayerId !== '') {
        throw new Error('That room is already full or has ended.');
      }
      tx.update(ref, {
        blackPlayerId: profile.userId,
        blackPlayerName: sanitizeDisplayName(profile.displayName, 'Black'),
        blackRating: Math.round(profile.rating),
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      return {
        ...data,
        blackPlayerId: profile.userId,
        blackPlayerName: sanitizeDisplayName(profile.displayName, 'Black'),
        blackRating: Math.round(profile.rating),
        status: 'active' as const,
      };
    });
    return result;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('Room not found') || error.message.includes('already full'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToMatch(
  matchId: string,
  onUpdate: (match: MatchDoc) => void,
  onMissing?: () => void,
): Unsubscribe {
  const path = `matches/${matchId}`;
  return onSnapshot(
    doc(db, 'matches', matchId),
    (snap) => {
      if (!snap.exists()) {
        onMissing?.();
        return;
      }
      onUpdate(snap.data() as MatchDoc);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}

export async function fetchMatchMoves(matchId: string): Promise<MoveRecord[]> {
  const path = `matches/${matchId}/moves`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(300)));
    return snap.docs
      .map((d) => d.data() as MoveRecord)
      .sort((a, b) => a.ply - b.ply);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyRecentMatches(uid: string): Promise<MatchDoc[]> {
  try {
    const [wSnap, bSnap] = await Promise.all([
      getDocs(query(collection(db, 'matches'), where('whitePlayerId', '==', uid), limit(10))),
      getDocs(query(collection(db, 'matches'), where('blackPlayerId', '==', uid), limit(10))),
    ]);
    const map = new Map<string, MatchDoc>();
    for (const d of [...wSnap.docs, ...bSnap.docs]) {
      const m = d.data() as MatchDoc;
      map.set(m.matchId, m);
    }
    return Array.from(map.values())
      .filter((m) => m.status === 'active' || m.status === 'waiting')
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0))
      .slice(0, 6);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'matches');
  }
}

export async function submitOnlineMove(params: {
  matchId: string;
  playerId: string;
  ply: number;
  color: PieceColor;
  from: string;
  to: string;
  san: string;
  flags: string;
  piece: string;
  captured: string;
  promotion: string;
  fen: string;
  nextTurn: PieceColor;
  whiteTimeMs: number;
  blackTimeMs: number;
  status: 'active' | 'finished';
  winner: MatchWinner;
  endReason: MatchEndReason;
}): Promise<void> {
  const path = `matches/${params.matchId}`;
  try {
    const batch = writeBatch(db);
    const moveRef = doc(db, 'matches', params.matchId, 'moves', String(params.ply));
    batch.set(moveRef, {
      ply: params.ply,
      from: params.from,
      to: params.to,
      san: params.san,
      color: params.color,
      playerId: params.playerId,
      fen: params.fen,
      createdAt: serverTimestamp(),
    });
    const matchRef = doc(db, 'matches', params.matchId);
    batch.update(matchRef, {
      fen: params.fen,
      turn: params.nextTurn,
      ply: params.ply,
      lastMoveFrom: params.from,
      lastMoveTo: params.to,
      lastMoveSan: params.san,
      lastMoveFlags: params.flags,
      lastMovePiece: params.piece,
      lastMoveCaptured: params.captured,
      lastMovePromotion: params.promotion,
      whiteTimeMs: Math.max(0, Math.round(params.whiteTimeMs)),
      blackTimeMs: Math.max(0, Math.round(params.blackTimeMs)),
      drawOfferBy: '',
      status: params.status,
      winner: params.winner,
      endReason: params.endReason,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function resignOnlineMatch(matchId: string, myColor: PieceColor): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'finished',
      winner: myColor === 'w' ? 'b' : 'w',
      endReason: 'resign',
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setDrawOffer(matchId: string, offerByUid: string): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      drawOfferBy: offerByUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function acceptDrawOffer(matchId: string): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'finished',
      winner: 'draw',
      endReason: 'draw_agreed',
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimOnlineTimeout(
  matchId: string,
  flaggedColor: PieceColor,
  whiteTimeMs: number,
  blackTimeMs: number,
): Promise<void> {
  const path = `matches/${matchId}`;
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'finished',
      winner: flaggedColor === 'w' ? 'b' : 'w',
      endReason: 'timeout',
      whiteTimeMs: flaggedColor === 'w' ? 0 : Math.max(0, Math.round(whiteTimeMs)),
      blackTimeMs: flaggedColor === 'b' ? 0 : Math.max(0, Math.round(blackTimeMs)),
      drawOfferBy: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelWaitingRoom(matchId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'finished',
      endReason: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if already joined
  }
}

export async function createRematch(prev: MatchDoc, creatorUid: string): Promise<string> {
  const nextId = generateId('rm', 10);
  const path = `matches/${nextId}`;
  try {
    const batch = writeBatch(db);
    // Swap colors for fairness
    batch.set(
      doc(db, 'matches', nextId),
      buildNewMatchPayload({
        matchId: nextId,
        mode: prev.mode === 'private' ? 'private' : 'ranked',
        isPrivate: prev.isPrivate,
        isPublic: prev.isPublic,
        status: 'active',
        timeControl: prev.timeControl,
        white: { uid: prev.blackPlayerId, name: prev.blackPlayerName, rating: prev.blackRating || 1200 },
        black: { uid: prev.whitePlayerId, name: prev.whitePlayerName, rating: prev.whiteRating || 1200 },
        createdBy: creatorUid,
      }),
    );
    batch.update(doc(db, 'matches', prev.matchId), {
      rematchId: nextId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

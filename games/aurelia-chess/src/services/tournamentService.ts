import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  BracketSlot,
  LocalTournament,
  PlayerProfile,
  TimeControlKey,
  TournamentDoc,
  TournamentEntryDoc,
} from '../types/chess';
import { generateId, sanitizeDisplayName } from '../utils/chessHelpers';
import { buildNewMatchPayload } from './multiplayerService';

const LOCAL_TOURNAMENT_KEY = 'aurelia_chess_local_tournaments_v1';

// Bracket tree indexing:
// 4-player (3 slots): R1 = [0, 1], Final = [2]
// 8-player (7 slots): R1 = [0, 1, 2, 3], R2 = [4, 5], Final = [6]
function getNextSlotInfo(maxPlayers: 4 | 8, matchIndex: number): { nextIndex: number; asWhite: boolean } | null {
  if (maxPlayers === 4) {
    if (matchIndex === 0) return { nextIndex: 2, asWhite: true };
    if (matchIndex === 1) return { nextIndex: 2, asWhite: false };
    return null;
  }
  if (matchIndex < 4) {
    return { nextIndex: 4 + Math.floor(matchIndex / 2), asWhite: matchIndex % 2 === 0 };
  }
  if (matchIndex === 4) return { nextIndex: 6, asWhite: true };
  if (matchIndex === 5) return { nextIndex: 6, asWhite: false };
  return null;
}

export function subscribeTournaments(onData: (list: TournamentDoc[]) => void): Unsubscribe {
  const path = 'tournaments';
  const q = query(collection(db, path), where('isPublic', '==', true), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as TournamentDoc)
        .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export async function fetchTournamentEntries(tournamentId: string): Promise<TournamentEntryDoc[]> {
  const path = `tournaments/${tournamentId}/entries`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(10)));
    return snap.docs
      .map((d) => d.data() as TournamentEntryDoc)
      .sort((a, b) => a.seed - b.seed);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTournament(
  profile: PlayerProfile,
  name: string,
  maxPlayers: 4 | 8,
  timeControl: TimeControlKey,
): Promise<string> {
  const cleanName = name.replace(/\s+/g, ' ').trim().slice(0, 48);
  if (cleanName.length < 2) {
    throw new Error('Tournament name must be at least 2 characters.');
  }
  const tournamentId = generateId('cup', 8);
  const path = `tournaments/${tournamentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournaments', tournamentId), {
      tournamentId,
      name: cleanName,
      creatorId: profile.userId,
      creatorName: sanitizeDisplayName(profile.displayName, 'Host'),
      maxPlayers,
      timeControl,
      status: 'open',
      isPublic: true,
      participantIds: [profile.userId],
      participantCount: 1,
      bracket: [],
      championId: '',
      championName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'tournaments', tournamentId, 'entries', profile.userId), {
      userId: profile.userId,
      displayName: sanitizeDisplayName(profile.displayName, 'Host'),
      rating: profile.rating,
      seed: 1,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return tournamentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinTournament(profile: PlayerProfile, tournamentId: string): Promise<void> {
  const path = `tournaments/${tournamentId}`;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'tournaments', tournamentId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Tournament not found.');
      const t = snap.data() as TournamentDoc;
      if (t.status !== 'open') throw new Error('Registration is closed.');
      if (t.participantIds.includes(profile.userId)) return;
      if (t.participantCount >= t.maxPlayers) throw new Error('Tournament bracket is full.');

      const nextIds = [...t.participantIds, profile.userId];
      tx.set(doc(db, 'tournaments', tournamentId, 'entries', profile.userId), {
        userId: profile.userId,
        displayName: sanitizeDisplayName(profile.displayName, 'Player'),
        rating: profile.rating,
        seed: nextIds.length,
        joinedAt: serverTimestamp(),
      });
      tx.update(ref, {
        participantIds: nextIds,
        participantCount: nextIds.length,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('closed') || error.message.includes('full'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveTournament(uid: string, tournamentId: string): Promise<void> {
  const path = `tournaments/${tournamentId}`;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'tournaments', tournamentId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const t = snap.data() as TournamentDoc;
      if (t.status !== 'open' || t.creatorId === uid) return;
      if (!t.participantIds.includes(uid)) return;

      const nextIds = t.participantIds.filter((id) => id !== uid);
      tx.delete(doc(db, 'tournaments', tournamentId, 'entries', uid));
      tx.update(ref, {
        participantIds: nextIds,
        participantCount: nextIds.length,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOpenTournament(tournament: TournamentDoc): Promise<void> {
  const path = `tournaments/${tournament.tournamentId}`;
  try {
    const batch = writeBatch(db);
    for (const uid of tournament.participantIds) {
      batch.delete(doc(db, 'tournaments', tournament.tournamentId, 'entries', uid));
    }
    batch.delete(doc(db, 'tournaments', tournament.tournamentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function startOnlineTournament(
  tournament: TournamentDoc,
  starterUid: string,
): Promise<void> {
  if (tournament.status !== 'open' || tournament.participantCount !== tournament.maxPlayers) {
    throw new Error(`Waiting for ${tournament.maxPlayers - tournament.participantCount} more player(s).`);
  }
  const entries = await fetchTournamentEntries(tournament.tournamentId);
  // Seed by rating descending and pair 1 vs N, 2 vs N-1
  const sorted = [...entries].sort((a, b) => b.rating - a.rating);
  const firstRoundCount = tournament.maxPlayers / 2;
  const totalSlots = tournament.maxPlayers - 1;
  const bracket: BracketSlot[] = [];

  const path = `tournaments/${tournament.tournamentId}`;
  try {
    const batch = writeBatch(db);

    for (let i = 0; i < firstRoundCount; i++) {
      const high = sorted[i];
      const low = sorted[sorted.length - 1 - i];
      if (!high || !low) continue;
      const matchId = generateId('tm', 10);
      batch.set(
        doc(db, 'matches', matchId),
        buildNewMatchPayload({
          matchId,
          mode: 'tournament',
          isPrivate: false,
          isPublic: true,
          status: 'active',
          timeControl: tournament.timeControl,
          white: { uid: high.userId, name: high.displayName, rating: high.rating },
          black: { uid: low.userId, name: low.displayName, rating: low.rating },
          createdBy: starterUid,
          tournamentId: tournament.tournamentId,
          bracketIndex: i,
        }),
      );
      bracket.push({
        matchIndex: i,
        round: 1,
        whiteId: high.userId,
        whiteName: high.displayName,
        blackId: low.userId,
        blackName: low.displayName,
        matchId,
        winnerId: '',
        winnerName: '',
        status: 'active',
      });
    }

    for (let i = firstRoundCount; i < totalSlots; i++) {
      const round = tournament.maxPlayers === 8 ? (i < 6 ? 2 : 3) : 2;
      bracket.push({
        matchIndex: i,
        round,
        whiteId: '',
        whiteName: 'TBD',
        blackId: '',
        blackName: 'TBD',
        matchId: '',
        winnerId: '',
        winnerName: '',
        status: 'pending',
      });
    }

    batch.update(doc(db, 'tournaments', tournament.tournamentId), {
      status: 'active',
      bracket,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function advanceOnlineBracket(params: {
  tournamentId: string;
  bracketIndex: number;
  winnerId: string;
  winnerName: string;
  actorUid: string;
}): Promise<{ crownedChampion: boolean }> {
  const path = `tournaments/${params.tournamentId}`;
  try {
    let crowned = false;
    await runTransaction(db, async (tx) => {
      const ref = doc(db, 'tournaments', params.tournamentId);
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const t = snap.data() as TournamentDoc;
      if (t.status !== 'active') return;
      const slot = t.bracket[params.bracketIndex];
      if (!slot || slot.status === 'finished') return;

      const nextBracket = t.bracket.map((s) => ({ ...s }));
      nextBracket[params.bracketIndex].winnerId = params.winnerId;
      nextBracket[params.bracketIndex].winnerName = params.winnerName;
      nextBracket[params.bracketIndex].status = 'finished';

      const nextInfo = getNextSlotInfo(t.maxPlayers, params.bracketIndex);
      if (!nextInfo) {
        crowned = true;
        tx.update(ref, {
          bracket: nextBracket,
          status: 'finished',
          championId: params.winnerId,
          championName: params.winnerName,
          updatedAt: serverTimestamp(),
        });
      } else {
        const target = nextBracket[nextInfo.nextIndex];
        if (nextInfo.asWhite) {
          target.whiteId = params.winnerId;
          target.whiteName = params.winnerName;
        } else {
          target.blackId = params.winnerId;
          target.blackName = params.winnerName;
        }
        if (target.whiteId && target.blackId && !target.matchId) {
          const nextMatchId = generateId('tm', 10);
          target.matchId = nextMatchId;
          target.status = 'active';
          tx.set(
            doc(db, 'matches', nextMatchId),
            buildNewMatchPayload({
              matchId: nextMatchId,
              mode: 'tournament',
              isPrivate: false,
              isPublic: true,
              status: 'active',
              timeControl: t.timeControl,
              white: { uid: target.whiteId, name: target.whiteName, rating: 1200 },
              black: { uid: target.blackId, name: target.blackName, rating: 1200 },
              createdBy: params.actorUid,
              tournamentId: t.tournamentId,
              bracketIndex: target.matchIndex,
            }),
          );
        } else {
          target.status = 'pending';
        }
        tx.update(ref, {
          bracket: nextBracket,
          status: 'active',
          championId: '',
          championName: '',
          updatedAt: serverTimestamp(),
        });
      }
    });
    return { crownedChampion: crowned };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTournamentTiebreak(
  tournament: TournamentDoc,
  bracketIndex: number,
  actorUid: string,
): Promise<string> {
  const slot = tournament.bracket[bracketIndex];
  if (!slot || !slot.whiteId || !slot.blackId) {
    throw new Error('Match slot is not ready.');
  }
  const nextMatchId = generateId('tm', 10);
  const path = `tournaments/${tournament.tournamentId}`;
  try {
    const batch = writeBatch(db);
    // Swap colors for tiebreak replay
    batch.set(
      doc(db, 'matches', nextMatchId),
      buildNewMatchPayload({
        matchId: nextMatchId,
        mode: 'tournament',
        isPrivate: false,
        isPublic: true,
        status: 'active',
        timeControl: tournament.timeControl,
        white: { uid: slot.blackId, name: slot.blackName, rating: 1200 },
        black: { uid: slot.whiteId, name: slot.whiteName, rating: 1200 },
        createdBy: actorUid,
        tournamentId: tournament.tournamentId,
        bracketIndex,
      }),
    );
    const nextBracket = tournament.bracket.map((s, idx) =>
      idx === bracketIndex
        ? {
            ...s,
            whiteId: slot.blackId,
            whiteName: slot.blackName,
            blackId: slot.whiteId,
            blackName: slot.whiteName,
            matchId: nextMatchId,
            status: 'active' as const,
          }
        : s,
    );
    batch.update(doc(db, 'tournaments', tournament.tournamentId), {
      bracket: nextBracket,
      status: 'active',
      championId: '',
      championName: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextMatchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function incrementOwnTournamentWins(profile: PlayerProfile): Promise<PlayerProfile> {
  const next = profile.tournamentsWon + 1;
  try {
    await updateDoc(doc(db, 'players', profile.userId), {
      tournamentsWon: next,
      updatedAt: serverTimestamp(),
    });
    return { ...profile, tournamentsWon: next };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `players/${profile.userId}`);
  }
}

// -----------------------------------------------------------------------------
// Local Pass & Play 4-Player Cup (localStorage persistence, zero login needed)
// -----------------------------------------------------------------------------
export function loadLocalTournaments(): LocalTournament[] {
  try {
    const raw = localStorage.getItem(LOCAL_TOURNAMENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalTournament[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalTournaments(list: LocalTournament[]): void {
  try {
    localStorage.setItem(LOCAL_TOURNAMENT_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // Ignore quota failures
  }
}

export function createLocalCup(
  name: string,
  playerNames: [string, string, string, string],
  timeControl: TimeControlKey,
): LocalTournament {
  const cleanPlayers = playerNames.map((n, i) => ({
    id: `local_${i + 1}`,
    name: sanitizeDisplayName(n, `Player ${i + 1}`),
  }));
  const cup: LocalTournament = {
    id: generateId('lcup', 6),
    name: sanitizeDisplayName(name, 'Parlor Cup'),
    timeControl,
    players: cleanPlayers,
    bracket: [
      {
        matchIndex: 0,
        round: 1,
        whiteId: cleanPlayers[0].id,
        whiteName: cleanPlayers[0].name,
        blackId: cleanPlayers[1].id,
        blackName: cleanPlayers[1].name,
        matchId: 'local_0',
        winnerId: '',
        winnerName: '',
        status: 'ready',
      },
      {
        matchIndex: 1,
        round: 1,
        whiteId: cleanPlayers[2].id,
        whiteName: cleanPlayers[2].name,
        blackId: cleanPlayers[3].id,
        blackName: cleanPlayers[3].name,
        matchId: 'local_1',
        winnerId: '',
        winnerName: '',
        status: 'ready',
      },
      {
        matchIndex: 2,
        round: 2,
        whiteId: '',
        whiteName: 'TBD',
        blackId: '',
        blackName: 'TBD',
        matchId: 'local_2',
        winnerId: '',
        winnerName: '',
        status: 'pending',
      },
    ],
    status: 'active',
    championName: '',
    createdAt: Date.now(),
  };
  const existing = loadLocalTournaments();
  saveLocalTournaments([cup, ...existing]);
  return cup;
}

export function advanceLocalCup(
  cupId: string,
  bracketIndex: number,
  winnerName: string,
  winnerId: string,
): LocalTournament | null {
  const list = loadLocalTournaments();
  const idx = list.findIndex((c) => c.id === cupId);
  if (idx === -1) return null;
  const cup = { ...list[idx], bracket: list[idx].bracket.map((s) => ({ ...s })) };
  cup.bracket[bracketIndex].winnerId = winnerId;
  cup.bracket[bracketIndex].winnerName = winnerName;
  cup.bracket[bracketIndex].status = 'finished';

  if (bracketIndex === 0) {
    cup.bracket[2].whiteId = winnerId;
    cup.bracket[2].whiteName = winnerName;
  } else if (bracketIndex === 1) {
    cup.bracket[2].blackId = winnerId;
    cup.bracket[2].blackName = winnerName;
  } else if (bracketIndex === 2) {
    cup.status = 'finished';
    cup.championName = winnerName;
  }
  if (cup.bracket[2].whiteId && cup.bracket[2].blackId && cup.bracket[2].status === 'pending') {
    cup.bracket[2].status = 'ready';
  }
  list[idx] = cup;
  saveLocalTournaments(list);
  return cup;
}

export function deleteLocalCup(cupId: string): LocalTournament[] {
  const next = loadLocalTournaments().filter((c) => c.id !== cupId);
  saveLocalTournaments(next);
  return next;
}

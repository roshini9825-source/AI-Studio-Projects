import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Chess, type Square } from 'chess.js';
import { auth, firebaseConfigured, signInWithGoogle, signOutUser } from './firebase';
import { ChessSceneController } from './game/ChessSceneController';
import { chessAudio } from './game/chessAudio';
import {
  acceptDrawOffer,
  cancelWaitingRoom,
  claimOnlineTimeout,
  createPrivateRoom,
  createRematch,
  enterMatchmaking,
  ensurePlayerProfile,
  fetchMatchMoves,
  joinPrivateRoom,
  leaveMatchmaking,
  recordOwnMatchOutcome,
  resignOnlineMatch,
  setDrawOffer,
  submitOnlineMove,
  subscribeMatchmakingTicket,
  subscribeToMatch,
} from './services/multiplayerService';
import {
  advanceLocalCup,
  advanceOnlineBracket,
  incrementOwnTournamentWins,
  subscribeTournaments,
} from './services/tournamentService';
import {
  INITIAL_FEN,
  TIME_CONTROLS,
  type ActiveModal,
  type ActiveSession,
  type BoardTheme,
  type BracketSlot,
  type CameraPreset,
  type LocalTournament,
  type MatchDoc,
  type MoveRecord,
  type PieceColor,
  type PieceStyle,
  type PieceType,
  type PlayerProfile,
  type PromotionPiece,
  type ScreenState,
  type TimeControlKey,
  type TournamentDoc,
} from './types/chess';
import {
  computeMaterialAdvantage,
  evaluateGameOver,
  findKingSquare,
} from './utils/chessHelpers';
import { TitleOverlay } from './components/TitleOverlay';
import { GameHud } from './components/GameHud';
import { MatchmakingModal } from './components/MatchmakingModal';
import { TournamentsModal } from './components/TournamentsModal';
import { GameOverModal, PauseModal } from './components/PauseAndGameOverModal';

const PREFS_KEY = 'aurelia_chess_prefs_v1';

interface SavedPrefs {
  pieceStyle: PieceStyle;
  boardTheme: BoardTheme;
  timeControl: TimeControlKey;
  autoFlip: boolean;
  muted: boolean;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) throw new Error('none');
    const p = JSON.parse(raw);
    return {
      pieceStyle: p.pieceStyle === 'coins' ? 'coins' : 'staunton',
      boardTheme: p.boardTheme === 'marble' ? 'marble' : 'walnut',
      timeControl: p.timeControl === '3+0' || p.timeControl === '10+0' ? p.timeControl : '5+3',
      autoFlip: Boolean(p.autoFlip),
      muted: Boolean(p.muted),
    };
  } catch {
    return {
      pieceStyle: 'staunton',
      boardTheme: 'walnut',
      timeControl: '5+3',
      autoFlip: false,
      muted: false,
    };
  }
}

export default function App() {
  const initialPrefs = useRef<SavedPrefs>(loadPrefs()).current;

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChessSceneController | null>(null);
  const chessRef = useRef<Chess>(new Chess());
  const moveAnimIdRef = useRef(1);
  const matchUnsubRef = useRef<(() => void) | null>(null);
  const queueUnsubRef = useRef<(() => void) | null>(null);
  const activeMatchDocRef = useRef<MatchDoc | null>(null);
  const syncedPlyRef = useRef<number>(-1);
  const syncedMatchIdRef = useRef<string | null>(null);
  const lastTickMsRef = useRef<number>(Date.now());
  const timeoutClaimedRef = useRef<boolean>(false);
  const processedFinishIdsRef = useRef<Set<string>>(new Set());
  const pendingDeepLinkRef = useRef<string | null>(
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('match')
      : null,
  );
  const toastTimerRef = useRef<number | null>(null);

  const [webglLost, setWebglLost] = useState(false);
  const [screen, setScreen] = useState<ScreenState>('title');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [toast, setToast] = useState<string | null>(null);

  // Preferences
  const [pieceStyle, setPieceStyle] = useState<PieceStyle>(initialPrefs.pieceStyle);
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(initialPrefs.boardTheme);
  const [timeControl, setTimeControl] = useState<TimeControlKey>(initialPrefs.timeControl);
  const [autoFlip, setAutoFlip] = useState<boolean>(initialPrefs.autoFlip);
  const [muted, setMuted] = useState<boolean>(initialPrefs.muted);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('play');
  const [perspective, setPerspective] = useState<PieceColor>('w');
  const [dockOpen, setDockOpen] = useState<boolean>(true);

  // Auth & Firebase
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [tournaments, setTournaments] = useState<TournamentDoc[]>([]);
  const [focusTournamentId, setFocusTournamentId] = useState<string | null>(null);
  const [focusLocalCupId, setFocusLocalCupId] = useState<string | null>(null);

  // Matchmaking state
  const [isSearching, setIsSearching] = useState(false);
  const [searchElapsedSec, setSearchElapsedSec] = useState(0);
  const [mmBusy, setMmBusy] = useState(false);
  const [mmError, setMmError] = useState<string | null>(null);

  // Live board & session state
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [turn, setTurn] = useState<PieceColor>('w');
  const [isCheck, setIsCheck] = useState(false);
  const [whiteTimeMs, setWhiteTimeMs] = useState(TIME_CONTROLS[initialPrefs.timeControl].initialTimeMs);
  const [blackTimeMs, setBlackTimeMs] = useState(TIME_CONTROLS[initialPrefs.timeControl].initialTimeMs);
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);
  const [materialDiff, setMaterialDiff] = useState({ whiteDiff: 0, blackDiff: 0 });
  const localCupMatchMetaRef = useRef<{
    cupId: string;
    slot: BracketSlot;
  } | null>(null);

  // Refs synced with latest state for stable Three.js click callback
  const sessionRef = useRef<ActiveSession | null>(null);
  sessionRef.current = session;
  const selectedSquareRef = useRef<string | null>(null);
  selectedSquareRef.current = selectedSquare;
  const modalRef = useRef<ActiveModal>('none');
  modalRef.current = modal;
  const profileRef = useRef<PlayerProfile | null>(null);
  profileRef.current = profile;
  const pieceStyleRef = useRef<PieceStyle>(pieceStyle);
  pieceStyleRef.current = pieceStyle;
  const autoFlipRef = useRef<boolean>(autoFlip);
  autoFlipRef.current = autoFlip;
  const whiteTimeRef = useRef<number>(whiteTimeMs);
  whiteTimeRef.current = whiteTimeMs;
  const blackTimeRef = useRef<number>(blackTimeMs);
  blackTimeRef.current = blackTimeMs;
  const movesRef = useRef<MoveRecord[]>(moves);
  movesRef.current = moves;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Persist lightweight UI prefs
  useEffect(() => {
    chessAudio.setMuted(muted);
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ pieceStyle, boardTheme, timeControl, autoFlip, muted }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [pieceStyle, boardTheme, timeControl, autoFlip, muted]);

  // Push style/theme into live Three.js controller
  useEffect(() => {
    sceneRef.current?.setPieceStyle(pieceStyle);
  }, [pieceStyle]);

  useEffect(() => {
    sceneRef.current?.setBoardTheme(boardTheme);
  }, [boardTheme]);

  // Update board highlight meshes cleanly
  const syncHighlights = useCallback((selSq: string | null) => {
    const chess = chessRef.current;
    const legalTargets = selSq
      ? chess.moves({ square: selSq as Square, verbose: true }).map((m) => ({
          to: m.to,
          isCapture: Boolean(m.captured) || m.flags.includes('e'),
        }))
      : [];
    const last = movesRef.current[movesRef.current.length - 1] ?? null;
    const checkSq = chess.isCheck() ? findKingSquare(chess, chess.turn()) : null;
    sceneRef.current?.setHighlights({
      selectedSquare: selSq,
      legalTargets,
      lastMoveFrom: last?.from ?? null,
      lastMoveTo: last?.to ?? null,
      checkSquare: checkSq,
    });
  }, []);

  // Execute a legal move (local or online optimistic + atomic Firestore batch)
  const commitMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece) => {
      const sess = sessionRef.current;
      if (!sess || sess.status !== 'active') return;
      const chess = chessRef.current;
      const moverColor = chess.turn();

      let result;
      try {
        result = chess.move({ from, to, promotion });
      } catch {
        return;
      }
      if (!result) return;

      const tc = TIME_CONTROLS[sess.timeControl];
      let nextWhiteMs = whiteTimeRef.current;
      let nextBlackMs = blackTimeRef.current;
      if (moverColor === 'w') {
        nextWhiteMs += tc.incrementMs;
      } else {
        nextBlackMs += tc.incrementMs;
      }
      setWhiteTimeMs(nextWhiteMs);
      setBlackTimeMs(nextBlackMs);
      lastTickMsRef.current = Date.now();

      const nextFen = chess.fen();
      const nextPly = movesRef.current.length + 1;
      const newRecord: MoveRecord = {
        ply: nextPly,
        from: result.from,
        to: result.to,
        san: result.san,
        color: moverColor,
        fen: nextFen,
      };
      const updatedMoves = [...movesRef.current, newRecord];
      movesRef.current = updatedMoves;
      setMoves(updatedMoves);
      setTurn(chess.turn());
      const nowCheck = chess.isCheck();
      const nowMate = chess.isCheckmate();
      setIsCheck(nowCheck);
      setMaterialDiff(computeMaterialAdvantage(nextFen));
      setSelectedSquare(null);
      setPendingPromotion(null);

      const checkedKingSq = nowCheck ? findKingSquare(chess, chess.turn()) : null;
      sceneRef.current?.animateMove(
        {
          id: moveAnimIdRef.current++,
          from: result.from,
          to: result.to,
          color: moverColor,
          piece: result.piece as PieceType,
          captured: result.captured as PieceType | undefined,
          promotion: result.promotion as PromotionPiece | undefined,
          flags: result.flags,
          san: result.san,
          isCheck: nowCheck,
          isCheckmate: nowMate,
          checkedKingSquare: checkedKingSq,
        },
        nextFen,
      );
      sceneRef.current?.updateClockVisuals(chess.turn(), nextWhiteMs, nextBlackMs, tc.initialTimeMs);
      syncHighlights(null);

      const over = evaluateGameOver(chess);

      if (sess.mode === 'local') {
        if (over.finished) {
          const finishedSession: ActiveSession = {
            ...sess,
            status: 'finished',
            winner: over.winner,
            endReason: over.reason,
          };
          setSession(finishedSession);
          chessAudio.playGameOver(over.winner !== 'draw');

          if (localCupMatchMetaRef.current && (over.winner === 'w' || over.winner === 'b')) {
            const { cupId, slot } = localCupMatchMetaRef.current;
            const winName = over.winner === 'w' ? slot.whiteName : slot.blackName;
            const winId = over.winner === 'w' ? slot.whiteId : slot.blackId;
            advanceLocalCup(cupId, slot.matchIndex, winName, winId);
          }

          window.setTimeout(() => setModal('gameover'), nowMate ? 950 : 350);
        } else if (autoFlipRef.current) {
          const nextPersp = chess.turn();
          setPerspective(nextPersp);
          sceneRef.current?.setPerspective(nextPersp, true);
        }
        return;
      }

      // Online match: mark ply synced optimistically so our own snapshot doesn't double-animate
      const prof = profileRef.current;
      if (!prof || !sess.matchId) return;
      syncedPlyRef.current = nextPly;

      if (over.finished) {
        setSession({
          ...sess,
          status: 'finished',
          winner: over.winner,
          endReason: over.reason,
          drawOfferBy: '',
        });
      } else if (sess.drawOfferBy) {
        setSession({ ...sess, drawOfferBy: '' });
      }

      void submitOnlineMove({
        matchId: sess.matchId,
        playerId: prof.userId,
        ply: nextPly,
        color: moverColor,
        from: result.from,
        to: result.to,
        san: result.san,
        flags: result.flags,
        piece: result.piece,
        captured: result.captured ?? '',
        promotion: result.promotion ?? '',
        fen: nextFen,
        nextTurn: chess.turn(),
        whiteTimeMs: nextWhiteMs,
        blackTimeMs: nextBlackMs,
        status: over.finished ? 'finished' : 'active',
        winner: over.winner,
        endReason: over.reason,
      }).catch((err) => {
        console.error(err);
        showToast('Move failed to sync. Restoring latest board.');
        if (activeMatchDocRef.current) {
          const snap = activeMatchDocRef.current;
          chessRef.current.load(snap.fen);
          syncedPlyRef.current = snap.ply;
          sceneRef.current?.syncFromFen(snap.fen);
        }
      });
    },
    [showToast, syncHighlights],
  );

  // Handle board square clicks from Three.js raycaster
  const handleSquareClick = useCallback(
    (square: string) => {
      if (modalRef.current !== 'none') return;
      const sess = sessionRef.current;
      if (!sess || sess.status !== 'active') return;
      if (sess.myColor === 'spectator') return;

      const chess = chessRef.current;
      const currentTurn = chess.turn();
      if (sess.myColor !== 'both' && sess.myColor !== currentTurn) return;

      const currentSel = selectedSquareRef.current;
      const clickedPiece = chess.get(square as Square);

      if (currentSel) {
        if (currentSel === square) {
          setSelectedSquare(null);
          syncHighlights(null);
          return;
        }
        const legal = chess.moves({ square: currentSel as Square, verbose: true });
        const matching = legal.filter((m) => m.to === square);
        if (matching.length > 0) {
          if (matching.some((m) => m.promotion)) {
            setPendingPromotion({ from: currentSel, to: square, color: currentTurn });
            return;
          }
          commitMove(currentSel, square);
          return;
        }
      }

      if (clickedPiece && clickedPiece.color === currentTurn) {
        setSelectedSquare(square);
        chessAudio.playSelect(pieceStyleRef.current);
        syncHighlights(square);
      } else if (currentSel) {
        setSelectedSquare(null);
        syncHighlights(null);
      }
    },
    [commitMove, syncHighlights],
  );

  // Mount isolated Three.js controller once
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;
    const ctrl = new ChessSceneController(el, {
      onSquareClick: (sq) => handleSquareClick(sq),
      onWebGLContextLost: () => setWebglLost(true),
    });
    ctrl.setPieceStyle(initialPrefs.pieceStyle);
    ctrl.setBoardTheme(initialPrefs.boardTheme);
    sceneRef.current = ctrl;
    return () => {
      ctrl.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth readiness & profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const prof = await ensurePlayerProfile(nextUser.uid, nextUser.displayName);
          setProfile(prof);
        } catch (err) {
          console.error(err);
          showToast('Could not load player profile.');
        }
      } else {
        setProfile(null);
        setTournaments([]);
        if (isSearching) {
          setIsSearching(false);
          queueUnsubRef.current?.();
          queueUnsubRef.current = null;
        }
      }
      setAuthReady(true);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to public tournaments while modal is open and user is authenticated
  useEffect(() => {
    if (!authReady || !user || modal !== 'tournaments') return;
    const unsub = subscribeTournaments((list) => setTournaments(list));
    return unsub;
  }, [authReady, user, modal]);

  // Search timer ticker
  useEffect(() => {
    if (!isSearching) {
      setSearchElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setSearchElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isSearching]);

  // Clear online match subscription helper
  const clearOnlineSub = useCallback(() => {
    matchUnsubRef.current?.();
    matchUnsubRef.current = null;
    activeMatchDocRef.current = null;
    syncedMatchIdRef.current = null;
    syncedPlyRef.current = -1;
  }, []);

  // Start local 2-player match (or local cup slot)
  const startLocalMatch = useCallback(
    (opts?: { whiteName?: string; blackName?: string; tc?: TimeControlKey; cupMeta?: { cupId: string; slot: BracketSlot } }) => {
      clearOnlineSub();
      if (isSearching && profileRef.current) {
        void leaveMatchmaking(profileRef.current.userId);
        queueUnsubRef.current?.();
        queueUnsubRef.current = null;
        setIsSearching(false);
      }

      const tcKey = opts?.tc ?? timeControl;
      const tc = TIME_CONTROLS[tcKey];
      localCupMatchMetaRef.current = opts?.cupMeta ?? null;

      chessRef.current.load(INITIAL_FEN);
      movesRef.current = [];
      setMoves([]);
      setTurn('w');
      setIsCheck(false);
      setWhiteTimeMs(tc.initialTimeMs);
      setBlackTimeMs(tc.initialTimeMs);
      setMaterialDiff({ whiteDiff: 0, blackDiff: 0 });
      setSelectedSquare(null);
      setPendingPromotion(null);
      timeoutClaimedRef.current = false;
      lastTickMsRef.current = Date.now();

      setSession({
        mode: 'local',
        matchId: null,
        timeControl: tcKey,
        myColor: 'both',
        whiteName: opts?.whiteName ?? 'White',
        blackName: opts?.blackName ?? 'Black',
        whiteRating: null,
        blackRating: null,
        status: 'active',
        winner: '',
        endReason: '',
        drawOfferBy: '',
        tournamentId: null,
        bracketIndex: opts?.cupMeta?.slot.matchIndex ?? -1,
        localTournamentId: opts?.cupMeta?.cupId ?? null,
        rematchId: '',
        ratingDelta: null,
      });
      setScreen('playing');
      setModal('none');
      setPerspective('w');
      setCameraPreset('play');

      const ctrl = sceneRef.current;
      if (ctrl) {
        ctrl.syncFromFen(INITIAL_FEN);
        ctrl.setHighlights({
          selectedSquare: null,
          legalTargets: [],
          lastMoveFrom: null,
          lastMoveTo: null,
          checkSquare: null,
        });
        ctrl.updateClockVisuals('w', tc.initialTimeMs, tc.initialTimeMs, tc.initialTimeMs);
        ctrl.setTitleMode(false);
        ctrl.setPerspective('w', true);
        ctrl.triggerCoinToss(true);
      }
    },
    [clearOnlineSub, isSearching, timeControl],
  );

  // Handle completed online match: ELO update + tournament advancement
  const handleOnlineMatchFinished = useCallback(
    async (docData: MatchDoc, myColor: PieceColor | 'spectator') => {
      if (processedFinishIdsRef.current.has(docData.matchId)) return;
      processedFinishIdsRef.current.add(docData.matchId);
      const prof = profileRef.current;
      if (!prof || myColor === 'spectator' || docData.endReason === 'cancelled') return;

      const score: 0 | 0.5 | 1 =
        docData.winner === 'draw' ? 0.5 : docData.winner === myColor ? 1 : 0;
      const oppRating = myColor === 'w' ? docData.blackRating || 1200 : docData.whiteRating || 1200;

      if (docData.mode === 'ranked' || docData.mode === 'tournament') {
        try {
          const { updated, delta } = await recordOwnMatchOutcome(prof, oppRating, score);
          setProfile(updated);
          setSession((prev) =>
            prev && prev.matchId === docData.matchId ? { ...prev, ratingDelta: delta } : prev,
          );
        } catch (err) {
          console.error(err);
        }
      }

      if (
        docData.mode === 'tournament' &&
        docData.tournamentId &&
        docData.bracketIndex >= 0 &&
        (docData.winner === 'w' || docData.winner === 'b') &&
        docData.winner === myColor
      ) {
        try {
          const { crownedChampion } = await advanceOnlineBracket({
            tournamentId: docData.tournamentId,
            bracketIndex: docData.bracketIndex,
            winnerId: prof.userId,
            winnerName: prof.displayName,
            actorUid: prof.userId,
          });
          if (crownedChampion) {
            const latest = profileRef.current ?? prof;
            const bumped = await incrementOwnTournamentWins(latest);
            setProfile(bumped);
            showToast('You won the tournament championship!');
          }
        } catch (err) {
          console.error(err);
        }
      }
    },
    [showToast],
  );

  // Open & subscribe to a live online match
  const openOnlineMatch = useCallback(
    (matchId: string, playToss = false) => {
      const prof = profileRef.current;
      if (!prof) return;
      clearOnlineSub();
      localCupMatchMetaRef.current = null;
      timeoutClaimedRef.current = false;
      setSelectedSquare(null);
      setPendingPromotion(null);
      setModal('none');
      setScreen('playing');

      let firstSnapshot = true;

      matchUnsubRef.current = subscribeToMatch(
        matchId,
        (docData) => {
          const prevDoc = activeMatchDocRef.current;
          activeMatchDocRef.current = docData;

          const myColor: PieceColor | 'spectator' =
            docData.whitePlayerId === prof.userId
              ? 'w'
              : docData.blackPlayerId === prof.userId
                ? 'b'
                : 'spectator';

          const nextPersp: PieceColor = myColor === 'b' ? 'b' : 'w';
          const isNewMatch = syncedMatchIdRef.current !== docData.matchId;

          if (isNewMatch) {
            syncedMatchIdRef.current = docData.matchId;
            syncedPlyRef.current = docData.ply;
            chessRef.current.load(docData.fen);
            setPerspective(nextPersp);
            setCameraPreset('play');

            const ctrl = sceneRef.current;
            if (ctrl) {
              ctrl.syncFromFen(docData.fen);
              ctrl.setTitleMode(false);
              ctrl.setPerspective(nextPersp, true);
              if (playToss && docData.ply === 0 && myColor !== 'spectator') {
                ctrl.triggerCoinToss(myColor === 'w');
              }
            }

            if (docData.ply > 0) {
              void fetchMatchMoves(docData.matchId)
                .then((hist) => {
                  movesRef.current = hist;
                  setMoves(hist);
                  syncHighlights(null);
                })
                .catch(() => {});
            } else {
              movesRef.current = [];
              setMoves([]);
              syncHighlights(null);
            }
          } else if (docData.ply > syncedPlyRef.current) {
            const deltaPly = docData.ply - syncedPlyRef.current;
            syncedPlyRef.current = docData.ply;
            chessRef.current.load(docData.fen);

            if (docData.lastMoveSan) {
              const movedColor: PieceColor = docData.turn === 'w' ? 'b' : 'w';
              const rec: MoveRecord = {
                ply: docData.ply,
                from: docData.lastMoveFrom,
                to: docData.lastMoveTo,
                san: docData.lastMoveSan,
                color: movedColor,
                fen: docData.fen,
              };
              const nextMoves = [...movesRef.current.filter((m) => m.ply !== docData.ply), rec].sort(
                (a, b) => a.ply - b.ply,
              );
              movesRef.current = nextMoves;
              setMoves(nextMoves);
            }

            const nowCheck = chessRef.current.isCheck();
            const nowMate = chessRef.current.isCheckmate();
            const checkedKingSq = nowCheck
              ? findKingSquare(chessRef.current, chessRef.current.turn())
              : null;

            if (deltaPly === 1 && docData.lastMoveFrom && docData.lastMoveTo && docData.lastMovePiece) {
              sceneRef.current?.animateMove(
                {
                  id: moveAnimIdRef.current++,
                  from: docData.lastMoveFrom,
                  to: docData.lastMoveTo,
                  color: docData.turn === 'w' ? 'b' : 'w',
                  piece: docData.lastMovePiece as PieceType,
                  captured: (docData.lastMoveCaptured || undefined) as PieceType | undefined,
                  promotion: (docData.lastMovePromotion || undefined) as PromotionPiece | undefined,
                  flags: docData.lastMoveFlags,
                  san: docData.lastMoveSan,
                  isCheck: nowCheck,
                  isCheckmate: nowMate,
                  checkedKingSquare: checkedKingSq,
                },
                docData.fen,
              );
            } else {
              sceneRef.current?.syncFromFen(docData.fen);
            }
            setSelectedSquare(null);
            syncHighlights(null);
          }

          // Account for elapsed time since server updatedAt for active matches
          let wMs = docData.whiteTimeMs;
          let bMs = docData.blackTimeMs;
          if (docData.status === 'active' && docData.updatedAt && docData.ply > 0) {
            const elapsed = Math.max(0, Date.now() - docData.updatedAt.toMillis());
            if (docData.turn === 'w') wMs = Math.max(0, wMs - elapsed);
            else bMs = Math.max(0, bMs - elapsed);
          }
          setWhiteTimeMs(wMs);
          setBlackTimeMs(bMs);
          lastTickMsRef.current = Date.now();
          sceneRef.current?.updateClockVisuals(docData.turn, wMs, bMs, docData.initialTimeMs);

          setTurn(docData.turn);
          setIsCheck(chessRef.current.isCheck());
          setMaterialDiff(computeMaterialAdvantage(docData.fen));

          // Opponent just joined waiting private room
          if (prevDoc?.status === 'waiting' && docData.status === 'active') {
            chessAudio.playMatchFound();
            showToast(`${docData.blackPlayerName} joined the match.`);
            if (myColor !== 'spectator') {
              sceneRef.current?.triggerCoinToss(myColor === 'w');
            }
          }

          setSession((prev) => ({
            mode: docData.mode,
            matchId: docData.matchId,
            timeControl: docData.timeControl,
            myColor,
            whiteName: docData.whitePlayerName,
            blackName: docData.blackPlayerName,
            whiteRating: docData.whiteRating,
            blackRating: docData.blackRating || null,
            status: docData.status,
            winner: docData.winner,
            endReason: docData.endReason,
            drawOfferBy: docData.drawOfferBy,
            tournamentId: docData.tournamentId || null,
            bracketIndex: docData.bracketIndex,
            localTournamentId: null,
            rematchId: docData.rematchId,
            ratingDelta: prev?.matchId === docData.matchId ? prev.ratingDelta : null,
          }));

          // Notify if match finished
          if (docData.status === 'finished' && (firstSnapshot || prevDoc?.status !== 'finished')) {
            if (!firstSnapshot) {
              chessAudio.playGameOver(
                myColor !== 'spectator' && docData.winner === myColor,
              );
              window.setTimeout(() => setModal('gameover'), docData.endReason === 'checkmate' ? 950 : 300);
            } else {
              setModal('gameover');
            }
            void handleOnlineMatchFinished(docData, myColor);
          }

          firstSnapshot = false;
        },
        () => {
          showToast('Match not found.');
          setModal('none');
          setScreen('title');
          sceneRef.current?.setTitleMode(true);
        },
      );
    },
    [clearOnlineSub, handleOnlineMatchFinished, showToast, syncHighlights],
  );

  // Handle ?match=CODE deep link once signed in
  useEffect(() => {
    if (!authReady || !profile || !pendingDeepLinkRef.current) return;
    const code = pendingDeepLinkRef.current;
    pendingDeepLinkRef.current = null;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('match');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
    void joinPrivateRoom(profile, code)
      .then((m) => openOnlineMatch(m.matchId, m.ply === 0))
      .catch(() => openOnlineMatch(code, false));
  }, [authReady, profile, openOnlineMatch]);

  // Live countdown chess clock (runs only when a match is active)
  useEffect(() => {
    if (screen !== 'playing' || !session || session.status !== 'active') return;
    // Start ticking once at least one move has been played (standard courtesy)
    if (moves.length === 0) return;

    lastTickMsRef.current = Date.now();
    const tc = TIME_CONTROLS[session.timeControl];
    const id = window.setInterval(() => {
      if (modalRef.current === 'pause' && sessionRef.current?.mode === 'local') {
        lastTickMsRef.current = Date.now();
        return;
      }
      const now = Date.now();
      const dt = now - lastTickMsRef.current;
      lastTickMsRef.current = now;
      if (dt <= 0) return;

      const curTurn = chessRef.current.turn();
      if (curTurn === 'w') {
        const next = Math.max(0, whiteTimeRef.current - dt);
        setWhiteTimeMs(next);
        sceneRef.current?.updateClockVisuals('w', next, blackTimeRef.current, tc.initialTimeMs);
        if (next === 0 && !timeoutClaimedRef.current) {
          timeoutClaimedRef.current = true;
          handleFlagFall('w');
        }
      } else {
        const next = Math.max(0, blackTimeRef.current - dt);
        setBlackTimeMs(next);
        sceneRef.current?.updateClockVisuals('b', whiteTimeRef.current, next, tc.initialTimeMs);
        if (next === 0 && !timeoutClaimedRef.current) {
          timeoutClaimedRef.current = true;
          handleFlagFall('b');
        }
      }
    }, 100);

    const handleFlagFall = (flagged: PieceColor) => {
      const s = sessionRef.current;
      if (!s || s.status !== 'active') return;
      if (s.mode === 'local') {
        const winner: PieceColor = flagged === 'w' ? 'b' : 'w';
        setSession({ ...s, status: 'finished', winner, endReason: 'timeout' });
        chessAudio.playGameOver(true);
        if (localCupMatchMetaRef.current) {
          const { cupId, slot } = localCupMatchMetaRef.current;
          advanceLocalCup(
            cupId,
            slot.matchIndex,
            winner === 'w' ? slot.whiteName : slot.blackName,
            winner === 'w' ? slot.whiteId : slot.blackId,
          );
        }
        setModal('gameover');
      } else if (s.matchId && s.myColor !== 'spectator') {
        void claimOnlineTimeout(s.matchId, flagged, whiteTimeRef.current, blackTimeRef.current).catch(
          () => {},
        );
      }
    };

    return () => window.clearInterval(id);
  }, [screen, session?.status, session?.mode, session?.timeControl, moves.length]);

  // Global keyboard shortcuts (Enter/Space on Title, Esc pause/close, H dock toggle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (screen === 'title' && modal === 'none' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startLocalMatch();
        return;
      }
      if (e.key === 'Escape') {
        if (pendingPromotion) {
          setPendingPromotion(null);
        } else if (modal !== 'none') {
          setModal('none');
        } else if (screen === 'playing') {
          setModal('pause');
        }
        return;
      }
      if ((e.key === 'h' || e.key === 'H') && screen === 'playing' && modal === 'none') {
        setDockOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, modal, pendingPromotion, startLocalMatch]);

  // Cleanup listeners on unmount
  useEffect(() => {
    return () => {
      matchUnsubRef.current?.();
      queueUnsubRef.current?.();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auth actions
  const handleSignIn = async () => {
    if (!firebaseConfigured || !navigator.onLine) {
      showToast(firebaseConfigured ? 'Online play needs an internet connection.' : 'Online play is not configured in this build. Local play works offline.');
      return;
    }
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      showToast('Sign-in was cancelled or blocked.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    if (profile && isSearching) {
      await leaveMatchmaking(profile.userId);
      queueUnsubRef.current?.();
      queueUnsubRef.current = null;
      setIsSearching(false);
    }
    await signOutUser();
    showToast('Signed out.');
  };

  // Matchmaking handlers
  const handleStartSearch = async () => {
    if (!profile) return;
    setMmBusy(true);
    setMmError(null);
    try {
      const { matchedMatchId } = await enterMatchmaking(profile, timeControl);
      if (matchedMatchId) {
        chessAudio.playMatchFound();
        showToast('Opponent found!');
        openOnlineMatch(matchedMatchId, true);
      } else {
        setIsSearching(true);
        queueUnsubRef.current?.();
        queueUnsubRef.current = subscribeMatchmakingTicket(profile.userId, (matchId) => {
          queueUnsubRef.current?.();
          queueUnsubRef.current = null;
          setIsSearching(false);
          void leaveMatchmaking(profile.userId);
          chessAudio.playMatchFound();
          showToast('Opponent found!');
          openOnlineMatch(matchId, true);
        });
      }
    } catch (err) {
      setMmError(err instanceof Error ? err.message : 'Unable to enter matchmaking.');
    } finally {
      setMmBusy(false);
    }
  };

  const handleCancelSearch = async () => {
    queueUnsubRef.current?.();
    queueUnsubRef.current = null;
    setIsSearching(false);
    if (profile) {
      await leaveMatchmaking(profile.userId);
    }
  };

  const handleCreatePrivateRoom = async () => {
    if (!profile) return;
    setMmBusy(true);
    setMmError(null);
    try {
      const code = await createPrivateRoom(profile, timeControl);
      openOnlineMatch(code, false);
      showToast(`Room ${code} created.`);
    } catch (err) {
      setMmError(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setMmBusy(false);
    }
  };

  const handleJoinPrivateRoom = async (code: string) => {
    if (!profile) return;
    setMmBusy(true);
    setMmError(null);
    try {
      const match = await joinPrivateRoom(profile, code);
      chessAudio.playMatchFound();
      openOnlineMatch(match.matchId, match.ply === 0);
    } catch (err) {
      setMmError(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setMmBusy(false);
    }
  };

  // In-game action handlers
  const handleUndo = () => {
    if (!session || session.mode !== 'local' || session.status !== 'active') return;
    const undone = chessRef.current.undo();
    if (!undone) return;
    const nextFen = chessRef.current.fen();
    const nextMoves = movesRef.current.slice(0, -1);
    movesRef.current = nextMoves;
    setMoves(nextMoves);
    setTurn(chessRef.current.turn());
    setIsCheck(chessRef.current.isCheck());
    setMaterialDiff(computeMaterialAdvantage(nextFen));
    setSelectedSquare(null);
    sceneRef.current?.syncFromFen(nextFen);
    syncHighlights(null);
  };

  const handleResign = () => {
    if (!session || session.status !== 'active' || session.myColor === 'spectator') return;
    if (session.mode === 'local') {
      const loser = chessRef.current.turn();
      const winner: PieceColor = loser === 'w' ? 'b' : 'w';
      setSession({ ...session, status: 'finished', winner, endReason: 'resign' });
      chessAudio.playGameOver(true);
      if (localCupMatchMetaRef.current) {
        const { cupId, slot } = localCupMatchMetaRef.current;
        advanceLocalCup(
          cupId,
          slot.matchIndex,
          winner === 'w' ? slot.whiteName : slot.blackName,
          winner === 'w' ? slot.whiteId : slot.blackId,
        );
      }
      setModal('gameover');
    } else if (session.matchId && (session.myColor === 'w' || session.myColor === 'b')) {
      void resignOnlineMatch(session.matchId, session.myColor).catch(() =>
        showToast('Could not submit resignation.'),
      );
    }
  };

  const handleRematch = async () => {
    if (!session) return;
    if (session.mode === 'local') {
      if (localCupMatchMetaRef.current) {
        const { cupId, slot } = localCupMatchMetaRef.current;
        startLocalMatch({
          whiteName: slot.whiteName,
          blackName: slot.blackName,
          tc: session.timeControl,
          cupMeta: { cupId, slot },
        });
      } else {
        startLocalMatch({ tc: session.timeControl });
      }
      return;
    }
    if (session.rematchId) {
      openOnlineMatch(session.rematchId, true);
      return;
    }
    const prevDoc = activeMatchDocRef.current;
    if (!prevDoc || !profile) return;
    try {
      const nextId = await createRematch(prevDoc, profile.userId);
      openOnlineMatch(nextId, true);
    } catch {
      showToast('Could not start rematch.');
    }
  };

  const handleMainMenu = () => {
    clearOnlineSub();
    if (isSearching && profile) {
      void handleCancelSearch();
    }
    setModal('none');
    setScreen('title');
    setSession(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    chessRef.current.load(INITIAL_FEN);
    sceneRef.current?.syncFromFen(INITIAL_FEN);
    sceneRef.current?.setHighlights({
      selectedSquare: null,
      legalTargets: [],
      lastMoveFrom: null,
      lastMoveTo: null,
      checkSquare: null,
    });
    sceneRef.current?.setTitleMode(true);
  };

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(() => showToast(label));
    } else {
      showToast(text);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1b1511] select-none">
      {/* Isolated WebGL canvas mount — never re-rendered by React state updates */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#18120e] p-6 text-center">
          <div className="max-w-sm rounded-xl border border-[#d0a85c]/30 bg-[#221a15] p-6">
            <h2 className="font-display text-xl font-semibold text-[#e6c47c]">Graphics context lost</h2>
            <p className="mt-2 text-xs text-[#c6b8a2]">
              The 3D viewport was paused by your browser. Reload to restore the board.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[40px] rounded-lg bg-[#d0a85c] px-5 text-xs font-semibold text-[#1a130d]"
            >
              Reload
            </button>
          </div>
        </div>
      )}

      {screen === 'title' && (
        <TitleOverlay
          profile={profile}
          authReady={authReady}
          signingIn={signingIn}
          muted={muted}
          timeControl={timeControl}
          pieceStyle={pieceStyle}
          boardTheme={boardTheme}
          onTimeControlChange={setTimeControl}
          onPieceStyleChange={setPieceStyle}
          onBoardThemeChange={setBoardTheme}
          onStartLocal={() => startLocalMatch()}
          onOpenMatchmaking={() => {
            setMmError(null);
            setModal('matchmaking');
          }}
          onOpenTournaments={() => {
            setFocusTournamentId(null);
            setFocusLocalCupId(null);
            setModal('tournaments');
          }}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
          onToggleMute={() => setMuted((m) => !m)}
        />
      )}

      {screen === 'playing' && session && (
        <GameHud
          session={session}
          turn={turn}
          isCheck={isCheck}
          whiteTimeMs={whiteTimeMs}
          blackTimeMs={blackTimeMs}
          whiteMatDiff={materialDiff.whiteDiff}
          blackMatDiff={materialDiff.blackDiff}
          moves={moves}
          muted={muted}
          dockOpen={dockOpen}
          cameraPreset={cameraPreset}
          pieceStyle={pieceStyle}
          boardTheme={boardTheme}
          autoFlip={autoFlip}
          currentUid={profile?.userId ?? null}
          pendingPromotion={pendingPromotion}
          onToggleDock={() => setDockOpen((v) => !v)}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenPause={() => setModal('pause')}
          onCameraPreset={(preset) => {
            setCameraPreset(preset);
            sceneRef.current?.setCameraPreset(preset);
          }}
          onFlipBoard={() => {
            const next: PieceColor = perspective === 'w' ? 'b' : 'w';
            setPerspective(next);
            sceneRef.current?.setPerspective(next, true);
          }}
          onPieceStyleChange={setPieceStyle}
          onBoardThemeChange={setBoardTheme}
          onToggleAutoFlip={() => setAutoFlip((v) => !v)}
          onUndo={handleUndo}
          onOfferDraw={() => {
            if (session.matchId && profile) {
              void setDrawOffer(session.matchId, profile.userId).then(() =>
                showToast('Draw offer sent.'),
              );
            }
          }}
          onAcceptDraw={() => {
            if (session.matchId) void acceptDrawOffer(session.matchId);
          }}
          onDeclineDraw={() => {
            if (session.matchId) void setDrawOffer(session.matchId, '');
          }}
          onResign={handleResign}
          onSelectPromotion={(piece) => {
            if (pendingPromotion) commitMove(pendingPromotion.from, pendingPromotion.to, piece);
          }}
          onCancelPromotion={() => {
            setPendingPromotion(null);
            setSelectedSquare(null);
            syncHighlights(null);
          }}
          onCopyCode={() => {
            if (session.matchId) copyText(session.matchId, 'Room code copied.');
          }}
          onCopyInviteLink={() => {
            if (session.matchId) {
              const link = `${window.location.origin}${window.location.pathname}?match=${session.matchId}`;
              copyText(link, 'Invite link copied.');
            }
          }}
          onCancelWaiting={() => {
            if (session.matchId) {
              void cancelWaitingRoom(session.matchId);
            }
            handleMainMenu();
          }}
        />
      )}

      {modal === 'matchmaking' && (
        <MatchmakingModal
          profile={profile}
          signingIn={signingIn}
          timeControl={timeControl}
          isSearching={isSearching}
          searchElapsedSec={searchElapsedSec}
          busy={mmBusy}
          errorText={mmError}
          onTimeControlChange={setTimeControl}
          onStartSearch={() => void handleStartSearch()}
          onCancelSearch={() => void handleCancelSearch()}
          onCreatePrivateRoom={() => void handleCreatePrivateRoom()}
          onJoinPrivateRoom={(code) => void handleJoinPrivateRoom(code)}
          onOpenMatch={(matchId) => openOnlineMatch(matchId, false)}
          onProfileUpdated={setProfile}
          onSignIn={() => void handleSignIn()}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'tournaments' && (
        <TournamentsModal
          profile={profile}
          signingIn={signingIn}
          tournaments={tournaments}
          initialTournamentId={focusTournamentId}
          initialLocalCupId={focusLocalCupId}
          onSignIn={() => void handleSignIn()}
          onOpenOnlineMatch={(matchId) => openOnlineMatch(matchId, true)}
          onStartLocalCupMatch={(cup: LocalTournament, slot: BracketSlot) => {
            startLocalMatch({
              whiteName: slot.whiteName,
              blackName: slot.blackName,
              tc: cup.timeControl,
              cupMeta: { cupId: cup.id, slot },
            });
          }}
          onNotify={showToast}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'pause' && session && (
        <PauseModal
          session={session}
          onResume={() => setModal('none')}
          onRematch={() => void handleRematch()}
          onOpenMatchmaking={() => setModal('matchmaking')}
          onOpenTournaments={() => {
            setFocusTournamentId(session.tournamentId);
            setFocusLocalCupId(session.localTournamentId);
            setModal('tournaments');
          }}
          onMainMenu={handleMainMenu}
        />
      )}

      {modal === 'gameover' && session && (
        <GameOverModal
          session={session}
          moveCount={moves.length}
          onRematch={() => void handleRematch()}
          onOpenBracket={() => {
            setFocusTournamentId(session.tournamentId);
            setFocusLocalCupId(session.localTournamentId);
            setModal('tournaments');
          }}
          onInspectBoard={() => setModal('none')}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Subtle transient feedback toast */}
      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-lg border border-[#d0a85c]/40 bg-[#1a140f]/96 px-4 py-2 text-xs font-medium text-[#f5e7c9]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

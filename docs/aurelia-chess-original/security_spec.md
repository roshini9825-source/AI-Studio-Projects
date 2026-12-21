# Aurelia Chess — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Zero PII Exposure**: `players/{playerId}` stores only `userId`, `displayName`, `rating`, `wins`, `losses`, `draws`, `tournamentsWon`, `isPublic`, `createdAt`, `updatedAt`. Email addresses, phone numbers, and photos are never written to Firestore.
2. **Owner-Scoped Profile Integrity**: A player may only create their own `players/{uid}` document starting at rating `1200` and `0` wins/losses/draws/tournamentsWon. Updates are split into explicit actions: `updateDisplayName`, `recordMatchResult` (rating delta `<= 64`, total games incremented by exactly `1`), and `recordTournamentWin` (`tournamentsWon` incremented by `1`).
3. **Atomic Matchmaking**: A waiting `matchmaking_queue/{otherUid}` document may only be transitioned to `status: 'matched'` if the referenced `matches/{matchId}` document exists after the transaction (`existsAfter`), and cannot be modified once matched.
4. **Strict Turn & Move Atomicity**: Only the player whose color matches `existing().turn` may advance `ply` by exactly `+1` on an `active` match, and a matching immutable `matches/{matchId}/moves/{ply}` document must be created atomically (`existsAfter`).
5. **Terminal State Locking**: Once a `match` reaches `status: 'finished'`, no move, resignation, draw, or timeout mutation is allowed (only linking a single `rematchId` once when empty). Once a `tournament` reaches `status: 'finished'`, no updates are permitted.
6. **Self-Only Resignation & Mutual Draws**: A player may only resign in favor of their opponent. A draw may only be accepted by the player who did NOT issue `drawOfferBy`.
7. **Bounded Tournament Rosters**: `participantIds` is strictly bounded to `<= 8` entries and must stay equal to `participantCount`. `bracket` is strictly bounded to `<= 7` slots. Joining requires atomically creating `tournaments/{id}/entries/{uid}`.
8. **Temporal & ID Integrity**: All `createdAt`/`updatedAt`/`joinedAt` fields must equal `request.time`. All single-document path IDs must pass `isValidId` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`). All string fields carry explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target Path | Attack Vector | Payload Summary | Expected |
|---|---|---|---|---|
| 1 | `players/victimUid` | Identity Spoofing (create) | Create profile with `userId: "victimUid"` while signed in as `attackerUid` | `PERMISSION_DENIED` |
| 2 | `players/attackerUid` | Rating Inflation (create) | Create profile with `rating: 3000, wins: 99` | `PERMISSION_DENIED` |
| 3 | `players/attackerUid` | Rating Jump (update) | Update `rating` from `1200` to `2500` in one step | `PERMISSION_DENIED` |
| 4 | `players/attackerUid` | Shadow / Ghost Field | Update with extra field `isAdmin: true` or `email: "a@b.com"` | `PERMISSION_DENIED` |
| 5 | `matchmaking_queue/victimUid` | Phantom Match Claim | Update `status: "matched", matchId: "nonexistent"` without creating match doc | `PERMISSION_DENIED` |
| 6 | `matches/m1` | Out-of-Turn Move | Black submits move while `existing().turn == "w"` | `PERMISSION_DENIED` |
| 7 | `matches/m1` | Unlogged Move (Sync Gap) | White updates `ply: 1` without creating `matches/m1/moves/1` | `PERMISSION_DENIED` |
| 8 | `matches/m1` | Force Opponent Resign | White sends `status: "finished", winner: "w", endReason: "resign"` | `PERMISSION_DENIED` |
| 9 | `matches/m1` | Self-Accept Draw | White sends `acceptDraw` when `drawOfferBy == whiteUid` | `PERMISSION_DENIED` |
| 10 | `matches/m1` | Terminal State Tampering | Update `winner` on an already `finished` match | `PERMISSION_DENIED` |
| 11 | `tournaments/t1` | Roster Overflow / Spoof | Add a 9th player or add someone else's UID to `participantIds` | `PERMISSION_DENIED` |
| 12 | `matches/../../bad$id` | ID Poisoning / Forged Timestamp | Write doc with invalid ID chars or client-side `createdAt` `!= request.time` | `PERMISSION_DENIED` |

## 3. Red Team Audit Summary (Phase 5)

- **Shadow Update Test**: Every `create` checks `hasAll` + `hasOnly`; every `update` action checks `affectedKeys().hasOnly([...])` and begins with `isValid[Entity](incoming())`. **PASS**.
- **Email Verification Test**: All write rules require `isVerifiedUser()` (`request.auth != null && request.auth.token.email_verified == true`). **PASS**.
- **PII Blanket Test**: No PII fields exist in any schema or rule allowlist; `email` is rejected as an unknown key. **PASS**.
- **Query Trust Test**: Every `allow list` rule evaluates `resource.data` (or parent `get()`) against `request.auth.uid` or explicit public visibility flags (`isPublic == true`, `status == 'waiting'`). **PASS**.
- **Value Poisoning Test**: Every `allow update` wraps all branches inside `isValid[Entity](incoming())` checking exact types, enums, and `.size()` caps. **PASS**.

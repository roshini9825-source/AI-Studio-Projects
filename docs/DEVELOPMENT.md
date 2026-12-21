# Development guide

## Architecture
- **Games** are independent Vite projects in `games/<id>`, each with `gameverse.json` (id, name, description, category, version, entry, thumbnail, controls, hasScore). `scripts/build-games.mjs` builds each with `base: './'` and stages the output + `registry.json` into `gaming-hub/public/games/`.
- **Integration patches** (`scripts/patch-games.mjs`, `patch-assets.mjs`, already applied; idempotent): relative base path; Google Fonts replaced with bundled `@fontsource` fonts; hard-coded `/src/assets/...` URLs converted to Vite imports; unused AI Studio server deps removed (`@google/genai`, express…); the Firebase config in Aurelia Chess replaced by `VITE_FIREBASE_*`; the startup Firestore probe removed. Gameplay code is untouched.
- **Bridge** (`scripts/gameverse-bridge.js`, copied into every game): (1) namespaces the game's `localStorage` as `gv:<gameId>:<key>` so saves can never collide; (2) posts save/ready/error events to the hub; (3) answers `snapshot` requests; (4) routes `AudioContext.destination` through a master gain so the hub's volume/mute applies to every game.
- **Hub** loads games in a same-origin sandboxed iframe (`allow-scripts allow-same-origin allow-pointer-lock allow-forms`). Same-origin is required for the games' own localStorage.
- **Local data** (IndexedDB `gameverse`): profiles, sessions, scores, saves (mirror of each game's keys + sync metadata), conflicts, kv (settings), games (admin overrides). In-memory fallback if IndexedDB is blocked.
- **Scores/XP** come only from real data: play time, first play of a game, and scores read from the games' own saves (`game-engine/scoreExtractors.ts`: Bird Island Siege, BLACKBOX // RL, Temple Run, Candy Busters, Shadow Ninja). Aurelia Chess, Skyline Slinger and Iron Alley (which stores no progress) have no score concept and are not ranked.
- **Sync** (`services/sync.ts`, `syncMerge.ts`): lazy-loaded Firebase; deterministic doc ids (idempotent, no duplicates); profile merge is forward-only (max XP/time, union of achievements/favourites); per-game saves: push if only local changed, pull if only cloud changed, if both changed the newest wins and the loser is archived in the `conflicts` store. A running game's save is never overwritten. Failures never touch local data.
- **Firestore rules** (`firebase/firestore.rules`): Aurelia Chess' original hardened rules + `gv_*` collections (owner-only profiles/saves with field validation; public-read leaderboard where scores can only increase). Scores are client-reported; this cannot prove authenticity.
- **Electron** (`gaming-hub/electron`): custom `app://gameverse/` protocol with path-traversal guard; contextIsolation, sandbox, no nodeIntegration; explicit preload API; IPC validates sender + arguments; navigation restricted; external https links open in the OS browser; network allow-list (app://, Firebase/Google only); permissions denied except fullscreen/pointer-lock. Admin "Add game from folder" copies a built game into `userData/user-games` and injects the bridge.
- **Android** (`gaming-hub/android`): Capacitor 7, https scheme, back-button, landscape lock and immersive mode plugins, release signing from env/`keystore.properties`.
- SQLite was **not** used: IndexedDB is persistent in both Electron and the Android WebView, so it was unnecessary.

## Adding a game
Put a Vite project in `games/<id>/` with `base: './'`, include `gameverse.json` and `thumbnail.jpg`, run `node scripts/patch-games.mjs` (add its fonts to the table) and `node scripts/build-games.mjs`. If it has scores, add an extractor in `scoreExtractors.ts`.

## Builds
- Web/hub: `npm run build` in `gaming-hub`.
- Windows installer: `npm run dist:win` **on Windows** (or the Release workflow). Building NSIS on Linux needs Wine.
- Android: `npm run android:release` needs the Android SDK, JDK 21 and a keystore: `GV_KEYSTORE_FILE`, `GV_KEYSTORE_PASSWORD`, `GV_KEY_ALIAS`, `GV_KEY_PASSWORD` (or `android/keystore.properties`, git-ignored). Create a keystore once with `keytool -genkeypair -v -keystore gameverse.keystore -alias gameverse -keyalg RSA -keysize 2048 -validity 10000` and **back it up**: losing it means you can't update the app.
- Release: push a tag `vX.Y.Z`. Required GitHub secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `VITE_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT`, `FIREBASE_PROJECT_ID`; optional `WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD` for Windows code signing. Replace `REPLACE_OWNER` in `gaming-hub/package.json`.

## Known limitations
- Aurelia Chess online play uses a Google sign-in *popup*, which doesn't work inside Electron/Android WebView; local play is unaffected. Fixing it needs a redirect/native auth flow.
- Hub "Pause" freezes rendering by hiding the iframe; whether a game's internal timers pause is game-dependent.
- Temple Run (v2, seven kingdoms) ships a built-in, seeded sample leaderboard inside the game; the hub does not show or sync it.
- Games that rely on keyboard (Skyline Slinger, BLACKBOX // RL) have not been checked for touch usability on a phone.

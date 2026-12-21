# Gaming Verse

Offline-first multi-game hub: eight complete games (3D, physics, puzzle, fighting and platformer) in one app for **Windows (Electron)** and **Android (Capacitor)**, with a shared profile, XP, achievements, leaderboards and optional **Firebase** accounts and cloud sync.

```
games/                 the 5 original games (each a standalone Vite/React project + gameverse.json manifest)
gaming-hub/            the hub: React + Vite + TypeScript
  src/                 components, pages, services, firebase, database, game-engine, utils
  electron/            secure Electron shell (app:// protocol, validated IPC)
  android/             Capacitor Android project
  public/games/        (generated) built games + registry.json
website/               public landing page + privacy policy (Firebase Hosting)
firebase/              firestore.rules, firestore.indexes.json   (firebase.json at repo root)
scripts/               build-games, patch scripts, game bridge, e2e tests
.github/workflows/     ci.yml, release.yml
docs/                  audit, install guide, dev guide, test report, release notes, progress
```

## Quick start
```bash
node scripts/build-games.mjs --install     # builds all games into gaming-hub/public/games
cd gaming-hub && npm install && npm run build
npm run electron                            # desktop app (after build)
npx vite preview                            # or serve dist in a browser
```
Full details: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). Install guide: [docs/INSTALL.md](docs/INSTALL.md). What was and was not tested: [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

## Firebase setup (optional – the app works fully without it)
1. Create a Firebase project; enable **Authentication → Email/Password**, and **Firestore**.
2. Register a *Web app* and copy its config into `gaming-hub/.env` (see `.env.example`). Aurelia Chess' online mode reads the same `VITE_FIREBASE_*` variables at build time. Never add admin/service-account keys to the frontend.
3. `cp .firebaserc.example .firebaserc`, set your project id, then `npx firebase-tools deploy --only firestore,hosting`.
4. Add your site/app domains to Authentication → Settings → Authorized domains.

Without this config the Account screen says so honestly and everyone plays as Guest.

## Status
See [docs/PROGRESS.md](docs/PROGRESS.md) for exactly what is done, verified, and still requires your credentials or a real device.

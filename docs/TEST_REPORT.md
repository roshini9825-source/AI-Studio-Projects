# Test report – Gaming Verse 1.0.0
Date: 2026-12-19. Environment: Linux container, Chromium (software GL / SwiftShader), Electron 45.8.2 under Xvfb. **Only items marked EXECUTED were run.** Raw results: `test-reports/e2e-offline-results.json`, `test-reports/e2e-electron-results.json`; screenshots in `test-reports/`.

## EXECUTED – passed
| Area | What was run | Result |
|---|---|---|
| Games build | `npm install`, `tsc --noEmit`, `vite build` for all 8 games | 8/8 pass |
| Games offline load | each built game opened from `file://` with network off | 0 external requests, fonts bundled, images load |
| Hub unit tests (vitest) | progression/XP, achievements, forward-only profile merge, save-conflict decisions, score extraction from real save formats, manifest validation (path traversal), IndexedDB repo (best-score only, per-game save isolation, no duplicate sessions) | 28/28 |
| Hub + games offline E2E (Chromium, all non-local requests aborted, `navigator.onLine=false`) | launch, library, search, favourites, start all 8 games inside the hub, no runtime errors, pause/resume, per-game namespaced save, **real Temple Run run to game-over**, **real Candy Busters Stage 1 won by a bot (retries on loss) with its own save read back by the hub**, hub reads real score, local leaderboard, achievement unlock, profile stats, restart persistence (profile + the game reads back its own save) | 53/53 |
| Electron E2E (real Electron binary, Linux) | app:// load, title, node integration off, minimal preload API, IPC validation, path traversal blocked (404), external navigation blocked, fullscreen/window-size IPC, game plays, real run saved, restart persistence | 13/13 |
| Dependency audit | `npm audit --omit=dev` hub + 8 games | 0 vulnerabilities. Dev-time tooling (electron-builder/glob/tar) still reports 13 advisories; not shipped in the app |
| Website | loads, no console errors, download buttons disabled until a release exists, no horizontal overflow at 390 px | pass |
| Config validity | workflow YAML parses; `firebase.json` valid JSON; Capacitor project generated and web assets synced | pass (syntax only) |

## NOT executed (no environment / credentials) – do not treat as passing
- **Windows**: the NSIS installer was not produced (needs Windows or Wine); no install / uninstall / reinstall test; the packaged-asar app was not launched (the same `main.cjs` was tested unpackaged on Linux).
- **Android**: APK not built (no Android SDK here), not signed, not installed; no device tests for touch controls, back button, orientation lock, memory or performance.
- **Firebase**: nothing ran against a real project. Registration, login, logout, password reset, sync, cloud verification, connectivity loss during sync, global leaderboard and Firestore rules (no emulator) are **unverified**. Only the pure merge/decision logic is unit-tested.
- **Deployment**: Firebase Hosting, custom domain, HTTPS, Google Safe Browsing check, GitHub Release and both GitHub Actions workflows were not run.
- **Gameplay depth**: only Temple Run was played through a real run. The other four games were loaded, reached their menus without errors, and their save path was verified with an injected key, not a played-through save. Touch usability on phones for every game is unchecked.
- Ice Breaker, Little Happy World and Dreamworld were not provided and are not included.

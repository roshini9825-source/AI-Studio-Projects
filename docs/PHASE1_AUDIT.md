# GAMEVERSE – Phase 1 Audit Report
Date: 2026-12-19. Everything below was executed in the build workspace (npm install, vite build, grep scans). Nothing has been run in a real browser, on Windows or on Android yet.

## Games received (5)
| Game | Genre / engine | Source size | Build | dist | Saves | Assets |
|---|---|---|---|---|---|---|
| Bird Island Siege | 2D physics (Matter.js + Canvas) | ~5.8k lines | OK | 2.9 MB | localStorage | 2 JPG, WebAudio synth |
| Aurelia Chess | 3D (three.js, chess.js) + Firebase multiplayer | ~6.4k lines | OK | 3.7 MB | localStorage + Firestore | 1 JPG, WebAudio synth |
| BLACKBOX // RL | 3D (three.js) stealth + in-browser RL agent | ~5.4k lines | OK | 2.5 MB | localStorage | 1 JPG, procedural models/textures |
| Skyline Slinger | 3D (three.js) open-world | ~4.2k lines | OK | 0.9 MB | none found | procedural, WebAudio synth |
| Temple Run: Lost Kingdom | 3D (three.js) endless runner | ~5k lines | OK | 6.5 MB | localStorage | 6 JPG, WebAudio synth |

Not received: Ice Breaker, Little Happy World, Dreamworld (named in the master prompt's example only).

## Common stack (all five, AI Studio template)
React 19, Vite 8, Tailwind 4, TypeScript, lucide-react. Audio is pure WebAudio synthesis (no audio files). 3D models and textures are generated in code. `npm audit`: 0 vulnerabilities in all five.

## Findings
1. **npm install fails as shipped**: `esbuild ^0.25` conflicts with Vite 8 peer range. Works with `--legacy-peer-deps` (originals use bun lockfiles). Fix in integration: drop the pinned esbuild.
2. **Remote Google Fonts in all five index.html** (preconnect + CSS). Offline this silently falls back to system fonts. Fix: bundle woff2 files locally (Cinzel, JetBrains Mono, Plus Jakarta Sans, Bricolage Grotesque, Chakra Petch, Space Grotesk).
3. **Absolute asset paths**: built HTML uses `/assets/...`, and code hard-codes `/src/assets/images/...` (all five; the AI Studio plugin copies src/assets into dist for this). Breaks under `file://`, Electron and Capacitor sub-paths. Fix: `base: './'` and import images through Vite.
4. **Unused AI Studio server dependencies** (`@google/genai`, express, dotenv): no Gemini calls found in any `src/`. Remove; no API key is needed or shipped.
5. **Aurelia Chess online features need Firebase** (matchmaking, private rooms, online tournaments, Google sign-in popup) and ships the AI Studio project's Firebase config. Local two-player, pass-and-play cup and all board play use no network. Plan: keep local modes fully offline; make online modes optional and grey out when offline; point them at GameVerse's own Firebase project. Popup sign-in will not work in Electron/Capacitor as-is.
6. **Aurelia has no computer opponent**; only local 2-player and online. Preserved as is.
7. **Skyline Slinger has no save system**; GameVerse will track play time/score only unless the game is extended.
8. **Save-key collisions risk**: all games use localStorage on one origin once embedded together. Fix: serve each game from its own path with namespaced keys, or a storage shim that prefixes keys per game.
9. Bird Island Siege and Temple Run set `user-scalable=no`; all 3D games need pointer-lock/keyboard (desktop) and touch checks for Android, not yet verified.

## Proposed architecture
- `gaming-hub/` React+Vite shell: registry, library, player, profile, achievements, leaderboard, settings, admin. Offline DB: IndexedDB (Dexie) with a sync outbox to Firestore.
- Each game built to static files under `gaming-hub/public/games/<id>/` with `base: './'`, loaded in a sandboxed same-origin iframe. Hub injects a storage shim (per-game key prefix) and receives events via postMessage (start/stop, score, playtime) through a thin bridge script injected at build.
- `electron/` (context isolation, no node integration, validated IPC, custom `app://` protocol) and Capacitor `android/`.
- `firebase/` rules, `website/` landing + downloads, `.github/workflows` for builds/releases.

## Build environment limits (honest status)
- Available here: Node 22, Java + Gradle, Chromium/Playwright. Can build and run web tests with network blocked.
- NOT available here: Android SDK, Windows/Wine, Firebase credentials, a device. Android SDK may be installable if the proxy allows; Windows .exe and signed APK are best produced by GitHub Actions (windows-latest runner) with your keystore as a secret.
- I cannot deploy to Firebase Hosting, publish GitHub Releases or run on real devices from here without your credentials/CI.

# Progress report

| Phase | Status |
|---|---|
| 1 Audit | Done – docs/PHASE1_AUDIT.md |
| 2 Architecture | Done – registry, bridge, IndexedDB, Firebase lazy client |
| 3 Game integration | Done for the 8 supplied games (Candy Busters, Iron Alley, Shadow Ninja added later); verified offline |
| 4 Hub | Done: splash, home, library, player, profile, achievements, leaderboard, settings, admin, account |
| 5 Firebase | Code + rules written; **not run against a real project** (no credentials) |
| 6 Windows | Electron shell done and tested on Linux; **.exe must be built on Windows/CI** |
| 7 Android | Capacitor project, icons, signing config done; **APK must be built in CI/with Android SDK, and tested on a device** |
| 8 Hosting | Website + firebase.json + workflows written; **not deployed** |
| 9 QA | See TEST_REPORT.md |

## What I need from you to finish
1. GitHub repo URL (to replace `REPLACE_OWNER`) and push this repo.
2. A Firebase project's **web config** (not admin keys) → `.env` / GitHub secrets, and a deploy service account for CI.
3. An Android keystore (generate with keytool; keep it safe) as GitHub secrets.
4. Optionally a Windows code-signing certificate.
5. The other three games, if you want them included.
6. A real Android device and a Windows machine for the install/play tests.

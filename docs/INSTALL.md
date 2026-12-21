# Installation guide

## Windows 10/11 (64-bit)
1. Download `GamingVerse-Setup.exe` from the project's GitHub Releases page (verify against `SHA256SUMS.txt`: `certutil -hashfile GamingVerse-Setup.exe SHA256`).
2. Run it and choose an install folder. Unsigned builds trigger SmartScreen: *More info → Run anyway* (only for a file you got from the official release). To remove the warning, sign the installer (see DEVELOPMENT.md → Code signing).
3. Launch **Gaming Verse** from the Start menu. It starts offline; the eight games are inside the app.
4. Uninstall via *Settings → Apps*. Your saves live in `%APPDATA%\Gaming Verse` and are kept on uninstall (deleteAppDataOnUninstall=false).

## Android 7.0+
1. Download `GamingVerse.apk` to the phone.
2. Allow *Install unknown apps* for your browser/file manager when asked, then install.
3. Open Gaming Verse. Games rotate to landscape while playing (Settings → Lock to landscape). The Android back button leaves a game, then the app.

## Using the app
- **Guest**: just play. Everything is saved on the device.
- **Account** (only if the build has Firebase configured): Account tab → Create account. Guest progress is merged in. Sync runs automatically when online; *Sync now* forces it.
- **Back up**: Settings → Storage → Export backup (Windows/web).

'use strict';
const { app, BrowserWindow, protocol, net, ipcMain, dialog, shell, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');
const USER_GAMES = () => path.join(app.getPath('userData'), 'user-games');
const ID_RE = /^[a-z0-9][a-z0-9-]{1,47}$/;
let win = null, splash = null;

// Custom, secure, fetch-capable scheme: app://gameverse/  (relative paths, IndexedDB and localStorage all work)
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function safeJoin(base, rel) {
  const p = path.normalize(path.join(base, rel));
  return p === base || p.startsWith(base + path.sep) ? p : null;
}

function registerProtocol() {
  protocol.handle('app', (req) => {
    const url = new URL(req.url);
    if (url.hostname !== 'gameverse') return new Response('Forbidden', { status: 403 });
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    let file;
    if (rel.startsWith('user-games/')) file = safeJoin(USER_GAMES(), rel.slice('user-games/'.length));
    else file = safeJoin(DIST, rel);
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

function createSplash() {
  splash = new BrowserWindow({ width: 420, height: 300, frame: false, resizable: false, show: true, backgroundColor: '#070a18', alwaysOnTop: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  splash.loadFile(path.join(__dirname, 'splash.html'));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#070a18', title: 'Gaming Verse',
    icon: path.join(__dirname, '..', 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, allowRunningInsecureContent: false, spellcheck: false },
  });
  win.removeMenu();
  win.loadURL('app://gameverse/index.html');
  win.once('ready-to-show', () => { if (splash && !splash.isDestroyed()) splash.destroy(); win.show(); });
  win.webContents.on('did-fail-load', (_e, code, desc) => { console.error('load failed', code, desc); if (splash && !splash.isDestroyed()) splash.destroy(); win.show(); });
  // Navigation / window restrictions: only our own origin; external links open in the default browser (https only)
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://gameverse/')) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//i.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.on('closed', () => { win = null; });
}

// ---- IPC (every handler validates sender + arguments) ----
const trusted = (e) => e.senderFrame && e.senderFrame.url.startsWith('app://gameverse/') && e.sender === win?.webContents;
function handle(ch, fn) { ipcMain.handle(ch, (e, ...a) => { if (!trusted(e)) throw new Error('untrusted sender'); return fn(...a); }); }

handle('app:version', () => app.getVersion());
handle('window:toggleFullscreen', () => { win.setFullScreen(!win.isFullScreen()); return win.isFullScreen(); });
handle('window:isFullscreen', () => win.isFullScreen());
handle('window:setSize', (w, h) => {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 800 || h < 500 || w > 7680 || h > 4320) return false;
  if (win.isFullScreen()) win.setFullScreen(false);
  win.setSize(w, h); win.center(); return true;
});
handle('app:quit', () => { app.quit(); });
handle('backup:write', (json) => {
  if (typeof json !== 'string' || json.length > 50_000_000) return false;
  JSON.parse(json);
  const f = path.join(app.getPath('userData'), 'saves-backup.json'); fs.writeFileSync(f + '.tmp', json); fs.renameSync(f + '.tmp', f); return true;
});

function readUserGames() {
  const base = USER_GAMES(); if (!fs.existsSync(base)) return [];
  const out = [];
  for (const d of fs.readdirSync(base, { withFileTypes: true })) {
    if (!d.isDirectory() || !ID_RE.test(d.name)) continue;
    try { const m = JSON.parse(fs.readFileSync(path.join(base, d.name, 'gameverse.json'), 'utf8')); if (m.id === d.name) out.push(m); } catch { /* skip broken */ }
  }
  return out;
}
handle('games:list', () => readUserGames());

handle('games:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Select a built game folder (contains index.html)', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false };
  const src = r.filePaths[0];
  if (!fs.existsSync(path.join(src, 'index.html'))) return { ok: false, error: 'That folder has no index.html. Choose the built game folder (e.g. its dist folder).' };
  let manifest;
  const mp = path.join(src, 'gameverse.json');
  if (fs.existsSync(mp)) { try { manifest = JSON.parse(fs.readFileSync(mp, 'utf8')); } catch { return { ok: false, error: 'gameverse.json is not valid JSON.' }; } }
  else {
    const id = path.basename(src).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
    manifest = { id, name: path.basename(src), description: 'User-added game.', category: 'Other', version: '1.0.0', entry: 'index.html', thumbnail: 'thumbnail.jpg', accent: '#7c3aed', players: '1', controls: ['keyboard', 'mouse'], hasScore: false };
  }
  if (!ID_RE.test(manifest.id || '') || typeof manifest.name !== 'string' || /[\\/]|\.\./.test(manifest.entry || 'index.html')) return { ok: false, error: 'gameverse.json has an invalid id, name or entry.' };
  manifest.entry = manifest.entry || 'index.html'; manifest.thumbnail = manifest.thumbnail || 'thumbnail.jpg'; manifest.version = String(manifest.version || '1.0.0');
  const dest = path.join(USER_GAMES(), manifest.id);
  const tmp = dest + '.incoming';
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.cpSync(src, tmp, { recursive: true, filter: (s) => !s.includes('node_modules') });
  // inject the Gaming Verse bridge so saves are namespaced and reported
  fs.copyFileSync(path.join(DIST, 'game-bridge-template.js'), path.join(tmp, 'gameverse-bridge.js'));
  const ih = path.join(tmp, 'index.html'); let html = fs.readFileSync(ih, 'utf8');
  if (!html.includes('gameverse-bridge')) html = html.replace(/<head[^>]*>/i, (m) => `${m}<script src="./gameverse-bridge.js"></script>`);
  fs.writeFileSync(ih, html);
  if (!fs.existsSync(path.join(tmp, manifest.thumbnail))) fs.copyFileSync(path.join(DIST, 'logo.svg'), path.join(tmp, manifest.thumbnail = 'thumbnail.svg'));
  fs.writeFileSync(path.join(tmp, 'gameverse.json'), JSON.stringify(manifest, null, 2));
  fs.rmSync(dest, { recursive: true, force: true }); fs.renameSync(tmp, dest);
  return { ok: true, id: manifest.id };
});
handle('games:remove', (id) => {
  if (typeof id !== 'string' || !ID_RE.test(id)) return false;
  const p = safeJoin(USER_GAMES(), id); if (!p) return false;
  fs.rmSync(p, { recursive: true, force: true }); return true;
});

app.whenReady().then(() => {
  // Deny every permission request except fullscreen/pointer lock/audio autoplay needs; no camera/mic/geolocation.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['fullscreen', 'pointerLock', 'keyboardLock'].includes(perm)));
  // CSP for all app:// responses is set via <meta> in index.html; also block any remote request from the renderer except Firebase.
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    const u = details.url;
    const ok = u.startsWith('app://') || u.startsWith('devtools://') || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('file://') ||
      /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|firebaseio\.com|firebaseapp\.com|gstatic\.com)\//i.test(u) || /^wss:\/\/([a-z0-9-]+\.)*firebaseio\.com\//i.test(u);
    cb({ cancel: !ok });
  });
  registerProtocol(); createSplash(); createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
process.on('uncaughtException', (e) => { console.error('uncaught', e); });

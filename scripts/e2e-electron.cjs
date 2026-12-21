const { _electron: electron } = require('playwright');
const path = require('path'); const fs = require('fs');
async function mainWin(app) { for (let i = 0; i < 100; i++) { const w = app.windows().find(x => x.url().startsWith('app://')); if (w) return w; await new Promise(r => setTimeout(r, 300)); } throw new Error('main window not found'); }
const results = []; const ok = (n, p, d = '') => { results.push({ name: n, pass: !!p, detail: d }); console.log((p ? 'PASS' : 'FAIL') + '  ' + n + (d ? '  — ' + d : '')); };
(async () => {
  const userData = path.resolve('test-reports/.electron-userdata'); fs.rmSync(userData, { recursive: true, force: true });
  const app = await electron.launch({ executablePath: path.resolve('gaming-hub/node_modules/electron/dist/electron'), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--user-data-dir=' + userData, path.resolve('gaming-hub')], timeout: 60000 });
  const page = await mainWin(app);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.waitForSelector('.shell', { timeout: 30000 });
  ok('Electron app launches and hub renders from app://', page.url().startsWith('app://gameverse/'), page.url());
  ok('Window title', (await page.title()) === 'Gaming Verse');
  const sec = await page.evaluate(() => ({ req: typeof require, proc: typeof process, bridge: Object.keys(window.gameverseDesktop || {}).sort() }));
  ok('Node integration off in renderer', sec.req === 'undefined' && sec.proc === 'undefined');
  ok('Preload exposes only the explicit API', sec.bridge.join() === 'backupSaves,importGameFolder,isFullscreen,listUserGames,quit,removeUserGame,setWindowSize,toggleFullscreen,version', sec.bridge.join());
  ok('App version via IPC', (await page.evaluate(() => window.gameverseDesktop.version())) === '1.0.0');
  ok('Library has all 8 games over app://', (await page.$$eval('.gcard, .hero', e => e.length)) >= 1 && (await page.evaluate(async () => (await (await fetch('./games/registry.json')).json()).games.length)) === 8);
  // security: navigation + path traversal
  const trav = await page.evaluate(async () => (await fetch('app://gameverse/../../package.json').catch(() => ({ status: 0 }))).status);
  ok('Path traversal via app:// is not served', trav !== 200, 'status ' + trav);
  const before = page.url(); await page.evaluate(() => { location.href = 'https://example.com/'; }); await page.waitForTimeout(800);
  ok('Navigation to external site blocked', page.url() === before, page.url());
  const sizeOk = await page.evaluate(() => window.gameverseDesktop.setWindowSize(1600, 900)); const bad = await page.evaluate(() => window.gameverseDesktop.setWindowSize(10, 10));
  ok('setWindowSize validates input', sizeOk === true && bad === false);
  // play a real game in Electron
  await page.evaluate(() => { location.hash = '#/play/temple-run-lost-kingdom'; });
  await page.waitForSelector('.player .overlay', { state: 'detached', timeout: 40000 }); await page.waitForTimeout(2500);
  const frame = page.frames().find(f => f.url().includes('/games/temple-run-lost-kingdom/'));
  ok('Game starts inside Electron', !!frame && (await frame.evaluate(() => !!document.querySelector('canvas') || !!document.querySelector('[aria-label="Start"]'))));
  await frame.click('[aria-label="Start"]'); await page.waitForTimeout(1000); await frame.click('[aria-label="Play"]');
  let sv = null; for (let i = 0; i < 100 && !sv; i++) { await page.waitForTimeout(2000); sv = await page.evaluate(() => localStorage.getItem('gv:temple-run-lost-kingdom:temple_run_lost_kingdom_save_v1')); }
  ok('Real run played; save persisted in Electron profile', sv && JSON.parse(sv).highScore > 0, sv ? 'highScore=' + JSON.parse(sv).highScore : '');
  await page.screenshot({ path: 'test-reports/electron-gameover.png' });
  await page.click('button:has-text("Hub")'); await page.waitForSelector('.shell');
  const fsOn = await page.evaluate(() => window.gameverseDesktop.toggleFullscreen()); const fsOff = await page.evaluate(() => window.gameverseDesktop.toggleFullscreen());
  ok('Fullscreen toggles via IPC', fsOn === true && fsOff === false);
  await page.screenshot({ path: 'test-reports/electron-hub.png' });
  await app.close();
  // restart
  const app2 = await electron.launch({ executablePath: path.resolve('gaming-hub/node_modules/electron/dist/electron'), args: ['--no-sandbox', '--user-data-dir=' + userData, path.resolve('gaming-hub')], timeout: 60000 });
  const p2 = await mainWin(app2); await p2.waitForSelector('.shell', { timeout: 30000 });
  const sv2 = await p2.evaluate(() => localStorage.getItem('gv:temple-run-lost-kingdom:temple_run_lost_kingdom_save_v1'));
  const prof = await p2.evaluate(async () => new Promise(res => { const r = indexedDB.open('gameverse'); r.onsuccess = () => { const g = r.result.transaction('profiles').objectStore('profiles').get('guest'); g.onsuccess = () => res(g.result); }; }));
  ok('After app restart: game save + profile persisted', !!sv && sv2 === sv && prof && prof.totalPlayMs > 0 && prof.xp > 0, `xp=${prof?.xp}`);
  await app2.close();
  fs.writeFileSync('test-reports/e2e-electron-results.json', JSON.stringify({ ranAt: new Date().toISOString(), results, errors }, null, 1));
  const f = results.filter(r => !r.pass).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
})().catch(e => { console.error('CRASH', e); process.exit(2); });

// End-to-end offline test of the built hub + real games in Chromium.
// All non-local network requests are aborted and counted; navigator.onLine is forced false.
const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const DIST = path.resolve('gaming-hub/dist'); const PORT = 4173;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const GAMES = ['bird-island-siege', 'aurelia-chess', 'blackbox-rl', 'skyline-slinger', 'temple-run-lost-kingdom', 'candy-busters', 'iron-alley', 'shadow-ninja'];
const results = []; const ok = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : '')); };

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const base = `http://127.0.0.1:${PORT}/`;
  const profileDir = path.resolve('test-reports/.profile'); fs.rmSync(profileDir, { recursive: true, force: true });
  const launch = () => chromium.launchPersistentContext(profileDir, { viewport: { width: 1280, height: 720 }, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const external = []; const pageErrors = [];
  const wire = async (ctx) => {
    await ctx.route('**/*', route => { const u = route.request().url(); if (u.startsWith(base) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue(); external.push(u.slice(0, 100)); return route.abort(); });
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'onLine', { get: () => false }); });
  };

  // ---------- SESSION 1 ----------
  let ctx = await launch(); await wire(ctx);
  let page = ctx.pages()[0] || await ctx.newPage();
  page.on('pageerror', e => pageErrors.push(e.message.slice(0, 160)));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('.shell', { timeout: 15000 });
  await page.waitForTimeout(1200);
  ok('Hub launches with no network', true);
  const names = await page.$$eval('.hero h1, .gcard h3', els => els.map(e => e.textContent));
  ok('Home shows featured game + recommendations', names.length >= 4, names.join(' | '));
  { const side = await page.textContent('.side'); ok('No online/offline badge; app name + icon shown', !/Online|Offline/.test(side) && /GAMING\s*VERSE/i.test(side) && !!(await page.$('.side .brand img'))); }
  await page.screenshot({ path: 'test-reports/hub-home.png' });

  ok('No theme toggle (single kids layout)', !(await page.$('button[title="Change look"]')));
  await page.click('a[href="#/library"]'); await page.waitForSelector('.gcard');
  ok('Library lists all 8 games', (await page.$$('.gcard')).length === 8);
  await page.fill('input[aria-label="Search games"]', 'chess'); await page.waitForTimeout(200);
  ok('Library search filters', (await page.$$('.gcard')).length === 1);
  await page.fill('input[aria-label="Search games"]', '');
  await page.click('.gcard:has-text("Bird Island") .fav'); await page.click('text=★ Favourites'); await page.waitForTimeout(200);
  ok('Favourites toggle + filter', (await page.$$('.gcard')).length === 1);
  await page.screenshot({ path: 'test-reports/hub-library.png' });

  for (const id of GAMES) {
    const errs = []; const h = e => errs.push(e.message.slice(0, 120)); page.on('pageerror', h);
    await page.goto(base + '#/play/' + id); 
    let started = true; try { await page.waitForSelector('.player .overlay', { state: 'detached', timeout: 25000 }); } catch { started = false; }
    await page.waitForTimeout(3500);
    const frame = page.frames().find(f => f.url().includes('/games/' + id + '/'));
    const info = frame ? await frame.evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, text: document.body.innerText.trim().slice(0, 50).replace(/\n/g, ' '), w: innerWidth })) : null;
    ok(`[${id}] starts inside hub (bridge ready)`, started && frame, info ? `canvas=${info.canvases} text="${info.text}"` : 'no frame');
    ok(`[${id}] no runtime errors`, errs.length === 0, errs.join('; '));
    await page.screenshot({ path: `test-reports/play-${id}.png` });
    page.off('pageerror', h);
    // pause / resume
    await page.click('button:has-text("Pause")'); await page.waitForTimeout(300);
    const hidden = await page.$eval('.player iframe', f => getComputedStyle(f).display === 'none');
    await page.click('.overlay button:has-text("Resume")'); await page.waitForTimeout(300);
    const shown = await page.$eval('.player iframe', f => getComputedStyle(f).display !== 'none');
    ok(`[${id}] pause hides + resume restores`, hidden && shown);
    // save pipeline: game writes through its own localStorage -> namespaced + mirrored to IndexedDB
    if (frame) await frame.evaluate(() => localStorage.setItem('e2e_probe', 'v1'));
    await page.waitForTimeout(1200);
    const top = await page.evaluate(id => localStorage.getItem('gv:' + id + ':e2e_probe'), id);
    ok(`[${id}] save namespaced (gv:${id}:*)`, top === 'v1');
    await page.click('button:has-text("Hub")'); await page.waitForSelector('.shell'); 
  }

  // REAL gameplay: Temple Run – Enter the Temple > Quick Run, let the run end, game writes its own save
  await page.goto(base + '#/play/temple-run-lost-kingdom'); await page.waitForSelector('.player .overlay', { state: 'detached', timeout: 25000 }); await page.waitForTimeout(1500);
  const tf = page.frames().find(f => f.url().includes('/games/temple-run-lost-kingdom/'));
  await tf.click('[aria-label="Start"]'); await page.waitForTimeout(1200); await tf.click('[aria-label="Play"]');
  let tsave = null;
  for (let i = 0; i < 45 && !tsave; i++) { await page.waitForTimeout(2000); tsave = await page.evaluate(() => localStorage.getItem('gv:temple-run-lost-kingdom:temple_run_lost_kingdom_save_v1')); }
  const tparsed = tsave ? JSON.parse(tsave) : null;
  ok('[temple-run] real run played to game-over; game wrote its own save', tparsed && tparsed.highScore > 0, `highScore=${tparsed?.highScore}`);
  await page.screenshot({ path: 'test-reports/play-temple-run-gameover.png' });
  await page.click('button:has-text("Hub")'); await page.waitForSelector('.shell'); await page.waitForTimeout(600);
  const scoreRow = await page.evaluate(async () => new Promise(res => { const r = indexedDB.open('gameverse'); r.onsuccess = () => { const g = r.result.transaction('scores').objectStore('scores').get('guest:temple-run-lost-kingdom'); g.onsuccess = () => res(g.result); }; }));
  ok('Hub read the real score from the game save', scoreRow && tparsed && scoreRow.score === tparsed.highScore, `hub score=${scoreRow?.score}`);
  await page.goto(base + '#/leaderboard'); await page.waitForTimeout(400);
  await page.click('button.chip:has-text("Temple Run")'); await page.waitForTimeout(400);
  ok('Leaderboard (local) shows the score', (await page.textContent('.page')).includes(Number(scoreRow?.score).toLocaleString()));
  await page.screenshot({ path: 'test-reports/hub-leaderboard.png' });

  // REAL gameplay: Candy Busters – a bot taps the largest same-colour cluster until Stage 1 ends
  await page.goto(base + '#/play/candy-busters'); await page.waitForSelector('.player .overlay', { state: 'detached', timeout: 25000 }); await page.waitForTimeout(1500);
  const cf = page.frames().find(f => f.url().includes('/games/candy-busters/'));
  await cf.click('text=Play Stage 1'); await page.waitForTimeout(1500);
  let outcome = null, taps = 0, attempts = 1; const clickErrs = []; const bad = new Set(); let lastSig = '', lastKey = null;
  for (let i = 0; i < 600 && outcome !== 'WIN'; i++) {
    if (outcome === 'LOSS') { if (attempts >= 5) break; await cf.click('text=Play Again'); attempts++; outcome = null; await page.waitForTimeout(1200); }
    const st = await cf.evaluate(() => {
      const txt = document.body.innerText;
      const cells = [...document.querySelectorAll('button[aria-label*=" at row "]')].map(b => { const l = b.getAttribute('aria-label'); const m = l.match(/^(Locked )?(\w+)(?: \w+ buster)? at row (\d+), column (\d+)/); return m && !/crate|Cocoa|Wafer|Empty/.test(l) ? { c: m[2], r: +m[3], k: +m[4], locked: !!m[1] } : null; }).filter(Boolean);
      return { end: /Next Stage|Play Again/.test(txt), win: /Next Stage/.test(txt), cells, sig: txt.slice(0, 500) };
    });
    if (st.end) { outcome = st.win ? 'WIN' : 'LOSS'; bad.clear(); lastKey = null; continue; }
    if (lastKey && st.sig === lastSig) bad.add(lastKey); lastSig = st.sig;
    const g = new Map(st.cells.map(c => [c.r + ',' + c.k, c])); const seen = new Set(); let best = null;
    for (const c of st.cells) { const key = c.r + ',' + c.k; if (seen.has(key) || c.locked) continue; const stack = [c], cl = []; seen.add(key);
      while (stack.length) { const x = stack.pop(); cl.push(x); for (const [dr, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = g.get((x.r + dr) + ',' + (x.k + dk)); if (n && n.c === x.c && !seen.has(n.r + ',' + n.k)) { seen.add(n.r + ',' + n.k); stack.push(n); } } }
      if (bad.has(key)) continue; if (!best || cl.length > best.length) best = cl; }
    if (!best || best.length < 2) { await page.waitForTimeout(400); continue; }
    await cf.click(`button[aria-label*="at row ${best[0].r}, column ${best[0].k}"]`, { timeout: 3000 }).catch(e => { clickErrs.push(String(e.message).split('\n')[0] + ' | ' + String(e.message).split('\n').filter(l => /intercepts|subtree|not visible|disabled|detached/.test(l)).slice(0,2).join(' ')); }); taps++; lastKey = best[0].r + ',' + best[0].k; await page.waitForTimeout(450);
  }
  await page.waitForTimeout(1200);
  const csave = await page.evaluate(() => localStorage.getItem('gv:candy-busters:candy_busters_progress_v1'));
  const cparsed = csave ? JSON.parse(csave) : null; const cscore = cparsed ? Object.values(cparsed.records).reduce((a, r) => a + r.bestScore, 0) : 0;
  ok('[candy-busters] real Stage 1 played by bot; game wrote its own save', outcome === 'WIN' && cscore > 0, `outcome=${outcome} attempts=${attempts} taps=${taps} score=${cscore} clickErrs=${clickErrs.length} ${clickErrs[0] || ''}`);
  await page.screenshot({ path: 'test-reports/play-candy-busters-end.png' });
  await page.click('button:has-text("Hub")'); await page.waitForSelector('.shell'); await page.waitForTimeout(600);
  const cScoreRow = await page.evaluate(async () => new Promise(res => { const r = indexedDB.open('gameverse'); r.onsuccess = () => { const g = r.result.transaction('scores').objectStore('scores').get('guest:candy-busters'); g.onsuccess = () => res(g.result); }; }));
  ok('Hub read Candy Busters score from the game save', cScoreRow && cScoreRow.score === cscore, `hub score=${cScoreRow?.score}`);

  // achievements/XP after sessions
  await page.click('a[href="#/achievements"]'); await page.waitForTimeout(500);
  const ach = await page.textContent('.page');
  ok('Achievement "First Steps" unlocked after real play', /First Steps[\s\S]{0,120}Unlocked/.test(ach));
  await page.click('a[href="#/profile"]'); await page.waitForTimeout(500);
  const prof = await page.textContent('.page');
  ok('Candy milestone "Sweet Starter" matches the real score (unlocked iff score >= 10,000)', (cscore >= 10000) === /Sweet Starter[\s\S]{0,140}Unlocked/.test(await (async () => { await page.goto(base + '#/achievements'); await page.waitForTimeout(500); return page.textContent('.page'); })()));
  await page.click('a[href="#/profile"]'); await page.waitForTimeout(500);
  ok('Profile shows play time + sessions', /Sessions/.test(prof) && /Per-game statistics/.test(prof) && !/Play a game and your statistics/.test(prof));
  await page.screenshot({ path: 'test-reports/hub-profile.png' });
  await page.click('a[href="#/settings"]'); await page.waitForTimeout(300);
  await page.fill('input[type=range]', '0.3'); await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-reports/hub-settings.png' });
  await page.goto(base + '#/account'); await page.waitForTimeout(400);
  ok('Account page honest about missing cloud config', /not configured/i.test(await page.textContent('.page')));
  await page.evaluate(() => { const s = indexedDB.databases; return s ? s.call(indexedDB) : []; });
  const xpBefore = await page.evaluate(async () => new Promise(res => { const r = indexedDB.open('gameverse'); r.onsuccess = () => { const g = r.result.transaction('profiles').objectStore('profiles').get('guest'); g.onsuccess = () => res(g.result); }; }));
  const savesBefore = await page.evaluate(async () => new Promise(res => { const r = indexedDB.open('gameverse'); r.onsuccess = () => { const g = r.result.transaction('saves').objectStore('saves').getAll(); g.onsuccess = () => res(g.result.map(s => s.gameId)); }; }));
  ok('IndexedDB holds profile + per-game saves', xpBefore && xpBefore.totalPlayMs > 0 && savesBefore.length >= 5, `xp=${xpBefore?.xp} ms=${xpBefore?.totalPlayMs} saves=${savesBefore.length}`);
  await ctx.close();

  // ---------- SESSION 2: app restart ----------
  ctx = await launch(); await wire(ctx); page = ctx.pages()[0] || await ctx.newPage();
  await page.goto(base, { waitUntil: 'load' }); await page.waitForSelector('.shell', { timeout: 15000 });
  const after = await page.evaluate(async () => new Promise(res => { const r = indexedDB.open('gameverse'); r.onsuccess = () => { const g = r.result.transaction('profiles').objectStore('profiles').get('guest'); g.onsuccess = () => res(g.result); }; }));
  ok('After restart: profile XP/time/achievements preserved', after && after.xp === xpBefore.xp && after.totalPlayMs === xpBefore.totalPlayMs && after.achievements.length === xpBefore.achievements.length && after.favourites.includes('bird-island-siege'), `xp=${after?.xp} ach=${after?.achievements.length}`);
  
  const reGame = await page.evaluate(() => localStorage.getItem('gv:temple-run-lost-kingdom:temple_run_lost_kingdom_save_v1'));
  ok('After restart: game\'s own save (high score) intact', reGame && JSON.parse(reGame).highScore === tparsed.highScore);
  await page.goto(base + '#/play/temple-run-lost-kingdom'); await page.waitForSelector('.player .overlay', { state: 'detached', timeout: 25000 }); await page.waitForTimeout(1500);
  const rf = page.frames().find(f => f.url().includes('/games/temple-run-lost-kingdom/'));
  await rf.click('[aria-label="Start"]'); await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-reports/play-temple-run-after-restart.png' });
  const inFrame = await rf.evaluate(() => localStorage.getItem('temple_run_lost_kingdom_save_v1'));
  ok('After restart: the game itself reads back its persisted save', inFrame === reGame && JSON.parse(inFrame).highScore === tparsed.highScore, `game sees highScore=${inFrame ? JSON.parse(inFrame).highScore : null}`);
  await ctx.close(); server.close();
  ok('Zero external network requests attempted by hub or games', external.length === 0, external.slice(0, 5).join(', '));
  fs.writeFileSync('test-reports/e2e-offline-results.json', JSON.stringify({ ranAt: new Date().toISOString(), results, external, pageErrors }, null, 1));
  const failed = results.filter(r => !r.pass).length; console.log(`\n${results.length - failed}/${results.length} passed`); process.exit(failed ? 1 : 0);
})().catch(e => { console.error('E2E CRASH', e); process.exit(2); });
function GAMES_KEYS() { return null; }

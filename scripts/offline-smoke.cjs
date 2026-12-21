// Loads each built game from file:// with ALL network blocked; records requests, console errors, fonts, screenshot.
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
(async () => {
  const games = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const results = [];
  for (const g of games) {
    const dist = path.resolve('games', g, 'dist/index.html');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true });
    const page = await ctx.newPage();
    const external = [], errors = [], failed = [];
    page.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
    page.on('requestfailed', r => failed.push(r.url().slice(0, 120)));
    page.on('pageerror', e => errors.push('pageerror: ' + e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
    await page.goto('file://' + dist + '?gv_game=' + g, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const info = await page.evaluate(async () => {
      await document.fonts.ready;
      return { title: document.title, bodyText: document.body.innerText.trim().slice(0, 80).replace(/\n/g, ' | '),
        canvases: document.querySelectorAll('canvas').length, imgs: [...document.images].map(i => i.complete && i.naturalWidth > 0),
        fontsLoaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family) };
    });
    await page.screenshot({ path: `test-reports/${g}-offline.png` });
    results.push({ game: g, external, failed, errors, ...info });
    await ctx.close();
  }
  await browser.close();
  console.log(JSON.stringify(results, null, 1));
})();

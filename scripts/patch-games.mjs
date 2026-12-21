// One-time integration patch: makes the AI Studio games offline/packageable.
// Idempotent. Run from repo root: node scripts/patch-games.mjs
import fs from 'node:fs';
import path from 'node:path';

const FONTS = {
  'bird-island-siege': { 'bricolage-grotesque': [600,700,800], 'jetbrains-mono': [500,700], 'plus-jakarta-sans': [400,500,600,700] },
  'aurelia-chess': { cinzel: [500,600,700], 'jetbrains-mono': [400,500,600], 'plus-jakarta-sans': [400,500,600,700] },
  'blackbox-rl': { 'jetbrains-mono': [400,600,700], 'space-grotesk': [500,600,700] },
  'skyline-slinger': { 'chakra-petch': [600,700], 'jetbrains-mono': [500,700], 'plus-jakarta-sans': [400,500,600,700] },
  'iron-alley': { 'barlow-condensed': [600,700,800], 'dm-sans': [400,500,600,700], 'jetbrains-mono': [500,700] },
  'shadow-ninja': { cinzel: [600,700], 'jetbrains-mono': [500,600], 'plus-jakarta-sans': [400,500,600,700] },
  'candy-busters': { fraunces: [600,700], 'plus-jakarta-sans': [400,500,600,700] },
  'temple-run-lost-kingdom': { cinzel: [600,700,800], 'jetbrains-mono': [500,700], 'plus-jakarta-sans': [400,500,600,700] },
};
const REMOVE_DEPS = ['@google/genai','express','dotenv','esbuild','tsx','@types/express','@firebase/eslint-plugin-security-rules','eslint'];

for (const [id, fonts] of Object.entries(FONTS)) {
  const dir = path.join('games', id);
  // package.json
  const pj = path.join(dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pj, 'utf8'));
  pkg.name = `gameverse-game-${id}`;
  pkg.version = '1.0.0';
  for (const k of ['dependencies','devDependencies']) for (const d of REMOVE_DEPS) delete pkg[k]?.[d];
  for (const f of Object.keys(fonts)) pkg.dependencies[`@fontsource/${f}`] = '^5.0.0';
  delete pkg.scripts.clean;
  fs.writeFileSync(pj, JSON.stringify(pkg, null, 2) + '\n');

  // vite.config.ts: relative base, no AI Studio asset-copy hack
  fs.writeFileSync(path.join(dir, 'vite.config.ts'),
`import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// GameVerse integration: relative base so the build runs from any folder
// (http, file://, app:// in Electron, Capacitor webview). No remote assets.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {'@': path.resolve(__dirname, '.')},
  },
  build: {chunkSizeWarningLimit: 2500},
});
`);

  // index.html: drop remote fonts / absolute asset links, add GameVerse bridge
  const ih = path.join(dir, 'index.html');
  let html = fs.readFileSync(ih, 'utf8');
  html = html.replace(/\s*<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*\/?>/gs, '');
  html = html.replace(/\s*<link[^>]*rel="manifest"[^>]*\/?>/g, '');
  html = html.replace(/\s*<meta[^>]*(og:image|twitter:image)[^>]*\/?>/g, '');
  html = html.replace(/\s*<link[^>]*rel="(icon|apple-touch-icon)"[^>]*\/?>/g, '');
  if (!html.includes('gameverse-bridge')) {
    html = html.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <link rel="icon" href="data:," />\n    <script src="./gameverse-bridge.js"></script>');
  }
  fs.writeFileSync(ih, html);

  // main.tsx: bundled fonts
  const mt = path.join(dir, 'src/main.tsx');
  let main = fs.readFileSync(mt, 'utf8');
  if (!main.includes('@fontsource')) {
    const imports = Object.entries(fonts).flatMap(([f, ws]) => ws.map(w => `import '@fontsource/${f}/latin-${w}.css';`)).join('\n');
    main = imports + '\n' + main;
    fs.writeFileSync(mt, main);
  }
  fs.rmSync(path.join(dir, 'public/manifest.webmanifest'), {force: true});
  // bridge
  fs.mkdirSync(path.join(dir, 'public'), {recursive: true});
  fs.copyFileSync('scripts/gameverse-bridge.js', path.join(dir, 'public/gameverse-bridge.js'));
}
console.log('patched');

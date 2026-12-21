// Builds every game in /games and stages it into gaming-hub/public/games/<id>/ plus registry.json.
// Usage: node scripts/build-games.mjs [--install] [id ...]
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
const args = process.argv.slice(2);
const install = args.includes('--install');
const only = args.filter(a => !a.startsWith('--'));
const root = path.resolve('games'); const out = path.resolve('gaming-hub/public/games');
const ids = fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'gameverse.json')));
fs.mkdirSync(out, { recursive: true });
const registry = [];
for (const id of ids) {
  const dir = path.join(root, id);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'gameverse.json'), 'utf8'));
  if (!only.length || only.includes(id)) {
    console.log(`\n=== ${id} ===`);
    if (install || !fs.existsSync(path.join(dir, 'node_modules'))) execSync('npm ci --no-audit --no-fund --loglevel=error', { cwd: dir, stdio: 'inherit' });
    execSync('npx vite build', { cwd: dir, stdio: 'inherit' });
    const dest = path.join(out, id);
    fs.rmSync(dest, { recursive: true, force: true });
    fs.cpSync(path.join(dir, 'dist'), dest, { recursive: true });
    fs.copyFileSync(path.join(dir, manifest.thumbnail), path.join(dest, manifest.thumbnail));
    fs.writeFileSync(path.join(dest, 'gameverse.json'), JSON.stringify(manifest, null, 2));
  }
  // size on disk
  const dest = path.join(out, id);
  const size = fs.existsSync(dest) ? dirSize(dest) : 0;
  registry.push({ ...manifest, sizeBytes: size, builtin: true });
}
fs.writeFileSync(path.join(out, 'registry.json'), JSON.stringify({ generatedAt: new Date().toISOString(), games: registry }, null, 2));
console.log(`\nregistry.json: ${registry.length} games`);
function dirSize(d) { let n = 0; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); n += e.isDirectory() ? dirSize(p) : fs.statSync(p).size; } return n; }

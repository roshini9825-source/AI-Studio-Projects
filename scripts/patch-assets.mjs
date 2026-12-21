import fs from 'node:fs'; import path from 'node:path';
const files = process.argv.slice(2);
for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  const gameRoot = f.split('/src/')[0];
  const names = new Map();
  const re = /(\b(?:src|href)=)?(["'])\/src\/assets\/images\/([A-Za-z0-9_.-]+)\2/g;
  s = s.replace(re, (m, attr, q, name) => {
    if (!names.has(name)) names.set(name, 'img_' + name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9]/g, '_'));
    const id = names.get(name);
    return attr ? `${attr}{${id}}` : id;
  });
  if (!names.size) continue;
  const rel = path.relative(path.dirname(f), path.join(gameRoot, 'src/assets/images')).replace(/\\/g, '/');
  const imports = [...names].map(([n, id]) => `import ${id} from '${rel.startsWith('.') ? rel : './' + rel}/${n}';`).join('\n');
  // insert after the last top-level import line
  const lines = s.split('\n'); let last = -1;
  lines.forEach((l, i) => { if (/^import .* from /.test(l) || /^} from /.test(l)) last = i; });
  lines.splice(last + 1, 0, imports);
  fs.writeFileSync(f, lines.join('\n'));
  console.log('fixed', f, names.size);
}

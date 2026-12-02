import { build } from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';

const root = path.dirname(new URL(import.meta.url).pathname);
const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });

await build({
  entryPoints: [path.join(root, 'main.ts')],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  external: ['obsidian', 'node:fs', 'node:path', 'fs', 'path'],
  outfile: path.join(outDir, 'main.js'),
  sourcemap: true,
});

for (const f of ['manifest.json', 'styles.css']) {
  const src = path.join(root, f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(outDir, f));
}
console.log('plugin built ->', outDir);

// Bundle budgets (spec section 7), measured on the production build (`npm run build` first).
// "initial" is what the browser must download before the app can start: the entry chunk and
// every chunk it imports synchronously, read from Vite's build manifest. Lazy chunks (React.lazy,
// dynamic import()) and the parser worker are excluded from it but counted in "total".
import { existsSync, readFileSync } from 'node:fs';

const MANIFEST = 'dist/.vite/manifest.json';
if (!existsSync(MANIFEST)) {
  throw new Error(`${MANIFEST} not found: run "npm run build" before "npm run size".`);
}

/** @type {Record<string, { file: string; isEntry?: boolean; imports?: string[] }>} */
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));

/** Follows static imports only: dynamic imports are loaded later, on demand */
function staticChunks(key, seen = new Set()) {
  const chunk = manifest[key];
  if (!chunk || seen.has(key)) return seen;
  seen.add(key);
  for (const dependency of chunk.imports ?? []) staticChunks(dependency, seen);
  return seen;
}

const entries = Object.keys(manifest).filter((key) => manifest[key].isEntry);
const initial = new Set(entries.flatMap((key) => [...staticChunks(key)]));
const initialFiles = [...initial]
  .map((key) => `dist/${manifest[key].file}`)
  .filter((file) => file.endsWith('.js'));

export default [
  {
    name: 'initial (entry and synchronous chunks)',
    path: initialFiles,
    gzip: true,
    limit: '200 kB',
  },
  {
    name: 'total (all JS assets, worker included)',
    path: 'dist/assets/*.js',
    gzip: true,
    limit: '300 kB',
  },
];

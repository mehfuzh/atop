import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * The hivemon version, read from package.json at runtime so the TUI always shows
 * the version that's actually running (via `tsx` in dev, or a build in
 * `dist/`). `../..` is the package root in both layouts:
 *   dev:    src/lib/version.ts   → <root>/package.json
 *   built:  dist/lib/version.js  → <root>/package.json
 */
export const VERSION: string = (() => {
  try {
    const pkg = JSON.parse(readFileSync(join(here, '..', '..', 'package.json'), 'utf8'));
    return typeof pkg.version === 'string' && pkg.version ? pkg.version : 'dev';
  } catch {
    return 'dev';
  }
})();

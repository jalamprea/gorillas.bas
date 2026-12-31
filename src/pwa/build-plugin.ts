import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

const TEMPLATE = join(import.meta.dirname, 'sw.js');
const NOT_CACHED = /^\/(_headers|sw\.js|.*\.map)$/;

function hash(content: Buffer | string): string {
  return createHash('sha256').update(content).digest('base64');
}

/** Service worker for the files in `directory`. It changes when any of them does. */
export function renderServiceWorker(directory: string): string {
  const files = Object.fromEntries(
    readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [`/${relative(directory, file).split(sep).join('/')}`, file] as const)
      .filter(([path]) => !NOT_CACHED.test(path))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      // Cloudflare redirects /index.html to /, and a redirect cannot answer a navigation.
      .map(([path, file]) => [
        path === '/index.html' ? '/' : path,
        `sha256-${hash(readFileSync(file))}`,
      ]),
  );
  const list = JSON.stringify(files, null, 2);
  const template = readFileSync(TEMPLATE, 'utf8');
  const version = createHash('sha256').update(template).update(list).digest('hex').slice(0, 12);
  return template.replace('__CACHE__', `gorillas-${version}`).replace('__FILES__', () => list);
}

/** Writes `sw.js` once the rest of the build, including `public`, is on disk. */
export function serviceWorker(): Plugin {
  return {
    name: 'gorillas-service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      if (dir) writeFileSync(join(dir, 'sw.js'), renderServiceWorker(dir));
    },
  };
}

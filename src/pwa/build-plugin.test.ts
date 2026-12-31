import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { renderServiceWorker } from './build-plugin';

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'gorillas-sw-'));
  mkdirSync(join(directory, 'assets'));
  writeFileSync(join(directory, 'index.html'), 'page');
  writeFileSync(join(directory, 'assets/app-1.js'), 'code');
});

afterEach(() => rmSync(directory, { recursive: true }));

function readConstants(source: string): { cache: string; files: Record<string, string> } {
  return {
    cache: /const CACHE = '(.+)'/.exec(source)![1]!,
    files: JSON.parse(/const FILES = (\{.*?\});/s.exec(source)![1]!),
  };
}

it('lists every served file with its hash, and the page as the root', () => {
  for (const name of ['_headers', 'sw.js', 'assets/app-1.js.map']) {
    writeFileSync(join(directory, name), 'not for the cache');
  }
  const { files } = readConstants(renderServiceWorker(directory));
  const sha = (text: string) => `sha256-${createHash('sha256').update(text).digest('base64')}`;
  expect(files).toEqual({ '/': sha('page'), '/assets/app-1.js': sha('code') });
});

it('uses a new cache only when a file changes', () => {
  const first = readConstants(renderServiceWorker(directory)).cache;
  expect(readConstants(renderServiceWorker(directory)).cache).toBe(first);
  writeFileSync(join(directory, 'index.html'), 'new page');
  expect(readConstants(renderServiceWorker(directory)).cache).not.toBe(first);
});

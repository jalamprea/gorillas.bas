import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = readdirSync(import.meta.dirname).filter(
  (name) => name.endsWith('.ts') && !name.endsWith('.test.ts'),
);

describe('core boundaries', () => {
  it.each(files)('%s only depends on the core', (name) => {
    const source = readFileSync(join(import.meta.dirname, name), 'utf8');
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1]);
    expect(imports.filter((path) => !path?.startsWith('./'))).toEqual([]);
  });

  it.each(files)('%s avoids APIs that differ between devices', (name) => {
    const code = readFileSync(join(import.meta.dirname, name), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    const forbidden =
      /Math\.(a?sin|a?cos|a?tan|atan2|random|pow|exp|log|hypot)|\*\*|Date|performance|document|window|navigator/;
    expect(code).not.toMatch(forbidden);
  });
});

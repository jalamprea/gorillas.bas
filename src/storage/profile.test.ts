// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { language } from '../i18n';
import { cleanName, limitName, NAME_LIMIT } from './name';
import { createDefaultProfile, loadProfile, profile, saveProfile } from './profile';
import { randomName } from './random-name';

const KEY = 'gorillas:profile';
const saved = { version: 1, name: 'Ana', gorillaId: 'rusty' } as const;

/** Reading works, but nothing else fits. */
function fillStorage(): void {
  const getItem = localStorage.getItem.bind(localStorage);
  const setItem = () => {
    throw new Error('full');
  };
  vi.stubGlobal('localStorage', { getItem, setItem });
}

beforeEach(() => {
  localStorage.clear();
  profile.value = null;
});

afterEach(() => {
  vi.unstubAllGlobals();
  language.value = 'en';
});

describe('cleanName', () => {
  it.each([
    ['  Ana   María ', 'Ana María'],
    ['Ana\n\tMaría', 'Ana María'],
    ['A\u0000n\u0007a\u202e', 'Ana'],
    ['\u200b\u200d \u00ad', ''],
    ['12345678901234567890', '1234567890123456'],
    ['123456789012345 678', '123456789012345'],
    ['<b>Ana</b>', '<b>Ana</b>'],
  ])('%j becomes %j', (text, expected) => {
    expect(cleanName(text)).toBe(expected);
  });

  it('counts what the player sees, without splitting emoji or accents', () => {
    const family = '👨‍👩‍👧‍👦';
    expect(cleanName(family.repeat(20))).toBe(family.repeat(NAME_LIMIT));
    expect(cleanName('e\u0301'.repeat(20))).toBe('é'.repeat(NAME_LIMIT));
  });

  it('does not let accents pile up on one letter', () => {
    expect(cleanName(`x${'\u0301'.repeat(500)}`).length).toBeLessThan(10);
  });
});

it('limitName keeps the spaces of a name being typed', () => {
  expect(limitName('Ana ')).toBe('Ana ');
  expect(limitName('1234567890123456789')).toBe('1234567890123456');
});

describe('random names', () => {
  it.each(['en', 'es'] as const)('always fit and vary in %s', (lang) => {
    language.value = lang;
    const names = Array.from({ length: 500 }, (_, seed) => randomName(seed));
    for (const name of names) expect(cleanName(name)).toBe(name);
    expect(new Set(names).size).toBeGreaterThan(80);
  });
});

describe('profile', () => {
  it('is remembered on the next visit', () => {
    const created = createDefaultProfile('snow');
    expect(created).toMatchObject({ version: 1, gorillaId: 'snow' });
    expect(saveProfile(created)).toBe(true);
    profile.value = null;
    expect(loadProfile()).toEqual(created);
    expect(profile.value).toEqual(created);
  });

  it('is saved with a clean name', () => {
    saveProfile({ ...saved, name: '  Ana  ' });
    expect(profile.value).toEqual(saved);
  });

  it('is not replaced by one without a name', () => {
    saveProfile(saved);
    expect(saveProfile({ ...saved, name: '   ' })).toBe(false);
    expect(loadProfile()).toEqual(saved);
  });

  it.each([
    'not json',
    'null',
    '[]',
    '"text"',
    JSON.stringify({ ...saved, version: 2 }),
    JSON.stringify({ ...saved, name: 7 }),
    JSON.stringify({ ...saved, name: ' ' }),
    JSON.stringify({ ...saved, gorillaId: '' }),
    JSON.stringify({ ...saved, gorillaId: 'x'.repeat(500) }),
  ])('ignores damaged data: %s', (text) => {
    localStorage.setItem(KEY, text);
    expect(loadProfile()).toBeNull();
  });

  it('keeps working in memory when it cannot be saved', () => {
    fillStorage();
    expect(saveProfile(saved)).toBe(false);
    expect(loadProfile()).toEqual(saved);
  });
});

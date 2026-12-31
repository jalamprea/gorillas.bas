import { afterEach, describe, expect, it } from 'vitest';
import {
  defineMessages,
  format,
  formatDateTime,
  language,
  pickLanguage,
  plural,
  useMessages,
} from '.';

afterEach(() => {
  language.value = 'en';
});

describe('pickLanguage', () => {
  it.each([
    [['es-CO', 'en'], 'es'],
    [['fr-FR', 'es'], 'es'],
    [['EN-us'], 'en'],
    [['fr'], 'en'],
    [[], 'en'],
  ])('%j becomes %s', (preferred, expected) => {
    expect(pickLanguage(preferred)).toBe(expected);
  });
});

describe('messages', () => {
  const messages = defineMessages({
    en: { hello: 'Hello, {name}' },
    es: { hello: 'Hola, {name}' },
  });

  it('follow the current language', () => {
    expect(format(useMessages(messages).hello, { name: 'Kong' })).toBe('Hello, Kong');
    language.value = 'es';
    expect(format(useMessages(messages).hello, { name: 'Kong' })).toBe('Hola, Kong');
  });

  it('choose singular and plural', () => {
    const forms = { one: '{count} throw', other: '{count} throws' };
    expect(plural(1, forms)).toBe('1 throw');
    expect(plural(3, forms)).toBe('3 throws');
  });

  it('format dates in the current language', () => {
    const date = '2026-12-31T15:00:00';
    expect(formatDateTime(date)).toContain('Dec');
    language.value = 'es';
    expect(formatDateTime(date)).toContain('dic');
  });
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { language } from '../../i18n';
import { LanguageSelector } from '.';

afterEach(() => {
  cleanup();
  language.value = 'en';
});

it('changes the language, always written in itself', () => {
  render(<LanguageSelector />);
  const option = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });
  expect(option('English').checked).toBe(true);
  fireEvent.click(option('Español'));
  expect(language.value).toBe('es');
  expect(option('Español').checked).toBe(true);
  expect(option('English').checked).toBe(false);
});

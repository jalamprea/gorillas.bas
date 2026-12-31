import { signal } from '@preact/signals';
import { readText, writeText } from '../storage/safe-storage';

export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];

const STORAGE_KEY = 'language';

type Messages<K extends string> = Readonly<Record<Language, Readonly<Record<K, string>>>>;

/** Declare the texts of a feature. A key missing in any language is a type error. */
export function defineMessages<const T extends Record<string, string>>(messages: {
  en: T;
  es: { readonly [K in keyof T]: string };
}): Messages<keyof T & string> {
  return messages as Messages<keyof T & string>;
}

/** Current language. Components that read it through `useMessages` update on change. */
export const language = signal<Language>('en');

function isLanguage(value: string | null | undefined): value is Language {
  return LANGUAGES.some((known) => known === value);
}

/** First supported language in order of preference, or English. */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return 'en';
}

function apply(next: Language): void {
  language.value = next;
  if (typeof document !== 'undefined') document.documentElement.lang = next;
}

export function initLanguage(): void {
  const saved = readText(STORAGE_KEY);
  apply(isLanguage(saved) ? saved : pickLanguage(globalThis.navigator?.languages ?? []));
}

export function setLanguage(next: Language): void {
  apply(next);
  writeText(STORAGE_KEY, next);
}

export function useMessages<K extends string>(messages: Messages<K>): Readonly<Record<K, string>> {
  return messages[language.value];
}

/** Replace `{name}` placeholders. */
export function format(text: string, values: Readonly<Record<string, string | number>>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}

/** Choose between singular and plural with the rules of the current language. */
export function plural(count: number, forms: { one: string; other: string }): string {
  const rule = new Intl.PluralRules(language.value).select(count);
  return format(rule === 'one' ? forms.one : forms.other, { count: formatNumber(count) });
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(language.value).format(value);
}

export function formatDateTime(value: Date | string): string {
  return new Intl.DateTimeFormat(language.value, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

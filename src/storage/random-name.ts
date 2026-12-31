import { createRng } from '../core';
import { type Language, language } from '../i18n';

interface NameParts {
  readonly adjectives: readonly string[];
  readonly nouns: readonly string[];
  readonly join: (adjective: string, noun: string) => string;
}

/** Any combination fits in a name. Spanish adjectives work for both genders. */
const PARTS: Readonly<Record<Language, NameParts>> = {
  en: {
    adjectives: [
      'Turbo',
      'Cosmic',
      'Brave',
      'Mighty',
      'Sneaky',
      'Jolly',
      'Electric',
      'Fuzzy',
      'Lucky',
      'Golden',
    ],
    nouns: [
      'Mango',
      'Banana',
      'Coconut',
      'Papaya',
      'Thunder',
      'Comet',
      'Biscuit',
      'Rocket',
      'Pickle',
      'Jungle',
    ],
    join: (adjective, noun) => `${adjective} ${noun}`,
  },
  es: {
    adjectives: [
      'Veloz',
      'Audaz',
      'Feroz',
      'Genial',
      'Fugaz',
      'Gigante',
      'Salvaje',
      'Valiente',
      'Alegre',
      'Elegante',
    ],
    nouns: [
      'Mango',
      'Banana',
      'Coco',
      'Papaya',
      'Trueno',
      'Cometa',
      'Galleta',
      'Cohete',
      'Pepino',
      'Selva',
    ],
    join: (adjective, noun) => `${noun} ${adjective}`,
  },
};

export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

/** A fun name in the current language. The same seed gives the same name. */
export function randomName(seed = randomSeed()): string {
  const { adjectives, nouns, join } = PARTS[language.value];
  const rng = createRng(seed);
  const pick = (words: readonly string[]) => words[rng.int(0, words.length - 1)]!;
  return join(pick(adjectives), pick(nouns));
}

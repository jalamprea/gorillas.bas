export const NAME_LIMIT = 16;

/** Control, invisible and direction characters, except the joiners and tags that build emoji. */
const UNSAFE = /(?!\u{200c}|\u{200d}|[\u{e0020}-\u{e007f}])[\p{Cc}\p{Cf}\p{Cs}\p{Co}]/gu;
const PILED_ACCENTS = /(\p{M}{4})\p{M}+/gu;
const VISIBLE = /[^\p{M}\p{Z}\p{Cf}]/u;

/** Cut to the limit of visible characters. Safe to use while the player is typing. */
export function limitName(text: string): string {
  const characters = [...new Intl.Segmenter().segment(text)];
  return characters
    .slice(0, NAME_LIMIT)
    .map(({ segment }) => segment)
    .join('');
}

/** Returns an empty string when nothing visible is left. */
export function cleanName(text: string): string {
  const safe = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(UNSAFE, '')
    .replace(PILED_ACCENTS, '$1')
    .trim();
  return VISIBLE.test(safe) ? limitName(safe).trim() : '';
}

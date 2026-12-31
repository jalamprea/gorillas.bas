import { compose, rotate } from './layers';
import type { PixelSprite } from './types';

export const BANANA_SIZE = 9;

const PALETTE = { K: '#3b2408', o: '#c98a12', y: '#ffd23f', Y: '#fff3a0', n: '#6b4a1c' };

const STRAIGHT = [
  '......KK.',
  '......KnK',
  '......KyK',
  '.....KyyK',
  'KK..KYyoK',
  'KnKKYyyoK',
  'KyyyyyoK.',
  '.KoooKK..',
  '..KKK....',
];

const DIAGONAL = [
  '.........',
  'KK.....KK',
  'KnK...KnK',
  'KyyKKKyyK',
  'KoyYYYyoK',
  '.KoyyyoK.',
  '..KoooK..',
  '...KKK...',
  '.........',
];

const quarterTurns = (rows: readonly string[]) => {
  const turns = [rows];
  for (let i = 0; i < 3; i++) turns.push(rotate(turns[i]!));
  return turns;
};

const diagonals = quarterTurns(DIAGONAL);

/** A full clockwise turn in steps of 45 degrees. */
export const BANANA: readonly PixelSprite[] = quarterTurns(STRAIGHT)
  .flatMap((rows, i) => [rows, diagonals[i]!])
  .map((rows) => compose(BANANA_SIZE, BANANA_SIZE, PALETTE, [{ x: 0, y: 0, rows }]));

import { expect, it } from 'vitest';
import { BLOCK, createTitleArt } from './title-art';

/** Number of dots painted by a path made of horizontal runs. */
function countDots(path: string): number {
  return [...path.matchAll(/M\d+ \d+h(\d+)/g)].reduce((sum, [, run]) => sum + Number(run), 0);
}

it('a crater only removes the dots it reaches', () => {
  const whole = createTitleArt('gorillas.bas');
  const struck = createTitleArt('gorillas.bas', { x: 20, y: 20, radius: 6 });
  expect(countDots(struck.rubble)).toBeGreaterThan(0);
  expect(countDots(struck.walls) + countDots(struck.rubble)).toBe(countDots(whole.walls));
  expect(countDots(struck.windows) + countDots(struck.rubbleWindows)).toBe(
    countDots(whole.windows),
  );
});

it('draws every letter of the name', () => {
  for (const letter of 'gorillas.bas') {
    expect(countDots(createTitleArt(letter).walls)).toBeGreaterThanOrEqual(4 * BLOCK ** 2);
  }
});

import { expect, type Page, test } from '@playwright/test';
import {
  CURRENT_RULES,
  createMatch,
  type MatchState,
  playThrow,
  simulateFlight,
  type Throw,
} from '../src/core';
import { chooseCpuThrow } from '../src/players/cpu';

const SEED = 2026;

/** Fixed seeds, English, and a clock that the test moves by hand. */
async function open(page: Page): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.addInitScript((seed) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => {
      if (!(array instanceof Uint32Array)) return original(array);
      array[0] = seed;
      return array;
    };
  }, SEED);
  await page.clock.install();
  await page.goto('/');
  expect(errors).toEqual([]);
}

/** A natural throw that hits the opponent. */
function winningThrow(state: MatchState): Throw {
  for (let angle = 45; angle < 90; angle++) {
    for (let velocity = 30; velocity < 250; velocity++) {
      const { impact } = simulateFlight(state.round, state.turn, { angle, velocity });
      if (impact.kind === 'gorilla' && impact.victim !== state.turn) return { angle, velocity };
    }
  }
  throw new Error('No winning throw');
}

async function enterThrow(page: Page, { angle, velocity }: Throw): Promise<void> {
  const button = page.getByRole('button', { name: 'Throw', exact: true });
  await advanceUntil(page, () => button.isEnabled());
  await page.getByRole('textbox', { name: 'Angle' }).fill(String(angle));
  await page.getByRole('textbox', { name: 'Velocity' }).fill(String(velocity));
  await button.click();
}

async function advanceUntil(page: Page, done: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (await done()) return;
    await page.clock.runFor(500);
  }
  throw new Error('The match did not continue');
}

test('a new player wins a match against the computer and finds it in the history', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('textbox', { name: /name/i }).fill('Ana');
  await page.getByText('Easy').click();
  await page.getByRole('button', { name: /play solo/i }).click();

  let state = createMatch({ seed: SEED, pointsToWin: 3, rules: CURRENT_RULES });
  let throws = 0;
  while (state.winner === null) {
    if (state.turn === 0) {
      const shot = winningThrow(state);
      await enterThrow(page, shot);
      state = playThrow(state, shot).state;
      throws++;
    } else {
      state = playThrow(state, chooseCpuThrow(state, 1, 'easy')).state;
    }
  }

  const again = page.getByRole('button', { name: /play again/i });
  await advanceUntil(page, () => again.isVisible());
  await expect(page.getByRole('heading', { name: /you win/i })).toBeVisible();

  await page.getByRole('button', { name: /back to start|home/i }).click();
  await expect(page.getByRole('textbox', { name: /name/i })).toHaveValue('Ana');
  await page.reload();
  await page.getByRole('button', { name: /history/i }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toContainText(`${state.scores[0]}-${state.scores[1]}`);
  await expect(page.getByRole('listitem')).toContainText(String(throws));
});

test('two players take turns on the same device', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /2 players/i }).click();
  await page
    .getByRole('button', { name: /start|play/i })
    .first()
    .click();

  let state = createMatch({ seed: SEED, pointsToWin: 3, rules: CURRENT_RULES });
  for (const expected of [
    [1, 0],
    [1, 1],
  ]) {
    const shot = winningThrow(state);
    await enterThrow(page, shot);
    state = playThrow(state, shot).state;
    expect(state.scores).toEqual(expected);
  }
  await advanceUntil(page, () =>
    page.getByRole('button', { name: 'Throw', exact: true }).isEnabled(),
  );
  await expect(page.getByText('1 of 3 points')).toHaveCount(2);
});

test('an invalid value explains the problem and keeps the turn', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /play solo/i }).click();
  await page.getByRole('textbox', { name: 'Velocity' }).fill('0');
  await page.getByRole('button', { name: 'Throw', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Velocity' })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(page.getByText(/360/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Throw', exact: true })).toBeEnabled();
});

test('leaving a match asks first and does not save it', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /play solo/i }).click();
  await page.getByRole('button', { name: 'Leave match' }).click();
  await page.getByRole('button', { name: 'Keep playing' }).click();
  await expect(page.getByRole('button', { name: 'Throw', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Leave match' }).click();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('button', { name: /play solo/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /history/i })).toHaveCount(0);
});

test('the language changes at once and is remembered', async ({ page }) => {
  await open(page);
  await page.getByText('Español').click();
  await expect(page.getByRole('button', { name: /jugar en solitario/i })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByRole('button', { name: /jugar en solitario/i })).toBeVisible();
});

test('the page never scrolls during a match', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /play solo/i }).click();
  const overflow = await page.evaluate(() => {
    const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
    return [scrollWidth - clientWidth, scrollHeight - clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
});

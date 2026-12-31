import { expect, type Page, test } from '@playwright/test';
import { simulateFlight, type Throw } from '../src/core';
import { createPractice, type Practice, playPracticeThrow } from '../src/tutorial/practice';

async function openTutorial(page: Page): Promise<void> {
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /step/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(page.getByRole('heading', { name: 'Step 1 of 4' })).toBeVisible();
}

/** The first velocity that hits with a natural angle. */
function solve({ state }: Practice, angle: number): Throw {
  for (let velocity = 50; velocity < 150; velocity++) {
    const { impact } = simulateFlight(state.round, 0, { angle, velocity });
    if (impact.kind === 'gorilla' && impact.victim === 1) return { angle, velocity };
  }
  throw new Error('No solution');
}

async function throwBanana(page: Page, shot: Throw): Promise<void> {
  await page.getByRole('textbox', { name: 'Angle' }).fill(String(shot.angle));
  await page.getByRole('textbox', { name: 'Velocity' }).fill(String(shot.velocity));
  await page.getByRole('button', { name: 'Throw', exact: true }).last().click();
  await page.clock.runFor(8000);
}

test('a new player learns with real throws and starts a match', async ({ page }) => {
  await openTutorial(page);
  const announced = page.getByRole('status').last();
  let practice = createPractice();
  const play = async (shot: Throw) => {
    practice = playPracticeThrow(practice, shot).practice;
    await throwBanana(page, shot);
  };

  await play({ angle: 45, velocity: 50 });
  await expect(page.getByRole('heading', { name: 'Step 2 of 4' })).toBeVisible();
  await expect(announced).toContainText('Too short: more velocity. Step 2 of 4.');

  const firstHit = solve(practice, 45);
  await play(firstHit);
  await expect(page.getByRole('heading', { name: 'Step 3 of 4' })).toBeVisible();

  await play(firstHit);
  await expect(announced).toHaveText('A building stopped it: raise the angle.');
  await play(solve(practice, 65));
  await expect(page.getByRole('heading', { name: 'Step 4 of 4' })).toBeVisible();
  await expect(page.getByText('Wind 8 to the left')).toBeAttached();

  await play(solve(practice, 60));
  await expect(page.getByRole('heading', { name: 'You are ready' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to start' })).toBeVisible();
  const playSolo = page.getByRole('button', { name: 'Play solo' });
  await expect(playSolo).toBeFocused();

  await playSolo.click();
  await expect(page.getByRole('button', { name: 'Leave match' })).toBeVisible();
  await expect(page.getByText('0 of 3 points')).toHaveCount(2);
  await page.getByRole('button', { name: 'Leave match' }).click();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play solo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'History' })).toHaveCount(0);
});

test('the tutorial can be skipped with one press or with Escape', async ({ page }) => {
  await openTutorial(page);
  await page.getByRole('button', { name: 'Skip tutorial' }).click();
  const playSolo = page.getByRole('button', { name: 'Play solo' });
  await expect(playSolo).toBeVisible();

  await page.getByRole('button', { name: 'How to play' }).click();
  await page.getByRole('button', { name: 'Throw', exact: true }).click();
  await page.clock.runFor(500);
  await page.keyboard.press('Escape');
  await expect(playSolo).toBeVisible();
  await page.clock.runFor(8000);
  await expect(playSolo).toBeVisible();
});

import { expect, type Page, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('a double click on Leave does not start another match', async ({ page }) => {
  await page.getByRole('button', { name: /play solo/i }).click();
  await page.getByRole('button', { name: 'Leave match' }).click();
  const box = (await page.getByRole('button', { name: 'Leave', exact: true }).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  await expect(page.getByRole('button', { name: 'Leave match' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: /new game/i })).toBeVisible();
});

test('the keyboard continues from the start screen after leaving a match', async ({ page }) => {
  await page.getByRole('button', { name: /play solo/i }).click();
  await page.getByRole('button', { name: 'Leave match' }).click();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByRole('heading', { name: /new game/i })).toBeFocused();
});

test('long names fit in the scoreboard', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole('textbox', { name: /name/i }).fill('Marmalade Mango');
  await page.getByRole('button', { name: /play solo/i }).click();
  const cut = await page
    .locator('.hud__name')
    .evaluateAll((names) => names.filter((name) => name.scrollWidth > name.clientWidth).length);
  expect(cut).toBe(0);
});

test('nothing in a match allows pinch zoom', async ({ page }) => {
  await page.getByRole('button', { name: /play solo/i }).click();
  await expect(page.locator('main.match')).toHaveCSS('touch-action', 'none');
});

test('the start screen fits on a small phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const edges = await page
    .locator('.start__panel button, .start__panel input, .title')
    .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().right));
  expect(Math.max(...edges)).toBeLessThanOrEqual(568);
});

test('the first press of a new player is never lost', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole('button', { name: /play solo/i }).click();
  const box = (await page.getByRole('button', { name: 'Throw', exact: true }).boundingBox())!;
  await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(page.getByText('Throwing', { exact: true })).toBeVisible();
});

test('the scene stays visible on a short screen with the keypad open', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'The keypad is only for touch screens');
  await page.setViewportSize({ width: 568, height: 320 });
  await page.getByRole('button', { name: /play solo/i }).click();
  await page.getByRole('textbox', { name: 'Angle' }).tap();
  const next = page.getByRole('button', { name: /^next$/i });
  await expect(next).toBeInViewport({ ratio: 1 });
  const scene = (await page.getByRole('img', { name: /city/i }).boundingBox())!;
  expect(scene.height).toBeGreaterThan(50);
});

test('dragging the dial changes the angle without throwing', async ({ page }) => {
  await page.getByRole('button', { name: /play solo/i }).click();
  const angle = page.getByRole('textbox', { name: 'Angle' });
  const box = (await page.locator('.throw-controls__dial').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y - 60, { steps: 5 });
  await page.mouse.move(x + 60, y - 320, { steps: 20 });
  await page.mouse.up();
  await expect(angle).not.toHaveValue('45');
  await expect(page.getByRole('button', { name: 'Throw', exact: true })).toBeEnabled();
});

test('the arrow is ready from the start and stays inside the scene', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 667, height: 375 });
  await page.getByRole('button', { name: /play solo/i }).click();
  await expect(page.getByRole('slider', { name: 'Angle' })).toBeVisible();
  const top = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => element.getBoundingClientRect().top);
  expect(await top('.aim-instrument__readout')).toBeGreaterThan(await top('.match__view'));
});

test('a number can be typed as soon as the turn starts', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones use the on-screen keypad');
  await page.getByRole('button', { name: /play solo/i }).click();
  await expect(page.getByRole('slider', { name: 'Angle' })).toBeFocused();
  await page.keyboard.type('62');
  await page.keyboard.press('Enter');
  await page.keyboard.type('74');
  await expect(page.getByRole('textbox', { name: 'Angle' })).toHaveValue('62');
  await expect(page.getByRole('textbox', { name: 'Velocity' })).toHaveValue('74');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Throwing', { exact: true })).toBeVisible();
});

test.describe('when the phone closes the page', () => {
  const throwButton = 'Throw';
  const wind = (page: Page) => page.getByText(/^(Wind \d+ to the|No wind)/).textContent();

  async function throwBanana(page: Page, angle: string, velocity: string) {
    await page.getByRole('textbox', { name: 'Angle' }).fill(angle);
    await page.getByRole('textbox', { name: 'Velocity' }).fill(velocity);
    await page.getByRole('button', { name: throwButton, exact: true }).click();
    await expect(page.getByText('Throwing', { exact: true })).toBeVisible();
  }

  /** A known city, where a throw of 45 and 40 crashes into a building for both players. */
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const original = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (array) => {
        if (!(array instanceof Uint32Array)) return original(array);
        array[0] = 2026;
        return array;
      };
    });
    await page.reload();
    await page.getByRole('button', { name: /2 players/i }).click();
    await page.getByRole('button', { name: /start match/i }).click();
  });

  test('the match continues where it was', async ({ page }) => {
    const before = await wind(page);
    const button = page.getByRole('button', { name: throwButton, exact: true });
    await page.reload();
    expect(await wind(page)).toBe(before);

    for (let turn = 0; turn < 2; turn++) {
      await throwBanana(page, '45', '40');
      await expect(button).toBeEnabled({ timeout: 20_000 });
    }
    await page.reload();
    await expect(button).toBeEnabled();
    expect(await wind(page)).toBe(before);
    await expect(page.getByText('Your last throw: 40')).toBeAttached();
    await expect(page.getByRole('textbox', { name: 'Velocity' })).toHaveValue('40');
  });

  test('a throw in the air counts and cannot be repeated', async ({ page }) => {
    await throwBanana(page, '45', '40');
    await page.reload();
    await expect(page.locator('.hud__player').nth(1)).toHaveAttribute('aria-current', 'true');
  });

  test('a match that was left does not come back', async ({ page }) => {
    await page.getByRole('button', { name: 'Leave match' }).click();
    await page.getByRole('button', { name: 'Leave', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: /play solo/i })).toBeVisible();
  });
});

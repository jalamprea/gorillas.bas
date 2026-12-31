import { expect, test } from '@playwright/test';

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

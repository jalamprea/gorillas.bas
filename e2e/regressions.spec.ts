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

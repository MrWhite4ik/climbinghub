import { expect, test, type APIRequestContext } from '@playwright/test';

// Settings belong to the one development user that every browser test shares, so
// this file runs in its own project after the others (see playwright.config.ts).

const api = 'http://localhost:3100/api';

async function resetScales(request: APIRequestContext): Promise<void> {
  const res = await request.patch(`${api}/me/settings`, {
    data: { gradeScales: { boulder: 'font', route: 'french' } },
  });
  expect(res.ok()).toBe(true);
}

test.beforeEach(async ({ request }) => resetScales(request));
test.afterEach(async ({ request }) => resetScales(request));

test('shows every grade in the chosen scales, after a reload too', async ({ page }) => {
  const crag = `E2E scales ${Date.now()}`;

  // A session with one boulder, logged in Font.
  await page.goto('/tabs/log');
  await page.getByTestId('new-session').click();
  await page.getByTestId('location-search').locator('input:not(.cloned-input)').fill(crag);
  await page.getByTestId('location-create').click();
  await page.getByTestId('session-submit').click();
  await expect(page).toHaveURL(/\/tabs\/log\/sessions\/[0-9a-f]{24}$/);
  const sessionUrl = page.url();
  await page.getByTestId('add-climb').click();
  const modal = page.locator('ion-modal.show-modal');
  await modal.getByTestId('ascent-name').locator('input:not(.cloned-input)').fill('Big Boss');
  await modal.getByTestId('ascent-grade').locator('input:not(.cloned-input)').fill('7C');
  await modal.getByTestId('ascent-save').click();
  await expect(page.getByTestId('ascent-item')).toContainText('7C');

  // Switch boulders to the V-scale on the profile.
  await page.goto('/tabs/profile');
  await page.getByTestId('scale-v').click();
  await expect(page.getByTestId('scale-error')).toHaveCount(0);

  // The session shows V grades, also after reloading the app.
  await page.goto(sessionUrl);
  await expect(page.getByTestId('ascent-item')).toContainText('V9');
  await page.reload();
  await expect(page.getByTestId('ascent-item')).toContainText('V9');
  await expect(page.getByTestId('detail-summary')).toContainText('hardest V9');

  // And back to Font.
  await page.goto('/tabs/profile');
  await page.getByTestId('scale-font').click();
  await page.goto(sessionUrl);
  await expect(page.getByTestId('ascent-item')).toContainText('7C');
});

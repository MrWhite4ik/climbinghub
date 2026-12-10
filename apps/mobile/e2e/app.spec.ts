import { expect, test } from '@playwright/test';

test('opens on the Log tab and shows the server status', async ({ page }) => {
  await page.route('**/api/health', (route) =>
    route.fulfill({
      json: {
        status: 'ok',
        service: 'climbinghub-api',
        version: 'e2e',
        checks: { database: 'up' },
        time: new Date().toISOString(),
      },
    }),
  );

  await page.goto('/');

  await expect(page).toHaveURL(/\/tabs\/log$/);
  await expect(page.getByTestId('api-status')).toContainText('Server: online');
});

test('switches to the Map tab', async ({ page }) => {
  await page.route('**/api/health', (route) => route.abort());
  await page.goto('/');

  await page.locator('ion-tab-button[tab="map"]').click();

  await expect(page).toHaveURL(/\/tabs\/map$/);
});

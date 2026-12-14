import { expect, test } from '@playwright/test';

test('opens on the Log tab and only mentions the server when it is down', async ({ page }) => {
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
  await expect(page.getByTestId('heatmap')).toBeVisible();
  await expect(page.getByTestId('api-status')).toHaveCount(0);

  await page.unroute('**/api/health');
  await page.route('**/api/health', (route) => route.abort());
  await page.reload();
  await expect(page.getByTestId('api-status')).toContainText('Server: offline');
});

test('switches to the Map tab', async ({ page }) => {
  await page.route('**/api/health', (route) => route.abort());
  await page.goto('/');

  await page.locator('ion-tab-button[tab="map"]').click();

  await expect(page).toHaveURL(/\/tabs\/map$/);
});

test('converts grades typed into the grade converter', async ({ page }) => {
  await page.route('**/api/health', (route) => route.abort());
  await page.goto('/tabs/profile');

  // Ionic's scroll assist briefly adds a disabled copy of a focused input low on the page.
  const input = page.getByTestId('grade-input').locator('input:not(.cloned-input)');
  await input.fill('7c+');
  await expect(page.getByTestId('conversion-v')).toContainText('V10');
  await expect(page.getByTestId('conversion-font')).toContainText('7C+');

  await input.fill('6C/7A');
  await expect(page.getByTestId('grade-error')).toContainText('two neighbouring grades');

  await page.locator('ion-segment-button[value="route"]').click();
  await input.fill('7c');
  await expect(page.getByTestId('conversion-yds')).toContainText('5.12d');
});

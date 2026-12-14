import { expect, test, type Page } from '@playwright/test';

// A made-up Kilter logbook in BoardLib's format, dated in the last few days so
// it always lands on the heatmap. Real exports never go into the repo.
const COLUMNS =
  'board,angle,climb_name,date,logged_grade,displayed_grade,is_benchmark,tries,is_mirror,sessions_count,tries_total,is_repeat,is_ascent,comment';

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function logbook(suffix: string): string {
  return [
    COLUMNS,
    `kilter,40,E2E Pebble ${suffix},${daysAgo(3)} 12:00:00,,6B+/V4,,1,,1,1,False,True,`,
    `kilter,40,E2E Crimp ${suffix},${daysAgo(3)} 12:20:00,,7A/V6,,4,,1,4,False,True,`,
    `kilter,50,E2E Pebble ${suffix},${daysAgo(2)} 12:00:00,,6C/V5,,2,,1,2,False,False,`,
  ].join('\n');
}

async function importFile(page: Page, content: string): Promise<void> {
  await page.goto('/tabs/profile');
  await page.getByTestId('open-kilter-import').click();
  const sheet = page.locator('ion-modal.show-modal');
  await sheet.getByTestId('import-file').setInputFiles({
    name: 'kilter-logbook.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

test('imports a Kilter logbook into the log and heatmap, once', async ({ page }) => {
  const suffix = `${Date.now()}`;
  await importFile(page, logbook(suffix));

  const sheet = page.locator('ion-modal.show-modal');
  await expect(sheet.getByTestId('import-preview')).toContainText('2 climbing days, 3 climbs, 1 flash.');
  await sheet.getByTestId('import-confirm').click();
  await expect(sheet.getByTestId('import-done')).toContainText('3 climbs added on 2 days.');

  await sheet.getByTestId('import-view-log').click();
  await expect(page).toHaveURL(/\/tabs\/log$/);
  const day = page.getByTestId('heatmap').locator(`[data-date="${daysAgo(3)}"]`);
  await expect(day).toHaveAttribute('aria-label', /\d+ climbs?/);

  // The session shows the board and the angle.
  await page.getByTestId('session-item').filter({ hasText: 'Kilter Board' }).first().click();
  await expect(page.getByTestId('detail-location')).toHaveText('Kilter Board');

  // The same file again adds nothing.
  await importFile(page, logbook(suffix));
  await sheet.getByTestId('import-confirm').click();
  await expect(sheet.getByTestId('import-done')).toContainText('Everything in this file is already in your log.');
});

test('refuses a file that is not a Kilter logbook', async ({ page }) => {
  await importFile(page, 'name,grade\nfoo,6A');

  await expect(page.locator('ion-modal.show-modal').getByTestId('import-error')).toContainText('missing columns');
});

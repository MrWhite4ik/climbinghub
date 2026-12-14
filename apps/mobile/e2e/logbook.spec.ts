import { expect, test, type Page } from '@playwright/test';

// Runs against the real API with an in-memory database (see playwright.config.ts).
// Each test uses its own location name, so tests can run in parallel.

const uniqueName = (prefix: string) => `${prefix} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

async function startSession(page: Page, locationName: string): Promise<void> {
  await page.goto('/tabs/log');
  await page.getByTestId('new-session').click();
  await page.getByTestId('location-search').locator('input:not(.cloned-input)').fill(locationName);
  await page.getByTestId('location-create').click();
  await expect(page.getByTestId('session-location')).toContainText(locationName);
  await page.getByTestId('session-submit').click();
  await expect(page).toHaveURL(/\/tabs\/log\/sessions\/[0-9a-f]{24}$/);
  await expect(page.getByTestId('detail-location')).toHaveText(locationName);
}

async function addClimb(
  page: Page,
  climb: { name: string; grade: string; style?: string; extraAttempts?: number; suggested?: string },
): Promise<void> {
  await page.getByTestId('add-climb').click();
  const modal = page.locator('ion-modal.show-modal');
  await modal.getByTestId('ascent-name').locator('input:not(.cloned-input)').fill(climb.name);
  await modal.getByTestId('ascent-grade').locator('input:not(.cloned-input)').fill(climb.grade);
  if (climb.style) await modal.getByTestId(`style-${climb.style}`).click();
  for (let i = 0; i < (climb.extraAttempts ?? 0); i++) {
    await modal.getByRole('button', { name: 'One attempt more' }).click();
  }
  if (climb.suggested)
    await modal.getByTestId('ascent-suggested').locator('input:not(.cloned-input)').fill(climb.suggested);
  await modal.getByTestId('ascent-save').click();
  await expect(modal).toHaveCount(0);
}

test('logs a climbing day, edits it and deletes it', async ({ page }) => {
  const crag = uniqueName('E2E crag');
  await startSession(page, crag);

  await addClimb(page, { name: 'Big Boss', grade: '7c' });
  await addClimb(page, { name: 'Slab', grade: '6b+', style: 'redpoint', extraAttempts: 2, suggested: '6c' });

  const ascents = page.getByTestId('ascent-item');
  await expect(ascents).toHaveCount(2);
  await expect(ascents.first()).toContainText('7C');
  await expect(ascents.first()).toContainText('Flash');
  await expect(ascents.nth(1)).toContainText('Redpoint · 3 tries · you: 6C');
  await expect(page.getByTestId('detail-summary')).toContainText('2 climbs · 2 sends · hardest 7C');

  // Big Boss wasn't really flashed: change it to an attempt.
  await ascents.first().click();
  const modal = page.locator('ion-modal.show-modal');
  await modal.getByTestId('style-attempt').click();
  await modal.getByTestId('ascent-save').click();
  await expect(page.getByTestId('detail-summary')).toContainText('2 climbs · 1 send · hardest 6B+');

  // Delete the slab.
  await ascents.nth(1).click();
  await page.locator('ion-modal.show-modal').getByTestId('ascent-delete').click();
  await page.locator('ion-alert button', { hasText: 'Delete climb' }).click();
  await expect(ascents).toHaveCount(1);

  // The list shows the session with its summary.
  await page.goto('/tabs/log');
  const listed = page.getByTestId('session-item').filter({ hasText: crag });
  await expect(listed).toContainText('1 climb · 0 sends');

  // Delete the whole session.
  await listed.click();
  await page.getByTestId('session-delete').click();
  await page.locator('ion-alert button', { hasText: 'Delete session' }).click();
  await expect(page).toHaveURL(/\/tabs\/log$/);
  await expect(page.getByTestId('session-item').filter({ hasText: crag })).toHaveCount(0);
});

test('explains grade problems before saving', async ({ page }) => {
  await startSession(page, uniqueName('E2E gym'));

  await page.getByTestId('add-climb').click();
  const modal = page.locator('ion-modal.show-modal');
  const grade = modal.getByTestId('ascent-grade').locator('input:not(.cloned-input)');
  await grade.fill('6C/7A');
  await expect(modal.getByTestId('grade-error')).toHaveText('A slash grade needs two neighbouring grades.');

  await grade.fill('7c+');
  await expect(modal.getByTestId('grade-error')).toHaveCount(0);
  await expect(modal.getByTestId('grade-preview')).toHaveText('7C+ · V10');

  // Saving without a name points at the name, and nothing is saved.
  await modal.getByTestId('ascent-save').click();
  await expect(modal.getByTestId('name-error')).toHaveText('Enter a name.');
  await expect(modal).toBeVisible();
});

test('logs a climb from before at the same location', async ({ page }) => {
  await startSession(page, uniqueName('E2E crag'));
  await addClimb(page, { name: 'Project', grade: '7a', style: 'attempt', extraAttempts: 4 });

  await page.getByTestId('add-climb').click();
  const modal = page.locator('ion-modal.show-modal');
  await modal.getByTestId('source-existing').click();
  await modal.getByTestId('climb-option').filter({ hasText: 'Project' }).click();
  await modal.getByTestId('style-redpoint').click();
  await modal.getByTestId('ascent-save').click();

  await expect(page.getByTestId('ascent-item')).toHaveCount(2);
  await expect(page.getByTestId('detail-summary')).toContainText('2 climbs · 1 send · hardest 7A');
});

test('shows a logged day on the heatmap, readable by keyboard', async ({ page }) => {
  await startSession(page, uniqueName('E2E heatmap'));
  await addClimb(page, { name: 'Heatmap boulder', grade: '6C' });

  await page.goto('/tabs/log');
  const heatmap = page.getByTestId('heatmap');
  await expect(page.getByTestId('heatmap-headline')).toContainText('in the last 12 months');

  // Today is the newest day and takes keyboard focus; it now has climbing on it.
  const today = heatmap.locator('[tabindex="0"]');
  await expect(today).toHaveAttribute('aria-label', /: \d+ climbs? · \d+ sends?/);
  await expect(today).not.toHaveAttribute('data-level', '0');

  await today.hover();
  await expect(page.getByTestId('heatmap-tooltip')).toContainText(/\d+ climbs?/);

  // The arrow key moves focus to the day before (`today` is live, so read its label first).
  const todayLabel = (await today.getAttribute('aria-label')) ?? '';
  await today.focus();
  await page.keyboard.press('ArrowUp');
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''))
    .toMatch(/^\w+day \d+ \w+ \d{4}: /);
  const focusedLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  expect(focusedLabel).not.toBe(todayLabel);
});

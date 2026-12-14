import { expect, test, type APIRequestContext } from '@playwright/test';

// Opens heatmap days. Data is made through the API on random past dates so
// tests running in parallel (which log climbs today) don't share these days.
const api = 'http://localhost:3100/api';

function randomPastDate(): string {
  const daysAgo = 30 + Math.floor(Math.random() * 300);
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

async function sessionWithClimb(request: APIRequestContext, date: string, place: string): Promise<string> {
  const location = await (await request.post(`${api}/locations`, { data: { name: place, type: 'crag' } })).json();
  const session = await (
    await request.post(`${api}/sessions`, { data: { date, timeZone: 'UTC', locationId: location.id } })
  ).json();
  await request.post(`${api}/sessions/${session.id}/ascents`, {
    data: { newClimb: { name: `${place} boulder`, discipline: 'boulder', grade: '6C' }, style: 'flash' },
  });
  return session.id;
}

test('a day with one session opens that session', async ({ page, request }) => {
  const date = randomPastDate();
  const place = `E2E single ${Date.now()}`;
  const sessionId = await sessionWithClimb(request, date, place);

  await page.goto('/tabs/log');
  await page.getByTestId('heatmap').locator(`[data-date="${date}"]`).click();

  await expect(page).toHaveURL(new RegExp(`/tabs/log/sessions/${sessionId}$`));
  await expect(page.getByTestId('detail-location')).toHaveText(place);
});

test('a day with several sessions opens the day, by keyboard too', async ({ page, request }) => {
  const date = randomPastDate();
  const stamp = Date.now();
  await sessionWithClimb(request, date, `E2E morning ${stamp}`);
  await sessionWithClimb(request, date, `E2E evening ${stamp}`);

  await page.goto('/tabs/log');
  const cell = page.getByTestId('heatmap').locator(`[data-date="${date}"]`);
  await expect(cell).toHaveAttribute('aria-label', /Press Enter to open\.$/);
  await cell.focus();
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(new RegExp(`/tabs/log/days/${date}$`));
  await expect(page.getByTestId('day-summary')).toContainText('2 climbs · 2 sends · hardest 6C');
  const sessions = page.getByTestId('day-session');
  await expect(sessions).toHaveCount(2);

  await sessions.filter({ hasText: `E2E evening ${stamp}` }).click();
  await expect(page.getByTestId('detail-location')).toHaveText(`E2E evening ${stamp}`);
});

import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

// The place hierarchy in the app: boulders inside crags, the climb form's
// boulder field, inherited visibility and the markers' icons.
const api = 'http://localhost:3100/api';

interface Place {
  id: string;
  name: string;
  type: string;
  parentId?: string;
  pin?: { lat: number; lng: number; accuracyM?: number };
}

const unique = (prefix: string) => `${prefix} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

async function createPlace(request: APIRequestContext, name: string, type: string, parentId?: string): Promise<Place> {
  const res = await request.post(`${api}/locations`, { data: { name, type, ...(parentId && { parentId }) } });
  expect(res.ok()).toBe(true);
  return res.json();
}

async function pinPlace(request: APIRequestContext, id: string, lat: number, lng: number): Promise<void> {
  expect((await request.put(`${api}/locations/${id}/pin`, { data: { lat, lng } })).ok()).toBe(true);
}

test('adds a boulder inside a crag; its pin editor opens on the crag’s pin', async ({ page, request }) => {
  const crag = await createPlace(request, unique('E2E crag'), 'crag');
  // A spot of its own: markers on the same spot fold into one, and earlier
  // runs (retries) leave their crags in the shared map.
  const spot = { lat: 42.2915 + (Math.random() - 0.5) * 0.1, lng: 43.2803 + (Math.random() - 0.5) * 0.1 };
  await pinPlace(request, crag.id, spot.lat, spot.lng);
  const boulderName = unique('E2E boulder');

  await page.goto(`/tabs/map/pin/${crag.id}`);
  await page.getByTestId('add-inside').click();
  await page.locator('ion-alert input').fill(boulderName);
  await page.locator('ion-alert button', { hasText: 'Boulder' }).click();

  await expect(page).not.toHaveURL(new RegExp(`/tabs/map/pin/${crag.id}$`));
  await expect(page.getByTestId('pin-path')).toHaveText(crag.name);
  await expect(page.getByTestId('from-parent')).toContainText(`Starting at ${crag.name}`);

  // Ionic keeps the crag's editor in the page stack and hides it once the
  // slide-in is done: wait for that, then use the editor on screen.
  const onScreen = page.locator('app-pin-editor:not(.ion-page-hidden)');
  await expect(onScreen).toHaveCount(1);
  await onScreen.getByTestId('save-pin').click();
  await expect(page).toHaveURL(/\/tabs\/map\?show=/);

  const inside: Place[] = await (await request.get(`${api}/locations/${crag.id}/children`)).json();
  const boulder = inside.find((place) => place.name === boulderName)!;
  expect(boulder).toMatchObject({ type: 'boulder', parentId: crag.id });
  const saved: Place = await (await request.get(`${api}/locations/${boulder.id}`)).json();
  expect(saved.pin!.lat).toBeCloseTo(spot.lat, 4);
  expect(saved.pin!.lng).toBeCloseTo(spot.lng, 4);

  // On the map: each marker carries its place's own icon.
  const marker = page.getByTestId(`marker-${boulder.id}`);
  const cragMarker = page.getByTestId(`marker-${crag.id}`);
  await expect(marker).toHaveAttribute('data-type', 'boulder');
  await expect(marker.locator('.badge svg')).toHaveCount(1);
  await expect(cragMarker).toHaveClass(/ch-map-marker--large/);

  // Saved on the crag's own spot, the boulder folds into the crag's marker,
  // which counts it, until the two are far enough apart on screen.
  await expect(marker).toBeHidden();
  await expect(cragMarker).toBeVisible();
  await expect(cragMarker.locator('.count')).toHaveText('+1');
  await expect(cragMarker).toHaveAccessibleName(`${crag.name}: open its pin. 1 more place here, zoom in to see it`);
});

/**
 * The pin editor on screen. Ionic keeps earlier editors in the page stack and
 * hides them once the slide-in is done: wait for that first.
 */
async function editorOnScreen(page: Page): Promise<Locator> {
  const onScreen = page.locator('app-pin-editor:not(.ion-page-hidden)');
  await expect(onScreen).toHaveCount(1);
  return onScreen;
}

/** Adds a place inside the one on screen, from its "add inside" button. */
async function addInside(page: Page, name: string, type: string): Promise<void> {
  await (await editorOnScreen(page)).getByTestId('add-inside').click();
  await page.locator('ion-alert input').fill(name);
  await page.getByTestId(`add-inside-${type}`).click();
}

test('builds area › crag › sector › boulder from the pin editor', async ({ page, request }) => {
  const area = await createPlace(request, unique('E2E island'), 'area');
  await pinPlace(request, area.id, 42.2915 + (Math.random() - 0.5) * 0.1, 43.2803 + (Math.random() - 0.5) * 0.1);
  const [crag, sector, boulder] = [unique('E2E crag'), unique('E2E sector'), unique('E2E boulder')];

  await page.goto(`/tabs/map/pin/${area.id}`);
  await expect((await editorOnScreen(page)).getByTestId('add-inside')).toHaveText('Add a crag or area here');
  await addInside(page, crag, 'crag');
  await expect(page).not.toHaveURL(new RegExp(`/pin/${area.id}$`));
  let editor = await editorOnScreen(page);
  await expect(editor.getByTestId('pin-path')).toHaveText(area.name);
  await expect(editor.getByTestId('add-inside')).toHaveText('Add a sector, boulder or wall here');

  const cragUrl = page.url();
  await addInside(page, sector, 'sector');
  await expect(page).not.toHaveURL(cragUrl);
  editor = await editorOnScreen(page);
  await expect(editor.getByTestId('pin-path')).toHaveText(`${area.name} › ${crag}`);
  await expect(editor.getByTestId('add-inside')).toHaveText('Add a boulder or wall here');

  const sectorUrl = page.url();
  await addInside(page, boulder, 'boulder');
  await expect(page).not.toHaveURL(sectorUrl);
  editor = await editorOnScreen(page);
  await expect(editor.getByTestId('pin-path')).toHaveText(`${area.name} › ${crag} › ${sector}`);
  // A boulder holds nothing: no "add inside" button.
  await expect(editor.getByTestId('add-inside')).toHaveCount(0);

  const inside: Place[] = await (await request.get(`${api}/locations/${area.id}/children`)).json();
  expect(inside).toEqual([expect.objectContaining({ name: crag, type: 'crag', parentId: area.id })]);
});

test('logs a new climb on a new boulder inside the session’s crag', async ({ page, request }) => {
  const crag = await createPlace(request, unique('E2E session crag'), 'crag');
  const session = await (
    await request.post(`${api}/sessions`, { data: { date: '2026-11-02', timeZone: 'UTC', locationId: crag.id } })
  ).json();
  const boulderName = unique('Big Roof');

  await page.goto(`/tabs/log/sessions/${session.id}`);
  await page.getByTestId('add-climb').click();
  const modal = page.locator('ion-modal.show-modal');
  await modal.getByTestId('ascent-name').locator('input:not(.cloned-input)').fill('Roof Crack');
  await modal.getByTestId('ascent-choose-place').click();
  await modal.getByTestId('location-search').locator('input').fill(boulderName);
  await modal.getByTestId('location-create').click();
  await expect(modal.getByTestId('ascent-place')).toContainText(boulderName);
  await modal.getByTestId('ascent-grade').locator('input:not(.cloned-input)').fill('6C');
  await modal.getByTestId('ascent-save').click();
  await expect(modal).toHaveCount(0);

  const saved = await (await request.get(`${api}/sessions/${session.id}`)).json();
  const climb = saved.ascents[0].climb;
  expect(climb.name).toBe('Roof Crack');
  const boulder: Place = await (await request.get(`${api}/locations/${climb.locationId}`)).json();
  expect(boulder).toMatchObject({ name: boulderName, type: 'boulder', parentId: crag.id });
});

test('explains that a boulder inside a sensitive area stays hidden', async ({ page, request }) => {
  const area = await createPlace(request, unique('E2E nesting area'), 'area');
  const crag = await createPlace(request, unique('E2E nesting crag'), 'crag', area.id);
  const boulder = await createPlace(request, unique('E2E nesting boulder'), 'boulder', crag.id);
  expect((await request.patch(`${api}/locations/${area.id}`, { data: { sensitive: true } })).ok()).toBe(true);

  await page.goto(`/tabs/map/pin/${boulder.id}`);
  await expect(page.getByTestId('pin-path')).toHaveText(`${area.name} › ${crag.name}`);
  await expect(page.getByTestId('inherited')).toHaveText(
    'Inside a sensitive-access area: its exact position is never shown to others.',
  );
});

test('shows the path of each place in the picker', async ({ page, request }) => {
  const crag = await createPlace(request, unique('E2E picker crag'), 'crag');
  const sector = await createPlace(request, unique('E2E picker sector'), 'sector', crag.id);

  await page.goto('/tabs/map');
  await page.getByTestId('pin-place').click();
  await page.getByTestId('location-search').locator('input').fill(sector.name);
  const row = page.getByTestId(`location-${sector.id}`);
  await expect(row.getByTestId('location-path')).toHaveText(crag.name);
  // The place's own icon is really drawn (ion-icon renders it in its shadow DOM).
  await expect(row.locator('ion-icon svg')).toHaveCount(1);
});

test('a training board has no place on the map', async ({ page, request }) => {
  const board = await createPlace(request, unique('E2E board'), 'board');
  await page.goto(`/tabs/map/pin/${board.id}`);
  await expect(page.getByTestId('no-pin')).toHaveText('A training board has no place on the map.');
});

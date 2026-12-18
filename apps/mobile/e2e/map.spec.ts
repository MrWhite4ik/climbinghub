import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';

// The map and the pin editor. Tiles are blank in the e2e build, and every
// request to MapTiler is blocked and counted: these tests never use the key.
// GPS is Playwright's fake geolocation.
const api = 'http://localhost:3100/api';
/**
 * Where the fake GPS puts each test: a random spot within a few kilometres.
 * The tests share one user and one map, and markers on the same spot fold
 * into one, so no two tests may pin the same spot.
 */
function randomSpot() {
  return {
    latitude: 41.7151377 + (Math.random() - 0.5) * 0.1,
    longitude: 44.8270961 + (Math.random() - 0.5) * 0.1,
    accuracy: 5,
  };
}
let spot = randomSpot();

interface Place {
  id: string;
  name: string;
  pin?: { lat: number; lng: number; accuracyM?: number };
  /** Who sees where it is: a property of the place, not of its pin. */
  access?: { visibility: string; sensitive: boolean };
}

async function createPlace(request: APIRequestContext, prefix: string): Promise<Place> {
  const name = `${prefix} ${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  return (await request.post(`${api}/locations`, { data: { name, type: 'crag' } })).json();
}

async function getPlace(request: APIRequestContext, id: string): Promise<Place> {
  return (await request.get(`${api}/locations/${id}`)).json();
}

/** Blocks MapTiler and returns how many requests tried to reach it. */
async function blockMapTiler(page: Page): Promise<() => number> {
  let count = 0;
  await page.route('**/api.maptiler.com/**', (route) => {
    count++;
    return route.abort();
  });
  return () => count;
}

/** Ionic buttons are custom elements: disabled shows as `aria-disabled`, not the `disabled` property. */
async function expectDisabled(button: Locator): Promise<void> {
  await expect(button).toHaveAttribute('aria-disabled', 'true');
}

test.use({ permissions: ['geolocation'] });

test.beforeEach(async ({ context }) => {
  spot = randomSpot();
  await context.setGeolocation(spot);
});

test('places a pin by GPS and shows it on the map', async ({ page, request }) => {
  const mapTilerRequests = await blockMapTiler(page);
  const place = await createPlace(request, 'E2E GPS boulder');

  await page.goto(`/tabs/map/pin/${place.id}`);
  await expect(page.getByTestId('zoom-closer')).toBeVisible();
  await expectDisabled(page.getByTestId('save-pin'));

  await page.getByTestId('use-gps').click();
  await expect(page.getByTestId('gps-status')).toContainText('Measuring');
  await expect(page.getByTestId('pin-accuracy')).toHaveText('GPS position within ± 5.0 m');
  await expect(page.getByTestId('use-gps')).toHaveText(/Measure again/);
  // On a phone, Save stays on screen without scrolling the panel.
  await expect(page.getByTestId('save-pin')).toBeInViewport({ ratio: 1 });

  await page.getByTestId('save-pin').click();
  // Back on the map, close up on the new pin.
  await expect(page).toHaveURL(new RegExp(`/tabs/map\\?show=${place.id}$`));
  await expect(page.getByTestId(`marker-${place.id}`)).toHaveAccessibleName(`${place.name}: open its pin`);

  const saved = await getPlace(request, place.id);
  expect(saved.pin).toMatchObject({ accuracyM: 5 });
  expect(saved.access).toMatchObject({ visibility: 'public', sensitive: false });
  expect(saved.pin!.lat).toBeCloseTo(spot.latitude, 6);
  expect(saved.pin!.lng).toBeCloseTo(spot.longitude, 6);
  expect(mapTilerRequests()).toBe(0);
});

test('a pin moved by hand is saved without the GPS accuracy', async ({ page, request }) => {
  const place = await createPlace(request, 'E2E hand boulder');
  await page.goto(`/tabs/map/pin/${place.id}`);
  await page.getByTestId('use-gps').click();
  // While measuring, the map follows the GPS; pan once it is done.
  await expect(page.getByTestId('use-gps')).toHaveText(/Measure again/);

  // Pan the map with the keyboard: the crosshair now points somewhere else.
  await page.locator('.maplibregl-canvas').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('pin-moved')).toBeVisible();

  await page.getByTestId('save-pin').click();
  await expect(page).toHaveURL(new RegExp(`/tabs/map\\?show=${place.id}$`));
  const saved = await getPlace(request, place.id);
  expect(saved.pin).toBeDefined();
  expect(saved.pin).not.toHaveProperty('accuracyM');
  // Moved away from the GPS spot: either key's pan is enough (MapLibre can
  // merge two quick key presses into one move).
  const movedBy = Math.abs(saved.pin!.lat - spot.latitude) + Math.abs(saved.pin!.lng - spot.longitude);
  expect(movedBy).toBeGreaterThan(1e-6);
});

test('keeps a secret spot private and sensitive, then removes the pin', async ({ page, request }) => {
  const place = await createPlace(request, 'E2E secret boulder');
  await page.goto(`/tabs/map/pin/${place.id}`);
  await page.getByTestId('use-gps').click();
  await expect(page.getByTestId('pin-accuracy')).toBeVisible();
  await page.getByTestId('visibility-private').click();
  await expect(page.getByText('A secret spot: only you see it.')).toBeVisible();
  await page.getByTestId('sensitive').click();
  await page.getByTestId('save-pin').click();
  await expect(page).toHaveURL(new RegExp(`/tabs/map\\?show=${place.id}$`));
  expect((await getPlace(request, place.id)).access).toMatchObject({ visibility: 'private', sensitive: true });

  // Open it from its marker: the editor shows the saved choices.
  await page.getByTestId(`marker-${place.id}`).click();
  await expect(page).toHaveURL(new RegExp(`/tabs/map/pin/${place.id}$`));
  await expect(page.getByTestId('visibility-private')).toHaveClass(/segment-button-checked/);
  await expect(page.getByTestId('sensitive')).toHaveClass(/toggle-checked/);

  await page.getByTestId('remove-pin').click();
  await page.locator('ion-alert button', { hasText: 'Remove pin' }).click();
  await expect(page).toHaveURL(/\/tabs\/map$/);
  await expect(page.getByTestId(`marker-${place.id}`)).toHaveCount(0);
  expect(await getPlace(request, place.id)).not.toHaveProperty('pin');
});

test('picks a place to pin from the map tab', async ({ page, request }) => {
  const place = await createPlace(request, 'E2E picked crag');
  await page.goto('/tabs/map');
  await page.getByTestId('pin-place').click();
  await page.getByTestId('location-search').locator('input').fill(place.name);
  await page.getByTestId(`location-${place.id}`).click();
  await expect(page).toHaveURL(new RegExp(`/tabs/map/pin/${place.id}$`));
  // The picker must be gone, not just covered: the editor has to take taps.
  await expect(page.locator('ion-modal')).toBeHidden();
  await page.getByTestId('use-gps').click({ timeout: 5_000 });
  await expect(page.getByTestId('gps-status')).toContainText('Measuring');
});

test.describe('without location permission', () => {
  test.use({ permissions: [] });

  test('explains that location access is blocked', async ({ page, request }) => {
    const place = await createPlace(request, 'E2E no GPS');
    await page.goto(`/tabs/map/pin/${place.id}`);
    await page.getByTestId('use-gps').click();
    await expect(page.getByRole('alert')).toContainText('Location access is blocked');
    await expectDisabled(page.getByTestId('save-pin'));
  });
});

import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import type { LocationDto } from '@climbinghub/shared';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import type { Model } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { Location } from '../src/logbook/schemas/location.schema.js';
import { clearDatabase, startApp, startDatabase } from './test-app.js';

describe('Pins API (e2e)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication<App>;
  let other: INestApplication<App>; // a second climber

  beforeAll(async () => {
    mongo = await startDatabase();
    app = await startApp('climber-a');
    other = await startApp('climber-b');
  });

  afterAll(async () => {
    await app.close();
    await other.close();
    await mongo.stop();
  });

  beforeEach(async () => {
    await clearDatabase(app);
  });

  const api = (instance = app) => request(instance.getHttpServer());

  async function createLocation(
    name = 'Bas Cuvier',
    type = 'crag',
    instance = app,
  ): Promise<LocationDto> {
    return (
      await api(instance)
        .post('/api/locations')
        .send({ name, type })
        .expect(201)
    ).body as LocationDto;
  }

  async function pin(
    id: string,
    body: object,
    instance = app,
  ): Promise<LocationDto> {
    return (
      await api(instance).put(`/api/locations/${id}/pin`).send(body).expect(200)
    ).body as LocationDto;
  }

  async function getLocation(id: string, instance = app): Promise<LocationDto> {
    return (await api(instance).get(`/api/locations/${id}`).expect(200))
      .body as LocationDto;
  }

  async function pinnedNames(instance = app): Promise<string[]> {
    const res = await api(instance).get('/api/locations/pinned').expect(200);
    return (res.body as LocationDto[]).map((l) => l.name).sort();
  }

  describe('PUT /api/locations/:id/pin', () => {
    it('places a public pin, rounded to 7 decimals', async () => {
      const crag = await createLocation();
      const placed = await pin(crag.id, {
        lat: 48.446512345678,
        lng: 2.636498765432,
        accuracyM: 4.2,
      });
      expect(placed).toMatchObject({
        id: crag.id,
        name: 'Bas Cuvier',
        pin: { lat: 48.4465123, lng: 2.6364988, accuracyM: 4.2 },
        access: { visibility: 'public', sensitive: false },
      });
      expect(Date.parse(placed.pin!.placedAt)).not.toBeNaN();
    });

    it('stores GeoJSON as [longitude, latitude]', async () => {
      const crag = await createLocation();
      await pin(crag.id, { lat: 41.7, lng: 44.8 });
      const locations = app.get<Model<Location>>(getModelToken(Location.name));
      const raw = await locations.collection.findOne({ name: 'Bas Cuvier' });
      expect(raw?.pin.point).toEqual({
        type: 'Point',
        coordinates: [44.8, 41.7],
      });
    });

    it('moves a pin, keeps its privacy choices and replaces its accuracy', async () => {
      const crag = await createLocation();
      await pin(crag.id, {
        lat: 48.4,
        lng: 2.6,
        accuracyM: 8,
        visibility: 'private',
        sensitive: true,
      });
      const moved = await pin(crag.id, { lat: 48.5, lng: 2.7 });
      expect(moved.pin).toMatchObject({ lat: 48.5, lng: 2.7 });
      expect(moved.access).toMatchObject({
        visibility: 'private',
        sensitive: true,
      });
      expect(moved.pin).not.toHaveProperty('accuracyM');
    });

    it('rejects coordinates outside the globe', async () => {
      const crag = await createLocation();
      const res = await api()
        .put(`/api/locations/${crag.id}/pin`)
        .send({ lat: 91, lng: 2 })
        .expect(400);
      expect(res.body.message).toEqual([
        'lat: Latitude must be between -90 and 90.',
      ]);
    });

    it('is a 404 for an unknown or malformed location id', async () => {
      await api()
        .put('/api/locations/64b7f0c2a1b2c3d4e5f60718/pin')
        .send({ lat: 1, lng: 1 })
        .expect(404);
      await api()
        .put('/api/locations/not-an-id/pin')
        .send({ lat: 1, lng: 1 })
        .expect(404);
    });

    it("refuses to move another climber's pin", async () => {
      const crag = await createLocation();
      await pin(crag.id, { lat: 48.4, lng: 2.6 });
      const res = await api(other)
        .put(`/api/locations/${crag.id}/pin`)
        .send({ lat: 0, lng: 0 })
        .expect(403);
      expect(res.body.message).toEqual([
        'pin: Only the climber who added this location can place its pin for now.',
      ]);
      expect((await getLocation(crag.id)).pin).toMatchObject({ lat: 48.4 });
    });

    it('refuses a pin on a training board', async () => {
      const board = await createLocation('Kilter Board', 'board');
      const res = await api()
        .put(`/api/locations/${board.id}/pin`)
        .send({ lat: 1, lng: 1 })
        .expect(400);
      expect(res.body.message).toEqual([
        'pin: A training board has no place on the map.',
      ]);
    });
  });

  describe('GET /api/locations/:id', () => {
    it('shows a public pin to everyone', async () => {
      const crag = await createLocation();
      await pin(crag.id, { lat: 48.4, lng: 2.6 });
      expect((await getLocation(crag.id, other)).pin).toMatchObject({
        lat: 48.4,
        lng: 2.6,
      });
    });

    it('hides private and sensitive pins from other climbers, but not the place itself', async () => {
      const secret = await createLocation('Secret spot');
      const sensitive = await createLocation('Nesting cliff');
      await pin(secret.id, { lat: 48.4, lng: 2.6, visibility: 'private' });
      await pin(sensitive.id, { lat: 48.5, lng: 2.7, sensitive: true });

      for (const id of [secret.id, sensitive.id]) {
        const seen = await getLocation(id, other);
        expect(seen.id).toBe(id);
        expect(seen).not.toHaveProperty('pin');
        expect((await getLocation(id)).pin).toBeDefined();
      }
    });

    it('is a 404 for an unknown location', async () => {
      await api().get('/api/locations/64b7f0c2a1b2c3d4e5f60718').expect(404);
    });
  });

  describe('GET /api/locations/pinned', () => {
    it('lists only the pins the viewer may see', async () => {
      const ids = {
        open: (await createLocation('Open crag')).id,
        secret: (await createLocation('Secret spot')).id,
        sensitive: (await createLocation('Nesting cliff')).id,
        theirs: (await createLocation('B private', 'crag', other)).id,
      };
      await createLocation('Not pinned');
      await pin(ids.open, { lat: 48.4, lng: 2.6 });
      await pin(ids.secret, { lat: 48.4, lng: 2.6, visibility: 'private' });
      await pin(ids.sensitive, { lat: 48.4, lng: 2.6, sensitive: true });
      await pin(
        ids.theirs,
        { lat: 48.4, lng: 2.6, visibility: 'private' },
        other,
      );

      expect(await pinnedNames(app)).toEqual([
        'Nesting cliff',
        'Open crag',
        'Secret spot',
      ]);
      expect(await pinnedNames(other)).toEqual(['B private', 'Open crag']);
    });

    it('sends each location with its pin', async () => {
      const crag = await createLocation();
      await pin(crag.id, { lat: 48.4, lng: 2.6 });
      const res = await api().get('/api/locations/pinned').expect(200);
      expect(res.body).toEqual([
        expect.objectContaining({
          id: crag.id,
          pin: expect.objectContaining({ lat: 48.4 }),
        }),
      ]);
    });
  });

  describe('DELETE /api/locations/:id/pin', () => {
    it('removes the pin and keeps the location', async () => {
      const crag = await createLocation();
      await pin(crag.id, { lat: 48.4, lng: 2.6 });
      await api().delete(`/api/locations/${crag.id}/pin`).expect(204);
      expect(await getLocation(crag.id)).not.toHaveProperty('pin');
      expect(await pinnedNames()).toEqual([]);
    });

    it('is fine when there is no pin', async () => {
      const crag = await createLocation();
      await api().delete(`/api/locations/${crag.id}/pin`).expect(204);
    });

    it("refuses to remove another climber's pin", async () => {
      const crag = await createLocation();
      await pin(crag.id, { lat: 48.4, lng: 2.6 });
      await api(other).delete(`/api/locations/${crag.id}/pin`).expect(403);
      expect((await getLocation(crag.id)).pin).toBeDefined();
    });
  });

  it('never puts coordinates into search results', async () => {
    const crag = await createLocation();
    await pin(crag.id, { lat: 48.4, lng: 2.6 });
    const res = await api().get('/api/locations?q=cuvier').expect(200);
    expect(res.body).toEqual([
      expect.objectContaining({ id: crag.id, name: 'Bas Cuvier', path: [] }),
    ]);
    expect(res.body[0]).not.toHaveProperty('pin');
  });
});

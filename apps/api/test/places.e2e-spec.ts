import type { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import type { AscentDto, LocationDto, SessionDto } from '@climbinghub/shared';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import type { Model } from 'mongoose';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PlacesService } from '../src/logbook/places/places.service.js';
import { Location } from '../src/logbook/schemas/location.schema.js';
import { clearDatabase, startApp, startDatabase } from './test-app.js';

describe('Places API (e2e)', () => {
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

  async function place(
    name: string,
    type: string,
    parent?: LocationDto,
    instance = app,
  ): Promise<LocationDto> {
    const body = { name, type, ...(parent && { parentId: parent.id }) };
    return (await api(instance).post('/api/locations').send(body).expect(201))
      .body as LocationDto;
  }

  async function refused(body: object): Promise<string[]> {
    const res = await api().post('/api/locations').send(body).expect(400);
    return res.body.message as string[];
  }

  /** Imereti › Chiatura › Sector A › Big Roof */
  async function tree() {
    const area = await place('Imereti', 'area');
    const crag = await place('Chiatura', 'crag', area);
    const sector = await place('Sector A', 'sector', crag);
    const boulder = await place('Big Roof', 'boulder', sector);
    return { area, crag, sector, boulder };
  }

  const ref = (l: LocationDto) => ({ id: l.id, name: l.name, type: l.type });

  describe('nesting', () => {
    it('nests a boulder in a sector in a crag in an area, with its path', async () => {
      const { area, crag, sector, boulder } = await tree();
      expect(boulder).toMatchObject({
        name: 'Big Roof',
        type: 'boulder',
        parentId: sector.id,
        path: [ref(area), ref(crag), ref(sector)],
        access: {
          visibility: 'public',
          sensitive: false,
          effective: { visibility: 'public', sensitive: false },
        },
      });
      expect(area.path).toEqual([]);
      expect(area).not.toHaveProperty('parentId');
    });

    it('puts a boulder straight into a crag: the sector is optional', async () => {
      const crag = await place('Chiatura', 'crag');
      expect((await place('Lone Rock', 'boulder', crag)).path).toEqual([
        ref(crag),
      ]);
    });

    it('refuses a missing or wrong parent, with the rule', async () => {
      const area = await place('Imereti', 'area');
      const crag = await place('Chiatura', 'crag', area);
      expect(await refused({ name: 'Rock', type: 'boulder' })).toEqual([
        'parentId: A boulder belongs to a crag or a sector.',
      ]);
      expect(
        await refused({ name: 'S', type: 'sector', parentId: area.id }),
      ).toEqual(['parentId: A sector belongs to a crag.']);
      expect(
        await refused({ name: 'G', type: 'gym', parentId: crag.id }),
      ).toEqual(['parentId: A gym stands on its own.']);
    });

    it('refuses an unknown parent', async () => {
      expect(
        await refused({
          name: 'Rock',
          type: 'boulder',
          parentId: '64b7f0c2a1b2c3d4e5f60718',
        }),
      ).toEqual(['parentId: Unknown place.']);
      expect(
        await refused({ name: 'Rock', type: 'boulder', parentId: 'nope' }),
      ).toEqual(['parentId: Unknown place.']);
    });

    it('stops at 6 levels', async () => {
      let parent = await place('Level 1', 'area');
      for (let level = 2; level <= 6; level++) {
        parent = await place(`Level ${level}`, 'area', parent);
      }
      expect(
        await refused({ name: 'Level 7', type: 'area', parentId: parent.id }),
      ).toEqual(['parentId: Places can be nested at most 6 levels deep.']);
    });

    it('keeps names unique among siblings, ignoring case and spaces', async () => {
      const crag = await place('Chiatura', 'crag');
      const otherCrag = await place('Tsutskhvati', 'crag');
      await place('Big  Roof', 'boulder', crag);
      expect(
        await refused({
          name: ' big roof',
          type: 'boulder',
          parentId: crag.id,
        }),
      ).toEqual(['name: There is already a place called “big roof” here.']);
      await place('Big Roof', 'boulder', otherCrag);
      await place('Chiatura', 'crag'); // two top-level places may share a name
    });
  });

  describe('reading the tree', () => {
    it('lists a place’s children by name, each with its path', async () => {
      const crag = await place('Chiatura', 'crag');
      await place('Zebra', 'boulder', crag);
      await place('Sector A', 'sector', crag);
      await place('Arete', 'wall', crag);
      const res = await api()
        .get(`/api/locations/${crag.id}/children`)
        .expect(200);
      const children = res.body as LocationDto[];
      expect(children.map((c) => c.name)).toEqual([
        'Arete',
        'Sector A',
        'Zebra',
      ]);
      expect(children[0]!.path).toEqual([ref(crag)]);
      await api()
        .get('/api/locations/64b7f0c2a1b2c3d4e5f60718/children')
        .expect(404);
    });

    it('searches inside a place, for the boulder field of the climb form', async () => {
      const { crag, sector, boulder } = await tree();
      const lone = await place('Lone Roof', 'boulder', crag);
      const elsewhere = await place(
        'Other Roof',
        'boulder',
        await place('Tsutskhvati', 'crag'),
      );
      const found = async (query: string) =>
        (
          (
            await api()
              .get(`/api/locations?within=${crag.id}${query}`)
              .expect(200)
          ).body as LocationDto[]
        ).map((l) => l.name);
      expect(await found('&q=roof')).toEqual([boulder.name, lone.name]);
      expect(await found('')).toEqual([boulder.name, lone.name, sector.name]);
      expect(await found('&q=chiatura')).toEqual([]); // the place itself is not inside itself
      expect(elsewhere.name).toBe('Other Roof');
      expect(
        (await api().get('/api/locations?within=nope&q=roof').expect(200)).body,
      ).toEqual([]);
    });

    it('shows the path in search results, so equal names can be told apart', async () => {
      const { crag, sector } = await tree();
      const res = await api().get('/api/locations?q=roof').expect(200);
      expect(res.body).toEqual([
        expect.objectContaining({
          name: 'Big Roof',
          path: [expect.anything(), ref(crag), ref(sector)],
        }),
      ]);
    });
  });

  describe('sessions and climbs', () => {
    async function session(location: LocationDto): Promise<SessionDto> {
      const body = {
        date: '2026-12-06',
        timeZone: 'Asia/Tbilisi',
        locationId: location.id,
      };
      return (await api().post('/api/sessions').send(body).expect(201))
        .body as SessionDto;
    }

    function addAscent(sessionId: string, body: object) {
      return api().post(`/api/sessions/${sessionId}/ascents`).send(body);
    }

    const problem = { name: 'Roof Crack', discipline: 'boulder', grade: '6C' };

    it('holds sessions at areas, crags and sectors, never at a single boulder', async () => {
      const { area, crag, sector, boulder } = await tree();
      for (const venue of [area, crag, sector]) await session(venue);
      const res = await api()
        .post('/api/sessions')
        .send({
          date: '2026-12-06',
          timeZone: 'Asia/Tbilisi',
          locationId: boulder.id,
        })
        .expect(400);
      expect(res.body.message).toEqual([
        'locationId: A session takes place at an area, crag, sector, gym or board, not at a single boulder or wall.',
      ]);
      const day = await session(crag);
      await api()
        .patch(`/api/sessions/${day.id}`)
        .send({ locationId: boulder.id })
        .expect(400);
    });

    it('logs a new climb on a boulder inside the session’s crag', async () => {
      const { crag, boulder } = await tree();
      const day = await session(crag);
      const ascent = (
        await addAscent(day.id, {
          newClimb: { ...problem, locationId: boulder.id },
          style: 'flash',
        }).expect(201)
      ).body as AscentDto;
      expect(ascent.climb).toMatchObject({
        locationId: boulder.id,
        name: 'Roof Crack',
        setting: 'outdoor',
      });
    });

    it('refuses a climb place outside the session’s place', async () => {
      const { crag } = await tree();
      const otherCrag = await place('Tsutskhvati', 'crag');
      const elsewhere = await place('Far Rock', 'boulder', otherCrag);
      const day = await session(crag);
      const res = await addAscent(day.id, {
        newClimb: { ...problem, locationId: elsewhere.id },
        style: 'flash',
      }).expect(400);
      expect(res.body.message).toEqual([
        'newClimb.locationId: That place is not inside this session’s place.',
      ]);
      await addAscent(day.id, {
        newClimb: { ...problem, locationId: '64b7f0c2a1b2c3d4e5f60718' },
        style: 'flash',
      }).expect(400);
    });

    it('logs an existing boulder problem from a session at its crag or area, not elsewhere', async () => {
      const { area, crag, boulder } = await tree();
      const first = await session(crag);
      const created = (
        await addAscent(first.id, {
          newClimb: { ...problem, locationId: boulder.id },
          style: 'attempt',
        }).expect(201)
      ).body as AscentDto;
      const climbId = created.climb.id;

      await addAscent((await session(area)).id, {
        climbId,
        style: 'redpoint',
        attempts: 3,
      }).expect(201);
      const res = await addAscent(
        (await session(await place('Tsutskhvati', 'crag'))).id,
        { climbId, style: 'redpoint', attempts: 3 },
      ).expect(400);
      expect(res.body.message).toEqual([
        'climbId: That climb is at another location.',
      ]);
    });

    it('finds climbs on a crag’s boulders when searching the crag', async () => {
      const { crag, sector, boulder } = await tree();
      const day = await session(crag);
      await addAscent(day.id, {
        newClimb: { ...problem, locationId: boulder.id },
        style: 'flash',
      }).expect(201);
      await addAscent(day.id, {
        newClimb: { name: 'Crag Classic', discipline: 'boulder', grade: '6A' },
        style: 'flash',
      }).expect(201);

      const names = async (id: string) =>
        (
          (await api().get(`/api/locations/${id}/climbs`).expect(200)).body as {
            name: string;
          }[]
        )
          .map((c) => c.name)
          .sort();
      expect(await names(crag.id)).toEqual(['Crag Classic', 'Roof Crack']);
      expect(await names(sector.id)).toEqual(['Roof Crack']);
      expect(await names(boulder.id)).toEqual(['Roof Crack']);
    });
  });

  describe('visibility of places', () => {
    const pin = { lat: 42.29, lng: 43.28, accuracyM: 5 };

    async function setPin(location: LocationDto) {
      await api()
        .put(`/api/locations/${location.id}/pin`)
        .send(pin)
        .expect(200);
    }

    async function seenBy(
      instance: INestApplication<App>,
      id: string,
    ): Promise<LocationDto> {
      return (await api(instance).get(`/api/locations/${id}`).expect(200))
        .body as LocationDto;
    }

    function setAccess(location: LocationDto, body: object, instance = app) {
      return api(instance).patch(`/api/locations/${location.id}`).send(body);
    }

    it('hides every boulder in a sensitive area, and shows them again once it is not', async () => {
      const { area, boulder } = await tree();
      await setPin(boulder);
      expect((await seenBy(other, boulder.id)).pin).toBeDefined();

      const changed = (await setAccess(area, { sensitive: true }).expect(200))
        .body as LocationDto;
      expect(changed.access).toMatchObject({
        sensitive: true,
        effective: { sensitive: true },
      });

      const hidden = await seenBy(other, boulder.id);
      expect(hidden).not.toHaveProperty('pin');
      expect(hidden.access).toMatchObject({
        sensitive: false,
        effective: { sensitive: true },
      });
      const pinned = (await api(other).get('/api/locations/pinned').expect(200))
        .body as LocationDto[];
      expect(pinned).toEqual([]);
      expect((await seenBy(app, boulder.id)).pin).toBeDefined(); // the climber who pinned it

      await setAccess(area, { sensitive: false }).expect(200);
      expect((await seenBy(other, boulder.id)).pin).toBeDefined();
    });

    it('gives a new place inside a private crag the crag’s privacy', async () => {
      const crag = await place('Secret crag', 'crag');
      await setAccess(crag, { visibility: 'private' }).expect(200);
      const boulder = await place('Hidden Rock', 'boulder', crag);
      expect(boulder.access).toEqual({
        visibility: 'public',
        sensitive: false,
        effective: { visibility: 'private', sensitive: false },
      });
      await setPin(boulder);
      expect(await seenBy(other, boulder.id)).not.toHaveProperty('pin');
    });

    it('sets a place’s visibility through its pin too, for the pin editor', async () => {
      const crag = await place('Chiatura', 'crag');
      await api()
        .put(`/api/locations/${crag.id}/pin`)
        .send({ ...pin, visibility: 'crew', sensitive: true })
        .expect(200);
      expect((await seenBy(app, crag.id)).access).toMatchObject({
        visibility: 'crew',
        sensitive: true,
      });
    });

    it('lets only the climber who added a place change who sees it', async () => {
      const crag = await place('Chiatura', 'crag');
      const res = await setAccess(
        crag,
        { visibility: 'private' },
        other,
      ).expect(403);
      expect(res.body.message).toEqual([
        'access: Only the climber who added this place can change who sees it, for now.',
      ]);
      await setAccess(crag, {}).expect(400);
      await api()
        .patch('/api/locations/64b7f0c2a1b2c3d4e5f60718')
        .send({ sensitive: true })
        .expect(404);
    });
  });

  describe('migration of places saved before the hierarchy', () => {
    it('moves visibility from old pins to their place, fills the new fields, and is safe to run again', async () => {
      const locations = app.get<Model<Location>>(getModelToken(Location.name));
      await locations.collection.insertMany([
        {
          name: 'Old  Crag',
          type: 'crag',
          createdBy: 'climber-a',
          pin: {
            point: { type: 'Point', coordinates: [44.8, 41.7] },
            accuracyM: 5,
            visibility: 'private',
            sensitive: true,
            placedAt: new Date('2026-12-16T10:00:00Z'),
          },
        },
        { name: 'Kilter Board', type: 'board', createdBy: 'climber-a' },
      ]);

      const places = app.get(PlacesService);
      expect(await places.migrate()).toBe(2);
      expect(await places.migrate()).toBe(0);

      const crag = await locations.collection.findOne({ name: 'Old  Crag' });
      expect(crag).toMatchObject({
        nameKey: 'old crag',
        ancestors: [],
        visibility: 'private',
        sensitive: true,
        effectiveVisibility: 'private',
        effectiveSensitive: true,
        pin: { point: { coordinates: [44.8, 41.7] }, accuracyM: 5 },
      });
      expect(crag!.pin).not.toHaveProperty('visibility');
      expect(crag!.pin).not.toHaveProperty('sensitive');
      expect(
        await locations.collection.findOne({ name: 'Kilter Board' }),
      ).toMatchObject({
        visibility: 'public',
        sensitive: false,
        effectiveVisibility: 'public',
        effectiveSensitive: false,
        ancestors: [],
      });
    });
  });
});

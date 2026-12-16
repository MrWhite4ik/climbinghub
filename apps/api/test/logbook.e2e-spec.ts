import type { INestApplication } from '@nestjs/common';
import {
  parseGrade,
  type AscentDto,
  type HeatmapDto,
  type LocationDto,
  type SessionDto,
  type SessionListItemDto,
} from '@climbinghub/shared';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { clearDatabase, startApp, startDatabase } from './test-app.js';

describe('Logbook API (e2e)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication<App>;
  let other: INestApplication<App>; // a second climber, for privacy and voting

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
  ): Promise<LocationDto> {
    return (await api().post('/api/locations').send({ name, type }).expect(201))
      .body as LocationDto;
  }

  async function createSession(
    locationId: string,
    date = '2026-12-06',
    instance = app,
  ): Promise<SessionDto> {
    const body = { date, timeZone: 'Europe/Paris', locationId };
    return (await api(instance).post('/api/sessions').send(body).expect(201))
      .body as SessionDto;
  }

  async function addAscent(
    sessionId: string,
    body: object,
    instance = app,
  ): Promise<AscentDto> {
    return (
      await api(instance)
        .post(`/api/sessions/${sessionId}/ascents`)
        .send(body)
        .expect(201)
    ).body as AscentDto;
  }

  describe('locations', () => {
    it('creates and searches locations, ignoring case', async () => {
      await createLocation('Bas Cuvier');
      await createLocation('Cuvier Rempart');
      await createLocation('City Boulder Gym', 'gym');

      const found = (await api().get('/api/locations?q=cuvier').expect(200))
        .body as LocationDto[];
      expect(found.map((location) => location.name)).toEqual([
        'Bas Cuvier',
        'Cuvier Rempart',
      ]);
    });

    it('treats search text literally', async () => {
      await createLocation('Bas Cuvier');
      expect((await api().get('/api/locations?q=.*').expect(200)).body).toEqual(
        [],
      );
    });

    it('rejects an invalid location with the field and reason', async () => {
      const response = await api()
        .post('/api/locations')
        .send({ name: '', type: 'beach' })
        .expect(400);
      expect(response.body.message).toEqual([
        'name: Enter a name.',
        expect.stringMatching(/^type: /),
      ]);
    });
  });

  describe('sessions and ascents', () => {
    it('logs a session with new climbs and returns it with a summary', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);

      const first = await addAscent(session.id, {
        newClimb: { name: 'La Marie-Rose', discipline: 'boulder', grade: '6a' },
        style: 'flash',
        suggestedGrade: '6a+',
        rating: 5,
      });
      expect(first).toMatchObject({
        style: 'flash',
        attempts: 1,
        rating: 5,
        suggestedGrade: { label: '6A+', system: 'font', difficulty: 60 },
        climb: {
          name: 'La Marie-Rose',
          discipline: 'boulder',
          setting: 'outdoor',
          grade: { label: '6A', system: 'font', difficulty: 50 },
          consensus: { source: 'original', voteCount: 1, difficulty: 50 },
        },
      });

      await addAscent(session.id, {
        newClimb: { name: 'Big Boss', discipline: 'boulder', grade: 'V10' },
        style: 'attempt',
        attempts: 6,
      });

      const full = (await api().get(`/api/sessions/${session.id}`).expect(200))
        .body as SessionDto;
      // Sessions carry the place itself; its path and access are on /locations.
      expect(full.location).toEqual({
        id: location.id,
        name: location.name,
        type: location.type,
      });
      expect(full.ascents.map((ascent) => ascent.climb.name)).toEqual([
        'La Marie-Rose',
        'Big Boss',
      ]);
      expect(full.summary).toEqual({
        ascentCount: 2,
        sendCount: 1,
        hardestSend: { boulder: 50 },
      });
    });

    it('reuses a climb with the same name at the same location', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);

      const first = await addAscent(session.id, {
        newClimb: { name: 'La Marie-Rose', discipline: 'boulder', grade: '6A' },
        style: 'attempt',
      });
      const again = await addAscent(session.id, {
        newClimb: {
          name: '  la marie-ROSE ',
          discipline: 'boulder',
          grade: '7A',
        },
        style: 'redpoint',
        attempts: 2,
      });

      expect(again.climb.id).toBe(first.climb.id);
      expect(again.climb.grade.label).toBe('6A'); // keeps its original grade

      const climbs = (
        await api()
          .get(`/api/locations/${location.id}/climbs?q=marie`)
          .expect(200)
      ).body;
      expect(climbs).toHaveLength(1);
    });

    it('logs an existing climb by id', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      const { climb } = await addAscent(session.id, {
        newClimb: { name: 'Biographie', discipline: 'sport', grade: '9a+' },
        style: 'attempt',
      });

      const ascent = await addAscent(session.id, {
        climbId: climb.id,
        style: 'redpoint',
        suggestedGrade: '5.15a',
      });
      expect(ascent.suggestedGrade).toEqual({
        label: '5.15a',
        system: 'yds',
        difficulty: 250,
      });
    });

    it('marks climbs at a gym as indoor', async () => {
      const gym = await createLocation('City Boulder Gym', 'gym');
      const session = await createSession(gym.id);
      const ascent = await addAscent(session.id, {
        newClimb: { name: 'Blue 12', discipline: 'boulder', grade: '6B' },
        style: 'flash',
      });
      expect(ascent.climb.setting).toBe('indoor');
    });

    it('rejects ascents that break the logbook rules', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      const post = (body: object) =>
        api().post(`/api/sessions/${session.id}/ascents`).send(body);

      expect(
        (await post({ climbId: 'x', style: 'flash', attempts: 4 }).expect(400))
          .body.message,
      ).toEqual(['attempts: A flash or onsight is done in one attempt.']);
      expect(
        (
          await post({
            newClimb: { name: 'X', discipline: 'sport', grade: 'V5' },
            style: 'redpoint',
          }).expect(400)
        ).body.message,
      ).toEqual(['newClimb.grade: Not a route grade we know.']);
      expect(
        (
          await post({
            climbId: '0123456789abcdef01234567',
            style: 'repeat',
          }).expect(400)
        ).body.message,
      ).toEqual(['climbId: Unknown climb.']);
    });

    it('checks a suggested grade against an existing climb’s discipline', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      const { climb } = await addAscent(session.id, {
        newClimb: { name: 'Big Boss', discipline: 'boulder', grade: '7C+' },
        style: 'attempt',
      });

      const response = await api()
        .post(`/api/sessions/${session.id}/ascents`)
        .send({
          climbId: climb.id,
          style: 'redpoint',
          suggestedGrade: '7c+/8a+',
        })
        .expect(400);
      expect(response.body.message).toEqual([
        'suggestedGrade: A slash grade needs two neighbouring grades.',
      ]);
    });

    it('refuses a climb from another location', async () => {
      const here = await createLocation('Bas Cuvier');
      const there = await createLocation('Elephant');
      const sessionThere = await createSession(there.id);
      const { climb } = await addAscent(sessionThere.id, {
        newClimb: { name: 'Elephant Dalle', discipline: 'boulder', grade: '5' },
        style: 'flash',
      });
      const sessionHere = await createSession(here.id);

      const response = await api()
        .post(`/api/sessions/${sessionHere.id}/ascents`)
        .send({ climbId: climb.id, style: 'repeat' })
        .expect(400);
      expect(response.body.message).toEqual([
        'climbId: That climb is at another location.',
      ]);
    });

    it('rejects a session at an unknown location or on an impossible date', async () => {
      const location = await createLocation();
      await api()
        .post('/api/sessions')
        .send({
          date: '2026-12-06',
          timeZone: 'Europe/Paris',
          locationId: '0123456789abcdef01234567',
        })
        .expect(400);
      await api()
        .post('/api/sessions')
        .send({
          date: '2026-02-30',
          timeZone: 'Europe/Paris',
          locationId: location.id,
        })
        .expect(400);
    });

    it('deletes an ascent, and a session together with its ascents', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      const keep = await addAscent(session.id, {
        newClimb: { name: 'A', discipline: 'boulder', grade: '6A' },
        style: 'flash',
      });
      const remove = await addAscent(session.id, {
        newClimb: { name: 'B', discipline: 'boulder', grade: '6B' },
        style: 'flash',
      });

      await api().delete(`/api/ascents/${remove.id}`).expect(204);
      const after = (await api().get(`/api/sessions/${session.id}`).expect(200))
        .body as SessionDto;
      expect(after.ascents.map((ascent) => ascent.id)).toEqual([keep.id]);

      await api().delete(`/api/sessions/${session.id}`).expect(204);
      await api().get(`/api/sessions/${session.id}`).expect(404);
      await api().delete(`/api/ascents/${keep.id}`).expect(404); // went with its session
    });

    it('answers 404 for ids that are malformed or do not exist', async () => {
      await api().get('/api/sessions/not-an-id').expect(404);
      await api().get('/api/sessions/0123456789abcdef01234567').expect(404);
      await api()
        .get('/api/locations/0123456789abcdef01234567/climbs')
        .expect(404);
    });
  });

  describe('editing', () => {
    it('edits a session and clears optional fields with null', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      await api()
        .patch(`/api/sessions/${session.id}`)
        .send({ notes: 'Wet', durationMinutes: 90 })
        .expect(200);

      const edited = (
        await api()
          .patch(`/api/sessions/${session.id}`)
          .send({ date: '2026-12-07', notes: null })
          .expect(200)
      ).body as SessionDto;
      expect(edited).toMatchObject({ date: '2026-12-07', durationMinutes: 90 });
      expect(edited).not.toHaveProperty('notes');
    });

    it('moves a session to another location only while it has no climbs', async () => {
      const here = await createLocation('Bas Cuvier');
      const there = await createLocation('Elephant');
      const session = await createSession(here.id);

      const moved = (
        await api()
          .patch(`/api/sessions/${session.id}`)
          .send({ locationId: there.id })
          .expect(200)
      ).body as SessionDto;
      expect(moved.location.name).toBe('Elephant');

      await addAscent(session.id, {
        newClimb: { name: 'A', discipline: 'boulder', grade: '6A' },
        style: 'flash',
      });
      const response = await api()
        .patch(`/api/sessions/${session.id}`)
        .send({ locationId: here.id })
        .expect(400);
      expect(response.body.message).toEqual([
        'locationId: Climbs are tied to their location; move or delete them first.',
      ]);
    });

    it('edits an ascent and checks the result against the rules', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      const ascent = await addAscent(session.id, {
        newClimb: { name: 'Big Boss', discipline: 'boulder', grade: '7C' },
        style: 'attempt',
        attempts: 4,
      });

      const sent = (
        await api()
          .patch(`/api/ascents/${ascent.id}`)
          .send({
            style: 'redpoint',
            attempts: 5,
            suggestedGrade: '7c+',
            rating: 4,
          })
          .expect(200)
      ).body as AscentDto;
      expect(sent).toMatchObject({
        style: 'redpoint',
        attempts: 5,
        rating: 4,
        suggestedGrade: { label: '7C+' },
      });

      // Back to an attempt while a suggestion is still there: not allowed...
      const refused = await api()
        .patch(`/api/ascents/${ascent.id}`)
        .send({ style: 'attempt' })
        .expect(400);
      expect(refused.body.message).toEqual([
        'suggestedGrade: Only a send can suggest a grade.',
      ]);
      // ...unless the suggestion is cleared at the same time.
      const back = (
        await api()
          .patch(`/api/ascents/${ascent.id}`)
          .send({ style: 'attempt', suggestedGrade: null, rating: null })
          .expect(200)
      ).body as AscentDto;
      expect(back).not.toHaveProperty('suggestedGrade');
      expect(back).not.toHaveProperty('rating');

      const flash = await api()
        .patch(`/api/ascents/${ascent.id}`)
        .send({ style: 'flash' })
        .expect(400);
      expect(flash.body.message).toEqual([
        'attempts: A flash or onsight is done in one attempt.',
      ]);
    });

    it('edits only your own sessions and ascents', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);
      const ascent = await addAscent(session.id, {
        newClimb: { name: 'A', discipline: 'boulder', grade: '6A' },
        style: 'flash',
      });

      await api(other)
        .patch(`/api/sessions/${session.id}`)
        .send({ notes: 'mine now' })
        .expect(404);
      await api(other)
        .patch(`/api/ascents/${ascent.id}`)
        .send({ notes: 'mine now' })
        .expect(404);
    });
  });

  describe('listing', () => {
    it('lists sessions newest first, within a date range, without ascents', async () => {
      const location = await createLocation();
      for (const date of ['2026-11-01', '2026-12-06', '2026-12-08'])
        await createSession(location.id, date);

      const all = (await api().get('/api/sessions').expect(200))
        .body as SessionListItemDto[];
      expect(all.map((session) => session.date)).toEqual([
        '2026-12-08',
        '2026-12-06',
        '2026-11-01',
      ]);
      expect(all[0]).not.toHaveProperty('ascents');
      expect(all[0]?.summary).toEqual({
        ascentCount: 0,
        sendCount: 0,
        hardestSend: {},
      });

      const december = (
        await api()
          .get('/api/sessions?from=2026-12-01&to=2026-12-07')
          .expect(200)
      ).body;
      expect(
        december.map((session: SessionListItemDto) => session.date),
      ).toEqual(['2026-12-06']);

      await api()
        .get('/api/sessions?from=2026-12-07&to=2026-12-01')
        .expect(400);
    });

    it('returns every session of one day with its ascents', async () => {
      const crag = await createLocation('Bas Cuvier');
      const gym = await createLocation('City Boulder Gym', 'gym');
      const morning = await createSession(crag.id, '2026-12-06');
      await createSession(gym.id, '2026-12-06');
      await createSession(gym.id, '2026-12-07');
      await addAscent(morning.id, {
        newClimb: { name: 'A', discipline: 'boulder', grade: '7C' },
        style: 'redpoint',
      });

      const day = (await api().get('/api/days/2026-12-06').expect(200))
        .body as SessionDto[];
      expect(day.map((session) => session.location.name)).toEqual([
        'Bas Cuvier',
        'City Boulder Gym',
      ]);
      expect(day[0]?.ascents).toHaveLength(1);

      await api().get('/api/days/2026-13-01').expect(400);
    });
  });

  describe('heatmap', () => {
    const difficulty = (grade: string, family: 'boulder' | 'route') => {
      const parsed = parseGrade(grade, family);
      if (!parsed.ok) throw new Error(`Bad test grade ${grade}`);
      return parsed.grade.difficulty;
    };

    it('returns one entry per climbing day with totals', async () => {
      const crag = await createLocation('Bas Cuvier');
      const gym = await createLocation('City Boulder Gym', 'gym');
      const morning = await createSession(crag.id, '2026-12-06');
      const evening = await createSession(gym.id, '2026-12-06');
      const later = await createSession(gym.id, '2026-12-10');
      await createSession(crag.id, '2026-12-08'); // no climbs: not a climbing day
      await addAscent(morning.id, {
        newClimb: { name: 'A', discipline: 'boulder', grade: '7A' },
        style: 'flash',
      });
      await addAscent(evening.id, {
        newClimb: { name: 'B', discipline: 'boulder', grade: '7C' },
        style: 'redpoint',
        attempts: 4,
      });
      await addAscent(evening.id, {
        newClimb: { name: 'C', discipline: 'sport', grade: '7a' },
        style: 'attempt',
      });
      await addAscent(later.id, {
        newClimb: { name: 'D', discipline: 'sport', grade: '6b' },
        style: 'onsight',
      });

      const heatmap = (
        await api()
          .get('/api/heatmap?from=2026-12-01&to=2026-12-31')
          .expect(200)
      ).body as HeatmapDto;
      expect(heatmap).toEqual({
        from: '2026-12-01',
        to: '2026-12-31',
        days: [
          {
            date: '2026-12-06',
            sessionCount: 2,
            ascentCount: 3,
            sendCount: 2,
            hardestSend: { boulder: difficulty('7C', 'boulder') },
          },
          {
            date: '2026-12-10',
            sessionCount: 1,
            ascentCount: 1,
            sendCount: 1,
            hardestSend: { route: difficulty('6b', 'route') },
          },
        ],
        totals: {
          climbingDays: 2,
          ascentCount: 4,
          sendCount: 3,
          busiestDay: 3,
        },
      });
    });

    it('only covers the asked dates, both included', async () => {
      const crag = await createLocation();
      for (const date of [
        '2026-11-30',
        '2026-12-01',
        '2026-12-07',
        '2026-12-08',
      ]) {
        const session = await createSession(crag.id, date);
        await addAscent(session.id, {
          newClimb: { name: `On ${date}`, discipline: 'boulder', grade: '6A' },
          style: 'flash',
        });
      }

      const heatmap = (
        await api()
          .get('/api/heatmap?from=2026-12-01&to=2026-12-07')
          .expect(200)
      ).body as HeatmapDto;
      expect(heatmap.days.map((day) => day.date)).toEqual([
        '2026-12-01',
        '2026-12-07',
      ]);
    });

    it('is empty without climbing days', async () => {
      const heatmap = (
        await api()
          .get('/api/heatmap?from=2026-01-01&to=2026-12-31')
          .expect(200)
      ).body as HeatmapDto;
      expect(heatmap.days).toEqual([]);
      expect(heatmap.totals).toEqual({
        climbingDays: 0,
        ascentCount: 0,
        sendCount: 0,
        busiestDay: 0,
      });
    });

    it('needs a range of real dates of at most 371 days', async () => {
      await api().get('/api/heatmap').expect(400);
      await api().get('/api/heatmap?from=2026-01-01').expect(400);
      await api().get('/api/heatmap?from=2026-02-30&to=2026-12-31').expect(400);
      await api().get('/api/heatmap?from=2026-12-31&to=2026-01-01').expect(400);
      const tooLong = await api()
        .get('/api/heatmap?from=2026-01-01&to=2027-01-07')
        .expect(400);
      expect(tooLong.body.message).toEqual([
        'to: A heatmap covers at most 371 days.',
      ]);
      await api().get('/api/heatmap?from=2026-01-01&to=2027-01-06').expect(200);
    });

    it('never shows another climber’s days', async () => {
      const crag = await createLocation();
      const session = await createSession(crag.id, '2026-12-06');
      await addAscent(session.id, {
        newClimb: { name: 'Mine', discipline: 'boulder', grade: '7A' },
        style: 'flash',
      });

      const theirs = (
        await api(other)
          .get('/api/heatmap?from=2026-12-01&to=2026-12-31')
          .expect(200)
      ).body as HeatmapDto;
      expect(theirs.days).toEqual([]);
    });
  });

  describe('privacy and consensus between climbers', () => {
    it('never shows one climber’s sessions to another', async () => {
      const location = await createLocation();
      const session = await createSession(location.id);

      await api(other).get(`/api/sessions/${session.id}`).expect(404);
      expect((await api(other).get('/api/sessions').expect(200)).body).toEqual(
        [],
      );
      await api(other).delete(`/api/sessions/${session.id}`).expect(404);
      await api(other)
        .post(`/api/sessions/${session.id}/ascents`)
        .send({
          newClimb: { name: 'X', discipline: 'boulder', grade: '6A' },
          style: 'flash',
        })
        .expect(404);
    });

    it('builds a consensus grade from one vote per climber', async () => {
      const location = await createLocation();
      const mine = await createSession(location.id);
      const theirs = await createSession(location.id, '2026-12-06', other);
      const { climb } = await addAscent(mine.id, {
        newClimb: { name: 'Big Boss', discipline: 'boulder', grade: '7C' },
        style: 'redpoint',
        suggestedGrade: '7B+',
      });

      // Climber A changes their mind: only their latest vote counts.
      await addAscent(mine.id, {
        climbId: climb.id,
        style: 'repeat',
        suggestedGrade: '7C+',
      });
      await addAscent(
        theirs.id,
        { climbId: climb.id, style: 'redpoint', suggestedGrade: 'V10' },
        other,
      );
      // Two votes so far: still the original grade.
      let [found] = (
        await api().get(`/api/locations/${location.id}/climbs`).expect(200)
      ).body;
      expect(found.consensus).toEqual({
        source: 'original',
        voteCount: 2,
        difficulty: 150,
      });

      // An attempt can't vote; a third climber who sent it can.
      const third = await startApp('climber-c');
      try {
        const thirdSession = await createSession(
          location.id,
          '2026-12-07',
          third,
        );
        await addAscent(
          thirdSession.id,
          { climbId: climb.id, style: 'flash', suggestedGrade: '7C+' },
          third,
        );
      } finally {
        await third.close();
      }

      [found] = (
        await api().get(`/api/locations/${location.id}/climbs`).expect(200)
      ).body;
      expect(found.consensus).toEqual({
        source: 'consensus',
        voteCount: 3,
        difficulty: 160,
      }); // 7C+
    });
  });
});

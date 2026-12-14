import type { INestApplication } from '@nestjs/common';
import type {
  HeatmapDto,
  KilterEntry,
  KilterImportResult,
  SessionDto,
  SessionListItemDto,
} from '@climbinghub/shared';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { clearDatabase, startApp, startDatabase } from './test-app.js';

// Made-up Kilter entries, already parsed (the app parses the CSV).
const entry = (overrides: Partial<KilterEntry>): KilterEntry => ({
  angle: 40,
  climbName: 'Pebble Pusher',
  loggedAt: '2026-05-01 19:00:00',
  displayedGrade: '6B+/V4',
  tries: 1,
  triesTotal: 1,
  sessionsCount: 1,
  isAscent: true,
  ...overrides,
});

const logbook: KilterEntry[] = [
  entry({ climbName: 'Pebble Pusher', loggedGrade: '6C/V5' }),
  entry({
    climbName: 'Crimp Lord',
    loggedAt: '2026-05-01 19:20:00',
    displayedGrade: '7A/V6',
    tries: 4,
    triesTotal: 4,
  }),
  entry({
    climbName: 'Crimp Lord',
    angle: 50,
    loggedAt: '2026-05-01 19:40:00',
    displayedGrade: '7A+/V7',
    isAscent: false,
    tries: 3,
    triesTotal: 3,
  }),
  entry({ climbName: 'Pebble Pusher', loggedAt: '2026-05-08 18:00:00' }),
  entry({ climbName: 'Pebble Pusher', loggedAt: '2026-05-08 18:00:30' }), // double tap
];

describe('Imports API (e2e)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication<App>;
  let other: INestApplication<App>;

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
  const importKilter = async (entries: KilterEntry[], instance = app) =>
    (
      await api(instance)
        .post('/api/imports/kilter')
        .send({ timeZone: 'Asia/Tbilisi', entries })
        .expect(201)
    ).body as KilterImportResult;

  it('imports a logbook as one session per day at the Kilter Board', async () => {
    const result = await importKilter(logbook);
    expect(result).toEqual({
      added: 4,
      alreadyImported: 0,
      doubleTaps: 1,
      days: 2,
      problems: [],
    });

    const sessions = (await api().get('/api/sessions').expect(200))
      .body as SessionListItemDto[];
    expect(
      sessions.map((s) => [s.date, s.location.name, s.location.type]),
    ).toEqual([
      ['2026-05-08', 'Kilter Board', 'board'],
      ['2026-05-01', 'Kilter Board', 'board'],
    ]);
    expect(sessions[1]?.timeZone).toBe('Asia/Tbilisi');

    const day = (
      await api().get(`/api/sessions/${sessions[1]!.id}`).expect(200)
    ).body as SessionDto;
    expect(
      day.ascents.map((a) => [
        a.climb.name,
        a.climb.angle,
        a.climb.grade.label,
        a.style,
        a.attempts,
      ]),
    ).toEqual([
      ['Pebble Pusher', 40, '6B+', 'flash', 1],
      ['Crimp Lord', 40, '7A', 'redpoint', 4],
      ['Crimp Lord', 50, '7A+', 'attempt', 3],
    ]);
    expect(day.ascents[0]?.climb.setting).toBe('indoor');
    expect(day.ascents[0]?.suggestedGrade?.label).toBe('6C');
  });

  it('adds nothing when the same logbook is imported again, only new entries', async () => {
    await importKilter(logbook);
    const again = await importKilter([
      ...logbook,
      entry({ climbName: 'New One', loggedAt: '2026-05-08 18:30:00' }),
    ]);

    expect(again).toMatchObject({ added: 1, alreadyImported: 4, days: 1 });
    const sessions = (await api().get('/api/sessions').expect(200))
      .body as SessionListItemDto[];
    expect(sessions).toHaveLength(2);
    expect(sessions[0]?.summary.ascentCount).toBe(2);
  });

  it('shows imported days on the heatmap', async () => {
    await importKilter(logbook);

    const heatmap = (
      await api().get('/api/heatmap?from=2026-05-01&to=2026-05-31').expect(200)
    ).body as HeatmapDto;
    expect(heatmap.totals).toMatchObject({
      climbingDays: 2,
      ascentCount: 4,
      sendCount: 3,
    });
  });

  it('shares the board and its climbs, but keeps ascents personal', async () => {
    await importKilter(logbook);
    const theirs = await importKilter([entry({})], other);
    expect(theirs.added).toBe(1);

    const locations = (await api().get('/api/locations?q=kilter').expect(200))
      .body;
    expect(locations).toHaveLength(1);
    const mine = (await api().get('/api/sessions').expect(200))
      .body as SessionListItemDto[];
    const otherSessions = (await api(other).get('/api/sessions').expect(200))
      .body as SessionListItemDto[];
    expect(mine).toHaveLength(2);
    expect(otherSessions).toHaveLength(1);
  });

  it('rejects entries that do not follow the format', async () => {
    const res = await api()
      .post('/api/imports/kilter')
      .send({
        timeZone: 'Asia/Tbilisi',
        entries: [{ ...entry({}), angle: 'steep' }],
      })
      .expect(400);
    expect(res.body.message[0]).toMatch(/^entries\.0\.angle: /);
    await api()
      .post('/api/imports/kilter')
      .send({ timeZone: 'Nowhere', entries: [entry({})] })
      .expect(400);
  });

  it('reports entries with an unreadable grade and imports the rest', async () => {
    const result = await importKilter([
      entry({ climbName: 'Odd', displayedGrade: 'project' }),
      entry({}),
    ]);

    expect(result.added).toBe(1);
    expect(result.problems).toEqual([
      'Odd (2026-05-01): unknown grade “project”.',
    ]);
  });
});

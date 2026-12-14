import type { INestApplication } from '@nestjs/common';
import type { UserSettingsDto } from '@climbinghub/shared';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { clearDatabase, startApp, startDatabase } from './test-app.js';

describe('Settings API (e2e)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication<App>;
  let other: INestApplication<App>; // a second climber, for privacy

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

  async function settings(instance = app): Promise<UserSettingsDto> {
    return (await api(instance).get('/api/me/settings').expect(200))
      .body as UserSettingsDto;
  }

  it('returns Font and French before anything is saved', async () => {
    expect(await settings()).toEqual({
      gradeScales: { boulder: 'font', route: 'french' },
    });
  });

  it('saves a change and returns the full settings', async () => {
    const res = await api()
      .patch('/api/me/settings')
      .send({ gradeScales: { boulder: 'v' } })
      .expect(200);
    expect(res.body).toEqual({
      gradeScales: { boulder: 'v', route: 'french' },
    });
    expect(await settings()).toEqual(res.body);
  });

  it('keeps earlier changes when another one is saved', async () => {
    await api()
      .patch('/api/me/settings')
      .send({ gradeScales: { boulder: 'v' } })
      .expect(200);
    await api()
      .patch('/api/me/settings')
      .send({ gradeScales: { route: 'yds' } })
      .expect(200);
    expect(await settings()).toEqual({
      gradeScales: { boulder: 'v', route: 'yds' },
    });
  });

  it('rejects a scale from the wrong family', async () => {
    const res = await api()
      .patch('/api/me/settings')
      .send({ gradeScales: { boulder: 'yds' } })
      .expect(400);
    expect(res.body.message).toEqual([
      'gradeScales.boulder: Boulders are shown in Font or V.',
    ]);
    expect(await settings()).toEqual({
      gradeScales: { boulder: 'font', route: 'french' },
    });
  });

  it('keeps each climber’s settings to themselves', async () => {
    await api()
      .patch('/api/me/settings')
      .send({ gradeScales: { boulder: 'v', route: 'yds' } })
      .expect(200);
    expect(await settings(other)).toEqual({
      gradeScales: { boulder: 'font', route: 'french' },
    });
  });
});

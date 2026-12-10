import type { INestApplication } from '@nestjs/common';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { startApp, startDatabase } from './test-app.js';

describe('GET /api/health (e2e)', () => {
  let mongo: MongoMemoryServer;
  let app: INestApplication<App>;

  beforeAll(async () => {
    mongo = await startDatabase();
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
    await mongo.stop();
  });

  it('answers with the shared HealthResponse shape and a live database', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'climbinghub-api',
      checks: { database: 'up' },
    });
  });

  it('allows the web app origin through CORS', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:4200')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:4200',
    );
  });

  it('does not allow other origins', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://evil.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

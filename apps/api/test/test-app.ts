import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { Connection } from 'mongoose';
import type { App } from 'supertest/types.js';
import { APP_CONFIG } from '../src/app-config.token.js';
import { AppModule } from '../src/app.module.js';
import { loadConfig } from '../src/config.js';
import { configureApp } from '../src/configure-app.js';

/** A real MongoDB in memory, one per test file. */
export async function startDatabase(): Promise<MongoMemoryServer> {
  const mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri('climbinghub-test');
  return mongo;
}

/** The whole API, as `main.ts` builds it, signed in as `userId`. */
export async function startApp(
  userId = 'test-user',
): Promise<INestApplication<App>> {
  const config = { ...loadConfig(), devUserId: userId };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(APP_CONFIG)
    .useValue(config)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app, config);
  await app.init();
  // Mongoose builds indexes in the background; wait, so tests that need one
  // (unique keys, distance searches) never run before it exists.
  const connection = app.get<Connection>(getConnectionToken());
  await Promise.all(
    Object.values(connection.models).map((model) => model.init()),
  );
  return app;
}

/** Empties every collection but keeps indexes. */
export async function clearDatabase(app: INestApplication): Promise<void> {
  const connection = app.get<Connection>(getConnectionToken());
  await Promise.all(
    Object.values(connection.collections).map((collection) =>
      collection.deleteMany({}),
    ),
  );
}

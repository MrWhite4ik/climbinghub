// The API for the app's browser tests: the built API (dist) on port 3100
// with a fresh MongoDB in memory, so tests never touch real data.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('climbinghub-e2e');
process.env.PORT ??= '3100';
process.env.CORS_ORIGINS ??= 'http://localhost:4300';
process.env.APP_VERSION ??= 'e2e';

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await mongo.stop();
    process.exit(0);
  });
}

await import('../dist/main.js');

import { MongoBinary } from 'mongodb-memory-server';

/**
 * Runs once, before the test files start in parallel: makes sure the MongoDB
 * binary is downloaded. Otherwise, on a machine without it (a fresh CI cache),
 * every test file downloads it at the same time and they collide on the
 * download's lock file.
 */
export default async function downloadMongoOnce(): Promise<void> {
  await MongoBinary.getPath();
}

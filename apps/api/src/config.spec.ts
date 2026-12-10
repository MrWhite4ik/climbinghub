import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('uses local development defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual({
      port: 3000,
      mongodbUri: 'mongodb://localhost:27017/climbinghub',
      corsOrigins: ['http://localhost:4200'],
      version: 'dev',
      devUserId: 'dev-user',
    });
  });

  it('takes the development user from DEV_USER_ID', () => {
    expect(loadConfig({ DEV_USER_ID: 'someone' }).devUserId).toBe('someone');
  });

  it('splits and trims a comma-separated CORS list', () => {
    const config = loadConfig({
      CORS_ORIGINS: 'http://localhost:4200, capacitor://localhost ,',
    });
    expect(config.corsOrigins).toEqual([
      'http://localhost:4200',
      'capacitor://localhost',
    ]);
  });

  it.each(['abc', '0', '70000', '3.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/PORT/);
  });

  it('rejects a MONGODB_URI that is not a MongoDB connection string', () => {
    expect(() => loadConfig({ MONGODB_URI: 'http://localhost' })).toThrow(
      /MONGODB_URI/,
    );
  });

  it('accepts an Atlas mongodb+srv URI', () => {
    expect(
      loadConfig({ MONGODB_URI: 'mongodb+srv://cluster.example.net/db' })
        .mongodbUri,
    ).toBe('mongodb+srv://cluster.example.net/db');
  });
});

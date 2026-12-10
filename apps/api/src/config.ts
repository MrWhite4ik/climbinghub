export interface AppConfig {
  port: number;
  mongodbUri: string;
  corsOrigins: string[];
  version: string;
  /** Owner of all data until accounts exist (roadmap phase 6). */
  devUserId: string;
}

const DEFAULTS = {
  PORT: '3000',
  MONGODB_URI: 'mongodb://localhost:27017/climbinghub',
  CORS_ORIGINS: 'http://localhost:4200',
  APP_VERSION: 'dev',
  DEV_USER_ID: 'dev-user',
};

/** Reads and validates settings from environment variables. Throws on bad values. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = Number(env.PORT ?? DEFAULTS.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be a whole number from 1 to 65535, got "${env.PORT}"`,
    );
  }

  const mongodbUri = env.MONGODB_URI ?? DEFAULTS.MONGODB_URI;
  if (!/^mongodb(\+srv)?:\/\//.test(mongodbUri)) {
    throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  const corsOrigins = (env.CORS_ORIGINS ?? DEFAULTS.CORS_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port,
    mongodbUri,
    corsOrigins,
    version: env.APP_VERSION ?? DEFAULTS.APP_VERSION,
    devUserId: env.DEV_USER_ID ?? DEFAULTS.DEV_USER_ID,
  };
}

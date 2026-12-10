import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import type { AppConfig } from './config.js';

/** App-wide HTTP setup, shared by `main.ts` and the e2e tests. */
export function configureApp(app: INestApplication, config: AppConfig): void {
  app.setGlobalPrefix('api');
  // Validates every `@Body({ schema })`, `@Query({ schema })` and `@Param(..., { schema })`.
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableCors({ origin: config.corsOrigins });
  app.enableShutdownHooks();
}

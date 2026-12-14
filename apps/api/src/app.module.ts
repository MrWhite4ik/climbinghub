import {
  Global,
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_CONFIG } from './app-config.token.js';
import { DevUserMiddleware } from './common/current-user.js';
import { loadConfig, type AppConfig } from './config.js';
import { HealthController } from './health/health.controller.js';
import { LogbookModule } from './logbook/logbook.module.js';
import { SettingsModule } from './settings/settings.module.js';

@Global()
@Module({
  providers: [
    { provide: APP_CONFIG, useFactory: (): AppConfig => loadConfig() },
  ],
  exports: [APP_CONFIG],
})
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    MongooseModule.forRootAsync({
      useFactory: () => ({ uri: loadConfig().mongodbUri }),
    }),
    LogbookModule,
    SettingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(DevUserMiddleware).forRoutes('*path');
  }
}

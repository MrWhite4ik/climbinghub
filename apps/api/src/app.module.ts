import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { APP_CONFIG } from './app-config.token.js';
import { loadConfig, type AppConfig } from './config.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: () => ({ uri: loadConfig().mongodbUri }),
    }),
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_CONFIG, useFactory: (): AppConfig => loadConfig() }],
  exports: [APP_CONFIG],
})
export class AppModule {}

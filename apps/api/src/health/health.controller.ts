import { Controller, Get, Inject } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import {
  summariseHealth,
  type CheckStatus,
  type HealthResponse,
} from '@climbinghub/shared';
import { APP_CONFIG } from '../app-config.token.js';
import type { AppConfig } from '../config.js';

const PING_TIMEOUT_MS = 2000;
const CONNECTED = 1;

@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async check(): Promise<HealthResponse> {
    const checks = { database: await this.checkDatabase() };
    return {
      status: summariseHealth(checks),
      service: 'climbinghub-api',
      version: this.config.version,
      checks,
      time: new Date().toISOString(),
    };
  }

  private async checkDatabase(): Promise<CheckStatus> {
    if (this.connection.readyState !== CONNECTED || !this.connection.db) {
      return 'down';
    }
    let timer: NodeJS.Timeout | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('ping timed out')),
          PING_TIMEOUT_MS,
        );
      });
      await Promise.race([this.connection.db.admin().ping(), timeout]);
      return 'up';
    } catch {
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}

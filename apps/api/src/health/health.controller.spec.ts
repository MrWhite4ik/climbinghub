import type { Connection } from 'mongoose';
import { HealthController } from './health.controller.js';
import type { AppConfig } from '../config.js';

const config: AppConfig = {
  port: 3000,
  mongodbUri: 'mongodb://localhost:27017/test',
  corsOrigins: [],
  version: '1.2.3',
  devUserId: 'dev-user',
};

function fakeConnection(
  readyState: number,
  ping: () => Promise<unknown>,
): Connection {
  return {
    readyState,
    db: { admin: () => ({ ping }) },
  } as unknown as Connection;
}

describe('HealthController', () => {
  it('reports ok when the database answers a ping', async () => {
    const controller = new HealthController(
      fakeConnection(1, () => Promise.resolve({ ok: 1 })),
      config,
    );

    const result = await controller.check();

    expect(result).toMatchObject({
      status: 'ok',
      service: 'climbinghub-api',
      version: '1.2.3',
      checks: { database: 'up' },
    });
    expect(Number.isNaN(Date.parse(result.time))).toBe(false);
  });

  it('reports degraded without pinging when the connection is not open', async () => {
    const ping = vi.fn();
    const controller = new HealthController(fakeConnection(0, ping), config);

    expect(await controller.check()).toMatchObject({
      status: 'degraded',
      checks: { database: 'down' },
    });
    expect(ping).not.toHaveBeenCalled();
  });

  it('reports degraded when the ping fails', async () => {
    const controller = new HealthController(
      fakeConnection(1, () => Promise.reject(new Error('boom'))),
      config,
    );

    expect(await controller.check()).toMatchObject({
      status: 'degraded',
      checks: { database: 'down' },
    });
  });

  it('reports degraded when the ping hangs', async () => {
    vi.useFakeTimers();
    try {
      const controller = new HealthController(
        fakeConnection(1, () => new Promise(() => {})),
        config,
      );

      const pending = controller.check();
      await vi.advanceTimersByTimeAsync(2000);

      expect(await pending).toMatchObject({
        status: 'degraded',
        checks: { database: 'down' },
      });
    } finally {
      vi.useRealTimers();
    }
  });
});

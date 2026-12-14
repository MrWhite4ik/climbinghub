import { defineConfig, devices } from '@playwright/test';

// The app (port 4300) talks to its own API (port 3100) with an in-memory
// database: tests never touch the dev servers (4200, 3000) or real data.
const baseURL = 'http://localhost:4300';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 7'] },
      testIgnore: 'settings.spec.ts',
    },
    {
      // Settings are shared by every test (one development user), so changing
      // them waits until the other tests are done.
      name: 'Mobile Chrome settings',
      use: { ...devices['Pixel 7'] },
      testMatch: 'settings.spec.ts',
      dependencies: ['Mobile Chrome'],
    },
  ],
  webServer: [
    {
      // Needs a built API: `npm run test:browser` from the root builds it.
      command: 'npm run start:e2e',
      cwd: '../api',
      url: 'http://localhost:3100/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: 'npm start -- --configuration e2e --port 4300',
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});

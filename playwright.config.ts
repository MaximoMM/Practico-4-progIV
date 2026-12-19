import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:8080';
const port = Number(process.env.E2E_PORT || new URL(baseURL).port || 8080);
const reuseExistingServer =
  process.env.E2E_REUSE_SERVER !== undefined
    ? process.env.E2E_REUSE_SERVER === 'true'
    : true;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.spec\.ts$/,
  testIgnore: [
    '**/*.test.ts',
    '**/*.test.js',
    '**/frontend/**',
  ],
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run start',
    url: `${baseURL}/api/salud`,
    reuseExistingServer,
    timeout: 60_000,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: process.env.NODE_ENV || 'test',
    },
  },
});
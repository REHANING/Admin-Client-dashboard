// End-to-end tests for the local demo: signup, domain search, checkout and renewal.
//   npm run test:e2e            (from frontend/ or the repo root)
// Playwright starts its own demo API and website on test ports with a separate test database,
// so it never touches the servers or data you use for development.
import { defineConfig, devices } from '@playwright/test';

export const E2E_API_PORT = Number(process.env.E2E_API_PORT || 5081);
export const E2E_WEB_PORT = Number(process.env.E2E_WEB_PORT || 5182);
export const E2E_MONGO_URI = process.env.E2E_MONGO_URI || 'mongodb://127.0.0.1:27017/pkhosting_e2e_playwright';

// The test run wipes and re-seeds this database: refuse anything that is not clearly a test database.
const dbName = new URL(E2E_MONGO_URI).pathname.slice(1);
if (!/e2e/i.test(dbName)) throw new Error(`E2E_MONGO_URI must point at a test database with "e2e" in its name, got "${dbName}"`);

const webUrl = `http://localhost:${E2E_WEB_PORT}`;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.js',
  globalSetup: './e2e/global-setup.js',
  fullyParallel: false,
  workers: 1, // one shared test database
  retries: isCI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
  use: {
    baseURL: webUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Locally use the installed Microsoft Edge; in CI the Chromium that `playwright install` downloads.
    ...devices['Desktop Chrome'],
    channel: isCI ? undefined : process.env.PW_CHANNEL || 'msedge',
  },
  webServer: [
    {
      command: 'node server.js',
      cwd: '../backend',
      url: `http://localhost:${E2E_API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(E2E_API_PORT),
        MONGO_URI: E2E_MONGO_URI,
        JWT_SECRET: process.env.JWT_SECRET || 'e2e-only-secret',
        CLIENT_URL: webUrl,
        NODE_ENV: 'test',
        STATUS_MONITOR: 'off',
        SENTRY_DSN: '',
      },
    },
    {
      command: `npx vite --port ${E2E_WEB_PORT} --strictPort`,
      url: webUrl,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_URL: `http://localhost:${E2E_API_PORT}/api`, VITE_SENTRY_DSN: '' },
    },
  ],
});

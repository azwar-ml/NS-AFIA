import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 3210);
// A local stand-in for PSX that serves invented companies and counts its requests. Tests never ask the real PSX.
const psxFixturePort = Number(process.env.PSX_FIXTURE_PORT ?? 3298);

// The API is deliberately unreachable: public pages must work without it, and no test can reach a real database.
// Set E2E_BASE_URL to test a server that is already running instead of building one.
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './build/e2e-results',
  snapshotPathTemplate: '{testDir}/screenshots/{arg}-{platform}{ext}',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: 4,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${port}`,
    trace: 'retain-on-failure',
  },
  expect: { toHaveScreenshot: { animations: 'disabled' } },
  webServer: process.env.E2E_BASE_URL ? undefined : [{
    command: 'node tests/e2e/fixtures/psx-fixture-server.js',
    url: `http://127.0.0.1:${psxFixturePort}/count`,
    env: { PSX_FIXTURE_PORT: String(psxFixturePort) },
    timeout: 15_000,
  }, {
    command: `npm run build && npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    env: { NEXT_PUBLIC_API_URL: '/api', API_ORIGIN: 'http://localhost:1', NEXT_TELEMETRY_DISABLED: '1', PSX_KSE100_URL: `http://127.0.0.1:${psxFixturePort}/kse100` },
    timeout: 180_000,
  }],
});

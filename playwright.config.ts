import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3300';

/**
 * Browser smoke suite (e2e/). Needs the API, Keycloak and the portal running
 * locally with the backend's seeded test accounts; see e2e/README.md.
 */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/global-setup.ts',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    locale: 'en-GB',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chrome',
      // System Chrome: no browser download. Set E2E_CHANNEL=chromium to use Playwright's own.
      use: { ...devices['Desktop Chrome'], channel: process.env.E2E_CHANNEL ?? 'chrome' },
    },
  ],
  webServer: {
    command: 'pnpm start',
    url: `${baseURL}/en`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});

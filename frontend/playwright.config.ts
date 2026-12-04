import { defineConfig } from '@playwright/test';

const WEB_PORT = Number(process.env.WEB_PORT ?? 3100);
const MOCK_PORT = Number(process.env.MOCK_PORT ?? 3101);
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
// A second app + mock pair for tests that switch fixture sets. The mock's
// active set is global, so those tests get their own server and run serially;
// the main pair always serves `default` to the parallel tests.
const DATA_WEB_PORT = Number(process.env.DATA_WEB_PORT ?? 3102);
const DATA_MOCK_PORT = Number(process.env.DATA_MOCK_PORT ?? 3103);
const DATA_MOCK_URL = `http://127.0.0.1:${DATA_MOCK_PORT}`;
const DATA_SPECS = /.*\.data\.spec\.ts/;
const WRITING_DATA = /writing\.data\.spec\.ts/;
const ABOUT_DATA = /about\.data\.spec\.ts/;
const USES_DATA = /uses\.data\.spec\.ts/;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    // Optional: point at an already-installed Chromium when the browser build
    // Playwright expects is not cached (no download needed).
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  // Started in order: the first app server builds, the second reuses the build.
  webServer: [
    {
      command: 'node tests/e2e/mock-api.mjs',
      url: `${MOCK_URL}/api/v2/site/`,
      env: { MOCK_PORT: String(MOCK_PORT) },
      reuseExistingServer: false,
    },
    {
      command: 'npm run build && npm run start',
      url: `http://localhost:${WEB_PORT}`,
      timeout: 240_000,
      env: {
        PORT: String(WEB_PORT),
        INTERNAL_API_URL: MOCK_URL,
        API_REVALIDATE: '0',
      },
      reuseExistingServer: false,
    },
    {
      command: 'node tests/e2e/mock-api.mjs',
      url: `${DATA_MOCK_URL}/api/v2/site/`,
      env: { MOCK_PORT: String(DATA_MOCK_PORT) },
      reuseExistingServer: false,
    },
    {
      command: 'npm run start',
      url: `http://localhost:${DATA_WEB_PORT}`,
      timeout: 60_000,
      env: {
        PORT: String(DATA_WEB_PORT),
        INTERNAL_API_URL: DATA_MOCK_URL,
        API_REVALIDATE: '0',
      },
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: 'desktop', testIgnore: DATA_SPECS, use: { viewport: { width: 1440, height: 900 } } },
    {
      name: 'phone',
      testIgnore: DATA_SPECS,
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'data-sets',
      testMatch: DATA_SPECS,
      testIgnore: [WRITING_DATA, ABOUT_DATA, USES_DATA],
      fullyParallel: false,
      use: { baseURL: `http://localhost:${DATA_WEB_PORT}`, viewport: { width: 1440, height: 900 } },
    },
    {
      // The data-sets pair has one active fixture set, so a second data spec
      // file runs after the first instead of beside it.
      name: 'data-sets-writing',
      testMatch: WRITING_DATA,
      dependencies: ['data-sets'],
      fullyParallel: false,
      use: { baseURL: `http://localhost:${DATA_WEB_PORT}`, viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'data-sets-about',
      testMatch: ABOUT_DATA,
      dependencies: ['data-sets-writing'],
      fullyParallel: false,
      use: { baseURL: `http://localhost:${DATA_WEB_PORT}`, viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'data-sets-uses',
      testMatch: USES_DATA,
      dependencies: ['data-sets-about'],
      fullyParallel: false,
      use: { baseURL: `http://localhost:${DATA_WEB_PORT}`, viewport: { width: 1440, height: 900 } },
    },
  ],
});

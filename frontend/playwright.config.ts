import { defineConfig } from '@playwright/test';

const WEB_PORT = Number(process.env.WEB_PORT ?? 3100);
const MOCK_PORT = Number(process.env.MOCK_PORT ?? 3101);
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;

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
  webServer: [
    {
      command: 'node tests/e2e/mock-api.mjs',
      url: `${MOCK_URL}/api/v2/site/`,
      env: { MOCK_PORT: String(MOCK_PORT) },
      reuseExistingServer: !process.env.CI,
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
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});

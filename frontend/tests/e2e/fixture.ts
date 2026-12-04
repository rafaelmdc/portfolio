import type { Page } from '@playwright/test';

import { MOCK_PORT, DATA_MOCK_PORT } from './ports';

export { MOCK_PORT, DATA_MOCK_PORT };

/** Switch a mock API to a fixture set ('default' | 'empty' | 'edge'). The set
    is global to that mock, so only `*.data.spec.ts` (serial, own server) may
    pick anything but 'default'.

    A spec file that switches sets must be its OWN serial Playwright project in
    `playwright.config.ts` (`fullyParallel: false`, `dependencies` on the
    previous data project): two files switching the one mock at the same time
    would see each other's data, and files in one project run in parallel. */
export async function useFixture(
  page: Page,
  set: 'default' | 'empty' | 'edge',
  port: number = MOCK_PORT,
) {
  const res = await page.request.post(`http://127.0.0.1:${port}/__fixture`, {
    data: { set },
  });
  if (!res.ok()) throw new Error(`fixture ${set}: ${res.status()}`);
}

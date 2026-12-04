import type { Page } from '@playwright/test';

export const MOCK_PORT = Number(process.env.MOCK_PORT ?? 3101);

/** Switch the mock API to a fixture set ('default' | 'empty' | 'edge'). */
export async function useFixture(page: Page, set: 'default' | 'empty' | 'edge') {
  const res = await page.request.post(`http://127.0.0.1:${MOCK_PORT}/__fixture`, {
    data: { set },
  });
  if (!res.ok()) throw new Error(`fixture ${set}: ${res.status()}`);
}

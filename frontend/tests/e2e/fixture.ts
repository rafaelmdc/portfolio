import type { Page } from '@playwright/test';

export const MOCK_PORT = Number(process.env.MOCK_PORT ?? 3101);
/** The mock behind the `data-sets` project's own app server. */
export const DATA_MOCK_PORT = Number(process.env.DATA_MOCK_PORT ?? 3103);

/** Switch a mock API to a fixture set ('default' | 'empty' | 'edge'). The set
    is global to that mock: only `*.data.spec.ts` (serial, own server) may pick
    anything but 'default'. */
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

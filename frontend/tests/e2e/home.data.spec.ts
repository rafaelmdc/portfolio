import { test, expect, type Page } from '@playwright/test';
import { DATA_MOCK_PORT, useFixture as pickFixture } from './fixture';

// Runs in the `data-sets` project: its own app + mock, serially, because the
// mock's fixture set is global.

async function open(page: Page, baseURL: string | undefined, set: 'default' | 'empty' | 'edge') {
  await pickFixture(page, set, DATA_MOCK_PORT);
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  return errors;
}

test.afterAll(async ({ request }) => {
  await request.post(`http://127.0.0.1:${DATA_MOCK_PORT}/__fixture`, { data: { set: 'default' } });
});

test('flagship falls back to newest project', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge');
  // No project is flagged in `edge`: the newest dated one takes the plate.
  await expect(page.locator('#flagship h2')).toHaveText(
    'A deliberately long project title that runs to sixty chars..',
  );
});

test('a project with no images shows the initials fallback', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge');
  const card = page.locator('#work .card', { hasText: 'Bare project' });
  await expect(card.locator('.ascii-empty')).toHaveCount(1);
  await expect(card.locator('.ascii-empty pre')).toContainText('BP');
  await expect(card.locator('img')).toHaveCount(0);
  await expect(page.locator('img[src=""]')).toHaveCount(0);
});

test('no flagship and no projects', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'empty');
  await expect(page.locator('h1')).toBeVisible();
  for (const id of ['#flagship', '#work', '#writing', '#fortune', '#proof']) {
    await expect(page.locator(id)).toHaveCount(0);
  }
  await expect(page.locator('[data-home="hero"]')).not.toContainText('Now');
  // Only the tracks with features: education and research.
  const labels = await page.locator('[data-testid="genome-desktop"] .row .lab').allTextContents();
  expect(labels.map((l) => l.replace('■', '').trim())).toEqual(['year', 'education', 'research']);
  await expect(page.locator('nextjs-portal')).toHaveCount(0);
  expect(errors).toEqual([]);
  await expect(page.locator('#contact')).toBeVisible();
});

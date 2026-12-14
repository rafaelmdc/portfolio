import type { Page } from '@playwright/test';
import { test, expect, DATA_MOCK_PORT, useFixture as pickFixture } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Runs in the `data-sets` project (own app + mock, serially).
const t = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'default', 'site.json'), 'utf8')).text;

async function open(page: Page, baseURL: string | undefined, set: 'default' | 'empty' | 'edge', path: string) {
  await pickFixture(page, set, DATA_MOCK_PORT);
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto(path);
  expect(res?.status()).toBe(200);
  return errors;
}

test.afterAll(async ({ request }) => {
  await request.post(`http://127.0.0.1:${DATA_MOCK_PORT}/__fixture`, { data: { set: 'default' } });
});

test('empty blog shows the no-commits state, no minimap, no featured card', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'empty', '/blog');
  await expect(page.locator('.write-empty .prompt')).toHaveText(t.writing_empty);
  await expect(page.locator('.wrow')).toHaveCount(0);
  await expect(page.locator('.feat-card')).toHaveCount(0);
  await expect(page.locator('.minimap')).toHaveCount(0);
  await expect(page.locator('.pagebar .pb-meta')).toHaveText('0 entries · git log');
  expect(errors).toEqual([]);
});

test('an empty blog fills the window: the footer sits at the bottom (#56)', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await open(page, baseURL, 'empty', '/blog');
  const vh = page.viewportSize()!.height;
  const footer = await page.locator('footer.vf').boundingBox();
  expect(footer).not.toBeNull();
  // The footer starts at or below the fold, not halfway up an empty window.
  expect(footer!.y).toBeGreaterThanOrEqual(vh - footer!.height - 40);
});

test('the feed is valid with 0 items when there are no posts', async ({ page, baseURL }) => {
  await open(page, baseURL, 'empty', '/blog');
  const res = await page.request.get('/blog/feed.xml');
  expect(res.ok()).toBe(true);
  const xml = await res.text();
  expect(xml).toContain('<channel>');
  expect(xml).not.toContain('<item>');
  expect(xml.trim().endsWith('</rss>')).toBe(true);
  expect(xml).toContain(`<title>${t.writing_feed_title}</title>`);
});

test('a post without a kind, date line or notes still renders; a long title does not overflow', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'edge', '/blog');
  await expect(page.locator('.wrow')).toHaveCount(1);
  await expect(page.locator('.wrow .ktag')).toHaveCount(0);
  await expect(page.locator('.feat-card')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.locator('.wrow').click();
  await expect(page.locator('h1')).toHaveText(/^P+$/);
  await expect(page.locator('.post-notes')).toHaveCount(0);
  await expect(page.locator('.pagebar .pb-meta')).toHaveText('markdown');
  expect(errors).toEqual([]);
});

test('a filter that matches nothing says so and links back to all', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge', '/blog?kind=til');
  await expect(page.locator('.write-empty .prompt')).toHaveText(t.writing_empty_kind.replace('{kind}', t.writing_kind_til));
  await page.locator('.write-empty').getByRole('button', { name: t.writing_filter_all }).click();
  await expect(page.locator('.wrow')).toHaveCount(1);
});

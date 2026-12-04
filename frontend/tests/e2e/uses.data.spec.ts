import { test, expect, type Page } from '@playwright/test';
import { DATA_MOCK_PORT, useFixture as pickFixture } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Runs in the `data-sets-uses` project (own app + mock, serially).
const t = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'default', 'site.json'), 'utf8')).text;

async function open(page: Page, baseURL: string | undefined, set: 'default' | 'empty' | 'edge', path = '/uses') {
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

test('no items shows the empty environment', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'empty');
  await expect(page.locator('.yml .yempty')).toHaveText(t.uses_empty);
  await expect(page.locator('.yi')).toHaveCount(0);
  await expect(page.locator('.yg')).toHaveCount(0);
  await expect(page.locator('.yl.ytail')).toHaveCount(0);
  await expect(page.getByRole('group', { name: t.uses_filter_aria })).toHaveCount(0);
  await expect(page.locator('.uses-updated')).toHaveCount(0);
  await expect(page.locator('.win .bar .ycount')).toHaveText(t.uses_count.replace('{n}', '0'));
  expect(errors).toEqual([]);
});

test('an item without projects or a long name still renders without overflow', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'edge');
  await expect(page.locator('.yi')).toHaveCount(1);
  await expect(page.locator('.yu')).toHaveText('');
  await expect(page.getByRole('group', { name: t.uses_filter_aria })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

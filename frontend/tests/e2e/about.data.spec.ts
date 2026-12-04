import type { Page } from '@playwright/test';
import { test, expect, DATA_MOCK_PORT, useFixture as pickFixture } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Runs in the `data-sets-about` project (own app + mock, serially).
const t = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'default', 'site.json'), 'utf8')).text;

async function open(page: Page, baseURL: string | undefined, set: 'default' | 'empty' | 'edge') {
  await pickFixture(page, set, DATA_MOCK_PORT);
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const res = await page.goto('/about');
  expect(res?.status()).toBe(200);
  return errors;
}

test.afterAll(async ({ request }) => {
  await request.post(`http://127.0.0.1:${DATA_MOCK_PORT}/__fixture`, { data: { set: 'default' } });
});

test('cv button hidden when CV disabled; papers listed when there are publications', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'edge');
  expect(JSON.parse(readFileSync(join(__dirname, 'fixtures', 'edge', 'site.json'), 'utf8')).cv.enabled).toBe(false);
  await expect(page.getByRole('link', { name: t.about_cv })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'mail rafael' })).toBeVisible();
  const papers = page.locator('[data-about="papers"]');
  await expect(papers).toBeVisible();
  await expect(papers.locator('.eyebrow')).toContainText(t.about_papers_eyebrow);
  await expect(papers).toContainText('Polyglutamine tracts across Deuterostomes');
  expect(errors).toEqual([]);
});

test('an empty profile hides what it has no data for: no awards, no biology skills, no computed rows, no quote', async ({ page, baseURL }) => {
  const errors = await open(page, baseURL, 'empty');
  await expect(page.locator('[data-about="awards"]')).toHaveCount(0);
  await expect(page.locator('[data-skill-group="biology"]')).toHaveCount(0);
  await expect(page.locator('[data-skill-group="computational"] .skill-chip')).toHaveCount(2);
  await expect(page.locator('.about-hero blockquote')).toHaveCount(0);
  await expect(page.locator('[data-neo-row]')).toHaveCount(0);
  await expect(page.locator('[data-about="uses"]')).toContainText(t.about_uses_body);
  await expect(page.locator('.about-photo .ascii-empty')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

import type { Page } from '@playwright/test';
import { test, expect, DATA_MOCK_PORT, useFixture as pickFixture } from './fixture';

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
  for (const id of ['#flagship', '#work', '#fortune', '#proof']) {
    await expect(page.locator(id)).toHaveCount(0);
  }
  await expect(page.locator('[data-home="writing"]')).toHaveCount(0);
  // No moves: no history section.
  await expect(page.locator('[data-home="history"]')).toHaveCount(0);
  await expect(page.locator('[data-home="hero"]')).not.toContainText('Now');
  // Only the tracks with features: education and research.
  const labels = await page.locator('[data-testid="genome-desktop"] .row .lab').allTextContents();
  expect(labels.map((l) => l.replace('■', '').trim())).toEqual(['year', 'education', 'research']);
  await expect(page.locator('nextjs-portal')).toHaveCount(0);
  expect(errors).toEqual([]);
  await expect(page.locator('#contact')).toBeVisible();
});

test('copy comes from the CMS', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge');
  await expect(page.locator('#work h2')).toHaveText('FIXTURE-WORK title');
  // The history section renders the CMS moves.
  const history = page.locator('[data-home="history"]');
  await expect(history.locator('h2')).toHaveText('FIXTURE-HISTORY');
  await expect(history.locator('h3')).toHaveText(['FIXTURE-MOVE']);
  await expect(history).toContainText('1999');
  await expect(history.locator('b')).toHaveText('bold');
  // The location card: label from the CMS, the pin hidden outside Portugal.
  await expect(page.locator('.pop-map .mpin')).toHaveCount(0);
  await expect(page.locator('[data-home="hero"] .portrait-foot')).toContainText('London, UK');
});

test('footer copy comes from the CMS', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge');
  await expect(page.locator('.vf-wq')).toContainText('FIXTURE-SIGNOFF');
});

test('the cv command is hidden when the CV is off', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge');
  await expect(page.locator('[data-home="hero"] .btn')).toBeVisible();
  await expect(page.locator('[data-home="hero"] .btn-ghost')).toHaveCount(0);
});

// The Work index shares this file: the mock's fixture set is global, so every
// spec that switches it must run in the same serial worker.
test('work index: no projects shows the ls message', async ({ page, baseURL }) => {
  await pickFixture(page, 'empty', DATA_MOCK_PORT);
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
  await page.goto('/portfolio');
  await expect(page.getByText('ls: no projects match --all')).toBeVisible();
  await expect(page.locator('[data-work-card]')).toHaveCount(0);
  await expect(page.locator('h1')).toBeVisible();
});

test('work index: projects without categories show only under --all', async ({ page, baseURL }) => {
  await pickFixture(page, 'edge', DATA_MOCK_PORT);
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
  await page.goto('/portfolio');
  await expect(page.getByRole('button', { name: '--all', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // no category anywhere: only the --all chip
  await expect(page.locator('.work-chips button')).toHaveCount(1);
  await expect(page.locator('.work-plate')).toHaveCount(1);
  await expect(page.locator('[data-work-card]')).toHaveCount(1);
  // the bare project (no cover) renders initials, never an empty src
  await expect(page.locator('[data-work-card] .ascii-empty pre')).toContainText('BP');
  await expect(page.locator('img[src=""]')).toHaveCount(0);
});

test('the page title and description come from the CMS text', async ({ page, baseURL }) => {
  await open(page, baseURL, 'edge');
  await expect(page).toHaveTitle('FIXTURE-SITE-TITLE');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', 'FIXTURE-SITE-DESCRIPTION');
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', 'FIXTURE-SITE-DESCRIPTION');
  // link previews use preview_title, not the terminal tab title
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'FIXTURE-PREVIEW-TITLE');
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', 'FIXTURE-PREVIEW-TITLE');
});

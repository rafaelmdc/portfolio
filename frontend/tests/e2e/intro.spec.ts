import { test, expect, type Browser } from '@playwright/test';
import { useFixture as pickFixture } from './fixture';

const SLUG = 'counting-polyq-tracts-without-fooling-yourself';

// A fresh context per test, so the session cookie never leaks between tests.
async function fresh(browser: Browser, info: { project: { use: object } }, opts: object = {}) {
  const ctx = await browser.newContext({ ...info.project.use, ...opts });
  const page = await ctx.newPage();
  await pickFixture(page, 'default');
  return { ctx, page };
}

test('first visit shows boot then content', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await expect(page.locator('.boot')).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(page.locator('.boot')).toBeHidden();
  await expect(page.locator('h1')).toContainText('reproducible code');
  await ctx.close();
});

test('no boot frame after reload', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await page.waitForTimeout(4000);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.screenshot();
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await expect(page.locator('.boot')).toHaveCSS('display', 'none');
  await ctx.close();
});

test('second tab in same context skips intro', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  const second = await ctx.newPage();
  await second.goto('/');
  await expect(second.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await expect(second.locator('.boot')).toHaveCSS('display', 'none');
  await ctx.close();
});

test('client navigation never types', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  const link = info.project.name === 'phone' ? '.mbar a[href="/blog"]' : '.navtabs a[href="/blog"]';
  await page.locator('.boot').click({ force: true }); // skip so the click path is not blocked
  await page.locator(link).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  const running = await page.locator('h1').first().evaluate((el) => el.getAnimations({ subtree: true }).length);
  expect(running).toBe(0);
  await ctx.close();
});

test('client navigation without skipping also clears the intro', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await page.waitForTimeout(3600);
  const link = info.project.name === 'phone' ? '.mbar a[href="/blog"]' : '.navtabs a[href="/blog"]';
  await page.locator(link).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await ctx.close();
});

test('deep link first visit', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto(`/blog/${SLUG}`);
  await expect(page.locator('.boot')).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(page.locator('.boot')).toBeHidden();
  await ctx.close();
});

test('back button', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await page.waitForTimeout(3600);
  const link = info.project.name === 'phone' ? '.mbar a[href="/blog"]' : '.navtabs a[href="/blog"]';
  await page.locator(link).click();
  await expect(page).toHaveURL(/\/blog$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await expect(page.locator('.boot')).toBeHidden();
  await ctx.close();
});

test('a key press skips the boot', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await expect(page.locator('.boot')).toBeVisible();
  // The skip handler attaches on hydration; a key pressed before that is lost.
  await expect(page.locator('.boot')).toHaveAttribute('data-skip', 'ready');
  await page.keyboard.press('Space');
  // The handler clears data-intro synchronously; the boot's own timer never
  // does, so this only passes if the key press skipped it.
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await expect(page.locator('.boot')).toBeHidden();
  await expect(page.locator('h1')).toBeVisible();
  await ctx.close();
});

test('reduced motion', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info, { reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await expect(page.locator('.boot')).toHaveCSS('display', 'none');
  expect((await ctx.cookies()).some((c) => c.name === 'rc_intro')).toBe(false);
  await ctx.close();
});

test('?intro replays', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await page.waitForTimeout(500);
  await page.goto('/?intro');
  await expect(page.locator('.boot')).toBeVisible();
  await ctx.close();
});

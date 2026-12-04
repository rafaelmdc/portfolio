import type { Browser, Page } from '@playwright/test';
import { test, expect, useFixture as pickFixture, waitForHydration } from './fixture';

const SLUG = 'counting-polyq-tracts-without-fooling-yourself';

// A fresh context per test, so the session cookie never leaks between tests.
async function fresh(browser: Browser, info: { project: { use: object } }, opts: object = {}) {
  const ctx = await browser.newContext({ ...info.project.use, ...opts });
  const page = waitForHydration(await ctx.newPage());
  await pickFixture(page, 'default');
  return { ctx, page };
}

/** The boot is on screen: the pre-paint script set `data-intro`, so the boot is
    displayed (its own 3.25s fade may already be over on a busy machine, which is
    why this does not ask for visibility). */
async function bootShown(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('data-intro', '1');
  await expect(page.locator('.boot')).toHaveCSS('display', 'block');
}

/** The boot has lifted by itself (CSS `bootout`, 2.75s + 0.5s). */
async function bootGone(page: Page) {
  await expect(page.locator('.boot')).toBeHidden({ timeout: 10_000 });
}

test('first visit shows boot then content', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await bootShown(page);
  await bootGone(page);
  await expect(page.locator('h1')).toContainText('reproducible code');
  await expect(page.locator('h1')).toBeVisible();
  await ctx.close();
});

test('no boot frame after reload', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  // The first load set the session cookie before paint.
  await expect.poll(async () => (await ctx.cookies()).some((c) => c.name === 'rc_intro')).toBe(true);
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
  await bootGone(page);
  // The boot faded but was never skipped: data-intro is still set.
  await expect(page.locator('html')).toHaveAttribute('data-intro', '1');
  const link = info.project.name === 'phone' ? '.mbar a[href="/blog"]' : '.navtabs a[href="/blog"]';
  await page.locator(link).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
  await ctx.close();
});

test('deep link first visit', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto(`/blog/${SLUG}`);
  await bootShown(page);
  await bootGone(page);
  await ctx.close();
});

test('back button', async ({ browser }, info) => {
  const { ctx, page } = await fresh(browser, info);
  await page.goto('/');
  await bootGone(page);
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
  await bootShown(page);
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
  await expect.poll(async () => (await ctx.cookies()).some((c) => c.name === 'rc_intro')).toBe(true);
  await page.goto('/?intro');
  await bootShown(page);
  await ctx.close();
});

import { test, expect } from '@playwright/test';
import { useFixture } from './fixture';

const SLUG = 'counting-polyq-tracts-without-fooling-yourself';

test.beforeEach(async ({ page }) => {
  await useFixture(page, 'default');
});

test('active tab follows the route', async ({ page }) => {
  await page.goto(`/blog/${SLUG}`);
  for (const sel of ['.navtabs', '.mbar']) {
    const current = page.locator(`${sel} a[aria-current="page"]`);
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute('href', '/blog');
  }
  await page.goto('/');
  await expect(page.locator('.navtabs a[aria-current="page"]')).toHaveAttribute('href', '/');
});

test('phone shows bottom bar, hides desktop tabs', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  const bar = page.locator('.mbar');
  await expect(bar).toBeVisible();
  const box = (await bar.boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(Math.round(box.y + box.height)).toBe(vh);
  expect(box.height).toBeGreaterThanOrEqual(52);
  await expect(page.locator('.navtabs')).toBeHidden();
  await expect(page.locator('.vimbar')).toBeHidden();
  await expect(page.locator('.nav-here')).toHaveText('~/home');
});

test('desktop shows tabs and vim bar, not the bottom bar', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await expect(page.locator('.navtabs')).toBeVisible();
  await expect(page.locator('.vimbar')).toBeVisible();
  await expect(page.locator('.mbar')).toBeHidden();
});

test('bottom bar never covers the last line', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  const last = page.locator('footer .m-only a').last();
  const l = (await last.boundingBox())!;
  const b = (await page.locator('.mbar').boundingBox())!;
  expect(l.y + l.height).toBeLessThanOrEqual(b.y);
});

test('keyboard: Tab reaches nav links in order, Enter navigates', async ({ page }, info) => {
  await page.goto('/');
  const sel = info.project.name === 'phone' ? '.mbar a' : '.navtabs a';
  const hrefs = ['/', '/portfolio', '/blog', '/about', '/uses'];
  const links = page.locator(sel);
  await expect(links).toHaveCount(5);
  for (let i = 0; i < 5; i++) await expect(links.nth(i)).toHaveAttribute('href', hrefs[i]);
  await links.nth(0).focus();
  for (let i = 1; i < 5; i++) {
    await page.keyboard.press('Tab');
    await expect(links.nth(i)).toBeFocused();
  }
  await links.nth(2).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/blog$/);
});

test('desktop: scroll progress stays in view and grows', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.waitForTimeout(300);
  const box = (await page.locator('.tmux .progress').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(box.width).toBeGreaterThan(0);
});

test('phone: progress line lives in the bottom bar', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, 1000));
  await page.waitForTimeout(300);
  const line = page.locator('.mbar .mbar-progress');
  await expect(line).toHaveCount(1);
  const l = (await line.boundingBox())!;
  const b = (await page.locator('.mbar').boundingBox())!;
  expect(Math.abs(l.y - b.y)).toBeLessThanOrEqual(2);
  expect(l.width).toBeGreaterThan(0);
});

test('phone: footer theme toggle flips data-theme', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.locator('footer .m-only button[aria-label="Switch theme"]').click();
  await expect(html).not.toHaveAttribute('data-theme', before ?? '');
});

test('nucleotide rails: decorative, desktop only', async ({ page }, info) => {
  await page.goto(`/blog/${SLUG}`);
  const rails = page.locator('.rails');
  await expect(rails).toHaveAttribute('aria-hidden', 'true');
  await expect(rails.locator('.rail')).toHaveCount(2);
  if (info.project.name === 'desktop') {
    // Narrower than the board's 1100px breakpoint they would overlap the content.
    await page.setViewportSize({ width: 1000, height: 800 });
    await expect(rails.locator('.rail').first()).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  if (info.project.name === 'phone') {
    await expect(rails.locator('.rail').first()).toBeHidden();
    return;
  }
  const box = (await rails.locator('.rail-l').boundingBox())!;
  expect(box.x).toBeLessThan(40);
  await expect(rails.locator('.rail-l')).toBeVisible();
  await expect(rails.locator('.rail-r')).toBeVisible();
  // Fixed, so it lives outside .site (whose containment would trap it).
  expect(await page.locator('.site .rails').count()).toBe(0);
  await page.goto('/');
  await expect(page.locator('.rails .rail-l')).toBeVisible();
});

test('link previews carry og:image and og:image:alt', async ({ request }) => {
  const pages: [string, RegExp][] = [
    ['/', /\/opengraph-image\/card/],
    [`/blog/${SLUG}`, new RegExp(`/blog/${SLUG}/opengraph-image/card`)],
    ['/portfolio/comeni', /\/portfolio\/comeni\/opengraph-image\/card/],
  ];
  for (const [path, image] of pages) {
    const html = await (await request.get(path)).text();
    const img = /<meta property="og:image" content="([^"]+)"/.exec(html);
    expect(img?.[1], path).toMatch(image);
    const alt = /<meta property="og:image:alt" content="([^"]+)"/.exec(html);
    expect(alt?.[1], path).toBeTruthy();
  }
  const post = await (await request.get(`/blog/${SLUG}`)).text();
  expect(post).toMatch(/og:image:alt" content="Preview card of the post “Counting polyQ/);
});

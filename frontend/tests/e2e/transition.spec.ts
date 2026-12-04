import { test, expect } from '@playwright/test';
import { useFixture } from './fixture';

test.beforeEach(async ({ page }) => {
  await useFixture(page, 'default');
});

// `2 write` is the nav link on both layouts (tabs on desktop, bottom bar on phone).
const writeLink = (page: import('@playwright/test').Page) =>
  page.locator('.navtabs a[href="/blog"]:visible, .mbar a[href="/blog"]:visible').first();

const countStarts = `(() => {
  const w = window as any;
  w.__vt = 0;
  w.__vtNames = [];
  const orig = document.startViewTransition?.bind(document);
  if (!orig) return;
  document.startViewTransition = ((cb: any) => {
    w.__vt++;
    const t = orig(cb);
    const poll = () => {
      for (const a of document.getAnimations()) {
        const n = (a as any).animationName;
        if (n) w.__vtNames.push(n);
      }
    };
    t.ready.then(() => { poll(); setTimeout(poll, 30); }).catch(() => {});
    return t;
  }) as any;
})()`;

test('route change runs the page transition', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(countStarts.replace(/: any/g, '').replace(/as any/g, ''));
  await writeLink(page).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect.poll(() => page.evaluate(() => (window as any).__vt)).toBe(1);
  await expect
    .poll(() => page.evaluate(() => (window as any).__vtNames as string[]))
    .toContain('vt-in');
});

test('chrome does not move', async ({ page }, info) => {
  await page.goto('/');
  const bar = page.locator(info.project.name === 'phone' ? '.mbar' : '#top');
  const before = await bar.boundingBox();
  await writeLink(page).click();
  const during = await bar.boundingBox();
  await expect(page).toHaveURL(/\/blog$/);
  const after = await bar.boundingBox();
  expect(during).toEqual(before);
  expect(after).toEqual(before);
});

test('reduced motion: no page animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(countStarts.replace(/: any/g, '').replace(/as any/g, ''));
  await writeLink(page).click();
  await expect(page).toHaveURL(/\/blog$/);
  await page.waitForTimeout(100);
  const names = await page.evaluate(() => (window as any).__vtNames as string[]);
  expect(names).not.toContain('vt-in');
  await expect(page.locator('main, h1').first()).toBeVisible();
});

test('no view-transition support: navigation still lands', async ({ page }) => {
  await page.addInitScript(() => {
    delete (document as any).startViewTransition;
  });
  await page.goto('/');
  await writeLink(page).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('h1').first()).toBeVisible();
});

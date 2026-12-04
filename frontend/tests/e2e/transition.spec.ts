import { test, expect, type Page } from '@playwright/test';
import { useFixture } from './fixture';

test.beforeEach(async ({ page }) => {
  await useFixture(page, 'default');
});

// `2 write` is the nav link on both layouts (tabs on desktop, bottom bar on phone).
const writeLink = (page: Page) =>
  page.locator('.navtabs a[href="/blog"]:visible, .mbar a[href="/blog"]:visible').first();

/** Wrap document.startViewTransition; once the transition is `ready` (the
    pseudo-elements exist and animations are running) record what was on screen. */
async function spy(page: Page, barSelector: string) {
  await page.evaluate((sel) => {
    const w = window as unknown as Record<string, unknown>;
    w.__vt = { calls: 0, names: [] as string[], bar: null, named: -1 };
    const state = w.__vt as {
      calls: number;
      names: string[];
      bar: unknown;
      named: number;
    };
    const orig = document.startViewTransition.bind(document);
    document.startViewTransition = ((arg?: unknown) => {
      state.calls++;
      const t = orig(arg as never);
      t.ready
        .then(() => {
          const r = document.querySelector(sel)!.getBoundingClientRect();
          state.bar = { x: r.x, y: r.y, w: r.width, h: r.height };
          state.named = [...document.querySelectorAll('*')].filter(
            (el) =>
              getComputedStyle(el).viewTransitionName === 'tab-active' &&
              el.getClientRects().length > 0,
          ).length;
          const poll = () => {
            for (const a of document.getAnimations()) {
              const n = (a as CSSAnimation).animationName;
              if (n) state.names.push(n);
            }
          };
          poll();
          setTimeout(poll, 30);
        })
        .catch(() => {});
      return t;
    }) as typeof document.startViewTransition;
  }, barSelector);
}

type Spy = {
  calls: number;
  names: string[];
  bar: { x: number; y: number; w: number; h: number } | null;
  named: number;
};
const read = (page: Page) =>
  page.evaluate(() => (window as unknown as { __vt: Spy }).__vt);

const barFor = (project: string) => (project === 'phone' ? '.mbar' : '#top');

test('route change runs the page transition', async ({ page }, info) => {
  await page.goto('/');
  await spy(page, barFor(info.project.name));
  await writeLink(page).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect.poll(async () => (await read(page)).calls).toBe(1);
  await expect.poll(async () => (await read(page)).names).toContain('vt-in');
});

test('chrome does not move while the transition runs', async ({ page }, info) => {
  await page.goto('/');
  const bar = page.locator(barFor(info.project.name));
  const before = await bar.boundingBox();
  await spy(page, barFor(info.project.name));
  await writeLink(page).click();
  await expect.poll(async () => (await read(page)).bar).not.toBeNull();
  const during = (await read(page)).bar!;
  expect(during).toEqual({
    x: before!.x,
    y: before!.y,
    w: before!.width,
    h: before!.height,
  });
  await expect(page).toHaveURL(/\/blog$/);
});

test('exactly one tab-active element has a box during the transition', async ({ page }, info) => {
  await page.goto('/');
  await spy(page, barFor(info.project.name));
  await writeLink(page).click();
  await expect.poll(async () => (await read(page)).named).toBeGreaterThanOrEqual(0);
  expect((await read(page)).named).toBe(1);
});

test('reduced motion: transition fires but nothing animates', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await spy(page, barFor(info.project.name));
  await writeLink(page).click();
  await expect(page).toHaveURL(/\/blog$/);
  // The machinery ran...
  await expect.poll(async () => (await read(page)).calls).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await read(page)).bar).not.toBeNull();
  await page.waitForTimeout(100);
  // ...and no page animation played.
  expect((await read(page)).names).not.toContain('vt-in');
  await expect(page.locator('h1').first()).toBeVisible();
});

test('no view-transition support: navigation still lands', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
  });
  await page.goto('/');
  await writeLink(page).click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(page.locator('h1').first()).toBeVisible();
});

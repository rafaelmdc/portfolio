import type { Page } from '@playwright/test';
import { test, expect, useFixture } from './fixture';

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
    w.__vt = { calls: 0, names: [] as string[], bar: null, named: -1, group: null, done: false, vtNames: [] as string[] };
    const state = w.__vt as {
      calls: number;
      names: string[];
      bar: unknown;
      named: number;
      group: unknown;
      done: boolean;
      vtNames: string[];
    };
    const orig = document.startViewTransition.bind(document);
    document.startViewTransition = ((arg?: unknown) => {
      state.calls++;
      const t = orig(arg as never);
      t.finished.then(() => (state.done = true)).catch(() => (state.done = true));
      t.ready
        .then(() => {
          const r = document.querySelector(sel)!.getBoundingClientRect();
          state.bar = { x: r.x, y: r.y, w: r.width, h: r.height };
          state.vtNames = [...document.querySelectorAll('*')]
            .map((el) => getComputedStyle(el).viewTransitionName)
            .filter((n) => n && n !== 'none');
          state.named = [...document.querySelectorAll('*')].filter(
            (el) =>
              getComputedStyle(el).viewTransitionName.startsWith('tab-active') &&
              el.getClientRects().length > 0,
          ).length;
          const poll = () => {
            for (const a of document.getAnimations()) {
              const n = (a as CSSAnimation).animationName;
              if (n) state.names.push(n);
            }
          };
          // Which elements did React put in the `page` group, and where is the chrome?
          const tagged = [...document.querySelectorAll('*')].filter(
            (el) => getComputedStyle(el).viewTransitionClass === 'page',
          );
          const chrome = [document.querySelector(sel)!, document.querySelector('.vimbar')!];
          const main = document.querySelector('main');
          state.group = {
            tagged: tagged.length,
            chromeInside: chrome.filter((c) => tagged.some((t) => t.contains(c))).length,
            chromeFound: chrome.filter(Boolean).length,
            holdsMain: !!main && tagged.some((t) => t.contains(main)),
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
  group: { tagged: number; chromeInside: number; chromeFound: number; holdsMain: boolean } | null;
  done: boolean;
  vtNames: string[];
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

test('chrome is outside the page transition group', async ({ page }, info) => {
  await page.goto('/');
  await spy(page, barFor(info.project.name));
  await writeLink(page).click();
  await expect.poll(async () => (await read(page)).group).not.toBeNull();
  const g = (await read(page)).group!;
  expect(g.chromeFound).toBe(2); // top/bottom bar and the footer status line
  expect(g.tagged).toBeGreaterThan(0);
  expect(g.holdsMain).toBe(true);
  expect(g.chromeInside).toBe(0);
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
  // Wait for the transition to end, then check what played.
  await expect.poll(async () => (await read(page)).done).toBe(true);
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

test('no two elements share a view-transition name', async ({ page }, info) => {
  // Both tab markers stay mounted (CSS hides one bar); if they shared a name,
  // React warns in dev and the browser can abort the transition.
  await page.goto('/');
  await spy(page, barFor(info.project.name));
  await writeLink(page).click();
  await expect.poll(async () => (await read(page)).bar).not.toBeNull();
  const names = (await read(page)).vtNames;
  expect(names.length).toBeGreaterThan(0);
  expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
});

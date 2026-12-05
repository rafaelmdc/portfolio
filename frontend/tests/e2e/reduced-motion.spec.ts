import type { Page } from '@playwright/test';
import { test, expect, useFixture, hydrated } from './fixture';
import { ROUTES } from './routes';

// `prefers-reduced-motion: reduce`: no boot, no typing, no reveals; everything
// is visible from the first paint. A first visit (no `rc_intro` cookie), so the
// intro would play if reduced motion did not stop it.

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page }) => {
  await useFixture(page, 'default');
});

/** Opacity as painted: the element's own times every ancestor's. */
const painted = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    let o = 1;
    for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  });

/** Animations still to play, ignoring the scroll progress bars: they are a
    position indicator driven by the scroll, not motion, and stay on by design. */
const running = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => {
        const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
        return a.playState === 'running' && !el?.matches('.progress, .mbar-progress');
      })
      .map((a) => {
        const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
        return `${(a as CSSAnimation).animationName ?? a.constructor.name} on ${el?.className}`;
      }),
  );

for (const [name, path] of ROUTES) {
  test(`reduced motion: ${name} is still and fully visible`, async ({ page, context }) => {
    // First paint: the server HTML with the pre-paint scripts, before React.
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).not.toHaveAttribute('data-intro', /.*/);
    await expect(page.locator('.boot')).toHaveCSS('display', 'none');
    expect(await running(page)).toEqual([]);
    expect(await painted(page, 'h1')).toBe(1);
    expect(await painted(page, 'main p')).toBe(1);
    // Every character of a typed title is visible.
    const hidden = await page
      .locator('h1 .ch')
      .evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '1').length);
    expect(hidden).toBe(0);

    // After hydration nothing starts moving either, and no pane is clipped by
    // a scan-in reveal.
    await hydrated(page);
    expect(await running(page)).toEqual([]);
    const clipped = await page
      .locator('.card, .win, [data-work-card], .now-card')
      .evaluateAll((els) =>
        els.filter((e) => {
          const s = getComputedStyle(e);
          return s.clipPath !== 'none' || s.opacity !== '1';
        }).map((e) => e.className),
      );
    expect(clipped).toEqual([]);
    // The intro never starts under reduced motion, so the session is not spent.
    expect((await context.cookies()).some((c) => c.name === 'rc_intro')).toBe(false);
  });
}

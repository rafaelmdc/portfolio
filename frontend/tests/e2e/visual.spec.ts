import { test, useFixture, settled } from './fixture';
import { ROUTES } from './routes';

// Review artefacts, not assertions: a full-page screenshot of every route, in
// both themes, intro off, into test-results/visual/<project>-<route>-<theme>.png.
// Tagged @visual, so `npm run test:e2e` skips it; `npm run test:visual` runs it.

test.describe.configure({ mode: 'parallel' });

for (const [name, path] of ROUTES) {
  for (const theme of ['dark', 'light'] as const) {
    test(`screenshot ${name} ${theme} @visual`, async ({ page, baseURL }, info) => {
      await useFixture(page, 'default');
      await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
      // The theme script reads localStorage first, then the colour scheme.
      await page.addInitScript((t) => localStorage.setItem('theme', t), theme);
      await page.goto(path);
      await settled(page);
      // A full-page shot sees content below the fold that never scrolled in:
      // finish the scroll-driven reveals (not the progress bars, which would
      // claim the page was read) so the shot shows each pane's resting state.
      await page.evaluate(() => {
        for (const a of document.getAnimations()) {
          const el = (a.effect as KeyframeEffect | null)?.target as Element | null;
          if (a.timeline === document.timeline || !el || el.matches('.progress, .mbar-progress')) continue;
          a.timeline = document.timeline;
          a.finish();
        }
      });
      await page.screenshot({
        path: `test-results/visual/${info.project.name}-${name}-${theme}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    });
  }
}

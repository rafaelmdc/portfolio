import { test, expect, useFixture } from './fixture';
import { ROUTES, measureOverflow } from './routes';

// No page scrolls sideways, at 1440 (desktop project) or 390 (phone project).
// The `edge` set's long titles and names are swept in `overflow.data.spec.ts`.

test.beforeEach(async ({ page, baseURL }) => {
  await useFixture(page, 'default');
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
});

for (const [name, path] of ROUTES) {
  test(`no horizontal scroll: ${name}`, async ({ page }) => {
    await page.goto(path);
    const m = await page.evaluate(measureOverflow);
    expect(m.sw, `${path}: ${m.sw} > ${m.cw}, sticking out: ${m.culprits.join(', ')}`).toBeLessThanOrEqual(m.cw);
  });
}

import { test, expect, DATA_MOCK_PORT, useFixture } from './fixture';
import { EDGE_ROUTES, measureOverflow } from './routes';

// Runs in the `data-sets-overflow` project (own app + mock, serially): the
// `edge` set has a 60-character title, a 30-character tag and a 40-character
// tool name; none of them may push a page sideways at 390 or 1440.

test.afterAll(async ({ request }) => {
  await request.post(`http://127.0.0.1:${DATA_MOCK_PORT}/__fixture`, { data: { set: 'default' } });
});

for (const width of [390, 1440]) {
  for (const [name, path] of EDGE_ROUTES) {
    test(`edge set, ${width}px, no horizontal scroll: ${name}`, async ({ page, baseURL }) => {
      await useFixture(page, 'edge', DATA_MOCK_PORT);
      await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const res = await page.goto(path);
      expect(res?.status()).toBe(name === '404' ? 404 : 200);
      const m = await page.evaluate(measureOverflow);
      expect(m.sw, `${path}: ${m.sw} > ${m.cw}, sticking out: ${m.culprits.join(', ')}`).toBeLessThanOrEqual(m.cw);
    });
  }
}

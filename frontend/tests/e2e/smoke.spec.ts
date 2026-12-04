import { test, expect } from './fixture';

test('dark tokens and mono font apply', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(13, 14, 20)'); // #0D0E14
  const h1Font = await page.locator('h1').first().evaluate((e) => getComputedStyle(e).fontFamily);
  expect(h1Font).toMatch(/JetBrains/);
  const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(bodyFont).toMatch(/Geist/);
});

test('the self-hosted fonts load from this origin', async ({ page }) => {
  const fontUrls: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'font') fontUrls.push(r.url());
  });
  await page.goto('/');
  const faces = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].map((f) => `${f.family.replace(/"/g, '')}:${f.status}`);
  });
  // The mono face is in use on every page; Geist is registered (it loads
  // where body text uses it).
  expect(faces).toContain('JetBrainsMono:loaded');
  expect(faces.some((f) => f.startsWith('Geist:'))).toBe(true);
  expect(fontUrls.length).toBeGreaterThan(0);
  for (const u of fontUrls) expect(new URL(u).host).toBe(new URL(page.url()).host);
});

test('.site is an inline-size container', async ({ page }) => {
  await page.goto('/');
  const ct = await page.locator('.site').first().evaluate((e) => getComputedStyle(e).containerType);
  expect(ct).toBe('inline-size');
});

test('api proxy keeps the trailing slash', async ({ request }) => {
  const ok = await request.get('/api/v2/site/', { maxRedirects: 0 });
  expect(ok.status()).toBe(200);
  expect(ok.headers()['content-type']).toContain('json');
  await ok.json();

  const bare = await request.get('/api/v2/site', { maxRedirects: 0 });
  expect([301, 308]).toContain(bare.status());
  expect(new URL(bare.headers()['location'], 'http://x').pathname).toBe('/api/v2/site/');
});

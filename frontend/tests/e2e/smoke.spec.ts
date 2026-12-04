import { test, expect } from '@playwright/test';

test('dark tokens and mono font apply', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(13, 14, 20)'); // #0D0E14
  const h1Font = await page.locator('h1').first().evaluate((e) => getComputedStyle(e).fontFamily);
  expect(h1Font).toMatch(/JetBrains/);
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
  expect([200, 301, 308]).toContain(bare.status());
  if (bare.status() !== 200) {
    expect(new URL(bare.headers()['location'], 'http://x').pathname).toBe('/api/v2/site/');
  }
});

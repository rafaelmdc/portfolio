import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useFixture } from './fixture';

const site = JSON.parse(
  readFileSync(join(__dirname, 'fixtures', 'default', 'site.json'), 'utf8'),
);

/** Mark the intro as seen, so the boot never covers the page. */
async function skipIntro(page: Page, baseURL: string | undefined) {
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
}

test.beforeEach(async ({ page, baseURL }) => {
  await useFixture(page, 'default');
  await skipIntro(page, baseURL);
});

test('hero text is in server HTML', async ({ request }) => {
  const html = await (await request.get('/')).text();
  // Typing is a CSS reveal over per-character spans; the words are all there.
  const text = html.replace(/<[^>]+>/g, '');
  expect(text).toContain(site.copy.hero_headline);
  expect(text).toContain(site.now.text);
});

test('sections follow the board order', async ({ page }) => {
  await page.goto('/');
  const ids = await page
    .locator('main > [data-home]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-home')));
  expect(ids).toEqual(['hero', 'flagship', 'work', 'history', 'writing', 'proof', 'contact']);
});

test('flagship is the newest flagged project', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#flagship h2')).toHaveText('COMENI');
  // Featured: the next two by date (COMENI excluded).
  await expect(page.locator('#work .card h3')).toHaveText(['Cladewright', 'Disease spread on Europe’s transport network']);
});

test('featured card image renders an img with alt and dimensions', async ({ page }) => {
  await page.goto('/');
  const img = page.locator('#work .card').first().locator('img');
  await expect(img).toHaveAttribute('alt', 'Cladewright clade tree');
  await expect(img).toHaveAttribute('width', /\d+/);
  await expect(img).toHaveAttribute('height', /\d+/);
  await expect(img).toHaveAttribute('src', /cladewright\.png$/);
});

test('writing is a git log of the latest three posts', async ({ page }) => {
  await page.goto('/');
  const rows = page.locator('#writing .glog');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Why a pipeline should outlive');
  await expect(rows.first().locator('.ktag')).toHaveText('essay');
});

test('fortune advances on run again', async ({ page }, info) => {
  // Phones drop the margin (board v3), fortune included.
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  // The random start lands on hydration; read after it.
  await expect(page.locator('#fortune')).toHaveAttribute('data-ready', 'true');
  const line = page.locator('#fortune [data-fortune]');
  const first = await line.textContent();
  expect(site.fortunes).toContain(first);
  // Not a live region until the visitor asks for another fact.
  await expect(line).toHaveAttribute('aria-live', 'off');
  await page.locator('#fortune button').click();
  await expect(line).not.toHaveText(first!);
  await expect(line).toHaveAttribute('aria-live', 'polite');
  expect(site.fortunes).toContain(await line.textContent());
});

test('proof strip lists the awards', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#proof')).toContainText('Best Poster Communication, IJUP');
  await expect(page.locator('#proof')).toContainText('Maria de Sousa scholarship');
});

test('proof row is a labelled, keyboard-focusable region', async ({ page }) => {
  await page.goto('/');
  const row = page.locator('#proof .proof-row');
  await expect(row).toHaveAttribute('role', 'region');
  await expect(row).toHaveAttribute('tabindex', '0');
  await expect(row).toHaveAttribute('aria-label', site.text.home_proof_label);
});

test('history renders the moves from the bundle', async ({ page }) => {
  await page.goto('/');
  const history = page.locator('[data-home="history"]');
  await expect(history.locator('h2')).toHaveText(site.history_title);
  await expect(history.locator('h3')).toHaveText(site.history.map((m: { title: string }) => m.title));
});

test('hero commands come from the CMS', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-home="hero"] .btn')).toHaveText(site.copy.hero_cta_primary);
  await expect(page.locator('[data-home="hero"] .btn-ghost')).toHaveText(site.copy.hero_cta_secondary);
});

test('hover cards: species and location', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  const species = page.locator('.hov', { hasText: 'species:' });
  // A hover before hydration has no handler yet: move away and back until it opens.
  await expect(async () => {
    await page.mouse.move(0, 0);
    await species.hover();
    await expect(species.locator('[role="tooltip"]')).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(species.locator('[role="tooltip"]')).toContainText('txid9606');
  await expect(species.locator('[role="tooltip"]')).toContainText('Homo sapiens');
  const loc = page.locator('.hov', { hasText: 'loc:' });
  await loc.focus();
  await expect(loc.locator('[role="tooltip"]')).toBeVisible();
  await expect(loc.locator('[role="tooltip"]')).toContainText(site.location);
  await expect(loc.locator('svg .mpin')).toHaveCount(1);
});

test('Esc closes a hover-opened card, and the card can be hovered', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  const species = page.locator('.hov', { hasText: 'species:' });
  const tip = species.locator('[role="tooltip"]');
  await expect(async () => {
    await page.mouse.move(0, 0);
    await species.hover();
    await expect(tip).toBeVisible({ timeout: 500 });
  }).toPass();
  // The pointer moves from the trigger onto the card: it stays open.
  await tip.hover();
  await expect(species).toHaveAttribute('data-open', 'true');
  await expect(tip).toBeVisible();
  // Focus is not on the trigger, yet Esc still dismisses it.
  await page.keyboard.press('Escape');
  await expect(species).toHaveAttribute('data-open', 'false');
  await expect(tip).toBeHidden();
});

test('a typed title is named by its full text; its character spans are hidden from AT', async ({ page }) => {
  await page.goto('/');
  const h1 = page.locator('h1.typed').first();
  const text = (await h1.textContent())!;
  await expect(h1).toHaveAttribute('aria-label', text);
  expect(await h1.locator('.ch:not([aria-hidden="true"])').count()).toBe(0);
  await expect(page.getByRole('heading', { level: 1, name: text })).toHaveCount(1);
});

test('phone first screen holds name and both commands', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  const vh = page.viewportSize()!.height;
  for (const el of [
    page.locator('h1'),
    page.locator('[data-home="hero"] .btn'),
    page.locator('[data-home="hero"] .btn-ghost'),
  ]) {
    await expect(el).toBeVisible();
    const b = (await el.boundingBox())!;
    expect(b.y + b.height).toBeLessThan(vh);
  }
  // The avatar replaces the portrait window.
  await expect(page.locator('[data-home="hero"] .avatar')).toBeVisible();
  await expect(page.locator('[data-home="hero"] .portrait')).toBeHidden();
});

test('featured swipes on phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  await page.goto('/');
  const row = page.locator('#work .swipe');
  const m = await row.evaluate((el) => ({
    sw: el.scrollWidth,
    cw: el.clientWidth,
    snap: getComputedStyle(el).scrollSnapType,
  }));
  expect(m.sw).toBeGreaterThan(m.cw);
  expect(m.snap).toContain('x');
  // Image, title and tags only.
  await expect(page.locator('#work .card .prev')).toHaveCount(2);
  await expect(page.locator('#work .card .prev').first()).toBeHidden();
  await expect(page.locator('#work .card .card-tags').first()).toBeVisible();
});

test('no horizontal scroll', async ({ page }) => {
  await page.goto('/');
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
});

test('reduced motion: rain still, everything visible', async ({ browser, baseURL }, info) => {
  const ctx = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(baseURL + '/');
  const anim = await page.locator('.rcol').first().evaluate((e) => getComputedStyle(e).animationName);
  expect(anim).toBe('none');
  const hidden = await page
    .locator('h1 .ch')
    .evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '1').length);
  expect(hidden).toBe(0);
  await ctx.close();
});

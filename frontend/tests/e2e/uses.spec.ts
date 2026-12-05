import type { Page } from '@playwright/test';
import { test, expect, useFixture } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const fx = (set: string, name: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', set, `${name}.json`), 'utf8'));
const site = fx('default', 'site');
const t = site.text;
// 6 packages: Neovim, VS Code | Nextflow, Docker | Django + Wagtail, React
const TOTAL = 6;

test.beforeEach(async ({ page, baseURL }) => {
  await useFixture(page, 'default');
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
});

const item = (page: Page, name: string) => page.locator('.yi', { hasText: name }).first();
const chip = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true });
const noHScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('page: CMS prompt, title, intro, updated line and metadata', async ({ page, request }) => {
  await page.goto('/uses');
  await expect(page.locator('.prompt').first()).toHaveText(t.uses_cmd);
  await expect(page.locator('h1')).toHaveText(t.uses_title);
  await expect(page.locator('.t-lede')).toHaveText(site.uses.intro);
  await expect(page.locator('.uses-updated')).toHaveText(t.uses_updated.replace('{date}', 'Dec 2026'));
  await expect(page).toHaveTitle(t.site_title_template.replace('{title}', t.uses_meta_title));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', t.uses_meta_description);
  expect(await noHScroll(page)).toBeLessThanOrEqual(0);
  const html = await (await request.get('/uses')).text();
  expect(html).toContain('Neovim');
});

test('the file scaffold and the # -- headings come from the CMS', async ({ page }) => {
  await page.goto('/uses');
  const yml = page.locator('.yml');
  await expect(yml.locator('.yl').nth(0)).toHaveText(`${t.uses_yml_name_key}: ${t.uses_yml_name_value}`);
  await expect(yml.locator('.yl').nth(1)).toHaveText(`${t.uses_yml_channels_key}: [${t.uses_yml_channels_value}]`);
  await expect(yml.locator('.yl').nth(2)).toHaveText(`${t.uses_yml_deps_key}:`);
  await expect(page.locator('.yg')).toHaveText([/# ── Editor/, /# ── Pipelines/, /# ── Web/]);
  await expect(page.locator('.win .bar')).toContainText(t.uses_window_title);
  await expect(page.locator('.yi').last()).toBeVisible();
  await expect(page.locator('.yl.ytail')).toContainText(t.uses_tail_name);
  await expect(page.locator('.yl.ytail')).toContainText(t.uses_tail_detail);
});

test('package count in the window title matches items', async ({ page }) => {
  await page.goto('/uses');
  const n = await page.locator('.yi').count();
  expect(n).toBe(TOTAL);
  await expect(page.locator('.win .bar .ycount')).toHaveText(t.uses_count.replace('{n}', String(n)));
});

test('empty category is not rendered', async ({ page }) => {
  await page.goto('/uses');
  await expect(page.getByText('Desk')).toHaveCount(0);
  await expect(page.locator('.yg')).toHaveCount(3);
});

test('items show name, detail and the projects that use them', async ({ page }) => {
  await page.goto('/uses');
  const neovim = item(page, 'Neovim');
  await expect(neovim.locator('.yd')).toHaveText('# Everything text');
  await expect(neovim.locator('.yu')).toHaveText(`→ COMENI · PAARTA & PAASTA · ${t.uses_this_site}`);
  await expect(neovim.locator('.yn a')).toHaveAttribute('href', 'https://neovim.io');
  await expect(item(page, 'VS Code').locator('.yu')).toHaveText('');
  await expect(item(page, 'Django').locator('.yu')).toHaveText(`→ PAARTA & PAASTA · Braidworks · ${t.uses_this_site}`);
});

test('package names stay legible: panel ink, not the page ink', async ({ page }) => {
  await page.goto('/uses');
  // --panel-ink in each theme (the light terminal is pale with dark ink)
  const ink = { dark: 'rgb(232, 232, 240)', light: 'rgb(30, 32, 41)' };
  for (const theme of ['dark', 'light'] as const) {
    await page.evaluate((th) => (document.documentElement.dataset.theme = th), theme);
    await expect(item(page, 'Docker').locator('.yn a, .yn .pk').first()).toHaveCSS('color', ink[theme]);
  }
});

test('chips come from the referenced projects, then This site; All is pressed', async ({ page }) => {
  await page.goto('/uses');
  const group = page.getByRole('group', { name: t.uses_filter_aria });
  await expect(group.getByRole('button')).toHaveText([
    // grep tokens: the projects' slugs; the accessible names stay the titles
    t.uses_filter_all, 'comeni', 'paarta-paasta', 'braidworks', t.uses_this_site,
  ]);
  await expect(chip(page, t.uses_filter_all)).toHaveAttribute('aria-pressed', 'true');
});

test('filter dims unrelated items, keeps them in the file, and is linkable', async ({ page }) => {
  await page.goto('/uses');
  await chip(page, 'COMENI').click();
  await expect(page).toHaveURL(/\?project=comeni$/);
  await expect(chip(page, 'COMENI')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.yi')).toHaveCount(TOTAL);
  await expect(item(page, 'Neovim')).toHaveCSS('opacity', '1');
  await expect(item(page, 'Nextflow')).toHaveCSS('opacity', '1');
  await expect(item(page, 'VS Code')).toHaveCSS('opacity', '0.35');
  await expect(item(page, 'Django')).toHaveCSS('opacity', '0.35');
  await expect(page.locator('.win .bar .ycount')).toHaveText(
    t.uses_count_filtered.replace('{n}', '2').replace('{total}', String(TOTAL)).replace('{project}', 'COMENI'),
  );
  await page.reload();
  await expect(chip(page, 'COMENI')).toHaveAttribute('aria-pressed', 'true');
  await expect(item(page, 'Docker')).toHaveCSS('opacity', '0.35');
  await chip(page, t.uses_filter_all).click();
  await expect(page).not.toHaveURL(/project/);
  await expect(item(page, 'Docker')).toHaveCSS('opacity', '1');
});

test('This site chip lights the packages that run the site', async ({ page }) => {
  await page.goto('/uses?project=:site');
  await expect(chip(page, t.uses_this_site)).toHaveAttribute('aria-pressed', 'true');
  await expect(item(page, 'Neovim')).toHaveCSS('opacity', '1');
  await expect(item(page, 'Django')).toHaveCSS('opacity', '1');
  await expect(item(page, 'Docker')).toHaveCSS('opacity', '0.35');
});

test('dimmed items stay readable to assistive tech', async ({ page }) => {
  await page.goto('/uses?project=comeni');
  await expect(item(page, 'Docker')).not.toHaveAttribute('aria-hidden', /.*/);
  await expect(page.getByText('Docker')).toBeVisible();
});

test('the server renders the filter from the URL; an unknown slug shows All', async ({ request, page }) => {
  const html = await (await request.get('/uses?project=braidworks')).text();
  expect(html.match(/class="yi"/g)?.length).toBe(2);
  expect(html.match(/class="yi dim"/g)?.length).toBe(TOTAL - 2);
  await page.goto('/uses?project=nope');
  await expect(chip(page, t.uses_filter_all)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.yi.dim')).toHaveCount(0);
});

test('item with no projects stays visible under All', async ({ page }) => {
  await page.goto('/uses');
  await expect(item(page, 'VS Code')).toBeVisible();
  await expect(item(page, 'VS Code')).toHaveCSS('opacity', '1');
});

test('the closing call to action is CMS text and links to the work page', async ({ page }) => {
  await page.goto('/uses');
  await expect(page.locator('.uses-cta h2')).toHaveText(t.uses_cta_title);
  await expect(page.locator('.uses-cta a')).toHaveText(t.uses_cta_button);
  await expect(page.locator('.uses-cta a')).toHaveAttribute('href', '/portfolio');
});

test('phone: one block per package, single column, no sideways scroll', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phone layout');
  await page.goto('/uses');
  expect(await noHScroll(page)).toBeLessThanOrEqual(0);
  const cols = await item(page, 'Neovim').evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(1);
  const box = await item(page, 'Neovim').boundingBox();
  expect(box!.width).toBeLessThanOrEqual(390);
});

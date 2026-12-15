import type { Page } from '@playwright/test';
import { test, expect, useFixture, settled } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const fx = (set: string, name: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', set, `${name}.json`), 'utf8'));
const site = fx('default', 'site');
const posts = fx('default', 'blog');
const t = site.text;
const FIRST = posts[0].meta.slug;

test.beforeEach(async ({ page, baseURL }) => {
  await useFixture(page, 'default');
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
});

const rows = (page: Page) => page.locator('.wrow');
const chip = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true });
const noHScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('index: CMS prompt, title and lede, rows grouped under tag vYEAR headers', async ({ page }) => {
  await page.goto('/blog');
  await expect(page.locator('.prompt').first()).toHaveText(t.writing_cmd);
  await expect(page.locator('h1')).toContainText(t.writing_title);
  await expect(page.locator('.t-lede')).toHaveText(t.writing_lede);
  await expect(rows(page)).toHaveCount(posts.length);
  await expect(page.locator('.write-year-h')).toHaveText([`${t.writing_year_tag} v2026`, `${t.writing_year_tag} v2025`]);
  await expect(page).toHaveTitle(t.site_title_template.replace('{title}', t.writing_meta_title));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', t.writing_meta_description);
  expect(await noHScroll(page)).toBeLessThanOrEqual(0);
});

test('rows carry the coloured kind pill, a short hash and the date line', async ({ page }) => {
  await page.goto('/blog');
  const first = rows(page).first();
  await expect(first.locator('.ktag')).toHaveText(t.writing_kind_essay);
  await expect(first.locator('.wrow-title')).toHaveText(posts[0].title);
  await expect(first.locator('.wrow-m .meta')).toContainText('Nov · 8 min');
  await expect(first.locator('.wrow-m .meta')).toContainText(/[0-9a-f]{7}/);
  const colours = await page.evaluate(() => {
    const c = (k: string) =>
      getComputedStyle([...document.querySelectorAll('.wrow .ktag')].find((e) => e.textContent === k)!).color;
    return [c('essay'), c('til'), c('field note')];
  });
  expect(new Set(colours).size).toBe(3);
});

test('kind filter narrows, is linkable and survives a reload', async ({ page }) => {
  await page.goto('/blog');
  await expect(chip(page, t.writing_filter_all)).toHaveAttribute('aria-pressed', 'true');
  await chip(page, t.writing_filter_til).click();
  await expect(page).toHaveURL(/\?kind=til$/);
  await expect(chip(page, t.writing_filter_til)).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText('polyQ');
  await expect(page.locator('.pagebar .pb-meta')).toContainText('1 entry');
  await page.reload();
  await expect(chip(page, t.writing_filter_til)).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(1);
  await chip(page, t.writing_filter_all).click();
  await expect(page).not.toHaveURL(/kind/);
  await expect(rows(page)).toHaveCount(posts.length);
});

test('kind filter on /blog: the server renders it from the URL, junk shows all', async ({ request, page }) => {
  const html = await (await request.get('/blog?kind=field-note')).text();
  expect(html).toContain('What 33 public 16S cohorts');
  expect(html.match(/class="wrow"/g)).toHaveLength(1);
  await page.goto('/blog?kind=nope');
  await expect(chip(page, t.writing_filter_all)).toHaveAttribute('aria-pressed', 'true');
  await expect(rows(page)).toHaveCount(posts.length);
});

test('the Now aside and topics come from the CMS; the feed link is there', async ({ page }) => {
  await page.goto('/blog');
  const now = page.locator('.now-card');
  await expect(now).toContainText(site.now.text);
  await expect(now).toContainText(`${t.writing_now_heading} · Dec 2026`);
  await expect(page.locator('.write-aside a[href="/blog/feed.xml"]')).toHaveText(`${t.writing_subscribe} →`);
  await expect(page.locator('.write-aside')).toContainText(new RegExp(`${t.writing_topics}: .*pipelines`));
});

test('the featured essay card shows its image (desktop) and links to it', async ({ page }, info) => {
  await page.goto('/blog');
  const card = page.locator('.feat-card');
  await expect(card).toHaveAttribute('href', `/blog/${FIRST}`);
  await expect(card).toContainText(posts[0].title);
  // The post has an image, so the card frames it in a window; the pull
  // quote is the fallback for posts without one.
  if (info.project.name === 'phone') await expect(card.locator('.feat-img')).toBeHidden();
  else {
    await expect(card.locator('.feat-img .win img')).toBeVisible();
    await expect(card.locator('.feat-quote')).toHaveCount(0);
  }
});

test('desktop shows the list status line and the minimap; phones show neither, but keep Now', async ({ page }, info) => {
  await page.goto('/blog');
  const phone = info.project.name === 'phone';
  await expect(page.locator('.pagebar')).toBeVisible({ visible: !phone });
  await expect(page.locator('.minimap')).toBeVisible({ visible: !phone });
  if (!phone) {
    await expect(page.locator('.pagebar .pb-mode')).toHaveText(t.writing_status_mode);
    await expect(page.locator('.pagebar .pb-path')).toHaveText(t.writing_status_path);
    await expect(page.locator('.pagebar .pb-meta')).toHaveText(`${posts.length} entries · git log`);
    await expect(page.locator('.minimap .meta')).toHaveText(t.minimap_label);
  }
  await expect(page.locator('.now-card')).toBeVisible();
});

test('RSS feed still valid, with the CMS title and one item per post', async ({ request }) => {
  const res = await request.get('/blog/feed.xml');
  expect(res.ok()).toBe(true);
  expect(res.headers()['content-type']).toContain('application/rss+xml');
  const xml = await res.text();
  expect(xml.startsWith('<?xml')).toBe(true);
  expect(xml).toContain(`<title>${t.writing_feed_title}</title>`);
  expect(xml).toContain(`<description>${t.writing_feed_description}</description>`);
  expect(xml.match(/<item>/g)).toHaveLength(posts.length);
  expect(xml.match(/<\/item>/g)).toHaveLength(posts.length);
  expect(xml.endsWith('</rss>')).toBe(true);
});

test('post: prompt, typed-title text, meta row and the CMS metadata fallback', async ({ page }) => {
  await page.goto(`/blog/${FIRST}`);
  await expect(page.locator('.post-head .prompt')).toHaveText(t.post_cmd.replace('{slug}', FIRST));
  await expect(page.locator('.post-head .prompt')).toHaveAttribute('href', '/blog');
  await expect(page.locator('h1')).toHaveText(posts[0].title);
  await expect(page.locator('.post-meta')).toContainText('Nov 2026');
  await expect(page.locator('.post-meta')).toContainText(`8 ${t.date_minutes} ${t.post_read}`);
  await expect(page.locator('.post-meta')).toContainText('pipelines · reproducibility');
  await expect(page).toHaveTitle(t.post_meta_title.replace('{slug}', FIRST).replace('{title}', posts[0].title));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', posts[0].intro);
  expect(await noHScroll(page)).toBeLessThanOrEqual(0);
});

test('post: [^n] markers become links to numbered notes, out-of-range ones stay text', async ({ page }) => {
  await page.goto(`/blog/${FIRST}`);
  // note 1 is cited twice (text and callout): both link, only the first has the id
  const ref1 = page.locator('a.fnref[href="#fn-1"]').first();
  await expect(page.locator('a.fnref[href="#fn-1"]')).toHaveCount(2);
  await expect(ref1).toHaveAttribute('id', 'ref-1');
  await expect(ref1).toHaveAttribute('aria-label', t.post_note_ref_aria.replace('{n}', '1'));
  await expect(page.locator('#fn-1')).toContainText(posts[0].notes[0]);
  await expect(page.locator('#fn-2')).toContainText(posts[0].notes[1]);
  await expect(page.locator('#fn-1 a.n')).toHaveAttribute('href', '#ref-1');
  await expect(page.locator('.post-body')).toContainText('[^3]');
  const ids = await page.locator('[id^="ref-"]').evaluateAll((els) => els.map((e) => e.id));
  expect(new Set(ids).size).toBe(ids.length);
});

test('phone shows the footnotes section, desktop shows sidenotes', async ({ page }, info) => {
  await page.goto(`/blog/${FIRST}`);
  const notes = page.locator('.post-notes');
  await expect(notes).toBeVisible();
  await expect(page.locator('#fn-1')).toBeVisible();
  const title = page.locator('.fn-title');
  if (info.project.name === 'phone') {
    await expect(title).toBeVisible();
    await expect(title).toHaveText(t.post_footnotes);
    const before = await title.evaluate((e) => getComputedStyle(e, '::before').content);
    expect(before).toContain('##');
    // the notes sit below the text
    const [a, b] = await Promise.all([page.locator('.post-body').boundingBox(), notes.boundingBox()]);
    expect(b!.y).toBeGreaterThan(a!.y + a!.height - 2);
  } else {
    await expect(title).toBeHidden();
    // a sidenote: beside the article, not under it
    const [a, b] = await Promise.all([page.locator('.post-body').boundingBox(), notes.boundingBox()]);
    expect(b!.x).toBeGreaterThan(a!.x + a!.width - 2);
  }
});

test('a post without sidenotes fills the article grid', async ({ page }) => {
  await page.goto('/blog/counting-polyq-tracts-without-fooling-yourself');
  await expect(page.locator('.post-notes')).toHaveCount(0);
  const article = page.locator('.post-body');
  await expect(article).toBeVisible();
  const grid = (await page.locator('.post-main .doc').boundingBox())!;
  const box = (await article.boundingBox())!;
  expect(box.x).toBeCloseTo(grid.x);
  expect(box.width).toBeCloseTo(grid.width);
});

test('hovering or focusing a reference lights its note', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'sidenote highlight is a desktop feature');
  await page.goto(`/blog/${FIRST}`);
  await settled(page);
  const note = page.locator('#fn-1');
  const rest = await note.evaluate((e) => getComputedStyle(e).backgroundColor);
  await page.locator('a.fnref[href="#fn-1"]').first().hover();
  await expect.poll(() => note.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(rest);
  await expect(page.locator('#fn-2')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await page.mouse.move(5, 5);
  await expect.poll(() => note.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(rest);
  await page.locator('a.fnref[href="#fn-2"]').first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect.poll(() => page.locator('#fn-2').evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(rest);
});

test('post body: ! note callout, pull quote, jq block caption, h2 with an id for the minimap', async ({ page }) => {
  await page.goto(`/blog/${FIRST}`);
  await expect(page.locator('.callout-k')).toHaveText(`! ${t.post_callout}`);
  await expect(page.locator('.callout')).toContainText('A decision record does not need to be clever');
  await expect(page.locator('.prose blockquote')).toHaveText('The product is not a screenshot of a graph.');
  await expect(page.locator('figcaption', { hasText: 'every edge annotated' })).toBeVisible();
  await expect(page.locator('.prose h2[id]').first()).toHaveText('A pipeline is a set of decisions');
});

test('post without notes has no footnotes section', async ({ page }) => {
  await page.goto('/blog/counting-polyq-tracts-without-fooling-yourself');
  await expect(page.locator('.post-notes')).toHaveCount(0);
  await expect(page.locator('.fn-title')).toHaveCount(0);
  await expect(page.locator('.post-story')).toHaveCount(0);
});

test('post: the read status line, the pager and the story card come from the CMS', async ({ page }, info) => {
  await page.goto(`/blog/${FIRST}`);
  if (info.project.name !== 'phone') {
    await expect(page.locator('.pagebar .pb-mode')).toHaveText(t.post_status_mode);
    await expect(page.locator('.pagebar .pb-path')).toHaveText(t.post_status_path.replace('{slug}', FIRST));
    await expect(page.locator('.pagebar .pb-meta')).toHaveText(`markdown · 8 ${t.date_minutes}`);
    await expect(page.locator('.minimap')).toBeVisible();
  }
  // newest post: only an "older" link
  const nav = page.getByRole('navigation', { name: t.post_nav_aria });
  await expect(nav.locator('a')).toHaveCount(1);
  await expect(nav).toContainText(`← ${t.post_older}`);
  await expect(nav).toContainText(posts[1].title);
  await expect(page.locator('.post-story-t')).toHaveText('Part of the COMENI story');
  await expect(page.locator('.post-story a')).toHaveText(t.post_story_link);
  await expect(page.locator('.post-story a')).toHaveAttribute('href', '/portfolio/comeni');
  await page.goto(`/blog/${posts[1].meta.slug}`);
  await expect(page.locator('.post-story')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: t.post_nav_aria }).locator('a')).toHaveCount(2);
});

test('the Now card is not clipped by the scroll-driven scan-in', async ({ page }) => {
  await page.goto('/blog');
  const card = page.locator('.now-card');
  await expect(card).toHaveCSS('clip-path', 'none');
  await expect(card).toHaveCSS('animation-name', 'none');
  await expect(card).toHaveCSS('opacity', '1');
});

test('sidenotes: the margin is a named landmark, notes sit level with their refs and never overlap', async ({ page }, info) => {
  await page.goto(`/blog/${FIRST}`);
  await expect(page.getByRole('complementary', { name: t.post_footnotes })).toBeVisible();
  if (info.project.name === 'phone') {
    await expect(page.locator('.post-notes')).not.toHaveAttribute('data-aligned', /.*/);
    return;
  }
  await expect(page.locator('.post-notes')).toHaveAttribute('data-aligned', '');
  const box = async (sel: string) => (await page.locator(sel).first().boundingBox())!;
  const r1 = await box('a.fnref[href="#fn-1"]');
  const n1 = await box('#fn-1');
  expect(Math.abs(n1.y - r1.y)).toBeLessThan(8);
  // notes 1 and 2 are cited in the same sentence: note 2 is pushed down, with a gap
  const n2 = await box('#fn-2');
  expect(n2.y).toBeGreaterThanOrEqual(n1.y + n1.height + 11);
  // a narrow window goes back to the plain stack
  await page.setViewportSize({ width: 600, height: 900 });
  await expect(page.locator('.post-notes')).not.toHaveAttribute('data-aligned', /.*/);
});

test('a [^n] marker in a callout is linked too,', async ({ page }) => {
  await page.goto(`/blog/${FIRST}`);
  await expect(page.locator('.callout a.fnref[href="#fn-1"]')).toHaveCount(1);
  expect(await page.locator('[id="ref-1"]').count()).toBe(1);
});

test('body paragraphs are justified and hyphenated (ragged on phones, where lines are too short)', async ({ page }, info) => {
  await page.goto(`/blog/${FIRST}`);
  const p = page.locator('#blog-p4 .rich p').first();
  const align = await p.evaluate((e) => getComputedStyle(e).textAlign);
  expect(align).toBe(info.project.name === 'phone' ? 'start' : 'justify');
  expect(await p.evaluate((e) => getComputedStyle(e).hyphens)).toBe('auto');
});

test('rich-text marks are styled: bold, inline code, strikethrough, rule, sub-heading', async ({ page }) => {
  await page.goto(`/blog/${FIRST}`);
  const body = page.locator('#blog-p5');
  const style = (sel: string, prop: string) =>
    body.locator(sel).first().evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), prop);
  const h2Color = await page.locator('.prose h2[id]').first().evaluate((e) => getComputedStyle(e).color);
  expect(Number(await style('b', 'font-weight'))).toBeGreaterThanOrEqual(700);
  expect(await style('b', 'color')).toBe(h2Color);
  expect(await style('code', 'background-color')).not.toBe('rgba(0, 0, 0, 0)');
  expect(await style('s', 'text-decoration-line')).toContain('line-through');
  expect(await style('hr', 'border-top-style')).not.toBe('none');
  expect((await body.locator('hr').boundingBox())!.width).toBeGreaterThan(100);
  expect(Number.parseFloat(await style('h3', 'font-size'))).toBeGreaterThan(17);
});

test('a pull quote draws a single border', async ({ page }) => {
  await page.goto(`/blog/${FIRST}`);
  const fig = page.locator('#blog-quote figure');
  expect(await fig.evaluate((e) => getComputedStyle(e).borderLeftWidth)).toBe('0px');
});

test('the minimap scrolls the page: click jumps, dragging the frame follows', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'the minimap is desktop-only');
  await page.goto(`/blog/${FIRST}`);
  const bars = page.locator('.minimap .mm-bars');
  const box = (await bars.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.6);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const after = await page.evaluate(() => window.scrollY);
  const vp = (await page.locator('.minimap .vp').boundingBox())!;
  await page.mouse.move(vp.x + vp.width / 2, vp.y + vp.height / 2);
  await page.mouse.down();
  await page.mouse.move(vp.x + vp.width / 2, vp.y + vp.height / 2 + 30, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(after);
});

test('the status line slides away near the footer instead of just fading', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'the status line is desktop-only');
  await page.goto(`/blog/${FIRST}`);
  const name = await page.locator('.pagebar').evaluate((e) => getComputedStyle(e).animationName);
  expect(name).toBe('barslide');
});

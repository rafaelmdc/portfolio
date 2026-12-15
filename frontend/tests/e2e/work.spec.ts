import type { Page } from '@playwright/test';
import { test, expect, useFixture } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const site = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'default', 'site.json'), 'utf8'));
const projects = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'default', 'projects.json'), 'utf8'));

test.beforeEach(async ({ page, baseURL }) => {
  await useFixture(page, 'default');
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
});

const cards = (page: Page) => page.locator('[data-work-card]');
const chip = (page: Page, label: string) => page.getByRole('button', { name: `--${label}`, exact: true });

test('index lists every project with the CMS count and title', async ({ page }) => {
  await page.goto('/portfolio');
  await expect(page.locator('.prompt').first()).toContainText(site.text.work_cmd);
  await expect(page.locator('.prompt').first()).toContainText(`${projects.length} projects`);
  await expect(page.locator('h1')).toContainText(site.text.work_title);
  // the flagship has its own plate, the rest are the grid
  await expect(page.locator('.work-plate h2')).toHaveText('COMENI');
  await expect(cards(page)).toHaveCount(projects.length - 1);
  await expect(page).toHaveTitle(site.text.site_title_template.replace('{title}', site.text.work_meta_title));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', site.text.work_meta_description);
});

test('chips are the categories, most projects first', async ({ page }) => {
  await page.goto('/portfolio');
  const labels = await page.locator('.work-chips button').allTextContents();
  expect(labels[0]).toBe('--all');
  expect(labels.slice(1).sort()).toEqual(['--genomes', '--microbiome', '--outreach', '--tools']);
  await expect(chip(page, 'all')).toHaveAttribute('aria-pressed', 'true');
});

test('filter narrows and is linkable', async ({ page }) => {
  await page.goto('/portfolio');
  await chip(page, 'genomes').click();
  await expect(page).toHaveURL(/\?category=genomes$/);
  await expect(chip(page, 'genomes')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page)).toHaveCount(2);
  for (const c of await cards(page).all()) await expect(c).toHaveAttribute('data-category', 'genomes');
  await expect(page.locator('.work-plate')).toHaveCount(0);
  await expect(page.locator('.prompt').first()).toContainText('2 projects');
  await page.reload();
  await expect(chip(page, 'genomes')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page)).toHaveCount(2);
  // the flagship's own category keeps its plate
  await chip(page, 'tools').click();
  await expect(page.locator('.work-plate h2')).toHaveText('COMENI');
  await expect(cards(page)).toHaveCount(1);
  await chip(page, 'all').click();
  await expect(page).not.toHaveURL(/category/);
  await expect(cards(page)).toHaveCount(projects.length - 1);
});

test('the server renders the filtered view from the URL', async ({ request }) => {
  const html = await (await request.get('/portfolio?category=microbiome')).text();
  expect(html).toContain('A shared airway-microbiome signal');
  // two microbiome projects, no flagship plate
  expect(html.match(/data-work-card/g)).toHaveLength(2);
  expect(html).not.toContain('work-plate"');
});

test('unknown category in URL shows all', async ({ page }) => {
  await page.goto('/portfolio?category=nope');
  await expect(chip(page, 'all')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(page)).toHaveCount(projects.length - 1);
  await expect(page.locator('.work-plate')).toHaveCount(1);
});

test('project without cover shows ASCII initials and no empty img', async ({ page }) => {
  await page.goto('/portfolio');
  const card = page.locator('[data-work-card]', { hasText: 'PAARTA & PAASTA' });
  await expect(card.locator('.ascii-empty pre')).toContainText('PP');
  await expect(card.locator('img')).toHaveCount(0);
  await expect(page.locator('img[src=""]')).toHaveCount(0);
});

test('view toggle swaps figures for the bibliography', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the toggle is desktop-only (board d-only)');
  await page.goto('/portfolio');
  await page.getByRole('button', { name: site.text.work_view_list, exact: true }).click();
  await expect(page.locator('[data-work-card]')).toHaveCount(0);
  await expect(page.locator('.biblio')).toHaveCount(projects.length - 1);
  await expect(page.locator('.biblio').first()).toContainText(`[${site.text.work_case_short}]`);
});

test('technical section starts closed and opens', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const toggle = page.getByRole('button', { name: /The architecture/ });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toContainText(site.text.case_show);
  await expect(page.locator('#b-arch-p')).toBeHidden();
  // closed content is still in the server HTML
  expect(await page.locator('#b-arch-p').count()).toBe(1);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toContainText(site.text.case_hide);
  await expect(page.locator('#b-arch-p')).toBeVisible();
  await toggle.click();
  await expect(page.locator('#b-arch-p')).toBeHidden();
});

test('a #hash into a collapsed section opens it', async ({ page }) => {
  await page.goto('/portfolio/comeni#b-arch-code');
  await expect(page.getByRole('button', { name: /The architecture/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#b-arch-code')).toBeInViewport();
  // and an in-page hash change opens it too
  await page.goto('/portfolio/comeni');
  await page.evaluate(() => (location.hash = '#b-arch-p'));
  await expect(page.getByRole('button', { name: /The architecture/ })).toHaveAttribute('aria-expanded', 'true');
});

test('code block shows its caption as a figure line (not on phones)', async ({ page }, info) => {
  await page.goto('/portfolio/comeni');
  await page.getByRole('button', { name: /The architecture/ }).click();
  const cap = page.locator('#b-arch-code figcaption');
  await expect(cap).toHaveText('Fig. 2 · contracts become edges');
  if (info.project.name === 'phone') await expect(cap).toBeHidden();
  else await expect(cap).toBeVisible();
});

test('case study header: a tmux window, README pane beside the figure, cd .. at the top', async ({ page }, info) => {
  await page.goto('/portfolio/comeni');
  await expect(page.locator('h1')).toHaveText('COMENI');
  const front = page.locator('.case-front');
  // status + note, role, stack, each badge, result: one key/value list
  await expect(front).toContainText('alpha · local construction works');
  await expect(front).toContainText('product and technical lead');
  await expect(front.locator('.planned')).toContainText('k8s');
  await expect(front.locator('.planned')).toContainText('batch');
  await expect(front.locator('.planned .fm-planned')).toHaveText(site.text.case_planned);
  await expect(page.locator('.case-win .case-tab.on')).toContainText(site.text.case_tab_readme);
  if (info.project.name === 'desktop') {
    // README pane (title + front matter) on the left, the figure pane on the right
    const h = (await page.locator('h1').boundingBox())!;
    const f = (await front.boundingBox())!;
    const fig = (await page.locator('.case-hero').boundingBox())!;
    expect(f.y).toBeGreaterThan(h.y);
    expect(fig.x).toBeGreaterThan(f.x + f.width - 1);
  }
  // back link sits in the header, before the page content
  const back = page.locator('.case-head').getByRole('link', { name: /cd \.\./ });
  await expect(back).toHaveAttribute('href', '/portfolio');
  await expect(page.getByRole('link', { name: 'git clone comeni' })).toHaveAttribute('href', 'https://github.com/example/comeni');
});

test('case hero plays the loop, muted, with the image as poster and the label', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const v = page.locator('.case-hero video');
  await expect(v).toHaveCount(1);
  await expect(v).toHaveAttribute('poster', /comeni\.jpg$/);
  expect(await v.evaluate((e: HTMLVideoElement) => e.muted && e.loop)).toBe(true);
  await expect(page.locator('.case-hero')).toContainText('0:40 · building RNA-seq counts');
});

test('case study body and links align with the summary', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const summary = page.locator('.case-facts');
  await expect(summary).toBeVisible();
  const bounds = (await summary.boundingBox())!;
  for (const selector of ['.case-body']) {
    const section = page.locator(selector);
    await expect(section).toBeVisible();
    const box = (await section.boundingBox())!;
    expect(box.x).toBeCloseTo(bounds.x);
    expect(box.width).toBeCloseTo(bounds.width);
  }
});

test('project features display as two columns on desktop and stack on phones', async ({ page }, info) => {
  await page.goto('/portfolio/comeni');
  const features = page.getByRole('region', { name: 'Features' });
  const items = features.getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText('Open the saved decision history.');
  await expect(items.last()).toContainText('Download Nextflow source.');
  const first = (await items.first().boundingBox())!;
  const second = (await items.last().boundingBox())!;
  if (info.project.name === 'phone') {
    expect(second.x).toBeCloseTo(first.x);
    expect(second.y).toBeGreaterThan(first.y);
  } else {
    expect(second.x).toBeGreaterThan(first.x);
    expect(second.y).toBeCloseTo(first.y);
  }
});

test('case hero falls back without video', async ({ page }) => {
  await page.goto('/portfolio/cladewright');
  await expect(page.locator('.case-hero video')).toHaveCount(0);
  await expect(page.locator('.case-hero img')).toHaveAttribute('src', /cladewright\.png$/);
});

test('case hero without any cover shows initials', async ({ page }) => {
  await page.goto('/portfolio/paarta-paasta');
  await expect(page.locator('.case-hero .ascii-empty pre')).toContainText('PP');
  await expect(page.locator('img[src=""]')).toHaveCount(0);
});

test('project metadata comes from the page, with fallbacks', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  await expect(page).toHaveTitle('COMENI: auditable Nextflow workspace');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'A workspace for building, reviewing and running Nextflow pipelines.',
  );
  await page.goto('/portfolio/braidworks');
  await expect(page).toHaveTitle(site.text.project_meta_title.replace('{slug}', 'braidworks').replace('{title}', 'Braidworks'));
});

test('related excludes self and caps at 3', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const rel = page.locator('.related .card');
  await expect(rel).toHaveCount(3);
  const hrefs = await rel.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  expect(hrefs).not.toContain('/portfolio/comeni');
  // most shared tags first (PAARTA shares two), then newest
  expect(hrefs).toEqual(['/portfolio/paarta-paasta', '/portfolio/cladewright', '/portfolio/disease-spread-on-europe-s-transport-network']);
});

test('card morphs into hero', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/portfolio');
  await page.evaluate(() => {
    const w = window as unknown as { __vt: { groups: string[] } };
    w.__vt = { groups: [] };
    const orig = document.startViewTransition.bind(document);
    document.startViewTransition = ((arg?: unknown) => {
      const t = orig(arg as never);
      t.ready
        .then(() => {
          for (const a of document.getAnimations()) {
            const p = (a.effect as KeyframeEffect | null)?.pseudoElement;
            if (p) w.__vt.groups.push(p);
          }
        })
        .catch(() => {});
      return t;
    }) as typeof document.startViewTransition;
  });
  await page.locator('.work-plate h2 a').click();
  await expect(page).toHaveURL(/\/portfolio\/comeni$/);
  await expect(page.locator('.case-hero')).toBeVisible();
  // `ready` resolves a frame or more after the new page is in the DOM.
  const groups = () => page.evaluate(() => (window as unknown as { __vt: { groups: string[] } }).__vt.groups);
  await expect.poll(groups).toContain('::view-transition-old(cover-comeni)');
  expect(await groups()).toContain('::view-transition-new(cover-comeni)');
});

test('phones hide case-study captions only, not a blog post caption', async ({ page }, info) => {
  await page.goto('/blog/why-a-pipeline-should-outlive-the-registry-that-built-it');
  const post = page.locator('figcaption', { hasText: 'a caption in a post' });
  await expect(post).toBeVisible();
  await page.goto('/portfolio/comeni');
  const cap = page.locator('.case-fig figcaption');
  if (info.project.name === 'phone') await expect(cap).toBeHidden();
  else await expect(cap).toBeVisible();
});

test('a collapsed section without title or summary still has an accessible name', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  // its name is the fallback label (case_details), not the Show/Hide toggle text
  const toggle = page.getByRole('button', { name: site.text.case_details, exact: true });
  await expect(toggle).toHaveCount(1);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.locator('#b-anon-p')).toBeVisible();
});

test('a Button block in a case study is readable: label colour differs from its fill (#49)', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const btn = page.locator('.case-body .prose a', { hasText: 'Read the design notes' });
  await expect(btn).toBeVisible();
  const { color, bg } = await btn.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { color: cs.color, bg: cs.backgroundColor };
  });
  expect(color).not.toBe(bg);
});

test('an open section is framed like a collapsed one', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const open = page.locator('#b-status .sf-section');
  await expect(open).toBeVisible();
  await expect(open.getByRole('heading', { name: 'Current status' })).toBeVisible();
  expect(await open.evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe('1px');
});

test('a collapsed section without a title is labelled', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const toggle = page.locator('#b-anon').getByRole('button');
  await expect(toggle).toContainText(site.text.case_details);
});

test('empty summary columns leave no gap', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const trio = page.locator('.case-facts .trio');
  await expect(trio).toHaveAttribute('data-cols', '1');
  await expect(trio.locator('.trio-col')).toHaveCount(1);
  const cols = await trio.evaluate((e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
  expect(cols).toBe(1);
});

test('code blocks are syntax highlighted, and copy still copies the raw code', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/portfolio/comeni');
  await page.getByRole('button', { name: /The architecture/ }).click();
  const code = page.locator('#b-arch-code');
  await expect(code.locator('pre.shiki span[style*="--shiki-dark"]').first()).toBeAttached();
  await code.hover();
  await code.getByRole('button', { name: site.text.code_copy_aria }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'comeni resolve goals/rnaseq-counts.yaml --registry ./registry',
  );
});

test('features show their Lucide icon; an unknown name shows none', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const items = page.locator('.project-feature-grid li');
  await expect(items.nth(0).locator('svg.lucide')).toHaveCount(1);
  await expect(items.nth(0).locator('svg.lucide')).toHaveAttribute('aria-hidden', 'true');
  await expect(items.nth(1).locator('svg')).toHaveCount(0);
  await expect(items.nth(1).getByRole('heading', { name: 'Export a pipeline' })).toBeVisible();
});

test('a table block renders its headers, rows and caption, and scrolls inside its frame', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const table = page.locator('#b-table');
  await expect(table.locator('thead th')).toHaveText(['Tool', 'Step', 'Chosen when', 'Notes']);
  await expect(table.locator('thead th').first()).toHaveAttribute('scope', 'col');
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect(table.locator('tbody tr').first().locator('td b')).toHaveText('spliced');
  await expect(table.locator('tbody tr').nth(2).locator('td').last()).toHaveText('<fast>');
  await expect(table.locator('figcaption')).toHaveText('Tools the resolver can pick, and why');
  // a table's caption says what it lists, so phones keep it (unlike figure captions)
  await expect(table.locator('figcaption')).toBeVisible();
  expect(await table.locator('.sf-table-scroll').evaluate((e) => getComputedStyle(e).overflowX)).toBe('auto');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('consecutive buttons share one row (wrapping on phones)', async ({ page }, info) => {
  await page.goto('/portfolio/comeni');
  const row = page.locator('.sf-btns');
  await expect(row).toHaveCount(1);
  const a = (await row.getByRole('link', { name: 'Read the design notes' }).boundingBox())!;
  const b = (await row.getByRole('link', { name: 'Try the demo' }).boundingBox())!;
  if (info.project.name === 'phone') {
    expect(b.y).toBeGreaterThan(a.y);
  } else {
    expect(b.y).toBeCloseTo(a.y);
    expect(b.x).toBeGreaterThan(a.x + a.width);
  }
});

test('git clone sits in the README pane, not at the end of the page', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const clone = page.locator('.case-intro').getByRole('link', { name: 'git clone comeni' });
  await expect(clone).toHaveAttribute('href', 'https://github.com/example/comeni');
  await expect(page.locator('.case-end')).toHaveCount(0);
  await page.goto('/portfolio/cladewright');
  await expect(page.getByRole('link', { name: /git clone/ })).toHaveCount(0);
});

test('a project has the read status line with its path', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'the status line is desktop-only');
  await page.goto('/portfolio/comeni');
  const bar = page.locator('.pagebar');
  await expect(bar).toBeVisible();
  await expect(bar.locator('.pb-path')).toHaveText(site.text.case_status_path.replace('{slug}', 'comeni'));
  await expect(bar.locator('.pb-mode')).toHaveText(site.text.case_status_mode);
});

test('terminal code is readable in the light theme: tokens follow the theme', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'light'));
  await page.goto('/portfolio/comeni');
  await page.getByRole('button', { name: /The architecture/ }).click();
  const token = page.locator('#b-arch-code pre.shiki span[style*="--shiki-light"]').first();
  const [color, want] = await token.evaluate((e) => {
    const probe = document.createElement('span');
    probe.style.color = getComputedStyle(e).getPropertyValue('--shiki-light');
    document.body.append(probe);
    const w = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(e).color, w];
  });
  expect(color).toBe(want);
});

test('table columns keep a readable width and the frame scrolls instead', async ({ page }) => {
  await page.goto('/portfolio/comeni');
  const firstRow = page.locator('#b-table tbody tr').first();
  expect((await firstRow.boundingBox())!.height).toBeLessThan(140);
  // cells use the table's 14px type, not the body paragraph's 16px
  const cell = page.locator('#b-table tbody td').first();
  expect(await cell.evaluate((e) => getComputedStyle(e).fontSize)).toBe('14px');
});

test('a long git clone label wraps inside the README pane instead of being clipped', async ({ page }) => {
  await page.goto('/portfolio/neuroplasticity-and-learning-in-the-age-of-ai');
  const clone = page.locator('.case-intro').getByRole('link', { name: /git clone/ });
  await expect(clone).toBeVisible();
  const [link, pane] = await Promise.all([clone.boundingBox(), page.locator('.case-intro').boundingBox()]);
  expect(link!.x + link!.width).toBeLessThanOrEqual(pane!.x + pane!.width + 0.5);
  expect(await clone.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test('summary columns keep their stage colour when an earlier one is empty', async ({ page }) => {
  await page.goto('/portfolio/allerbiome');
  const labels = page.locator('.case-facts .trio-label');
  await expect(labels).toHaveText([site.text.case_built, site.text.case_outcome].map((s: string) => new RegExp(s, 'i')));
  const colourOf = (v: string) =>
    page.evaluate((name) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${name})`;
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    }, v);
  expect(await labels.nth(0).evaluate((e) => getComputedStyle(e).color)).toBe(await colourOf('--nA'));
  expect(await labels.nth(1).evaluate((e) => getComputedStyle(e).color)).toBe(await colourOf('--nG'));
});

import { test, expect, useFixture } from './fixture';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const site = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'default', 'site.json'), 'utf8'));
const t = site.text;

test.beforeEach(async ({ page, baseURL }) => {
  await useFixture(page, 'default');
  await page.context().addCookies([{ name: 'rc_intro', value: '1', url: baseURL! }]);
});

test('timeline lists experience newest first with "Present" for open-ended', async ({ page }) => {
  await page.goto('/about');
  const col = page.locator('[data-about-col="experience"]');
  await expect(col.locator('h4')).toHaveText(['Researcher', 'Research trainee', 'Research trainee']);
  await expect(col.locator('.tl-years')).toHaveText(['2025 — Present', '2024 — 2025', '2021 — 2022']);
  await expect(col.locator('.tl-place').first()).toHaveText('ESS Porto · Porto');
  const edu = page.locator('[data-about-col="education"]');
  await expect(edu.locator('h4')).toHaveText(['MSc Bioinformatics', 'BSc Biology', 'Technological Course in Biotechnology']);
  await expect(page.locator('.eyebrow').first()).toContainText(t.about_history_eyebrow);
  await expect(page.locator('.eyebrow').first()).toContainText(t.about_history_cmd);
  await expect(col.locator('.meta').first()).toContainText(t.about_col_experience);
});

test('papers section only with publications', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('[data-about="papers"]')).toHaveCount(0);
});

test('neofetch appends computed rows', async ({ page }) => {
  await page.goto('/about');
  const card = page.locator('.neofetch');
  await expect(card).toContainText(t.about_neofetch_title);
  await expect(card).toContainText('rafael@porto');
  await expect(card.locator('[data-neo-row]')).toHaveText([
    'OS: Fedora 44',
    'Shell: zsh',
    'Langs: Python, Rust, TypeScript',
    'Uptime: coding since 2019',
    'Projects: 8 shipped',
  ]);
});

test('cv button links the CV; mail button mails', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('link', { name: t.about_cv })).toHaveAttribute('href', '/resume/pdf');
  await expect(page.getByRole('link', { name: 'mail rafael' })).toHaveAttribute('href', 'mailto:rafael@example.com');
});

test('metadata title is a terminal path: "rafael@porto:~/about"', async ({ page }) => {
  await page.goto('/about');
  await expect(page).toHaveTitle('rafael@porto:~/about');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', t.about_meta_description);
});

test('hero: typed headline, lede, quote, prompt; columns stretch', async ({ page }, info) => {
  await page.goto('/about');
  await expect(page.locator('h1')).toHaveText(site.copy.about_intro_headline);
  await expect(page.locator('.about-hero .prompt')).toHaveText(t.about_cmd);
  await expect(page.locator('.about-hero .t-lede').first()).toHaveText(site.copy.about_lead);
  await expect(page.locator('.about-hero blockquote')).toContainText(site.copy.about_quote);
  if (info.project.name === 'phone') return; // stacked on phones
  const [a, b] = await page.locator('.about-hero > div').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(Math.abs(a - b)).toBeLessThan(2);
});

test('skills are grouped, awards and the uses teaser come from the CMS', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('[data-skill-group] h3')).toHaveText(['Computational', 'Biology', 'Lab techniques']);
  await expect(page.locator('[data-skill-group="lab-techniques"] .skill-chip .skill-name')).toHaveText(['Western blot']);
  await expect(page.locator('[data-skill-group="computational"] .skill-chip .skill-name')).toHaveText(['Nextflow', 'Python']);
  await expect(page.locator('[data-skill-group="biology"] .skill-chip .skill-name')).toHaveText(['Metagenomics']);
  await expect(page.locator('[data-about="awards"] .prompt')).toHaveText(t.about_awards_cmd);
  await expect(page.locator('[data-about="awards"] .award-t')).toHaveText(['Best Poster Communication, IJUP', 'Maria de Sousa scholarship']);
  const uses = page.locator('[data-about="uses"]');
  await expect(uses).toHaveAttribute('href', '/uses');
  await expect(uses).toContainText(t.about_uses_cmd);
  await expect(uses).toContainText(t.about_uses_title);
  await expect(uses).toContainText(site.uses.intro);
  await expect(uses).toContainText(t.about_uses_link);
});

test('no horizontal scroll; the photo is a portrait on phones', async ({ page }, info) => {
  await page.goto('/about');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const box = await page.locator('.about-photo').boundingBox();
  const col = await page.locator('.about-photo-col').boundingBox();
  if (info.project.name === 'phone') {
    expect(box!.width).toBeLessThanOrEqual(200.5);
    expect(Math.abs(box!.x - col!.x)).toBeLessThan(1);
  } else {
    expect(box!.width).toBeGreaterThan(300);
    expect(box!.width).toBeLessThanOrEqual(440.5);
  }
});

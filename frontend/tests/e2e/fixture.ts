import { test as base, expect, type Page } from '@playwright/test';

import { MOCK_PORT, DATA_MOCK_PORT } from './ports';

export { expect, MOCK_PORT, DATA_MOCK_PORT };

/** Switch a mock API to a fixture set ('default' | 'empty' | 'edge'). The set
    is global to that mock, so only `*.data.spec.ts` (serial, own server) may
    pick anything but 'default'.

    A spec file that switches sets must be its OWN serial Playwright project in
    `playwright.config.ts` (`fullyParallel: false`, `dependencies` on the
    previous data project): two files switching the one mock at the same time
    would see each other's data, and files in one project run in parallel. */
export async function useFixture(
  page: Page,
  set: 'default' | 'empty' | 'edge',
  port: number = MOCK_PORT,
) {
  const res = await page.request.post(`http://127.0.0.1:${port}/__fixture`, {
    data: { set },
  });
  if (!res.ok()) throw new Error(`fixture ${set}: ${res.status()}`);
}

/** Requests that failed on this page (network errors, 4xx/5xx), kept so a
    page that never hydrates can say why. */
const failures = new WeakMap<Page, string[]>();

function recordFailures(page: Page) {
  if (failures.has(page)) return;
  const log: string[] = [];
  failures.set(page, log);
  page.on('requestfailed', (r) => log.push(`${r.failure()?.errorText ?? 'failed'} ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) log.push(`${r.status()} ${r.url()}`);
  });
  page.on('pageerror', (e) => log.push(`pageerror ${e.message}`));
}

/** Wait until React has hydrated the document (`IntroGate` sets
    `html[data-hydrated]`). Before that a click on a link is a full page load, a
    toggle does nothing and a hover has no handler. 20s, not an assertion's 5s:
    a busy machine can take longer than that to hydrate. If it never happens
    the error lists the page's failed requests: a JS chunk that did not load
    (e.g. `net::ERR_NETWORK_CHANGED`, see README "Tests") means no hydration. */
export async function hydrated(page: Page) {
  try {
    await page.locator('html[data-hydrated]').waitFor({ state: 'attached', timeout: 20_000 });
  } catch (e) {
    const log = failures.get(page) ?? [];
    throw new Error(`page never hydrated; failed requests:\n${log.join('\n') || '(none recorded)'}`, { cause: e });
  }
}

/** Wait until the page has stopped moving: fonts loaded and every finite
    animation on the document timeline (the hero's `rise`, the boot, reveal
    transitions) finished. Pointer tests need it: Playwright's scroll-into-view
    on an element whose window is still rising scrolls the page under the
    pointer, which then leaves the element it just entered. Infinite loops (the
    rain, cursors) and scroll-driven animations are not waited on. */
export async function settled(page: Page) {
  await hydrated(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter((a) => a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(finite.map((a) => a.finished.catch(() => undefined)));
  });
}

type WaitUntil = 'load' | 'domcontentloaded' | 'networkidle' | 'commit' | undefined;

/** Make `goto`, `reload`, `goBack` and `goForward` resolve only once the page
    is hydrated, unless the caller asked for an earlier moment on purpose
    (`waitUntil: 'commit' | 'domcontentloaded'`, e.g. to catch the first frame).
    Applied to the shared `page` fixture; call it on pages a test makes itself. */
export function waitForHydration(page: Page): Page {
  recordFailures(page);
  for (const name of ['goto', 'reload', 'goBack', 'goForward'] as const) {
    const orig = page[name].bind(page) as (...args: unknown[]) => Promise<unknown>;
    (page as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      const res = await orig(...args);
      const opts = args.find((a) => typeof a === 'object' && a !== null) as { waitUntil?: WaitUntil } | undefined;
      if (opts?.waitUntil !== 'commit' && opts?.waitUntil !== 'domcontentloaded') await hydrated(page);
      return res;
    };
  }
  return page;
}

/** The suite's `test`: the same as Playwright's, but `page` navigations wait for
    hydration (see `waitForHydration`). Every spec imports `test` from here. */
export const test = base.extend({
  // `provide` is Playwright's fixture callback (named so the React hooks lint
  // rule does not mistake it for React's `use`).
  page: async ({ page }, provide) => {
    await provide(waitForHydration(page));
  },
});

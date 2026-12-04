/** The boot screen and typing play once per browser session: a session cookie
    marks the first full page load. Never under reduced motion; `?intro` forces
    a replay (for demos). */
export const INTRO_COOKIE = "rc_intro";

const HAS_COOKIE = new RegExp("(?:^|;\\s*)" + INTRO_COOKIE + "=1(?:;|$)");

export function shouldPlayIntro(opts: {
  cookie: string;
  search: string;
  reducedMotion: boolean;
}): boolean {
  if (opts.reducedMotion) return false;
  if (new URLSearchParams(opts.search).has("intro")) return true;
  return !HAS_COOKIE.test(opts.cookie);
}

/** Pre-paint inline script. Plain ES5, the same logic as `shouldPlayIntro`
    (a unit test evals it against the same cases to keep them in sync). Sets
    `data-intro` on <html> before first paint so there is no boot-less frame. */
export const introScript = `
(function () {
  try {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    var forced = /(^|[?&])intro(=|&|$)/.test(location.search);
    var seen = /(^|;\\s*)${INTRO_COOKIE}=1(;|$)/.test(document.cookie);
    if (forced || !seen) {
      document.documentElement.dataset.intro = '1';
      document.cookie = '${INTRO_COOKIE}=1; path=/; SameSite=Lax';
    }
  } catch (e) {}
})();
`;

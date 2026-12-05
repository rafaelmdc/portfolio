/** The boot screen's "done" signal, so other animations (the hero portrait's
    ASCII print) can wait for it instead of guessing its duration.

    Done means: there is no intro on this load, or the boot lifted by itself
    (its `bootout` animation ended), or a click/key skipped it. BootScreen marks
    it with `html[data-boot-done]` and a window event. */
export const BOOT_DONE_EVENT = "rc:boot-done";

export function markBootDone(): void {
  const root = document.documentElement;
  if (root.dataset.bootDone) return;
  root.dataset.bootDone = "1";
  window.dispatchEvent(new Event(BOOT_DONE_EVENT));
}

export function isBootDone(): boolean {
  const root = document.documentElement;
  return !root.dataset.intro || !!root.dataset.bootDone;
}

/** Resolves once the boot is done; never waits longer than `maxMs` (a safety
    net, e.g. if the boot element never animates). Returns a cancel function. */
export function whenBootDone(cb: () => void, maxMs = 8000): () => void {
  if (isBootDone()) {
    cb();
    return () => {};
  }
  let fired = false;
  const fire = () => {
    if (fired) return;
    fired = true;
    cleanup();
    cb();
  };
  // A skip removes data-intro; the IntroGate clears it on navigation too.
  const mo = new MutationObserver(() => isBootDone() && fire());
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-intro", "data-boot-done"] });
  window.addEventListener(BOOT_DONE_EVENT, fire);
  const timer = setTimeout(fire, maxMs);
  function cleanup() {
    mo.disconnect();
    window.removeEventListener(BOOT_DONE_EVENT, fire);
    clearTimeout(timer);
  }
  return () => {
    fired = true;
    cleanup();
  };
}

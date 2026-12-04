"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** The intro belongs to the first page of the session. On the first route
    change after mount, drop `data-intro` so no later page ever types.

    It also marks `html[data-hydrated]` once React has hydrated the document:
    the layout has no Suspense boundary around the page, so by the time this
    effect runs every handler on the page is attached. The e2e tests wait on it
    instead of guessing with timeouts. */
export default function IntroGate() {
  const path = usePathname();
  const first = useRef<string | null>(null);
  useEffect(() => {
    document.documentElement.dataset.hydrated = "";
  }, []);
  useEffect(() => {
    if (first.current === null) {
      first.current = path;
      return;
    }
    if (path !== first.current) delete document.documentElement.dataset.intro;
  }, [path]);
  return null;
}

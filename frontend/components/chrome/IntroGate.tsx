"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** The intro belongs to the first page of the session. On the first route
    change after mount, drop `data-intro` so no later page ever types. */
export default function IntroGate() {
  const path = usePathname();
  const first = useRef<string | null>(null);
  useEffect(() => {
    if (first.current === null) {
      first.current = path;
      return;
    }
    if (path !== first.current) delete document.documentElement.dataset.intro;
  }, [path]);
  return null;
}

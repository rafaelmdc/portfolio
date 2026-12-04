"use client";

import { useEffect, useRef } from "react";
import type { SiteText } from "@/lib/text-defaults";
import { markBootDone } from "@/lib/boot";

type BootRow = { text: string; mark: "ok" | "warn" | null; delay: number };

/** `boot_lines`: one row per line. A line ending `[ ok ]` or `[ warn ]` gets
    that marker in front; the others print as they are. The cursor sits after
    the last row. Delays are the board's (.1s, then every .35s, the last .1s later). */
export function bootRows(lines: string): BootRow[] {
  const rows = lines.split("\n").map((l) => l.trim()).filter(Boolean);
  return rows.map((raw, i) => {
    const m = /^(.*?)\s*\[ (ok|warn) \]$/i.exec(raw);
    const delay = +(0.1 + i * 0.35 + (i > 0 && i === rows.length - 1 ? 0.1 : 0)).toFixed(2);
    return m
      ? { text: m[1], mark: m[2].toLowerCase() as "ok" | "warn", delay }
      : { text: raw, mark: null, delay };
  });
}

/** The boot sequence (copy and timing from the board). Always in the HTML,
    hidden by CSS unless `html[data-intro]`. Rendered outside `.site` so
    `position: fixed` covers the viewport. A click or key press skips the boot
    and lets the typing finish at once. */
export default function BootScreen({ text }: { text: SiteText }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // One skip is all it takes: then the listeners go.
    const skip = () => {
      delete document.documentElement.dataset.intro;
      markBootDone();
      document.removeEventListener("click", skip);
      document.removeEventListener("keydown", skip);
    };
    document.addEventListener("click", skip);
    document.addEventListener("keydown", skip);
    // Marks the moment a click or key can skip (tests wait on it).
    ref.current?.setAttribute("data-skip", "ready");
    // No intro on this load: nothing to wait for.
    if (!document.documentElement.dataset.intro) markBootDone();
    return () => {
      document.removeEventListener("click", skip);
      document.removeEventListener("keydown", skip);
    };
  }, []);
  const rows = bootRows(text.boot_lines);
  return (
    <div
      ref={ref}
      className="boot"
      aria-hidden="true"
      // The boot lifted by itself: tell whoever waits (the hero portrait's ASCII).
      onAnimationEnd={(e) => e.animationName === "bootout" && e.target === e.currentTarget && markBootDone()}
    >
      {rows.map((r, i) => (
        <div key={i} style={{ animationDelay: `${r.delay}s` }}>
          {r.mark ? (
            <>
              [ <span className={r.mark === "ok" ? "ok" : "wn"}>{r.mark === "ok" ? "  OK  " : " WARN "}</span> ] {r.text}
            </>
          ) : (
            r.text
          )}
          {i === rows.length - 1 ? <span className="cursor" /> : null}
        </div>
      ))}
    </div>
  );
}

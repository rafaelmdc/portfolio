"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV, activeIndex } from "./TmuxBar";

/** Bottom-right chip, desktop only. Peeks open as you scroll, fades before the
    footer — all driven by scroll timelines in globals.css. Rendered outside
    `.site` so `position: fixed` is relative to the viewport. */
export default function Dock() {
  const active = activeIndex(usePathname());
  const cur = NAV[active];
  return (
    <nav className="dock" aria-label="Quick navigation">
      <a href="#top" className="dock-me" title="back to top">
        [r]
      </a>
      <span className="dock-cur">{cur ? `${cur.n}:${cur.label}*` : ""}</span>
      <span className="dock-all">
        {NAV.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="dock-tab"
            aria-current={l.n === active ? "page" : undefined}
          >
            {l.n}:{l.label}
          </Link>
        ))}
        <a href="#top" className="dock-top">
          gg ↑
        </a>
      </span>
      <span className="dock-pct pct" aria-hidden="true" />
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SiteText } from "@/lib/text-defaults";
import { activeIndex, navItems } from "./TmuxBar";

/** Bottom-right chip, desktop only. Peeks open as you scroll, fades before the
    footer — all driven by scroll timelines in globals.css. Rendered outside
    `.site` so `position: fixed` is relative to the viewport. */
export default function Dock({ text }: { text: SiteText }) {
  const active = activeIndex(usePathname());
  const nav = navItems(text);
  const cur = nav[active];
  return (
    <nav className="dock" aria-label={text.dock_label}>
      <a href="#top" className="dock-me" title={text.dock_top_title}>
        [{text.site_handle.charAt(0)}]
      </a>
      <span className="dock-cur">{cur ? `${cur.n}:${cur.label}*` : ""}</span>
      <span className="dock-all">
        {nav.map((l) => (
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
          {text.dock_top} ↑
        </a>
      </span>
      <span className="dock-pct pct" aria-hidden="true" />
    </nav>
  );
}

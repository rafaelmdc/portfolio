"use client";

import { useEffect, useState } from "react";
import { ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";

export const NAV: { n: number; label: string; href: string }[] = [
  { n: 0, label: "home", href: "/" },
  { n: 1, label: "work", href: "/portfolio" },
  { n: 2, label: "write", href: "/blog" },
  { n: 3, label: "about", href: "/about" },
  { n: 4, label: "uses", href: "/uses" },
];

/** Active tab = longest href prefix of the path (`/` only matches exactly). */
export function activeIndex(pathname: string): number {
  let best = -1;
  let len = -1;
  for (const item of NAV) {
    const hit =
      item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(item.href + "/");
    if (hit && item.href.length > len) {
      best = item.n;
      len = item.href.length;
    }
  }
  return best;
}

function openPalette() {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }));
}

function Clock() {
  // Empty on the server and first paint, so hydration never mismatches.
  const [now, setNow] = useState<string>("");
  useEffect(() => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const tick = () => {
      const d = new Date();
      setNow(`${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="nav-clock" suppressHydrationWarning>
      {now || "--:--:--"}
    </span>
  );
}

export function TmuxBar() {
  const active = activeIndex(usePathname());
  return (
    <nav id="top" className="tmux" aria-label="Main">
      <div className="wrap navrow">
        <Link href="/" className="nav-me">
          [rafael]
        </Link>
        <span className="nav-here">~/{NAV[active]?.label ?? ""}</span>
        <div className="navtabs">
          {NAV.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="tab"
              aria-current={l.n === active ? "page" : undefined}
            >
              {l.n === active && (
                <ViewTransition name="tab-active">
                  <span className="tab-mark" aria-hidden="true" />
                </ViewTransition>
              )}
              <span className="tab-label">
                {l.n}:{l.label}
                {l.n === active ? "*" : ""}
              </span>
            </Link>
          ))}
        </div>
        <div className="navr">
          <span>
            <span className="nav-branch">⎇</span> main
          </span>
          <button type="button" className="nav-btn" onClick={openPalette}>
            ⌘K
          </button>
          <ThemeToggle />
          <Clock />
        </div>
      </div>
      <div className="progress" aria-hidden="true" />
    </nav>
  );
}

/** Phone bottom bar. Rendered outside `.site`: that container's layout
    containment would otherwise capture `position: fixed`. */
export function PhoneBar() {
  const active = activeIndex(usePathname());
  return (
    <nav className="mbar" aria-label="Sections">
      <div className="mbar-progress" aria-hidden="true" />
      {NAV.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.n === active ? "page" : undefined}
        >
          {l.n === active ? (
            <ViewTransition name="tab-active">
              <span className="mbar-mark" aria-hidden="true" />
            </ViewTransition>
          ) : (
            <span className="mbar-mark" aria-hidden="true" />
          )}
          <b>{l.n}</b>
          <span>{l.label}</span>
        </Link>
      ))}
    </nav>
  );
}

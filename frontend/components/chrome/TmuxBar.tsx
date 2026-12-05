"use client";

import { useEffect, useState, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";
import type { SiteText } from "@/lib/text-defaults";

/** Routes only; the labels are CMS text (`nav_*`), see `navItems`. */
const ROUTES: { n: number; href: string; key: keyof SiteText }[] = [
  { n: 0, href: "/", key: "nav_home" },
  { n: 1, href: "/portfolio", key: "nav_work" },
  { n: 2, href: "/blog", key: "nav_write" },
  { n: 3, href: "/about", key: "nav_about" },
  { n: 4, href: "/uses", key: "nav_uses" },
];

export type NavItem = { n: number; label: string; href: string };

export function navItems(text: SiteText): NavItem[] {
  return ROUTES.map((r) => ({ n: r.n, href: r.href, label: text[r.key] as string }));
}

/** Active tab = longest href prefix of the path (`/` only matches exactly). */
export function activeIndex(pathname: string): number {
  let best = -1;
  let len = -1;
  for (const item of ROUTES) {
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

export function TmuxBar({ text }: { text: SiteText }) {
  const active = activeIndex(usePathname());
  const nav = navItems(text);
  return (
    <nav id="top" className="tmux" aria-label={text.nav_aria}>
      <div className="wrap navrow">
        <Link href="/" className="nav-me">
          [{text.site_handle}]
        </Link>
        <span className="nav-here">~/{nav[active]?.label ?? ""}</span>
        <div className="navtabs">
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="tab"
              aria-current={l.n === active ? "page" : undefined}
            >
              {/* Each bar needs its own name: both bars stay mounted (CSS hides one),
                  and two mounted ViewTransitions sharing a name break transitions. */}
              {l.n === active && (
                <ViewTransition name="tab-active">
                  <span className="tab-mark" aria-hidden="true" />
                </ViewTransition>
              )}
              <span className="tab-label">
                {l.n}:{l.label}
                {l.n === active ? <span aria-hidden="true">*</span> : null}
              </span>
            </Link>
          ))}
        </div>
        <div className="navr">
          <span>
            <span className="nav-branch">⎇</span> {text.nav_branch}
          </span>
          <button
            type="button"
            className="nav-btn"
            onClick={openPalette}
            aria-label={text.palette_open_aria}
          >
            ⌘K
          </button>
          <ThemeToggle label={text.theme_label} />
          <Clock />
        </div>
      </div>
      <div className="progress" aria-hidden="true" />
    </nav>
  );
}

/** Phone bottom bar. Rendered outside `.site`: that container's layout
    containment would otherwise capture `position: fixed`. */
export function PhoneBar({ text }: { text: SiteText }) {
  const active = activeIndex(usePathname());
  return (
    <nav className="mbar" aria-label={text.nav_phone_aria}>
      <div className="mbar-progress" aria-hidden="true" />
      {navItems(text).map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.n === active ? "page" : undefined}
        >
          {l.n === active ? (
            <ViewTransition name="tab-active-phone">
              <span className="mbar-mark" aria-hidden="true" />
            </ViewTransition>
          ) : (
            <span className="mbar-mark" aria-hidden="true" />
          )}
          <b>{l.n}</b>
          <span>{l.label}</span>
        </Link>
      ))}
      <button type="button" className="mbar-find" onClick={openPalette} aria-label={text.palette_open_aria}>
        <span className="mbar-mark" aria-hidden="true" />
        <b aria-hidden="true">/</b>
        <span aria-hidden="true">{text.nav_search}</span>
      </button>
    </nav>
  );
}

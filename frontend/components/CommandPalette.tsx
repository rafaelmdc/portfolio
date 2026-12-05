"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { navItems } from "@/components/chrome/TmuxBar";
import type { SiteText } from "@/lib/text-defaults";

type Dest = { label: string; hint: string; href: string };
type SearchEntry = { title: string; href: string; type: "post" | "project"; tags: string[] };

/** The label with the first match of the query marked, the way fzf marks it. */
function Marked({ label, q }: { label: string; q: string }) {
  const i = q ? label.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{label}</>;
  return (
    <>
      {label.slice(0, i)}
      <b className="fzf-m">{label.slice(i, i + q.length)}</b>
      {label.slice(i + q.length)}
    </>
  );
}

export default function CommandPalette({ text }: { text: SiteText }) {
  // Destinations are the tmux bar's own tabs, in its words.
  const DESTS: Dest[] = useMemo(
    () => navItems(text).map((l) => ({ label: l.label, hint: String(l.n), href: l.href })),
    [text],
  );
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [dests, setDests] = useState<Dest[]>([]);
  const [content, setContent] = useState<Dest[]>([]);

  // When searching, also match blog posts + projects (fetched on first open).
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return dests;
    const pool = [...dests, ...content];
    return pool.filter((d) => d.label.toLowerCase().includes(s));
  }, [q, dests, content]);

  const close = useCallback(() => {
    setOpen(false);
    setQ("");
    setActive(0);
  }, []);

  const reveal = useCallback(() => {
    setDests(DESTS);
    setOpen(true);
    // Lazy-load the content index once; cached by the browser thereafter.
    if (content.length === 0) {
      fetch("/search-index.json")
        .then((r) => (r.ok ? r.json() : []))
        .then((entries: SearchEntry[]) =>
          setContent(
            entries.map((e) => ({
              label: e.title,
              hint: e.type === "post" ? text.palette_post : text.palette_project,
              href: e.href,
            })),
          ),
        )
        .catch(() => {});
    }
  }, [content.length, DESTS, text.palette_post, text.palette_project]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) close();
        else reveal();
      } else if (e.key === "Escape") {
        close();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, reveal]);

  if (!open) return null;

  function go(href: string) {
    close();
    if (href === pathname) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      return;
    }
    router.push(href);
  }

  const needle = q.trim().toLowerCase();
  const total = dests.length + content.length;
  return (
    <div className="fzf-veil" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={text.palette_label}
        className="win fzf"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bar">
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <i aria-hidden="true" />
          <span>{text.palette_title}</span>
          <span className="fzf-count" aria-hidden="true">
            {results.length}/{needle ? total : dests.length}
          </span>
        </div>
        <label className="fzf-q">
          <span className="fzf-prompt" aria-hidden="true">&gt;</span>
          <input
            autoFocus
            aria-label={text.palette_label}
            aria-controls="fzf-list"
            aria-activedescendant={results[active] ? `fzf-${active}` : undefined}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || (e.ctrlKey && e.key === "n")) {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, results.length - 1));
              } else if (e.key === "ArrowUp" || (e.ctrlKey && e.key === "p")) {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && results[active]) {
                go(results[active].href);
              } else if (q === "" && /^[0-9]$/.test(e.key)) {
                // Type a section number (0 home, 1 …) to jump straight there.
                const dest = dests.find((d) => d.hint === e.key);
                if (dest) {
                  e.preventDefault();
                  go(dest.href);
                }
              }
            }}
            placeholder={text.palette_placeholder}
            spellCheck={false}
            autoComplete="off"
          />
        </label>
        <ul className="fzf-list" id="fzf-list" role="listbox" aria-label={text.palette_label}>
          {results.map((d, i) => (
            <li key={d.href} id={`fzf-${i}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                tabIndex={-1}
                className="fzf-row"
                data-active={i === active || undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(d.href)}
              >
                <span className="fzf-ptr" aria-hidden="true">{i === active ? "▌" : " "}</span>
                <span className="fzf-l">
                  <Marked label={d.label} q={needle} />
                </span>
                <span className="fzf-h">{d.hint}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="fzf-empty">{text.palette_empty}</li>}
        </ul>
      </div>
    </div>
  );
}

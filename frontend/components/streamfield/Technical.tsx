"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useText } from "@/components/TextContext";

/** A collapsed `section` block: title, summary and a Show / Hide toggle. The
    content is mounted but hidden until opened, so it stays in the page for
    search engines. A `#hash` that points at the section or anything inside it
    (on load or later) opens it and scrolls to the target. */
export default function Technical({ id, title, summary, children }: { id?: string; title: string; summary: string; children: ReactNode }) {
  const t = useText();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const target = useRef<string | null>(null);
  const body = useId();
  // With neither a title nor a summary the card would be a bare button.
  const label = title || (summary ? "" : t.case_details);

  useEffect(() => {
    const reveal = () => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      const el = hash ? document.getElementById(hash) : null;
      if (!el || !root.current?.contains(el)) return;
      target.current = hash;
      setOpen(true);
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);

  useEffect(() => {
    // The target was hidden when the browser tried to scroll to it.
    if (open && target.current) {
      document.getElementById(target.current)?.scrollIntoView();
      target.current = null;
    }
  }, [open]);

  return (
    <div className="card tech" id={id} ref={root}>
      <h2 className="tech-h">
        <button type="button" className="tech-btn" aria-expanded={open} aria-controls={body} onClick={() => setOpen((o) => !o)}>
          <span className="tech-t">
            {label ? <span className="tech-title">{label}</span> : null}
            {summary ? <span className="t-small">{summary}</span> : null}
          </span>
          {/* The label is the button's name only when there is no title or summary. */}
          <span className="btn-ghost" aria-hidden={label || summary ? true : undefined}>
            {open ? t.case_hide : t.case_show} {open ? "▴" : "▾"}
          </span>
        </button>
      </h2>
      <div id={body} className="tech-body prose" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

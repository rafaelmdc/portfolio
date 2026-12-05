"use client";

import { useEffect, useState } from "react";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";

type Bar = { k: "h" | "f" | "c" | ""; w: number };

/** Desktop-only document minimap of `root`, in document order: an `h2[id]` is a
    violet bar, a `figure` a tall blue block, a `.callout` a green one, a list row three bars, and the
    text between them a few grey bars sized by its length. The frame tracks the
    scroll position. `watch` re-reads the page when the list under it changes.
    Decorative, so hidden from AT. */
export default function Minimap({
  root = "main",
  label = TEXT_DEFAULTS.minimap_label,
  watch,
}: {
  root?: string;
  label?: string;
  watch?: string | number;
}) {
  const [bars, setBars] = useState<Bar[]>([]);
  const [top, setTop] = useState(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector(root);
      if (!el) return;
      const marks = Array.from(el.querySelectorAll<HTMLElement>("h2[id], figure, .callout, .feat-card, .wrow")).filter(
        // a figure inside a callout or another figure is part of it
        (m, i, all) => !all.some((o, j) => j < i && o !== m && o.contains(m)),
      );
      const out: Bar[] = [];
      const text = (from: Node | null, to: Node | null, i: number) => {
        const r = document.createRange();
        if (from) r.setStartAfter(from);
        else r.setStart(el, 0);
        if (to) r.setEndBefore(to);
        else r.setEnd(el, el.childNodes.length);
        const lines = Math.min(5, Math.max(0, Math.round(r.toString().trim().length / 240)));
        for (let j = 0; j < lines; j++) out.push({ k: "", w: 55 + ((i * 7 + j * 13) % 40) });
      };
      let prev: Node | null = null;
      marks.forEach((m, i) => {
        if (prev) text(prev, m, i);
        if (m.matches(".wrow, .feat-card")) {
          // a list row or the featured card: title, dek, meta
          if (m.matches(".feat-card")) out.push({ k: "f", w: 100 });
          else for (const w of [92, 64, 30]) out.push({ k: "", w });
          prev = m;
          return;
        }
        const isHead = m.tagName === "H2";
        out.push({ k: isHead ? "h" : m.tagName === "FIGURE" ? "f" : "c", w: isHead ? 60 : 100 });
        prev = m;
      });
      if (prev) text(prev, null, marks.length);
      setBars(out);
    });
    return () => cancelAnimationFrame(raf);
  }, [root, watch]);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setTop(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) * 78 : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (bars.length === 0) return null;
  return (
    <div className="minimap" aria-hidden="true">
      <span className="meta">{label}</span>
      {/* the frame moves over the bars only, never over the label */}
      <div className="mm-bars">
        {bars.map((b, i) => (
          <i key={i} className={b.k} style={{ width: `${b.w}%` }} />
        ))}
        <span className="vp" style={{ top: `${top}%` }} />
      </div>
    </div>
  );
}

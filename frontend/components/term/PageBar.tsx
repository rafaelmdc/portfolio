"use client";

import { useEffect, useState, type ReactNode } from "react";

/** The page's own status line, sticky at the bottom: `MODE  path  meta  NN%`; `tone` picks the mode colour (read: blue, list: green).
    The percentage is the scroll position. CSS fades the bar out as the footer
    comes in, and hides it on phones (the phone layer has its own bar). */
export default function PageBar({ mode, path, meta, tone = "read" }: { mode: string; path: string; meta?: ReactNode; tone?: "read" | "list" }) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setPct(max > 0 ? Math.round(Math.min(1, Math.max(0, window.scrollY / max)) * 100) : 100);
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

  return (
    <div className={`pagebar ${tone}`}>
      <span className="pb-mode">{mode}</span>
      <span className="pb-path">{path}</span>
      <span className="pb-meta">{meta}</span>
      <span className="pb-pct">{pct}%</span>
    </div>
  );
}

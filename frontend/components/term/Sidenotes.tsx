"use client";

import { useEffect, useRef, type ReactNode } from "react";

const GAP = 12;

/** The margin notes of a post. Server HTML is a plain stack (also the phone
    layout and the no-JS one). When the margin sits beside the article, each
    note is moved level with its first reference in the text; a note that would
    overlap the one above is pushed down by GAP. Recomputed when the layout
    changes (resize, fonts, images). */
export default function Sidenotes({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const aside = ref.current;
    if (!aside) return;
    const notes = Array.from(aside.querySelectorAll<HTMLElement>(".note"));

    const reset = () => {
      aside.removeAttribute("data-aligned");
      aside.style.minHeight = "";
      for (const n of notes) {
        n.style.position = "";
        n.style.top = "";
        n.style.left = "";
        n.style.right = "";
      }
    };

    const place = () => {
      const grid = aside.parentElement ? getComputedStyle(aside.parentElement).gridTemplateColumns.trim().split(/\s+/) : [];
      if (grid.length < 2 || getComputedStyle(aside).display === "none") return reset();
      aside.setAttribute("data-aligned", "");
      aside.style.position = "relative";
      for (const n of notes) {
        n.style.position = "absolute";
        n.style.left = "0";
        n.style.right = "0";
      }
      const base = aside.getBoundingClientRect().top;
      let bottom = -GAP;
      let prev = 0;
      for (const n of notes) {
        const num = n.id.replace("fn-", "");
        const link = document.querySelector<HTMLElement>(`a.fnref[href="#fn-${num}"]`);
        const want = link ? link.getBoundingClientRect().top - base : bottom + GAP;
        prev = Math.max(want, bottom + GAP);
        n.style.top = `${prev}px`;
        bottom = prev + n.offsetHeight;
      }
      aside.style.minHeight = `${Math.max(0, bottom)}px`;
    };

    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(place);
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    window.addEventListener("resize", schedule);
    void document.fonts?.ready.then(schedule);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", schedule);
      reset();
    };
  }, []);

  return (
    <aside ref={ref} className={className} aria-label={label}>
      {children}
    </aside>
  );
}

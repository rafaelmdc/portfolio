"use client";

import { useEffect, useState } from "react";
import { TEXT_DEFAULTS } from "@/lib/text-defaults";

type Bar = { k: "h" | "" ; w: number };

/** Desktop-only document minimap, built from the `h2` ids inside `root`. A
    heading is a violet bar, the text under it a few grey ones sized by length;
    the frame tracks the scroll position. Decorative, so hidden from AT. */
export default function Minimap({ root = "main", label = TEXT_DEFAULTS.minimap_label }: { root?: string; label?: string }) {
  const [bars, setBars] = useState<Bar[]>([]);
  const [top, setTop] = useState(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
    const el = document.querySelector(root);
    if (!el) return;
    const out: Bar[] = [];
    const heads = Array.from(el.querySelectorAll<HTMLElement>("h2[id]"));
    heads.forEach((h, i) => {
      out.push({ k: "h", w: 60 });
      let len = 0;
      for (let n = h.nextElementSibling; n && !(n instanceof HTMLHeadingElement && n.tagName === "H2"); n = n.nextElementSibling) {
        len += n.textContent?.length ?? 0;
      }
      const lines = Math.min(5, Math.max(1, Math.round(len / 240)));
      for (let j = 0; j < lines; j++) out.push({ k: "", w: 55 + ((i * 7 + j * 13) % 40) });
    });
    setBars(out);
    });
    return () => cancelAnimationFrame(raf);
  }, [root]);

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
      {bars.map((b, i) => (
        <i key={i} className={b.k} style={{ width: `${b.w}%` }} />
      ))}
      <span className="vp" style={{ top: `${top}%` }} />
    </div>
  );
}

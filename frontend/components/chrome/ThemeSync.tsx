"use client";

import { useLayoutEffect } from "react";

/** The theme script in <head> sets data-theme before paint. When Next has to
    render a page in the browser from scratch (a `notFound()` from a page
    comes as a bare error shell), that script never runs: put the theme back. */
export default function ThemeSync() {
  useLayoutEffect(() => {
    const d = document.documentElement.dataset;
    if ("theme" in d) return;
    d.js = "";
    let t: string | null = null;
    try {
      t = localStorage.getItem("theme");
    } catch {
      /* storage off */
    }
    d.theme = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }, []);
  return null;
}

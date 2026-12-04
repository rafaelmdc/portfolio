"use client";

import { useEffect, useRef, useState } from "react";
import Win from "@/components/term/Win";
import type { SiteText } from "@/lib/text-defaults";

/** `fortune -s biology`: one useless fact at a time. The server renders the
    first one; after hydration a random one takes its place, and "run again"
    steps through the rest. */
export default function Fortune({ fortunes, t }: { fortunes: string[]; t: SiteText }) {
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);
  // Announce only what the visitor asked for: not the random start swapping in on load.
  const [clicked, setClicked] = useState(false);
  useEffect(() => {
    // A random start, picked after hydration so server and client HTML agree.
    /* eslint-disable react-hooks/set-state-in-effect */
    setI(Math.floor(Math.random() * fortunes.length));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [fortunes.length]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const next = () => setI((n) => (n + 1) % fortunes.length);
  const again = () => {
    if (clicked) return next();
    // Turn the live region on first, so the change that follows is announced.
    setClicked(true);
    timer.current = setTimeout(next, 60);
  };
  return (
    <div id="fortune" data-ready={ready || undefined}>
      <Win title={t.home_fortune_title}>
        <div className="fortune">
          <span>
            <span className="s">$</span> {t.home_fortune_cmd}
          </span>
          <span data-fortune aria-live={clicked ? "polite" : "off"} style={{ color: "var(--panel-ink)" }}>
            {fortunes[i % fortunes.length]}
          </span>
          {fortunes.length > 1 ? (
            <button type="button" onClick={again}>
              ↻ {t.home_fortune_again}
            </button>
          ) : null}
        </div>
      </Win>
    </div>
  );
}

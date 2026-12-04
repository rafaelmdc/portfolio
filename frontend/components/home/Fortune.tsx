"use client";

import { useEffect, useState } from "react";
import Win from "@/components/term/Win";

/** `fortune -s biology`: one useless fact at a time. The server renders the
    first one; after hydration a random one takes its place, and "run again"
    steps through the rest. */
export default function Fortune({ fortunes }: { fortunes: string[] }) {
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // A random start, picked after hydration so server and client HTML agree.
    /* eslint-disable react-hooks/set-state-in-effect */
    setI(Math.floor(Math.random() * fortunes.length));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [fortunes.length]);
  return (
    <div id="fortune" data-ready={ready || undefined}>
      <Win title="fortune">
        <div className="fortune">
          <span>
            <span className="s">$</span> fortune -s biology
          </span>
          <span data-fortune aria-live="polite" style={{ color: "var(--panel-ink)" }}>
            {fortunes[i % fortunes.length]}
          </span>
          {fortunes.length > 1 ? (
            <button type="button" onClick={() => setI((n) => (n + 1) % fortunes.length)}>
              ↻ run again
            </button>
          ) : null}
        </div>
      </Win>
    </div>
  );
}

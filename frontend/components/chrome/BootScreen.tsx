"use client";

import { useEffect, useRef } from "react";

/** The boot sequence (copy and timing from the board). Always in the HTML,
    hidden by CSS unless `html[data-intro]`. Rendered outside `.site` so
    `position: fixed` covers the viewport. A click or key press skips the boot
    and lets the typing finish at once. */
export default function BootScreen() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const skip = () => delete document.documentElement.dataset.intro;
    document.addEventListener("click", skip);
    document.addEventListener("keydown", skip);
    // Marks the moment a click or key can skip (tests wait on it).
    ref.current?.setAttribute("data-skip", "ready");
    return () => {
      document.removeEventListener("click", skip);
      document.removeEventListener("keydown", skip);
    };
  }, []);
  return (
    <div ref={ref} className="boot" aria-hidden="true">
      <div style={{ animationDelay: ".1s" }}>rafael.os 2026.12 (tty1)</div>
      <div style={{ animationDelay: ".45s" }}>
        [ <span className="ok">  OK  </span> ] Mounted /home/rafael
      </div>
      <div style={{ animationDelay: ".8s" }}>
        [ <span className="ok">  OK  </span> ] Loaded genome rafael.v2026 · 4 tracks
      </div>
      <div style={{ animationDelay: "1.15s" }}>
        [ <span className="ok">  OK  </span> ] Started curiosity.service
      </div>
      <div style={{ animationDelay: "1.5s" }}>
        [ <span className="wn"> WARN </span> ] useless-facts cache is full
      </div>
      <div style={{ animationDelay: "1.95s" }}>
        rafael login: guest<span className="cursor" />
      </div>
    </div>
  );
}

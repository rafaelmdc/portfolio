"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

/** A dotted-underline trigger that opens a card on hover and on keyboard focus.
    The card is a `role="tooltip"` the trigger is described by. WCAG 1.4.13: Esc
    closes it wherever focus is (a hover-opened card has no focus on the trigger,
    so the listener is on the document while open), and the card is hoverable —
    it is inside the trigger, so the pointer can cross onto it without closing it. */
export default function HoverCard({
  label,
  children,
  align = "left",
}: {
  label: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <span
      className="hov"
      tabIndex={0}
      aria-describedby={id}
      data-open={open ? "true" : "false"}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {label}
      <span id={id} role="tooltip" className={`pop ${align === "right" ? "pop-r" : "pop-l"}`}>
        {children}
      </span>
    </span>
  );
}

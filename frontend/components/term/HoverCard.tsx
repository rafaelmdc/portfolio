"use client";

import { useId, useState, type ReactNode } from "react";

/** A dotted-underline trigger that opens a card on hover and on keyboard focus.
    Esc closes it. The card is a `role="tooltip"` the trigger is described by. */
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
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      {label}
      <span id={id} role="tooltip" className={`pop ${align === "right" ? "pop-r" : "pop-l"}`}>
        {children}
      </span>
    </span>
  );
}

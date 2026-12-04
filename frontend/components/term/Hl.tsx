import type { ReactNode } from "react";

/** A highlighted phrase; the highlight sweeps in once on load. */
export default function Hl({ children }: { children: ReactNode }) {
  return <span className="hl">{children}</span>;
}

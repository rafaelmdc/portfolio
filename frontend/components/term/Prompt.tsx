import type { ElementType, ReactNode } from "react";

/** `$ ` (drawn by CSS, so it is not copied or read out) followed by a command. */
export default function Prompt({ as: Tag = "div", children, className = "" }: { as?: ElementType; children: ReactNode; className?: string }) {
  return <Tag className={`prompt ${className}`.trim()}>{children}</Tag>;
}

import type { ReactNode } from "react";

/** A terminal window: title bar with three dots, then the content. */
export default function Win({ title, aside, children, className = "" }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`win ${className}`.trim()}>
      <div className="bar">
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        {title ? <span>{title}</span> : null}
        {aside ? <span className="bar-aside">{aside}</span> : null}
      </div>
      {children}
    </div>
  );
}

import type { CSSProperties, ElementType, ReactNode } from "react";

type Props = {
  as?: ElementType;
  text: string;
  /** A phrase inside `text` that gets the highlight sweep once it is typed. */
  highlight?: string;
  /** Seconds before the first character (intro only). */
  delay?: number;
  className?: string;
};

/** A heading that types itself on the first visit of a session. The full text
    is in the server HTML; per-character spans exist only so the CSS reveal in
    globals.css has something to stagger (it runs under `html[data-intro]`
    only). Spaces stay plain text so the title still wraps. The full text is the
    element's accessible name and the character spans are hidden from AT, so a
    screen reader reads the title once, not letter by letter. */
export default function Typed({ as: Tag = "h1", text, highlight, delay = 0.35, className }: Props) {
  // Whole code points, not UTF-16 units: an emoji or other astral character is
  // one span, never two halves of a surrogate pair.
  const cps = Array.from(text);
  const at = highlight ? text.indexOf(highlight) : -1;
  const hlStart = at >= 0 ? Array.from(text.slice(0, at)).length : -1;
  const hlEnd = at >= 0 && highlight ? hlStart + Array.from(highlight).length : -1;

  const chars = (from: number, to: number): ReactNode[] => {
    const out: ReactNode[] = [];
    for (let i = from; i < to; i++) {
      if (cps[i] === " ") {
        out.push(" ");
        continue;
      }
      out.push(
        <span key={i} className="ch" aria-hidden="true" style={{ "--i": i } as CSSProperties}>
          {cps[i]}
        </span>,
      );
    }
    return out;
  };

  return (
    <Tag
      className={`typed${className ? ` ${className}` : ""}`}
      aria-label={text}
      style={{ "--n": cps.length, "--d": `${delay}s` } as CSSProperties}
    >
      {hlStart >= 0 ? (
        <>
          {chars(0, hlStart)}
          <span className="hl" aria-hidden="true">{chars(hlStart, hlEnd)}</span>
          {chars(hlEnd, cps.length)}
        </>
      ) : (
        chars(0, cps.length)
      )}
    </Tag>
  );
}

"use client";

import { useText } from "@/components/TextContext";

const STYLE: Record<string, string> = {
  info: "bg-sky",
  tip: "bg-mint",
  warn: "bg-peach",
  note: "bg-hl",
};

/** `! note` callout (board Post2): the label word is CMS text, the body is the
    block's own rich text, with its optional title as the first line. */
export default function Callout({ style, title, html }: { style: string; title: string; html: string }) {
  const t = useText();
  return (
    <div className={`callout ${STYLE[style] ?? STYLE.info}`}>
      <span className="meta callout-k">! {t.post_callout}</span>
      <div className="callout-body">
        {title ? <p className="callout-title">{title}</p> : null}
        <div className="rich" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}

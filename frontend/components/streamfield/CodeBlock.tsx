"use client";

import { useState } from "react";
import { useText } from "@/components/TextContext";

export default function CodeBlock({ value }: { value: Record<string, unknown> }) {
  const terminal = value.style === "terminal";
  const code = (value.code as string) || "";
  const caption = (value.caption as string) || "";
  const t = useText();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable — ignore */
    }
  }

  const block = (
    <div
      className={`group relative my-7 overflow-hidden rounded-xl border border-border ${
        terminal ? "bg-[var(--panel)] text-[var(--panel-ink)]" : "bg-surface"
      }`}
    >
      {Boolean(value.title || value.language) && (
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-2 font-mono text-[11.5px] text-muted">
          <span>{(value.title as string) || ""}</span>
          <span>{value.language as string}</span>
        </div>
      )}
      <button
        onClick={copy}
        aria-label={t.code_copy_aria}
        className="absolute right-2.5 top-2.5 z-10 rounded-md border border-border bg-bg/70 px-2 py-1 font-mono text-[11px] text-muted opacity-0 backdrop-blur transition hover:border-primary hover:text-ink focus:opacity-100 group-hover:opacity-100"
      >
        {copied ? `✓ ${t.code_copied}` : t.code_copy}
      </button>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.6]">
        <code>{code}</code>
      </pre>
    </div>
  );
  if (!caption) return block;
  return (
    <figure className="code-fig">
      {block}
      <figcaption className="meta">{caption}</figcaption>
    </figure>
  );
}
